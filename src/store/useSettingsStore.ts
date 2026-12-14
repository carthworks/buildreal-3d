"use client";

import { create } from "zustand";
import { BrandSettings, DEFAULT_BRAND_SETTINGS } from "@/types/settings";

const STORAGE_KEY = "buildreal_brand_settings";

interface SettingsStoreState {
  settings: BrandSettings;
  hydrated: boolean;
  isSaving: boolean;
  hydrateSettings: () => Promise<void>;
  saveSettings: (next: Partial<BrandSettings>) => Promise<BrandSettings>;
  resetSettings: () => Promise<BrandSettings>;
}

function applyDocumentTitle(title: string) {
  if (typeof document !== "undefined" && title?.trim()) {
    document.title = title.trim();
  }
}

export const useSettingsStore = create<SettingsStoreState>((set, get) => ({
  settings: DEFAULT_BRAND_SETTINGS,
  hydrated: false,
  isSaving: false,

  hydrateSettings: async () => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem(STORAGE_KEY);
        if (cached) {
          const parsed = { ...DEFAULT_BRAND_SETTINGS, ...JSON.parse(cached) };
          set({ settings: parsed });
          applyDocumentTitle(parsed.pageTitle);
        }
      } catch {
        // ignore invalid localStorage cache
      }
    }

    try {
      const res = await fetch("/api/settings");
      if (res.ok) {
        const data = await res.json();
        if (data?.storage === "client-only") {
          set({ hydrated: true });
          return;
        }
        if (data?.settings) {
          const merged = { ...DEFAULT_BRAND_SETTINGS, ...data.settings };
          set({ settings: merged, hydrated: true });
          if (typeof window !== "undefined") {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          }
          applyDocumentTitle(merged.pageTitle);
          return;
        }
      }
    } catch {
      // ignore network error; localStorage fallback already applied
    }
    set({ hydrated: true });
  },

  saveSettings: async (next) => {
    const merged: BrandSettings = {
      ...get().settings,
      ...next,
    };
    set({ settings: merged, isSaving: true });
    applyDocumentTitle(merged.pageTitle);

    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    }

    try {
      await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(merged),
      });
    } catch {
      // persisted in localStorage
    } finally {
      set({ isSaving: false, hydrated: true });
    }
    return merged;
  },

  resetSettings: async () => {
    return get().saveSettings(DEFAULT_BRAND_SETTINGS);
  },
}));
