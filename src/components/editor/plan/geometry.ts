/**
 * Pure geometry for the 2D plan editor: view transform, snapping, hit
 * testing and wall/room edits. No React, no canvas.
 */
import {
  ColumnElement,
  FloorData,
  OpeningElement,
  RoomElement,
  RoomType,
  StaircaseElement,
  StaircaseStyle,
  VehicleItem,
  VehicleType,
  WallElement,
} from "@/types/building";
import { computeFloorBounds, computeRoomBounds } from "@/lib/autoFurnish";
import { defaultMaterialForRoom } from "@/lib/floorPlanParser";
import { generateId } from "@/lib/utils";

export type Pt = [number, number];

export const VEHICLE_DIMS: Record<VehicleType, { width: number; length: number }> = {
  hatchback: { width: 1.74, length: 3.9 },
  sedan: { width: 1.82, length: 4.6 },
  suv: { width: 1.92, length: 4.72 },
  luxury: { width: 1.94, length: 4.86 },
};

const VEHICLE_DEFAULTS: Record<VehicleType, { name: string; color: string }> = {
  hatchback: { name: "Compact Hatchback", color: "#c83b3b" },
  sedan: { name: "Executive Sedan", color: "#d9dee4" },
  suv: { name: "Modern Family SUV", color: "#2b3d54" },
  luxury: { name: "Grand Touring Coupe", color: "#1b1f26" },
};

export function vehicleRotateHandle(v: VehicleItem, view: View): Pt {
  const dims = VEHICLE_DIMS[v.type] ?? VEHICLE_DIMS.suv;
  const reach = dims.length / 2 + 18 / view.scale;
  return [
    v.position[0] + Math.sin(v.rotation) * reach,
    v.position[2] + Math.cos(v.rotation) * reach,
  ];
}

export function makeVehicleForParking(
  floorId: string,
  room: RoomElement,
  type: VehicleType = "suv",
  offset: Pt = [0, 0]
): VehicleItem {
  const { minX, maxX, minZ, maxZ } = room.bounds;
  const w = maxX - minX;
  const d = maxZ - minZ;
  const cx = (minX + maxX) / 2 + offset[0];
  const cz = (minZ + maxZ) / 2 + offset[1];
  const rotation = d >= w ? 0 : Math.PI / 2;
  const def = VEHICLE_DEFAULTS[type];
  return {
    id: generateId("veh"),
    floorId,
    roomId: room.id,
    type,
    name: def.name,
    position: [r2(cx), 0, r2(cz)],
    rotation,
    color: def.color,
  };
}

export function moveVehicle(floor: FloorData, vehicleId: string, delta: Pt): FloorData {
  return {
    ...floor,
    vehicles: floor.vehicles.map((v) =>
      v.id === vehicleId
        ? { ...v, position: [r2(v.position[0] + delta[0]), v.position[1], r2(v.position[2] + delta[1])] }
        : v
    ),
  };
}

export function rotateVehicle(floor: FloorData, vehicleId: string, rotation: number): FloorData {
  return {
    ...floor,
    vehicles: floor.vehicles.map((v) =>
      v.id === vehicleId ? { ...v, rotation } : v
    ),
  };
}

export interface View {
  /** pixels per metre */
  scale: number;
  /** screen position of world origin, CSS px */
  ox: number;
  oy: number;
}

export const toScreen = (v: View, p: Pt): Pt => [v.ox + p[0] * v.scale, v.oy + p[1] * v.scale];
export const toWorld = (v: View, s: Pt): Pt => [(s[0] - v.ox) / v.scale, (s[1] - v.oy) / v.scale];

export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const r2 = (v: number) => Math.round(v * 1000) / 1000;
export const rp = (p: Pt): Pt => [r2(p[0]), r2(p[1])];

export function wallLength(w: WallElement): number {
  return dist(w.start, w.end);
}

/** Closest point on segment ab to p, with t in [0,1]. */
export function projectOnSegment(p: Pt, a: Pt, b: Pt): { t: number; point: Pt; d: number } {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz;
  const t = len2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len2));
  const point: Pt = [a[0] + t * dx, a[1] + t * dz];
  return { t, point, d: dist(p, point) };
}

// ---------------------------------------------------------------------------
// View

export function zoomAt(v: View, screen: Pt, factor: number): View {
  const scale = Math.max(6, Math.min(400, v.scale * factor));
  const k = scale / v.scale;
  return { scale, ox: screen[0] - (screen[0] - v.ox) * k, oy: screen[1] - (screen[1] - v.oy) * k };
}

/** Fits the floor (and optional underlay extents) into width × height. */
export function fitView(
  floor: FloorData,
  width: number,
  height: number,
  pad = 70,
  extra?: { minX: number; maxX: number; minZ: number; maxZ: number } | null
): View {
  const hasContent =
    floor.walls.length +
      floor.rooms.length +
      floor.balconies.length +
      floor.columns.length +
      floor.staircases.length >
    0;
  let b = hasContent ? computeFloorBounds(floor) : { minX: -7, maxX: 7, minZ: -5, maxZ: 5 };
  if (extra) {
    b = {
      minX: Math.min(b.minX, extra.minX),
      maxX: Math.max(b.maxX, extra.maxX),
      minZ: Math.min(b.minZ, extra.minZ),
      maxZ: Math.max(b.maxZ, extra.maxZ),
    };
  }
  const w = Math.max(2, b.maxX - b.minX);
  const h = Math.max(2, b.maxZ - b.minZ);
  const scale = Math.max(6, Math.min(140, Math.min((width - pad * 2) / w, (height - pad * 2) / h)));
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  return { scale, ox: width / 2 - cx * scale, oy: height / 2 - cz * scale };
}

/** Grid steps (metres) that stay readable at the current zoom, in the display unit. */
export function gridSteps(scale: number, unit: "ft" | "m" = "m"): { minor: number; major: number } {
  if (unit === "ft") {
    const ft = 0.3048;
    if (scale >= 22) return { minor: ft, major: 5 * ft };
    if (scale >= 8) return { minor: 5 * ft, major: 10 * ft };
    return { minor: 10 * ft, major: 50 * ft };
  }
  if (scale >= 60) return { minor: 0.25, major: 1 };
  if (scale >= 28) return { minor: 0.5, major: 1 };
  if (scale >= 14) return { minor: 1, major: 5 };
  return { minor: 5, major: 10 };
}

/** Snap step (metres): 6" / 1' / 2' in feet, 0.1 / 0.25 / 0.5 m in metres. */
export function snapStep(scale: number, unit: "ft" | "m"): number {
  if (unit === "ft") return scale >= 45 ? 0.1524 : scale >= 18 ? 0.3048 : 0.6096;
  return scale >= 45 ? 0.1 : scale >= 18 ? 0.25 : 0.5;
}

// ---------------------------------------------------------------------------
// Snapping

export type SnapKind = "endpoint" | "midpoint" | "on-wall" | "angle" | "align" | "grid" | "free";

export interface SnapResult {
  p: Pt;
  kind: SnapKind;
  /** alignment guides through these world coordinates */
  guideX?: number;
  guideZ?: number;
  /** angle of anchor->p in degrees when drawing */
  angleDeg?: number;
}

export interface SnapOptions {
  floor: FloorData;
  view: View;
  gridOn: boolean;
  gridStep: number;
  anchor?: Pt | null;
  /** Shift held: force horizontal/vertical from anchor */
  ortho?: boolean;
  /** joints that are being dragged, so they do not snap to themselves */
  exclude?: Pt[];
  /** optional reference floor (usually the floor below) to snap walls/columns vertically */
  ghostFloor?: FloorData | null;
}

export function snapPoint(raw: Pt, o: SnapOptions): SnapResult {
  const tolEnd = 11 / o.view.scale;
  const tolMid = 9 / o.view.scale;
  const tolAlign = 7 / o.view.scale;
  const excluded = (p: Pt) => (o.exclude ?? []).some((e) => dist(e, p) < 1e-6);

  // 1. Wall endpoints and midpoints (strongest).
  let best: { p: Pt; d: number; kind: SnapKind } | null = null;
  for (const w of o.floor.walls) {
    for (const e of [w.start, w.end]) {
      if (excluded(e)) continue;
      const d = dist(raw, e);
      if (d < tolEnd && (!best || d < best.d)) best = { p: [e[0], e[1]], d, kind: "endpoint" };
    }
  }
  if (!best) {
    for (const w of o.floor.walls) {
      if (excluded(w.start) || excluded(w.end)) continue;
      const m: Pt = [(w.start[0] + w.end[0]) / 2, (w.start[1] + w.end[1]) / 2];
      const d = dist(raw, m);
      if (d < tolMid && (!best || d < best.d)) best = { p: m, d, kind: "midpoint" };
    }
  }
  // 1b. Ghost floor wall endpoints & column centres for vertical alignment.
  if (!best && o.ghostFloor) {
    for (const w of o.ghostFloor.walls) {
      for (const e of [w.start, w.end]) {
        if (excluded(e)) continue;
        const d = dist(raw, e);
        if (d < tolEnd && (!best || d < best.d)) best = { p: [e[0], e[1]], d, kind: "endpoint" };
      }
    }
    for (const col of o.ghostFloor.columns) {
      if (excluded(col.position)) continue;
      const d = dist(raw, col.position);
      if (d < tolEnd && (!best || d < best.d)) best = { p: [col.position[0], col.position[1]], d, kind: "endpoint" };
    }
  }
  if (best) return { p: rp(best.p), kind: best.kind, angleDeg: angleFrom(o.anchor, best.p) };

  let p: Pt = [raw[0], raw[1]];
  let kind: SnapKind = "free";

  // 2. Angle lock from the anchor (0/45/90°; Shift forces 0/90°), length on grid.
  if (o.anchor) {
    const dx = raw[0] - o.anchor[0];
    const dz = raw[1] - o.anchor[1];
    const len = Math.hypot(dx, dz);
    if (len > 1e-6) {
      const ang = Math.atan2(dz, dx);
      const stepRad = o.ortho ? Math.PI / 2 : Math.PI / 4;
      const snapped = Math.round(ang / stepRad) * stepRad;
      const closeEnough = o.ortho || Math.abs(ang - snapped) < (7 * Math.PI) / 180;
      if (closeEnough) {
        const L = o.gridOn ? Math.max(o.gridStep, Math.round(len / o.gridStep) * o.gridStep) : len;
        p = [o.anchor[0] + Math.cos(snapped) * L, o.anchor[1] + Math.sin(snapped) * L];
        kind = "angle";
      }
    }
  }

  // 3. Alignment with existing endpoints (dashed guides).
  let guideX: number | undefined;
  let guideZ: number | undefined;
  if (kind !== "angle" || !o.anchor) {
    const pts: Pt[] = o.floor.walls.flatMap((w) => [w.start, w.end]).filter((e) => !excluded(e));
    if (o.anchor) pts.push(o.anchor);
    let bx = Infinity;
    let bz = Infinity;
    for (const e of pts) {
      const dX = Math.abs(e[0] - p[0]);
      const dZ = Math.abs(e[1] - p[1]);
      if (dX < tolAlign && dX < bx) {
        bx = dX;
        guideX = e[0];
      }
      if (dZ < tolAlign && dZ < bz) {
        bz = dZ;
        guideZ = e[1];
      }
    }
    if (guideX !== undefined) p[0] = guideX;
    if (guideZ !== undefined) p[1] = guideZ;
    if (guideX !== undefined || guideZ !== undefined) kind = "align";
  }

  // 4. Grid for whatever is still free.
  if (o.gridOn && kind !== "angle") {
    const g = o.gridStep;
    if (guideX === undefined) p[0] = Math.round(p[0] / g) * g;
    if (guideZ === undefined) p[1] = Math.round(p[1] / g) * g;
    if (kind === "free") kind = "grid";
  }

  return { p: rp(p), kind, guideX, guideZ, angleDeg: angleFrom(o.anchor, p) };
}

function angleFrom(anchor: Pt | null | undefined, p: Pt): number | undefined {
  if (!anchor) return undefined;
  const a = (Math.atan2(-(p[1] - anchor[1]), p[0] - anchor[0]) * 180) / Math.PI;
  return Math.round(((a % 360) + 360) % 360);
}

// ---------------------------------------------------------------------------
// Hit testing

export type Target =
  | { kind: "opening"; id: string }
  | { kind: "vehicle"; id: string }
  | { kind: "vehicle-rotate"; id: string }
  | { kind: "column"; id: string }
  | { kind: "staircase"; id: string }
  | { kind: "staircase-rotate"; id: string }
  | { kind: "wall"; id: string }
  | { kind: "room"; id: string }
  | { kind: "wall-end"; id: string; end: "start" | "end" }
  | { kind: "room-corner"; id: string; corner: 0 | 1 | 2 | 3 };

export function openingSegment(floor: FloorData, op: OpeningElement): [Pt, Pt] | null {
  const w = floor.walls.find((x) => x.id === op.wallId);
  if (!w) return null;
  const len = wallLength(w) || 1;
  const ux = (w.end[0] - w.start[0]) / len;
  const uz = (w.end[1] - w.start[1]) / len;
  const a = op.offset - op.width / 2;
  const b = op.offset + op.width / 2;
  return [
    [w.start[0] + ux * a, w.start[1] + uz * a],
    [w.start[0] + ux * b, w.start[1] + uz * b],
  ];
}

export function roomCorners(r: RoomElement): [Pt, Pt, Pt, Pt] {
  const { minX, maxX, minZ, maxZ } = r.bounds;
  return [
    [minX, minZ],
    [maxX, minZ],
    [maxX, maxZ],
    [minX, maxZ],
  ];
}

export function hitTest(
  floor: FloorData,
  view: View,
  p: Pt,
  selected: { kind: string; id: string } | null
): Target | null {
  const px = 1 / view.scale;

  // Handles of the selected item first.
  if (selected?.kind === "wall") {
    const w = floor.walls.find((x) => x.id === selected.id);
    if (w) {
      if (dist(p, w.start) < 8 * px) return { kind: "wall-end", id: w.id, end: "start" };
      if (dist(p, w.end) < 8 * px) return { kind: "wall-end", id: w.id, end: "end" };
    }
  }
  if (selected?.kind === "room") {
    const r = floor.rooms.find((x) => x.id === selected.id);
    if (r) {
      const c = roomCorners(r);
      for (let i = 0; i < 4; i++) {
        if (dist(p, c[i]) < 8 * px) return { kind: "room-corner", id: r.id, corner: i as 0 | 1 | 2 | 3 };
      }
    }
  }
  if (selected?.kind === "vehicle") {
    const v = floor.vehicles.find((x) => x.id === selected.id);
    if (v && dist(p, vehicleRotateHandle(v, view)) < 9 * px) {
      return { kind: "vehicle-rotate", id: v.id };
    }
  }
  if (selected?.kind === "staircase") {
    const s = floor.staircases.find((x) => x.id === selected.id);
    if (s && dist(p, staircaseRotateHandle(s, view)) < 9 * px) {
      return { kind: "staircase-rotate", id: s.id };
    }
  }

  for (const op of floor.openings) {
    const seg = openingSegment(floor, op);
    if (!seg) continue;
    const w = floor.walls.find((x) => x.id === op.wallId)!;
    if (projectOnSegment(p, seg[0], seg[1]).d < Math.max(6 * px, w.thickness / 2 + 2 * px)) {
      return { kind: "opening", id: op.id };
    }
  }

  // Columns are small structural markers — prefer grabbing them over walls/rooms.
  for (let i = floor.columns.length - 1; i >= 0; i--) {
    const col = floor.columns[i];
    const pad = 4 * px;
    if (col.shape === "round") {
      const r = Math.max(col.width, col.depth) / 2 + pad;
      if (dist(p, col.position) <= r) return { kind: "column", id: col.id };
    } else if (
      Math.abs(p[0] - col.position[0]) <= col.width / 2 + pad &&
      Math.abs(p[1] - col.position[1]) <= col.depth / 2 + pad
    ) {
      return { kind: "column", id: col.id };
    }
  }

  // Vehicles sit on top of parking floors; prefer grabbing them over walls/rooms.
  for (let i = floor.vehicles.length - 1; i >= 0; i--) {
    const v = floor.vehicles[i];
    const dims = VEHICLE_DIMS[v.type] ?? VEHICLE_DIMS.suv;
    const dx = p[0] - v.position[0];
    const dz = p[1] - v.position[2];
    const cos = Math.cos(v.rotation);
    const sin = Math.sin(v.rotation);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (
      Math.abs(lx) <= dims.width / 2 + 4 * px &&
      Math.abs(lz) <= dims.length / 2 + 4 * px
    ) {
      return { kind: "vehicle", id: v.id };
    }
  }

  // Staircases: check each local bounding rectangle in stair-local coordinates.
  for (let i = floor.staircases.length - 1; i >= 0; i--) {
    const st = floor.staircases[i];
    const [lx, lz] = stairWorldToLocal(st, p);
    const pad = 4 * px;
    for (const r of staircaseLocalRects(st)) {
      if (lx >= r.minX - pad && lx <= r.maxX + pad && lz >= r.minZ - pad && lz <= r.maxZ + pad) {
        return { kind: "staircase", id: st.id };
      }
    }
  }

  let bestWall: { id: string; d: number } | null = null;
  for (const w of floor.walls) {
    const d = projectOnSegment(p, w.start, w.end).d;
    if (d < w.thickness / 2 + 5 * px && (!bestWall || d < bestWall.d)) bestWall = { id: w.id, d };
  }
  if (bestWall) return { kind: "wall", id: bestWall.id };

  // Smallest room containing the point.
  let bestRoom: { id: string; a: number } | null = null;
  for (const r of floor.rooms) {
    const b = r.bounds;
    if (p[0] >= b.minX && p[0] <= b.maxX && p[1] >= b.minZ && p[1] <= b.maxZ) {
      const a = (b.maxX - b.minX) * (b.maxZ - b.minZ);
      if (!bestRoom || a < bestRoom.a) bestRoom = { id: r.id, a };
    }
  }
  return bestRoom ? { kind: "room", id: bestRoom.id } : null;
}

/** Nearest wall to p within maxDist, with the opening offset clamped so `width` fits. */
export function nearestWallForOpening(
  floor: FloorData,
  p: Pt,
  maxDist: number,
  width: number
): { wall: WallElement; offset: number } | null {
  let best: { wall: WallElement; offset: number; d: number } | null = null;
  for (const w of floor.walls) {
    const len = wallLength(w);
    if (len < width + 0.2) continue;
    const pr = projectOnSegment(p, w.start, w.end);
    if (pr.d > maxDist || (best && pr.d >= best.d)) continue;
    const half = width / 2 + 0.08;
    const offset = Math.min(len - half, Math.max(half, pr.t * len));
    best = { wall: w, offset: r2(offset), d: pr.d };
  }
  return best ? { wall: best.wall, offset: best.offset } : null;
}

// ---------------------------------------------------------------------------
// Edits (all return a new FloorData)

const JOINT_EPS = 0.02;

/** Moves every wall end located at `from` to `to` (keeps corners joined). */
export function moveJoint(floor: FloorData, from: Pt, to: Pt, onlyWallId?: string): FloorData {
  const walls = floor.walls.map((w) => {
    if (onlyWallId && w.id !== onlyWallId) return w;
    const s = dist(w.start, from) < JOINT_EPS ? rp(to) : w.start;
    const e = dist(w.end, from) < JOINT_EPS ? rp(to) : w.end;
    return s === w.start && e === w.end ? w : { ...w, start: s, end: e };
  });
  return clampOpenings({ ...floor, walls });
}

/** Moves a wall by delta, dragging joined neighbours' ends along. */
export function moveWall(floor: FloorData, wallId: string, delta: Pt): FloorData {
  const w = floor.walls.find((x) => x.id === wallId);
  if (!w) return floor;
  const s0 = w.start;
  const e0 = w.end;
  const s1: Pt = rp([s0[0] + delta[0], s0[1] + delta[1]]);
  const e1: Pt = rp([e0[0] + delta[0], e0[1] + delta[1]]);
  const walls = floor.walls.map((x) => {
    let start = x.start;
    let end = x.end;
    if (dist(start, s0) < JOINT_EPS) start = s1;
    else if (dist(start, e0) < JOINT_EPS) start = e1;
    if (dist(end, s0) < JOINT_EPS) end = s1;
    else if (dist(end, e0) < JOINT_EPS) end = e1;
    return start === x.start && end === x.end ? x : { ...x, start, end };
  });
  return clampOpenings({ ...floor, walls });
}

/** Keeps openings inside their (possibly shortened) walls; drops ones that no longer fit. */
export function clampOpenings(floor: FloorData): FloorData {
  const byId = new Map(floor.walls.map((w) => [w.id, w]));
  const openings = floor.openings
    .filter((o) => byId.has(o.wallId))
    .flatMap((o) => {
      const len = wallLength(byId.get(o.wallId)!);
      if (len < o.width + 0.1) return [];
      const half = o.width / 2 + 0.05;
      const offset = Math.min(len - half, Math.max(half, o.offset));
      return [offset === o.offset ? o : { ...o, offset: r2(offset) }];
    });
  return { ...floor, openings };
}

export function setRoomBounds(r: RoomElement, minX: number, maxX: number, minZ: number, maxZ: number): RoomElement {
  const x1 = r2(Math.min(minX, maxX));
  const x2 = r2(Math.max(minX, maxX));
  const z1 = r2(Math.min(minZ, maxZ));
  const z2 = r2(Math.max(minZ, maxZ));
  const polygon: [number, number][] = [
    [x1, z1],
    [x2, z1],
    [x2, z2],
    [x1, z2],
  ];
  return { ...r, polygon, bounds: computeRoomBounds(polygon) };
}

export function makeRoom(floorId: string, type: RoomType, name: string, a: Pt, b: Pt): RoomElement {
  const mat = defaultMaterialForRoom(type);
  const open = type === "parking" || type === "balcony" || type === "terrace";
  const base: RoomElement = {
    id: generateId("rm"),
    floorId,
    name,
    type,
    polygon: [],
    bounds: { minX: 0, maxX: 0, minZ: 0, maxZ: 0 },
    floorMaterial: mat.mat,
    floorColor: mat.color,
    hasFalseCeiling: !open,
    hasCeilingLight: !open,
  };
  return setRoomBounds(base, a[0], b[0], a[1], b[1]);
}

export function makeWall(floor: FloorData, a: Pt, b: Pt, isExternal: boolean): WallElement {
  return {
    id: generateId("w"),
    floorId: floor.id,
    start: rp(a),
    end: rp(b),
    thickness: isExternal ? floor.externalWallThickness : floor.internalWallThickness,
    height: floor.wallHeight,
    isExternal,
  };
}

/** True when an existing collinear wall already covers most of segment ab. */
function isCovered(floor: FloorData, a: Pt, b: Pt): boolean {
  const len = dist(a, b);
  if (len < 1e-6) return true;
  let covered = 0;
  for (const w of floor.walls) {
    const ps = projectOnSegment(w.start, a, b);
    const pe = projectOnSegment(w.end, a, b);
    // collinear: both ends of w lie on the infinite line through ab
    const onLine = (p: Pt) => {
      const cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      return Math.abs(cross) / len < 0.06;
    };
    if (!onLine(w.start) || !onLine(w.end)) continue;
    covered += Math.abs(pe.t - ps.t) * len;
  }
  return covered >= len * 0.9;
}

/** Adds the walls of a rectangle that are not already there. */
export function addRectWalls(floor: FloorData, a: Pt, b: Pt, isExternal: boolean): FloorData {
  const x1 = Math.min(a[0], b[0]);
  const x2 = Math.max(a[0], b[0]);
  const z1 = Math.min(a[1], b[1]);
  const z2 = Math.max(a[1], b[1]);
  const sides: [Pt, Pt][] = [
    [[x1, z1], [x2, z1]],
    [[x2, z1], [x2, z2]],
    [[x2, z2], [x1, z2]],
    [[x1, z2], [x1, z1]],
  ];
  let next = floor;
  for (const [s, e] of sides) {
    if (!isCovered(next, s, e)) next = { ...next, walls: [...next.walls, makeWall(next, s, e, isExternal)] };
  }
  return next;
}

/** Marks walls on the outer boundary as external (9") and the rest internal. */
export function reclassifyWalls(floor: FloorData): FloorData {
  if (floor.walls.length === 0) return floor;
  const b = computeFloorBounds({ ...floor, rooms: [], balconies: [] });
  const onEdge = (w: WallElement) =>
    (Math.abs(w.start[0] - b.minX) < 0.05 && Math.abs(w.end[0] - b.minX) < 0.05) ||
    (Math.abs(w.start[0] - b.maxX) < 0.05 && Math.abs(w.end[0] - b.maxX) < 0.05) ||
    (Math.abs(w.start[1] - b.minZ) < 0.05 && Math.abs(w.end[1] - b.minZ) < 0.05) ||
    (Math.abs(w.start[1] - b.maxZ) < 0.05 && Math.abs(w.end[1] - b.maxZ) < 0.05);
  return {
    ...floor,
    walls: floor.walls.map((w) => {
      const ext = onEdge(w);
      return ext === w.isExternal
        ? w
        : { ...w, isExternal: ext, thickness: ext ? floor.externalWallThickness : floor.internalWallThickness };
    }),
  };
}

export function deleteTarget(floor: FloorData, t: { kind: string; id: string }): FloorData {
  if (t.kind === "wall") {
    return {
      ...floor,
      walls: floor.walls.filter((w) => w.id !== t.id),
      openings: floor.openings.filter((o) => o.wallId !== t.id),
    };
  }
  if (t.kind === "opening") return { ...floor, openings: floor.openings.filter((o) => o.id !== t.id) };
  if (t.kind === "room") return { ...floor, rooms: floor.rooms.filter((r) => r.id !== t.id) };
  if (t.kind === "vehicle") return { ...floor, vehicles: floor.vehicles.filter((v) => v.id !== t.id) };
  if (t.kind === "column") return { ...floor, columns: floor.columns.filter((c) => c.id !== t.id) };
  if (t.kind === "staircase") return { ...floor, staircases: floor.staircases.filter((s) => s.id !== t.id) };
  return floor;
}

// ---------------------------------------------------------------------------
// Structural Columns

export function makeColumn(
  floor: FloorData,
  pos: Pt,
  opts: { width?: number; depth?: number; shape?: "square" | "round"; color?: string } = {}
): ColumnElement {
  return {
    id: generateId("col"),
    floorId: floor.id,
    position: rp(pos),
    width: opts.width ?? 0.23,
    depth: opts.depth ?? 0.3,
    height: floor.wallHeight,
    shape: opts.shape ?? "square",
    color: opts.color ?? "#64748b",
  };
}

export function moveColumn(floor: FloorData, columnId: string, delta: Pt): FloorData {
  return {
    ...floor,
    columns: floor.columns.map((c) =>
      c.id === columnId ? { ...c, position: rp([c.position[0] + delta[0], c.position[1] + delta[1]]) } : c
    ),
  };
}

// ---------------------------------------------------------------------------
// Staircases (matching Three.js StaircaseMesh in ArchitecturalElements.tsx)

export const STAIR_U_GAP = 0.15;

export function makeStaircase(
  floor: FloorData,
  pos: Pt,
  opts: {
    style?: StaircaseStyle;
    width?: number;
    runLength?: number;
    steps?: number;
    rotation?: number;
    railing?: boolean;
    materialColor?: string;
  } = {}
): StaircaseElement {
  return {
    id: generateId("stair"),
    floorId: floor.id,
    position: rp(pos),
    rotation: opts.rotation ?? 0,
    width: opts.width ?? 1.05,
    runLength: opts.runLength ?? 3.0,
    style: opts.style ?? "l_shaped",
    steps: opts.steps ?? 17,
    railing: opts.railing ?? true,
    materialColor: opts.materialColor ?? "#8f6544",
  };
}

export function moveStaircase(floor: FloorData, stairId: string, delta: Pt): FloorData {
  return {
    ...floor,
    staircases: floor.staircases.map((s) =>
      s.id === stairId ? { ...s, position: rp([s.position[0] + delta[0], s.position[1] + delta[1]]) } : s
    ),
  };
}

export function rotateStaircase(floor: FloorData, stairId: string, rotation: number): FloorData {
  return {
    ...floor,
    staircases: floor.staircases.map((s) => (s.id === stairId ? { ...s, rotation } : s)),
  };
}

/** Three.js Y-rotation maps local (lx, lz) -> (lx*cos + lz*sin, -lx*sin + lz*cos). */
export function stairLocalToWorld(s: StaircaseElement, local: Pt): Pt {
  const cos = Math.cos(s.rotation);
  const sin = Math.sin(s.rotation);
  return [
    s.position[0] + local[0] * cos + local[1] * sin,
    s.position[1] - local[0] * sin + local[1] * cos,
  ];
}

export function stairWorldToLocal(s: StaircaseElement, world: Pt): Pt {
  const dx = world[0] - s.position[0];
  const dz = world[1] - s.position[1];
  const cos = Math.cos(s.rotation);
  const sin = Math.sin(s.rotation);
  return [dx * cos - dz * sin, dx * sin + dz * cos];
}

export interface LocalRect {
  kind: "flight1" | "landing" | "flight2";
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  steps?: number;
  /** Direction of travel in stair-local coordinates */
  dir?: "-z" | "+x" | "+z";
}

/** Flight & landing rectangles in stair-local coords (bottom-center of step 1 at [0,0]). */
export function staircaseLocalRects(s: StaircaseElement): LocalRect[] {
  const w = Math.max(0.5, s.width);
  const hw = w / 2;
  const steps = Math.max(4, s.steps);
  if (s.style === "straight") {
    return [{ kind: "flight1", minX: -hw, maxX: hw, minZ: -s.runLength, maxZ: 0, steps, dir: "-z" }];
  }
  const firstHalf = Math.floor(steps / 2);
  const secondHalf = steps - firstHalf;
  const flightLen = Math.max(0.6, s.runLength - w);
  if (s.style === "u_shaped") {
    const gap = STAIR_U_GAP;
    return [
      { kind: "flight1", minX: -hw, maxX: hw, minZ: -flightLen, maxZ: 0, steps: firstHalf, dir: "-z" },
      { kind: "landing", minX: -hw, maxX: 1.5 * w + gap, minZ: -(flightLen + w), maxZ: -flightLen },
      { kind: "flight2", minX: hw + gap, maxX: 1.5 * w + gap, minZ: -flightLen, maxZ: 0, steps: secondHalf, dir: "+z" },
    ];
  }
  // l_shaped: lower flight goes -Z, landing at [-w/2..+w/2, -(flightLen+w)..-flightLen], upper flight goes +X
  return [
    { kind: "flight1", minX: -hw, maxX: hw, minZ: -flightLen, maxZ: 0, steps: firstHalf, dir: "-z" },
    { kind: "landing", minX: -hw, maxX: hw, minZ: -(flightLen + w), maxZ: -flightLen },
    { kind: "flight2", minX: hw, maxX: hw + flightLen, minZ: -(flightLen + w), maxZ: -flightLen, steps: secondHalf, dir: "+x" },
  ];
}

export function staircaseRotateHandle(s: StaircaseElement, view: View): Pt {
  const reach = 22 / view.scale;
  return stairLocalToWorld(s, [0, reach]);
}

export function staircaseMetrics(
  s: StaircaseElement,
  floorHeight: number
): { riserMm: number; treadMm: number; blondelMm: number; ok: boolean; note: string } {
  const steps = Math.max(4, s.steps);
  const riserMm = Math.round((floorHeight / steps) * 1000);
  const treadMm =
    s.style === "straight"
      ? Math.round((s.runLength / steps) * 1000)
      : Math.round((Math.max(0.6, s.runLength - s.width) / Math.max(1, Math.floor(steps / 2))) * 1000);
  const blondelMm = 2 * riserMm + treadMm;
  const issues: string[] = [];
  if (riserMm > 195) issues.push(`Riser steep (${riserMm} > 195 mm)`);
  if (riserMm < 140) issues.push(`Riser shallow (${riserMm} < 140 mm)`);
  if (treadMm < 230) issues.push(`Tread narrow (${treadMm} < 230 mm)`);
  if (blondelMm < 570 || blondelMm > 660) issues.push(`2R+T=${blondelMm} mm (ideal 570–660)`);
  const ok = issues.length === 0;
  return {
    riserMm,
    treadMm,
    blondelMm,
    ok,
    note: ok ? "Comfortable residential proportion (NBC)" : issues.join(" · "),
  };
}

// ---------------------------------------------------------------------------
// Floor cloning (Copy previous / source floor)

/**
 * Deep-copies geometry from `source` into `target` with fresh IDs and remapped
 * wall/room references, preserving `target`'s identity, level, name and calibration.
 */
export function cloneFloorContent(
  source: FloorData,
  target: FloorData,
  mode: "all" | "structure"
): FloorData {
  const fid = target.id;
  const wallIdMap = new Map<string, string>();
  const walls = source.walls.map((w) => {
    const id = generateId("w");
    wallIdMap.set(w.id, id);
    return {
      ...w,
      id,
      floorId: fid,
      start: [...w.start] as [number, number],
      end: [...w.end] as [number, number],
    };
  });
  const columns = source.columns.map((c) => ({
    ...c,
    id: generateId("col"),
    floorId: fid,
    position: [...c.position] as [number, number],
    height: target.wallHeight || c.height,
  }));
  const beams = source.beams.map((b) => ({
    ...b,
    id: generateId("bm"),
    floorId: fid,
    start: [...b.start] as [number, number],
    end: [...b.end] as [number, number],
  }));
  const staircases = source.staircases.map((s) => ({
    ...s,
    id: generateId("stair"),
    floorId: fid,
    position: [...s.position] as [number, number],
  }));

  if (mode === "structure") {
    return {
      ...target,
      walls,
      columns,
      beams,
      staircases,
      openings: [],
      rooms: [],
      balconies: [],
      furniture: [],
      vehicles: [],
    };
  }

  const openings = source.openings.flatMap((o) => {
    const newWallId = wallIdMap.get(o.wallId);
    if (!newWallId) return [];
    return [{ ...o, id: generateId("op"), floorId: fid, wallId: newWallId }];
  });

  const roomIdMap = new Map<string, string>();
  const rooms = source.rooms.map((r) => {
    const id = generateId("rm");
    roomIdMap.set(r.id, id);
    return {
      ...r,
      id,
      floorId: fid,
      polygon: r.polygon.map((p) => [...p] as [number, number]),
      bounds: { ...r.bounds },
    };
  });

  const balconies = source.balconies.map((b) => ({
    ...b,
    id: generateId("balc"),
    floorId: fid,
    bounds: { ...b.bounds },
    openSides: [...b.openSides],
  }));

  const vehicles =
    target.level === 0
      ? source.vehicles.flatMap((v) => {
          const newRoomId = roomIdMap.get(v.roomId) ?? rooms.find((r) => r.type === "parking")?.id;
          if (!newRoomId) return [];
          return [
            {
              ...v,
              id: generateId("veh"),
              floorId: fid,
              roomId: newRoomId,
              position: [...v.position] as [number, number, number],
            },
          ];
        })
      : [];

  return {
    ...target,
    walls,
    openings,
    rooms,
    columns,
    beams,
    staircases,
    balconies,
    furniture: [],
    vehicles,
  };
}

/** Scales the whole drawing about the origin (scale calibration). */
export function scaleFloor(floor: FloorData, factor: number): FloorData {
  const s = (p: Pt): Pt => rp([p[0] * factor, p[1] * factor]);
  return {
    ...floor,
    walls: floor.walls.map((w) => ({ ...w, start: s(w.start), end: s(w.end) })),
    openings: floor.openings.map((o) => ({ ...o, offset: r2(o.offset * factor) })),
    rooms: floor.rooms.map((r) => {
      const poly = r.polygon.map((p) => s(p as Pt)) as [number, number][];
      return { ...r, polygon: poly, bounds: computeRoomBounds(poly) };
    }),
    staircases: floor.staircases.map((st) => ({ ...st, position: s(st.position) })),
    columns: floor.columns.map((c) => ({ ...c, position: s(c.position) })),
    balconies: floor.balconies.map((bl) => ({
      ...bl,
      bounds: {
        minX: r2(bl.bounds.minX * factor),
        maxX: r2(bl.bounds.maxX * factor),
        minZ: r2(bl.bounds.minZ * factor),
        maxZ: r2(bl.bounds.maxZ * factor),
      },
    })),
    furniture: [],
    vehicles: floor.vehicles.map((v) => ({
      ...v,
      position: [r2(v.position[0] * factor), v.position[1], r2(v.position[2] * factor)],
    })),
    calibration: floor.calibration
      ? {
          ...floor.calibration,
          pixelsPerMeter: floor.calibration.pixelsPerMeter / factor,
          originOffsetX: r2(floor.calibration.originOffsetX * factor),
          originOffsetZ: r2(floor.calibration.originOffsetZ * factor),
        }
      : undefined,
  };
}
