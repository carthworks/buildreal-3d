/**
 * Parses dimension text as printed on drawings into metres.
 *
 * Handles:  12'0" x 10'6"   12'-0"X10'-6"   12' x 10'   12ft x 10ft   12'6 x 10
 *           3.6 x 3.0   3.6m x 3.0m   3600 x 3000 (mm)   360cm x 300cm   12 × 10
 *
 * Bare numbers are ambiguous. Rules (documented so they can be tuned):
 *  - if the other side of the "x" carries a unit, use that unit;
 *  - >= 200            -> millimetres
 *  - has a decimal and <= 12 -> metres
 *  - integer 4..80     -> feet (common on Indian residential drawings)
 *  - otherwise         -> metres
 */

const FT = 0.3048;
const IN = 0.0254;

type Unit = "ft" | "m" | "mm" | "cm" | null;

interface Len {
  m: number;
  unit: Unit;
}

function parseOne(token: string, hint: Unit): Len | null {
  const t = token
    .trim()
    .replace(/[’′]/g, "'")
    .replace(/[”″]/g, '"')
    .replace(/''/g, '"')
    .toLowerCase();
  if (!t) return null;

  // feet [+ inches]: 12'6", 12'-6", 12' 6, 12ft 6in, 12 ft
  const ftIn = t.match(/^(\d+(?:\.\d+)?)\s*(?:'|ft|feet)\s*-?\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in(?:ch(?:es)?)?)?)?$/);
  if (ftIn) {
    const ft = parseFloat(ftIn[1]);
    const inch = ftIn[2] ? parseFloat(ftIn[2]) : 0;
    if (inch >= 12) return null;
    return { m: ft * FT + inch * IN, unit: "ft" };
  }
  const inchOnly = t.match(/^(\d+(?:\.\d+)?)\s*(?:"|in(?:ch(?:es)?)?)$/);
  if (inchOnly) return { m: parseFloat(inchOnly[1]) * IN, unit: "ft" };

  const withUnit = t.match(/^(\d+(?:\.\d+)?)\s*(mm|cm|m|mtr|mtrs|meters?|metres?)$/);
  if (withUnit) {
    const v = parseFloat(withUnit[1]);
    const u = withUnit[2];
    if (u === "mm") return { m: v / 1000, unit: "mm" };
    if (u === "cm") return { m: v / 100, unit: "cm" };
    return { m: v, unit: "m" };
  }

  const bare = t.match(/^(\d+(?:\.\d+)?)$/);
  if (bare) {
    const v = parseFloat(bare[1]);
    const unit: Unit =
      hint ??
      (v >= 200 ? "mm" : bare[1].includes(".") && v <= 12 ? "m" : Number.isInteger(v) && v >= 4 && v <= 80 ? "ft" : "m");
    const factor = unit === "ft" ? FT : unit === "mm" ? 0.001 : unit === "cm" ? 0.01 : 1;
    return { m: v * factor, unit };
  }
  return null;
}

/** "12'0\" x 10'6\"" -> [3.66, 3.20] (metres, in the order printed). */
export function parseDimensionPair(text: string): [number, number] | null {
  if (!text) return null;
  const parts = text
    .replace(/\s+by\s+/gi, " x ")
    .split(/\s*[x×*X]\s*/)
    .filter((p) => p.trim().length > 0);
  if (parts.length !== 2) return null;

  const first = parseOne(parts[0], null);
  const second = parseOne(parts[1], null);
  if (!first || !second) {
    // Retry bare numbers using the unit found on the other side.
    const a = first ?? parseOne(parts[0], second?.unit ?? null);
    const b = second ?? parseOne(parts[1], first?.unit ?? null);
    if (!a || !b) return null;
    return sane(a.m, b.m);
  }
  // Both parsed; if one was bare, re-read it with the other's unit.
  const a = /^[\d.\s]+$/.test(parts[0].trim()) && second.unit ? parseOne(parts[0], second.unit)! : first;
  const b = /^[\d.\s]+$/.test(parts[1].trim()) && first.unit ? parseOne(parts[1], first.unit)! : second;
  return sane(a.m, b.m);
}

/** A single overall dimension such as 40'-0" or 12.2 m. */
export function parseSingleLength(text: string): number | null {
  if (!text) return null;
  const v = parseOne(text, null);
  if (!v || v.m < 2 || v.m > 150) return null;
  return v.m;
}

function sane(a: number, b: number): [number, number] | null {
  if (a < 0.6 || b < 0.6 || a > 60 || b > 60) return null;
  return [a, b];
}
