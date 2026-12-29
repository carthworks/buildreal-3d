/**
 * Draws the plan onto a 2D canvas. Pure: everything it needs is passed in, so
 * the same function renders the live editor and the PNG/PDF export.
 */
import {
  ColumnElement,
  FloorData,
  OpeningElement,
  RoomType,
  StaircaseElement,
  VehicleItem,
  WallElement,
} from "@/types/building";
import { computeFloorBounds } from "@/lib/autoFurnish";
import {
  Pt,
  SnapResult,
  VEHICLE_DIMS,
  View,
  gridSteps,
  openingSegment,
  roomCorners,
  stairLocalToWorld,
  staircaseLocalRects,
  staircaseRotateHandle,
  toScreen,
  vehicleRotateHandle,
  wallLength,
} from "./geometry";
import { DisplayUnit, fmtArea, fmtLen } from "./units";
import { zoneOfPoint } from "@/lib/analysis/vastu";

export type Theme = "light" | "dark";

export const ROOM_COLORS: Record<RoomType, string> = {
  living: "#fbbf24",
  bedroom: "#60a5fa",
  kitchen: "#f87171",
  bathroom: "#22d3ee",
  dining: "#c084fc",
  balcony: "#34d399",
  utility: "#94a3b8",
  parking: "#f59e0b",
  hallway: "#a3a3a3",
  porch: "#a3e635",
  terrace: "#2dd4bf",
};

export type Preview =
  | { kind: "wall"; a: Pt; b: Pt; thickness: number; isExternal: boolean; lengthText?: string }
  | { kind: "room"; a: Pt; b: Pt; type: RoomType }
  | { kind: "opening"; wallId: string; offset: number; width: number; type: "door" | "window" }
  | { kind: "column"; pos: Pt; width: number; depth: number; shape: "square" | "round" }
  | { kind: "staircase"; stair: StaircaseElement }
  | { kind: "measure"; a: Pt; b: Pt };

export interface RenderOptions {
  width: number;
  height: number;
  view: View;
  floor: FloorData;
  theme: Theme;
  unit: DisplayUnit;
  showDimensions: boolean;
  showGrid: boolean;
  underlay?: { img: HTMLImageElement; opacity: number; ppm: number; offsetX: number; offsetZ: number } | null;
  selection?: { kind: string; id: string } | null;
  hover?: { kind: string; id: string } | null;
  preview?: Preview | null;
  snap?: SnapResult | null;
  /** first point of the current wall chain (closing target) */
  chainStart?: Pt | null;
  titleBlock?: { title: string; lines: string[] } | null;
  showNorth?: boolean;
  /** Room label detail: full (name, size, area) · compact (name, area) · names. Default full. */
  labelMode?: "full" | "compact" | "names";
  /** Length labels on individual walls (default true; miniatures turn them off). */
  wallLabels?: boolean;
  /** Where North points, degrees clockwise from plan-up; rotates the north arrow. */
  northAngleDeg?: number;
  /** Draw the 3×3 Vastu zone grid over the floor. */
  vastuGrid?: boolean;
  /** Another floor (usually the one below) drawn faintly as a tracing guide. */
  ghostFloor?: FloorData | null;
}

const C = {
  light: {
    bg: "#f8fafc",
    gridMinor: "rgba(15,23,42,0.045)",
    gridMajor: "rgba(15,23,42,0.10)",
    wallExt: "#1e293b",
    wallInt: "#475569",
    text: "#0f172a",
    sub: "#64748b",
    dim: "#334155",
    accent: "#f59e0b",
    sel: "#f59e0b",
    hover: "#fbbf24",
    door: "#ea580c",
    window: "#0284c7",
    chip: "rgba(15,23,42,0.88)",
    chipText: "#ffffff",
  },
  dark: {
    bg: "#0f1218",
    gridMinor: "rgba(148,163,184,0.06)",
    gridMajor: "rgba(148,163,184,0.14)",
    wallExt: "#e2e8f0",
    wallInt: "#94a3b8",
    text: "#f1f5f9",
    sub: "#94a3b8",
    dim: "#cbd5e1",
    accent: "#f59e0b",
    sel: "#fbbf24",
    hover: "#fcd34d",
    door: "#fb923c",
    window: "#38bdf8",
    chip: "rgba(245,158,11,0.95)",
    chipText: "#0b0f17",
  },
};

export function renderPlan(ctx: CanvasRenderingContext2D, o: RenderOptions) {
  const c = C[o.theme];
  const S = (p: Pt) => toScreen(o.view, p);
  const sc = o.view.scale;

  ctx.save();
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, o.width, o.height);

  if (o.showGrid) drawGrid(ctx, o, c);

  // Underlay image (uploaded drawing)
  if (o.underlay) {
    const { img, opacity, ppm, offsetX, offsetZ } = o.underlay;
    const wM = img.naturalWidth / ppm;
    const hM = img.naturalHeight / ppm;
    const [x, y] = S([offsetX - wM / 2, offsetZ - hM / 2]);
    ctx.globalAlpha = opacity;
    ctx.drawImage(img, x, y, wM * sc, hM * sc);
    ctx.globalAlpha = 1;
  }

  if (o.ghostFloor) drawGhostFloor(ctx, o, o.ghostFloor);

  // Rooms (fills + labels)
  for (const r of o.floor.rooms) {
    const [x1, y1] = S([r.bounds.minX, r.bounds.minZ]);
    const [x2, y2] = S([r.bounds.maxX, r.bounds.maxZ]);
    const col = ROOM_COLORS[r.type] ?? "#94a3b8";
    const isSel = o.selection?.kind === "room" && o.selection.id === r.id;
    const isHover = o.hover?.kind === "room" && o.hover.id === r.id;
    ctx.fillStyle = withAlpha(col, o.theme === "light" ? (isSel ? 0.3 : 0.17) : isSel ? 0.28 : 0.14);
    ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    if (isSel || isHover) {
      ctx.strokeStyle = isSel ? c.sel : withAlpha(c.hover, 0.8);
      ctx.lineWidth = isSel ? 2 : 1.5;
      ctx.setLineDash(isSel ? [] : [5, 4]);
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
      ctx.setLineDash([]);
    }
  }

  if (o.vastuGrid) drawVastuGrid(ctx, o, c);

  // Walls: poché fill drawn as thick lines with square caps (clean corners)
  for (const w of o.floor.walls) drawWall(ctx, o, c, w);

  // Openings
  for (const op of o.floor.openings) drawOpening(ctx, o, c, op, false);

  // Staircases (under room labels? no — draw clearly above walls/openings)
  for (const st of o.floor.staircases) drawStaircase(ctx, o, c, st, false);

  // Structural columns (drawn above walls so they read crisply at intersections)
  o.floor.columns.forEach((col, i) => drawColumn(ctx, o, c, col, `C${i + 1}`, false));

  // Room labels on top of walls (drawn under vehicles so cars stay crisp and grabbable)
  for (const r of o.floor.rooms) {
    const [x1, y1] = S([r.bounds.minX, r.bounds.minZ]);
    const [x2, y2] = S([r.bounds.maxX, r.bounds.maxZ]);
    const w = x2 - x1;
    const h = y2 - y1;
    if (w < 34 || h < 22) continue;
    const cx = (x1 + x2) / 2;
    const hasVehicle =
      r.type === "parking" &&
      o.floor.vehicles.some(
        (v) =>
          v.roomId === r.id ||
          (v.position[0] >= r.bounds.minX &&
            v.position[0] <= r.bounds.maxX &&
            v.position[2] >= r.bounds.minZ &&
            v.position[2] <= r.bounds.maxZ)
      );
    const fs = Math.max(10, Math.min(15, sc * 0.3));
    const cy = hasVehicle && h > 55 ? y1 + fs + 8 : (y1 + y2) / 2;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = c.text;
    ctx.font = `600 ${fs}px Inter, system-ui, sans-serif`;
    const mode = o.labelMode ?? "full";
    if (mode !== "full") {
      const rw = r.bounds.maxX - r.bounds.minX;
      const rd = r.bounds.maxZ - r.bounds.minZ;
      const showArea = mode === "compact" && h > 34;
      ctx.fillText(ellipsize(ctx, r.name, w - 6), cx, cy - (showArea ? fs * 0.5 : 0));
      if (showArea) {
        ctx.fillStyle = c.sub;
        ctx.font = `500 ${fs - 2}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillText(ellipsize(ctx, fmtArea(rw * rd, o.unit), w - 6), cx, cy + fs * 0.65);
      }
      continue;
    }
    ctx.fillText(ellipsize(ctx, r.name, w - 8), cx, cy - (h > 46 && !hasVehicle ? fs * 0.55 : 0));
    if (h > 46 && !hasVehicle) {
      const rw = r.bounds.maxX - r.bounds.minX;
      const rd = r.bounds.maxZ - r.bounds.minZ;
      ctx.fillStyle = c.sub;
      ctx.font = `500 ${fs - 2}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillText(ellipsize(ctx, `${fmtLen(rw, o.unit)} × ${fmtLen(rd, o.unit)}`, w - 8), cx, cy + fs * 0.6);
      if (h > 70) ctx.fillText(fmtArea(rw * rd, o.unit), cx, cy + fs * 1.75);
    }
  }

  // Parked vehicles (drawn above room labels so cars stay crisp and grabbable)
  for (const v of o.floor.vehicles) drawVehicle(ctx, o, c, v);

  // Wall length labels (selected / hovered, or all when dimensions are on and zoomed in)
  for (const w of o.floor.walls) {
    const isSel = o.selection?.kind === "wall" && o.selection.id === w.id;
    const isHover = o.hover?.kind === "wall" && o.hover.id === w.id;
    const len = wallLength(w);
    if (isSel || isHover || (o.showDimensions && o.wallLabels !== false && sc * len > 70 && sc > 22)) {
      wallLabel(ctx, o, c, w, isSel);
    }
  }

  if (o.showDimensions) drawOverallDims(ctx, o, c);

  // Selection handles
  if (o.selection?.kind === "wall") {
    const w = o.floor.walls.find((x) => x.id === o.selection!.id);
    if (w) for (const e of [w.start, w.end]) handle(ctx, S(e), c, "circle");
  }
  if (o.selection?.kind === "room") {
    const r = o.floor.rooms.find((x) => x.id === o.selection!.id);
    if (r) for (const p of roomCorners(r)) handle(ctx, S(p), c, "square");
  }
  if (o.selection?.kind === "vehicle") {
    const v = o.floor.vehicles.find((x) => x.id === o.selection!.id);
    if (v) {
      const dims = VEHICLE_DIMS[v.type] ?? VEHICLE_DIMS.suv;
      const frontWorld: Pt = [
        v.position[0] + Math.sin(v.rotation) * (dims.length / 2),
        v.position[2] + Math.cos(v.rotation) * (dims.length / 2),
      ];
      const rh = S(vehicleRotateHandle(v, o.view));
      ctx.save();
      ctx.strokeStyle = c.sel;
      ctx.lineWidth = 1.5;
      line(ctx, S(frontWorld), rh);
      ctx.restore();
      handle(ctx, rh, c, "circle");
    }
  }
  if (o.selection?.kind === "staircase") {
    const st = o.floor.staircases.find((x) => x.id === o.selection!.id);
    if (st) {
      const rh = S(staircaseRotateHandle(st, o.view));
      ctx.save();
      ctx.strokeStyle = c.sel;
      ctx.lineWidth = 1.5;
      line(ctx, S(st.position), rh);
      ctx.restore();
      handle(ctx, rh, c, "circle");
    }
  }

  // Previews
  if (o.preview) drawPreview(ctx, o, c, o.preview);

  // Chain closing target
  if (o.chainStart) {
    const [x, y] = S(o.chainStart);
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Snap indicator + guides
  if (o.snap) drawSnap(ctx, o, c, o.snap);

  if (o.showNorth) drawNorth(ctx, o, c);
  if (o.titleBlock) drawTitleBlock(ctx, o, c, o.titleBlock);

  ctx.restore();
}

// ---------------------------------------------------------------------------

type Palette = (typeof C)["light"];

function drawGrid(ctx: CanvasRenderingContext2D, o: RenderOptions, c: Palette) {
  const { minor, major } = gridSteps(o.view.scale, o.unit);
  const x0 = -o.view.ox / o.view.scale;
  const x1 = (o.width - o.view.ox) / o.view.scale;
  const z0 = -o.view.oy / o.view.scale;
  const z1 = (o.height - o.view.oy) / o.view.scale;
  ctx.lineWidth = 1;
  for (const [step, color] of [
    [minor, c.gridMinor],
    [major, c.gridMajor],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (let x = Math.floor(x0 / step) * step; x <= x1; x += step) {
      const sx = Math.round(o.view.ox + x * o.view.scale) + 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, o.height);
    }
    for (let z = Math.floor(z0 / step) * step; z <= z1; z += step) {
      const sy = Math.round(o.view.oy + z * o.view.scale) + 0.5;
      ctx.moveTo(0, sy);
      ctx.lineTo(o.width, sy);
    }
    ctx.stroke();
  }
}

function drawWall(ctx: CanvasRenderingContext2D, o: RenderOptions, c: Palette, w: WallElement) {
  const a = toScreen(o.view, w.start);
  const b = toScreen(o.view, w.end);
  const isSel = o.selection?.kind === "wall" && o.selection.id === w.id;
  const isHover = o.hover?.kind === "wall" && o.hover.id === w.id;
  const t = Math.max(2.5, w.thickness * o.view.scale);
  ctx.lineCap = "square";
  if (isSel || isHover) {
    ctx.strokeStyle = withAlpha(isSel ? c.sel : c.hover, isSel ? 0.55 : 0.35);
    ctx.lineWidth = t + 6;
    line(ctx, a, b);
  }
  ctx.strokeStyle = w.isExternal ? c.wallExt : c.wallInt;
  ctx.lineWidth = t;
  line(ctx, a, b);
}

function drawOpening(
  ctx: CanvasRenderingContext2D,
  o: RenderOptions,
  c: Palette,
  op: Pick<OpeningElement, "wallId" | "offset" | "width" | "type"> & { id?: string; variant?: OpeningElement["variant"] },
  ghost: boolean
) {
  const seg = openingSegment(o.floor, op as OpeningElement);
  const wall = o.floor.walls.find((w) => w.id === op.wallId);
  if (!seg || !wall) return;
  const a = toScreen(o.view, seg[0]);
  const b = toScreen(o.view, seg[1]);
  const t = Math.max(2.5, wall.thickness * o.view.scale);
  const isSel = !!op.id && o.selection?.kind === "opening" && o.selection.id === op.id;
  const isHover = !!op.id && o.hover?.kind === "opening" && o.hover.id === op.id;

  ctx.save();
  if (ghost) ctx.globalAlpha = 0.7;
  // Cut the wall
  ctx.lineCap = "butt";
  ctx.strokeStyle = C[o.theme].bg;
  ctx.lineWidth = t + 1.5;
  line(ctx, a, b);

  const col = op.type === "door" ? c.door : c.window;
  const ux = (b[0] - a[0]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
  const uy = (b[1] - a[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
  const nx = -uy;
  const ny = ux;

  // jambs
  ctx.strokeStyle = wall.isExternal ? c.wallExt : c.wallInt;
  ctx.lineWidth = 1.5;
  for (const p of [a, b]) line(ctx, [p[0] - nx * t / 2, p[1] - ny * t / 2], [p[0] + nx * t / 2, p[1] + ny * t / 2]);

  if (op.type === "door" && op.variant === "archway") {
    // open archway: the gap and jambs are the symbol
  } else if (op.type === "door" && op.variant === "sliding") {
    const off = Math.max(1.5, t / 5);
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    line(ctx, [a[0] + nx * off, a[1] + ny * off], [mx + ux * 4 + nx * off, my + uy * 4 + ny * off]);
    line(ctx, [mx - ux * 4 - nx * off, my - uy * 4 - ny * off], [b[0] - nx * off, b[1] - ny * off]);
  } else if (op.type === "door") {
    const r = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const base = Math.atan2(uy, ux);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    line(ctx, a, [a[0] + Math.cos(base + Math.PI / 2) * r, a[1] + Math.sin(base + Math.PI / 2) * r]);
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(a[0], a[1], r, base, base + Math.PI / 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    const off = Math.max(1.5, t / 4);
    line(ctx, [a[0] + nx * off, a[1] + ny * off], [b[0] + nx * off, b[1] + ny * off]);
    line(ctx, [a[0] - nx * off, a[1] - ny * off], [b[0] - nx * off, b[1] - ny * off]);
    ctx.lineWidth = 1;
    line(ctx, a, b);
  }

  if (isSel || isHover) {
    ctx.strokeStyle = withAlpha(isSel ? c.sel : c.hover, 0.9);
    ctx.lineWidth = 2;
    ctx.setLineDash(isSel ? [] : [4, 3]);
    const pad = t / 2 + 4;
    ctx.beginPath();
    ctx.moveTo(a[0] + nx * pad, a[1] + ny * pad);
    ctx.lineTo(b[0] + nx * pad, b[1] + ny * pad);
    ctx.lineTo(b[0] - nx * pad, b[1] - ny * pad);
    ctx.lineTo(a[0] - nx * pad, a[1] - ny * pad);
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function wallLabel(ctx: CanvasRenderingContext2D, o: RenderOptions, c: Palette, w: WallElement, strong: boolean) {
  const a = toScreen(o.view, w.start);
  const b = toScreen(o.view, w.end);
  const off = (w.thickness * o.view.scale) / 2 + (strong ? 14 : 9);
  alignedText(ctx, c, fmtLen(wallLength(w), o.unit), a, b, off, strong, planCentre(o));
}

/** Screen-space centre of the walls, so wall labels sit on the inside, clear of overall dimensions. */
function planCentre(o: RenderOptions): Pt | undefined {
  if (o.floor.walls.length === 0) return undefined;
  const b = computeFloorBounds({ ...o.floor, rooms: [], balconies: [] });
  return toScreen(o.view, [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2]);
}

/**
 * Text that runs along segment ab, offset to one side and kept upright, so
 * labels on vertical walls never sit on top of the wall.
 */
function alignedText(
  ctx: CanvasRenderingContext2D,
  c: Palette,
  text: string,
  a: Pt,
  b: Pt,
  offset: number,
  asChip: boolean,
  towards?: Pt
) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  if (ang > Math.PI / 2 || ang <= -Math.PI / 2) ang += Math.PI; // keep upright
  let nx = -(b[1] - a[1]) / L;
  let ny = (b[0] - a[0]) / L;
  const cx = (a[0] + b[0]) / 2;
  const cy = (a[1] + b[1]) / 2;
  // Side: towards the given point (plan centre) when known, else screen-up/left.
  const flip = towards
    ? nx * (towards[0] - cx) + ny * (towards[1] - cy) < 0
    : ny > 0 || (Math.abs(ny) < 1e-6 && nx > 0);
  if (flip) {
    nx = -nx;
    ny = -ny;
  }
  const mx = cx + nx * offset;
  const my = cy + ny * offset;
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(ang);
  if (asChip) chip(ctx, c, text, 0, 0);
  else {
    ctx.font = "500 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = c.dim;
    ctx.fillText(text, 0, 0);
  }
  ctx.restore();
}

function drawOverallDims(ctx: CanvasRenderingContext2D, o: RenderOptions, c: Palette) {
  if (o.floor.walls.length === 0) return;
  const b = computeFloorBounds({ ...o.floor, rooms: [], balconies: [] });
  const [x1, y1] = toScreen(o.view, [b.minX, b.minZ]);
  const [x2, y2] = toScreen(o.view, [b.maxX, b.maxZ]);
  if (x2 - x1 < 60 || y2 - y1 < 60) return;
  ctx.save();
  ctx.strokeStyle = c.dim;
  ctx.fillStyle = c.dim;
  ctx.lineWidth = 1;
  ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const gap = 28;
  // bottom
  const dy = y2 + gap;
  line(ctx, [x1, dy], [x2, dy]);
  tick(ctx, [x1, dy]);
  tick(ctx, [x2, dy]);
  line(ctx, [x1, y2 + 6], [x1, dy + 4]);
  line(ctx, [x2, y2 + 6], [x2, dy + 4]);
  label(ctx, fmtLen(b.maxX - b.minX, o.unit), (x1 + x2) / 2, dy, c);
  // left
  const dx = x1 - gap;
  line(ctx, [dx, y1], [dx, y2]);
  tick(ctx, [dx, y1]);
  tick(ctx, [dx, y2]);
  line(ctx, [x1 - 6, y1], [dx - 4, y1]);
  line(ctx, [x1 - 6, y2], [dx - 4, y2]);
  ctx.save();
  ctx.translate(dx, (y1 + y2) / 2);
  ctx.rotate(-Math.PI / 2);
  label(ctx, fmtLen(b.maxZ - b.minZ, o.unit), 0, 0, c);
  ctx.restore();
  ctx.restore();
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, c: Palette) {
  const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = C[c === C.light ? "light" : "dark"].bg;
  ctx.fillRect(x - w / 2, y - 8, w, 16);
  ctx.fillStyle = c.dim;
  ctx.fillText(text, x, y);
}

function drawPreview(ctx: CanvasRenderingContext2D, o: RenderOptions, c: Palette, p: Preview) {
  const S = (q: Pt) => toScreen(o.view, q);
  ctx.save();
  if (p.kind === "wall") {
    const a = S(p.a);
    const b = S(p.b);
    ctx.lineCap = "square";
    ctx.strokeStyle = withAlpha(p.isExternal ? c.wallExt : c.wallInt, 0.55);
    ctx.lineWidth = Math.max(2.5, p.thickness * o.view.scale);
    line(ctx, a, b);
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    line(ctx, a, b);
    ctx.setLineDash([]);
    const len = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);
    if (len > 0.05) {
      alignedText(ctx, c, p.lengthText ?? fmtLen(len, o.unit), a, b, (p.thickness * o.view.scale) / 2 + 16, true);
    }
    handle(ctx, a, c, "dot");
  } else if (p.kind === "room") {
    const a = S(p.a);
    const b = S(p.b);
    const col = ROOM_COLORS[p.type];
    ctx.fillStyle = withAlpha(col, 0.22);
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    ctx.setLineDash([]);
    const w = Math.abs(p.b[0] - p.a[0]);
    const d = Math.abs(p.b[1] - p.a[1]);
    if (w > 0.05 && d > 0.05) {
      chip(ctx, c, `${fmtLen(w, o.unit)} × ${fmtLen(d, o.unit)} · ${fmtArea(w * d, o.unit)}`, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
  } else if (p.kind === "opening") {
    drawOpening(ctx, o, c, { wallId: p.wallId, offset: p.offset, width: p.width, type: p.type }, true);
  } else if (p.kind === "column") {
    drawColumn(
      ctx,
      o,
      c,
      { id: "__preview__", floorId: o.floor.id, position: p.pos, width: p.width, depth: p.depth, height: o.floor.wallHeight, shape: p.shape, color: "#64748b" },
      "C",
      true
    );
  } else if (p.kind === "staircase") {
    drawStaircase(ctx, o, c, p.stair, true);
  } else if (p.kind === "measure") {
    const a = S(p.a);
    const b = S(p.b);
    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    line(ctx, a, b);
    ctx.setLineDash([]);
    handle(ctx, a, c, "dot");
    handle(ctx, b, c, "dot");
    const len = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);
    chip(ctx, c, fmtLen(len, o.unit), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 16);
  }
  ctx.restore();
}

function drawSnap(ctx: CanvasRenderingContext2D, o: RenderOptions, c: Palette, s: SnapResult) {
  const [x, y] = toScreen(o.view, s.p);
  ctx.save();
  ctx.strokeStyle = "#ec4899";
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  if (s.guideX !== undefined) {
    const sx = o.view.ox + s.guideX * o.view.scale;
    line(ctx, [sx, 0], [sx, o.height]);
  }
  if (s.guideZ !== undefined) {
    const sy = o.view.oy + s.guideZ * o.view.scale;
    line(ctx, [0, sy], [o.width, sy]);
  }
  ctx.setLineDash([]);
  ctx.lineWidth = 1.75;
  if (s.kind === "endpoint") {
    ctx.strokeStyle = "#ec4899";
    ctx.strokeRect(x - 5, y - 5, 10, 10);
  } else if (s.kind === "midpoint") {
    ctx.strokeStyle = "#ec4899";
    ctx.beginPath();
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x + 6, y + 4);
    ctx.lineTo(x - 6, y + 4);
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.strokeStyle = c.accent;
    line(ctx, [x - 6, y], [x + 6, y]);
    line(ctx, [x, y - 6], [x, y + 6]);
  }
  ctx.restore();
}

function drawVastuGrid(ctx: CanvasRenderingContext2D, o: RenderOptions, c: Palette) {
  if (o.floor.walls.length + o.floor.rooms.length === 0) return;
  const b = computeFloorBounds(o.floor);
  const north = o.northAngleDeg ?? 0;
  const xs = [b.minX, b.minX + (b.maxX - b.minX) / 3, b.minX + ((b.maxX - b.minX) * 2) / 3, b.maxX];
  const zs = [b.minZ, b.minZ + (b.maxZ - b.minZ) / 3, b.minZ + ((b.maxZ - b.minZ) * 2) / 3, b.maxZ];
  ctx.save();
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const cx = (xs[i] + xs[i + 1]) / 2;
      const cz = (zs[j] + zs[j + 1]) / 2;
      const zone = zoneOfPoint([cx, cz], b, north);
      const [x1, y1] = toScreen(o.view, [xs[i], zs[j]]);
      const [x2, y2] = toScreen(o.view, [xs[i + 1], zs[j + 1]]);
      ctx.fillStyle = withAlpha(ZONE_TINT[zone], o.theme === "light" ? 0.12 : 0.16);
      ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
      ctx.strokeStyle = withAlpha("#a855f7", 0.55);
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 1;
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
      ctx.setLineDash([]);
      ctx.fillStyle = withAlpha("#7e22ce", 0.85);
      ctx.font = "700 11px Inter, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(zone === "C" ? "CENTRE" : zone, x1 + 5, y1 + 4);
    }
  }
  ctx.restore();
}

const ZONE_TINT: Record<string, string> = {
  N: "#38bdf8", NE: "#22d3ee", E: "#34d399", SE: "#f97316", S: "#ef4444", SW: "#a16207", W: "#a3a3a3", NW: "#60a5fa", C: "#facc15",
};

function drawNorth(ctx: CanvasRenderingContext2D, o: RenderOptions, c: Palette) {
  const x = o.width - 34;
  const y = 36;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(((o.northAngleDeg ?? 0) * Math.PI) / 180);
  ctx.translate(-x, -y);
  ctx.strokeStyle = c.dim;
  ctx.fillStyle = c.dim;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(x, y, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 10);
  ctx.lineTo(x - 4.5, y + 6);
  ctx.lineTo(x, y + 2.5);
  ctx.lineTo(x + 4.5, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.font = "700 10px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("N", x, y + 17);
  ctx.restore();
}

function drawTitleBlock(
  ctx: CanvasRenderingContext2D,
  o: RenderOptions,
  c: Palette,
  tb: { title: string; lines: string[] }
) {
  const w = 300;
  const h = 26 + tb.lines.length * 15;
  const x = o.width - w - 18;
  const y = o.height - h - 18;
  ctx.save();
  ctx.fillStyle = o.theme === "light" ? "rgba(255,255,255,0.96)" : "rgba(15,18,24,0.94)";
  ctx.strokeStyle = c.dim;
  ctx.lineWidth = 1.25;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = c.text;
  ctx.font = "700 12px Inter, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(ellipsize(ctx, tb.title, w - 16), x + 8, y + 17);
  ctx.strokeStyle = withAlpha(c.sub, 0.4);
  line(ctx, [x + 6, y + 23], [x + w - 6, y + 23]);
  ctx.fillStyle = c.sub;
  ctx.font = "500 10.5px Inter, system-ui, sans-serif";
  tb.lines.forEach((l, i) => ctx.fillText(ellipsize(ctx, l, w - 16), x + 8, y + 38 + i * 15));
  ctx.restore();
}

// ---------------------------------------------------------------------------
// small drawing helpers

function line(ctx: CanvasRenderingContext2D, a: Pt, b: Pt) {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

function tick(ctx: CanvasRenderingContext2D, p: Pt) {
  line(ctx, [p[0] - 4, p[1] + 4], [p[0] + 4, p[1] - 4]);
}

function handle(ctx: CanvasRenderingContext2D, p: Pt, c: Palette, shape: "circle" | "square" | "dot") {
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = c.sel;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (shape === "square") ctx.rect(p[0] - 5, p[1] - 5, 10, 10);
  else ctx.arc(p[0], p[1], shape === "dot" ? 3.5 : 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function chip(ctx: CanvasRenderingContext2D, c: Palette, text: string, x: number, y: number) {
  ctx.save();
  ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
  const w = ctx.measureText(text).width + 14;
  const h = 20;
  ctx.fillStyle = c.chip;
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 6);
  ctx.fill();
  ctx.fillStyle = c.chipText;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawVehicle(ctx: CanvasRenderingContext2D, o: RenderOptions, c: Palette, v: VehicleItem) {
  const dims = VEHICLE_DIMS[v.type] ?? VEHICLE_DIMS.suv;
  const sc = o.view.scale;
  const w = dims.width * sc;
  const l = dims.length * sc;
  if (w < 8 || l < 14) return;

  const [sx, sy] = toScreen(o.view, [v.position[0], v.position[2]]);
  const isSel = o.selection?.kind === "vehicle" && o.selection.id === v.id;
  const isHover = o.hover?.kind === "vehicle" && o.hover.id === v.id;
  const hw = w / 2;
  const hl = l / 2;

  ctx.save();
  ctx.translate(sx, sy);
  // Three.js Y-rotation maps (lx, lz) -> (lx*cos + lz*sin, -lx*sin + lz*cos), matching -rotation in 2D.
  ctx.rotate(-v.rotation);

  // Selection / hover halo
  if (isSel || isHover) {
    ctx.strokeStyle = isSel ? c.sel : withAlpha(c.hover, 0.85);
    ctx.lineWidth = isSel ? 2 : 1.5;
    ctx.setLineDash(isSel ? [] : [5, 3]);
    roundRectPath(ctx, -hw - 4, -hl - 4, w + 8, l + 8, Math.min(8, w * 0.2));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 4 tires
  const tw = Math.max(2.5, w * 0.11);
  const tl = Math.max(4, l * 0.17);
  ctx.fillStyle = o.theme === "light" ? "#1e293b" : "#0b0f17";
  for (const side of [-1, 1]) {
    for (const axle of [-0.31, 0.31]) {
      const wx = side < 0 ? -hw - tw * 0.22 : hw - tw * 0.78;
      const wy = axle * l - tl / 2;
      ctx.fillRect(wx, wy, tw, tl);
    }
  }

  // Wing mirrors
  const mw = Math.max(2, w * 0.085);
  const ml = Math.max(2, l * 0.045);
  ctx.fillStyle = withAlpha(v.color, o.theme === "light" ? 0.55 : 0.7);
  ctx.strokeStyle = isSel ? c.sel : c.wallExt;
  ctx.lineWidth = 1;
  for (const side of [-1, 1]) {
    const mx = side < 0 ? -hw - mw * 0.7 : hw - mw * 0.3;
    ctx.fillRect(mx, hl * 0.24, mw, ml);
    ctx.strokeRect(mx, hl * 0.24, mw, ml);
  }

  // Main chassis silhouette (front faces +Y in local space)
  roundRectPath(ctx, -hw, -hl, w, l, Math.min(10, w * 0.22));
  ctx.fillStyle = withAlpha(
    v.color,
    o.theme === "light" ? (isSel ? 0.34 : 0.22) : isSel ? 0.42 : 0.3
  );
  ctx.fill();
  ctx.strokeStyle = isSel ? c.sel : isHover ? c.hover : c.wallExt;
  ctx.lineWidth = isSel ? 2.2 : 1.4;
  ctx.stroke();

  // Hood crease lines toward front (+hl)
  ctx.strokeStyle = withAlpha(c.wallExt, 0.35);
  ctx.lineWidth = Math.max(0.75, sc * 0.015);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * hw * 0.58, hl * 0.45);
    ctx.lineTo(side * hw * 0.46, hl * 0.9);
    ctx.stroke();
  }

  // Front windshield (toward +Y)
  ctx.fillStyle = o.theme === "light" ? "rgba(30,41,59,0.28)" : "rgba(148,163,184,0.32)";
  ctx.strokeStyle = withAlpha(c.wallExt, 0.55);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.78, hl * 0.44);
  ctx.lineTo(hw * 0.78, hl * 0.44);
  ctx.lineTo(hw * 0.66, hl * 0.16);
  ctx.lineTo(-hw * 0.66, hl * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rear window (toward -Y)
  ctx.beginPath();
  ctx.moveTo(-hw * 0.64, -hl * 0.42);
  ctx.lineTo(hw * 0.64, -hl * 0.42);
  ctx.lineTo(hw * 0.74, -hl * 0.7);
  ctx.lineTo(-hw * 0.74, -hl * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Roof outline
  roundRectPath(ctx, -hw * 0.64, -hl * 0.4, hw * 1.28, hl * 0.55, Math.min(4, w * 0.08));
  ctx.strokeStyle = withAlpha(c.wallExt, 0.45);
  ctx.lineWidth = 1;
  ctx.stroke();

  // Front headlights (+Y) for unmistakable orientation
  ctx.fillStyle = "#fde68a";
  const hlw = Math.max(3, w * 0.2);
  const hlh = Math.max(1.5, l * 0.032);
  ctx.fillRect(-hw * 0.76, hl - hlh - 1, hlw, hlh);
  ctx.fillRect(hw * 0.76 - hlw, hl - hlh - 1, hlw, hlh);

  // Rear taillights (-Y)
  ctx.fillStyle = "#ef4444";
  ctx.fillRect(-hw * 0.72, -hl + 1, hlw * 0.85, hlh * 0.8);
  ctx.fillRect(hw * 0.72 - hlw * 0.85, -hl + 1, hlw * 0.85, hlh * 0.8);

  ctx.restore();
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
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

function ellipsize(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

function withAlpha(hex: string, a: number): string {
  if (!hex.startsWith("#") || hex.length !== 7) return hex;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Faint dashed outline of another floor's walls and rooms, for lining floors up. */
function drawGhostFloor(ctx: CanvasRenderingContext2D, o: RenderOptions, g: FloorData) {
  const sc = o.view.scale;
  const ink = o.theme === "light" ? "rgba(14,116,144,0.38)" : "rgba(103,232,249,0.32)";
  const fill = o.theme === "light" ? "rgba(14,116,144,0.05)" : "rgba(103,232,249,0.045)";
  ctx.save();
  for (const r of g.rooms) {
    const [x1, y1] = toScreen(o.view, [r.bounds.minX, r.bounds.minZ]);
    const [x2, y2] = toScreen(o.view, [r.bounds.maxX, r.bounds.maxZ]);
    ctx.fillStyle = fill;
    ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
  }
  ctx.strokeStyle = ink;
  ctx.lineCap = "square";
  ctx.setLineDash([6, 4]);
  for (const w of g.walls) {
    const [ax, ay] = toScreen(o.view, w.start);
    const [bx, by] = toScreen(o.view, w.end);
    ctx.lineWidth = Math.max(1, Math.min(w.thickness * sc * 0.35, 4));
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Ghost columns
  for (const col of g.columns) {
    const [cx, cy] = toScreen(o.view, col.position);
    const w = Math.max(4, col.width * sc);
    const d = Math.max(4, col.depth * sc);
    ctx.strokeStyle = ink;
    ctx.fillStyle = fill;
    ctx.lineWidth = 1.25;
    if (col.shape === "round") {
      ctx.beginPath();
      ctx.ellipse(cx, cy, w / 2, d / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(cx - w / 2, cy - d / 2, w, d);
      ctx.strokeRect(cx - w / 2, cy - d / 2, w, d);
    }
  }
  // Ghost staircases
  ctx.setLineDash([4, 3]);
  for (const st of g.staircases) {
    for (const r of staircaseLocalRects(st)) {
      const pts: Pt[] = [
        toScreen(o.view, stairLocalToWorld(st, [r.minX, r.minZ])),
        toScreen(o.view, stairLocalToWorld(st, [r.maxX, r.minZ])),
        toScreen(o.view, stairLocalToWorld(st, [r.maxX, r.maxZ])),
        toScreen(o.view, stairLocalToWorld(st, [r.minX, r.maxZ])),
      ];
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  if (sc > 14) {
    ctx.fillStyle = ink;
    ctx.font = "600 10px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    let minX = Infinity;
    let minZ = Infinity;
    for (const w of g.walls) {
      minX = Math.min(minX, w.start[0], w.end[0]);
      minZ = Math.min(minZ, w.start[1], w.end[1]);
    }
    for (const col of g.columns) {
      minX = Math.min(minX, col.position[0]);
      minZ = Math.min(minZ, col.position[1]);
    }
    if (Number.isFinite(minX)) {
      const [lx, ly] = toScreen(o.view, [minX, minZ]);
      ctx.fillText(`${g.name} (underlay)`, lx + 4, ly - 14);
    }
  }
  ctx.restore();
}

function drawColumn(
  ctx: CanvasRenderingContext2D,
  o: RenderOptions,
  c: Palette,
  col: ColumnElement,
  tag: string,
  ghost: boolean
) {
  const sc = o.view.scale;
  const [cx, cy] = toScreen(o.view, col.position);
  const w = Math.max(6, col.width * sc);
  const d = Math.max(6, col.depth * sc);
  const isSel = !ghost && o.selection?.kind === "column" && o.selection.id === col.id;
  const isHover = !ghost && o.hover?.kind === "column" && o.hover.id === col.id;
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.6;
  const fillCol = isSel ? c.sel : o.theme === "light" ? "#0f172a" : "#38bdf8";
  const strokeCol = isSel ? "#ffffff" : isHover ? c.hover : o.theme === "light" ? "#0f172a" : "#e0f2fe";
  if (col.shape === "round") {
    ctx.beginPath();
    ctx.ellipse(cx, cy, w / 2, d / 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(fillCol, o.theme === "light" ? 0.85 : 0.72);
    ctx.fill();
    ctx.lineWidth = isSel || isHover ? 2.2 : 1.3;
    ctx.strokeStyle = strokeCol;
    ctx.stroke();
  } else {
    ctx.fillStyle = withAlpha(fillCol, o.theme === "light" ? 0.82 : 0.65);
    ctx.fillRect(cx - w / 2, cy - d / 2, w, d);
    ctx.lineWidth = isSel || isHover ? 2.2 : 1.3;
    ctx.strokeStyle = strokeCol;
    ctx.strokeRect(cx - w / 2, cy - d / 2, w, d);
    // Structural X cross-hatch
    ctx.strokeStyle = o.theme === "light" ? "rgba(255,255,255,0.45)" : "rgba(15,23,42,0.55)";
    ctx.lineWidth = 0.9;
    line(ctx, [cx - w / 2, cy - d / 2], [cx + w / 2, cy + d / 2]);
    line(ctx, [cx + w / 2, cy - d / 2], [cx - w / 2, cy + d / 2]);
  }
  if (isSel || isHover) {
    ctx.strokeStyle = isSel ? c.sel : c.hover;
    ctx.lineWidth = 1.6;
    ctx.setLineDash(isSel ? [] : [4, 2]);
    ctx.strokeRect(cx - w / 2 - 4, cy - d / 2 - 4, w + 8, d + 8);
    ctx.setLineDash([]);
  }
  if (!ghost && sc > 26) {
    ctx.fillStyle = o.theme === "light" ? "#0e7490" : "#7dd3fc";
    ctx.font = "700 9.5px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(tag, cx + w / 2 + 3, cy - d / 2 + 1);
  }
  ctx.restore();
}

function drawStaircase(
  ctx: CanvasRenderingContext2D,
  o: RenderOptions,
  c: Palette,
  st: StaircaseElement,
  ghost: boolean
) {
  const S = (local: Pt) => toScreen(o.view, stairLocalToWorld(st, local));
  const isSel = !ghost && o.selection?.kind === "staircase" && o.selection.id === st.id;
  const isHover = !ghost && o.hover?.kind === "staircase" && o.hover.id === st.id;
  const rects = staircaseLocalRects(st);

  ctx.save();
  if (ghost) ctx.globalAlpha = 0.6;
  const fill = isSel
    ? withAlpha(c.sel, 0.22)
    : o.theme === "light"
    ? "rgba(180,145,105,0.22)"
    : "rgba(217,178,125,0.18)";
  const stroke = isSel ? c.sel : isHover ? c.hover : o.theme === "light" ? "#78350f" : "#fbbf24";

  for (const r of rects) {
    const corners = [
      S([r.minX, r.minZ]),
      S([r.maxX, r.minZ]),
      S([r.maxX, r.maxZ]),
      S([r.minX, r.maxZ]),
    ];
    ctx.beginPath();
    ctx.moveTo(corners[0][0], corners[0][1]);
    for (let i = 1; i < corners.length; i++) ctx.lineTo(corners[i][0], corners[i][1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = isSel || isHover ? 2 : 1.3;
    ctx.stroke();

    // Treads inside flights
    if (r.kind !== "landing" && r.steps && r.steps > 1 && r.dir) {
      ctx.strokeStyle = withAlpha(stroke, 0.7);
      ctx.lineWidth = 0.9;
      if (r.dir === "-z" || r.dir === "+z") {
        const dz = (r.maxZ - r.minZ) / r.steps;
        for (let i = 1; i < r.steps; i++) {
          const z = r.minZ + i * dz;
          line(ctx, S([r.minX, z]), S([r.maxX, z]));
        }
      } else {
        const dx = (r.maxX - r.minX) / r.steps;
        for (let i = 1; i < r.steps; i++) {
          const x = r.minX + i * dx;
          line(ctx, S([x, r.minZ]), S([x, r.maxZ]));
        }
      }

      // Direction arrow on first flight
      if (r.kind === "flight1") {
        const mx = (r.minX + r.maxX) / 2;
        const a = S([mx, r.maxZ - 0.25]);
        const b = S([mx, r.minZ + 0.25]);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.4;
        line(ctx, a, b);
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        line(ctx, b, [b[0] - Math.cos(ang - 0.5) * 6, b[1] - Math.sin(ang - 0.5) * 6]);
        line(ctx, b, [b[0] - Math.cos(ang + 0.5) * 6, b[1] - Math.sin(ang + 0.5) * 6]);
        if (o.view.scale > 18) {
          const lp = S([mx, (r.minZ + r.maxZ) / 2]);
          ctx.fillStyle = o.theme === "light" ? "#78350f" : "#fde68a";
          ctx.font = "700 9px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("UP", lp[0], lp[1]);
        }
      }
    }
  }
  ctx.restore();
}
