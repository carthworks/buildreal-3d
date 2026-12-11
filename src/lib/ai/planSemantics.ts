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

export const PLAN_SEMANTICS_JSON_SCHEMA = z.toJSONSchema(guideSchema) as Record<string, unknown>;

// ---- Lenient validation: models drift, so coerce, clamp and drop bad items ----

const num01 = z.coerce.number().transform((v) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.5));
const str = (max: number) =>
  z.preprocess((v) => (v == null ? "" : String(v)), z.string()).transform((s) => s.trim().slice(0, max));

const lenientRoom = z.object({
  name: str(60),
  type: str(30),
  labelX: num01,
  labelY: num01,
  dimensionText: str(60).optional().default(""),
  box: z
    .object({ x: num01, y: num01, w: num01, h: num01 })
    .nullable()
    .optional()
    .catch(null),
});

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

const lenientOpening = z.object({
  kind: z.enum(AI_OPENING_KINDS).catch("door"),
  x: num01,
  y: num01,
});
const lenientPoint = z.object({ x: num01, y: num01 });

export function validatePlanSemantics(
  raw: unknown
): { ok: true; data: PlanSemantics } | { ok: false; error: string } {
  const top = lenientSchema.safeParse(raw);
  if (!top.success) {
    return { ok: false, error: z.prettifyError(top.error) };
  }
  const rooms = top.data.rooms
    .map((r) => lenientRoom.safeParse(r))
    .filter((r) => r.success && r.data.name.length > 0)
    .map((r) => (r as { data: z.infer<typeof lenientRoom> }).data)
    .slice(0, 30)
    .map((r) => ({ ...r, dimensionText: r.dimensionText ?? "", box: r.box ?? null }));

  if (rooms.length === 0) {
    return { ok: false, error: "rooms: no readable room labels were returned" };
  }

  const openings = top.data.openings
    .map((o) => lenientOpening.safeParse(o))
    .filter((o) => o.success)
    .map((o) => (o as { data: z.infer<typeof lenientOpening> }).data)
    .slice(0, 60);
  const stairs = top.data.stairs
    .map((s) => lenientPoint.safeParse(s))
    .filter((s) => s.success)
    .map((s) => (s as { data: { x: number; y: number } }).data)
    .slice(0, 4);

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

Coordinates: every x and y is a fraction of the WHOLE IMAGE. x = 0 is the left edge, x = 1 the right edge; y = 0 is the top edge, y = 1 the bottom edge.

Report:
1. rooms: one entry per labelled room or zone. "name" is the label text as printed. "type" is the closest of: living, bedroom, kitchen, bathroom, dining, balcony, utility, parking, hallway, porch, terrace (toilet/WC/bath = bathroom, foyer/passage/stair hall = hallway, car park/garage = parking, sit-out/verandah = porch, store/laundry/pooja = utility). labelX/labelY = centre of the label text. dimensionText = the size printed with that room, copied exactly (for example 12'0" x 10'6" or 3.6 x 3.0). Leave it empty if no size is printed; do not estimate. box = rough rectangle of the room.
2. overallWidthText / overallDepthText: overall building dimensions printed on the outer dimension lines, copied exactly, or empty.
3. openings: centre of each door symbol (arc or gap with a leaf) and window symbol (thin parallel lines in an outer wall). Use main_door for the main entrance, sliding_door for sliding doors.
4. stairs: centre of each staircase symbol.
5. northArrowDeg: only if a north arrow is drawn, else null.
6. planTitle: the drawing title if printed, else empty.`;
