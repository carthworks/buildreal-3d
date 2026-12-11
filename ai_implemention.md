Integrating a local AI runtime like **Ollama** (`http://localhost:11434`)—and optionally a local image pipeline like **ComfyUI**—fits directly into **BuildReal 3D**'s modular Next.js + Zod + Zustand architecture with zero cloud API fees and full offline privacy.

Here are the highest-impact improvements you can add:

### 1. Vision-AI Floor Plan Extraction (Biggest Upgrade to [floorPlanParser.ts](file:///c:/Users/tkart/Dev/fun/build-real-3d/01-demo/src/lib/floorPlanParser.ts))
- **Why:** Current raster JPG/PNG/PDF parsing uses pixel thresholds and run-length heuristics, which struggle on scanned blueprints, colored furniture overlays, hand-drawn sketches, or printed dimension text.
- **With Ollama Vision (`qwen2.5vl:7b`, `gemma3:12b`, or `llama3.2-vision:11b`):**
  - Send the uploaded drawing to a Next.js route (`/api/ai/parse-plan`) using Ollama's structured JSON output matching your existing `FloorData` schema.
  - Reads printed room labels (`Master Bed`, `Kitchen`, `Parking`) and printed dimensions (`14' × 12'`) directly to **auto-calibrate drawing scale** without manual dragging.
  - Handles hand-drawn sketches and detects doors, windows, stairs, balconies, and parking bays accurately before handing off to the 2D Editor for final tweaks.

### 2. "Prompt-to-House" & Natural-Language Editing Copilot (Wired to [useBuildingStore.ts](file:///c:/Users/tkart/Dev/fun/build-real-3d/01-demo/src/store/useBuildingStore.ts))
- **With Ollama LLM (`qwen2.5:14b`, `llama3.1:8b`, or `gemma3:12b`):**
  - **Generate From Scratch by Text:** *"Create a 1,600 sq ft 3BHK ground floor with covered car parking, island kitchen, and open living-dining"* → outputs validated `FloorData` JSON and builds the 3D house instantly.
  - **Chat-to-Edit Existing House:** *"Switch exterior to exposed red brick with a pitched tile roof, turn living room floor to warm walnut wood, and set Dusk lighting"* → maps to `updateExterior`, `updateRoom`, `setLightingPreset`, and `addNewUpperFloor` (all undoable with `Ctrl+Z`).

### 3. AI Interior Design Styler (Upgrade to [autoFurnish.ts](file:///c:/Users/tkart/Dev/fun/build-real-3d/01-demo/src/lib/autoFurnish.ts))
- **With Ollama LLM:** Pick a design theme (*Minimalist Contemporary*, *Japandi*, *Warm Modern Indian*, *Mediterranean*) and let the local model propose cohesive wall paints, flooring finishes, furniture colors, and doorway-safe layouts tailored to each room's exact dimensions.

### 4. Automated Architectural Review, Vastu/Sun Check & BOQ Report (Integrated into [exportManager.ts](file:///c:/Users/tkart/Dev/fun/build-real-3d/01-demo/src/lib/exportManager.ts))
- Pass the structured `BuildingProject` JSON (wall lengths, room sizes, openings, orientation) to a local LLM to generate:
  - **Layout & Ventilation Audit:** Flags rooms without windows, tight door clearances, undersized baths, or sun/Vastu alignment suggestions.
  - **Material & Rough Cost Estimate (BOQ):** Calculates wall area, slab area, flooring sq ft, and door/window schedule, and adds a formatted **Project Summary & Estimate** section to exported Presentation PDFs.

### 5. Local Photorealistic AI Re-Rendering (Optional: ComfyUI + Flux / SDXL + ControlNet)
- While Ollama handles vision/text/JSON, pairing the Three.js WebGL screenshot (from `captureScreenshot()`) with a local **ComfyUI** API using **ControlNet (Depth / Canny)** turns the live 3D render into a photorealistic architectural photograph (realistic trees, clouds, global illumination, reflections) while strictly preserving your exact floor plan geometry, then composites your **Brand & Designer footer** on top.

### Clean Architecture Fit
- Add an **AI Engine** section on [`/settings`](file:///c:/Users/tkart/Dev/fun/build-real-3d/01-demo/src/app/settings/page.tsx) (Ollama URL, model selector populated from `GET /api/tags`, connection status test).
- Proxy calls through Next.js `/api/ai/*` routes (no CORS issues), validate every JSON output with **Zod**, and keep the existing deterministic parser/furnisher as an automatic fallback whenever Ollama is offline.

Would you like me to start by integrating **Ollama** (Settings connection + **Prompt-to-House / Chat-to-Edit Copilot** + **Vision Floor Plan Parser**)?