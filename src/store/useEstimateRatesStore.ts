"use client";

import { create } from "zustand";
import { DEFAULT_RATES, EstimateRates } from "@/lib/analysis/estimate";

const KEY = "buildreal_estimate_rates_v1";

function load(): EstimateRates {
  if (typeof window === "undefined") return DEFAULT_RATES;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_RATES;
    return merge(DEFAULT_RATES, JSON.parse(raw));
  } catch {
    return DEFAULT_RATES;
  }
}

/** Deep-merge saved values over defaults so new rate fields keep their default. */
function merge<T>(base: T, over: unknown): T {
  if (typeof base !== "object" || base === null || typeof over !== "object" || over === null) {
    return (typeof over === typeof base ? over : base) as T;
  }
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const k of Object.keys(out)) {
    if (k in (over as Record<string, unknown>)) out[k] = merge(out[k], (over as Record<string, unknown>)[k]);
  }
  return out as T;
}

interface RatesState {
  rates: EstimateRates;
  hydrated: boolean;
  hydrate: () => void;
  setRates: (next: EstimateRates) => void;
  reset: () => void;
}

/** The firm's rate card, kept in this browser (it is not part of a project). */
export const useEstimateRatesStore = create<RatesState>((set) => ({
  rates: DEFAULT_RATES,
  hydrated: false,
  hydrate: () => set({ rates: load(), hydrated: true }),
  setRates: (next) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable: keep in memory */
    }
    set({ rates: next });
  },
  reset: () => {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    set({ rates: DEFAULT_RATES });
  },
}));
