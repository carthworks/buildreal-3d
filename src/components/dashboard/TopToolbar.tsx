"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Box,
  Camera,
  Download,
  Eraser,
  FolderOpen,
  Footprints,
  Layers,
  PencilLine,
  Presentation,
  Redo2,
  Save,
  Scissors,
  Settings,
  Undo2,
  Building2,
  Calculator,
  Film,
} from "lucide-react";
import { useBuildingStore } from "@/store/useBuildingStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { Button } from "@/components/ui/button";
import { exportHighResPNG } from "@/lib/exportManager";

interface TopToolbarProps {
  onOpenProjects: () => void;
  onOpenExport: () => void;
  onOpenAnalysis?: () => void;
  onOpenVideo?: () => void;
  onOpenWelcome?: () => void;
  onQuickSave: () => Promise<void>;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  onOpenProjects,
  onOpenExport,
  onOpenVideo,
  onOpenAnalysis,
  onOpenWelcome,
  onQuickSave,
}) => {
  const project = useBuildingStore((s) => s.project);
  const historyLen = useBuildingStore((s) => s.history.length);
  const futureLen = useBuildingStore((s) => s.future.length);
  const undo = useBuildingStore((s) => s.undo);
  const redo = useBuildingStore((s) => s.redo);
  const setProjectName = useBuildingStore((s) => s.setProjectName);
  const view = useBuildingStore((s) => s.view);
  const setView = useBuildingStore((s) => s.setView);
  const setShow2DEditor = useBuildingStore((s) => s.setShow2DEditor);
  const startFromScratch = useBuildingStore((s) => s.startFromScratch);
  const setStatusMessage = useBuildingStore((s) => s.setStatusMessage);
  const settings = useSettingsStore((s) => s.settings);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(project.name);

  const commitName = () => {
    setEditingName(false);
    const trimmed = nameDraft.trim();
    if (trimmed && trimmed !== project.name) {
      setProjectName(trimmed);
    }
  };

  const handleRenderCapture = async () => {
    const ok = await exportHighResPNG(
      `${project.name.toLowerCase().replace(/\s+/g, "-")}-render`
    );
    setStatusMessage(
      ok
        ? "Exported branded high-resolution PNG render"
        : "3D viewport not ready yet"
    );
  };

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-800/90 bg-zinc-950/95 px-3 select-none">
      {/* Left: Brand & Project Title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-2 pr-2 border-r border-zinc-800">
          {settings.logoDataUrl ? (
            <img
              src={settings.logoDataUrl}
              alt={settings.brandName}
              className="h-7 w-7 rounded-md object-cover border border-zinc-700"
            />
          ) : (
            <div
              className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-950 shadow"
              style={{ backgroundColor: settings.brandColor || "#f59e0b" }}
            >
              <Building2 className="h-4 w-4 stroke-[2.4]" />
            </div>
          )}
          <div className="leading-tight hidden sm:block">
            <div className="text-xs font-bold tracking-tight text-zinc-100">
              {settings.brandName || "BuildReal"}{" "}
              <span style={{ color: settings.brandColor || "#f59e0b" }}>
                {settings.brandAccentText}
              </span>
            </div>
            <div className="text-[9px] uppercase tracking-widest text-zinc-500">
              {settings.brandTagline || "ArchViz Studio"}
            </div>
          </div>
        </div>

        {/* Editable Project Name */}
        {editingName ? (
          <input
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => e.key === "Enter" && commitName()}
            className="h-7 w-48 rounded border border-amber-500/70 bg-zinc-900 px-2 text-xs font-medium text-zinc-100 outline-none"
          />
        ) : (
          <button
            onClick={() => {
              setNameDraft(project.name);
              setEditingName(true);
            }}
            title="Click to rename project"
            className="flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-900 truncate max-w-[200px] cursor-pointer"
          >
            <span className="truncate">{project.name}</span>
            <PencilLine className="h-3 w-3 text-zinc-500 shrink-0" />
          </button>
        )}

        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5 pl-1 border-l border-zinc-800">
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={historyLen === 0}
            onClick={undo}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={futureLen === 0}
            onClick={redo}
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Center: Floor Visibility & Selection Bar */}
      <div className="hidden lg:flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/90 p-0.5">
        {project.floors.map((fl, idx) => {
          const active =
            view.floorVisibility === "isolated" &&
            view.activeFloorIndex === idx;
          return (
            <button
              key={fl.id}
              onClick={() =>
                setView({
                  floorVisibility: "isolated",
                  activeFloorIndex: idx,
                })
              }
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-amber-500 text-zinc-950"
                  : "text-zinc-300 hover:bg-zinc-800 hover:text-white"
              }`}
            >
              {fl.name}
            </button>
          );
        })}
        <button
          onClick={() => setView({ floorVisibility: "all" })}
          className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
            view.floorVisibility === "all"
              ? "bg-amber-500 text-zinc-950"
              : "text-zinc-300 hover:bg-zinc-800 hover:text-white"
          }`}
        >
          All Floors
        </button>
        <button
          onClick={() => setView({ floorVisibility: "exploded" })}
          className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
            view.floorVisibility === "exploded"
              ? "bg-amber-500 text-zinc-950"
              : "text-zinc-300 hover:bg-zinc-800 hover:text-white"
          }`}
        >
          <Layers className="h-3 w-3" />
          Exploded
        </button>
      </div>

      {/* Right: View Modes, Save, Export & Render */}
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          onClick={() => startFromScratch(false)}
          title="Clear scene to empty plot (Undo with Ctrl+Z)"
        >
          <Eraser className="h-3.5 w-3.5 text-amber-400" />
          <span className="hidden sm:inline">Clear</span>
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setShow2DEditor(true)}
          title="Edit 2D Floor Plan & Scale"
          className="hidden xl:inline-flex"
        >
          2D Plan
        </Button>

        <Button
          variant={view.projection === "orthographic" ? "default" : "outline"}
          size="sm"
          onClick={() =>
            setView({
              projection:
                view.projection === "perspective"
                  ? "orthographic"
                  : "perspective",
            })
          }
          title="Toggle Perspective / Orthographic Projection"
          className="hidden md:inline-flex"
        >
          <Box className="h-3.5 w-3.5" />
          {view.projection === "perspective" ? "Persp" : "Ortho"}
        </Button>

        <Button
          variant={view.sectionCutEnabled ? "default" : "outline"}
          size="sm"
          onClick={() =>
            setView({ sectionCutEnabled: !view.sectionCutEnabled })
          }
          title="Horizontal Section Cut"
          className="hidden md:inline-flex"
        >
          <Scissors className="h-3.5 w-3.5" />
          Cut
        </Button>

        <Button
          variant={view.cameraMode === "walkthrough" ? "default" : "outline"}
          size="sm"
          onClick={() =>
            setView({
              cameraMode:
                view.cameraMode === "walkthrough" ? "orbit" : "walkthrough",
            })
          }
          title="First-Person Walkthrough (WASD + Mouse)"
        >
          <Footprints className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Walk</span>
        </Button>

        <div className="h-5 w-px bg-zinc-800 mx-0.5" />

        <Button variant="ghost" size="sm" onClick={onOpenProjects} title="Open Saved Projects">
          <FolderOpen className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Projects</span>
        </Button>

        <Button variant="outline" size="sm" onClick={onQuickSave} title="Save Project">
          <Save className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Save</span>
        </Button>

        {onOpenAnalysis && (
          <Button variant="outline" size="sm" onClick={onOpenAnalysis} title="Cost estimate (BOQ) and Vastu check">
            <Calculator className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">Estimate &amp; Vastu</span>
          </Button>
        )}

        <Button variant="outline" size="sm" onClick={onOpenExport} title="Export drawings, renders and 3D models">
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Export</span>
        </Button>

        <Button variant="default" size="sm" onClick={handleRenderCapture} title="Capture High-Resolution PNG Render">
          <Camera className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Render</span>
        </Button>

        {onOpenVideo && (
          <Button variant="outline" size="sm" onClick={onOpenVideo} title="Drone orbit and day-to-night videos for Reels, Shorts and YouTube">
            <Film className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">Video</span>
          </Button>
        )}

        {onOpenWelcome && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onOpenWelcome}
            title="Welcome Tour Slides"
          >
            <Presentation className="h-3.5 w-3.5" />
          </Button>
        )}

        <Link href="/how-to" title="How-To User Guide">
          <Button variant="ghost" size="sm">
            <BookOpen className="h-3.5 w-3.5" />
            <span className="hidden 2xl:inline">How To</span>
          </Button>
        </Link>

        <Link href="/settings" title="Brand, Designer & Page Settings">
          <Button variant="ghost" size="icon-sm">
            <Settings className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>
    </header>
  );
};
