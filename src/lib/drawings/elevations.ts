/**
 * Orthographic elevations generated from the building model: external walls,
 * doors and windows, floor slabs, balconies and the roof style, painted far to
 * near so nearer faces hide what is behind them.
 */
import { BuildingProject, FloorData, OpeningElement, WallElement } from "@/types/building";
import { bearingOf, zoneOfBearing, ZONE_NAMES } from "@/lib/analysis/vastu";

export type ElevationSide = "front" | "right" | "rear" | "left";

export const SIDE_LABEL: Record<ElevationSide, string> = {
  front: "Front elevation",
  right: "Right side elevation",
  rear: "Rear elevation",
  left: "Left side elevation",
};

type P = [number, number];

/** horizontal position on the sheet, and depth (bigger = nearer the viewer) */
const AXES: Record<ElevationSide, { h: (p: P) => number; d: (p: P) => number; facing: P }> = {
  front: { h: (p) => p[0], d: (p) => p[1], facing: [0, 1] }, // viewer at +z (plan bottom)
  right: { h: (p) => -p[1], d: (p) => p[0], facing: [1, 0] },
  rear: { h: (p) => -p[0], d: (p) => -p[1], facing: [0, -1] },
  left: { h: (p) => p[1], d: (p) => -p[0], facing: [-1, 0] },
};

const PLINTH_M = 0.45;

interface Item {
  depth: number;
  draw: (ctx: CanvasRenderingContext2D, X: (h: number) => number, Y: (y: number) => number) => void;
}

export interface ElevationOptions {
  /** fill colour for walls; defaults to the project's exterior wall colour, lightened */
  showLevels?: boolean;
}

function floorsInOrder(p: BuildingProject): { floor: FloorData; base: number }[] {
  const fl = [...p.floors].filter((f) => f.walls.length > 0).sort((a, b) => a.level - b.level);
  let y = 0;
  return fl.map((floor) => {
    const out = { floor, base: y };
    y += floor.wallHeight + floor.slabThickness;
    return out;
  });
}

/** Extents of the elevation in metres: [hMin, hMax], [yMin, yMax]. */
export function elevationExtents(p: BuildingProject, side: ElevationSide) {
  const ax = AXES[side];
  const fl = floorsInOrder(p);
  let hMin = Infinity;
  let hMax = -Infinity;
  for (const { floor } of fl)
    for (const w of floor.walls)
      for (const q of [w.start, w.end]) {
        hMin = Math.min(hMin, ax.h(q as P));
        hMax = Math.max(hMax, ax.h(q as P));
      }
  const top = fl.length ? fl[fl.length - 1].base + fl[fl.length - 1].floor.wallHeight + fl[fl.length - 1].floor.slabThickness : 3;
  const roofExtra = p.exterior.roofStyle === "pitched_tile" ? Math.min(3, (hMax - hMin) * 0.22) : p.exterior.roofStyle === "flat_parapet" ? 0.9 : 0.3;
  return { hMin: hMin - 0.8, hMax: hMax + 0.8, yMin: -PLINTH_M - 0.3, yMax: top + roofExtra + 0.3 };
}

/** Compass direction this elevation faces, e.g. "South". */
export function facingName(p: BuildingProject, side: ElevationSide): string {
  const f = AXES[side].facing;
  return ZONE_NAMES[zoneOfBearing(bearingOf(f[0], f[1], p.site?.northAngleDeg ?? 0))];
}

export function renderElevation(
  ctx: CanvasRenderingContext2D,
  box: { x: number; y: number; w: number; h: number },
  p: BuildingProject,
  side: ElevationSide,
  opts: ElevationOptions = {}
) {
  const ax = AXES[side];
  const ext = elevationExtents(p, side);
  const pad = 20;
  const levelGutter = opts.showLevels !== false ? 92 : 0;
  const scale = Math.min(
    (box.w - pad * 2 - levelGutter) / Math.max(1, ext.hMax - ext.hMin),
    (box.h - pad * 2) / Math.max(1, ext.yMax - ext.yMin)
  );
  const drawW = (ext.hMax - ext.hMin) * scale;
  const ox = box.x + pad + (box.w - pad * 2 - levelGutter - drawW) / 2;
  const X = (h: number) => ox + (h - ext.hMin) * scale;
  const Y = (y: number) => box.y + box.h - pad - (y - ext.yMin) * scale;

  const wallFill = lighten(p.exterior.wallColor || "#e8e2d6", 0.35);
  const line = "#1e293b";
  const fl = floorsInOrder(p);
  const items: Item[] = [];

  // Building width for ground/plinth
  let hMinB = Infinity;
  let hMaxB = -Infinity;

  for (const { floor, base } of fl) {
    const top = base + floor.wallHeight;
    for (const w of floor.walls) {
      if (!w.isExternal) continue;
      const corners = wallCorners(w);
      const hs = corners.map((c) => ax.h(c));
      const h0 = Math.min(...hs);
      const h1 = Math.max(...hs);
      hMinB = Math.min(hMinB, h0);
      hMaxB = Math.max(hMaxB, h1);
      const depth = (ax.d(w.start as P) + ax.d(w.end as P)) / 2;
      const dirH = ax.h(w.end as P) - ax.h(w.start as P);
      const L = Math.hypot(w.end[0] - w.start[0], w.end[1] - w.start[1]) || 1;
      const facesViewer = Math.abs(dirH) / L > 0.7;
      const ops = floor.openings.filter((o) => o.wallId === w.id);
      items.push({
        depth,
        draw: (c) => {
          c.fillStyle = facesViewer ? wallFill : shade(wallFill, 0.9);
          c.strokeStyle = line;
          c.lineWidth = 1.2;
          c.fillRect(X(h0), Y(top), X(h1) - X(h0), Y(base) - Y(top));
          c.strokeRect(X(h0), Y(top), X(h1) - X(h0), Y(base) - Y(top));
          if (!facesViewer) return;
          for (const o of ops) drawOpening(c, X, Y, ax.h, w, o, base);
        },
      });
    }

    // Slab band on top of this floor
    const hs = floor.walls.filter((w) => w.isExternal).flatMap((w) => wallCorners(w).map((c) => ax.h(c)));
    if (hs.length) {
      const h0 = Math.min(...hs) - 0.05;
      const h1 = Math.max(...hs) + 0.05;
      const nearest = Math.max(...floor.walls.flatMap((w) => [ax.d(w.start as P), ax.d(w.end as P)]));
      items.push({
        depth: nearest + 0.01,
        draw: (c) => {
          c.fillStyle = "#cbd5e1";
          c.strokeStyle = line;
          c.lineWidth = 1.2;
          c.fillRect(X(h0), Y(top + floor.slabThickness), X(h1) - X(h0), Y(top) - Y(top + floor.slabThickness));
          c.strokeRect(X(h0), Y(top + floor.slabThickness), X(h1) - X(h0), Y(top) - Y(top + floor.slabThickness));
        },
      });
    }

    // Balconies: slab edge + railing
    for (const b of floor.balconies) {
      const cs: P[] = [
        [b.bounds.minX, b.bounds.minZ],
        [b.bounds.maxX, b.bounds.minZ],
        [b.bounds.maxX, b.bounds.maxZ],
        [b.bounds.minX, b.bounds.maxZ],
      ];
      const h0 = Math.min(...cs.map(ax.h));
      const h1 = Math.max(...cs.map(ax.h));
      const depth = Math.max(...cs.map(ax.d)) + 0.02;
      const rail = 1.05;
      items.push({
        depth,
        draw: (c) => {
          c.strokeStyle = line;
          c.lineWidth = 1.2;
          c.fillStyle = "#cbd5e1";
          c.fillRect(X(h0), Y(base), X(h1) - X(h0), Y(base - 0.15) - Y(base));
          c.strokeRect(X(h0), Y(base), X(h1) - X(h0), Y(base - 0.15) - Y(base));
          if (b.railingStyle === "glass") {
            c.fillStyle = "rgba(125,183,214,0.35)";
            c.fillRect(X(h0), Y(base + rail), X(h1) - X(h0), Y(base) - Y(base + rail));
          } else {
            c.beginPath();
            for (let h = h0; h <= h1 + 1e-6; h += 0.12) {
              c.moveTo(X(h), Y(base));
              c.lineTo(X(h), Y(base + rail));
            }
            c.lineWidth = 0.6;
            c.stroke();
            c.lineWidth = 1.2;
          }
          c.beginPath();
          c.moveTo(X(h0), Y(base + rail));
          c.lineTo(X(h1), Y(base + rail));
          c.stroke();
          c.strokeRect(X(h0), Y(base + rail), X(h1) - X(h0), Y(base) - Y(base + rail));
        },
      });
    }
  }

  // Painter's order: far to near
  items.sort((a, b) => a.depth - b.depth);

  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();

  // Sky-free white sheet: ground and plinth first
  if (Number.isFinite(hMinB)) {
    ctx.fillStyle = "#e7e5e4";
    ctx.fillRect(X(hMinB - 0.1), Y(0), X(hMaxB + 0.1) - X(hMinB - 0.1), Y(-PLINTH_M) - Y(0));
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(X(hMinB - 0.1), Y(0), X(hMaxB + 0.1) - X(hMinB - 0.1), Y(-PLINTH_M) - Y(0));
  }
  for (const it of items) it.draw(ctx, X, Y);

  // Roof on the top floor
  const topFl = fl[fl.length - 1];
  if (topFl && Number.isFinite(hMinB)) {
    const roofBase = topFl.base + topFl.floor.wallHeight + topFl.floor.slabThickness;
    const hs = topFl.floor.walls.filter((w) => w.isExternal).flatMap((w) => wallCorners(w).map((c) => ax.h(c)));
    const h0 = Math.min(...hs);
    const h1 = Math.max(...hs);
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.4;
    if (p.exterior.roofStyle === "flat_parapet") {
      ctx.fillStyle = wallFill;
      ctx.fillRect(X(h0), Y(roofBase + 0.9), X(h1) - X(h0), Y(roofBase) - Y(roofBase + 0.9));
      ctx.strokeRect(X(h0), Y(roofBase + 0.9), X(h1) - X(h0), Y(roofBase) - Y(roofBase + 0.9));
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(X(h0 - 0.05), Y(roofBase + 0.98), X(h1 + 0.05) - X(h0 - 0.05), Y(roofBase + 0.9) - Y(roofBase + 0.98));
    } else if (p.exterior.roofStyle === "modern_overhang") {
      const o = 0.6;
      ctx.fillStyle = shade(p.exterior.trimColor || "#334155", 1);
      ctx.fillRect(X(h0 - o), Y(roofBase + 0.28), X(h1 + o) - X(h0 - o), Y(roofBase) - Y(roofBase + 0.28));
      ctx.strokeRect(X(h0 - o), Y(roofBase + 0.28), X(h1 + o) - X(h0 - o), Y(roofBase) - Y(roofBase + 0.28));
    } else {
      const o = 0.45;
      const rise = Math.min(3, (h1 - h0) * 0.22);
      const inset = rise * 1.2;
      ctx.fillStyle = p.exterior.roofColor || "#9a3412";
      ctx.beginPath();
      ctx.moveTo(X(h0 - o), Y(roofBase));
      ctx.lineTo(X(h1 + o), Y(roofBase));
      ctx.lineTo(X(Math.max((h0 + h1) / 2, h1 - inset)), Y(roofBase + rise));
      ctx.lineTo(X(Math.min((h0 + h1) / 2, h0 + inset)), Y(roofBase + rise));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Ground line
  if (Number.isFinite(hMinB)) {
    ctx.strokeStyle = line;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(X(ext.hMin), Y(-PLINTH_M));
    ctx.lineTo(X(ext.hMax), Y(-PLINTH_M));
    ctx.stroke();
    // hatch below ground
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let h = ext.hMin; h < ext.hMax; h += 0.35) {
      ctx.moveTo(X(h), Y(-PLINTH_M));
      ctx.lineTo(X(h - 0.2), Y(-PLINTH_M - 0.2));
    }
    ctx.stroke();
  }

  // Level marks on the right
  if (opts.showLevels !== false && fl.length) {
    const lx = X(ext.hMax) + 8;
    const marks: { y: number; label: string }[] = [{ y: -PLINTH_M, label: "GL" }];
    fl.forEach(({ floor, base }) => marks.push({ y: base, label: `${floor.name.replace(/ floor/i, " FL")}` }));
    const last = fl[fl.length - 1];
    marks.push({ y: last.base + last.floor.wallHeight + last.floor.slabThickness, label: "Roof" });
    ctx.font = "600 11px Inter, system-ui, sans-serif";
    ctx.textBaseline = "middle";
    for (const m of marks) {
      const yy = Y(m.y);
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 0.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(X(ext.hMax) - 30, yy);
      ctx.lineTo(lx, yy);
      ctx.stroke();
      ctx.setLineDash([]);
      // level triangle
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.moveTo(lx, yy);
      ctx.lineTo(lx + 6, yy - 6);
      ctx.lineTo(lx + 12, yy);
      ctx.closePath();
      ctx.fill();
      const v = m.y.toFixed(2);
      ctx.fillStyle = "#0f172a";
      ctx.textAlign = "left";
      ctx.fillText(`${m.y >= 0 ? "+" : ""}${v}`, lx + 15, yy - 6);
      ctx.fillStyle = "#64748b";
      ctx.fillText(m.label, lx + 15, yy + 7);
    }
  }
  ctx.restore();
}

function wallCorners(w: WallElement): P[] {
  const dx = w.end[0] - w.start[0];
  const dz = w.end[1] - w.start[1];
  const L = Math.hypot(dx, dz) || 1;
  const nx = (-dz / L) * (w.thickness / 2);
  const nz = (dx / L) * (w.thickness / 2);
  return [
    [w.start[0] + nx, w.start[1] + nz],
    [w.end[0] + nx, w.end[1] + nz],
    [w.end[0] - nx, w.end[1] - nz],
    [w.start[0] - nx, w.start[1] - nz],
  ];
}

function drawOpening(
  c: CanvasRenderingContext2D,
  X: (h: number) => number,
  Y: (y: number) => number,
  H: (p: P) => number,
  w: WallElement,
  o: OpeningElement,
  base: number
) {
  const L = Math.hypot(w.end[0] - w.start[0], w.end[1] - w.start[1]) || 1;
  const ux = (w.end[0] - w.start[0]) / L;
  const uz = (w.end[1] - w.start[1]) / L;
  const a: P = [w.start[0] + ux * (o.offset - o.width / 2), w.start[1] + uz * (o.offset - o.width / 2)];
  const b: P = [w.start[0] + ux * (o.offset + o.width / 2), w.start[1] + uz * (o.offset + o.width / 2)];
  const h0 = Math.min(H(a), H(b));
  const h1 = Math.max(H(a), H(b));
  const y0 = base + o.sillHeight;
  const y1 = y0 + o.height;
  c.save();
  if (o.type === "window") {
    c.fillStyle = "#bfdbeb";
    c.fillRect(X(h0), Y(y1), X(h1) - X(h0), Y(y0) - Y(y1));
    c.strokeStyle = "#1e293b";
    c.lineWidth = 1.2;
    c.strokeRect(X(h0), Y(y1), X(h1) - X(h0), Y(y0) - Y(y1));
    c.lineWidth = 0.8;
    c.beginPath();
    const mid = (h0 + h1) / 2;
    c.moveTo(X(mid), Y(y1));
    c.lineTo(X(mid), Y(y0));
    c.stroke();
    // sill
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(X(h0 - 0.08), Y(y0));
    c.lineTo(X(h1 + 0.08), Y(y0));
    c.stroke();
    // sunshade (chajja) for external windows
    c.fillStyle = "#94a3b8";
    c.fillRect(X(h0 - 0.15), Y(y1 + 0.32), X(h1 + 0.15) - X(h0 - 0.15), Y(y1 + 0.22) - Y(y1 + 0.32));
  } else {
    c.fillStyle = o.variant === "sliding" ? "#bfdbeb" : "#a47148";
    c.fillRect(X(h0), Y(y1), X(h1) - X(h0), Y(y0) - Y(y1));
    c.strokeStyle = "#1e293b";
    c.lineWidth = 1.2;
    c.strokeRect(X(h0), Y(y1), X(h1) - X(h0), Y(y0) - Y(y1));
    c.lineWidth = 0.7;
    const inset = (X(h1) - X(h0)) * 0.12;
    c.strokeRect(X(h0) + inset, Y(y1) + inset, X(h1) - X(h0) - inset * 2, Y(y0) - Y(y1) - inset * 2);
    if (o.variant === "double" || o.variant === "main_entry") {
      c.beginPath();
      c.moveTo((X(h0) + X(h1)) / 2, Y(y1));
      c.lineTo((X(h0) + X(h1)) / 2, Y(y0));
      c.stroke();
    }
  }
  c.restore();
}

function hexToRgb(hex: string): [number, number, number] {
  const m = hex.replace("#", "").match(/^([0-9a-f]{6})$/i);
  if (!m) return [232, 226, 214];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function lighten(hex: string, t: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${Math.round(r + (255 - r) * t)},${Math.round(g + (255 - g) * t)},${Math.round(b + (255 - b) * t)})`;
}
function shade(color: string, k: number): string {
  const m = color.match(/rgb\((\d+),(\d+),(\d+)\)/);
  const [r, g, b] = m ? [Number(m[1]), Number(m[2]), Number(m[3])] : hexToRgb(color);
  return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
}
