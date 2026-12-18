import { NextRequest, NextResponse } from "next/server";
import {
  AGENT_IDS,
  AGENT_RESPONSE_JSON_SCHEMA,
  AgentId,
  buildAgentSystemPrompt,
  validateAgentResponse,
} from "@/lib/ai/agentContract";
import { AiChainError, textJson } from "@/lib/ai/client.server";
import { loadAiSettings } from "@/lib/ai/settingsStore.server";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_PROMPT_CHARS = 2000;
const MAX_DIGEST_CHARS = 24000;

function isAgentId(val: unknown): val is AgentId {
  return typeof val === "string" && (AGENT_IDS as readonly string[]).includes(val);
}

function buildUserPrompt(userPrompt: string, digest: Record<string, unknown>): string {
  const serializedDigest = JSON.stringify(digest);
  const clippedDigest =
    serializedDigest.length > MAX_DIGEST_CHARS
      ? `${serializedDigest.slice(0, MAX_DIGEST_CHARS)}...`
      : serializedDigest;

  return `Active Building Project Digest:\n${clippedDigest}\n\nUser Request:\n${userPrompt}`;
}

export async function POST(req: NextRequest) {
  const settings = await loadAiSettings();
  if (!settings.enabled) {
    return NextResponse.json({ ok: false, reason: "disabled", attempts: [] });
  }

  let body: { agent?: unknown; prompt?: unknown; digest?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, reason: "bad_request", error: "Invalid JSON body", attempts: [] },
      { status: 400 }
    );
  }

  if (!isAgentId(body.agent)) {
    return NextResponse.json(
      { ok: false, reason: "bad_request", error: "Invalid agent identifier", attempts: [] },
      { status: 400 }
    );
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt || prompt.length > MAX_PROMPT_CHARS) {
    return NextResponse.json(
      {
        ok: false,
        reason: "bad_request",
        error: `Prompt must be between 1 and ${MAX_PROMPT_CHARS} characters`,
        attempts: [],
      },
      { status: 400 }
    );
  }

  if (
    typeof body.digest !== "object" ||
    body.digest === null ||
    Array.isArray(body.digest)
  ) {
    return NextResponse.json(
      { ok: false, reason: "bad_request", error: "Missing project digest object", attempts: [] },
      { status: 400 }
    );
  }

  try {
    const result = await textJson(
      settings,
      {
        system: buildAgentSystemPrompt(body.agent),
        prompt: buildUserPrompt(prompt, body.digest as Record<string, unknown>),
        jsonSchema: AGENT_RESPONSE_JSON_SCHEMA,
        schemaName: `buildreal_${body.agent}_agent`,
        temperature: 0.2,
      },
      validateAgentResponse
    );

    return NextResponse.json({
      ok: true,
      response: result.data,
      provider: result.provider,
      model: result.model,
      attempts: result.attempts,
    });
  } catch (err) {
    const attempts = err instanceof AiChainError ? err.attempts : [];
    return NextResponse.json({
      ok: false,
      reason: attempts.length === 0 ? "not_configured" : "failed",
      error: err instanceof Error ? err.message : "AI request failed",
      attempts,
    });
  }
}
