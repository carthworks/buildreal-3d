"use client";

import React, { useEffect, useState } from "react";
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Compass,
  Film,
  IndianRupee,
  Pause,
  PenTool,
  Play,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { HomeTheme } from "@/types/settings";

type HeroSlide =
  | {
      id: string;
      kind: "image";
      step: string;
      shortLabel: string;
      uspTag: string;
      image: string;
      alt: string;
      title: string;
      caption: string;
    }
  | {
      id: string;
      kind: "usps";
      step: string;
      shortLabel: string;
      uspTag: string;
      title: string;
      caption: string;
    };

const HERO_SLIDES: HeroSlide[] = [
  {
    id: "handwritten",
    kind: "image",
    step: "01 · Hand-Written Plan",
    shortLabel: "Sketch",
    uspTag: "Sketch / Photo → Plan",
    image: "/images/hero-handwritten-plan.jpg",
    alt: "Hand-drawn residential floor plan sketched in ink pen on architectural graph paper with room labels and dimensions",
    title: "Hand-Drawn Floor Plan Sketch",
    caption:
      "Upload a phone photo or hand sketch — AI vision + deterministic fallback extracts walls, rooms, and dimensions.",
  },
  {
    id: "plan-2d",
    kind: "image",
    step: "02 · 2D Plan",
    shortLabel: "2D Plan",
    uspTag: "PDF · SVG · DXF · 2D Editor",
    image: "/images/hero-2d-plan.jpg",
    alt: "Clean 2D architectural floor plan showing room dimensions, furniture layout, setback margins, and car parking",
    title: "Precision 2D Architectural Blueprint",
    caption:
      "Import scans, PDFs, SVG/DXF—or draft corner-to-corner with feet-inches snapping and North orientation.",
  },
  {
    id: "render-cutaway",
    kind: "image",
    step: "03 · 3D Render 1",
    shortLabel: "3D Cutaway",
    uspTag: "Instant 3D + Auto-Furnish",
    image: "/images/hero-3d-cutaway.png",
    alt: "Isometric 3D cutaway render showing extruded walls, windows, furniture, compound wall, driveway, and road",
    title: "Isometric 3D Cutaway & Furnished Layout",
    caption:
      "Auto-extruded walls, openings, interior furniture, compound wall, driveway, and WASD walkthrough.",
  },
  {
    id: "render-exterior",
    kind: "image",
    step: "04 · 3D Render 2",
    shortLabel: "3D Villa",
    uspTag: "Multi-Floor PBR + Inset",
    image: "/images/hero-3d-exterior.png",
    alt: "Multi-floor contemporary 3D villa exterior render with glass balconies, stone pillars, and ground floor plan inset",
    title: "Multi-Floor Branded Exterior Villa",
    caption:
      "Stack floors, customize PBR cladding and glass balconies, and export branded renders with 2D floor plan inset.",
  },
  {
    id: "render-evening",
    kind: "image",
    step: "05 · 3D Render 3",
    shortLabel: "3D Dusk",
    uspTag: "Day-to-Night + 4K Reels",
    image: "/images/hero-3d-evening.jpg",
    alt: "Evening dusk 3D visualization of a modern two-story villa with warm glowing interior LEDs and twilight sky",
    title: "Evening Dusk Lighting & Client Reels",
    caption:
      "Switch Day, Evening, Dusk, and Night lighting with interior LEDs and render 4K H.264 MP4 reels.",
  },
  {
    id: "main-usps",
    kind: "usps",
    step: "06 · Main USPs",
    shortLabel: "Main USPs",
    uspTag: "6 Core Advantages",
    title: "Why BuildReal 3D — Local-First Pipeline",
    caption:
      "From rough hand sketch to BOQ estimates, Vastu audits, A3 CAD sheets, and 4K Reels in one studio.",
  },
];

const CORE_USPS = [
  {
    icon: PenTool,
    title: "Sketch / 2D → 3D",
    desc: "Hand sketches, PDFs, SVG, DXF, or plot prompts to furnished multi-floor 3D.",
  },
  {
    icon: ShieldCheck,
    title: "100% Local-First",
    desc: "Runs on 127.0.0.1 with full offline deterministic fallbacks (no cloud lock-in).",
  },
  {
    icon: IndianRupee,
    title: "Live ₹ BOQ Takeoff",
    desc: "Measured cement, TMT steel, bricks, rate cards & flooring savings simulator.",
  },
  {
    icon: Compass,
    title: "Vastu & Daylight Audit",
    desc: "3×3 compass grid, entrance bearing, Brahmasthan & windowless checks.",
  },
  {
    icon: Box,
    title: "A3 PDFs & AutoCAD DXF",
    desc: "Multi-sheet A3 drawing sets, 4 elevations, schedules & GLB/OBJ.",
  },
  {
    icon: Film,
    title: "4K Branded MP4 Reels",
    desc: "Off-screen WebCodecs H.264 drone orbits & day-to-night reels with end card.",
  },
];

interface SliderThemeTokens {
  frame: string;
  topBar: string;
  stepText: string;
  tagPill: string;
  counterText: string;
  controlBtn: string;
  uspBg: string;
  uspHeading: string;
  uspSub: string;
  uspCard: string;
  uspIconWrap: string;
  uspTitle: string;
  uspDesc: string;
  pillBar: string;
  pillActive: string;
  pillInactive: string;
}

const SLIDER_THEMES: Record<HomeTheme, SliderThemeTokens> = {
  dark: {
    frame: "border-zinc-800 bg-zinc-900/70 shadow-2xl shadow-black/60",
    topBar: "border-zinc-800 bg-zinc-900/90 text-zinc-400",
    stepText: "text-zinc-100",
    tagPill: "border-amber-500/35 bg-amber-500/10 text-amber-300",
    counterText: "text-zinc-400",
    controlBtn:
      "border-zinc-700/80 bg-zinc-800/80 text-zinc-200 hover:bg-zinc-700 hover:text-white",
    uspBg:
      "bg-[radial-gradient(ellipse_at_top_left,_rgba(245,158,11,0.14),_transparent_55%)] bg-zinc-950",
    uspHeading: "text-white",
    uspSub: "text-zinc-400",
    uspCard: "border-zinc-800 bg-zinc-900/80",
    uspIconWrap: "bg-amber-500/15 text-amber-400",
    uspTitle: "text-zinc-100",
    uspDesc: "text-zinc-400",
    pillBar: "border-zinc-800 bg-zinc-950/90",
    pillActive: "border-amber-500/60 bg-amber-500 text-zinc-950 shadow-sm",
    pillInactive:
      "border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-100",
  },
  medium: {
    frame: "border-slate-500/70 bg-slate-800/75 shadow-2xl shadow-slate-950/50",
    topBar: "border-slate-600/80 bg-slate-800/90 text-slate-300",
    stepText: "text-white",
    tagPill: "border-amber-300/45 bg-amber-400/15 text-amber-200",
    counterText: "text-slate-300",
    controlBtn:
      "border-slate-500/80 bg-slate-700/80 text-slate-100 hover:bg-slate-600 hover:text-white",
    uspBg:
      "bg-[radial-gradient(ellipse_at_top_left,_rgba(251,191,36,0.2),_transparent_55%)] bg-slate-800",
    uspHeading: "text-white",
    uspSub: "text-slate-300",
    uspCard: "border-slate-500/60 bg-slate-700/80",
    uspIconWrap: "bg-amber-400/20 text-amber-300",
    uspTitle: "text-white",
    uspDesc: "text-slate-200",
    pillBar: "border-slate-600/80 bg-slate-800/90",
    pillActive: "border-amber-300/70 bg-amber-400 text-slate-950 shadow-sm",
    pillInactive:
      "border-slate-600 bg-slate-700/70 text-slate-200 hover:border-slate-400 hover:text-white",
  },
  light: {
    frame: "border-zinc-200 bg-white shadow-xl shadow-zinc-900/10",
    topBar: "border-zinc-200 bg-zinc-50/90 text-zinc-600",
    stepText: "text-zinc-900",
    tagPill: "border-amber-500/35 bg-amber-50 text-amber-800",
    counterText: "text-zinc-500",
    controlBtn:
      "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950",
    uspBg:
      "bg-[radial-gradient(ellipse_at_top_left,_rgba(245,158,11,0.16),_transparent_55%)] bg-stone-50",
    uspHeading: "text-zinc-900",
    uspSub: "text-zinc-600",
    uspCard: "border-zinc-200 bg-white shadow-xs",
    uspIconWrap: "bg-amber-100 text-amber-700",
    uspTitle: "text-zinc-900",
    uspDesc: "text-zinc-600",
    pillBar: "border-zinc-200 bg-zinc-50/90",
    pillActive: "border-amber-500 bg-amber-500 text-zinc-950 shadow-xs",
    pillInactive:
      "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-950",
  },
};

export const HeroShowcaseSlider: React.FC<{ theme: HomeTheme }> = ({ theme }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const count = HERO_SLIDES.length;
  const activeSlide = HERO_SLIDES[activeIndex];
  const st = SLIDER_THEMES[theme];

  useEffect(() => {
    if (isHovered || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isHovered, isPaused, count]);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % count);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goPrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goNext();
    }
  };

  return (
    <div
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label="BuildReal 3D workflow showcase"
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        "overflow-hidden rounded-2xl border outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-amber-500/70",
        st.frame
      )}
    >
      {/* Top Bar */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2 text-[11px] transition-colors duration-200",
          st.topBar
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className={cn("truncate font-semibold", st.stepText)}>
            {activeSlide.step}
          </span>
          <span
            className={cn(
              "hidden shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium sm:inline-flex",
              st.tagPill
            )}
          >
            {activeSlide.uspTag}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className={cn("tabular-nums text-[10.5px] font-medium", st.counterText)}>
            {activeIndex + 1} / {count}
          </span>
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? "Resume slideshow" : "Pause slideshow"}
            title={isPaused ? "Resume slideshow" : "Pause slideshow"}
            className={cn(
              "inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors cursor-pointer",
              st.controlBtn
            )}
          >
            {isPaused ? (
              <Play className="h-3 w-3 fill-current" />
            ) : (
              <Pause className="h-3 w-3" />
            )}
          </button>
        </div>
      </div>

      {/* Stacked 16:10 Slide Viewport */}
      <div className="group relative aspect-[16/10] w-full overflow-hidden">
        {HERO_SLIDES.map((slide, idx) => {
          const active = idx === activeIndex;
          return (
            <div
              key={slide.id}
              aria-hidden={!active}
              className={cn(
                "absolute inset-0 transition-opacity duration-300",
                active ? "z-10 opacity-100" : "pointer-events-none z-0 opacity-0"
              )}
            >
              {slide.kind === "image" ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slide.image}
                    alt={slide.alt}
                    className="h-full w-full object-cover"
                    loading={idx === 0 ? "eager" : "lazy"}
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-zinc-950/92 via-zinc-950/60 to-transparent px-4 pb-3.5 pt-10 text-left">
                    <div className="text-sm font-semibold text-white sm:text-[15px]">
                      {slide.title}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-zinc-200 sm:text-xs">
                      {slide.caption}
                    </p>
                  </div>
                </>
              ) : (
                <div
                  className={cn(
                    "flex h-full w-full flex-col justify-between p-4 sm:p-5",
                    st.uspBg
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className={cn("text-sm font-bold tracking-tight sm:text-base", st.uspHeading)}>
                        {slide.title}
                      </h3>
                      <span
                        className={cn(
                          "hidden shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold sm:inline-flex",
                          st.tagPill
                        )}
                      >
                        Offline Ready
                      </span>
                    </div>
                    <p className={cn("mt-0.5 text-[11px] leading-snug sm:text-xs", st.uspSub)}>
                      {slide.caption}
                    </p>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5">
                    {CORE_USPS.map((usp) => {
                      const Icon = usp.icon;
                      return (
                        <div
                          key={usp.title}
                          className={cn(
                            "flex flex-col rounded-xl border p-2.5 transition-colors sm:p-3",
                            st.uspCard
                          )}
                        >
                          <div
                            className={cn(
                              "mb-1.5 flex h-6 w-6 items-center justify-center rounded-md sm:h-7 sm:w-7",
                              st.uspIconWrap
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <div className={cn("text-[11px] font-semibold leading-tight sm:text-xs", st.uspTitle)}>
                            {usp.title}
                          </div>
                          <p className={cn("mt-1 line-clamp-2 text-[10px] leading-snug sm:text-[10.5px]", st.uspDesc)}>
                            {usp.desc}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Prev / Next Overlay Arrows */}
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous slide"
          className="absolute left-2.5 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-zinc-950/65 text-white shadow-md backdrop-blur-sm transition-all hover:bg-zinc-950/85 cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={goNext}
          aria-label="Next slide"
          className="absolute right-2.5 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-zinc-950/65 text-white shadow-md backdrop-blur-sm transition-all hover:bg-zinc-950/85 cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom Step Navigation Pills */}
      <div
        role="tablist"
        aria-label="Select workflow slide"
        className={cn(
          "flex flex-wrap items-center gap-1.5 border-t px-3 py-2 transition-colors duration-200",
          st.pillBar
        )}
      >
        {HERO_SLIDES.map((slide, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveIndex(idx)}
              className={cn(
                "flex-1 rounded-md border px-2 py-1 text-center text-[10.5px] font-medium whitespace-nowrap transition-colors cursor-pointer",
                active ? st.pillActive : st.pillInactive
              )}
            >
              {slide.shortLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
};
