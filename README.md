# BuildReal 3D

**2D floor plan to realistic 3D house, with construction-ready outputs.** An architectural studio built with Next.js and Three.js that turns 2D plans (scans, PDFs, CAD, or drawings made in the app) into furnished multi-floor 3D houses, then produces a cost estimate in ₹, a Vastu check, a drawing set and CAD files from the same model.

Runs locally on the desktop. AI features use a local model through Ollama, or any OpenAI-compatible API you configure, and everything has a non-AI fallback.

![Horizon Contemporary Villa 3D Render](./outcoimg-plans/horizon-contemporary-villa-render.png)

## Features

### Plans in
- **Import** `.jpg`, `.png`, `.webp`, `.pdf` (page 1, rendered with pdf.js), `.svg` and `.dxf`, or load the built-in sample plans.
- **AI plan reading (optional):** a vision model reads room names, printed sizes, door/window/stair symbols and the north arrow. The built-in parser finds the walls; the two are combined, and printed sizes set the drawing scale automatically. If AI is off or fails, the built-in parser result is used.
- **2D plan editor:** draw walls corner to corner (type `12'6` + Enter for exact lengths), drag out rooms, click to place doors and windows, snap to corners, midpoints, 45°/90° and the grid, undo/redo everything, zoom and pan, ft-in or metres. See [Editor shortcuts](#2d-editor-shortcuts).

### 3D
- Multi-floor stacking, isolated and exploded views, roof styles, interior and exterior materials.
- Auto-furnishing, vehicles in parking bays, lighting presets, camera presets and first-person walkthrough.

### Outputs
- **Cost estimate (BOQ) in ₹:** quantities measured from the drawing (brickwork net of openings, plaster, flooring by finish, slabs, doors, windows), priced from an editable rate card with Chennai 2026 defaults. Shows cost per sq ft, a material list (cement bags, steel, sand, aggregate, bricks), CSV and PDF export.
- **Vastu check:** every room placed in its compass zone (8 directions + Brahmasthan) using the project's North, with a score, per-room advice and a zone overlay in the 2D editor. Rules are plain data you can edit.
- **Drawing set (PDF, A3):** one plan sheet per floor, four elevations generated from the model, door and window schedule, and area statement (carpet and built-up), with a title strip on every sheet.
- **DXF for AutoCAD:** floor plans in millimetres on standard layers (`A-WALL`, `A-DOOR`, `A-GLAZ`, `A-AREA-IDEN`, `A-ANNO-DIMS`).
- **Renders:** branded high-resolution PNG and presentation PDF, both with a floor-plan miniature (switchable), plus `.glb`, `.gltf` and `.obj` models.

## Getting started

### Prerequisites
- Node.js 22.13+ recommended (pdf.js asks for it; Node 20 works with an install warning) and npm.
- Optional, for AI plan reading: [Ollama](https://ollama.com) with a vision model, for example `ollama pull qwen2.5vl:7b`.

### Install and run
```bash
npm install          # also copies the pdf.js worker into public/
npm run dev
```
Open http://127.0.0.1:3000. The dev and production servers listen on 127.0.0.1 only, so other machines on the network cannot reach the app.

### AI engine setup
Open **Settings → AI Engine**:
- **Local Ollama:** URL `http://127.0.0.1:11434` (this computer only) and a vision model such as `qwen2.5vl:7b`.
- **External API:** any OpenAI-compatible endpoint (a cloud provider, a client's on-prem server, LM Studio, vLLM, or Ollama on another machine via `http://HOST:11434/v1`), its API key and model name. Optionally fall back to local Ollama when it fails.
- Press **Test saved connection**. The API key is stored only on the server in `.data/ai-settings.json` (git-ignored) and is never sent back to the browser.

Check each model's licence before commercial use.

### Scripts
| Command | Description |
| --- | --- |
| `npm run dev` | Development server (Turbopack), 127.0.0.1 |
| `npm run build` / `npm run start` | Production build and server, 127.0.0.1 |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run test:fusion` | AI-plan fusion and scale tests on the sample plans |
| `npm run test:editor` | 2D editor geometry, snapping and render tests |
| `npm run test:estimate` | Cost estimate and Vastu tests |

## Cost estimate: how it works
- **Measured** lines come straight from the drawing. **Allowance** lines (foundations, columns and beams, electrical, tanks) use standard ratios on built-up area because a plan cannot show them.
- RCC, brickwork and plaster are priced as material consumption × material price + labour, so changing the cement or steel price flows through.
- Edit the main rates in the window's rate card (saved in the browser). All rates and consumption figures are in `src/lib/analysis/estimate.ts`.
- It is an indicative estimate, not a quotation. It excludes land, approvals, GST and interiors.

## Vastu: how it works
- Set North in the Estimate & Vastu window or in the 2D editor (0° = the top of the plan faces North). AI import sets it when the drawing has a north arrow.
- Each floor is split into a 3 × 3 grid; the centre ninth is the Brahmasthan. The main entrance is judged by the direction it faces.
- Guidelines differ between practitioners. The rule table is `RULES` in `src/lib/analysis/vastu.ts`. Results are advisory.

## 2D editor shortcuts
| Keys | Action |
| --- | --- |
| `V` `H` `W` `R` `D` `N` `M` `E` | Select, Pan, Wall, Room, Door, Window, Measure & scale, Eraser |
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
| `?` | Shortcut sheet |

## Project structure
```text
├── public/sample-plans/       # Built-in SVG sample plans
├── scripts/                   # copy-pdf-worker.mjs (postinstall)
├── tests/                     # fusion, editor, estimate and DXF tests (run with tsx)
└── src/
    ├── app/
    │   ├── api/ai/            # parse-plan, settings, status (AI engine)
    │   ├── api/projects/      # project persistence (.data/projects)
    │   ├── how-to/            # in-app guide
    │   └── settings/          # brand and AI engine settings
    ├── components/
    │   ├── analysis/          # Estimate & Vastu window
    │   ├── dashboard/         # toolbars, sidebars, export and import panels
    │   ├── editor/            # 2D plan editor; plan/ = geometry, snapping, renderer, undo
    │   ├── settings/          # AI engine card
    │   └── three/             # 3D viewport, walls, openings, furniture, lighting, camera
    ├── lib/
    │   ├── ai/                # providers, plan semantics, fusion, dimension parsing
    │   ├── analysis/          # take-off, estimate (BOQ), Vastu, PDF report
    │   ├── drawings/          # elevations, schedule, DXF, drawing set, PDF writer
    │   ├── floorPlanParser.ts # SVG / DXF / raster parsing
    │   ├── planMiniature.ts   # plan inset for renders
    │   └── exportManager.ts   # 3D, PNG and presentation exports
    ├── store/                 # building, settings and estimate-rate stores
    └── types/                 # domain models
```

## Tech stack
Next.js 15 (App Router), React 19, TypeScript · Three.js, React Three Fiber, drei · Zustand, Zod, React Hook Form · Tailwind CSS v4, Radix UI, Lucide · pdf.js.
