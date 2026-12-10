# BuildReal 3D

**2D Floor Plan to Realistic 3D House Rendering** — an interactive architectural visualization studio built with Next.js and Three.js that turns 2D civil floor plans into multi-floor, furnished 3D residential models.

![Horizon Contemporary Villa 3D Render](./outcoimg-plans/horizon-contemporary-villa-render.png)

## Features

- **2D Floor Plan Import & Parsing**: Upload floor plans in `.svg`, `.dxf`, `.png`, `.jpg`/`.jpeg`, `.webp`, or `.pdf` format, or load built-in sample plans from `public/sample-plans/`.
- **Interactive 2D Floor Plan Editor**: Adjust walls, doors, windows, room layouts, balconies, staircases, and structural columns with undo/redo support (`Ctrl+Z` / `Ctrl+Y`).
- **Multi-Floor 3D Visualization**: Inspect full buildings, isolate individual floors, or toggle exploded multi-story views with customizable roof styles (flat parapet, pitched tile, modern overhang) and interior/exterior materials.
- **Procedural Auto-Furnishing**: Automatically populate living rooms, bedrooms, kitchens, bathrooms, dining areas, and outdoor spaces with 3D furniture and lighting fixtures.
- **Environment, Lighting & Vehicles**: Switch between Day, Evening, Sunset, and Night lighting presets, configure render quality, and preview compound walls, landscaping, roads, and parked vehicles (hatchback, sedan, SUV, luxury).
- **Camera Presets & Walkthrough**: Explore designs using exterior, interior, top, front, side, and isometric camera presets plus walkthrough navigation.
- **Save & Export**: Persist projects via `/api/projects` (stored locally in `.data/projects/` with `localStorage` fallback) and export scenes to `.glb`, `.gltf`, `.obj`, or high-resolution `.png`.

## Tech Stack

- **Framework**: Next.js 15 (App Router, Turbopack), React 19, TypeScript
- **3D Rendering**: Three.js, `@react-three/fiber`, `@react-three/drei`
- **State & Validation**: Zustand, React Hook Form, Zod
- **UI & Styling**: Tailwind CSS v4, Radix UI, Lucide React

## Getting Started

### Prerequisites

- Node.js 20+ and npm

### Installation & Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to launch BuildReal 3D Studio.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server with Turbopack |
| `npm run build` | Build the production application |
| `npm run start` | Start the production server |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run Next.js ESLint checks |

## Project Structure

```text
├── outcoimg-plans/          # Rendered preview images (including Horizon Contemporary Villa)
├── public/sample-plans/     # Built-in SVG sample floor plans served to the app
├── sample-plans/            # Reference SVG sample floor plans
└── src/
    ├── app/                 # Next.js App Router pages and /api/projects persistence route
    ├── components/
    │   ├── BuildRealStudio.tsx
    │   ├── dashboard/       # Toolbars, sidebars, and project/export modals
    │   ├── editor/          # 2D floor plan editor modal
    │   ├── three/           # 3D viewport, walls, openings, furniture, lighting, vehicles, camera
    │   └── ui/              # Reusable UI primitives
    ├── data/                # Built-in sample 3D residential projects
    ├── lib/                 # Floor plan parsers, auto-furnisher, material & export managers
    ├── schemas/             # Zod schemas
    ├── store/               # Zustand building store (history, floor/view/lighting state)
    └── types/               # TypeScript domain models
```
