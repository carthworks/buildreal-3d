# BuildReal 3D — Workspace Rules & Architecture

Always-on context for **BuildReal 3D** (`01-demo`), a local-first architectural studio turning 2D floor plans (scans, PDFs, SVG, DXF, or in-app drawings) into furnished multi-floor 3D houses, BOQ cost estimates, Vastu analyses, A3 drawing sets, DXF exports, and MP4 Reels.

## Tech Stack
- **Framework & UI:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Radix UI, Lucide, React Hook Form.
- **3D & Rendering:** Three.js, `@react-three/fiber`, `@react-three/drei`, WebCodecs + `mp4-muxer`, `pdfjs-dist` (`public/pdf.worker.min.mjs` via `scripts/copy-pdf-worker.mjs`).
- **State & Validation:** Zustand (`src/store/*`), Zod (`zod` and `zod/v4`).

## Domain & Geometry Invariants
- **Units:** Internal building data (`src/types/building.ts`) stores `[x, z]` coordinates, `thickness`, and `height` in **meters** (`WallElement`, `OpeningElement`, rooms). UI forms (`src/schemas/building.ts`) accept **feet and inches** (`wallHeightFt`, `externalWallIn`, `internalWallIn`, `slabThicknessIn`). Always convert explicitly at UI/parser boundaries.
- **Orientation:** `0°` North angle means the top of the 2D plan faces North. Vastu zones (`src/lib/analysis/vastu.ts`) and elevation labels depend on this.

## AI vs. Deterministic Architecture
- **Semantics vs. Geometry:** Vision/LLM routes (`src/app/api/ai/*`, `src/lib/ai/*`) extract **meaning** (room labels, printed dimensions, symbol points in normalized `0..1` image coordinates via `src/lib/ai/planSemantics.ts`). Deterministic modules (`src/lib/floorPlanParser.ts`, `src/lib/ai/fusePlan.ts`, `src/lib/analysis/estimate.ts`, `src/lib/analysis/vastu.ts`, `src/lib/drawings/*`, `src/lib/video/*`) own exact wall geometry, scale fusion, BOQ takeoff, CAD/PDF generation, and video encoding.
- **Non-AI Fallback Required:** Every AI-assisted feature must degrade cleanly to its deterministic fallback when Ollama or an external OpenAI-compatible API is unreachable.
- **Schema Sync:** Keep `AI_ROOM_TYPES` and `PLAN_SEMANTICS_JSON_SCHEMA` in `src/lib/ai/planSemantics.ts` synchronized with `RoomType` in `src/types/building.ts`.

## Security & Local Storage
- `.data/ai-settings.json` holds server-only AI API keys (mode `0600`, git-ignored). Never read, print, commit, hardcode, or return API keys to client components or API responses.
- `.data/projects/` and `.data/settings.json` store local projects and studio branding; avoid destructive changes to `.data/`.

## Three.js / WebGL Guidelines
- Reuse cached procedural textures through `getArchitecturalTexture()` in `src/lib/materialManager.ts`.
- Set `THREE.SRGBColorSpace` on albedo/color maps **only**; keep bump and roughness maps linear.
- Dispose dynamically allocated `BufferGeometry`, `Material`, and non-cached `Texture` instances on unmount, and never allocate objects inside `useFrame`.

## Verification Commands
- **Typecheck & Lint:** `npm run typecheck` (`tsc --noEmit`), `npm run lint` (`next lint`)
- **Domain Tests:** `npm run test:fusion`, `npm run test:agents`, `npm run test:editor`, `npm run test:estimate`, `npm run test:video`
- **Additional Tests:** `npx --yes tsx tests/drawings.test.ts`, `npx --yes tsx tests/dxf.test.ts`

## Workspace Customizations Index
- **Skills (`.agents/skills/`):** `buildreal-domain-testing`, `buildreal-3d-materials`, `fullstack-refactor-and-audit`, `nextjs-performance`, `vibe-ui-delight`
- **Custom Agents (`.agents/agents/`):** `three-perf-auditor`, `ai-schema-guard`, `domain-qa-runner`, `security-auditor`
- **Safety Hook (`.agents/hooks.json`):** `buildreal-safety-guard` (`PreToolUse` guard protecting `.data/ai-settings.json` and `.data/`)
