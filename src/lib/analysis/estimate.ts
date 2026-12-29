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

export type MasonrySpec = "clay_brick" | "aac_block" | "flyash_brick" | "solid_block";
export type ConcreteGrade = "M20" | "M25";

export interface EstimateSpecs {
  masonry: MasonrySpec;
  concreteGrade: ConcreteGrade;
}

export const RCC_SPECS: Record<
  ConcreteGrade,
  { label: string; cementBag: number; sandM3: number; aggregateM3: number; steelKg: number }
> = {
  M20: { label: "M20 (1:1.5:3)", cementBag: 8, sandM3: 0.42, aggregateM3: 0.84, steelKg: 125 },
  M25: { label: "M25 (1:1:2)", cementBag: 9.2, sandM3: 0.4, aggregateM3: 0.8, steelKg: 135 },
};

export const MASONRY_SPECS: Record<
  MasonrySpec,
  {
    label: string;
    shortLabel: string;
    unitLabel: string;
    unitsPerM3: number;
    cementBagPerM3: number;
    sandM3PerM3: number;
    labourFactor: number;
    plasterFactor: number;
    rateKey: "brick" | "aacBlock" | "flyashBrick" | "solidBlock";
    itemPrefix: string;
  }
> = {
  clay_brick: {
    label: "Red clay bricks",
    shortLabel: "Clay Brick",
    unitLabel: "Bricks",
    unitsPerM3: 500,
    cementBagPerM3: 1.36,
    sandM3PerM3: 0.28,
    labourFactor: 1.0,
    plasterFactor: 1.0,
    rateKey: "brick",
    itemPrefix: "Brickwork",
  },
  aac_block: {
    label: "AAC lightweight blocks",
    shortLabel: "AAC Block",
    unitLabel: "AAC blocks",
    unitsPerM3: 55,
    cementBagPerM3: 0.45,
    sandM3PerM3: 0.08,
    labourFactor: 0.72,
    plasterFactor: 0.75,
    rateKey: "aacBlock",
    itemPrefix: "AAC block masonry",
  },
  flyash_brick: {
    label: "Fly-ash bricks",
    shortLabel: "Fly-Ash",
    unitLabel: "Fly-ash bricks",
    unitsPerM3: 500,
    cementBagPerM3: 1.2,
    sandM3PerM3: 0.25,
    labourFactor: 0.95,
    plasterFactor: 0.88,
    rateKey: "flyashBrick",
    itemPrefix: "Fly-ash brickwork",
  },
  solid_block: {
    label: "Solid concrete blocks",
    shortLabel: "Solid Block",
    unitLabel: "Solid blocks",
    unitsPerM3: 70,
    cementBagPerM3: 0.95,
    sandM3PerM3: 0.2,
    labourFactor: 0.85,
    plasterFactor: 0.9,
    rateKey: "solidBlock",
    itemPrefix: "Solid block masonry",
  },
};

export interface EstimateRates {
  /** ₹ per unit */
  material: {
    cementBag: number; // 50 kg bag
    steelKg: number; // TMT Fe500D
    sandM3: number; // M-sand
    aggregateM3: number; // 20 mm blue metal
    brick: number; // per red clay brick
    aacBlock: number; // per 600×200×150/200 AAC block
    flyashBrick: number; // per fly-ash brick
    solidBlock: number; // per solid concrete block
  };
  /** Selected construction specification */
  specs: EstimateSpecs;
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
  material: {
    cementBag: 400,
    steelKg: 62,
    sandM3: 2200,
    aggregateM3: 2000,
    brick: 10,
    aacBlock: 68,
    flyashBrick: 8,
    solidBlock: 48,
  },
  specs: {
    masonry: "clay_brick",
    concreteGrade: "M20",
  },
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
  /** Unit count of selected masonry (bricks / AAC blocks / fly-ash / solid blocks). */
  bricks: number;
  masonryUnitLabel: string;
}

export interface CashFlowStage {
  index: number;
  name: string;
  startWeek: number;
  endWeek: number;
  durationWeeks: number;
  amount: number;
  pct: number;
  cumulativeAmount: number;
  cumulativePct: number;
  cementBags: number;
  steelKg: number;
  sandM3: number;
  aggregateM3: number;
  masonryUnits: number;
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
  specs: EstimateSpecs;
  stages: CashFlowStage[];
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
  const specs: EstimateSpecs = {
    masonry: r.specs?.masonry ?? "clay_brick",
    concreteGrade: r.specs?.concreteGrade ?? "M20",
  };
  const rccSpec = RCC_SPECS[specs.concreteGrade];
  const masSpec = MASONRY_SPECS[specs.masonry];
  const masUnitRate = m[masSpec.rateKey] ?? m.brick;

  const lines: BoqLine[] = [];
  const add = (l: Omit<BoqLine, "amount">) => {
    if (l.qty <= 0.0001) return;
    lines.push({ ...l, amount: Math.round(l.qty * l.rate) });
  };

  // Composite rates from consumption × material price + labour
  const rccRate =
    rccSpec.cementBag * m.cementBag +
    rccSpec.sandM3 * m.sandM3 +
    rccSpec.aggregateM3 * m.aggregateM3 +
    rccSpec.steelKg * m.steelKg +
    r.labour.rccM3;
  const brickRateM3 =
    masSpec.unitsPerM3 * masUnitRate +
    masSpec.cementBagPerM3 * m.cementBag +
    masSpec.sandM3PerM3 * m.sandM3;
  const plasterIntRate =
    CONSUMPTION.plasterInt.cementBag * masSpec.plasterFactor * m.cementBag +
    CONSUMPTION.plasterInt.sandM3 * masSpec.plasterFactor * m.sandM3 +
    r.labour.plasterIntM2;
  const plasterExtRate =
    CONSUMPTION.plasterExt.cementBag * masSpec.plasterFactor * m.cementBag +
    CONSUMPTION.plasterExt.sandM3 * masSpec.plasterFactor * m.sandM3 +
    r.labour.plasterExtM2;

  const sum = <K extends keyof (typeof t.floors)[number]>(k: K) =>
    t.floors.reduce((s, f) => s + (f[k] as unknown as number), 0);

  // 1. Substructure
  const foundationRcc = t.groundBuiltUpM2 * CONSUMPTION.foundationRccPerM2;
  add({ group: "Substructure", item: "Excavation, PCC and backfilling", qty: t.groundBuiltUpM2, unit: "m²", rate: r.labour.excavationM2, basis: "allowance", note: "per m² of ground floor built-up" });
  add({ group: "Substructure", item: `RCC footings and plinth beam (${specs.concreteGrade})`, qty: foundationRcc, unit: "m³", rate: rccRate, basis: "allowance", note: `${CONSUMPTION.foundationRccPerM2} m³ per m² of ground floor` });

  // 2. Superstructure RCC
  const slabM3 = t.floors.reduce((s, f) => s + f.builtUpM2 * f.slabThickness, 0);
  const frameM3 = slabM3 * CONSUMPTION.frameFractionOfSlab;
  add({ group: "RCC frame", item: `RCC roof/floor slabs (${specs.concreteGrade})`, qty: slabM3, unit: "m³", rate: rccRate, basis: "measured", note: "built-up area × slab thickness, per floor" });
  add({ group: "RCC frame", item: `RCC columns, beams, lintels and sunshades (${specs.concreteGrade})`, qty: frameM3, unit: "m³", rate: rccRate, basis: "allowance", note: `${Math.round(CONSUMPTION.frameFractionOfSlab * 100)}% of slab concrete` });
  add({ group: "RCC frame", item: "Staircase (RCC, finished)", qty: sum("staircases"), unit: "nos", rate: r.staircaseEach, basis: "measured" });

  // 3. Masonry
  add({
    group: "Masonry",
    item: `${masSpec.itemPrefix} 230 mm (9")`,
    qty: sum("brick230M3"),
    unit: "m³",
    rate: brickRateM3 + r.labour.brick230M3 * masSpec.labourFactor,
    basis: "measured",
    note: "net of door and window openings",
  });
  add({
    group: "Masonry",
    item: `${masSpec.itemPrefix} 115 mm (4.5")`,
    qty: sum("brick115M2"),
    unit: "m²",
    rate: brickRateM3 * 0.115 + r.labour.brick115M2 * masSpec.labourFactor,
    basis: "measured",
    note: "net of openings",
  });

  const top = t.floors[t.floors.length - 1];
  const parapetM2 = top ? top.extWallLen * CONSUMPTION.parapetHeightM : 0;
  add({
    group: "Masonry",
    item: `Roof parapet ${CONSUMPTION.parapetHeightM} m high, 115 mm, plastered both sides`,
    qty: parapetM2,
    unit: "m²",
    rate: brickRateM3 * 0.115 + r.labour.brick115M2 * masSpec.labourFactor + plasterExtRate * 2,
    basis: "measured",
    note: "length of top floor external walls",
  });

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
  const rccSuperM3 = slabM3 + frameM3;
  const rccTotal = foundationRcc + rccSuperM3;
  const brickM3 = sum("brick230M3") + (sum("brick115M2") + parapetM2) * 0.115;
  const floorM2 = Object.values(floorTotals).reduce((s, v) => s + (v ?? 0), 0);
  const plasterIntM2 = sum("plasterIntM2");
  const plasterExtM2 = sum("plasterExtM2");
  const plasterCement =
    (plasterIntM2 * CONSUMPTION.plasterInt.cementBag + plasterExtM2 * CONSUMPTION.plasterExt.cementBag) *
    masSpec.plasterFactor;
  const plasterSand =
    (plasterIntM2 * CONSUMPTION.plasterInt.sandM3 + plasterExtM2 * CONSUMPTION.plasterExt.sandM3) *
    masSpec.plasterFactor;

  const materials: MaterialSummary = {
    cementBags: Math.ceil(
      rccTotal * rccSpec.cementBag +
        brickM3 * masSpec.cementBagPerM3 +
        plasterCement +
        floorM2 * CONSUMPTION.flooringBed.cementBag
    ),
    steelKg: Math.ceil(rccTotal * rccSpec.steelKg),
    sandM3:
      rccTotal * rccSpec.sandM3 +
      brickM3 * masSpec.sandM3PerM3 +
      plasterSand +
      floorM2 * CONSUMPTION.flooringBed.sandM3,
    aggregateM3: rccTotal * rccSpec.aggregateM3,
    bricks: Math.ceil(brickM3 * masSpec.unitsPerM3),
    masonryUnitLabel: masSpec.unitLabel,
  };

  // Stage-wise construction cash flow & procurement schedule (7 stages)
  const groupSum = (g: string) =>
    lines.filter((l) => l.group === g).reduce((s, l) => s + l.amount, 0);
  const mult = subtotal > 0 ? total / subtotal : 1;
  const servicesAmt = groupSum("Services");
  const scaleFactor = Math.max(0.75, Math.min(2.2, (t.builtUpM2 * SQFT_PER_M2) / 2000));
  const floorMult = Math.max(1, t.floors.length * 0.45 + 0.55);

  const rawStages = [
    {
      name: "1. Excavation, Foundation & Plinth",
      rawAmt: groupSum("Substructure"),
      dur: Math.max(3, Math.round(4 * scaleFactor)),
      cement: Math.ceil(foundationRcc * rccSpec.cementBag),
      steel: Math.ceil(foundationRcc * rccSpec.steelKg),
      sand: foundationRcc * rccSpec.sandM3,
      agg: foundationRcc * rccSpec.aggregateM3,
      mas: 0,
    },
    {
      name: "2. RCC Frame & Roof Slabs",
      rawAmt: groupSum("RCC frame"),
      dur: Math.max(4, Math.round(6 * floorMult)),
      cement: Math.ceil(rccSuperM3 * rccSpec.cementBag),
      steel: Math.ceil(rccSuperM3 * rccSpec.steelKg),
      sand: rccSuperM3 * rccSpec.sandM3,
      agg: rccSuperM3 * rccSpec.aggregateM3,
      mas: 0,
    },
    {
      name: "3. Masonry & Parapet Walls",
      rawAmt: groupSum("Masonry"),
      dur: Math.max(2, Math.round(4 * floorMult)),
      cement: Math.ceil(brickM3 * masSpec.cementBagPerM3),
      steel: 0,
      sand: brickM3 * masSpec.sandM3PerM3,
      agg: 0,
      mas: materials.bricks,
    },
    {
      name: "4. Plastering & Waterproofing",
      rawAmt: groupSum("Plastering") + groupSum("Roof"),
      dur: Math.max(2, Math.round(3 * floorMult)),
      cement: Math.ceil(plasterCement),
      steel: 0,
      sand: plasterSand,
      agg: 0,
      mas: 0,
    },
    {
      name: "5. Doors, Windows & MEP Rough-In",
      rawAmt: groupSum("Doors & windows") + servicesAmt * 0.55,
      dur: Math.max(2, Math.round(3 * scaleFactor)),
      cement: 0,
      steel: 0,
      sand: 0,
      agg: 0,
      mas: 0,
    },
    {
      name: "6. Flooring & Tiling",
      rawAmt: groupSum("Flooring"),
      dur: Math.max(2, Math.round(3 * floorMult)),
      cement: Math.ceil(floorM2 * CONSUMPTION.flooringBed.cementBag),
      steel: 0,
      sand: floorM2 * CONSUMPTION.flooringBed.sandM3,
      agg: 0,
      mas: 0,
    },
    {
      name: "7. MEP Finishing, Painting & Handover",
      rawAmt: groupSum("Painting") + servicesAmt * 0.45,
      dur: Math.max(2, Math.round(3 * scaleFactor)),
      cement: 0,
      steel: 0,
      sand: 0,
      agg: 0,
      mas: 0,
    },
  ];

  let weekCursor = 1;
  let runningAmt = 0;
  const stages: CashFlowStage[] = rawStages.map((s, idx) => {
    const isLast = idx === rawStages.length - 1;
    const amount = isLast ? Math.max(0, total - runningAmt) : Math.round(s.rawAmt * mult);
    runningAmt += amount;
    const startWeek = weekCursor;
    const endWeek = startWeek + s.dur - 1;
    weekCursor = endWeek + 1;
    return {
      index: idx + 1,
      name: s.name,
      startWeek,
      endWeek,
      durationWeeks: s.dur,
      amount,
      pct: total > 0 ? Math.round((amount / total) * 1000) / 10 : 0,
      cumulativeAmount: runningAmt,
      cumulativePct: isLast ? (total > 0 ? 100 : 0) : total > 0 ? Math.round((runningAmt / total) * 1000) / 10 : 0,
      cementBags: s.cement,
      steelKg: s.steel,
      sandM3: Math.round(s.sand * 10) / 10,
      aggregateM3: Math.round(s.agg * 10) / 10,
      masonryUnits: s.mas,
    };
  });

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
    specs,
    stages,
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
  const mas = MASONRY_SPECS[e.specs.masonry];
  const rcc = RCC_SPECS[e.specs.concreteGrade];
  const rows = [
    ["Spec", `${mas.label} | ${rcc.label}`],
    [],
    ["Group", "Item", "Quantity", "Unit", "Rate (INR)", "Amount (INR)", "Basis", "Note"],
  ];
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
  rows.push(["Materials", `${e.materials.masonryUnitLabel} (nos)`, String(e.materials.bricks)]);
  rows.push([]);
  rows.push(["Stage", "Weeks", "Amount (INR)", "Share %", "Cumulative %", "Cement (bags)", "Steel (kg)", "Sand (m³)", "Aggregate (m³)", e.materials.masonryUnitLabel]);
  for (const st of e.stages) {
    rows.push([
      st.name,
      `W${st.startWeek}-W${st.endWeek}`,
      String(st.amount),
      String(st.pct),
      String(st.cumulativePct),
      String(st.cementBags),
      String(st.steelKg),
      st.sandM3.toFixed(1),
      st.aggregateM3.toFixed(1),
      String(st.masonryUnits),
    ]);
  }
  return rows.map((r) => r.map((c) => (/[",\n]/.test(c ?? "") ? `"${String(c).replace(/"/g, '""')}"` : c ?? "")).join(",")).join("\n");
}

export const SQFT = SQFT_PER_M2;
