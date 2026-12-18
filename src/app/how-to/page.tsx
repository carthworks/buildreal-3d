"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Armchair,
  BookOpen,
  Building2,
  Calculator,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
  Download,
  DraftingCompass,
  Eye,
  FilePlus2,
  Film,
  FolderOpen,
  Home,
  Keyboard,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  Palette,
  Presentation,
  Ruler,
  Rocket,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trees,
  Upload,
  X,
} from "lucide-react";
import { useSettingsStore } from "@/store/useSettingsStore";
import { Button } from "@/components/ui/button";

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

interface GuideSection {
  id: string;
  title: string;
  icon: React.ElementType;
  summary: string;
  steps: string[];
  tips?: string[];
  /** Shown as a separate "Good to know" box. */
  note?: string;
}

interface Chapter {
  id: string;
  title: string;
  description: string;
  sections: GuideSection[];
}

const CHAPTERS: Chapter[] = [
  {
    id: "getting-started",
    title: "Getting started",
    description: "Your first house, a tour of the screen, and the one-time setup.",
    sections: [
      {
        id: "quick-start",
        title: "Your first house in five minutes",
        icon: Rocket,
        summary: "The fastest path from a floor plan to a 3D house, a cost estimate and files to share.",
        steps: [
          "Bring in a plan: drop a JPG, PDF, SVG or DXF on the Upload tab in the left sidebar, or load one of the Quick-Test plans there. To generate a plan from a text brief (e.g. \"30x40 East-facing 3BHK\"), click Agents in the top toolbar → Design Copilot.",
          "Look at the 3D house. Drag to orbit, right-drag to pan, scroll to zoom. Use the floors menu (All floors) in the top toolbar to see one floor at a time.",
          "Fix anything that's off in the 2D editor (2D Plan in the top toolbar), then click Apply to 3D.",
          "Click Agents to restyle finishes or optimize Vastu & BOQ, or click Estimate & Vastu for the full cost table in rupees and Vastu check.",
          "Click Render for a picture, Export for the drawing set, DXF and PDFs, or Video for a drone reel.",
        ],
        tips: [
          "Set your logo, firm name and contact details in Settings first: they appear on every render, drawing sheet, report and video.",
        ],
      },
      {
        id: "screen-tour",
        title: "Finding your way around",
        icon: LayoutDashboard,
        summary: "What each part of the studio screen does.",
        steps: [
          "Top toolbar, left side: click the BuildReal brand logo to return to the Home page (/) with latest updates, then the project menu (click the project name to rename, open projects, save or clear to an empty plot), save, undo and redo.",
          "Top toolbar, centre: the floors menu (one floor, All floors or Exploded) and the view tools: 2D Plan, Walk, Cut (section cut) and Persp/Ortho. On narrow screens the tools show icons only; hover for the name.",
          "Top toolbar, right side: Agents (Studio Agents), Estimate & Vastu, then Export, Video and Render, then Help (?) for Home, this guide and the welcome tour, and Settings (gear).",
          "Left sidebar tabs: Upload (import plans and samples), Structure (wall height, wall thickness, slab, roof, railings, stairs), Floors (add and stack floors), Rooms and Furniture (auto-furnish or place items), Materials (facade and colours), Landscape (plot margin and site details) and Vehicles.",
          "Centre: the 3D view. Click any wall, door, window, room, piece of furniture, staircase or car to select it.",
          "Right panel: the Object Inspector for whatever is selected, then Lighting & Atmosphere (Day, Evening, Dusk, Night, sun position, lights) and Section Cut & Quality.",
          "Bottom toolbar: camera presets (Exterior, Interior, Top, Front, Side, Iso), zoom, Measure, Labels and Grid, with status messages on the right.",
        ],
        tips: ["Lost? Open Help (?) in the top toolbar → Welcome tour."],
      },
      {
        id: "brand-settings",
        title: "Your brand and studio details",
        icon: Palette,
        summary: "Put your logo, firm and contact details on everything the studio produces.",
        steps: [
          "Click the gear icon in the top toolbar to open Settings.",
          "Brand: name, accent text, tagline, colour and logo.",
          "Designer & firm: designer name and role, firm name, licence number, phone, email, website and location.",
          "Page & display: the browser tab title, footer credit and whether the watermark and plan title block are shown.",
          "Click Save. A red dot on a tab means a field there needs fixing.",
        ],
        note: "These details appear on the 3D view watermark, renders, the presentation sheet, drawing-set title strips, the estimate report and the end card of videos.",
      },
      {
        id: "ai-engine",
        title: "Setting up the AI engine (optional)",
        icon: Cpu,
        summary:
          "AI uses a vision model to read room names, printed sizes and north arrows when importing plans, and a text model to power Studio Agents (Design Copilot, Styler, Vastu & BOQ).",
        steps: [
          "Local: install Ollama, run ollama pull qwen2.5vl:7b (vision) and ollama pull qwen2.5:14b (text), then open Settings → AI engine, choose Local Ollama (http://127.0.0.1:11434) and pick both models.",
          "External: choose External API and enter the base URL (for example https://api.openai.com/v1, or http://HOST:11434/v1 for Ollama on another computer), the API key and your vision/text model names. You can keep local Ollama as a backup.",
          "Click Save AI settings, then Test saved connection.",
        ],
        tips: [
          "On a laptop without a graphics card, raise the timeout: a vision model can take 1–3 minutes per plan.",
        ],
        note: "The API key is kept on this computer only and never shown in the browser again. Both plan import and Studio Agents also work 100% offline in deterministic mode when AI is disabled or unreachable.",
      },
      {
        id: "projects",
        title: "Saving and opening projects",
        icon: FolderOpen,
        summary: "Keep several houses and switch between them.",
        steps: [
          "Press Ctrl+S, or click the save icon next to the project name. The project is stored on this computer (in the browser if the local server can't be reached).",
          "Click the project name → Open projects… to see saved projects, open one, save the current house or delete an old one.",
          "For a backup or to move a project to another computer, use Export → Export Full Project Data (.JSON).",
        ],
        tips: ["Click the project name → Clear to empty plot to start over. Ctrl+Z undoes almost any change, including that."],
      },
    ],
  },
  {
    id: "create-plan",
    title: "Create the plan",
    description: "Draw a plan, import an existing one, and set its scale and North.",
    sections: [
      {
        id: "draw-plan",
        title: "Drawing a plan in the 2D editor",
        icon: FilePlus2,
        summary:
          "Draw walls corner to corner, drag out rooms, and place doors and windows. Everything snaps, shows live lengths and can be undone.",
        steps: [
          "Click 2D Plan in the top toolbar to edit the current floor, or Start From Scratch on the Upload tab for an empty plan.",
          "Press W for the Wall tool. Click to start, click at each corner and click the first point to close. For an exact length, type it while drawing (12'6 or 3.6m) and press Enter. Hold Shift for straight lines; press Esc to finish.",
          "Press R and drag to draw a room. Pick its type and rename it in the panel on the right; walls are added around it.",
          "Press D for a door or N for a window, hover a wall to preview, and click to place. Choose the size and style on the right.",
          "Press V to select. Drag walls, rooms, doors and windows to move them, drag handles to resize, or type exact sizes on the right.",
          "Click Apply to 3D to build the house.",
        ],
        tips: [
          "On an empty floor, the 40' × 30' shell card gives you a rectangle to start from.",
          "Press ? in the editor for every shortcut. The full list is also in the Keyboard shortcuts section below.",
        ],
      },
      {
        id: "studio-agents",
        title: "Using Studio Agents (AI & Offline)",
        icon: Sparkles,
        summary:
          "Generate houses from text briefs, apply curated facade & room themes, audit Vastu/daylight, and review ₹ BOQ savings — with AI or 100% offline.",
        steps: [
          "Click Agents in the top toolbar (or launch from the Home page) to open Studio Agents.",
          "Use the Use AI toggle in the header anytime: when AI is connected it routes through your Ollama or OpenAI-compatible text model; when off or unreachable it runs the deterministic offline engine automatically.",
          "Design Copilot: type a brief like \"Create a 30x40 East-facing 3BHK with car parking and utility\" or an edit like \"Switch exterior to brick with pitched tile roof and sunset lighting\".",
          "Styler: click one of the 5 instant theme chips (Warm Modern Indian, Minimalist Contemporary, Japandi Calm, Chettinad Heritage, Coastal Mediterranean) or describe a style.",
          "Vastu & Audit: inspect your Vastu score, avoid-zone fixes, windowless habitable room alerts, and optional North-angle optimization.",
          "BOQ Advisor: view ₹ total, ₹/sq ft, cement/steel/brick totals, and one-click value-engineering savings (such as swapping marble/wood floors to ceramic tile).",
          "Review the Proposed 3D Changes list on any response and click Apply to 3D Studio. Every applied change can be undone with Ctrl+Z.",
        ],
        note: "AI responses are validated against strict schemas and never alter your model until you click Apply to 3D Studio.",
      },
      {
        id: "import-plan",
        title: "Importing a plan, with optional AI reading",
        icon: Upload,
        summary:
          "Turn JPG, PNG, PDF, SVG or DXF drawings into an editable plan. With AI on, room names, printed sizes and the scale are read for you.",
        steps: [
          "Open the Upload tab and choose the Target Floor Level.",
          "Leave Read labels & dimensions with AI on (it needs the AI engine, see Getting started), then drop a JPG, PNG or PDF. SVG and DXF files already carry their labels and don't use AI.",
          "Read the import card: how many labels were placed, where the scale came from and which rooms to check.",
          "If the card says the scale is assumed, set it by hand (next section).",
        ],
        note: "If the AI engine is off or fails, the import still works: the built-in reader is used and the card says why.",
      },
      {
        id: "scale-north",
        title: "Setting the scale and North",
        icon: Ruler,
        summary: "Correct sizes drive the 3D model and the estimate; the North direction drives Vastu and elevation names.",
        steps: [
          "Scale: in the 2D editor press M (Measure & scale), drag across a wall whose real length you know and type that length.",
          "North: in the 2D editor's right panel, or in Estimate & Vastu → Vastu check. 0° means the top of the plan faces North; the rotate buttons turn it in 15° steps.",
        ],
        tips: ["AI import sets North for you when the drawing has a north arrow."],
      },
    ],
  },
  {
    id: "build-3d",
    title: "Build the 3D house",
    description: "Floors, structure, finishes, furniture, site, lighting and views.",
    sections: [
      {
        id: "floors-structure",
        title: "Floors and structure",
        icon: Layers,
        summary: "Stack floors on the same footprint and set realistic wall, slab and roof sizes.",
        steps: [
          "Floors tab: add a floor, or use Upload Upper Floor Plan to import a drawing for it. Upper floors line up with the ground floor.",
          "Structure tab: set wall height (10 ft by default), external wall (9\"), internal wall (4.5\") and slab thickness (6\"), then click Update Floor Proportions.",
          "Choose the roof style and balcony railing, and use Add Connecting Staircase to link floors.",
        ],
        tips: ["Pick All floors or Exploded in the floors menu in the top toolbar to see how floors stack; set the separation on the Floors tab."],
      },
      {
        id: "materials-furniture",
        title: "Materials and furniture",
        icon: Armchair,
        summary: "Choose the facade and colours, furnish rooms in one click, and fine-tune any object.",
        steps: [
          "Materials tab: facade cladding (cement plaster, paint, exposed brick, stone, timber, raw concrete) and the wall, roof, plinth and trim colours.",
          "Rooms tab: Auto-Furnish All Rooms adds beds, sofas, kitchens, dining sets, bathroom fittings, fans and lights to suit each room.",
          "Furniture tab: add a single item and choose the room to place it in.",
          "Click any object in 3D to move, rotate, resize, recolour or delete it in the Object Inspector on the right. Room floors and wall finishes can be changed there too.",
        ],
      },
      {
        id: "site-vehicles",
        title: "Site, landscaping and vehicles",
        icon: Trees,
        summary: "Dress the plot around the house.",
        steps: [
          "Landscape tab: set the plot margin around the house and switch site details such as the footpath, boundary wall, outdoor lights and neighbouring houses.",
          "Vehicles tab: a car is placed automatically when the plan has a car parking room. Change its body type (hatchback, sedan, SUV, luxury) and colour, or add one by hand.",
        ],
        note: "No car parking room, no car: plans without parking (like the Cedar Bungalow sample) stay accurate.",
      },
      {
        id: "lighting",
        title: "Lighting and time of day",
        icon: Sun,
        summary: "Show the house in daylight, evening, dusk or at night.",
        steps: [
          "In the right panel under Lighting & Atmosphere, pick Day, Evening, Dusk or Night.",
          "Fine-tune with the Sun Azimuth and Sun Elevation sliders.",
          "Switch Interior LED Lights and Outdoor & Car Lights on or off.",
          "Under Section Cut & Quality, choose the rendering quality. Lower it on a slow computer; raise it before a render.",
        ],
      },
      {
        id: "viewing",
        title: "Viewing, walking through and measuring",
        icon: Eye,
        summary: "Walk room to room in first person, cut through the building, or jump to a preset view.",
        steps: [
          "Click Walk in the top toolbar. Use W A S D or the arrow keys to move (Shift to go faster) and drag the mouse to look around. Doorways let you pass between rooms.",
          "To walk an upper floor, pick that floor in the floors menu first, then click Walk.",
          "Click Cut for a live horizontal section, and set its height in the right panel.",
          "Use the camera presets in the bottom toolbar (Exterior, Interior, Top, Front, Side, Iso), and Persp/Ortho in the top toolbar to switch to a flat, measured-looking view.",
          "Click Measure in the bottom toolbar, then click any two points to read the distance in feet and metres.",
        ],
      },
    ],
  },
  {
    id: "analyse",
    title: "Check cost and Vastu",
    description: "An itemised estimate in rupees and a room-by-room Vastu check, both measured from your plan.",
    sections: [
      {
        id: "estimate",
        title: "Cost estimate (BOQ) in rupees",
        icon: Calculator,
        summary:
          "An itemised estimate measured from your drawing: brickwork net of openings, plaster, flooring by finish, slabs, doors, windows and services.",
        steps: [
          "Click Estimate & Vastu in the top toolbar. The Cost estimate tab lists every item with quantity, rate and amount, grouped by trade, plus cement bags, steel, sand, aggregate and bricks.",
          "Measured lines come from the drawing. Allowance lines (foundations, columns and beams, electrical, tanks) use standard ratios on the built-up area.",
          "Edit your rates in the Rate card (cement, steel, sand, tiles, windows, margins). Brickwork, RCC and plaster follow the material prices. Rates are saved in this browser.",
          "Switch between sq ft and m², then download the CSV (for Excel) or the PDF report.",
        ],
        tips: [
          "The green band shows the typical Chennai cost per sq ft. If you're far outside it, check the rate card and wall heights.",
        ],
        note: "It's an indicative estimate, not a quotation. It excludes land, approvals, GST and interiors.",
      },
      {
        id: "vastu",
        title: "Vastu check",
        icon: Compass,
        summary: "Which compass zone each room falls in, a score, and what to move, based on commonly followed guidelines.",
        steps: [
          "Set North first (see Setting the scale and North).",
          "Open Estimate & Vastu → Vastu check and read the room-by-room list: Ideal, Acceptable or Reconsider, with the preferred zone for each.",
          "In the 2D editor, switch on Vastu in the status bar to see the 3 × 3 zone grid while you move rooms.",
        ],
        note: "Guidelines differ between practitioners. Treat the result as advice and confirm with your Vastu consultant.",
      },
    ],
  },
  {
    id: "share",
    title: "Share with clients",
    description: "Renders, drawing sets, CAD files, videos and 3D models.",
    sections: [
      {
        id: "renders",
        title: "Renders and presentation sheet",
        icon: Presentation,
        summary: "Branded pictures of the house with a small floor plan in the corner.",
        steps: [
          "Set the view and lighting you want, then click Render in the top toolbar for a high-resolution PNG.",
          "Export → Architectural Presentation Sheet (.PDF) gives a one-page sheet with the render, plan and your details.",
          "Both include a floor-plan miniature with a north arrow. Switch it off in the Export window if you don't want it.",
        ],
      },
      {
        id: "drawings",
        title: "Drawing set and AutoCAD files",
        icon: DraftingCompass,
        summary: "Construction-style drawings generated from the model.",
        steps: [
          "Export → Drawing Set (.PDF) produces A3 sheets: one plan per floor, front, right, rear and left elevations, and a door and window schedule with an area statement.",
          "Export → Floor Plans for AutoCAD (.DXF) writes every floor in millimetres on standard layers (A-WALL, A-DOOR, A-GLAZ, room labels, dimensions).",
          "The 2D editor can also export the current floor as PNG, PDF or DXF.",
        ],
        tips: ["Set North first: it turns the north arrow on every sheet and names the direction each elevation faces."],
      },
      {
        id: "video",
        title: "Video and Reels",
        icon: Film,
        summary:
          "A short MP4 for Instagram Reels, YouTube Shorts, WhatsApp Status or a client meeting, with your title and contact details.",
        steps: [
          "Set up the house as you want it seen, then turn the 3D view to the side the video should start from.",
          "Click Video in the top toolbar (or Export → Video & Reels).",
          "Pick a format (Reel 9:16, Landscape 16:9, Square 1:1, Portrait post 4:5), a length (15, 30 or 60 seconds) and a quality (Draft, 1080p or 4K).",
          "Choose the shots. Drone orbit circles the house from above; Day to night pushes in slowly while the sun sets and the lights come on. With both on, they share the length.",
          "Edit the title and subtitle for the opening shot. The end card uses the firm name, phone, email and website from Settings.",
          "Click Render. A preview shows each frame as it's made, and the MP4 downloads when it finishes. Keep the window open until then.",
        ],
        tips: [
          "Make a Draft first to check the framing, then render 1080p for posting.",
          "Every frame is rendered in full, so the video is smooth even on a slower PC; it just takes longer.",
        ],
      },
      {
        id: "models",
        title: "3D models for other software",
        icon: Download,
        summary: "Open the house in Blender, SketchUp, Unreal, Unity or a web viewer.",
        steps: [
          "Open Export and choose the complete building as .GLB, .GLTF or .OBJ.",
          "Export Active Floor Only gives a single floor as .GLB.",
        ],
      },
    ],
  },
];

const VIEW_SHORTCUTS = [
  { keys: "Left-drag", action: "Orbit around the house" },
  { keys: "Right-drag", action: "Pan across the site" },
  { keys: "Scroll / + −", action: "Zoom in and out" },
  { keys: "W A S D / arrows", action: "Walk (in Walk mode)" },
  { keys: "Shift + walk", action: "Walk faster" },
  { keys: "Mouse drag (Walk)", action: "Look around" },
  { keys: "Ctrl+Z / Ctrl+Y", action: "Undo / redo" },
  { keys: "Ctrl+S", action: "Save the project" },
  { keys: "← → / Esc", action: "Move through or close the welcome slides" },
];

const EDITOR_SHORTCUTS = [
  { keys: "V H W R D N M E", action: "Select, Pan, Wall, Room, Door, Window, Measure & scale, Eraser" },
  { keys: "Type 12'6 + Enter", action: "Exact wall length while drawing (or 3.6m)" },
  { keys: "Shift", action: "Straight (0° / 90°) lines" },
  { keys: "Esc / double-click", action: "Finish the wall chain, cancel, deselect" },
  { keys: "Del", action: "Delete the selection" },
  { keys: "Arrows (+ Shift)", action: "Nudge the selection" },
  { keys: "Alt + drag a corner", action: "Move one wall end only" },
  { keys: "Space + drag, wheel", action: "Pan, zoom" },
  { keys: "F, +, −", action: "Fit, zoom in, zoom out" },
  { keys: "G", action: "Snap on / off" },
  { keys: "Ctrl+Z / Ctrl+Shift+Z", action: "Undo / redo" },
  { keys: "?", action: "Show all editor shortcuts" },
];

const FAQS = [
  {
    q: "Do I need AI or the internet to use BuildReal?",
    a: "No. Drawing, 3D, estimates, Vastu, Studio Agents and every export work offline. AI enhances plan import (reading labels, sizes and scale) and free-form Studio Agent prompts; with AI off or unreachable, the built-in deterministic engines run instead.",
  },
  {
    q: "Do Studio Agents work without Ollama or an API key?",
    a: "Yes. Studio Agents include a deterministic offline engine with a plot/BHK floor synthesizer, 5 one-click architectural themes, Vastu & windowless-room auditing, and exact ₹ BOQ flooring savings simulation.",
  },
  {
    q: "The imported plan is the wrong size.",
    a: "The scale was probably assumed. Open the 2D editor, press M, drag across a wall you know the length of and type its real length. Everything, including the estimate, updates.",
  },
  {
    q: "How accurate is the cost estimate?",
    a: "Quantities are measured from your drawing, so they're as accurate as the plan. Prices are editable Chennai defaults (late 2026); replace them with your contractor's rates before sharing a figure. It's indicative, not a quotation, and excludes land, approvals, GST and interiors.",
  },
  {
    q: "The Vastu zones look wrong.",
    a: "Check North. It defaults to the top of the plan. Set the real direction in Estimate & Vastu or the 2D editor; zones, elevation names and the north arrow on every sheet update together.",
  },
  {
    q: "Video export says my browser can't encode video.",
    a: "Video uses the computer's built-in H.264 encoder, available in the BuildReal desktop app, Chrome and Edge. If 4K isn't supported on your computer, choose 1080p. A 15-second 1080p reel usually takes 1–3 minutes; 4K about four times longer.",
  },
  {
    q: "My end card or renders don't show my phone number or logo.",
    a: "Add them in Settings (Brand and Designer & firm tabs) and click Save. Every render, sheet, report and video picks them up from there.",
  },
  {
    q: "Why didn't a car appear?",
    a: "Cars are only placed automatically when the plan has a car parking room (or a label with parking, garage or car). You can still add one from the Vehicles tab.",
  },
  {
    q: "How do I walk through the first floor?",
    a: "Pick First Floor in the floors menu in the top toolbar first, then click Walk. You start at eye height on that floor.",
  },
  {
    q: "The 3D view is slow.",
    a: "Lower Rendering Quality in the right panel (Section Cut & Quality). Raise it again just before you render a picture or video.",
  },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function sectionText(s: GuideSection): string {
  return [s.title, s.summary, ...s.steps, ...(s.tips ?? []), s.note ?? ""].join(" ").toLowerCase();
}

function matches(text: string, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return words.every((w) => text.includes(w));
}

const Kbd: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="shrink-0 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-amber-400">
    {children}
  </kbd>
);

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function HowToPage() {
  const settings = useSettingsStore((s) => s.settings);
  const hydrateSettings = useSettingsStore((s) => s.hydrateSettings);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string>(CHAPTERS[0].sections[0].id);

  useEffect(() => {
    hydrateSettings();
  }, [hydrateSettings]);

  const accent = settings.brandColor || "#f59e0b";
  const searching = query.trim().length > 0;

  const visibleChapters = useMemo(() => {
    if (!searching) return CHAPTERS;
    return CHAPTERS.map((c) => ({ ...c, sections: c.sections.filter((s) => matches(sectionText(s), query)) })).filter(
      (c) => c.sections.length > 0
    );
  }, [query, searching]);

  const visibleFaqs = useMemo(
    () =>
      FAQS.map((f, i) => ({ ...f, i })).filter((f) => !searching || matches(`${f.q} ${f.a}`.toLowerCase(), query)),
    [query, searching]
  );

  const visibleShortcuts = useMemo(() => {
    const filter = (list: { keys: string; action: string }[]) =>
      !searching ? list : list.filter((s) => matches(`${s.keys} ${s.action}`.toLowerCase(), query));
    return { view: filter(VIEW_SHORTCUTS), editor: filter(EDITOR_SHORTCUTS) };
  }, [query, searching]);

  // Highlight the section being read in the contents panel.
  useEffect(() => {
    const scroller = document.getElementById("howto-scroll");
    if (!scroller) return;
    const ids = [...CHAPTERS.flatMap((c) => c.sections.map((s) => s.id)), "shortcuts", "troubleshooting"];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { root: scroller, rootMargin: "-80px 0px -60% 0px" }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [visibleChapters]);

  const numbers = new Map<string, string>();
  CHAPTERS.forEach((c, ci) => c.sections.forEach((s, si) => numbers.set(s.id, `${ci + 1}.${si + 1}`)));

  const nothingFound =
    searching && visibleChapters.length === 0 && visibleFaqs.length === 0 && visibleShortcuts.view.length + visibleShortcuts.editor.length === 0;

  const navLink = (id: string, label: string, sub = false) => (
    <a
      key={id}
      href={`#${id}`}
      className={`block rounded-md px-2.5 py-1.5 text-[12px] leading-snug transition-colors ${sub ? "pl-4" : "font-semibold"} ${
        activeId === id ? "bg-amber-500/10 text-amber-300" : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
      }`}
    >
      {label}
    </a>
  );

  return (
    <div id="howto-scroll" className="h-screen w-screen overflow-y-auto bg-zinc-950 text-zinc-100 scroll-smooth">
      {/* Top bar */}
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-950/95 px-6 py-3 backdrop-blur-md">
        <div className="flex items-center gap-3">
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
          <div className="hidden h-5 w-px bg-zinc-800 sm:block" />
          <div className="flex items-center gap-2">
            {settings.logoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={settings.logoDataUrl} alt={settings.brandName} className="h-7 w-7 rounded-md border border-zinc-700 object-cover" />
            ) : (
              <div className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-950 shadow" style={{ backgroundColor: accent }}>
                <Building2 className="h-4 w-4 stroke-[2.4]" />
              </div>
            )}
            <div>
              <div className="text-xs font-bold text-zinc-100">
                {settings.brandName || "BuildReal"} <span style={{ color: accent }}>{settings.brandAccentText}</span> — How-To Guide
              </div>
              <div className="text-[10px] text-zinc-400">From floor plan to 3D house, estimate, drawings and video</div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/studio?welcome=1">
            <Button variant="outline" size="sm">
              <Presentation className="h-3.5 w-3.5" />
              Welcome Slides
            </Button>
          </Link>
          <Link href="/settings">
            <Button variant="outline" size="sm">
              <Settings className="h-3.5 w-3.5" />
              Settings
            </Button>
          </Link>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl gap-8 px-6 py-8">
        {/* Contents */}
        <aside className="hidden w-60 shrink-0 lg:block">
          <nav className="sticky top-20 max-h-[calc(100vh-6rem)] space-y-4 overflow-y-auto pb-6" aria-label="Guide contents">
            {CHAPTERS.map((c, ci) => (
              <div key={c.id} className="space-y-0.5">
                <div className="px-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500">
                  {ci + 1}. {c.title}
                </div>
                {c.sections.map((s) => navLink(s.id, `${numbers.get(s.id)} ${s.title}`, true))}
              </div>
            ))}
            <div className="space-y-0.5">
              <div className="px-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500">Reference</div>
              {navLink("shortcuts", "Keyboard shortcuts", true)}
              {navLink("troubleshooting", "Troubleshooting & FAQ", true)}
            </div>
          </nav>
        </aside>

        <main className="min-w-0 flex-1 space-y-10">
          {/* Intro + search */}
          <section className="space-y-4 rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 p-6 sm:p-8">
            <div
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: accent, borderColor: `${accent}55`, backgroundColor: `${accent}18` }}
            >
              <BookOpen className="h-3.5 w-3.5" />
              User guide
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-100 sm:text-3xl">How to use BuildReal 3D</h1>
            <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
              The guide follows the way a project goes: set up once, create the plan, build the 3D house, check cost and
              Vastu, then share renders, drawings and videos. New here? Start with <a href="#quick-start" className="text-amber-400 underline-offset-2 hover:underline">Your first house in five minutes</a>.
            </p>
            <label className="relative block max-w-md">
              <span className="sr-only">Search the guide</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search the guide, e.g. scale, DXF, reel"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 py-2 pl-9 pr-9 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-amber-500"
              />
              {searching && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>
            {!searching && (
              <div className="grid gap-2 pt-1 sm:grid-cols-2 xl:grid-cols-5">
                {CHAPTERS.map((c, ci) => (
                  <a
                    key={c.id}
                    href={`#${c.sections[0].id}`}
                    className="rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-2.5 transition-colors hover:border-amber-500/60"
                  >
                    <div className="font-mono text-[10px] font-semibold text-zinc-500">CHAPTER {ci + 1}</div>
                    <div className="text-xs font-semibold text-zinc-100">{c.title}</div>
                  </a>
                ))}
              </div>
            )}
          </section>

          {nothingFound && (
            <p className="rounded-lg border border-zinc-800 bg-zinc-900/50 px-4 py-6 text-center text-sm text-zinc-400">
              Nothing matches “{query}”. Try a shorter word, such as “wall”, “export” or “north”.
            </p>
          )}

          {/* Chapters */}
          {visibleChapters.map((c) => {
            const chapterNo = CHAPTERS.findIndex((x) => x.id === c.id) + 1;
            return (
              <section key={c.id} id={c.id} className="space-y-4 scroll-mt-20">
                <div className="border-b border-zinc-800 pb-2">
                  <div className="font-mono text-[10.5px] font-semibold text-zinc-500">CHAPTER {chapterNo}</div>
                  <h2 className="text-lg font-bold text-zinc-100">{c.title}</h2>
                  <p className="text-xs text-zinc-400">{c.description}</p>
                </div>
                {c.sections.map((s) => {
                  const Icon = s.icon;
                  return (
                    <article key={s.id} id={s.id} className="scroll-mt-20 space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/45 p-5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-950 shadow" style={{ backgroundColor: accent }}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="font-mono text-[10px] font-semibold text-zinc-500">{numbers.get(s.id)}</div>
                          <h3 className="text-sm font-bold text-zinc-100">{s.title}</h3>
                        </div>
                      </div>
                      <p className="text-xs leading-relaxed text-zinc-400">{s.summary}</p>
                      <ol className="space-y-2">
                        {s.steps.map((st, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed text-zinc-200">
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-zinc-800 font-mono text-[10px] font-bold text-amber-400">
                              {idx + 1}
                            </span>
                            <span>{st}</span>
                          </li>
                        ))}
                      </ol>
                      {(s.tips?.length || s.note) && (
                        <div className="grid gap-2 pt-1 sm:grid-cols-2">
                          {s.tips?.map((t, i) => (
                            <div key={i} className="rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2 text-[11px] leading-relaxed text-zinc-400">
                              <strong className="text-amber-400">Tip:</strong> {t}
                            </div>
                          ))}
                          {s.note && (
                            <div className="rounded-lg border border-sky-900/60 bg-sky-950/30 px-3 py-2 text-[11px] leading-relaxed text-sky-100/80">
                              <strong className="text-sky-300">Good to know:</strong> {s.note}
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </section>
            );
          })}

          {/* Shortcuts */}
          {visibleShortcuts.view.length + visibleShortcuts.editor.length > 0 && (
            <section id="shortcuts" className="scroll-mt-20 space-y-4">
              <div className="border-b border-zinc-800 pb-2">
                <div className="font-mono text-[10.5px] font-semibold text-zinc-500">REFERENCE</div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-zinc-100">
                  <Keyboard className="h-4 w-4 text-amber-400" />
                  Keyboard shortcuts
                </h2>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {[
                  { title: "3D studio", list: visibleShortcuts.view },
                  { title: "2D editor", list: visibleShortcuts.editor },
                ]
                  .filter((g) => g.list.length > 0)
                  .map((g) => (
                    <div key={g.title} className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/45 p-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">{g.title}</h3>
                      {g.list.map((sc) => (
                        <div key={sc.keys} className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-3 py-2">
                          <span className="text-xs text-zinc-300">{sc.action}</span>
                          <Kbd>{sc.keys}</Kbd>
                        </div>
                      ))}
                    </div>
                  ))}
              </div>
            </section>
          )}

          {/* Troubleshooting */}
          {visibleFaqs.length > 0 && (
            <section id="troubleshooting" className="scroll-mt-20 space-y-4">
              <div className="border-b border-zinc-800 pb-2">
                <div className="font-mono text-[10.5px] font-semibold text-zinc-500">REFERENCE</div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-zinc-100">
                  <LifeBuoy className="h-4 w-4 text-amber-400" />
                  Troubleshooting &amp; FAQ
                </h2>
              </div>
              <div className="space-y-2">
                {visibleFaqs.map((faq) => {
                  const isOpen = searching || openFaq === faq.i;
                  return (
                    <div key={faq.i} className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900/45">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaq(openFaq === faq.i ? null : faq.i)}
                        className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-zinc-100 hover:bg-zinc-900/60 cursor-pointer"
                      >
                        <span>{faq.q}</span>
                        {isOpen ? <ChevronUp className="h-4 w-4 shrink-0 text-amber-400" /> : <ChevronDown className="h-4 w-4 shrink-0 text-zinc-500" />}
                      </button>
                      {isOpen && <div className="border-t border-zinc-800/80 px-4 py-3 text-xs leading-relaxed text-zinc-400">{faq.a}</div>}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Footer */}
          <footer className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-900/60 px-6 py-4">
            <div className="text-xs text-zinc-400">
              <strong className="text-zinc-200">{settings.firmName || `${settings.brandName} ${settings.brandAccentText}`}</strong> • Designed by{" "}
              {settings.designerName || "Principal Architect"}
            </div>
            <div className="flex items-center gap-2">
              <Link href="/studio?welcome=1">
                <Button variant="outline" size="sm">
                  <Presentation className="h-3.5 w-3.5" />
                  Replay Welcome Slides
                </Button>
              </Link>
              <Link href="/studio">
                <Button size="sm">
                  <Sun className="h-3.5 w-3.5" />
                  Open 3D Studio
                </Button>
              </Link>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
