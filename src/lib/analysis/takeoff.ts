/**
 * Quantity take-off measured from the drawing.
 *
 * Everything here is geometry: lengths, areas and volumes read from walls,
 * openings and rooms. Prices live in estimate.ts.
 */
import {
  BuildingProject,
  DoorVariant,
  FloorData,
  InteriorFloorMaterialType,
  WallElement,
} from "@/types/building";

/** Walls at least this thick are counted as 230 mm (9") masonry, thinner as 115 mm (4.5"). */
const THICK_WALL_M = 0.17;

export interface FloorTakeoff {
  floorId: string;
  name: string;
  level: number;
  wallHeight: number;
  slabThickness: number;
  /** Sum of room areas */
  carpetM2: number;
  /** Plan area of all walls */
  wallFootprintM2: number;
  /** carpet + walls: what Indian estimates call built-up area */
  builtUpM2: number;
  wallLen230: number;
  wallLen115: number;
  /** Length of external walls (parapet, perimeter) */
  extWallLen: number;
  /** Net masonry after deducting openings */
  brick230M3: number;
  brick115M2: number;
  plasterIntM2: number;
  plasterExtM2: number;
  /** Internal paint: plastered walls + ceilings */
  paintIntM2: number;
  paintExtM2: number;
  flooringM2: Partial<Record<InteriorFloorMaterialType, number>>;
  doors: Partial<Record<DoorVariant, number>>;
  windowCount: number;
  windowAreaM2: number;
  bathrooms: number;
  kitchens: number;
  staircases: number;
  columnCount: number;
  columnRccM3: number;
}

export interface ProjectTakeoff {
  floors: FloorTakeoff[];
  /** Ground (lowest) floor built-up: drives foundation quantities */
  groundBuiltUpM2: number;
  /** Top floor built-up: roof waterproofing */
  roofM2: number;
  builtUpM2: number;
  carpetM2: number;
}

const len = (w: WallElement) => Math.hypot(w.end[0] - w.start[0], w.end[1] - w.start[1]);

export function takeoffFloor(f: FloorData): FloorTakeoff {
  const carpetM2 = f.rooms.reduce(
    (s, r) => s + (r.bounds.maxX - r.bounds.minX) * (r.bounds.maxZ - r.bounds.minZ),
    0
  );
  const wallFootprintM2 = f.walls.reduce((s, w) => s + len(w) * w.thickness, 0);

  const openingsByWall = new Map<string, { w: number; h: number }[]>();
  for (const o of f.openings) {
    const list = openingsByWall.get(o.wallId) ?? [];
    list.push({ w: o.width, h: o.height });
    openingsByWall.set(o.wallId, list);
  }

  let wallLen230 = 0;
  let wallLen115 = 0;
  let extWallLen = 0;
  let brick230M3 = 0;
  let brick115M2 = 0;
  let plasterIntM2 = 0;
  let plasterExtM2 = 0;

  for (const w of f.walls) {
    const L = len(w);
    const h = w.height || f.wallHeight;
    const openArea = (openingsByWall.get(w.id) ?? []).reduce((s, o) => s + o.w * o.h, 0);
    const net = Math.max(0, L * h - openArea);
    if (w.thickness >= THICK_WALL_M) {
      wallLen230 += L;
      brick230M3 += net * w.thickness;
    } else {
      wallLen115 += L;
      brick115M2 += net;
    }
    if (w.isExternal) {
      extWallLen += L;
      plasterExtM2 += net; // outside face
      plasterIntM2 += net; // inside face
    } else {
      plasterIntM2 += net * 2; // both faces
    }
  }

  const flooringM2: FloorTakeoff["flooringM2"] = {};
  for (const r of f.rooms) {
    const a = (r.bounds.maxX - r.bounds.minX) * (r.bounds.maxZ - r.bounds.minZ);
    flooringM2[r.floorMaterial] = (flooringM2[r.floorMaterial] ?? 0) + a;
  }

  const doors: FloorTakeoff["doors"] = {};
  let windowCount = 0;
  let windowAreaM2 = 0;
  for (const o of f.openings) {
    if (o.type === "door") {
      const v = o.variant as DoorVariant;
      doors[v] = (doors[v] ?? 0) + 1;
    } else {
      windowCount++;
      windowAreaM2 += o.width * o.height;
    }
  }

  const named = (re: RegExp) => f.rooms.filter((r) => re.test(r.name.toLowerCase()));
  const bathrooms = f.rooms.filter((r) => r.type === "bathroom").length;
  const kitchens = f.rooms.filter((r) => r.type === "kitchen").length;
  const staircases = Math.max(f.staircases.length, named(/stair/).length ? 1 : 0);
  const columnCount = f.columns.length;
  const columnRccM3 = f.columns.reduce((s, c) => {
    const h = c.height || f.wallHeight;
    const area =
      c.shape === "round"
        ? Math.PI * (c.width / 2) * (c.depth / 2)
        : c.width * c.depth;
    return s + area * h;
  }, 0);

  return {
    floorId: f.id,
    name: f.name,
    level: f.level,
    wallHeight: f.wallHeight,
    slabThickness: f.slabThickness,
    carpetM2,
    wallFootprintM2,
    builtUpM2: carpetM2 + wallFootprintM2,
    wallLen230,
    wallLen115,
    extWallLen,
    brick230M3,
    brick115M2,
    plasterIntM2,
    plasterExtM2,
    paintIntM2: plasterIntM2 + carpetM2,
    paintExtM2: plasterExtM2,
    flooringM2,
    doors,
    windowCount,
    windowAreaM2,
    bathrooms,
    kitchens,
    staircases,
    columnCount,
    columnRccM3,
  };
}

export function takeoffProject(p: BuildingProject): ProjectTakeoff {
  const floors = [...p.floors]
    .filter((f) => f.walls.length + f.rooms.length > 0)
    .sort((a, b) => a.level - b.level)
    .map(takeoffFloor);
  return {
    floors,
    groundBuiltUpM2: floors[0]?.builtUpM2 ?? 0,
    roofM2: floors[floors.length - 1]?.builtUpM2 ?? 0,
    builtUpM2: floors.reduce((s, f) => s + f.builtUpM2, 0),
    carpetM2: floors.reduce((s, f) => s + f.carpetM2, 0),
  };
}
