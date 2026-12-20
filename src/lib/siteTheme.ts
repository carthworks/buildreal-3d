import type React from "react";
import type { HomeTheme } from "@/types/settings";

export const NEXT_SITE_THEME: Record<HomeTheme, HomeTheme> = {
  dark: "light",
  light: "medium",
  medium: "dark",
};

export const SITE_THEME_META: Record<
  HomeTheme,
  { label: string; shortLabel: string; description: string }
> = {
  light: {
    label: "Light · Vellum",
    shortLabel: "Vellum",
    description: "Warm drafting paper and ink",
  },
  medium: {
    label: "Medium · Blueprint",
    shortLabel: "Blueprint",
    description: "Architectural slate indigo",
  },
  dark: {
    label: "Dark · Charcoal",
    shortLabel: "Charcoal",
    description: "Deep matte studio dark",
  },
};

const SURFACE_HEX: Record<HomeTheme, string> = {
  light: "#fbf9f4",
  medium: "#242e3d",
  dark: "#16181c",
};

export function normalizeHomeTheme(value?: string | null): HomeTheme {
  if (value === "light" || value === "medium" || value === "dark") {
    return value;
  }
  return "dark";
}

function channelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")
  );
}

export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  return (
    0.2126 * channelToLinear(rgb[0]) +
    0.7152 * channelToLinear(rgb[1]) +
    0.0722 * channelToLinear(rgb[2])
  );
}

export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Picks dark or light ink with readable contrast over a custom hex brand accent. */
export function getAccentContrast(hex: string): "#111214" | "#ffffff" {
  const contrastDark = contrastRatio(hex, "#111214");
  const contrastWhite = contrastRatio(hex, "#ffffff");
  return contrastDark >= contrastWhite ? "#111214" : "#ffffff";
}

/**
 * Ensures brand accent text/icons meet WCAG AA (>= 4.8:1) against the active
 * theme surface by darkening on light themes and lightening on dark themes.
 */
export function getReadableAccentText(hex: string, theme: HomeTheme = "dark"): string {
  const rgb = hexToRgb(hex);
  const fallback = theme === "light" ? "#8a4b00" : "#fbbf24";
  if (!rgb) return fallback;

  const surface = SURFACE_HEX[theme];
  if (contrastRatio(hex, surface) >= 4.8) return hex;

  let [r, g, b] = rgb;
  const target = theme === "light" ? 0 : 255;
  for (let i = 0; i < 40; i++) {
    r = r + (target - r) * 0.1;
    g = g + (target - g) * 0.1;
    b = b + (target - b) * 0.1;
    const candidate = rgbToHex(r, g, b);
    if (contrastRatio(candidate, surface) >= 4.8) {
      return candidate;
    }
  }
  return fallback;
}

export function getSiteThemeStyle(
  brandColor?: string,
  theme: HomeTheme = "dark"
): React.CSSProperties {
  const accent =
    brandColor && /^#[0-9a-fA-F]{6}$/.test(brandColor.trim())
      ? brandColor.trim()
      : "#f59e0b";
  return {
    "--site-accent": accent,
    "--site-accent-ink": getAccentContrast(accent),
    "--site-accent-text": getReadableAccentText(accent, theme),
  } as React.CSSProperties;
}
