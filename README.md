# BuildReal 3D

**2D floor plan to realistic 3D house, with construction-ready outputs.** An architectural studio built with Next.js and Three.js that turns 2D plans (scans, PDFs, CAD, or drawings made in the app) into furnished multi-floor 3D houses. From the same model it produces a cost estimate in ₹, a Vastu check, a drawing set, CAD files, renders and short videos for Reels.

It runs locally on the desktop. AI features use a local model through Ollama, or any OpenAI-compatible API you configure, and everything has a non-AI fallback.

![Horizon Contemporary Villa 3D Render](./outcoimg-plans/horizon-contemporary-villa-render.png)

## Contents
- [What's new](#whats-new)
- [Features](#features)
- [Quick start](#quick-start)
- [Using the app](#using-the-app)
- [AI engine setup](#ai-engine-setup)
- [How the outputs work](#how-the-outputs-work)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Scripts and tests](#scripts-and-tests)
- [Where data is stored](#where-data-is-stored)
- [Project structure](#project-structure)
- [Troubleshooting](#troubleshooting)
- [Tech stack](#tech-stack)

## What's new
**December 2026**

- **2D floor manager & structural tools:** inside the 2D editor's **Floor** menu, create numbered floors (`0..10`) with custom names, **Copy previous floor** (full layout or structure-only walls/columns/stairs), or **Clear current floor & redraw**. Pick any reference floor in the bottom **Underlay** dropdown to trace and snap vertically to its walls, columns, and staircases. Place rectangular/round RCC **Columns (`C`)** with Indian presets (`9"×9"` to `12"×12"`) and Straight, L-shaped, or U-shaped **Staircases (`S`)** with live NBC riser/tread/`2R+T` checks, matching 3D U-shaped stairs, and DXF `S-COLS` export.
- **Real Lat/Lng sun-path & shadow scrubber:** enable **Real Sun Path** under *Lighting & Atmosphere* to compute astronomical sun altitude and azimuth from your site coordinates and project North bearing. Pick `Jun 21`, `Mar 21`, `Dec 21`, `Today`, or any date, scrub time of day, or play an animated sunrise-to-sunset **Sweep**.
- **BOQ spec switcher & 7-stage cash flow:** toggle **Clay Brick / AAC Block / Fly-Ash / Solid Block** masonry and **M20 / M25** concrete right inside *Estimate & Vastu* with live savings comparison against the Clay+M20 baseline. The new **Cash flow** tab breaks budgets, timelines, and material procurement (cement, steel, sand, aggregate, masonry units) across 7 construction stages, exported to CSV and a 3-page branded PDF report (`E-01` BOQ, `E-02` Cash flow, `E-03` Vastu).
- **Guided walkthrough tour:** click **Tour** in the top toolbar and the camera walks itself in through the front door, room to room at eye height, up the stairs and through every floor. Each room is named with its size as you arrive, a mini-map shows where you are, and you can pause, skip rooms, scrub or switch between Relaxed and Quick pace. Video & Reels has a matching **Walkthrough tour** shot. See [Guided tour](#guided-tour).
- **Switch floors in the 2D editor:** a **Floor** menu (and `PgUp`/`PgDn`) moves between floors without closing the editor, **Add a floor on top** creates the next level, and upper floors show a dashed outline of the floor below so walls and stairs line up. If a floor has unsaved changes you can apply them to 3D first, discard them or stay.
- **Rendering effects:** on Medium quality and above, lamps and lit windows glow after dark (bloom), shadows are fitted to the plot and redrawn only when something changes, High and Ultra add soft corner shading (ambient occlusion), and you can pick a colour look (Neutral, Warm evening, Bright brochure, Cool modern) and a lens vignette. Pictures, PDFs and videos use the same look. Videos get optional camera motion blur, and `Shift+P` shows a performance panel. See [Rendering quality](#rendering-quality).
- **Home page & latest updates (`/`):** Dedicated landing hub with a What's new band (the three newest release notes), release highlights, live AI/offline engine status, and direct launches into `/studio`, Studio Agents (`/studio?panel=agents`), 2D Scratch Editor (`/studio?mode=scratch`), `/how-to`, and `/settings`.
- **Studio Agents (AI + Offline Deterministic):** Four built-in architectural specialists (**Design Copilot**, **Interior & Facade Styler** with 5 instant themes, **Vastu & Audit**, and **BOQ Advisor**) powered by local Ollama or any OpenAI-compatible text model, with complete non-AI deterministic fallbacks and `Ctrl+Z` undo.
- **Video & Reels:** export drone-orbit, day-to-night and walkthrough-tour MP4s for Instagram Reels, YouTube Shorts, WhatsApp Status or client meetings, with your title, brand label and contact end card. See [Video](#video).
- **A tidier top toolbar:** four zones. Project on the left (logo → Home, project menu, save, undo, redo); **Explore** in the centre (floors, 2D Plan, Walk, Tour, and a **View** menu for section cut and orthographic view); **Tools** (Studio Agents, Estimate & Vastu, Site & location), **Export** (drawings and files, Video & Reels) and **Render** on the right; then panels, help and settings. It fits on one line from wide monitors down to phones. `Ctrl+S` saves.
- **A new in-app guide:** five chapters in project order, with search, a contents panel and a full shortcut list.
- **App icon:** favicon and home-screen icon in the BuildReal colours.

![2D editor on the first floor, with the Floor menu and the ground floor traced underneath](./docs/images/editor-floors.jpg)

![Video frames from a 15-second Reel: drone orbit with title, day, dusk, night and the end card](./docs/images/video-reel-frames.jpg)

## Features

![The 3D studio with the new top toolbar](./docs/images/studio-overview.jpg)

### Studio Agents (AI or 100% Offline)
- **Design Copilot:** generate 1BHK–4BHK ground floor layouts from text briefs (`"Create a 30x40 East-facing 3BHK with car parking and utility"`) or edit materials, roofs, lighting, floors, and upper levels in natural language.
- **Interior & Facade Styler:** apply cohesive palettes across exterior walls, accent cladding, roof styles, room flooring, and lighting—including 5 instant deterministic themes (*Warm Modern Indian*, *Minimalist Contemporary*, *Japandi Calm*, *Chettinad Heritage*, *Coastal Mediterranean*).
- **Vastu & Architecture Audit:** surfaces Vastu score, avoid-zone fixes, windowless habitable room alerts, and North-angle optimization.
- **BOQ Advisor:** summarizes ₹ total, ₹/sq ft, key material quantities, and simulates exact flooring cost savings.

### Plans in
- **Import** `.jpg`, `.png`, `.webp`, `.pdf` (page 1, rendered with pdf.js), `.svg` and `.dxf`, or load the built-in sample plans.
- **AI plan reading (optional):** a vision model reads room names, printed sizes, door, window and stair symbols and the north arrow. The built-in parser finds the walls; the two are combined, and printed sizes set the drawing scale. If AI is off or fails, the built-in parser result is used.
- **2D plan editor:** draw walls corner to corner (type `12'6` + Enter for exact lengths), drag out rooms, place doors, windows, rectangular/round RCC **Columns (`C`)**, and Straight/L/U **Staircases (`S`)** with NBC ergonomics checks. Snap to corners, midpoints, 45°/90°, grid, and any underlay floor's walls/columns; undo everything; zoom and pan in feet-inches or metres. Create numbered floors (`0..10`), copy previous floors (full or structure-only), or clear and redraw any level from the **Floor** menu (`PgUp`/`PgDn`).

### 3D
- Multi-floor stacking, isolated and exploded views, roof styles, railings and Straight/L/U staircases.
- Facade materials and colours, auto-furnishing, site and landscaping, vehicles in parking bays.
- Day, evening, dusk and night lighting plus **Real Lat/Lng sun-path** shadow scrubbing & animated Sweep playback, camera presets, section cut, measuring and first-person walkthrough.
- Effects pipeline on Medium and above: bloom on lamps, warm window glow at night, fitted shadows, ambient occlusion on High/Ultra, colour looks and vignette.

### Analysis
- **Cost estimate (BOQ) in ₹ & 7-stage cash flow:** quantities measured from the drawing (brickwork/blocks net of openings, plaster, flooring by finish, slabs, doors, windows, placed columns) with live **Clay Brick / AAC Block / Fly-Ash / Solid Block** and **M20 / M25** spec switching and editable Chennai 2026 rate cards. Shows cost per sq ft, live savings vs. Clay+M20 baseline, total and stage-wise procurement (cement, steel, sand, aggregate, masonry units), and exports CSV plus a 3-page PDF (`E-01`..`E-03`).
- **Vastu check:** every room placed in its compass zone (8 directions + Brahmasthan) using the project's North, with a score, per-room advice and a zone overlay in the 2D editor. The rules are plain data you can edit.

### Outputs
- **Renders:** branded high-resolution PNG and a one-page presentation PDF, both with a floor-plan miniature and north arrow (switchable).
- **Drawing set (PDF, A3):** one plan sheet per floor, four elevations generated from the model, a door and window schedule and an area statement (carpet and built-up), with a title strip on every sheet.
- **DXF for AutoCAD:** floor plans in millimetres on standard layers (`A-WALL`, `A-DOOR`, `A-GLAZ`, `S-COLS` for RCC columns, `A-FLOR-STRS` with staircase flights and treads, room labels, dimensions).
- **Guided tour:** an automatic eye-height walk through every room and floor, with room names, sizes and a mini-map.
- **Video & Reels (MP4):** drone orbit, day-to-night and walkthrough-tour shots in Reel 9:16, 16:9, 1:1 or 4:5; 15, 30 or 60 seconds; Draft, 1080p or 4K; with a title, brand label and an end card with your contact details.
- **3D models:** `.glb`, `.gltf` and `.obj`, for the whole building or one floor.
- **Branding:** your logo, firm, designer and contact details from Settings appear on all of the above.

## Quick start

### Prerequisites
- Node.js 22.13+ recommended (pdf.js asks for it; Node 20 works with an install warning) and npm.
- For video export: the desktop app, Chrome or Edge (they include an H.264 video encoder).
- Optional, for AI plan reading & Studio Agents: [Ollama](https://ollama.com) with a vision model (`ollama pull qwen2.5vl:7b`) and text model (`ollama pull qwen2.5:14b`).

### Install and run
```bash
npm install          # also copies the pdf.js worker into public/
npm run dev
```
Open http://127.0.0.1:3000 for the **Home** page (latest updates & quick launches) or http://127.0.0.1:3000/studio for the **3D Studio** directly. The dev and production servers listen on 127.0.0.1 only, so other machines on the network can't reach the app.

### Your first house
1. Click **Open 3D Studio** from Home (`/`), load a sample from the **Upload** tab, drop in your own JPG, PDF, SVG or DXF, or generate a layout from text in **Agents → Design Copilot**.
2. Fix anything in the **2D Plan** editor and click **Apply to 3D**.
3. Open **Agents** to style themes/audit or **Estimate & Vastu** for the full BOQ and Vastu check.
4. Use **Render**, **Export** (drawing set, DXF, PDFs, 3D models) or **Video**.

Set your logo and contact details in **Settings** first so they appear on every output.

## Using the app

### The top toolbar
![Top toolbar: project, save, undo and redo on the left; floors menu and view tools in the centre; Estimate & Vastu, Export, Video and Render on the right](./docs/images/top-toolbar.png)

| Group | What's in it |
| --- | --- |
| Project (left) | Click the brand logo to return Home (`/`), click the project name to rename, open projects, save or clear to an empty plot; then save, undo and redo icons |
| Explore (centre) | The floors menu (one floor, All floors, Exploded), 2D Plan, Walk, Tour, and **View** (section cut, orthographic view). Below 1024 px wide, 2D Plan, Walk and Tour move into the View menu |
| Tools (right) | Studio Agents, Estimate & Vastu, Site & location (on phones these are in the View menu) |
| Share (right) | **Export** menu (drawings, PDF and 3D files; Video & Reels; Render PNG) and the **Render** button |
| Help and settings | Help (?) opens Home, this guide or the welcome tour; the gear opens Settings |

The floors menu keeps the bar the same width however many floors a project has:

![Floors menu open, with Ground Floor, First Floor, All floors and Exploded](./docs/images/floors-menu.png)

### The in-app guide
The full user guide is built into the app at **Help (?) → How-to guide** (`/how-to`), with search and a keyboard reference. It follows the order of a project:

| Chapter | Covers |
| --- | --- |
| 1. Getting started | First house in five minutes, a tour of the screen, brand settings, AI engine, saving projects |
| 2. Create the plan | 2D editor, importing with AI, setting scale and North |
| 3. Build the 3D house | Floors and structure, materials and furniture, site and vehicles, lighting, viewing and walkthrough |
| 4. Check cost and Vastu | Cost estimate (BOQ), Vastu check |
| 5. Share with clients | Renders, drawing set and DXF, video and Reels, 3D models |
| Reference | Keyboard shortcuts, troubleshooting and FAQ |

![The in-app How-to guide with chapters, contents panel and search](./docs/images/how-to-guide.jpg)

## AI engine setup
Open **Settings → AI engine**:
- **Local Ollama:** URL `http://127.0.0.1:11434` (this computer only), a vision model for plan reading (`qwen2.5vl:7b`), and a text model for Studio Agents (`qwen2.5:14b`).
- **External API:** any OpenAI-compatible endpoint (a cloud provider, a client's on-prem server, LM Studio, vLLM, or Ollama on another machine via `http://HOST:11434/v1`), its API key and vision/text model names. Optionally fall back to local Ollama when it fails.
- Click **Test saved connection**. The API key is stored only on the server (see [Where data is stored](#where-data-is-stored)) and is never sent back to the browser. Both plan import and Studio Agents fall back cleanly to deterministic non-AI engines whenever AI is off or unreachable.

On a laptop without a graphics card, raise the timeout: a vision model can take 1–3 minutes per plan. Check each model's licence before commercial use.

## How the outputs work

### Cost estimate & cash flow
- **Measured** lines come straight from the drawing. **Allowance** lines (foundations, columns and beams, electrical, tanks) use standard ratios on built-up area because a plan can't show them.
- Switch between **Clay Brick**, **AAC Block**, **Fly-Ash Brick**, and **Solid Block** masonry and **M20 / M25** RCC mixes in the top bar; costs, plaster mortar, labour, and procurement units update live with a savings delta against Clay Brick + M20.
- The **Cash flow** tab allocates total budget (including overhead and contingency) and procurement quantities across 7 sequential construction stages, reconciled exactly to the BOQ total.
- Edit the main rates in the window's rate card (saved in the browser). All rates and consumption figures are in `src/lib/analysis/estimate.ts`.
- Export CSV (including stage-wise cash flow) or the 3-page branded PDF report (`E-01` BOQ, `E-02` Cash flow & procurement, `E-03` Vastu).
- It's an indicative estimate, not a quotation. It excludes land, approvals, GST and interiors.

### Real sun path
- Uses NOAA/Spencer astronomical solar equations (`src/lib/analysis/sunPath.ts`) driven by the site's `lat`/`lng` (defaults to Chennai when unset), date, local time, and project `northAngleDeg`.
- Season presets (`Jun 21`, `Mar 21`, `Dec 21`, `Today`), date picker, time scrubber, and animated **Sweep** playback sync directly with 3D directional sunlight and shadows.

### Vastu
- Set North in the Estimate & Vastu window or in the 2D editor (0° = the top of the plan faces North). AI import sets it when the drawing has a north arrow.
- Each floor is split into a 3 × 3 grid; the centre ninth is the Brahmasthan. The main entrance is judged by the direction it faces.
- Guidelines differ between practitioners. The rule table is `RULES` in `src/lib/analysis/vastu.ts`. Results are advisory.

### Guided tour
Click **Tour** in the top toolbar (or **Guided Tour** in the view menu on narrow screens). The tour is planned from your floor plan:

- It starts outside, comes in through the main door and stops in the living room first, then visits the dining area, kitchen, bedrooms and balconies, nearest first.
- It walks through doorways and open-plan gaps only, never through walls, and climbs the staircase to the next floor.
- In each room it pauses and looks around. The room's name and size (ft and m²) show at the top, and a mini-map at the bottom left shows the route and where you are.
- Controls: play/pause (`Space`), previous/next room (`←` `→`), the scrub bar, **Relaxed** or **Quick** pace, and **Exit** (`Esc`). Your previous view comes back when you exit.
- A room with no doorway into the rest of the house can't be reached; the tour lists it below the controls. Add a door in the 2D editor to include it.

To share it, use **Video → Walkthrough tour**: the tour is shortened to fit the video length.

### Video
Open **Export → Video & Reels** in the top toolbar, pick the format, length, shots and quality, and click **Render**.

![Video & Reels window: format, shots, length, quality, titles and branding](./docs/images/video-export-window.jpg)

- **Shots:** the drone orbit makes one full turn from above, starting from the current 3D view; day to night pushes in slowly while the lighting blends from day to night and the lights come on. Camera distance and lens are worked out from the building's size and the video's shape, so the house fills a tall Reel as well as a wide frame.
- **Rendering:** every frame is rendered off screen at the full video size and encoded with the browser's built-in H.264 encoder (WebCodecs) into an MP4 (`mp4-muxer`). Because frames don't depend on real time, videos are smooth on any PC; slower machines just take longer (about 1–3 minutes for a 15 s 1080p reel on a normal laptop).
- **Motion blur:** with **Camera motion blur** on, each drone-orbit frame averages five sub-frames across half the frame time (a 180° shutter), like a real camera. It takes longer to render; turn it off for quick drafts.
- **Overlays:** the title, brand label and end card are drawn on each frame from the Settings details.
- The project and its undo history are not changed by rendering. Code: `src/lib/video/` and `src/components/dashboard/VideoExportModal.tsx`.

The day-to-night shot blends the sky, sun and lights smoothly over the clip:

![Day, evening, dusk and night frames from a 16:9 day-to-night clip](./docs/images/video-day-to-night.jpg)

### Rendering quality
Choose the tier under **Section Cut & Quality** in the right panel.

| Tier | Shadows | Effects |
| --- | --- | --- |
| Low | Off | None (fastest, for slow laptops) |
| Medium | 1024 px | Bloom, colour look, vignette |
| High | 2048 px | + ambient occlusion (half resolution) |
| Ultra | 4096 px | + full-resolution ambient occlusion, 8× MSAA |

- **Shadows** are fitted to a sphere around the house and garden, so their detail goes to the building instead of empty ground, and they are redrawn only when the project, view or lighting changes (plus a slow refresh for anything that loads late). Orbiting the camera costs no shadow work.
- **Bloom** is faint in daylight and strong at night, so lamps, car lights and lit windows glow after dark.
- **Colour looks** are applied after the same filmic (ACES) tone curve as before, so Neutral matches the Low tier's brightness.
- Exports and videos render through the same pipeline (`src/lib/render/frameRenderer.ts`), so they match the viewport. Code: `src/components/three/PostFX.tsx`, `RenderHelpers.tsx`, `LightingManager.tsx`.
- Press `Shift+P` for frame rate, draw calls and triangles.

## Keyboard shortcuts

**3D studio**

| Keys | Action |
| --- | --- |
| Left-drag / right-drag / scroll | Orbit / pan / zoom |
| `W` `A` `S` `D` or arrows (+`Shift`) | Walk (faster) in Walk mode |
| `Ctrl+Z` / `Ctrl+Y` | Undo / redo |
| `Ctrl+S` | Save the project |
| `Shift+P` | Show or hide the performance panel |
| `Space` / `←` `→` / `Esc` | Guided tour: play or pause / previous or next room / exit |

**2D editor**

| Keys | Action |
| --- | --- |
| `V` `H` `W` `R` `D` `N` `C` `S` `M` `E` | Select, Pan, Wall, Room, Door, Window, Column, Staircase, Measure & scale, Eraser |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / redo |
| Type a length, then `Enter` | Exact wall length while drawing (`12'6`, `3.6m`) |
| `Shift` | Straight (0°/90°) lines |
| `Esc` / double-click | Finish the wall chain, cancel, deselect |
| `Del` | Delete the selection |
| Arrows (+`Shift`) | Nudge the selection |
| `Alt` + drag a corner | Move one wall end only |
| `Space` + drag, wheel | Pan, zoom |
| `F`, `+`, `-` | Fit, zoom in, zoom out |
| `G` | Snap on/off |
| `PgUp` / `PgDn` | Edit the floor above / below |
| `?` | Shortcut sheet |

## Scripts and tests
| Command | Description |
| --- | --- |
| `npm run dev` | Development server (Turbopack), 127.0.0.1 |
| `npm run build` / `npm run start` | Production build and server, 127.0.0.1 |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run test:fusion` | AI-plan fusion and scale tests on the sample plans |
| `npm run test:agents` | Studio Agents schema, deterministic floor synthesis, offline agents and routing tests |
| `npm run test:editor` | 2D editor geometry, snapping and render tests |
| `npm run test:estimate` | Cost estimate and Vastu tests |
| `npm run test:video` | Video timeline, sizes, camera framing and day-to-night lighting tests |
| `npm run test:tour` | Guided tour route: enters by a door, never crosses walls, smooth camera, stairs between floors |

## Where data is stored
Everything stays on the computer running the app.

| What | Where |
| --- | --- |
| Saved projects | `.data/projects/` (browser storage if the server can't be reached) |
| AI engine settings and API key | `.data/ai-settings.json` (file mode 0600; git-ignored; the key is never sent to the browser) |
| Brand, designer and page settings | `.data/settings.json`, with a copy in browser storage |
| Estimate rates and video options | Browser storage |

## Project structure
```text
├── AGENTS.md                  # Workspace architectural rules & verification index
├── docs/images/               # README screenshots
├── public/images/             # Home page showcase assets
├── public/sample-plans/       # Built-in SVG sample plans
├── scripts/                   # copy-pdf-worker.mjs (postinstall)
├── tests/                     # fusion, agents, editor, estimate, DXF and video tests (run with tsx)
└── src/
    ├── app/
    │   ├── api/ai/            # agent, parse-plan, settings, status (AI engine)
    │   ├── api/projects/      # project persistence (.data/projects)
    │   ├── api/settings/      # brand and studio settings (.data/settings.json)
    │   ├── how-to/            # in-app user guide
    │   ├── settings/          # brand, designer, page and AI engine settings
    │   ├── studio/            # interactive 3D studio workspace route
    │   ├── page.tsx           # branded Home page & latest updates
    │   └── favicon.ico, icon.svg, apple-icon.png
    ├── components/
    │   ├── analysis/          # Estimate & Vastu window
    │   ├── dashboard/         # toolbars, sidebars, StudioAgentsModal, export, video and import panels
    │   ├── editor/            # 2D plan editor; plan/ = geometry, snapping, renderer, undo
    │   ├── home/              # HomeLanding component
    │   ├── settings/          # AI engine card
    │   └── three/             # 3D viewport, walls, openings, furniture, lighting, camera
    ├── lib/
    │   ├── ai/                # providers, agentContract, agentFallback, applyAgentActions, planSemantics, fusePlan, dimensions
    │   ├── analysis/          # take-off, estimate (BOQ + cash flow), sunPath, Vastu, PDF report
    │   ├── drawings/          # elevations, schedule, DXF, drawing set, PDF writer
    │   ├── video/             # shot camera paths, day-to-night lighting, title/end cards, MP4 renderer, motion blur
    │   ├── render/            # shared frame renderer (effects) and colour looks
    │   ├── floorPlanParser.ts # SVG / DXF / raster parsing
    │   ├── planMiniature.ts   # plan inset for renders
    │   └── exportManager.ts   # 3D, PNG and presentation exports
    ├── store/                 # building, settings, estimate-rate and video-render stores
    └── types/                 # domain models
```

## Troubleshooting
| Problem | Fix |
| --- | --- |
| Imported plan is the wrong size | In the 2D editor press `M`, drag across a wall of known length and type its real length. |
| AI import says the engine is unreachable | Start Ollama (`ollama serve`) or check **Settings → AI engine → Test saved connection**. The built-in parser is used meanwhile. |
| Vastu zones or elevation names look wrong | Set the real North in Estimate & Vastu or the 2D editor. |
| Video export says the browser can't encode video | Use the desktop app, Chrome or Edge; if 4K fails, choose 1080p. |
| End card or renders miss your phone or logo | Fill them in under **Settings** and save. |
| 3D view is slow | Lower **Rendering Quality** in the right panel (Low turns the effects off); press `Shift+P` to check the frame rate. Raise it before rendering. |
| PDF import fails after a fresh clone | Run `npm install` again so the pdf.js worker is copied into `public/`. |
| Stale `next/font/google` error (`[next]/internal/font/google/...`) | Delete the `.next` folder and restart `npm run dev` / `npm run build` (fonts are loaded locally from `src/app/fonts/`). |

## Tech stack
Next.js 15 (App Router), React 19, TypeScript · Three.js, React Three Fiber, drei · Zustand, Zod, React Hook Form · Tailwind CSS v4, Radix UI, Lucide · pdf.js · postprocessing + N8AO (effects) · WebCodecs + mp4-muxer.
