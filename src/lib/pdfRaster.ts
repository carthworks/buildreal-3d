"use client";

/**
 * Renders a PDF floor-plan page to a PNG data URL with pdf.js and extracts
 * embedded vector text items with normalized (0..1) image coordinates.
 *
 * The worker file is copied to /public by scripts/copy-pdf-worker.mjs
 * (runs on postinstall/predev/prebuild), so it always matches the installed
 * pdfjs-dist version and works with both webpack and Turbopack.
 */
export interface PdfTextItem {
  text: string;
  nx: number;
  ny: number;
}

export interface RenderedPdfPage {
  dataUrl: string;
  width: number;
  height: number;
  pageCount: number;
  pageNumber: number;
  textItems: PdfTextItem[];
}

const ROOM_KEYWORD_RE =
  /\b(bed\s*room|bedroom|living|lounge|drawing|kitchen|bath\s*room|bathroom|toilet|wc|c\.r\.|dining|balcony|terrace|porch|sit[\s-]*out|verandah?|utility|laundry|store|pooja|puja|foyer|lobby|hallway|passage|corridor|stair|parking|garage|closet|study|office)\b/i;
const DIM_PATTERN_RE = /\d+(?:'\s*-?\s*\d*"?|(?:\.\d+)?\s*(?:m|mts|mm|cm|ft)|[x×]\s*\d+)/i;

interface RawTextItem {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
}

function scorePageText(rawItems: unknown[]): number {
  let score = 0;
  for (const item of rawItems) {
    const str = (item as RawTextItem)?.str;
    if (!str) continue;
    if (ROOM_KEYWORD_RE.test(str)) score += 3;
    if (DIM_PATTERN_RE.test(str)) score += 1;
  }
  return score;
}

function extractNormalizedTextItems(
  rawItems: unknown[],
  viewport: {
    width: number;
    height: number;
    convertToViewportPoint: (x: number, y: number) => [number, number] | number[];
  }
): PdfTextItem[] {
  const placed: { text: string; vx: number; vy: number; endX: number; h: number }[] = [];
  for (const item of rawItems) {
    const it = item as RawTextItem;
    const text = (it?.str ?? "").replace(/\s+/g, " ").trim();
    if (!text || !Array.isArray(it.transform) || it.transform.length < 6) continue;
    const [vx, vy] = viewport.convertToViewportPoint(it.transform[4], it.transform[5]);
    if (!Number.isFinite(vx) || !Number.isFinite(vy)) continue;
    const fontH = Math.max(8, Math.hypot(it.transform[2] || 0, it.transform[3] || 0) || Math.abs(it.height || 0));
    const itemW = Math.max(0, (it.width || 0) * (viewport.width > 0 ? 1 : 0));
    // Approximate rendered pixel width from viewport transform scale.
    const approxW = itemW > 0 ? Math.max(itemW, text.length * fontH * 0.45) : text.length * fontH * 0.55;
    placed.push({ text, vx, vy, endX: vx + approxW, h: fontH });
  }

  // Sort top-to-bottom, left-to-right, then merge adjacent spans on the same line.
  placed.sort((a, b) => (Math.abs(a.vy - b.vy) <= 6 ? a.vx - b.vx : a.vy - b.vy));
  const merged: { text: string; vx: number; vy: number; endX: number; h: number }[] = [];
  for (const p of placed) {
    const prev = merged[merged.length - 1];
    if (prev && Math.abs(p.vy - prev.vy) <= Math.max(6, Math.min(prev.h, p.h) * 0.6)) {
      const gap = p.vx - prev.endX;
      if (gap >= -8 && gap <= Math.max(18, prev.h * 1.4)) {
        prev.text = `${prev.text}${gap > 2 ? " " : ""}${p.text}`.replace(/\s+/g, " ").trim();
        prev.endX = Math.max(prev.endX, p.endX);
        prev.vy = (prev.vy + p.vy) / 2;
        continue;
      }
    }
    merged.push({ ...p });
  }

  const w = Math.max(1, viewport.width);
  const h = Math.max(1, viewport.height);
  return merged
    .filter((m) => m.text.length >= 1)
    .slice(0, 200)
    .map((m) => ({
      text: m.text.slice(0, 80),
      nx: Number(Math.max(0, Math.min(1, ((m.vx + m.endX) / 2) / w)).toFixed(4)),
      ny: Number(Math.max(0, Math.min(1, m.vy / h)).toFixed(4)),
    }));
}

export async function renderPdfFirstPage(
  file: File,
  maxEdgePx = 2400,
  requestedPage?: number
): Promise<RenderedPdfPage> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const data = new Uint8Array(await file.arrayBuffer());
  let doc;
  try {
    doc = await pdfjs.getDocument({ data }).promise;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/password/i.test(msg)) throw new Error("This PDF is password-protected. Remove the password and try again.");
    throw new Error(`Could not open the PDF: ${msg}`);
  }

  try {
    let pageNumber = 1;
    if (requestedPage && requestedPage >= 1 && requestedPage <= doc.numPages) {
      pageNumber = Math.round(requestedPage);
    } else if (doc.numPages > 1) {
      const scanLimit = Math.min(doc.numPages, 5);
      let bestScore = 0;
      for (let i = 1; i <= scanLimit; i++) {
        try {
          const p = await doc.getPage(i);
          const tc = await p.getTextContent();
          const s = scorePageText(tc.items);
          if (s > bestScore) {
            bestScore = s;
            pageNumber = i;
          }
        } catch {
          // Ignore individual page text-scan errors and keep best page so far.
        }
      }
    }

    const page = await doc.getPage(pageNumber);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.max(0.5, Math.min(6, maxEdgePx / Math.max(base.width, base.height)));
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvas, canvasContext: ctx, viewport }).promise;

    let textItems: PdfTextItem[] = [];
    try {
      const tc = await page.getTextContent();
      textItems = extractNormalizedTextItems(tc.items, viewport);
    } catch {
      textItems = [];
    }

    return {
      dataUrl: canvas.toDataURL("image/png"),
      width: canvas.width,
      height: canvas.height,
      pageCount: doc.numPages,
      pageNumber,
      textItems,
    };
  } finally {
    await doc.destroy();
  }
}
