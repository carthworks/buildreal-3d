/** Renders the drawing set pages for the sample villa to PNG (node canvas). Run: npx tsx tests/drawings.test.ts */
import { mkdirSync, writeFileSync } from "node:fs";
import { createCanvas, Image as NImage } from "@napi-rs/canvas";
(globalThis as any).Image = NImage;
(globalThis as any).document = { createElement: (t: string) => { if (t !== "canvas") throw new Error(t); return createCanvas(300, 150); } };
import { createDefaultVillaProject } from "@/data/sampleProjects";
import { DEFAULT_BRAND_SETTINGS } from "@/types/settings";
import { buildDrawingSetPages } from "@/lib/drawings/drawingSet";

mkdirSync(".tmp-tests", { recursive: true });
const t0 = Date.now();
const pages = buildDrawingSetPages(createDefaultVillaProject(), DEFAULT_BRAND_SETTINGS);
console.log(`built ${pages.length} pages in ${Date.now() - t0} ms`);
pages.forEach((c, i) => writeFileSync(`.tmp-tests/sheet-${i + 1}.png`, (c as any).toBuffer("image/png")));
