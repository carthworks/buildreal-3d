"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import type { HomeTheme } from "@/types/settings";

interface HeroSlide {
  id: string;
  index: string;
  shortLabel: string;
  tag: string;
  image: string;
  alt: string;
  title: string;
  caption: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: "handwritten",
    index: "01",
    shortLabel: "Sketch",
    tag: "INPUT · SKETCH / PHOTO",
    image: "/images/hero-handwritten-plan.jpg",
    alt: "Hand-drawn residential floor plan sketched in ink pen on architectural graph paper with room labels and dimensions",
    title: "Hand-Drawn Floor Plan Sketch",
    caption:
      "Photograph a sketch on graph paper — optional AI vision or the built-in parser extracts walls, rooms, and dimensions.",
  },
  {
    id: "plan-2d",
    index: "02",
    shortLabel: "2D Plan",
    tag: "INPUT · PDF / SVG / DXF",
    image: "/images/hero-2d-plan.jpg",
    alt: "Clean 2D architectural floor plan showing room dimensions, furniture layout, setback margins, and car parking",
    title: "Precision 2D Architectural Blueprint",
    caption:
      "Import civil drawings or draft corner-to-corner with feet-inches snapping, wall-length calibration, and North bearing.",
  },
  {
    id: "render-cutaway",
    index: "03",
    shortLabel: "3D Cutaway",
    tag: "MODEL · AUTO-FURNISHED",
    image: "/images/hero-3d-cutaway.png",
    alt: "Isometric 3D cutaway render showing extruded walls, windows, furniture, compound wall, driveway, and road",
    title: "Isometric 3D Cutaway & Furnished Layout",
    caption:
      "Extruded walls, openings, room furniture, compound wall, driveway, and first-person WASD walkthrough.",
  },
  {
    id: "render-exterior",
    index: "04",
    shortLabel: "3D Villa",
    tag: "OUTPUT · BRANDED RENDER",
    image: "/images/hero-3d-exterior.png",
    alt: "Multi-floor contemporary 3D villa exterior render with glass balconies, stone pillars, and ground floor plan inset",
    title: "Multi-Floor Branded Exterior Render",
    caption:
      "Stack floors, apply PBR cladding and glass balconies, and export branded PNGs with an embedded 2D plan inset.",
  },
  {
    id: "studio-workspace",
    index: "05",
    shortLabel: "3D Studio",
    tag: "WORKSPACE · LIVE WEBGL",
    image: "/images/studio-overview.jpg",
    alt: "BuildReal 3D interactive studio interface showing the left tool rail, live WebGL villa viewport, and right inspector and lighting panel",
    title: "Interactive 3D Studio Workspace",
    caption:
      "One local-first WebGL workspace for geometry edits, lighting presets, BOQ estimates, Vastu checks, and exports.",
  },
];

export const HeroShowcaseSlider: React.FC<{ theme?: HomeTheme }> = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const count = HERO_SLIDES.length;
  const activeSlide = HERO_SLIDES[activeIndex];

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (isHovered || isPaused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isHovered, isPaused, prefersReducedMotion, count]);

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
      className="overflow-hidden border border-[var(--site-border-strong)] bg-[var(--site-surface)] outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[var(--site-accent)]"
    >
      {/* Architectural Sheet Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--site-border)] bg-[var(--site-surface)] px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-2.5 font-mono text-[11px]">
          <span className="tabular-nums font-semibold text-[var(--site-accent-text)]">
            {activeSlide.index} / {String(count).padStart(2, "0")}
          </span>
          <span className="h-3 w-px bg-[var(--site-border-strong)]" aria-hidden="true" />
          <span className="truncate uppercase tracking-wider text-[var(--site-muted)]">
            {activeSlide.tag}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsPaused((p) => !p)}
          aria-label={isPaused ? "Resume slideshow" : "Pause slideshow"}
          title={
            prefersReducedMotion
              ? "Auto-play disabled (reduced motion)"
              : isPaused
                ? "Resume slideshow"
                : "Pause slideshow"
          }
          disabled={prefersReducedMotion}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-[var(--site-border)] bg-[var(--site-bg)] text-[var(--site-body)] transition-colors hover:border-[var(--site-border-strong)] hover:text-[var(--site-ink)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          {isPaused || prefersReducedMotion ? (
            <Play className="h-3.5 w-3.5 fill-current" />
          ) : (
            <Pause className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Stacked 16:10 Viewport */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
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
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={slide.image}
                alt={slide.alt}
                className="h-full w-full object-cover"
                loading={idx === 0 ? "eager" : "lazy"}
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-4 pb-3.5 pt-12 text-left">
                <div className="font-display text-sm font-semibold text-white sm:text-base">
                  {slide.title}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-zinc-200 sm:text-xs">
                  {slide.caption}
                </p>
              </div>
            </div>
          );
        })}

        {/* Prev / Next Arrows */}
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous slide"
          className="absolute left-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center border border-white/25 bg-black/65 text-white backdrop-blur-sm transition-colors hover:bg-black/85 cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={goNext}
          aria-label="Next slide"
          className="absolute right-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center border border-white/25 bg-black/65 text-white backdrop-blur-sm transition-colors hover:bg-black/85 cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Hairline Bottom Index Tabs */}
      <div
        role="tablist"
        aria-label="Select workflow slide"
        className="flex items-stretch overflow-x-auto border-t border-[var(--site-border)] bg-[var(--site-bg)]"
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
                "shrink-0 border-r border-[var(--site-border)] px-3 py-2.5 text-center font-mono text-[11px] font-medium whitespace-nowrap transition-colors last:border-r-0 cursor-pointer sm:flex-1 sm:px-2",
                active
                  ? "bg-[var(--site-accent)] text-[var(--site-accent-ink)] font-semibold"
                  : "text-[var(--site-muted)] hover:bg-[var(--site-elevated)] hover:text-[var(--site-ink)]"
              )}
            >
              <span className="mr-1 opacity-70">{slide.index}</span>
              {slide.shortLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
};
