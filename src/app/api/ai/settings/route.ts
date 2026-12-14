import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  isAiSettingsReadOnly,
  loadAiSettings,
  saveAiSettings,
  toPublic,
} from "@/lib/ai/settingsStore.server";

export const runtime = "nodejs";

const aiSettingsUpdateSchema = z
  .object({
    enabled: z.boolean().optional(),
    provider: z.enum(["ollama", "openai_compatible"]).optional(),
    ollamaBaseUrl: z.string().max(300).optional(),
    ollamaVisionModel: z.string().max(120).optional(),
    ollamaTextModel: z.string().max(120).optional(),
    externalBaseUrl: z.string().max(300).optional(),
    externalApiKey: z.string().max(400).optional(),
    clearExternalApiKey: z.boolean().optional(),
    externalVisionModel: z.string().max(120).optional(),
    externalTextModel: z.string().max(120).optional(),
    useOllamaAsBackup: z.boolean().optional(),
    requestTimeoutSec: z.number().finite().min(15).max(600).optional(),
  })
  .strict();

/** Never returns the API key, only whether one is set. */
export async function GET() {
  return NextResponse.json({
    settings: toPublic(await loadAiSettings()),
    readOnly: isAiSettingsReadOnly(),
  });
}

export async function POST(req: NextRequest) {
  if (isAiSettingsReadOnly()) {
    return NextResponse.json(
      {
        error:
          "AI settings are managed via environment variables in this deployment.",
        readOnly: true,
      },
      { status: 403 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = aiSettingsUpdateSchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid AI settings payload" },
      { status: 400 }
    );
  }

  try {
    const saved = await saveAiSettings(parsed.data);
    return NextResponse.json({ settings: toPublic(saved), saved: true });
  } catch (err) {
    console.error("[api/ai/settings] save failed:", err);
    return NextResponse.json(
      { error: "Failed to save AI settings" },
      { status: 500 }
    );
  }
}
