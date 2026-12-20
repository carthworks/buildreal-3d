import {
  FloorData,
  FurnitureItem,
  FurnitureType,
  OpeningElement,
  RoomElement,
  StaircaseElement,
  WallElement,
} from "@/types/building";

export interface FurnitureFootprint {
  width: number;
  depth: number;
  height: number;
  offsetZ?: number;
  wallBacked?: boolean;
  wallMount?: boolean;
  isCeiling?: boolean;
  priority: number;
}

/**
 * Exact local horizontal footprints (meters) matching FurnitureGenerator.tsx meshes.
 * Every wall-backed item has its back at local -Z and front facing local +Z.
 */
export const FURNITURE_FOOTPRINTS: Record<FurnitureType, FurnitureFootprint> = {
  bed: { width: 2.06, depth: 2.2, height: 1.3, wallBacked: true, priority: 100 },
  kitchen_counter: { width: 2.8, depth: 0.7, height: 2.34, wallBacked: true, priority: 95 },
  sofa: { width: 2.4, depth: 1.56, height: 0.85, offsetZ: 0.32, wallBacked: true, priority: 92 },
  dining_table: { width: 1.86, depth: 1.72, height: 0.96, wallBacked: false, priority: 88 },
  wardrobe: { width: 1.92, depth: 0.64, height: 2.36, wallBacked: true, priority: 85 },
  bathtub: { width: 1.56, depth: 0.8, height: 0.6, wallBacked: true, priority: 84 },
  shower_enclosure: { width: 1.06, depth: 1.06, height: 2.15, wallBacked: true, priority: 82 },
  stove_chimney: { width: 1.18, depth: 0.69, height: 2.7, wallBacked: true, priority: 80 },
  refrigerator: { width: 0.88, depth: 0.8, height: 1.88, wallBacked: true, priority: 78 },
  tv_unit: { width: 2.1, depth: 0.44, height: 1.6, wallBacked: true, priority: 76 },
  wash_basin: { width: 0.92, depth: 0.5, height: 1.9, wallBacked: true, priority: 74 },
  toilet: { width: 0.44, depth: 0.62, height: 0.8, offsetZ: -0.02, wallBacked: true, priority: 72 },
  kitchen_island: { width: 1.76, depth: 1.1, height: 0.95, offsetZ: 0.14, wallBacked: false, priority: 68 },
  dressing_table: { width: 1.16, depth: 0.88, height: 1.68, offsetZ: 0.2, wallBacked: true, priority: 64 },
  storage_cabinet: { width: 1.58, depth: 0.46, height: 0.9, wallBacked: true, priority: 60 },
  coffee_table: { width: 1.16, depth: 0.68, height: 0.55, wallBacked: false, priority: 55 },
  outdoor_seating: { width: 2.12, depth: 0.76, height: 0.86, wallBacked: false, priority: 50 },
  side_table: { width: 0.48, depth: 0.42, height: 0.84, wallBacked: true, priority: 45 },
  wall_panel: { width: 2.2, depth: 0.08, height: 2.6, wallBacked: true, wallMount: true, priority: 35 },
  curtain: { width: 1.6, depth: 0.12, height: 2.2, wallBacked: true, wallMount: true, priority: 30 },
  indoor_plant: { width: 0.56, depth: 0.56, height: 1.38, wallBacked: false, priority: 25 },
  ceiling_light: { width: 0.64, depth: 0.64, height: 0.1, isCeiling: true, priority: 10 },
  pendant_light: { width: 1.15, depth: 0.16, height: 0.88, isCeiling: true, priority: 10 },
  ceiling_fan: { width: 1.24, depth: 1.24, height: 0.36, isCeiling: true, priority: 10 },
};

const OPTIONAL_FURNITURE_TYPES = new Set<FurnitureType>([
  "side_table",
  "indoor_plant",
  "wall_panel",
  "dressing_table",
  "kitchen_island",
  "bathtub",
  "storage_cabinet",
  "coffee_table",
  "curtain",
]);

const TALL_WINDOW_AVOID_TYPES = new Set<FurnitureType>([
  "wardrobe",
  "refrigerator",
  "wall_panel",
]);

export type CollisionKind =
  | "wall"
  | "other_room"
  | "furniture"
  | "door"
  | "staircase"
  | "outside_room";

export interface CollisionIssue {
  kind: CollisionKind;
  targetId?: string;
  label: string;
}

export interface FurnitureCollisionRecord {
  itemId: string;
  floorId: string;
  roomId: string;
  issues: CollisionIssue[];
  summary: string;
}

export interface FloorCollisionReport {
  floorId: string;
  records: FurnitureCollisionRecord[];
  byItemId: Record<string, FurnitureCollisionRecord>;
  count: number;
}

export interface OBB2D {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  /** Unit local X axis in world XZ */
  ux: number;
  uz: number;
  /** Unit local Z axis in world XZ */
  vx: number;
  vz: number;
  corners: [number, number][];
}

function makeOBB(
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  ux: number,
  uz: number,
  vx: number,
  vz: number
): OBB2D {
  const hw = Math.max(0.005, halfW);
  const hd = Math.max(0.005, halfD);
  const corners: [number, number][] = [
    [cx + ux * hw + vx * hd, cz + uz * hw + vz * hd],
    [cx - ux * hw + vx * hd, cz - uz * hw + vz * hd],
    [cx - ux * hw - vx * hd, cz - uz * hw - vz * hd],
    [cx + ux * hw - vx * hd, cz + uz * hw - vz * hd],
  ];
  return { cx, cz, halfW: hw, halfD: hd, ux, uz, vx, vz, corners };
}

/**
 * Three.js Y-rotation local-to-world transform for ground plane (x, z):
 *   wx = px + lx * cos(rotY) + lz * sin(rotY)
 *   wz = pz - lx * sin(rotY) + lz * cos(rotY)
 * So inward normal (nx, nz) corresponds to rotY = atan2(nx, nz).
 */
export function getFurnitureOBB(item: FurnitureItem, shrink = 0): OBB2D {
  const fp = FURNITURE_FOOTPRINTS[item.type] ?? {
    width: 0.8,
    depth: 0.8,
    height: 0.8,
    priority: 50,
  };
  const sx = Math.abs(item.scale[0] || 1);
  const sz = Math.abs(item.scale[2] || 1);
  const rotY = item.rotation[1] || 0;
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  // local X axis: (cos, -sin), local Z axis: (sin, cos)
  const ux = c;
  const uz = -s;
  const vx = s;
  const vz = c;

  const offsetZ = (fp.offsetZ ?? 0) * sz;
  const cx = item.position[0] + vx * offsetZ;
  const cz = item.position[2] + vz * offsetZ;
  const halfW = (fp.width * sx) / 2 - shrink;
  const halfD = (fp.depth * sz) / 2 - shrink;
  return makeOBB(cx, cz, halfW, halfD, ux, uz, vx, vz);
}

export function getWallOBB(wall: WallElement, extraThickness = 0): OBB2D | null {
  const dx = wall.end[0] - wall.start[0];
  const dz = wall.end[1] - wall.start[1];
  const len = Math.hypot(dx, dz);
  if (len < 0.01) return null;
  const ux = dx / len;
  const uz = dz / len;
  // Perpendicular normal
  const vx = -uz;
  const vz = ux;
  const cx = (wall.start[0] + wall.end[0]) / 2;
  const cz = (wall.start[1] + wall.end[1]) / 2;
  const halfW = len / 2;
  const halfD = Math.max(0.01, wall.thickness / 2 + extraThickness);
  return makeOBB(cx, cz, halfW, halfD, ux, uz, vx, vz);
}

export function getDoorClearanceOBB(
  opening: OpeningElement,
  wall: WallElement
): OBB2D | null {
  if (opening.type !== "door") return null;
  const dx = wall.end[0] - wall.start[0];
  const dz = wall.end[1] - wall.start[1];
  const len = Math.hypot(dx, dz);
  if (len < 0.05) return null;
  const ux = dx / len;
  const uz = dz / len;
  const vx = -uz;
  const vz = ux;
  const t = Math.max(0, Math.min(len, opening.offset));
  const cx = wall.start[0] + ux * t;
  const cz = wall.start[1] + uz * t;
  const halfW = Math.max(0.26, (opening.width - 0.12) / 2);
  const halfD = wall.thickness / 2 + 0.525;
  return makeOBB(cx, cz, halfW, halfD, ux, uz, vx, vz);
}

export function getStaircaseOBB(stair: StaircaseElement): OBB2D {
  const rotY = stair.rotation || 0;
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return makeOBB(
    stair.position[0],
    stair.position[1],
    stair.width / 2,
    stair.runLength / 2,
    c,
    -s,
    s,
    c
  );
}

export function obbIntersectsOBB(a: OBB2D, b: OBB2D): boolean {
  const tx = b.cx - a.cx;
  const tz = b.cz - a.cz;
  const axes: [number, number][] = [
    [a.ux, a.uz],
    [a.vx, a.vz],
    [b.ux, b.uz],
    [b.vx, b.vz],
  ];
  for (const [ax, az] of axes) {
    const dist = Math.abs(tx * ax + tz * az);
    const ra =
      a.halfW * Math.abs(a.ux * ax + a.uz * az) +
      a.halfD * Math.abs(a.vx * ax + a.vz * az);
    const rb =
      b.halfW * Math.abs(b.ux * ax + b.uz * az) +
      b.halfD * Math.abs(b.vx * ax + b.vz * az);
    if (dist > ra + rb) return false;
  }
  return true;
}

export function getRoomPolygon(room: RoomElement): [number, number][] {
  if (room.polygon && room.polygon.length >= 3) return room.polygon;
  const { minX, maxX, minZ, maxZ } = room.bounds;
  return [
    [minX, minZ],
    [maxX, minZ],
    [maxX, maxZ],
    [minX, maxZ],
  ];
}

export function polygonArea(poly: [number, number][]): number {
  if (poly.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    sum += x1 * z2 - x2 * z1;
  }
  return Math.abs(sum) * 0.5;
}

export function pointInPolygon(
  x: number,
  z: number,
  poly: [number, number][]
): boolean {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    const intersect =
      zi > z !== zj > z &&
      x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointToSegmentDist(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-10) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function pointToPolygonEdgeDist(
  px: number,
  pz: number,
  poly: [number, number][]
): number {
  let minD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    const d = pointToSegmentDist(px, pz, ax, az, bx, bz);
    if (d < minD) minD = d;
  }
  return minD;
}

function segmentsIntersect(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number
): boolean {
  const orient = (
    px: number,
    pz: number,
    qx: number,
    qz: number,
    rx: number,
    rz: number
  ) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  const o1 = orient(ax, az, bx, bz, cx, cz);
  const o2 = orient(ax, az, bx, bz, dx, dz);
  const o3 = orient(cx, cz, dx, dz, ax, az);
  const o4 = orient(cx, cz, dx, dz, bx, bz);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

function getRoomCenter(room: RoomElement): [number, number] {
  return [
    (room.bounds.minX + room.bounds.maxX) / 2,
    (room.bounds.minZ + room.bounds.maxZ) / 2,
  ];
}

function getExcludedRooms(room: RoomElement, allRooms: RoomElement[]): RoomElement[] {
  const myPoly = getRoomPolygon(room);
  const myArea = polygonArea(myPoly);
  const [rcx, rcz] = getRoomCenter(room);
  return allRooms.filter((other) => {
    if (other.id === room.id) return false;
    const otherPoly = getRoomPolygon(other);
    const otherArea = polygonArea(otherPoly);
    // An inset bathroom carved inside a bedroom is smaller than the bedroom,
    // so exclude it from the bedroom, while NOT excluding the outer bedroom from the bathroom.
    if (otherArea <= myArea * 1.05) return true;
    return !pointInPolygon(rcx, rcz, otherPoly);
  });
}

function isPointInsidePolyWithInset(
  x: number,
  z: number,
  poly: [number, number][],
  inset: number
): boolean {
  if (!pointInPolygon(x, z, poly)) return false;
  if (inset <= 0) return true;
  return pointToPolygonEdgeDist(x, z, poly) >= inset;
}

export function isPointInEffectiveRoom(
  x: number,
  z: number,
  room: RoomElement,
  allRooms: RoomElement[],
  exclusionInset = 0.02
): boolean {
  const poly = getRoomPolygon(room);
  if (!pointInPolygon(x, z, poly)) return false;
  const excluded = getExcludedRooms(room, allRooms);
  for (const other of excluded) {
    const otherPoly = getRoomPolygon(other);
    if (isPointInsidePolyWithInset(x, z, otherPoly, exclusionInset)) {
      return false;
    }
  }
  return true;
}

function obbIntrudesRoom(
  obb: OBB2D,
  room: RoomElement,
  tolerance = 0.06
): boolean {
  const poly = getRoomPolygon(room);
  // Check center strictly inside
  if (isPointInsidePolyWithInset(obb.cx, obb.cz, poly, tolerance)) return true;

  const shrunk = makeOBB(
    obb.cx,
    obb.cz,
    Math.max(0.01, obb.halfW - tolerance),
    Math.max(0.01, obb.halfD - tolerance),
    obb.ux,
    obb.uz,
    obb.vx,
    obb.vz
  );
  // Check shrunk corners and edge midpoints
  for (let i = 0; i < 4; i++) {
    const [x1, z1] = shrunk.corners[i];
    if (isPointInsidePolyWithInset(x1, z1, poly, 0.02)) return true;
    const [x2, z2] = shrunk.corners[(i + 1) % 4];
    if (isPointInsidePolyWithInset((x1 + x2) / 2, (z1 + z2) / 2, poly, 0.02)) {
      return true;
    }
    // Check edge intersection with room boundary
    for (let j = 0; j < poly.length; j++) {
      const [px1, pz1] = poly[j];
      const [px2, pz2] = poly[(j + 1) % poly.length];
      if (segmentsIntersect(x1, z1, x2, z2, px1, pz1, px2, pz2)) {
        return true;
      }
    }
  }
  return false;
}

export function obbIntrudesOtherRoom(
  obb: OBB2D,
  ownerRoom: RoomElement,
  allRooms: RoomElement[],
  tolerance = 0.06
): RoomElement | null {
  const excluded = getExcludedRooms(ownerRoom, allRooms);
  for (const other of excluded) {
    if (obbIntrudesRoom(obb, other, tolerance)) return other;
  }
  return null;
}

function isOBBInsideOwnerRoom(
  obb: OBB2D,
  ownerRoom: RoomElement,
  tolerance = 0.08
): boolean {
  const poly = getRoomPolygon(ownerRoom);
  if (!pointInPolygon(obb.cx, obb.cz, poly)) return false;
  const shrunk = makeOBB(
    obb.cx,
    obb.cz,
    Math.max(0.01, obb.halfW - tolerance),
    Math.max(0.01, obb.halfD - tolerance),
    obb.ux,
    obb.uz,
    obb.vx,
    obb.vz
  );
  for (const [cx, cz] of shrunk.corners) {
    if (!pointInPolygon(cx, cz, poly)) return false;
  }
  return true;
}

function buildFloorCollisionContext(floor: FloorData) {
  const wallMap = new Map<string, WallElement>();
  const wallOBBsRegular: { wall: WallElement; obb: OBB2D }[] = [];
  const wallOBBsMount: { wall: WallElement; obb: OBB2D }[] = [];
  const doorOBBs: { opening: OpeningElement; wall: WallElement; obb: OBB2D }[] = [];
  const windowRangesByWall = new Map<string, [number, number][]>();

  for (const wall of floor.walls) {
    wallMap.set(wall.id, wall);
    const reg = getWallOBB(wall, 0.01);
    if (reg) wallOBBsRegular.push({ wall, obb: reg });
    const mnt = getWallOBB(wall, -0.015);
    if (mnt) wallOBBsMount.push({ wall, obb: mnt });
  }

  for (const op of floor.openings) {
    const wall = wallMap.get(op.wallId);
    if (!wall) continue;
    if (op.type === "door") {
      const obb = getDoorClearanceOBB(op, wall);
      if (obb) doorOBBs.push({ opening: op, wall, obb });
    } else if (op.type === "window") {
      const list = windowRangesByWall.get(wall.id) ?? [];
      list.push([op.offset - op.width / 2, op.offset + op.width / 2]);
      windowRangesByWall.set(wall.id, list);
    }
  }

  const stairOBBs = floor.staircases.map((stair) => ({
    stair,
    obb: getStaircaseOBB(stair),
  }));

  const roomMap = new Map<string, RoomElement>();
  for (const r of floor.rooms) roomMap.set(r.id, r);

  return {
    wallOBBsRegular,
    wallOBBsMount,
    doorOBBs,
    windowRangesByWall,
    stairOBBs,
    roomMap,
  };
}

function resolveOwnerRoom(
  item: FurnitureItem,
  floor: FloorData,
  roomMap: Map<string, RoomElement>
): RoomElement | undefined {
  const byId = roomMap.get(item.roomId);
  if (byId) return byId;
  // Fallback: pick smallest effective room containing the item center
  let best: RoomElement | undefined;
  let bestArea = Infinity;
  for (const room of floor.rooms) {
    if (isPointInEffectiveRoom(item.position[0], item.position[2], room, floor.rooms, 0)) {
      const a = polygonArea(getRoomPolygon(room));
      if (a < bestArea) {
        bestArea = a;
        best = room;
      }
    }
  }
  return best;
}

function formatSummary(issues: CollisionIssue[]): string {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const issue of issues) {
    if (seen.has(issue.label)) continue;
    seen.add(issue.label);
    labels.push(issue.label);
  }
  return labels.slice(0, 3).join(", ") + (labels.length > 3 ? ` +${labels.length - 3}` : "");
}

function checkItemAgainstContext(
  item: FurnitureItem,
  floor: FloorData,
  otherItems: FurnitureItem[],
  ctx: ReturnType<typeof buildFloorCollisionContext>,
  checkOtherRoomOwnership = true
): CollisionIssue[] {
  const issues: CollisionIssue[] = [];
  const fp = FURNITURE_FOOTPRINTS[item.type] ?? {
    width: 0.8,
    depth: 0.8,
    height: 0.8,
    priority: 50,
  };
  const ownerRoom = resolveOwnerRoom(item, floor, ctx.roomMap);

  // Ceiling fixtures only validate they hover inside the room's effective interior
  if (fp.isCeiling) {
    if (
      ownerRoom &&
      !isPointInEffectiveRoom(
        item.position[0],
        item.position[2],
        ownerRoom,
        floor.rooms,
        0.02
      )
    ) {
      issues.push({
        kind: "outside_room",
        targetId: ownerRoom.id,
        label: `Outside ${ownerRoom.name}`,
      });
    }
    return issues;
  }

  const wallOBBs = fp.wallMount ? ctx.wallOBBsMount : ctx.wallOBBsRegular;
  const wallCheckOBB = getFurnitureOBB(item, fp.wallMount ? 0.005 : 0.015);

  for (const { wall, obb } of wallOBBs) {
    if (obbIntersectsOBB(wallCheckOBB, obb)) {
      issues.push({
        kind: "wall",
        targetId: wall.id,
        label: wall.isExternal ? "External Wall" : "Partition Wall",
      });
      break;
    }
  }

  if (ownerRoom && checkOtherRoomOwnership) {
    const intruded = obbIntrudesOtherRoom(wallCheckOBB, ownerRoom, floor.rooms, 0.06);
    if (intruded) {
      issues.push({
        kind: "other_room",
        targetId: intruded.id,
        label: intruded.name,
      });
    }
    if (!isOBBInsideOwnerRoom(wallCheckOBB, ownerRoom, 0.08)) {
      issues.push({
        kind: "outside_room",
        targetId: ownerRoom.id,
        label: `Outside ${ownerRoom.name}`,
      });
    }
  }

  const doorCheckOBB = getFurnitureOBB(item, 0.03);
  for (const { opening, obb } of ctx.doorOBBs) {
    if (obbIntersectsOBB(doorCheckOBB, obb)) {
      issues.push({
        kind: "door",
        targetId: opening.id,
        label: "Doorway",
      });
      break;
    }
  }

  for (const { stair, obb } of ctx.stairOBBs) {
    if (obbIntersectsOBB(doorCheckOBB, obb)) {
      issues.push({
        kind: "staircase",
        targetId: stair.id,
        label: "Staircase",
      });
      break;
    }
  }

  const selfOBB = fp.wallMount
    ? getFurnitureOBB(item, 0.03)
    : getFurnitureOBB(item, 0.025);
  for (const other of otherItems) {
    if (other.id === item.id) continue;
    const otherFp = FURNITURE_FOOTPRINTS[other.type];
    if (otherFp?.isCeiling) continue;
    // Allow thin wall panels behind TVs or bed headboards when flush-mounted
    if (fp.wallMount && otherFp?.wallBacked) continue;
    if (otherFp?.wallMount && fp.wallBacked) continue;
    const otherOBB = otherFp?.wallMount
      ? getFurnitureOBB(other, 0.03)
      : getFurnitureOBB(other, 0.025);
    if (obbIntersectsOBB(selfOBB, otherOBB)) {
      issues.push({
        kind: "furniture",
        targetId: other.id,
        label: other.name,
      });
    }
  }

  return issues;
}

export function detectFloorCollisions(floor: FloorData): FloorCollisionReport {
  const ctx = buildFloorCollisionContext(floor);
  const records: FurnitureCollisionRecord[] = [];
  const byItemId: Record<string, FurnitureCollisionRecord> = {};

  for (const item of floor.furniture) {
    const issues = checkItemAgainstContext(item, floor, floor.furniture, ctx, true);
    if (issues.length > 0) {
      const rec: FurnitureCollisionRecord = {
        itemId: item.id,
        floorId: floor.id,
        roomId: item.roomId,
        issues,
        summary: formatSummary(issues),
      };
      records.push(rec);
      byItemId[item.id] = rec;
    }
  }

  return {
    floorId: floor.id,
    records,
    byItemId,
    count: records.length,
  };
}

/**
 * Finds the deepest unobstructed interior point (pole of inaccessibility)
 * inside a room while excluding carved-out sibling rooms and wall clearance.
 */
export function findRoomInteriorPoint(
  room: RoomElement,
  floor: FloorData
): [number, number] {
  const { minX, maxX, minZ, maxZ } = room.bounds;
  const fallback: [number, number] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
  const step = 0.25;
  const excluded = getExcludedRooms(room, floor.rooms);

  let bestPoint: [number, number] | null = null;
  let bestScore = -1;

  for (let x = minX + 0.15; x <= maxX - 0.15; x += step) {
    for (let z = minZ + 0.15; z <= maxZ - 0.15; z += step) {
      if (!isPointInEffectiveRoom(x, z, room, floor.rooms, 0.02)) continue;
      let minDist = Infinity;
      for (const wall of floor.walls) {
        const d =
          pointToSegmentDist(
            x,
            z,
            wall.start[0],
            wall.start[1],
            wall.end[0],
            wall.end[1]
          ) -
          wall.thickness / 2;
        if (d < minDist) minDist = d;
      }
      for (const other of excluded) {
        const d = pointToPolygonEdgeDist(x, z, getRoomPolygon(other));
        if (d < minDist) minDist = d;
      }
      if (minDist > bestScore) {
        bestScore = minDist;
        bestPoint = [x, z];
      }
    }
  }

  return bestPoint ?? fallback;
}

function isPlacementValid(
  candidate: FurnitureItem,
  floor: FloorData,
  occupiedItems: FurnitureItem[],
  ctx: ReturnType<typeof buildFloorCollisionContext>
): boolean {
  const issues = checkItemAgainstContext(candidate, floor, occupiedItems, ctx, true);
  return issues.length === 0;
}

function minClearanceScore(x: number, z: number, floor: FloorData): number {
  let minD = 3.0;
  for (const wall of floor.walls) {
    const d =
      pointToSegmentDist(
        x,
        z,
        wall.start[0],
        wall.start[1],
        wall.end[0],
        wall.end[1]
      ) -
      wall.thickness / 2;
    if (d < minD) minD = d;
  }
  return Math.max(0, minD);
}

export interface SafePlacementOptions {
  allowScaleDown?: boolean;
  preferredPosition?: [number, number];
  companionBed?: FurnitureItem;
  companionSofa?: FurnitureItem;
}

function tryFindAtScale(
  item: FurnitureItem,
  scaleFactor: number,
  room: RoomElement,
  floor: FloorData,
  occupiedItems: FurnitureItem[],
  ctx: ReturnType<typeof buildFloorCollisionContext>,
  options: SafePlacementOptions
): FurnitureItem | null {
  const fp = FURNITURE_FOOTPRINTS[item.type] ?? {
    width: 0.8,
    depth: 0.8,
    height: 0.8,
    priority: 50,
  };
  const scale: [number, number, number] = [
    Math.max(0.55, item.scale[0] * scaleFactor),
    Math.max(0.55, item.scale[1] * (fp.wallMount ? 1 : scaleFactor)),
    Math.max(0.55, item.scale[2] * scaleFactor),
  ];
  const pref = options.preferredPosition ?? [item.position[0], item.position[2]];

  // 1. Companion placement: side_table beside bed, coffee_table in front of sofa
  if (item.type === "side_table" && options.companionBed) {
    const bed = options.companionBed;
    const bedFp = FURNITURE_FOOTPRINTS.bed;
    const rotY = bed.rotation[1] || 0;
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const ux = c;
    const uz = -s;
    const vx = s;
    const vz = c;

    const lateral = (bedFp.width * bed.scale[0]) / 2 + (fp.width * scale[0]) / 2 + 0.08;
    const backOffset =
      -((bedFp.depth * bed.scale[2]) / 2 - (fp.depth * scale[2]) / 2 - 0.04);

    const sides: FurnitureItem[] = [-1, 1].map((sign) => ({
      ...item,
      scale,
      rotation: [0, rotY, 0],
      position: [
        bed.position[0] + ux * (sign * lateral) + vx * backOffset,
        0,
        bed.position[2] + uz * (sign * lateral) + vz * backOffset,
      ],
    }));

    // Prefer whichever side is closer to the item's preferred position
    sides.sort(
      (a, b) =>
        Math.hypot(a.position[0] - pref[0], a.position[2] - pref[1]) -
        Math.hypot(b.position[0] - pref[0], b.position[2] - pref[1])
    );
    for (const cand of sides) {
      if (isPlacementValid(cand, floor, occupiedItems, ctx)) return cand;
    }
  }

  if (item.type === "coffee_table" && options.companionSofa) {
    const sofa = options.companionSofa;
    const sofaFp = FURNITURE_FOOTPRINTS.sofa;
    const rotY = sofa.rotation[1] || 0;
    const s = Math.sin(rotY);
    const c = Math.cos(rotY);
    const sofaFrontZ = ((sofaFp.offsetZ ?? 0) + sofaFp.depth / 2) * sofa.scale[2];
    const distZ = sofaFrontZ + (fp.depth * scale[2]) / 2 + 0.38;
    const cand: FurnitureItem = {
      ...item,
      scale,
      rotation: [0, rotY, 0],
      position: [sofa.position[0] + s * distZ, 0, sofa.position[2] + c * distZ],
    };
    if (isPlacementValid(cand, floor, occupiedItems, ctx)) return cand;
  }

  let bestCandidate: FurnitureItem | null = null;
  let bestScore = -Infinity;

  const { minX, maxX, minZ, maxZ } = room.bounds;
  const nearWallPad = 0.45;
  const backExtent = (fp.depth / 2 - (fp.offsetZ ?? 0)) * scale[2];
  const wallClearance = fp.wallMount ? 0.02 : 0.045;
  const halfItemW = (fp.width * scale[0]) / 2;

  // 2. Wall-aligned candidates along drawn walls framing this room
  if (fp.wallBacked) {
    const nearWalls = floor.walls.filter((w) => {
      const wMinX = Math.min(w.start[0], w.end[0]);
      const wMaxX = Math.max(w.start[0], w.end[0]);
      const wMinZ = Math.min(w.start[1], w.end[1]);
      const wMaxZ = Math.max(w.start[1], w.end[1]);
      return (
        wMaxX >= minX - nearWallPad &&
        wMinX <= maxX + nearWallPad &&
        wMaxZ >= minZ - nearWallPad &&
        wMinZ <= maxZ + nearWallPad
      );
    });

    for (const wall of nearWalls) {
      const dx = wall.end[0] - wall.start[0];
      const dz = wall.end[1] - wall.start[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.45) continue;
      const tx = dx / len;
      const tz = dz / len;
      const normals: [number, number][] = [
        [-tz, tx],
        [tz, -tx],
      ];
      const windowRanges = ctx.windowRangesByWall.get(wall.id) ?? [];

      const offsets: number[] = [];
      const edgePad = Math.max(0.25, Math.min(len / 2, halfItemW + 0.05));
      if (edgePad <= len - edgePad) {
        offsets.push(len / 2);
        for (let t = edgePad; t <= len - edgePad + 0.001; t += 0.25) {
          offsets.push(Math.min(len - edgePad, t));
        }
      } else {
        offsets.push(len / 2);
      }

      for (const [nx, nz] of normals) {
        const rotY = Math.atan2(nx, nz);
        const shiftOut = wall.thickness / 2 + backExtent + wallClearance;
        for (const t of offsets) {
          const cx = wall.start[0] + tx * t + nx * shiftOut;
          const cz = wall.start[1] + tz * t + nz * shiftOut;
          if (!isPointInEffectiveRoom(cx, cz, room, floor.rooms, 0.02)) continue;

          const cand: FurnitureItem = {
            ...item,
            scale,
            position: [cx, 0, cz],
            rotation: [0, rotY, 0],
          };
          if (!isPlacementValid(cand, floor, occupiedItems, ctx)) continue;

          const distToPref = Math.hypot(cx - pref[0], cz - pref[1]);
          const marginScore = Math.min(t, len - t) * 0.35;
          let windowPenalty = 0;
          if (TALL_WINDOW_AVOID_TYPES.has(item.type)) {
            for (const [ws, we] of windowRanges) {
              if (t + halfItemW > ws && t - halfItemW < we) {
                windowPenalty = 1.6;
                break;
              }
            }
          }
          // Prefer keeping orientation similar when equidistant
          const angleDiff = Math.abs(
            Math.atan2(
              Math.sin(rotY - (item.rotation[1] || 0)),
              Math.cos(rotY - (item.rotation[1] || 0))
            )
          );
          const score =
            10 - distToPref * 0.9 + marginScore - windowPenalty - angleDiff * 0.12;
          if (score > bestScore) {
            bestScore = score;
            bestCandidate = cand;
          }
        }
      }
    }
  }

  // 3. Interior grid candidates (primary for freestanding items, fallback for wall-backed)
  if (!bestCandidate || !fp.wallBacked) {
    const rotations = [
      item.rotation[1] || 0,
      0,
      Math.PI / 2,
      Math.PI,
      -Math.PI / 2,
    ];
    const uniqueRotations: number[] = [];
    for (const r of rotations) {
      const norm = Math.atan2(Math.sin(r), Math.cos(r));
      if (!uniqueRotations.some((u) => Math.abs(u - norm) < 0.05)) {
        uniqueRotations.push(norm);
      }
    }

    const gridStep = 0.25;
    for (let x = minX + 0.2; x <= maxX - 0.2; x += gridStep) {
      for (let z = minZ + 0.2; z <= maxZ - 0.2; z += gridStep) {
        if (!isPointInEffectiveRoom(x, z, room, floor.rooms, 0.02)) continue;
        const clearance = minClearanceScore(x, z, floor);
        for (const rotY of uniqueRotations) {
          const cand: FurnitureItem = {
            ...item,
            scale,
            position: [x, 0, z],
            rotation: [0, rotY, 0],
          };
          if (!isPlacementValid(cand, floor, occupiedItems, ctx)) continue;
          const distToPref = Math.hypot(x - pref[0], z - pref[1]);
          const score =
            (fp.wallBacked ? 2 : 10) - distToPref * 0.9 + clearance * 0.45;
          if (score > bestScore) {
            bestScore = score;
            bestCandidate = cand;
          }
        }
      }
    }
  }

  return bestCandidate;
}

export function findSafePlacement(
  item: FurnitureItem,
  floor: FloorData,
  occupiedItems: FurnitureItem[],
  options: SafePlacementOptions = {}
): FurnitureItem | null {
  const ctx = buildFloorCollisionContext(floor);
  const room = resolveOwnerRoom(item, floor, ctx.roomMap);
  if (!room) return item;

  const fp = FURNITURE_FOOTPRINTS[item.type] ?? {
    width: 0.8,
    depth: 0.8,
    height: 0.8,
    priority: 50,
  };

  if (fp.isCeiling) {
    const [cx, cz] = findRoomInteriorPoint(room, floor);
    return {
      ...item,
      position: [cx, floor.wallHeight - 0.08, cz],
    };
  }

  const allowScaleDown = options.allowScaleDown !== false;
  const scales = allowScaleDown ? [1, 0.9, 0.8, 0.72] : [1];

  for (const factor of scales) {
    const found = tryFindAtScale(
      item,
      factor,
      room,
      floor,
      occupiedItems,
      ctx,
      options
    );
    if (found) return found;
  }

  return null;
}

export interface ResolveFloorCollisionsResult {
  floor: FloorData;
  movedCount: number;
  removedCount: number;
  remainingCount: number;
}

export function resolveFloorCollisions(
  floor: FloorData,
  options: { dropUnplaceableOptional?: boolean } = {}
): ResolveFloorCollisionsResult {
  const report = detectFloorCollisions(floor);
  if (report.count === 0) {
    return {
      floor,
      movedCount: 0,
      removedCount: 0,
      remainingCount: 0,
    };
  }

  const collidingIds = new Set(report.records.map((r) => r.itemId));

  // Also relocate nightstands in the same room whenever their bed is relocated
  const roomsWithMovingBeds = new Set<string>();
  for (const item of floor.furniture) {
    if (item.type === "bed" && collidingIds.has(item.id)) {
      roomsWithMovingBeds.add(item.roomId);
    }
  }
  if (roomsWithMovingBeds.size > 0) {
    for (const item of floor.furniture) {
      if (item.type === "side_table" && roomsWithMovingBeds.has(item.roomId)) {
        collidingIds.add(item.id);
      }
    }
  }

  const placed: FurnitureItem[] = [];
  const toResolve: FurnitureItem[] = [];
  for (const item of floor.furniture) {
    if (collidingIds.has(item.id)) {
      toResolve.push(item);
    } else {
      placed.push(item);
    }
  }

  // Resolve larger anchor pieces before companion accents
  toResolve.sort((a, b) => {
    const pa = FURNITURE_FOOTPRINTS[a.type]?.priority ?? 50;
    const pb = FURNITURE_FOOTPRINTS[b.type]?.priority ?? 50;
    return pb - pa;
  });

  let movedCount = 0;
  let removedCount = 0;

  for (const item of toResolve) {
    const companionBed = placed.find(
      (f) => f.roomId === item.roomId && f.type === "bed"
    );
    const companionSofa = placed.find(
      (f) => f.roomId === item.roomId && f.type === "sofa"
    );

    const safe = findSafePlacement(item, floor, placed, {
      allowScaleDown: true,
      preferredPosition: [item.position[0], item.position[2]],
      companionBed,
      companionSofa,
    });

    if (safe) {
      placed.push(safe);
      movedCount += 1;
    } else if (
      options.dropUnplaceableOptional &&
      OPTIONAL_FURNITURE_TYPES.has(item.type)
    ) {
      removedCount += 1;
    } else {
      placed.push(item);
    }
  }

  const updatedFloor: FloorData = {
    ...floor,
    furniture: placed,
  };
  const after = detectFloorCollisions(updatedFloor);
  return {
    floor: updatedFloor,
    movedCount,
    removedCount,
    remainingCount: after.count,
  };
}

export function resolveSingleFurnitureCollision(
  floor: FloorData,
  furnitureId: string
): { floor: FloorData; moved: boolean } {
  const target = floor.furniture.find((f) => f.id === furnitureId);
  if (!target) return { floor, moved: false };
  const others = floor.furniture.filter((f) => f.id !== furnitureId);
  const companionBed = others.find(
    (f) => f.roomId === target.roomId && f.type === "bed"
  );
  const companionSofa = others.find(
    (f) => f.roomId === target.roomId && f.type === "sofa"
  );

  const safe = findSafePlacement(target, floor, others, {
    allowScaleDown: true,
    preferredPosition: [target.position[0], target.position[2]],
    companionBed,
    companionSofa,
  });

  if (!safe) return { floor, moved: false };
  return {
    floor: {
      ...floor,
      furniture: floor.furniture.map((f) => (f.id === furnitureId ? safe : f)),
    },
    moved: true,
  };
}
