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
  Contrast,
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
  Moon,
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
import {
  getSiteThemeStyle,
  NEXT_SITE_THEME,
  normalizeHomeTheme,
  SITE_THEME_META,
} from "@/lib/siteTheme";
import { useSettingsStore } from "@/store/useSettingsStore";
import type { HomeTheme } from "@/types/settings";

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
          "Bring in a plan: drop a JPG, PDF, SVG or DXF on the Upload tab in the left sidebar, or load one of the Quick-Test plans there. To generate a plan from a text brief (e.g. \"30x40 East-facing 3BHK\"), open Tools → Studio Agents in the top toolbar → Design Copilot.",
          "Look at the 3D house. Drag to orbit, right-drag to pan, scroll to zoom. Use the floors menu (All floors) in the top toolbar to see one floor at a time.",
          "Fix anything that's off in the 2D editor (2D Plan in the top toolbar), then click Apply to 3D.",
          "Open Tools → Studio Agents to restyle finishes or optimize Vastu & BOQ, or Tools → Estimate & Vastu for the full cost table in rupees and Vastu check.",
          "Click Render for a picture, or open Export for the drawing set, DXF and PDFs, or Video & Reels for a drone or walkthrough video.",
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
          "Top toolbar, left side: click the BuildReal brand logo to return to the Home page (/) with latest updates, then the project menu (click the project name to rename, open projects, save, undo or clear to an empty plot), then save, undo and redo.",
          "Top toolbar, centre (Explore): the floors menu (one floor, All floors or Exploded), 2D Plan, Walk, Tour (guided tour) and the View menu (section cut, orthographic view). On narrower screens the buttons show icons only (hover for the name), and below 1024 px 2D Plan, Walk and Tour move into the View menu.",
          "Top toolbar, right side: Tools (Studio Agents, Estimate & Vastu, Site & location), Export (drawings, PDF and 3D files, Video & Reels) and Render, then the panel toggle, Help (?) for Home, this guide and the welcome tour, and Settings (gear).",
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
          "Press C to place structural RCC columns (rectangular or round, with Indian presets like 9\"×9\", 9\"×12\", 9\"×15\", and 12\"×12\") or S to place Straight, L-shaped, or U-shaped staircases with live NBC riser/tread/2R+T ergonomics checks and a rotate handle.",
          "Press V to select. Drag walls, rooms, doors, windows, columns, and staircases to move them, drag handles to resize or rotate, or type exact sizes on the right.",
          "Click Apply to 3D to build the house (including applying a deliberately cleared floor).",
          "Open the Floor menu next to the floor name (or press PgUp / PgDn) to switch floors, Copy previous floor (full), Copy structure only (walls/cols/stairs), Clear current floor & redraw, or create a New floor with a custom floor number (0–10), name, copy mode, and source floor. If the current floor has unsaved changes, you can apply them to 3D first, discard them or stay.",
        ],
        tips: [
          "On an empty floor, the 40' × 30' shell card gives you a rectangle to start from, or click Copy from {previous floor} directly on the canvas.",
          "In the bottom bar, switch on Underlay and pick any reference floor from the dropdown to see its walls, columns, and staircases in dashed lines—new walls and columns snap directly to them for vertical alignment.",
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
          "Open Tools → Studio Agents in the top toolbar (or launch from the Home page).",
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
          "Turn on Real Sun Path to compute true solar altitude and azimuth from your Site Location (or the default Chennai coordinates) and project North angle. Pick a season preset (Jun 21, Mar 21, Dec 21, Today) or any date, drag the time slider, or click Sweep to animate shadows from sunrise to sunset.",
          "Switch Interior LED Lights and Outdoor & Car Lights on or off.",
          "Under Section Cut & Quality, choose the rendering quality. Lower it on a slow computer; raise it before a render.",
          "Medium and above add glow around lit lamps and windows at night, a colour look and a soft lens vignette. High and Ultra also add soft contact shading in corners.",
          "Pick a Colour Look (Neutral, Warm evening, Bright brochure or Cool modern) and switch Lens Vignette on or off. Pictures, PDFs and videos use the same look.",
        ],
      },
      {
        id: "viewing",
        title: "Viewing, walking through and measuring",
        icon: Eye,
        summary: "Walk room to room in first person, take a guided tour, cut through the building, or jump to a preset view.",
        steps: [
          "Click Walk in the top toolbar. Use W A S D or the arrow keys to move (Shift to go faster) and drag the mouse to look around. Doorways let you pass between rooms.",
          "To walk an upper floor, pick that floor in the floors menu first, then click Walk.",
          "Click Tour for a guided walkthrough: the camera walks in through the front door, room to room and up the stairs by itself, showing each room's name and size and a mini-map. Space plays or pauses, ← and → jump between rooms, Esc exits. Pick Relaxed or Quick pace in the control bar.",
          "Open View → Section cut in the top toolbar for a live horizontal section, and set its height in the right panel.",
          "Use the camera presets in the bottom toolbar (Exterior, Interior, Top, Front, Side, Iso), and View → Orthographic (flat) view in the top toolbar for a flat, measured-looking view.",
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
          "Open Tools → Estimate & Vastu in the top toolbar. Use the Specification Switcher at the top of the Cost estimate tab to toggle Masonry (Clay Brick, AAC Block, Fly-Ash Brick, Solid Block) and Concrete Grade (M20 or M25) with live savings comparison against the Clay Brick + M20 baseline.",
          "The table lists every item with quantity, rate and amount, grouped by trade, plus cement bags, steel, sand, aggregate and selected masonry units. Measured lines come from the drawing; allowance lines (foundations, columns and beams, electrical, tanks) use standard ratios on the built-up area.",
          "Edit your rates in the Rate card (cement, steel, sand, active masonry unit, tiles, windows, margins). Brickwork/blocks, RCC and plaster follow the material prices. Rates are saved in this browser.",
          "Switch to the Cash flow tab to review the 7-stage construction timeline, payment milestones, and stage-wise material procurement schedule.",
          "Switch between sq ft and m², then download the CSV (including cash-flow stages for Excel) or the 3-page branded PDF report (E-01 BOQ, E-02 Cash flow & procurement, E-03 Vastu).",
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
          "Export → Floor Plans for AutoCAD (.DXF) writes every floor in millimetres on standard layers (A-WALL, A-DOOR, A-GLAZ, S-COLS for RCC columns, A-FLOR-STRS with staircase flight outlines and tread lines, room labels, dimensions).",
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
          "Open Export → Video & Reels in the top toolbar.",
          "Pick a format (Reel 9:16, Landscape 16:9, Square 1:1, Portrait post 4:5), a length (15, 30 or 60 seconds) and a quality (Draft, 1080p or 4K).",
          "Choose the shots. Drone orbit circles the house from above; Day to night pushes in slowly while the sun sets and the lights come on; Walkthrough tour walks in the front door and through the main rooms (best in 30 or 60 seconds). With several on, they share the length.",
          "Edit the title and subtitle for the opening shot. The end card uses the firm name, phone, email and website from Settings.",
          "Leave Camera motion blur on for smoother drone moves, like a real camera. Turn it off for a faster render.",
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
  { keys: "Space / ← → / Esc", action: "Guided tour: play or pause / previous or next room / exit" },
  { keys: "Mouse drag (Walk)", action: "Look around" },
  { keys: "Ctrl+Z / Ctrl+Y", action: "Undo / redo" },
  { keys: "Ctrl+S", action: "Save the project" },
  { keys: "Shift+P", action: "Show or hide the performance panel" },
  { keys: "← → / Esc", action: "Move through or close the welcome slides" },
];

const EDITOR_SHORTCUTS = [
  { keys: "V H W R D N C S M E", action: "Select, Pan, Wall, Room, Door, Window, Column, Staircase, Measure & scale, Eraser" },
  { keys: "Type 12'6 + Enter", action: "Exact wall length while drawing (or 3.6m)" },
  { keys: "Shift", action: "Straight (0° / 90°) lines" },
  { keys: "Esc / double-click", action: "Finish the wall chain, cancel, deselect" },
  { keys: "Del", action: "Delete the selection" },
  { keys: "Arrows (+ Shift)", action: "Nudge the selection" },
  { keys: "Alt + drag a corner", action: "Move one wall end only" },
  { keys: "Space + drag, wheel", action: "Pan, zoom" },
  { keys: "F, +, −", action: "Fit, zoom in, zoom out" },
  { keys: "G", action: "Snap on / off" },
  { keys: "PgUp / PgDn", action: "Edit the floor above / below" },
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
    a: "Lower Rendering Quality in the right panel (Section Cut & Quality). Low turns the effects off. Press Shift+P to see the frame rate and draw calls. Raise the quality again just before you render a picture or video.",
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

const THEME_ICONS: Record<HomeTheme, React.ComponentType<{ className?: string }>> = {
  light: Sun,
  medium: Contrast,
  dark: Moon,
};

const Kbd: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="inline-block shrink-0 border border-[var(--site-border-strong)] bg-[var(--site-surface)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--site-ink)]">
    {children}
  </kbd>
);

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function HowToPage() {
  const settings = useSettingsStore((s) => s.settings);
  const hydrateSettings = useSettingsStore((s) => s.hydrateSettings);
  const saveSettings = useSettingsStore((s) => s.saveSettings);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string>(CHAPTERS[0].sections[0].id);

  useEffect(() => {
    hydrateSettings();
  }, [hydrateSettings]);

  const theme = normalizeHomeTheme(settings.homeTheme);
  const nextTheme = NEXT_SITE_THEME[theme];
  const ThemeIcon = THEME_ICONS[theme];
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

  // Enable smooth anchor scrolling on the document unless reduced motion is preferred.
  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const html = document.documentElement;
    if (!prefersReduced) {
      html.classList.add("scroll-smooth");
    }
    return () => {
      html.classList.remove("scroll-smooth");
    };
  }, []);

  // Highlight the section being read in the contents panel.
  useEffect(() => {
    const ids = [...CHAPTERS.flatMap((c) => c.sections.map((s) => s.id)), "shortcuts", "troubleshooting"];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { root: null, rootMargin: "-80px 0px -60% 0px" }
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
      className={`block border-l-2 px-3 py-1.5 text-[12.5px] leading-snug transition-colors ${
        sub ? "pl-4" : "font-semibold"
      } ${
        activeId === id
          ? "border-[var(--site-accent)] bg-[var(--site-surface)] text-[var(--site-ink)] font-medium"
          : "border-transparent text-[var(--site-muted)] hover:border-[var(--site-border-strong)] hover:text-[var(--site-ink)]"
      }`}
    >
      {label}
    </a>
  );

  const handleJumpChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    if (!id) return;
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div
      id="howto-scroll"
      data-site-theme={theme}
      style={getSiteThemeStyle(accent, theme)}
      className="min-h-dvh w-full overflow-x-clip bg-[var(--site-bg)] text-[var(--site-ink)] transition-colors duration-200"
    >
      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-[var(--site-border)] bg-[var(--site-header)] backdrop-blur-md transition-colors duration-200">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link href="/" className="flex shrink-0 items-center gap-2">
              {settings.logoDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={settings.logoDataUrl}
                  alt={settings.brandName}
                  className="h-7 w-7 border border-[var(--site-border-strong)] object-cover"
                />
              ) : (
                <div
                  className="flex h-7 w-7 items-center justify-center"
                  style={{
                    backgroundColor: "var(--site-accent)",
                    color: "var(--site-accent-ink)",
                  }}
                >
                  <Building2 className="h-4 w-4 stroke-[2.4]" />
                </div>
              )}
              <span className="hidden font-display text-sm font-bold text-[var(--site-ink)] sm:inline">
                {settings.brandName || "BuildReal"}{" "}
                <span style={{ color: "var(--site-accent-text)" }}>{settings.brandAccentText}</span>
              </span>
            </Link>
            <span className="hidden h-4 w-px bg-[var(--site-border-strong)] sm:block" aria-hidden="true" />
            <span className="truncate font-mono text-[11px] uppercase tracking-wider text-[var(--site-muted)]">
              How-To Guide
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void saveSettings({ homeTheme: nextTheme })}
              title={`Palette: ${SITE_THEME_META[theme].shortLabel} (click for ${SITE_THEME_META[nextTheme].shortLabel})`}
              aria-label={`Palette: ${SITE_THEME_META[theme].shortLabel}. Switch to ${SITE_THEME_META[nextTheme].shortLabel}`}
              className="inline-flex h-8 items-center gap-1.5 border border-[var(--site-border)] bg-[var(--site-surface)] px-2.5 font-mono text-[11px] font-medium text-[var(--site-body)] transition-colors hover:border-[var(--site-border-strong)] hover:text-[var(--site-ink)] cursor-pointer"
            >
              <ThemeIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{SITE_THEME_META[theme].shortLabel}</span>
            </button>
            <Link
              href="/"
              className="hidden h-8 items-center gap-1.5 px-2.5 text-xs font-medium text-[var(--site-body)] transition-colors hover:text-[var(--site-ink)] md:inline-flex"
            >
              <Home className="h-3.5 w-3.5" />
              Home
            </Link>
            <Link
              href="/settings"
              className="hidden h-8 items-center gap-1.5 border border-[var(--site-border)] bg-[var(--site-surface)] px-2.5 text-xs font-medium text-[var(--site-body)] transition-colors hover:border-[var(--site-border-strong)] hover:text-[var(--site-ink)] sm:inline-flex"
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </Link>
            <Link
              href="/studio"
              className="inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: "var(--site-accent)",
                color: "var(--site-accent-ink)",
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Studio
            </Link>
          </div>
        </div>

        {/* Mobile Chapter Jump Selector */}
        <div className="border-t border-[var(--site-border)] bg-[var(--site-surface)] px-5 py-2 lg:hidden">
          <label className="flex items-center gap-2 text-xs">
            <span className="shrink-0 font-mono text-[10.5px] uppercase tracking-wider text-[var(--site-muted)]">
              Jump to
            </span>
            <select
              aria-label="Jump to guide chapter"
              value={activeId}
              onChange={handleJumpChange}
              className="h-9 min-w-0 flex-1 border border-[var(--site-input-border)] bg-[var(--site-input-bg)] px-2.5 text-xs text-[var(--site-input-ink)] outline-none focus:border-[var(--site-accent)]"
            >
              {CHAPTERS.map((c, ci) => (
                <optgroup key={c.id} label={`${ci + 1}. ${c.title}`}>
                  {c.sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {numbers.get(s.id)} {s.title}
                    </option>
                  ))}
                </optgroup>
              ))}
              <optgroup label="Reference">
                <option value="shortcuts">Keyboard shortcuts</option>
                <option value="troubleshooting">Troubleshooting &amp; FAQ</option>
              </optgroup>
            </select>
          </label>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl gap-12 px-5 py-10">
        {/* Contents Rail */}
        <aside className="hidden w-60 shrink-0 lg:block">
          <nav
            className="sticky top-20 max-h-[calc(100vh-6rem)] space-y-5 overflow-y-auto pb-8"
            aria-label="Guide contents"
          >
            {CHAPTERS.map((c, ci) => (
              <div key={c.id} className="space-y-0.5">
                <div className="px-3 pb-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--site-muted)]">
                  0{ci + 1} · {c.title}
                </div>
                {c.sections.map((s) => navLink(s.id, `${numbers.get(s.id)} ${s.title}`, true))}
              </div>
            ))}
            <div className="space-y-0.5">
              <div className="px-3 pb-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--site-muted)]">
                Reference
              </div>
              {navLink("shortcuts", "Keyboard shortcuts", true)}
              {navLink("troubleshooting", "Troubleshooting & FAQ", true)}
            </div>
          </nav>
        </aside>

        <main className="min-w-0 max-w-3xl flex-1 space-y-14">
          {/* Editorial Intro + Search */}
          <section className="space-y-5 border-b border-[var(--site-border-strong)] pb-10">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--site-accent-text)]">
              <BookOpen className="h-3.5 w-3.5" />
              User Manual
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--site-ink)] sm:text-4xl">
              How to use BuildReal 3D
            </h1>
            <p className="text-[15.5px] leading-7 text-[var(--site-body)]">
              This guide follows the sequence of a real project: configure studio details once,
              create or import a floor plan, model in 3D, check cost and Vastu, then export drawings
              and reels. New here? Start with{" "}
              <a
                href="#quick-start"
                className="font-medium underline underline-offset-4 transition-opacity hover:opacity-80"
                style={{ color: "var(--site-accent-text)" }}
              >
                Your first house in five minutes
              </a>
              .
            </p>
            <p className="border-l-2 border-[var(--site-accent)] pl-3 text-[13.5px] leading-6 text-[var(--site-body)]">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--site-accent-text)]">
                New in v2.4
              </span>{" "}
              Switch floors inside the 2D editor and trace over the floor below (<a href="#draw-plan" className="font-medium underline underline-offset-4 transition-opacity hover:opacity-80" style={{ color: "var(--site-accent-text)" }}>Drawing a plan</a>).
              Glowing lights at night, sharper shadows and colour looks (<a href="#lighting" className="font-medium underline underline-offset-4 transition-opacity hover:opacity-80" style={{ color: "var(--site-accent-text)" }}>Lighting</a>).
              Camera motion blur in videos and a Shift+P performance panel.
            </p>
            <label className="relative block max-w-md pt-1">
              <span className="sr-only">Search the guide</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 mt-0.5 h-4 w-4 -translate-y-1/2 text-[var(--site-muted)]" />
              <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search the guide (e.g. scale, DXF, reel)"
                className="h-10 w-full border border-[var(--site-input-border)] bg-[var(--site-input-bg)] pl-9 pr-9 text-sm text-[var(--site-input-ink)] outline-none placeholder:text-[var(--site-input-placeholder)] focus:border-[var(--site-accent)]"
              />
              {searching && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 mt-0.5 -translate-y-1/2 p-1 text-[var(--site-muted)] hover:text-[var(--site-ink)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </label>
            {!searching && (
              <div className="grid gap-x-6 gap-y-2 border-t border-[var(--site-border)] pt-5 sm:grid-cols-2 lg:grid-cols-3">
                {CHAPTERS.map((c, ci) => (
                  <a
                    key={c.id}
                    href={`#${c.sections[0].id}`}
                    className="group flex items-baseline gap-2 py-1 text-sm text-[var(--site-body)] transition-colors hover:text-[var(--site-ink)]"
                  >
                    <span className="font-mono text-[11px] font-semibold text-[var(--site-accent-text)]">
                      0{ci + 1}
                    </span>
                    <span className="group-hover:underline underline-offset-4">{c.title}</span>
                  </a>
                ))}
              </div>
            )}
          </section>

          {nothingFound && (
            <p className="border-l-2 border-[var(--site-accent)] bg-[var(--site-surface)] px-4 py-4 text-sm text-[var(--site-body)]">
              Nothing matches “{query}”. Try a shorter word such as “wall”, “export”, or “north”.
            </p>
          )}

          {/* Chapters */}
          {visibleChapters.map((c) => {
            const chapterNo = CHAPTERS.findIndex((x) => x.id === c.id) + 1;
            return (
              <section key={c.id} id={c.id} className="space-y-8 scroll-mt-24">
                <header className="border-b border-[var(--site-border-strong)] pb-3">
                  <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--site-accent-text)]">
                    Chapter 0{chapterNo}
                  </div>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[var(--site-ink)]">
                    {c.title}
                  </h2>
                  <p className="mt-1 text-[15px] text-[var(--site-muted)]">{c.description}</p>
                </header>

                <div className="space-y-10">
                  {c.sections.map((s, sIdx) => {
                    const Icon = s.icon;
                    return (
                      <article
                        key={s.id}
                        id={s.id}
                        className={`scroll-mt-24 space-y-4 ${
                          sIdx > 0 ? "border-t border-[var(--site-border)] pt-8" : ""
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <Icon className="mt-1 h-4.5 w-4.5 shrink-0 text-[var(--site-accent-text)]" />
                          <div>
                            <div className="font-mono text-[11px] font-medium text-[var(--site-muted)]">
                              {numbers.get(s.id)}
                            </div>
                            <h3 className="font-display text-lg font-semibold text-[var(--site-ink)]">
                              {s.title}
                            </h3>
                          </div>
                        </div>

                        <p className="text-[15px] leading-7 text-[var(--site-body)]">{s.summary}</p>

                        <ol className="space-y-2.5 pl-1">
                          {s.steps.map((st, idx) => (
                            <li
                              key={idx}
                              className="flex items-baseline gap-3 text-[15px] leading-7 text-[var(--site-body)]"
                            >
                              <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[var(--site-accent-text)]">
                                {idx + 1}.
                              </span>
                              <span>{st}</span>
                            </li>
                          ))}
                        </ol>

                        {(s.tips?.length || s.note) && (
                          <div className="space-y-2.5 pt-2">
                            {s.tips?.map((t, i) => (
                              <div
                                key={i}
                                className="border-l-2 border-[var(--site-accent)] bg-[var(--site-surface)] px-4 py-2.5 text-[13.5px] leading-relaxed text-[var(--site-body)]"
                              >
                                <strong className="font-mono text-[11px] uppercase tracking-wider text-[var(--site-accent-text)]">
                                  Tip ·{" "}
                                </strong>
                                {t}
                              </div>
                            ))}
                            {s.note && (
                              <div className="border-l-2 border-[var(--site-border-strong)] bg-[var(--site-surface)] px-4 py-2.5 text-[13.5px] leading-relaxed text-[var(--site-body)]">
                                <strong className="font-mono text-[11px] uppercase tracking-wider text-[var(--site-ink)]">
                                  Note ·{" "}
                                </strong>
                                {s.note}
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Shortcuts Reference Tables */}
          {visibleShortcuts.view.length + visibleShortcuts.editor.length > 0 && (
            <section id="shortcuts" className="scroll-mt-24 space-y-6">
              <header className="border-b border-[var(--site-border-strong)] pb-3">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--site-accent-text)]">
                  Reference
                </div>
                <h2 className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-[var(--site-ink)]">
                  <Keyboard className="h-5 w-5 text-[var(--site-accent-text)]" />
                  Keyboard shortcuts
                </h2>
              </header>

              <div className="space-y-8">
                {[
                  { title: "3D Studio", list: visibleShortcuts.view },
                  { title: "2D Floor Plan Editor", list: visibleShortcuts.editor },
                ]
                  .filter((g) => g.list.length > 0)
                  .map((g) => (
                    <div key={g.title} className="space-y-2">
                      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--site-muted)]">
                        {g.title}
                      </h3>
                      <div className="overflow-x-auto border-t border-[var(--site-border-strong)]">
                        <table className="w-full text-left text-sm">
                          <tbody className="divide-y divide-[var(--site-border)]">
                            {g.list.map((sc) => (
                              <tr key={sc.keys}>
                                <td className="py-2.5 pr-4 text-[var(--site-body)]">
                                  {sc.action}
                                </td>
                                <td className="py-2.5 text-right whitespace-nowrap">
                                  <Kbd>{sc.keys}</Kbd>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {/* Troubleshooting & FAQ */}
          {visibleFaqs.length > 0 && (
            <section id="troubleshooting" className="scroll-mt-24 space-y-5">
              <header className="border-b border-[var(--site-border-strong)] pb-3">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--site-accent-text)]">
                  Reference
                </div>
                <h2 className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-[var(--site-ink)]">
                  <LifeBuoy className="h-5 w-5 text-[var(--site-accent-text)]" />
                  Troubleshooting &amp; FAQ
                </h2>
              </header>

              <div className="divide-y divide-[var(--site-border)] border-y border-[var(--site-border-strong)]">
                {visibleFaqs.map((faq) => {
                  const isOpen = searching || openFaq === faq.i;
                  return (
                    <div key={faq.i}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaq(openFaq === faq.i ? null : faq.i)}
                        className="flex min-h-[48px] w-full items-center justify-between gap-4 py-3 text-left text-[15px] font-medium text-[var(--site-ink)] transition-colors hover:text-[var(--site-accent-text)] cursor-pointer"
                      >
                        <span>{faq.q}</span>
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4 shrink-0 text-[var(--site-accent-text)]" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-[var(--site-muted)]" />
                        )}
                      </button>
                      {isOpen && (
                        <div className="pb-4 pr-8 text-[14.5px] leading-7 text-[var(--site-body)]">
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Footer */}
          <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--site-border-strong)] pt-6 text-xs text-[var(--site-muted)]">
            <div>
              <strong className="text-[var(--site-ink)]">
                {settings.firmName || `${settings.brandName} ${settings.brandAccentText}`}
              </strong>{" "}
              · Designed by {settings.designerName || "Principal Architect"}
            </div>
            <div className="flex items-center gap-4">
              <Link
                href="/studio?welcome=1"
                className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--site-ink)]"
              >
                <Presentation className="h-3.5 w-3.5" />
                Welcome Tour
              </Link>
              <Link
                href="/studio"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--site-accent)",
                  color: "var(--site-accent-ink)",
                }}
              >
                Open 3D Studio
              </Link>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
