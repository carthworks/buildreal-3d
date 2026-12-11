import type { LightingConfig, LightingPreset } from "@/types/building";

/** Key moments of a day-to-night shot (same values as the app's lighting presets). */
const KEYS: { mix: number; preset: LightingPreset; az: number; el: number; sun: number; amb: number }[] = [
  { mix: 0, preset: "day", az: 138, el: 48, sun: 2.5, amb: 0.58 },
  { mix: 0.4, preset: "evening", az: 225, el: 22, sun: 1.75, amb: 0.42 },
  { mix: 0.7, preset: "sunset", az: 258, el: 9, sun: 1.45, amb: 0.34 },
  { mix: 1, preset: "night", az: 310, el: 18, sun: 0.25, amb: 0.16 },
];

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Shot progress 0..1 → time-of-day mix 0..1 (holds day at the start, night at the end). */
export function dayNightMix(progress: number): number {
  return smoothstep(0.1, 0.9, progress);
}

/** Lighting for a time-of-day mix (0 = day, 1 = night). */
export function lightingAtMix(mix: number): LightingConfig {
  const m = Math.min(1, Math.max(0, mix));
  let i = 0;
  while (i < KEYS.length - 2 && m > KEYS[i + 1].mix) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = (m - a.mix) / (b.mix - a.mix);
  const lerp = (x: number, y: number) => x + (y - x) * t;
  return {
    preset: t < 0.5 ? a.preset : b.preset,
    sunAzimuth: lerp(a.az, b.az),
    sunElevation: lerp(a.el, b.el),
    sunIntensity: lerp(a.sun, b.sun),
    ambientIntensity: lerp(a.amb, b.amb),
    interiorLightsOn: true,
    exteriorLightsOn: m >= 0.35,
  };
}
