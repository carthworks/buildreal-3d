import { NextRequest, NextResponse } from "next/server";
import { loadAiSettings, saveAiSettings, toPublic } from "@/lib/ai/settingsStore.server";
import { AiSettingsUpdate } from "@/types/ai";

export const runtime = "nodejs";

/** Never returns the API key, only whether one is set. */
export async function GET() {
  return NextResponse.json({ settings: toPublic(await loadAiSettings()) });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AiSettingsUpdate;
    const saved = await saveAiSettings(body ?? {});
    return NextResponse.json({ settings: toPublic(saved), saved: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save AI settings" },
      { status: 500 }
    );
  }
}
