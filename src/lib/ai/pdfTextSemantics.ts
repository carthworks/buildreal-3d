/**
 * Pure TypeScript helpers that convert embedded PDF text items (extracted by
 * pdf.js with normalized 0..1 coordinates) into:
 *  - concise prompt hints for the vision AI model, and
 *  - a deterministic PlanSemantics fallback when AI is disabled or unreachable.
 */
import type { PdfTextItem } from "@/lib/pdfRaster";
import type { PlanSemantics } from "@/lib/ai/planSemantics";
import { parseAreaSqM, parseDimensionPair, parseSingleLength } from "@/lib/ai/dimensions";
import { resolveRoomType } from "@/lib/ai/fusePlan";

const ROOM_LABEL_RE =
  /\b(master\s*bed|guest\s*bed|kids?\s*bed|queen\s*(?:size\s*)?bed|bed\s*room|bedroom|living|lounge|drawing|family\s*(?:living|hall|room)|\bhall\b|kitchen|pantry|bath\s*room|bathroom|common\s*toilet|attached\s*bath|toilet|\bwc\b|c\.r\.|powder|en-?suite|dining|balcony|terrace|deck|porch|sit[\s-]*out|verandah?|utility|laundry|wash|store|pooja|puja|prayer|foyer|lobby|hallway|passage|corridor|stair|parking|garage|car\s*park|closet|study|office)\b/i;

const NON_ROOM_RE =
  /\b(scale|north\s*arrow|road\s*frontage|setback|ground\s*floor\s*plan|first\s*floor\s*plan|second\s*floor\s*plan|floor\s*plan|area\s*[:=-]|sqft\s*$|sq\.?\s*ft\.?\s*$|sheet|drawing\s*no|date|architect|plot\s*area|built[\s-]*up|garden|lawn|well|gate)\b/i;

const TITLE_RE = /\b(ground|first|second|third|typical|terrace|penthouse|proposed)\s+floor\s+plan\b/i;

function isRoomLabelText(text: string): boolean {
  const t = text.trim();
  if (t.length < 2 || t.length > 48) return false;
  if (NON_ROOM_RE.test(t) && !/\b(parking|porch|verandah?|utility|balcony|terrace)\b/i.test(t)) return false;
  return ROOM_LABEL_RE.test(t);
}

function isDimensionLike(text: string): boolean {
  return parseDimensionPair(text) !== null || parseAreaSqM(text) !== null || parseSingleLength(text) !== null;
}

/** Formats up to ~80 relevant PDF text items as `"LABEL" @(0.42,0.31)` for AI prompts. */
export function formatPdfTextHints(items: PdfTextItem[], maxChars = 3500): string {
  if (!items || items.length === 0) return "";
  const relevant = items.filter((it) => {
    const t = it.text.trim();
    if (!t) return false;
    return isRoomLabelText(t) || isDimensionLike(t) || TITLE_RE.test(t) || /\b(north|south|east|west)\b/i.test(t);
  });
  const pool = relevant.length >= 2 ? relevant : items;
  const lines: string[] = [];
  let len = 0;
  for (const it of pool.slice(0, 80)) {
    const clean = it.text.replace(/"/g, "'").replace(/\s+/g, " ").trim();
    if (!clean) continue;
    const line = `"${clean}" @(${it.nx.toFixed(2)},${it.ny.toFixed(2)})`;
    if (len + line.length + 1 > maxChars) break;
    lines.push(line);
    len += line.length + 1;
  }
  return lines.join("\n");
}

/**
 * Deterministically builds PlanSemantics from embedded PDF text when AI is off
 * or unavailable. Returns null if fewer than 2 room labels are detected.
 */
export function extractSemanticsFromPdfText(items: PdfTextItem[]): PlanSemantics | null {
  if (!items || items.length === 0) return null;

  const titleItem = items.find((it) => TITLE_RE.test(it.text));
  const planTitle = titleItem ? titleItem.text.trim().slice(0, 80) : "";

  const roomCandidates: { text: string; nx: number; ny: number; idx: number }[] = [];
  const dimCandidates: { text: string; nx: number; ny: number; idx: number }[] = [];
  const outerLengths: { val: number; text: string; nx: number; ny: number; margin: boolean }[] = [];

  items.forEach((it, idx) => {
    const text = it.text.trim();
    if (!text) return;
    if (TITLE_RE.test(text) && text.length > 18) return;

    const hasPair = parseDimensionPair(text) !== null;
    const hasArea = !hasPair && parseAreaSqM(text) !== null;

    if (isRoomLabelText(text)) {
      // Handle combined line like "BEDROOM 12'0\" x 10'0\"" or "BATHROOM 43 SQ. FT".
      roomCandidates.push({ text, nx: it.nx, ny: it.ny, idx });
      if (hasPair || hasArea) {
        dimCandidates.push({ text, nx: it.nx, ny: it.ny, idx });
      }
      return;
    }

    if (hasPair || hasArea) {
      dimCandidates.push({ text, nx: it.nx, ny: it.ny, idx });
      return;
    }

    const single = parseSingleLength(text);
    if (single !== null && single >= 4) {
      const margin = it.nx < 0.2 || it.nx > 0.8 || it.ny < 0.2 || it.ny > 0.8;
      outerLengths.push({ val: single, text, nx: it.nx, ny: it.ny, margin });
    }
  });

  if (roomCandidates.length < 2) return null;

  const usedDims = new Set<number>();
  const rooms: PlanSemantics["rooms"] = [];

  for (const rc of roomCandidates.slice(0, 30)) {
    let bestDim: { text: string; idx: number; dist: number } | null = null;

    // Prefer inline dimension on the same text item.
    const selfDim = dimCandidates.find((d) => d.idx === rc.idx);
    if (selfDim) {
      bestDim = { text: selfDim.text, idx: selfDim.idx, dist: 0 };
    } else {
      for (const dc of dimCandidates) {
        if (usedDims.has(dc.idx)) continue;
        const dx = dc.nx - rc.nx;
        const dy = dc.ny - rc.ny;
        // Dimension text is usually directly below or right next to the room label.
        const dist = Math.hypot(dx * 1.15, dy);
        if (dist <= 0.16 && (!bestDim || dist < bestDim.dist)) {
          bestDim = { text: dc.text, idx: dc.idx, dist };
        }
      }
    }

    if (bestDim) usedDims.add(bestDim.idx);

    // Extract clean room name if the dimension was embedded in the same span.
    const name = rc.text
      .replace(/\([^)]*\d[^)]*\)/g, "")
      .replace(/\d+(?:'\s*-?\s*\d*"?)?\s*[x×*]\s*\d+(?:'\s*-?\s*\d*"?)?/i, "")
      .replace(/\d+(?:\.\d+)?\s*(?:sq\.?\s*(?:ft|m)\.?|sqft|sqm|sft|m²|m2)\b/gi, "")
      .replace(/[:;,|-]+\s*$/, "")
      .trim() || rc.text;

    const dimensionText = bestDim
      ? extractDimSubstring(bestDim.text)
      : "";

    rooms.push({
      name: name.slice(0, 60),
      type: resolveRoomType("", name),
      labelX: rc.nx,
      labelY: rc.ny,
      dimensionText: dimensionText.slice(0, 60),
      box: null,
    });
  }

  // Pick overall width (top/bottom margin, largest) and overall depth (left/right margin, largest).
  const marginOuter = outerLengths.filter((o) => o.margin);
  const horiz = marginOuter
    .filter((o) => o.ny < 0.25 || o.ny > 0.75)
    .sort((a, b) => b.val - a.val)[0];
  const vert = marginOuter
    .filter((o) => o.nx < 0.25 || o.nx > 0.75)
    .sort((a, b) => b.val - a.val)[0];

  return {
    planTitle,
    overallWidthText: horiz?.text ?? "",
    overallDepthText: vert && vert !== horiz ? vert.text : "",
    northArrowDeg: null,
    rooms,
    openings: [],
    stairs: [],
  };
}

function extractDimSubstring(text: string): string {
  const pairMatch = text.match(/\(?\d+(?:\.\d+)?\s*(?:'\s*-?\s*\d*(?:"|in\.?)?|ft\.?|m\.?|mm\.?|cm\.?|mts?\.?)?\s*[x×*]\s*\d+(?:\.\d+)?\s*(?:'\s*-?\s*\d*(?:"|in\.?)?|ft\.?|m\.?|mm\.?|cm\.?|mts?\.?)?\)?/i);
  if (pairMatch) return pairMatch[0].trim();
  const areaMatch = text.match(/\d+(?:\.\d+)?\s*(?:sq\.?\s*(?:ft|m)\.?|sqft|sqm|sft|ft²|ft2|m²|m2)\b/i);
  if (areaMatch) return areaMatch[0].trim();
  return text.trim();
}
