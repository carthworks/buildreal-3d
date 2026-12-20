import assert from "node:assert/strict";
import { FloorData, FurnitureItem, OpeningElement, RoomElement, WallElement } from "../src/types/building";
import { autoFurnishFloor } from "../src/lib/autoFurnish";
import {
  detectFloorCollisions,
  resolveFloorCollisions,
  resolveSingleFurnitureCollision,
} from "../src/lib/furnitureCollision";
import {
  createCompactBungalowProject,
  createDefaultVillaProject,
} from "../src/data/sampleProjects";

function makeBedroomWithInsetBath(): FloorData {
  const fid = "floor_0";
  const wallH = 3.05;
  const extT = 0.23;
  const intT = 0.12;

  // Outer bedroom footprint: 0..5.4m x 0..4.6m
  // Inset en-suite bathroom carved into SE corner: 3.5..5.4m x 2.3..4.6m
  const walls: WallElement[] = [
    { id: "w_n", floorId: fid, start: [0, 0], end: [5.4, 0], thickness: extT, height: wallH, isExternal: true },
    { id: "w_e", floorId: fid, start: [5.4, 0], end: [5.4, 4.6], thickness: extT, height: wallH, isExternal: true },
    { id: "w_s", floorId: fid, start: [0, 4.6], end: [5.4, 4.6], thickness: extT, height: wallH, isExternal: true },
    { id: "w_w", floorId: fid, start: [0, 0], end: [0, 4.6], thickness: extT, height: wallH, isExternal: true },
    // Bathroom partition walls
    { id: "w_bath_w", floorId: fid, start: [3.5, 2.3], end: [3.5, 4.6], thickness: intT, height: wallH, isExternal: false },
    { id: "w_bath_n", floorId: fid, start: [3.5, 2.3], end: [5.4, 2.3], thickness: intT, height: wallH, isExternal: false },
  ];

  const openings: OpeningElement[] = [
    {
      id: "door_bed",
      floorId: fid,
      wallId: "w_w",
      type: "door",
      variant: "single",
      offset: 3.6,
      width: 0.9,
      height: 2.1,
      sillHeight: 0,
      frameColor: "#4f3726",
      panelColor: "#8a6244",
    },
    {
      id: "door_bath",
      floorId: fid,
      wallId: "w_bath_w",
      type: "door",
      variant: "single",
      offset: 0.7,
      width: 0.75,
      height: 2.1,
      sillHeight: 0,
      frameColor: "#4f3726",
      panelColor: "#8a6244",
    },
  ];

  const rooms: RoomElement[] = [
    {
      id: "rm_bed",
      floorId: fid,
      name: "Master Bedroom",
      type: "bedroom",
      polygon: [
        [0.12, 0.12],
        [5.28, 0.12],
        [5.28, 4.48],
        [0.12, 4.48],
      ],
      bounds: { minX: 0.12, maxX: 5.28, minZ: 0.12, maxZ: 4.48 },
      floorMaterial: "wood_plank",
      floorColor: "#c8a962",
      hasFalseCeiling: true,
      hasCeilingLight: true,
    },
    {
      id: "rm_bath",
      floorId: fid,
      name: "En-Suite Bath",
      type: "bathroom",
      polygon: [
        [3.56, 2.36],
        [5.28, 2.36],
        [5.28, 4.48],
        [3.56, 4.48],
      ],
      bounds: { minX: 3.56, maxX: 5.28, minZ: 2.36, maxZ: 4.48 },
      floorMaterial: "bathroom_tile",
      floorColor: "#b89f82",
      hasFalseCeiling: false,
      hasCeilingLight: true,
    },
  ];

  return {
    id: fid,
    level: 0,
    name: "Ground Floor",
    wallHeight: wallH,
    slabThickness: 0.15,
    externalWallThickness: extT,
    internalWallThickness: intT,
    walls,
    openings,
    rooms,
    columns: [],
    beams: [],
    staircases: [],
    balconies: [],
    furniture: [],
    vehicles: [],
  };
}

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test("Detects bed clipping into inset bathroom & partition wall", () => {
  const floor = makeBedroomWithInsetBath();
  const collidingBed: FurnitureItem = {
    id: "bed_1",
    floorId: floor.id,
    roomId: "rm_bed",
    type: "bed",
    name: "King Bed",
    position: [3.3, 0, 2.6],
    rotation: [0, -Math.PI / 2, 0],
    scale: [1, 1, 1],
    color: "#3b5978",
    secondaryColor: "#26384d",
  };
  const toilet: FurnitureItem = {
    id: "wc_1",
    floorId: floor.id,
    roomId: "rm_bath",
    type: "toilet",
    name: "Toilet",
    position: [4.9, 0, 3.0],
    rotation: [0, -Math.PI / 2, 0],
    scale: [1, 1, 1],
    color: "#f8fafc",
  };
  floor.furniture = [collidingBed, toilet];

  const report = detectFloorCollisions(floor);
  assert.ok(report.count >= 1, "Expected at least 1 collision");
  const bedRec = report.byItemId["bed_1"];
  assert.ok(bedRec, "Bed should be flagged as colliding");
  const kinds = new Set(bedRec.issues.map((i) => i.kind));
  assert.ok(kinds.has("wall"), `Expected wall issue, got ${[...kinds].join(",")}`);
  assert.ok(kinds.has("other_room"), `Expected other_room issue, got ${[...kinds].join(",")}`);
  // Toilet inside inset bathroom should NOT be flagged for overlapping outer bedroom AABB
  assert.equal(report.byItemId["wc_1"], undefined, "Bathroom toilet must not false-positive against outer bedroom");
});

test("resolveFloorCollisions moves colliding bed & nightstand cleanly inside bedroom walls", () => {
  const floor = makeBedroomWithInsetBath();
  floor.furniture = [
    {
      id: "bed_1",
      floorId: floor.id,
      roomId: "rm_bed",
      type: "bed",
      name: "King Bed",
      position: [3.3, 0, 2.6],
      rotation: [0, -Math.PI / 2, 0],
      scale: [1, 1, 1],
      color: "#3b5978",
      secondaryColor: "#26384d",
    },
    {
      id: "st_1",
      floorId: floor.id,
      roomId: "rm_bed",
      type: "side_table",
      name: "Right Nightstand",
      position: [3.8, 0, 3.7],
      rotation: [0, -Math.PI / 2, 0],
      scale: [1, 1, 1],
      color: "#5a4635",
    },
    {
      id: "wc_1",
      floorId: floor.id,
      roomId: "rm_bath",
      type: "toilet",
      name: "Toilet",
      position: [4.85, 0, 2.8],
      rotation: [0, -Math.PI / 2, 0],
      scale: [1, 1, 1],
      color: "#f8fafc",
    },
  ];

  const res = resolveFloorCollisions(floor);
  assert.equal(res.remainingCount, 0, `Expected 0 remaining collisions, got ${res.remainingCount}`);
  assert.ok(res.movedCount >= 1, "Expected colliding furniture to be moved");

  const movedBed = res.floor.furniture.find((f) => f.id === "bed_1")!;
  assert.ok(
    !(movedBed.position[0] > 3.4 && movedBed.position[2] > 2.2),
    `Bed should not sit inside bathroom corner: ${movedBed.position}`
  );
  // Check bed stays wall-aligned (rotation multiple of 90 deg)
  const rotNorm = Math.abs(Math.sin(movedBed.rotation[1] * 2));
  assert.ok(rotNorm < 0.05, `Bed rotation should align with drawn wall, got ${movedBed.rotation[1]}`);
});

test("autoFurnishFloor produces 0 collisions on bedroom with inset bathroom", () => {
  const furnished = autoFurnishFloor(makeBedroomWithInsetBath());
  const report = detectFloorCollisions(furnished);
  assert.equal(
    report.count,
    0,
    `Expected 0 collisions after autoFurnishFloor, got ${report.count}: ${report.records.map((r) => `${r.itemId}(${r.summary})`).join("; ")}`
  );
  const bed = furnished.furniture.find((f) => f.type === "bed");
  assert.ok(bed, "Bedroom should keep a bed");
  const wc = furnished.furniture.find((f) => f.type === "toilet");
  assert.ok(wc, "Bathroom should keep a toilet");
  assert.ok(
    wc.position[0] > 3.5 && wc.position[2] > 2.3,
    `Toilet must stay inside bathroom bounds, got ${wc.position}`
  );
});

test("Furniture-vs-furniture overlap is detected and resolved", () => {
  const floor = makeBedroomWithInsetBath();
  floor.openings = [];
  floor.rooms = [floor.rooms[0]];
  floor.walls = floor.walls.slice(0, 4);
  floor.furniture = [
    {
      id: "ward_1",
      floorId: floor.id,
      roomId: "rm_bed",
      type: "wardrobe",
      name: "Wardrobe A",
      position: [1.5, 0, 0.55],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: "#ddd",
    },
    {
      id: "ward_2",
      floorId: floor.id,
      roomId: "rm_bed",
      type: "wardrobe",
      name: "Wardrobe B",
      position: [1.6, 0, 0.55],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: "#ccc",
    },
  ];

  const before = detectFloorCollisions(floor);
  assert.equal(before.count, 2, "Both overlapping wardrobes should be flagged");
  const single = resolveSingleFurnitureCollision(floor, "ward_2");
  assert.ok(single.moved, "Single collision resolver should move Wardrobe B");
  assert.equal(detectFloorCollisions(single.floor).count, 0, "Expected 0 collisions after separating");
});

test("Doorway clearance collision is detected and resolved", () => {
  const floor = makeBedroomWithInsetBath();
  floor.rooms = [floor.rooms[0]];
  floor.walls = floor.walls.slice(0, 4);
  floor.openings = [floor.openings[0]]; // door on west wall at z=3.6
  floor.furniture = [
    {
      id: "ward_door",
      floorId: floor.id,
      roomId: "rm_bed",
      type: "wardrobe",
      name: "Blocking Wardrobe",
      position: [0.55, 0, 3.6],
      rotation: [0, Math.PI / 2, 0],
      scale: [1, 1, 1],
      color: "#ddd",
    },
  ];

  const before = detectFloorCollisions(floor);
  assert.equal(before.count, 1);
  assert.ok(before.records[0].issues.some((i) => i.kind === "door"), "Expected doorway collision");
  const after = resolveFloorCollisions(floor);
  assert.equal(after.remainingCount, 0, "Wardrobe should move clear of doorway");
});

test("Default sample villa and compact bungalow have 0 collisions across all floors", () => {
  for (const proj of [createDefaultVillaProject(), createCompactBungalowProject()]) {
    for (const floor of proj.floors) {
      const report = detectFloorCollisions(floor);
      assert.equal(
        report.count,
        0,
        `${proj.name} / ${floor.name} had ${report.count} collisions: ${report.records
          .map((r) => {
            const name = floor.furniture.find((f) => f.id === r.itemId)?.name ?? r.itemId;
            return `${name}[${r.summary}]`;
          })
          .join(", ")}`
      );
      console.log(`  ${proj.name} / ${floor.name}: ${floor.furniture.length} items, 0 collisions`);
    }
  }
});

console.log(`\nALL ${passed} COLLISION TEST SUITES PASSED`);
