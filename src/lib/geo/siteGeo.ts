/**
 * Pure geographic, Web Mercator, Google Maps URL parsing, and solar angle math.
 * Zero browser/Node APIs so it runs identically in tests, server routes, and client UI.
 */

const EARTH_RADIUS_M = 6378137;
const INITIAL_RESOLUTION = 156543.03392; // meters/px at zoom 0 at the equator (256px tile)

const ALLOWED_GOOGLE_MAPS_HOSTS = new Set([
  "maps.app.goo.gl",
  "goo.gl",
  "maps.google.com",
  "www.google.com",
  "google.com",
]);

export type ParsedLocationQuery =
  | { kind: "coords"; lat: number; lng: number; zoom?: number }
  | { kind: "google_url"; lat: number; lng: number; zoom?: number; url: string }
  | { kind: "google_short_url"; url: string }
  | { kind: "search"; query: string };

export function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -85 &&
    lat <= 85 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function isAllowedGoogleMapsUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr.trim());
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_GOOGLE_MAPS_HOSTS.has(host)) return false;
    if (host === "goo.gl" && !parsed.pathname.startsWith("/maps")) return false;
    if (
      (host === "google.com" || host === "www.google.com") &&
      !parsed.pathname.startsWith("/maps")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function extractCoordsFromGoogleUrl(
  urlStr: string
): { lat: number; lng: number; zoom?: number } | null {
  // 1. Place pin exact coords: !3d13.0827!4d80.2707 (prefer actual pin over map viewport center)
  const bangMatch = urlStr.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (bangMatch) {
    const lat = parseFloat(bangMatch[1]);
    const lng = parseFloat(bangMatch[2]);
    if (isValidLatLng(lat, lng)) {
      const zMatch = urlStr.match(/@-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,(\d+(?:\.\d+)?)z/);
      return {
        lat,
        lng,
        zoom: zMatch ? clampZoom(Math.round(parseFloat(zMatch[1]))) : undefined,
      };
    }
  }

  // 2. Query params: ?q=lat,lng | ?ll=lat,lng | ?center=lat,lng | ?query=lat,lng
  try {
    const u = new URL(urlStr);
    for (const key of ["q", "query", "ll", "center", "destination"]) {
      const val = u.searchParams.get(key);
      if (!val) continue;
      const m = val.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
      if (m) {
        const lat = parseFloat(m[1]);
        const lng = parseFloat(m[2]);
        if (isValidLatLng(lat, lng)) {
          const zParam = u.searchParams.get("z") ?? u.searchParams.get("zoom");
          return {
            lat,
            lng,
            zoom: zParam ? clampZoom(Math.round(parseFloat(zParam))) : undefined,
          };
        }
      }
    }
  } catch {
    // fall through to @lat,lng regex
  }

  // 3. Viewport center: /@13.0827,80.2707,19z
  const atMatch = urlStr.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?)z)?/);
  if (atMatch) {
    const lat = parseFloat(atMatch[1]);
    const lng = parseFloat(atMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return {
        lat,
        lng,
        zoom: atMatch[3] ? clampZoom(Math.round(parseFloat(atMatch[3]))) : undefined,
      };
    }
  }

  return null;
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 19;
  return Math.max(17, Math.min(20, Math.round(zoom)));
}

export function parseLocationInput(raw: string): ParsedLocationQuery {
  const input = raw.trim();
  if (!input) return { kind: "search", query: "" };

  // Raw decimal coordinates e.g. "13.0827, 80.2707" or "13.0827 80.2707"
  const rawCoord = input.match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);
  if (rawCoord) {
    const lat = parseFloat(rawCoord[1]);
    const lng = parseFloat(rawCoord[2]);
    if (isValidLatLng(lat, lng)) {
      return { kind: "coords", lat, lng };
    }
  }

  // URL handling — strictly allowlist Google Maps HTTPS URLs
  if (/^https?:\/\//i.test(input)) {
    if (isAllowedGoogleMapsUrl(input)) {
      const extracted = extractCoordsFromGoogleUrl(input);
      if (extracted) {
        return { kind: "google_url", ...extracted, url: input };
      }
      const host = new URL(input).hostname.toLowerCase();
      if (host === "maps.app.goo.gl" || host === "goo.gl") {
        return { kind: "google_short_url", url: input };
      }
    }
    return { kind: "search", query: input };
  }

  return { kind: "search", query: input };
}

/** EPSG:3857 Web Mercator projection (meters). */
export function latLngToMercator(lat: number, lng: number): [number, number] {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const x = (lng * Math.PI * EARTH_RADIUS_M) / 180;
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const y = (EARTH_RADIUS_M / 2) * Math.log((1 + sinLat) / (1 - sinLat));
  return [x, y];
}

/** True ground meters per 256px-tile CSS pixel at (lat, zoom). */
export function metersPerPixel(lat: number, zoom: number): number {
  return (INITIAL_RESOLUTION * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);
}

/**
 * Shared real-world ground span (meters) for both Google Static Maps (512×512 @2x)
 * and Esri World Imagery export (1024×1024).
 */
export function satelliteGroundSpanMeters(
  lat: number,
  zoom: number,
  logicalSizePx = 512
): number {
  return metersPerPixel(lat, zoom) * logicalSizePx;
}

/** Exact EPSG:3857 bounding box [minX, minY, maxX, maxY] matching satelliteGroundSpanMeters. */
export function satelliteMercatorBbox(
  lat: number,
  lng: number,
  zoom: number,
  logicalSizePx = 512
): [number, number, number, number] {
  const [mx, my] = latLngToMercator(lat, lng);
  const groundSpan = satelliteGroundSpanMeters(lat, zoom, logicalSizePx);
  const cosLat = Math.max(0.08, Math.cos((lat * Math.PI) / 180));
  const halfMerc = groundSpan / 2 / cosLat;
  return [mx - halfMerc, my - halfMerc, mx + halfMerc, my + halfMerc];
}

/**
 * Converts a target (lat, lng) into local tangent-plane meters relative to (originLat, originLng):
 *   +X = East, +Z = South (matching Three.js North-up plan coordinates).
 */
export function latLngToLocalMeters(
  lat: number,
  lng: number,
  originLat: number,
  originLng: number
): [number, number] {
  const dLat = ((lat - originLat) * Math.PI) / 180;
  const dLng = ((lng - originLng) * Math.PI) / 180;
  const cosLat = Math.cos((originLat * Math.PI) / 180);
  const east = dLng * EARTH_RADIUS_M * cosLat;
  const north = dLat * EARTH_RADIUS_M;
  return [east, -north];
}

/**
 * Simplified NOAA/Spencer solar position mapped to BuildReal 3D lighting angles.
 * `hourLocal`: 0..24 local solar time (default e.g. 10.5 morning, 15.5 afternoon).
 * `dayOfYear`: 1..366 (default 172 = June solstice / 80 = equinox).
 */
export function computeSolarPosition(
  lat: number,
  lng: number,
  hourLocal = 10.5,
  dayOfYear = 172,
  northAngleDeg = 0
): { sunAzimuth: number; sunElevation: number } {
  const latRad = (lat * Math.PI) / 180;
  const declRad =
    ((23.44 * Math.PI) / 180) *
    Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  const hourAngleRad = (((hourLocal - 12) * 15) * Math.PI) / 180;

  // Solar altitude (elevation)
  const sinEl =
    Math.sin(latRad) * Math.sin(declRad) +
    Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad);
  const elRad = Math.asin(Math.max(-1, Math.min(1, sinEl)));
  const cosEl = Math.max(1e-6, Math.cos(elRad));

  // Compass azimuth clockwise from true North (0=N, 90=E, 180=S, 270=W)
  const cosAz =
    (Math.sin(declRad) - Math.sin(elRad) * Math.sin(latRad)) /
    (cosEl * Math.max(1e-6, Math.cos(latRad)));
  let azDeg = (Math.acos(Math.max(-1, Math.min(1, cosAz))) * 180) / Math.PI;
  if (hourAngleRad > 0) azDeg = 360 - azDeg;

  // Use longitude subtly for deterministic tie-break/sanity while keeping local solar time intuition
  void lng;

  // Shift relative to plan's North angle (northAngleDeg = clockwise angle of true North from plan-up)
  const relativeAz = ((azDeg - northAngleDeg) % 360 + 360) % 360;
  const rawElDeg = (elRad * 180) / Math.PI;

  return {
    sunAzimuth: Math.round(relativeAz),
    sunElevation: Math.round(Math.max(5, Math.min(85, rawElDeg))),
  };
}
