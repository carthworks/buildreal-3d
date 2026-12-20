import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

interface MapSettingsFile {
  googleMapsApiKey: string;
}

export interface PublicMapSettings {
  hasGoogleMapsKey: boolean;
  source: "env" | "file" | "none";
  readOnly: boolean;
}

const DATA_DIR = path.join(process.cwd(), ".data");
const FILE_PATH = path.join(DATA_DIR, "map-settings.json");

export function isMapSettingsReadOnly(): boolean {
  return process.env.VERCEL === "1";
}

async function readStoredKey(): Promise<string> {
  try {
    const raw = await readFile(FILE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<MapSettingsFile>;
    return typeof parsed.googleMapsApiKey === "string"
      ? parsed.googleMapsApiKey.trim()
      : "";
  } catch {
    return "";
  }
}

export async function getGoogleMapsApiKey(): Promise<{
  key: string;
  source: "env" | "file" | "none";
}> {
  const envKey = process.env.GOOGLE_MAPS_API_KEY?.trim() ?? "";
  if (envKey) return { key: envKey, source: "env" };
  const fileKey = await readStoredKey();
  if (fileKey) return { key: fileKey, source: "file" };
  return { key: "", source: "none" };
}

export async function toPublicMapSettings(): Promise<PublicMapSettings> {
  const resolved = await getGoogleMapsApiKey();
  return {
    hasGoogleMapsKey: Boolean(resolved.key),
    source: resolved.source,
    readOnly: isMapSettingsReadOnly(),
  };
}

export async function saveMapSettings(patch: {
  googleMapsApiKey?: string;
  clearGoogleMapsApiKey?: boolean;
}): Promise<PublicMapSettings> {
  if (isMapSettingsReadOnly()) {
    throw new Error("Map settings are read-only in this deployment.");
  }
  await mkdir(DATA_DIR, { recursive: true });
  let nextKey = await readStoredKey();
  if (patch.clearGoogleMapsApiKey) {
    nextKey = "";
  } else if (typeof patch.googleMapsApiKey === "string" && patch.googleMapsApiKey.trim()) {
    nextKey = patch.googleMapsApiKey.trim();
  }
  const payload: MapSettingsFile = { googleMapsApiKey: nextKey };
  await writeFile(FILE_PATH, JSON.stringify(payload, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });
  return toPublicMapSettings();
}
