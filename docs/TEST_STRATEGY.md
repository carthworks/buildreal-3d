# Test Strategy & Verification Matrix — BuildReal 3D

## 1. Test Scope & Execution Commands

BuildReal 3D uses lightweight Node.js / `tsx` test suites covering deterministic geometry, AI fusion/fallbacks, 2D editor snapping, BOQ/Vastu estimation, A3 drawings/DXF export, MP4 video shot framing, and serverless storage/security guards.

| Suite | Command | Focus |
| --- | --- | --- |
| TypeScript check | `npm run typecheck` | Static type safety (`tsc --noEmit`) |
| Storage & AI security | `npm run test:storage` (`npx --yes tsx tests/storage.test.ts`) | Read-only Vercel runtime detection, AI settings write-lock, timeout clamping, API key redaction |
| Floor plan fusion | `npm run test:fusion` | Dimension parsing, room classification, AI semantics validation, scale calibration & real plan detection |
| Studio Agents | `npm run test:agents` | Offline Vastu/BOQ agent responses, model target chains, fallback behavior |
| 2D CAD Editor | `npm run test:editor` | Length parsing, wall/joint snapping, hit testing, floor scaling, 2D plan rendering |
| BOQ & Vastu | `npm run test:estimate` | Built-up/carpet area, Chennai cost bands, material quantities, North-angle Vastu verdicts |
| Video Reels | `npm run test:video` | Portrait/landscape shot framing, day-to-night interpolation, camera bounds |
| A3 Drawings PDF | `npx --yes tsx tests/drawings.test.ts` | Multi-page A3 architectural PDF sheet generation |
| DXF CAD Export | `npx --yes tsx tests/dxf.test.ts` | Door/window schedule & DXF entity generation |
| ESLint | `npm run lint` | Requires one-time Next.js ESLint config initialization (not yet configured in repo) |

---

## 2. Verified Test Matrix (Last Run: 2026-12-19)

| Test ID | Feature / Module | Scenario | Input / Preconditions | Expected Result | Actual Result | Status | Test Type | Automation Reference |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `STOR-001` | Server Storage | Default local runtime writable | No `VERCEL` or `READ_ONLY_STORAGE` env vars | `isReadOnlyRuntime() === false`, `isAiSettingsReadOnly() === false` | Exited 0 (`PASS STOR-001`) | Pass | Unit | `tests/storage.test.ts` |
| `STOR-002` | Server Storage | Vercel runtime read-only detection | `VERCEL=1` | Both `isReadOnlyRuntime()` and `isAiSettingsReadOnly()` return `true` | Exited 0 (`PASS STOR-002`) | Pass | Security | `tests/storage.test.ts` |
| `STOR-003` | AI Settings Store | Reject settings writes on read-only runtime | `VERCEL=1`, call `saveAiSettings({ enabled: true })` | Promise rejects with environment-variables error | Exited 0 (`PASS STOR-003`) | Pass | Security | `tests/storage.test.ts` |
| `STOR-004` | AI Settings Store | Load AI config from Vercel env vars | `VERCEL=1` + `AI_*` env overrides | Returns sanitized env-backed `AiSettings` with `useOllamaAsBackup=false` | Exited 0 (`PASS STOR-004`) | Pass | Unit | `tests/storage.test.ts` |
| `STOR-005` | AI Settings Store | Redact API key in public response | `toPublic()` with non-empty `externalApiKey` | `externalApiKey` omitted; `externalApiKeySet=true`; 4-char hint only | Exited 0 (`PASS STOR-005`) | Pass | Security | `tests/storage.test.ts` |
| `STOR-006` | AI Settings Store | Clamp `requestTimeoutSec` boundaries | `AI_REQUEST_TIMEOUT_SEC=9999` and `2` | Clamped to `600` and `15` respectively | Exited 0 (`PASS STOR-006`) | Pass | Unit | `tests/storage.test.ts` |
| `STOR-007` | AI Settings Store | Lock writes locally via env flag | `AI_SETTINGS_LOCKED=true` without `VERCEL` | `isAiSettingsReadOnly() === true` | Exited 0 (`PASS STOR-007`) | Pass | Security | `tests/storage.test.ts` |
| `STOR-008` | Server Storage | Classify read-only FS errno codes | `EROFS`, `EACCES`, `EPERM`, `ENOENT`, `null` | `true` for read-only codes, `false` otherwise | Exited 0 (`PASS STOR-008`) | Pass | Unit | `tests/storage.test.ts` |
| `STOR-009` | AI Settings Store | Empty API key handling | `externalApiKey: ""` | `externalApiKeySet=false`, `externalApiKeyHint=""` | Exited 0 (`PASS STOR-009`) | Pass | Unit | `tests/storage.test.ts` |
| `FUS-001` | Floor Plan Fusion | Dimension parsing, scale calibration & real plans | SVG fixtures + real floor plan images | `ALL PASS` within scale tolerances | Exited 0 (`ALL PASS`) | Pass | Integration | `tests/fusion.test.ts` |
| `AGT-001` | Studio Agents | Offline Vastu/BOQ agents & provider chains | Sample villa + provider configs | `ALL PASS` | Exited 0 (`ALL PASS`) | Pass | Unit | `tests/agents.test.ts` |
| `EDT-001` | 2D Floor Plan Editor | Snapping, wall/joint moves, scaling & rendering | Sample floor plans (light/dark) | `ALL PASS` | Exited 0 (`ALL PASS`) | Pass | Regression | `tests/editor.test.ts` |
| `EST-001` | BOQ & Vastu | Takeoff, cost band & North-angle Vastu | Villa & bungalow sample projects | `ALL PASS` | Exited 0 (`ALL PASS`) | Pass | Unit | `tests/estimate.test.ts` |
| `VID-001` | Video Reels | Camera framing & day-night lighting blend | Portrait & landscape shot plans | `ALL PASS` | Exited 0 (`ALL PASS`) | Pass | Unit | `tests/video.test.ts` |
| `DRW-001` | A3 Drawing Set | Multi-page PDF architectural sheet build | Sample project fixture | 4 pages generated without error | Exited 0 (`built 4 pages in 72 ms`) | Pass | Integration | `tests/drawings.test.ts` |
| `DXF-001` | DXF Export | CAD DXF & door/window schedule output | Sample project fixture | Valid DXF & schedules generated | Exited 0 | Pass | Integration | `tests/dxf.test.ts` |
| `TYPE-001` | TypeScript | Full workspace static type check | `npm run typecheck` | Zero TypeScript errors | Exited 0 | Pass | Regression | `tsconfig.json` |
| `E2E-001` | Live Vercel Deploy | Verify `/api/ai/settings` 403 & `localStorage` persistence on live preview | Deployed Vercel URL (manual) | 403 on AI POST; projects save locally | Not run (manual) | Not run | E2E (Manual) | Manual verification on Vercel preview |
