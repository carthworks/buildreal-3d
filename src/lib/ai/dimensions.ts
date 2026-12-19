/**
 * Parses dimension text as printed on drawings into metres.
 *
 * Handles:  12'0" x 10'6"   12'-0"X10'-6"   12' x 10'   12ft x 10ft   12'6 x 10
 *           (16'-0" x 14'-0")   3.6 x 3.0   3.6m x 3.0m   3600 x 3000 (mm)
 *           350 x 500 (cm)   360cm x 300cm   12 × 10   9.00 MTS.   NORTH: 53'-0"
 *
 * Bare numbers are ambiguous. Rules (documented so they can be tuned):
 *  - if the other side of the "x" carries a unit, use that unit;
 *  - >= 1000           -> millimetres
 *  - 100..999          -> centimetres (common on Kerala/Indian residential plans)
 *  - has a decimal and <= 12 -> metres
 *  - integer 4..80     -> feet (common on Indian residential drawings)
 *  - otherwise         -> metres
 */

const FT = 0.3048;
const IN = 0.0254;
const SQFT_TO_SQM = 0.09290304;

type Unit = "ft" | "m" | "mm" | "cm" | null;

interface Len {
  m: number;
  unit: Unit;
}

function stripWrappers(text: string): string {
  let s = text.trim();
  // First unwrap surrounding parentheses/brackets like "(16'-0\" x 14'-0\")"
  const wrapped = s.match(/^[([]([^()[\]]+)[)\]]$/);
  if (wrapped) s = wrapped[1].trim();
  // Remove trailing parenthetical notes like "(ROAD FRONTAGE)" or "(CLEAR)"
  // without stripping a trailing dimension pair that contains "x".
  s = s.replace(/\s*\((?!\s*\d)[^)]*[a-zA-Z][^)]*\)\s*$/, "").trim();
  return s;
}

function stripSinglePrefix(text: string): string {
  let s = stripWrappers(text);
  // Strip leading labels like "NORTH: 53'-0\"", "WIDTH = 40'-0\"", "SOUTH 51'-0\""
  s = s.replace(/^[a-zA-Z][a-zA-Z\s./-]{0,24}[:=]\s*/, "").trim();
  s = s.replace(/^(?:north|south|east|west|width|depth|length|frontage|plot|overall|total)\s+(?=\d)/i, "").trim();
  // Re-strip trailing notes if a direction prefix exposed one
  s = s.replace(/\s*\([^)]*[a-zA-Z][^)]*\)\s*$/, "").trim();
  return s;
}

function parseOne(token: string, hint: Unit): Len | null {
  const t = stripWrappers(token)
    .replace(/[’′]/g, "'")
    .replace(/[”″]/g, '"')
    .replace(/''/g, '"')
    .toLowerCase();
  if (!t) return null;

  // feet [+ inches]: 12'6", 12'-6", 12' 6, 12ft 6in, 12 ft.
  const ftIn = t.match(/^(\d+(?:\.\d+)?)\s*(?:'|ft\.?|feet)\s*-?\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in\.?|inch(?:es)?)?)?$/);
  if (ftIn) {
    const ft = parseFloat(ftIn[1]);
    const inch = ftIn[2] ? parseFloat(ftIn[2]) : 0;
    if (inch >= 12) return null;
    return { m: ft * FT + inch * IN, unit: "ft" };
  }
  const inchOnly = t.match(/^(\d+(?:\.\d+)?)\s*(?:"|in\.?|inch(?:es)?)$/);
  if (inchOnly) return { m: parseFloat(inchOnly[1]) * IN, unit: "ft" };

  const withUnit = t.match(/^(\d+(?:\.\d+)?)\s*(mm\.?|cm\.?|mts\.?|mtrs?\.?|meters?|metres?|m\.?)$/);
  if (withUnit) {
    const v = parseFloat(withUnit[1]);
    const u = withUnit[2].replace(/\.$/, "");
    if (u === "mm") return { m: v / 1000, unit: "mm" };
    if (u === "cm") return { m: v / 100, unit: "cm" };
    return { m: v, unit: "m" };
  }

  const bare = t.match(/^(\d+(?:\.\d+)?)$/);
  if (bare) {
    const v = parseFloat(bare[1]);
    const unit: Unit =
      hint ??
      (v >= 1000
        ? "mm"
        : v >= 100
        ? "cm"
        : bare[1].includes(".") && v <= 12
        ? "m"
        : Number.isInteger(v) && v >= 4 && v <= 80
        ? "ft"
        : "m");
    const factor = unit === "ft" ? FT : unit === "mm" ? 0.001 : unit === "cm" ? 0.01 : 1;
    return { m: v * factor, unit };
  }
  return null;
}

/** "12'0\" x 10'6\"" -> [3.66, 3.20] (metres, in the order printed). */
export function parseDimensionPair(text: string): [number, number] | null {
  if (!text) return null;
  const cleaned = stripWrappers(text);
  const parts = cleaned
    .replace(/\s+by\s+/gi, " x ")
    .split(/\s*[x×*X]\s*/)
    .filter((p) => p.trim().length > 0);
  if (parts.length !== 2) return null;

  const p0 = parts[0].trim();
  const p1 = parts[1].trim();
  const bare0 = /^(\d+(?:\.\d+)?)$/.test(p0);
  const bare1 = /^(\d+(?:\.\d+)?)$/.test(p1);

  if (bare0 && bare1) {
    const v0 = parseFloat(p0);
    const v1 = parseFloat(p1);
    let pairHint: Unit = null;
    if ((v0 >= 1000 && v1 >= 100) || (v1 >= 1000 && v0 >= 100)) {
      pairHint = "mm";
    } else if (v0 >= 80 && v0 <= 999 && v1 >= 80 && v1 <= 999) {
      pairHint = "cm";
    }
    if (pairHint) {
      const a = parseOne(p0, pairHint);
      const b = parseOne(p1, pairHint);
      return a && b ? sane(a.m, b.m) : null;
    }
  }

  const first = parseOne(p0, null);
  const second = parseOne(p1, null);
  if (!first || !second) {
    // Retry bare numbers using the unit found on the other side.
    const a = first ?? parseOne(p0, second?.unit ?? null);
    const b = second ?? parseOne(p1, first?.unit ?? null);
    if (!a || !b) return null;
    return sane(a.m, b.m);
  }
  // Both parsed; if one was bare, re-read it with the other's unit.
  const a = bare0 && second.unit ? parseOne(p0, second.unit)! : first;
  const b = bare1 && first.unit ? parseOne(p1, first.unit)! : second;
  return sane(a.m, b.m);
}

/** A single overall dimension such as 40'-0", NORTH: 53'-0", 9.00 MTS., or 12.2 m. */
export function parseSingleLength(text: string): number | null {
  if (!text) return null;
  const v = parseOne(stripSinglePrefix(text), null);
  if (!v || v.m < 2 || v.m > 150) return null;
  return v.m;
}

/**
 * Area-only room label such as "103 SQ. FT", "43 sq.ft.", "106 sqft",
 * "12.5 sq.m", "14 sqm", "14 m²", "14 m2". Returns square metres (1..500).
 */
export function parseAreaSqM(text: string): number | null {
  if (!text) return null;
  const s = stripWrappers(text).toLowerCase();
  const sqft = s.match(/(\d+(?:\.\d+)?)\s*(?:sq\.?\s*ft\.?|sqft|sft|ft²|ft2)(?![a-z0-9])/);
  if (sqft) {
    const sqm = parseFloat(sqft[1]) * SQFT_TO_SQM;
    return sqm >= 1 && sqm <= 500 ? sqm : null;
  }
  const sqm = s.match(/(\d+(?:\.\d+)?)\s*(?:sq\.?\s*m\.?|sqm|m²|m2)(?![a-z0-9])/);
  if (sqm) {
    const val = parseFloat(sqm[1]);
    return val >= 1 && val <= 500 ? val : null;
  }
  return null;
}

function sane(a: number, b: number): [number, number] | null {
  if (a < 0.6 || b < 0.6 || a > 60 || b > 60) return null;
  return [a, b];
}
