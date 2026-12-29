"use client";

import { create } from "zustand";
import {
  BuildingProject,
  CameraPreset,
  ExteriorConfig,
  FloorData,
  FloorVisibilityMode,
  FurnitureItem,
  FurnitureType,
  LandscapingConfig,
  LightingConfig,
  SiteConfig,
  LightingPreset,
  MeasurementPoint,
  OpeningElement,
  RenderQuality,
  ColorGrade,
  RoomElement,
  SelectedObjectRef,
  StaircaseElement,
  VehicleItem,
  VehicleType,
  WallElement,
} from "@/types/building";
import {
  createBlankProject,
  createCompactBungalowProject,
  createDefaultVillaProject,
  createVillaSecondFloorTemplate,
} from "@/data/sampleProjects";
import {
  autoFurnishFloor,
  computeFloorBounds,
  computeRoomBounds,
} from "@/lib/autoFurnish";
import { cloneFloorContent } from "@/components/editor/plan/geometry";
import {
  detectFloorCollisions,
  findSafePlacement,
  resolveFloorCollisions,
  resolveSingleFurnitureCollision,
} from "@/lib/furnitureCollision";
import { ftToM, generateId, inToM } from "@/lib/utils";

export type LeftSidebarTab =
  | "upload"
  | "structure"
  | "floors"
  | "rooms"
  | "furniture"
  | "materials"
  | "landscaping"
  | "vehicles";

export interface ViewState {
  cameraMode: "orbit" | "walkthrough" | "tour";
  projection: "perspective" | "orthographic";
  cameraPreset: CameraPreset;
  cameraTriggerId: number;
  floorVisibility: FloorVisibilityMode;
  activeFloorIndex: number;
  explodedSpacing: number; // meters
  sectionCutEnabled: boolean;
  sectionCutHeight: number; // meters from ground
  showMeasurements: boolean;
  showRoomLabels: boolean;
  showGrid: boolean;
  renderQuality: RenderQuality;
  colorGrade: ColorGrade;
  vignette: boolean;
  measureMode: boolean;
  measurements: MeasurementPoint[];
  zoomDelta: number;
  zoomTriggerId: number;
}

interface BuildingStoreState {
  project: BuildingProject;
  history: BuildingProject[];
  future: BuildingProject[];

  activeSidebarTab: LeftSidebarTab;
  show2DEditor: boolean;
  selectedObject: SelectedObjectRef;
  view: ViewState;
  statusMessage: string;
  isSaving: boolean;
  autoKeepFurnitureClear: boolean;

  // Navigation & UI
  setActiveSidebarTab: (tab: LeftSidebarTab) => void;
  setShow2DEditor: (open: boolean) => void;
  setSelectedObject: (ref: SelectedObjectRef) => void;
  setStatusMessage: (msg: string) => void;
  setAutoKeepFurnitureClear: (enabled: boolean) => void;
  fixFloorCollisions: (floorId?: string) => void;
  fixFurnitureItem: (floorId: string, furnitureId: string) => void;

  // History
  undo: () => void;
  redo: () => void;

  // Project Management
  setProjectName: (name: string) => void;
  loadProject: (project: BuildingProject) => void;
  loadSampleProject: (preset: "villa" | "bungalow") => void;
  resetProject: () => void;
  startFromScratch: (openEditor?: boolean) => void;
  clearActiveFloor: () => void;

  // Floors & Multi-Floor Integration
  setActiveFloorIndex: (index: number) => void;
  integrateFloorPlan: (newFloor: FloorData, targetLevel?: number) => void;
  createFloor: (opts: {
    level: number;
    name?: string;
    copyFromFloorId?: string | null;
    copyMode?: "all" | "structure" | "blank";
  }) => number;
  addNewUpperFloor: (useTemplate?: boolean) => void;
  removeFloor: (floorId: string) => void;
  updateFloorDimensions: (
    floorId: string,
    dims: {
      wallHeight?: number;
      externalWallThickness?: number;
      internalWallThickness?: number;
      slabThickness?: number;
    }
  ) => void;
  autoFurnishActiveFloor: () => void;

  // Wall / Opening / Room / Staircase Editing
  addWall: (floorId: string, wall: Omit<WallElement, "id" | "floorId">) => void;
  updateWall: (floorId: string, wallId: string, patch: Partial<WallElement>) => void;
  deleteWall: (floorId: string, wallId: string) => void;

  addOpening: (
    floorId: string,
    opening: Omit<OpeningElement, "id" | "floorId">
  ) => void;
  updateOpening: (
    floorId: string,
    openingId: string,
    patch: Partial<OpeningElement>
  ) => void;
  deleteOpening: (floorId: string, openingId: string) => void;

  addRoom: (floorId: string, room: Omit<RoomElement, "id" | "floorId">) => void;
  updateRoom: (floorId: string, roomId: string, patch: Partial<RoomElement>) => void;
  deleteRoom: (floorId: string, roomId: string) => void;

  addStaircase: (
    floorId: string,
    stair: Omit<StaircaseElement, "id" | "floorId">
  ) => void;
  updateStaircase: (
    floorId: string,
    stairId: string,
    patch: Partial<StaircaseElement>
  ) => void;
  deleteStaircase: (floorId: string, stairId: string) => void;

  // Furniture Editing
  addFurniture: (
    floorId: string,
    roomId: string,
    type: FurnitureType,
    name?: string
  ) => void;
  updateFurniture: (
    floorId: string,
    furnitureId: string,
    patch: Partial<FurnitureItem>
  ) => void;
  deleteFurniture: (floorId: string, furnitureId: string) => void;

  // Vehicle Editing
  addVehicle: (floorId: string, type: VehicleType) => void;
  updateVehicle: (
    floorId: string,
    vehicleId: string,
    patch: Partial<VehicleItem>
  ) => void;
  deleteVehicle: (floorId: string, vehicleId: string) => void;

  // Exterior, Landscaping & Lighting
  updateExterior: (patch: Partial<ExteriorConfig>) => void;
  updateLandscaping: (patch: Partial<LandscapingConfig>) => void;
  updateLighting: (patch: Partial<LightingConfig>) => void;
  /** North direction etc. Undoable. */
  updateSite: (patch: Partial<SiteConfig>) => void;
  setLightingPreset: (preset: LightingPreset) => void;

  // View & Camera Controls
  setView: (patch: Partial<ViewState>) => void;
  triggerCameraPreset: (preset: CameraPreset) => void;
  triggerZoom: (delta: number) => void;
  addMeasurement: (m: MeasurementPoint) => void;
  clearMeasurements: () => void;
}

const LIGHTING_PRESETS: Record<LightingPreset, LightingConfig> = {
  day: {
    preset: "day",
    sunAzimuth: 138,
    sunElevation: 48,
    sunIntensity: 2.5,
    ambientIntensity: 0.58,
    interiorLightsOn: true,
    exteriorLightsOn: false,
  },
  evening: {
    preset: "evening",
    sunAzimuth: 225,
    sunElevation: 22,
    sunIntensity: 1.75,
    ambientIntensity: 0.42,
    interiorLightsOn: true,
    exteriorLightsOn: true,
  },
  sunset: {
    preset: "sunset",
    sunAzimuth: 258,
    sunElevation: 9,
    sunIntensity: 1.45,
    ambientIntensity: 0.34,
    interiorLightsOn: true,
    exteriorLightsOn: true,
  },
  night: {
    preset: "night",
    sunAzimuth: 310,
    sunElevation: 18,
    sunIntensity: 0.25,
    ambientIntensity: 0.16,
    interiorLightsOn: true,
    exteriorLightsOn: true,
  },
};

function cloneProject(p: BuildingProject): BuildingProject {
  return JSON.parse(JSON.stringify(p));
}

export function defaultFloorName(level: number): string {
  const names = [
    "Ground Floor",
    "First Floor",
    "Second Floor",
    "Third Floor",
    "Fourth Floor",
  ];
  return names[level] ?? `Floor ${level}`;
}

function maybeKeepFloorClear(floor: FloorData, keepClear: boolean): FloorData {
  if (!keepClear || floor.furniture.length === 0) return floor;
  if (detectFloorCollisions(floor).count === 0) return floor;
  return resolveFloorCollisions(floor).floor;
}

function pushHistory(
  state: BuildingStoreState,
  nextProject: BuildingProject,
  statusMessage?: string
): Partial<BuildingStoreState> {
  const history = [...state.history.slice(-24), cloneProject(state.project)];
  return {
    project: {
      ...nextProject,
      updatedAt: new Date().toISOString(),
    },
    history,
    future: [],
    ...(statusMessage ? { statusMessage } : {}),
  };
}

/**
 * Aligns an incoming upper floor cleanly with the ground floor's centroid footprint
 * and ensures a connecting staircase exists on the level below if missing.
 */
function alignUpperFloorToBase(
  baseFloor: FloorData,
  incoming: FloorData
): FloorData {
  const baseBounds = computeFloorBounds(baseFloor);
  const incBounds = computeFloorBounds(incoming);

  const baseCx = (baseBounds.minX + baseBounds.maxX) / 2;
  const baseCz = (baseBounds.minZ + baseBounds.maxZ) / 2;
  const incCx = (incBounds.minX + incBounds.maxX) / 2;
  const incCz = (incBounds.minZ + incBounds.maxZ) / 2;

  const dx = baseCx - incCx;
  const dz = baseCz - incCz;

  if (Math.abs(dx) < 0.05 && Math.abs(dz) < 0.05) {
    return incoming;
  }

  return {
    ...incoming,
    walls: incoming.walls.map((w) => ({
      ...w,
      start: [w.start[0] + dx, w.start[1] + dz],
      end: [w.end[0] + dx, w.end[1] + dz],
    })),
    rooms: incoming.rooms.map((r) => {
      const poly: [number, number][] = r.polygon.map(([x, z]) => [x + dx, z + dz]);
      return {
        ...r,
        polygon: poly,
        bounds: computeRoomBounds(poly),
      };
    }),
    columns: incoming.columns.map((c) => ({
      ...c,
      position: [c.position[0] + dx, c.position[1] + dz],
    })),
    beams: incoming.beams.map((b) => ({
      ...b,
      start: [b.start[0] + dx, b.start[1] + dz],
      end: [b.end[0] + dx, b.end[1] + dz],
    })),
    staircases: incoming.staircases.map((s) => ({
      ...s,
      position: [s.position[0] + dx, s.position[1] + dz],
    })),
    balconies: incoming.balconies.map((b) => ({
      ...b,
      bounds: {
        minX: b.bounds.minX + dx,
        maxX: b.bounds.maxX + dx,
        minZ: b.bounds.minZ + dz,
        maxZ: b.bounds.maxZ + dz,
      },
    })),
    furniture: incoming.furniture.map((f) => ({
      ...f,
      position: [f.position[0] + dx, f.position[1], f.position[2] + dz],
    })),
    vehicles: incoming.vehicles.map((v) => ({
      ...v,
      position: [v.position[0] + dx, v.position[1], v.position[2] + dz],
    })),
  };
}

const initialProject = createDefaultVillaProject();

export const useBuildingStore = create<BuildingStoreState>((set, get) => ({
  project: initialProject,
  history: [],
  future: [],
  activeSidebarTab: "upload",
  show2DEditor: false,
  selectedObject: null,
  statusMessage: "Loaded Horizon Contemporary Villa (2 Floors, 12 Rooms)",
  isSaving: false,
  autoKeepFurnitureClear: true,

  view: {
    cameraMode: "orbit",
    projection: "perspective",
    cameraPreset: "exterior",
    cameraTriggerId: 0,
    floorVisibility: "all",
    activeFloorIndex: 0,
    explodedSpacing: 2.4,
    sectionCutEnabled: false,
    sectionCutHeight: 2.2,
    showMeasurements: false,
    showRoomLabels: false,
    showGrid: false,
    renderQuality: "high",
    colorGrade: "neutral",
    vignette: true,
    measureMode: false,
    measurements: [],
    zoomDelta: 0,
    zoomTriggerId: 0,
  },

  setActiveSidebarTab: (tab) => set({ activeSidebarTab: tab }),
  setShow2DEditor: (open) => set({ show2DEditor: open }),
  setSelectedObject: (ref) => set({ selectedObject: ref }),
  setStatusMessage: (msg) => set({ statusMessage: msg }),
  setAutoKeepFurnitureClear: (enabled) =>
    set({
      autoKeepFurnitureClear: enabled,
      statusMessage: enabled
        ? "Auto-fix enabled — furniture stays aligned when walls or rooms change"
        : "Auto-fix paused — collisions will highlight for manual review",
    }),

  fixFloorCollisions: (floorId) =>
    set((state) => {
      let totalMoved = 0;
      let totalRemaining = 0;
      const floors = state.project.floors.map((f) => {
        if (floorId && f.id !== floorId) return f;
        const res = resolveFloorCollisions(f);
        totalMoved += res.movedCount;
        totalRemaining += res.remainingCount;
        return res.floor;
      });
      if (totalMoved === 0 && totalRemaining === 0) {
        return { statusMessage: "No remaining collisions" };
      }
      const msg =
        totalRemaining === 0
          ? `Fixed ${totalMoved} object collision${totalMoved === 1 ? "" : "s"} — aligned to drawn walls & rooms`
          : `Moved ${totalMoved} item${totalMoved === 1 ? "" : "s"}; ${totalRemaining} collision${totalRemaining === 1 ? "" : "s"} need manual space`;
      return pushHistory(state, { ...state.project, floors }, msg);
    }),

  fixFurnitureItem: (floorId, furnitureId) =>
    set((state) => {
      const targetFloor = state.project.floors.find((f) => f.id === floorId);
      const targetItem = targetFloor?.furniture.find((i) => i.id === furnitureId);
      if (!targetFloor || !targetItem) return state;
      const res = resolveSingleFurnitureCollision(targetFloor, furnitureId);
      if (!res.moved) {
        return {
          statusMessage: "No clear space found in room — try scaling down or resizing walls",
        };
      }
      const floors = state.project.floors.map((f) =>
        f.id === floorId ? res.floor : f
      );
      return pushHistory(
        state,
        { ...state.project, floors },
        `Moved ${targetItem.name} to a clear spot`
      );
    }),

  undo: () =>
    set((state) => {
      if (state.history.length === 0) return state;
      const previous = state.history[state.history.length - 1];
      return {
        project: previous,
        history: state.history.slice(0, -1),
        future: [cloneProject(state.project), ...state.future.slice(0, 24)],
        selectedObject: null,
        statusMessage: "Undid last change",
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        project: next,
        history: [...state.history.slice(-24), cloneProject(state.project)],
        future: state.future.slice(1),
        selectedObject: null,
        statusMessage: "Redid change",
      };
    }),

  setProjectName: (name) =>
    set((state) =>
      pushHistory(state, { ...state.project, name }, `Renamed project to ${name}`)
    ),

  loadProject: (project) =>
    set((state) => ({
      ...pushHistory(state, cloneProject(project), `Loaded project "${project.name}"`),
      selectedObject: null,
      view: {
        ...state.view,
        activeFloorIndex: 0,
        cameraPreset: "exterior",
        cameraTriggerId: state.view.cameraTriggerId + 1,
      },
    })),

  loadSampleProject: (preset) => {
    const proj =
      preset === "villa"
        ? createDefaultVillaProject()
        : createCompactBungalowProject();
    get().loadProject(proj);
  },

  resetProject: () => {
    get().loadProject(createDefaultVillaProject());
  },

  startFromScratch: (openEditor = false) =>
    set((state) => {
      const blank = createBlankProject();
      return {
        ...pushHistory(
          state,
          blank,
          "Started blank project — draw in 2D or upload a floor plan"
        ),
        selectedObject: null,
        show2DEditor: Boolean(openEditor),
        view: {
          ...state.view,
          activeFloorIndex: 0,
          floorVisibility: "all",
          showGrid: true,
          cameraMode: "orbit",
          cameraPreset: "exterior",
          cameraTriggerId: state.view.cameraTriggerId + 1,
        },
      };
    }),

  clearActiveFloor: () =>
    set((state) => {
      const idx = state.view.activeFloorIndex;
      const target = state.project.floors[idx];
      if (!target) return state;
      const floors = state.project.floors.map((f, i) =>
        i === idx
          ? {
              ...f,
              walls: [],
              openings: [],
              rooms: [],
              columns: [],
              beams: [],
              staircases: [],
              balconies: [],
              furniture: [],
              vehicles: [],
              calibration: undefined,
            }
          : f
      );
      return {
        ...pushHistory(
          state,
          { ...state.project, floors },
          `Cleared ${target.name}`
        ),
        selectedObject: null,
      };
    }),

  setActiveFloorIndex: (index) =>
    set((state) => ({
      view: {
        ...state.view,
        activeFloorIndex: Math.max(
          0,
          Math.min(index, state.project.floors.length - 1)
        ),
      },
    })),

  integrateFloorPlan: (newFloor, targetLevel) =>
    set((state) => {
      const floors = [...state.project.floors];
      const maxLevel = floors.reduce((m, f) => Math.max(m, f.level), -1);
      const level =
        targetLevel !== undefined ? targetLevel : maxLevel + 1;

      const existingIdx = floors.findIndex(
        (f) => f.id === newFloor.id || f.level === level
      );
      const existingId = existingIdx >= 0 ? floors[existingIdx].id : null;
      const fid =
        existingId ??
        (floors.some((f) => f.id === `floor_${level}`)
          ? generateId("floor")
          : `floor_${level}`);

      let prepared: FloorData = {
        ...newFloor,
        id: fid,
        level,
        name: newFloor.name || defaultFloorName(level),
        walls: newFloor.walls.map((w) => ({ ...w, floorId: fid })),
        openings: newFloor.openings.map((o) => ({ ...o, floorId: fid })),
        rooms: newFloor.rooms.map((r) => ({ ...r, floorId: fid })),
        columns: newFloor.columns.map((c) => ({ ...c, floorId: fid })),
        beams: newFloor.beams.map((b) => ({ ...b, floorId: fid })),
        staircases: newFloor.staircases.map((s) => ({
          ...s,
          floorId: fid,
        })),
        balconies: newFloor.balconies.map((b) => ({
          ...b,
          floorId: fid,
        })),
        vehicles: newFloor.vehicles.map((v) => ({
          ...v,
          floorId: fid,
        })),
      };

      // Align upper floor to Ground Floor footprint when adding above level 0
      const baseFloor = floors.find((f) => f.level === 0) ?? floors[0];
      if (level > 0 && baseFloor && baseFloor.id !== fid && prepared.walls.length + prepared.rooms.length > 0) {
        prepared = alignUpperFloorToBase(baseFloor, prepared);
        // Ensure lower floor has a connecting staircase if none exists
        const lowerIdx = floors.findIndex((f) => f.level === level - 1);
        const lowerFloor = lowerIdx >= 0 ? floors[lowerIdx] : undefined;
        if (lowerFloor && lowerFloor.staircases.length === 0 && lowerFloor.walls.length + lowerFloor.rooms.length > 0) {
          const lb = computeFloorBounds(lowerFloor);
          const stairPos: [number, number] = [
            (lb.minX + lb.maxX) / 2,
            (lb.minZ + lb.maxZ) / 2,
          ];
          floors[lowerIdx] = {
            ...lowerFloor,
            staircases: [
              {
                id: generateId("stair"),
                floorId: lowerFloor.id,
                position: stairPos,
                rotation: 0,
                width: 1.1,
                runLength: 2.9,
                style: "l_shaped",
                steps: 16,
                railing: true,
                materialColor: "#8f6544",
              },
            ],
          };
        }
      }

      prepared =
        prepared.rooms.length > 0 ? autoFurnishFloor(prepared) : { ...prepared, furniture: [] };

      if (existingIdx >= 0) {
        floors[existingIdx] = prepared;
      } else {
        floors.push(prepared);
      }
      floors.sort((a, b) => a.level - b.level);
      const nextActiveIdx = Math.max(
        0,
        floors.findIndex((f) => f.id === prepared.id)
      );

      const nextProject: BuildingProject = {
        ...state.project,
        floors,
      };

      return {
        ...pushHistory(
          state,
          nextProject,
          `Integrated ${prepared.name} (${prepared.walls.length} walls, ${prepared.rooms.length} rooms)`
        ),
        view: {
          ...state.view,
          activeFloorIndex: nextActiveIdx,
          floorVisibility: "all",
        },
      };
    }),

  createFloor: ({ level: rawLevel, name, copyFromFloorId, copyMode = "blank" }) => {
    const state = get();
    const level = Math.max(0, Math.min(10, Math.round(rawLevel)));
    const existingIdx = state.project.floors.findIndex((f) => f.level === level);
    if (existingIdx >= 0) return existingIdx;

    const sortedFloors = [...state.project.floors].sort((a, b) => a.level - b.level);
    const source =
      (copyFromFloorId
        ? sortedFloors.find((f) => f.id === copyFromFloorId)
        : undefined) ??
      [...sortedFloors].reverse().find((f) => f.level < level) ??
      sortedFloors[0];

    const fid = sortedFloors.some((f) => f.id === `floor_${level}`)
      ? generateId("floor")
      : `floor_${level}`;

    const blankFloor: FloorData = {
      id: fid,
      level,
      name: name?.trim() || defaultFloorName(level),
      wallHeight: source?.wallHeight || ftToM(10),
      slabThickness: source?.slabThickness || inToM(6),
      externalWallThickness: source?.externalWallThickness || inToM(9),
      internalWallThickness: source?.internalWallThickness || inToM(4.5),
      walls: [],
      openings: [],
      rooms: [],
      columns: [],
      beams: [],
      staircases: [],
      balconies: [],
      furniture: [],
      vehicles: [],
    };

    const nextFloor =
      source && (copyMode === "all" || copyMode === "structure")
        ? cloneFloorContent(source, blankFloor, copyMode)
        : blankFloor;

    const prepared =
      copyMode === "all" && nextFloor.rooms.length > 0
        ? autoFurnishFloor(nextFloor)
        : nextFloor;

    const floors = [...state.project.floors, prepared].sort(
      (a, b) => a.level - b.level
    );
    const nextIdx = Math.max(0, floors.findIndex((f) => f.id === prepared.id));

    set((s) => ({
      ...pushHistory(
        s,
        { ...s.project, floors },
        `Created ${prepared.name}${
          source && copyMode !== "blank"
            ? ` (copied ${copyMode === "structure" ? "structure" : "layout"} from ${source.name})`
            : ""
        }`
      ),
      view: {
        ...s.view,
        activeFloorIndex: nextIdx,
        floorVisibility: "all",
      },
    }));

    return nextIdx;
  },

  addNewUpperFloor: (useTemplate = true) => {
    const state = get();
    const level = state.project.floors.length;
    if (useTemplate && level === 2) {
      get().integrateFloorPlan(createVillaSecondFloorTemplate(), 2);
      return;
    }
    // Derive upper floor perimeter from the floor directly below so it stays architecturally aligned
    const below = state.project.floors[level - 1] ?? state.project.floors[0];
    const bounds = computeFloorBounds(below);
    const fid = `floor_${level}`;
    const wallH = below.wallHeight || ftToM(10);
    const extT = below.externalWallThickness || inToM(9);
    const intT = below.internalWallThickness || inToM(4.5);

    const minX = bounds.minX + 0.8;
    const maxX = bounds.maxX - 0.8;
    const minZ = bounds.minZ + 0.5;
    const maxZ = bounds.maxZ - 1.4;
    const midX = (minX + maxX) / 2;

    const walls: WallElement[] = [
      { id: generateId("w"), floorId: fid, start: [minX, minZ], end: [maxX, minZ], thickness: extT, height: wallH, isExternal: true },
      { id: generateId("w"), floorId: fid, start: [maxX, minZ], end: [maxX, maxZ], thickness: extT, height: wallH, isExternal: true },
      { id: generateId("w"), floorId: fid, start: [minX, maxZ], end: [maxX, maxZ], thickness: extT, height: wallH, isExternal: true },
      { id: generateId("w"), floorId: fid, start: [minX, minZ], end: [minX, maxZ], thickness: extT, height: wallH, isExternal: true },
      { id: generateId("w"), floorId: fid, start: [midX, minZ], end: [midX, maxZ], thickness: intT, height: wallH, isExternal: false },
    ];

    const openings: OpeningElement[] = [
      {
        id: generateId("op"),
        floorId: fid,
        wallId: walls[2].id,
        type: "door",
        variant: "sliding",
        offset: (maxX - minX) * 0.25,
        width: 2.0,
        height: 2.25,
        sillHeight: 0,
        frameColor: "#23262c",
        panelColor: "#8ec5e8",
      },
      {
        id: generateId("op"),
        floorId: fid,
        wallId: walls[2].id,
        type: "window",
        variant: "picture",
        offset: (maxX - minX) * 0.75,
        width: 2.0,
        height: 1.55,
        sillHeight: 0.75,
        frameColor: "#23262c",
        panelColor: "#8ec5e8",
      },
      {
        id: generateId("op"),
        floorId: fid,
        wallId: walls[4].id,
        type: "door",
        variant: "single",
        offset: (maxZ - minZ) * 0.55,
        width: 0.92,
        height: 2.15,
        sillHeight: 0,
        frameColor: "#4f3726",
        panelColor: "#8a6244",
      },
    ];

    const rooms: RoomElement[] = [
      {
        id: generateId("rm"),
        floorId: fid,
        name: `Upper Lounge L${level}`,
        type: "living",
        polygon: [
          [minX + 0.1, minZ + 0.1],
          [midX - 0.05, minZ + 0.1],
          [midX - 0.05, maxZ - 0.1],
          [minX + 0.1, maxZ - 0.1],
        ],
        bounds: { minX: minX + 0.1, maxX: midX - 0.05, minZ: minZ + 0.1, maxZ: maxZ - 0.1 },
        floorMaterial: "wood_plank",
        floorColor: "#b48b61",
        hasFalseCeiling: true,
        hasCeilingLight: true,
      },
      {
        id: generateId("rm"),
        floorId: fid,
        name: `Suite Bedroom L${level}`,
        type: "bedroom",
        polygon: [
          [midX + 0.05, minZ + 0.1],
          [maxX - 0.1, minZ + 0.1],
          [maxX - 0.1, maxZ - 0.1],
          [midX + 0.05, maxZ - 0.1],
        ],
        bounds: { minX: midX + 0.05, maxX: maxX - 0.1, minZ: minZ + 0.1, maxZ: maxZ - 0.1 },
        floorMaterial: "wood_plank",
        floorColor: "#a67d54",
        hasFalseCeiling: true,
        hasCeilingLight: true,
      },
    ];

    const newFloor: FloorData = {
      id: fid,
      level,
      name: level === 1 ? "First Floor" : level === 2 ? "Second Floor" : `Floor ${level}`,
      wallHeight: wallH,
      slabThickness: below.slabThickness || inToM(6),
      externalWallThickness: extT,
      internalWallThickness: intT,
      walls,
      openings,
      rooms,
      columns: [],
      beams: [],
      staircases: [],
      balconies: [
        {
          id: generateId("balc"),
          floorId: fid,
          bounds: { minX: bounds.minX, maxX: bounds.maxX, minZ: maxZ, maxZ: bounds.maxZ },
          railingStyle: state.project.exterior.railingStyle,
          floorMaterial: "ceramic_tile",
          openSides: ["south", "west", "east"],
        },
      ],
      furniture: [],
      vehicles: [],
    };

    get().integrateFloorPlan(newFloor, level);
  },

  removeFloor: (floorId) =>
    set((state) => {
      if (state.project.floors.length <= 1) return state;
      const remaining = state.project.floors
        .filter((f) => f.id !== floorId)
        .map((f, idx) => ({ ...f, level: idx }));
      return {
        ...pushHistory(
          state,
          { ...state.project, floors: remaining },
          "Removed floor"
        ),
        selectedObject: null,
        view: {
          ...state.view,
          activeFloorIndex: Math.min(
            state.view.activeFloorIndex,
            remaining.length - 1
          ),
        },
      };
    }),

  updateFloorDimensions: (floorId, dims) =>
    set((state) => {
      const floors = state.project.floors.map((f) => {
        if (f.id !== floorId) return f;
        const wallHeight = dims.wallHeight ?? f.wallHeight;
        const externalWallThickness =
          dims.externalWallThickness ?? f.externalWallThickness;
        const internalWallThickness =
          dims.internalWallThickness ?? f.internalWallThickness;
        const slabThickness = dims.slabThickness ?? f.slabThickness;
        return {
          ...f,
          wallHeight,
          externalWallThickness,
          internalWallThickness,
          slabThickness,
          walls: f.walls.map((w) => ({
            ...w,
            height: wallHeight,
            thickness: w.isExternal
              ? externalWallThickness
              : internalWallThickness,
          })),
          columns: f.columns.map((c) => ({ ...c, height: wallHeight })),
          furniture: f.furniture.map((item) =>
            item.type === "ceiling_light" ||
            item.type === "ceiling_fan" ||
            item.type === "pendant_light"
              ? {
                  ...item,
                  position: [
                    item.position[0],
                    wallHeight - 0.08,
                    item.position[2],
                  ] as [number, number, number],
                }
              : item
          ),
        };
      });
      return pushHistory(
        state,
        { ...state.project, floors },
        "Updated architectural floor dimensions"
      );
    }),

  autoFurnishActiveFloor: () =>
    set((state) => {
      const idx = state.view.activeFloorIndex;
      const floors = state.project.floors.map((f, i) =>
        i === idx ? autoFurnishFloor(f) : f
      );
      return pushHistory(
        state,
        { ...state.project, floors },
        `Auto-furnished ${floors[idx]?.name ?? "floor"}`
      );
    }),

  addWall: (floorId, wall) =>
    set((state) => {
      const id = generateId("w");
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? maybeKeepFloorClear(
              { ...f, walls: [...f.walls, { ...wall, id, floorId }] },
              state.autoKeepFurnitureClear
            )
          : f
      );
      return pushHistory(state, { ...state.project, floors }, "Added wall");
    }),

  updateWall: (floorId, wallId, patch) =>
    set((state) => {
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? maybeKeepFloorClear(
              {
                ...f,
                walls: f.walls.map((w) => (w.id === wallId ? { ...w, ...patch } : w)),
              },
              state.autoKeepFurnitureClear
            )
          : f
      );
      return pushHistory(state, { ...state.project, floors });
    }),

  deleteWall: (floorId, wallId) =>
    set((state) => {
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? {
              ...f,
              walls: f.walls.filter((w) => w.id !== wallId),
              openings: f.openings.filter((o) => o.wallId !== wallId),
            }
          : f
      );
      return {
        ...pushHistory(state, { ...state.project, floors }, "Deleted wall"),
        selectedObject: null,
      };
    }),

  addOpening: (floorId, opening) =>
    set((state) => {
      const id = generateId("op");
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? maybeKeepFloorClear(
              { ...f, openings: [...f.openings, { ...opening, id, floorId }] },
              state.autoKeepFurnitureClear
            )
          : f
      );
      return pushHistory(
        state,
        { ...state.project, floors },
        `Added ${opening.type}`
      );
    }),

  updateOpening: (floorId, openingId, patch) =>
    set((state) => {
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? maybeKeepFloorClear(
              {
                ...f,
                openings: f.openings.map((o) =>
                  o.id === openingId ? { ...o, ...patch } : o
                ),
              },
              state.autoKeepFurnitureClear
            )
          : f
      );
      return pushHistory(state, { ...state.project, floors });
    }),

  deleteOpening: (floorId, openingId) =>
    set((state) => {
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? { ...f, openings: f.openings.filter((o) => o.id !== openingId) }
          : f
      );
      return {
        ...pushHistory(state, { ...state.project, floors }, "Deleted opening"),
        selectedObject: null,
      };
    }),

  addRoom: (floorId, room) =>
    set((state) => {
      const id = generateId("rm");
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? maybeKeepFloorClear(
              { ...f, rooms: [...f.rooms, { ...room, id, floorId }] },
              state.autoKeepFurnitureClear
            )
          : f
      );
      return pushHistory(
        state,
        { ...state.project, floors },
        `Added room "${room.name}"`
      );
    }),

  updateRoom: (floorId, roomId, patch) =>
    set((state) => {
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? maybeKeepFloorClear(
              {
                ...f,
                rooms: f.rooms.map((r) => (r.id === roomId ? { ...r, ...patch } : r)),
              },
              state.autoKeepFurnitureClear
            )
          : f
      );
      return pushHistory(state, { ...state.project, floors });
    }),

  deleteRoom: (floorId, roomId) =>
    set((state) => {
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? {
              ...f,
              rooms: f.rooms.filter((r) => r.id !== roomId),
              furniture: f.furniture.filter((item) => item.roomId !== roomId),
            }
          : f
      );
      return {
        ...pushHistory(state, { ...state.project, floors }, "Deleted room"),
        selectedObject: null,
      };
    }),

  addStaircase: (floorId, stair) =>
    set((state) => {
      const id = generateId("stair");
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? { ...f, staircases: [...f.staircases, { ...stair, id, floorId }] }
          : f
      );
      return pushHistory(state, { ...state.project, floors }, "Added staircase");
    }),

  updateStaircase: (floorId, stairId, patch) =>
    set((state) => {
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? {
              ...f,
              staircases: f.staircases.map((s) =>
                s.id === stairId ? { ...s, ...patch } : s
              ),
            }
          : f
      );
      return pushHistory(state, { ...state.project, floors });
    }),

  deleteStaircase: (floorId, stairId) =>
    set((state) => {
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? { ...f, staircases: f.staircases.filter((s) => s.id !== stairId) }
          : f
      );
      return {
        ...pushHistory(state, { ...state.project, floors }, "Removed staircase"),
        selectedObject: null,
      };
    }),

  addFurniture: (floorId, roomId, type, name) =>
    set((state) => {
      const floor = state.project.floors.find((f) => f.id === floorId);
      if (!floor) return state;
      const room = floor.rooms.find((r) => r.id === roomId) ?? floor.rooms[0];
      const cx = room ? (room.bounds.minX + room.bounds.maxX) / 2 : 0;
      const cz = room ? (room.bounds.minZ + room.bounds.maxZ) / 2 : 0;
      const isCeiling =
        type === "ceiling_light" ||
        type === "ceiling_fan" ||
        type === "pendant_light";
      const id = generateId("furn");
      const candidate: FurnitureItem = {
        id,
        floorId,
        roomId: room?.id ?? "unassigned",
        type,
        name: name || type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        position: [cx, isCeiling ? floor.wallHeight - 0.08 : 0, cz],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        color: "#c8bfb2",
        secondaryColor: "#5e4635",
      };
      const item =
        findSafePlacement(candidate, floor, floor.furniture, {
          allowScaleDown: true,
          preferredPosition: [cx, cz],
        }) ?? candidate;
      const floors = state.project.floors.map((f) =>
        f.id === floorId ? { ...f, furniture: [...f.furniture, item] } : f
      );
      return {
        ...pushHistory(state, { ...state.project, floors }, `Added ${item.name}`),
        selectedObject: { kind: "furniture", floorId, id },
      };
    }),

  updateFurniture: (floorId, furnitureId, patch) =>
    set((state) => {
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? {
              ...f,
              furniture: f.furniture.map((item) =>
                item.id === furnitureId ? { ...item, ...patch } : item
              ),
            }
          : f
      );
      return pushHistory(state, { ...state.project, floors });
    }),

  deleteFurniture: (floorId, furnitureId) =>
    set((state) => {
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? {
              ...f,
              furniture: f.furniture.filter((item) => item.id !== furnitureId),
            }
          : f
      );
      return {
        ...pushHistory(state, { ...state.project, floors }, "Removed furniture"),
        selectedObject: null,
      };
    }),

  addVehicle: (floorId, type) =>
    set((state) => {
      const floor = state.project.floors.find((f) => f.id === floorId);
      if (!floor) return state;
      const parking = floor.rooms.find((r) => r.type === "parking");
      const bounds = computeFloorBounds(floor);
      const pos: [number, number, number] = parking
        ? [
            (parking.bounds.minX + parking.bounds.maxX) / 2,
            0,
            (parking.bounds.minZ + parking.bounds.maxZ) / 2,
          ]
        : [bounds.maxX - 2, 0, bounds.maxZ + 3.2];
      const id = generateId("veh");
      const labels: Record<VehicleType, string> = {
        hatchback: "Compact Hatchback",
        sedan: "Executive Sedan",
        suv: "Modern Family SUV",
        luxury: "Grand Touring Coupe",
      };
      const colors: Record<VehicleType, string> = {
        hatchback: "#c83b3b",
        sedan: "#d9dee4",
        suv: "#2b3d54",
        luxury: "#1b1f26",
      };
      const vehicle: VehicleItem = {
        id,
        floorId,
        roomId: parking?.id ?? "driveway",
        type,
        name: labels[type],
        position: pos,
        rotation: 0,
        color: colors[type],
      };
      const floors = state.project.floors.map((f) =>
        f.id === floorId ? { ...f, vehicles: [...f.vehicles, vehicle] } : f
      );
      return {
        ...pushHistory(state, { ...state.project, floors }, `Added ${vehicle.name}`),
        selectedObject: { kind: "vehicle", floorId, id },
      };
    }),

  updateVehicle: (floorId, vehicleId, patch) =>
    set((state) => {
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? {
              ...f,
              vehicles: f.vehicles.map((v) =>
                v.id === vehicleId ? { ...v, ...patch } : v
              ),
            }
          : f
      );
      return pushHistory(state, { ...state.project, floors });
    }),

  deleteVehicle: (floorId, vehicleId) =>
    set((state) => {
      const floors = state.project.floors.map((f) =>
        f.id === floorId
          ? { ...f, vehicles: f.vehicles.filter((v) => v.id !== vehicleId) }
          : f
      );
      return {
        ...pushHistory(state, { ...state.project, floors }, "Removed vehicle"),
        selectedObject: null,
      };
    }),

  updateExterior: (patch) =>
    set((state) =>
      pushHistory(state, {
        ...state.project,
        exterior: { ...state.project.exterior, ...patch },
      })
    ),

  updateLandscaping: (patch) =>
    set((state) =>
      pushHistory(state, {
        ...state.project,
        landscaping: { ...state.project.landscaping, ...patch },
      })
    ),

  updateSite: (patch) =>
    set((state) =>
      pushHistory(state, {
        ...state.project,
        site: { northAngleDeg: 0, ...state.project.site, ...patch },
      })
    ),

  updateLighting: (patch) =>
    set((state) => ({
      project: {
        ...state.project,
        lighting: { ...state.project.lighting, ...patch },
      },
    })),

  setLightingPreset: (preset) =>
    set((state) => ({
      project: {
        ...state.project,
        lighting: { ...LIGHTING_PRESETS[preset] },
      },
      statusMessage: `Switched lighting to ${preset} mode`,
    })),

  setView: (patch) =>
    set((state) => ({
      view: { ...state.view, ...patch },
    })),

  triggerCameraPreset: (preset) =>
    set((state) => ({
      view: {
        ...state.view,
        cameraMode: "orbit",
        cameraPreset: preset,
        cameraTriggerId: state.view.cameraTriggerId + 1,
      },
      statusMessage: `Camera set to ${preset} view`,
    })),

  triggerZoom: (delta) =>
    set((state) => ({
      view: {
        ...state.view,
        zoomDelta: delta,
        zoomTriggerId: state.view.zoomTriggerId + 1,
      },
    })),

  addMeasurement: (m) =>
    set((state) => ({
      view: {
        ...state.view,
        measurements: [...state.view.measurements, m],
      },
    })),

  clearMeasurements: () =>
    set((state) => ({
      view: {
        ...state.view,
        measurements: [],
      },
    })),
}));
