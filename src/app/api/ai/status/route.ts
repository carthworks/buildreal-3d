import { NextResponse } from "next/server";
import { loadAiSettings } from "@/lib/ai/settingsStore.server";
import { checkStatus } from "@/lib/ai/client.server";

export const runtime = "nodejs";

/**
 * Connection status for the SAVED AI settings (local Ollama or the external
 * API). It takes no URL from the request.
 */
export async function GET() {
  const settings = await loadAiSettings();
  return NextResponse.json(await checkStatus(settings));
}
