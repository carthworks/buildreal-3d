"use client";

import React from "react";
import {
  Compass,
  Eye,
  Grid,
  Ruler,
  Tag,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useBuildingStore } from "@/store/useBuildingStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { CameraPreset } from "@/types/building";
import { Button } from "@/components/ui/button";

const CAMERA_PRESETS: { id: CameraPreset; label: string }[] = [
  { id: "exterior", label: "Exterior" },
  { id: "interior", label: "Interior" },
  { id: "top", label: "Top" },
  { id: "front", label: "Front" },
  { id: "side", label: "Side" },
  { id: "isometric", label: "Iso" },
];

export const BottomToolbar: React.FC = () => {
  const project = useBuildingStore((s) => s.project);
  const view = useBuildingStore((s) => s.view);
  const statusMessage = useBuildingStore((s) => s.statusMessage);
  const setView = useBuildingStore((s) => s.setView);
  const triggerCameraPreset = useBuildingStore((s) => s.triggerCameraPreset);
  const triggerZoom = useBuildingStore((s) => s.triggerZoom);
  const clearMeasurements = useBuildingStore((s) => s.clearMeasurements);
  const settings = useSettingsStore((s) => s.settings);

  const creditText =
    settings.footerCreditText?.trim() ||
    `Designed by ${settings.designerName || "Principal Architect"}${
      settings.firmName ? ` • ${settings.firmName}` : ""
    }`;

  const totalWalls = project.floors.reduce((s, f) => s + f.walls.length, 0);
  const totalRooms = project.floors.reduce((s, f) => s + f.rooms.length, 0);
  const totalFurniture = project.floors.reduce(
    (s, f) => s + f.furniture.length,
    0
  );

  return (
    <footer className="flex h-10 shrink-0 items-center justify-between gap-2 border-t border-zinc-800/90 bg-zinc-950/95 px-2 sm:px-3 text-[11px] select-none">
      {/* Camera Presets */}
      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
        <Compass className="h-3.5 w-3.5 shrink-0 text-amber-400 mr-1 hidden sm:block" />
        {CAMERA_PRESETS.map((preset) => (
          <button
            key={preset.id}
            onClick={() => triggerCameraPreset(preset.id)}
            className={`shrink-0 min-h-[30px] sm:min-h-0 rounded px-2.5 sm:px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
              view.cameraMode === "orbit" && view.cameraPreset === preset.id
                ? "bg-amber-500 text-zinc-950"
                : "text-zinc-300 hover:bg-zinc-800 hover:text-white"
            }`}
          >
            {preset.label}
          </button>
        ))}

        <div className="h-4 w-px shrink-0 bg-zinc-800 mx-1" />

        {/* Zoom Controls */}
        <Button
          variant="ghost"
          size="icon-sm"
          className="shrink-0"
          onClick={() => triggerZoom(1)}
          title="Zoom In"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="shrink-0"
          onClick={() => triggerZoom(-1)}
          title="Zoom Out"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </Button>

        <div className="h-4 w-px shrink-0 bg-zinc-800 mx-1" />

        {/* Measurement & Overlay Tools */}
        <Button
          variant={view.measureMode ? "default" : "ghost"}
          size="sm"
          className="shrink-0"
          onClick={() => setView({ measureMode: !view.measureMode })}
          title="Measure 3D Distance"
        >
          <Ruler className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Measure</span>
        </Button>

        {view.measurements.length > 0 && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="shrink-0"
            onClick={clearMeasurements}
            title="Clear Measurements"
          >
            <Trash2 className="h-3.5 w-3.5 text-red-400" />
          </Button>
        )}

        <Button
          variant={view.showRoomLabels ? "secondary" : "ghost"}
          size="sm"
          onClick={() => setView({ showRoomLabels: !view.showRoomLabels })}
          title="Toggle Room Labels"
          className="hidden shrink-0 lg:inline-flex"
        >
          <Tag className="h-3.5 w-3.5" />
          Labels
        </Button>

        <Button
          variant={view.showGrid ? "secondary" : "ghost"}
          size="sm"
          onClick={() => setView({ showGrid: !view.showGrid })}
          title="Toggle Site Grid"
          className="hidden shrink-0 lg:inline-flex"
        >
          <Grid className="h-3.5 w-3.5" />
          Grid
        </Button>
      </div>

      {/* Live Rendering Status */}
      <div className="flex shrink-0 items-center gap-3 text-zinc-400">
        <span className="hidden 2xl:inline truncate max-w-[240px] text-zinc-400 border-r border-zinc-800 pr-3">
          {creditText}
        </span>
        <span className="hidden xl:inline truncate max-w-[280px] text-zinc-300">
          {statusMessage}
        </span>
        <div className="hidden md:flex items-center gap-2 font-mono text-[10px] text-zinc-500">
          <span>{project.floors.length}F</span>
          <span>•</span>
          <span>{totalWalls}W</span>
          <span>•</span>
          <span>{totalRooms}R</span>
          <span>•</span>
          <span>{totalFurniture}Obj</span>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400 border border-emerald-500/30">
          <Eye className="h-3 w-3" />
          PBR {view.renderQuality.toUpperCase()}
        </span>
      </div>
    </footer>
  );
};
