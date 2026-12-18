/**
 * Studio Agents tests: contract validation, deterministic floor synthesis,
 * all 4 offline agents (design, styler, vastu, boq), and text target routing.
 * Run: npm run test:agents
 */
import { createDefaultVillaProject } from "@/data/sampleProjects";
import {
  AGENT_RESPONSE_JSON_SCHEMA,
  validateAgentResponse,
} from "@/lib/ai/agentContract";
import {
  buildProjectDigest,
  runDeterministicAgent,
  synthesizePresetFloor,
} from "@/lib/ai/agentFallback";
import { textTargets } from "@/lib/ai/client.server";
import { buildEstimate } from "@/lib/analysis/estimate";
import { takeoffProject } from "@/lib/analysis/takeoff";
import { analyseProject } from "@/lib/analysis/vastu";
import { synthesizeFloorFromRects } from "@/lib/planSynthesis";
import { DEFAULT_AI_SETTINGS } from "@/types/ai";

let fails = 0;
const check = (name: string, cond: boolean, extra = "") => {
  if (!cond) fails++;
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
};

// ---- 1. Schema & Validation ----
check(
  "AGENT_RESPONSE_JSON_SCHEMA is a valid object schema",
  AGENT_RESPONSE_JSON_SCHEMA.type === "object"
);

const badTop = validateAgentResponse({ bullets: ["missing summary"] });
check("rejects missing summary", !badTop.ok);

const messy = validateAgentResponse({
  summary: "Styled villa with warm brick.",
  bullets: ["Point 1", 42, "   ", "Point 2"],
  actions: [
    {
      type: "update_exterior",
      wallMaterial: "brick",
      wallColor: "#A84C3A",
      accentColor: "not-hex",
    },
    { type: "update_site", northAngleDeg: 450 },
    {
      type: "replace_floor_plan",
      title: "Custom Plan",
      level: 0,
      rooms: [
        { name: "Living", type: "living", minX: -50, maxX: 0, minZ: -5, maxZ: 5 },
        { name: "Bedroom", type: "bedroom", minX: 0, maxX: 5, minZ: -5, maxZ: 5 },
      ],
    },
    { type: "unknown_action" },
  ],
});

check("accepts valid response with sanitized fields", messy.ok);
if (messy.ok) {
  check("filters non-string/empty bullets", messy.data.bullets.length === 2);
  check("drops unknown actions", messy.data.actions.length === 3);
  const ext = messy.data.actions[0];
  check(
    "normalizes valid hex and strips invalid hex",
    ext.type === "update_exterior" &&
      ext.wallColor === "#a84c3a" &&
      ext.accentColor === undefined
  );
  const site = messy.data.actions[1];
  check(
    "wraps northAngleDeg into 0..359",
    site.type === "update_site" && site.northAngleDeg === 90
  );
  const plan = messy.data.actions[2];
  check(
    "clamps coordinates to [-40, 40]",
    plan.type === "replace_floor_plan" && plan.rooms[0].minX === -40
  );
}

// ---- 2. Preset Floor Synthesis + Geometry ----
function hasRoomOverlap(
  rooms: { minX: number; maxX: number; minZ: number; maxZ: number }[]
): boolean {
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      const a = rooms[i];
      const b = rooms[j];
      const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
      const oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
      if (ox > 0.02 && oz > 0.02) return true;
    }
  }
  return false;
}

const presets = [
  { prompt: "20x40 2BHK with balcony", expectedNorth: undefined },
  {
    prompt: "30x40 East-facing 3BHK with car parking and utility",
    expectedNorth: 270,
  },
  { prompt: "4BHK 2200 sq ft villa", expectedNorth: undefined },
];

for (const p of presets) {
  const synth = synthesizePresetFloor(p.prompt);
  const floor = synthesizeFloorFromRects({
    level: 0,
    title: synth.title,
    rects: synth.rooms,
  });
  check(
    `preset "${p.prompt}" has non-overlapping rooms`,
    !hasRoomOverlap(synth.rooms)
  );
  check(
    `preset "${p.prompt}" synthesizes walls/openings/furniture`,
    floor.walls.length >= 6 &&
      floor.openings.length >= 3 &&
      floor.rooms.length === synth.rooms.length &&
      floor.furniture.length > 0
  );
  if (p.expectedNorth !== undefined) {
    check(
      `preset "${p.prompt}" sets northAngleDeg=${p.expectedNorth}`,
      synth.northAngleDeg === p.expectedNorth
    );
  }
}

// ---- 3. Deterministic Agents on Default Villa ----
const villa = createDefaultVillaProject();
const digest = buildProjectDigest(villa);
const directVastu = analyseProject(villa);
const directEst = buildEstimate(takeoffProject(villa));

check(
  "digest matches direct Vastu & Estimate",
  digest.vastu.score === directVastu.score &&
    digest.estimate.totalInr === directEst.total
);

const designGen = runDeterministicAgent(
  "design",
  "Create a 30x40 East-facing 3BHK with parking",
  villa
);
check(
  "design agent (generate) emits replace_floor_plan and update_site",
  designGen.actions.some((a) => a.type === "replace_floor_plan") &&
    designGen.actions.some((a) => a.type === "update_site")
);

const designEdit = runDeterministicAgent(
  "design",
  "Switch exterior to brick with pitched tile roof and sunset lighting",
  villa
);
check(
  "design agent (edit) emits update_exterior and set_lighting",
  designEdit.actions.some(
    (a) => a.type === "update_exterior" && a.wallMaterial === "brick"
  ) &&
    designEdit.actions.some(
      (a) => a.type === "set_lighting" && a.preset === "sunset"
    )
);

const stylerRes = runDeterministicAgent("styler", "Apply Japandi Calm", villa);
check(
  "styler agent emits update_exterior and set_room_floor",
  stylerRes.actions.some((a) => a.type === "update_exterior") &&
    stylerRes.actions.some((a) => a.type === "set_room_floor")
);

const vastuRes = runDeterministicAgent(
  "vastu",
  "Audit and optimize North orientation",
  villa
);
check(
  "vastu agent reports exact project score",
  vastuRes.summary.includes(`${directVastu.score}/100`)
);

const boqRes = runDeterministicAgent(
  "boq",
  "How can I save cost on flooring?",
  villa
);
check(
  "boq agent reports positive total, perSqFt, and flooring savings",
  digest.estimate.totalInr > 0 &&
    digest.estimate.perSqFtInr > 0 &&
    boqRes.bullets.some((b) => b.includes("saves")) &&
    boqRes.actions.some(
      (a) => a.type === "set_room_floor" && a.floorMaterial === "ceramic_tile"
    )
);

// ---- 4. Server Text Targets Routing ----
const tPrimary = textTargets(DEFAULT_AI_SETTINGS);
check(
  "textTargets uses ollamaTextModel",
  tPrimary.length === 1 && tPrimary[0].model === DEFAULT_AI_SETTINGS.ollamaTextModel
);

const tVisionFallback = textTargets({
  ...DEFAULT_AI_SETTINGS,
  ollamaTextModel: "",
});
check(
  "textTargets falls back to ollamaVisionModel when text model blank",
  tVisionFallback.length === 1 &&
    tVisionFallback[0].model === DEFAULT_AI_SETTINGS.ollamaVisionModel
);

const tExternalChain = textTargets({
  ...DEFAULT_AI_SETTINGS,
  provider: "openai_compatible",
  externalBaseUrl: "https://api.example.com/v1",
  externalTextModel: "gpt-4o-mini",
  useOllamaAsBackup: true,
});
check(
  "textTargets builds external -> ollama backup chain",
  tExternalChain.length === 2 &&
    tExternalChain[0].provider === "openai_compatible" &&
    tExternalChain[0].model === "gpt-4o-mini" &&
    tExternalChain[1].provider === "ollama"
);

console.log(fails ? `${fails} FAILED` : "ALL PASS");
process.exit(fails ? 1 : 0);
