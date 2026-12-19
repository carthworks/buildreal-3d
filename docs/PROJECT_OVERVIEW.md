# Project Overview — BuildReal 3D

```yaml
program_name: "BuildReal 3D (buildreal-3d)"
description: "Local-first architectural studio turning 2D floor plans (scans, PDFs, SVG, DXF, or in-app drawings) into furnished multi-floor 3D houses, BOQ cost estimates, Vastu analyses, A3 drawing sets, DXF exports, and MP4 Reels."
project_status: "development"
version: "1.0.0"
date_created: "2026-12-11"
last_modified: "2026-12-19"
last_commit_date: "2026-12-19"
last_commit_hash: "a55a81a"
last_push_date: "Not available from local Git metadata"
developer_owner: "TBD"
team: "TBD"
technical_lead: "TBD"
documentation_owner: "TBD"
repository: "https://github.com/carthworks/buildreal-3d.git"
```

## Project Metadata

| Field | Value |
| --- | --- |
| **Program / project name** | BuildReal 3D (`buildreal-3d`) |
| **Description** | Architectural visualization & estimation studio converting 2D floor plans into furnished multi-floor 3D houses, BOQ estimates, Vastu reports, A3 PDF drawing sets, DXF CAD exports, and MP4 video reels. Intended for architects, civil engineers, builders, and homeowners. |
| **Repository** | `https://github.com/carthworks/buildreal-3d.git` |
| **Project status** | `development` |
| **Version** | `1.0.0` (from `package.json`) |
| **Date created** | `2026-12-11` (earliest Git commit `4b60b67`) |
| **Last modified** | `2026-12-19` |
| **Last commit** | `2026-12-19` — `a55a81a` (`chore: configure Vercel deployment and update dependencies`) |
| **Last push date** | Not available from local Git metadata (`origin/main` ref points to `a55a81a`, dated `2026-12-19`) |
| **Developer / owner** | TBD |
| **Team** | TBD |
| **Technical lead** | TBD |
| **Documentation owner** | TBD |
| **Technology stack** | Next.js 15 (App Router, Turbopack), React 19, TypeScript 5.8, Tailwind CSS v4, Three.js 0.176, `@react-three/fiber`, `@react-three/drei`, Zustand 5, Zod 3, React Hook Form, Radix UI, Lucide React, `pdfjs-dist`, WebCodecs + `mp4-muxer` |
| **Runtime / deployment** | Node.js 20+ local server (`npm run dev` / `npm run start`) or Vercel serverless deployment (read-only filesystem with browser `localStorage` fallback and env-var AI configuration) |
| **Entry points** | Web UI: `/` (home), `/studio` (3D studio), `/settings` (brand & AI settings), `/how-to` (user guide). API: `/api/projects`, `/api/settings`, `/api/ai/settings`, `/api/ai/status`, `/api/ai/ollama/status`, `/api/ai/parse-plan`, `/api/ai/agent`. |

## Documentation Index

- [README.md](../README.md) — Quick start, feature overview, and scripts
- [ARCHITECTURE.md](./ARCHITECTURE.md) — System boundaries, AI vs. deterministic split, WebGL & storage design
- [SYSTEM_FLOWS.md](./SYSTEM_FLOWS.md) — End-to-end runtime flows, validation, and failure/fallback paths
- [TEST_STRATEGY.md](./TEST_STRATEGY.md) — Automated test suites, test matrix, and verification commands
- [CHANGELOG.md](../CHANGELOG.md) — Traceable history of changes
- [AUDIT_REPORT.md](../AUDIT_REPORT.md) — Security, performance, and Vercel readiness audit
