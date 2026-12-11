"use client";

import { create } from "zustand";
import type { LightingConfig } from "@/types/building";

/**
 * Temporary scene overrides used only while a video is being rendered.
 * The project itself is never changed, so undo history stays clean.
 */
interface VideoRenderState {
  rendering: boolean;
  lighting: LightingConfig | null;
  /** 0 = day … 1 = night; smooth colour blend for day-to-night shots. */
  paletteMix: number | null;
  setRendering: (rendering: boolean) => void;
  setLightingOverride: (lighting: LightingConfig | null, paletteMix?: number | null) => void;
}

export const useVideoRenderStore = create<VideoRenderState>((set) => ({
  rendering: false,
  lighting: null,
  paletteMix: null,
  setRendering: (rendering) => set({ rendering }),
  setLightingOverride: (lighting, paletteMix = null) => set({ lighting, paletteMix }),
}));
