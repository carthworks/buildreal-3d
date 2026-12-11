"use client";

/**
 * Floor plan miniature drawn onto export canvases (3D render PNG, presentation
 * PDF). Uses the 2D editor's own renderer, so the inset matches the editor.
 */
import { BuildingProject, FloorData } from "@/types/building";
import { computeFloorBounds } from "@/lib/autoFurnish";
import { fitView } from "@/components/editor/plan/geometry";
import { Theme, renderPlan } from "@/components/editor/plan/renderPlan";
import { DisplayUnit, fmtArea } from "@/components/editor/plan/units";

export interface MiniatureBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function hasPlan(floor: FloorData | undefined): floor is FloorData {
  return !!floor && floor.walls.length + floor.rooms.length > 0;
}

/** Floors worth showing, ground first. */
export function planFloors(project: BuildingProject, max = 3): FloorData[] {
  return [...project.floors].filter(hasPlan).sort((a, b) => a.level - b.level).slice(0, max);
}

/** Height a card needs at width w so the plan is not letterboxed much. */
export function miniatureHeightFor(floor: FloorData, w: number, headerRatio = 0.16): number {
  const b = computeFloorBounds(floor);
  const aspect = Math.max(0.45, Math.min(1.6, (b.maxZ - b.minZ) / Math.max(1, b.maxX - b.minX)));
  return Math.round(w * aspect * 0.92 + w * headerRatio);
}

/**
 * Draws a titled card containing the plan of `floor` into `box`.
 * Returns false (and draws nothing) when the floor is empty.
 */
export function drawPlanMiniature(
  ctx: CanvasRenderingContext2D,
  box: MiniatureBox,
  floor: FloorData,
  opts: {
    title?: string;
    theme?: Theme;
    unit?: DisplayUnit;
    accent?: string;
    /** card shadow, for insets over a photo/render */
    shadow?: boolean;
    /** room label detail inside the card */
    labelMode?: "compact" | "names";
  } = {}
): boolean {
  if (!hasPlan(floor) || box.w < 80 || box.h < 80) return false;
  const theme = opts.theme ?? "light";
  const unit = opts.unit ?? "ft";
  const accent = opts.accent ?? "#f59e0b";
  const light = theme === "light";

  const s = Math.max(0.7, Math.min(2.2, box.w / 340)); // type scale
  const r = 10 * s;
  const pad = Math.round(10 * s);
  const headerH = Math.round(30 * s);

  ctx.save();
  // Card
  if (opts.shadow) {
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 18 * s;
    ctx.shadowOffsetY = 4 * s;
  }
  roundRect(ctx, box.x, box.y, box.w, box.h, r);
  ctx.fillStyle = light ? "rgba(248,250,252,0.97)" : "rgba(15,18,24,0.94)";
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = light ? "rgba(15,23,42,0.18)" : "rgba(255,255,255,0.14)";
  ctx.lineWidth = Math.max(1, s);
  ctx.stroke();

  // Header: accent tick, title, area
  ctx.fillStyle = accent;
  ctx.fillRect(box.x + pad, box.y + pad + 2 * s, 3 * s, headerH - pad - 4 * s);
  const area = floor.rooms.reduce(
    (sum, rm) => sum + (rm.bounds.maxX - rm.bounds.minX) * (rm.bounds.maxZ - rm.bounds.minZ),
    0
  );
  ctx.textBaseline = "middle";
  const ty = box.y + pad + (headerH - pad) / 2;
  ctx.textAlign = "right";
  ctx.font = `500 ${Math.round(10 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = light ? "#64748b" : "#94a3b8";
  const areaText = area > 0 ? fmtArea(area, unit) : "";
  // North arrow in the header, right-aligned, so it never covers the plan
  const nr = 6.5 * s;
  const nx = box.x + box.w - pad - nr;
  drawNorth(ctx, nx, ty, nr, light ? "#334155" : "#cbd5e1");
  const areaRight = nx - nr - 8 * s;
  ctx.textAlign = "right";
  ctx.fillText(areaText, areaRight, ty);
  const areaW = (box.x + box.w - pad) - areaRight + (areaText ? ctx.measureText(areaText).width + 8 * s : 0);
  ctx.textAlign = "left";
  ctx.font = `700 ${Math.round(11 * s)}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = light ? "#0f172a" : "#f1f5f9";
  const title = (opts.title ?? `${floor.name} plan`).toUpperCase();
  ctx.fillText(fit(ctx, title, box.w - pad * 2 - 10 * s - areaW), box.x + pad + 9 * s, ty);

  // Plan, rendered at 2x for crisp lines, then placed
  const px = box.x + pad;
  const py = box.y + headerH + 2 * s;
  const pw = Math.round(box.w - pad * 2);
  const ph = Math.round(box.h - headerH - pad - 2 * s);
  if (pw > 40 && ph > 40) {
    const k = 2;
    const off = document.createElement("canvas");
    off.width = pw * k;
    off.height = ph * k;
    const octx = off.getContext("2d");
    if (octx) {
      octx.scale(k, k);
      renderPlan(octx, {
        width: pw,
        height: ph,
        view: fitView(floor, pw, ph, Math.max(16, Math.min(pw, ph) * 0.1)),
        floor,
        theme,
        unit,
        showDimensions: pw >= 240,
        wallLabels: false,
        labelMode: opts.labelMode ?? "compact",
        showGrid: false,
        showNorth: false,
      });
      ctx.save();
      roundRect(ctx, px, py, pw, ph, 6 * s);
      ctx.clip();
      ctx.drawImage(off, px, py, pw, ph);
      ctx.restore();
    }
  }
  ctx.restore();
  return true;
}

function drawNorth(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1, r / 6);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.72);
  ctx.lineTo(x - r * 0.36, y + r * 0.45);
  ctx.lineTo(x, y + r * 0.18);
  ctx.lineTo(x + r * 0.36, y + r * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}
