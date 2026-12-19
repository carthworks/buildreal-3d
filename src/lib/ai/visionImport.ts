"use client";

/**
 * Floor plan import with optional AI vision, embedded PDF text support, and a
 * fallback at every step:
 *
 *   SVG / DXF            -> vector parser (labels are already in the file)
 *   JPG / PNG / WebP/PDF -> raster parser (always runs, gives the geometry)
 *                         -> for PDFs, selects best page & extracts embedded text
 *                         -> AI reads labels, sizes, symbols (if enabled)
 *                         -> if AI fails/off on a PDF with embedded text, uses PDF text
 *                         -> fusion; any AI or fusion failure keeps the raster result
 */
import {
  ParsedFloorPlanResult,
  parseRasterFloorPlan,
  parseUploadedFloorPlanFile,
} from "@/lib/floorPlanParser";
import { FusionReport, fusePlan } from "@/lib/ai/fusePlan";
import type { PlanSemantics } from "@/lib/ai/planSemantics";
import type { PdfTextItem } from "@/lib/pdfRaster";
import { extractSemanticsFromPdfText, formatPdfTextHints } from "@/lib/ai/pdfTextSemantics";

export interface AiAttemptInfo {
  provider: string;
  model: string;
  ok: boolean;
  ms: number;
  error?: string;
}

export interface AiImportOutcome {
  parsed: ParsedFloorPlanResult;
  /** null when neither AI nor PDF text fusion was used. */
  report: FusionReport | null;
  ai: {
    used: boolean;
    provider?: string;
    model?: string;
    /** Why the built-in parser result was kept, if it was. */
    fallbackReason?: string;
    attempts: AiAttemptInfo[];
  };
  pdf?: {
    pageNumber: number;
    pageCount: number;
    textUsed: boolean;
  };
}

const RASTER_EXT = new Set(["jpg", "jpeg", "png", "webp", "pdf"]);

export async function importFloorPlan(
  file: File,
  targetLevel: number,
  opts: { useAi: boolean; onStage?: (msg: string) => void }
): Promise<AiImportOutcome> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (!RASTER_EXT.has(ext)) {
    const parsed = await parseUploadedFloorPlanFile(file, targetLevel);
    return {
      parsed,
      report: null,
      ai: { used: false, attempts: [] },
    };
  }

  let imageDataUrl: string;
  let pdfMeta: { pageNumber: number; pageCount: number; textItems: PdfTextItem[] } | null = null;

  if (ext === "pdf") {
    opts.onStage?.("Rendering PDF page...");
    const page = await (await import("@/lib/pdfRaster")).renderPdfFirstPage(file);
    imageDataUrl = page.dataUrl;
    pdfMeta = {
      pageNumber: page.pageNumber,
      pageCount: page.pageCount,
      textItems: page.textItems,
    };
  } else {
    opts.onStage?.("Reading image...");
    imageDataUrl = await readAsDataUrl(file);
  }

  opts.onStage?.("Detecting walls...");
  const base = await parseRasterFloorPlan(imageDataUrl, file.name, targetLevel);

  const tryPdfTextFallback = async (
    fallbackReason: string,
    attempts: AiAttemptInfo[]
  ): Promise<AiImportOutcome> => {
    if (pdfMeta && pdfMeta.textItems.length >= 2) {
      const pdfSem = extractSemanticsFromPdfText(pdfMeta.textItems);
      if (pdfSem) {
        opts.onStage?.("Applying embedded PDF labels and dimensions...");
        try {
          const { result, report } = await fusePlan({
            imageDataUrl,
            fileName: file.name,
            targetLevel,
            semantics: pdfSem,
            base,
          });
          return {
            parsed: result,
            report,
            ai: { used: false, fallbackReason, attempts },
            pdf: { pageNumber: pdfMeta.pageNumber, pageCount: pdfMeta.pageCount, textUsed: true },
          };
        } catch {
          // Keep raster result if PDF text fusion fails.
        }
      }
    }
    return {
      parsed: base,
      report: null,
      ai: { used: false, fallbackReason, attempts },
      pdf: pdfMeta
        ? { pageNumber: pdfMeta.pageNumber, pageCount: pdfMeta.pageCount, textUsed: false }
        : undefined,
    };
  };

  if (!opts.useAi) {
    return tryPdfTextFallback("AI reading is switched off", []);
  }

  opts.onStage?.("AI is reading labels and dimensions...");
  let semantics: PlanSemantics;
  let provider: string | undefined;
  let model: string | undefined;
  let attempts: AiAttemptInfo[] = [];
  try {
    const modelImage = await downscaleForModel(imageDataUrl, 2048);
    const pdfTextHints = pdfMeta ? formatPdfTextHints(pdfMeta.textItems) : "";
    const res = await fetch("/api/ai/parse-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        imageDataUrl: modelImage.dataUrl,
        imageWidth: modelImage.width,
        imageHeight: modelImage.height,
        ...(pdfTextHints ? { pdfTextHints } : {}),
      }),
    });
    const data = (await res.json()) as {
      ok: boolean;
      reason?: string;
      error?: string;
      semantics?: PlanSemantics;
      provider?: string;
      model?: string;
      attempts?: AiAttemptInfo[];
    };
    attempts = data.attempts ?? [];
    if (!data.ok || !data.semantics) {
      return tryPdfTextFallback(describeFailure(data.reason, data.error, attempts), attempts);
    }
    semantics = data.semantics;
    provider = data.provider;
    model = data.model;
  } catch (err) {
    return tryPdfTextFallback(
      `AI request failed (${err instanceof Error ? err.message : "network error"}); used the built-in parser.`,
      attempts
    );
  }

  opts.onStage?.("Combining AI labels with detected walls...");
  try {
    const { result, report } = await fusePlan({ imageDataUrl, fileName: file.name, targetLevel, semantics, base });
    return {
      parsed: result,
      report,
      ai: { used: true, provider, model, attempts },
      pdf: pdfMeta
        ? { pageNumber: pdfMeta.pageNumber, pageCount: pdfMeta.pageCount, textUsed: false }
        : undefined,
    };
  } catch (err) {
    const reason = `Could not combine the AI reading with the drawing (${err instanceof Error ? err.message : "error"}); used the built-in parser.`;
    return {
      parsed: base,
      report: null,
      ai: {
        used: false,
        provider,
        model,
        fallbackReason: reason,
        attempts,
      },
      pdf: pdfMeta
        ? { pageNumber: pdfMeta.pageNumber, pageCount: pdfMeta.pageCount, textUsed: false }
        : undefined,
    };
  }
}

function describeFailure(reason?: string, error?: string, attempts: AiAttemptInfo[] = []): string {
  if (reason === "disabled") return "AI is turned off in Settings; used the built-in parser.";
  if (reason === "not_configured") return "No AI model is configured; used the built-in parser.";
  const last = attempts.filter((a) => !a.ok).map((a) => `${a.provider} ${a.model}: ${a.error ?? "failed"}`);
  return `AI could not read the plan${last.length ? ` (${last.join("; ")})` : error ? ` (${error})` : ""}. Used the built-in parser.`;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read floor plan image"));
    reader.readAsDataURL(file);
  });
}

/** Keeps aspect ratio, so normalized coordinates map back to the original image. */
async function downscaleForModel(
  dataUrl: string,
  maxEdge: number
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not decode image"));
    el.src = dataUrl;
  });
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const s = Math.min(1, maxEdge / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * s));
  canvas.height = Math.max(1, Math.round(h * s));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  // Prefer lossless PNG for crisp CAD text/dimensions when within budget.
  const MAX_PNG_CHARS = 2_400_000;
  const png = canvas.toDataURL("image/png");
  if (png.length <= MAX_PNG_CHARS) {
    return { dataUrl: png, width: canvas.width, height: canvas.height };
  }

  // Stay safely under Vercel's 4.5 MB serverless body limit.
  const MAX_PAYLOAD_CHARS = 3_200_000;
  let result = canvas.toDataURL("image/jpeg", 0.92);
  for (const quality of [0.84, 0.72, 0.58]) {
    if (result.length <= MAX_PAYLOAD_CHARS) break;
    result = canvas.toDataURL("image/jpeg", quality);
  }
  return { dataUrl: result, width: canvas.width, height: canvas.height };
}
