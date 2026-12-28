/**
 * Guided walkthrough tour: plans a walking route through the house from the
 * floor plan alone (rooms, walls, doors, stairs), then turns it into a smooth,
 * time-based camera path.
 *
 * Pure math with no browser or three.js dependency, so the same plan drives the
 * live tour in the 3D view, the "Walkthrough tour" video shot and the tests.
 */
import type {
  BuildingProject,
  FloorData,
  OpeningElement,
  RoomElement,
  RoomType,
  StaircaseElement,
  WallElement,
} from "@/types/building";

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export type TourSpeed = "relaxed" | "quick";

export const EYE_HEIGHT = 1.62;

export const TOUR_SPEEDS: Record<TourSpeed, { label: string; walk: number; dwell: number }> = {
  relaxed: { label: "Relaxed", walk: 1.05, dwell: 3.6 },
  quick: { label: "Quick", walk: 1.7, dwell: 2.2 },
};

/** Rooms the tour stops in, best first. Others are walked through but not shown. */
const STOP_PRIORITY: Partial<Record<RoomType, number>> = {
  living: 0,
  dining: 1,
  kitchen: 2,
  bedroom: 3,
  balcony: 4,
  terrace: 5,
};

export interface TourStop {
  /** Seconds from the start of the tour when the camera arrives. */
  time: number;
  /** How long the camera lingers and looks around. */
  dwell: number;
  roomId: string;
  floorIndex: number;
  name: string;
  type: RoomType;
  /** Width × depth in metres. */
  size: Vec2;
}

export interface TourSection {
  /** Seconds from the start when this part begins. */
  start: number;
  end: number;
  kind: "approach" | "walk" | "stairs" | "dwell";
  /** Path distance (metres) at the start and end of a moving section. */
  fromS: number;
  toS: number;
  /** For a dwell: the stop it belongs to. */
  stopIndex?: number;
}

export interface TourPlan {
  /** Densely sampled, smoothed camera path (eye positions). */
  points: Vec3[];
  /** Cumulative distance along `points`. */
  cumulative: number[];
  sections: TourSection[];
  stops: TourStop[];
  duration: number;
  /** Where the tour enters the house (door centre), if it found a door. */
  entrance: Vec3 | null;
  /** Rooms the tour couldn't reach (no doorway or opening to them). */
  skipped: string[];
  speed: TourSpeed;
}

export interface PlanTourOptions {
  speed?: TourSpeed;
  /** Stop adding rooms once the tour would run longer than this (for videos). */
  maxDurationSec?: number;
  /** Only tour these floors (indices). Default: every floor with rooms. */
  floors?: number[];
}

// ---------------------------------------------------------------------------
// Geometry helpers

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const add = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];
const mul = (a: Vec2, k: number): Vec2 => [a[0] * k, a[1] * k];
const len = (a: Vec2) => Math.hypot(a[0], a[1]);
const dist2 = (a: Vec2, b: Vec2) => len(sub(a, b));
const dist3 = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function pointInPolygon(p: Vec2, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi || 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function roomContains(room: RoomElement, p: Vec2): boolean {
  if (room.polygon && room.polygon.length >= 3) return pointInPolygon(p, room.polygon);
  const b = room.bounds;
  return p[0] >= b.minX && p[0] <= b.maxX && p[1] >= b.minZ && p[1] <= b.maxZ;
}

/** Smallest room containing the point (rooms can be nested, e.g. a porch inside a plot). */
export function roomAt(floor: FloorData, p: Vec2): RoomElement | null {
  let best: RoomElement | null = null;
  let bestArea = Infinity;
  for (const r of floor.rooms) {
    if (!roomContains(r, p)) continue;
    const area = (r.bounds.maxX - r.bounds.minX) * (r.bounds.maxZ - r.bounds.minZ);
    if (area < bestArea) {
      best = r;
      bestArea = area;
    }
  }
  return best;
}

export function roomCentre(room: RoomElement): Vec2 {
  const b = room.bounds;
  const c: Vec2 = [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2];
  if (roomContains(room, c) || !room.polygon?.length) return c;
  // L-shaped room: use the polygon vertex average nudged inside, else the
  // middle of the largest inside sample.
  let best: Vec2 = c;
  let bestScore = -Infinity;
  for (let i = 1; i < 8; i++) {
    for (let j = 1; j < 8; j++) {
      const p: Vec2 = [b.minX + ((b.maxX - b.minX) * i) / 8, b.minZ + ((b.maxZ - b.minZ) * j) / 8];
      if (!roomContains(room, p)) continue;
      const score = -dist2(p, c);
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
  }
  return best;
}

interface WallInfo {
  wall: WallElement;
  dir: Vec2;
  normal: Vec2;
  length: number;
  doors: { from: number; to: number }[];
}

function wallInfos(floor: FloorData): WallInfo[] {
  const out: WallInfo[] = [];
  for (const wall of floor.walls) {
    const d = sub(wall.end, wall.start);
    const l = len(d);
    if (l < 0.05) continue;
    const dir = mul(d, 1 / l);
    const doors = floor.openings
      .filter((o) => o.wallId === wall.id && o.type === "door")
      .map((o) => ({ from: o.offset - o.width / 2 + 0.08, to: o.offset + o.width / 2 - 0.08 }));
    out.push({ wall, dir, normal: [-dir[1], dir[0]], length: l, doors });
  }
  return out;
}

/** True if walking straight from a to b would pass through a wall (doorways are open). */
export function segmentBlocked(a: Vec2, b: Vec2, walls: WallInfo[], margin = 0): boolean {
  const r = sub(b, a);
  for (const w of walls) {
    const s = sub(w.wall.end, w.wall.start);
    const denom = r[0] * s[1] - r[1] * s[0];
    if (Math.abs(denom) < 1e-9) continue; // parallel
    const qp = sub(w.wall.start, a);
    const t = (qp[0] * s[1] - qp[1] * s[0]) / denom;
    const u = (qp[0] * r[1] - qp[1] * r[0]) / denom;
    if (t <= 1e-6 || t >= 1 - 1e-6) continue;
    const along = u * w.length;
    if (along < -margin || along > w.length + margin) continue;
    if (w.doors.some((d) => along >= d.from && along <= d.to)) continue;
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Room graph

interface Edge {
  to: string;
  /** Points to walk through, in order, when going from this room to `to`. */
  via: Vec2[];
}

interface Entrance {
  roomId: string;
  inside: Vec2;
  door: Vec2;
  outward: Vec2;
  score: number;
}

interface FloorGraph {
  floor: FloorData;
  walls: WallInfo[];
  edges: Map<string, Edge[]>;
  entrances: Entrance[];
}

function addEdge(g: Map<string, Edge[]>, a: string, b: string, via: Vec2[]) {
  if (a === b) return;
  const list = g.get(a) ?? [];
  if (list.some((e) => e.to === b)) return;
  list.push({ to: b, via });
  g.set(a, list);
}

function buildGraph(floor: FloorData): FloorGraph {
  const walls = wallInfos(floor);
  const edges = new Map<string, Edge[]>();
  const entrances: Entrance[] = [];
  const centre: Vec2 = floor.rooms.length
    ? floor.rooms.reduce<Vec2>((acc, r) => add(acc, mul(roomCentre(r), 1 / floor.rooms.length)), [0, 0])
    : [0, 0];

  // Doors: probe both sides of each door.
  for (const op of floor.openings as OpeningElement[]) {
    if (op.type !== "door") continue;
    const w = walls.find((x) => x.wall.id === op.wallId);
    if (!w) continue;
    const c = add(w.wall.start, mul(w.dir, op.offset));
    const depth = Math.max(0.45, w.wall.thickness / 2 + 0.35);
    const pA = add(c, mul(w.normal, depth));
    const pB = add(c, mul(w.normal, -depth));
    const rA = roomAt(floor, pA);
    const rB = roomAt(floor, pB);
    if (rA && rB && rA.id !== rB.id) {
      addEdge(edges, rA.id, rB.id, [pA, pB]);
      addEdge(edges, rB.id, rA.id, [pB, pA]);
    } else if ((rA && !rB) || (!rA && rB)) {
      const inside = rA ? pA : pB;
      const outward = rA ? mul(w.normal, -1) : w.normal;
      const room = (rA ?? rB)!;
      // Prefer the main door, a door into the living room or porch, and a door
      // facing away from the middle of the house.
      const facing = Math.sign(
        outward[0] * (c[0] - centre[0]) + outward[1] * (c[1] - centre[1])
      );
      let score = facing > 0 ? 0 : 5;
      if (op.variant === "main_entry") score -= 10;
      if (room.type === "living" || room.type === "porch" || room.type === "hallway") score -= 3;
      if (room.type === "parking" || room.type === "utility" || room.type === "bathroom") score += 4;
      if (!w.wall.isExternal) score += 2;
      entrances.push({ roomId: room.id, inside, door: c, outward, score });
    }
  }

  // Open-plan connections: rooms sharing an edge with no wall between them.
  const rooms = floor.rooms;
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      const a = rooms[i].bounds;
      const b = rooms[j].bounds;
      const candidates: { p: Vec2; n: Vec2 }[] = [];
      const gap = 0.45;
      // Shared vertical edge (a left of b, or b left of a)
      for (const [x, n] of [
        [Math.abs(a.maxX - b.minX) < gap ? (a.maxX + b.minX) / 2 : NaN, 1],
        [Math.abs(b.maxX - a.minX) < gap ? (b.maxX + a.minX) / 2 : NaN, -1],
      ] as [number, number][]) {
        if (Number.isNaN(x)) continue;
        const lo = Math.max(a.minZ, b.minZ) + 0.4;
        const hi = Math.min(a.maxZ, b.maxZ) - 0.4;
        for (let z = lo; z <= hi; z += 0.2) candidates.push({ p: [x, z], n: [n, 0] });
      }
      for (const [z, n] of [
        [Math.abs(a.maxZ - b.minZ) < gap ? (a.maxZ + b.minZ) / 2 : NaN, 1],
        [Math.abs(b.maxZ - a.minZ) < gap ? (b.maxZ + a.minZ) / 2 : NaN, -1],
      ] as [number, number][]) {
        if (Number.isNaN(z)) continue;
        const lo = Math.max(a.minX, b.minX) + 0.4;
        const hi = Math.min(a.maxX, b.maxX) - 0.4;
        for (let x = lo; x <= hi; x += 0.2) candidates.push({ p: [x, z], n: [0, n] });
      }
      if (!candidates.length) continue;
      // The unblocked crossing nearest the middle of the open stretch.
      const open = candidates.filter(({ p, n }) => {
        const pa = add(p, mul(n, -0.5));
        const pb = add(p, mul(n, 0.5));
        return (
          roomAt(floor, pa)?.id === rooms[i].id &&
          roomAt(floor, pb)?.id === rooms[j].id &&
          !segmentBlocked(pa, pb, walls, 0.1)
        );
      });
      if (!open.length) continue;
      const mid = open[Math.floor(open.length / 2)];
      const pa = add(mid.p, mul(mid.n, -0.5));
      const pb = add(mid.p, mul(mid.n, 0.5));
      addEdge(edges, rooms[i].id, rooms[j].id, [pa, pb]);
      addEdge(edges, rooms[j].id, rooms[i].id, [pb, pa]);
    }
  }

  entrances.sort((x, y) => x.score - y.score);
  return { floor, walls, edges, entrances };
}

/** Shortest room-to-room route (by walking distance through doorway points). */
function route(g: FloorGraph, from: string, fromPt: Vec2, to: string): Vec2[] | null {
  if (from === to) return [];
  const dist = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, { room: string; via: Vec2[] }>();
  const pos = new Map<string, Vec2>([[from, fromPt]]);
  const open = new Set<string>([from]);
  while (open.size) {
    let cur = "";
    let best = Infinity;
    for (const r of open) {
      const d = dist.get(r)!;
      if (d < best) {
        best = d;
        cur = r;
      }
    }
    open.delete(cur);
    if (cur === to) break;
    for (const e of g.edges.get(cur) ?? []) {
      const p0 = pos.get(cur)!;
      const step = dist2(p0, e.via[0]) + dist2(e.via[0], e.via[e.via.length - 1]);
      const nd = best + step;
      if (nd < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, nd);
        prev.set(e.to, { room: cur, via: e.via });
        pos.set(e.to, e.via[e.via.length - 1]);
        open.add(e.to);
      }
    }
  }
  if (!prev.has(to)) return null;
  const chunks: Vec2[][] = [];
  let r = to;
  while (r !== from) {
    const p = prev.get(r)!;
    chunks.unshift(p.via);
    r = p.room;
  }
  return chunks.flat();
}

function routeLength(start: Vec2, pts: Vec2[], end: Vec2): number {
  let total = 0;
  let p = start;
  for (const q of [...pts, end]) {
    total += dist2(p, q);
    p = q;
  }
  return total;
}

// ---------------------------------------------------------------------------
// Stairs

/** Walking line of a staircase in plan, bottom to top, with the share of the climb at each point. */
function stairLine(stair: StaircaseElement): { pts: Vec2[]; rise: number[] } {
  const rot = stair.rotation;
  const toWorld = (lx: number, lz: number): Vec2 => [
    stair.position[0] + lx * Math.cos(rot) + lz * Math.sin(rot),
    stair.position[1] - lx * Math.sin(rot) + lz * Math.cos(rot),
  ];
  if (stair.style === "l_shaped") {
    const steps = Math.max(8, stair.steps);
    const firstHalf = Math.floor(steps / 2);
    const tread = (stair.runLength - stair.width) / Math.max(1, firstHalf);
    const landingZ = -(firstHalf * tread + stair.width / 2);
    const upperRun = (steps - firstHalf) * tread;
    return {
      pts: [toWorld(0, 0.7), toWorld(0, 0), toWorld(0, landingZ), toWorld(stair.width / 2 + upperRun, landingZ), toWorld(stair.width / 2 + upperRun + 0.7, landingZ)],
      rise: [0, 0, firstHalf / steps, 1, 1],
    };
  }
  return {
    pts: [toWorld(0, 0.7), toWorld(0, 0), toWorld(0, -stair.runLength), toWorld(0, -stair.runLength - 0.7)],
    rise: [0, 0, 1, 1],
  };
}

// ---------------------------------------------------------------------------
// Smoothing

/** Rounds each corner of a polyline with a short curve that stays inside the corner. */
function smoothPolyline(pts: Vec3[], radius = 0.7, samplesPerCorner = 8): Vec3[] {
  if (pts.length < 3) return pts.slice();
  const out: Vec3[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const dIn = dist3(p0, p1);
    const dOut = dist3(p1, p2);
    const r = Math.min(radius, dIn * 0.45, dOut * 0.45);
    if (r < 0.05) {
      out.push(p1);
      continue;
    }
    const a: Vec3 = [
      p1[0] + ((p0[0] - p1[0]) * r) / dIn,
      p1[1] + ((p0[1] - p1[1]) * r) / dIn,
      p1[2] + ((p0[2] - p1[2]) * r) / dIn,
    ];
    const b: Vec3 = [
      p1[0] + ((p2[0] - p1[0]) * r) / dOut,
      p1[1] + ((p2[1] - p1[1]) * r) / dOut,
      p1[2] + ((p2[2] - p1[2]) * r) / dOut,
    ];
    for (let k = 0; k <= samplesPerCorner; k++) {
      const t = k / samplesPerCorner;
      const u = 1 - t;
      out.push([
        u * u * a[0] + 2 * u * t * p1[0] + t * t * b[0],
        u * u * a[1] + 2 * u * t * p1[1] + t * t * b[1],
        u * u * a[2] + 2 * u * t * p1[2] + t * t * b[2],
      ]);
    }
  }
  out.push(pts[pts.length - 1]);
  // Drop near-duplicates.
  return out.filter((p, i) => i === 0 || dist3(p, out[i - 1]) > 1e-4);
}

// ---------------------------------------------------------------------------
// Planner

export function floorElevations(project: BuildingProject): number[] {
  const out: number[] = [];
  let y = 0;
  for (const f of project.floors) {
    out.push(y);
    y += f.wallHeight + f.slabThickness;
  }
  return out;
}

interface Leg {
  kind: "approach" | "walk" | "stairs";
  pts: Vec3[];
  /** Stop reached at the end of this leg, if any. */
  stop?: Omit<TourStop, "time" | "dwell">;
}

function sizeOf(room: RoomElement): Vec2 {
  return [room.bounds.maxX - room.bounds.minX, room.bounds.maxZ - room.bounds.minZ];
}

export function planTour(project: BuildingProject, opts: PlanTourOptions = {}): TourPlan | null {
  const speed = opts.speed ?? "relaxed";
  const { walk, dwell } = TOUR_SPEEDS[speed];
  const elevations = floorElevations(project);
  const floorOrder = (opts.floors ?? project.floors.map((_, i) => i)).filter(
    (i) => project.floors[i] && project.floors[i].rooms.length > 0
  );
  if (!floorOrder.length) return null;

  const graphs = new Map<number, FloorGraph>();
  for (const i of floorOrder) graphs.set(i, buildGraph(project.floors[i]));

  const legs: Leg[] = [];
  const skipped: string[] = [];
  const at = (p: Vec2, fi: number): Vec3 => [p[0], elevations[fi] + EYE_HEIGHT, p[1]];

  // ---- Start: outside the entrance, or in the best room if there's no door to the outside.
  const g0 = graphs.get(floorOrder[0])!;
  let curFloor = floorOrder[0];
  let curRoom: string;
  let curPt: Vec2;
  let entrance: Vec3 | null = null;
  const ent = g0.entrances[0];
  if (ent) {
    const outFar = add(ent.door, mul(ent.outward, 9));
    const outNear = add(ent.door, mul(ent.outward, 2.2));
    const y0 = elevations[curFloor];
    legs.push({
      kind: "approach",
      pts: [
        [outFar[0], y0 + 4.2, outFar[1]],
        [outNear[0], y0 + EYE_HEIGHT + 0.05, outNear[1]],
        [ent.door[0], y0 + EYE_HEIGHT, ent.door[1]],
        at(ent.inside, curFloor),
      ],
    });
    entrance = [ent.door[0], y0 + 1.2, ent.door[1]];
    curRoom = ent.roomId;
    curPt = ent.inside;
  } else {
    const first =
      [...g0.floor.rooms].sort(
        (a, b) => (STOP_PRIORITY[a.type] ?? 9) - (STOP_PRIORITY[b.type] ?? 9)
      )[0];
    curRoom = first.id;
    curPt = roomCentre(first);
    legs.push({ kind: "walk", pts: [at(curPt, curFloor), at(curPt, curFloor)] });
  }

  let elapsed = 0;
  const legDuration = (l: Leg) => {
    let d = 0;
    for (let i = 1; i < l.pts.length; i++) d += dist3(l.pts[i - 1], l.pts[i]);
    return d / (l.kind === "stairs" ? walk * 0.7 : walk);
  };
  elapsed += legDuration(legs[0]);
  const budget = opts.maxDurationSec ?? Infinity;
  let budgetHit = false;

  for (let fo = 0; fo < floorOrder.length && !budgetHit; fo++) {
    const fi = floorOrder[fo];
    const g = graphs.get(fi)!;
    if (fi !== curFloor) continue; // reached only via stairs below

    const targets = g.floor.rooms
      .filter((r) => STOP_PRIORITY[r.type] !== undefined)
      .map((r) => r.id);
    const visited = new Set<string>();

    // Visit rooms nearest-first, with a nudge toward the important ones.
    while (true) {
      let best: { id: string; via: Vec2[]; cost: number } | null = null;
      for (const id of targets) {
        if (visited.has(id)) continue;
        const via = route(g, curRoom, curPt, id);
        if (!via) continue;
        const room = g.floor.rooms.find((r) => r.id === id)!;
        const cost =
          routeLength(curPt, via, roomCentre(room)) + (STOP_PRIORITY[room.type] ?? 6) * 1.5;
        if (!best || cost < best.cost) best = { id, via, cost };
      }
      if (!best) break;
      const room = g.floor.rooms.find((r) => r.id === best!.id)!;
      const c = roomCentre(room);
      const leg: Leg = {
        kind: "walk",
        pts: [at(curPt, fi), ...best.via.map((p) => at(p, fi)), at(c, fi)],
        stop: { roomId: room.id, floorIndex: fi, name: room.name, type: room.type, size: sizeOf(room) },
      };
      const d = legDuration(leg) + dwell;
      if (elapsed + d > budget && legs.some((l) => l.stop)) {
        budgetHit = true;
        break;
      }
      legs.push(leg);
      elapsed += d;
      visited.add(room.id);
      curRoom = room.id;
      curPt = c;
    }
    for (const id of targets) {
      if (!visited.has(id) && !budgetHit) {
        skipped.push(g.floor.rooms.find((r) => r.id === id)?.name ?? id);
      }
    }
    if (budgetHit) break;

    // Climb to the next toured floor, if a staircase on this floor leads there.
    const next = floorOrder[fo + 1];
    if (next === undefined || next !== fi + 1) break;
    const stair = g.floor.staircases[0];
    if (!stair) break;
    const line = stairLine(stair);
    const bottomRoom = roomAt(g.floor, line.pts[0]) ?? roomAt(g.floor, line.pts[1]);
    if (!bottomRoom) break;
    const via = route(g, curRoom, curPt, bottomRoom.id);
    if (!via) break;
    const rise = elevations[next] - elevations[fi];
    const stairPts: Vec3[] = line.pts.map((p, k) => [p[0], elevations[fi] + rise * line.rise[k] + EYE_HEIGHT, p[1]]);
    const toStair: Leg = { kind: "walk", pts: [at(curPt, fi), ...via.map((p) => at(p, fi)), stairPts[0]] };
    const climb: Leg = { kind: "stairs", pts: stairPts };
    const d = legDuration(toStair) + legDuration(climb);
    if (elapsed + d > budget) break;
    legs.push(toStair, climb);
    elapsed += d;
    const top = line.pts[line.pts.length - 1];
    const ng = graphs.get(next)!;
    const arrival =
      roomAt(ng.floor, top) ??
      [...ng.floor.rooms].sort((a, b) => dist2(roomCentre(a), top) - dist2(roomCentre(b), top))[0];
    if (!arrival) break;
    curFloor = next;
    curRoom = arrival.id;
    curPt = top;
  }

  if (!legs.some((l) => l.stop) && legs.length <= 1 && !entrance) return null;

  // ---- Build one continuous path and the timeline.
  const points: Vec3[] = [];
  const cumulative: number[] = [];
  const sections: TourSection[] = [];
  const stops: TourStop[] = [];
  let t = 0;
  const pushPoints = (pts: Vec3[]) => {
    for (const p of pts) {
      if (points.length && dist3(points[points.length - 1], p) < 1e-4) continue;
      cumulative.push(points.length ? cumulative[cumulative.length - 1] + dist3(points[points.length - 1], p) : 0);
      points.push(p);
    }
  };

  for (const leg of legs) {
    const raw = points.length ? [points[points.length - 1], ...leg.pts.slice(1)] : leg.pts;
    const smooth = leg.kind === "stairs" ? raw : smoothPolyline(raw, leg.kind === "approach" ? 1.6 : 0.65);
    const fromS = cumulative.length ? cumulative[cumulative.length - 1] : 0;
    pushPoints(points.length ? smooth.slice(1) : smooth);
    const toS = cumulative[cumulative.length - 1] ?? 0;
    const v = leg.kind === "stairs" ? walk * 0.7 : leg.kind === "approach" ? walk * 1.6 : walk;
    const dur = Math.max(0.01, (toS - fromS) / v);
    if (toS > fromS) {
      sections.push({ start: t, end: t + dur, kind: leg.kind, fromS, toS });
      t += dur;
    }
    if (leg.stop) {
      stops.push({ ...leg.stop, time: t, dwell });
      sections.push({ start: t, end: t + dwell, kind: "dwell", fromS: toS, toS, stopIndex: stops.length - 1 });
      t += dwell;
    }
  }
  if (points.length < 2) return null;

  return { points, cumulative, sections, stops, duration: t, entrance, skipped, speed };
}

// ---------------------------------------------------------------------------
// Pose at a time

export interface TourPose {
  position: Vec3;
  target: Vec3;
  /** The stop the camera is in or heading to. */
  stopIndex: number;
  /** 0..1 over the whole tour. */
  progress: number;
  /** Floor the camera is on. */
  floorIndex: number;
}

function pointAtS(plan: TourPlan, s: number): Vec3 {
  const { points, cumulative } = plan;
  const total = cumulative[cumulative.length - 1];
  const x = Math.max(0, Math.min(total, s));
  let lo = 0;
  let hi = cumulative.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cumulative[mid] <= x) lo = mid;
    else hi = mid;
  }
  const seg = cumulative[hi] - cumulative[lo] || 1;
  const k = (x - cumulative[lo]) / seg;
  const a = points[lo];
  const b = points[hi];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

const smoothstep = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/**
 * Heading (radians, 0 = looking along -Z) of the path around distance s,
 * looking no further ahead than maxS (the end of the current section).
 */
function headingAt(plan: TourPlan, s: number, minS: number, maxS: number): number {
  const bS = Math.min(s + 1.8, maxS);
  const aS = Math.max(minS, Math.min(s, bS - 1.2));
  const a = pointAtS(plan, aS);
  const b = pointAtS(plan, bS);
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  if (Math.hypot(dx, dz) < 1e-3) return 0;
  return Math.atan2(dx, -dz);
}

function wrapAngle(d: number): number {
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}


/** Heading the camera has at the end of section `idx` (a stop ends where it began). */
function endYaw(plan: TourPlan, idx: number): number {
  for (let i = idx; i >= 0; i--) {
    const sec = plan.sections[i];
    if (sec.kind !== "dwell" && sec.toS > sec.fromS) return headingAt(plan, sec.toS, sec.fromS, sec.toS);
  }
  return 0;
}

/** Camera position and look target at `time` seconds into the tour. */
export function tourPoseAt(plan: TourPlan, time: number): TourPose {
  const t = Math.max(0, Math.min(plan.duration, time));
  const sections = plan.sections;
  let idx = sections.findIndex((s) => t <= s.end);
  if (idx < 0) idx = sections.length - 1;
  const sec = sections[idx];

  const nextStop = plan.stops.findIndex((s) => s.time + s.dwell >= t);
  const stopIndex = nextStop < 0 ? plan.stops.length - 1 : nextStop;
  const progress = plan.duration > 0 ? t / plan.duration : 1;

  if (sec.kind === "dwell") {
    const p = pointAtS(plan, sec.toS);
    const baseYaw = endYaw(plan, idx - 1);
    const u = (t - sec.start) / Math.max(0.01, sec.end - sec.start);
    // Look left, then right, then back to where we were heading.
    const yaw = baseYaw + 0.95 * Math.sin(u * Math.PI * 2) * smoothstep(u * 4) * smoothstep((1 - u) * 4);
    return {
      position: p,
      target: [p[0] + Math.sin(yaw) * 3, p[1] - 0.12, p[2] - Math.cos(yaw) * 3],
      stopIndex,
      progress,
      floorIndex: plan.stops[sec.stopIndex ?? 0]?.floorIndex ?? 0,
    };
  }

  const u = (t - sec.start) / Math.max(0.01, sec.end - sec.start);
  // Ease in and out of each walk so stops feel natural.
  const eased = sec.kind === "approach" ? smoothstep(u) * 0.5 + u * 0.5 : smoothstep(u) * 0.35 + u * 0.65;
  const s = sec.fromS + (sec.toS - sec.fromS) * eased;
  const p = pointAtS(plan, s);

  let yaw = headingAt(plan, s, sec.fromS, sec.toS);
  // Turn gently out of the previous section's heading (after a stop, or onto the stairs).
  if (idx > 0) {
    const from = endYaw(plan, idx - 1);
    // Bigger turns take longer: about 2.4 s for a full about-turn.
    const startYaw = headingAt(plan, sec.fromS, sec.fromS, sec.toS);
    // Fix the turn direction once per section, so a turn near 180° never flips side.
    const startU = from + wrapAngle(startYaw - from);
    const yawU = startU + wrapAngle(yaw - startYaw);
    const turn = Math.abs(startU - from);
    const blend = Math.max(sections[idx - 1].kind === "dwell" ? 1.4 : 0.6, 0.5 + (turn / Math.PI) * 1.9);
    yaw = from + (yawU - from) * smoothstep((t - sec.start) / blend);
  }
  let target: Vec3;
  if (sec.kind === "approach" && plan.entrance) {
    // Look at the front door while walking up to the house.
    const e = plan.entrance;
    const look = smoothstep(1 - u * 1.4);
    const along: Vec3 = [p[0] + Math.sin(yaw) * 2, p[1] - 0.12, p[2] - Math.cos(yaw) * 2];
    target = [
      e[0] * look + along[0] * (1 - look),
      e[1] * look + along[1] * (1 - look),
      e[2] * look + along[2] * (1 - look),
    ];
  } else {
    const ahead = pointAtS(plan, Math.min(s + 2, sec.toS + 0.6));
    const pitch = sec.kind === "stairs" ? ahead[1] - p[1] : -0.12;
    target = [p[0] + Math.sin(yaw) * 2, p[1] + pitch, p[2] - Math.cos(yaw) * 2];
  }
  const floorIndex = (() => {
    const stop = plan.stops[stopIndex];
    if (sec.kind === "stairs") return stop?.floorIndex ?? 0;
    // Before the first stop we're on the entrance floor.
    return plan.stops[Math.max(0, stopIndex)]?.floorIndex ?? 0;
  })();
  return { position: p, target, stopIndex, progress, floorIndex };
}
