import { NextRequest, NextResponse } from "next/server";
import { loadAiSettings } from "@/lib/ai/settingsStore.server";
import { AiChainError, visionJson } from "@/lib/ai/client.server";
import {
  PLAN_SEMANTICS_JSON_SCHEMA,
  PLAN_SEMANTICS_PROMPT,
  PLAN_SEMANTICS_SYSTEM,
  validatePlanSemantics,
} from "@/lib/ai/planSemantics";

export const runtime = "nodejs";
export const maxDuration = 120;

// Stay safely under Vercel's 4.5 MB serverless request body limit.
const MAX_IMAGE_CHARS = 4 * 1024 * 1024;
const MAX_PDF_HINT_CHARS = 4000;

/**
 * Reads room labels, printed dimensions and symbols from a floor plan image.
 * Returns semantics only; the browser fuses them with the raster parser's
 * geometry (src/lib/ai/fusePlan.ts). On any failure it answers ok:false with
 * the reason, and the browser keeps the built-in parser's result.
 *
 * The provider URL and key come ONLY from saved AI settings, never from the request.
 */
export async function POST(req: NextRequest) {
  const settings = await loadAiSettings();
  if (!settings.enabled) {
    return NextResponse.json({ ok: false, reason: "disabled", attempts: [] });
  }

  let body: {
    imageDataUrl?: unknown;
    imageWidth?: unknown;
    imageHeight?: unknown;
    pdfTextHints?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, reason: "bad_request", error: "Invalid JSON body", attempts: [] }, { status: 400 });
  }

  const dataUrl = typeof body.imageDataUrl === "string" ? body.imageDataUrl : "";
  const m = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) {
    return NextResponse.json(
      { ok: false, reason: "bad_request", error: "Expected a PNG, JPEG or WebP data URL", attempts: [] },
      { status: 400 }
    );
  }
  if (dataUrl.length > MAX_IMAGE_CHARS) {
    return NextResponse.json(
      { ok: false, reason: "bad_request", error: "Image too large", attempts: [] },
      { status: 413 }
    );
  }

  const w = typeof body.imageWidth === "number" && Number.isFinite(body.imageWidth) && body.imageWidth > 0 && body.imageWidth <= 16000
    ? body.imageWidth
    : undefined;
  const h = typeof body.imageHeight === "number" && Number.isFinite(body.imageHeight) && body.imageHeight > 0 && body.imageHeight <= 16000
    ? body.imageHeight
    : undefined;
  const imageDims = w && h ? { width: w, height: h } : undefined;

  const pdfTextHints =
    typeof body.pdfTextHints === "string" ? body.pdfTextHints.trim().slice(0, MAX_PDF_HINT_CHARS) : "";
  const prompt = pdfTextHints
    ? `${PLAN_SEMANTICS_PROMPT}\n\nEmbedded PDF text strings found on this page (format: "TEXT" @(x,y) as normalized 0..1 coordinates). Use these exact strings for room names and printed dimensions where they match what is drawn:\n${pdfTextHints}`
    : PLAN_SEMANTICS_PROMPT;

  try {
    const result = await visionJson(
      settings,
      {
        system: PLAN_SEMANTICS_SYSTEM,
        prompt,
        imageBase64: m[2],
        mimeType: m[1],
        jsonSchema: PLAN_SEMANTICS_JSON_SCHEMA,
        schemaName: "floor_plan_semantics",
      },
      (raw) => validatePlanSemantics(raw, imageDims)
    );
    return NextResponse.json({
      ok: true,
      semantics: result.data,
      provider: result.provider,
      model: result.model,
      attempts: result.attempts,
    });
  } catch (err) {
    const attempts = err instanceof AiChainError ? err.attempts : [];
    return NextResponse.json({
      ok: false,
      reason: attempts.length === 0 ? "not_configured" : "failed",
      error: err instanceof Error ? err.message : "AI request failed",
      attempts,
    });
  }
}
