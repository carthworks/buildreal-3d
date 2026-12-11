/** Writes the sample villa as DXF for an external check. Run: npx tsx tests/dxf.test.ts */
import { writeFileSync, mkdirSync } from "node:fs";
import { createDefaultVillaProject } from "@/data/sampleProjects";
import { projectToDxf } from "@/lib/drawings/dxf";
import { buildSchedule } from "@/lib/drawings/schedule";
mkdirSync(".tmp-tests", { recursive: true });
const p = createDefaultVillaProject();
writeFileSync(".tmp-tests/villa.dxf", projectToDxf(p));
const s = buildSchedule(p);
console.log("schedule:", s.floors.join(", "));
for (const r of s.rows) console.log(" ", r.mark, r.variant, r.widthM, "x", r.heightM, JSON.stringify(r.perFloor), r.total);
