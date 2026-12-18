/**
 * AI engine configuration.
 *
 * Kept separate from BrandSettings on purpose: the external API key lives only
 * on the server (.data/ai-settings.json) and is never sent back to the browser
 * or cached in localStorage.
 */

export type AiProvider = "ollama" | "openai_compatible";

export interface AiSettings {
  enabled: boolean;
  provider: AiProvider;

  /** Local Ollama. Restricted to this computer (localhost / 127.0.0.1 / ::1). */
  ollamaBaseUrl: string;
  ollamaVisionModel: string;
  ollamaTextModel: string;

  /**
   * Any OpenAI-compatible endpoint: OpenAI, Azure/OpenRouter-style gateways,
   * vLLM / LM Studio / a client's on-prem server, or a remote Ollama via /v1.
   * Example: https://api.openai.com/v1
   */
  externalBaseUrl: string;
  externalApiKey: string;
  externalVisionModel: string;
  externalTextModel: string;

  /** When the external API fails, try local Ollama before the built-in parser. */
  useOllamaAsBackup: boolean;

  /** Per-request timeout. Vision models on CPU can be slow. */
  requestTimeoutSec: number;
}

/** What the browser is allowed to see. */
export type AiSettingsPublic = Omit<AiSettings, "externalApiKey"> & {
  externalApiKeySet: boolean;
  /** Last 4 characters only, for recognition. */
  externalApiKeyHint: string;
};

/** What the browser may send. An empty / missing key keeps the stored one. */
export type AiSettingsUpdate = Partial<AiSettings> & {
  clearExternalApiKey?: boolean;
};

export const DEFAULT_AI_SETTINGS: AiSettings = {
  enabled: true,
  provider: "ollama",
  ollamaBaseUrl: "http://127.0.0.1:11434",
  ollamaVisionModel: "qwen2.5vl:7b",
  ollamaTextModel: "qwen2.5:14b",
  externalBaseUrl: "",
  externalApiKey: "",
  externalVisionModel: "",
  externalTextModel: "",
  useOllamaAsBackup: true,
  requestTimeoutSec: 120,
};

export interface AiStatus {
  enabled: boolean;
  provider: AiProvider;
  connected: boolean;
  /** Model the vision features will use, if known. */
  visionModel: string;
  /** Model the text/agent features will use, if known. */
  textModel?: string;
  models: { name: string; parameterSize?: string }[];
  error?: string;
  /** Backup (local Ollama) reachability when provider is external. */
  backup?: { connected: boolean; error?: string };
}
