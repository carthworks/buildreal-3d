import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  extractCoordsFromGoogleUrl,
  isAllowedGoogleMapsUrl,
  isValidLatLng,
  parseLocationInput,
} from "@/lib/geo/siteGeo";
import { getGoogleMapsApiKey } from "@/lib/geo/mapSettingsStore.server";
import type { SiteLocationSource } from "@/types/building";

export const runtime = "nodejs";

const resolveSchema = z
  .object({
    mode: z.enum(["auto", "search", "google_url", "ip", "reverse"]).default("auto"),
    query: z.string().max(500).optional(),
    lat: z.number().finite().min(-85).max(85).optional(),
    lng: z.number().finite().min(-180).max(180).optional(),
  })
  .strict();

export interface ResolvedLocationCandidate {
  lat: number;
  lng: number;
  address: string;
  areaLabel: string;
  source: SiteLocationSource;
  zoom?: number;
}

const NOMINATIM_HEADERS = {
  "User-Agent": "BuildReal3D/1.0 (local architectural studio)",
  Accept: "application/json",
};

function isPublicIpv4(ip: string): boolean {
  const m = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if (a === 10 || a === 127 || a === 0) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  return true;
}

async function resolveShortGoogleUrl(
  shortUrl: string
): Promise<{ lat: number; lng: number; zoom?: number; finalUrl: string } | null> {
  let current = shortUrl;
  for (let hop = 0; hop < 3; hop++) {
    if (!isAllowedGoogleMapsUrl(current)) return null;
    const res = await fetch(current, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(6000),
      headers: { "User-Agent": "BuildReal3D/1.0" },
    });
    const loc = res.headers.get("location");
    if (!loc) {
      const coords = extractCoordsFromGoogleUrl(current);
      return coords ? { ...coords, finalUrl: current } : null;
    }
    const nextUrl = new URL(loc, current).toString();
    const coords = extractCoordsFromGoogleUrl(nextUrl);
    if (coords) return { ...coords, finalUrl: nextUrl };
    if (!isAllowedGoogleMapsUrl(nextUrl)) return null;
    current = nextUrl;
  }
  return null;
}

async function reverseGeocode(
  lat: number,
  lng: number,
  googleKey: string
): Promise<{ address: string; areaLabel: string; provider: string }> {
  if (googleKey) {
    try {
      const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
      url.searchParams.set("latlng", `${lat},${lng}`);
      url.searchParams.set("key", googleKey);
      const res = await fetch(url.toString(), { signal: AbortSignal.timeout(7000) });
      if (res.ok) {
        const data = (await res.json()) as {
          results?: {
            formatted_address?: string;
            address_components?: { long_name: string; types: string[] }[];
          }[];
        };
        const first = data.results?.[0];
        if (first?.formatted_address) {
          const area =
            first.address_components?.find(
              (c) =>
                c.types.includes("sublocality") ||
                c.types.includes("neighborhood") ||
                c.types.includes("locality")
            )?.long_name ?? "";
          return {
            address: first.formatted_address,
            areaLabel: area,
            provider: "google",
          };
        }
      }
    } catch {
      // fall through to Nominatim
    }
  }

  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", String(lat));
    url.searchParams.set("lon", String(lng));
    url.searchParams.set("zoom", "18");
    const res = await fetch(url.toString(), {
      headers: NOMINATIM_HEADERS,
      signal: AbortSignal.timeout(7000),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        display_name?: string;
        address?: {
          neighbourhood?: string;
          suburb?: string;
          city?: string;
          town?: string;
          village?: string;
        };
      };
      const a = data.address;
      const areaLabel =
        a?.neighbourhood || a?.suburb || a?.city || a?.town || a?.village || "";
      if (data.display_name) {
        return { address: data.display_name, areaLabel, provider: "nominatim" };
      }
    }
  } catch {
    // fallback to formatted coords
  }

  return {
    address: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
    areaLabel: "Pinned Coordinates",
    provider: "coords",
  };
}

async function searchAddresses(
  query: string,
  googleKey: string
): Promise<{ results: ResolvedLocationCandidate[]; provider: string; warning?: string }> {
  if (googleKey) {
    try {
      const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
      url.searchParams.set("address", query);
      url.searchParams.set("key", googleKey);
      const res = await fetch(url.toString(), { signal: AbortSignal.timeout(8000) });
      if (res.ok) {
        const data = (await res.json()) as {
          status?: string;
          results?: {
            formatted_address: string;
            geometry?: { location?: { lat: number; lng: number } };
            address_components?: { long_name: string; types: string[] }[];
          }[];
        };
        const results: ResolvedLocationCandidate[] = [];
        for (const r of (data.results ?? []).slice(0, 5)) {
          const lat = r.geometry?.location?.lat;
          const lng = r.geometry?.location?.lng;
          if (typeof lat !== "number" || typeof lng !== "number" || !isValidLatLng(lat, lng)) {
            continue;
          }
          const areaLabel =
            r.address_components?.find(
              (c) =>
                c.types.includes("sublocality") ||
                c.types.includes("locality") ||
                c.types.includes("administrative_area_level_2")
            )?.long_name ?? "";
          results.push({
            lat,
            lng,
            address: r.formatted_address,
            areaLabel,
            source: "address",
          });
        }
        if (results.length > 0) return { results, provider: "google" };
      }
    } catch {
      // fall through to Nominatim
    }
  }

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "5");
  url.searchParams.set("addressdetails", "1");

  const res = await fetch(url.toString(), {
    headers: NOMINATIM_HEADERS,
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    return {
      results: [],
      provider: "nominatim",
      warning: "Address search service returned an error. Try pasting coordinates or a Google Maps link.",
    };
  }
  const rows = (await res.json()) as {
    lat: string;
    lon: string;
    display_name: string;
    address?: {
      neighbourhood?: string;
      suburb?: string;
      city?: string;
      town?: string;
      village?: string;
      state?: string;
    };
  }[];

  const results: ResolvedLocationCandidate[] = [];
  for (const row of rows) {
    const lat = parseFloat(row.lat);
    const lng = parseFloat(row.lon);
    if (!isValidLatLng(lat, lng)) continue;
    const a = row.address;
    const areaLabel =
      a?.neighbourhood || a?.suburb || a?.city || a?.town || a?.village || a?.state || "";
    results.push({
      lat,
      lng,
      address: row.display_name,
      areaLabel,
      source: "address",
    });
  }
  return { results, provider: "nominatim" };
}

export async function POST(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = resolveSchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid location request" }, { status: 400 });
  }

  const { mode, query = "", lat, lng } = parsed.data;
  const { key: googleKey } = await getGoogleMapsApiKey();

  try {
    if (mode === "reverse") {
      if (lat === undefined || lng === undefined) {
        return NextResponse.json({ error: "lat and lng required" }, { status: 400 });
      }
      const rev = await reverseGeocode(lat, lng, googleKey);
      return NextResponse.json({
        results: [
          {
            lat,
            lng,
            address: rev.address,
            areaLabel: rev.areaLabel,
            source: "gps",
          } satisfies ResolvedLocationCandidate,
        ],
        provider: rev.provider,
      });
    }

    if (mode === "ip") {
      const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
      const ipPath = isPublicIpv4(forwarded) ? `/${encodeURIComponent(forwarded)}` : "";
      const res = await fetch(`https://ipwho.is${ipPath}`, {
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) {
        return NextResponse.json(
          { results: [], provider: "ipwho", warning: "IP lookup unavailable." },
          { status: 200 }
        );
      }
      const data = (await res.json()) as {
        success?: boolean;
        latitude?: number;
        longitude?: number;
        city?: string;
        region?: string;
        country?: string;
        message?: string;
      };
      if (
        !data.success ||
        typeof data.latitude !== "number" ||
        typeof data.longitude !== "number" ||
        !isValidLatLng(data.latitude, data.longitude)
      ) {
        return NextResponse.json({
          results: [],
          provider: "ipwho",
          warning: data.message || "Could not determine location from IP.",
        });
      }
      const parts = [data.city, data.region, data.country].filter(Boolean);
      return NextResponse.json({
        results: [
          {
            lat: data.latitude,
            lng: data.longitude,
            address: parts.join(", ") || `${data.latitude.toFixed(4)}, ${data.longitude.toFixed(4)}`,
            areaLabel: data.city || data.region || "IP Location",
            source: "ip",
            zoom: 17,
          } satisfies ResolvedLocationCandidate,
        ],
        provider: "ipwho",
        warning: "IP location is approximate (city/area level). Drag the footprint or paste a Google Maps pin for exact plot placement.",
      });
    }

    const q = query.trim();
    if (!q) {
      return NextResponse.json({ error: "Enter a Google Maps link, address, area, or coordinates." }, { status: 400 });
    }

    const pq = parseLocationInput(q);

    if (pq.kind === "coords") {
      const rev = await reverseGeocode(pq.lat, pq.lng, googleKey);
      return NextResponse.json({
        results: [
          {
            lat: pq.lat,
            lng: pq.lng,
            address: rev.address,
            areaLabel: rev.areaLabel,
            source: "coords",
            zoom: pq.zoom ?? 19,
          } satisfies ResolvedLocationCandidate,
        ],
        provider: rev.provider,
      });
    }

    if (pq.kind === "google_url") {
      const rev = await reverseGeocode(pq.lat, pq.lng, googleKey);
      return NextResponse.json({
        results: [
          {
            lat: pq.lat,
            lng: pq.lng,
            address: rev.address,
            areaLabel: rev.areaLabel,
            source: "google_url",
            zoom: pq.zoom ?? 19,
          } satisfies ResolvedLocationCandidate,
        ],
        provider: rev.provider,
      });
    }

    if (pq.kind === "google_short_url") {
      const resolved = await resolveShortGoogleUrl(pq.url);
      if (!resolved) {
        return NextResponse.json({
          results: [],
          provider: "google_url",
          warning: "Could not expand that Google Maps short link. Try opening it in your browser and copying the full URL or coordinates.",
        });
      }
      const rev = await reverseGeocode(resolved.lat, resolved.lng, googleKey);
      return NextResponse.json({
        results: [
          {
            lat: resolved.lat,
            lng: resolved.lng,
            address: rev.address,
            areaLabel: rev.areaLabel,
            source: "google_url",
            zoom: resolved.zoom ?? 19,
          } satisfies ResolvedLocationCandidate,
        ],
        provider: rev.provider,
      });
    }

    if (mode === "google_url") {
      return NextResponse.json({
        results: [],
        provider: "google_url",
        warning: "That does not look like a supported Google Maps URL. Paste a maps.app.goo.gl link, full Google Maps URL, or lat,lng coordinates.",
      });
    }

    const searchRes = await searchAddresses(pq.query, googleKey);
    return NextResponse.json(searchRes);
  } catch (err) {
    console.error("[api/location/resolve] failed:", err);
    return NextResponse.json(
      {
        results: [],
        provider: "fallback",
        warning: "Location lookup timed out or is unreachable. Try pasting exact lat,lng coordinates.",
      },
      { status: 200 }
    );
  }
}
