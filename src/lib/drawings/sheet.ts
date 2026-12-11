/** Shared sheet layout for exported drawings and reports: border, title strip, tables. */

export interface SheetInfo {
  brand: string;
  firm: string;
  designer: string;
  project: string;
  sheetTitle: string;
  sheetNo: string;
  note?: string;
  accent?: string;
}

export const SHEET_W = 2480; // A3/A4 landscape ratio, ~150 dpi at A4, ~106 dpi at A3
export const SHEET_H = 1754;

/** Draws border + bottom title strip; returns the drawable content box. */
export function drawSheetFrame(ctx: CanvasRenderingContext2D, info: SheetInfo) {
  const W = SHEET_W;
  const H = SHEET_H;
  const m = 44;
  const strip = 120;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 3;
  ctx.strokeRect(m, m, W - m * 2, H - m * 2);

  const sy = H - m - strip;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(m, sy);
  ctx.lineTo(W - m, sy);
  ctx.stroke();

  const cols = [m, m + 560, m + 1240, m + 1760, W - m];
  for (let i = 1; i < cols.length - 1; i++) {
    ctx.beginPath();
    ctx.moveTo(cols[i], sy);
    ctx.lineTo(cols[i], H - m);
    ctx.stroke();
  }
  ctx.fillStyle = info.accent ?? "#f59e0b";
  ctx.fillRect(m, sy, 8, strip);

  const cell = (i: number, label: string, value: string, sub?: string) => {
    const x = cols[i] + 26;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#64748b";
    ctx.font = "600 20px Inter, system-ui, sans-serif";
    ctx.fillText(label.toUpperCase(), x, sy + 36);
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 30px Inter, system-ui, sans-serif";
    ctx.fillText(fit(ctx, value, cols[i + 1] - cols[i] - 46), x, sy + 74);
    if (sub) {
      ctx.fillStyle = "#475569";
      ctx.font = "500 20px Inter, system-ui, sans-serif";
      ctx.fillText(fit(ctx, sub, cols[i + 1] - cols[i] - 46), x, sy + 104);
    }
  };
  cell(0, info.brand, info.firm, info.designer);
  cell(1, "Project", info.project, info.note);
  cell(2, "Sheet", info.sheetTitle, new Date().toLocaleDateString("en-IN"));
  cell(3, "Sheet no.", info.sheetNo, "Not to scale. Verify on site.");

  return { x: m + 30, y: m + 30, w: W - m * 2 - 60, h: sy - m - 60 };
}

export function sheetTitle(ctx: CanvasRenderingContext2D, x: number, y: number, title: string, sub?: string) {
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 34px Inter, system-ui, sans-serif";
  ctx.fillText(title.toUpperCase(), x, y);
  if (sub) {
    ctx.fillStyle = "#64748b";
    ctx.font = "500 22px Inter, system-ui, sans-serif";
    ctx.fillText(sub, x, y + 32);
  }
}

export interface Column {
  label: string;
  width: number;
  align?: "left" | "right" | "center";
}

/** Draws a ruled table; returns the y after the last row. Rows starting with "§" are group headers. */
export function drawTable(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cols: Column[],
  rows: string[][],
  opts: { rowH?: number; font?: number; boldRows?: number[] } = {}
): number {
  const rowH = opts.rowH ?? 40;
  const fs = opts.font ?? 20;
  const W = cols.reduce((s, c) => s + c.width, 0);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(x, y, W, rowH);
  let cx = x;
  ctx.textBaseline = "middle";
  ctx.font = `700 ${fs}px Inter, system-ui, sans-serif`;
  for (const c of cols) {
    ctx.fillStyle = "#ffffff";
    textIn(ctx, c.label, cx, y, c.width, rowH, c.align);
    cx += c.width;
  }
  let yy = y + rowH;
  rows.forEach((r, i) => {
    const group = r[0]?.startsWith("§");
    if (group) {
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(x, yy, W, rowH);
      ctx.fillStyle = "#0f172a";
      ctx.font = `700 ${fs}px Inter, system-ui, sans-serif`;
      textIn(ctx, r[0].slice(1), x, yy, W, rowH, "left");
    } else {
      const bold = opts.boldRows?.includes(i);
      ctx.font = `${bold ? 700 : 500} ${fs}px Inter, system-ui, sans-serif`;
      let cx2 = x;
      cols.forEach((c, k) => {
        ctx.fillStyle = bold ? "#0f172a" : "#334155";
        textIn(ctx, r[k] ?? "", cx2, yy, c.width, rowH, c.align);
        cx2 += c.width;
      });
    }
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, yy + rowH);
    ctx.lineTo(x + W, yy + rowH);
    ctx.stroke();
    yy += rowH;
  });
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, W, yy - y);
  return yy;
}

function textIn(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, h: number, align: Column["align"] = "left") {
  const pad = 14;
  const t = fit(ctx, s, w - pad * 2);
  ctx.textAlign = align;
  const tx = align === "right" ? x + w - pad : align === "center" ? x + w / 2 : x + pad;
  ctx.fillText(t, tx, y + h / 2 + 1);
}

export function fit(ctx: CanvasRenderingContext2D, s: string, max: number): string {
  if (ctx.measureText(s).width <= max) return s;
  let t = s;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

export function newSheet(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = SHEET_W;
  c.height = SHEET_H;
  return [c, c.getContext("2d")!];
}
