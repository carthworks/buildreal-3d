/**
 * Deterministic astronomical solar position calculator (NOAA/Spencer equations).
 * Converts site latitude, longitude, day of year, local clock time, and project
 * North angle into exact Three.js directional sun angles for LightingManager.
 */
import type { LightingPreset } from "@/types/building";

export const DEFAULT_SOLAR_COORDS = {
  lat: 13.0827,
  lng: 80.2707,
  label: "Chennai (default)",
};

export interface SolarPreset {
  id: "summer" | "equinox" | "winter" | "today";
  label: string;
  dayOfYear: number;
}

export function dayOfYearOf(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  return Math.max(1, Math.min(365, Math.floor(diff / 86_400_000)));
}

export function getSolarSeasonPresets(now: Date = new Date()): SolarPreset[] {
  return [
    { id: "summer", label: "Jun 21", dayOfYear: 172 },
    { id: "equinox", label: "Mar 21", dayOfYear: 80 },
    { id: "winter", label: "Dec 21", dayOfYear: 355 },
    { id: "today", label: "Today", dayOfYear: dayOfYearOf(now) },
  ];
}

export function dayOfYearToIsoDate(dayOfYear: number, year = new Date().getFullYear()): string {
  const d = new Date(Date.UTC(year, 0, Math.max(1, Math.min(365, Math.round(dayOfYear)))));
  return d.toISOString().slice(0, 10);
}

export function isoDateToDayOfYear(iso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return 172;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return dayOfYearOf(d);
}

export function formatDayOfYear(dayOfYear: number): string {
  const d = new Date(Date.UTC(2026, 0, Math.max(1, Math.min(365, Math.round(dayOfYear)))));
  return d.toLocaleDateString("en-IN", { month: "short", day: "numeric", timeZone: "UTC" });
}

export function formatSolarHour(hour: number): string {
  const wrapped = ((hour % 24) + 24) % 24;
  let h = Math.floor(wrapped);
  let mins = Math.round((wrapped - h) * 60);
  if (mins === 60) {
    mins = 0;
    h = (h + 1) % 24;
  }
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${suffix}`;
}

/** Uses IST (UTC+5:30) for India, otherwise nearest whole-hour solar offset. */
export function tzOffsetForCoords(lat: number, lng: number): number {
  if (lat >= 6 && lat <= 37 && lng >= 68 && lng <= 98) return 5.5;
  return Math.round(lng / 15);
}

const CARDINALS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

export function cardinalOfAzimuth(deg: number): string {
  const n = ((deg % 360) + 360) % 360;
  return CARDINALS[Math.round(n / 45) % 8];
}

export interface SolarInput {
  lat: number;
  lng: number;
  dayOfYear: number;
  localHour: number;
  northAngleDeg?: number;
  tzOffsetHours?: number;
}

export interface SolarPosition {
  altitudeDeg: number;
  /** True compass azimuth, degrees clockwise from true North (0=N, 90=E, 180=S, 270=W). */
  compassAzimuthDeg: number;
  /** LightingManager azimuth where 0°=+Z (plan-down), 90°=+X (plan-right). */
  sceneAzimuthDeg: number;
  /** Clamped LightingManager elevation (4..85 during daylight, 12 at night). */
  sceneElevationDeg: number;
  sunriseHour: number;
  sunsetHour: number;
  isDaylight: boolean;
  cardinalLabel: string;
  suggestedPreset: LightingPreset;
  sunIntensity: number;
  ambientIntensity: number;
}

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function computeSolarPosition(input: SolarInput): SolarPosition {
  const lat = clamp(input.lat, -89.5, 89.5);
  const lng = input.lng;
  const doy = clamp(Math.round(input.dayOfYear), 1, 365);
  const localHour = ((input.localHour % 24) + 24) % 24;
  const northAngleDeg = input.northAngleDeg ?? 0;
  const tz = input.tzOffsetHours ?? tzOffsetForCoords(lat, lng);

  // NOAA fractional year in radians (evaluated at localHour)
  const gamma = ((2 * Math.PI) / 365) * (doy - 1 + (localHour - 12) / 24);

  // Equation of time (minutes)
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  // Solar declination (radians)
  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const timeOffsetMin = eqTime + 4 * lng - 60 * tz;
  const trueSolarTimeMin = localHour * 60 + timeOffsetMin;
  const haDeg = trueSolarTimeMin / 4 - 180;
  const haRad = haDeg * DEG;
  const latRad = lat * DEG;

  // Solar zenith & altitude
  const cosZenith = clamp(
    Math.sin(latRad) * Math.sin(decl) + Math.cos(latRad) * Math.cos(decl) * Math.cos(haRad),
    -1,
    1
  );
  const zenithRad = Math.acos(cosZenith);
  const altitudeDeg = 90 - zenithRad * RAD;

  // Solar compass azimuth (clockwise from North)
  const sinZenith = Math.sin(zenithRad);
  let compassAzimuthDeg = 180;
  if (Math.abs(sinZenith) > 1e-5 && Math.abs(Math.cos(latRad)) > 1e-5) {
    const cosAz = clamp(
      (Math.sin(latRad) * cosZenith - Math.sin(decl)) / (Math.cos(latRad) * sinZenith),
      -1,
      1
    );
    const azBase = Math.acos(cosAz) * RAD;
    compassAzimuthDeg = haDeg > 0 ? (azBase + 180) % 360 : (540 - azBase) % 360;
  }

  // LightingManager coordinates: x = r cos(el) sin(az), z = r cos(el) cos(az).
  // Plan-up (-Z) faces compass angle -northAngleDeg, so East (+X) maps to scene az 90°
  // and South (+Z) maps to scene az 0° when northAngleDeg = 0.
  const sceneAzimuthDeg = (((180 - (compassAzimuthDeg + northAngleDeg)) % 360) + 360) % 360;
  const isDaylight = altitudeDeg > 0;
  const sceneElevationDeg = isDaylight ? clamp(altitudeDeg, 4, 85) : 12;

  // Sunrise / sunset in local clock hours (refraction zenith = 90.833°)
  const cosHaSR =
    Math.cos(90.833 * DEG) / (Math.cos(latRad) * Math.cos(decl)) -
    Math.tan(latRad) * Math.tan(decl);
  let sunriseHour = 6;
  let sunsetHour = 18;
  if (cosHaSR >= -1 && cosHaSR <= 1) {
    const haSRDeg = Math.acos(cosHaSR) * RAD;
    sunriseHour = (720 - 4 * (lng + haSRDeg) - eqTime) / 60 + tz;
    sunsetHour = (720 - 4 * (lng - haSRDeg) - eqTime) / 60 + tz;
  } else if (cosHaSR < -1) {
    sunriseHour = 0;
    sunsetHour = 24;
  } else {
    sunriseHour = 12;
    sunsetHour = 12;
  }

  let suggestedPreset: LightingPreset;
  let sunIntensity: number;
  let ambientIntensity: number;
  if (!isDaylight || altitudeDeg <= 0) {
    suggestedPreset = "night";
    sunIntensity = 0.25;
    ambientIntensity = 0.16;
  } else if (altitudeDeg < 11) {
    suggestedPreset = "sunset";
    sunIntensity = 1.45;
    ambientIntensity = 0.34;
  } else if (altitudeDeg < 24) {
    suggestedPreset = "evening";
    sunIntensity = 1.85;
    ambientIntensity = 0.44;
  } else {
    suggestedPreset = "day";
    sunIntensity = 2.4 + Math.min(0.4, (altitudeDeg - 24) * 0.008);
    ambientIntensity = 0.56 + Math.min(0.08, (altitudeDeg - 24) * 0.002);
  }

  return {
    altitudeDeg: Math.round(altitudeDeg * 10) / 10,
    compassAzimuthDeg: Math.round(compassAzimuthDeg * 10) / 10,
    sceneAzimuthDeg: Math.round(sceneAzimuthDeg * 10) / 10,
    sceneElevationDeg: Math.round(sceneElevationDeg * 10) / 10,
    sunriseHour: ((sunriseHour % 24) + 24) % 24,
    sunsetHour: ((sunsetHour % 24) + 24) % 24,
    isDaylight,
    cardinalLabel: cardinalOfAzimuth(compassAzimuthDeg),
    suggestedPreset,
    sunIntensity: Math.round(sunIntensity * 100) / 100,
    ambientIntensity: Math.round(ambientIntensity * 100) / 100,
  };
}
