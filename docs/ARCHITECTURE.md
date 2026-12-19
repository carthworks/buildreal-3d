# Architecture — BuildReal 3D

## 1. System Context & Core Design Principle

BuildReal 3D is a **local-first Next.js 15 (App Router) application** built around a strict separation between **deterministic architectural engineering** and **optional AI semantic assistance**:

- **Deterministic Core (always available offline):** Exact wall geometry, 2D floor plan parsing (`SVG`, `DXF`, raster/PDF), scale fusion, 2D CAD editing, 3D Three.js scene generation, BOQ takeoff & cost estimation, Vastu directional analysis, A3 PDF drawing sets, DXF exports, and client-side MP4 video encoding.
- **Optional AI Layer (degrades gracefully):** Vision/LLM routes extract *meaning* (room labels, printed dimensions, architectural symbols in normalized `0..1` coordinates) or propose structured studio edits. Every AI feature falls back cleanly to deterministic logic when Ollama or an external OpenAI-compatible API is disabled or unreachable.

## 2. Application Layers & Directory Map

```text
src/
├── app/
│   ├── page.tsx                  # Home landing page
│   ├── studio/page.tsx           # 3D architectural studio route
│   ├── settings/page.tsx         # Studio branding, designer, display & AI engine settings
│   ├── how-to/page.tsx           # Built-in user guide
│   └── api/
│       ├── projects/route.ts     # Project CRUD (.data/projects/ or client-only fallback)
│       ├── settings/route.ts     # Brand settings (.data/settings.json or client-only fallback)
│       └── ai/
│           ├── settings/route.ts # Server-only AI config (locked 403 on read-only/Vercel)
│           ├── status/route.ts   # Connection check for saved AI provider
│           ├── ollama/status/    # Legacy status alias
│           ├── parse-plan/       # Vision AI floor-plan semantics extraction (maxDuration = 60)
│           └── agent/route.ts    # Studio Agent assistant endpoint
├── components/
│   ├── BuildRealStudio.tsx       # Studio shell, dynamic code-split modals, ErrorBoundaries, toasts
│   ├── dashboard/                # Toolbars, sidebars, export/project/video/welcome modals
│   ├── editor/                   # Interactive 2D CAD floor-plan editor (lazy-loaded)
│   ├── analysis/                 # BOQ & Vastu analysis modal (lazy-loaded)
│   ├── three/                    # R3F 3D viewport, walls, openings, furniture, lighting, environment
│   └── ui/                       # Reusable primitives, Button, ErrorBoundary, ToastProvider
├── lib/
│   ├── server/storage.ts         # Read-only runtime detection (VERCEL=1, EROFS/EACCES) & .data paths
│   ├── floorPlanParser.ts        # Deterministic SVG, DXF, and raster wall/room parser
│   ├── autoFurnish.ts            # Rule-based room furnishing engine
│   ├── materialManager.ts        # Deterministic cached CanvasTexture PBR generator
│   ├── exportManager.ts          # GLB, GLTF, OBJ, PNG, and branded PDF export orchestration
│   ├── ai/                       # Vision import, plan semantics schema, fusion, agent contract & fallbacks
│   ├── analysis/                 # BOQ quantity takeoff, cost estimate, Vastu, PDF report
│   ├── drawings/                 # A3 drawing sheets, elevations, schedules, DXF & PDF writers
│   └── video/                    # Shot planner, lighting interpolation, WebCodecs MP4 renderer
├── store/                        # Zustand stores (useBuildingStore, useSettingsStore)
├── schemas/                      # Zod form & domain validation schemas
└── types/                        # Core TypeScript domain models (building.ts, ai.ts, settings.ts)
```

## 3. Domain & Geometry Invariants

- **Units:** Internal `BuildingProject` geometry (`src/types/building.ts`) stores `[x, z]` coordinates, `thickness`, and `height` in **meters**. UI forms (`src/schemas/building.ts`) accept **feet and inches** and convert explicitly at boundaries via `src/lib/utils.ts`.
- **Orientation:** `0°` North angle means the top of the 2D plan faces North. Vastu zones (`src/lib/analysis/vastu.ts`) and elevation labels depend on this invariant.
- **Schema Sync:** `AI_ROOM_TYPES` and `PLAN_SEMANTICS_JSON_SCHEMA` in `src/lib/ai/planSemantics.ts` must remain synchronized with `RoomType` in `src/types/building.ts`.

## 4. Storage, Security & Deployment Topology

| Environment | Projects & Brand Settings | AI Configuration | Security Controls |
| --- | --- | --- | --- |
| **Local Node.js** (`npm run dev` / `start`) | Persisted to `.data/projects/*.json` and `.data/settings.json` | Persisted to `.data/ai-settings.json` (mode `0600`, git-ignored); env vars override if set | API keys never returned to client (`toPublic()` exposes only `externalApiKeySet` + last-4 hint); Ollama restricted to loopback hosts in `src/lib/ai/urls.ts` |
| **Vercel Serverless** (`VERCEL=1`) | `src/lib/server/storage.ts` detects read-only runtime; API returns `storage: "client-only"` (HTTP 200) and UI persists in `localStorage` | Managed via Vercel Environment Variables (`AI_ENABLED`, `AI_PROVIDER`, `AI_EXTERNAL_*`) | `POST /api/ai/settings` returns `403`; Zod validation on API writes; `maxDuration = 60` and 4 MB base64 cap on `/api/ai/parse-plan`; HTTP security headers in `next.config.ts` |

## 5. Three.js / WebGL Architecture

- **Procedural Texture Caching:** All architectural materials (`brick`, `plaster`, `stone`, `concrete`, `marble`, `wood`, `grass`, `natural_ground`, `asphalt`, etc.) are deterministically generated and cached via `getArchitecturalTexture()` in `src/lib/materialManager.ts`.
- **Color Space Safety:** Albedo/diffuse maps use `THREE.SRGBColorSpace`; bump and roughness maps remain linear.
- **Bundle & Crash Isolation:** `HouseViewport` and all 6 studio modals are code-split via `next/dynamic(..., { ssr: false })`. `HouseViewport` and `FloorPlanEditorModal` are wrapped in `ErrorBoundary` to prevent WebGL errors from crashing the full UI.

## 6. Key Trade-offs

- **No external database required by default:** Keeps local studio setup zero-config and Vercel demos functional via `localStorage`, at the trade-off of not syncing projects across devices until a cloud store (Vercel KV/Blob or Postgres) is connected.
- **Client-side PDF/DXF/3D/MP4 exports:** Offloads heavy rendering and WebCodecs encoding to the browser, keeping serverless costs near zero while requiring modern browser APIs for MP4 export.
