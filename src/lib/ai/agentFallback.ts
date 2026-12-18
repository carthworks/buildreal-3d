import {
  AgentAction,
  AgentId,
  AgentResponse,
} from "@/lib/ai/agentContract";
import {
  DEFAULT_RATES,
  EstimateRates,
  SQFT,
  buildEstimate,
  inr,
  inrShort,
} from "@/lib/analysis/estimate";
import { takeoffProject } from "@/lib/analysis/takeoff";
import { ZONE_NAMES, analyseProject } from "@/lib/analysis/vastu";
import type { RoomRect } from "@/lib/planSynthesis";
import { ftToM } from "@/lib/utils";
import {
  BuildingProject,
  ExteriorMaterialType,
  FloorData,
  InteriorFloorMaterialType,
  LightingPreset,
  RoofStyle,
  RoomType,
  WallElement,
} from "@/types/building";

export interface StyleTheme {
  id: string;
  name: string;
  tagline: string;
  keywords: string[];
  exterior: {
    wallMaterial: ExteriorMaterialType;
    wallColor: string;
    accentMaterial: ExteriorMaterialType;
    accentColor: string;
    trimColor: string;
    roofStyle: RoofStyle;
    roofColor: string;
    railingStyle: "glass" | "metal" | "wood_metal";
    windowFrameColor: string;
  };
  flooring: {
    living: InteriorFloorMaterialType;
    bedroom: InteriorFloorMaterialType;
    kitchen: InteriorFloorMaterialType;
    bathroom: InteriorFloorMaterialType;
  };
  lighting: LightingPreset;
}

export const STYLE_THEMES: StyleTheme[] = [
  {
    id: "warm-modern-indian",
    name: "Warm Modern Indian",
    tagline: "Ivory plaster, warm teak accents, marble living & walnut bedrooms",
    keywords: ["indian", "warm", "modern", "teak", "marble", "ivory"],
    exterior: {
      wallMaterial: "plaster",
      wallColor: "#efe5d6",
      accentMaterial: "wood",
      accentColor: "#8d603d",
      trimColor: "#d9ccb9",
      roofStyle: "modern_overhang",
      roofColor: "#4b433c",
      railingStyle: "wood_metal",
      windowFrameColor: "#332a24",
    },
    flooring: {
      living: "marble",
      bedroom: "wood_plank",
      kitchen: "granite",
      bathroom: "bathroom_tile",
    },
    lighting: "evening",
  },
  {
    id: "minimalist-contemporary",
    name: "Minimalist Contemporary",
    tagline: "Crisp white plaster, charcoal concrete accents, flat parapet & glass",
    keywords: ["minimal", "minimalist", "contemporary", "sleek", "concrete", "glass", "white"],
    exterior: {
      wallMaterial: "plaster",
      wallColor: "#f2f2ef",
      accentMaterial: "concrete",
      accentColor: "#52555c",
      trimColor: "#2c3038",
      roofStyle: "flat_parapet",
      roofColor: "#3b3f47",
      railingStyle: "glass",
      windowFrameColor: "#1f2329",
    },
    flooring: {
      living: "ceramic_tile",
      bedroom: "wood_plank",
      kitchen: "ceramic_tile",
      bathroom: "bathroom_tile",
    },
    lighting: "day",
  },
  {
    id: "japandi-calm",
    name: "Japandi Calm",
    tagline: "Muted sand plaster, pale timber slats, soft overhang & serene wood floors",
    keywords: ["japandi", "zen", "calm", "japanese", "scandi", "nordic", "timber"],
    exterior: {
      wallMaterial: "plaster",
      wallColor: "#e8e0d5",
      accentMaterial: "wood",
      accentColor: "#b68d62",
      trimColor: "#cabfa8",
      roofStyle: "modern_overhang",
      roofColor: "#584f45",
      railingStyle: "wood_metal",
      windowFrameColor: "#3d352d",
    },
    flooring: {
      living: "wood_plank",
      bedroom: "wood_plank",
      kitchen: "ceramic_tile",
      bathroom: "bathroom_tile",
    },
    lighting: "evening",
  },
  {
    id: "chettinad-heritage",
    name: "Chettinad Heritage",
    tagline: "Exposed terracotta brick, cream lime trim, pitched clay tile roof & granite",
    keywords: ["chettinad", "heritage", "traditional", "brick", "terracotta", "courtyard", "pitched"],
    exterior: {
      wallMaterial: "brick",
      wallColor: "#a84c3a",
      accentMaterial: "stone",
      accentColor: "#8b7968",
      trimColor: "#f3e7d3",
      roofStyle: "pitched_tile",
      roofColor: "#8c3b2b",
      railingStyle: "metal",
      windowFrameColor: "#4a2e1d",
    },
    flooring: {
      living: "granite",
      bedroom: "ceramic_tile",
      kitchen: "granite",
      bathroom: "bathroom_tile",
    },
    lighting: "sunset",
  },
  {
    id: "coastal-mediterranean",
    name: "Coastal Mediterranean",
    tagline: "Sunlit chalk plaster, limestone accents & clay tiled roof",
    keywords: ["coastal", "mediterranean", "beach", "villa", "stone", "resort", "tropical"],
    exterior: {
      wallMaterial: "plaster",
      wallColor: "#f7f5f0",
      accentMaterial: "stone",
      accentColor: "#cfc6b8",
      trimColor: "#e5dccb",
      roofStyle: "pitched_tile",
      roofColor: "#b85a3a",
      railingStyle: "wood_metal",
      windowFrameColor: "#4d453b",
    },
    flooring: {
      living: "marble",
      bedroom: "ceramic_tile",
      kitchen: "ceramic_tile",
      bathroom: "bathroom_tile",
    },
    lighting: "day",
  },
];

export interface ProjectDigest {
  projectName: string;
  northAngleDeg: number;
  floorCount: number;
  builtUpSqFt: number;
  carpetSqFt: number;
  exterior: {
    wallMaterial: string;
    wallColor: string;
    accentMaterial: string;
    roofStyle: string;
  };
  lightingPreset: string;
  floors: {
    name: string;
    level: number;
    rooms: {
      name: string;
      type: RoomType;
      widthM: number;
      depthM: number;
      areaSqFt: number;
      floorMaterial: InteriorFloorMaterialType;
    }[];
  }[];
  vastu: {
    score: number;
    goodCount: number;
    okItems: string[];
    avoidItems: { name: string; zone: string; advice: string }[];
  };
  daylightAlerts: string[];
  estimate: {
    totalInr: number;
    perSqFtInr: number;
    topGroups: { group: string; amountInr: number }[];
    flooringBreakdown: { finish: string; qtyM2: number; amountInr: number }[];
    materials: {
      cementBags: number;
      steelKg: number;
      sandM3: number;
      aggregateM3: number;
      bricks: number;
    };
  };
}

const HABITABLE_TYPES = new Set<RoomType>(["living", "bedroom", "kitchen", "dining"]);

function wallTouchesRoom(wall: WallElement, b: { minX: number; maxX: number; minZ: number; maxZ: number }): boolean {
  const tol = 0.45;
  const wMinX = Math.min(wall.start[0], wall.end[0]);
  const wMaxX = Math.max(wall.start[0], wall.end[0]);
  const wMinZ = Math.min(wall.start[1], wall.end[1]);
  const wMaxZ = Math.max(wall.start[1], wall.end[1]);
  return (
    wMaxX >= b.minX - tol &&
    wMinX <= b.maxX + tol &&
    wMaxZ >= b.minZ - tol &&
    wMinZ <= b.maxZ + tol
  );
}

function collectDaylightAlerts(floors: FloorData[]): string[] {
  const alerts: string[] = [];
  for (const f of floors) {
    const windowWallIds = new Set(
      f.openings.filter((o) => o.type === "window").map((o) => o.wallId)
    );
    for (const r of f.rooms) {
      const w = Math.max(0, r.bounds.maxX - r.bounds.minX);
      const d = Math.max(0, r.bounds.maxZ - r.bounds.minZ);
      const areaM2 = w * d;
      if (HABITABLE_TYPES.has(r.type)) {
        const hasWindow = f.walls.some(
          (wall) => windowWallIds.has(wall.id) && wallTouchesRoom(wall, r.bounds)
        );
        if (!hasWindow && f.walls.length > 0) {
          alerts.push(`${f.name} · ${r.name}: no window detected on bounding walls`);
        }
      }
      if ((r.type === "bedroom" || r.type === "living") && areaM2 > 0 && areaM2 < 6) {
        alerts.push(`${f.name} · ${r.name}: compact footprint (${(areaM2 * SQFT).toFixed(0)} sq ft)`);
      }
      if (r.type === "kitchen" && areaM2 > 0 && areaM2 < 4) {
        alerts.push(`${f.name} · ${r.name}: tight kitchen area (${(areaM2 * SQFT).toFixed(0)} sq ft)`);
      }
    }
  }
  return alerts.slice(0, 8);
}

export function buildProjectDigest(
  project: BuildingProject,
  rates: EstimateRates = DEFAULT_RATES
): ProjectDigest {
  const takeoff = takeoffProject(project);
  const est = buildEstimate(takeoff, rates);
  const vastu = analyseProject(project);

  const groupTotals = new Map<string, number>();
  for (const line of est.lines) {
    groupTotals.set(line.group, (groupTotals.get(line.group) ?? 0) + line.amount);
  }
  const topGroups = [...groupTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([group, amountInr]) => ({ group, amountInr }));

  const flooringBreakdown = est.lines
    .filter((l) => l.group === "Flooring")
    .map((l) => ({
      finish: l.item,
      qtyM2: Number(l.qty.toFixed(1)),
      amountInr: l.amount,
    }));

  return {
    projectName: project.name,
    northAngleDeg: project.site?.northAngleDeg ?? 0,
    floorCount: project.floors.length,
    builtUpSqFt: Math.round(est.builtUpM2 * SQFT),
    carpetSqFt: Math.round(est.carpetM2 * SQFT),
    exterior: {
      wallMaterial: project.exterior.wallMaterial,
      wallColor: project.exterior.wallColor,
      accentMaterial: project.exterior.accentMaterial,
      roofStyle: project.exterior.roofStyle,
    },
    lightingPreset: project.lighting.preset,
    floors: [...project.floors]
      .sort((a, b) => a.level - b.level)
      .map((f) => ({
        name: f.name,
        level: f.level,
        rooms: f.rooms.map((r) => {
          const w = Number(Math.max(0, r.bounds.maxX - r.bounds.minX).toFixed(2));
          const d = Number(Math.max(0, r.bounds.maxZ - r.bounds.minZ).toFixed(2));
          return {
            name: r.name,
            type: r.type,
            widthM: w,
            depthM: d,
            areaSqFt: Math.round(w * d * SQFT),
            floorMaterial: r.floorMaterial,
          };
        }),
      })),
    vastu: {
      score: vastu.score,
      goodCount: vastu.items.filter((i) => i.verdict === "good").length,
      okItems: vastu.items
        .filter((i) => i.verdict === "ok")
        .map((i) => `${i.name} (${ZONE_NAMES[i.zone]})`)
        .slice(0, 6),
      avoidItems: vastu.items
        .filter((i) => i.verdict === "avoid")
        .map((i) => ({
          name: i.name,
          zone: ZONE_NAMES[i.zone],
          advice: i.advice,
        })),
    },
    daylightAlerts: collectDaylightAlerts(project.floors),
    estimate: {
      totalInr: est.total,
      perSqFtInr: est.perSqFt,
      topGroups,
      flooringBreakdown,
      materials: {
        cementBags: est.materials.cementBags,
        steelKg: est.materials.steelKg,
        sandM3: Number(est.materials.sandM3.toFixed(1)),
        aggregateM3: Number(est.materials.aggregateM3.toFixed(1)),
        bricks: est.materials.bricks,
      },
    },
  };
}

const r2 = (v: number) => Number(v.toFixed(2));

function makeRect(
  name: string,
  type: RoomType,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): RoomRect {
  return { name, type, minX: r2(minX), maxX: r2(maxX), minZ: r2(minZ), maxZ: r2(maxZ) };
}

function parseFacingNorthAngle(lower: string): number | undefined {
  if (/\beast[\s-]?facing\b|\bfacing\s+east\b/.test(lower)) return 270;
  if (/\bwest[\s-]?facing\b|\bfacing\s+west\b/.test(lower)) return 90;
  if (/\bsouth[\s-]?facing\b|\bfacing\s+south\b/.test(lower)) return 180;
  if (/\bnorth[\s-]?facing\b|\bfacing\s+north\b/.test(lower)) return 0;
  return undefined;
}

export function synthesizePresetFloor(prompt: string): {
  title: string;
  rooms: RoomRect[];
  northAngleDeg?: number;
  summary: string;
} {
  const lower = prompt.toLowerCase();

  let bhk = 3;
  const bhkMatch = lower.match(/\b([1-4])\s*bhk\b/);
  if (bhkMatch) {
    bhk = Number(bhkMatch[1]);
  } else if (/\bstudio\b|\b1\s*bed/.test(lower)) {
    bhk = 1;
  } else if (/\b2\s*bed/.test(lower)) {
    bhk = 2;
  } else if (/\b4\s*bed|\bvilla\b/.test(lower)) {
    bhk = 4;
  }

  let widthM = bhk === 1 ? 6.8 : bhk === 2 ? 8.4 : bhk === 3 ? 9.8 : 11.4;
  let depthM = bhk === 1 ? 7.4 : bhk === 2 ? 9.8 : bhk === 3 ? 11.0 : 12.2;

  const plotMatch = lower.match(/(\d{2,3})\s*(?:'|ft)?\s*[x×*]\s*(\d{2,3})\s*(?:'|ft)?/);
  if (plotMatch) {
    const plotW = Number(plotMatch[1]);
    const plotD = Number(plotMatch[2]);
    // Apply compact residential setback (~84% width, ~82% depth)
    widthM = Math.max(5.5, Math.min(16, ftToM(plotW) * 0.84));
    depthM = Math.max(6.5, Math.min(18, ftToM(plotD) * 0.82));
  } else {
    const sqftMatch = lower.match(/(\d{3,4})\s*(?:sq\.?\s*ft|sqft|sft)\b/);
    if (sqftMatch) {
      const targetM2 = Math.max(45, Math.min(340, Number(sqftMatch[1]) / SQFT));
      const aspect = 1.12;
      widthM = Math.max(5.5, Math.min(16, Math.sqrt(targetM2 / aspect)));
      depthM = Math.max(6.5, Math.min(18, widthM * aspect));
    }
  }

  const wantsParking = /\bparking\b|\bcar\b|\bgarage\b|\bporch\b/.test(lower) || bhk >= 2;
  const wantsUtility = /\butility\b|\bwash\b/.test(lower) || bhk >= 3;
  const wantsPooja = /\bpooja\b|\bpuja\b|\bprayer\b/.test(lower);
  const wantsBalcony = /\bbalcony\b|\bveranda\b|\bporch\b/.test(lower);

  const x0 = -widthM / 2;
  const xEnd = widthM / 2;
  const z0 = -depthM / 2;
  const zEnd = depthM / 2;

  const rooms: RoomRect[] = [];

  if (bhk === 1) {
    const zSplit = z0 + depthM * 0.48;
    const xBed = x0 + widthM * 0.68;
    rooms.push(makeRect("Master Bedroom", "bedroom", x0, xBed, z0, zSplit));
    rooms.push(makeRect("Bathroom", "bathroom", xBed, xEnd, z0, zSplit));

    const xLiving = x0 + widthM * 0.58;
    rooms.push(makeRect("Living Room", "living", x0, xLiving, zSplit, zEnd));
    if (wantsBalcony) {
      const zKit = zSplit + (zEnd - zSplit) * 0.68;
      rooms.push(makeRect("Kitchen", "kitchen", xLiving, xEnd, zSplit, zKit));
      rooms.push(makeRect("Balcony", "balcony", xLiving, xEnd, zKit, zEnd));
    } else {
      rooms.push(makeRect("Kitchen", "kitchen", xLiving, xEnd, zSplit, zEnd));
    }
  } else if (bhk === 2) {
    const z1 = z0 + depthM * 0.36;
    const z2 = z0 + depthM * 0.66;
    const xMid = x0 + widthM * 0.5;
    rooms.push(makeRect("Master Bedroom", "bedroom", x0, xMid, z0, z1));
    rooms.push(makeRect("Bedroom 2", "bedroom", xMid, xEnd, z0, z1));

    const xBath = x0 + widthM * 0.28;
    const xDining = x0 + widthM * 0.64;
    rooms.push(makeRect("Common Bath", "bathroom", x0, xBath, z1, z2));
    rooms.push(makeRect(wantsPooja ? "Dining & Pooja" : "Dining Hall", "dining", xBath, xDining, z1, z2));
    if (wantsUtility) {
      const zKit = z1 + (z2 - z1) * 0.66;
      rooms.push(makeRect("Kitchen", "kitchen", xDining, xEnd, z1, zKit));
      rooms.push(makeRect("Utility", "utility", xDining, xEnd, zKit, z2));
    } else {
      rooms.push(makeRect("Kitchen", "kitchen", xDining, xEnd, z1, z2));
    }

    if (wantsParking) {
      const xPark = x0 + widthM * 0.64;
      rooms.push(makeRect("Living Room", "living", x0, xPark, z2, zEnd));
      rooms.push(makeRect("Car Parking", "parking", xPark, xEnd, z2, zEnd));
    } else {
      rooms.push(makeRect("Living Room", "living", x0, xEnd, z2, zEnd));
    }
  } else if (bhk === 3) {
    const z1 = z0 + depthM * 0.36;
    const z2 = z0 + depthM * 0.67;

    const x1 = x0 + widthM * 0.42;
    const x2 = x0 + widthM * 0.60;
    rooms.push(makeRect("Master Bedroom", "bedroom", x0, x1, z0, z1));
    rooms.push(makeRect("Master Bath", "bathroom", x1, x2, z0, z1));
    rooms.push(makeRect("Bedroom 2", "bedroom", x2, xEnd, z0, z1));

    const xm1 = x0 + widthM * 0.38;
    const xm2 = x0 + widthM * 0.70;
    rooms.push(makeRect("Bedroom 3", "bedroom", x0, xm1, z1, z2));
    rooms.push(makeRect(wantsPooja ? "Dining & Pooja" : "Dining & Passage", "dining", xm1, xm2, z1, z2));
    if (wantsUtility) {
      const zKit = z1 + (z2 - z1) * 0.68;
      rooms.push(makeRect("Kitchen", "kitchen", xm2, xEnd, z1, zKit));
      rooms.push(makeRect("Utility", "utility", xm2, xEnd, zKit, z2));
    } else {
      rooms.push(makeRect("Kitchen", "kitchen", xm2, xEnd, z1, z2));
    }

    const xf1 = x0 + widthM * 0.54;
    const xf2 = x0 + widthM * 0.70;
    rooms.push(makeRect("Living Room", "living", x0, xf1, z2, zEnd));
    rooms.push(makeRect("Common Bath", "bathroom", xf1, xf2, z2, zEnd));
    rooms.push(
      makeRect(
        wantsParking ? "Car Parking" : "Entrance Porch",
        wantsParking ? "parking" : "porch",
        xf2,
        xEnd,
        z2,
        zEnd
      )
    );
  } else {
    const z1 = z0 + depthM * 0.35;
    const z2 = z0 + depthM * 0.67;

    const x1 = x0 + widthM * 0.36;
    const x2 = x0 + widthM * 0.51;
    const x3 = x0 + widthM * 0.66;
    rooms.push(makeRect("Master Bedroom", "bedroom", x0, x1, z0, z1));
    rooms.push(makeRect("Master Bath", "bathroom", x1, x2, z0, z1));
    rooms.push(makeRect("Common Bath", "bathroom", x2, x3, z0, z1));
    rooms.push(makeRect("Bedroom 2", "bedroom", x3, xEnd, z0, z1));

    const xm1 = x0 + widthM * 0.33;
    const xm2 = x0 + widthM * 0.68;
    rooms.push(makeRect("Bedroom 3", "bedroom", x0, xm1, z1, z2));
    rooms.push(makeRect(wantsPooja ? "Dining & Pooja" : "Dining Hall", "dining", xm1, xm2, z1, z2));
    if (wantsUtility) {
      const zKit = z1 + (z2 - z1) * 0.68;
      rooms.push(makeRect("Kitchen", "kitchen", xm2, xEnd, z1, zKit));
      rooms.push(makeRect("Utility", "utility", xm2, xEnd, zKit, z2));
    } else {
      rooms.push(makeRect("Kitchen", "kitchen", xm2, xEnd, z1, z2));
    }

    const xf1 = x0 + widthM * 0.33;
    const xf2 = x0 + widthM * 0.70;
    rooms.push(makeRect("Guest Bedroom", "bedroom", x0, xf1, z2, zEnd));
    rooms.push(makeRect("Living Room", "living", xf1, xf2, z2, zEnd));
    rooms.push(
      makeRect(
        wantsParking ? "Car Parking" : "Sit-Out Porch",
        wantsParking ? "parking" : "porch",
        xf2,
        xEnd,
        z2,
        zEnd
      )
    );
  }

  const northAngleDeg = parseFacingNorthAngle(lower);
  const approxSqFt = Math.round(widthM * depthM * SQFT);
  const title = `${bhk}BHK Ground Floor`;
  const facingText =
    northAngleDeg === 270
      ? " (East-facing)"
      : northAngleDeg === 90
      ? " (West-facing)"
      : northAngleDeg === 180
      ? " (South-facing)"
      : northAngleDeg === 0
      ? " (North-facing)"
      : "";

  return {
    title,
    rooms,
    northAngleDeg,
    summary: `Synthesized a ${bhk}BHK layout${facingText} (~${approxSqFt} sq ft, ${rooms.length} spaces) in deterministic offline mode.`,
  };
}

function matchStyleTheme(prompt: string, project: BuildingProject): StyleTheme {
  const lower = prompt.toLowerCase();
  for (const theme of STYLE_THEMES) {
    if (theme.keywords.some((kw) => lower.includes(kw))) {
      return theme;
    }
  }
  const currentIdx = STYLE_THEMES.findIndex(
    (t) =>
      t.exterior.wallMaterial === project.exterior.wallMaterial &&
      t.exterior.roofStyle === project.exterior.roofStyle
  );
  return STYLE_THEMES[(currentIdx + 1) % STYLE_THEMES.length];
}

function parseDesignEdits(prompt: string): { actions: AgentAction[]; notes: string[] } {
  const lower = prompt.toLowerCase();
  const actions: AgentAction[] = [];
  const notes: string[] = [];

  const extPatch: Extract<AgentAction, { type: "update_exterior" }> = {
    type: "update_exterior",
  };

  if (/\bbrick\b/.test(lower)) {
    extPatch.wallMaterial = "brick";
    extPatch.wallColor = "#a84c3a";
    notes.push("Switched exterior walls to exposed brick.");
  } else if (/\bstone\b/.test(lower)) {
    extPatch.wallMaterial = "stone";
    extPatch.wallColor = "#b5aba0";
    notes.push("Switched exterior walls to natural stone.");
  } else if (/\bconcrete\b/.test(lower)) {
    extPatch.wallMaterial = "concrete";
    extPatch.wallColor = "#9ba0a6";
    notes.push("Switched exterior walls to architectural concrete.");
  } else if (/\bwood\b|\btimber\b/.test(lower) && !/\bfloor\b/.test(lower)) {
    extPatch.accentMaterial = "wood";
    extPatch.accentColor = "#8d603d";
    notes.push("Applied warm wood cladding accent.");
  } else if (/\bplaster\b|\bstucco\b/.test(lower)) {
    extPatch.wallMaterial = "plaster";
    extPatch.wallColor = "#f0eae0";
    notes.push("Switched exterior walls to smooth plaster.");
  }

  if (/\bpitch(?:ed)?\b|\btile\s*roof\b|\bsloped\b/.test(lower)) {
    extPatch.roofStyle = "pitched_tile";
    extPatch.roofColor = "#8c3b2b";
    notes.push("Changed roof to pitched clay tiles.");
  } else if (/\bflat\b|\bparapet\b/.test(lower)) {
    extPatch.roofStyle = "flat_parapet";
    notes.push("Changed roof to flat parapet.");
  } else if (/\boverhang\b|\bmodern\s*roof\b/.test(lower)) {
    extPatch.roofStyle = "modern_overhang";
    notes.push("Changed roof to modern overhang.");
  }

  if (/\bglass\s*rail/.test(lower)) {
    extPatch.railingStyle = "glass";
    notes.push("Set balcony railings to frameless glass.");
  }

  if (Object.keys(extPatch).length > 1) {
    actions.push(extPatch);
  }

  if (/\bnight\b/.test(lower)) {
    actions.push({ type: "set_lighting", preset: "night" });
    notes.push("Set lighting preset to Night.");
  } else if (/\bsunset\b|\bdusk\b/.test(lower)) {
    actions.push({ type: "set_lighting", preset: "sunset" });
    notes.push("Set lighting preset to Sunset / Dusk.");
  } else if (/\bevening\b/.test(lower)) {
    actions.push({ type: "set_lighting", preset: "evening" });
    notes.push("Set lighting preset to Evening.");
  } else if (/\bday\b|\bmorning\b|\bsunlight\b/.test(lower)) {
    actions.push({ type: "set_lighting", preset: "day" });
    notes.push("Set lighting preset to Day.");
  }

  const floorTarget: RoomType | "all" = /\bliving\b/.test(lower)
    ? "living"
    : /\bbedroom\b/.test(lower)
    ? "bedroom"
    : /\bkitchen\b/.test(lower)
    ? "kitchen"
    : /\bbath/.test(lower)
    ? "bathroom"
    : "all";

  if (/\bmarble\b/.test(lower)) {
    actions.push({ type: "set_room_floor", roomType: floorTarget, floorMaterial: "marble" });
    notes.push(`Set ${floorTarget} flooring to marble.`);
  } else if (/\bwalnut\b|\bwood(?:en)?\s*floor|\bwood_plank\b|\bparquet\b/.test(lower)) {
    actions.push({ type: "set_room_floor", roomType: floorTarget, floorMaterial: "wood_plank" });
    notes.push(`Set ${floorTarget} flooring to wood plank.`);
  } else if (/\bgranite\b/.test(lower)) {
    actions.push({ type: "set_room_floor", roomType: floorTarget, floorMaterial: "granite" });
    notes.push(`Set ${floorTarget} flooring to granite.`);
  } else if (/\bceramic\b|\bvitrified\b|\btile\b/.test(lower) && !/\broof\b/.test(lower)) {
    actions.push({ type: "set_room_floor", roomType: floorTarget, floorMaterial: "ceramic_tile" });
    notes.push(`Set ${floorTarget} flooring to ceramic/vitrified tile.`);
  }

  const landscapePatch: Extract<AgentAction, { type: "update_landscaping" }> = {
    type: "update_landscaping",
  };
  if (/\btrees?\b/.test(lower)) landscapePatch.showTrees = !/\bhide\s+trees?|no\s+trees?\b/.test(lower);
  if (/\bgarden\b/.test(lower)) landscapePatch.showGarden = !/\bhide\s+garden|no\s+garden\b/.test(lower);
  if (/\blawn\b/.test(lower)) landscapePatch.showLawn = !/\bhide\s+lawn|no\s+lawn\b/.test(lower);
  if (/\boutdoor\s*lights?\b/.test(lower)) landscapePatch.showOutdoorLights = true;
  if (/\bneighbors?\b/.test(lower)) landscapePatch.showNeighbors = !/\bhide\s+neighbors?\b/.test(lower);
  if (Object.keys(landscapePatch).length > 1) {
    actions.push(landscapePatch);
    notes.push("Updated site landscaping visibility.");
  }

  if (/\bupper\s*floor\b|\bfirst\s*floor\b|\bsecond\s*floor\b|\badd\s+floor\b/.test(lower)) {
    actions.push({ type: "add_upper_floor", useTemplate: true });
    notes.push("Added a new upper floor from template.");
  }

  if (/\bfurnish\b|\bauto[\s-]?furnish\b/.test(lower)) {
    actions.push({ type: "auto_furnish" });
    notes.push("Re-ran auto-furnishing on the active floor.");
  }

  const facing = parseFacingNorthAngle(lower);
  if (facing !== undefined) {
    actions.push({ type: "update_site", northAngleDeg: facing });
    notes.push(`Oriented site North angle to ${facing}°.`);
  }

  return { actions, notes };
}

export function runDeterministicAgent(
  agent: AgentId,
  prompt: string,
  project: BuildingProject,
  rates: EstimateRates = DEFAULT_RATES
): AgentResponse {
  const digest = buildProjectDigest(project, rates);
  const lower = prompt.toLowerCase();

  if (agent === "design") {
    const wantsNewPlan =
      /\b([1-4])\s*bhk\b|\bplot\b|\bsq\.?\s*ft\b|\bsqft\b|\bcreate\b|\bgenerate\b|\bdesign\s+a\b|\bnew\s+plan\b|\b\d{2,3}\s*[x×*]\s*\d{2,3}\b/.test(
        lower
      );

    if (wantsNewPlan) {
      const synth = synthesizePresetFloor(prompt);
      const actions: AgentAction[] = [
        {
          type: "replace_floor_plan",
          title: synth.title,
          level: 0,
          rooms: synth.rooms,
          includeStairs: /\bduplex\b|\bstair\b|\b2\s*floor|\bg\+1\b/.test(lower),
        },
      ];
      if (synth.northAngleDeg !== undefined) {
        actions.push({ type: "update_site", northAngleDeg: synth.northAngleDeg });
      }
      if (/\bduplex\b|\b2\s*floor|\bg\+1\b/.test(lower)) {
        actions.push({ type: "add_upper_floor", useTemplate: true });
      }
      actions.push({ type: "set_camera", preset: "exterior" });

      return {
        summary: synth.summary,
        bullets: [
          `Spaces included: ${synth.rooms.map((r) => r.name).join(", ")}.`,
          "Click Apply to 3D Studio to build walls, doors, windows, and auto-furnish.",
          "Fine-tune any wall or opening afterward in the 2D Plan editor (Ctrl+Z undoes everything).",
        ],
        actions,
      };
    }

    const edits = parseDesignEdits(prompt);
    if (edits.actions.length > 0) {
      return {
        summary: `Prepared ${edits.actions.length} edit${edits.actions.length > 1 ? "s" : ""} for "${digest.projectName}" (${digest.builtUpSqFt} sq ft built-up).`,
        bullets: edits.notes,
        actions: edits.actions,
      };
    }

    return {
      summary: `"${digest.projectName}" currently has ${digest.floorCount} floor(s), ${digest.builtUpSqFt} sq ft built-up, ${digest.exterior.wallMaterial} exterior, and ${digest.lightingPreset} lighting.`,
      bullets: [
        'Try: "Create a 30x40 East-facing 3BHK with car parking and utility"',
        'Try: "Switch exterior to brick with pitched tile roof and sunset lighting"',
        'Try: "Turn living room floor to marble and add an upper floor"',
      ],
      actions: [],
    };
  }

  if (agent === "styler") {
    const theme = matchStyleTheme(prompt, project);
    const actions: AgentAction[] = [
      {
        type: "update_exterior",
        ...theme.exterior,
      },
      {
        type: "set_room_floor",
        roomType: "living",
        floorMaterial: theme.flooring.living,
      },
      {
        type: "set_room_floor",
        roomType: "dining",
        floorMaterial: theme.flooring.living,
      },
      {
        type: "set_room_floor",
        roomType: "bedroom",
        floorMaterial: theme.flooring.bedroom,
      },
      {
        type: "set_room_floor",
        roomType: "kitchen",
        floorMaterial: theme.flooring.kitchen,
      },
      {
        type: "set_lighting",
        preset: theme.lighting,
      },
      {
        type: "auto_furnish",
      },
    ];

    return {
      summary: `Prepared the "${theme.name}" material & lighting theme for "${digest.projectName}".`,
      bullets: [
        theme.tagline,
        `Exterior: ${theme.exterior.wallMaterial} (${theme.exterior.wallColor}) + ${theme.exterior.accentMaterial} accent + ${theme.exterior.roofStyle.replace(/_/g, " ")} roof.`,
        `Interiors: ${theme.flooring.living.replace(/_/g, " ")} living/dining, ${theme.flooring.bedroom.replace(/_/g, " ")} bedrooms, ${theme.flooring.kitchen.replace(/_/g, " ")} kitchen.`,
      ],
      actions,
    };
  }

  if (agent === "vastu") {
    const actions: AgentAction[] = [];
    const bullets: string[] = [];

    if (digest.vastu.avoidItems.length === 0) {
      bullets.push(
        `Zero Vastu "avoid" conflicts across ${digest.vastu.goodCount} ideal placements.`
      );
    } else {
      for (const item of digest.vastu.avoidItems.slice(0, 4)) {
        bullets.push(`Vastu fix — ${item.name} (${item.zone}): ${item.advice}`);
      }
    }

    if (digest.daylightAlerts.length === 0) {
      bullets.push("Daylight & sizing check: all habitable rooms have bounding windows and healthy proportions.");
    } else {
      for (const alert of digest.daylightAlerts.slice(0, 3)) {
        bullets.push(`Architecture check — ${alert}`);
      }
    }

    // Check if rotating North (0, 90, 180, 270) improves Vastu score
    let bestAngle = digest.northAngleDeg;
    let bestScore = digest.vastu.score;
    for (const candidate of [0, 90, 180, 270]) {
      const sim = analyseProject({ ...project, site: { northAngleDeg: candidate } });
      if (sim.score > bestScore) {
        bestScore = sim.score;
        bestAngle = candidate;
      }
    }

    const facing = parseFacingNorthAngle(lower);
    if (facing !== undefined && facing !== digest.northAngleDeg) {
      actions.push({ type: "update_site", northAngleDeg: facing });
      bullets.push(`Action ready: update North angle to ${facing}° as requested.`);
    } else if (
      bestAngle !== digest.northAngleDeg &&
      /\boptimi[sz]e|\bfix|\borient|\brotate|\bimprove\b/.test(lower)
    ) {
      actions.push({ type: "update_site", northAngleDeg: bestAngle });
      bullets.push(
        `Orientation insight: North at ${bestAngle}° increases Vastu score from ${digest.vastu.score}/100 to ${bestScore}/100.`
      );
    } else if (bestAngle !== digest.northAngleDeg) {
      bullets.push(
        `Tip: If plot orientation permits, North = ${bestAngle}° scores ${bestScore}/100 (currently ${digest.vastu.score}/100).`
      );
    }

    return {
      summary: `Vastu score for "${digest.projectName}" is ${digest.vastu.score}/100 (North at ${digest.northAngleDeg}°), with ${digest.vastu.avoidItems.length} Vastu conflict(s) and ${digest.daylightAlerts.length} daylight/sizing alert(s).`,
      bullets,
      actions,
    };
  }

  // BOQ & Value-Engineering Advisor
  const actions: AgentAction[] = [];
  const topLines = digest.estimate.topGroups
    .slice(0, 3)
    .map((g) => `${g.group}: ${inrShort(g.amountInr)}`)
    .join(" · ");

  const bullets: string[] = [
    `Estimated total: ${inr(digest.estimate.totalInr)} (${inr(digest.estimate.perSqFtInr)}/sq ft across ${digest.builtUpSqFt} sq ft built-up).`,
    `Top cost drivers: ${topLines || "N/A"}.`,
    `Key materials: ${digest.estimate.materials.cementBags} bags cement, ${digest.estimate.materials.steelKg} kg TMT steel, ${digest.estimate.materials.bricks.toLocaleString("en-IN")} bricks.`,
  ];

  // Simulate flooring value-engineering swap (marble / granite / wood_plank -> ceramic_tile)
  const altProject: BuildingProject = {
    ...project,
    floors: project.floors.map((f) => ({
      ...f,
      rooms: f.rooms.map((r) =>
        r.floorMaterial === "marble" ||
        r.floorMaterial === "granite" ||
        r.floorMaterial === "wood_plank"
          ? { ...r, floorMaterial: "ceramic_tile" }
          : r
      ),
    })),
  };
  const altEst = buildEstimate(takeoffProject(altProject), rates);
  const flooringSavings = digest.estimate.totalInr - altEst.total;
  if (flooringSavings > 1000) {
    bullets.push(
      `Value-engineering option: switching marble/granite/wood rooms to vitrified ceramic tiles saves ~${inr(flooringSavings)} (${inrShort(flooringSavings)}).`
    );
    actions.push({
      type: "set_room_floor",
      roomType: "all",
      floorMaterial: "ceramic_tile",
    });
  } else {
    bullets.push("Flooring already uses cost-efficient vitrified/ceramic tiles.");
  }

  return {
    summary: `BOQ summary for "${digest.projectName}": ${inrShort(digest.estimate.totalInr)} total at ${inr(digest.estimate.perSqFtInr)}/sq ft.`,
    bullets,
    actions,
  };
}
