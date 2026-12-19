# Changelog

All notable changes to **BuildReal 3D** are documented in this file. Dates use ISO 8601 (`YYYY-MM-DD`) and reflect verified local Git history or working-tree updates.

## [Unreleased]

### Added
- `docs/PROJECT_OVERVIEW.md` with verified repository metadata, stack, entry points, and Git date rules.
- `docs/ARCHITECTURE.md` documenting the deterministic vs. AI boundary, storage topology, and WebGL safety rules.
- `docs/SYSTEM_FLOWS.md` documenting runtime flows (2D plan import, Studio Agents, persistence fallback, and exports/analysis).
- `docs/TEST_STRATEGY.md` with structured test case matrix and verification commands.
- `tests/storage.test.ts` covering serverless read-only storage detection, AI settings write locks, timeout bounds, and API key redaction.
- `CHANGELOG.md` for release and change traceability.

### Changed
- `src/lib/materialManager.ts`, `src/components/three/EnvironmentManager.tsx`, `src/components/three/WallGenerator.tsx`, and `src/components/three/OpeningGenerators.tsx`: upgraded natural sunlit earth/grass terrain, brick masonry texture, canopy trees, neighboring context residences, concrete plinth/tie-beam coping, and 3-riser marble entry steps with flanking planters.

### Fixed
- `src/app/settings/page.tsx`: synced `brandSettingsSchema` with `BrandSettings` (`agents*` and display fields) to resolve a TypeScript resolver mismatch.

---

## [1.0.0] - 2026-12-19

### Added
- `4b60b67` (2026-12-11): Initialized BuildReal 3D Next.js 15 + Three.js 2D-to-3D floor plan visualization studio.
- `78152b0` (2026-12-11): Added 3D building design studio with export (GLB/GLTF/OBJ/PNG) and BOQ/Vastu analysis tools.
- `483cec1` (2026-12-11): Added `/settings` page for studio branding, designer profile, page display, and AI engine configuration.
- `83fae26` (2026-12-12): Added client-side WebCodecs MP4 video & reel export capabilities and enhanced 3D controls.
- `83efa11` & `55626fb` (2026-12-12): Added `/how-to` user guide and visual documentation assets in `docs/images/`.
- `f0b04b2` (2026-12-14): Added Vercel deployment readiness (read-only `.data/` fallback, env-based AI config, `maxDuration`, payload caps), React `ErrorBoundary`, dynamic modal code-splitting, `next/font`, toast notifications, and `AUDIT_REPORT.md`.
- `267cc8a` & `6514a40` (2026-12-18): Added Studio Agents modal, offline deterministic agent fallbacks, expanded settings, and home landing page (`/` + `/studio`).
- `ec6aa6f` & `a55a81a` (2026-12-19): Added AI-powered floor plan parser/fusion improvements and Vercel deployment configuration.
