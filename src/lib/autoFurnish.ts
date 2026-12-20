import {
  Bounds2D,
  FloorData,
  FurnitureItem,
  RoomElement,
  VehicleItem,
} from "@/types/building";
import { generateId } from "@/lib/utils";
import {
  FURNITURE_FOOTPRINTS,
  findRoomInteriorPoint,
  isPointInEffectiveRoom,
  resolveFloorCollisions,
} from "@/lib/furnitureCollision";

export function computeRoomBounds(polygon: [number, number][]): Bounds2D {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of polygon) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minZ, maxZ };
}

export function computeFloorBounds(floor: FloorData): Bounds2D {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const w of floor.walls) {
    minX = Math.min(minX, w.start[0], w.end[0]);
    maxX = Math.max(maxX, w.start[0], w.end[0]);
    minZ = Math.min(minZ, w.start[1], w.end[1]);
    maxZ = Math.max(maxZ, w.start[1], w.end[1]);
  }
  for (const r of floor.rooms) {
    minX = Math.min(minX, r.bounds.minX);
    maxX = Math.max(maxX, r.bounds.maxX);
    minZ = Math.min(minZ, r.bounds.minZ);
    maxZ = Math.max(maxZ, r.bounds.maxZ);
  }
  for (const b of floor.balconies) {
    minX = Math.min(minX, b.bounds.minX);
    maxX = Math.max(maxX, b.bounds.maxX);
    minZ = Math.min(minZ, b.bounds.minZ);
    maxZ = Math.max(maxZ, b.bounds.maxZ);
  }

  if (!Number.isFinite(minX)) {
    return { minX: -6, maxX: 6, minZ: -5, maxZ: 5 };
  }
  return { minX, maxX, minZ, maxZ };
}

export function computeBuildingBounds(floors: FloorData[]): Bounds2D {
  if (floors.length === 0) return { minX: -6, maxX: 6, minZ: -5, maxZ: 5 };
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const f of floors) {
    const b = computeFloorBounds(f);
    minX = Math.min(minX, b.minX);
    maxX = Math.max(maxX, b.maxX);
    minZ = Math.min(minZ, b.minZ);
    maxZ = Math.max(maxZ, b.maxZ);
  }
  return { minX, maxX, minZ, maxZ };
}

/**
 * Generates dimension-aware furniture for a single room, keeping clearances
 * from walls so doors, windows, and walking paths remain unobstructed.
 */
export function generateFurnitureForRoom(
  room: RoomElement,
  wallHeight: number
): FurnitureItem[] {
  const items: FurnitureItem[] = [];
  const { minX, maxX, minZ, maxZ } = room.bounds;
  const w = maxX - minX;
  const d = maxZ - minZ;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;

  if (w < 1.1 || d < 1.1) return items;

  const push = (
    type: FurnitureItem["type"],
    name: string,
    pos: [number, number, number],
    rotY = 0,
    scale: [number, number, number] = [1, 1, 1],
    color = "#d6cec2",
    secondaryColor?: string
  ) => {
    items.push({
      id: generateId("furn"),
      floorId: room.floorId,
      roomId: room.id,
      type,
      name,
      position: pos,
      rotation: [0, rotY, 0],
      scale,
      color,
      secondaryColor,
    });
  };

  switch (room.type) {
    case "living": {
      const sofaScale = Math.min(1.15, Math.max(0.75, (w - 1.4) / 2.6));
      push(
        "sofa",
        "L-Shaped Sectional Sofa",
        [cx - 0.1, 0, minZ + Math.min(1.15, d * 0.28)],
        0,
        [sofaScale, 1, sofaScale],
        "#c9bfb2",
        "#6e5a49"
      );
      push(
        "coffee_table",
        "Walnut Coffee Table",
        [cx - 0.1, 0, cz + 0.15],
        0,
        [Math.min(1, w * 0.25), 1, Math.min(1, d * 0.22)],
        "#6e4b34",
        "#1f2228"
      );
      if (d > 3.0) {
        push(
          "tv_unit",
          "Media Console & 65\" TV",
          [cx, 0, maxZ - 0.48],
          Math.PI,
          [Math.min(1.1, (w - 1.0) / 2.2), 1, 1],
          "#4a3628",
          "#14161a"
        );
      }
      push(
        "wall_panel",
        "Acoustic Slatted Wall Panel",
        [cx, 0, minZ + 0.18],
        0,
        [Math.min(1.2, w * 0.45), 1, 1],
        "#8a6242"
      );
      push(
        "indoor_plant",
        "Fiddle Leaf Fig",
        [maxX - 0.65, 0, minZ + 0.65],
        0,
        [1, 1, 1],
        "#3c6e47",
        "#d7cdc0"
      );
      if (w > 4.0) {
        push(
          "indoor_plant",
          "Monstera Corner Plant",
          [minX + 0.62, 0, maxZ - 0.65],
          0.9,
          [0.85, 0.85, 0.85],
          "#2f633e",
          "#b8764b"
        );
      }
      push(
        "ceiling_light",
        "Architectural LED Chandelier",
        [cx, wallHeight - 0.08, cz],
        0,
        [1.1, 1, 1.1],
        "#fff4dc"
      );
      break;
    }

    case "bedroom": {
      const bedScale = Math.min(1.05, Math.max(0.75, (w - 1.1) / 2.3));
      push(
        "bed",
        "King Upholstered Bed",
        [cx, 0, minZ + Math.min(1.38, d * 0.36)],
        0,
        [bedScale, 1, Math.min(1.0, (d - 1.0) / 2.3)],
        "#e6dfd5",
        "#4d5968"
      );
      if (w > 3.1) {
        push(
          "side_table",
          "Left Nightstand & Lamp",
          [cx - 1.25 * bedScale, 0, minZ + 0.55],
          0,
          [1, 1, 1],
          "#6f4e37",
          "#f5e9d4"
        );
        push(
          "side_table",
          "Right Nightstand & Lamp",
          [cx + 1.25 * bedScale, 0, minZ + 0.55],
          0,
          [1, 1, 1],
          "#6f4e37",
          "#f5e9d4"
        );
      }
      if (w > 2.8 && d > 2.8) {
        push(
          "wardrobe",
          "Full-Height Wardrobe",
          [minX + 0.45, 0, cz + 0.3],
          Math.PI / 2,
          [Math.min(1, (d - 1.4) / 2.1), 1, 1],
          "#dfd8cc",
          "#7d5a3c"
        );
      }
      if (d > 3.4) {
        push(
          "dressing_table",
          "Vanity & Mirror",
          [maxX - 0.5, 0, maxZ - 1.1],
          -Math.PI / 2,
          [0.9, 1, 0.9],
          "#8b684b",
          "#e6dfd6"
        );
      }
      push(
        "ceiling_fan",
        "Modern 3-Blade Ceiling Fan",
        [cx, wallHeight - 0.08, cz],
        0,
        [1, 1, 1],
        "#5b4231",
        "#2b2d31"
      );
      break;
    }

    case "kitchen": {
      const counterLen = Math.min(1.2, Math.max(0.65, (w - 0.6) / 2.8));
      push(
        "kitchen_counter",
        "Modular Base & Wall Cabinets + Sink",
        [cx, 0, minZ + 0.48],
        0,
        [counterLen, 1, 1],
        "#e8e4dc",
        "#36393f"
      );
      push(
        "stove_chimney",
        "4-Burner Cooktop & Chimney",
        [minX + 0.55, 0, cz + 0.15],
        Math.PI / 2,
        [0.95, 1, 1],
        "#2d3036",
        "#cfd4da"
      );
      push(
        "refrigerator",
        "Double-Door Refrigerator",
        [maxX - 0.56, 0, minZ + 0.56],
        0,
        [1, 1, 1],
        "#b8c0c8"
      );
      if (w >= 3.4 && d >= 3.2) {
        push(
          "kitchen_island",
          "Quartz Kitchen Island",
          [cx + 0.15, 0, cz + 0.35],
          0,
          [Math.min(1.0, (w - 1.8) / 2.0), 1, 0.95],
          "#f0ece4",
          "#594333"
        );
      }
      push(
        "ceiling_light",
        "Recessed LED Panel",
        [cx, wallHeight - 0.06, cz],
        0,
        [0.85, 1, 0.85],
        "#ffffff"
      );
      break;
    }

    case "dining": {
      const tableScale = Math.min(1.05, Math.max(0.75, (w - 1.1) / 2.0));
      push(
        "dining_table",
        "6-Seater Dining Set",
        [cx, 0, cz],
        0,
        [tableScale, 1, Math.min(1, (d - 1.0) / 1.8)],
        "#6b472f",
        "#d8cfc2"
      );
      if (d > 3.2) {
        push(
          "storage_cabinet",
          "Crockery Sideboard",
          [cx, 0, minZ + 0.42],
          0,
          [Math.min(1, (w - 1.0) / 1.8), 1, 1],
          "#7a553a",
          "#e6dfd6"
        );
      }
      push(
        "pendant_light",
        "Warm Linear Pendant Light",
        [cx, wallHeight - 0.06, cz],
        0,
        [1, 1, 1],
        "#ffdf9e",
        "#27272a"
      );
      break;
    }

    case "bathroom": {
      push(
        "toilet",
        "Wall-Hung WC",
        [minX + 0.52, 0, minZ + 0.58],
        0,
        [0.95, 1, 0.95],
        "#f7f7f5"
      );
      push(
        "wash_basin",
        "Vanity Basin & Illuminated Mirror",
        [cx + 0.15, 0, minZ + 0.42],
        0,
        [0.9, 1, 0.9],
        "#f5f5f2",
        "#6e513b"
      );
      if (w >= 2.2 && d >= 2.2) {
        push(
          "shower_enclosure",
          "Frameless Glass Shower",
          [maxX - 0.62, 0, maxZ - 0.62],
          Math.PI,
          [0.95, 1, 0.95],
          "#d8edf5",
          "#94a3b8"
        );
      }
      if (w >= 2.8 && d >= 2.6) {
        push(
          "bathtub",
          "Freestanding Soaking Tub",
          [minX + 0.85, 0, maxZ - 0.6],
          Math.PI / 2,
          [0.85, 1, 0.85],
          "#fafaf8"
        );
      }
      push(
        "ceiling_light",
        "Warm Waterproof Downlight",
        [cx, wallHeight - 0.05, cz],
        0,
        [0.6, 1, 0.6],
        "#fff7e6"
      );
      break;
    }

    case "balcony":
    case "terrace":
    case "porch": {
      if (w >= 2.0 && d >= 1.4) {
        push(
          "outdoor_seating",
          "Patio Lounge Chairs & Table",
          [cx, 0, cz],
          0,
          [0.9, 1, 0.9],
          "#7a5b43",
          "#e2dacd"
        );
        push(
          "indoor_plant",
          "Terrace Planter",
          [minX + 0.45, 0, minZ + 0.45],
          0,
          [0.8, 0.8, 0.8],
          "#3c6e47",
          "#8f5d42"
        );
      }
      break;
    }

    case "utility": {
      push(
        "storage_cabinet",
        "Utility & Laundry Cabinet",
        [cx, 0, minZ + 0.45],
        0,
        [Math.min(0.95, (w - 0.6) / 1.6), 1, 1],
        "#d8dce0",
        "#475569"
      );
      break;
    }

    default:
      break;
  }

  return items;
}

export function generateVehiclesForFloor(floor: FloorData): VehicleItem[] {
  const vehicles: VehicleItem[] = [];
  for (const room of floor.rooms) {
    if (room.type !== "parking") continue;
    const { minX, maxX, minZ, maxZ } = room.bounds;
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const rotation = d >= w ? 0 : Math.PI / 2;
    vehicles.push({
      id: generateId("veh"),
      floorId: floor.id,
      roomId: room.id,
      type: "suv",
      name: "Modern Family SUV",
      position: [cx, 0, cz],
      rotation,
      color: "#2b3d54",
    });
  }
  return vehicles;
}

export function autoFurnishFloor(floor: FloorData): FloorData {
  const furniture: FurnitureItem[] = [];
  for (const room of floor.rooms) {
    const roomItems = generateFurnitureForRoom(room, floor.wallHeight);
    for (const item of roomItems) {
      if (
        FURNITURE_FOOTPRINTS[item.type]?.isCeiling &&
        !isPointInEffectiveRoom(
          item.position[0],
          item.position[2],
          room,
          floor.rooms,
          0.02
        )
      ) {
        const [cx, cz] = findRoomInteriorPoint(room, floor);
        furniture.push({
          ...item,
          position: [cx, floor.wallHeight - 0.08, cz],
        });
      } else {
        furniture.push(item);
      }
    }
  }

  let vehicles: VehicleItem[];
  if (floor.vehicles.length === 0) {
    vehicles = generateVehiclesForFloor(floor);
  } else {
    const roomIds = new Set(floor.rooms.map((r) => r.id));
    vehicles = floor.vehicles
      .filter((v) => v.roomId === "driveway" || roomIds.has(v.roomId))
      .map((v) => ({ ...v, floorId: floor.id }));

    const defaults = generateVehiclesForFloor(floor);
    for (const gen of defaults) {
      const targetRoom = floor.rooms.find((r) => r.id === gen.roomId);
      const alreadyHasVehicle = vehicles.some(
        (v) =>
          v.roomId === gen.roomId ||
          (targetRoom &&
            v.position[0] >= targetRoom.bounds.minX &&
            v.position[0] <= targetRoom.bounds.maxX &&
            v.position[2] >= targetRoom.bounds.minZ &&
            v.position[2] <= targetRoom.bounds.maxZ)
      );
      if (!alreadyHasVehicle) vehicles.push(gen);
    }
  }

  const draft: FloorData = {
    ...floor,
    furniture,
    vehicles,
  };
  return resolveFloorCollisions(draft, { dropUnplaceableOptional: true }).floor;
}
