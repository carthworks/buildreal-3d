import type { BrandSettings } from "@/types/settings";

const FONT = "Inter, 'Segoe UI', system-ui, -apple-system, Arial, sans-serif";

export interface CardContent {
  title: string;
  subtitle: string;
  brand: BrandSettings;
  logo: HTMLImageElement | null;
}

export function loadLogo(dataUrl: string): Promise<HTMLImageElement | null> {
  if (!dataUrl) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

/** Shrinks text until it fits the given width. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number): number {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (s > 10 && ctx.measureText(text).width > maxW) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

function drawLogo(ctx: CanvasRenderingContext2D, logo: HTMLImageElement, x: number, y: number, h: number, align: "left" | "center") {
  const w = (logo.naturalWidth / Math.max(1, logo.naturalHeight)) * h;
  ctx.drawImage(logo, align === "center" ? x - w / 2 : x, y, w, h);
}

/**
 * Title overlay on the opening shot: dark gradient at the bottom with the project
 * name, subtitle and brand. alpha 0..1 fades it in and out.
 */
export function drawTitleOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, alpha: number, c: CardContent) {
  if (alpha <= 0) return;
  const u = Math.min(w, h) / 100; // 1% of the short side
  ctx.save();
  ctx.globalAlpha = alpha;
  const gh = h * 0.42;
  const grad = ctx.createLinearGradient(0, h - gh, 0, h);
  grad.addColorStop(0, "rgba(10,12,18,0)");
  grad.addColorStop(1, "rgba(10,12,18,0.82)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, h - gh, w, gh);

  const pad = 6 * u;
  const maxW = w - pad * 2;
  let y = h - pad;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  const brandLine = [c.brand.brandName, c.brand.brandAccentText].filter(Boolean).join(" ") +
    (c.brand.firmName ? `  ·  ${c.brand.firmName}` : "");
  const bs = fitFont(ctx, brandLine, 600, 3.2 * u, maxW);
  ctx.fillStyle = c.brand.brandColor || "#f59e0b";
  ctx.fillText(brandLine, pad, y);
  y -= bs * 1.8;

  if (c.subtitle) {
    const ss = fitFont(ctx, c.subtitle, 400, 4 * u, maxW);
    ctx.fillStyle = "rgba(240,242,246,0.92)";
    ctx.fillText(c.subtitle, pad, y);
    y -= ss * 1.5;
  }
  const ts = fitFont(ctx, c.title, 700, 8 * u, maxW);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(c.title, pad, y);
  y -= ts * 1.15;

  if (c.logo) drawLogo(ctx, c.logo, pad, y - 7 * u, 7 * u, "left");
  ctx.restore();
}

/** Small brand label in the top-left corner during the shots. */
export function drawBrandBug(ctx: CanvasRenderingContext2D, w: number, h: number, alpha: number, c: CardContent) {
  if (alpha <= 0) return;
  const u = Math.min(w, h) / 100;
  const text = [c.brand.brandName, c.brand.brandAccentText].filter(Boolean).join(" ") || "BuildReal 3D";
  ctx.save();
  ctx.globalAlpha = alpha * 0.9;
  ctx.font = `600 ${2.6 * u}px ${FONT}`;
  const tw = ctx.measureText(text).width;
  const x = 3.5 * u;
  const y = 3.5 * u;
  const ph = 5 * u;
  const dot = 1.1 * u;
  const pw = tw + 3 * u + dot * 2 + 1.2 * u;
  ctx.fillStyle = "rgba(10,12,18,0.6)";
  ctx.beginPath();
  ctx.roundRect(x, y, pw, ph, ph / 2);
  ctx.fill();
  ctx.fillStyle = c.brand.brandColor || "#f59e0b";
  ctx.beginPath();
  ctx.arc(x + 1.5 * u + dot, y + ph / 2, dot, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + 1.5 * u + dot * 2 + 1.2 * u, y + ph / 2 + u * 0.1);
  ctx.restore();
}

/** Closing card with brand, designer and contact details. */
export function drawEndCard(ctx: CanvasRenderingContext2D, w: number, h: number, alpha: number, c: CardContent) {
  if (alpha <= 0) return;
  const u = Math.min(w, h) / 100;
  const b = c.brand;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#14171f";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = b.brandColor || "#f59e0b";
  ctx.fillRect(0, h - 1.2 * u, w, 1.2 * u);

  const maxW = w * 0.84;
  const lines: { text: string; weight: number; size: number; color: string; gap: number }[] = [];
  const brandName = [b.brandName, b.brandAccentText].filter(Boolean).join(" ");
  if (b.firmName || brandName) lines.push({ text: b.firmName || brandName, weight: 700, size: 7 * u, color: "#ffffff", gap: 1.6 });
  if (b.brandTagline) lines.push({ text: b.brandTagline, weight: 400, size: 3.6 * u, color: "#c3cbd6", gap: 2.6 });
  const designer = [b.designerName, b.designerRole].filter(Boolean).join(" · ");
  if (designer) lines.push({ text: designer, weight: 400, size: 3.4 * u, color: "#c3cbd6", gap: 2.2 });
  const contact = [b.phone, b.email].filter(Boolean);
  contact.forEach((t) => lines.push({ text: t, weight: 600, size: 4.4 * u, color: b.brandColor || "#f59e0b", gap: 1.5 }));
  if (b.website) lines.push({ text: b.website, weight: 600, size: 4.4 * u, color: "#ffffff", gap: 1.5 });
  if (b.location) lines.push({ text: b.location, weight: 400, size: 3.2 * u, color: "#9aa4b2", gap: 1.5 });

  const logoH = c.logo ? 12 * u : 0;
  const sizes = lines.map((l) => fitFont(ctx, l.text, l.weight, l.size, maxW));
  const blockH = logoH + (c.logo ? 4 * u : 0) + lines.reduce((acc, l, i) => acc + sizes[i] * l.gap, 0);
  let y = (h - blockH) / 2;
  if (c.logo) {
    drawLogo(ctx, c.logo, w / 2, y, logoH, "center");
    y += logoH + 4 * u;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  lines.forEach((l, i) => {
    ctx.font = `${l.weight} ${sizes[i]}px ${FONT}`;
    ctx.fillStyle = l.color;
    ctx.fillText(l.text, w / 2, y);
    y += sizes[i] * l.gap;
  });
  ctx.restore();
}
