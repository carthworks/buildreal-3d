/** Estimate + Vastu checks on the sample projects. Run: npx tsx tests/estimate.test.ts */
import { createCompactBungalowProject, createDefaultVillaProject } from "@/data/sampleProjects";
import { takeoffProject } from "@/lib/analysis/takeoff";
import { buildEstimate, inrShort, SQFT } from "@/lib/analysis/estimate";
import { analyseProject, bearingOf, zoneOfBearing, zoneOfPoint } from "@/lib/analysis/vastu";

let fails = 0;
const check = (n: string, c: boolean, x = "") => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"} ${n} ${x}`); };

for (const [name, p] of [["villa", createDefaultVillaProject()], ["bungalow", createCompactBungalowProject()]] as const) {
  const t = takeoffProject(p);
  const e = buildEstimate(t);
  console.log(`\n== ${name}: built-up ${(t.builtUpM2 * SQFT).toFixed(0)} sq ft, carpet ${(t.carpetM2 * SQFT).toFixed(0)} sq ft, total ${inrShort(e.total)}, ₹${e.perSqFt}/sq ft`);
  const groups = new Map<string, number>();
  for (const l of e.lines) groups.set(l.group, (groups.get(l.group) ?? 0) + l.amount);
  for (const [g, a] of groups) console.log(`   ${g.padEnd(18)} ${inrShort(a).padStart(10)}  ${((a / e.subtotal) * 100).toFixed(0)}%`);
  console.log(`   materials: cement ${e.materials.cementBags} bags (${(e.materials.cementBags / (t.builtUpM2 * SQFT) * 1000).toFixed(0)}/1000 sqft), steel ${(e.materials.steelKg / 1000).toFixed(1)} t (${(e.materials.steelKg / (t.builtUpM2 * SQFT)).toFixed(2)} kg/sqft), bricks ${e.materials.bricks}`);
  check(`${name} per sq ft in a plausible Chennai band (1,600–3,300)`, e.perSqFt >= 1600 && e.perSqFt <= 3300, String(e.perSqFt));
  check(`${name} carpet < built-up`, t.carpetM2 < t.builtUpM2);
}
// Vastu geometry
check("plan up = North", zoneOfBearing(bearingOf(0, -1, 0)) === "N");
check("plan right = East", zoneOfBearing(bearingOf(1, 0, 0)) === "E");
check("plan down-right = SE", zoneOfBearing(bearingOf(1, 1, 0)) === "SE");
check("north rotated 90 (N is plan-right): plan up = West", zoneOfBearing(bearingOf(0, -1, 90)) === "W");
const B = { minX: -6, maxX: 6, minZ: -6, maxZ: 6 };
check("centre is Brahmasthan", zoneOfPoint([0.5, -0.5], B, 0) === "C");
check("top-right corner is NE", zoneOfPoint([5, -5], B, 0) === "NE");
for (const [name, p] of [["villa", createDefaultVillaProject()]] as const) {
  const v = analyseProject(p);
  console.log(`\n== vastu ${name}: score ${v.score}%`);
  for (const i of v.items) console.log(`   ${i.verdict.padEnd(5)} ${i.label.padEnd(16)} ${i.name.padEnd(22)} ${i.zone}`);
  check("vastu has entrance + kitchen", v.items.some((i) => i.key === "entrance") && v.items.some((i) => i.key === "kitchen"));
  const rotated = analyseProject({ ...p, site: { northAngleDeg: 180 } });
  check("rotating north changes the verdicts", JSON.stringify(rotated.items.map((i) => i.zone)) !== JSON.stringify(v.items.map((i) => i.zone)));
}
console.log(fails ? `${fails} FAILED` : "ALL PASS");
process.exit(fails ? 1 : 0);
