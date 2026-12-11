"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Armchair,
  BookOpen,
  Building2,
  Calculator,
  Cpu,
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  FilePlus2,
  Footprints,
  Keyboard,
  Layers,
  Palette,
  Presentation,
  Settings,
  Sun,
  Upload,
} from "lucide-react";
import { useSettingsStore } from "@/store/useSettingsStore";
import { Button } from "@/components/ui/button";

interface GuideSection {
  id: string;
  number: string;
  title: string;
  icon: React.ElementType;
  summary: string;
  steps: string[];
  tip: string;
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "scratch",
    number: "01",
    title: "Drawing a Plan in the 2D Editor",
    icon: FilePlus2,
    summary:
      "Draw walls corner to corner, drag out rooms, and place doors and windows. Everything snaps, shows live lengths and can be undone.",
    steps: [
      "Click Clear in the Top Toolbar (or Start From Scratch in the Upload tab) to open an empty plan, or click 2D Editor to edit the current floor.",
      "Press W for the Wall tool. Click to start, click at each corner, and click the first point to close the shape. To give an exact length, type it while drawing (for example 12'6 or 3.6m) and press Enter. Hold Shift for straight lines; press Esc to finish.",
      "Press R and drag to draw a room. Pick its type on the right; walls are added around it automatically. Rename it in the panel on the right.",
      "Press D (door) or N (window), hover a wall to preview, and click to place. Choose the size and style in the right panel.",
      "Press V to select: drag walls, rooms, doors and windows to move them, drag the handles to resize, and edit exact sizes in the right panel. Ctrl+Z undoes any step.",
      "Click Apply to 3D to build the house.",
    ],
    tip: "Short on time? On an empty floor, click the 40' × 30' shell card to start from a rectangle and add interior walls.",
  },
  {
    id: "upload",
    number: "02",
    title: "Importing Plans (with Optional AI Reading)",
    icon: Upload,
    summary:
      "Turn JPG, PNG, PDF, SVG or DXF drawings into an editable plan. With AI on, room names, printed sizes and the drawing scale are read for you.",
    steps: [
      "Open the Upload tab in the Left Sidebar and choose the Target Floor Level.",
      "Leave Read labels & dimensions with AI switched on (it needs an AI engine; see section 08), then drop a JPG, PNG or PDF. SVG and DXF files already carry their labels and do not use AI.",
      "Check the import card: how many labels were placed, where the scale came from, and any rooms to check. If it says the scale is assumed, set it in the next step.",
      "To set the scale by hand, open the 2D Editor, press M (Measure & scale), drag across a wall of known length and enter its real length.",
    ],
    tip: "If the AI engine is offline or a model fails, the import still works: the built-in parser result is used and the card says why.",
  },
  {
    id: "multifloor",
    number: "03",
    title: "Multi-Floor Stacking & Architectural Proportions",
    icon: Layers,
    summary:
      "Stack Ground, First, Second, and Penthouse floors cleanly aligned to the building footprint while preserving lower levels.",
    steps: [
      "Switch to the Floors tab in the Left Sidebar and click Add First Floor / Second Floor Penthouse, or upload an upper-floor drawing.",
      "Upper floors automatically align to the Ground Floor centroid and link via connecting staircases.",
      "Open the Structure tab to customize Wall Height (default 10 ft), External Wall (9\"), Internal Wall (4.5\"), Slab Thickness (6\"), Roof Architecture, and Balcony Railings.",
    ],
    tip: "Use the Top Toolbar floor switcher (Ground Floor, First Floor, All Floors, Exploded) to inspect individual levels or separate all stories vertically.",
  },
  {
    id: "materials",
    number: "04",
    title: "Materials, Auto-Furnishing, Objects & Vehicles",
    icon: Armchair,
    summary:
      "Customize PBR exterior finishes, furnish rooms automatically or manually, and place vehicles in detected car parking bays.",
    steps: [
      "Open Materials in the Left Sidebar to switch exterior cladding (Cement Plaster, Smooth Paint, Exposed Brick, Stone Cladding, Timber Siding, Raw Concrete) and trim/roof colors.",
      "Open Rooms and click Auto-Furnish All Rooms to populate sofas, beds, modular kitchens, dining sets, bathrooms, fans, and lighting cleanly inside each room.",
      "Click any wall, door, window, room, furniture item, staircase, or car directly in 3D to move, rotate, scale, recolor, or remove it in the Right Sidebar Object Inspector.",
      "If your floor plan includes a Car Parking zone, a vehicle is automatically aligned inside it. Change body type (Hatchback, Sedan, SUV, Luxury) or color in the Vehicles tab or Object Inspector.",
    ],
    tip: "If a floor plan has no car parking room (like the 1-Story Cedar Bungalow), no vehicle is auto-placed—keeping non-garage plans accurate.",
  },
  {
    id: "walkthrough",
    number: "05",
    title: "Viewing Inside Rooms & First-Person Walkthrough",
    icon: Footprints,
    summary:
      "Walk room-to-room through doorways in first person, slice the building with Section Cut, or inspect from preset architectural angles.",
    steps: [
      "Click Walk in the Top Toolbar to enter First-Person Walkthrough mode.",
      "Press W A S D or Arrow keys to walk (hold Shift to move faster) and click + drag the mouse to look around. Doorways let you pass cleanly between rooms.",
      "To walk on an upper story, click First Floor (or any level) in the Top Toolbar first, then click Walk.",
      "Prefer a dollhouse or cutaway view? Click Ground Floor / First Floor to isolate a level, click Cut for a live Horizontal Section Cut slider, or click Interior / Top / Front / Side / Iso in the Bottom Toolbar.",
    ],
    tip: "Use the Measure tool in the Bottom Toolbar and click any two 3D points on the house or site to read exact distances in feet and meters.",
  },
  {
    id: "branding",
    number: "06",
    title: "Lighting Atmospheres & Studio Branding",
    icon: Palette,
    summary:
      "Preview Day, Evening, Dusk, and Night lighting modes and personalize the studio with your own brand, logo, and architect details.",
    steps: [
      "In the Right Sidebar Lighting & Atmosphere panel, switch between Day, Even, Dusk, and Night presets or fine-tune Sun Azimuth and Sun Elevation sliders.",
      "Toggle Interior LED Lights and Outdoor & Car Lights to illuminate wall sconces, soffit downlights, under-balcony LEDs, pathway bollards, and headlights.",
      "Click the Settings gear icon in the Top Toolbar (or open /settings) to customize Brand Name, Accent Color, Studio Logo, Designer Name, Role, Firm Name, License No., and Contact Details.",
    ],
    tip: "Your brand and designer settings update the Top Toolbar, 3D Viewport watermark, plan title block, drawing-set title strips, reports and every exported PNG and PDF.",
  },
  {
    id: "export",
    number: "07",
    title: "Exporting Renders, Drawing Sets, CAD Files & 3D Models",
    icon: Download,
    summary:
      "Deliver client-ready renders, a full drawing set, AutoCAD files and portable 3D models.",
    steps: [
      "Click Render in the Top Toolbar for a branded high-resolution PNG. Export → Architectural Presentation Sheet gives a one-page PDF. Both include a floor-plan miniature; switch it off in the Export window if you don't want it.",
      "Export → Drawing Set (.PDF) produces A3 sheets: one plan per floor, front/right/rear/left elevations, and a door & window schedule with an area statement.",
      "Export → Floor Plans for AutoCAD (.DXF) writes all floors in millimetres on standard layers (A-WALL, A-DOOR, A-GLAZ, room labels, dimensions). The 2D Editor can also export the current floor as DXF, PNG or PDF.",
      "Choose .GLB, .GLTF, .OBJ, or Floor-Wise .GLB to open the house in Blender, Unreal, Unity, or web viewers.",
    ],
    tip: "Set North first (section 10): it rotates the north arrow on every sheet and names the direction each elevation faces.",
  },
  {
    id: "ai",
    number: "08",
    title: "Setting Up the AI Engine (Local or External)",
    icon: Cpu,
    summary:
      "Use a model on this computer through Ollama, or connect any OpenAI-compatible API, such as a cloud provider or a client's own server.",
    steps: [
      "Local: install Ollama, run ollama pull qwen2.5vl:7b, then in Settings → AI Engine choose Local Ollama (URL http://127.0.0.1:11434) and the vision model.",
      "External: choose External API, enter the base URL (for example https://api.openai.com/v1, or http://HOST:11434/v1 for Ollama on another machine), the API key and the model name. Optionally keep local Ollama as a backup.",
      "Click Save AI settings, then Test saved connection.",
    ],
    tip: "The API key stays on this computer's server and is never shown again in the browser. On a CPU-only laptop, raise the timeout: vision models can take 1–3 minutes per plan.",
  },
  {
    id: "estimate",
    number: "09",
    title: "Cost Estimate (BOQ) in Rupees",
    icon: Calculator,
    summary:
      "Get an itemised estimate measured from your drawing: brickwork net of openings, plaster, flooring by finish, slabs, doors, windows and services.",
    steps: [
      "Click Estimate & Vastu in the Top Toolbar. The Cost estimate tab lists every item with quantity, rate and amount, grouped by trade.",
      "Measured lines come from the drawing; allowance lines (foundations, columns and beams, electrical, tanks) use standard ratios on built-up area.",
      "Edit your rates in the Rate card (cement, steel, sand, tiles, windows, margins). Masonry, RCC and plaster update from material prices automatically. Rates are saved in this browser.",
      "Switch between sq ft and m², then download the CSV (for Excel) or the PDF report.",
    ],
    tip: "The green band shows the typical Chennai cost per sq ft for standard construction. If your estimate is far outside it, check the rate card and the wall heights.",
  },
  {
    id: "vastu",
    number: "10",
    title: "Vastu Check & North Direction",
    icon: Compass,
    summary:
      "See which compass zone each room falls in, a Vastu score, and what to move, based on commonly followed guidelines.",
    steps: [
      "Set North: in Estimate & Vastu → Vastu check, or in the 2D Editor's right panel. 0° means the top of the plan faces North; use the rotate buttons for 15° steps. AI import sets it automatically when the drawing has a north arrow.",
      "Read the room-by-room list: Ideal, Acceptable or Reconsider, with the preferred zone for each.",
      "In the 2D Editor, switch on Vastu in the status bar to overlay the 3 × 3 zone grid while you rearrange rooms.",
    ],
    tip: "Vastu guidelines differ between practitioners. Treat the result as advice and confirm with your Vastu consultant.",
  },
];

const SHORTCUTS = [
  { keys: "Left-Click + Drag", action: "Orbit camera around the 3D house (Orbit mode)" },
  { keys: "Right-Click + Drag", action: "Pan camera laterally across the site" },
  { keys: "Mouse Scroll / + -", action: "Zoom in and out" },
  { keys: "W A S D / Arrows", action: "Walk forward, backward, strafe left/right (Walk mode)" },
  { keys: "Shift + Walk", action: "Walk faster during first-person walkthrough" },
  { keys: "Mouse Drag (Walk)", action: "Look around 360° inside rooms" },
  { keys: "Ctrl + Z / Ctrl + Y", action: "Undo / Redo architectural, furniture & material edits" },
  { keys: "2D: V H W R D N M E", action: "Select, Pan, Wall, Room, Door, Window, Measure & scale, Eraser" },
  { keys: "2D: type 12'6 + Enter", action: "Exact wall length while drawing" },
  { keys: "2D: Shift / Esc / Del", action: "Straight lines / finish or cancel / delete selection" },
  { keys: "2D: Space + Drag, F, ?", action: "Pan, fit to screen, show all editor shortcuts" },
  { keys: "← / → / Esc", action: "Navigate or close Welcome Tour slides" },
];

const FAQS = [
  {
    q: "Do I need AI or internet to use BuildReal?",
    a: "No. Drawing, 3D, estimates, Vastu and all exports work offline. AI only improves plan import (reading labels, sizes and scale). With AI off or unreachable, the built-in parser is used automatically.",
  },
  {
    q: "How accurate is the cost estimate?",
    a: "Quantities are measured from your drawing, so they are as accurate as the plan. Prices are editable defaults for Chennai (late 2026). Replace them with your contractor's rates before sharing a figure. It is an indicative estimate, not a quotation, and excludes land, approvals, GST and interiors.",
  },
  {
    q: "The Vastu zones look wrong. What should I check?",
    a: "Check North. It defaults to the top of the plan. Set the real direction in Estimate & Vastu or in the 2D Editor's right panel; zones, elevation names and the north arrow on every sheet update together.",
  },

  {
    q: "Why didn't a car appear in my house?",
    a: "Vehicles are only auto-placed when a room of type 'Car Parking' (or a label containing parking/garage/car) is detected in the floor plan. You can still add any vehicle manually from the Vehicles tab in the Left Sidebar.",
  },
  {
    q: "How do I put my own company logo and architect name on exported PNGs and PDFs?",
    a: "Open Brand & Studio Settings via the gear icon in the Top Toolbar (/settings), upload your logo image, fill in your Brand Name, Firm Name, Designer Name, License, and Contact Info, and click Save Settings. Every PNG render, Presentation PDF, and 2D Blueprint export uses those details automatically.",
  },
  {
    q: "How do I walk through the First Floor or Second Floor instead of the Ground Floor?",
    a: "Click First Floor (or the floor you want to explore) in the center of the Top Toolbar first, then click Walk. The walkthrough camera spawns at eye height on that active floor.",
  },
  {
    q: "Can I draw a brand-new house without uploading any image?",
    a: "Yes! Click Clear in the Top Toolbar or Start From Scratch (Blank 2D Plan) in the Upload tab, sketch external/internal walls or room boundaries in the 2D editor, and click Generate & Sync 3D Model.",
  },
];

export default function HowToPage() {
  const settings = useSettingsStore((s) => s.settings);
  const hydrateSettings = useSettingsStore((s) => s.hydrateSettings);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    hydrateSettings();
  }, [hydrateSettings]);

  const accent = settings.brandColor || "#f59e0b";

  return (
    <div className="h-screen w-screen overflow-y-auto bg-zinc-950 text-zinc-100">
      {/* Sticky Top Navigation */}
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-950/95 px-6 py-3 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <Link href="/">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to 3D Studio
            </Button>
          </Link>
          <div className="h-5 w-px bg-zinc-800 hidden sm:block" />
          <div className="flex items-center gap-2">
            {settings.logoDataUrl ? (
              <img
                src={settings.logoDataUrl}
                alt={settings.brandName}
                className="h-7 w-7 rounded-md object-cover border border-zinc-700"
              />
            ) : (
              <div
                className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-950 shadow"
                style={{ backgroundColor: accent }}
              >
                <Building2 className="h-4 w-4 stroke-[2.4]" />
              </div>
            )}
            <div>
              <div className="text-xs font-bold text-zinc-100">
                {settings.brandName || "BuildReal"}{" "}
                <span style={{ color: accent }}>{settings.brandAccentText}</span> — How-To Guide
              </div>
              <div className="text-[10px] text-zinc-400">
                Complete workflow handbook for 2D plans, 3D rendering, walkthroughs &amp; exports
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/?welcome=1">
            <Button variant="outline" size="sm">
              <Presentation className="h-3.5 w-3.5" />
              Welcome Slides
            </Button>
          </Link>
          <Link href="/settings">
            <Button variant="outline" size="sm">
              <Settings className="h-3.5 w-3.5" />
              Brand Settings
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8 space-y-10">
        {/* Hero Intro */}
        <section className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 p-6 sm:p-8 space-y-4">
          <div
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider border"
            style={{
              color: accent,
              borderColor: `${accent}55`,
              backgroundColor: `${accent}18`,
            }}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Studio User Handbook
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100">
            How to Turn 2D Floor Plans into Realistic 3D Houses
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
            Follow this step-by-step guide to draft or upload 2D floor plans, calibrate dimensions, stack multiple floors, customize realistic PBR finishes, walk inside furnished rooms, and export branded client presentations.
          </p>

          {/* Quick Jump Pills */}
          <div className="flex flex-wrap gap-2 pt-2">
            {GUIDE_SECTIONS.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-1 text-[11px] font-medium text-zinc-300 hover:border-amber-500/60 hover:text-white transition-colors"
              >
                {sec.number}. {sec.title.split("&")[0].trim()}
              </a>
            ))}
          </div>
        </section>

        {/* 7 Step-by-Step Guide Cards */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {GUIDE_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            return (
              <article
                id={sec.id}
                key={sec.id}
                className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-900/45 p-5 space-y-3 scroll-mt-20"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-950 shadow"
                      style={{ backgroundColor: accent }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="font-mono text-[10px] font-semibold text-zinc-500">
                        STEP {sec.number}
                      </div>
                      <h2 className="text-sm font-bold text-zinc-100">
                        {sec.title}
                      </h2>
                    </div>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-zinc-400">
                  {sec.summary}
                </p>

                <ol className="space-y-2 pt-1">
                  {sec.steps.map((st, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs text-zinc-200 leading-relaxed"
                    >
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-zinc-800 font-mono text-[10px] font-bold text-amber-400">
                        {idx + 1}
                      </span>
                      <span>{st}</span>
                    </li>
                  ))}
                </ol>

                <div className="mt-auto pt-2">
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2 text-[11px] text-zinc-400">
                    <strong className="text-amber-400">Pro Tip:</strong> {sec.tip}
                  </div>
                </div>
              </article>
            );
          })}
        </section>

        {/* Keyboard & Mouse Controls Cheat Sheet */}
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/45 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-bold text-zinc-100">
              Keyboard &amp; Mouse Controls Cheat Sheet
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {SHORTCUTS.map((sc) => (
              <div
                key={sc.keys}
                className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-3 py-2"
              >
                <span className="text-xs text-zinc-300">{sc.action}</span>
                <kbd className="shrink-0 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-400">
                  {sc.keys}
                </kbd>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive FAQ Accordion */}
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/45 p-5 space-y-3">
          <div className="flex items-center gap-2 pb-1">
            <Compass className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-bold text-zinc-100">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-2">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-lg border border-zinc-800 bg-zinc-950/70 overflow-hidden"
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-zinc-100 hover:bg-zinc-900/60 cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-amber-400 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-zinc-500 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="border-t border-zinc-800/80 px-4 py-3 text-xs leading-relaxed text-zinc-400">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Branded Footer CTA */}
        <footer className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-900/60 px-6 py-4">
          <div className="text-xs text-zinc-400">
            <strong className="text-zinc-200">
              {settings.firmName || `${settings.brandName} ${settings.brandAccentText}`}
            </strong>{" "}
            • Designed by {settings.designerName || "Principal Architect"}
          </div>
          <div className="flex items-center gap-2">
            <Link href="/?welcome=1">
              <Button variant="outline" size="sm">
                <Presentation className="h-3.5 w-3.5" />
                Replay Welcome Slides
              </Button>
            </Link>
            <Link href="/">
              <Button size="sm">
                <Sun className="h-3.5 w-3.5" />
                Launch 3D Studio
              </Button>
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
