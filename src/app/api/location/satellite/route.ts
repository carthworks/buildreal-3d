import { NextRequest, NextResponse } from "next/server";
import {
  clampZoom,
  isValidLatLng,
  satelliteGroundSpanMeters,
  satelliteMercatorBbox,
} from "@/lib/geo/siteGeo";
import { getGoogleMapsApiKey } from "@/lib/geo/mapSettingsStore.server";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const zoom = clampZoom(Number(searchParams.get("zoom") ?? 19));

  if (!isValidLatLng(lat, lng)) {
    return NextResponse.json({ error: "Invalid lat/lng parameters" }, { status: 400 });
  }

  const groundSpan = satelliteGroundSpanMeters(lat, zoom, 512);
  const { key: googleKey } = await getGoogleMapsApiKey();

  // 1. Optional Google Static Maps (512x512 @2x = 1024x1024 crisp satellite PNG)
  if (googleKey) {
    try {
      const gUrl = new URL("https://maps.googleapis.com/maps/api/staticmap");
      gUrl.searchParams.set("center", `${lat},${lng}`);
      gUrl.searchParams.set("zoom", String(zoom));
      gUrl.searchParams.set("size", "512x512");
      gUrl.searchParams.set("scale", "2");
      gUrl.searchParams.set("maptype", "satellite");
      gUrl.searchParams.set("format", "png");
      gUrl.searchParams.set("key", googleKey);

      const gRes = await fetch(gUrl.toString(), {
        signal: AbortSignal.timeout(10000),
      });
      if (gRes.ok && (gRes.headers.get("content-type") ?? "").startsWith("image/")) {
        const bytes = await gRes.arrayBuffer();
        return new NextResponse(bytes, {
          status: 200,
          headers: {
            "Content-Type": gRes.headers.get("content-type") || "image/png",
            "Cache-Control": "public, max-age=86400",
            "X-Ground-Span-Meters": groundSpan.toFixed(3),
            "X-Satellite-Provider": "google",
          },
        });
      }
    } catch (err) {
      console.warn("[api/location/satellite] Google Static Maps failed, falling back to Esri:", err);
    }
  }

  // 2. Free zero-key Esri World Imagery (exact same groundSpan at 1024x1024)
  try {
    const bbox = satelliteMercatorBbox(lat, lng, zoom, 512);
    const esriUrl = new URL(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export"
    );
    esriUrl.searchParams.set("bbox", bbox.map((n) => n.toFixed(3)).join(","));
    esriUrl.searchParams.set("bboxSR", "3857");
    esriUrl.searchParams.set("imageSR", "3857");
    esriUrl.searchParams.set("size", "1024,1024");
    esriUrl.searchParams.set("format", "png");
    esriUrl.searchParams.set("f", "image");

    const eRes = await fetch(esriUrl.toString(), {
      signal: AbortSignal.timeout(12000),
    });
    if (!eRes.ok || !(eRes.headers.get("content-type") ?? "").startsWith("image/")) {
      return NextResponse.json(
        { error: "Satellite imagery provider unavailable" },
        { status: 502 }
      );
    }
    const bytes = await eRes.arrayBuffer();
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": eRes.headers.get("content-type") || "image/png",
        "Cache-Control": "public, max-age=86400",
        "X-Ground-Span-Meters": groundSpan.toFixed(3),
        "X-Satellite-Provider": "esri",
      },
    });
  } catch (err) {
    console.error("[api/location/satellite] Esri fetch failed:", err);
    return NextResponse.json(
      { error: "Failed to fetch satellite imagery" },
      { status: 502 }
    );
  }
}
