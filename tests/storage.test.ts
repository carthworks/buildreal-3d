/**
 * Unit and security tests for serverless read-only storage detection and
 * server-only AI settings guards (Vercel readiness & secret redaction).
 *
 * Run: npx --yes tsx tests/storage.test.ts
 */
import assert from "node:assert/strict";
import {
  isFsReadOnlyError,
  isReadOnlyRuntime,
} from "../src/lib/server/storage";
import {
  isAiSettingsReadOnly,
  loadAiSettings,
  saveAiSettings,
  toPublic,
} from "../src/lib/ai/settingsStore.server";
import { DEFAULT_AI_SETTINGS } from "../src/types/ai";

const ENV_KEYS = [
  "VERCEL",
  "READ_ONLY_STORAGE",
  "AI_SETTINGS_LOCKED",
  "AI_ALLOW_RUNTIME_SETTINGS_WRITE",
  "AI_ENABLED",
  "AI_PROVIDER",
  "AI_EXTERNAL_BASE_URL",
  "AI_EXTERNAL_API_KEY",
  "AI_EXTERNAL_VISION_MODEL",
  "AI_REQUEST_TIMEOUT_SEC",
] as const;

function snapshotEnv(): Record<string, string | undefined> {
  const snap: Record<string, string | undefined> = {};
  for (const k of ENV_KEYS) snap[k] = process.env[k];
  return snap;
}

function restoreEnv(snap: Record<string, string | undefined>) {
  for (const k of ENV_KEYS) {
    if (snap[k] === undefined) delete process.env[k];
    else process.env[k] = snap[k];
  }
}

async function run() {
  const savedEnv = snapshotEnv();
  try {
    // 1. Default local runtime is writable
    for (const k of ENV_KEYS) delete process.env[k];
    assert.equal(isReadOnlyRuntime(), false, "Default runtime should be writable");
    assert.equal(isAiSettingsReadOnly(), false, "Default AI settings should be writable");
    console.log("PASS STOR-001 default local runtime is writable");

    // 2. VERCEL=1 marks runtime and AI settings read-only
    process.env.VERCEL = "1";
    assert.equal(isReadOnlyRuntime(), true, "VERCEL=1 should be read-only");
    assert.equal(isAiSettingsReadOnly(), true, "VERCEL=1 should lock AI settings");
    console.log("PASS STOR-002 VERCEL=1 enables read-only runtime and AI lock");

    // 3. saveAiSettings rejects writes when read-only
    await assert.rejects(
      () => saveAiSettings({ enabled: true }),
      /environment variables/i,
      "saveAiSettings must reject writes on read-only runtime"
    );
    console.log("PASS STOR-003 saveAiSettings rejects writes on read-only runtime");

    // 4. Env overrides populate loadAiSettings on read-only runtime without disk I/O
    process.env.AI_ENABLED = "true";
    process.env.AI_PROVIDER = "openai_compatible";
    process.env.AI_EXTERNAL_BASE_URL = "https://api.example.com/v1/";
    process.env.AI_EXTERNAL_API_KEY = "sk-test-fixture-value-9876";
    process.env.AI_EXTERNAL_VISION_MODEL = "vision-test-model";
    process.env.AI_REQUEST_TIMEOUT_SEC = "55";

    const loaded = await loadAiSettings();
    assert.equal(loaded.enabled, true);
    assert.equal(loaded.provider, "openai_compatible");
    assert.equal(loaded.externalBaseUrl, "https://api.example.com/v1");
    assert.equal(loaded.externalVisionModel, "vision-test-model");
    assert.equal(loaded.requestTimeoutSec, 55);
    assert.equal(loaded.useOllamaAsBackup, false);
    console.log("PASS STOR-004 env overrides configure AI settings cleanly on Vercel");

    // 5. Security: toPublic() never exposes raw API key
    const pub = toPublic(loaded);
    assert.equal("externalApiKey" in pub, false, "toPublic must strip externalApiKey");
    assert.equal(pub.externalApiKeySet, true);
    assert.equal(pub.externalApiKeyHint, "9876");
    console.log("PASS STOR-005 toPublic redacts API key and exposes only 4-char hint");

    // 6. Boundary: timeout clamped to [15, 600]
    process.env.AI_REQUEST_TIMEOUT_SEC = "9999";
    const clampedHigh = await loadAiSettings();
    assert.equal(clampedHigh.requestTimeoutSec, 600);
    process.env.AI_REQUEST_TIMEOUT_SEC = "2";
    const clampedLow = await loadAiSettings();
    assert.equal(clampedLow.requestTimeoutSec, 15);
    console.log("PASS STOR-006 requestTimeoutSec clamps out-of-range boundaries");

    // 7. AI_SETTINGS_LOCKED=true locks writes even outside Vercel
    delete process.env.VERCEL;
    process.env.AI_SETTINGS_LOCKED = "true";
    assert.equal(isAiSettingsReadOnly(), true);
    console.log("PASS STOR-007 AI_SETTINGS_LOCKED=true locks writes locally");

    // 8. FS error classifier detects EROFS/EACCES/EPERM only
    assert.equal(isFsReadOnlyError({ code: "EROFS" }), true);
    assert.equal(isFsReadOnlyError({ code: "EACCES" }), true);
    assert.equal(isFsReadOnlyError({ code: "EPERM" }), true);
    assert.equal(isFsReadOnlyError({ code: "ENOENT" }), false);
    assert.equal(isFsReadOnlyError(null), false);
    console.log("PASS STOR-008 isFsReadOnlyError classifies errno codes accurately");

    // 9. Empty key produces empty hint
    const emptyPub = toPublic({ ...DEFAULT_AI_SETTINGS, externalApiKey: "" });
    assert.equal(emptyPub.externalApiKeySet, false);
    assert.equal(emptyPub.externalApiKeyHint, "");
    console.log("PASS STOR-009 empty API key yields externalApiKeySet=false");

    console.log("ALL PASS");
  } finally {
    restoreEnv(savedEnv);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
