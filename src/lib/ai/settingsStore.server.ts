import { promises as fs } from "fs";
import path from "path";
import {
  AiSettings,
  AiSettingsPublic,
  AiSettingsUpdate,
  DEFAULT_AI_SETTINGS,
} from "@/types/ai";
import { normalizeExternalUrl, normalizeOllamaUrl } from "@/lib/ai/urls";

const AI_SETTINGS_FILE = path.join(process.cwd(), ".data", "ai-settings.json");

export async function loadAiSettings(): Promise<AiSettings> {
  try {
    const raw = await fs.readFile(AI_SETTINGS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<AiSettings>;
    return sanitize({ ...DEFAULT_AI_SETTINGS, ...parsed });
  } catch {
    return { ...DEFAULT_AI_SETTINGS };
  }
}

export async function saveAiSettings(update: AiSettingsUpdate): Promise<AiSettings> {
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
