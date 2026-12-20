"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Camera,
  Check,
  Compass,
  FilePlus2,
  Home,
  Layers,
  PencilRuler,
  X,
} from "lucide-react";
import { useSettingsStore } from "@/store/useSettingsStore";
import { Button } from "@/components/ui/button";

interface WelcomeSlideModalProps {
  open: boolean;
  onClose: () => void;
  onStartFromScratch: () => void;
  onLoadSampleVilla: () => void;
}

const WELCOME_STORAGE_KEY = "buildreal_welcome_seen";

const SLIDES = [
  {
    id: "welcome",
    badge: "WELCOME TO BUILDREAL 3D",
    title: "2D Floor Plans to Realistic 3D Architecture",
    subtitle:
      "Transform civil drawings or blank blueprints into multi-floor, furnished 3D residences with real PBR materials, landscaping, and walkthroughs.",
    highlights: [
      "Upload JPG, PNG, PDF, SVG, or CAD DXF plans—or generate from plot briefs via Studio Agents",
      "Real 3D wall openings, staircases, balconies, furniture & car parking",
      "₹ BOQ cost estimates, Vastu check, A3 drawings, DXF & MP4 Reels",
    ],
    image: "/images/studio-overview.jpg",
    alt: "BuildReal 3D interactive studio showing the left tool rail, live WebGL villa model, and right inspector panel",
  },
  {
    id: "floorplan",
    badge: "STEP 01 · 2D INPUT & CALIBRATION",
    title: "Upload Any Plan or Draw From Scratch in 2D",
    subtitle:
      "Extract walls, rooms, doors, and windows automatically, calibrate drawing scale using a known wall dimension, and refine on a crisp drafting sheet.",
    highlights: [
      "Click Start From Scratch or Clear anytime to begin on a blank site",
      "Load built-in 1:25 architectural SVG floor plans with 1 click",
      "Calibrate scale in feet or meters before syncing to 3D",
    ],
    image: "/images/hero-2d-plan.jpg",
    alt: "Clean 2D architectural floor plan with room dimensions and setbacks",
  },
  {
    id: "multifloor",
    badge: "STEP 02 · 3D ARCHITECTURE & INTERIORS",
    title: "Multi-Floor Stacking, PBR Finishes & Auto-Furnishing",
    subtitle:
      "Add Ground, First, Second, and Penthouse floors aligned to the building footprint. Rooms auto-furnish cleanly while respecting doorways and paths.",
    highlights: [
      "Exterior stucco, brick, stone cladding, timber siding & 5 instant Styler themes",
      "Studio Agents (AI or offline) for Prompt-to-House, Vastu & BOQ advice",
      "Click any wall, door, furniture item, or car in 3D to edit",
    ],
    image: "/images/hero-3d-cutaway.png",
    alt: "Isometric 3D cutaway showing furnished rooms, walls, compound wall, and driveway",
  },
  {
    id: "walkthrough",
    badge: "STEP 03 · EXPLORE INSIDE & OUT",
    title: "First-Person Walkthroughs, Cutaways & Lighting",
    subtitle:
      "Walk room-to-room using WASD + mouse look, slice through floors with Section Cut, or inspect multi-story layouts in Exploded View.",
    highlights: [
      "Press Walk in the top bar for WASD + doorway navigation",
      "Isolate Ground / First Floor or toggle Horizontal Section Cut",
      "Switch between Day, Evening, Dusk, and Night atmospheres",
    ],
    image: "/images/hero-3d-exterior.png",
    alt: "Branded exterior 3D villa render with embedded 2D ground floor plan inset",
  },
  {
    id: "export",
    badge: "STEP 04 · CLIENT PRESENTATIONS",
    title: "Branded PNGs, A3 Drawings, DXF & MP4 Reels",
    subtitle:
      "Customize your studio brand, architect name, logo, and license in Settings—every PNG render, PDF sheet, and video carries your signature.",
    highlights: [
      "Export A3 Drawing Sets (.PDF), AutoCAD DXF & Presentation Sheets (.PDF)",
      "Render Drone Orbit & Day-to-Night MP4 Reels (9:16, 16:9, up to 4K)",
      "Export full or floor-wise 3D geometry (.GLB, .GLTF, .OBJ)",
    ],
    image: "/images/video-reel-frames.jpg",
    alt: "Vertical 9:16 reel frames showing drone orbit, dusk lighting, and branded studio end card",
  },
];

export const WelcomeSlideModal: React.FC<WelcomeSlideModalProps> = ({
  open,
  onClose,
  onStartFromScratch,
  onLoadSampleVilla,
}) => {
  const settings = useSettingsStore((s) => s.settings);
  const [slideIndex, setSlideIndex] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSlideIndex(0);
    const saved =
      typeof window !== "undefined" &&
      localStorage.getItem(WELCOME_STORAGE_KEY) === "true";
    setDontShowAgain(saved);
  }, [open]);

  const handleClose = () => {
    if (typeof window !== "undefined") {
      if (dontShowAgain) {
        localStorage.setItem(WELCOME_STORAGE_KEY, "true");
      } else {
        localStorage.removeItem(WELCOME_STORAGE_KEY);
      }
    }
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        setSlideIndex((i) => Math.min(SLIDES.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setSlideIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (!open) return null;

  const accent = settings.brandColor || "#f59e0b";
  const current = SLIDES[slideIndex];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Welcome to BuildReal 3D"
        className="w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-sm border border-[#282b31] bg-[#0f1012] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#282b31] px-5 py-3">
          <div className="flex items-center gap-2.5">
            {settings.logoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logoDataUrl}
                alt={settings.brandName}
                className="h-7 w-7 rounded-sm border border-[#3d424b] object-cover"
              />
            ) : (
              <div
                className="flex h-7 w-7 items-center justify-center rounded-sm"
                style={{
                  backgroundColor: "var(--site-accent, #f59e0b)",
                  color: "var(--site-accent-ink, #111214)",
                }}
              >
                <Building2 className="h-4 w-4 stroke-[2.4]" />
              </div>
            )}
            <span className="font-display text-sm font-bold text-[#f4f2ec]">
              {settings.brandName || "BuildReal"}{" "}
              <span style={{ color: "var(--site-accent-text, #fbbf24)" }}>
                {settings.brandAccentText}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] tabular-nums text-[#8f8e87]">
              {String(slideIndex + 1).padStart(2, "0")} / {String(SLIDES.length).padStart(2, "0")}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={handleClose}
              aria-label="Close Welcome Tour"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Slide Body */}
        <div className="grid grid-cols-1 gap-6 p-5 sm:p-6 md:grid-cols-12 md:items-center">
          <div className="space-y-4 md:col-span-6">
            <div
              className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em]"
              style={{ color: "var(--site-accent-text, #fbbf24)" }}
            >
              {slideIndex === 0 && <Home className="h-3.5 w-3.5" />}
              {slideIndex === 1 && <PencilRuler className="h-3.5 w-3.5" />}
              {slideIndex === 2 && <Layers className="h-3.5 w-3.5" />}
              {slideIndex === 3 && <Compass className="h-3.5 w-3.5" />}
              {slideIndex === 4 && <Camera className="h-3.5 w-3.5" />}
              {current.badge}
            </div>

            <h2 className="font-display text-xl font-bold leading-snug text-[#f4f2ec] sm:text-2xl">
              {current.title}
            </h2>

            <p className="text-[13px] leading-relaxed text-[#c8c6be]">
              {current.subtitle}
            </p>

            <ul className="space-y-2 pt-1">
              {current.highlights.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-xs leading-relaxed text-[#f4f2ec]"
                >
                  <Check
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    style={{ color: "var(--site-accent-text, #fbbf24)" }}
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {slideIndex === 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button
                  size="sm"
                  style={{
                    backgroundColor: "var(--site-accent, #f59e0b)",
                    color: "var(--site-accent-ink, #111214)",
                  }}
                  className="rounded-sm font-semibold hover:opacity-90"
                  onClick={() => {
                    onLoadSampleVilla();
                    handleClose();
                  }}
                >
                  <Home className="h-3.5 w-3.5" />
                  Explore 2-Story Villa
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-sm border-[#282b31] bg-[#16181c] text-[#f4f2ec] hover:bg-[#1d2026]"
                  onClick={() => {
                    onStartFromScratch();
                    handleClose();
                  }}
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Start From Scratch (2D)
                </Button>
              </div>
            )}

            {slideIndex === SLIDES.length - 1 && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button
                  size="sm"
                  style={{
                    backgroundColor: "var(--site-accent, #f59e0b)",
                    color: "var(--site-accent-ink, #111214)",
                  }}
                  className="rounded-sm font-semibold hover:opacity-90"
                  onClick={handleClose}
                >
                  Enter 3D Studio
                </Button>
                <Link href="/how-to" onClick={handleClose}>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-sm border-[#282b31] bg-[#16181c] text-[#f4f2ec] hover:bg-[#1d2026]"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Open Full How-To Guide
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Real Studio Screenshot */}
          <div className="md:col-span-6">
            <div className="overflow-hidden border border-[#282b31] bg-zinc-950 aspect-[16/10]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={current.image}
                alt={current.alt}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#282b31] bg-[#16181c] px-5 py-3">
          <label className="flex items-center gap-2 text-xs text-[#c8c6be] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="border-[#3d424b] bg-[#0f1012]"
            />
            Don&apos;t show automatically on startup
          </label>

          <div className="flex items-center gap-1.5">
            {SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSlideIndex(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className={`h-1.5 transition-all cursor-pointer ${
                  idx === slideIndex ? "w-6" : "w-2 bg-[#3d424b] hover:bg-[#8f8e87]"
                }`}
                style={idx === slideIndex ? { backgroundColor: accent } : undefined}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-sm border-[#282b31] bg-[#0f1012] text-[#f4f2ec] hover:bg-[#1d2026]"
              disabled={slideIndex === 0}
              onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Previous
            </Button>
            {slideIndex < SLIDES.length - 1 ? (
              <Button
                size="sm"
                style={{
                  backgroundColor: "var(--site-accent, #f59e0b)",
                  color: "var(--site-accent-ink, #111214)",
                }}
                className="rounded-sm font-semibold hover:opacity-90"
                onClick={() =>
                  setSlideIndex((i) => Math.min(SLIDES.length - 1, i + 1))
                }
              >
                Next Slide
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                size="sm"
                style={{
                  backgroundColor: "var(--site-accent, #f59e0b)",
                  color: "var(--site-accent-ink, #111214)",
                }}
                className="rounded-sm font-semibold hover:opacity-90"
                onClick={handleClose}
              >
                Finish Tour
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
