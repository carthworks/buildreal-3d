import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  isMapSettingsReadOnly,
  saveMapSettings,
  toPublicMapSettings,
} from "@/lib/geo/mapSettingsStore.server";

export const runtime = "nodejs";

const updateSchema = z
  .object({
    googleMapsApiKey: z.string().max(300).optional(),
    clearGoogleMapsApiKey: z.boolean().optional(),
  })
  .strict();

export async function GET() {
  return NextResponse.json(await toPublicMapSettings());
}

export async function POST(req: NextRequest) {
  if (isMapSettingsReadOnly()) {
    return NextResponse.json(
      {
        error: "Map settings are managed via environment variables in this deployment.",
        readOnly: true,
      },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = updateSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid map settings payload" }, { status: 400 });
  }

  try {
    const saved = await saveMapSettings(parsed.data);
    return NextResponse.json({ ...saved, saved: true });
  } catch (err) {
    console.error("[api/location/settings] save failed:", err);
    return NextResponse.json({ error: "Failed to save map settings" }, { status: 500 });
  }
}
