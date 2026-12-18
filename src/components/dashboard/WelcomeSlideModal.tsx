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
    badge: "WELCOME PRESENTATION",
    title: "2D Floor Plans to Photorealistic 3D Architecture",
    subtitle:
      "Transform civil drawings or blank blueprints into multi-floor, furnished 3D residences with real PBR materials, landscaping, and walkthroughs.",
    highlights: [
      "Upload JPG, PNG, PDF, SVG, or CAD DXF plans—or generate from text briefs via Studio Agents",
      "Real 3D wall openings, staircases, balconies, furniture & car parking",
      "₹ BOQ cost estimates, Vastu check, A3 drawings, DXF & MP4 Reels",
    ],
  },
  {
    id: "floorplan",
    badge: "STEP 1 • 2D INPUT & CALIBRATION",
    title: "Upload Any Plan or Draw From Scratch in 2D",
    subtitle:
      "Extract walls, rooms, doors, and windows automatically, calibrate drawing scale using a known wall dimension, and refine everything on a crisp drafting sheet.",
    highlights: [
      "Click 'Start From Scratch' or 'Clear' anytime to begin on a blank site",
      "Load 4 built-in 1:25 architectural SVG floor plans with 1 click",
      "Calibrate scale in feet/meters before syncing to 3D",
    ],
  },
  {
    id: "multifloor",
    badge: "STEP 2 • 3D ARCHITECTURE & INTERIORS",
    title: "Multi-Floor Stacking, PBR Finishes & Auto-Furnishing",
    subtitle:
      "Add Ground, First, Second, and Penthouse floors aligned to the building footprint. Rooms auto-furnish cleanly while respecting doorways and paths.",
    highlights: [
      "Exterior stucco, brick, stone cladding, cedar wood & 5 instant Styler themes",
      "Studio Agents (AI or offline) for Prompt-to-House, Vastu & BOQ advice",
      "Click any wall, door, furniture item, or car in 3D to edit",
    ],
  },
  {
    id: "walkthrough",
    badge: "STEP 3 • EXPLORE INSIDE & OUT",
    title: "First-Person Walkthroughs, Cutaways & Lighting",
    subtitle:
      "Walk room-to-room using WASD + mouse look, slice through floors with Section Cut, or inspect multi-story layouts in Exploded View.",
    highlights: [
      "Press 'Walk' in the top bar for WASD + doorway navigation",
      "Isolate Ground / First Floor or toggle Horizontal Section Cut",
      "Switch between Day, Evening, Dusk, and Night atmospheres",
    ],
  },
  {
    id: "export",
    badge: "STEP 4 • CLIENT PRESENTATIONS",
    title: "Branded PNGs, A4 Presentation PDFs & 3D Models",
    subtitle:
      "Customize your studio brand, architect name, logo, and license in Settings—every PNG render, PDF sheet, and 2D blueprint carries your signature.",
    highlights: [
      "Export A3 Drawing Sets (.PDF), AutoCAD DXF, & Presentation Sheets (.PDF)",
      "Render Drone Orbit & Day-to-Night MP4 Reels (9:16, 16:9, up to 4K)",
      "Export full or floor-wise 3D geometry (.GLB, .GLTF, .OBJ)",
    ],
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

  const renderSlideArtwork = () => {
    switch (slideIndex) {
      case 0:
        return (
          <svg viewBox="0 0 360 240" className="w-full h-full">
            <defs>
              <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1e293b" />
                <stop offset="100%" stopColor="#0f172a" />
              </linearGradient>
            </defs>
            <rect width="360" height="240" rx="12" fill="url(#skyGrad)" />
            {/* Stylized 2-story contemporary villa */}
            <rect x="20" y="185" width="320" height="35" fill="#283626" rx="4" />
            <rect x="70" y="115" width="220" height="72" fill="#e7e1d7" />
            <rect x="82" y="62" width="196" height="53" fill="#f1ece3" />
            {/* Roof overhang */}
            <rect x="66" y="52" width="228" height="12" fill="#1e293b" />
            <rect x="66" y="50" width="228" height="4" fill={accent} />
            {/* Windows & glass balcony */}
            <rect x="96" y="72" width="54" height="34" fill="#1c3549" stroke="#0f172a" strokeWidth="3" />
            <rect x="208" y="72" width="54" height="34" fill="#1c3549" stroke="#0f172a" strokeWidth="3" />
            <rect x="86" y="128" width="52" height="44" fill="#1c3549" stroke="#0f172a" strokeWidth="3" />
            <rect x="155" y="132" width="34" height="55" fill="#5c3a21" stroke="#0f172a" strokeWidth="2" />
            {/* Carport & vehicle */}
            <rect x="204" y="124" width="78" height="63" fill="#0f172a" fillOpacity="0.35" />
            <rect x="214" y="156" width="58" height="22" rx="6" fill="#2b3d54" />
            <circle cx="226" cy="180" r="6" fill="#09090b" />
            <circle cx="260" cy="180" r="6" fill="#09090b" />
            {/* Warm lights */}
            <circle cx="144" cy="144" r="3" fill="#fde68a" />
            <circle cx="196" cy="144" r="3" fill="#fde68a" />
          </svg>
        );
      case 1:
        return (
          <svg viewBox="0 0 360 240" className="w-full h-full">
            <rect width="360" height="240" rx="12" fill="#f8fafc" />
            {/* Blueprint Grid */}
            {[40, 80, 120, 160, 200].map((y) => (
              <line key={y} x1="20" y1={y} x2="340" y2={y} stroke="#e2e8f0" strokeWidth="1" />
            ))}
            {[60, 120, 180, 240, 300].map((x) => (
              <line key={x} x1={x} y1="20" x2={x} y2="220" stroke="#e2e8f0" strokeWidth="1" />
            ))}
            {/* Floor plan rooms */}
            <rect x="52" y="42" width="120" height="90" fill="#fef3c7" stroke="#0f172a" strokeWidth="4" />
            <rect x="172" y="42" width="136" height="90" fill="#dbeafe" stroke="#0f172a" strokeWidth="4" />
            <rect x="52" y="132" width="156" height="66" fill="#fee2e2" stroke="#0f172a" strokeWidth="4" />
            <rect x="208" y="132" width="100" height="66" fill="#d1fae5" stroke="#0f172a" strokeWidth="4" strokeDasharray="5 3" />
            <text x="112" y="90" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">Living 16&apos;×15&apos;</text>
            <text x="240" y="90" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">Master 15&apos;×14&apos;</text>
            <text x="130" y="168" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">Kitchen</text>
            <text x="258" y="168" textAnchor="middle" fontSize="11" fontWeight="700" fill="#065f46">Parking</text>
            {/* Calibration arrow */}
            <line x1="52" y1="214" x2="308" y2="214" stroke={accent} strokeWidth="2" />
            <text x="180" y="228" textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">44&apos;3&quot; (13.50 m) Calibrated Scale</text>
          </svg>
        );
      case 2:
        return (
          <svg viewBox="0 0 360 240" className="w-full h-full">
            <rect width="360" height="240" rx="12" fill="#0f172a" />
            {/* Exploded multi-floor isometric stack */}
            <polygon points="180,140 290,175 180,210 70,175" fill="#475569" stroke="#cbd5e1" strokeWidth="2" />
            <polygon points="180,90 290,125 180,160 70,125" fill="#64748b" stroke="#f8fafc" strokeWidth="2" />
            <polygon points="180,40 290,75 180,110 70,75" fill="#334155" stroke={accent} strokeWidth="2.5" />
            <text x="180" y="180" textAnchor="middle" fontSize="10" fontWeight="700" fill="#f8fafc">Ground Floor + Parking</text>
            <text x="180" y="130" textAnchor="middle" fontSize="10" fontWeight="700" fill="#f8fafc">First Floor + Balconies</text>
            <text x="180" y="80" textAnchor="middle" fontSize="10" fontWeight="700" fill={accent}>Roof Pergola &amp; Skylight</text>
          </svg>
        );
      case 3:
        return (
          <svg viewBox="0 0 360 240" className="w-full h-full">
            <rect width="360" height="240" rx="12" fill="#111827" />
            {/* WASD keys */}
            <rect x="155" y="54" width="44" height="44" rx="8" fill="#1f2937" stroke={accent} strokeWidth="2" />
            <text x="177" y="82" textAnchor="middle" fontSize="16" fontWeight="800" fill="#f8fafc">W</text>
            {[
              ["A", 103],
              ["S", 155],
              ["D", 207],
            ].map(([k, x]) => (
              <g key={String(k)}>
                <rect x={Number(x)} y="106" width="44" height="44" rx="8" fill="#1f2937" stroke="#475569" strokeWidth="2" />
                <text x={Number(x) + 22} y="134" textAnchor="middle" fontSize="16" fontWeight="800" fill="#f8fafc">{k}</text>
              </g>
            ))}
            <text x="180" y="182" textAnchor="middle" fontSize="12" fontWeight="600" fill="#cbd5e1">Walk Room-to-Room Through Doorways</text>
            <text x="180" y="202" textAnchor="middle" fontSize="10.5" fill={accent}>Click &amp; Drag Mouse to Look • Section Cut • Floor Isolation</text>
          </svg>
        );
      default:
        return (
          <svg viewBox="0 0 360 240" className="w-full h-full">
            <rect width="360" height="240" rx="12" fill="#e2e8f0" />
            {/* Presentation PDF sheet mockup */}
            <rect x="28" y="22" width="304" height="196" rx="4" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
            <rect x="28" y="22" width="304" height="28" fill="#0f172a" />
            <rect x="28" y="48" width="304" height="3" fill={accent} />
            <text x="42" y="40" fontSize="10" fontWeight="700" fill="#f8fafc">
              {settings.brandName} {settings.brandAccentText}
            </text>
            <text x="318" y="40" textAnchor="end" fontSize="9" fill="#cbd5e1">A4 PRESENTATION PDF</text>
            <rect x="44" y="60" width="272" height="104" rx="3" fill="#1e293b" />
            <polygon points="100,152 180,82 260,152" fill="#475569" />
            <rect x="44" y="172" width="140" height="34" fill="#f8fafc" stroke="#cbd5e1" />
            <rect x="190" y="172" width="126" height="34" fill="#f8fafc" stroke="#0f172a" />
            <text x="196" y="186" fontSize="8" fontWeight="700" fill="#0f172a">{settings.firmName || "Studio"}</text>
            <text x="196" y="198" fontSize="7.5" fill="#b45309">{settings.designerName || "Principal Architect"}</text>
          </svg>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="flex w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-700/80 bg-zinc-950 shadow-2xl">
        {/* Top Branded Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-3.5">
          <div className="flex items-center gap-3">
            {settings.logoDataUrl ? (
              <img
                src={settings.logoDataUrl}
                alt={settings.brandName}
                className="h-8 w-8 rounded-md object-cover border border-zinc-700"
              />
            ) : (
              <div
                className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-950 shadow"
                style={{ backgroundColor: accent }}
              >
                <Building2 className="h-4 w-4 stroke-[2.4]" />
              </div>
            )}
            <div className="leading-tight">
              <div className="text-sm font-bold text-zinc-100">
                {settings.brandName || "BuildReal"}{" "}
                <span style={{ color: accent }}>{settings.brandAccentText}</span>
              </div>
              <div className="text-[10px] text-zinc-400">
                {settings.firmName || settings.brandTagline} • Designed by{" "}
                {settings.designerName || "Principal Architect"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 font-mono text-[11px] text-zinc-400">
              Slide {slideIndex + 1} / {SLIDES.length}
            </span>
            <Button variant="ghost" size="icon-sm" onClick={handleClose} title="Close Welcome Tour">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Slide Body */}
        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12 items-center">
          <div className="md:col-span-6 space-y-4">
            <div
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border"
              style={{
                color: accent,
                borderColor: `${accent}55`,
                backgroundColor: `${accent}18`,
              }}
            >
              {slideIndex === 0 && <Home className="h-3 w-3" />}
              {slideIndex === 1 && <PencilRuler className="h-3 w-3" />}
              {slideIndex === 2 && <Layers className="h-3 w-3" />}
              {slideIndex === 3 && <Compass className="h-3 w-3" />}
              {slideIndex === 4 && <Camera className="h-3 w-3" />}
              {current.badge}
            </div>

            <h2 className="text-xl font-bold leading-snug text-zinc-100">
              {current.title}
            </h2>

            <p className="text-xs leading-relaxed text-zinc-400">
              {current.subtitle}
            </p>

            <ul className="space-y-2 pt-1">
              {current.highlights.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs text-zinc-200"
                >
                  <span
                    className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-zinc-950"
                    style={{ backgroundColor: accent }}
                  >
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {/* Contextual Quick Actions on First & Final Slide */}
            {slideIndex === 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button
                  size="sm"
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
                <Button size="sm" onClick={handleClose}>
                  Enter 3D Studio
                </Button>
                <Link href="/how-to" onClick={handleClose}>
                  <Button variant="outline" size="sm">
                    <BookOpen className="h-3.5 w-3.5" />
                    Open Full How-To Guide
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Slide Graphic Preview */}
          <div className="md:col-span-6 h-60 rounded-xl border border-zinc-800 bg-zinc-900/60 p-2 shadow-inner">
            {renderSlideArtwork()}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 bg-zinc-900/70 px-6 py-3">
          <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="rounded border-zinc-600 bg-zinc-900 accent-amber-500"
            />
            Don&apos;t show automatically on startup
          </label>

          {/* Progress Dots */}
          <div className="flex items-center gap-1.5">
            {SLIDES.map((s, idx) => (
              <button
                key={s.id}
                onClick={() => setSlideIndex(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === slideIndex ? "w-6" : "w-2 bg-zinc-700 hover:bg-zinc-500"
                }`}
                style={idx === slideIndex ? { backgroundColor: accent } : undefined}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={slideIndex === 0}
              onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Previous
            </Button>
            {slideIndex < SLIDES.length - 1 ? (
              <Button
                size="sm"
                onClick={() =>
                  setSlideIndex((i) => Math.min(SLIDES.length - 1, i + 1))
                }
              >
                Next Slide
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button size="sm" onClick={handleClose}>
                Finish Tour
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
