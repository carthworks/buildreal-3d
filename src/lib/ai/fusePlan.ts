/**
 * Fuses AI-read plan semantics with raster-detected geometry.
 *
 * Division of labour:
 *  - geometry (walls, room regions) comes from the raster parser;
 *  - names, types, printed sizes and symbol positions come from the model;
 *  - this file does the arithmetic: label -> region matching, drawing scale
 *    from printed dimensions, snapping symbols onto walls.
 *
 * It never throws for bad AI data: anything it cannot use is skipped and
 * reported, and the caller keeps the raster result.
 */
import { FloorData, OpeningElement, RoomElement, RoomType, StaircaseElement, WallElement } from "@/types/building";
import { autoFurnishFloor, computeFloorBounds } from "@/lib/autoFurnish";
import {
  ParsedFloorPlanResult,
  defaultMaterialForRoom,
  parseRasterFloorPlan,
} from "@/lib/floorPlanParser";
import { PlanSemantics, AI_ROOM_TYPES } from "@/lib/ai/planSemantics";
import { parseDimensionPair, parseSingleLength } from "@/lib/ai/dimensions";
import {
  EXT_WALL_T,
  OpeningKind,
  RoomRect,
  makeOpening,
  makeStaircase,
  synthesizeFloorFromRects,
} from "@/lib/planSynthesis";

export type FusionMode = "fused" | "ai-layout" | "raster-only";
export type ScaleSource = "printed-room-dimensions" | "overall-dimensions" | "assumed";

export interface FusionReport {
  mode: FusionMode;
  labelsTotal: number;
  labelsMatched: number;
  roomsUnlabelled: number;
  scaleSource: ScaleSource;
  scaleSamples: number;
  /** Median absolute deviation of the scale samples, % of the median. */
  scaleSpreadPct: number | null;
  /** How much the AI changed the assumed scale, %. */
  scaleChangePct: number;
  pixelsPerMeter: number;
  openingsFromAi: number;
  stairsFromAi: number;
  northArrowDeg: number | null;
  /** How printed room sizes were read: clear internal or wall centre-line. */
  dimensionConvention: "clear" | "centre-line" | null;
  /** Rooms the user should check. */
  flagged: string[];
  warnings: string[];
}

interface Transform {
  originPxX: number;
  originPxY: number;
  pixelsPerMeter: number;
  gridCellPx: number;
}

const r2 = (v: number) => Number(v.toFixed(2));

// ---------------------------------------------------------------------------

export async function fusePlan(params: {
  imageDataUrl: string;
  fileName: string;
  targetLevel: number;
  semantics: PlanSemantics;
  base: ParsedFloorPlanResult;
}): Promise<{ result: ParsedFloorPlanResult; report: FusionReport }> {
  const { imageDataUrl, fileName, targetLevel, semantics } = params;
  let base = params.base;
  const warnings: string[] = [];
  const flagged: string[] = [];

  if (!base.imageToMeters) {
    return { result: base, report: emptyReport(base, semantics, ["No image transform; kept the built-in result."]) };
  }

  const W = base.imageWidth;
  const H = base.imageHeight;

  // 1. Match labels at the assumed scale and estimate the true scale.
  let matches = matchLabels(base.floor.rooms, semantics, base.imageToMeters, W, H);
  const scale = estimateScale(base.floor, semantics, matches, base.imageToMeters);
  let scaleChangePct = 0;

  if (scale.factor !== null) {
    if (scale.factor < 0.2 || scale.factor > 5) {
      warnings.push("Printed dimensions imply an implausible scale; kept the assumed scale.");
      scale.source = "assumed";
    } else if (Math.abs(scale.factor - 1) > 0.03) {
      // 2. Re-run the raster parser at the calibrated scale so room
      //    classification thresholds and wall lengths are in real metres.
      const newPpm = base.pixelsPerMeter / scale.factor;
      scaleChangePct = (scale.factor - 1) * 100;
      base = await parseRasterFloorPlan(imageDataUrl, fileName, targetLevel, newPpm);
      matches = matchLabels(base.floor.rooms, semantics, base.imageToMeters!, W, H);
    }
  }
  for (const name of scale.outliers) {
    flagged.push(`${name}: printed size disagrees with the drawn size`);
  }
  if (scale.source === "assumed") {
    warnings.push("No readable dimensions: the drawing scale is a guess. Calibrate it in the 2D editor.");
  }

  const tf = base.imageToMeters!;
  const toM = (nx: number, ny: number): [number, number] => [
    (nx * W - tf.originPxX) / tf.pixelsPerMeter,
    (ny * H - tf.originPxY) / tf.pixelsPerMeter,
  ];

  const labelsTotal = semantics.rooms.length;
  const labelsMatched = matches.byLabel.filter((r) => r !== null).length;
  const rasterRooms = base.floor.rooms.length;

  // 3. Decide: fuse onto raster geometry, or build from AI boxes.
  const boxed = semantics.rooms.filter((r) => r.box && r.box.w > 0.02 && r.box.h > 0.02);
  const poorMatch = labelsTotal >= 3 && labelsMatched / labelsTotal < 0.4;
  if ((poorMatch || rasterRooms < 2) && boxed.length >= Math.max(2, labelsTotal * 0.6)) {
    const rects: RoomRect[] = boxed.map((r) => {
      const [x1, z1] = toM(r.box!.x, r.box!.y);
      const [x2, z2] = toM(r.box!.x + r.box!.w, r.box!.y + r.box!.h);
      return {
        name: r.name,
        type: resolveRoomType(r.type, r.name),
        minX: Math.min(x1, x2),
        maxX: Math.max(x1, x2),
        minZ: Math.min(z1, z2),
        maxZ: Math.max(z1, z2),
      };
    });
    const floor = synthesizeFloorFromRects({
      level: targetLevel,
      title: semantics.planTitle,
      rects,
      stairPoints: semantics.stairs.map((s) => toM(s.x, s.y)),
    });
    floor.calibration = base.floor.calibration
      ? { ...base.floor.calibration, pixelsPerMeter: tf.pixelsPerMeter }
      : undefined;
    warnings.push(
      "Walls could not be separated into rooms, so rooms were built from the AI's rough boxes. Check walls in the 2D editor."
    );
    const report: FusionReport = {
      mode: "ai-layout",
      labelsTotal,
      labelsMatched: rects.length,
      roomsUnlabelled: 0,
      scaleSource: scale.source,
      scaleSamples: scale.samples,
      scaleSpreadPct: scale.spreadPct,
      dimensionConvention: scale.convention ?? null,
      scaleChangePct: r2(scaleChangePct),
      pixelsPerMeter: r2(tf.pixelsPerMeter),
      openingsFromAi: 0,
      stairsFromAi: floor.staircases.length,
      northArrowDeg: semantics.northArrowDeg,
      flagged: rects.map((r) => `${r.name}: position estimated by AI`),
      warnings,
    };
    return {
      result: { ...base, floor, summary: summarize(fileName, report, floor) },
      report,
    };
  }

  // 4. Fused: rename and retype raster rooms from their labels.
  const fid = base.floor.id;
  let unlabelled = 0;
  const rooms: RoomElement[] = base.floor.rooms.map((room) => {
    const idxs = matches.byRoom.get(room.id) ?? [];
    if (idxs.length === 0) {
      unlabelled++;
      flagged.push(`${room.name}: no label found, type guessed from size`);
      return room;
    }
    const labels = idxs.map((i) => semantics.rooms[i]);
    const type = resolveRoomType(labels[0].type, labels[0].name);
    const mat = defaultMaterialForRoom(type);
    const open = type === "parking" || type === "balcony" || type === "terrace";
    return {
      ...room,
      name: labels.map((l) => l.name).join(" / ").slice(0, 60),
      type,
      floorMaterial: mat.mat,
      floorColor: mat.color,
      hasFalseCeiling: !open,
      hasCeilingLight: !open,
    };
  });

  for (const i of matches.unmatchedLabels) {
    flagged.push(`"${semantics.rooms[i].name}": label is outside any detected room`);
  }

  // 5. Openings: snap AI symbols onto walls; replace synthesized ones only if enough were found.
  const snapped = snapOpenings(fid, base.floor.walls, semantics, toM);
  let openings: OpeningElement[] = base.floor.openings;
  if (snapped.length >= 2) {
    openings = ensureMainDoor(snapped, base.floor);
  } else if (semantics.openings.length > 0) {
    warnings.push("Too few door/window symbols could be placed on walls; kept the default openings.");
  }

  // 6. Stairs from AI points, else keep whatever the raster result had.
  const staircases: StaircaseElement[] = [];
  for (const s of semantics.stairs.slice(0, 2)) {
    const p = toM(s.x, s.y);
    const host = rooms.find((rm) => contains(rm.bounds, p, 0.1));
    if (host) staircases.push(makeStaircase(fid, host.bounds, p));
  }

  const floor: FloorData = autoFurnishFloor({
    ...base.floor,
    name: semantics.planTitle?.trim() ? semantics.planTitle.trim().slice(0, 60) : base.floor.name,
    rooms,
    openings,
    staircases: staircases.length > 0 ? staircases : base.floor.staircases,
  });

  const report: FusionReport = {
    mode: "fused",
    labelsTotal,
    labelsMatched,
    roomsUnlabelled: unlabelled,
    scaleSource: scale.source,
    scaleSamples: scale.samples,
    scaleSpreadPct: scale.spreadPct,
    dimensionConvention: scale.convention ?? null,
    scaleChangePct: r2(scaleChangePct),
    pixelsPerMeter: r2(tf.pixelsPerMeter),
    openingsFromAi: snapped.length >= 2 ? snapped.length : 0,
    stairsFromAi: staircases.length,
    northArrowDeg: semantics.northArrowDeg,
    flagged,
    warnings,
  };

  return { result: { ...base, floor, summary: summarize(fileName, report, floor) }, report };
}

// ---------------------------------------------------------------------------
// Label matching

interface Matches {
  /** label index -> room id (or null) */
  byLabel: (string | null)[];
  /** room id -> label indices */
  byRoom: Map<string, number[]>;
  unmatchedLabels: number[];
}

export function matchLabels(
  rooms: RoomElement[],
  semantics: PlanSemantics,
  tf: Transform,
  W: number,
  H: number
): Matches {
  const byLabel: (string | null)[] = [];
  const byRoom = new Map<string, number[]>();
  const unmatchedLabels: number[] = [];

  semantics.rooms.forEach((label, i) => {
    const p: [number, number] = [
      (label.labelX * W - tf.originPxX) / tf.pixelsPerMeter,
      (label.labelY * H - tf.originPxY) / tf.pixelsPerMeter,
    ];
    // Smallest room containing the label point (labels sit inside their room).
    let best: RoomElement | null = null;
    let bestArea = Infinity;
    for (const room of rooms) {
      if (!contains(room.bounds, p, 0.15)) continue;
      const area = (room.bounds.maxX - room.bounds.minX) * (room.bounds.maxZ - room.bounds.minZ);
      if (area < bestArea) {
        best = room;
        bestArea = area;
      }
    }
    byLabel.push(best?.id ?? null);
    if (best) {
      const list = byRoom.get(best.id) ?? [];
      list.push(i);
      byRoom.set(best.id, list);
    } else {
      unmatchedLabels.push(i);
    }
  });

  return { byLabel, byRoom, unmatchedLabels };
}

// ---------------------------------------------------------------------------
// Scale estimation

interface ScaleEstimate {
  /** true metres = measured metres × factor; null when nothing usable was printed */
  factor: number | null;
  source: ScaleSource;
  samples: number;
  spreadPct: number | null;
  outliers: string[];
  /** How printed room sizes were interpreted. */
  convention?: "clear" | "centre-line";
}

export function estimateScale(
  floor: FloorData,
  semantics: PlanSemantics,
  matches: Matches,
  tf: Transform
): ScaleEstimate {
  // Room regions come from a coarse grid in which every wall is ~3 cells wide,
  // so a region spans from one wall's inner face to the other's. Drawings print
  // room sizes either as clear internal sizes (face to face) or wall centre to
  // centre; the second is about 4 grid cells larger. Compute both, then pick.
  const cellM = tf.gridCellPx / tf.pixelsPerMeter;
  const clear: { name: string; ratio: number }[] = [];
  const centre: { name: string; ratio: number }[] = [];

  for (const [roomId, idxs] of matches.byRoom) {
    if (idxs.length !== 1) continue; // merged regions (e.g. living/dining) are not comparable
    const label = semantics.rooms[idxs[0]];
    const printed = parseDimensionPair(label.dimensionText);
    const room = floor.rooms.find((r) => r.id === roomId);
    if (!printed || !room) continue;
    const w = room.bounds.maxX - room.bounds.minX;
    const d = room.bounds.maxZ - room.bounds.minZ;
    const rc = pairRatio(printed, [w, d]);
    const rC = pairRatio(printed, [w + 4 * cellM, d + 4 * cellM]);
    if (rc !== null) clear.push({ name: label.name, ratio: rc });
    if (rC !== null) centre.push({ name: label.name, ratio: rC });
  }

  // Overall dimensions are printed outside face to outside face (~1 wall width
  // beyond the wall centre-lines the footprint is measured on).
  const overall = overallFactor(floor, semantics, cellM);

  if (clear.length > 0 || centre.length > 0) {
    let samples = clear;
    let convention: "clear" | "centre-line" = "clear";
    if (overall !== null && centre.length > 0) {
      const mc = clear.length ? median(clear.map((s) => s.ratio)) : Infinity;
      const mC = median(centre.map((s) => s.ratio));
      if (Math.abs(mC - overall.factor) < Math.abs(mc - overall.factor)) {
        samples = centre;
        convention = "centre-line";
      }
    } else if (clear.length === 0) {
      samples = centre;
      convention = "centre-line";
    }
    const med = median(samples.map((s) => s.ratio));
    const outliers = samples.filter((s) => Math.abs(s.ratio / med - 1) > 0.2).map((s) => s.name);
    const kept = samples.filter((s) => Math.abs(s.ratio / med - 1) <= 0.2).map((s) => s.ratio);
    const factor = median(kept.length > 0 ? kept : [med]);
    const mad = median(kept.map((v) => Math.abs(v - factor)));
    return {
      factor,
      source: "printed-room-dimensions",
      samples: kept.length,
      spreadPct: kept.length > 1 ? r2((mad / factor) * 100) : null,
      outliers,
      convention,
    };
  }

  if (overall) {
    return { factor: overall.factor, source: "overall-dimensions", samples: overall.samples, spreadPct: null, outliers: [] };
  }
  return { factor: null, source: "assumed", samples: 0, spreadPct: null, outliers: [] };
}

function overallFactor(
  floor: FloorData,
  semantics: PlanSemantics,
  cellM: number
): { factor: number; samples: number } | null {
  const ow = parseSingleLength(semantics.overallWidthText);
  const od = parseSingleLength(semantics.overallDepthText);
  if (!ow && !od) return null;
  const fb = buildingFootprint(floor, cellM);
  // Footprint is measured on wall centre-lines; add one 9" external wall
  // (half on each side) to approximate outside-face to outside-face.
  const fw = fb.maxX - fb.minX + EXT_WALL_T;
  const fd = fb.maxZ - fb.minZ + EXT_WALL_T;
  let factor: number | null = null;
  if (ow && od) factor = pairRatio([ow, od], [fw, fd]);
  else if (ow) factor = ow / fw; // width is printed along the image's horizontal axis
  else if (od) factor = od / fd;
  return factor !== null && Number.isFinite(factor) ? { factor, samples: ow && od ? 2 : 1 } : null;
}

/**
 * Wall-centre-line footprint of the building, ignoring "walls" that are really
 * printed text lines or dimension lines outside the rooms (titles, frontage
 * labels). Only walls within a few grid cells of the detected rooms count.
 */
function buildingFootprint(floor: FloorData, cellM: number) {
  if (floor.rooms.length === 0) return computeFloorBounds(floor);
  const rb = {
    minX: Math.min(...floor.rooms.map((r) => r.bounds.minX)),
    maxX: Math.max(...floor.rooms.map((r) => r.bounds.maxX)),
    minZ: Math.min(...floor.rooms.map((r) => r.bounds.minZ)),
    maxZ: Math.max(...floor.rooms.map((r) => r.bounds.maxZ)),
  };
  const m = 6 * cellM;
  const inside = (p: [number, number]) =>
    p[0] >= rb.minX - m && p[0] <= rb.maxX + m && p[1] >= rb.minZ - m && p[1] <= rb.maxZ + m;
  const walls = floor.walls.filter((w) => inside(w.start) && inside(w.end));
  if (walls.length === 0) {
    const pad = 2 * cellM; // room regions stop ~2 cells short of the wall centre-line
    return { minX: rb.minX - pad, maxX: rb.maxX + pad, minZ: rb.minZ - pad, maxZ: rb.maxZ + pad };
  }
  return computeFloorBounds({ ...floor, walls, rooms: [], balconies: [] });
}

/**
 * Printed (a, b) vs measured (w, d). Orientation of the printed pair is not
 * reliable, so compare short side with short side and long with long, and
 * accept only when both sides agree within 25%.
 */
function pairRatio(printed: [number, number], measured: [number, number]): number | null {
  const [pMin, pMax] = [...printed].sort((x, y) => x - y);
  const [mMin, mMax] = [...measured].sort((x, y) => x - y);
  if (mMin < 0.3) return null;
  const a = pMin / mMin;
  const b = pMax / mMax;
  if (Math.abs(a - b) / ((a + b) / 2) > 0.25) return null;
  return (a + b) / 2;
}

function median(values: number[]): number {
  const s = [...values].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// ---------------------------------------------------------------------------
// Openings

function snapOpenings(
  fid: string,
  walls: WallElement[],
  semantics: PlanSemantics,
  toM: (nx: number, ny: number) => [number, number]
): OpeningElement[] {
  const placed: { op: OpeningElement; wall: WallElement }[] = [];

  for (const sym of semantics.openings) {
    const p = toM(sym.x, sym.y);
    let best: { wall: WallElement; dist: number; t: number; len: number } | null = null;
    for (const w of walls) {
      const dx = w.end[0] - w.start[0];
      const dz = w.end[1] - w.start[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.9) continue;
      const t = Math.max(0, Math.min(1, ((p[0] - w.start[0]) * dx + (p[1] - w.start[1]) * dz) / (len * len)));
      const cx = w.start[0] + t * dx;
      const cz = w.start[1] + t * dz;
      const dist = Math.hypot(p[0] - cx, p[1] - cz);
      if (!best || dist < best.dist) best = { wall: w, dist, t, len };
    }
    if (!best || best.dist > 0.75) continue;
    // A window on an internal wall is almost certainly a misread.
    if (sym.kind === "window" && !best.wall.isExternal) continue;

    const kind: OpeningKind = sym.kind;
    const op = makeOpening(fid, best.wall.id, kind, best.t * best.len, best.len);
    if (op.width > best.len - 0.2) continue;

    const clash = placed.some(
      (q) => q.wall.id === best!.wall.id && Math.abs(q.op.offset - op.offset) < (q.op.width + op.width) / 2 + 0.1
    );
    if (!clash) placed.push({ op, wall: best.wall });
  }

  return placed.map((p) => p.op);
}

function ensureMainDoor(openings: OpeningElement[], floor: FloorData): OpeningElement[] {
  if (openings.some((o) => o.variant === "main_entry")) return openings;
  const wallById = new Map(floor.walls.map((w) => [w.id, w]));
  // Promote the external door nearest the front (+Z) of the plan.
  const candidates = openings
    .filter((o) => o.type === "door" && wallById.get(o.wallId)?.isExternal)
    .sort((a, b) => {
      const wa = wallById.get(a.wallId)!;
      const wb = wallById.get(b.wallId)!;
      return (wb.start[1] + wb.end[1]) - (wa.start[1] + wa.end[1]);
    });
  if (candidates.length > 0) {
    return openings.map((o) =>
      o.id === candidates[0].id ? { ...o, variant: "main_entry", width: Math.max(o.width, 1.0), height: 2.3 } : o
    );
  }
  // No external door read: keep the synthesized main entry from the raster result.
  const fallback = floor.openings.find((o) => o.variant === "main_entry");
  return fallback ? [...openings, fallback] : openings;
}

// ---------------------------------------------------------------------------
// Helpers

/** The printed label is the most reliable signal; the model's type is second. */
export function resolveRoomType(aiType: string, name: string): RoomType {
  const s = `${name}`.toLowerCase();
  // Order matters: specific words first ("Master Balcony" is a balcony,
  // "Master En-Suite" a bathroom), generic bedroom/living words last.
  const byName: [RegExp, RoomType][] = [
    [/park|garage|\bcar\b/, "parking"],
    [/toilet|\bwc\b|bath|powder|en-?suite|ensuite/, "bathroom"],
    [/kitchen|pantry/, "kitchen"],
    [/dining/, "dining"],
    [/balcon/, "balcony"],
    [/terrace|deck/, "terrace"],
    [/porch|sit-?out|verand/, "porch"],
    [/foyer|lobby|passage|corridor|stair|hallway/, "hallway"],
    [/utility|laundry|store|pooja|puja|prayer|wash/, "utility"],
    [/bed|master|suite|guest room|kids|study/, "bedroom"],
    [/living|lounge|drawing|family|\bhall\b/, "living"],
  ];
  for (const [re, t] of byName) if (re.test(s)) return t;
  const t = aiType.toLowerCase().trim();
  return (AI_ROOM_TYPES as readonly string[]).includes(t) ? (t as RoomType) : "living";
}

function contains(b: { minX: number; maxX: number; minZ: number; maxZ: number }, p: [number, number], tol: number) {
  return p[0] >= b.minX - tol && p[0] <= b.maxX + tol && p[1] >= b.minZ - tol && p[1] <= b.maxZ + tol;
}

function emptyReport(base: ParsedFloorPlanResult, s: PlanSemantics, warnings: string[]): FusionReport {
  return {
    mode: "raster-only",
    labelsTotal: s.rooms.length,
    labelsMatched: 0,
    roomsUnlabelled: base.floor.rooms.length,
    scaleSource: "assumed",
    scaleSamples: 0,
    scaleSpreadPct: null,
    dimensionConvention: null,
    scaleChangePct: 0,
    pixelsPerMeter: base.pixelsPerMeter,
    openingsFromAi: 0,
    stairsFromAi: 0,
    northArrowDeg: s.northArrowDeg,
    flagged: [],
    warnings,
  };
}

function summarize(fileName: string, r: FusionReport, floor: FloorData): string {
  const how = r.mode === "fused" ? "AI labels on detected walls" : "AI room layout";
  const scale =
    r.scaleSource === "printed-room-dimensions"
      ? `scale from ${r.scaleSamples} printed room size${r.scaleSamples === 1 ? "" : "s"}`
      : r.scaleSource === "overall-dimensions"
      ? "scale from overall dimensions"
      : "scale assumed";
  return `"${fileName}": ${how}, ${floor.rooms.length} rooms (${r.labelsMatched}/${r.labelsTotal} labels matched), ${floor.walls.length} walls, ${scale}.`;
}
