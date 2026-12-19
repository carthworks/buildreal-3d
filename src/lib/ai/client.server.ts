/**
 * Server-side AI client with a provider fallback chain.
 *
 * Chain: primary provider -> (local Ollama backup, when the primary is an
 * external API and backup is enabled). If every provider fails the caller
 * falls back to the deterministic, non-AI code path.
 */
import { AiProvider, AiSettings, AiStatus } from "@/types/ai";

export interface VisionJsonRequest {
  system: string;
  prompt: string;
  imageBase64: string;
  mimeType: string;
  /** JSON Schema describing the expected output. */
  jsonSchema: Record<string, unknown>;
  schemaName: string;
}

export interface TextJsonRequest {
  system: string;
  prompt: string;
  /** JSON Schema describing the expected output. */
  jsonSchema: Record<string, unknown>;
  schemaName: string;
  temperature?: number;
}

export interface ProviderAttempt {
  provider: AiProvider;
  model: string;
  ok: boolean;
  ms: number;
  error?: string;
}

export interface VisionJsonResult<T> {
  data: T;
  provider: AiProvider;
  model: string;
  attempts: ProviderAttempt[];
}

export class AiChainError extends Error {
  constructor(message: string, public attempts: ProviderAttempt[]) {
    super(message);
  }
}

interface Target {
  provider: AiProvider;
  baseUrl: string;
  model: string;
  apiKey?: string;
}

export function visionTargets(s: AiSettings): Target[] {
  const ollama: Target | null =
    s.ollamaBaseUrl && s.ollamaVisionModel
      ? { provider: "ollama", baseUrl: s.ollamaBaseUrl, model: s.ollamaVisionModel }
      : null;
  const external: Target | null =
    s.externalBaseUrl && s.externalVisionModel
      ? {
          provider: "openai_compatible",
          baseUrl: s.externalBaseUrl,
          model: s.externalVisionModel,
          apiKey: s.externalApiKey || undefined,
        }
      : null;

  if (s.provider === "openai_compatible") {
    return [external, s.useOllamaAsBackup ? ollama : null].filter(Boolean) as Target[];
  }
  return ollama ? [ollama] : [];
}

export function textTargets(s: AiSettings): Target[] {
  const ollamaModel = s.ollamaTextModel || s.ollamaVisionModel;
  const ollama: Target | null =
    s.ollamaBaseUrl && ollamaModel
      ? { provider: "ollama", baseUrl: s.ollamaBaseUrl, model: ollamaModel }
      : null;

  const externalModel = s.externalTextModel || s.externalVisionModel;
  const external: Target | null =
    s.externalBaseUrl && externalModel
      ? {
          provider: "openai_compatible",
          baseUrl: s.externalBaseUrl,
          model: externalModel,
          apiKey: s.externalApiKey || undefined,
        }
      : null;

  if (s.provider === "openai_compatible") {
    return [external, s.useOllamaAsBackup ? ollama : null].filter(Boolean) as Target[];
  }
  return ollama ? [ollama] : [];
}

type ChainPayload = {
  system: string;
  prompt: string;
  jsonSchema: Record<string, unknown>;
  schemaName: string;
  imageBase64?: string;
  mimeType?: string;
  temperature?: number;
};

async function runJsonChain<T>(
  targets: Target[],
  noTargetMessage: string,
  settings: AiSettings,
  req: ChainPayload,
  validate: (raw: unknown) => { ok: true; data: T } | { ok: false; error: string }
): Promise<VisionJsonResult<T>> {
  const attempts: ProviderAttempt[] = [];
  if (targets.length === 0) {
    throw new AiChainError(noTargetMessage, attempts);
  }

  const timeoutMs = settings.requestTimeoutSec * 1000;

  for (const target of targets) {
    let prompt = req.prompt;
    for (let pass = 0; pass < 2; pass++) {
      const started = Date.now();
      try {
        const text =
          target.provider === "ollama"
            ? await callOllama(target, { ...req, prompt }, timeoutMs, pass > 0)
            : await callOpenAiCompatible(target, { ...req, prompt }, timeoutMs);
        const raw = extractJsonObject(text);
        const checked = validate(raw);
        if (checked.ok) {
          attempts.push({ provider: target.provider, model: target.model, ok: true, ms: Date.now() - started });
          return { data: checked.data, provider: target.provider, model: target.model, attempts };
        }
        attempts.push({
          provider: target.provider,
          model: target.model,
          ok: false,
          ms: Date.now() - started,
          error: `Invalid output: ${checked.error.slice(0, 300)}`,
        });
        // Repair pass: same provider, errors appended.
        prompt = `${req.prompt}\n\nYour previous answer did not match the required JSON structure. Problems:\n${checked.error.slice(0, 800)}\nReturn corrected JSON only.`;
      } catch (err) {
        attempts.push({
          provider: target.provider,
          model: target.model,
          ok: false,
          ms: Date.now() - started,
          error: safeError(err, target.apiKey),
        });
        break; // transport error: no point repairing, go to the next provider
      }
    }
  }

  throw new AiChainError("All AI providers failed.", attempts);
}

/**
 * Ask a vision model for JSON, validate it, and retry once with the
 * validation errors before moving to the next provider.
 */
export async function visionJson<T>(
  settings: AiSettings,
  req: VisionJsonRequest,
  validate: (raw: unknown) => { ok: true; data: T } | { ok: false; error: string }
): Promise<VisionJsonResult<T>> {
  return runJsonChain(
    visionTargets(settings),
    "No AI provider is configured for vision.",
    settings,
    req,
    validate
  );
}

/**
 * Ask a text model for structured JSON, validate it, and retry once with the
 * validation errors before moving to the next provider.
 */
export async function textJson<T>(
  settings: AiSettings,
  req: TextJsonRequest,
  validate: (raw: unknown) => { ok: true; data: T } | { ok: false; error: string }
): Promise<VisionJsonResult<T>> {
  return runJsonChain(
    textTargets(settings),
    "No AI provider is configured for text agents.",
    settings,
    req,
    validate
  );
}

async function callOllama(
  t: Target,
  req: ChainPayload,
  timeoutMs: number,
  plainJsonOnly = false
): Promise<string> {
  const userMessage = req.imageBase64
    ? { role: "user", content: req.prompt, images: [req.imageBase64] }
    : { role: "user", content: req.prompt };

  const send = (format: unknown) =>
    fetch(`${t.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
      body: JSON.stringify({
        model: t.model,
        stream: false,
        keep_alive: "10m",
        format,
        options: { temperature: req.temperature ?? 0.1, num_ctx: req.imageBase64 ? 16384 : 8192 },
        messages: [
          { role: "system", content: req.system },
          userMessage,
        ],
      }),
    });

  // Structured outputs (a JSON Schema in `format`) need Ollama 0.5+.
  // Older servers or constrained-decoding failures reject it; fall back to plain JSON mode.
  // On a repair pass, use plain JSON so schema-decoding quirks do not loop.
  let res = await send(plainJsonOnly ? "json" : req.jsonSchema);
  if (!plainJsonOnly && (res.status === 400 || res.status === 500)) res = await send("json");
  if (!res.ok) {
    throw new Error(`Ollama HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  }
  const data = (await res.json()) as { message?: { content?: string } };
  const content = data.message?.content;
  if (!content) throw new Error("Ollama returned an empty response");
  return content;
}

async function callOpenAiCompatible(t: Target, req: ChainPayload, timeoutMs: number): Promise<string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (t.apiKey) headers.Authorization = `Bearer ${t.apiKey}`;

  const userContent = req.imageBase64 && req.mimeType
    ? [
        { type: "text", text: req.prompt },
        {
          type: "image_url",
          image_url: { url: `data:${req.mimeType};base64,${req.imageBase64}`, detail: "high" },
        },
      ]
    : req.prompt;

  const base = {
    model: t.model,
    temperature: req.temperature ?? 0.1,
    messages: [
      { role: "system", content: req.system },
      { role: "user", content: userContent },
    ],
  };

  // Not every compatible server supports json_schema; degrade step by step.
  const formats: (Record<string, unknown> | null)[] = [
    { type: "json_schema", json_schema: { name: req.schemaName, schema: req.jsonSchema, strict: false } },
    { type: "json_object" },
    null,
  ];

  let lastErr = "";
  for (const fmt of formats) {
    const res = await fetch(`${t.baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
      body: JSON.stringify(fmt ? { ...base, response_format: fmt } : base),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        choices?: { message?: { content?: string | { type?: string; text?: string }[] } }[];
      };
      const content = data.choices?.[0]?.message?.content;
      const text = Array.isArray(content)
        ? content.map((p) => p.text ?? "").join("")
        : content;
      if (!text) throw new Error("External API returned an empty response");
      return text;
    }
    lastErr = `External API HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`;
    // Only 400/422 suggests the response_format is unsupported. Auth, rate
    // limit and server errors will not improve by retrying here.
    if (res.status !== 400 && res.status !== 422) break;
  }
  throw new Error(lastErr);
}

export async function checkStatus(s: AiSettings): Promise<AiStatus> {
  const base: AiStatus = {
    enabled: s.enabled,
    provider: s.provider,
    connected: false,
    visionModel: s.provider === "ollama" ? s.ollamaVisionModel : s.externalVisionModel,
    textModel:
      s.provider === "ollama"
        ? s.ollamaTextModel || s.ollamaVisionModel
        : s.externalTextModel || s.externalVisionModel,
    models: [],
  };

  if (s.provider === "ollama") {
    const r = await listOllamaModels(s.ollamaBaseUrl);
    return { ...base, ...r };
  }

  if (!s.externalBaseUrl) {
    return { ...base, error: "External API URL is not set." };
  }
  try {
    const headers: Record<string, string> = {};
    if (s.externalApiKey) headers.Authorization = `Bearer ${s.externalApiKey}`;
    const res = await fetch(`${s.externalBaseUrl}/models`, {
      headers,
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    let out: AiStatus;
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as { data?: { id: string }[] };
      out = { ...base, connected: true, models: (data.data ?? []).slice(0, 200).map((m) => ({ name: m.id })) };
    } else if (res.status === 404) {
      // Some gateways have no /models endpoint; the server answered, so treat as reachable.
      out = { ...base, connected: true, error: "Server reachable, but it has no /models list. Enter the model name manually." };
    } else {
      out = { ...base, error: `External API HTTP ${res.status}${res.status === 401 ? " (check the API key)" : ""}` };
    }
    if (s.useOllamaAsBackup) {
      const b = await listOllamaModels(s.ollamaBaseUrl);
      out.backup = { connected: b.connected, error: b.error };
    }
    return out;
  } catch (err) {
    return { ...base, error: safeError(err, s.externalApiKey) };
  }
}

async function listOllamaModels(
  baseUrl: string
): Promise<Pick<AiStatus, "connected" | "models" | "error">> {
  try {
    const res = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(4000), cache: "no-store" });
    if (!res.ok) return { connected: false, models: [], error: `Ollama HTTP ${res.status}` };
    const data = (await res.json()) as {
      models?: { name: string; details?: { parameter_size?: string } }[];
    };
    return {
      connected: true,
      models: (data.models ?? []).map((m) => ({ name: m.name, parameterSize: m.details?.parameter_size })),
    };
  } catch (err) {
    return { connected: false, models: [], error: `Cannot reach Ollama at ${baseUrl}: ${safeError(err)}` };
  }
}

export function extractJsonObject(rawText: string): unknown {
  const trimmed = rawText.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) return JSON.parse(fenced[1].trim());
    const first = trimmed.indexOf("{");
    const last = trimmed.lastIndexOf("}");
    if (first !== -1 && last > first) return JSON.parse(trimmed.slice(first, last + 1));
    throw new Error("Model did not return JSON");
  }
}

function safeError(err: unknown, secret?: string): string {
  let msg = err instanceof Error ? err.message : String(err);
  if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
    msg = "Request timed out (raise the timeout in AI settings or use a smaller model)";
  }
  if (secret && secret.length >= 6) msg = msg.split(secret).join("***");
  return msg.slice(0, 300);
}
