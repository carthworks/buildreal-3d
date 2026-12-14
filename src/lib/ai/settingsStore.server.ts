import { promises as fs } from "fs";
import path from "path";
import {
  AiSettings,
  AiSettingsPublic,
  AiSettingsUpdate,
  DEFAULT_AI_SETTINGS,
} from "@/types/ai";
import { normalizeExternalUrl, normalizeOllamaUrl } from "@/lib/ai/urls";
import { getDataPath, isReadOnlyRuntime } from "@/lib/server/storage";

const AI_SETTINGS_FILE = getDataPath("ai-settings.json");

export function isAiSettingsReadOnly(): boolean {
  if (process.env.AI_SETTINGS_LOCKED === "true") return true;
  if (isReadOnlyRuntime() && process.env.AI_ALLOW_RUNTIME_SETTINGS_WRITE !== "true") {
    return true;
  }
  return false;
}

function loadEnvOverrides(): Partial<AiSettings> {
  const overrides: Partial<AiSettings> = {};
  if (process.env.AI_ENABLED !== undefined) {
    overrides.enabled = process.env.AI_ENABLED.toLowerCase() === "true";
  }
  if (process.env.AI_PROVIDER === "openai_compatible" || process.env.AI_PROVIDER === "ollama") {
    overrides.provider = process.env.AI_PROVIDER;
  }
  if (process.env.AI_EXTERNAL_BASE_URL) {
    overrides.externalBaseUrl = process.env.AI_EXTERNAL_BASE_URL;
  }
  if (process.env.AI_EXTERNAL_API_KEY) {
    overrides.externalApiKey = process.env.AI_EXTERNAL_API_KEY;
  }
  if (process.env.AI_EXTERNAL_VISION_MODEL) {
    overrides.externalVisionModel = process.env.AI_EXTERNAL_VISION_MODEL;
  }
  if (process.env.AI_EXTERNAL_TEXT_MODEL) {
    overrides.externalTextModel = process.env.AI_EXTERNAL_TEXT_MODEL;
  }
  if (process.env.AI_REQUEST_TIMEOUT_SEC) {
    const parsedTimeout = Number(process.env.AI_REQUEST_TIMEOUT_SEC);
    if (Number.isFinite(parsedTimeout)) {
      overrides.requestTimeoutSec = parsedTimeout;
    }
  }
  return overrides;
}

export async function loadAiSettings(): Promise<AiSettings> {
  const envOverrides = loadEnvOverrides();
  if (isReadOnlyRuntime()) {
    return sanitize({
      ...DEFAULT_AI_SETTINGS,
      provider: "openai_compatible",
      useOllamaAsBackup: false,
      ...envOverrides,
    });
  }
  try {
    const raw = await fs.readFile(AI_SETTINGS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<AiSettings>;
    return sanitize({ ...DEFAULT_AI_SETTINGS, ...parsed, ...envOverrides });
  } catch {
    return sanitize({ ...DEFAULT_AI_SETTINGS, ...envOverrides });
  }
}

export async function saveAiSettings(update: AiSettingsUpdate): Promise<AiSettings> {
  if (isAiSettingsReadOnly()) {
    throw new Error("AI settings are managed via environment variables in this deployment.");
  }
  const current = await loadAiSettings();
  const { clearExternalApiKey, externalApiKey, ...rest } = update;

  let nextKey = current.externalApiKey;
  if (clearExternalApiKey) nextKey = "";
  else if (typeof externalApiKey === "string" && externalApiKey.trim()) {
    nextKey = externalApiKey.trim();
  }

  const next = sanitize({ ...current, ...rest, externalApiKey: nextKey });
  await fs.mkdir(path.dirname(AI_SETTINGS_FILE), { recursive: true });
  await fs.writeFile(AI_SETTINGS_FILE, JSON.stringify(next, null, 2), {
    encoding: "utf-8",
    mode: 0o600,
  });
  return next;
}

export function toPublic(s: AiSettings): AiSettingsPublic {
  const { externalApiKey, ...rest } = s;
  return {
    ...rest,
    externalApiKeySet: externalApiKey.length > 0,
    externalApiKeyHint: externalApiKey.length >= 8 ? externalApiKey.slice(-4) : "",
  };
}

function sanitize(s: AiSettings): AiSettings {
  const timeout = Number(s.requestTimeoutSec);
  return {
    enabled: Boolean(s.enabled),
    provider: s.provider === "openai_compatible" ? "openai_compatible" : "ollama",
    ollamaBaseUrl: normalizeOllamaUrl(s.ollamaBaseUrl) ?? DEFAULT_AI_SETTINGS.ollamaBaseUrl,
    ollamaVisionModel: clip(s.ollamaVisionModel, 120),
    ollamaTextModel: clip(s.ollamaTextModel, 120),
    // An invalid external URL is stored as empty rather than kept.
    externalBaseUrl: normalizeExternalUrl(s.externalBaseUrl) ?? "",
    externalApiKey: clip(s.externalApiKey, 400),
    externalVisionModel: clip(s.externalVisionModel, 120),
    externalTextModel: clip(s.externalTextModel, 120),
    useOllamaAsBackup: Boolean(s.useOllamaAsBackup),
    requestTimeoutSec: Number.isFinite(timeout)
      ? Math.max(15, Math.min(600, Math.round(timeout)))
      : DEFAULT_AI_SETTINGS.requestTimeoutSec,
  };
}

function clip(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
