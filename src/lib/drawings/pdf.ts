/**
 * Minimal multi-page PDF writer: each page is one canvas embedded as a JPEG.
 * No dependencies; used by the presentation sheet, plan export and drawing set.
 */

export const A4_LANDSCAPE_PT = { w: 841.89, h: 595.28 };
export const A3_LANDSCAPE_PT = { w: 1190.55, h: 841.89 };

export function canvasesToPdfBlob(
  canvases: HTMLCanvasElement[],
  page: { w: number; h: number } = A4_LANDSCAPE_PT,
  quality = 0.92
): Blob {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const pushStr = (s: string) => {
    const b = enc.encode(s);
    chunks.push(b);
    offset += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    offset += b.length;
  };

  const n = canvases.length;
  // Object numbers: 1 catalog, 2 pages, then per page i: page 3+3i, image 4+3i, content 5+3i
  const pageObj = (i: number) => 3 + i * 3;
  const offsets: number[] = new Array(3 + n * 3).fill(0);

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");
  offsets[1] = offset;
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  offsets[2] = offset;
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${canvases.map((_, i) => `${pageObj(i)} 0 R`).join(" ")}] /Count ${n} >>\nendobj\n`);

  canvases.forEach((src, i) => {
    const flat = document.createElement("canvas");
    flat.width = src.width;
    flat.height = src.height;
    const fctx = flat.getContext("2d")!;
    fctx.fillStyle = "#ffffff";
    fctx.fillRect(0, 0, flat.width, flat.height);
    fctx.drawImage(src, 0, 0);
    const b64 = flat.toDataURL("image/jpeg", quality).split(",")[1] || "";
    const bin = atob(b64);
    const jpeg = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) jpeg[k] = bin.charCodeAt(k);

    const s = Math.min(page.w / flat.width, page.h / flat.height);
    const dw = (flat.width * s).toFixed(2);
    const dh = (flat.height * s).toFixed(2);
    const ox = ((page.w - flat.width * s) / 2).toFixed(2);
    const oy = ((page.h - flat.height * s) / 2).toFixed(2);
    const p = pageObj(i);

    offsets[p] = offset;
    pushStr(
      `${p} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.w.toFixed(2)} ${page.h.toFixed(2)}] /Resources << /XObject << /Im0 ${p + 1} 0 R >> >> /Contents ${p + 2} 0 R >>\nendobj\n`
    );
    offsets[p + 1] = offset;
    pushStr(
      `${p + 1} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${flat.width} /Height ${flat.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`
    );
    pushBytes(jpeg);
    pushStr("\nendstream\nendobj\n");
    const content = `q ${dw} 0 0 ${dh} ${ox} ${oy} cm /Im0 Do Q\n`;
    offsets[p + 2] = offset;
    pushStr(`${p + 2} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`);
  });

  const xref = offset;
  pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(chunks.reduce((s, c) => s + c.length, 0));
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return new Blob([out], { type: "application/pdf" });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
