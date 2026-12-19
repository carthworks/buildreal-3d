"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Box,
  Building2,
  Calculator,
  Camera,
  CheckCircle2,
  Compass,
  Contrast,
  Cpu,
  DraftingCompass,
  FilePlus2,
  Film,
  IndianRupee,
  Layers,
  Moon,
  Palette,
  Presentation,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Wand2,
} from "lucide-react";
import { HeroShowcaseSlider } from "@/components/home/HeroShowcaseSlider";
import { Button } from "@/components/ui/button";
import { useAiStatus } from "@/lib/ai/useAiStatus";
import { useSettingsStore } from "@/store/useSettingsStore";
import { cn } from "@/lib/utils";
import type { HomeTheme } from "@/types/settings";

const THEME_OPTIONS: {
  id: HomeTheme;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "medium", label: "Medium", icon: Contrast },
  { id: "dark", label: "Dark", icon: Moon },
];

const NEXT_THEME: Record<HomeTheme, HomeTheme> = {
  dark: "light",
  light: "medium",
  medium: "dark",
};

interface HomeThemeTokens {
  page: string;
  header: string;
  logoBorder: string;
  navText: string;
  navHover: string;
  themeToggleBtn: string;
  hero: string;
  heading: string;
  body: string;
  muted: string;
  accent: string;
  accentHover: string;
  accentIcon: string;
  amberBadge: string;
  skyBadge: string;
  aiConnected: string;
  aiConnectedIcon: string;
  aiOffline: string;
  aiOfflineIcon: string;
  outlineBtn: string;
  ghostBtn: string;
  ghostBtnIcon: string;
  card: string;
  capabilityCard: string;
  agentsSection: string;
  agentCard: string;
  agentIconWrap: string;
  agentWithAi: string;
  agentWithAiTitle: string;
  agentWithoutAi: string;
  agentWithoutAiTitle: string;
  kbd: string;
  code: string;
  accentCode: string;
  mediaBorder: string;
  checkIcon: string;
  subtleLink: string;
  footer: string;
  footerBrand: string;
  footerHover: string;
  footerCta: string;
}

const HOME_THEMES: Record<HomeTheme, HomeThemeTokens> = {
  dark: {
    page: "bg-zinc-950 text-zinc-100",
    header: "border-zinc-800/80 bg-zinc-950/90",
    logoBorder: "border-zinc-700",
    navText: "text-zinc-300",
    navHover: "hover:text-white",
    themeToggleBtn:
      "border-zinc-700/80 bg-zinc-900/80 text-zinc-200 hover:bg-zinc-800 hover:text-white",
    hero: "border-zinc-800/80 bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.12),_transparent_58%)]",
    heading: "text-white",
    body: "text-zinc-300",
    muted: "text-zinc-400",
    accent: "text-amber-400",
    accentHover: "hover:text-amber-300",
    accentIcon: "text-amber-400",
    amberBadge: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    skyBadge: "border-sky-500/30 bg-sky-500/10 text-sky-300",
    aiConnected: "border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15",
    aiConnectedIcon: "text-emerald-400",
    aiOffline: "border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-700",
    aiOfflineIcon: "text-zinc-400",
    outlineBtn: "",
    ghostBtn: "border border-zinc-800",
    ghostBtnIcon: "text-zinc-300",
    card: "border-zinc-800 bg-zinc-900/50",
    capabilityCard: "border-zinc-800 bg-zinc-900/40",
    agentsSection: "border-zinc-800/80 bg-zinc-900/25",
    agentCard: "border-zinc-800 bg-zinc-950/80",
    agentIconWrap: "bg-amber-500/15 text-amber-400",
    agentWithAi: "border-emerald-500/20 bg-emerald-500/5 text-zinc-300",
    agentWithAiTitle: "text-emerald-300",
    agentWithoutAi: "border-zinc-800 bg-zinc-900/60 text-zinc-300",
    agentWithoutAiTitle: "text-zinc-200",
    kbd: "border-zinc-700 bg-zinc-800",
    code: "bg-zinc-800",
    accentCode: "bg-zinc-800 text-amber-300",
    mediaBorder: "border-zinc-800",
    checkIcon: "text-emerald-400",
    subtleLink: "text-zinc-400 hover:text-zinc-200",
    footer: "border-zinc-800/80 bg-zinc-950 text-zinc-400",
    footerBrand: "text-zinc-200",
    footerHover: "hover:text-white",
    footerCta: "text-amber-400 hover:text-amber-300",
  },
  medium: {
    page: "bg-slate-700 text-slate-50",
    header: "border-slate-600/80 bg-slate-700/90",
    logoBorder: "border-slate-500",
    navText: "text-slate-200",
    navHover: "hover:text-white",
    themeToggleBtn:
      "border-slate-400/60 bg-slate-600/80 text-slate-50 hover:bg-slate-500/80 hover:text-white",
    hero: "border-slate-600/80 bg-[radial-gradient(ellipse_at_top,_rgba(251,191,36,0.18),_transparent_58%)]",
    heading: "text-white",
    body: "text-slate-100",
    muted: "text-slate-300",
    accent: "text-amber-300",
    accentHover: "hover:text-amber-200",
    accentIcon: "text-amber-300",
    amberBadge: "border-amber-300/40 bg-amber-400/15 text-amber-200",
    skyBadge: "border-sky-300/40 bg-sky-400/15 text-sky-200",
    aiConnected: "border-emerald-400/45 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/25",
    aiConnectedIcon: "text-emerald-300",
    aiOffline: "border-slate-500/80 bg-slate-600/70 text-slate-100 hover:border-slate-400",
    aiOfflineIcon: "text-slate-300",
    outlineBtn: "border-slate-400/60 bg-slate-600/70 text-slate-50 hover:bg-slate-500/80 hover:text-white",
    ghostBtn: "border border-slate-500/80 text-slate-100 hover:bg-slate-600/80 hover:text-white",
    ghostBtnIcon: "text-slate-100",
    card: "border-slate-500/60 bg-slate-600/55 shadow-sm",
    capabilityCard: "border-slate-500/60 bg-slate-600/55 shadow-sm",
    agentsSection: "border-slate-600/80 bg-slate-800/45",
    agentCard: "border-slate-500/60 bg-slate-700/85",
    agentIconWrap: "bg-amber-400/20 text-amber-300",
    agentWithAi: "border-emerald-400/35 bg-emerald-500/15 text-slate-100",
    agentWithAiTitle: "text-emerald-200",
    agentWithoutAi: "border-slate-500/60 bg-slate-600/60 text-slate-100",
    agentWithoutAiTitle: "text-white",
    kbd: "border-slate-400/60 bg-slate-800/70 text-slate-100",
    code: "bg-slate-800/70 text-slate-100",
    accentCode: "bg-slate-800/70 text-amber-200",
    mediaBorder: "border-slate-500/70",
    checkIcon: "text-emerald-300",
    subtleLink: "text-slate-300 hover:text-white",
    footer: "border-slate-600/80 bg-slate-800/70 text-slate-200",
    footerBrand: "text-white",
    footerHover: "hover:text-white",
    footerCta: "text-amber-300 hover:text-amber-200",
  },
  light: {
    page: "bg-stone-50 text-zinc-900",
    header: "border-zinc-200/90 bg-white/90",
    logoBorder: "border-zinc-300",
    navText: "text-zinc-600",
    navHover: "hover:text-zinc-950",
    themeToggleBtn:
      "border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100 hover:text-zinc-950",
    hero: "border-zinc-200 bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.16),_transparent_58%)]",
    heading: "text-zinc-900",
    body: "text-zinc-600",
    muted: "text-zinc-500",
    accent: "text-amber-600",
    accentHover: "hover:text-amber-700",
    accentIcon: "text-amber-600",
    amberBadge: "border-amber-500/35 bg-amber-50 text-amber-800",
    skyBadge: "border-sky-500/35 bg-sky-50 text-sky-800",
    aiConnected: "border-emerald-500/35 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/80",
    aiConnectedIcon: "text-emerald-600",
    aiOffline: "border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400",
    aiOfflineIcon: "text-zinc-500",
    outlineBtn: "border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100 hover:text-zinc-950",
    ghostBtn: "border border-zinc-300 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950",
    ghostBtnIcon: "text-zinc-600",
    card: "border-zinc-200 bg-white shadow-sm",
    capabilityCard: "border-zinc-200 bg-white shadow-sm",
    agentsSection: "border-zinc-200 bg-zinc-100/80",
    agentCard: "border-zinc-200 bg-white shadow-xs",
    agentIconWrap: "bg-amber-100 text-amber-700",
    agentWithAi: "border-emerald-200 bg-emerald-50/80 text-zinc-700",
    agentWithAiTitle: "text-emerald-700",
    agentWithoutAi: "border-zinc-200 bg-zinc-50 text-zinc-700",
    agentWithoutAiTitle: "text-zinc-900",
    kbd: "border-zinc-300 bg-zinc-100 text-zinc-800",
    code: "bg-zinc-100 text-zinc-800",
    accentCode: "bg-amber-50 text-amber-700",
    mediaBorder: "border-zinc-200",
    checkIcon: "text-emerald-600",
    subtleLink: "text-zinc-500 hover:text-zinc-900",
    footer: "border-zinc-200 bg-white text-zinc-600",
    footerBrand: "text-zinc-900",
    footerHover: "hover:text-zinc-950",
    footerCta: "text-amber-700 hover:text-amber-800",
  },
};

const AGENT_CARDS = [
  {
    id: "design",
    title: "Design Copilot",
    subtitle: "Prompt-to-House & Chat-to-Edit",
    icon: Wand2,
    withAi:
      "Interprets free-form architectural briefs and multi-turn edits via local Ollama or external OpenAI-compatible models.",
    withoutAi:
      "Deterministic layout synthesizer parses BHK counts, plot sizes (e.g. 30x40), sq ft, facing, and edit commands offline.",
  },
  {
    id: "styler",
    title: "Interior & Facade Styler",
    subtitle: "Cohesive Materials & Lighting",
    icon: Palette,
    withAi:
      "Translates custom aesthetic briefs into coordinated wall cladding, roof profiles, room flooring, and atmosphere presets.",
    withoutAi:
      "5 one-click architectural theme presets (Warm Modern Indian, Minimalist, Japandi, Chettinad, Coastal) with auto-furnishing.",
  },
  {
    id: "vastu",
    title: "Vastu & Audit",
    subtitle: "Compass Zones & Daylight Check",
    icon: Compass,
    withAi:
      "Explains Vastu trade-offs, cross-ventilation notes, and room circulation advice tailored to your exact project digest.",
    withoutAi:
      "Exact 3×3 Vastu grid scoring, entrance bearing checks, windowless habitable room detection, and North-angle optimization.",
  },
  {
    id: "boq",
    title: "BOQ Advisor",
    subtitle: "Cost Takeoff & Value Engineering",
    icon: IndianRupee,
    withAi:
      "Analyzes ₹/sq ft cost drivers, procurement schedules, and practical construction trade-offs in plain language.",
    withoutAi:
      "Exact Chennai 2026 rate-card takeoff (cement, TMT steel, bricks, sand) + simulated flooring swap ₹ savings.",
  },
];

const CAPABILITIES = [
  {
    icon: DraftingCompass,
    title: "Plan Import & 2D Editor",
    desc: "Import JPG, PNG, PDF, SVG, or DXF blueprints—or draft corner-to-corner in 2D with exact feet-inches/meter typing, snapping, and undo.",
  },
  {
    icon: Layers,
    title: "Multi-Floor 3D & Walkthrough",
    desc: "Stack floors, toggle Exploded or Section Cut views, customize PBR facades and roofs, auto-furnish rooms, and walk inside with WASD.",
  },
  {
    icon: Calculator,
    title: "Cost Estimate (BOQ in ₹)",
    desc: "Measured quantities directly from walls, openings, and finishes paired with editable rate cards, procurement totals, CSV, and PDF reports.",
  },
  {
    icon: Compass,
    title: "Vastu Shastra Check",
    desc: "Evaluates every room and the main entrance against 8 compass zones + Brahmasthan using your site's real North orientation.",
  },
  {
    icon: Box,
    title: "A3 Drawing Set & AutoCAD DXF",
    desc: "Generate multi-sheet A3 PDFs (plans, 4 elevations, door/window schedule, carpet/built-up area statement), millimeter DXF, and GLB/OBJ.",
  },
  {
    icon: Film,
    title: "Branded Renders & MP4 Reels",
    desc: "Export high-res PNGs, A4 presentation PDFs, and off-screen WebCodecs H.264 MP4 Reels (9:16, 16:9, 1:1, 4:5 up to 4K) with your end card.",
  },
];

export const HomeLanding: React.FC = () => {
  const settings = useSettingsStore((s) => s.settings);
  const hydrateSettings = useSettingsStore((s) => s.hydrateSettings);
  const saveSettings = useSettingsStore((s) => s.saveSettings);
  const { status, checking } = useAiStatus();

  useEffect(() => {
    hydrateSettings();
  }, [hydrateSettings]);

  const theme: HomeTheme =
    settings.homeTheme === "light" || settings.homeTheme === "medium" || settings.homeTheme === "dark"
      ? settings.homeTheme
      : "dark";
  const nextTheme = NEXT_THEME[theme];
  const currentThemeOption = THEME_OPTIONS.find((o) => o.id === theme) ?? THEME_OPTIONS[2];
  const nextThemeOption = THEME_OPTIONS.find((o) => o.id === nextTheme) ?? THEME_OPTIONS[0];
  const ThemeIcon = currentThemeOption.icon;
  const t = HOME_THEMES[theme];
  const accent = settings.brandColor || "#f59e0b";
  const brandName = settings.brandName || "BuildReal";
  const brandAccent = settings.brandAccentText || "3D";
  const aiConnected = Boolean(status?.enabled && status?.connected);
  const showUpdates = settings.showHomeUpdatesSection !== false;
  const smoothScroll = settings.enableSmoothScroll !== false;

  return (
    <div
      data-home-theme={theme}
      className={cn(
        "h-screen w-screen overflow-y-auto overflow-x-hidden transition-colors duration-200",
        t.page,
        smoothScroll && "scroll-smooth"
      )}
    >
      {/* Sticky Navigation */}
      <header className={cn("sticky top-0 z-30 border-b backdrop-blur-md transition-colors duration-200", t.header)}>
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-5">
          <Link href="/" className="flex items-center gap-2.5">
            {settings.logoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logoDataUrl}
                alt={brandName}
                className={cn("h-8 w-8 rounded-lg border object-cover", t.logoBorder)}
              />
            ) : (
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-950 shadow-md"
                style={{ backgroundColor: accent }}
              >
                <Building2 className="h-4.5 w-4.5 stroke-[2.3]" />
              </div>
            )}
            <div className="leading-tight">
              <div className={cn("text-sm font-bold tracking-tight", t.heading)}>
                {brandName} <span style={{ color: accent }}>{brandAccent}</span>
              </div>
              <div className={cn("hidden text-[10px] sm:block", t.muted)}>
                Local-First Architectural Studio
              </div>
            </div>
          </Link>

          <nav className={cn("hidden items-center gap-6 text-xs font-medium md:flex", t.navText)}>
            {showUpdates && (
              <a href="#updates" className={cn("transition-colors", t.navHover)}>
                Latest Updates
              </a>
            )}
            <a href="#agents" className={cn("transition-colors", t.navHover)}>
              Studio Agents
            </a>
            <a href="#capabilities" className={cn("transition-colors", t.navHover)}>
              Capabilities
            </a>
            <Link href="/how-to" className={cn("transition-colors", t.navHover)}>
              How-To Guide
            </Link>
            <Link href="/settings" className={cn("transition-colors", t.navHover)}>
              Settings
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            {/* Single Theme Cycle Button: Dark → Light → Medium → Dark */}
            <button
              type="button"
              onClick={() => void saveSettings({ homeTheme: nextTheme })}
              title={`Theme: ${currentThemeOption.label} (click for ${nextThemeOption.label})`}
              aria-label={`Theme: ${currentThemeOption.label}. Switch to ${nextThemeOption.label} theme`}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium transition-colors cursor-pointer",
                t.themeToggleBtn
              )}
            >
              <ThemeIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{currentThemeOption.label}</span>
            </button>

            <Link href="/how-to" className="md:hidden">
              <Button variant="ghost" size="sm" className={t.ghostBtn}>
                <BookOpen className="h-3.5 w-3.5" />
                Guide
              </Button>
            </Link>
            <Link href="/settings" className="hidden sm:inline-flex">
              <Button variant="outline" size="sm" className={t.outlineBtn}>
                <Settings className="h-3.5 w-3.5" />
                Settings
              </Button>
            </Link>
            <Link href="/studio">
              <Button
                size="sm"
                className="bg-amber-500 font-semibold text-zinc-950 hover:bg-amber-400"
              >
                Open 3D Studio
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className={cn("relative border-b transition-colors duration-200", t.hero)}>
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 lg:grid-cols-12 lg:items-center lg:py-16">
            <div className="space-y-6 lg:col-span-6">
              {showUpdates && (
                <div className={cn("inline-flex flex-wrap items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium", t.amberBadge)}>
                  <Sparkles className="h-3.5 w-3.5" />
                  December 2026 Release · Studio Agents (AI + Offline Mode)
                </div>
              )}

              <h1 className={cn("text-3xl font-bold tracking-tight sm:text-4xl lg:text-[42px] lg:leading-[1.12]", t.heading)}>
                2D Floor Plans &amp; Text Briefs to Realistic 3D Houses
              </h1>

              <p className={cn("max-w-xl text-sm leading-relaxed sm:text-base", t.body)}>
                Turn scans, PDFs, SVG/DXF drawings, or natural-language plot briefs into furnished
                multi-floor 3D homes—complete with ₹ BOQ estimates, Vastu &amp; daylight audits, A3
                drawing sets, AutoCAD DXF, and MP4 Reels. Local-first with full deterministic
                non-AI fallbacks.
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link href="/studio">
                  <Button
                    size="lg"
                    className="bg-amber-500 font-semibold text-zinc-950 hover:bg-amber-400"
                  >
                    Open 3D Studio
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/studio?panel=agents">
                  <Button variant="outline" size="lg" className={t.outlineBtn}>
                    <Sparkles className={cn("h-4 w-4", t.accentIcon)} />
                    Launch Studio Agents
                  </Button>
                </Link>
                <Link href="/studio?mode=scratch">
                  <Button variant="ghost" size="lg" className={t.ghostBtn}>
                    <FilePlus2 className={cn("h-4 w-4", t.ghostBtnIcon)} />
                    Start From Scratch (2D)
                  </Button>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                <Link
                  href="/settings#ai-engine"
                  className={cn(
                    "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 transition-colors",
                    aiConnected ? t.aiConnected : t.aiOffline
                  )}
                >
                  <Cpu
                    className={cn(
                      "h-3.5 w-3.5",
                      aiConnected ? t.aiConnectedIcon : t.aiOfflineIcon
                    )}
                  />
                  {checking ? (
                    <span>Checking AI Engine…</span>
                  ) : aiConnected ? (
                    <span>
                      AI Engine Ready ({status?.provider === "ollama" ? "Ollama" : "API"} ·{" "}
                      {status?.textModel || status?.visionModel})
                    </span>
                  ) : (
                    <span>Offline Deterministic Mode Active — Configure AI →</span>
                  )}
                </Link>

                <span className={cn("inline-flex items-center gap-1.5", t.muted)}>
                  <ShieldCheck className={cn("h-3.5 w-3.5", t.accentIcon)} />
                  Runs locally on 127.0.0.1
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroShowcaseSlider theme={theme} />
            </div>
          </div>
        </section>

        {/* Latest Updates */}
        {showUpdates && (
        <section id="updates" className="mx-auto max-w-7xl scroll-mt-16 px-5 py-14">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className={cn("text-xs font-semibold uppercase tracking-wider", t.accent)}>
                What&apos;s New · December 2026
              </div>
              <h2 className={cn("mt-1 text-2xl font-bold tracking-tight", t.heading)}>
                Latest Platform Improvements
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/settings#updates"
                className={cn("inline-flex items-center gap-1 text-xs font-medium transition-colors", t.subtleLink)}
              >
                Release settings
              </Link>
              <Link
                href="/how-to"
                className={cn("inline-flex items-center gap-1.5 text-xs font-medium transition-colors", t.accent, t.accentHover)}
              >
                Read the full How-To Guide
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Update 1: Studio Agents */}
            <div className={cn("rounded-2xl border p-6 space-y-4 transition-colors duration-200", t.card)}>
              <div className="flex items-center justify-between gap-2">
                <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium", t.amberBadge)}>
                  <Sparkles className="h-3 w-3" /> New · Studio Agents
                </span>
                <Link
                  href="/studio?panel=agents"
                  className={cn("text-xs font-medium hover:underline", t.accent)}
                >
                  Open Agents →
                </Link>
              </div>
              <h3 className={cn("text-lg font-semibold", t.heading)}>
                4 Specialized Agents — With AI &amp; 100% Offline Fallbacks
              </h3>
              <p className={cn("text-xs leading-relaxed", t.body)}>
                Generate 1BHK–4BHK layouts from plot briefs, apply 5 curated architectural themes,
                audit Vastu zones &amp; windowless rooms, and simulate ₹ BOQ savings. Every
                proposed edit is previewed before applying and fully undoable with{" "}
                <kbd className={cn("rounded border px-1 py-0.5 font-mono text-[10px]", t.kbd)}>
                  Ctrl+Z
                </kbd>
                .
              </p>
              <ul className={cn("grid gap-2 text-xs sm:grid-cols-2", t.body)}>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className={cn("h-3.5 w-3.5 shrink-0", t.checkIcon)} />
                  Prompt-to-House layout synthesis
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className={cn("h-3.5 w-3.5 shrink-0", t.checkIcon)} />
                  5 one-click facade &amp; room themes
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className={cn("h-3.5 w-3.5 shrink-0", t.checkIcon)} />
                  Daylight &amp; North-angle optimization
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className={cn("h-3.5 w-3.5 shrink-0", t.checkIcon)} />
                  Simulated flooring ₹ cost savings
                </li>
              </ul>
            </div>

            {/* Update 2: Video & Reels */}
            <div className={cn("rounded-2xl border p-6 space-y-4 transition-colors duration-200", t.card)}>
              <div className="flex items-center justify-between gap-2">
                <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium", t.skyBadge)}>
                  <Film className="h-3 w-3" /> Video &amp; Reels MP4
                </span>
                <span className={cn("text-[11px]", t.muted)}>9:16 · 16:9 · 1:1 · 4:5</span>
              </div>
              <h3 className={cn("text-lg font-semibold", t.heading)}>
                Drone Orbit &amp; Day-to-Night Client Reels
              </h3>
              <p className={cn("text-xs leading-relaxed", t.body)}>
                Render smooth off-screen H.264 MP4s via WebCodecs + mp4-muxer in Draft, 1080p, or
                4K—complete with your studio title, brand watermark, and contact end card.
              </p>
              <div className="grid grid-cols-2 gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/video-reel-frames.jpg"
                  alt="15-second vertical reel frames with title and end card"
                  className={cn("aspect-[16/9] w-full rounded-lg border object-cover", t.mediaBorder)}
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/video-day-to-night.jpg"
                  alt="Day, evening, dusk, and night lighting transition frames"
                  className={cn("aspect-[16/9] w-full rounded-lg border object-cover", t.mediaBorder)}
                />
              </div>
            </div>

            {/* Update 3: Home Hub & Streamlined Studio Toolbar */}
            <div className={cn("rounded-2xl border p-6 space-y-3 transition-colors duration-200", t.card)}>
              <div className={cn("text-[11px] font-semibold uppercase tracking-wider", t.muted)}>
                Streamlined Workspace
              </div>
              <h3 className={cn("text-base font-semibold", t.heading)}>
                Dedicated Home Hub (`/`) &amp; Focused 4-Group Studio Toolbar
              </h3>
              <p className={cn("text-xs leading-relaxed", t.body)}>
                The landing page keeps WebGL code-split cleanly under{" "}
                <code className={cn("rounded px-1 py-0.5", t.accentCode)}>/studio</code>.
                Inside the studio, 20+ controls are organized into Project, View (Floors, 2D Plan,
                Walk, Cut, Persp/Ortho), Share (Agents, Estimate &amp; Vastu, Export, Video,
                Render), and Help/Settings.
              </p>
            </div>

            {/* Update 4: Local-First AI & Workspace Security */}
            <div className={cn("rounded-2xl border p-6 space-y-3 transition-colors duration-200", t.card)}>
              <div className={cn("text-[11px] font-semibold uppercase tracking-wider", t.muted)}>
                Local-First AI &amp; Privacy
              </div>
              <h3 className={cn("text-base font-semibold", t.heading)}>
                Dual Vision + Text Models with Server-Only Key Isolation
              </h3>
              <p className={cn("text-xs leading-relaxed", t.body)}>
                Configure local Ollama (<code className={cn("rounded px-1 py-0.5", t.code)}>qwen2.5vl:7b</code>{" "}
                + <code className={cn("rounded px-1 py-0.5", t.code)}>qwen2.5:14b</code>) or any
                OpenAI-compatible endpoint in Settings. Keys stay exclusively in{" "}
                <code className={cn("rounded px-1 py-0.5", t.code)}>.data/ai-settings.json</code>{" "}
                and never reach the browser.
              </p>
            </div>
          </div>
        </section>
        )}

        {/* Studio Agents Showcase */}
        <section id="agents" className={cn("scroll-mt-16 border-y transition-colors duration-200", t.agentsSection)}>
          <div className="mx-auto max-w-7xl px-5 py-14">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className={cn("text-xs font-semibold uppercase tracking-wider", t.accent)}>
                  Studio Agents
                </div>
                <h2 className={cn("mt-1 text-2xl font-bold tracking-tight", t.heading)}>
                  AI-Powered When Connected, Deterministic Offline
                </h2>
              </div>
              <Link href="/studio?panel=agents">
                <Button size="sm" variant="outline" className={t.outlineBtn}>
                  <Sparkles className={cn("h-3.5 w-3.5", t.accentIcon)} />
                  Try Studio Agents
                </Button>
              </Link>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {AGENT_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.id}
                    className={cn("flex flex-col rounded-2xl border p-5 space-y-3 transition-colors duration-200", t.agentCard)}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg", t.agentIconWrap)}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className={cn("text-sm font-semibold", t.heading)}>{card.title}</div>
                        <div className={cn("text-[11px]", t.muted)}>{card.subtitle}</div>
                      </div>
                    </div>

                    <div className={cn("rounded-lg border p-2.5 text-[11px] leading-relaxed", t.agentWithAi)}>
                      <div className={cn("mb-0.5 font-semibold", t.agentWithAiTitle)}>With AI</div>
                      {card.withAi}
                    </div>

                    <div className={cn("rounded-lg border p-2.5 text-[11px] leading-relaxed", t.agentWithoutAi)}>
                      <div className={cn("mb-0.5 font-semibold", t.agentWithoutAiTitle)}>
                        Without AI (Offline)
                      </div>
                      {card.withoutAi}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Full Architectural Pipeline */}
        <section id="capabilities" className="mx-auto max-w-7xl scroll-mt-16 px-5 py-14">
          <div className="mb-8">
            <div className={cn("text-xs font-semibold uppercase tracking-wider", t.accent)}>
              End-to-End Pipeline
            </div>
            <h2 className={cn("mt-1 text-2xl font-bold tracking-tight", t.heading)}>
              Everything Built From One 3D Model
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className={cn("rounded-2xl border p-5 space-y-2 transition-colors duration-200", t.capabilityCard)}
                >
                  <Icon className={cn("h-5 w-5", t.accentIcon)} />
                  <h3 className={cn("text-sm font-semibold", t.heading)}>{cap.title}</h3>
                  <p className={cn("text-xs leading-relaxed", t.muted)}>{cap.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className={cn("border-t transition-colors duration-200", t.footer)}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs">
          <div>
            <strong className={t.footerBrand}>
              {settings.firmName || `${brandName} ${brandAccent}`}
            </strong>{" "}
            • Designed by {settings.designerName || "Principal Architect"}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/studio" className={cn("transition-colors", t.footerHover)}>
              3D Studio
            </Link>
            <Link
              href="/studio?welcome=1"
              className={cn("inline-flex items-center gap-1 transition-colors", t.footerHover)}
            >
              <Presentation className="h-3.5 w-3.5" />
              Welcome Tour
            </Link>
            <Link href="/how-to" className={cn("transition-colors", t.footerHover)}>
              How-To Guide
            </Link>
            <Link href="/settings" className={cn("transition-colors", t.footerHover)}>
              Settings
            </Link>
            <Link
              href="/studio"
              className={cn("inline-flex items-center gap-1 font-semibold transition-colors", t.footerCta)}
            >
              <Camera className="h-3.5 w-3.5" />
              Launch Studio
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
