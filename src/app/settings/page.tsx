"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Compass,
  Contrast,
  Cpu,
  FileText,
  Home,
  ImagePlus,
  IndianRupee,
  Moon,
  Palette,
  Presentation,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  Trash2,
  UserCheck,
  Wand2,
} from "lucide-react";
import { AiEngineSettings } from "@/components/settings/AiEngineSettings";
import { Button } from "@/components/ui/button";
import { Input, Label, Separator } from "@/components/ui/primitives";
import { Switch } from "@/components/ui/switch";
import { APP_VERSION, RELEASE_DATE, RELEASE_UPDATES } from "@/data/releaseUpdates";
import { STYLE_THEMES } from "@/lib/ai/agentFallback";
import { useAiStatus } from "@/lib/ai/useAiStatus";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/store/useSettingsStore";
import {
  AgentsDefaultTab,
  BrandSettings,
  DEFAULT_BRAND_SETTINGS,
  HomeTheme,
} from "@/types/settings";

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
  agentsDefaultMode: z.enum(["auto", "offline"]),
  agentsDefaultTab: z.enum(["design", "styler", "vastu", "boq"]),
  agentsDefaultThemeId: z.string().min(1).max(64),
  agentsAutoApplyEdits: z.boolean(),
  agentsShowToolbarButton: z.boolean(),
  showHomeUpdatesSection: z.boolean(),
  showWelcomeOnFirstVisit: z.boolean(),
  enableSmoothScroll: z.boolean(),
  homeTheme: z.enum(["light", "medium", "dark"]),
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

const AGENT_TAB_OPTIONS: {
  id: AgentsDefaultTab;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "design", label: "Design Copilot", desc: "Prompt-to-House & edits", icon: Wand2 },
  { id: "styler", label: "Styler", desc: "Themes & room finishes", icon: Palette },
  { id: "vastu", label: "Vastu & Audit", desc: "Compass & daylight check", icon: Compass },
  { id: "boq", label: "BOQ Advisor", desc: "Cost & ₹ savings", icon: IndianRupee },
];

type SettingsTab = "brand" | "designer" | "page" | "agents" | "ai" | "updates";

const TABS: {
  id: SettingsTab;
  label: string;
  subtitle: string;
  hash: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  fields: (keyof BrandSettings)[];
}[] = [
  {
    id: "brand",
    label: "Brand & Identity",
    subtitle: "Logo, colors, lockup",
    hash: "brand",
    icon: Palette,
    fields: ["brandName", "brandAccentText", "brandTagline", "brandColor", "logoDataUrl"],
  },
  {
    id: "designer",
    label: "Designer & Firm",
    subtitle: "Architect info & contacts",
    hash: "designer",
    icon: UserCheck,
    fields: [
      "designerName",
      "designerRole",
      "firmName",
      "licenseNumber",
      "email",
      "phone",
      "website",
      "location",
    ],
  },
  {
    id: "page",
    label: "Page & Display",
    subtitle: "Titles, watermarks, scroll",
    hash: "page",
    icon: FileText,
    fields: [
      "pageTitle",
      "footerCreditText",
      "showViewportWatermark",
      "showBlueprintTitleBlock",
      "enableSmoothScroll",
      "homeTheme",
    ],
  },
  {
    id: "agents",
    label: "Studio Agents",
    subtitle: "AI/offline defaults & themes",
    hash: "agents",
    badge: "New",
    icon: Sparkles,
    fields: [
      "agentsDefaultMode",
      "agentsDefaultTab",
      "agentsDefaultThemeId",
      "agentsAutoApplyEdits",
      "agentsShowToolbarButton",
    ],
  },
  {
    id: "ai",
    label: "AI Engine",
    subtitle: "Ollama, API keys & models",
    hash: "ai-engine",
    icon: Cpu,
    fields: [],
  },
  {
    id: "updates",
    label: "Updates & What's New",
    subtitle: "v2.4 changelog & banners",
    hash: "updates",
    badge: "v2.4",
    icon: Sparkles,
    fields: ["showHomeUpdatesSection", "showWelcomeOnFirstVisit"],
  },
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
  const { status: aiStatus, checking: aiChecking } = useAiStatus();

  const [savedNotice, setSavedNotice] = useState(false);
  const [welcomeResetNotice, setWelcomeResetNotice] = useState(false);
  const [tab, setTabState] = useState<SettingsTab>("brand");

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

  const handleResetWelcomeFlag = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("buildreal_welcome_seen");
      setWelcomeResetNotice(true);
      setTimeout(() => setWelcomeResetNotice(false), 3000);
    }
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

  const aiConnected = Boolean(aiStatus?.enabled && aiStatus?.connected);
  const selectedTheme =
    STYLE_THEMES.find((t) => t.id === live.agentsDefaultThemeId) ?? STYLE_THEMES[0];
  const selectedAgentMeta =
    AGENT_TAB_OPTIONS.find((a) => a.id === live.agentsDefaultTab) ??
    AGENT_TAB_OPTIONS[0];
  const showBrandPreview = tab === "brand" || tab === "designer" || tab === "page";

  return (
    <div
      className={cn(
        "h-screen w-screen overflow-y-auto overflow-x-hidden bg-zinc-950 text-zinc-100",
        live.enableSmoothScroll !== false && "scroll-smooth"
      )}
    >
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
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
            <Link href="/how-to" className="hidden sm:inline-flex">
              <Button variant="ghost" size="sm">
                <BookOpen className="h-3.5 w-3.5" />
                How-To
              </Button>
            </Link>
            <div className="hidden h-5 w-px bg-zinc-800 md:block" />
            <div className="hidden md:block">
              <h1 className="text-sm font-semibold text-zinc-100">
                Settings · BuildReal 3D v{APP_VERSION}
              </h1>
              <p className="text-[11px] text-zinc-400">
                Studio branding, Studio Agents defaults, AI engine &amp; updates
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("ai")}
              className={cn(
                "hidden items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] transition-colors cursor-pointer sm:inline-flex",
                aiConnected
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15"
                  : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700"
              )}
              title="Jump to AI Engine settings"
            >
              <Cpu
                className={cn(
                  "h-3.5 w-3.5",
                  aiConnected ? "text-emerald-400" : "text-zinc-400"
                )}
              />
              {aiChecking
                ? "Checking AI..."
                : aiConnected
                ? `AI Ready (${aiStatus?.provider === "ollama" ? "Ollama" : "API"})`
                : "Offline Mode"}
            </button>

            <div className={cn("flex items-center gap-2", tab === "ai" && "hidden")}>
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
                <span className="hidden sm:inline">Reset Defaults</span>
              </Button>
              <Button
                size="sm"
                onClick={form.handleSubmit(onSubmit, onInvalid)}
                disabled={isSaving}
                className="bg-amber-500 font-semibold text-zinc-950 hover:bg-amber-400"
              >
                <Save className="h-3.5 w-3.5" />
                {isSaving ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Layout: Sidebar + Content */}
      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-5 py-6 lg:grid-cols-12">
        {/* Left Navigation Rail */}
        <aside className="lg:col-span-3">
          <nav
            role="tablist"
            aria-label="Settings sections"
            className="flex gap-1.5 overflow-x-auto pb-2 lg:sticky lg:top-20 lg:flex-col lg:overflow-visible lg:pb-0"
          >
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
                    "flex shrink-0 items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer lg:w-full",
                    active
                      ? "border-amber-500/60 bg-amber-500/10 text-zinc-100"
                      : "border-zinc-800/70 bg-zinc-900/40 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "text-amber-400" : "text-zinc-500"
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span className="truncate">{t.label}</span>
                      {t.badge && (
                        <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-300">
                          {t.badge}
                        </span>
                      )}
                      {hasError && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-red-400"
                          aria-label="has errors"
                        />
                      )}
                    </div>
                    <div className="hidden text-[10.5px] text-zinc-400 lg:block">
                      {t.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right Main Content */}
        <div className="lg:col-span-9">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Form Column */}
            <div
              className={cn(
                "space-y-6",
                tab === "ai" || tab === "updates" ? "xl:col-span-12" : "xl:col-span-7"
              )}
            >
              <form
                onSubmit={form.handleSubmit(onSubmit, onInvalid)}
                className={cn("space-y-6", tab === "ai" && "hidden")}
              >
                {/* 1. Brand & Identity */}
                <section
                  hidden={tab !== "brand"}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 space-y-4"
                >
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
                <section
                  hidden={tab !== "designer"}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 space-y-4"
                >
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
                        placeholder="+91 98400 00000"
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
                        placeholder="Chennai / Bengaluru"
                      />
                    </div>
                  </div>
                </section>

                {/* 3. Page Text & Display Controls */}
                <section
                  hidden={tab !== "page"}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 space-y-4"
                >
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

                    <div className="flex items-center justify-between gap-4 pt-1">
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

                    <div className="flex items-center justify-between gap-4 pt-1">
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

                    <div className="space-y-2 pt-1">
                      <div>
                        <Label className="text-zinc-200">Home Page Theme</Label>
                        <p className="text-[11px] text-zinc-500">
                          Choose the appearance of the Home landing page (Light, Medium, or Dark).
                        </p>
                      </div>
                      <div
                        role="radiogroup"
                        aria-label="Home page theme"
                        className="inline-flex w-full max-w-sm rounded-lg border border-zinc-800 bg-zinc-950/70 p-1 gap-1"
                      >
                        {(
                          [
                            { id: "light", label: "Light", icon: Sun },
                            { id: "medium", label: "Medium", icon: Contrast },
                            { id: "dark", label: "Dark", icon: Moon },
                          ] as {
                            id: HomeTheme;
                            label: string;
                            icon: React.ComponentType<{ className?: string }>;
                          }[]
                        ).map((opt) => {
                          const Icon = opt.icon;
                          const active = (live.homeTheme ?? "dark") === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() =>
                                form.setValue("homeTheme", opt.id, {
                                  shouldDirty: true,
                                })
                              }
                              className={cn(
                                "flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                                active
                                  ? "bg-amber-500 text-zinc-950 shadow-sm"
                                  : "text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100"
                              )}
                            >
                              <Icon className="h-3.5 w-3.5" />
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 pt-1">
                      <div>
                        <Label className="text-zinc-200">Smooth Page Scrolling</Label>
                        <p className="text-[11px] text-zinc-500">
                          Enables smooth anchor transitions on the Home page and Settings.
                        </p>
                      </div>
                      <Switch
                        checked={live.enableSmoothScroll}
                        onCheckedChange={(v) =>
                          form.setValue("enableSmoothScroll", v, {
                            shouldDirty: true,
                          })
                        }
                      />
                    </div>
                  </div>
                </section>

                {/* 4. Studio Agents Preferences */}
                <section
                  hidden={tab !== "agents"}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 space-y-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-amber-400" />
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-100">
                        Studio Agents Behavior &amp; Defaults
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("ai")}
                      className="text-[11px] font-medium text-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      AI Provider Settings →
                    </button>
                  </div>
                  <Separator />

                  {/* Default Execution Mode */}
                  <div className="space-y-2">
                    <Label>Default Execution Mode</Label>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(
                        [
                          [
                            "auto",
                            "Auto (AI + Offline Fallback)",
                            "Uses Ollama / External API when connected; falls back offline automatically.",
                          ],
                          [
                            "offline",
                            "Offline Deterministic Only",
                            "Always runs local rule-based synthesis & audits with zero LLM calls.",
                          ],
                        ] as const
                      ).map(([value, title, desc]) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() =>
                            form.setValue("agentsDefaultMode", value, {
                              shouldDirty: true,
                            })
                          }
                          className={cn(
                            "rounded-xl border p-3 text-left transition-colors cursor-pointer",
                            live.agentsDefaultMode === value
                              ? "border-amber-500/70 bg-amber-500/10"
                              : "border-zinc-800 bg-zinc-950/50 hover:border-zinc-700"
                          )}
                        >
                          <div className="text-xs font-semibold text-zinc-100">
                            {title}
                          </div>
                          <div className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                            {desc}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Default Agent Tab */}
                  <div className="space-y-2">
                    <Label>Default Agent Tab When Opening Studio Agents</Label>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {AGENT_TAB_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = live.agentsDefaultTab === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              form.setValue("agentsDefaultTab", opt.id, {
                                shouldDirty: true,
                              })
                            }
                            className={cn(
                              "flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer",
                              active
                                ? "border-amber-500/70 bg-amber-500/10"
                                : "border-zinc-800 bg-zinc-950/50 hover:border-zinc-700"
                            )}
                          >
                            <Icon
                              className={cn(
                                "mt-0.5 h-4 w-4 shrink-0",
                                active ? "text-amber-400" : "text-zinc-500"
                              )}
                            />
                            <div>
                              <div className="text-xs font-semibold text-zinc-100">
                                {opt.label}
                              </div>
                              <div className="text-[10.5px] text-zinc-400">
                                {opt.desc}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Preferred Styler Theme */}
                  <div className="space-y-2">
                    <Label>Preferred Styler Theme Preset</Label>
                    <div className="grid grid-cols-1 gap-2">
                      {STYLE_THEMES.map((theme) => {
                        const active = live.agentsDefaultThemeId === theme.id;
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            onClick={() =>
                              form.setValue("agentsDefaultThemeId", theme.id, {
                                shouldDirty: true,
                              })
                            }
                            className={cn(
                              "flex items-center justify-between gap-3 rounded-xl border p-2.5 text-left transition-colors cursor-pointer",
                              active
                                ? "border-amber-500/70 bg-amber-500/10"
                                : "border-zinc-800 bg-zinc-950/50 hover:border-zinc-700"
                            )}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="flex shrink-0 -space-x-1">
                                <span
                                  className="h-4 w-4 rounded-full border border-white/20"
                                  style={{ backgroundColor: theme.exterior.wallColor }}
                                />
                                <span
                                  className="h-4 w-4 rounded-full border border-white/20"
                                  style={{ backgroundColor: theme.exterior.accentColor }}
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-zinc-100">
                                  {theme.name}
                                </div>
                                <div className="truncate text-[10.5px] text-zinc-400">
                                  {theme.tagline}
                                </div>
                              </div>
                            </div>
                            {active && (
                              <span className="shrink-0 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                                Preferred
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Toggles */}
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <Label className="text-zinc-200">
                          Auto-Apply Proposed 3D Edits
                        </Label>
                        <p className="text-[11px] text-zinc-500">
                          Applies agent actions immediately instead of waiting for &quot;Apply to 3D Studio&quot;. Ctrl+Z always undoes.
                        </p>
                      </div>
                      <Switch
                        checked={live.agentsAutoApplyEdits}
                        onCheckedChange={(v) =>
                          form.setValue("agentsAutoApplyEdits", v, {
                            shouldDirty: true,
                          })
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <Label className="text-zinc-200">
                          Show Agents Button in 3D Studio Toolbar
                        </Label>
                        <p className="text-[11px] text-zinc-500">
                          Keep Studio Agents accessible in the top toolbar next to Estimate &amp; Vastu.
                        </p>
                      </div>
                      <Switch
                        checked={live.agentsShowToolbarButton}
                        onCheckedChange={(v) =>
                          form.setValue("agentsShowToolbarButton", v, {
                            shouldDirty: true,
                          })
                        }
                      />
                    </div>
                  </div>
                </section>

                {/* 6. Updates & What's New */}
                <section hidden={tab !== "updates"} className="space-y-6">
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-300">
                          BuildReal 3D v{APP_VERSION} · {RELEASE_DATE}
                        </div>
                        <h2 className="mt-1.5 text-sm font-semibold text-zinc-100">
                          Updates, Release Highlights &amp; Onboarding
                        </h2>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href="/">
                          <Button type="button" variant="outline" size="sm">
                            <Home className="h-3.5 w-3.5" />
                            View Home Page
                          </Button>
                        </Link>
                        <Link href="/studio?welcome=1">
                          <Button type="button" variant="outline" size="sm">
                            <Presentation className="h-3.5 w-3.5" />
                            Replay Welcome Tour
                          </Button>
                        </Link>
                      </div>
                    </div>

                    <Separator />

                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <Label className="text-zinc-200">
                            Show Latest Updates Section on Home Page (`/`)
                          </Label>
                          <p className="text-[11px] text-zinc-500">
                            Controls the December 2026 release banner and Latest Updates cards on the Home page.
                          </p>
                        </div>
                        <Switch
                          checked={live.showHomeUpdatesSection}
                          onCheckedChange={(v) =>
                            form.setValue("showHomeUpdatesSection", v, {
                              shouldDirty: true,
                            })
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <Label className="text-zinc-200">
                            Show Welcome Tour on First Studio Visit
                          </Label>
                          <p className="text-[11px] text-zinc-500">
                            Displays the 5-slide onboarding tour the first time a browser opens `/studio`.
                          </p>
                        </div>
                        <Switch
                          checked={live.showWelcomeOnFirstVisit}
                          onCheckedChange={(v) =>
                            form.setValue("showWelcomeOnFirstVisit", v, {
                              shouldDirty: true,
                            })
                          }
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleResetWelcomeFlag}
                          className="border border-zinc-800"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reset &quot;Seen Welcome Tour&quot; Browser Flag
                        </Button>
                        <Link href="/how-to">
                          <Button type="button" variant="ghost" size="sm">
                            <BookOpen className="h-3.5 w-3.5" />
                            Open How-To Guide
                          </Button>
                        </Link>
                        {welcomeResetNotice && (
                          <span className="text-[11px] text-emerald-300">
                            Welcome flag cleared for next `/studio` visit.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Changelog Timeline */}
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 space-y-4">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-100">
                        What&apos;s New Changelog
                      </h3>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Recent capabilities shipped in BuildReal 3D (`01-demo`).
                      </p>
                    </div>
                    <Separator />
                    <div className="space-y-4">
                      {RELEASE_UPDATES.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-zinc-800/90 bg-zinc-950/60 p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-amber-300">
                                {item.badge}
                              </span>
                              <span className="text-[11px] font-mono text-zinc-400">
                                v{item.version} · {item.date}
                              </span>
                            </div>
                            <Link
                              href={item.ctaHref}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 hover:text-amber-300"
                            >
                              {item.ctaLabel}
                              <ArrowRight className="h-3 w-3" />
                            </Link>
                          </div>
                          <div className="text-sm font-semibold text-white">
                            {item.title}
                          </div>
                          <p className="text-xs leading-relaxed text-zinc-300">
                            {item.summary}
                          </p>
                          <ul className="list-disc space-y-1 pl-4 text-[11px] text-zinc-400">
                            {item.highlights.map((h) => (
                              <li key={h}>{h}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              </form>

              {/* 5. AI Engine (saved separately; the API key stays on the server) */}
              {tab === "ai" && (
                <div className="max-w-3xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-3 text-xs text-zinc-300">
                    <span>
                      Looking to configure default agent tabs, Styler themes, or offline-first mode?
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab("agents")}
                      className="font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      Open Studio Agents Settings →
                    </button>
                  </div>
                  <AiEngineSettings />
                </div>
              )}
            </div>

            {/* Right Contextual Preview Column */}
            {showBrandPreview && (
              <aside className="xl:col-span-5">
                <div className="sticky top-20 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-5">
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
                          // eslint-disable-next-line @next/next/no-img-element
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
            )}

            {tab === "agents" && (
              <aside className="xl:col-span-5">
                <div className="sticky top-20 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
                  <div>
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-100">
                      Studio Agents Summary
                    </h2>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Active defaults applied when opening Agents in 3D Studio.
                    </p>
                  </div>
                  <Separator />

                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2">
                      <span className="text-zinc-400">Execution mode</span>
                      <span className="font-medium text-zinc-100">
                        {live.agentsDefaultMode === "offline"
                          ? "Offline Deterministic"
                          : "Auto (AI + Fallback)"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2">
                      <span className="text-zinc-400">Default tab</span>
                      <span className="font-medium text-zinc-100">
                        {selectedAgentMeta.label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2">
                      <span className="text-zinc-400">Preferred theme</span>
                      <span className="font-medium text-amber-300">
                        {selectedTheme.name}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2">
                      <span className="text-zinc-400">Auto-apply edits</span>
                      <span className="font-medium text-zinc-100">
                        {live.agentsAutoApplyEdits ? "On (Ctrl+Z undoes)" : "Preview first"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2">
                      <span className="text-zinc-400">AI Engine status</span>
                      <span
                        className={cn(
                          "font-medium",
                          aiConnected ? "text-emerald-300" : "text-zinc-300"
                        )}
                      >
                        {aiConnected
                          ? `${aiStatus?.provider === "ollama" ? "Ollama" : "API"} · ${aiStatus?.textModel || aiStatus?.visionModel}`
                          : "Offline (deterministic active)"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 pt-1">
                    <Link href="/studio?panel=agents" className="w-full">
                      <Button className="w-full bg-amber-500 font-semibold text-zinc-950 hover:bg-amber-400">
                        <Sparkles className="h-4 w-4" />
                        Launch Studio Agents
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setTab("ai")}
                      className="w-full"
                    >
                      <Cpu className="h-3.5 w-3.5" />
                      Configure AI Engine
                    </Button>
                  </div>
                </div>
              </aside>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
