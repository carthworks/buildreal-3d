import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { BrandSettings, DEFAULT_BRAND_SETTINGS } from "@/types/settings";

const SETTINGS_FILE = path.join(process.cwd(), ".data", "settings.json");

async function ensureDir() {
  await fs.mkdir(path.dirname(SETTINGS_FILE), { recursive: true });
}

export async function GET() {
  try {
    await ensureDir();
    const raw = await fs.readFile(SETTINGS_FILE, "utf-8").catch(() => null);
    if (!raw) {
      return NextResponse.json({ settings: DEFAULT_BRAND_SETTINGS });
    }
    const parsed = JSON.parse(raw) as Partial<BrandSettings>;
    return NextResponse.json({
      settings: { ...DEFAULT_BRAND_SETTINGS, ...parsed },
    });
  } catch (err) {
    return NextResponse.json(
      {
        settings: DEFAULT_BRAND_SETTINGS,
        error: err instanceof Error ? err.message : "Failed to load settings",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureDir();
    const body = (await req.json()) as Partial<BrandSettings>;
    const merged: BrandSettings = {
      ...DEFAULT_BRAND_SETTINGS,
      ...body,
    };
    await fs.writeFile(
      SETTINGS_FILE,
      JSON.stringify(merged, null, 2),
      "utf-8"
    );
    return NextResponse.json({ settings: merged, saved: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 500 }
    );
  }
}
