/**
 * Fusion and parsing tests on the bundled sample plans.
 * Run: npm run test:fusion   (needs @napi-rs/canvas, installed with pdfjs-dist)
 *
 * The SVG samples are rendered to PNG; their <text> labels stand in for what a
 * vision model would read, so this tests the deterministic half (matching,
 * scale, fallbacks) without a model. Real-model accuracy needs real scans.
 */
import { existsSync, readFileSync } from "node:fs";
import { createCanvas, loadImage, Image as NImage } from "@napi-rs/canvas";
// ---- minimal browser shims for the raster parser ----
(globalThis as any).Image = NImage;
(globalThis as any).document = { createElement: (t: string) => { if (t !== "canvas") throw new Error(t); return createCanvas(300, 150); } };

import { parseAreaSqM, parseDimensionPair, parseSingleLength } from "@/lib/ai/dimensions";
import { validatePlanSemantics, PlanSemantics, PLAN_SEMANTICS_JSON_SCHEMA } from "@/lib/ai/planSemantics";
import { extractSemanticsFromPdfText, formatPdfTextHints } from "@/lib/ai/pdfTextSemantics";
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
  [`(16'-0" x 14'-0")`, [ft(16), ft(14)]],
  [`350 x 500`, [3.5, 5.0]],
  [`275 x 170`, [2.75, 1.7]],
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
check(`single NORTH: 53'-0"`, near(parseSingleLength(`NORTH: 53'-0"`) ?? 0, ft(53), 0.01));
check(`single 9.00 MTS.`, near(parseSingleLength(`9.00 MTS.`) ?? 0, 9.0, 0.01));
check(`area 103 SQ. FT`, near(parseAreaSqM(`103 SQ. FT`) ?? 0, 103 * 0.09290304, 0.05));
check(`area 14.5 m²`, near(parseAreaSqM(`14.5 m²`) ?? 0, 14.5, 0.01));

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
check("json schema strips $schema", !("$schema" in PLAN_SEMANTICS_JSON_SCHEMA));

// Coordinate auto-normalization & alternate box formats
const pct = validatePlanSemantics({
  rooms: [{ name: "Living", type: "living", labelX: 25, labelY: 50, dimensionText: "14' x 12'", box: [10, 20, 40, 80] }],
  openings: [{ kind: "main_door", x: 25, y: 80 }],
});
check("validate 0..100% + [x1,y1,x2,y2] box", pct.ok && near(pct.data.rooms[0].labelX, 0.25, 0.01) && near(pct.data.rooms[0].box?.w ?? 0, 0.3, 0.01) && near(pct.data.openings[0].y, 0.8, 0.01));

const grid1000 = validatePlanSemantics({
  rooms: [{ name: "Kitchen", type: "kitchen", labelX: 750, labelY: 250, box: { x1: 600, y1: 100, x2: 900, y2: 400 } }],
}, { width: 1600, height: 1200 });
check("validate 0..1000 + {x1,y1,x2,y2} box", grid1000.ok && near(grid1000.data.rooms[0].labelX, 0.75, 0.01) && near(grid1000.data.rooms[0].box?.h ?? 0, 0.3, 0.01));

const pxCoords = validatePlanSemantics({
  rooms: [{ name: "Bedroom", type: "bedroom", labelX: 1200, labelY: 600, box: { x: 800, y: 200, w: 600, h: 500 } }],
}, { width: 1600, height: 1200 });
check("validate pixel coords with imageDims", pxCoords.ok && near(pxCoords.data.rooms[0].labelX, 0.75, 0.01) && near(pxCoords.data.rooms[0].labelY, 0.5, 0.01) && near(pxCoords.data.rooms[0].box?.w ?? 0, 0.375, 0.01));

// Embedded PDF text extraction & prompt hint formatting
const pdfItems = [
  { text: "GROUND FLOOR PLAN", nx: 0.5, ny: 0.06 },
  { text: "LIVING ROOM", nx: 0.3, ny: 0.35 },
  { text: "16'-0\" x 14'-0\"", nx: 0.3, ny: 0.39 },
  { text: "KITCHEN", nx: 0.7, ny: 0.35 },
  { text: "10'-0\" x 12'-0\"", nx: 0.7, ny: 0.39 },
  { text: "BEDROOM", nx: 0.3, ny: 0.7 },
  { text: "103 SQ. FT", nx: 0.3, ny: 0.74 },
  { text: "NORTH: 40'-0\"", nx: 0.5, ny: 0.12 },
];
const pdfSem = extractSemanticsFromPdfText(pdfItems);
check(
  "extractSemanticsFromPdfText pairs rooms + dims",
  !!pdfSem &&
    pdfSem.rooms.length === 3 &&
    pdfSem.rooms[0].dimensionText.includes("16'-0\"") &&
    pdfSem.rooms[2].dimensionText.includes("103 SQ. FT") &&
    pdfSem.overallWidthText.includes("40'-0\""),
  JSON.stringify(pdfSem?.rooms.map((r) => [r.name, r.dimensionText]))
);
check("formatPdfTextHints non-empty", formatPdfTextHints(pdfItems).includes("LIVING ROOM"));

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

  // ai-layout scale calibration from AI boxes + opening snapping
  const synthBase = await parseRasterFloorPlan(
    createCanvas(800, 600).toDataURL("image/png"),
    "blank.png",
    0
  );
  const aiBoxSem: PlanSemantics = {
    planTitle: "Test AI Layout",
    overallWidthText: "",
    overallDepthText: "",
    northArrowDeg: null,
    rooms: [
      { name: "Living Room", type: "living", labelX: 0.3, labelY: 0.5, dimensionText: "16' x 12'", box: { x: 0.1, y: 0.2, w: 0.4, h: 0.6 } },
      { name: "Bedroom", type: "bedroom", labelX: 0.7, labelY: 0.5, dimensionText: "12' x 12'", box: { x: 0.5, y: 0.2, w: 0.3, h: 0.6 } },
    ],
    openings: [
      { kind: "main_door", x: 0.3, y: 0.8 },
      { kind: "window", x: 0.1, y: 0.5 },
      { kind: "door", x: 0.5, y: 0.5 },
    ],
    stairs: [],
  };
  const aiLayoutRes = await fusePlan({ imageDataUrl: synthBase.imageDataUrl!, fileName: "blank.png", targetLevel: 0, semantics: aiBoxSem, base: synthBase });
  check(
    "ai-layout calibrates scale + snaps openings",
    aiLayoutRes.report.mode === "ai-layout" &&
      aiLayoutRes.report.scaleSource === "printed-room-dimensions" &&
      aiLayoutRes.report.openingsFromAi >= 2,
    JSON.stringify({ mode: aiLayoutRes.report.mode, scale: aiLayoutRes.report.scaleSource, openingsFromAi: aiLayoutRes.report.openingsFromAi, ppm: aiLayoutRes.report.pixelsPerMeter })
  );

  // Real incoming floor plan regression check (when icoming-plans/ is present locally)
  for (const name of ["2D-Floor-plan_900-1024x768.webp", "2ndfloor-01.jpg", "two car01.jpeg"]) {
    const path = `icoming-plans/${name}`;
    if (!existsSync(path)) continue;
    const img = await loadImage(readFileSync(path));
    const c = createCanvas(img.width, img.height);
    c.getContext("2d").drawImage(img, 0, 0);
    const parsed = await parseRasterFloorPlan(c.toDataURL("image/png"), name, 0);
    check(`real plan ${name} detects >= 3 rooms`, parsed.floor.rooms.length >= 3, `rooms=${parsed.floor.rooms.length} walls=${parsed.floor.walls.length}`);
  }

  console.log(`\n${fails === 0 ? "ALL PASS" : fails + " FAILED"}`);
  process.exit(fails ? 1 : 0);
})();
