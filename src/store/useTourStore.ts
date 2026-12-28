"use client";

import { create } from "zustand";
import { planTour, type TourPlan, type TourSpeed } from "@/lib/tour/planTour";
import { useBuildingStore, type ViewState } from "@/store/useBuildingStore";

type RestoredView = Pick<ViewState, "cameraMode" | "floorVisibility" | "sectionCutEnabled" | "projection" | "showRoomLabels" | "showMeasurements">;

interface TourStore {
  active: boolean;
  playing: boolean;
  /** Seconds into the tour. */
  time: number;
  speed: TourSpeed;
  plan: TourPlan | null;
  restore: RestoredView | null;
  setPlaying: (playing: boolean) => void;
  setTime: (time: number) => void;
  setSpeed: (speed: TourSpeed) => void;
  _set: (patch: Partial<TourStore>) => void;
}

export const useTourStore = create<TourStore>((set, get) => ({
  active: false,
  playing: false,
  time: 0,
  speed: "relaxed",
  plan: null,
  restore: null,
  setPlaying: (playing) => {
    const { plan, time } = get();
    // Pressing play at the end starts again.
    if (playing && plan && time >= plan.duration - 0.05) set({ time: 0 });
    set({ playing });
  },
  setTime: (time) => {
    const plan = get().plan;
    set({ time: plan ? Math.max(0, Math.min(plan.duration, time)) : 0 });
  },
  setSpeed: (speed) => {
    const { plan, time } = get();
    if (!plan || speed === plan.speed) {
      set({ speed });
      return;
    }
    const project = useBuildingStore.getState().project;
    const next = planTour(project, { speed });
    if (!next) return;
    // Keep the place in the tour: same share of the way through.
    const share = plan.duration > 0 ? time / plan.duration : 0;
    set({ speed, plan: next, time: share * next.duration });
  },
  _set: (patch) => set(patch),
}));

/**
 * Plans a tour of the current project and starts it.
 * Returns an error message for the user when the plan has nothing to tour.
 */
export function startTour(): string | null {
  const { project, view, setView } = useBuildingStore.getState();
  const tour = useTourStore.getState();
  const plan = planTour(project, { speed: tour.speed });
  if (!plan || plan.stops.length === 0) {
    return "Add rooms and doors to the plan first: the tour walks through doorways from room to room.";
  }
  const restore: RestoredView = {
    cameraMode: view.cameraMode === "tour" ? "orbit" : view.cameraMode,
    floorVisibility: view.floorVisibility,
    sectionCutEnabled: view.sectionCutEnabled,
    projection: view.projection,
    showRoomLabels: view.showRoomLabels,
    showMeasurements: view.showMeasurements,
  };
  tour._set({ active: true, playing: true, time: 0, plan, restore: tour.active ? tour.restore : restore });
  setView({
    cameraMode: "tour",
    floorVisibility: "all",
    sectionCutEnabled: false,
    projection: "perspective",
    showRoomLabels: false,
    showMeasurements: false,
  });
  return null;
}

export function stopTour() {
  const tour = useTourStore.getState();
  if (!tour.active) return;
  const restore = tour.restore;
  tour._set({ active: false, playing: false, plan: null, restore: null });
  const { setView } = useBuildingStore.getState();
  setView({
    cameraMode: restore?.cameraMode === "walkthrough" ? "walkthrough" : "orbit",
    ...(restore
      ? {
          floorVisibility: restore.floorVisibility,
          sectionCutEnabled: restore.sectionCutEnabled,
          projection: restore.projection,
          showRoomLabels: restore.showRoomLabels,
          showMeasurements: restore.showMeasurements,
        }
      : {}),
  });
}

// Leaving the tour some other way (switching to Walk, a camera preset) ends it.
// This lives in the store, not in a component's unmount, because React Strict Mode
// unmounts and remounts components once in development and would end every tour at once.
if (typeof window !== "undefined") {
  useBuildingStore.subscribe((state, prev) => {
    if (prev.view.cameraMode === "tour" && state.view.cameraMode !== "tour" && useTourStore.getState().active) {
      useTourStore.getState()._set({ active: false, playing: false, plan: null, restore: null });
    }
  });
}
