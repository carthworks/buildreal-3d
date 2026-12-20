"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Globe,
  KeyRound,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { useBuildingStore } from "@/store/useBuildingStore";
import { computeFloorBounds } from "@/lib/autoFurnish";
import {
  clampZoom,
  computeSolarPosition,
  satelliteGroundSpanMeters,
} from "@/lib/geo/siteGeo";
import type { SiteLocation, SiteLocationSource } from "@/types/building";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/primitives";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useToastStore } from "@/components/ui/ToastProvider";

interface SiteLocationModalProps {
  open: boolean;
  onClose: () => void;
}

interface Candidate {
  lat: number;
  lng: number;
  address: string;
  areaLabel: string;
  source: SiteLocationSource;
  zoom?: number;
}

interface MapSettingsPublic {
  hasGoogleMapsKey: boolean;
  source: "env" | "file" | "none";
  readOnly: boolean;
}

const DEFAULT_FALLBACK_LOCATION: SiteLocation = {
  lat: 13.0827,
  lng: 80.2707,
  address: "Chennai, Tamil Nadu, India",
  areaLabel: "Chennai",
  source: "address",
  zoom: 19,
  plotOffsetX: 0,
  plotOffsetZ: 0,
  showSatelliteGround: true,
  showRealNeighbors: true,
};

export const SiteLocationModal: React.FC<SiteLocationModalProps> = ({
  open,
  onClose,
}) => {
  const project = useBuildingStore((s) => s.project);
  const updateSite = useBuildingStore((s) => s.updateSite);
  const updateLighting = useBuildingStore((s) => s.updateLighting);
  const setStatusMessage = useBuildingStore((s) => s.setStatusMessage);
  const pushToast = useToastStore((s) => s.push);

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [draftLoc, setDraftLoc] = useState<SiteLocation | null>(null);
  const [northDeg, setNorthDeg] = useState<number>(project.site?.northAngleDeg ?? 0);
  const [satImg, setSatImg] = useState<HTMLImageElement | null>(null);
  const [satLoading, setSatLoading] = useState(false);
  const [satProvider, setSatProvider] = useState<string>("esri");
  const [satError, setSatError] = useState(false);

  // Optional Google Maps API key settings
  const [keyPanelOpen, setKeyPanelOpen] = useState(false);
  const [mapSettings, setMapSettings] = useState<MapSettingsPublic | null>(null);
  const [keyInput, setKeyInput] = useState("");
  const [savingKey, setSavingKey] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origOffX: number;
    origOffZ: number;
  } | null>(null);

  const groundFloor = project.floors[0];
  const buildingBounds = useMemo(
    () => (groundFloor ? computeFloorBounds(groundFloor) : { minX: -5, maxX: 5, minZ: -5, maxZ: 5 }),
    [groundFloor]
  );

  // Initialize state when modal opens
  useEffect(() => {
    if (!open) return;
    const existing = project.site?.location;
    setDraftLoc(existing ? { ...existing } : null);
    setNorthDeg(project.site?.northAngleDeg ?? 0);
    setQuery(existing?.address ?? "");
    setCandidates([]);
    setErrorMsg(null);
    setWarningMsg(null);
    fetch("/api/location/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: MapSettingsPublic | null) => {
        if (d) setMapSettings(d);
      })
      .catch(() => {});
  }, [open, project.site]);

  // Escape closes modal
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const activeLoc = draftLoc ?? DEFAULT_FALLBACK_LOCATION;
  const groundSpan = useMemo(
    () => satelliteGroundSpanMeters(activeLoc.lat, activeLoc.zoom, 512),
    [activeLoc.lat, activeLoc.zoom]
  );

  // Fetch satellite preview image whenever draftLoc coordinates or zoom change
  useEffect(() => {
    if (!open || !draftLoc) {
      setSatImg(null);
      return;
    }
    let cancelled = false;
    setSatLoading(true);
    setSatError(false);
    const url = `/api/location/satellite?lat=${draftLoc.lat.toFixed(6)}&lng=${draftLoc.lng.toFixed(6)}&zoom=${draftLoc.zoom}`;
    fetch(url)
      .then(async (res) => {
        if (!res.ok) throw new Error("fetch failed");
        const provider = res.headers.get("X-Satellite-Provider") || "esri";
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(objUrl);
          if (cancelled) return;
          setSatImg(img);
          setSatProvider(provider);
          setSatLoading(false);
        };
        img.onerror = () => {
          URL.revokeObjectURL(objUrl);
          if (cancelled) return;
          setSatError(true);
          setSatLoading(false);
        };
        img.src = objUrl;
      })
      .catch(() => {
        if (cancelled) return;
        setSatImg(null);
        setSatError(true);
        setSatLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, draftLoc?.lat, draftLoc?.lng, draftLoc?.zoom, mapSettings?.hasGoogleMapsKey]);

  // Draw 1:1 aerial placement canvas
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const size = 360;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#14161a";
    ctx.fillRect(0, 0, size, size);

    if (satImg) {
      ctx.drawImage(satImg, 0, 0, size, size);
    } else {
      // Subtle drafting grid placeholder
      ctx.strokeStyle = "rgba(148,163,184,0.12)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= size; i += 30) {
        ctx.beginPath();
        ctx.moveTo(i + 0.5, 0);
        ctx.lineTo(i + 0.5, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i + 0.5);
        ctx.lineTo(size, i + 0.5);
        ctx.stroke();
      }
    }

    const pxPerM = size / groundSpan;
    const center = size / 2;

    // Origin pin crosshair
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(center, 0);
    ctx.lineTo(center, size);
    ctx.moveTo(0, center);
    ctx.lineTo(size, center);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw actual house footprint at 1:1 meter scale
    if (draftLoc) {
      const bCx = (buildingBounds.minX + buildingBounds.maxX) / 2;
      const bCz = (buildingBounds.minZ + buildingBounds.maxZ) / 2;
      const offX = draftLoc.plotOffsetX;
      const offZ = draftLoc.plotOffsetZ;

      ctx.save();
      ctx.translate(center + offX * pxPerM, center + offZ * pxPerM);
      // Matches 3D RealSiteContext alignment: negative northAngleDeg rotation
      ctx.rotate(-(northDeg * Math.PI) / 180);

      const bw = Math.max(2, buildingBounds.maxX - buildingBounds.minX) * pxPerM;
      const bd = Math.max(2, buildingBounds.maxZ - buildingBounds.minZ) * pxPerM;

      ctx.fillStyle = "rgba(245,158,11,0.38)";
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2;
      ctx.fillRect(-bw / 2, -bd / 2, bw, bd);
      ctx.strokeRect(-bw / 2, -bd / 2, bw, bd);

      // Draw actual ground floor walls if present
      if (groundFloor && groundFloor.walls.length > 0) {
        ctx.strokeStyle = "#fef3c7";
        ctx.lineWidth = Math.max(1.2, 0.22 * pxPerM);
        ctx.beginPath();
        for (const w of groundFloor.walls) {
          ctx.moveTo((w.start[0] - bCx) * pxPerM, (w.start[1] - bCz) * pxPerM);
          ctx.lineTo((w.end[0] - bCx) * pxPerM, (w.end[1] - bCz) * pxPerM);
        }
        ctx.stroke();
      }

      // Front facade indicator arrow
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.moveTo(0, bd / 2 + 8);
      ctx.lineTo(-5, bd / 2 + 1);
      ctx.lineTo(5, bd / 2 + 1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // North badge (always up on satellite canvas)
      ctx.fillStyle = "rgba(15,16,18,0.82)";
      ctx.fillRect(size - 38, 10, 28, 28);
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 1;
      ctx.strokeRect(size - 38, 10, 28, 28);
      ctx.fillStyle = "#f4f2ec";
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("N", size - 24, 24);

      // Scale bar
      const barMeters = groundSpan > 120 ? 20 : 10;
      const barPx = barMeters * pxPerM;
      ctx.fillStyle = "rgba(15,16,18,0.78)";
      ctx.fillRect(10, size - 30, barPx + 16, 20);
      ctx.strokeStyle = "#f4f2ec";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, size - 16);
      ctx.lineTo(18 + barPx, size - 16);
      ctx.stroke();
      ctx.fillStyle = "#f4f2ec";
      ctx.font = "600 9px ui-monospace, monospace";
      ctx.textAlign = "left";
      ctx.fillText(`${barMeters} m`, 18, size - 24);
    }
  }, [open, satImg, draftLoc, northDeg, groundSpan, buildingBounds, groundFloor]);

  const selectCandidate = useCallback((c: Candidate) => {
    setDraftLoc((prev) => ({
      lat: Number(c.lat.toFixed(6)),
      lng: Number(c.lng.toFixed(6)),
      address: c.address,
      areaLabel: c.areaLabel,
      source: c.source,
      zoom: clampZoom(c.zoom ?? prev?.zoom ?? 19),
      plotOffsetX: 0,
      plotOffsetZ: 0,
      showSatelliteGround: prev?.showSatelliteGround ?? true,
      showRealNeighbors: prev?.showRealNeighbors ?? true,
    }));
    setCandidates([]);
    setErrorMsg(null);
  }, []);

  const callResolve = async (payload: Record<string, unknown>) => {
    setSearching(true);
    setErrorMsg(null);
    setWarningMsg(null);
    try {
      const res = await fetch("/api/location/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        results?: Candidate[];
        warning?: string;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || "Location lookup failed.");
        return;
      }
      if (data.warning) setWarningMsg(data.warning);
      const list = data.results ?? [];
      if (list.length === 0) {
        setCandidates([]);
        if (!data.warning) setErrorMsg("No matching location found.");
        return;
      }
      if (list.length === 1) {
        selectCandidate(list[0]);
      } else {
        setCandidates(list);
      }
    } catch {
      setErrorMsg("Could not reach the location service.");
    } finally {
      setSearching(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    void callResolve({ mode: "auto", query: query.trim() });
  };

  const handleLocateIp = () => {
    void callResolve({ mode: "ip" });
  };

  const handleUseGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErrorMsg("Geolocation is not supported in this browser.");
      return;
    }
    setSearching(true);
    setErrorMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        void callResolve({ mode: "reverse", lat, lng });
      },
      (err) => {
        setSearching(false);
        setErrorMsg(err.message || "Location permission denied.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const onCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draftLoc) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origOffX: draftLoc.plotOffsetX,
      origOffZ: draftLoc.plotOffsetZ,
    };
  };

  const onCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d || !draftLoc) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pxPerM = rect.width / groundSpan;
    const dx = (e.clientX - d.startX) / pxPerM;
    const dz = (e.clientY - d.startY) / pxPerM;
    const maxShift = groundSpan * 0.42;
    setDraftLoc({
      ...draftLoc,
      plotOffsetX: Number(Math.max(-maxShift, Math.min(maxShift, d.origOffX + dx)).toFixed(2)),
      plotOffsetZ: Number(Math.max(-maxShift, Math.min(maxShift, d.origOffZ + dz)).toFixed(2)),
    });
  };

  const onCanvasUp = () => {
    dragRef.current = null;
  };

  const handleMatchSun = (hour: number) => {
    if (!draftLoc) return;
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / 86400000);
    const solar = computeSolarPosition(draftLoc.lat, draftLoc.lng, hour, dayOfYear, northDeg);
    updateLighting({ sunAzimuth: solar.sunAzimuth, sunElevation: solar.sunElevation });
    pushToast("success", `Matched shadows: azimuth ${solar.sunAzimuth}°, elevation ${solar.sunElevation}°`);
  };

  const handleApplySite = () => {
    if (!draftLoc) {
      onClose();
      return;
    }
    updateSite({ northAngleDeg: northDeg, location: draftLoc });
    setStatusMessage(`Placed construction at ${draftLoc.areaLabel || draftLoc.address}`);
    pushToast("success", `Construction placed at ${draftLoc.areaLabel || "selected plot"}`);
    onClose();
  };

  const handleClearSite = () => {
    updateSite({ northAngleDeg: northDeg, location: undefined });
    setDraftLoc(null);
    setSatImg(null);
    setStatusMessage("Cleared real-world site location");
    onClose();
  };

  const handleSaveGoogleKey = async (clear = false) => {
    setSavingKey(true);
    try {
      const res = await fetch("/api/location/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          clear ? { clearGoogleMapsApiKey: true } : { googleMapsApiKey: keyInput.trim() }
        ),
      });
      if (res.ok) {
        const d = (await res.json()) as MapSettingsPublic;
        setMapSettings(d);
        setKeyInput("");
        pushToast("success", clear ? "Cleared Google Maps API key" : "Saved Google Maps API key");
      } else {
        const err = (await res.json()) as { error?: string };
        pushToast("error", err.error || "Failed to save key");
      }
    } catch {
      pushToast("error", "Could not save Google Maps key");
    } finally {
      setSavingKey(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="site-location-title"
        className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-sm border border-[#282b31] bg-[#0f1012] text-[#f4f2ec] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#282b31] bg-[#16181c] px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <MapPin className="h-4 w-4 shrink-0" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
            <div className="min-w-0">
              <h2 id="site-location-title" className="font-display text-sm font-semibold truncate">
                Real-World Site &amp; Location
              </h2>
              <p className="text-[11px] text-[#8f8e87] truncate">
                Place your construction on a Google Maps link, address, area, PIN, IP, or GPS plot
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1 rounded-sm border border-[#282b31] bg-[#0f1012] px-2 py-0.5 font-mono text-[10px] text-[#c8c6be]">
              <Globe className="h-3 w-3" />
              {mapSettings?.hasGoogleMapsKey ? "Google Maps API" : "Free Esri + OSM"}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close site location dialog"
              className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-[#8f8e87] hover:bg-[#282b31] hover:text-[#f4f2ec] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8f8e87]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Paste Google Maps link, address, area, PIN code, or lat, lng"
                className="h-9 pl-8 bg-[#16181c] border-[#282b31] text-xs"
              />
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button type="submit" size="sm" disabled={searching} className="h-9">
                {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                Find
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9"
                disabled={searching}
                onClick={handleLocateIp}
                title="Approximate city/area from your IP"
              >
                <Globe className="h-3.5 w-3.5" /> IP
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9"
                disabled={searching}
                onClick={handleUseGps}
                title="Use browser GPS location"
              >
                <LocateFixed className="h-3.5 w-3.5" /> GPS
              </Button>
            </div>
          </form>

          {errorMsg && (
            <div className="rounded-sm border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {errorMsg}
            </div>
          )}
          {warningMsg && (
            <div className="rounded-sm border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              {warningMsg}
            </div>
          )}

          {candidates.length > 0 && (
            <div className="rounded-sm border border-[#282b31] bg-[#16181c] divide-y divide-[#282b31]">
              {candidates.map((c, i) => (
                <button
                  key={`${c.lat}_${c.lng}_${i}`}
                  type="button"
                  onClick={() => selectCandidate(c)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[#1d2026] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#f4f2ec] truncate">
                      {c.areaLabel || c.address}
                    </div>
                    <div className="text-[10.5px] text-[#8f8e87] truncate">{c.address}</div>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-[#c8c6be]">
                    {c.lat.toFixed(4)}, {c.lng.toFixed(4)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Main 2-column Placement Grid */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[360px_1fr]">
            {/* Left: Interactive Aerial Plot Canvas */}
            <div className="space-y-2">
              <div className="relative overflow-hidden rounded-sm border border-[#282b31] bg-[#14161a]">
                <canvas
                  ref={canvasRef}
                  style={{ width: "100%", height: "auto", aspectRatio: "1 / 1" }}
                  onPointerDown={onCanvasDown}
                  onPointerMove={onCanvasMove}
                  onPointerUp={onCanvasUp}
                  onPointerCancel={onCanvasUp}
                  className={draftLoc ? "block cursor-grab active:cursor-grabbing touch-none" : "block"}
                />
                {!draftLoc && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#0f1012]/70">
                    <MapPin className="h-7 w-7 text-[#8f8e87] mb-2" />
                    <p className="text-xs font-medium text-[#f4f2ec]">No site selected yet</p>
                    <p className="text-[11px] text-[#8f8e87] mt-1">
                      Search an address, paste a Google Maps link, or click IP / GPS above.
                    </p>
                  </div>
                )}
                {satLoading && draftLoc && (
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 rounded-sm bg-[#0f1012]/85 px-2 py-1 font-mono text-[10px] text-[#f4f2ec]">
                    <Loader2 className="h-3 w-3 animate-spin" /> Loading aerial...
                  </div>
                )}
                {satError && draftLoc && !satLoading && (
                  <div className="absolute bottom-2 inset-x-2 rounded-sm bg-red-950/90 border border-red-500/40 px-2 py-1 text-[10.5px] text-red-200 text-center">
                    Aerial tile unavailable — coordinates are still saved
                  </div>
                )}
              </div>
              {draftLoc && (
                <div className="flex items-center justify-between text-[10.5px] font-mono text-[#8f8e87]">
                  <span>Drag footprint to exact plot</span>
                  <span>
                    {Math.round(groundSpan)}m × {Math.round(groundSpan)}m · {satProvider}
                  </span>
                </div>
              )}
            </div>

            {/* Right: Controls */}
            <div className="space-y-3.5">
              {draftLoc ? (
                <>
                  <div className="rounded-sm border border-[#282b31] bg-[#16181c] p-2.5 space-y-1">
                    <div className="text-xs font-semibold text-[#f4f2ec] truncate">
                      {draftLoc.areaLabel || "Selected Site"}
                    </div>
                    <div className="text-[11px] text-[#8f8e87] line-clamp-2">{draftLoc.address}</div>
                    <div className="flex items-center gap-3 pt-0.5 font-mono text-[10px] text-[#c8c6be]">
                      <span>{draftLoc.lat.toFixed(6)}, {draftLoc.lng.toFixed(6)}</span>
                      <span>Offset: {draftLoc.plotOffsetX.toFixed(1)}m E, {draftLoc.plotOffsetZ.toFixed(1)}m S</span>
                    </div>
                  </div>

                  {/* Zoom */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label>Satellite Zoom</Label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[10.5px]"
                        onClick={() => setDraftLoc({ ...draftLoc, plotOffsetX: 0, plotOffsetZ: 0 })}
                      >
                        <Crosshair className="h-3 w-3" /> Center Pin
                      </Button>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {[17, 18, 19, 20].map((z) => {
                        const active = draftLoc.zoom === z;
                        return (
                          <button
                            key={z}
                            type="button"
                            onClick={() => setDraftLoc({ ...draftLoc, zoom: z })}
                            style={
                              active
                                ? {
                                    backgroundColor: "var(--site-accent, #f59e0b)",
                                    color: "var(--site-accent-ink, #111214)",
                                  }
                                : undefined
                            }
                            className={`h-7 rounded-sm font-mono text-[11px] font-medium cursor-pointer ${
                              active ? "font-semibold" : "bg-[#16181c] border border-[#282b31] text-[#c8c6be] hover:bg-[#1d2026]"
                            }`}
                          >
                            Z{z}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Building Heading / North Angle */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="inline-flex items-center gap-1.5">
                        <Compass className="h-3.5 w-3.5" /> North Angle / Align to Street
                      </Label>
                      <span className="font-mono text-[11px]" style={{ color: "var(--site-accent-text, #fbbf24)" }}>
                        {northDeg}°
                      </span>
                    </div>
                    <Slider
                      value={[northDeg]}
                      min={0}
                      max={359}
                      step={1}
                      onValueChange={([v]) => setNorthDeg(v)}
                    />
                  </div>

                  {/* 3D Context Toggles */}
                  <div className="space-y-2 rounded-sm border border-[#282b31] bg-[#16181c] p-2.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-[#c8c6be]">Real Satellite Ground in 3D</Label>
                      <Switch
                        checked={draftLoc.showSatelliteGround}
                        onCheckedChange={(checked) =>
                          setDraftLoc({ ...draftLoc, showSatelliteGround: checked })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label className="text-[#c8c6be]">Real 3D Neighbors (OSM)</Label>
                      <Switch
                        checked={draftLoc.showRealNeighbors}
                        onCheckedChange={(checked) =>
                          setDraftLoc({ ...draftLoc, showRealNeighbors: checked })
                        }
                      />
                    </div>
                  </div>

                  {/* Solar Shadow Study */}
                  <div className="space-y-1.5">
                    <Label className="inline-flex items-center gap-1.5">
                      <Sun className="h-3.5 w-3.5" /> Match Real Sun Shadows
                    </Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      <Button type="button" variant="outline" size="sm" onClick={() => handleMatchSun(9)}>
                        9:00 AM
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => handleMatchSun(12.5)}>
                        12:30 PM
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => handleMatchSun(16)}>
                        4:00 PM
                      </Button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="rounded-sm border border-[#282b31] bg-[#16181c] p-3 text-xs text-[#8f8e87] space-y-2">
                  <p className="font-medium text-[#f4f2ec]">How it works</p>
                  <ul className="list-disc pl-4 space-y-1 text-[11px]">
                    <li>Paste a Google Maps share link (<code className="text-[#c8c6be]">maps.app.goo.gl/...</code> or full URL)</li>
                    <li>Or type an address, area, landmark, PIN code, or <code className="text-[#c8c6be]">lat, lng</code></li>
                    <li>Or use <strong>IP</strong> / <strong>GPS</strong> to jump straight to your area</li>
                    <li>Drag your house outline onto the exact vacant plot and rotate to match the road</li>
                  </ul>
                </div>
              )}

              {/* Optional Server-Side Google Maps API Key */}
              <div className="rounded-sm border border-[#282b31] bg-[#16181c]">
                <button
                  type="button"
                  onClick={() => setKeyPanelOpen((o) => !o)}
                  className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-medium text-[#c8c6be] hover:text-[#f4f2ec] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5" />
                    Optional Google Maps API Key
                    {mapSettings?.hasGoogleMapsKey && (
                      <span className="rounded-sm bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9.5px] text-emerald-300">
                        Active
                      </span>
                    )}
                  </span>
                  {keyPanelOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
                {keyPanelOpen && (
                  <div className="border-t border-[#282b31] p-3 space-y-2 text-[11px]">
                    <p className="text-[#8f8e87]">
                      Free Esri satellite + OpenStreetMap work with zero key. Adding a server-only Google Maps key upgrades geocoding and satellite tiles.
                    </p>
                    {mapSettings?.readOnly ? (
                      <p className="text-amber-300">
                        Managed via <code className="font-mono">GOOGLE_MAPS_API_KEY</code> env var in this deployment.
                      </p>
                    ) : (
                      <div className="flex gap-1.5">
                        <Input
                          type="password"
                          value={keyInput}
                          onChange={(e) => setKeyInput(e.target.value)}
                          placeholder={mapSettings?.hasGoogleMapsKey ? "•••••••• (saved)" : "AIza..."}
                          className="h-8 text-xs bg-[#0f1012]"
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={savingKey || !keyInput.trim()}
                          onClick={() => void handleSaveGoogleKey(false)}
                        >
                          Save
                        </Button>
                        {mapSettings?.hasGoogleMapsKey && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={savingKey}
                            onClick={() => void handleSaveGoogleKey(true)}
                          >
                            Clear
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#282b31] bg-[#16181c] px-4 py-3">
          <div>
            {project.site?.location && (
              <Button type="button" variant="ghost" size="sm" onClick={handleClearSite} className="text-red-300 hover:text-red-200 hover:bg-red-500/10">
                <Trash2 className="h-3.5 w-3.5" /> Clear Location
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!draftLoc}
              onClick={handleApplySite}
            >
              <Check className="h-3.5 w-3.5" /> Place Construction on Site
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
