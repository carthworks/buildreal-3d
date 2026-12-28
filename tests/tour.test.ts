import assert from "node:assert/strict";
import { createCompactBungalowProject, createDefaultVillaProject } from "../src/data/sampleProjects";
import { planTour, tourPoseAt, roomAt, segmentBlocked, floorElevations, EYE_HEIGHT, type TourPlan } from "../src/lib/tour/planTour";
import type { BuildingProject } from "../src/types/building";

let failures = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
  if (!ok) failures++;
}

function describe(name: string, project: BuildingProject, plan: TourPlan | null) {
  if (!plan) return check(`${name}: plan exists`, false);
  check(`${name}: plan exists`, true, `${plan.stops.length} stops, ${plan.duration.toFixed(0)} s, ${plan.cumulative[plan.cumulative.length - 1].toFixed(0)} m`);
  console.log("      stops:", plan.stops.map((s) => `${s.name}@${s.floorIndex}`).join(" → "), plan.skipped.length ? `| skipped: ${plan.skipped.join(", ")}` : "");
  check(`${name}: starts outside through a door`, !!plan.entrance);
  check(`${name}: first stop is a living space`, ["living", "dining", "kitchen"].includes(plan.stops[0]?.type ?? ""), plan.stops[0]?.type);

  // The camera never passes through a wall (doorways are open).
  const elev = floorElevations(project);
  let crossings = 0;
  const pts = plan.points;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    // Which floor? Use the eye height to find it; skip stair segments between floors.
    const fa = elev.findIndex((y) => Math.abs(a[1] - (y + EYE_HEIGHT)) < 0.05);
    const fb = elev.findIndex((y) => Math.abs(b[1] - (y + EYE_HEIGHT)) < 0.05);
    if (fa < 0 || fa !== fb) continue;
    const floor = project.floors[fa];
    // Build wall infos inline through the exported helper.
    const walls = floor.walls.map((wall) => {
      const dx = wall.end[0] - wall.start[0];
      const dz = wall.end[1] - wall.start[1];
      const l = Math.hypot(dx, dz);
      const dir: [number, number] = [dx / l, dz / l];
      return {
        wall,
        dir,
        normal: [-dir[1], dir[0]] as [number, number],
        length: l,
        doors: floor.openings
          .filter((o) => o.wallId === wall.id && o.type === "door")
          .map((o) => ({ from: o.offset - o.width / 2, to: o.offset + o.width / 2 })),
      };
    });
    if (segmentBlocked([a[0], a[2]], [b[0], b[2]], walls)) crossings++;
  }
  check(`${name}: never walks through a wall`, crossings === 0, `${crossings} crossings`);

  // Smooth motion: no jumps between frames at 30 fps.
  let maxStep = 0;
  let maxTurn = 0;
  let prev = tourPoseAt(plan, 0);
  let prevYaw = Math.atan2(prev.target[0] - prev.position[0], -(prev.target[2] - prev.position[2]));
  for (let t = 1 / 30; t <= plan.duration; t += 1 / 30) {
    const p = tourPoseAt(plan, t);
    const step = Math.hypot(p.position[0] - prev.position[0], p.position[1] - prev.position[1], p.position[2] - prev.position[2]);
    const yaw = Math.atan2(p.target[0] - p.position[0], -(p.target[2] - p.position[2]));
    let d = Math.abs(yaw - prevYaw);
    if (d > Math.PI) d = 2 * Math.PI - d;
    maxStep = Math.max(maxStep, step);
    maxTurn = Math.max(maxTurn, d);
    prev = p;
    prevYaw = yaw;
  }
  check(`${name}: no position jumps`, maxStep < 0.2, `max ${maxStep.toFixed(3)} m/frame`);
  check(`${name}: no sudden turns`, maxTurn < 0.16, `max ${(maxTurn * 180 / Math.PI).toFixed(1)}°/frame`);

  // Every stop is inside its room.
  const inside = plan.stops.every((s) => {
    const p = tourPoseAt(plan, s.time + 0.1).position;
    return roomAt(project.floors[s.floorIndex], [p[0], p[2]])?.id === s.roomId;
  });
  check(`${name}: each stop is inside its room`, inside);
}

const villa = createDefaultVillaProject();
const villaPlan = planTour(villa);
describe("villa", villa, villaPlan);
check("villa: tours both floors", new Set(villaPlan?.stops.map((s) => s.floorIndex)).size >= 2);
check("villa: climbs the stairs", !!villaPlan?.sections.some((s) => s.kind === "stairs"));

const bungalow = createCompactBungalowProject();
const bungalowPlan = planTour(bungalow);
describe("bungalow", bungalow, bungalowPlan);
// In this sample the kitchen and bedroom have no doorway from the living room.
check("bungalow: reports rooms it can't reach", !!bungalowPlan?.skipped.includes("Kitchen"));

const quick = planTour(villa, { speed: "quick" });
check("quick tour is shorter", !!quick && !!villaPlan && quick.duration < villaPlan.duration * 0.8, `${quick?.duration.toFixed(0)} vs ${villaPlan?.duration.toFixed(0)} s`);
const short = planTour(villa, { speed: "quick", maxDurationSec: 20 });
check("tour fits a video budget", !!short && short.duration <= 26 && short.stops.length >= 1, `${short?.duration.toFixed(1)} s, ${short?.stops.length} stops`);

const empty = planTour({ ...villa, floors: villa.floors.map((f) => ({ ...f, rooms: [] })) });
check("no rooms → no tour", empty === null);

if (failures) {
  console.log(`\n${failures} FAILED`);
  process.exit(1);
}
console.log("\nALL PASS");
