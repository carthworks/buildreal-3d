/**
 * Plan editor logic + render smoke test.  Run: npx tsx tests/editor.test.ts
 * Writes rendered PNGs to .tmp-tests/ for a visual check.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { FloorData } from "@/types/building";
import { sampleProjects } from "./fixtures";
import {
  addRectWalls, cloneFloorContent, deleteTarget, fitView, hitTest, makeColumn, makeRoom, makeStaircase, makeVehicleForParking, moveColumn, moveJoint, moveStaircase, moveVehicle, moveWall, nearestWallForOpening, rotateStaircase, rotateVehicle, scaleFloor, snapPoint, snapStep, stairLocalToWorld, staircaseMetrics, staircaseRotateHandle, vehicleRotateHandle, View,
} from "@/components/editor/plan/geometry";
import { autoFurnishFloor } from "@/lib/autoFurnish";
import { parseLengthInput, fmtLen } from "@/components/editor/plan/units";
import { renderPlan } from "@/components/editor/plan/renderPlan";

let fails = 0;
const check = (n: string, c: boolean, x = "") => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"} ${n} ${x}`); };
const near = (a: number, b: number, t = 1e-3) => Math.abs(a - b) <= t;

const empty = (): FloorData => ({ id: "floor_0", level: 0, name: "Test", wallHeight: 3.048, slabThickness: 0.15, externalWallThickness: 0.2286, internalWallThickness: 0.1143, walls: [], openings: [], rooms: [], columns: [], beams: [], staircases: [], balconies: [], furniture: [], vehicles: [] });
const view: View = { scale: 40, ox: 400, oy: 300 };

// units
check("len 12'6\"", near(parseLengthInput(`12'6"`, "ft")!, 3.81));
check("len 12 (ft)", near(parseLengthInput("12", "ft")!, 3.6576));
check("len 12 (m)", near(parseLengthInput("12", "m")!, 12));
check("len 3.6m in ft mode", near(parseLengthInput("3.6m", "ft")!, 3.6));
check("len 12'-6", near(parseLengthInput("12'-6", "ft")!, 3.81));
check("len garbage", parseLengthInput("abc", "ft") === null);
check("fmt 3.81 ft", fmtLen(3.81, "ft") === `12'6"`, fmtLen(3.81, "ft"));

// snapping
let f = addRectWalls(empty(), [0, 0], [4, 3], true);
check("rect -> 4 walls", f.walls.length === 4);
const g = snapStep(40, "ft");
const s1 = snapPoint([3.95, 0.04], { floor: f, view, gridOn: true, gridStep: g });
check("snap to endpoint", s1.kind === "endpoint" && near(s1.p[0], 4) && near(s1.p[1], 0), JSON.stringify(s1));
const s2 = snapPoint([2.03, 0.05], { floor: f, view, gridOn: true, gridStep: g });
check("snap to midpoint", s2.kind === "midpoint" && near(s2.p[0], 2), JSON.stringify(s2));
const s3 = snapPoint([6.1, 0.12], { floor: empty(), view, gridOn: true, gridStep: g, anchor: [0, 0] });
check("angle lock horizontal", s3.kind === "angle" && near(s3.p[1], 0), JSON.stringify(s3));
const s4 = snapPoint([3.1, 2.0], { floor: empty(), view, gridOn: true, gridStep: g, anchor: [0, 0], ortho: true });
check("shift forces 0/90", near(s4.p[1], 0) || near(s4.p[0], 0), JSON.stringify(s4));
const s5 = snapPoint([2.05, 2.0], { floor: empty(), view, gridOn: true, gridStep: g, anchor: [0, 0] });
check("45 deg lock", s5.kind === "angle" && near(s5.p[0], s5.p[1]), JSON.stringify(s5));
const s6 = snapPoint([8.1, 3.03], { floor: f, view, gridOn: true, gridStep: g });
check("align guide z", s6.guideZ === 3 && near(s6.p[1], 3), JSON.stringify(s6));

// no duplicate walls when a room shares edges
const f2 = addRectWalls(f, [4, 0], [7, 3], false);
check("adjacent rect adds 3 walls (shared edge skipped)", f2.walls.length === 7, `${f2.walls.length}`);
const f3 = addRectWalls(f, [0, 0], [4, 3], false);
check("same rect adds nothing", f3.walls.length === 4);

// joints stay connected
const moved = moveJoint(f, [4, 0], [5, 0]);
const touching = moved.walls.filter((w) => (near(w.start[0], 5) && near(w.start[1], 0)) || (near(w.end[0], 5) && near(w.end[1], 0)));
check("moveJoint moves both walls at a corner", touching.length === 2);
const top = f.walls.find((w) => near(w.start[1], 0) && near(w.end[1], 0))!;
const mw = moveWall(f, top.id, [0, -1]);
const left = mw.walls.find((w) => near(w.start[0], 0) && near(w.end[0], 0))!;
check("moveWall stretches neighbours", Math.min(left.start[1], left.end[1]) === -1, JSON.stringify(left));

// openings
const hitOp = nearestWallForOpening(f, [2, 0.1], 0.5, 0.9);
check("opening snaps to wall", !!hitOp && near(hitOp.offset, 2, 0.01));
const fo: FloorData = { ...f, openings: [{ id: "op1", floorId: f.id, wallId: hitOp!.wall.id, type: "door", variant: "single", offset: 2, width: 0.9, height: 2.1, sillHeight: 0, frameColor: "#000", panelColor: "#000" }] };
check("hit test prefers opening over wall", hitTest(fo, view, [2, 0], null)?.kind === "opening");
const shrunk = moveJoint(fo, hitOp!.wall.end, [hitOp!.wall.start[0] + 0.5, hitOp!.wall.start[1]]);
check("opening dropped when wall too short", shrunk.openings.length === 0);

// scale
const sc = scaleFloor(f, 2);
check("scaleFloor doubles", sc.walls.some((w) => near(Math.max(w.start[0], w.end[0]), 8)));

// parking vehicles: create, hit-test, rotate handle, move, scale, delete, preserve in autoFurnishFloor
const parkRoom = makeRoom("floor_0", "parking", "Car Parking", [0, 0], [3.4, 5.4]);
const car = makeVehicleForParking("floor_0", parkRoom, "suv");
check("car centered & aligned along bay", near(car.position[0], 1.7) && near(car.position[2], 2.7) && near(car.rotation, 0));
const fp: FloorData = { ...f, rooms: [parkRoom], vehicles: [car] };
const vHit = hitTest(fp, view, [1.7, 2.7], null);
check("hitTest selects car over room", vHit?.kind === "vehicle" && vHit.id === car.id, JSON.stringify(vHit));
const rh = vehicleRotateHandle(car, view);
const rhHit = hitTest(fp, view, rh, { kind: "vehicle", id: car.id });
check("hitTest selects car rotate handle", rhHit?.kind === "vehicle-rotate" && rhHit.id === car.id, JSON.stringify(rhHit));
const fpRot = rotateVehicle(fp, car.id, Math.PI / 2);
const rotCar = fpRot.vehicles[0];
const rotHit = hitTest(fpRot, view, [rotCar.position[0] + 2.1, rotCar.position[2]], null);
check("hitTest works on rotated car", rotHit?.kind === "vehicle" && rotHit.id === car.id, JSON.stringify(rotHit));
const rotRh = vehicleRotateHandle(rotCar, view);
const rotRhHit = hitTest(fpRot, view, rotRh, { kind: "vehicle", id: car.id });
check("hitTest works on rotated car handle", rotRhHit?.kind === "vehicle-rotate" && rotRhHit.id === car.id, JSON.stringify(rotRhHit));
const fpMoved = moveVehicle(fpRot, car.id, [0.5, -0.4]);
check("moveVehicle shifts x/z", near(fpMoved.vehicles[0].position[0], 2.2) && near(fpMoved.vehicles[0].position[2], 2.3));
const fpScaled = scaleFloor(fpMoved, 2);
check("scaleFloor scales car position", near(fpScaled.vehicles[0].position[0], 4.4) && near(fpScaled.vehicles[0].position[2], 4.6));
const fpFurnished = autoFurnishFloor(fpMoved);
check(
  "autoFurnishFloor preserves moved car",
  fpFurnished.vehicles.length === 1 &&
    near(fpFurnished.vehicles[0].position[0], 2.2) &&
    near(fpFurnished.vehicles[0].position[2], 2.3) &&
    near(fpFurnished.vehicles[0].rotation, Math.PI / 2),
  JSON.stringify(fpFurnished.vehicles[0])
);
const fpDeleted = deleteTarget(fpMoved, { kind: "vehicle", id: car.id });
check("deleteTarget removes car", fpDeleted.vehicles.length === 0);

// columns: create, hit-test, move, ghost snap, delete
const col = makeColumn(f, [0, 0], { width: 0.23, depth: 0.3, shape: "square" });
const fc: FloorData = { ...f, columns: [col] };
const colHit = hitTest(fc, view, [0.05, 0.05], null);
check("hitTest selects column over wall", colHit?.kind === "column" && colHit.id === col.id, JSON.stringify(colHit));
const fcMoved = moveColumn(fc, col.id, [1, 2]);
check("moveColumn shifts position", near(fcMoved.columns[0].position[0], 1) && near(fcMoved.columns[0].position[1], 2));
const fcGhostSnap = snapPoint([1.05, 2.04], { floor: empty(), view, gridOn: true, gridStep: g, ghostFloor: fcMoved });
check("snapPoint snaps to ghost column center", fcGhostSnap.kind === "endpoint" && near(fcGhostSnap.p[0], 1) && near(fcGhostSnap.p[1], 2), JSON.stringify(fcGhostSnap));
const fcGhostWallSnap = snapPoint([4.04, 3.04], { floor: empty(), view, gridOn: true, gridStep: g, ghostFloor: fcMoved });
check("snapPoint snaps to ghost wall endpoint", fcGhostWallSnap.kind === "endpoint" && near(fcGhostWallSnap.p[0], 4) && near(fcGhostWallSnap.p[1], 3), JSON.stringify(fcGhostWallSnap));
check("deleteTarget removes column", deleteTarget(fcMoved, { kind: "column", id: col.id }).columns.length === 0);

// staircases: create, ergonomics, hit-test, rotate handle, move, delete
const stOk = makeStaircase(f, [2, 2], { style: "l_shaped", width: 1.05, runLength: 3.1, steps: 17 });
const mOk = staircaseMetrics(stOk, 3.048);
check("staircaseMetrics passes standard residential stair", mOk.ok, JSON.stringify(mOk));
const stSteep = makeStaircase(f, [2, 2], { style: "straight", width: 0.9, runLength: 1.8, steps: 10 });
const mSteep = staircaseMetrics(stSteep, 3.048);
check("staircaseMetrics flags steep/narrow stair", !mSteep.ok, JSON.stringify(mSteep));
const stU = makeStaircase(f, [0, 0], { style: "u_shaped", width: 1.0, runLength: 3.0, steps: 16 });
const fs: FloorData = { ...f, staircases: [stU] };
const stHit = hitTest(fs, view, stairLocalToWorld(stU, [0, -1.0]), null);
check("hitTest selects u_shaped staircase flight", stHit?.kind === "staircase" && stHit.id === stU.id, JSON.stringify(stHit));
const stRh = staircaseRotateHandle(stU, view);
const stRhHit = hitTest(fs, view, stRh, { kind: "staircase", id: stU.id });
check("hitTest selects staircase rotate handle", stRhHit?.kind === "staircase-rotate" && stRhHit.id === stU.id, JSON.stringify(stRhHit));
const fsRot = rotateStaircase(fs, stU.id, Math.PI / 2);
const fsMoved = moveStaircase(fsRot, stU.id, [1, -0.5]);
check("moveStaircase shifts position", near(fsMoved.staircases[0].position[0], 1) && near(fsMoved.staircases[0].position[1], -0.5));
check("deleteTarget removes staircase", deleteTarget(fsMoved, { kind: "staircase", id: stU.id }).staircases.length === 0);

// floor cloning (full + structure-only) with remapped opening wallIds
const srcFloor: FloorData = { ...fo, columns: [col], staircases: [stOk], rooms: [parkRoom], vehicles: [car] };
const dstTarget: FloorData = { ...empty(), id: "floor_1", level: 1, name: "First Floor" };
const clonedAll = cloneFloorContent(srcFloor, dstTarget, "all");
check(
  "cloneFloorContent(all) remaps opening wallId & drops ground vehicles",
  clonedAll.walls.length === srcFloor.walls.length &&
    clonedAll.openings.length === 1 &&
    clonedAll.walls.some((w) => w.id === clonedAll.openings[0].wallId) &&
    clonedAll.openings[0].wallId !== srcFloor.openings[0].wallId &&
    clonedAll.columns.length === 1 &&
    clonedAll.staircases.length === 1 &&
    clonedAll.rooms.length === 1 &&
    clonedAll.vehicles.length === 0 &&
    clonedAll.id === "floor_1" &&
    clonedAll.level === 1,
  JSON.stringify({ walls: clonedAll.walls.length, openings: clonedAll.openings.length, veh: clonedAll.vehicles.length })
);
const clonedStruct = cloneFloorContent(srcFloor, dstTarget, "structure");
check(
  "cloneFloorContent(structure) keeps walls/cols/stairs only",
  clonedStruct.walls.length === srcFloor.walls.length &&
    clonedStruct.columns.length === 1 &&
    clonedStruct.staircases.length === 1 &&
    clonedStruct.openings.length === 0 &&
    clonedStruct.rooms.length === 0 &&
    clonedStruct.vehicles.length === 0
);

// render smoke + PNGs
mkdirSync(".tmp-tests", { recursive: true });
for (const [name, floor] of sampleProjects()) {
  for (const theme of ["light", "dark"] as const) {
    const W = 1200, H = 800;
    const c = createCanvas(W, H);
    const ctx = c.getContext("2d") as unknown as CanvasRenderingContext2D;
    const v = fitView(floor, W, H, 80);
    const wall = floor.walls[2];
    const room = floor.rooms[0];
    const carSel = floor.vehicles[0];
    try {
      renderPlan(ctx, {
        width: W, height: H, view: v, floor, theme, unit: "ft", showDimensions: true, showGrid: true, showNorth: true,
        selection: carSel ? { kind: "vehicle", id: carSel.id } : wall ? { kind: "wall", id: wall.id } : null,
        hover: room ? { kind: "room", id: room.id } : null,
        preview: { kind: "wall", a: [floor.walls[0].start[0], floor.walls[0].start[1] + 1.5], b: [floor.walls[0].start[0] + 3, floor.walls[0].start[1] + 1.5], thickness: 0.11, isExternal: false },
        snap: { p: [floor.walls[0].start[0] + 3, floor.walls[0].start[1] + 1.5], kind: "endpoint", guideZ: floor.walls[0].start[1] + 1.5 },
        titleBlock: theme === "light" ? { title: "BuildReal 3D — " + floor.name, lines: ["BuildReal Architectural Studio", "Architect: Test"] } : null,
      });
      writeFileSync(`.tmp-tests/render-${name}-${theme}.png`, c.toBuffer("image/png"));
      check(`render ${name} ${theme}`, true);
    } catch (e) {
      check(`render ${name} ${theme}`, false, String(e));
    }
  }
}
console.log(fails ? `${fails} FAILED` : "ALL PASS");
process.exit(fails ? 1 : 0);
