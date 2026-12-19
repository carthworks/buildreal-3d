# System Flows — BuildReal 3D

All flows below reflect verified implementation paths in `src/`.

---

## Flow 1: 2D Floor Plan Import (Deterministic + Optional Vision AI)

- **Purpose:** Convert an uploaded 2D floor plan into a scaled, furnished 3D `FloorData` model.
- **Trigger:** User uploads `.svg`, `.dxf`, `.png`, `.jpg`/`.jpeg`, `.webp`, or `.pdf` in `LeftSidebar.tsx`.
- **Entry point:** `importFloorPlan()` in `src/lib/ai/visionImport.ts`.
- **Ordered steps:**
  1. If file is `.svg` or `.dxf` (or AI is toggled off), call `parseUploadedFloorPlanFile()` (`src/lib/floorPlanParser.ts`) directly.
  2. For `.pdf`, render page 1 to a data URL using `renderPdfFirstPage()` (`src/lib/pdfRaster.ts` + `public/pdf.worker.min.mjs`).
  3. Run deterministic `parseRasterFloorPlan()` to extract baseline wall/room geometry.
  4. Downscale and compress the image via `downscaleForModel()` (`< 3.2 MB` JPEG) and `POST /api/ai/parse-plan`.
  5. Server validates MIME type and 4 MB limit (`MAX_IMAGE_CHARS`), calls `visionJson()` (`src/lib/ai/client.server.ts`) using saved/env AI config, and validates output with `validatePlanSemantics()`.
  6. Client fuses AI semantics with raster geometry via `fusePlan()` (`src/lib/ai/fusePlan.ts`).
- **Failure & fallback:** Any network error, timeout, disabled AI, or fusion error preserves the deterministic `parseRasterFloorPlan()` result and surfaces `fallbackReason` to the user.
- **Security & validation:** Provider URL and API key are read strictly server-side from `loadAiSettings()`; client requests never supply URLs or keys.
- **Related tests:** `tests/fusion.test.ts` (`npm run test:fusion`).

```mermaid
flowchart TD
    A[User uploads 2D plan] --> B{Vector SVG/DXF or AI off?}
    B -- Yes --> C[parseUploadedFloorPlanFile]
    B -- No --> D[Render PDF or read image]
    D --> E[parseRasterFloorPlan baseline]
    E --> F[downscaleForModel < 3.2 MB]
    F --> G[POST /api/ai/parse-plan]
    G --> H{ok and valid semantics?}
    H -- Yes --> I[fusePlan with baseline]
    H -- No --> J[Keep deterministic baseline + reason]
    I --> K[Load into 3D Studio]
    J --> K
    C --> K
```

---

## Flow 2: Studio Agent Assistant

- **Purpose:** Provide design, styling, Vastu, and BOQ assistance with optional structured building actions.
- **Trigger:** User submits a prompt in the Studio Agents modal.
- **Entry point:** `POST /api/ai/agent` (`src/app/api/ai/agent/route.ts`).
- **Modules involved:** `src/lib/ai/agentContract.ts`, `src/lib/ai/agentFallback.ts`, `src/lib/ai/applyAgentActions.ts`.
- **Failure & fallback:** When AI is disabled or unreachable, deterministic offline handlers in `agentFallback.ts` answer queries and generate safe actions.
- **Related tests:** `tests/agents.test.ts` (`npm run test:agents`).

---

## Flow 3: Project & Settings Persistence (Local & Vercel Read-Only)

- **Purpose:** Save/load `BuildingProject` models, studio branding (`BrandSettings`), and AI engine settings.
- **Entry points:**
  - `/api/projects` (`GET`, `POST`, `DELETE`)
  - `/api/settings` (`GET`, `POST`)
  - `/api/ai/settings` (`GET`, `POST`)
- **Validation & security:**
  - All `POST` endpoints validate payloads with Zod schemas and return sanitized HTTP `400` / `500` errors.
  - Project IDs are stripped to `[a-zA-Z0-9_-]` to prevent path traversal.
  - `GET /api/ai/settings` uses `toPublic()` and never returns `externalApiKey`.
  - When `isAiSettingsReadOnly()` is true (`VERCEL=1` or `AI_SETTINGS_LOCKED=true`), `POST /api/ai/settings` returns `403`.
- **Read-only fallback:** On Vercel (`VERCEL=1`) or `EROFS`/`EACCES`, `/api/projects` and `/api/settings` return `storage: "client-only"` (HTTP 200), and `BuildRealStudio.tsx`, `ProjectsModal`, and `useSettingsStore.ts` persist and hydrate cleanly via `localStorage`.
- **Related tests:** `tests/storage.test.ts`.

```mermaid
flowchart TD
    A[Client Save Request] --> B[POST /api/projects or /api/settings]
    B --> C[Zod schema validation]
    C -- Invalid --> D[Return 400 sanitized error]
    C -- Valid --> E{isReadOnlyRuntime?}
    E -- Yes --> F[Return 200 storage=client-only]
    F --> G[Client saves to localStorage]
    E -- No --> H[Write JSON to .data/]
    H --> I[Return 200 saved=true]
```

---

## Flow 4: Exports, Drawings, Analysis & Video Reels

- **Purpose:** Generate architectural deliverables directly from the active `BuildingProject`.
- **Modules:**
  - **BOQ & Vastu:** `src/lib/analysis/takeoff.ts`, `estimate.ts`, `vastu.ts`, `report.ts` (`tests/estimate.test.ts`).
  - **A3 Drawings & DXF:** `src/lib/drawings/drawingSet.ts`, `elevations.ts`, `schedule.ts`, `dxf.ts`, `pdf.ts` (`tests/drawings.test.ts`, `tests/dxf.test.ts`).
  - **3D & Image Exports:** `src/lib/exportManager.ts` (`.glb`, `.gltf`, `.obj`, high-res `.png`, branded presentation PDF).
  - **MP4 Video Reels:** `src/lib/video/shots.ts`, `lighting.ts`, `cards.ts`, `renderVideo.ts` (`tests/video.test.ts`).
