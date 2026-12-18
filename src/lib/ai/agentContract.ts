import { z } from "zod/v4";
import { AI_ROOM_TYPES } from "@/lib/ai/planSemantics";
import {
  CameraPreset,
  ExteriorConfig,
  ExteriorMaterialType,
  InteriorFloorMaterialType,
  LightingPreset,
  RoofStyle,
  RoomType,
} from "@/types/building";

export const AGENT_IDS = ["design", "styler", "vastu", "boq"] as const;
export type AgentId = (typeof AGENT_IDS)[number];

export const EXTERIOR_MATERIALS = [
  "plaster",
  "paint",
  "brick",
  "stone",
  "wood",
  "concrete",
] as const satisfies readonly ExteriorMaterialType[];

export const INTERIOR_FLOOR_MATERIALS = [
  "marble",
  "wood_plank",
  "ceramic_tile",
  "bathroom_tile",
  "concrete_paver",
  "granite",
  "carpet",
] as const satisfies readonly InteriorFloorMaterialType[];

export const ROOF_STYLES = [
  "flat_parapet",
  "pitched_tile",
  "modern_overhang",
] as const satisfies readonly RoofStyle[];

export const RAILING_STYLES = [
  "glass",
  "metal",
  "wood_metal",
] as const satisfies readonly ExteriorConfig["railingStyle"][];

export const LIGHTING_PRESETS = [
  "day",
  "evening",
  "sunset",
  "night",
] as const satisfies readonly LightingPreset[];

export const CAMERA_PRESETS = [
  "exterior",
  "interior",
  "top",
  "front",
  "side",
  "isometric",
] as const satisfies readonly CameraPreset[];

export const ROOM_FLOOR_TARGETS = [
  ...AI_ROOM_TYPES,
  "all",
] as const satisfies readonly (RoomType | "all")[];

const updateExteriorSchema = z.object({
  type: z.literal("update_exterior"),
  wallMaterial: z.enum(EXTERIOR_MATERIALS).optional(),
  wallColor: z.string().optional(),
  accentMaterial: z.enum(EXTERIOR_MATERIALS).optional(),
  accentColor: z.string().optional(),
  trimColor: z.string().optional(),
  roofStyle: z.enum(ROOF_STYLES).optional(),
  roofColor: z.string().optional(),
  railingStyle: z.enum(RAILING_STYLES).optional(),
  windowFrameColor: z.string().optional(),
});

const setLightingSchema = z.object({
  type: z.literal("set_lighting"),
  preset: z.enum(LIGHTING_PRESETS),
});

const updateSiteSchema = z.object({
  type: z.literal("update_site"),
  northAngleDeg: z.number().min(0).max(359),
});

const updateLandscapingSchema = z.object({
  type: z.literal("update_landscaping"),
  showLawn: z.boolean().optional(),
  showTrees: z.boolean().optional(),
  showGarden: z.boolean().optional(),
  showBoundaryWall: z.boolean().optional(),
  showCompoundGate: z.boolean().optional(),
  showDriveway: z.boolean().optional(),
  showFootpath: z.boolean().optional(),
  showOutdoorLights: z.boolean().optional(),
  showNeighbors: z.boolean().optional(),
  boundaryWallColor: z.string().optional(),
});

const setRoomFloorSchema = z.object({
  type: z.literal("set_room_floor"),
  roomType: z.enum(ROOM_FLOOR_TARGETS),
  floorMaterial: z.enum(INTERIOR_FLOOR_MATERIALS),
  floorColor: z.string().optional(),
});

const addUpperFloorSchema = z.object({
  type: z.literal("add_upper_floor"),
  useTemplate: z.boolean(),
});

const autoFurnishSchema = z.object({
  type: z.literal("auto_furnish"),
});

const setCameraSchema = z.object({
  type: z.literal("set_camera"),
  preset: z.enum(CAMERA_PRESETS),
});

const planRoomSchema = z.object({
  name: z.string(),
  type: z.enum(AI_ROOM_TYPES),
  minX: z.number(),
  maxX: z.number(),
  minZ: z.number(),
  maxZ: z.number(),
});

const replaceFloorPlanSchema = z.object({
  type: z.literal("replace_floor_plan"),
  title: z.string(),
  level: z.number().int().min(0).max(4),
  rooms: z.array(planRoomSchema).min(2).max(24),
  includeStairs: z.boolean().optional(),
});

const guideActionSchema = z.discriminatedUnion("type", [
  updateExteriorSchema,
  setLightingSchema,
  updateSiteSchema,
  updateLandscapingSchema,
  setRoomFloorSchema,
  addUpperFloorSchema,
  autoFurnishSchema,
  setCameraSchema,
  replaceFloorPlanSchema,
]);

const agentResponseGuideSchema = z.object({
  summary: z.string().describe("Concise 1-3 sentence response grounded in the active project"),
  bullets: z.array(z.string()).max(8).describe("Key recommendations, findings, or metrics"),
  actions: z
    .array(guideActionSchema)
    .max(10)
    .describe("Optional executable edits the user can apply to the 3D building"),
});

export type AgentAction = z.infer<typeof guideActionSchema>;
export type AgentResponse = z.infer<typeof agentResponseGuideSchema>;

export const AGENT_RESPONSE_JSON_SCHEMA = z.toJSONSchema(
  agentResponseGuideSchema
) as Record<string, unknown>;

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function cleanHex(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return HEX_RE.test(trimmed) ? trimmed.toLowerCase() : undefined;
}

function clampCoord(n: number): number {
  return Math.max(-40, Math.min(40, Number(n.toFixed(2))));
}

function sanitizeAction(raw: unknown): AgentAction | null {
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>;
    if (rec.type === "update_site" && typeof rec.northAngleDeg === "number") {
      if (!Number.isFinite(rec.northAngleDeg)) return null;
      const deg = ((Math.round(rec.northAngleDeg) % 360) + 360) % 360;
      return { type: "update_site", northAngleDeg: deg };
    }
  }
  const parsed = guideActionSchema.safeParse(raw);
  if (!parsed.success) return null;
  const a = parsed.data;

  switch (a.type) {
    case "update_exterior": {
      const cleaned: AgentAction = {
        type: "update_exterior",
        ...(a.wallMaterial ? { wallMaterial: a.wallMaterial } : {}),
        ...(cleanHex(a.wallColor) ? { wallColor: cleanHex(a.wallColor) } : {}),
        ...(a.accentMaterial ? { accentMaterial: a.accentMaterial } : {}),
        ...(cleanHex(a.accentColor) ? { accentColor: cleanHex(a.accentColor) } : {}),
        ...(cleanHex(a.trimColor) ? { trimColor: cleanHex(a.trimColor) } : {}),
        ...(a.roofStyle ? { roofStyle: a.roofStyle } : {}),
        ...(cleanHex(a.roofColor) ? { roofColor: cleanHex(a.roofColor) } : {}),
        ...(a.railingStyle ? { railingStyle: a.railingStyle } : {}),
        ...(cleanHex(a.windowFrameColor) ? { windowFrameColor: cleanHex(a.windowFrameColor) } : {}),
      };
      return Object.keys(cleaned).length > 1 ? cleaned : null;
    }
    case "update_site": {
      if (!Number.isFinite(a.northAngleDeg)) return null;
      const deg = ((Math.round(a.northAngleDeg) % 360) + 360) % 360;
      return { type: "update_site", northAngleDeg: deg };
    }
    case "update_landscaping": {
      const cleaned: AgentAction = {
        type: "update_landscaping",
        ...(typeof a.showLawn === "boolean" ? { showLawn: a.showLawn } : {}),
        ...(typeof a.showTrees === "boolean" ? { showTrees: a.showTrees } : {}),
        ...(typeof a.showGarden === "boolean" ? { showGarden: a.showGarden } : {}),
        ...(typeof a.showBoundaryWall === "boolean" ? { showBoundaryWall: a.showBoundaryWall } : {}),
        ...(typeof a.showCompoundGate === "boolean" ? { showCompoundGate: a.showCompoundGate } : {}),
        ...(typeof a.showDriveway === "boolean" ? { showDriveway: a.showDriveway } : {}),
        ...(typeof a.showFootpath === "boolean" ? { showFootpath: a.showFootpath } : {}),
        ...(typeof a.showOutdoorLights === "boolean" ? { showOutdoorLights: a.showOutdoorLights } : {}),
        ...(typeof a.showNeighbors === "boolean" ? { showNeighbors: a.showNeighbors } : {}),
        ...(cleanHex(a.boundaryWallColor) ? { boundaryWallColor: cleanHex(a.boundaryWallColor) } : {}),
      };
      return Object.keys(cleaned).length > 1 ? cleaned : null;
    }
    case "set_room_floor": {
      const color = cleanHex(a.floorColor);
      return {
        type: "set_room_floor",
        roomType: a.roomType,
        floorMaterial: a.floorMaterial,
        ...(color ? { floorColor: color } : {}),
      };
    }
    case "replace_floor_plan": {
      const validRooms = a.rooms
        .map((r) => {
          if (
            !Number.isFinite(r.minX) ||
            !Number.isFinite(r.maxX) ||
            !Number.isFinite(r.minZ) ||
            !Number.isFinite(r.maxZ)
          ) {
            return null;
          }
          const minX = clampCoord(Math.min(r.minX, r.maxX));
          const maxX = clampCoord(Math.max(r.minX, r.maxX));
          const minZ = clampCoord(Math.min(r.minZ, r.maxZ));
          const maxZ = clampCoord(Math.max(r.minZ, r.maxZ));
          if (maxX - minX <= 0.8 || maxZ - minZ <= 0.8) return null;
          const name = r.name.trim().slice(0, 48) || r.type;
          return { name, type: r.type, minX, maxX, minZ, maxZ };
        })
        .filter((r): r is NonNullable<typeof r> => r !== null);

      if (validRooms.length < 2) return null;
      return {
        type: "replace_floor_plan",
        title: a.title.trim().slice(0, 60) || "Ground Floor",
        level: Math.max(0, Math.min(4, Math.round(a.level))),
        rooms: validRooms.slice(0, 24),
        ...(typeof a.includeStairs === "boolean" ? { includeStairs: a.includeStairs } : {}),
      };
    }
    default:
      return a;
  }
}

const topLevelSchema = z.object({
  summary: z.string().trim().min(1).max(1500),
  bullets: z.array(z.unknown()).optional().default([]),
  actions: z.array(z.unknown()).optional().default([]),
});

export function validateAgentResponse(
  raw: unknown
): { ok: true; data: AgentResponse } | { ok: false; error: string } {
  const top = topLevelSchema.safeParse(raw);
  if (!top.success) {
    return { ok: false, error: top.error.message };
  }

  const bullets = top.data.bullets
    .map((b) => (typeof b === "string" ? b.trim().slice(0, 280) : ""))
    .filter((b) => b.length > 0)
    .slice(0, 8);

  const actions = top.data.actions
    .map(sanitizeAction)
    .filter((a): a is AgentAction => a !== null)
    .slice(0, 10);

  return {
    ok: true,
    data: {
      summary: top.data.summary,
      bullets,
      actions,
    },
  };
}

export function describeAgentAction(action: AgentAction): string {
  switch (action.type) {
    case "update_exterior": {
      const parts: string[] = [];
      if (action.wallMaterial) parts.push(`${action.wallMaterial} walls${action.wallColor ? ` (${action.wallColor})` : ""}`);
      else if (action.wallColor) parts.push(`wall color ${action.wallColor}`);
      if (action.accentMaterial) parts.push(`${action.accentMaterial} accent`);
      if (action.roofStyle) parts.push(`${action.roofStyle.replace(/_/g, " ")} roof`);
      if (action.railingStyle) parts.push(`${action.railingStyle.replace(/_/g, " ")} railings`);
      return `Exterior: ${parts.length > 0 ? parts.join(", ") : "update finishes"}`;
    }
    case "set_lighting":
      return `Set lighting to ${action.preset.charAt(0).toUpperCase() + action.preset.slice(1)}`;
    case "update_site":
      return `Set North orientation to ${action.northAngleDeg}°`;
    case "update_landscaping": {
      const enabled: string[] = [];
      const disabled: string[] = [];
      const flags: [keyof typeof action, string][] = [
        ["showLawn", "lawn"],
        ["showTrees", "trees"],
        ["showGarden", "garden"],
        ["showBoundaryWall", "boundary wall"],
        ["showCompoundGate", "gate"],
        ["showDriveway", "driveway"],
        ["showFootpath", "footpath"],
        ["showOutdoorLights", "outdoor lights"],
        ["showNeighbors", "neighbors"],
      ];
      for (const [k, label] of flags) {
        if (action[k] === true) enabled.push(label);
        if (action[k] === false) disabled.push(label);
      }
      const chunks: string[] = [];
      if (enabled.length) chunks.push(`show ${enabled.join(", ")}`);
      if (disabled.length) chunks.push(`hide ${disabled.join(", ")}`);
      if (action.boundaryWallColor) chunks.push(`wall ${action.boundaryWallColor}`);
      return `Site & landscaping: ${chunks.join("; ") || "update"}`;
    }
    case "set_room_floor":
      return `Set ${action.roomType === "all" ? "all rooms" : action.roomType} floor to ${action.floorMaterial.replace(/_/g, " ")}`;
    case "add_upper_floor":
      return action.useTemplate ? "Add upper floor from template" : "Add blank upper floor";
    case "auto_furnish":
      return "Auto-furnish active floor";
    case "set_camera":
      return `Switch camera to ${action.preset} view`;
    case "replace_floor_plan":
      return `Generate ${action.title} plan (${action.rooms.length} rooms)`;
  }
}

export function buildAgentSystemPrompt(agent: AgentId): string {
  const shared = [
    "You are an architectural studio specialist inside BuildReal 3D.",
    "Return valid JSON only matching the required schema (summary, bullets, actions).",
    "Ground every measurement, room name, Vastu item, and INR cost strictly in the provided Project Digest.",
    "Coordinates for replace_floor_plan are in meters (centered near 0,0; +Z is front/South when North=0°, -Z is North, +X is East, -X is West).",
    "Only use exact allowed enum values and #RRGGBB hex colors. Leave actions empty [] when purely answering a question.",
  ];

  const role: Record<AgentId, string> = {
    design:
      "Role: Design Copilot (Prompt-to-House & Chat-to-Edit). When the user asks to generate a house/plan, emit replace_floor_plan with clean, non-overlapping tiled room rectangles in meters (width/depth >= 1.5m), plus update_site if a facing direction is mentioned or add_upper_floor if duplex/multi-floor is requested. When editing the existing house, emit targeted update_exterior, set_room_floor, set_lighting, update_landscaping, auto_furnish, or set_camera actions.",
    styler:
      "Role: Interior & Facade Styler. Propose cohesive architectural palettes across exterior walls, accent cladding, roof style, railings, room flooring finishes, and lighting presets. Emit concrete update_exterior, set_room_floor, set_lighting, and auto_furnish actions.",
    vastu:
      "Role: Vastu & Architecture Advisor. Evaluate room compass zones, entrance bearing, daylight/window alerts, and room sizing from the Project Digest. Explain trade-offs clearly and emit update_site only if changing North orientation improves alignment or matches the user's request.",
    boq:
      "Role: BOQ & Value-Engineering Advisor. Analyze the Indian ₹ estimate, cost per sq ft, cost groups, and material procurement quantities (cement bags, TMT steel kg, sand, aggregate, bricks) from the Project Digest. Suggest practical cost-saving swaps (e.g., marble/wood to ceramic tiles) and emit set_room_floor actions when appropriate.",
  };

  return `${shared.join(" ")}\n${role[agent]}`;
}
