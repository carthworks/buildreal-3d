export const APP_VERSION = "2.6.0";
export const RELEASE_DATE = "December 2026";

export interface ReleaseUpdate {
  id: string;
  version: string;
  date: string;
  badge: string;
  title: string;
  summary: string;
  highlights: string[];
  ctaLabel: string;
  ctaHref: string;
}

export const RELEASE_UPDATES: ReleaseUpdate[] = [
  {
    id: "2d-floors-struct",
    version: "2.6.0",
    date: "December 2026",
    badge: "New · 2D CAD & Floors",
    title: "Multi-floor manager, RCC columns & staircases in 2D",
    summary:
      "Create numbered floors (0–10), copy previous floors in full or structure-only, clear and redraw any level, and place structural RCC columns and Straight/L/U staircases directly in the 2D editor with DXF export.",
    highlights: [
      "Specify floor numbers (0..10) & names, copy previous floor (full or structure-only), or clear & redraw",
      "Trace and snap to any underlay floor's walls, columns & staircases",
      "Place rectangular/round RCC columns (C) and Straight/L/U staircases (S) with live NBC riser/tread checks & DXF S-COLS export",
    ],
    ctaLabel: "Open the 2D editor",
    ctaHref: "/studio?mode=scratch",
  },
  {
    id: "real-sun-path",
    version: "2.6.0",
    date: "December 2026",
    badge: "New · Solar Study",
    title: "Real Lat/Lng sun-path & shadow scrubber",
    summary:
      "Calculate real astronomical sun altitude and azimuth from your site coordinates and North bearing, then scrub through the day or play an animated shadow sweep.",
    highlights: [
      "Astronomical sun altitude & azimuth computed from site Lat/Lng and project North angle",
      "Solstice/Equinox presets (Jun 21, Mar 21, Dec 21, Today) and date picker",
      "Interactive time-of-day scrubber with animated sunrise-to-sunset Sweep playback",
    ],
    ctaLabel: "Open the studio",
    ctaHref: "/studio",
  },
  {
    id: "boq-specs-cashflow",
    version: "2.6.0",
    date: "December 2026",
    badge: "New · BOQ & Cash Flow",
    title: "Masonry/RCC spec switcher & 7-stage cash flow",
    summary:
      "Compare brick, block, and concrete grade specifications live in the BOQ estimator, then plan contractor payments and material orders across a 7-stage schedule.",
    highlights: [
      "Switch Clay Brick, AAC Block, Fly-Ash, or Solid Block and M20 vs M25 concrete with live savings comparison",
      "7-stage construction timeline, payment milestones, and stage-wise material procurement table",
      "Exported to CSV and a 3-page branded PDF report (E-01 BOQ, E-02 Cash flow, E-03 Vastu)",
    ],
    ctaLabel: "Open Estimate & Vastu",
    ctaHref: "/studio?panel=analysis",
  },
  {
    id: "guided-tour",
    version: "2.5.0",
    date: "December 2026",
    badge: "New · Guided tour",
    title: "A guided walkthrough tour of every house",
    summary:
      "Click Tour and the camera walks itself in through the front door and room to room at eye height, up the stairs and through every floor, while your client just watches. Each room is named with its size, and a mini-map shows where you are.",
    highlights: [
      "Route planned from your floor plan: through doorways, never through walls",
      "Room name and size in ft and m² as you arrive, plus a live mini-map",
      "Play, pause, skip rooms, scrub, and Relaxed or Quick pace",
      "New Walkthrough tour shot in Video & Reels",
    ],
    ctaLabel: "Open the studio",
    ctaHref: "/studio",
  },
  {
    id: "editor-floors",
    version: "2.4.0",
    date: "December 2026",
    badge: "New · 2D Editor",
    title: "Switch floors inside the 2D plan editor",
    summary:
      "Edit every floor without leaving the 2D editor. Pick a floor from the Floor menu or press PgUp / PgDn, add a floor on top, and trace upper floors over a faint outline of the floor below.",
    highlights: [
      "Floor menu with room and wall counts for each floor",
      "PgUp / PgDn to move between floors; zoom and position stay put",
      "Unsaved changes? Apply to 3D and switch, discard, or stay",
      "Dashed outline of the floor below to line up walls and stairs",
    ],
    ctaLabel: "Open the 2D editor",
    ctaHref: "/studio?mode=scratch",
  },
  {
    id: "render-effects",
    version: "2.4.0",
    date: "December 2026",
    badge: "New · Rendering",
    title: "Glowing lights, sharper shadows and colour looks",
    summary:
      "Medium quality and above now render through an effects pipeline: lamps and lit windows glow after dark, shadows are sharper and cheaper, and every picture, PDF and video can carry a colour look.",
    highlights: [
      "Bloom on lamps and warm window glow at night",
      "Shadows fitted to your plot and redrawn only when something changes; soft corner shading on High and Ultra",
      "Colour looks (Neutral, Warm evening, Bright brochure, Cool modern) and a lens vignette",
      "Gradient night sky, camera motion blur in videos, and a Shift+P performance panel",
    ],
    ctaLabel: "Open the studio",
    ctaHref: "/studio",
  },
  {
    id: "studio-agents",
    version: "2.4.0",
    date: "December 2026",
    badge: "New · Studio Agents",
    title: "Studio Agents (AI + 100% Offline Deterministic)",
    summary:
      "Four built-in architectural specialists — Design Copilot, Interior & Facade Styler, Vastu & Audit, and BOQ Advisor — that work seamlessly with local Ollama / OpenAI-compatible models or completely offline.",
    highlights: [
      "Prompt-to-House generator turns plot briefs (e.g. 30x40 East-facing 3BHK) into furnished 3D rooms",
      "5 curated Styler themes with one-click facade, flooring, lighting, and furnishing updates",
      "Deterministic daylight audit flags windowless habitable rooms and simulates ₹ BOQ flooring savings",
      "Every proposed 3D edit is previewed first and fully undoable with Ctrl+Z",
    ],
    ctaLabel: "Launch Studio Agents",
    ctaHref: "/studio?panel=agents",
  },
  {
    id: "home-hub",
    version: "2.4.0",
    date: "December 2026",
    badge: "Navigation",
    title: "Branded Home Page (/) & Smooth Scroll Experience",
    summary:
      "A fast, non-WebGL landing hub at / showcases latest releases, live AI/offline engine status, and deep links into the 3D Studio (/studio), Studio Agents, 2D Scratch Editor, and How-To Guide.",
    highlights: [
      "Dedicated Home hub at / keeps Three.js/WebGL code-split inside /studio",
      "Smooth anchor scrolling and clickable brand lockup in the studio top toolbar",
      "Configurable in Settings → Updates & What's New and Page & Display",
    ],
    ctaLabel: "View Home Page",
    ctaHref: "/",
  },
  {
    id: "video-reels",
    version: "2.3.0",
    date: "December 2026",
    badge: "Video & Reels",
    title: "Video & Reels Exporter (H.264 MP4 up to 4K)",
    summary:
      "Export drone-orbit and day-to-night MP4 clips for Instagram Reels, YouTube Shorts, WhatsApp Status, and client walkthroughs directly in the browser via WebCodecs.",
    highlights: [
      "Supports 9:16, 16:9, 1:1, and 4:5 aspect ratios at Draft, 1080p, or 4K",
      "Automated off-screen rendering with title overlay, brand badge, and contact end card",
    ],
    ctaLabel: "Open 3D Studio",
    ctaHref: "/studio",
  },
  {
    id: "boq-vastu",
    version: "2.2.0",
    date: "December 2026",
    badge: "Analysis",
    title: "BOQ Cost Estimate (₹) & 3×3 Vastu Shastra Check",
    summary:
      "Real-time quantity takeoff from your walls, openings, and finishes paired with editable Chennai 2026 rate cards and compass-zone Vastu scoring.",
    highlights: [
      "Measures brickwork net of openings, plaster, flooring by finish, slabs, doors, and windows",
      "Outputs cement bags, TMT steel kg, sand, aggregate, bricks, CSV, and branded PDF reports",
      "Evaluates all 8 compass directions + Brahmasthan using your site's North orientation",
    ],
    ctaLabel: "Open Estimate & Vastu",
    ctaHref: "/studio?panel=analysis",
  },
  {
    id: "ai-isolation",
    version: "2.1.0",
    date: "December 2026",
    badge: "Privacy & AI",
    title: "Dual Vision + Text AI & Server-Only Key Isolation",
    summary:
      "Run local Ollama vision/text models or connect any OpenAI-compatible API with automatic Ollama backup and strict server-side secret storage.",
    highlights: [
      "Vision model reads room labels, printed dimensions, openings, and north arrows on plan import",
      "Text model powers Studio Agents with Zod-validated JSON schemas and repair retries",
      "API keys stay in .data/ai-settings.json (mode 0600) and are never sent to the browser",
    ],
    ctaLabel: "Configure AI Engine",
    ctaHref: "/settings#ai-engine",
  },
];
