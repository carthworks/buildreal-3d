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
  Cpu,
  DraftingCompass,
  FilePlus2,
  Film,
  IndianRupee,
  Layers,
  Palette,
  Presentation,
  Settings,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAiStatus } from "@/lib/ai/useAiStatus";
import { useSettingsStore } from "@/store/useSettingsStore";
import { cn } from "@/lib/utils";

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
  const { status, checking } = useAiStatus();

  useEffect(() => {
    hydrateSettings();
  }, [hydrateSettings]);

  const accent = settings.brandColor || "#f59e0b";
  const brandName = settings.brandName || "BuildReal";
  const brandAccent = settings.brandAccentText || "3D";
  const aiConnected = Boolean(status?.enabled && status?.connected);
  const showUpdates = settings.showHomeUpdatesSection !== false;
  const smoothScroll = settings.enableSmoothScroll !== false;

  return (
    <div
      className={cn(
        "h-screen w-screen overflow-y-auto overflow-x-hidden bg-zinc-950 text-zinc-100",
        smoothScroll && "scroll-smooth"
      )}
    >
      {/* Sticky Navigation */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-5">
          <Link href="/" className="flex items-center gap-2.5">
            {settings.logoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logoDataUrl}
                alt={brandName}
                className="h-8 w-8 rounded-lg border border-zinc-700 object-cover"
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
              <div className="text-sm font-bold tracking-tight text-zinc-100">
                {brandName} <span style={{ color: accent }}>{brandAccent}</span>
              </div>
              <div className="hidden text-[10px] text-zinc-400 sm:block">
                Local-First Architectural Studio
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-zinc-300 md:flex">
            {showUpdates && (
              <a href="#updates" className="hover:text-white transition-colors">
                Latest Updates
              </a>
            )}
            <a href="#agents" className="hover:text-white transition-colors">
              Studio Agents
            </a>
            <a href="#capabilities" className="hover:text-white transition-colors">
              Capabilities
            </a>
            <Link href="/how-to" className="hover:text-white transition-colors">
              How-To Guide
            </Link>
            <Link href="/settings" className="hover:text-white transition-colors">
              Settings
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link href="/how-to" className="md:hidden">
              <Button variant="ghost" size="sm">
                <BookOpen className="h-3.5 w-3.5" />
                Guide
              </Button>
            </Link>
            <Link href="/settings" className="hidden sm:inline-flex">
              <Button variant="outline" size="sm">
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
        <section className="relative border-b border-zinc-800/80 bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.12),_transparent_58%)]">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 lg:grid-cols-12 lg:items-center lg:py-16">
            <div className="space-y-6 lg:col-span-6">
              {showUpdates && (
                <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-medium text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  December 2026 Release · Studio Agents (AI + Offline Mode)
                </div>
              )}

              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
                2D Floor Plans &amp; Text Briefs to Realistic 3D Houses
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-base">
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
                  <Button variant="outline" size="lg">
                    <Sparkles className="h-4 w-4 text-amber-400" />
                    Launch Studio Agents
                  </Button>
                </Link>
                <Link href="/studio?mode=scratch">
                  <Button variant="ghost" size="lg" className="border border-zinc-800">
                    <FilePlus2 className="h-4 w-4 text-zinc-300" />
                    Start From Scratch (2D)
                  </Button>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                <Link
                  href="/settings#ai-engine"
                  className={cn(
                    "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 transition-colors",
                    aiConnected
                      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15"
                      : "border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-700"
                  )}
                >
                  <Cpu
                    className={cn(
                      "h-3.5 w-3.5",
                      aiConnected ? "text-emerald-400" : "text-zinc-400"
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

                <span className="inline-flex items-center gap-1.5 text-zinc-400">
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
                  Runs locally on 127.0.0.1
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70 shadow-2xl shadow-black/60">
                <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2 text-[11px] text-zinc-400">
                  <span className="font-medium text-zinc-200">
                    BuildReal 3D Studio · Real-Time Three.js Viewport
                  </span>
                  <span>Multi-Floor · PBR Finishes · BOQ &amp; Reels</span>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/studio-overview.jpg"
                  alt="BuildReal 3D Studio overview showing multi-floor 3D house, sidebars, and toolbar"
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Latest Updates */}
        {showUpdates && (
        <section id="updates" className="mx-auto max-w-7xl scroll-mt-16 px-5 py-14">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                What&apos;s New · December 2026
              </div>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">
                Latest Platform Improvements
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/settings#updates"
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-zinc-200"
              >
                Release settings
              </Link>
              <Link
                href="/how-to"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300"
              >
                Read the full How-To Guide
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Update 1: Studio Agents */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                  <Sparkles className="h-3 w-3" /> New · Studio Agents
                </span>
                <Link
                  href="/studio?panel=agents"
                  className="text-xs font-medium text-amber-400 hover:underline"
                >
                  Open Agents →
                </Link>
              </div>
              <h3 className="text-lg font-semibold text-white">
                4 Specialized Agents — With AI &amp; 100% Offline Fallbacks
              </h3>
              <p className="text-xs leading-relaxed text-zinc-300">
                Generate 1BHK–4BHK layouts from plot briefs, apply 5 curated architectural themes,
                audit Vastu zones &amp; windowless rooms, and simulate ₹ BOQ savings. Every
                proposed edit is previewed before applying and fully undoable with{" "}
                <kbd className="rounded border border-zinc-700 bg-zinc-800 px-1 py-0.5 font-mono text-[10px]">
                  Ctrl+Z
                </kbd>
                .
              </p>
              <ul className="grid gap-2 text-xs text-zinc-300 sm:grid-cols-2">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  Prompt-to-House layout synthesis
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  5 one-click facade &amp; room themes
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  Daylight &amp; North-angle optimization
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  Simulated flooring ₹ cost savings
                </li>
              </ul>
            </div>

            {/* Update 2: Video & Reels */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-medium text-sky-300">
                  <Film className="h-3 w-3" /> Video &amp; Reels MP4
                </span>
                <span className="text-[11px] text-zinc-400">9:16 · 16:9 · 1:1 · 4:5</span>
              </div>
              <h3 className="text-lg font-semibold text-white">
                Drone Orbit &amp; Day-to-Night Client Reels
              </h3>
              <p className="text-xs leading-relaxed text-zinc-300">
                Render smooth off-screen H.264 MP4s via WebCodecs + mp4-muxer in Draft, 1080p, or
                4K—complete with your studio title, brand watermark, and contact end card.
              </p>
              <div className="grid grid-cols-2 gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/video-reel-frames.jpg"
                  alt="15-second vertical reel frames with title and end card"
                  className="aspect-[16/9] w-full rounded-lg border border-zinc-800 object-cover"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/video-day-to-night.jpg"
                  alt="Day, evening, dusk, and night lighting transition frames"
                  className="aspect-[16/9] w-full rounded-lg border border-zinc-800 object-cover"
                />
              </div>
            </div>

            {/* Update 3: Home Hub & Streamlined Studio Toolbar */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Streamlined Workspace
              </div>
              <h3 className="text-base font-semibold text-white">
                Dedicated Home Hub (`/`) &amp; Focused 4-Group Studio Toolbar
              </h3>
              <p className="text-xs leading-relaxed text-zinc-300">
                The landing page keeps WebGL code-split cleanly under{" "}
                <code className="rounded bg-zinc-800 px-1 py-0.5 text-amber-300">/studio</code>.
                Inside the studio, 20+ controls are organized into Project, View (Floors, 2D Plan,
                Walk, Cut, Persp/Ortho), Share (Agents, Estimate &amp; Vastu, Export, Video,
                Render), and Help/Settings.
              </p>
            </div>

            {/* Update 4: Local-First AI & Workspace Security */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Local-First AI &amp; Privacy
              </div>
              <h3 className="text-base font-semibold text-white">
                Dual Vision + Text Models with Server-Only Key Isolation
              </h3>
              <p className="text-xs leading-relaxed text-zinc-300">
                Configure local Ollama (<code className="rounded bg-zinc-800 px-1 py-0.5">qwen2.5vl:7b</code>{" "}
                + <code className="rounded bg-zinc-800 px-1 py-0.5">qwen2.5:14b</code>) or any
                OpenAI-compatible endpoint in Settings. Keys stay exclusively in{" "}
                <code className="rounded bg-zinc-800 px-1 py-0.5">.data/ai-settings.json</code>{" "}
                and never reach the browser.
              </p>
            </div>
          </div>
        </section>
        )}

        {/* Studio Agents Showcase */}
        <section id="agents" className="scroll-mt-16 border-y border-zinc-800/80 bg-zinc-900/25">
          <div className="mx-auto max-w-7xl px-5 py-14">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Studio Agents
                </div>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">
                  AI-Powered When Connected, Deterministic Offline
                </h2>
              </div>
              <Link href="/studio?panel=agents">
                <Button size="sm" variant="outline">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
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
                    className="flex flex-col rounded-2xl border border-zinc-800 bg-zinc-950/80 p-5 space-y-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white">{card.title}</div>
                        <div className="text-[11px] text-zinc-400">{card.subtitle}</div>
                      </div>
                    </div>

                    <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2.5 text-[11px] leading-relaxed text-zinc-300">
                      <div className="mb-0.5 font-semibold text-emerald-300">With AI</div>
                      {card.withAi}
                    </div>

                    <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-2.5 text-[11px] leading-relaxed text-zinc-300">
                      <div className="mb-0.5 font-semibold text-zinc-200">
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
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              End-to-End Pipeline
            </div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">
              Everything Built From One 3D Model
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 space-y-2"
                >
                  <Icon className="h-5 w-5 text-amber-400" />
                  <h3 className="text-sm font-semibold text-white">{cap.title}</h3>
                  <p className="text-xs leading-relaxed text-zinc-400">{cap.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-800/80 bg-zinc-950">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-zinc-400">
          <div>
            <strong className="text-zinc-200">
              {settings.firmName || `${brandName} ${brandAccent}`}
            </strong>{" "}
            • Designed by {settings.designerName || "Principal Architect"}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/studio" className="hover:text-white transition-colors">
              3D Studio
            </Link>
            <Link
              href="/studio?welcome=1"
              className="inline-flex items-center gap-1 hover:text-white transition-colors"
            >
              <Presentation className="h-3.5 w-3.5" />
              Welcome Tour
            </Link>
            <Link href="/how-to" className="hover:text-white transition-colors">
              How-To Guide
            </Link>
            <Link href="/settings" className="hover:text-white transition-colors">
              Settings
            </Link>
            <Link
              href="/studio"
              className="inline-flex items-center gap-1 font-semibold text-amber-400 hover:text-amber-300"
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
