"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  Building2,
  Cpu,
  CheckCircle2,
  FileText,
  Home,
  ImagePlus,
  Palette,
  RotateCcw,
  Save,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useSettingsStore } from "@/store/useSettingsStore";
import { BrandSettings, DEFAULT_BRAND_SETTINGS } from "@/types/settings";
import { Button } from "@/components/ui/button";
import { Input, Label, Separator } from "@/components/ui/primitives";
import { Switch } from "@/components/ui/switch";
import { AiEngineSettings } from "@/components/settings/AiEngineSettings";
import { cn } from "@/lib/utils";

const brandSettingsSchema = z.object({
  brandName: z.string().min(1, "Brand name is required").max(40),
  brandAccentText: z.string().max(16),
  brandTagline: z.string().max(50),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Valid hex color required"),
  logoDataUrl: z.string(),
  designerName: z.string().min(1, "Designer name is required").max(60),
  designerRole: z.string().max(60),
  firmName: z.string().max(80),
  licenseNumber: z.string().max(40),
  email: z.string().max(80),
  phone: z.string().max(40),
  website: z.string().max(100),
  location: z.string().max(100),
  pageTitle: z.string().min(1, "Page title is required").max(120),
  footerCreditText: z.string().max(120),
  showViewportWatermark: z.boolean(),
  showBlueprintTitleBlock: z.boolean(),
});

const COLOR_SWATCHES = [
  "#f59e0b",
  "#38bdf8",
  "#10b981",
  "#a855f7",
  "#f43f5e",
  "#eab308",
  "#fb923c",
  "#e2e8f0",
];

type SettingsTab = "brand" | "designer" | "page" | "ai";

const TABS: { id: SettingsTab; label: string; hash: string; icon: React.ComponentType<{ className?: string }>; fields: (keyof BrandSettings)[] }[] = [
  { id: "brand", label: "Brand", hash: "brand", icon: Palette, fields: ["brandName", "brandAccentText", "brandTagline", "brandColor", "logoDataUrl"] },
  { id: "designer", label: "Designer & firm", hash: "designer", icon: UserCheck, fields: ["designerName", "designerRole", "firmName", "licenseNumber", "email", "phone", "website", "location"] },
  { id: "page", label: "Page & display", hash: "page", icon: FileText, fields: ["pageTitle", "footerCreditText", "showViewportWatermark", "showBlueprintTitleBlock"] },
  { id: "ai", label: "AI engine", hash: "ai-engine", icon: Cpu, fields: [] },
];

function tabFromHash(): SettingsTab {
  if (typeof window === "undefined") return "brand";
  const h = window.location.hash.replace("#", "");
  return TABS.find((t) => t.hash === h)?.id ?? "brand";
}

export default function SettingsPage() {
  const settings = useSettingsStore((s) => s.settings);
  const hydrated = useSettingsStore((s) => s.hydrated);
  const isSaving = useSettingsStore((s) => s.isSaving);
  const hydrateSettings = useSettingsStore((s) => s.hydrateSettings);
  const saveSettings = useSettingsStore((s) => s.saveSettings);
  const resetSettings = useSettingsStore((s) => s.resetSettings);

  const [savedNotice, setSavedNotice] = useState(false);
  const [tab, setTabState] = useState<SettingsTab>("brand");

  // Deep links such as /settings#ai-engine open the matching tab.
  useEffect(() => {
    const sync = () => setTabState(tabFromHash());
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const setTab = (t: SettingsTab) => {
    setTabState(t);
    const hash = TABS.find((x) => x.id === t)!.hash;
    window.history.replaceState(null, "", `#${hash}`);
  };
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const form = useForm<BrandSettings>({
    resolver: zodResolver(brandSettingsSchema),
    defaultValues: DEFAULT_BRAND_SETTINGS,
  });

  useEffect(() => {
    hydrateSettings();
  }, [hydrateSettings]);

  useEffect(() => {
    if (hydrated) {
      form.reset(settings);
    }
  }, [hydrated, settings, form]);

  const live = form.watch();

  const onInvalid = (errors: Record<string, unknown>) => {
    const bad = TABS.find((t) => t.fields.some((f) => f in errors));
    if (bad) setTab(bad.id);
  };

  const onSubmit = async (values: BrandSettings) => {
    await saveSettings(values);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleReset = async () => {
    const reset = await resetSettings();
    form.reset(reset);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleLogoUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        form.setValue("logoDataUrl", reader.result, { shouldDirty: true });
      }
    };
    reader.readAsDataURL(file);
  };

  const computedFooter =
    live.footerCreditText?.trim() ||
    `Designed by ${live.designerName || "Principal Architect"}${
      live.firmName ? ` • ${live.firmName}` : ""
    }`;

  return (
    <div className="h-screen w-screen overflow-y-auto bg-zinc-950 text-zinc-100">
      {/* Sticky Header */}
      <div className="sticky top-0 z-20 bg-zinc-950/95 backdrop-blur-md">
      <header className="flex items-center justify-between border-b border-zinc-800 px-6 py-3">
        <div className="flex items-center gap-3">
          <Link href="/">
            <Button variant="ghost" size="sm">
              <Home className="h-3.5 w-3.5" />
              Home
            </Button>
          </Link>
          <Link href="/studio">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to 3D Studio
            </Button>
          </Link>
          <div className="h-5 w-px bg-zinc-800" />
          <div>
            <h1 className="text-sm font-semibold text-zinc-100">Settings</h1>
            <p className="text-[11px] text-zinc-400">
              Studio branding, architect details, exports and the AI engine.
            </p>
          </div>
        </div>

        <div className={cn("flex items-center gap-2", tab === "ai" && "invisible")}>
          {form.formState.isDirty && !savedNotice && (
            <span className="text-[11px] text-amber-300">Unsaved changes</span>
          )}
          {savedNotice && (
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Settings Saved
            </span>
          )}
          <Button variant="outline" size="sm" onClick={handleReset} disabled={isSaving}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </Button>
          <Button
            size="sm"
            onClick={form.handleSubmit(onSubmit, onInvalid)}
            disabled={isSaving}
          >
            <Save className="h-3.5 w-3.5" />
            {isSaving ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </header>

      {/* Tabs */}
      <nav
        role="tablist"
        aria-label="Settings sections"
        className="border-b border-zinc-800 px-6"
      >
        <div className="mx-auto flex max-w-6xl gap-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            const hasError = t.fields.some((f) => f in form.formState.errors);
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={cn(
                  "relative inline-flex items-center gap-2 px-3.5 py-3 text-[12.5px] font-medium transition-colors",
                  active ? "text-zinc-100" : "text-zinc-400 hover:text-zinc-200"
                )}
              >
                <Icon className={cn("h-4 w-4", active ? "text-amber-400" : "text-zinc-500")} />
                {t.label}
                {hasError && <span className="h-1.5 w-1.5 rounded-full bg-red-400" aria-label="has errors" />}
                {active && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-amber-400" />}
              </button>
            );
          })}
        </div>
      </nav>
      </div>

      {/* Main Content */}
      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-12">
        {/* Left: Form Sections */}
        <div className={cn("space-y-6", tab === "ai" ? "lg:col-span-12" : "lg:col-span-7")}>
        <form
          onSubmit={form.handleSubmit(onSubmit, onInvalid)}
          className={cn("space-y-6", tab === "ai" && "hidden")}
        >
          {/* 1. Brand & Identity */}
          <section hidden={tab !== "brand"} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-amber-400" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-100">
                Brand &amp; Identity
              </h2>
            </div>
            <Separator />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-1">
                <Label>Brand Name</Label>
                <Input {...form.register("brandName")} placeholder="BuildReal" />
                {form.formState.errors.brandName && (
                  <p className="text-[10px] text-red-400">
                    {form.formState.errors.brandName.message}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label>Accent Suffix</Label>
                <Input {...form.register("brandAccentText")} placeholder="3D" />
              </div>
              <div className="space-y-1">
                <Label>Tagline / Subtitle</Label>
                <Input
                  {...form.register("brandTagline")}
                  placeholder="ArchViz Studio"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Brand Accent Color</Label>
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() =>
                      form.setValue("brandColor", c, { shouldDirty: true })
                    }
                    style={{ backgroundColor: c }}
                    className={`h-6 w-6 rounded-full border-2 cursor-pointer transition-transform ${
                      live.brandColor?.toLowerCase() === c.toLowerCase()
                        ? "border-white scale-110"
                        : "border-zinc-700"
                    }`}
                  />
                ))}
                <input
                  type="color"
                  value={live.brandColor || "#f59e0b"}
                  onChange={(e) =>
                    form.setValue("brandColor", e.target.value, {
                      shouldDirty: true,
                    })
                  }
                  className="h-7 w-10 rounded border border-zinc-700 bg-zinc-900 cursor-pointer"
                />
                <Input
                  {...form.register("brandColor")}
                  className="w-28 font-mono"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Studio Logo (Optional Image Upload or URL)</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => logoInputRef.current?.click()}
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  Upload Logo Image
                </Button>
                {live.logoDataUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      form.setValue("logoDataUrl", "", { shouldDirty: true })
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-400" />
                    Clear Logo
                  </Button>
                )}
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleLogoUpload(file);
                    e.target.value = "";
                  }}
                />
              </div>
              <Input
                {...form.register("logoDataUrl")}
                placeholder="Or paste an image URL / data URL..."
              />
            </div>
          </section>

          {/* 2. Designer & Architectural Firm Details */}
          <section hidden={tab !== "designer"} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-amber-400" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-100">
                Designer &amp; Architectural Firm Details
              </h2>
            </div>
            <Separator />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Designer / Architect Name</Label>
                <Input
                  {...form.register("designerName")}
                  placeholder="e.g. Ar. Karthik Sharma"
                />
                {form.formState.errors.designerName && (
                  <p className="text-[10px] text-red-400">
                    {form.formState.errors.designerName.message}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label>Role / Designation</Label>
                <Input
                  {...form.register("designerRole")}
                  placeholder="e.g. Principal Architect"
                />
              </div>
              <div className="space-y-1">
                <Label>Firm / Studio Name</Label>
                <Input
                  {...form.register("firmName")}
                  placeholder="e.g. Horizon Design Studio"
                />
              </div>
              <div className="space-y-1">
                <Label>Architect License / Reg. No.</Label>
                <Input
                  {...form.register("licenseNumber")}
                  placeholder="e.g. COA / CA-2026-8421"
                />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input
                  {...form.register("email")}
                  placeholder="studio@example.com"
                />
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input
                  {...form.register("phone")}
                  placeholder="+1 (555) 234-5678"
                />
              </div>
              <div className="space-y-1">
                <Label>Website</Label>
                <Input
                  {...form.register("website")}
                  placeholder="https://studio.example.com"
                />
              </div>
              <div className="space-y-1">
                <Label>Studio Location / Address</Label>
                <Input
                  {...form.register("location")}
                  placeholder="Bengaluru / San Francisco"
                />
              </div>
            </div>
          </section>

          {/* 3. Page Text & Display Controls */}
          <section hidden={tab !== "page"} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-amber-400" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-100">
                Page Text &amp; Display Controls
              </h2>
            </div>
            <Separator />

            <div className="space-y-3">
              <div className="space-y-1">
                <Label>Browser Page Title (document.title)</Label>
                <Input {...form.register("pageTitle")} />
              </div>

              <div className="space-y-1">
                <Label>
                  Custom Footer Credit Text (leave blank to auto-generate from Designer &amp; Firm)
                </Label>
                <Input
                  {...form.register("footerCreditText")}
                  placeholder={`Designed by ${live.designerName || "Principal Architect"}`}
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <div>
                  <Label className="text-zinc-200">
                    Show Designer Watermark on 3D Viewport
                  </Label>
                  <p className="text-[11px] text-zinc-500">
                    Displays a subtle top-left brand &amp; architect credit badge in the 3D scene and PNG renders.
                  </p>
                </div>
                <Switch
                  checked={live.showViewportWatermark}
                  onCheckedChange={(v) =>
                    form.setValue("showViewportWatermark", v, {
                      shouldDirty: true,
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <div>
                  <Label className="text-zinc-200">
                    Show Architectural Title Block on 2D Blueprints
                  </Label>
                  <p className="text-[11px] text-zinc-500">
                    Prints brand, firm, designer name, and license stamp onto 2D floor plans and PNG exports.
                  </p>
                </div>
                <Switch
                  checked={live.showBlueprintTitleBlock}
                  onCheckedChange={(v) =>
                    form.setValue("showBlueprintTitleBlock", v, {
                      shouldDirty: true,
                    })
                  }
                />
              </div>
            </div>
          </section>
        </form>

        {/* 4. AI Engine (saved separately; the API key stays on the server) */}
        {tab === "ai" && (
          <div className="mx-auto max-w-4xl">
            <AiEngineSettings />
          </div>
        )}
        </div>

        {/* Right: Live Preview Card */}
        <aside className={cn("lg:col-span-5", tab === "ai" && "hidden")}>
          <div className="sticky top-32 rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-5">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-100">
                Live Studio Preview
              </h2>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Preview updates immediately as you edit fields on the left.
              </p>
            </div>

            {/* 1. Brand Lockup Preview */}
            <div className="space-y-1.5">
              <Label className="uppercase tracking-wider text-[10px]">
                Brand Lockup
              </Label>
              <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  {live.logoDataUrl ? (
                    <img
                      src={live.logoDataUrl}
                      alt={live.brandName}
                      className="h-8 w-8 rounded-md object-cover border border-zinc-700"
                    />
                  ) : (
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-950 shadow"
                      style={{ backgroundColor: live.brandColor || "#f59e0b" }}
                    >
                      <Building2 className="h-4 w-4 stroke-[2.4]" />
                    </div>
                  )}
                  <div className="leading-tight">
                    <div className="text-xs font-bold tracking-tight text-zinc-100">
                      {live.brandName || "BuildReal"}{" "}
                      <span style={{ color: live.brandColor || "#f59e0b" }}>
                        {live.brandAccentText}
                      </span>
                    </div>
                    <div className="text-[9px] uppercase tracking-widest text-zinc-500">
                      {live.brandTagline || "ArchViz Studio"}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] text-zinc-500 font-mono">
                  {live.firmName}
                </span>
              </div>
            </div>

            {/* 2. 3D Viewport Designer Watermark Preview */}
            <div className="space-y-1.5">
              <Label className="uppercase tracking-wider text-[10px]">
                3D Viewport Designer Watermark
              </Label>
              <div className="relative h-28 rounded-lg border border-zinc-800 bg-gradient-to-br from-slate-800 via-slate-900 to-zinc-950 p-3 overflow-hidden">
                {live.showViewportWatermark ? (
                  <div className="inline-flex items-center gap-2 rounded-lg border border-zinc-700/80 bg-zinc-950/85 px-2.5 py-1.5 backdrop-blur-md shadow">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: live.brandColor || "#f59e0b" }}
                    />
                    <div className="leading-tight">
                      <div className="text-[11px] font-semibold text-zinc-100">
                        {live.brandName} {live.brandAccentText}
                        {live.firmName ? ` • ${live.firmName}` : ""}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        Designed by {live.designerName || "Principal Architect"}
                        {live.designerRole ? ` (${live.designerRole})` : ""}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-zinc-500">
                    Viewport watermark hidden
                  </div>
                )}
              </div>
            </div>

            {/* 3. 2D Blueprint Title Block Preview */}
            <div className="space-y-1.5">
              <Label className="uppercase tracking-wider text-[10px]">
                2D Blueprint Sheet Title Block
              </Label>
              <div className="rounded-lg border border-zinc-300 bg-slate-50 p-3 text-slate-900">
                {live.showBlueprintTitleBlock ? (
                  <div className="ml-auto max-w-[270px] border-2 border-slate-900 bg-white p-2 text-[10px]">
                    <div className="flex items-center justify-between border-b border-slate-300 pb-1 font-bold">
                      <span>
                        {live.brandName} {live.brandAccentText}
                      </span>
                      <span className="font-mono text-[9px] text-slate-500">
                        GROUND FLOOR
                      </span>
                    </div>
                    <div className="mt-1 font-semibold text-slate-800">
                      {live.firmName || "Architectural Studio"}
                    </div>
                    <div className="text-slate-600">
                      Architect: {live.designerName || "Principal Architect"}
                      {live.designerRole ? ` — ${live.designerRole}` : ""}
                    </div>
                    {(live.licenseNumber || live.location) && (
                      <div className="text-[9px] text-slate-500 font-mono mt-0.5">
                        {[live.licenseNumber, live.location]
                          .filter(Boolean)
                          .join(" • ")}
                      </div>
                    )}
                    {(live.email || live.phone || live.website) && (
                      <div className="text-[9px] text-slate-500 mt-0.5 truncate">
                        {[live.email, live.phone, live.website]
                          .filter(Boolean)
                          .join(" | ")}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-4 text-center text-xs text-slate-500">
                    Blueprint title block disabled
                  </div>
                )}
              </div>
            </div>

            {/* 4. Footer Credit Preview */}
            <div className="space-y-1.5">
              <Label className="uppercase tracking-wider text-[10px]">
                Bottom Status Bar Credit
              </Label>
              <div className="rounded border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-[11px] text-zinc-400">
                {computedFooter}
              </div>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
