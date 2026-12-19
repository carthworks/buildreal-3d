import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { z } from "zod";
import { BrandSettings, DEFAULT_BRAND_SETTINGS } from "@/types/settings";
import {
  ensureDataDir,
  getDataPath,
  isFsReadOnlyError,
  isReadOnlyRuntime,
} from "@/lib/server/storage";

export const runtime = "nodejs";

const SETTINGS_FILE = getDataPath("settings.json");

const brandSettingsSchema = z
  .object({
    brandName: z.string().max(120).optional(),
    brandTagline: z.string().max(240).optional(),
    pageTitle: z.string().max(160).optional(),
    logoDataUrl: z.string().max(2_000_000).optional(),
    designerName: z.string().max(120).optional(),
    designerTitle: z.string().max(120).optional(),
    designerPhone: z.string().max(60).optional(),
    designerEmail: z.string().max(160).optional(),
    designerWebsite: z.string().max(200).optional(),
    designerAddress: z.string().max(300).optional(),
    footerNote: z.string().max(300).optional(),
    agentsDefaultMode: z.enum(["auto", "offline"]).optional(),
    agentsDefaultTab: z.enum(["design", "styler", "vastu", "boq"]).optional(),
    agentsDefaultThemeId: z.string().max(64).optional(),
    agentsAutoApplyEdits: z.boolean().optional(),
    agentsShowToolbarButton: z.boolean().optional(),
    showHomeUpdatesSection: z.boolean().optional(),
    showWelcomeOnFirstVisit: z.boolean().optional(),
    enableSmoothScroll: z.boolean().optional(),
    homeTheme: z.enum(["light", "medium", "dark"]).optional(),
  })
  .passthrough();

export async function GET() {
  if (isReadOnlyRuntime()) {
    return NextResponse.json({
      settings: DEFAULT_BRAND_SETTINGS,
      storage: "client-only",
    });
  }
  try {
    const writable = await ensureDataDir(path.dirname(SETTINGS_FILE));
    if (!writable) {
      return NextResponse.json({
        settings: DEFAULT_BRAND_SETTINGS,
        storage: "client-only",
      });
    }
    const raw = await fs.readFile(SETTINGS_FILE, "utf-8").catch(() => null);
    if (!raw) {
      return NextResponse.json({
        settings: DEFAULT_BRAND_SETTINGS,
        storage: "filesystem",
      });
    }
    const parsed = JSON.parse(raw) as Partial<BrandSettings>;
    return NextResponse.json({
      settings: { ...DEFAULT_BRAND_SETTINGS, ...parsed },
      storage: "filesystem",
    });
  } catch (err) {
    if (isFsReadOnlyError(err)) {
      return NextResponse.json({
        settings: DEFAULT_BRAND_SETTINGS,
        storage: "client-only",
      });
    }
    console.error("[api/settings] GET failed:", err);
    return NextResponse.json(
      {
        settings: DEFAULT_BRAND_SETTINGS,
        error: "Failed to load settings",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = brandSettingsSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid settings payload" },
      { status: 400 }
    );
  }

  const merged: BrandSettings = {
    ...DEFAULT_BRAND_SETTINGS,
    ...(parsed.data as Partial<BrandSettings>),
  };

  if (isReadOnlyRuntime()) {
    return NextResponse.json({
      settings: merged,
      saved: false,
      storage: "client-only",
    });
  }

  try {
    const writable = await ensureDataDir(path.dirname(SETTINGS_FILE));
    if (!writable) {
      return NextResponse.json({
        settings: merged,
        saved: false,
        storage: "client-only",
      });
    }
    await fs.writeFile(
      SETTINGS_FILE,
      JSON.stringify(merged, null, 2),
      "utf-8"
    );
    return NextResponse.json({
      settings: merged,
      saved: true,
      storage: "filesystem",
    });
  } catch (err) {
    if (isFsReadOnlyError(err)) {
      return NextResponse.json({
        settings: merged,
        saved: false,
        storage: "client-only",
      });
    }
    console.error("[api/settings] POST failed:", err);
    return NextResponse.json(
      { error: "Failed to save settings" },
      { status: 500 }
    );
  }
}
