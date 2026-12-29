/** Room label placement checks. Run: npx tsx tests/roomLabels.test.ts */
import { createDefaultVillaProject } from "@/data/sampleProjects";
import { buildOccluders, roomLabelPoint, separateLabels, visibleAnchorHeight, type Vec3 } from "@/lib/roomLabels";

let fails = 0;
const check = (n: string, c: boolean, x = "") => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"} ${n} ${x}`); };

const p = createDefaultVillaProject();
const elev: number[] = [];
p.floors.reduce((y, f) => { elev.push(y); return y + f.wallHeight + f.slabThickness; }, 0);
const seen = (eye: Vec3, floorVisibility: "all" | "isolated", cutHeight: number | null = null, idx = 0) => {
  const occ = buildOccluders(p.floors, elev, { floorVisibility, activeFloorIndex: idx, cutHeight });
  return p.floors[idx].rooms.filter((r) => visibleAnchorHeight(() => eye, roomLabelPoint(r), elev[idx], occ, cutHeight) !== null).map((r) => r.name);
};
const total = p.floors[0].rooms.length;
const top: Vec3 = [0, 25, 0.01];
check("closed house from above: no ground floor label shows through the roof", seen(top, "all").length === 0);
check("closed house from above: no first floor label shows through the roof", seen(top, "all", null, 1).length === 0);
check("ground floor only, from above: every room is labelled", seen(top, "isolated").length === total, `${seen(top, "isolated").length}/${total}`);
check("section cut at 2.2 m, from above: every room is labelled", seen(top, "all", 2.2).length === total);
const side = seen([14, 4, 14], "all");
check("closed house from the side: enclosed rooms are not labelled", !side.some((n) => /bed|bath|kitchen/i.test(n)), side.join(", "));

const occIso = buildOccluders(p.floors, elev, { floorVisibility: "isolated", activeFloorIndex: 0, cutHeight: null });
check("closed false ceiling, from above: label sits on the ceiling", (visibleAnchorHeight(() => top, [0, 0], 0, occIso, null, 3) ?? 0) > 3);
check("closed false ceiling, camera inside the room: label stays low", (visibleAnchorHeight(() => [0.5, 1.6, 0.5], [0, 0], 0, [], null, 3) ?? 9) < 1);

const L: [number, number][] = [[0, 0], [10, 0], [10, 2], [2, 2], [2, 10], [0, 10]];
const [x, z] = roomLabelPoint({ polygon: L, bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 } });
check("L-shaped room: label is inside the room", (x < 2 && z < 10) || z < 2, `${x},${z}`);
const rect = roomLabelPoint({ polygon: [[0, 0], [4, 0], [4, 6], [0, 6]], bounds: { minX: 0, maxX: 4, minZ: 0, maxZ: 6 } });
check("rectangular room: label is at the centre", rect[0] === 2 && rect[1] === 3);

const moved = separateLabels([
  { id: "a", x: 100, y: 100, w: 80, h: 20, maxShift: 30, depth: 1 },
  { id: "b", x: 120, y: 105, w: 80, h: 20, maxShift: 30, depth: 2 },
  { id: "c", x: 110, y: 102, w: 80, h: 20, maxShift: 0, depth: 3 },
]);
check("overlap: nearest stays, next moves, one with no space hides", moved.get("a") === 0 && !!moved.get("b") && moved.get("c") === null);
console.log(fails ? `${fails} FAILED` : "ALL PASS");
process.exit(fails ? 1 : 0);
