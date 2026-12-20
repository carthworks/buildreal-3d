import { NextRequest, NextResponse } from "next/server";
import { isValidLatLng, latLngToLocalMeters } from "@/lib/geo/siteGeo";

export const runtime = "nodejs";

export interface NeighborBuilding {
  id: string;
  polygon: [number, number][]; // [eastMeters, southMeters] relative to (lat, lng)
  height: number; // meters
}

interface OverpassElement {
  type: "node" | "way";
  id: number;
  lat?: number;
  lon?: number;
  nodes?: number[];
  tags?: Record<string, string>;
}

const cache = new Map<string, { at: number; buildings: NeighborBuilding[] }>();
const CACHE_TTL_MS = 10 * 60 * 1000;

function estimateHeight(tags: Record<string, string> | undefined): number {
  if (!tags) return 6.5;
  const hRaw = tags["height"];
  if (hRaw) {
    const parsed = parseFloat(hRaw);
    if (Number.isFinite(parsed) && parsed >= 2 && parsed <= 180) return parsed;
  }
  const lvRaw = tags["building:levels"];
  if (lvRaw) {
    const lv = parseFloat(lvRaw);
    if (Number.isFinite(lv) && lv >= 1 && lv <= 60) return lv * 3.1;
  }
  return 6.5;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const radiusRaw = Number(searchParams.get("radius") ?? 75);
  const radius = Number.isFinite(radiusRaw)
    ? Math.max(30, Math.min(120, Math.round(radiusRaw)))
    : 75;

  if (!isValidLatLng(lat, lng)) {
    return NextResponse.json({ error: "Invalid lat/lng parameters" }, { status: 400 });
  }

  const key = `${lat.toFixed(4)}:${lng.toFixed(4)}:${radius}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    return NextResponse.json({ buildings: hit.buildings, cached: true });
  }

  const query = `[out:json][timeout:8];way["building"](around:${radius},${lat},${lng});out body;>;out skel qt;`;
  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "BuildReal3D/1.0",
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(9000),
    });

    if (!res.ok) {
      return NextResponse.json({
        buildings: [],
        warning: "OpenStreetMap neighbor context unavailable right now.",
      });
    }

    const data = (await res.json()) as { elements?: OverpassElement[] };
    const elements = data.elements ?? [];
    const nodes = new Map<number, [number, number]>();
    for (const el of elements) {
      if (el.type === "node" && typeof el.lat === "number" && typeof el.lon === "number") {
        nodes.set(el.id, [el.lat, el.lon]);
      }
    }

    const buildings: (NeighborBuilding & { distSq: number })[] = [];
    for (const el of elements) {
      if (el.type !== "way" || !el.nodes || el.nodes.length < 4) continue;
      const pts: [number, number][] = [];
      let sumX = 0;
      let sumZ = 0;
      for (let i = 0; i < el.nodes.length; i++) {
        const nd = nodes.get(el.nodes[i]);
        if (!nd) continue;
        // Skip duplicate closing node if identical to first
        if (i === el.nodes.length - 1 && el.nodes[i] === el.nodes[0]) continue;
        const [x, z] = latLngToLocalMeters(nd[0], nd[1], lat, lng);
        pts.push([Number(x.toFixed(2)), Number(z.toFixed(2))]);
        sumX += x;
        sumZ += z;
      }
      if (pts.length < 3) continue;
      const cx = sumX / pts.length;
      const cz = sumZ / pts.length;
      buildings.push({
        id: `osm_${el.id}`,
        polygon: pts,
        height: Number(estimateHeight(el.tags).toFixed(2)),
        distSq: cx * cx + cz * cz,
      });
    }

    buildings.sort((a, b) => a.distSq - b.distSq);
    const trimmed: NeighborBuilding[] = buildings
      .slice(0, 80)
      .map(({ id, polygon, height }) => ({ id, polygon, height }));

    if (cache.size > 40) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
    cache.set(key, { at: Date.now(), buildings: trimmed });

    return NextResponse.json({ buildings: trimmed, provider: "overpass" });
  } catch {
    return NextResponse.json({
      buildings: [],
      warning: "OpenStreetMap neighbor context timed out.",
    });
  }
}
