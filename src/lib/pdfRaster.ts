"use client";

/**
 * Renders the first page of a PDF to a PNG data URL with pdf.js.
 *
 * The worker file is copied to /public by scripts/copy-pdf-worker.mjs
 * (runs on postinstall/predev/prebuild), so it always matches the installed
 * pdfjs-dist version and works with both webpack and Turbopack.
 */
export interface RenderedPdfPage {
  dataUrl: string;
  width: number;
  height: number;
  pageCount: number;
}

export async function renderPdfFirstPage(file: File, maxEdgePx = 2400): Promise<RenderedPdfPage> {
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
    const page = await doc.getPage(1);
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

    return {
      dataUrl: canvas.toDataURL("image/png"),
      width: canvas.width,
      height: canvas.height,
      pageCount: doc.numPages,
    };
  } finally {
    await doc.destroy();
  }
}
