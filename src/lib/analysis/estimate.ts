/**
 * Bill of quantities (BOQ) and cost estimate in ₹.
 *
 * Quantities come from takeoff.ts (measured from the drawing). Cost lines are
 * either "measured" (quantity read from the drawing × rate) or "allowance"
 * (thumb rule on built-up area, for things the drawing cannot show, such as
 * foundations, column/beam frame and services).
 *
 * Structural and masonry lines are priced from material prices × standard
 * consumption per unit (below) + labour, so changing the cement or steel
 * price flows through. All rates are starting defaults for Chennai and must be
 * replaced with local quotes before the estimate is used for anything binding.
 */
import { DoorVariant, InteriorFloorMaterialType } from "@/types/building";
import { ProjectTakeoff } from "./takeoff";

export interface EstimateRates {
  /** ₹ per unit */
  material: {
    cementBag: number; // 50 kg bag
    steelKg: number; // TMT Fe500D
    sandM3: number; // M-sand
    aggregateM3: number; // 20 mm blue metal
    brick: number; // per brick
  };
  /** ₹ labour (and shuttering for RCC) per unit of work */
  labour: {
    rccM3: number;
    brick230M3: number;
    brick115M2: number;
    plasterIntM2: number;
    plasterExtM2: number;
    excavationM2: number; // per m² of ground built-up
  };
  /** supply + fix, ₹ per m² */
  flooringM2: Record<InteriorFloorMaterialType, number>;
  paintIntM2: number;
  paintExtM2: number;
  doorEach: Record<DoorVariant, number>;
  windowM2: number;
  electricalPerBuiltUpM2: number;
  plumbingPerBathroom: number;
  plumbingPerKitchen: number;
  waterproofingM2: number;
  staircaseEach: number;
  /** Sump, septic tank and overhead tank: lump sum */
  tanksLumpSum: number;
  /** % on the subtotal */
  overheadPct: number;
  contingencyPct: number;
}

/**
 * Defaults for Chennai, late 2026. Material prices follow published market
 * ranges (cement ₹380–430/bag, TMT ₹58–67/kg, M-sand ₹1,200–1,500/tonne,
 * clay bricks ₹8–14). Labour and finish rates are typical mid-range values.
 */
export const DEFAULT_RATES: EstimateRates = {
  material: { cementBag: 400, steelKg: 62, sandM3: 2200, aggregateM3: 2000, brick: 10 },
  labour: { rccM3: 4500, brick230M3: 1800, brick115M2: 260, plasterIntM2: 110, plasterExtM2: 150, excavationM2: 350 },
  flooringM2: {
    marble: 2400,
    granite: 1900,
    wood_plank: 2700,
    ceramic_tile: 1100,
    bathroom_tile: 1300,
    concrete_paver: 900,
    carpet: 1300,
  },
  paintIntM2: 190,
  paintExtM2: 170,
  doorEach: { single: 14000, double: 28000, sliding: 30000, main_entry: 45000, archway: 3000 },
  windowM2: 6500,
  electricalPerBuiltUpM2: 1200,
  plumbingPerBathroom: 45000,
  plumbingPerKitchen: 25000,
  waterproofingM2: 650,
  staircaseEach: 55000,
  tanksLumpSum: 180000,
  overheadPct: 10,
  contingencyPct: 5,
};

/**
 * Standard consumption per unit of work (nominal mixes used in Indian
 * estimating). Not user-editable: change here if your specification differs.
 */
export const CONSUMPTION = {
  /** M20 (1:1.5:3) RCC per m³ */
  rcc: { cementBag: 8, sandM3: 0.42, aggregateM3: 0.84, steelKg: 125 },
  /** Brick masonry in CM 1:6 per m³ */
  brick: { bricks: 500, cementBag: 1.36, sandM3: 0.28 },
  /** 12 mm internal plaster CM 1:6 per m² */
  plasterInt: { cementBag: 0.063, sandM3: 0.013 },
  /** 20 mm external plaster CM 1:5 per m² */
  plasterExt: { cementBag: 0.115, sandM3: 0.022 },
  /** Bedding mortar under floor finishes per m² */
  flooringBed: { cementBag: 0.15, sandM3: 0.03 },
  /** Foundations, column stubs and plinth beam: RCC m³ per m² of ground built-up */
  foundationRccPerM2: 0.24,
  /** Columns, beams, lintels and sunshades as a fraction of slab concrete */
  frameFractionOfSlab: 0.8,
  /** Roof parapet height (m), built in 115 mm brick */
  parapetHeightM: 1.0,
};

export type LineBasis = "measured" | "allowance";

export interface BoqLine {
  group: string;
  item: string;
  qty: number;
  unit: "m²" | "m³" | "nos" | "m";
  rate: number;
  amount: number;
  basis: LineBasis;
  note?: string;
}

export interface MaterialSummary {
  cementBags: number;
  steelKg: number;
  sandM3: number;
  aggregateM3: number;
  bricks: number;
}

export interface Estimate {
  lines: BoqLine[];
  subtotal: number;
  overhead: number;
  contingency: number;
  total: number;
  builtUpM2: number;
  carpetM2: number;
  perSqFt: number;
  materials: MaterialSummary;
}

const SQFT_PER_M2 = 10.7639;

const LABEL_FLOOR: Record<InteriorFloorMaterialType, string> = {
  marble: "Marble flooring",
  granite: "Granite flooring",
  wood_plank: "Wooden flooring",
  ceramic_tile: "Vitrified / ceramic tiles",
  bathroom_tile: "Anti-skid bathroom tiles",
  concrete_paver: "Paver blocks",
  carpet: "Carpet",
};
const LABEL_DOOR: Record<DoorVariant, string> = {
  main_entry: "Main door (teak frame, shutter, hardware)",
  single: "Internal flush door",
  double: "Double door",
  sliding: "Sliding door",
  archway: "Archway (frame and finish only)",
};

export function buildEstimate(t: ProjectTakeoff, r: EstimateRates = DEFAULT_RATES): Estimate {
  const m = r.material;
  const lines: BoqLine[] = [];
  const add = (l: Omit<BoqLine, "amount">) => {
    if (l.qty <= 0.0001) return;
    lines.push({ ...l, amount: Math.round(l.qty * l.rate) });
  };

  // Composite rates from consumption × material price + labour
  const rccRate =
    CONSUMPTION.rcc.cementBag * m.cementBag +
    CONSUMPTION.rcc.sandM3 * m.sandM3 +
    CONSUMPTION.rcc.aggregateM3 * m.aggregateM3 +
    CONSUMPTION.rcc.steelKg * m.steelKg +
    r.labour.rccM3;
  const brickRateM3 =
    CONSUMPTION.brick.bricks * m.brick +
    CONSUMPTION.brick.cementBag * m.cementBag +
    CONSUMPTION.brick.sandM3 * m.sandM3;
  const plasterIntRate =
    CONSUMPTION.plasterInt.cementBag * m.cementBag + CONSUMPTION.plasterInt.sandM3 * m.sandM3 + r.labour.plasterIntM2;
  const plasterExtRate =
    CONSUMPTION.plasterExt.cementBag * m.cementBag + CONSUMPTION.plasterExt.sandM3 * m.sandM3 + r.labour.plasterExtM2;

  const sum = <K extends keyof (typeof t.floors)[number]>(k: K) =>
    t.floors.reduce((s, f) => s + (f[k] as unknown as number), 0);

  // 1. Substructure
  const foundationRcc = t.groundBuiltUpM2 * CONSUMPTION.foundationRccPerM2;
  add({ group: "Substructure", item: "Excavation, PCC and backfilling", qty: t.groundBuiltUpM2, unit: "m²", rate: r.labour.excavationM2, basis: "allowance", note: "per m² of ground floor built-up" });
  add({ group: "Substructure", item: "RCC footings and plinth beam (M20)", qty: foundationRcc, unit: "m³", rate: rccRate, basis: "allowance", note: `${CONSUMPTION.foundationRccPerM2} m³ per m² of ground floor` });

  // 2. Superstructure RCC
  const slabM3 = t.floors.reduce((s, f) => s + f.builtUpM2 * f.slabThickness, 0);
  add({ group: "RCC frame", item: "RCC roof/floor slabs (M20)", qty: slabM3, unit: "m³", rate: rccRate, basis: "measured", note: "built-up area × slab thickness, per floor" });
  add({ group: "RCC frame", item: "RCC columns, beams, lintels and sunshades (M20)", qty: slabM3 * CONSUMPTION.frameFractionOfSlab, unit: "m³", rate: rccRate, basis: "allowance", note: `${Math.round(CONSUMPTION.frameFractionOfSlab * 100)}% of slab concrete` });
  add({ group: "RCC frame", item: "Staircase (RCC, finished)", qty: sum("staircases"), unit: "nos", rate: r.staircaseEach, basis: "measured" });

  // 3. Masonry
  add({ group: "Masonry", item: "Brickwork 230 mm (9\") in CM 1:6", qty: sum("brick230M3"), unit: "m³", rate: brickRateM3 + r.labour.brick230M3, basis: "measured", note: "net of door and window openings" });
  add({ group: "Masonry", item: "Brickwork 115 mm (4.5\") in CM 1:4", qty: sum("brick115M2"), unit: "m²", rate: brickRateM3 * 0.115 + r.labour.brick115M2, basis: "measured", note: "net of openings" });

  const top = t.floors[t.floors.length - 1];
  const parapetM2 = top ? top.extWallLen * CONSUMPTION.parapetHeightM : 0;
  add({ group: "Masonry", item: `Roof parapet ${CONSUMPTION.parapetHeightM} m high, 115 mm, plastered both sides`, qty: parapetM2, unit: "m²", rate: brickRateM3 * 0.115 + r.labour.brick115M2 + plasterExtRate * 2, basis: "measured", note: "length of top floor external walls" });

  // 4. Plastering
  add({ group: "Plastering", item: "Internal plaster 12 mm", qty: sum("plasterIntM2"), unit: "m²", rate: plasterIntRate, basis: "measured" });
  add({ group: "Plastering", item: "External plaster 20 mm", qty: sum("plasterExtM2"), unit: "m²", rate: plasterExtRate, basis: "measured" });

  // 5. Flooring (by finish)
  const floorTotals: Partial<Record<InteriorFloorMaterialType, number>> = {};
  for (const f of t.floors)
    for (const [k, v] of Object.entries(f.flooringM2))
      floorTotals[k as InteriorFloorMaterialType] = (floorTotals[k as InteriorFloorMaterialType] ?? 0) + (v ?? 0);
  const bedRate = CONSUMPTION.flooringBed.cementBag * m.cementBag + CONSUMPTION.flooringBed.sandM3 * m.sandM3;
  for (const [k, v] of Object.entries(floorTotals)) {
    const key = k as InteriorFloorMaterialType;
    add({ group: "Flooring", item: LABEL_FLOOR[key], qty: v ?? 0, unit: "m²", rate: r.flooringM2[key] + bedRate, basis: "measured", note: "room areas" });
  }

  // 6. Painting
  add({ group: "Painting", item: "Interior emulsion (walls and ceilings, putty + 2 coats)", qty: sum("paintIntM2"), unit: "m²", rate: r.paintIntM2, basis: "measured" });
  add({ group: "Painting", item: "Exterior weatherproof paint", qty: sum("paintExtM2"), unit: "m²", rate: r.paintExtM2, basis: "measured" });

  // 7. Doors & windows
  const doorTotals: Partial<Record<DoorVariant, number>> = {};
  for (const f of t.floors)
    for (const [k, v] of Object.entries(f.doors)) doorTotals[k as DoorVariant] = (doorTotals[k as DoorVariant] ?? 0) + (v ?? 0);
  for (const [k, v] of Object.entries(doorTotals)) {
    const key = k as DoorVariant;
    add({ group: "Doors & windows", item: LABEL_DOOR[key], qty: v ?? 0, unit: "nos", rate: r.doorEach[key], basis: "measured" });
  }
  add({ group: "Doors & windows", item: `Windows, UPVC/aluminium with glass (${sum("windowCount")} nos)`, qty: sum("windowAreaM2"), unit: "m²", rate: r.windowM2, basis: "measured" });

  // 8. Services
  add({ group: "Services", item: "Electrical wiring, points and fittings", qty: t.builtUpM2, unit: "m²", rate: r.electricalPerBuiltUpM2, basis: "allowance", note: "per m² of built-up" });
  add({ group: "Services", item: "Plumbing and sanitary, per bathroom", qty: sum("bathrooms"), unit: "nos", rate: r.plumbingPerBathroom, basis: "measured" });
  add({ group: "Services", item: "Plumbing, per kitchen", qty: sum("kitchens"), unit: "nos", rate: r.plumbingPerKitchen, basis: "measured" });

  add({ group: "Services", item: "Sump, septic tank and overhead tank", qty: t.floors.length ? 1 : 0, unit: "nos", rate: r.tanksLumpSum, basis: "allowance", note: "lump sum" });

  // 9. Roof
  add({ group: "Roof", item: "Terrace waterproofing and weathering course", qty: t.roofM2, unit: "m²", rate: r.waterproofingM2, basis: "measured", note: "top floor built-up" });

  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  const overhead = Math.round((subtotal * r.overheadPct) / 100);
  const contingency = Math.round(((subtotal + overhead) * r.contingencyPct) / 100);
  const total = subtotal + overhead + contingency;

  // Material quantities for procurement (from the same consumption figures)
  const rccTotal = foundationRcc + slabM3 * (1 + CONSUMPTION.frameFractionOfSlab);
  const brickM3 = sum("brick230M3") + (sum("brick115M2") + parapetM2) * 0.115;
  const floorM2 = Object.values(floorTotals).reduce((s, v) => s + (v ?? 0), 0);
  const materials: MaterialSummary = {
    cementBags: Math.ceil(
      rccTotal * CONSUMPTION.rcc.cementBag +
        brickM3 * CONSUMPTION.brick.cementBag +
        sum("plasterIntM2") * CONSUMPTION.plasterInt.cementBag +
        sum("plasterExtM2") * CONSUMPTION.plasterExt.cementBag +
        floorM2 * CONSUMPTION.flooringBed.cementBag
    ),
    steelKg: Math.ceil(rccTotal * CONSUMPTION.rcc.steelKg),
    sandM3:
      rccTotal * CONSUMPTION.rcc.sandM3 +
      brickM3 * CONSUMPTION.brick.sandM3 +
      sum("plasterIntM2") * CONSUMPTION.plasterInt.sandM3 +
      sum("plasterExtM2") * CONSUMPTION.plasterExt.sandM3 +
      floorM2 * CONSUMPTION.flooringBed.sandM3,
    aggregateM3: rccTotal * CONSUMPTION.rcc.aggregateM3,
    bricks: Math.ceil(brickM3 * CONSUMPTION.brick.bricks),
  };

  const builtUpSqFt = t.builtUpM2 * SQFT_PER_M2;
  return {
    lines,
    subtotal,
    overhead,
    contingency,
    total,
    builtUpM2: t.builtUpM2,
    carpetM2: t.carpetM2,
    perSqFt: builtUpSqFt > 0 ? Math.round(total / builtUpSqFt) : 0,
    materials,
  };
}

/** ₹ 12,34,567 */
export function inr(n: number): string {
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

/** ₹45.6 L / ₹1.24 Cr */
export function inrShort(n: number): string {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1)} L`;
  return inr(n);
}

export function estimateToCsv(e: Estimate): string {
  const rows = [["Group", "Item", "Quantity", "Unit", "Rate (INR)", "Amount (INR)", "Basis", "Note"]];
  for (const l of e.lines)
    rows.push([l.group, l.item, l.qty.toFixed(2), l.unit, l.rate.toFixed(0), String(l.amount), l.basis, l.note ?? ""]);
  rows.push([], ["", "Subtotal", "", "", "", String(e.subtotal)]);
  rows.push(["", "Contractor overhead and profit", "", "", "", String(e.overhead)]);
  rows.push(["", "Contingency", "", "", "", String(e.contingency)]);
  rows.push(["", "TOTAL", "", "", "", String(e.total)]);
  rows.push(["", `Built-up area ${(e.builtUpM2 * SQFT_PER_M2).toFixed(0)} sq ft; cost per sq ft`, "", "", "", String(e.perSqFt)]);
  rows.push([]);
  rows.push(["Materials", "Cement (50 kg bags)", String(e.materials.cementBags)]);
  rows.push(["Materials", "Steel (kg)", String(e.materials.steelKg)]);
  rows.push(["Materials", "Sand (m³)", e.materials.sandM3.toFixed(1)]);
  rows.push(["Materials", "Aggregate (m³)", e.materials.aggregateM3.toFixed(1)]);
  rows.push(["Materials", "Bricks (nos)", String(e.materials.bricks)]);
  return rows.map((r) => r.map((c) => (/[",\n]/.test(c ?? "") ? `"${String(c).replace(/"/g, '""')}"` : c ?? "")).join(",")).join("\n");
}

export const SQFT = SQFT_PER_M2;
