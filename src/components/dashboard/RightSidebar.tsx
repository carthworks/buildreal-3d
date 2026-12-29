"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CloudSun,
  Compass,
  Moon,
  Pause,
  Play,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunset,
  Trash2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useBuildingStore } from "@/store/useBuildingStore";
import { detectFloorCollisions } from "@/lib/furnitureCollision";
import { COLOR_GRADES } from "@/lib/render/colorGrades";
import {
  DEFAULT_SOLAR_COORDS,
  computeSolarPosition,
  dayOfYearToIsoDate,
  formatDayOfYear,
  formatSolarHour,
  getSolarSeasonPresets,
  isoDateToDayOfYear,
} from "@/lib/analysis/sunPath";
import {
  ColorGrade,
  InteriorFloorMaterialType,
  LightingPreset,
  RenderQuality,
  VehicleType,
} from "@/types/building";
import { Button } from "@/components/ui/button";
import { Badge, Input, Label, Separator } from "@/components/ui/primitives";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn, mToFt } from "@/lib/utils";

interface RightSidebarProps {
  mobileOpen?: boolean;
  desktopCollapsed?: boolean;
  onClose?: () => void;
}

export const RightSidebar: React.FC<RightSidebarProps> = ({
  mobileOpen = false,
  desktopCollapsed = false,
  onClose,
}) => {
  const [panelTab, setPanelTab] = useState<"scene" | "inspector">("scene");
  const [sunPlaying, setSunPlaying] = useState(false);
  const project = useBuildingStore((s) => s.project);
  const view = useBuildingStore((s) => s.view);
  const setView = useBuildingStore((s) => s.setView);
  const selectedObject = useBuildingStore((s) => s.selectedObject);
  const updateWall = useBuildingStore((s) => s.updateWall);
  const deleteWall = useBuildingStore((s) => s.deleteWall);
  const updateOpening = useBuildingStore((s) => s.updateOpening);
  const deleteOpening = useBuildingStore((s) => s.deleteOpening);
  const updateRoom = useBuildingStore((s) => s.updateRoom);
  const updateFurniture = useBuildingStore((s) => s.updateFurniture);
  const deleteFurniture = useBuildingStore((s) => s.deleteFurniture);
  const updateVehicle = useBuildingStore((s) => s.updateVehicle);
  const deleteVehicle = useBuildingStore((s) => s.deleteVehicle);
  const updateStaircase = useBuildingStore((s) => s.updateStaircase);
  const deleteStaircase = useBuildingStore((s) => s.deleteStaircase);
  const updateLighting = useBuildingStore((s) => s.updateLighting);
  const setLightingPreset = useBuildingStore((s) => s.setLightingPreset);
  const autoKeepFurnitureClear = useBuildingStore((s) => s.autoKeepFurnitureClear);
  const setAutoKeepFurnitureClear = useBuildingStore((s) => s.setAutoKeepFurnitureClear);
  const fixFurnitureItem = useBuildingStore((s) => s.fixFurnitureItem);
  const fixFloorCollisions = useBuildingStore((s) => s.fixFloorCollisions);

  const selectedFloor = selectedObject
    ? project.floors.find((f) => f.id === selectedObject.floorId)
    : null;

  const floorCollisions = useMemo(
    () => (selectedFloor ? detectFloorCollisions(selectedFloor) : null),
    [selectedFloor]
  );

  useEffect(() => {
    if (selectedObject) {
      setPanelTab("inspector");
    }
  }, [selectedObject]);

  const solarCoords = useMemo(() => {
    const loc = project.site?.location;
    if (loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
      return {
        lat: loc.lat,
        lng: loc.lng,
        label: loc.areaLabel || loc.address || `${loc.lat.toFixed(3)}, ${loc.lng.toFixed(3)}`,
      };
    }
    return DEFAULT_SOLAR_COORDS;
  }, [project.site?.location]);

  const northAngleDeg = project.site?.northAngleDeg ?? 0;
  const sunStudy = project.lighting.sunStudy;
  const sunStudyEnabled = Boolean(sunStudy?.enabled);
  const sunStudyDay = sunStudy?.dayOfYear ?? 172;
  const sunStudyHour = sunStudy?.localHour ?? 10.5;
  const seasonPresets = useMemo(() => getSolarSeasonPresets(), []);

  const currentSolar = useMemo(
    () =>
      computeSolarPosition({
        lat: solarCoords.lat,
        lng: solarCoords.lng,
        dayOfYear: sunStudyDay,
        localHour: sunStudyHour,
        northAngleDeg,
      }),
    [solarCoords.lat, solarCoords.lng, sunStudyDay, sunStudyHour, northAngleDeg]
  );

  const applySolarTime = (dayOfYear: number, localHour: number) => {
    const pos = computeSolarPosition({
      lat: solarCoords.lat,
      lng: solarCoords.lng,
      dayOfYear,
      localHour,
      northAngleDeg,
    });
    updateLighting({
      preset: pos.suggestedPreset,
      sunAzimuth: pos.sceneAzimuthDeg,
      sunElevation: pos.sceneElevationDeg,
      sunIntensity: pos.sunIntensity,
      ambientIntensity: pos.ambientIntensity,
      exteriorLightsOn: !pos.isDaylight || pos.altitudeDeg < 14,
      sunStudy: { enabled: true, dayOfYear, localHour },
    });
  };

  // Re-sync sun angles when site location or North direction changes while Sun Study is active.
  useEffect(() => {
    if (!sunStudyEnabled) return;
    const pos = computeSolarPosition({
      lat: solarCoords.lat,
      lng: solarCoords.lng,
      dayOfYear: sunStudyDay,
      localHour: sunStudyHour,
      northAngleDeg,
    });
    const cur = useBuildingStore.getState().project.lighting;
    if (
      Math.abs(cur.sunAzimuth - pos.sceneAzimuthDeg) > 0.5 ||
      Math.abs(cur.sunElevation - pos.sceneElevationDeg) > 0.5
    ) {
      updateLighting({
        preset: pos.suggestedPreset,
        sunAzimuth: pos.sceneAzimuthDeg,
        sunElevation: pos.sceneElevationDeg,
        sunIntensity: pos.sunIntensity,
        ambientIntensity: pos.ambientIntensity,
        exteriorLightsOn: !pos.isDaylight || pos.altitudeDeg < 14,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solarCoords.lat, solarCoords.lng, northAngleDeg, sunStudyEnabled]);

  // Animate sunrise → sunset shadow sweep while playing.
  useEffect(() => {
    if (!sunPlaying || !sunStudyEnabled) return;
    const timer = window.setInterval(() => {
      const state = useBuildingStore.getState().project;
      const ss = state.lighting.sunStudy;
      if (!ss?.enabled) {
        setSunPlaying(false);
        return;
      }
      const nextHour = ss.localHour + 0.15;
      const wrapped = nextHour > 19.25 ? 5.5 : Number(nextHour.toFixed(2));
      const pos = computeSolarPosition({
        lat: solarCoords.lat,
        lng: solarCoords.lng,
        dayOfYear: ss.dayOfYear,
        localHour: wrapped,
        northAngleDeg: state.site?.northAngleDeg ?? 0,
      });
      useBuildingStore.getState().updateLighting({
        preset: pos.suggestedPreset,
        sunAzimuth: pos.sceneAzimuthDeg,
        sunElevation: pos.sceneElevationDeg,
        sunIntensity: pos.sunIntensity,
        ambientIntensity: pos.ambientIntensity,
        exteriorLightsOn: !pos.isDaylight || pos.altitudeDeg < 14,
        sunStudy: { enabled: true, dayOfYear: ss.dayOfYear, localHour: wrapped },
      });
    }, 120);
    return () => window.clearInterval(timer);
  }, [sunPlaying, sunStudyEnabled, solarCoords.lat, solarCoords.lng]);

  const renderInspector = () => {
    if (!selectedObject || !selectedFloor) {
      return (
        <div className="border-t border-[#282b31] pt-6 text-center">
          <SlidersHorizontal className="h-5 w-5 text-[#8f8e87] mx-auto mb-2" />
          <p className="text-xs font-medium text-[#f4f2ec]">No Object Selected</p>
          <p className="text-[11px] leading-relaxed text-[#8f8e87] mt-1">
            Click any wall, door, window, room, furniture item, staircase, or vehicle in the 3D viewport to edit its properties.
          </p>
        </div>
      );
    }

    if (selectedObject.kind === "furniture") {
      const item = selectedFloor.furniture.find((f) => f.id === selectedObject.id);
      if (!item) return null;
      const rotDeg = Math.round(((item.rotation[1] * 180) / Math.PI) % 360);
      const itemCollision = floorCollisions?.byItemId[item.id];

      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <Badge className="mb-1">Furniture</Badge>
              <h4 className="text-xs font-semibold text-zinc-100">{item.name}</h4>
            </div>
            <Button
              variant="destructive"
              size="icon-sm"
              onClick={() => deleteFurniture(selectedFloor.id, item.id)}
              title="Remove Furniture"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>

          {itemCollision ? (
            <div className="rounded-sm border border-red-500/45 bg-red-500/10 p-2 space-y-2">
              <div className="flex items-start gap-1.5 text-red-300">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-red-400" />
                <div className="min-w-0 leading-snug">
                  <div className="text-[11px] font-semibold">Collision Detected</div>
                  <div className="text-[10.5px] text-red-200/85 truncate">
                    {itemCollision.summary}
                  </div>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full border-red-400/50 bg-red-500/15 text-red-100 hover:bg-red-500/25"
                onClick={() => fixFurnitureItem(selectedFloor.id, item.id)}
              >
                <Sparkles className="h-3 w-3" /> Move to Clear Spot
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10.5px] text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Clear of walls, doors &amp; objects</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 rounded-sm border border-[#282b31] bg-[#16181c] px-2 py-1.5">
            <Label className="text-[10.5px] text-[#c8c6be] leading-tight">
              Auto-fix on wall/room edits
            </Label>
            <Switch
              checked={autoKeepFurnitureClear}
              onCheckedChange={setAutoKeepFurnitureClear}
            />
          </div>

          {floorCollisions && floorCollisions.count > 1 && (
            <Button
              variant="outline"
              size="sm"
              className="w-full text-[11px]"
              onClick={() => fixFloorCollisions(selectedFloor.id)}
            >
              <Sparkles className="h-3 w-3" /> Fix All {floorCollisions.count} on Floor
            </Button>
          )}

          {/* Position X / Z / Y */}
          <div className="space-y-2">
            <Label className="uppercase tracking-wider text-[10px]">Position (m)</Label>
            <div className="grid grid-cols-3 gap-1.5">
              {(["X", "Y", "Z"] as const).map((axis, idx) => (
                <div key={axis} className="space-y-0.5">
                  <span className="text-[10px] text-zinc-500">{axis}</span>
                  <Input
                    type="number"
                    step="0.1"
                    value={Number(item.position[idx].toFixed(2))}
                    onChange={(e) => {
                      const next: [number, number, number] = [...item.position];
                      next[idx] = parseFloat(e.target.value) || 0;
                      updateFurniture(selectedFloor.id, item.id, { position: next });
                    }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Rotation */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Rotation Y</Label>
              <span className="text-[11px] font-mono text-amber-400">{rotDeg}°</span>
            </div>
            <Slider
              value={[rotDeg < 0 ? rotDeg + 360 : rotDeg]}
              min={0}
              max={360}
              step={5}
              onValueChange={([deg]) =>
                updateFurniture(selectedFloor.id, item.id, {
                  rotation: [0, (deg * Math.PI) / 180, 0],
                })
              }
            />
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() =>
                updateFurniture(selectedFloor.id, item.id, {
                  rotation: [0, item.rotation[1] + Math.PI / 2, 0],
                })
              }
            >
              <RotateCw className="h-3 w-3" /> Rotate +90°
            </Button>
          </div>

          {/* Scale */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Uniform Scale</Label>
              <span className="text-[11px] font-mono text-amber-400">
                {item.scale[0].toFixed(2)}×
              </span>
            </div>
            <Slider
              value={[item.scale[0]]}
              min={0.5}
              max={1.8}
              step={0.05}
              onValueChange={([s]) =>
                updateFurniture(selectedFloor.id, item.id, { scale: [s, s, s] })
              }
            />
          </div>

          {/* Color Controls */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label>Primary Color</Label>
              <input
                type="color"
                value={item.color}
                onChange={(e) =>
                  updateFurniture(selectedFloor.id, item.id, { color: e.target.value })
                }
                className="h-7 w-full rounded border border-zinc-700 bg-zinc-900 cursor-pointer"
              />
            </div>
            <div className="space-y-1">
              <Label>Accent Color</Label>
              <input
                type="color"
                value={item.secondaryColor || "#5a4635"}
                onChange={(e) =>
                  updateFurniture(selectedFloor.id, item.id, {
                    secondaryColor: e.target.value,
                  })
                }
                className="h-7 w-full rounded border border-zinc-700 bg-zinc-900 cursor-pointer"
              />
            </div>
          </div>
        </div>
      );
    }

    if (selectedObject.kind === "vehicle") {
      const veh = selectedFloor.vehicles.find((v) => v.id === selectedObject.id);
      if (!veh) return null;
      const rotDeg = Math.round(((veh.rotation * 180) / Math.PI) % 360);

      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <Badge className="mb-1">Vehicle</Badge>
              <h4 className="text-xs font-semibold text-zinc-100">{veh.name}</h4>
            </div>
            <Button
              variant="destructive"
              size="icon-sm"
              onClick={() => deleteVehicle(selectedFloor.id, veh.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="space-y-1">
            <Label>Vehicle Body Type</Label>
            <select
              value={veh.type}
              onChange={(e) =>
                updateVehicle(selectedFloor.id, veh.id, {
                  type: e.target.value as VehicleType,
                })
              }
              className="w-full h-7 rounded border border-zinc-700 bg-zinc-900 px-2 text-xs text-zinc-100"
            >
              <option value="hatchback">Hatchback</option>
              <option value="sedan">Sedan</option>
              <option value="suv">SUV</option>
              <option value="luxury">Luxury Coupe</option>
            </select>
          </div>

          <div className="space-y-1">
            <Label>Paint Finish Color</Label>
            <div className="flex flex-wrap gap-1.5">
              {["#2b3d54", "#e5e7eb", "#181a1f", "#b91c1c", "#2d5a47", "#3b6ba5", "#b48a4e"].map(
                (c) => (
                  <button
                    key={c}
                    onClick={() => updateVehicle(selectedFloor.id, veh.id, { color: c })}
                    style={{ backgroundColor: c }}
                    className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                      veh.color === c ? "border-amber-400" : "border-zinc-700"
                    }`}
                  />
                )
              )}
              <input
                type="color"
                value={veh.color}
                onChange={(e) =>
                  updateVehicle(selectedFloor.id, veh.id, { color: e.target.value })
                }
                className="h-6 w-6 rounded cursor-pointer bg-transparent"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label>Position X (m)</Label>
              <Input
                type="number"
                step="0.15"
                value={Number(veh.position[0].toFixed(2))}
                onChange={(e) =>
                  updateVehicle(selectedFloor.id, veh.id, {
                    position: [
                      parseFloat(e.target.value) || 0,
                      veh.position[1],
                      veh.position[2],
                    ],
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Position Z (m)</Label>
              <Input
                type="number"
                step="0.15"
                value={Number(veh.position[2].toFixed(2))}
                onChange={(e) =>
                  updateVehicle(selectedFloor.id, veh.id, {
                    position: [
                      veh.position[0],
                      veh.position[1],
                      parseFloat(e.target.value) || 0,
                    ],
                  })
                }
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between">
              <Label>Orientation</Label>
              <span className="text-[11px] font-mono text-amber-400">{rotDeg}°</span>
            </div>
            <Slider
              value={[rotDeg < 0 ? rotDeg + 360 : rotDeg]}
              min={0}
              max={360}
              step={15}
              onValueChange={([deg]) =>
                updateVehicle(selectedFloor.id, veh.id, {
                  rotation: (deg * Math.PI) / 180,
                })
              }
            />
          </div>
        </div>
      );
    }

    if (selectedObject.kind === "room") {
      const room = selectedFloor.rooms.find((r) => r.id === selectedObject.id);
      if (!room) return null;
      const wFt = mToFt(room.bounds.maxX - room.bounds.minX);
      const dFt = mToFt(room.bounds.maxZ - room.bounds.minZ);

      return (
        <div className="space-y-3">
          <div>
            <Badge className="mb-1">Room</Badge>
            <Input
              value={room.name}
              onChange={(e) =>
                updateRoom(selectedFloor.id, room.id, { name: e.target.value })
              }
            />
            <p className="text-[11px] text-zinc-400 mt-1 font-mono">
              {wFt.toFixed(1)}&apos; × {dFt.toFixed(1)}&apos; ({Math.round(wFt * dFt)} sq ft)
            </p>
          </div>

          <div className="space-y-1">
            <Label>Flooring Material</Label>
            <select
              value={room.floorMaterial}
              onChange={(e) =>
                updateRoom(selectedFloor.id, room.id, {
                  floorMaterial: e.target.value as InteriorFloorMaterialType,
                })
              }
              className="w-full h-7 rounded border border-zinc-700 bg-zinc-900 px-2 text-xs text-zinc-100"
            >
              <option value="marble">Polished Marble</option>
              <option value="wood_plank">Hardwood Planks</option>
              <option value="ceramic_tile">Ceramic Tiles</option>
              <option value="bathroom_tile">Bathroom Tiles</option>
              <option value="granite">Granite Stone</option>
              <option value="concrete_paver">Concrete Pavers</option>
              <option value="carpet">Woven Carpet</option>
            </select>
          </div>

          <div className="space-y-1">
            <Label>Flooring Tint</Label>
            <input
              type="color"
              value={room.floorColor}
              onChange={(e) =>
                updateRoom(selectedFloor.id, room.id, { floorColor: e.target.value })
              }
              className="h-7 w-full rounded border border-zinc-700 bg-zinc-900 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between">
            <Label>False Ceiling + Cove LED</Label>
            <Switch
              checked={room.hasFalseCeiling}
              onCheckedChange={(checked) =>
                updateRoom(selectedFloor.id, room.id, { hasFalseCeiling: checked })
              }
            />
          </div>
        </div>
      );
    }

    if (selectedObject.kind === "wall") {
      const wall = selectedFloor.walls.find((w) => w.id === selectedObject.id);
      if (!wall) return null;
      const len = Math.hypot(
        wall.end[0] - wall.start[0],
        wall.end[1] - wall.start[1]
      );

      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <Badge className="mb-1">
                {wall.isExternal ? "External Wall" : "Partition Wall"}
              </Badge>
              <div className="text-xs font-mono text-zinc-200">
                Length: {mToFt(len).toFixed(1)} ft ({len.toFixed(2)} m)
              </div>
            </div>
            <Button
              variant="destructive"
              size="icon-sm"
              onClick={() => deleteWall(selectedFloor.id, wall.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label>Height (m)</Label>
              <Input
                type="number"
                step="0.1"
                value={Number(wall.height.toFixed(2))}
                onChange={(e) =>
                  updateWall(selectedFloor.id, wall.id, {
                    height: Math.max(1.5, parseFloat(e.target.value) || 3.05),
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Thickness (m)</Label>
              <Input
                type="number"
                step="0.02"
                value={Number(wall.thickness.toFixed(3))}
                onChange={(e) =>
                  updateWall(selectedFloor.id, wall.id, {
                    thickness: Math.max(0.08, parseFloat(e.target.value) || 0.2),
                  })
                }
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label>Wall Surface Color</Label>
            <input
              type="color"
              value={
                wall.isExternal
                  ? wall.color ?? project.exterior.wallColor
                  : wall.interiorColor ?? "#f2eee7"
              }
              onChange={(e) =>
                updateWall(
                  selectedFloor.id,
                  wall.id,
                  wall.isExternal
                    ? { color: e.target.value }
                    : { interiorColor: e.target.value }
                )
              }
              className="h-7 w-full rounded border border-zinc-700 bg-zinc-900 cursor-pointer"
            />
          </div>
        </div>
      );
    }

    if (selectedObject.kind === "opening") {
      const op = selectedFloor.openings.find((o) => o.id === selectedObject.id);
      if (!op) return null;

      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <Badge className="mb-1 capitalize">{op.type}</Badge>
              <h4 className="text-xs font-semibold text-zinc-100 capitalize">
                {op.variant.replace("_", " ")}
              </h4>
            </div>
            <Button
              variant="destructive"
              size="icon-sm"
              onClick={() => deleteOpening(selectedFloor.id, op.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label>Width (m)</Label>
              <Input
                type="number"
                step="0.1"
                value={op.width}
                onChange={(e) =>
                  updateOpening(selectedFloor.id, op.id, {
                    width: Math.max(0.5, parseFloat(e.target.value) || 1),
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Height (m)</Label>
              <Input
                type="number"
                step="0.1"
                value={op.height}
                onChange={(e) =>
                  updateOpening(selectedFloor.id, op.id, {
                    height: Math.max(0.5, parseFloat(e.target.value) || 2),
                  })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label>Frame Color</Label>
              <input
                type="color"
                value={op.frameColor}
                onChange={(e) =>
                  updateOpening(selectedFloor.id, op.id, {
                    frameColor: e.target.value,
                  })
                }
                className="h-7 w-full rounded border border-zinc-700 bg-zinc-900 cursor-pointer"
              />
            </div>
            <div className="space-y-1">
              <Label>Panel / Glass</Label>
              <input
                type="color"
                value={op.panelColor}
                onChange={(e) =>
                  updateOpening(selectedFloor.id, op.id, {
                    panelColor: e.target.value,
                  })
                }
                className="h-7 w-full rounded border border-zinc-700 bg-zinc-900 cursor-pointer"
              />
            </div>
          </div>
        </div>
      );
    }

    if (selectedObject.kind === "staircase") {
      const stair = selectedFloor.staircases.find(
        (s) => s.id === selectedObject.id
      );
      if (!stair) return null;

      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Badge>Staircase</Badge>
            <Button
              variant="destructive"
              size="icon-sm"
              onClick={() => deleteStaircase(selectedFloor.id, stair.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="space-y-1">
            <Label>Style</Label>
            <select
              value={stair.style}
              onChange={(e) =>
                updateStaircase(selectedFloor.id, stair.id, {
                  style: e.target.value as "straight" | "l_shaped" | "u_shaped",
                })
              }
              className="w-full h-7 rounded border border-zinc-700 bg-zinc-900 px-2 text-xs text-zinc-100"
            >
              <option value="l_shaped">L-Shaped with Landing</option>
              <option value="straight">Straight Flight</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label>Tread Timber Color</Label>
            <input
              type="color"
              value={stair.materialColor}
              onChange={(e) =>
                updateStaircase(selectedFloor.id, stair.id, {
                  materialColor: e.target.value,
                })
              }
              className="h-7 w-full rounded border border-zinc-700 bg-zinc-900 cursor-pointer"
            />
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <aside
      className={cn(
        "h-full w-72 max-w-[88vw] shrink-0 flex-col border-l border-[#282b31] bg-[#0f1012] overflow-y-auto select-none lg:w-64 lg:max-w-none",
        mobileOpen
          ? "flex absolute inset-y-0 right-0 z-40 shadow-2xl lg:static lg:z-auto lg:shadow-none"
          : "hidden",
        !desktopCollapsed && "lg:flex",
        desktopCollapsed && !mobileOpen && "lg:hidden"
      )}
    >
      <div className="flex items-center justify-between border-b border-[#282b31] px-3 py-2 lg:hidden">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#f4f2ec]">
          Scene &amp; Inspector
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector panel"
          className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-[#8f8e87] hover:bg-[#1d2026] hover:text-[#f4f2ec] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* 2-Tab Workbench Switcher */}
      <div
        role="tablist"
        aria-label="Right sidebar panels"
        className="grid shrink-0 grid-cols-2 border-b border-[#282b31] bg-[#16181c]"
      >
        {(
          [
            { id: "scene", label: "Scene" },
            { id: "inspector", label: "Inspector" },
          ] as const
        ).map((t) => {
          const active = panelTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setPanelTab(t.id)}
              style={active ? { borderBottomColor: "var(--site-accent, #f59e0b)" } : undefined}
              className={cn(
                "flex h-9 items-center justify-center gap-1.5 border-b-2 text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer",
                active
                  ? "bg-[#0f1012] font-semibold text-[#f4f2ec]"
                  : "border-transparent text-[#8f8e87] hover:text-[#f4f2ec]"
              )}
            >
              {t.label}
              {t.id === "inspector" && selectedObject && (
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: "var(--site-accent, #f59e0b)" }}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {panelTab === "inspector" ? (
          <div className="space-y-2.5">{renderInspector()}</div>
        ) : (
          <>
            {/* Lighting & Atmosphere Controls */}
            <div className="space-y-3">
              <h3 className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#f4f2ec]">
                Lighting &amp; Atmosphere
              </h3>

              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: "day", label: "Day", icon: Sun },
                    { id: "evening", label: "Even", icon: CloudSun },
                    { id: "sunset", label: "Dusk", icon: Sunset },
                    { id: "night", label: "Night", icon: Moon },
                  ] as { id: LightingPreset; label: string; icon: React.ElementType }[]
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = project.lighting.preset === mode.id;
                  return (
                    <button
                      key={mode.id}
                      onClick={() => {
                        setSunPlaying(false);
                        setLightingPreset(mode.id);
                      }}
                      style={
                        active
                          ? {
                              backgroundColor: "var(--site-accent, #f59e0b)",
                              color: "var(--site-accent-ink, #111214)",
                            }
                          : undefined
                      }
                      className={`flex flex-col items-center gap-0.5 rounded-sm py-1.5 text-[10px] font-medium transition-colors cursor-pointer ${
                        active ? "font-semibold" : "bg-[#16181c] text-[#c8c6be] hover:bg-[#1d2026]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {mode.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <Label>Sun Azimuth</Label>
                  <span
                    className="text-[10.5px] font-mono tabular-nums"
                    style={{ color: "var(--site-accent-text, #fbbf24)" }}
                  >
                    {project.lighting.sunAzimuth}°
                  </span>
                </div>
                <Slider
                  value={[project.lighting.sunAzimuth]}
                  min={0}
                  max={360}
                  step={2}
                  onValueChange={([v]) => {
                    setSunPlaying(false);
                    updateLighting({
                      sunAzimuth: v,
                      sunStudy: sunStudy ? { ...sunStudy, enabled: false } : undefined,
                    });
                  }}
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <Label>Sun Elevation</Label>
                  <span
                    className="text-[10.5px] font-mono tabular-nums"
                    style={{ color: "var(--site-accent-text, #fbbf24)" }}
                  >
                    {project.lighting.sunElevation}°
                  </span>
                </div>
                <Slider
                  value={[project.lighting.sunElevation]}
                  min={5}
                  max={85}
                  step={1}
                  onValueChange={([v]) => {
                    setSunPlaying(false);
                    updateLighting({
                      sunElevation: v,
                      sunStudy: sunStudy ? { ...sunStudy, enabled: false } : undefined,
                    });
                  }}
                />
              </div>

              {/* Real Lat/Lng Sun-Path & Shadow Scrubber */}
              <div className="space-y-2.5 rounded-sm border border-[#282b31] bg-[#16181c] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#f4f2ec]">
                      <Compass className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
                      <span className="truncate">Real Sun Path</span>
                    </div>
                    <div className="truncate text-[9.5px] text-[#8f8e87]">
                      {solarCoords.label} · N {northAngleDeg}°
                    </div>
                  </div>
                  <Switch
                    checked={sunStudyEnabled}
                    onCheckedChange={(checked) => {
                      if (!checked) {
                        setSunPlaying(false);
                        updateLighting({
                          sunStudy: { enabled: false, dayOfYear: sunStudyDay, localHour: sunStudyHour },
                        });
                      } else {
                        applySolarTime(sunStudyDay, sunStudyHour);
                      }
                    }}
                  />
                </div>

                {sunStudyEnabled && (
                  <>
                    <div className="grid grid-cols-4 gap-1">
                      {seasonPresets.map((sp) => {
                        const active = Math.abs(sunStudyDay - sp.dayOfYear) <= 1;
                        return (
                          <button
                            key={sp.id}
                            type="button"
                            onClick={() => applySolarTime(sp.dayOfYear, sunStudyHour)}
                            className={cn(
                              "rounded-sm px-1 py-1 text-[9.5px] font-medium cursor-pointer",
                              active
                                ? "bg-[#282b31] text-[#f4f2ec] border border-[var(--site-accent,#f59e0b)]/60"
                                : "bg-[#0f1012] text-[#8f8e87] hover:text-[#f4f2ec]"
                            )}
                          >
                            {sp.label}
                          </button>
                        );
                      })}
                    </div>

                    <input
                      type="date"
                      value={dayOfYearToIsoDate(sunStudyDay)}
                      onChange={(e) => applySolarTime(isoDateToDayOfYear(e.target.value), sunStudyHour)}
                      aria-label="Sun study date"
                      className="h-7 w-full rounded-sm border border-[#282b31] bg-[#0f1012] px-2 font-mono text-[10.5px] text-[#f4f2ec]"
                    />

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10.5px] text-[#f4f2ec] tabular-nums">
                          {formatDayOfYear(sunStudyDay)} · {formatSolarHour(sunStudyHour)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSunPlaying((p) => !p)}
                          aria-label={sunPlaying ? "Pause sun sweep" : "Play sun sweep"}
                          className="inline-flex h-6 items-center gap-1 rounded-sm border border-[#282b31] bg-[#0f1012] px-2 text-[10px] font-medium text-[#f4f2ec] hover:bg-[#1d2026] cursor-pointer"
                        >
                          {sunPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                          {sunPlaying ? "Pause" : "Sweep"}
                        </button>
                      </div>
                      <Slider
                        value={[sunStudyHour]}
                        min={5}
                        max={19.5}
                        step={0.25}
                        onValueChange={([h]) => applySolarTime(sunStudyDay, h)}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 font-mono text-[9.5px] text-[#c8c6be]">
                      <div className="rounded-sm bg-[#0f1012] px-1.5 py-1">
                        <div className="text-[#8f8e87]">Altitude</div>
                        <div className={currentSolar.isDaylight ? "text-[#f4f2ec]" : "text-amber-300"}>
                          {currentSolar.isDaylight ? `${currentSolar.altitudeDeg}°` : "Night"}
                        </div>
                      </div>
                      <div className="rounded-sm bg-[#0f1012] px-1.5 py-1">
                        <div className="text-[#8f8e87]">Azimuth</div>
                        <div className="text-[#f4f2ec]">
                          {Math.round(currentSolar.compassAzimuthDeg)}° {currentSolar.cardinalLabel}
                        </div>
                      </div>
                      <div className="col-span-2 rounded-sm bg-[#0f1012] px-1.5 py-1 flex justify-between">
                        <span className="text-[#8f8e87]">Sunrise {formatSolarHour(currentSolar.sunriseHour)}</span>
                        <span className="text-[#8f8e87]">Sunset {formatSolarHour(currentSolar.sunsetHour)}</span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <Label className="text-[#c8c6be]">Interior LED Lights</Label>
                <Switch
                  checked={project.lighting.interiorLightsOn}
                  onCheckedChange={(checked) =>
                    updateLighting({ interiorLightsOn: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <Label className="text-[#c8c6be]">Outdoor &amp; Car Lights</Label>
                <Switch
                  checked={project.lighting.exteriorLightsOn}
                  onCheckedChange={(checked) =>
                    updateLighting({ exteriorLightsOn: checked })
                  }
                />
              </div>
            </div>

            <Separator />

            {/* Section Cut & Rendering Quality */}
            <div className="space-y-3">
              <h3 className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#f4f2ec]">
                Section Cut &amp; Quality
              </h3>

              <div className="flex items-center justify-between">
                <Label className="text-[#c8c6be]">Enable Section Cut</Label>
                <Switch
                  checked={view.sectionCutEnabled}
                  onCheckedChange={(checked) => setView({ sectionCutEnabled: checked })}
                />
              </div>

              {view.sectionCutEnabled && (
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <Label>Cut Elevation</Label>
                    <span
                      className="text-[10.5px] font-mono tabular-nums"
                      style={{ color: "var(--site-accent-text, #fbbf24)" }}
                    >
                      {mToFt(view.sectionCutHeight).toFixed(1)} ft
                    </span>
                  </div>
                  <Slider
                    value={[view.sectionCutHeight]}
                    min={0.5}
                    max={10}
                    step={0.1}
                    onValueChange={([v]) => setView({ sectionCutHeight: v })}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Rendering Quality</Label>
                <div className="grid grid-cols-4 gap-1">
                  {(["low", "medium", "high", "ultra"] as RenderQuality[]).map((q) => {
                    const active = view.renderQuality === q;
                    return (
                      <button
                        key={q}
                        onClick={() => setView({ renderQuality: q })}
                        style={
                          active
                            ? {
                                backgroundColor: "var(--site-accent, #f59e0b)",
                                color: "var(--site-accent-ink, #111214)",
                              }
                            : undefined
                        }
                        className={`rounded-sm py-1 text-[10px] font-medium capitalize cursor-pointer ${
                          active
                            ? "font-semibold"
                            : "bg-[#16181c] text-[#8f8e87] hover:bg-[#1d2026] hover:text-[#f4f2ec]"
                        }`}
                      >
                        {q}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <Label>Colour Look</Label>
                  {view.renderQuality === "low" && (
                    <span className="text-[10px] text-[#8f8e87]">Medium quality and up</span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {(Object.keys(COLOR_GRADES) as ColorGrade[]).map((g) => {
                    const active = view.colorGrade === g;
                    return (
                      <button
                        key={g}
                        disabled={view.renderQuality === "low"}
                        onClick={() => setView({ colorGrade: g })}
                        style={
                          active
                            ? {
                                backgroundColor: "var(--site-accent, #f59e0b)",
                                color: "var(--site-accent-ink, #111214)",
                              }
                            : undefined
                        }
                        className={`rounded-sm py-1 text-[10px] font-medium cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                          active
                            ? "font-semibold"
                            : "bg-[#16181c] text-[#8f8e87] hover:bg-[#1d2026] hover:text-[#f4f2ec]"
                        }`}
                      >
                        {COLOR_GRADES[g].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <Label className="text-[#c8c6be]">Lens Vignette</Label>
                <Switch
                  checked={view.vignette}
                  disabled={view.renderQuality === "low"}
                  onCheckedChange={(checked) => setView({ vignette: checked })}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
