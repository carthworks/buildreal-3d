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
import { getSiteThemeStyle, normalizeHomeTheme, SITE_THEME_META } from "@/lib/siteTheme";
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
  samplePrompt: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "design",
    label: "Design Copilot",
    desc: "Prompt-to-House & edits",
    samplePrompt: "Create a 30×40 East-facing 3BHK with car parking and utility",
    icon: Wand2,
  },
  {
    id: "styler",
    label: "Styler",
    desc: "Themes & room finishes",
    samplePrompt: "Warm plaster facade with teak accents and evening dusk lighting",
    icon: Palette,
  },
  {
    id: "vastu",
    label: "Vastu & Audit",
    desc: "Compass & daylight check",
    samplePrompt: "Check entrance bearing, Brahmasthan, and windowless rooms",
    icon: Compass,
  },
  {
    id: "boq",
    label: "BOQ Advisor",
    desc: "Cost & ₹ savings",
    samplePrompt: "Summarize ₹/sq ft cost drivers and flooring swap savings",
    icon: IndianRupee,
  },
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
    subtitle: "Titles, palette, watermarks",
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
    subtitle: `v${APP_VERSION} changelog & banners`,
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

  const activeTheme: HomeTheme = normalizeHomeTheme(live.homeTheme ?? settings.homeTheme);
  const accent = live.brandColor || "#f59e0b";
  const aiConnected = Boolean(aiStatus?.enabled && aiStatus?.connected);
  const selectedTheme =
    STYLE_THEMES.find((t) => t.id === live.agentsDefaultThemeId) ?? STYLE_THEMES[0];
  const selectedAgentMeta =
    AGENT_TAB_OPTIONS.find((a) => a.id === live.agentsDefaultTab) ??
    AGENT_TAB_OPTIONS[0];
  const showBrandPreview = tab === "brand" || tab === "designer" || tab === "page";
  const smoothScroll = live.enableSmoothScroll !== false;

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const html = document.documentElement;
    if (smoothScroll && !prefersReduced) {
      html.classList.add("scroll-smooth");
    } else {
      html.classList.remove("scroll-smooth");
    }
    return () => {
      html.classList.remove("scroll-smooth");
    };
  }, [smoothScroll]);

  return (
    <div
      data-site-theme={activeTheme}
      style={getSiteThemeStyle(accent, activeTheme)}
      className="min-h-dvh w-full overflow-x-clip bg-[var(--site-bg)] text-[var(--site-ink)] transition-colors duration-200"
    >
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 border-b border-[var(--site-border)] bg-[var(--site-header)] backdrop-blur-md transition-colors duration-200">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="inline-flex h-8 items-center gap-1.5 px-2 text-xs font-medium text-[var(--site-body)] transition-colors hover:text-[var(--site-ink)]"
            >
              <Home className="h-3.5 w-3.5" />
              Home
            </Link>
            <Link
              href="/studio"
              className="inline-flex h-8 items-center gap-1.5 border border-[var(--site-border-strong)] bg-[var(--site-surface)] px-2.5 text-xs font-medium text-[var(--site-ink)] transition-colors hover:bg-[var(--site-elevated)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              3D Studio
            </Link>
            <Link
              href="/how-to"
              className="hidden h-8 items-center gap-1.5 px-2 text-xs font-medium text-[var(--site-body)] transition-colors hover:text-[var(--site-ink)] sm:inline-flex"
            >
              <BookOpen className="h-3.5 w-3.5" />
              How-To
            </Link>
            <div className="hidden h-4 w-px bg-[var(--site-border-strong)] md:block" />
            <div className="hidden md:block">
              <h1 className="font-display text-sm font-bold text-[var(--site-ink)]">
                Settings <span className="font-mono text-[11px] font-normal text-[var(--site-muted)]">v{APP_VERSION}</span>
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("ai")}
              className={cn(
                "hidden items-center gap-1.5 border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer sm:inline-flex",
                aiConnected
                  ? "border-[var(--site-success-border)] bg-[var(--site-success-bg)] text-[var(--site-success-ink)]"
                  : "border-[var(--site-border)] bg-[var(--site-surface)] text-[var(--site-muted)] hover:border-[var(--site-border-strong)] hover:text-[var(--site-ink)]"
              )}
              title="Jump to AI Engine settings"
            >
              <Cpu className="h-3.5 w-3.5" />
              {aiChecking
                ? "Checking AI..."
                : aiConnected
                  ? `AI Ready (${aiStatus?.provider === "ollama" ? "Ollama" : "API"})`
                  : "Offline Mode"}
            </button>

            <div className={cn("flex items-center gap-2", tab === "ai" && "hidden")}>
              {form.formState.isDirty && !savedNotice && (
                <span className="font-mono text-[10.5px] text-[var(--site-accent-text)]">
                  Unsaved
                </span>
              )}
              {savedNotice && (
                <span className="inline-flex items-center gap-1 border border-[var(--site-success-border)] bg-[var(--site-success-bg)] px-2.5 py-1 text-xs font-medium text-[var(--site-success-ink)]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Saved
                </span>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handleReset}
                disabled={isSaving}
                className="rounded-none border-[var(--site-border-strong)] bg-[var(--site-surface)] text-[var(--site-ink)] hover:bg-[var(--site-elevated)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </Button>
              <button
                type="button"
                onClick={form.handleSubmit(onSubmit, onInvalid)}
                disabled={isSaving}
                className="inline-flex h-8 items-center gap-1.5 px-3.5 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                style={{
                  backgroundColor: "var(--site-accent)",
                  color: "var(--site-accent-ink)",
                }}
              >
                <Save className="h-3.5 w-3.5" />
                {isSaving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Layout: Sidebar + Content */}
      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-5 py-7 lg:grid-cols-12">
        {/* Left Navigation Rail */}
        <aside className="lg:col-span-3">
          <nav
            role="tablist"
            aria-label="Settings sections"
            className="flex gap-1 overflow-x-auto border-b border-[var(--site-border)] pb-2 lg:sticky lg:top-20 lg:flex-col lg:gap-0 lg:overflow-visible lg:border-b-0 lg:pb-0"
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
                    "flex min-h-[42px] shrink-0 items-center gap-3 border-b-2 px-3 py-2 text-left transition-colors cursor-pointer lg:w-full lg:border-b lg:border-l-2 lg:py-3",
                    active
                      ? "border-[var(--site-accent)] bg-[var(--site-surface)] text-[var(--site-ink)] lg:border-b-[var(--site-border)] lg:border-l-[var(--site-accent)]"
                      : "border-transparent text-[var(--site-muted)] hover:bg-[var(--site-surface)]/60 hover:text-[var(--site-ink)] lg:border-b-[var(--site-border)]"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "text-[var(--site-accent-text)]" : "text-[var(--site-muted)]"
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span className="truncate whitespace-nowrap">{t.label}</span>
                      {t.badge && (
                        <span className="border border-[var(--site-accent)]/40 bg-[var(--site-accent-soft)] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[var(--site-accent-text)]">
                          {t.badge}
                        </span>
                      )}
                      {hasError && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-red-500"
                          aria-label="has errors"
                        />
                      )}
                    </div>
                    <div className="hidden text-[11px] text-[var(--site-muted)] lg:block">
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
                  className="border border-[var(--site-border)] bg-[var(--site-surface)] p-5 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <Palette className="h-4 w-4 text-[var(--site-accent-text)]" />
                    <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--site-ink)]">
                      Brand &amp; Identity
                    </h2>
                  </div>
                  <Separator />

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="space-y-1 sm:col-span-1">
                      <Label>Brand Name</Label>
                      <Input {...form.register("brandName")} placeholder="BuildReal" />
                      {form.formState.errors.brandName && (
                        <p className="text-[11px] text-[var(--site-danger-ink)]">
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
                      <Input {...form.register("brandTagline")} placeholder="ArchViz Studio" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Brand Accent Color</Label>
                    <div className="flex flex-wrap items-center gap-2">
                      {COLOR_SWATCHES.map((c) => (
                        <button
                          type="button"
                          key={c}
                          aria-label={`Set brand color to ${c}`}
                          onClick={() => form.setValue("brandColor", c, { shouldDirty: true })}
                          style={{ backgroundColor: c }}
                          className={cn(
                            "h-7 w-7 border-2 cursor-pointer transition-transform",
                            live.brandColor?.toLowerCase() === c.toLowerCase()
                              ? "border-[var(--site-ink)] scale-110"
                              : "border-[var(--site-border)]"
                          )}
                        />
                      ))}
                      <input
                        type="color"
                        aria-label="Custom brand color picker"
                        value={live.brandColor || "#f59e0b"}
                        onChange={(e) =>
                          form.setValue("brandColor", e.target.value, { shouldDirty: true })
                        }
                        className="h-8 w-10 border border-[var(--site-input-border)] bg-[var(--site-input-bg)] cursor-pointer"
                      />
                      <Input {...form.register("brandColor")} className="w-28 font-mono" />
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
                        className="rounded-none border-[var(--site-border-strong)] bg-[var(--site-bg)] text-[var(--site-ink)] hover:bg-[var(--site-elevated)]"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        Upload Logo Image
                      </Button>
                      {live.logoDataUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => form.setValue("logoDataUrl", "", { shouldDirty: true })}
                          className="rounded-none text-[var(--site-danger-ink)] hover:bg-[var(--site-elevated)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
                  className="border border-[var(--site-border)] bg-[var(--site-surface)] p-5 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-[var(--site-accent-text)]" />
                    <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--site-ink)]">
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
                        <p className="text-[11px] text-[var(--site-danger-ink)]">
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
                      <Input {...form.register("email")} placeholder="studio@example.com" />
                    </div>
                    <div className="space-y-1">
                      <Label>Phone</Label>
                      <Input {...form.register("phone")} placeholder="+91 98400 00000" />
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
                      <Input {...form.register("location")} placeholder="Chennai / Bengaluru" />
                    </div>
                  </div>
                </section>

                {/* 3. Page Text & Display Controls */}
                <section
                  hidden={tab !== "page"}
                  className="border border-[var(--site-border)] bg-[var(--site-surface)] p-5 space-y-5"
                >
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[var(--site-accent-text)]" />
                    <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--site-ink)]">
                      Page Text &amp; Display Controls
                    </h2>
                  </div>
                  <Separator />

                  <div className="space-y-4">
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

                    <div className="space-y-2 pt-1">
                      <div>
                        <Label className="text-[var(--site-ink)]">
                          Site Palette (Home, Guide &amp; Settings)
                        </Label>
                        <p className="mt-0.5 text-[11px] text-[var(--site-muted)]">
                          Applies live across /, /how-to, and /settings. The 3D Studio canvas stays dark CAD.
                        </p>
                      </div>
                      <div
                        role="radiogroup"
                        aria-label="Home page theme"
                        className="grid gap-2 sm:grid-cols-3"
                      >
                        {(
                          [
                            { id: "light", icon: Sun },
                            { id: "medium", icon: Contrast },
                            { id: "dark", icon: Moon },
                          ] as {
                            id: HomeTheme;
                            icon: React.ComponentType<{ className?: string }>;
                          }[]
                        ).map((opt) => {
                          const Icon = opt.icon;
                          const active = (live.homeTheme ?? "dark") === opt.id;
                          const meta = SITE_THEME_META[opt.id];
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() =>
                                form.setValue("homeTheme", opt.id, { shouldDirty: true })
                              }
                              className={cn(
                                "flex flex-col items-start gap-1 border p-3 text-left transition-colors cursor-pointer",
                                active
                                  ? "border-[var(--site-accent)] bg-[var(--site-accent-soft)] text-[var(--site-ink)]"
                                  : "border-[var(--site-border)] bg-[var(--site-bg)] text-[var(--site-body)] hover:border-[var(--site-border-strong)]"
                              )}
                            >
                              <div className="flex items-center gap-1.5 text-xs font-semibold">
                                <Icon className="h-3.5 w-3.5 text-[var(--site-accent-text)]" />
                                {meta.label}
                              </div>
                              <span className="text-[11px] text-[var(--site-muted)]">
                                {meta.description}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-3 border-t border-[var(--site-border)] pt-4">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <Label className="text-[var(--site-ink)]">
                            Show Designer Watermark on 3D Viewport
                          </Label>
                          <p className="mt-0.5 text-[11px] text-[var(--site-muted)]">
                            Displays a subtle top-left brand &amp; architect credit badge in the 3D scene and PNG renders.
                          </p>
                        </div>
                        <Switch
                          checked={live.showViewportWatermark}
                          onCheckedChange={(v) =>
                            form.setValue("showViewportWatermark", v, { shouldDirty: true })
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <Label className="text-[var(--site-ink)]">
                            Show Architectural Title Block on 2D Blueprints
                          </Label>
                          <p className="mt-0.5 text-[11px] text-[var(--site-muted)]">
                            Prints brand, firm, designer name, and license stamp onto 2D floor plans and PNG exports.
                          </p>
                        </div>
                        <Switch
                          checked={live.showBlueprintTitleBlock}
                          onCheckedChange={(v) =>
                            form.setValue("showBlueprintTitleBlock", v, { shouldDirty: true })
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <Label className="text-[var(--site-ink)]">Smooth Page Scrolling</Label>
                          <p className="mt-0.5 text-[11px] text-[var(--site-muted)]">
                            Enables smooth anchor transitions unless reduced motion is set in the OS.
                          </p>
                        </div>
                        <Switch
                          checked={live.enableSmoothScroll}
                          onCheckedChange={(v) =>
                            form.setValue("enableSmoothScroll", v, { shouldDirty: true })
                          }
                        />
                      </div>
                    </div>
                  </div>
                </section>

                {/* 4. Studio Agents Preferences */}
                <section
                  hidden={tab !== "agents"}
                  className="border border-[var(--site-border)] bg-[var(--site-surface)] p-5 space-y-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[var(--site-accent-text)]" />
                      <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--site-ink)]">
                        Studio Agents Behavior &amp; Defaults
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("ai")}
                      className="text-[11px] font-medium hover:underline cursor-pointer"
                      style={{ color: "var(--site-accent-text)" }}
                    >
                      AI Provider Settings →
                    </button>
                  </div>
                  <Separator />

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
                            form.setValue("agentsDefaultMode", value, { shouldDirty: true })
                          }
                          className={cn(
                            "border p-3 text-left transition-colors cursor-pointer",
                            live.agentsDefaultMode === value
                              ? "border-[var(--site-accent)] bg-[var(--site-accent-soft)]"
                              : "border-[var(--site-border)] bg-[var(--site-bg)] hover:border-[var(--site-border-strong)]"
                          )}
                        >
                          <div className="text-xs font-semibold text-[var(--site-ink)]">
                            {title}
                          </div>
                          <div className="mt-0.5 text-[11px] leading-snug text-[var(--site-muted)]">
                            {desc}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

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
                              form.setValue("agentsDefaultTab", opt.id, { shouldDirty: true })
                            }
                            className={cn(
                              "flex items-start gap-2.5 border p-2.5 text-left transition-colors cursor-pointer",
                              active
                                ? "border-[var(--site-accent)] bg-[var(--site-accent-soft)]"
                                : "border-[var(--site-border)] bg-[var(--site-bg)] hover:border-[var(--site-border-strong)]"
                            )}
                          >
                            <Icon
                              className={cn(
                                "mt-0.5 h-4 w-4 shrink-0",
                                active ? "text-[var(--site-accent-text)]" : "text-[var(--site-muted)]"
                              )}
                            />
                            <div>
                              <div className="text-xs font-semibold text-[var(--site-ink)]">
                                {opt.label}
                              </div>
                              <div className="text-[11px] text-[var(--site-muted)]">{opt.desc}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Preferred Styler Theme Preset</Label>
                    <div className="divide-y divide-[var(--site-border)] border border-[var(--site-border)] bg-[var(--site-bg)]">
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
                              "flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer",
                              active
                                ? "bg-[var(--site-accent-soft)]"
                                : "hover:bg-[var(--site-surface)]"
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div className="flex shrink-0">
                                <span
                                  className="h-4 w-4 border border-black/20"
                                  style={{ backgroundColor: theme.exterior.wallColor }}
                                />
                                <span
                                  className="h-4 w-4 border-y border-r border-black/20"
                                  style={{ backgroundColor: theme.exterior.accentColor }}
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[var(--site-ink)]">
                                  {theme.name}
                                </div>
                                <div className="truncate text-[11px] text-[var(--site-muted)]">
                                  {theme.tagline}
                                </div>
                              </div>
                            </div>
                            {active && (
                              <span className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--site-accent-text)]">
                                Active
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-[var(--site-border)] pt-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <Label className="text-[var(--site-ink)]">
                          Auto-Apply Proposed 3D Edits
                        </Label>
                        <p className="mt-0.5 text-[11px] text-[var(--site-muted)]">
                          Applies agent actions immediately instead of waiting for &quot;Apply to 3D Studio&quot;. Ctrl+Z always undoes.
                        </p>
                      </div>
                      <Switch
                        checked={live.agentsAutoApplyEdits}
                        onCheckedChange={(v) =>
                          form.setValue("agentsAutoApplyEdits", v, { shouldDirty: true })
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <Label className="text-[var(--site-ink)]">
                          Show Agents Button in 3D Studio Toolbar
                        </Label>
                        <p className="mt-0.5 text-[11px] text-[var(--site-muted)]">
                          Keep Studio Agents accessible in the top toolbar next to Estimate &amp; Vastu.
                        </p>
                      </div>
                      <Switch
                        checked={live.agentsShowToolbarButton}
                        onCheckedChange={(v) =>
                          form.setValue("agentsShowToolbarButton", v, { shouldDirty: true })
                        }
                      />
                    </div>
                  </div>
                </section>

                {/* 6. Updates & What's New */}
                <section hidden={tab !== "updates"} className="space-y-6">
                  <div className="border border-[var(--site-border)] bg-[var(--site-surface)] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--site-accent-text)]">
                          BuildReal 3D v{APP_VERSION} · {RELEASE_DATE}
                        </div>
                        <h2 className="mt-1 font-display text-base font-bold text-[var(--site-ink)]">
                          Updates, Release Highlights &amp; Onboarding
                        </h2>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href="/"
                          className="inline-flex h-8 items-center gap-1.5 border border-[var(--site-border-strong)] bg-[var(--site-bg)] px-2.5 text-xs font-medium text-[var(--site-ink)] hover:bg-[var(--site-elevated)]"
                        >
                          <Home className="h-3.5 w-3.5" />
                          Home
                        </Link>
                        <Link
                          href="/studio?welcome=1"
                          className="inline-flex h-8 items-center gap-1.5 border border-[var(--site-border-strong)] bg-[var(--site-bg)] px-2.5 text-xs font-medium text-[var(--site-ink)] hover:bg-[var(--site-elevated)]"
                        >
                          <Presentation className="h-3.5 w-3.5" />
                          Replay Tour
                        </Link>
                      </div>
                    </div>

                    <Separator />

                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <Label className="text-[var(--site-ink)]">
                            Show Latest Updates Link on Home Page
                          </Label>
                          <p className="mt-0.5 text-[11px] text-[var(--site-muted)]">
                            Controls the release notes link in the hero and footer on the Home page.
                          </p>
                        </div>
                        <Switch
                          checked={live.showHomeUpdatesSection}
                          onCheckedChange={(v) =>
                            form.setValue("showHomeUpdatesSection", v, { shouldDirty: true })
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <Label className="text-[var(--site-ink)]">
                            Show Welcome Tour on First Studio Visit
                          </Label>
                          <p className="mt-0.5 text-[11px] text-[var(--site-muted)]">
                            Displays the 5-slide onboarding tour the first time a browser opens{" "}
                            <code className="border border-[var(--site-border)] bg-[var(--site-bg)] px-1 py-0.5 font-mono text-[10px] text-[var(--site-body)]">
                              /studio
                            </code>
                            .
                          </p>
                        </div>
                        <Switch
                          checked={live.showWelcomeOnFirstVisit}
                          onCheckedChange={(v) =>
                            form.setValue("showWelcomeOnFirstVisit", v, { shouldDirty: true })
                          }
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleResetWelcomeFlag}
                          className="rounded-none border-[var(--site-border-strong)] bg-[var(--site-bg)] text-[var(--site-ink)] hover:bg-[var(--site-elevated)]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reset &quot;Seen Welcome Tour&quot; Flag
                        </Button>
                        {welcomeResetNotice && (
                          <span className="text-[11px] text-[var(--site-success-ink)]">
                            Welcome flag cleared for next Studio visit.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Editorial Changelog */}
                  <div className="border border-[var(--site-border)] bg-[var(--site-surface)] p-5 space-y-4">
                    <div>
                      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--site-ink)]">
                        What&apos;s New Changelog
                      </h3>
                      <p className="mt-0.5 text-[11px] text-[var(--site-muted)]">
                        Recent capabilities shipped in BuildReal 3D.
                      </p>
                    </div>
                    <div className="divide-y divide-[var(--site-border)] border-t border-[var(--site-border)]">
                      {RELEASE_UPDATES.map((item) => (
                        <div key={item.id} className="space-y-2 py-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px]">
                              <span className="font-semibold text-[var(--site-accent-text)]">
                                v{item.version}
                              </span>
                              <span className="text-[var(--site-muted)]">{item.date}</span>
                              <span className="border border-[var(--site-border)] bg-[var(--site-bg)] px-1.5 py-0.5 text-[10px] text-[var(--site-body)]">
                                {item.badge}
                              </span>
                            </div>
                            <Link
                              href={item.ctaHref}
                              className="inline-flex items-center gap-1 text-[11.5px] font-semibold hover:underline"
                              style={{ color: "var(--site-accent-text)" }}
                            >
                              {item.ctaLabel}
                              <ArrowRight className="h-3 w-3" />
                            </Link>
                          </div>
                          <div className="font-display text-base font-semibold text-[var(--site-ink)]">
                            {item.title}
                          </div>
                          <p className="text-[13px] leading-relaxed text-[var(--site-body)]">
                            {item.summary}
                          </p>
                          <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--site-muted)]">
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

              {/* 5. AI Engine */}
              {tab === "ai" && (
                <div className="max-w-3xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--site-border)] bg-[var(--site-surface)] px-4 py-3 text-xs text-[var(--site-body)]">
                    <span>
                      Configure default agent tabs, Styler themes, or offline-first mode separately:
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab("agents")}
                      className="font-semibold hover:underline cursor-pointer"
                      style={{ color: "var(--site-accent-text)" }}
                    >
                      Studio Agents Settings →
                    </button>
                  </div>
                  <AiEngineSettings />
                </div>
              )}
            </div>

            {/* Right Contextual Preview Column */}
            {showBrandPreview && (
              <aside className="xl:col-span-5">
                <div className="sticky top-20 border border-[var(--site-border)] bg-[var(--site-surface)] p-5 space-y-5">
                  <div>
                    <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--site-ink)]">
                      Live Studio Preview
                    </h2>
                    <p className="mt-0.5 text-[11px] text-[var(--site-muted)]">
                      Updates immediately as you edit fields on the left.
                    </p>
                  </div>

                  {/* 1. Brand Lockup Preview */}
                  <div className="space-y-1.5">
                    <Label className="text-[10px] uppercase tracking-wider">Brand Lockup</Label>
                    <div className="flex items-center justify-between border border-zinc-800 bg-zinc-950 px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        {live.logoDataUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={live.logoDataUrl}
                            alt={live.brandName}
                            className="h-8 w-8 border border-zinc-700 object-cover"
                          />
                        ) : (
                          <div
                            className="flex h-8 w-8 items-center justify-center text-zinc-950"
                            style={{ backgroundColor: accent }}
                          >
                            <Building2 className="h-4 w-4 stroke-[2.4]" />
                          </div>
                        )}
                        <div className="leading-tight">
                          <div className="font-display text-xs font-bold tracking-tight text-zinc-100">
                            {live.brandName || "BuildReal"}{" "}
                            <span style={{ color: accent }}>{live.brandAccentText}</span>
                          </div>
                          <div className="font-mono text-[9px] uppercase tracking-widest text-zinc-400">
                            {live.brandTagline || "ArchViz Studio"}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-[10px] text-zinc-400">{live.firmName}</span>
                    </div>
                  </div>

                  {/* 2. 3D Viewport Designer Watermark Preview (kept dark canvas) */}
                  <div className="space-y-1.5">
                    <Label className="text-[10px] uppercase tracking-wider">
                      3D Viewport Designer Watermark
                    </Label>
                    <div className="relative h-28 overflow-hidden border border-zinc-800 bg-gradient-to-br from-slate-800 via-slate-900 to-zinc-950 p-3">
                      {live.showViewportWatermark ? (
                        <div className="inline-flex items-center gap-2 border border-zinc-700/80 bg-zinc-950/85 px-2.5 py-1.5 backdrop-blur-md">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accent }} />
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
                        <div className="flex h-full items-center justify-center text-xs text-zinc-400">
                          Viewport watermark hidden
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 3. 2D Blueprint Title Block Preview (kept light drafting paper) */}
                  <div className="space-y-1.5">
                    <Label className="text-[10px] uppercase tracking-wider">
                      2D Blueprint Sheet Title Block
                    </Label>
                    <div className="border border-zinc-300 bg-slate-50 p-3 text-slate-900">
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
                            <div className="mt-0.5 font-mono text-[9px] text-slate-500">
                              {[live.licenseNumber, live.location].filter(Boolean).join(" • ")}
                            </div>
                          )}
                          {(live.email || live.phone || live.website) && (
                            <div className="mt-0.5 truncate text-[9px] text-slate-500">
                              {[live.email, live.phone, live.website].filter(Boolean).join(" | ")}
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
                    <Label className="text-[10px] uppercase tracking-wider">
                      Bottom Status Bar Credit
                    </Label>
                    <div className="border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-[11px] text-zinc-400">
                      {computedFooter}
                    </div>
                  </div>
                </div>
              </aside>
            )}

            {/* Decluttered Quick-Launch Preview for Studio Agents */}
            {tab === "agents" && (
              <aside className="xl:col-span-5">
                <div className="sticky top-20 border border-[var(--site-border)] bg-[var(--site-surface)] p-5 space-y-5">
                  <div>
                    <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-accent-text)]">
                      Quick-Launch Preview
                    </div>
                    <h2 className="mt-1 font-display text-base font-bold text-[var(--site-ink)]">
                      {selectedTheme.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--site-muted)]">
                      {selectedTheme.tagline}
                    </p>
                  </div>

                  {/* Exterior Color Swatches */}
                  <div className="grid grid-cols-3 border border-[var(--site-border-strong)]">
                    <div className="space-y-1.5 p-2.5 bg-[var(--site-bg)]">
                      <div
                        className="h-8 w-full border border-black/15"
                        style={{ backgroundColor: selectedTheme.exterior.wallColor }}
                      />
                      <div className="font-mono text-[10px] text-[var(--site-muted)]">Wall</div>
                    </div>
                    <div className="space-y-1.5 border-x border-[var(--site-border)] p-2.5 bg-[var(--site-bg)]">
                      <div
                        className="h-8 w-full border border-black/15"
                        style={{ backgroundColor: selectedTheme.exterior.accentColor }}
                      />
                      <div className="font-mono text-[10px] text-[var(--site-muted)]">Accent</div>
                    </div>
                    <div className="space-y-1.5 p-2.5 bg-[var(--site-bg)]">
                      <div
                        className="h-8 w-full border border-black/15"
                        style={{ backgroundColor: selectedTheme.exterior.roofColor }}
                      />
                      <div className="font-mono text-[10px] text-[var(--site-muted)]">Roof</div>
                    </div>
                  </div>

                  {/* Illustrative Sample Prompt */}
                  <div className="border-l-2 border-[var(--site-accent)] bg-[var(--site-bg)] px-3.5 py-3 space-y-1">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--site-muted)]">
                      Opening tab · {selectedAgentMeta.label}
                    </div>
                    <p className="text-xs italic leading-relaxed text-[var(--site-body)]">
                      &ldquo;{selectedAgentMeta.samplePrompt}&rdquo;
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Link
                      href="/studio?panel=agents"
                      className="inline-flex h-10 w-full items-center justify-center gap-2 text-xs font-semibold transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: "var(--site-accent)",
                        color: "var(--site-accent-ink)",
                      }}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Launch Studio Agents
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setTab("ai")}
                      className="inline-flex h-9 w-full items-center justify-center gap-2 border border-[var(--site-border-strong)] bg-[var(--site-bg)] text-xs font-medium text-[var(--site-ink)] transition-colors hover:bg-[var(--site-elevated)] cursor-pointer"
                    >
                      <Cpu className="h-3.5 w-3.5" />
                      {aiConnected
                        ? `Configure AI (${aiStatus?.provider === "ollama" ? "Ollama" : "API"})`
                        : "Configure Optional AI Engine"}
                    </button>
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
