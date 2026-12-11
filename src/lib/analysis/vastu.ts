/**
 * Vastu check: places each room in one of the 8 compass zones (or the centre,
 * the Brahmasthan) of its floor, then compares it with commonly followed
 * Vastu Shastra guidelines.
 *
 * Guidelines differ between practitioners and regions, so the RULES table is
 * plain data: edit it to match the consultant you follow. Results are advisory.
 */
import { BuildingProject, FloorData, RoomElement } from "@/types/building";
import { computeFloorBounds } from "@/lib/autoFurnish";

export type Zone = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW" | "C";
export type Verdict = "good" | "ok" | "avoid";

export const ZONE_NAMES: Record<Zone, string> = {
  N: "North",
  NE: "North-East",
  E: "East",
  SE: "South-East",
  S: "South",
  SW: "South-West",
  W: "West",
  NW: "North-West",
  C: "Centre (Brahmasthan)",
};

const COMPASS: Zone[] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

export type RuleKey =
  | "entrance"
  | "kitchen"
  | "masterBedroom"
  | "bedroom"
  | "pooja"
  | "bathroom"
  | "living"
  | "dining"
  | "staircase"
  | "parking"
  | "utility";

export interface Rule {
  label: string;
  good: Zone[];
  avoid: Zone[];
  /** one line of reasoning shown to the user */
  why: string;
}

/** Commonly followed guidelines. Anything not in good/avoid is "acceptable". */
export const RULES: Record<RuleKey, Rule> = {
  entrance: { label: "Main entrance", good: ["N", "NE", "E"], avoid: ["SW", "S"], why: "North and East entrances are preferred for light and morning sun." },
  kitchen: { label: "Kitchen", good: ["SE"], avoid: ["NE", "SW", "N", "C"], why: "South-East is the fire (Agni) corner." },
  masterBedroom: { label: "Master bedroom", good: ["SW"], avoid: ["NE", "SE", "C"], why: "South-West is the heaviest, most stable corner." },
  bedroom: { label: "Bedroom", good: ["S", "W", "NW", "SW"], avoid: ["NE", "C"], why: "South and West suit rest; keep North-East light." },
  pooja: { label: "Pooja room", good: ["NE"], avoid: ["S", "SW", "SE"], why: "North-East (Ishanya) is the prayer corner." },
  bathroom: { label: "Bathroom / toilet", good: ["NW", "W"], avoid: ["NE", "SW", "C"], why: "Keep wet areas out of the North-East and the centre." },
  living: { label: "Living room", good: ["N", "NE", "E"], avoid: ["SW"], why: "North and East bring light into the main living space." },
  dining: { label: "Dining", good: ["W", "E"], avoid: [], why: "West or East, close to the kitchen." },
  staircase: { label: "Staircase", good: ["S", "W", "SW"], avoid: ["NE", "C"], why: "Heavy elements belong in the South or West." },
  parking: { label: "Parking", good: ["NW", "SE"], avoid: ["SW", "NE"], why: "North-West or South-East is preferred for vehicles." },
  utility: { label: "Store / utility", good: ["NW", "SW"], avoid: ["NE"], why: "Storage suits the North-West or South-West." },
};

export interface VastuItem {
  key: RuleKey;
  label: string;
  /** room or element name as drawn */
  name: string;
  floorName: string;
  zone: Zone;
  verdict: Verdict;
  advice: string;
}

export interface VastuResult {
  items: VastuItem[];
  /** 0..100, good = 2 points, acceptable = 1, avoid = 0 */
  score: number;
  northAngleDeg: number;
}

/** Compass bearing (deg, 0 = North, clockwise) of a plan direction (dx, dz); plan z points down. */
export function bearingOf(dx: number, dz: number, northAngleDeg: number): number {
  const planDeg = (Math.atan2(dx, -dz) * 180) / Math.PI; // clockwise from plan-up
  return (((planDeg - northAngleDeg) % 360) + 360) % 360;
}

export function zoneOfBearing(b: number): Zone {
  return COMPASS[Math.round(b / 45) % 8];
}

/** Zone of a plan point within the floor's bounds; the central third is the Brahmasthan. */
export function zoneOfPoint(
  p: [number, number],
  b: { minX: number; maxX: number; minZ: number; maxZ: number },
  northAngleDeg: number
): Zone {
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  const dx = p[0] - cx;
  const dz = p[1] - cz;
  if (Math.abs(dx) < (b.maxX - b.minX) / 6 && Math.abs(dz) < (b.maxZ - b.minZ) / 6) return "C";
  return zoneOfBearing(bearingOf(dx, dz, northAngleDeg));
}

function ruleFor(r: RoomElement, isMaster: boolean): RuleKey | null {
  const n = r.name.toLowerCase();
  if (/pooja|puja|prayer|mandir|temple/.test(n)) return "pooja";
  if (/stair/.test(n)) return "staircase";
  switch (r.type) {
    case "kitchen":
      return "kitchen";
    case "bedroom":
      return isMaster ? "masterBedroom" : "bedroom";
    case "bathroom":
      return "bathroom";
    case "living":
      return "living";
    case "dining":
      return "dining";
    case "parking":
      return "parking";
    case "utility":
      return "utility";
    case "hallway":
      return /stair/.test(n) ? "staircase" : null;
    default:
      return null; // balconies, terraces, porches: no rule
  }
}

function judge(key: RuleKey, zone: Zone): { verdict: Verdict; advice: string } {
  const rule = RULES[key];
  const verdict: Verdict = rule.good.includes(zone) ? "good" : rule.avoid.includes(zone) ? "avoid" : "ok";
  const best = rule.good.map((z) => ZONE_NAMES[z]).join(" or ");
  const advice =
    verdict === "good"
      ? `${ZONE_NAMES[zone]} is ideal. ${rule.why}`
      : verdict === "ok"
      ? `Acceptable. ${best} is preferred. ${rule.why}`
      : `Avoid ${ZONE_NAMES[zone]}. Prefer ${best}. ${rule.why}`;
  return { verdict, advice };
}

export function analyseFloor(f: FloorData, northAngleDeg: number): VastuItem[] {
  if (f.walls.length + f.rooms.length === 0) return [];
  const b = computeFloorBounds(f);
  const items: VastuItem[] = [];

  const bedrooms = f.rooms.filter((r) => r.type === "bedroom");
  const area = (r: RoomElement) => (r.bounds.maxX - r.bounds.minX) * (r.bounds.maxZ - r.bounds.minZ);
  const master =
    bedrooms.find((r) => /master|primary|main/.test(r.name.toLowerCase())) ??
    (bedrooms.length > 1 ? [...bedrooms].sort((a, c) => area(c) - area(a))[0] : undefined);

  for (const r of f.rooms) {
    const key = ruleFor(r, r === master);
    if (!key) continue;
    const centre: [number, number] = [(r.bounds.minX + r.bounds.maxX) / 2, (r.bounds.minZ + r.bounds.maxZ) / 2];
    const zone = zoneOfPoint(centre, b, northAngleDeg);
    items.push({ key, label: RULES[key].label, name: r.name, floorName: f.name, zone, ...judge(key, zone) });
  }

  for (const st of f.staircases) {
    if (items.some((i) => i.key === "staircase")) break;
    const zone = zoneOfPoint(st.position, b, northAngleDeg);
    items.push({ key: "staircase", label: RULES.staircase.label, name: "Staircase", floorName: f.name, zone, ...judge("staircase", zone) });
  }

  // Main entrance: the direction the door faces (outward from the building)
  const main =
    f.openings.find((o) => o.type === "door" && o.variant === "main_entry") ??
    f.openings.find((o) => o.type === "door" && f.walls.find((w) => w.id === o.wallId)?.isExternal);
  if (main && f.level === Math.min(f.level, 0)) {
    const w = f.walls.find((x) => x.id === main.wallId);
    if (w) {
      const mx = (w.start[0] + w.end[0]) / 2;
      const mz = (w.start[1] + w.end[1]) / 2;
      let nx = -(w.end[1] - w.start[1]);
      let nz = w.end[0] - w.start[0];
      const cx = (b.minX + b.maxX) / 2;
      const cz = (b.minZ + b.maxZ) / 2;
      if (nx * (mx - cx) + nz * (mz - cz) < 0) {
        nx = -nx;
        nz = -nz;
      }
      const zone = zoneOfBearing(bearingOf(nx, nz, northAngleDeg));
      items.unshift({ key: "entrance", label: RULES.entrance.label, name: "Main door (facing)", floorName: f.name, zone, ...judge("entrance", zone) });
    }
  }
  return items;
}

export function analyseProject(p: BuildingProject): VastuResult {
  const north = p.site?.northAngleDeg ?? 0;
  const items = [...p.floors].sort((a, b) => a.level - b.level).flatMap((f) => analyseFloor(f, north));
  const pts = items.reduce((s, i) => s + (i.verdict === "good" ? 2 : i.verdict === "ok" ? 1 : 0), 0);
  return { items, score: items.length ? Math.round((pts / (items.length * 2)) * 100) : 0, northAngleDeg: north };
}
