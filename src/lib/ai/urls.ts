/**
 * URL rules for AI endpoints.
 *
 * The server only ever calls URLs that were saved in AI settings, never a URL
 * supplied with a request. On top of that:
 *  - Local Ollama must be on this computer (loopback), because the app is a
 *    desktop product. A remote Ollama is configured as an external
 *    OpenAI-compatible endpoint (http://host:11434/v1) instead.
 *  - External endpoints must be http(s) with no credentials in the URL.
 */

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export function normalizeOllamaUrl(raw: unknown): string | null {
  const parsed = parseHttpUrl(raw);
  if (!parsed) return null;
  if (!LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())) return null;
  return parsed.origin;
}

export function normalizeExternalUrl(raw: unknown): string | null {
  const parsed = parseHttpUrl(raw);
  if (!parsed) return null;
  if (parsed.username || parsed.password) return null;
  // Keep the path (e.g. /v1, /openai/v1) but drop query, hash, trailing slash.
  const pathname = parsed.pathname.replace(/\/+$/, "");
  return `${parsed.origin}${pathname}`;
}

export function isPlainHttpToRemote(url: string): boolean {
  const parsed = parseHttpUrl(url);
  if (!parsed) return false;
  return parsed.protocol === "http:" && !LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());
}

function parseHttpUrl(raw: unknown): URL | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u;
  } catch {
    return null;
  }
}
