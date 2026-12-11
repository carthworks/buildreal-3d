/** Display and input helpers for lengths in feet-inches or metres. */

export type DisplayUnit = "ft" | "m";

const M_PER_FT = 0.3048;
const M_PER_IN = 0.0254;

export function fmtLen(m: number, unit: DisplayUnit): string {
  if (unit === "m") return `${m.toFixed(2)} m`;
  const totalIn = Math.round(Math.abs(m) / M_PER_IN);
  const ft = Math.floor(totalIn / 12);
  const inch = totalIn % 12;
  const sign = m < 0 ? "-" : "";
  return ft === 0 ? `${sign}${inch}"` : `${sign}${ft}'${inch}"`;
}

export function fmtArea(m2: number, unit: DisplayUnit): string {
  return unit === "m" ? `${m2.toFixed(1)} m²` : `${Math.round(m2 * 10.7639)} sq ft`;
}

/** Short value for inputs: 12.5 (ft) or 3.81 (m). */
export function toInputValue(m: number, unit: DisplayUnit): string {
  return unit === "m" ? m.toFixed(2) : (m / M_PER_FT).toFixed(2).replace(/\.?0+$/, "");
}

/**
 * Parses what a user types for a length. Accepts:
 *  12   12.5   (in the display unit)
 *  12'  12'6"  12'-6"  12ft 6in  6"  (feet/inches)
 *  3.6m  360cm  3600mm  (metric)
 */
export function parseLengthInput(raw: string, unit: DisplayUnit): number | null {
  const s = raw.trim().toLowerCase().replace(/[’′]/g, "'").replace(/[”″]/g, '"').replace(/\s+/g, " ");
  if (!s) return null;
  let m: RegExpMatchArray | null;

  if ((m = s.match(/^(\d+(?:\.\d+)?)\s*(mm|cm|m)$/))) {
    const v = parseFloat(m[1]);
    return positive(m[2] === "mm" ? v / 1000 : m[2] === "cm" ? v / 100 : v);
  }
  if ((m = s.match(/^(\d+(?:\.\d+)?)\s*(?:'|ft)\s*-?\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in)?)?$/))) {
    const inch = m[2] ? parseFloat(m[2]) : 0;
    if (inch >= 12) return null;
    return positive(parseFloat(m[1]) * M_PER_FT + inch * M_PER_IN);
  }
  if ((m = s.match(/^(\d+(?:\.\d+)?)\s*(?:"|in)$/))) return positive(parseFloat(m[1]) * M_PER_IN);
  if ((m = s.match(/^(\d+(?:\.\d+)?)$/))) {
    const v = parseFloat(m[1]);
    return positive(unit === "m" ? v : v * M_PER_FT);
  }
  return null;
}

function positive(v: number): number | null {
  return Number.isFinite(v) && v > 0.01 && v < 500 ? v : null;
}

export const FT = M_PER_FT;
export const INCH = M_PER_IN;
