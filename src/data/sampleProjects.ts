import {
  BuildingProject,
  FloorData,
  OpeningElement,
  RoomElement,
  WallElement,
} from "@/types/building";
import { autoFurnishFloor, computeRoomBounds } from "@/lib/autoFurnish";
import { ftToM, generateId, inToM } from "@/lib/utils";

const DEFAULT_WALL_H = ftToM(10); // 3.048m
const EXT_WALL_T = inToM(9); // 0.2286m
const INT_WALL_T = inToM(4.5); // 0.1143m
const SLAB_T = inToM(6); // 0.1524m

function makeWall(
  id: string,
  floorId: string,
  start: [number, number],
  end: [number, number],
  isExternal: boolean,
  height = DEFAULT_WALL_H
): WallElement {
  return {
    id,
    floorId,
    start,
    end,
    thickness: isExternal ? EXT_WALL_T : INT_WALL_T,
    height,
    isExternal,
  };
}

function makeRoom(
  id: string,
  floorId: string,
  name: string,
  type: RoomElement["type"],
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  floorMaterial: RoomElement["floorMaterial"],
  floorColor: string,
  hasFalseCeiling = true
): RoomElement {
  const polygon: [number, number][] = [
    [minX, minZ],
    [maxX, minZ],
    [maxX, maxZ],
    [minX, maxZ],
  ];
  return {
    id,
    floorId,
    name,
    type,
    polygon,
    bounds: computeRoomBounds(polygon),
    floorMaterial,
    floorColor,
    hasFalseCeiling,
    hasCeilingLight: type !== "parking" && type !== "balcony" && type !== "terrace",
  };
}

/**
 * Sample Ground Floor: Modern 2-Story Contemporary Villa (13.4m x 10.6m footprint)
 * Coordinates centered near origin: X in [-6.7, 6.7], Z in [-5.3, 5.3]
 * South (+Z) is the street-facing front facade with main entry, living room panoramic windows, and covered car parking.
 */
export function createVillaGroundFloor(): FloorData {
  const fid = "floor_0";
  const walls: WallElement[] = [
    // External perimeter walls (enclosed living zone X: -6.6..2.8, Z: -5.2..5.0; parking bay X: 2.8..6.6, Z: 0.4..5.0; rear guest/utility X: 2.8..6.6, Z: -5.2..0.4)
    makeWall("g_w_north", fid, [-6.6, -5.2], [6.6, -5.2], true),
    makeWall("g_w_west", fid, [-6.6, -5.2], [-6.6, 5.0], true),
    makeWall("g_w_south_main", fid, [-6.6, 5.0], [2.8, 5.0], true),
    makeWall("g_w_east_rear", fid, [6.6, -5.2], [6.6, 0.4], true),
    // Partition between main house & garage/east wing
    makeWall("g_w_garage_div", fid, [2.8, -5.2], [2.8, 5.0], true),
    makeWall("g_w_garage_back", fid, [2.8, 0.4], [6.6, 0.4], true),

    // Internal partition walls
    // North-south divider between Living/Dining (west) and Kitchen/Hall/Stairs (center)
    makeWall("g_w_mid_v1", fid, [-1.4, -5.2], [-1.4, 0.2], false),
    makeWall("g_w_mid_v2", fid, [-1.4, 2.2], [-1.4, 5.0], false),
    // Horizontal divider between Living (south-west) and Dining/Master (north-west)
    makeWall("g_w_mid_h1", fid, [-6.6, 0.2], [-1.4, 0.2], false),
    // Horizontal divider between Kitchen (north-center) and Stair/Foyer (south-center)
    makeWall("g_w_mid_h2", fid, [-1.4, -1.2], [2.8, -1.2], false),
    // Bathroom divider in rear east wing
    makeWall("g_w_bath_h", fid, [2.8, -2.4], [6.6, -2.4], false),
  ];

  const openings: OpeningElement[] = [
    // Main Entry Double Door on South facade (Foyer)
    {
      id: "g_op_main_door",
      floorId: fid,
      wallId: "g_w_south_main",
      type: "door",
      variant: "main_entry",
      offset: 7.3,
      width: 1.45,
      height: 2.35,
      sillHeight: 0,
      frameColor: "#2d241e",
      panelColor: "#5c3b24",
    },
    // Living Room Large Panoramic Window on South facade
    {
      id: "g_op_living_win_s",
      floorId: fid,
      wallId: "g_w_south_main",
      type: "window",
      variant: "picture",
      offset: 2.6,
      width: 2.8,
      height: 1.85,
      sillHeight: 0.55,
      frameColor: "#24272d",
      panelColor: "#8ec5e8",
    },
    // Living Room West Window
    {
      id: "g_op_living_win_w",
      floorId: fid,
      wallId: "g_w_west",
      type: "window",
      variant: "sliding",
      offset: 7.6,
      width: 2.0,
      height: 1.55,
      sillHeight: 0.8,
      frameColor: "#24272d",
      panelColor: "#8ec5e8",
    },
    // Dining Room West Window
    {
      id: "g_op_dining_win_w",
      floorId: fid,
      wallId: "g_w_west",
      type: "window",
      variant: "casement",
      offset: 2.6,
      width: 1.8,
      height: 1.5,
      sillHeight: 0.85,
      frameColor: "#24272d",
      panelColor: "#8ec5e8",
    },
    // North Windows (Dining, Kitchen, Guest Bedroom)
    {
      id: "g_op_north_win_1",
      floorId: fid,
      wallId: "g_w_north",
      type: "window",
      variant: "casement",
      offset: 2.6,
      width: 1.8,
      height: 1.45,
      sillHeight: 0.85,
      frameColor: "#24272d",
      panelColor: "#8ec5e8",
    },
    {
      id: "g_op_kitchen_win",
      floorId: fid,
      wallId: "g_w_north",
      type: "window",
      variant: "sliding",
      offset: 7.3,
      width: 1.65,
      height: 1.2,
      sillHeight: 1.1,
      frameColor: "#24272d",
      panelColor: "#8ec5e8",
    },
    {
      id: "g_op_guest_win_n",
      floorId: fid,
      wallId: "g_w_north",
      type: "window",
      variant: "casement",
      offset: 11.3,
      width: 1.5,
      height: 1.4,
      sillHeight: 0.85,
      frameColor: "#24272d",
      panelColor: "#8ec5e8",
    },
    // Bathroom Ventilator Window (East)
    {
      id: "g_op_bath_vent",
      floorId: fid,
      wallId: "g_w_east_rear",
      type: "window",
      variant: "ventilator",
      offset: 4.1,
      width: 0.85,
      height: 0.65,
      sillHeight: 1.75,
      frameColor: "#24272d",
      panelColor: "#b8d4e8",
    },
    // Internal Doors
    {
      id: "g_op_door_dining",
      floorId: fid,
      wallId: "g_w_mid_h1",
      type: "door",
      variant: "archway",
      offset: 3.1,
      width: 1.8,
      height: 2.35,
      sillHeight: 0,
      frameColor: "#5c402c",
      panelColor: "#5c402c",
    },
    {
      id: "g_op_door_kitchen",
      floorId: fid,
      wallId: "g_w_mid_h2",
      type: "door",
      variant: "archway",
      offset: 1.6,
      width: 1.35,
      height: 2.3,
      sillHeight: 0,
      frameColor: "#5c402c",
      panelColor: "#5c402c",
    },
    {
      id: "g_op_door_guest",
      floorId: fid,
      wallId: "g_w_garage_div",
      type: "door",
      variant: "single",
      offset: 1.4,
      width: 0.95,
      height: 2.15,
      sillHeight: 0,
      frameColor: "#4f3726",
      panelColor: "#8a6244",
    },
    {
      id: "g_op_door_bath",
      floorId: fid,
      wallId: "g_w_garage_div",
      type: "door",
      variant: "single",
      offset: 4.2,
      width: 0.82,
      height: 2.1,
      sillHeight: 0,
      frameColor: "#4f3726",
      panelColor: "#dfd9ce",
    },
    {
      id: "g_op_door_garage",
      floorId: fid,
      wallId: "g_w_garage_div",
      type: "door",
      variant: "single",
      offset: 7.4,
      width: 0.95,
      height: 2.15,
      sillHeight: 0,
      frameColor: "#333840",
      panelColor: "#505762",
    },
  ];

  const rooms: RoomElement[] = [
    makeRoom("g_r_living", fid, "Living Room", "living", -6.5, -1.45, 0.25, 4.9, "marble", "#ece7df"),
    makeRoom("g_r_dining", fid, "Dining Area", "dining", -6.5, -1.45, -5.1, 0.15, "marble", "#e8e3da"),
    makeRoom("g_r_kitchen", fid, "Modular Kitchen", "kitchen", -1.35, 2.7, -5.1, -1.25, "ceramic_tile", "#dcd9d2"),
    makeRoom("g_r_foyer", fid, "Entrance Foyer & Stairs", "hallway", -1.35, 2.7, -1.15, 4.9, "marble", "#ede9e2"),
    makeRoom("g_r_guest", fid, "Guest Bedroom", "bedroom", 2.9, 6.5, -5.1, -2.45, "wood_plank", "#b89066"),
    makeRoom("g_r_bath", fid, "Common Bathroom", "bathroom", 2.9, 6.5, -2.35, 0.3, "bathroom_tile", "#d5dce0"),
    makeRoom("g_r_parking", fid, "Covered Car Parking", "parking", 2.9, 6.6, 0.45, 5.0, "concrete_paver", "#8f949a", false),
  ];

  const floor: FloorData = {
    id: fid,
    level: 0,
    name: "Ground Floor",
    wallHeight: DEFAULT_WALL_H,
    slabThickness: SLAB_T,
    externalWallThickness: EXT_WALL_T,
    internalWallThickness: INT_WALL_T,
    walls,
    openings,
    rooms,
    columns: [
      {
        id: "g_col_1",
        floorId: fid,
        position: [6.45, 4.85],
        width: 0.34,
        depth: 0.34,
        height: DEFAULT_WALL_H,
        shape: "square",
        color: "#d4cec4",
      },
      {
        id: "g_col_2",
        floorId: fid,
        position: [6.45, 2.6],
        width: 0.32,
        depth: 0.32,
        height: DEFAULT_WALL_H,
        shape: "square",
        color: "#d4cec4",
      },
      {
        id: "g_col_3",
        floorId: fid,
        position: [-6.45, 5.98],
        width: 0.28,
        depth: 0.28,
        height: DEFAULT_WALL_H,
        shape: "square",
        color: "#b89674",
      },
    ],
    beams: [
      {
        id: "g_beam_1",
        floorId: fid,
        start: [2.8, 4.85],
        end: [6.5, 4.85],
        width: 0.3,
        depth: 0.35,
        color: "#dad4ca",
      },
      {
        id: "g_beam_2",
        floorId: fid,
        start: [6.45, 0.4],
        end: [6.45, 4.95],
        width: 0.3,
        depth: 0.35,
        color: "#dad4ca",
      },
    ],
    staircases: [
      {
        id: "g_stair_1",
        floorId: fid,
        position: [0.65, 1.35],
        rotation: 0,
        width: 1.15,
        runLength: 3.1,
        style: "l_shaped",
        steps: 16,
        railing: true,
        materialColor: "#8f6544",
      },
    ],
    balconies: [
      {
        id: "g_porch",
        floorId: fid,
        bounds: { minX: -6.6, maxX: 2.8, minZ: 5.0, maxZ: 6.15 },
        railingStyle: "metal",
        floorMaterial: "granite",
        openSides: ["south", "west"],
      },
    ],
    furniture: [],
    vehicles: [],
  };

  return autoFurnishFloor(floor);
}

/**
 * Sample First Floor (Upper Floor): Aligns directly over Ground Floor footprint
 * Includes Master Suite, Bedroom 2, Upper Family Lounge, En-suite Bathrooms, and South Cantilever Balcony Terrace.
 */
export function createVillaFirstFloor(): FloorData {
  const fid = "floor_1";
  const walls: WallElement[] = [
    // Perimeter aligned to Ground Floor
    makeWall("f1_w_north", fid, [-6.6, -5.2], [6.6, -5.2], true),
    makeWall("f1_w_west", fid, [-6.6, -5.2], [-6.6, 3.6], true),
    makeWall("f1_w_south_west", fid, [-6.6, 3.6], [-1.4, 3.6], true),
    makeWall("f1_w_south_mid", fid, [-1.4, 5.0], [2.8, 5.0], true),
    makeWall("f1_w_step_v", fid, [-1.4, 3.6], [-1.4, 5.0], true),
    makeWall("f1_w_east", fid, [6.6, -5.2], [6.6, 3.2], true),
    makeWall("f1_w_south_east", fid, [2.8, 3.2], [6.6, 3.2], true),
    makeWall("f1_w_east_step", fid, [2.8, 3.2], [2.8, 5.0], true),

    // Internal partitions
    makeWall("f1_w_div_l", fid, [-1.4, -5.2], [-1.4, 3.6], false),
    makeWall("f1_w_div_r", fid, [2.8, -5.2], [2.8, 3.2], false),
    makeWall("f1_w_div_master_bath", fid, [-6.6, -1.6], [-1.4, -1.6], false),
    makeWall("f1_w_div_bed2_bath", fid, [2.8, -1.4], [6.6, -1.4], false),
  ];

  const openings: OpeningElement[] = [
    // Master Bedroom Balcony Sliding Glass Door
    {
      id: "f1_op_balcony_door",
      floorId: fid,
      wallId: "f1_w_south_west",
      type: "door",
      variant: "sliding",
      offset: 2.6,
      width: 2.4,
      height: 2.35,
      sillHeight: 0,
      frameColor: "#23262c",
      panelColor: "#8ec5e8",
    },
    // Upper Lounge South Window
    {
      id: "f1_op_lounge_win",
      floorId: fid,
      wallId: "f1_w_south_mid",
      type: "window",
      variant: "picture",
      offset: 2.1,
      width: 2.4,
      height: 1.85,
      sillHeight: 0.5,
      frameColor: "#23262c",
      panelColor: "#8ec5e8",
    },
    // Bedroom 2 South Terrace Door
    {
      id: "f1_op_terrace_door",
      floorId: fid,
      wallId: "f1_w_south_east",
      type: "door",
      variant: "sliding",
      offset: 1.9,
      width: 2.0,
      height: 2.25,
      sillHeight: 0,
      frameColor: "#23262c",
      panelColor: "#8ec5e8",
    },
    // West Master Window
    {
      id: "f1_op_master_win_w",
      floorId: fid,
      wallId: "f1_w_west",
      type: "window",
      variant: "casement",
      offset: 6.2,
      width: 1.8,
      height: 1.5,
      sillHeight: 0.85,
      frameColor: "#23262c",
      panelColor: "#8ec5e8",
    },
    // North Windows
    {
      id: "f1_op_mbath_win",
      floorId: fid,
      wallId: "f1_w_north",
      type: "window",
      variant: "ventilator",
      offset: 2.6,
      width: 1.0,
      height: 0.7,
      sillHeight: 1.75,
      frameColor: "#23262c",
      panelColor: "#b8d4e8",
    },
    {
      id: "f1_op_lounge_win_n",
      floorId: fid,
      wallId: "f1_w_north",
      type: "window",
      variant: "sliding",
      offset: 7.3,
      width: 2.0,
      height: 1.5,
      sillHeight: 0.85,
      frameColor: "#23262c",
      panelColor: "#8ec5e8",
    },
    {
      id: "f1_op_bed2_win_n",
      floorId: fid,
      wallId: "f1_w_north",
      type: "window",
      variant: "casement",
      offset: 11.3,
      width: 1.6,
      height: 1.45,
      sillHeight: 0.85,
      frameColor: "#23262c",
      panelColor: "#8ec5e8",
    },
    // Internal Doors
    {
      id: "f1_op_door_master",
      floorId: fid,
      wallId: "f1_w_div_l",
      type: "door",
      variant: "single",
      offset: 6.2,
      width: 0.95,
      height: 2.15,
      sillHeight: 0,
      frameColor: "#4f3726",
      panelColor: "#8a6244",
    },
    {
      id: "f1_op_door_mbath",
      floorId: fid,
      wallId: "f1_w_div_master_bath",
      type: "door",
      variant: "single",
      offset: 4.1,
      width: 0.82,
      height: 2.1,
      sillHeight: 0,
      frameColor: "#4f3726",
      panelColor: "#dfd9ce",
    },
    {
      id: "f1_op_door_bed2",
      floorId: fid,
      wallId: "f1_w_div_r",
      type: "door",
      variant: "single",
      offset: 6.0,
      width: 0.95,
      height: 2.15,
      sillHeight: 0,
      frameColor: "#4f3726",
      panelColor: "#8a6244",
    },
    {
      id: "f1_op_door_bath2",
      floorId: fid,
      wallId: "f1_w_div_r",
      type: "door",
      variant: "single",
      offset: 2.1,
      width: 0.82,
      height: 2.1,
      sillHeight: 0,
      frameColor: "#4f3726",
      panelColor: "#dfd9ce",
    },
  ];

  const rooms: RoomElement[] = [
    makeRoom("f1_r_master", fid, "Master Bedroom", "bedroom", -6.5, -1.45, -1.55, 3.5, "wood_plank", "#a87e55"),
    makeRoom("f1_r_mbath", fid, "Master En-Suite", "bathroom", -6.5, -1.45, -5.1, -1.65, "bathroom_tile", "#d9dfe2"),
    makeRoom("f1_r_lounge", fid, "Family Lounge", "living", -1.35, 2.7, -5.1, 4.9, "marble", "#ece8e0"),
    makeRoom("f1_r_bed2", fid, "Bedroom 2", "bedroom", 2.9, 6.5, -1.35, 3.1, "wood_plank", "#b99268"),
    makeRoom("f1_r_bath2", fid, "Bath 2", "bathroom", 2.9, 6.5, -5.1, -1.45, "bathroom_tile", "#d5dce0"),
  ];

  const floor: FloorData = {
    id: fid,
    level: 1,
    name: "First Floor",
    wallHeight: DEFAULT_WALL_H,
    slabThickness: SLAB_T,
    externalWallThickness: EXT_WALL_T,
    internalWallThickness: INT_WALL_T,
    walls,
    openings,
    rooms,
    columns: [
      {
        id: "f1_col_1",
        floorId: fid,
        position: [-6.45, 4.9],
        width: 0.28,
        depth: 0.28,
        height: DEFAULT_WALL_H,
        shape: "square",
        color: "#b89674",
      },
      {
        id: "f1_col_2",
        floorId: fid,
        position: [6.45, 4.85],
        width: 0.3,
        depth: 0.3,
        height: DEFAULT_WALL_H,
        shape: "square",
        color: "#d4cec4",
      },
    ],
    beams: [],
    staircases: [
      {
        id: "f1_stair_landing",
        floorId: fid,
        position: [0.65, 1.35],
        rotation: 0,
        width: 1.15,
        runLength: 3.1,
        style: "l_shaped",
        steps: 16,
        railing: true,
        materialColor: "#8f6544",
      },
    ],
    balconies: [
      {
        id: "f1_balcony_w",
        floorId: fid,
        bounds: { minX: -6.6, maxX: -1.4, minZ: 3.6, maxZ: 5.15 },
        railingStyle: "glass",
        floorMaterial: "wood_plank",
        openSides: ["south", "west"],
      },
      {
        id: "f1_balcony_e",
        floorId: fid,
        bounds: { minX: 2.8, maxX: 6.6, minZ: 3.2, maxZ: 5.05 },
        railingStyle: "glass",
        floorMaterial: "ceramic_tile",
        openSides: ["south", "east"],
      },
    ],
    furniture: [],
    vehicles: [],
  };

  return autoFurnishFloor(floor);
}

/**
 * Sample Second Floor Template (for one-click adding or testing 3-story expansion)
 */
export function createVillaSecondFloorTemplate(): FloorData {
  const fid = "floor_2";
  const walls: WallElement[] = [
    makeWall("f2_w_north", fid, [-4.2, -4.8], [4.2, -4.8], true),
    makeWall("f2_w_west", fid, [-4.2, -4.8], [-4.2, 1.8], true),
    makeWall("f2_w_east", fid, [4.2, -4.8], [4.2, 1.8], true),
    makeWall("f2_w_south", fid, [-4.2, 1.8], [4.2, 1.8], true),
    makeWall("f2_w_div", fid, [0.4, -4.8], [0.4, 1.8], false),
  ];

  const openings: OpeningElement[] = [
    {
      id: "f2_op_terrace_door",
      floorId: fid,
      wallId: "f2_w_south",
      type: "door",
      variant: "sliding",
      offset: 2.2,
      width: 2.2,
      height: 2.3,
      sillHeight: 0,
      frameColor: "#23262c",
      panelColor: "#8ec5e8",
    },
    {
      id: "f2_op_win_s2",
      floorId: fid,
      wallId: "f2_w_south",
      type: "window",
      variant: "picture",
      offset: 6.4,
      width: 2.0,
      height: 1.6,
      sillHeight: 0.7,
      frameColor: "#23262c",
      panelColor: "#8ec5e8",
    },
    {
      id: "f2_op_door_inner",
      floorId: fid,
      wallId: "f2_w_div",
      type: "door",
      variant: "single",
      offset: 4.5,
      width: 0.92,
      height: 2.15,
      sillHeight: 0,
      frameColor: "#4f3726",
      panelColor: "#8a6244",
    },
  ];

  const rooms: RoomElement[] = [
    makeRoom("f2_r_studio", fid, "Penthouse Lounge", "living", -4.1, 0.35, -4.7, 1.7, "wood_plank", "#b58b60"),
    makeRoom("f2_r_bed3", fid, "Penthouse Suite", "bedroom", 0.45, 4.1, -4.7, 1.7, "wood_plank", "#a67d54"),
  ];

  const floor: FloorData = {
    id: fid,
    level: 2,
    name: "Second Floor",
    wallHeight: DEFAULT_WALL_H,
    slabThickness: SLAB_T,
    externalWallThickness: EXT_WALL_T,
    internalWallThickness: INT_WALL_T,
    walls,
    openings,
    rooms,
    columns: [],
    beams: [],
    staircases: [],
    balconies: [
      {
        id: "f2_roof_terrace",
        floorId: fid,
        bounds: { minX: -6.6, maxX: 6.6, minZ: 1.8, maxZ: 5.0 },
        railingStyle: "glass",
        floorMaterial: "ceramic_tile",
        openSides: ["south", "west", "east"],
      },
    ],
    furniture: [],
    vehicles: [],
  };

  return autoFurnishFloor(floor);
}

/**
 * Sample Single-Story Compact Bungalow (without car parking — verifies vehicle rule)
 */
export function createCompactBungalowProject(): BuildingProject {
  const fid = "floor_0";
  const walls: WallElement[] = [
    makeWall("b_n", fid, [-5.0, -4.2], [5.0, -4.2], true),
    makeWall("b_s", fid, [-5.0, 4.2], [5.0, 4.2], true),
    makeWall("b_w", fid, [-5.0, -4.2], [-5.0, 4.2], true),
    makeWall("b_e", fid, [5.0, -4.2], [5.0, 4.2], true),
    makeWall("b_v", fid, [0.2, -4.2], [0.2, 4.2], false),
    makeWall("b_h1", fid, [-5.0, -0.2], [0.2, -0.2], false),
    makeWall("b_h2", fid, [0.2, 0.8], [5.0, 0.8], false),
  ];

  const openings: OpeningElement[] = [
    {
      id: "b_door_main",
      floorId: fid,
      wallId: "b_s",
      type: "door",
      variant: "main_entry",
      offset: 2.5,
      width: 1.2,
      height: 2.25,
      sillHeight: 0,
      frameColor: "#30231b",
      panelColor: "#6c482e",
    },
    {
      id: "b_win_living",
      floorId: fid,
      wallId: "b_s",
      type: "window",
      variant: "picture",
      offset: 7.5,
      width: 2.2,
      height: 1.6,
      sillHeight: 0.7,
      frameColor: "#252930",
      panelColor: "#8ec5e8",
    },
    {
      id: "b_win_bed",
      floorId: fid,
      wallId: "b_n",
      type: "window",
      variant: "casement",
      offset: 7.6,
      width: 1.8,
      height: 1.45,
      sillHeight: 0.85,
      frameColor: "#252930",
      panelColor: "#8ec5e8",
    },
    {
      id: "b_win_kitchen",
      floorId: fid,
      wallId: "b_n",
      type: "window",
      variant: "sliding",
      offset: 2.5,
      width: 1.6,
      height: 1.2,
      sillHeight: 1.1,
      frameColor: "#252930",
      panelColor: "#8ec5e8",
    },
    {
      id: "b_door_bed",
      floorId: fid,
      wallId: "b_v",
      type: "door",
      variant: "single",
      offset: 2.5,
      width: 0.92,
      height: 2.15,
      sillHeight: 0,
      frameColor: "#4f3726",
      panelColor: "#8a6244",
    },
    {
      id: "b_door_bath",
      floorId: fid,
      wallId: "b_v",
      type: "door",
      variant: "single",
      offset: 6.4,
      width: 0.82,
      height: 2.1,
      sillHeight: 0,
      frameColor: "#4f3726",
      panelColor: "#dfd9ce",
    },
  ];

  const rooms: RoomElement[] = [
    makeRoom("b_r_living", fid, "Living & Dining", "living", -4.9, 0.15, -0.15, 4.1, "marble", "#ede8df"),
    makeRoom("b_r_kitchen", fid, "Kitchen", "kitchen", -4.9, 0.15, -4.1, -0.25, "ceramic_tile", "#dcd9d2"),
    makeRoom("b_r_bed", fid, "Primary Bedroom", "bedroom", 0.25, 4.9, -4.1, 0.75, "wood_plank", "#b0865d"),
    makeRoom("b_r_bath", fid, "Bathroom", "bathroom", 0.25, 4.9, 0.85, 4.1, "bathroom_tile", "#d5dce0"),
  ];

  const floor = autoFurnishFloor({
    id: fid,
    level: 0,
    name: "Ground Floor",
    wallHeight: DEFAULT_WALL_H,
    slabThickness: SLAB_T,
    externalWallThickness: EXT_WALL_T,
    internalWallThickness: INT_WALL_T,
    walls,
    openings,
    rooms,
    columns: [],
    beams: [],
    staircases: [],
    balconies: [],
    furniture: [],
    vehicles: [],
  });

  return {
    id: "proj_bungalow",
    name: "Cedar Courtyard Bungalow",
    description: "1-story compact residential plan (no car parking bay)",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    floors: [floor],
    exterior: {
      wallMaterial: "brick",
      wallColor: "#b86b52",
      accentMaterial: "wood",
      accentColor: "#7e5536",
      trimColor: "#e8e3da",
      roofStyle: "pitched_tile",
      roofColor: "#5a3428",
      railingStyle: "metal",
      windowFrameColor: "#252930",
    },
    landscaping: {
      showLawn: true,
      showTrees: true,
      showGarden: true,
      showBoundaryWall: true,
      showCompoundGate: true,
      showDriveway: false,
      showFootpath: true,
      showOutdoorLights: true,
      showNeighbors: true,
      boundaryWallColor: "#cfc8bc",
      plotMargin: 7.5,
    },
    lighting: {
      preset: "day",
      sunAzimuth: 142,
      sunElevation: 48,
      sunIntensity: 2.35,
      ambientIntensity: 0.55,
      interiorLightsOn: true,
      exteriorLightsOn: false,
    },
  };
}

export function createDefaultVillaProject(): BuildingProject {
  return {
    id: "proj_villa_modern",
    name: "Horizon Contemporary Villa",
    description:
      "2-story modern residence with covered car parking, modular kitchen, master suite, and glass terrace balconies.",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    floors: [createVillaGroundFloor(), createVillaFirstFloor()],
    exterior: {
      wallMaterial: "plaster",
      wallColor: "#ebe5da",
      accentMaterial: "stone",
      accentColor: "#6f685f",
      trimColor: "#2b2e34",
      roofStyle: "modern_overhang",
      roofColor: "#3a3f47",
      railingStyle: "glass",
      windowFrameColor: "#23262c",
    },
    landscaping: {
      showLawn: true,
      showTrees: true,
      showGarden: true,
      showBoundaryWall: true,
      showCompoundGate: true,
      showDriveway: true,
      showFootpath: true,
      showOutdoorLights: true,
      showNeighbors: true,
      boundaryWallColor: "#d9d3c7",
      plotMargin: 8.5,
    },
    lighting: {
      preset: "day",
      sunAzimuth: 138,
      sunElevation: 46,
      sunIntensity: 2.5,
      ambientIntensity: 0.55,
      interiorLightsOn: true,
      exteriorLightsOn: false,
    },
  };
}

export function createBlankProject(): BuildingProject {
  const now = new Date().toISOString();
  return {
    id: generateId("proj"),
    name: "Untitled New Plan",
    description: "Custom floor plan started from scratch",
    createdAt: now,
    updatedAt: now,
    floors: [
      {
        id: "floor_0",
        level: 0,
        name: "Ground Floor",
        wallHeight: DEFAULT_WALL_H,
        slabThickness: SLAB_T,
        externalWallThickness: EXT_WALL_T,
        internalWallThickness: INT_WALL_T,
        walls: [],
        openings: [],
        rooms: [],
        columns: [],
        beams: [],
        staircases: [],
        balconies: [],
        furniture: [],
        vehicles: [],
      },
    ],
    exterior: {
      wallMaterial: "plaster",
      wallColor: "#ebe5da",
      accentMaterial: "stone",
      accentColor: "#6f685f",
      trimColor: "#2b2e34",
      roofStyle: "modern_overhang",
      roofColor: "#3a3f47",
      railingStyle: "glass",
      windowFrameColor: "#23262c",
    },
    landscaping: {
      showLawn: true,
      showTrees: true,
      showGarden: true,
      showBoundaryWall: true,
      showCompoundGate: true,
      showDriveway: false,
      showFootpath: true,
      showOutdoorLights: true,
      showNeighbors: true,
      boundaryWallColor: "#d9d3c7",
      plotMargin: 8.5,
    },
    lighting: {
      preset: "day",
      sunAzimuth: 138,
      sunElevation: 46,
      sunIntensity: 2.5,
      ambientIntensity: 0.55,
      interiorLightsOn: true,
      exteriorLightsOn: false,
    },
  };
}
