"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Compass,
  Contrast,
  FilePlus2,
  Layers,
  Menu,
  Moon,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { HeroShowcaseSlider } from "@/components/home/HeroShowcaseSlider";
import { APP_VERSION, RELEASE_UPDATES } from "@/data/releaseUpdates";
import { useAiStatus } from "@/lib/ai/useAiStatus";
import {
  getSiteThemeStyle,
  NEXT_SITE_THEME,
  normalizeHomeTheme,
  SITE_THEME_META,
} from "@/lib/siteTheme";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/store/useSettingsStore";
import type { HomeTheme } from "@/types/settings";

const THEME_ICONS: Record<HomeTheme, React.ComponentType<{ className?: string }>> = {
  light: Sun,
  medium: Contrast,
  dark: Moon,
};

type DeliverableId = "plan" | "3d" | "boq" | "vastu" | "exports";

const DELIVERABLES: {
  id: DeliverableId;
  num: string;
  title: string;
  kicker: string;
}[] = [
  { id: "plan", num: "01", title: "2D Plan & Scale Editor", kicker: "Import & draft" },
  { id: "3d", num: "02", title: "Multi-Floor 3D & Walkthrough", kicker: "Stack & furnish" },
  { id: "boq", num: "03", title: "Cost Estimate (₹ BOQ)", kicker: "Measured takeoff" },
  { id: "vastu", num: "04", title: "Vastu 3×3 Compass Audit", kicker: "Zones & daylight" },
  { id: "exports", num: "05", title: "A3 Sheets, DXF & MP4 Reels", kicker: "Client delivery" },
];

const WORKSPACE_CALLOUTS = [
  {
    num: "01",
    title: "2D ↔ 3D Sync, Every Floor",
    desc: "Create numbered floors (0–10), copy/clear levels, snap to any underlay floor, and place RCC columns (C) and staircases (S) without losing room names or North bearing.",
  },
  {
    num: "02",
    title: "Cinematic Lighting & Sun Path",
    desc: "Day, Evening, Dusk and Night presets plus a Real Lat/Lng sun-path shadow scrubber with animated Sweep playback, fitted shadows, and four colour looks.",
  },
  {
    num: "03",
    title: "Live Object Inspector",
    desc: "Click any wall, door, window, room, staircase, furniture piece, or vehicle to edit dimensions and finishes in place.",
  },
  {
    num: "04",
    title: "One-Click Client Exports",
    desc: "Render branded PNGs, A3 multi-sheet PDFs, millimeter DXF files, GLB/OBJ models, and H.264 MP4 reels from the top bar.",
  },
];

const SAMPLE_BOQ_ROWS = [
  { trade: "Masonry (Clay / AAC / Fly-Ash / Solid)", basis: "Net of openings · 9\" / 4.5\"", qty: "Measured", rate: "₹ / m³" },
  { trade: "RCC Frame (M20 / M25)", basis: "Floor slabs + frame allowance", qty: "Measured + Std", rate: "₹ / m³" },
  { trade: "Plaster & Interior Paint", basis: "Internal & external wall faces", qty: "Measured", rate: "₹ / sq ft" },
  { trade: "Flooring by Room Finish", basis: "Tile / marble / wood swap sim", qty: "Measured", rate: "₹ / sq ft" },
  { trade: "Doors, Windows & Openings", basis: "Scheduled sizes & frames", qty: "Counted", rate: "₹ / unit" },
];

const VASTU_CELLS = [
  { zone: "NW", role: "Guest · Air", status: "neutral" as const },
  { zone: "N", role: "Living · Entrance", status: "good" as const },
  { zone: "NE", role: "Pooja · Water", status: "ideal" as const },
  { zone: "W", role: "Dining · Study", status: "neutral" as const },
  { zone: "CENTER", role: "Brahmasthan", status: "open" as const },
  { zone: "E", role: "Living · Daylight", status: "ideal" as const },
  { zone: "SW", role: "Master Bed", status: "ideal" as const },
  { zone: "S", role: "Bedrooms · Store", status: "neutral" as const },
  { zone: "SE", role: "Kitchen · Fire", status: "good" as const },
];

const AGENT_SPECS = [
  {
    num: "01",
    name: "Design Copilot",
    scope: "Prompt-to-house & edits",
    offline:
      "Deterministic layout synthesizer parses BHK counts, plot dimensions (e.g. 30×40), sq ft, facing, and edit commands locally.",
    ai: "Interprets free-form architectural briefs and multi-turn edits via local Ollama or any OpenAI-compatible text model.",
  },
  {
    num: "02",
    name: "Interior & Facade Styler",
    scope: "Materials & lighting",
    offline:
      "5 curated presets (Warm Modern Indian, Minimalist, Japandi, Chettinad, Coastal) apply coordinated cladding, floors, and light.",
    ai: "Translates custom aesthetic references into coordinated exterior cladding, roof profiles, room flooring, and sun mood.",
  },
  {
    num: "03",
    name: "Vastu & Daylight Audit",
    scope: "Compass & ventilation",
    offline:
      "Exact 3×3 Vastu zone scoring, entrance bearing check, windowless habitable room detection, and North-angle suggestions.",
    ai: "Explains Vastu trade-offs, cross-ventilation notes, and circulation advice tailored to your exact project digest.",
  },
  {
    num: "04",
    name: "BOQ Advisor",
    scope: "Takeoff & value engineering",
    offline:
      "Chennai 2026 rate-card takeoff (cement, TMT steel, bricks, sand) plus simulated flooring swap ₹ savings calculation.",
    ai: "Summarizes ₹/sq ft cost drivers, procurement schedules, and practical specification trade-offs in plain language.",
  },
];

type AgentViewMode = "both" | "offline" | "ai";

export const HomeLanding: React.FC = () => {
  const settings = useSettingsStore((s) => s.settings);
  const hydrateSettings = useSettingsStore((s) => s.hydrateSettings);
  const saveSettings = useSettingsStore((s) => s.saveSettings);
  const { status, checking } = useAiStatus();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDeliverable, setActiveDeliverable] = useState<DeliverableId>("plan");
  const [agentView, setAgentView] = useState<AgentViewMode>("both");

  useEffect(() => {
    hydrateSettings();
  }, [hydrateSettings]);

  const theme: HomeTheme = normalizeHomeTheme(settings.homeTheme);
  const nextTheme = NEXT_SITE_THEME[theme];
  const ThemeIcon = THEME_ICONS[theme];
  const themeLabel = SITE_THEME_META[theme].shortLabel;
  const nextThemeLabel = SITE_THEME_META[nextTheme].shortLabel;

  const accent = settings.brandColor || "#f59e0b";
  const brandName = settings.brandName || "BuildReal";
  const brandAccent = settings.brandAccentText || "3D";
  const aiConnected = Boolean(status?.enabled && status?.connected);
  const showUpdates = settings.showHomeUpdatesSection !== false;
  const smoothScroll = settings.enableSmoothScroll !== false;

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
      data-site-theme={theme}
      data-home-theme={theme}
      style={getSiteThemeStyle(accent, theme)}
      className="min-h-dvh w-full overflow-x-clip bg-[var(--site-bg)] text-[var(--site-ink)] transition-colors duration-200"
    >
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--site-border)] bg-[var(--site-header)] backdrop-blur-md transition-colors duration-200">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-3">
            {settings.logoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logoDataUrl}
                alt={brandName}
                className="h-8 w-8 border border-[var(--site-border-strong)] object-cover"
              />
            ) : (
              <div
                className="flex h-8 w-8 items-center justify-center"
                style={{
                  backgroundColor: "var(--site-accent)",
                  color: "var(--site-accent-ink)",
                }}
              >
                <Building2 className="h-4 w-4 stroke-[2.4]" />
              </div>
            )}
            <div className="leading-tight">
              <div className="font-display text-[15px] font-bold tracking-tight text-[var(--site-ink)]">
                {brandName} <span style={{ color: "var(--site-accent-text)" }}>{brandAccent}</span>
              </div>
              <div className="hidden font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--site-muted)] sm:block">
                {settings.brandTagline || "ArchViz Studio"}
              </div>
            </div>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 text-[13px] font-medium text-[var(--site-body)] md:flex"
          >
            <a href="#workspace" className="transition-colors hover:text-[var(--site-ink)]">
              Workspace
            </a>
            {showUpdates && (
              <a href="#whats-new" className="transition-colors hover:text-[var(--site-ink)]">
                What&rsquo;s New
              </a>
            )}
            <a href="#deliverables" className="transition-colors hover:text-[var(--site-ink)]">
              Deliverables
            </a>
            <a href="#agents" className="transition-colors hover:text-[var(--site-ink)]">
              Agents
            </a>
            <Link href="/how-to" className="transition-colors hover:text-[var(--site-ink)]">
              How-To
            </Link>
            <Link href="/settings" className="transition-colors hover:text-[var(--site-ink)]">
              Settings
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void saveSettings({ homeTheme: nextTheme })}
              title={`Palette: ${themeLabel} (click for ${nextThemeLabel})`}
              aria-label={`Palette: ${themeLabel}. Switch to ${nextThemeLabel}`}
              className="inline-flex h-9 items-center gap-1.5 border border-[var(--site-border)] bg-[var(--site-surface)] px-2.5 font-mono text-[11px] font-medium text-[var(--site-body)] transition-colors hover:border-[var(--site-border-strong)] hover:text-[var(--site-ink)] cursor-pointer sm:h-8"
            >
              <ThemeIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{themeLabel}</span>
            </button>

            <Link
              href="/studio"
              className="hidden h-9 items-center gap-1.5 px-3.5 text-xs font-semibold transition-opacity hover:opacity-90 sm:inline-flex sm:h-8"
              style={{
                backgroundColor: "var(--site-accent)",
                color: "var(--site-accent-ink)",
              }}
            >
              Open 3D Studio
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-10 w-10 items-center justify-center border border-[var(--site-border)] bg-[var(--site-surface)] text-[var(--site-ink)] cursor-pointer md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-[var(--site-border)] bg-[var(--site-surface)] px-5 py-3 md:hidden"
          >
            <div className="flex flex-col divide-y divide-[var(--site-border)] text-sm font-medium">
              {[
                { href: "#workspace", label: "Workspace", anchor: true },
                ...(showUpdates ? [{ href: "#whats-new", label: "What's New", anchor: true }] : []),
                { href: "#deliverables", label: "Deliverables", anchor: true },
                { href: "#agents", label: "Studio Agents", anchor: true },
                { href: "/how-to", label: "How-To Guide", anchor: false },
                { href: "/settings", label: "Settings", anchor: false },
              ].map((item) =>
                item.anchor ? (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center justify-between text-[var(--site-body)] hover:text-[var(--site-ink)]"
                  >
                    {item.label}
                    <ArrowRight className="h-4 w-4 opacity-50" />
                  </a>
                ) : (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center justify-between text-[var(--site-body)] hover:text-[var(--site-ink)]"
                  >
                    {item.label}
                    <ArrowRight className="h-4 w-4 opacity-50" />
                  </Link>
                )
              )}
            </div>
            <Link
              href="/studio"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-3 flex h-11 w-full items-center justify-center gap-2 text-sm font-semibold"
              style={{
                backgroundColor: "var(--site-accent)",
                color: "var(--site-accent-ink)",
              }}
            >
              Open 3D Studio
              <ArrowRight className="h-4 w-4" />
            </Link>
          </nav>
        )}
      </header>

      <main>
        {/* Band 1: Asymmetric Architectural Hero */}
        <section className="drafting-grid-bg border-b border-[var(--site-border)]">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-8 lg:grid-cols-12 lg:items-center lg:gap-12 lg:py-20">
            <div className="space-y-6 lg:col-span-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--site-muted)]">
                <span>Sheet A-01 · Local-First ArchViz</span>
                {showUpdates && (
                  <>
                    <span aria-hidden="true">·</span>
                    <Link
                      href="/settings#updates"
                      className="inline-flex items-center gap-1 font-semibold transition-opacity hover:opacity-80"
                      style={{ color: "var(--site-accent-text)" }}
                    >
                      v{APP_VERSION} notes
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </>
                )}
              </div>

              <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight text-[var(--site-ink)] sm:text-5xl lg:text-[52px]">
                From floor plan sketch to 3D house, ₹ BOQ, and A3 drawings.
              </h1>

              <p className="max-w-lg text-[15px] leading-relaxed text-[var(--site-body)] sm:text-base">
                Bring in scans, PDFs, SVG/DXF blueprints, or a plot brief. Model multi-floor
                interiors, check Vastu and cost takeoffs, and export client-ready CAD sheets and
                MP4 reels—with full offline deterministic fallbacks.
              </p>

              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/studio"
                    className="inline-flex h-11 items-center justify-center gap-2 px-5 text-sm font-semibold transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: "var(--site-accent)",
                      color: "var(--site-accent-ink)",
                    }}
                  >
                    Open 3D Studio
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/studio?sample=villa"
                    className="inline-flex h-11 items-center justify-center gap-2 border border-[var(--site-border-strong)] bg-[var(--site-surface)] px-5 text-sm font-medium text-[var(--site-ink)] transition-colors hover:bg-[var(--site-elevated)]"
                  >
                    Load Sample Villa
                  </Link>
                </div>

                <div>
                  <Link
                    href="/studio?mode=scratch"
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--site-muted)] underline-offset-4 transition-colors hover:text-[var(--site-ink)] hover:underline"
                  >
                    Or start from a blank 2D canvas
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              {/* Technical Spec Strip */}
              <div className="space-y-2 border-t border-[var(--site-border)] pt-5 font-mono text-[11px]">
                <div className="tracking-wider text-[var(--site-body)]">
                  JPG · PNG · PDF · SVG · DXF · PLOT BRIEF
                </div>
                <Link
                  href="/settings#ai-engine"
                  className="inline-flex items-center gap-2 text-[var(--site-muted)] transition-colors hover:text-[var(--site-ink)]"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: aiConnected
                        ? "var(--site-success-ink)"
                        : "var(--site-accent)",
                    }}
                  />
                  {checking
                    ? "Checking optional AI engine…"
                    : aiConnected
                      ? `AI engine connected (${status?.provider === "ollama" ? "Ollama" : "API"})`
                      : "Deterministic engine ready offline · Configure optional AI →"}
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <HeroShowcaseSlider theme={theme} />
            </div>
          </div>
        </section>

        {/* Band 2: Full-Width Annotated Studio Workspace */}
        <section
          id="workspace"
          className="scroll-mt-16 border-b border-[var(--site-border)] bg-[var(--site-surface)]"
        >
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--site-muted)]">
                  Sheet A-02 · Live WebGL Workspace
                </div>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[var(--site-ink)] sm:text-4xl">
                  Inside the 3D Studio
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[var(--site-body)]">
                Drafting tools on the left, live WebGL model in the center, object inspector and
                atmosphere controls on the right—organized for architects and builders.
              </p>
            </div>

            <figure className="border border-[var(--site-border-strong)] bg-zinc-950">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/studio-overview.jpg"
                alt="BuildReal 3D studio interface displaying the left drafting tool rail, center 3D villa model, and right object inspector and lighting controls"
                className="h-auto w-full object-cover"
              />
              <figcaption className="grid border-t border-[var(--site-border)] bg-[var(--site-bg)] sm:grid-cols-2 lg:grid-cols-4">
                {WORKSPACE_CALLOUTS.map((item, idx) => (
                  <div
                    key={item.num}
                    className={cn(
                      "p-5 space-y-1.5 border-b border-[var(--site-border)] lg:border-b-0",
                      idx % 2 === 0 && "sm:border-r",
                      idx < 3 && "lg:border-r",
                      idx >= 2 && "sm:border-b-0"
                    )}
                  >
                    <div className="font-mono text-[11px] font-semibold text-[var(--site-accent-text)]">
                      {item.num}
                    </div>
                    <div className="font-display text-sm font-semibold text-[var(--site-ink)]">
                      {item.title}
                    </div>
                    <p className="text-[13px] leading-relaxed text-[var(--site-muted)]">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </figcaption>
            </figure>
          </div>
        </section>

        {/* Band 2b: Latest updates (newest three release notes) */}
        {showUpdates && (
        <section
          id="whats-new"
          className="scroll-mt-16 border-b border-[var(--site-border)] bg-[var(--site-bg)]"
        >
          <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-16">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--site-muted)]">
                  Revision log · v{APP_VERSION}
                </div>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[var(--site-ink)] sm:text-4xl">
                  What&rsquo;s new
                </h2>
              </div>
              <Link
                href="/settings#updates"
                className="text-sm font-medium text-[var(--site-muted)] underline-offset-4 transition-colors hover:text-[var(--site-ink)] hover:underline"
              >
                All release notes →
              </Link>
            </div>
            <div className="grid border-y border-[var(--site-border-strong)] md:grid-cols-3 md:divide-x md:divide-[var(--site-border)]">
              {RELEASE_UPDATES.slice(0, 3).map((item, idx) => (
                <article
                  key={item.id}
                  className={cn(
                    "flex flex-col gap-3 py-7 md:px-7 md:first:pl-0 md:last:pr-0",
                    idx > 0 && "border-t border-[var(--site-border)] md:border-t-0"
                  )}
                >
                  <div className="flex items-center justify-between gap-3 font-mono text-[10.5px] uppercase tracking-wider">
                    <span style={{ color: "var(--site-accent-text)" }}>{item.badge}</span>
                    <span className="text-[var(--site-muted)]">{item.date}</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold leading-snug text-[var(--site-ink)]">
                    {item.title}
                  </h3>
                  <ul className="space-y-1.5 text-[13px] leading-relaxed text-[var(--site-body)]">
                    {item.highlights.slice(0, 3).map((h) => (
                      <li key={h} className="flex gap-2">
                        <span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 bg-[var(--site-accent)]" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                  {item.ctaHref && (
                    <Link
                      href={item.ctaHref}
                      className="mt-auto inline-flex items-center gap-1.5 pt-1 text-sm font-semibold transition-opacity hover:opacity-80"
                      style={{ color: "var(--site-accent-text)" }}
                    >
                      {item.ctaLabel ?? "Open"}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>
        )}

        {/* Band 3: Interactive "One Model, Five Deliverables" Explorer */}
        <section
          id="deliverables"
          className="scroll-mt-16 border-b border-[var(--site-border)] bg-[var(--site-bg)]"
        >
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--site-muted)]">
                  Sheet A-03 · End-to-End Pipeline
                </div>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[var(--site-ink)] sm:text-4xl">
                  One model, five deliverables
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[var(--site-body)]">
                Select a stage to inspect how geometry, costs, compass orientation, and client
                outputs stay synchronized from a single building file.
              </p>
            </div>

            <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Left Index Tablist */}
              <div
                role="tablist"
                aria-label="Deliverable stages"
                className="flex gap-1 overflow-x-auto border-b border-[var(--site-border)] pb-3 lg:col-span-4 lg:flex-col lg:gap-0 lg:overflow-visible lg:border-b-0 lg:border-r lg:pb-0"
              >
                {DELIVERABLES.map((item) => {
                  const active = activeDeliverable === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveDeliverable(item.id)}
                      className={cn(
                        "flex min-h-[44px] shrink-0 items-baseline gap-3 border-b-2 px-3 py-3 text-left transition-colors cursor-pointer lg:border-b lg:border-l-2 lg:px-4 lg:py-4",
                        active
                          ? "border-[var(--site-accent)] bg-[var(--site-surface)] text-[var(--site-ink)] lg:border-b-[var(--site-border)] lg:border-l-[var(--site-accent)]"
                          : "border-transparent text-[var(--site-muted)] hover:bg-[var(--site-surface)]/60 hover:text-[var(--site-ink)] lg:border-b-[var(--site-border)]"
                      )}
                    >
                      <span
                        className={cn(
                          "font-mono text-xs font-semibold tabular-nums",
                          active ? "text-[var(--site-accent-text)]" : "text-[var(--site-muted)]"
                        )}
                      >
                        {item.num}
                      </span>
                      <span className="whitespace-nowrap lg:whitespace-normal">
                        <span className="block font-display text-sm font-semibold sm:text-[15px]">
                          {item.title}
                        </span>
                        <span className="hidden font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)] lg:mt-0.5 lg:block">
                          {item.kicker}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right Preview Panel */}
              <div role="tabpanel" className="min-w-0 lg:col-span-8">
                {activeDeliverable === "plan" && (
                  <div className="space-y-5">
                    <div className="overflow-hidden border border-[var(--site-border-strong)] bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/hero-2d-plan.jpg"
                        alt="Clean 2D floor plan with room dimensions and setbacks"
                        className="h-auto w-full object-cover"
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
                          Formats
                        </div>
                        <div className="mt-1 text-sm font-medium text-[var(--site-ink)]">
                          JPG, PNG, PDF, SVG, DXF
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
                          Drafting
                        </div>
                        <div className="mt-1 text-sm font-medium text-[var(--site-ink)]">
                          Walls, rooms, doors, windows, columns (C) &amp; stairs (S)
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
                          Floors
                        </div>
                        <div className="mt-1 text-sm font-medium text-[var(--site-ink)]">
                          Numbered floors (0–10), copy previous/structure, clear &amp; underlay snap
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
                          Calibration
                        </div>
                        <div className="mt-1 text-sm font-medium text-[var(--site-ink)]">
                          Wall-length scale &amp; North angle
                        </div>
                      </div>
                    </div>
                    <Link
                      href="/studio?mode=scratch"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold transition-opacity hover:opacity-80"
                      style={{ color: "var(--site-accent-text)" }}
                    >
                      Open blank 2D canvas
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                )}

                {activeDeliverable === "3d" && (
                  <div className="space-y-5">
                    <div className="overflow-hidden border border-[var(--site-border-strong)] bg-zinc-950">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/hero-3d-cutaway.png"
                        alt="Isometric 3D cutaway of a furnished house with compound wall and driveway"
                        className="h-auto w-full object-cover"
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
                          Levels
                        </div>
                        <div className="mt-1 text-sm font-medium text-[var(--site-ink)]">
                          Stacked, Isolated &amp; Exploded
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
                          Inspection
                        </div>
                        <div className="mt-1 text-sm font-medium text-[var(--site-ink)]">
                          Live Section Cut &amp; Ortho mode
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
                          Interiors
                        </div>
                        <div className="mt-1 text-sm font-medium text-[var(--site-ink)]">
                          Auto-furnish &amp; WASD walkthrough
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
                          Rendering
                        </div>
                        <div className="mt-1 text-sm font-medium text-[var(--site-ink)]">
                          Real Lat/Lng sun-path sweep &amp; colour looks
                        </div>
                      </div>
                    </div>
                    <Link
                      href="/studio?sample=villa"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold transition-opacity hover:opacity-80"
                      style={{ color: "var(--site-accent-text)" }}
                    >
                      Explore sample 2-story villa
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                )}

                {activeDeliverable === "boq" && (
                  <div className="space-y-5">
                    <div className="border border-[var(--site-border-strong)] bg-[var(--site-surface)]">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--site-border)] px-4 py-3">
                        <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--site-muted)]">
                          Clay/AAC/Fly-Ash/Solid · M20/M25 · Chennai 2026 Defaults
                        </div>
                        <div className="font-mono text-[11px] font-semibold text-[var(--site-accent-text)]">
                          CSV · PDF EXPORT
                        </div>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                          <thead>
                            <tr className="border-b border-[var(--site-border)] font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
                              <th className="px-4 py-2.5 font-medium">Trade</th>
                              <th className="px-4 py-2.5 font-medium">Measurement Basis</th>
                              <th className="px-4 py-2.5 font-medium">Source</th>
                              <th className="px-4 py-2.5 text-right font-medium">Unit</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--site-border)]">
                            {SAMPLE_BOQ_ROWS.map((row) => (
                              <tr key={row.trade}>
                                <td className="px-4 py-3 font-medium text-[var(--site-ink)]">
                                  {row.trade}
                                </td>
                                <td className="px-4 py-3 text-[var(--site-body)]">{row.basis}</td>
                                <td className="px-4 py-3 font-mono text-xs text-[var(--site-muted)]">
                                  {row.qty}
                                </td>
                                <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[var(--site-ink)]">
                                  {row.rate}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="border-t border-[var(--site-border)] px-4 py-3 font-mono text-[11px] text-[var(--site-muted)]">
                        Includes a 7-stage cash-flow timeline, procurement schedule (cement, TMT
                        steel, sand, aggregate, masonry units), CSV, and a 3-page PDF report.
                      </div>
                    </div>
                    <Link
                      href="/studio?panel=analysis"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold transition-opacity hover:opacity-80"
                      style={{ color: "var(--site-accent-text)" }}
                    >
                      Open Estimate &amp; Vastu in Studio
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                )}

                {activeDeliverable === "vastu" && (
                  <div className="space-y-5">
                    <div className="grid gap-6 border border-[var(--site-border-strong)] bg-[var(--site-surface)] p-5 sm:grid-cols-12 sm:items-center">
                      <div className="sm:col-span-7">
                        <div className="mb-2 flex items-center justify-between font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
                          <span>3×3 Compass Grid · 0° N Up</span>
                          <span className="inline-flex items-center gap-1 text-[var(--site-accent-text)]">
                            <Compass className="h-3.5 w-3.5" />
                            North Locked
                          </span>
                        </div>
                        <div className="grid grid-cols-3 border-l border-t border-[var(--site-border-strong)]">
                          {VASTU_CELLS.map((cell) => (
                            <div
                              key={cell.zone}
                              className={cn(
                                "border-b border-r border-[var(--site-border-strong)] p-3 sm:p-4",
                                cell.status === "ideal" && "bg-[var(--site-success-bg)]",
                                cell.status === "open" && "bg-[var(--site-accent-soft)]",
                                (cell.status === "good" || cell.status === "neutral") &&
                                  "bg-[var(--site-bg)]"
                              )}
                            >
                              <div className="font-mono text-[11px] font-semibold text-[var(--site-ink)]">
                                {cell.zone}
                              </div>
                              <div className="mt-1 text-[11.5px] leading-snug text-[var(--site-muted)]">
                                {cell.role}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-3 sm:col-span-5">
                        <h3 className="font-display text-lg font-semibold text-[var(--site-ink)]">
                          Orientation drives every check
                        </h3>
                        <p className="text-[13.5px] leading-relaxed text-[var(--site-body)]">
                          Rotating North in 15° steps updates Vastu zone scoring, elevation sheet
                          labels (N/S/E/W), and the north arrow printed on every PDF export.
                        </p>
                        <ul className="space-y-1.5 font-mono text-[11.5px] text-[var(--site-muted)]">
                          <li>• 8 compass zones + Brahmasthan</li>
                          <li>• Main entrance bearing check</li>
                          <li>• Windowless habitable room alerts</li>
                        </ul>
                      </div>
                    </div>
                    <Link
                      href="/studio?panel=analysis"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold transition-opacity hover:opacity-80"
                      style={{ color: "var(--site-accent-text)" }}
                    >
                      Run Vastu check in Studio
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                )}

                {activeDeliverable === "exports" && (
                  <div className="space-y-5">
                    <div className="space-y-3">
                      <div className="border border-[var(--site-border-strong)] bg-zinc-950 p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/images/video-day-to-night.jpg"
                          alt="Day, evening, dusk, and night lighting transition frames"
                          className="h-auto w-full"
                        />
                      </div>
                      <div className="border border-[var(--site-border-strong)] bg-zinc-950 p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/images/video-reel-frames.jpg"
                          alt="Vertical 9:16 reel frames including drone orbit, dusk lighting, and branded end card"
                          className="h-auto w-full"
                        />
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div>
                        <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
                          A3 Drawing Set
                        </div>
                        <div className="mt-1 text-sm font-medium text-[var(--site-ink)]">
                          Plans, 4 elevations &amp; schedules
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
                          CAD &amp; 3D Formats
                        </div>
                        <div className="mt-1 text-sm font-medium text-[var(--site-ink)]">
                          mm DXF (A-WALL/DOOR), GLB, OBJ
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
                          MP4 Reels
                        </div>
                        <div className="mt-1 text-sm font-medium text-[var(--site-ink)]">
                          9:16 · 16:9 · 1:1 · 4:5 up to 4K
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Band 4: Studio Agents Specification Matrix */}
        <section
          id="agents"
          className="scroll-mt-16 border-b border-[var(--site-border)] bg-[var(--site-surface)]"
        >
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
              <div className="max-w-2xl">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--site-muted)]">
                  Sheet A-04 · Studio Agents
                </div>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[var(--site-ink)] sm:text-4xl">
                  Four specialists. Ready offline, enhanced with AI.
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div
                  role="tablist"
                  aria-label="Compare offline and AI agent modes"
                  className="inline-flex border border-[var(--site-border-strong)] bg-[var(--site-bg)]"
                >
                  {(
                    [
                      { id: "both", label: "Compare" },
                      { id: "offline", label: "Offline" },
                      { id: "ai", label: "With AI" },
                    ] as { id: AgentViewMode; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={agentView === opt.id}
                      onClick={() => setAgentView(opt.id)}
                      className={cn(
                        "px-3 py-2 font-mono text-[11px] font-medium transition-colors cursor-pointer",
                        agentView === opt.id
                          ? "bg-[var(--site-accent)] text-[var(--site-accent-ink)] font-semibold"
                          : "text-[var(--site-muted)] hover:text-[var(--site-ink)]"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <Link
                  href="/studio?panel=agents"
                  className="inline-flex h-9 items-center gap-1.5 border border-[var(--site-border-strong)] bg-[var(--site-bg)] px-3.5 text-xs font-semibold text-[var(--site-ink)] transition-colors hover:bg-[var(--site-elevated)]"
                >
                  Launch Agents
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Hairline Matrix */}
            <div className="border-t border-[var(--site-border-strong)]">
              <div
                className={cn(
                  "hidden border-b border-[var(--site-border)] py-3 font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)] md:grid md:gap-8",
                  agentView === "both" ? "md:grid-cols-12" : "md:grid-cols-12"
                )}
              >
                <div className="md:col-span-4">Specialist</div>
                {agentView !== "ai" && (
                  <div className={agentView === "both" ? "md:col-span-4" : "md:col-span-8"}>
                    Offline Deterministic Engine
                  </div>
                )}
                {agentView !== "offline" && (
                  <div className={agentView === "both" ? "md:col-span-4" : "md:col-span-8"}>
                    Connected AI Mode (Ollama / API)
                  </div>
                )}
              </div>

              <div className="divide-y divide-[var(--site-border)]">
                {AGENT_SPECS.map((spec) => (
                  <div
                    key={spec.num}
                    className="grid gap-4 py-6 md:grid-cols-12 md:items-baseline md:gap-8"
                  >
                    <div className="flex items-baseline gap-3 md:col-span-4">
                      <span className="font-mono text-xs font-semibold text-[var(--site-accent-text)]">
                        {spec.num}
                      </span>
                      <div>
                        <h3 className="font-display text-base font-semibold text-[var(--site-ink)]">
                          {spec.name}
                        </h3>
                        <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
                          {spec.scope}
                        </div>
                      </div>
                    </div>

                    {agentView !== "ai" && (
                      <div className={agentView === "both" ? "md:col-span-4" : "md:col-span-8"}>
                        <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-[var(--site-muted)] md:hidden">
                          Offline Deterministic
                        </div>
                        <p className="text-sm leading-relaxed text-[var(--site-body)]">
                          {spec.offline}
                        </p>
                      </div>
                    )}

                    {agentView !== "offline" && (
                      <div className={agentView === "both" ? "md:col-span-4" : "md:col-span-8"}>
                        <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-[var(--site-success-ink)] md:hidden">
                          With AI Connected
                        </div>
                        <p className="text-sm leading-relaxed text-[var(--site-body)]">
                          {spec.ai}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--site-border)] pt-5 text-xs text-[var(--site-muted)]">
              <span>
                Every proposed edit is previewed before applying and fully undoable with{" "}
                <kbd className="border border-[var(--site-border-strong)] bg-[var(--site-bg)] px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--site-ink)]">
                  Ctrl+Z
                </kbd>
                .
              </span>
              <Link
                href="/settings#ai-engine"
                className="font-mono text-[11px] font-medium underline-offset-4 hover:underline"
                style={{ color: "var(--site-accent-text)" }}
              >
                Configure Ollama or OpenAI-compatible API →
              </Link>
            </div>
          </div>
        </section>

        {/* Band 5: Direct Project Launchpad */}
        <section className="bg-[var(--site-bg)]">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--site-muted)]">
                  Sheet A-05 · Start Building
                </div>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[var(--site-ink)]">
                  Choose where to begin
                </h2>
              </div>
              <Link
                href="/how-to"
                className="text-sm font-medium text-[var(--site-muted)] underline-offset-4 transition-colors hover:text-[var(--site-ink)] hover:underline"
              >
                Read the 5-minute How-To Guide →
              </Link>
            </div>

            <div className="grid border-y border-[var(--site-border-strong)] md:grid-cols-3 md:divide-x md:divide-[var(--site-border)]">
              {[
                {
                  href: "/studio?sample=villa",
                  icon: Layers,
                  num: "01",
                  title: "Explore Sample Villa",
                  desc: "Open the pre-built 2-story contemporary villa to test lighting, Vastu, BOQ, and exports immediately.",
                  cta: "Open sample",
                },
                {
                  href: "/studio?mode=scratch",
                  icon: FilePlus2,
                  num: "02",
                  title: "Draft in 2D From Scratch",
                  desc: "Launch a blank 2D floor plan canvas with corner snapping, wall dimensions, doors, and windows.",
                  cta: "Open 2D editor",
                },
                {
                  href: "/studio?panel=agents",
                  icon: Sparkles,
                  num: "03",
                  title: "Generate From Plot Brief",
                  desc: "Enter plot dimensions like 30×40 East-facing 3BHK to synthesize rooms and auto-furnish them.",
                  cta: "Open Design Copilot",
                },
              ].map((lane, idx) => {
                const Icon = lane.icon;
                return (
                  <Link
                    key={lane.num}
                    href={lane.href}
                    className={cn(
                      "group flex flex-col justify-between gap-6 py-7 transition-colors hover:bg-[var(--site-surface)] md:px-7 md:first:pl-0 md:last:pr-0",
                      idx > 0 && "border-t border-[var(--site-border)] md:border-t-0"
                    )}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between font-mono text-[11px] text-[var(--site-muted)]">
                        <span>{lane.num}</span>
                        <Icon className="h-4 w-4 text-[var(--site-accent-text)]" />
                      </div>
                      <h3 className="font-display text-xl font-bold text-[var(--site-ink)]">
                        {lane.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-[var(--site-body)]">
                        {lane.desc}
                      </p>
                    </div>
                    <div
                      className="inline-flex items-center gap-1.5 text-sm font-semibold transition-transform group-hover:translate-x-0.5"
                      style={{ color: "var(--site-accent-text)" }}
                    >
                      {lane.cta}
                      <ArrowRight className="h-4 w-4" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--site-border)] bg-[var(--site-surface)] text-[var(--site-muted)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-7 text-xs sm:px-8">
          <div>
            <strong className="text-[var(--site-ink)]">
              {settings.firmName || `${brandName} ${brandAccent}`}
            </strong>{" "}
            · Designed by {settings.designerName || "Principal Architect"}
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/studio" className="transition-colors hover:text-[var(--site-ink)]">
              3D Studio
            </Link>
            <Link
              href="/studio?welcome=1"
              className="transition-colors hover:text-[var(--site-ink)]"
            >
              Welcome Tour
            </Link>
            <Link href="/how-to" className="transition-colors hover:text-[var(--site-ink)]">
              How-To Guide
            </Link>
            <Link href="/settings" className="transition-colors hover:text-[var(--site-ink)]">
              Settings
            </Link>
            {showUpdates && (
              <Link
                href="/settings#updates"
                className="font-mono text-[11px] font-medium transition-opacity hover:opacity-80"
                style={{ color: "var(--site-accent-text)" }}
              >
                v{APP_VERSION} Notes
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
