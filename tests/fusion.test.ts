/**
 * Fusion and parsing tests on the bundled sample plans.
 * Run: npm run test:fusion   (needs @napi-rs/canvas, installed with pdfjs-dist)
 *
 * The SVG samples are rendered to PNG; their <text> labels stand in for what a
 * vision model would read, so this tests the deterministic half (matching,
 * scale, fallbacks) without a model. Real-model accuracy needs real scans.
 */
import { readFileSync } from "node:fs";
import { createCanvas, loadImage, Image as NImage } from "@napi-rs/canvas";
// ---- minimal browser shims for the raster parser ----
(globalThis as any).Image = NImage;
(globalThis as any).document = { createElement: (t: string) => { if (t !== "canvas") throw new Error(t); return createCanvas(300, 150); } };

import { parseDimensionPair, parseSingleLength } from "@/lib/ai/dimensions";
import { validatePlanSemantics, PlanSemantics, PLAN_SEMANTICS_JSON_SCHEMA } from "@/lib/ai/planSemantics";
import { parseRasterFloorPlan } from "@/lib/floorPlanParser";
import { fusePlan, resolveRoomType } from "@/lib/ai/fusePlan";

let fails = 0;
const check = (name: string, cond: boolean, extra = "") => { if (!cond) fails++; console.log(`${cond ? "PASS" : "FAIL"} ${name} ${extra}`); };
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

// ---- A. dimension parsing ----
const ft = (f: number, i = 0) => f * 0.3048 + i * 0.0254;
const dimCases: [string, [number, number] | null][] = [
  [`14'9" × 16'5"`, [ft(14, 9), ft(16, 5)]],
  [`12'-0"X10'-6"`, [ft(12), ft(10, 6)]],
  [`12' x 10'`, [ft(12), ft(10)]],
  [`12ft x 10ft`, [ft(12), ft(10)]],
  [`12'6 x 10`, [ft(12, 6), ft(10)]],
  [`3.6 x 3.0`, [3.6, 3.0]],
  [`3.6m x 3.0m`, [3.6, 3.0]],
  [`3600 x 3000`, [3.6, 3.0]],
  [`360cm x 300cm`, [3.6, 3.0]],
  [`12 × 10`, [ft(12), ft(10)]],
  [`12 by 10 ft`, [ft(12), ft(10)]],
  [``, null],
  [`KITCHEN`, null],
  [`12'14" x 10'`, null],
];
for (const [t, exp] of dimCases) {
  const got = parseDimensionPair(t);
  const ok = exp === null ? got === null : !!got && near(got[0], exp[0], 0.01) && near(got[1], exp[1], 0.01);
  check(`dims "${t}"`, ok, JSON.stringify(got));
}
check(`single 44'3"`, near(parseSingleLength(`44'3"`) ?? 0, ft(44, 3), 0.01));
check(`single 13.5 m`, near(parseSingleLength(`13.5 m`) ?? 0, 13.5, 0.01));

// ---- room types ----
for (const [name, ai, exp] of [["Master Bed", "living", "bedroom"], ["Toilet", "living", "bathroom"], ["Pooja", "living", "utility"], ["Hall", "bedroom", "living"], ["Sit-out", "porch", "porch"], ["Den", "bedroom", "bedroom"], ["Xyz", "nonsense", "living"]] as const) {
  check(`type ${name}`, resolveRoomType(ai, name) === exp, resolveRoomType(ai, name));
}

// ---- D. validation of messy model output ----
const messy = { planTitle: null, rooms: [{ name: "Kitchen", type: "kitchen", labelX: "0.5", labelY: 1.4, dimensionText: null, box: "bad" }, { name: "", type: "x", labelX: 0, labelY: 0 }, { foo: 1 }], openings: [{ kind: "garage_door", x: 0.2, y: 0.2 }, { x: "n" }], stairs: "none" };
const v = validatePlanSemantics(messy);
check("validate messy", v.ok && v.data.rooms.length === 1 && v.data.rooms[0].labelY === 1 && v.data.openings[0]?.kind === "door", JSON.stringify(v).slice(0, 200));
check("validate no rooms -> error", !validatePlanSemantics({ rooms: [] }).ok);
check("json schema has rooms", JSON.stringify(PLAN_SEMANTICS_JSON_SCHEMA).includes('"labelX"'));

// ---- B/C. fusion on the sample plans ----
function semanticsFromSvg(svg: string, opts: { jitter?: number; dims?: boolean; overall?: boolean }): PlanSemantics {
  const vb = svg.match(/viewBox="0 0 (\d+) (\d+)"/)!;
  const W = +vb[1], H = +vb[2];
  const texts = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]*)<\/text>/g)].map((m) => ({ x: +m[1], y: +m[2], t: m[3].replace(/&amp;/g, "&") }));
  const rects = [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"[^>]*data-room-type="([a-z]+)" data-room-name="([^"]+)"/g)].map((m) => ({ x: +m[1], y: +m[2], w: +m[3], h: +m[4], type: m[5], name: m[6].replace(/&amp;/g, "&") }));
  const isDim = (s: string) => /\d'/.test(s) && /[×x]/.test(s);
  const rooms: PlanSemantics["rooms"] = [];
  let k = 0;
  for (let i = 0; i < texts.length; i++) {
    const t = texts[i];
    if (isDim(t.t) || /FLOOR|FRONTAGE|SOUTH|NORTH|\(/.test(t.t) || t.t.length < 3) continue;
    const next = texts[i + 1];
    const rect = rects.find((r) => r.name === t.t);
    const j = (opts.jitter ?? 0) * (k++ % 2 ? 1 : -1);
    rooms.push({ name: t.t, type: rect?.type ?? "living", labelX: t.x / W + j, labelY: t.y / H + j,
      dimensionText: opts.dims && next && isDim(next.t) ? next.t : "",
      box: rect ? { x: rect.x / W, y: rect.y / H, w: rect.w / W, h: rect.h / H } : null });
  }
  const overall = texts.find((t) => /×.*\(/.test(t.t))?.t.split("(")[0] ?? "";
  const [ow, od] = overall.split("×").map((s) => s.trim());
  return { planTitle: "", overallWidthText: opts.overall ? ow ?? "" : "", overallDepthText: opts.overall ? od ?? "" : "", northArrowDeg: null, rooms, openings: [], stairs: [] };
}

async function run(file: string, render: number, opts: Parameters<typeof semanticsFromSvg>[1], label: string) {
  const svg = readFileSync(`public/sample-plans/${file}`, "utf8");
  const svgPpm = +(svg.match(/data-scale-ppm="(\d+)"/)?.[1] ?? 40);
  const img = await loadImage(Buffer.from(svg));
  const c = createCanvas(Math.round(img.width * render), Math.round(img.height * render));
  const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
  const dataUrl = c.toDataURL("image/png");
  const truePpm = svgPpm * render;
  const base = await parseRasterFloorPlan(dataUrl, file, 0);
  const sem = semanticsFromSvg(svg, opts);
  const { result, report } = await fusePlan({ imageDataUrl: dataUrl, fileName: file, targetLevel: 0, semantics: sem, base });
  const ppmErr = (report.pixelsPerMeter / truePpm - 1) * 100;
  console.log(`\n== ${label} [conv ${report.dimensionConvention}]: ${file} @${render}x  base ppm ${base.pixelsPerMeter.toFixed(1)} (err ${((base.pixelsPerMeter / truePpm - 1) * 100).toFixed(1)}%) -> ${report.mode}, ppm ${report.pixelsPerMeter} (err ${ppmErr.toFixed(1)}%), scale ${report.scaleSource} n=${report.scaleSamples} spread ${report.scaleSpreadPct}`);
  console.log(`   labels ${report.labelsMatched}/${report.labelsTotal}, unlabelled ${report.roomsUnlabelled}, walls ${result.floor.walls.length}, openings ${result.floor.openings.length}, furniture ${result.floor.furniture.length}`);
  for (const r of result.floor.rooms) console.log(`   - ${r.name.padEnd(28)} ${r.type.padEnd(9)} ${(r.bounds.maxX - r.bounds.minX).toFixed(2)} x ${(r.bounds.maxZ - r.bounds.minZ).toFixed(2)} m`);
  if (report.flagged.length || report.warnings.length) console.log("   check:", [...report.warnings, ...report.flagged].join(" | "));
  return { report, ppmErr, result };
}

(async () => {
  for (const f of ["01-modern-3bhk-ground-floor.svg", "02-modern-3bhk-first-floor.svg", "03-modern-3bhk-second-floor-penthouse.svg", "04-luxury-4bhk-villa-ground.svg"]) {
    const a = await run(f, 2, { dims: true, overall: true }, "room + overall dims");
    await run(f, 2, { dims: true }, "room dims only (clear assumed)");
    check(`${f} scale within 6%`, a.report.scaleSource !== "printed-room-dimensions" || Math.abs(a.ppmErr) < 6, `${a.ppmErr.toFixed(1)}%`);
    check(`${f} most labels placed`, a.report.mode !== "fused" || a.report.labelsMatched >= a.report.labelsTotal * 0.6, `${a.report.labelsMatched}/${a.report.labelsTotal}`);
  }
  const b = await run("01-modern-3bhk-ground-floor.svg", 1.5, { dims: true, jitter: 0.02 }, "jittered labels");
  check("jitter: still fused", b.report.mode === "fused");
  const c2 = await run("01-modern-3bhk-ground-floor.svg", 2, { dims: false, overall: true }, "overall dims only");
  check("overall: scale within 8%", c2.report.scaleSource === "overall-dimensions" && Math.abs(c2.ppmErr) < 8, `${c2.ppmErr.toFixed(1)}%`);
  const d = await run("01-modern-3bhk-ground-floor.svg", 2, { dims: false }, "no dims");
  check("no dims: assumed + warning", d.report.scaleSource === "assumed" && d.report.warnings.length > 0);
  console.log(`\n${fails === 0 ? "ALL PASS" : fails + " FAILED"}`);
  process.exit(fails ? 1 : 0);
})();
