/**
 * What the vision model is asked for: MEANING, not geometry.
 *
 * Coordinates are rough points normalized to the whole image (0..1, origin at
 * the top-left of the image). Exact walls come from the raster parser; this
 * data names rooms, reads printed dimensions and marks symbols.
 */
import { z } from "zod/v4";
import { RoomType } from "@/types/building";

export const AI_ROOM_TYPES = [
  "living",
  "bedroom",
  "kitchen",
  "bathroom",
  "dining",
  "balcony",
  "utility",
  "parking",
  "hallway",
  "porch",
  "terrace",
] as const satisfies readonly RoomType[];

export const AI_OPENING_KINDS = ["main_door", "door", "sliding_door", "window"] as const;

const unit = z.number().min(0).max(1);

/** Schema sent to the model (JSON Schema) to guide its output. */
const guideSchema = z.object({
  planTitle: z.string().describe("Title printed on the drawing, e.g. 'Ground Floor Plan', or empty"),
  overallWidthText: z.string().describe("Printed overall width dimension, verbatim, e.g. 40'-0\". Empty if none"),
  overallDepthText: z.string().describe("Printed overall depth dimension, verbatim. Empty if none"),
  northArrowDeg: z
    .number()
    .nullable()
    .describe("If a north arrow is drawn: degrees clockwise from image-up to the arrow. Otherwise null"),
  rooms: z
    .array(
      z.object({
        name: z.string().describe("Room label exactly as printed, e.g. 'Master Bed'"),
        type: z.enum(AI_ROOM_TYPES),
        labelX: unit.describe("Label centre, fraction of image width"),
        labelY: unit.describe("Label centre, fraction of image height"),
        dimensionText: z.string().describe("Room size printed next to the label, verbatim, e.g. 14'0\" x 12'0\". Empty if none"),
        box: z
          .object({ x: unit, y: unit, w: unit, h: unit })
          .describe("Rough room rectangle as fractions of the image"),
      })
    )
    .max(30),
  openings: z
    .array(z.object({ kind: z.enum(AI_OPENING_KINDS), x: unit, y: unit }))
    .max(60)
    .describe("Door and window symbols, centre point as fractions of the image"),
  stairs: z.array(z.object({ x: unit, y: unit })).max(4),
});

const rawGuideSchema = z.toJSONSchema(guideSchema) as Record<string, unknown>;
const { $schema: _unusedSchema, ...cleanGuideSchema } = rawGuideSchema;
void _unusedSchema;
export const PLAN_SEMANTICS_JSON_SCHEMA: Record<string, unknown> = cleanGuideSchema;

// ---- Lenient validation: models drift, so normalize, coerce, clamp and drop bad items ----

const finiteNum = (v: unknown): number | null => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") {
    const n = Number(v.trim());
    return v.trim() !== "" && Number.isFinite(n) ? n : null;
  }
  return null;
};

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.5);
const str = (max: number) =>
  z.preprocess((v) => (v == null ? "" : String(v)), z.string()).transform((s) => s.trim().slice(0, max));

type RawBox = { x: number; y: number; w: number; h: number };

function extractRawBox(raw: unknown): RawBox | null {
  if (!raw) return null;
  if (Array.isArray(raw) && raw.length === 4) {
    const nums = raw.map(finiteNum);
    if (nums.every((n): n is number => n !== null)) {
      const [x1, y1, x2, y2] = nums;
      const w = x2 - x1;
      const h = y2 - y1;
      if (w > 0 && h > 0) return { x: x1, y: y1, w, h };
      if (x2 > 0 && y2 > 0) return { x: x1, y: y1, w: x2, h: y2 };
    }
    return null;
  }
  if (typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const x = finiteNum(o.x);
  const y = finiteNum(o.y);
  const w = finiteNum(o.w ?? o.width);
  const h = finiteNum(o.h ?? o.height);
  if (x !== null && y !== null && w !== null && h !== null && w > 0 && h > 0) {
    return { x, y, w, h };
  }
  const left = finiteNum(o.left);
  const top = finiteNum(o.top);
  if (left !== null && top !== null && w !== null && h !== null && w > 0 && h > 0) {
    return { x: left, y: top, w, h };
  }
  const x1 = finiteNum(o.x1 ?? o.xmin ?? o.x_min);
  const y1 = finiteNum(o.y1 ?? o.ymin ?? o.y_min);
  const x2 = finiteNum(o.x2 ?? o.xmax ?? o.x_max);
  const y2 = finiteNum(o.y2 ?? o.ymax ?? o.y_max);
  if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
    const minX = Math.min(x1, x2);
    const minY = Math.min(y1, y2);
    const bw = Math.abs(x2 - x1);
    const bh = Math.abs(y2 - y1);
    if (bw > 0 && bh > 0) return { x: minX, y: minY, w: bw, h: bh };
  }
  return null;
}

const lenientSchema = z.object({
  planTitle: str(80).optional().default(""),
  overallWidthText: str(40).optional().default(""),
  overallDepthText: str(40).optional().default(""),
  northArrowDeg: z.coerce.number().nullable().optional().catch(null),
  rooms: z.array(z.unknown()).catch([]),
  openings: z.array(z.unknown()).catch([]),
  stairs: z.array(z.unknown()).catch([]),
});

export interface PlanSemantics {
  planTitle: string;
  overallWidthText: string;
  overallDepthText: string;
  northArrowDeg: number | null;
  rooms: {
    name: string;
    type: string;
    labelX: number;
    labelY: number;
    dimensionText: string;
    box: { x: number; y: number; w: number; h: number } | null;
  }[];
  openings: { kind: (typeof AI_OPENING_KINDS)[number]; x: number; y: number }[];
  stairs: { x: number; y: number }[];
}

function detectCoordScale(
  xs: number[],
  ys: number[],
  imageDims?: { width: number; height: number }
): { scaleX: number; scaleY: number } {
  const maxX = xs.length ? Math.max(...xs) : 0;
  const maxY = ys.length ? Math.max(...ys) : 0;
  const maxVal = Math.max(maxX, maxY);

  // Already normalized 0..1 (tolerate an isolated slightly out-of-range value like 1.4).
  if (maxVal <= 2.0) return { scaleX: 1, scaleY: 1 };

  const maxImg = imageDims && imageDims.width > 0 && imageDims.height > 0 ? Math.max(imageDims.width, imageDims.height) : 0;

  // Percentage coordinates (0..100).
  if (maxVal <= 100.5 && (!maxImg || maxImg > 250)) {
    return { scaleX: 100, scaleY: 100 };
  }

  if (imageDims && imageDims.width > 0 && imageDims.height > 0) {
    const looksLike1000 =
      maxVal <= 1005 &&
      (maxX > imageDims.width * 1.02 ||
        maxY > imageDims.height * 1.02 ||
        (maxImg > 1050 && maxVal > 600 && maxVal / maxImg < 0.72));
    if (looksLike1000) return { scaleX: 1000, scaleY: 1000 };
    if (maxX <= imageDims.width * 1.05 && maxY <= imageDims.height * 1.05) {
      return { scaleX: imageDims.width, scaleY: imageDims.height };
    }
    return maxVal <= 1005
      ? { scaleX: 1000, scaleY: 1000 }
      : { scaleX: Math.max(1, maxX), scaleY: Math.max(1, maxY) };
  }

  return maxVal <= 1005
    ? { scaleX: 1000, scaleY: 1000 }
    : { scaleX: Math.max(1, maxX), scaleY: Math.max(1, maxY) };
}

export function validatePlanSemantics(
  raw: unknown,
  imageDims?: { width: number; height: number }
): { ok: true; data: PlanSemantics } | { ok: false; error: string } {
  const top = lenientSchema.safeParse(raw);
  if (!top.success) {
    return { ok: false, error: z.prettifyError(top.error) };
  }

  const parsedRooms: {
    name: string;
    type: string;
    labelX: number;
    labelY: number;
    dimensionText: string;
    box: RawBox | null;
  }[] = [];

  for (const item of top.data.rooms) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const name = (o.name == null ? "" : String(o.name)).trim().slice(0, 60);
    if (!name) continue;
    const type = (o.type == null ? "" : String(o.type)).trim().slice(0, 30);
    const labelX = finiteNum(o.labelX ?? o.x);
    const labelY = finiteNum(o.labelY ?? o.y);
    if (labelX === null || labelY === null) continue;
    const dimensionText = (o.dimensionText == null ? "" : String(o.dimensionText)).trim().slice(0, 60);
    const box = extractRawBox(o.box);
    parsedRooms.push({ name, type, labelX, labelY, dimensionText, box });
  }

  if (parsedRooms.length === 0) {
    return { ok: false, error: "rooms: no readable room labels were returned" };
  }

  const parsedOpenings: { kind: (typeof AI_OPENING_KINDS)[number]; x: number; y: number }[] = [];
  for (const item of top.data.openings) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const x = finiteNum(o.x);
    const y = finiteNum(o.y);
    if (x === null || y === null) continue;
    const kindRaw = typeof o.kind === "string" ? o.kind.trim() : "door";
    const kind = (AI_OPENING_KINDS as readonly string[]).includes(kindRaw)
      ? (kindRaw as (typeof AI_OPENING_KINDS)[number])
      : "door";
    parsedOpenings.push({ kind, x, y });
  }

  const parsedStairs: { x: number; y: number }[] = [];
  for (const item of top.data.stairs) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const x = finiteNum(o.x);
    const y = finiteNum(o.y);
    if (x === null || y === null) continue;
    parsedStairs.push({ x, y });
  }

  // Gather raw coordinates before clamping so pixel / 0..1000 / 0..100 scales can be normalized.
  const xs: number[] = [];
  const ys: number[] = [];
  for (const r of parsedRooms) {
    xs.push(r.labelX);
    ys.push(r.labelY);
    if (r.box) {
      xs.push(r.box.x, r.box.x + r.box.w);
      ys.push(r.box.y, r.box.y + r.box.h);
    }
  }
  for (const op of parsedOpenings) {
    xs.push(op.x);
    ys.push(op.y);
  }
  for (const st of parsedStairs) {
    xs.push(st.x);
    ys.push(st.y);
  }

  const { scaleX, scaleY } = detectCoordScale(xs, ys, imageDims);

  const rooms = parsedRooms.slice(0, 30).map((r) => ({
    name: r.name,
    type: r.type,
    labelX: clamp01(r.labelX / scaleX),
    labelY: clamp01(r.labelY / scaleY),
    dimensionText: r.dimensionText,
    box: r.box
      ? {
          x: clamp01(r.box.x / scaleX),
          y: clamp01(r.box.y / scaleY),
          w: clamp01(r.box.w / scaleX),
          h: clamp01(r.box.h / scaleY),
        }
      : null,
  }));

  const openings = parsedOpenings.slice(0, 60).map((op) => ({
    kind: op.kind,
    x: clamp01(op.x / scaleX),
    y: clamp01(op.y / scaleY),
  }));

  const stairs = parsedStairs.slice(0, 4).map((st) => ({
    x: clamp01(st.x / scaleX),
    y: clamp01(st.y / scaleY),
  }));

  const nd = top.data.northArrowDeg;
  return {
    ok: true,
    data: {
      planTitle: top.data.planTitle ?? "",
      overallWidthText: top.data.overallWidthText ?? "",
      overallDepthText: top.data.overallDepthText ?? "",
      northArrowDeg: typeof nd === "number" && Number.isFinite(nd) ? ((nd % 360) + 360) % 360 : null,
      rooms,
      openings,
      stairs,
    },
  };
}

export const PLAN_SEMANTICS_SYSTEM = `You read 2D residential floor plan drawings (architectural CAD exports, scanned blueprints, photos and hand sketches). You report what is written and drawn. You never invent rooms, labels or dimensions that are not visible.`;

export const PLAN_SEMANTICS_PROMPT = `Read this floor plan and return JSON only.

Coordinates: every x, y, w, h MUST be a decimal fraction from 0.0 to 1.0 of the WHOLE IMAGE (for example, the centre of the image is x: 0.50, y: 0.50). x = 0.0 is the left edge, x = 1.0 is the right edge; y = 0.0 is the top edge, y = 1.0 is the bottom edge. Do NOT return pixel coordinates or 0..1000 integers.

Report:
1. rooms: include ALL labelled rooms and zones — do NOT skip small toilets, WCs, C.R., baths, closets, foyers, pooja rooms, utility areas, porches, sit-outs, balconies, or parking. "name" is the label text as printed. "type" is the closest of: living, bedroom, kitchen, bathroom, dining, balcony, utility, parking, hallway, porch, terrace (toilet/WC/bath/C.R. = bathroom, foyer/passage/stair hall = hallway, car park/garage = parking, sit-out/verandah = porch, store/laundry/closet/pooja = utility). labelX/labelY = centre of the label text. dimensionText = the size printed with that room, copied verbatim (including imperial like 12'0" x 10'6", metric like 3.6 x 3.0, cm/mm like 350 x 500 or 3600 x 3000, or area-only like 103 SQ. FT). Leave it empty if no size is printed; do not estimate. box = tight rectangle (x, y = top-left corner, w, h = width and height) hugging the interior walls of that room. Exclude exterior gardens, lawns, and setbacks unless labelled as porch, terrace, or parking.
2. overallWidthText / overallDepthText: overall building dimensions printed on the outer dimension lines, copied verbatim, or empty.
3. openings: centre of each door symbol (arc or gap with a leaf) and window symbol (thin parallel lines in an outer wall). Use main_door for the main entrance, sliding_door for sliding doors.
4. stairs: centre of each staircase symbol.
5. northArrowDeg: only if a north arrow is drawn (degrees clockwise from image-up), else null.
6. planTitle: the drawing title if printed, else empty.`;
