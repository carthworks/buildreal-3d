import type { FloorData, FloorVisibilityMode, RoomElement } from "@/types/building";
import { computeFloorBounds } from "@/lib/autoFurnish";

/**
 * Geometry for the 3D room labels: where a label sits inside its room, and
 * whether walls, slabs or the roof hide that spot from the camera.
 * Plain numbers only, so it can be tested without a 3D scene.
 */
export type Vec3 = [number, number, number];

/** A solid box that can hide a room: centre, direction and half sizes in plan, plus a height range. */
export interface Occluder {
  cx: number;
  cz: number;
  /** Unit direction of the long side in plan. */
  ux: number;
  uz: number;
  halfLength: number;
  halfWidth: number;
  y0: number;
  y1: number;
}

/** Heights above the floor (m) tried in order: on the floor, table height, upper wall. */
const ANCHOR_HEIGHTS = [0.25, 1.1, 2];

function insidePolygon(x: number, z: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function distanceToEdges(x: number, z: number, poly: [number, number][]): number {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j];
    const dx = poly[i][0] - ax;
    const dz = poly[i][1] - az;
    const len2 = dx * dx + dz * dz;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2)) : 0;
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}

/** Plan point for the label: the room centre, or for L-shaped rooms the roomiest point inside. */
export function roomLabelPoint(room: Pick<RoomElement, "polygon" | "bounds">): [number, number] {
  const { minX, maxX, minZ, maxZ } = room.bounds;
  const centre: [number, number] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
  const poly = room.polygon;
  if (!poly || poly.length < 5) return centre;
  const reach = Math.min(maxX - minX, maxZ - minZ) / 2;
  if (insidePolygon(centre[0], centre[1], poly) && distanceToEdges(centre[0], centre[1], poly) > reach * 0.6) {
    return centre;
  }
  let best = centre;
  let bestDistance = -1;
  const STEPS = 24;
  for (let i = 1; i < STEPS; i++) {
    for (let j = 1; j < STEPS; j++) {
      const x = minX + ((maxX - minX) * i) / STEPS;
      const z = minZ + ((maxZ - minZ) * j) / STEPS;
      if (!insidePolygon(x, z, poly)) continue;
      const d = distanceToEdges(x, z, poly);
      if (d > bestDistance + 1e-6) {
        bestDistance = d;
        best = [x, z];
      }
    }
  }
  return best;
}

/** Everything solid that is currently drawn: walls, floor slabs, balcony slabs and the roof. */
export function buildOccluders(
  floors: FloorData[],
  elevations: number[],
  opts: {
    floorVisibility: FloorVisibilityMode;
    activeFloorIndex: number;
    /** World height of the horizontal section cut, or null when it is off. */
    cutHeight: number | null;
  }
): Occluder[] {
  const out: Occluder[] = [];
  const isolated = opts.floorVisibility === "isolated";
  const push = (o: Occluder) => {
    const y1 = opts.cutHeight === null ? o.y1 : Math.min(o.y1, opts.cutHeight);
    if (y1 > o.y0) out.push({ ...o, y1 });
  };
  const pushSlab = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, margin: number, y0: number, y1: number) =>
    push({
      cx: (b.minX + b.maxX) / 2,
      cz: (b.minZ + b.maxZ) / 2,
      ux: 1,
      uz: 0,
      halfLength: (b.maxX - b.minX) / 2 + margin,
      halfWidth: (b.maxZ - b.minZ) / 2 + margin,
      y0,
      y1,
    });

  floors.forEach((floor, idx) => {
    if (isolated && idx !== opts.activeFloorIndex) return;
    if (!floor.walls.length && !floor.rooms.length && !floor.balconies.length) return;
    const y = elevations[idx] ?? 0;
    const bounds = computeFloorBounds(floor);
    pushSlab(bounds, 0.17, y - floor.slabThickness, y);
    for (const b of floor.balconies) pushSlab(b.bounds, 0, y - 0.12, y);
    for (const w of floor.walls) {
      const dx = w.end[0] - w.start[0];
      const dz = w.end[1] - w.start[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      push({
        cx: (w.start[0] + w.end[0]) / 2,
        cz: (w.start[1] + w.end[1]) / 2,
        ux: dx / len,
        uz: dz / len,
        halfLength: len / 2,
        halfWidth: w.thickness / 2,
        y0: y,
        y1: y + w.height,
      });
    }
    if (!isolated && idx === floors.length - 1) {
      pushSlab(bounds, 0.4, y + floor.wallHeight, y + floor.wallHeight + 0.3);
    }
  });
  return out;
}

/** True when the straight line between two points passes through the box. */
export function segmentHits(from: Vec3, to: Vec3, o: Occluder): boolean {
  let t0 = 0;
  let t1 = 1;
  const clip = (start: number, delta: number, lo: number, hi: number): boolean => {
    if (Math.abs(delta) < 1e-9) return start > lo && start < hi;
    const a = (lo - start) / delta;
    const b = (hi - start) / delta;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
    return t0 < t1;
  };
  const fx = from[0] - o.cx;
  const fz = from[2] - o.cz;
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  return (
    clip(from[1], to[1] - from[1], o.y0, o.y1) &&
    clip(fx * o.ux + fz * o.uz, dx * o.ux + dz * o.uz, -o.halfLength, o.halfLength) &&
    clip(fz * o.ux - fx * o.uz, dz * o.ux - dx * o.uz, -o.halfWidth, o.halfWidth)
  );
}

/**
 * Height above the floor at which the room can be seen from `eye`, or null
 * when the room is hidden. The floor is preferred, so labels sit in the room.
 */
export function visibleAnchorHeight(
  eyeFor: (target: Vec3) => Vec3,
  point: [number, number],
  floorY: number,
  occluders: Occluder[],
  cutHeight: number | null,
  /** Height of a closed false ceiling above the floor, or null when the room is open from above. */
  ceilingHeight: number | null = null
): number | null {
  // Seen from above a closed ceiling, the ceiling is all you see of the room, so the label goes on it.
  const onCeiling =
    ceilingHeight !== null &&
    (cutHeight === null || floorY + ceilingHeight < cutHeight) &&
    eyeFor([point[0], floorY + ceilingHeight, point[1]])[1] > floorY + ceilingHeight;
  for (const h of onCeiling ? [ceilingHeight + 0.02] : ANCHOR_HEIGHTS) {
    const y = floorY + h;
    if (cutHeight !== null && y > cutHeight) break;
    const target: Vec3 = [point[0], y, point[1]];
    const eye = eyeFor(target);
    if (!occluders.some((o) => segmentHits(eye, target, o))) return h;
  }
  return null;
}

export interface LabelBox {
  id: string;
  /** Screen centre in pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Largest vertical move that still keeps the label over its room. */
  maxShift: number;
  /** Distance to the camera; nearer labels are placed first. */
  depth: number;
}

/** Vertical nudges that stop labels covering each other; null = no free spot inside the room. */
export function separateLabels(boxes: LabelBox[], gap = 3): Map<string, number | null> {
  const placed: LabelBox[] = [];
  const result = new Map<string, number | null>();
  const free = (b: LabelBox, dy: number) =>
    placed.every(
      (p) => Math.abs(p.x - b.x) >= (p.w + b.w) / 2 + gap || Math.abs(p.y - (b.y + dy)) >= (p.h + b.h) / 2 + gap
    );
  for (const b of [...boxes].sort((a, c) => a.depth - c.depth)) {
    let dy: number | null = null;
    for (let step = 0; step <= b.maxShift && dy === null; step += 4) {
      if (free(b, step)) dy = step;
      else if (free(b, -step)) dy = -step;
    }
    result.set(b.id, dy);
    if (dy !== null) placed.push({ ...b, y: b.y + dy });
  }
  return result;
}
