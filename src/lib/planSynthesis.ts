/**
 * Builds a FloorData from room rectangles in plan metres.
 *
 * Used when room geometry comes from rectangles (AI-estimated boxes when the
 * raster parser could not separate rooms, and later the prompt-to-house layout
 * solver). Walls are derived from room edges, de-duplicated, and openings are
 * synthesized with sensible defaults; the user refines them in the 2D editor.
 */
import {
  BalconyElement,
  Bounds2D,
  ColumnElement,
  FloorData,
  OpeningElement,
  RoomElement,
  RoomType,
  StaircaseElement,
  WallElement,
} from "@/types/building";
import { autoFurnishFloor } from "@/lib/autoFurnish";
import { defaultMaterialForRoom } from "@/lib/floorPlanParser";
import { ftToM, generateId, inToM } from "@/lib/utils";

export const DEFAULT_WALL_H = ftToM(10);
export const EXT_WALL_T = inToM(9);
export const INT_WALL_T = inToM(4.5);
export const SLAB_T = inToM(6);

export interface RoomRect {
  name: string;
  type: RoomType;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const r2 = (v: number) => Number(v.toFixed(2));

/**
 * Clusters nearly-aligned room edges (within 0.4 m) to their cluster mean so
 * slightly gapped or overlapping AI room boxes share clean single walls instead
 * of generating double parallel slivers.
 */
function snapAlignedRects(rects: RoomRect[], tol = 0.4): RoomRect[] {
  if (rects.length < 2) return rects;
  const out = rects.map((r) => ({ ...r }));

  const snapAxis = (isX: boolean) => {
    const vals: number[] = [];
    for (const r of out) {
      vals.push(isX ? r.minX : r.minZ, isX ? r.maxX : r.maxZ);
    }
    vals.sort((a, b) => a - b);
    const clusters: { mean: number; members: number[] }[] = [];
    for (const v of vals) {
      const last = clusters[clusters.length - 1];
      if (last && v - last.mean <= tol) {
        last.members.push(v);
        last.mean = last.members.reduce((a, b) => a + b, 0) / last.members.length;
      } else {
        clusters.push({ mean: v, members: [v] });
      }
    }
    const mapCoord = (v: number) => {
      const c = clusters.find((cl) => Math.abs(cl.mean - v) <= tol);
      return c && c.members.length >= 2 ? r2(c.mean) : v;
    };
    for (const r of out) {
      if (isX) {
        const lo = mapCoord(r.minX);
        const hi = mapCoord(r.maxX);
        if (hi - lo >= 0.8) {
          r.minX = lo;
          r.maxX = hi;
        }
      } else {
        const lo = mapCoord(r.minZ);
        const hi = mapCoord(r.maxZ);
        if (hi - lo >= 0.8) {
          r.minZ = lo;
          r.maxZ = hi;
        }
      }
    }
  };

  snapAxis(true);
  snapAxis(false);
  return out;
}

export function floorNameForLevel(level: number): string {
  return level === 0 ? "Ground Floor" : level === 1 ? "First Floor" : `Floor ${level}`;
}

export function makeRoom(fid: string, rect: RoomRect): RoomElement {
  const { minX, maxX, minZ, maxZ } = rect;
  const mat = defaultMaterialForRoom(rect.type);
  const open = rect.type === "parking" || rect.type === "balcony" || rect.type === "terrace";
  return {
    id: generateId("rm"),
    floorId: fid,
    name: rect.name,
    type: rect.type,
    polygon: [
      [minX, minZ],
      [maxX, minZ],
      [maxX, maxZ],
      [minX, maxZ],
    ],
    bounds: { minX, maxX, minZ, maxZ },
    floorMaterial: mat.mat,
    floorColor: mat.color,
    hasFalseCeiling: !open,
    hasCeilingLight: !open,
  };
}

/** A staircase sized to fit inside a room, optionally centred on a point. */
export function makeStaircase(fid: string, b: Bounds2D, at?: [number, number]): StaircaseElement {
  const rw = b.maxX - b.minX;
  const rd = b.maxZ - b.minZ;
  const width = Math.min(1.15, Math.max(0.85, rw * 0.36));
  const runLength = Math.min(3.1, Math.max(2.2, rd * 0.55));
  const px = at ? Math.min(b.maxX - width / 2, Math.max(b.minX + width / 2, at[0])) : (b.minX + b.maxX) / 2;
  const pz = at
    ? Math.min(b.maxZ - 0.3, Math.max(b.minZ + 0.3, at[1]))
    : b.maxZ - Math.min(1.4, rd * 0.28);
  return {
    id: generateId("stair"),
    floorId: fid,
    position: [r2(px), r2(pz)],
    rotation: 0,
    width,
    runLength,
    style: "l_shaped",
    steps: 16,
    railing: true,
    materialColor: "#8f6544",
  };
}

export function synthesizeFloorFromRects(input: {
  level: number;
  title?: string;
  rects: RoomRect[];
  stairPoints?: [number, number][];
}): FloorData {
  const fid = `floor_${input.level}`;
  const rects = snapAlignedRects(
    input.rects.slice(0, 24).map((r) => ({
      ...r,
      minX: r2(r.minX),
      maxX: r2(r.maxX),
      minZ: r2(r.minZ),
      maxZ: r2(r.maxZ),
    }))
  );

  const fp = {
    minX: Math.min(...rects.map((r) => r.minX)),
    maxX: Math.max(...rects.map((r) => r.maxX)),
    minZ: Math.min(...rects.map((r) => r.minZ)),
    maxZ: Math.max(...rects.map((r) => r.maxZ)),
  };
  const tolX = Math.max(0.3, (fp.maxX - fp.minX) * 0.06);
  const tolZ = Math.max(0.3, (fp.maxZ - fp.minZ) * 0.06);

  const rooms: RoomElement[] = [];
  const balconies: BalconyElement[] = [];
  const columns: ColumnElement[] = [];
  const rawSegs: { start: [number, number]; end: [number, number] }[] = [];

  for (const r of rects) {
    const { minX, maxX, minZ, maxZ } = r;
    rooms.push(makeRoom(fid, r));

    const atSouth = maxZ > fp.maxZ - tolZ;
    const atNorth = minZ < fp.minZ + tolZ;
    const atWest = minX < fp.minX + tolX;
    const atEast = maxX > fp.maxX - tolX;

    if (r.type === "balcony" || r.type === "terrace" || r.type === "porch") {
      const openSides: BalconyElement["openSides"] = [];
      if (atSouth) openSides.push("south");
      if (atWest) openSides.push("west");
      if (atEast) openSides.push("east");
      if (openSides.length === 0) openSides.push("south");
      balconies.push({
        id: generateId("balc"),
        floorId: fid,
        bounds: { minX, maxX, minZ, maxZ },
        railingStyle: "glass",
        floorMaterial: r.type === "porch" ? "granite" : "ceramic_tile",
        openSides,
      });
      if (!atNorth) rawSegs.push({ start: [minX, minZ], end: [maxX, minZ] });
      if (!openSides.includes("south")) rawSegs.push({ start: [minX, maxZ], end: [maxX, maxZ] });
      if (!openSides.includes("west")) rawSegs.push({ start: [minX, minZ], end: [minX, maxZ] });
      if (!openSides.includes("east")) rawSegs.push({ start: [maxX, minZ], end: [maxX, maxZ] });
    } else if (r.type === "parking") {
      rawSegs.push({ start: [minX, minZ], end: [maxX, minZ] }, { start: [minX, minZ], end: [minX, maxZ] });
      if (!atEast) rawSegs.push({ start: [maxX, minZ], end: [maxX, maxZ] });
      columns.push({
        id: generateId("col"),
        floorId: fid,
        position: [maxX - 0.16, maxZ - 0.16],
        width: 0.34,
        depth: 0.34,
        height: DEFAULT_WALL_H,
        shape: "square",
        color: "#d4cec4",
      });
    } else {
      rawSegs.push(
        { start: [minX, minZ], end: [maxX, minZ] },
        { start: [maxX, minZ], end: [maxX, maxZ] },
        { start: [maxX, maxZ], end: [minX, maxZ] },
        { start: [minX, maxZ], end: [minX, minZ] }
      );
    }
  }

  const deduped: typeof rawSegs = [];
  for (const seg of rawSegs) {
    if (Math.hypot(seg.end[0] - seg.start[0], seg.end[1] - seg.start[1]) < 0.4) continue;
    const isH = Math.abs(seg.start[1] - seg.end[1]) < 0.08;
    const isV = Math.abs(seg.start[0] - seg.end[0]) < 0.08;

    if (isH || isV) {
      const a0 = isH ? Math.min(seg.start[0], seg.end[0]) : Math.min(seg.start[1], seg.end[1]);
      const a1 = isH ? Math.max(seg.start[0], seg.end[0]) : Math.max(seg.start[1], seg.end[1]);
      const c = isH ? (seg.start[1] + seg.end[1]) / 2 : (seg.start[0] + seg.end[0]) / 2;
      const merged = deduped.find((d) => {
        const dIsH = Math.abs(d.start[1] - d.end[1]) < 0.08;
        const dIsV = Math.abs(d.start[0] - d.end[0]) < 0.08;
        if (isH !== dIsH || isV !== dIsV) return false;
        const dc = isH ? (d.start[1] + d.end[1]) / 2 : (d.start[0] + d.end[0]) / 2;
        if (Math.abs(dc - c) > 0.25) return false;
        const d0 = isH ? Math.min(d.start[0], d.end[0]) : Math.min(d.start[1], d.end[1]);
        const d1 = isH ? Math.max(d.start[0], d.end[0]) : Math.max(d.start[1], d.end[1]);
        return a0 <= d1 + 0.15 && a1 >= d0 - 0.15;
      });
      if (merged) {
        const d0 = isH ? Math.min(merged.start[0], merged.end[0]) : Math.min(merged.start[1], merged.end[1]);
        const d1 = isH ? Math.max(merged.start[0], merged.end[0]) : Math.max(merged.start[1], merged.end[1]);
        const dc = isH ? (merged.start[1] + merged.end[1]) / 2 : (merged.start[0] + merged.end[0]) / 2;
        const n0 = r2(Math.min(a0, d0));
        const n1 = r2(Math.max(a1, d1));
        const nc = r2(dc);
        merged.start = isH ? [n0, nc] : [nc, n0];
        merged.end = isH ? [n1, nc] : [nc, n1];
        continue;
      }
    }

    const near = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.25;
    const exists = deduped.some(
      (d) => (near(d.start, seg.start) && near(d.end, seg.end)) || (near(d.start, seg.end) && near(d.end, seg.start))
    );
    if (!exists) deduped.push({ start: [...seg.start], end: [...seg.end] });
  }

  const walls: WallElement[] = deduped.map((seg) => {
    const onEdge = (v1: number, v2: number, edge: number, tol: number) =>
      Math.abs(v1 - edge) < tol && Math.abs(v2 - edge) < tol;
    const isExt =
      onEdge(seg.start[0], seg.end[0], fp.minX, 0.4) ||
      onEdge(seg.start[0], seg.end[0], fp.maxX, 0.4) ||
      onEdge(seg.start[1], seg.end[1], fp.minZ, 0.4) ||
      onEdge(seg.start[1], seg.end[1], fp.maxZ, 0.4);
    return {
      id: generateId("w"),
      floorId: fid,
      start: seg.start,
      end: seg.end,
      thickness: isExt ? EXT_WALL_T : INT_WALL_T,
      height: DEFAULT_WALL_H,
      isExternal: isExt,
    };
  });

  const openings = synthesizeDefaultOpenings(fid, walls);

  const staircases: StaircaseElement[] = [];
  if (input.stairPoints && input.stairPoints.length > 0) {
    for (const p of input.stairPoints.slice(0, 2)) {
      const host = rooms.find(
        (rm) => p[0] >= rm.bounds.minX && p[0] <= rm.bounds.maxX && p[1] >= rm.bounds.minZ && p[1] <= rm.bounds.maxZ
      );
      if (host) staircases.push(makeStaircase(fid, host.bounds, p));
    }
  } else {
    const stairRoom = rooms.find(
      (r) => r.type === "hallway" || /stair|foyer/i.test(r.name)
    );
    if (stairRoom) staircases.push(makeStaircase(fid, stairRoom.bounds));
  }

  return autoFurnishFloor({
    id: fid,
    level: input.level,
    name: input.title?.trim() || floorNameForLevel(input.level),
    wallHeight: DEFAULT_WALL_H,
    slabThickness: SLAB_T,
    externalWallThickness: EXT_WALL_T,
    internalWallThickness: INT_WALL_T,
    walls,
    openings,
    rooms,
    columns,
    beams: [],
    staircases,
    balconies,
    furniture: [],
    vehicles: [],
  });
}

/** Main door on the front-most (+Z) external wall, windows on other long external walls, doors on internal walls. */
export function synthesizeDefaultOpenings(fid: string, walls: WallElement[]): OpeningElement[] {
  const openings: OpeningElement[] = [];
  let placedMainDoor = false;
  const sorted = [...walls].sort((a, b) => (b.start[1] + b.end[1]) / 2 - (a.start[1] + a.end[1]) / 2);
  for (const w of sorted) {
    const len = Math.hypot(w.end[0] - w.start[0], w.end[1] - w.start[1]);
    if (len < 1.5) continue;
    if (w.isExternal) {
      if (!placedMainDoor && len >= 2.2) {
        openings.push(makeOpening(fid, w.id, "main_door", len * 0.5, len));
        placedMainDoor = true;
      } else if (len >= 2.4) {
        openings.push(makeOpening(fid, w.id, "window", len * 0.5, len));
      }
    } else if (len >= 1.6) {
      openings.push(makeOpening(fid, w.id, "door", len * 0.5, len));
    }
  }
  return openings;
}

export type OpeningKind = "main_door" | "door" | "sliding_door" | "window";

/** An opening of a standard size, clamped to fit its wall. */
export function makeOpening(
  fid: string,
  wallId: string,
  kind: OpeningKind,
  offset: number,
  wallLength: number
): OpeningElement {
  const spec = {
    main_door: { type: "door", variant: "main_entry", width: 1.2, height: 2.3, sill: 0, frame: "#2d241e", panel: "#634129" },
    door: { type: "door", variant: "single", width: 0.92, height: 2.15, sill: 0, frame: "#4f3726", panel: "#8a6244" },
    sliding_door: { type: "door", variant: "sliding", width: 1.8, height: 2.2, sill: 0, frame: "#24272d", panel: "#8ec5e8" },
    window: { type: "window", variant: wallLength > 4.5 ? "picture" : "casement", width: 1.5, height: 1.5, sill: 0.8, frame: "#24272d", panel: "#8ec5e8" },
  }[kind] as {
    type: "door" | "window";
    variant: OpeningElement["variant"];
    width: number;
    height: number;
    sill: number;
    frame: string;
    panel: string;
  };
  const width = Math.max(0.6, Math.min(spec.width, wallLength - 0.3, wallLength * 0.6));
  const half = width / 2 + 0.1;
  const clamped = Math.min(Math.max(offset, half), Math.max(half, wallLength - half));
  return {
    id: generateId("op"),
    floorId: fid,
    wallId,
    type: spec.type,
    variant: spec.variant,
    offset: r2(clamped),
    width: r2(width),
    height: spec.height,
    sillHeight: spec.sill,
    frameColor: spec.frame,
    panelColor: spec.panel,
  };
}
