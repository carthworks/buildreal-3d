"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Box,
  Building2,
  Calculator,
  Camera,
  Download,
  Eraser,
  Film,
  FolderOpen,
  Footprints,
  HelpCircle,
  Home,
  Layers,
  MapPin,
  PanelLeft,
  PanelRight,
  PencilLine,
  PenSquare,
  Presentation,
  Redo2,
  Save,
  Scissors,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Undo2,
} from "lucide-react";
import { useBuildingStore } from "@/store/useBuildingStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { Button } from "@/components/ui/button";
import { DropdownMenu, type MenuItem } from "@/components/ui/menu";
import { buildExportFileBase } from "@/lib/exportFilename";
import { captureHighResPNG } from "@/lib/exportManager";
import type { ShareableMedia } from "@/lib/shareMedia";
import { cn } from "@/lib/utils";

interface TopToolbarProps {
  onOpenProjects: () => void;
  onOpenExport: () => void;
  onOpenAnalysis?: () => void;
  onOpenAgents?: () => void;
  onOpenSiteLocation?: () => void;
  onOpenVideo?: () => void;
  onOpenWelcome?: () => void;
  onQuickSave: () => Promise<void>;
  onRenderedImage?: (media: ShareableMedia) => void;
  mobilePanel?: "left" | "right" | null;
  leftCollapsed?: boolean;
  rightCollapsed?: boolean;
  onToggleLeftPanel?: () => void;
  onToggleRightPanel?: () => void;
}

const Divider = () => <div className="mx-1 h-5 w-px shrink-0 bg-[#282b31]" aria-hidden="true" />;

/** One button inside a joined group of view tools. */
const ToolButton: React.FC<{
  active?: boolean;
  onClick: () => void;
  title: string;
  icon: React.ElementType;
  label: string;
}> = ({ active, onClick, title, icon: Icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    aria-label={label}
    aria-pressed={active}
    style={
      active
        ? {
            backgroundColor: "var(--site-accent, #f59e0b)",
            color: "var(--site-accent-ink, #111214)",
          }
        : undefined
    }
    className={cn(
      "inline-flex h-8 items-center gap-1.5 rounded-sm px-2.5 text-[11.5px] font-medium transition-colors cursor-pointer",
      active ? "font-semibold" : "text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec]"
    )}
  >
    <Icon className="h-3.5 w-3.5" />
    <span className="hidden xl:inline">{label}</span>
  </button>
);

export const TopToolbar: React.FC<TopToolbarProps> = ({
  onOpenProjects,
  onOpenExport,
  onOpenVideo,
  onOpenAnalysis,
  onOpenAgents,
  onOpenSiteLocation,
  onOpenWelcome,
  onQuickSave,
  onRenderedImage,
  mobilePanel = null,
  leftCollapsed = false,
  rightCollapsed = false,
  onToggleLeftPanel,
  onToggleRightPanel,
}) => {
  const router = useRouter();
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
  const accent = settings.brandColor || "#f59e0b";

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(project.name);

  const commitName = () => {
    setEditingName(false);
    const trimmed = nameDraft.trim();
    if (trimmed && trimmed !== project.name) setProjectName(trimmed);
  };

  const startRename = () => {
    setNameDraft(project.name);
    setEditingName(true);
  };

  const handleRenderCapture = async () => {
    const captured = await captureHighResPNG(buildExportFileBase(settings, project.name, "render"));
    if (!captured) {
      setStatusMessage("3D viewport not ready yet");
      return;
    }
    const a = document.createElement("a");
    a.href = captured.url;
    a.download = captured.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setStatusMessage(`Exported ${captured.filename}`);
    if (onRenderedImage) {
      onRenderedImage({
        kind: "image",
        blob: captured.blob,
        url: captured.url,
        filename: captured.filename,
        projectName: project.name,
        sizeBytes: captured.blob.size,
      });
    } else {
      setTimeout(() => URL.revokeObjectURL(captured.url), 1000);
    }
  };

  // Floors: one dropdown that scales to any number of floors.
  const floorLabel =
    view.floorVisibility === "exploded"
      ? "Exploded"
      : view.floorVisibility === "all"
      ? "All floors"
      : project.floors[view.activeFloorIndex]?.name ?? "Floor";

  const floorItems: MenuItem[] = [
    { type: "label", label: "Show" },
    ...project.floors.map(
      (fl, idx): MenuItem => ({
        label: fl.name,
        checked: view.floorVisibility === "isolated" && view.activeFloorIndex === idx,
        onSelect: () => setView({ floorVisibility: "isolated", activeFloorIndex: idx }),
      })
    ),
    { type: "divider" },
    { label: "All floors", checked: view.floorVisibility === "all", onSelect: () => setView({ floorVisibility: "all" }) },
    {
      label: "Exploded",
      hint: "Floors pulled apart to see each level",
      checked: view.floorVisibility === "exploded",
      onSelect: () => setView({ floorVisibility: "exploded" }),
    },
  ];

  const projectItems: MenuItem[] = [
    { label: "Rename", icon: PencilLine, onSelect: startRename },
    { label: "Open projects…", icon: FolderOpen, onSelect: onOpenProjects },
    { label: "Save", icon: Save, shortcut: "Ctrl+S", onSelect: () => void onQuickSave() },
    { type: "divider" },
    { label: "Undo", icon: Undo2, shortcut: "Ctrl+Z", disabled: historyLen === 0, onSelect: undo },
    { label: "Redo", icon: Redo2, shortcut: "Ctrl+Y", disabled: futureLen === 0, onSelect: redo },
    { type: "divider" },
    {
      label: "Clear to empty plot",
      hint: "Removes every floor. Ctrl+Z brings it back.",
      icon: Eraser,
      danger: true,
      onSelect: () => startFromScratch(false),
    },
  ];

  const viewToolItems: MenuItem[] = [
    { type: "label", label: "View tools" },
    { label: "2D Plan", icon: PenSquare, onSelect: () => setShow2DEditor(true) },
    {
      label: "Walkthrough",
      icon: Footprints,
      checked: view.cameraMode === "walkthrough",
      onSelect: () => setView({ cameraMode: view.cameraMode === "walkthrough" ? "orbit" : "walkthrough" }),
    },
    {
      label: "Section Cut",
      icon: Scissors,
      checked: view.sectionCutEnabled,
      onSelect: () => setView({ sectionCutEnabled: !view.sectionCutEnabled }),
    },
    {
      label: view.projection === "perspective" ? "Orthographic View" : "Perspective View",
      icon: Box,
      checked: view.projection === "orthographic",
      onSelect: () => setView({ projection: view.projection === "perspective" ? "orthographic" : "perspective" }),
    },
  ];

  const navigateAway = (href: string) => {
    if (historyLen > 0 && !window.confirm("Leave 3D Studio? Unsaved changes may be lost.")) {
      return;
    }
    router.push(href);
  };

  const helpItems: MenuItem[] = [
    { label: "Home & updates", icon: Home, onSelect: () => navigateAway("/") },
    { label: "How-to guide", icon: BookOpen, onSelect: () => navigateAway("/how-to") },
    ...(onOpenWelcome ? [{ label: "Welcome tour", icon: Presentation, onSelect: onOpenWelcome } as MenuItem] : []),
  ];

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[#282b31] bg-[#0f1012]/95 px-3 select-none">
      {/* 1 · Brand, project, history */}
      <div className="flex min-w-0 items-center gap-1">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-sm pr-1.5 py-0.5 transition-opacity hover:opacity-85"
          title="BuildReal 3D Home & Latest Updates"
        >
          {settings.logoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={settings.logoDataUrl} alt={settings.brandName} className="h-7 w-7 rounded-sm border border-[#3d424b] object-cover" />
          ) : (
            <div
              className="flex h-7 w-7 items-center justify-center rounded-sm"
              style={{
                backgroundColor: "var(--site-accent, #f59e0b)",
                color: "var(--site-accent-ink, #111214)",
              }}
            >
              <Building2 className="h-4 w-4 stroke-[2.4]" />
            </div>
          )}
          <span className="hidden whitespace-nowrap font-display text-xs font-bold tracking-tight text-[#f4f2ec] 2xl:inline">
            {settings.brandName || "BuildReal"} <span style={{ color: "var(--site-accent-text, #fbbf24)" }}>{settings.brandAccentText}</span>
          </span>
        </Link>

        {onToggleLeftPanel && (
          <button
            type="button"
            onClick={onToggleLeftPanel}
            title={leftCollapsed ? "Show design tools" : "Toggle design tools"}
            aria-label="Toggle design tools"
            aria-pressed={mobilePanel === "left" || !leftCollapsed}
            className={cn(
              "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border transition-colors cursor-pointer",
              mobilePanel === "left"
                ? "border-[var(--site-accent,#f59e0b)] bg-[var(--site-accent,#f59e0b)] text-[var(--site-accent-ink,#111214)]"
                : !leftCollapsed
                  ? "border-[#282b31] bg-[#16181c] text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec] lg:text-[var(--site-accent-text,#fbbf24)]"
                  : "border-[#282b31] bg-[#16181c] text-[#8f8e87] hover:bg-[#1d2026] hover:text-[#f4f2ec]"
            )}
          >
            <PanelLeft className="h-4 w-4" />
          </button>
        )}

        <Divider />

        {editingName ? (
          <input
            autoFocus
            aria-label="Project name"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitName();
              if (e.key === "Escape") setEditingName(false);
            }}
            className="h-8 w-40 sm:w-52 rounded-sm border border-[var(--site-accent,#f59e0b)] bg-[#16181c] px-2 text-xs font-medium text-[#f4f2ec] outline-none"
          />
        ) : (
          <DropdownMenu
            title="Project: rename, open, save, clear"
            items={projectItems}
            trigger={<span className="max-w-[96px] sm:max-w-[160px] xl:max-w-[180px] truncate font-display font-semibold">{project.name}</span>}
          />
        )}

        <Button variant="ghost" size="icon" className="hidden sm:inline-flex" onClick={() => void onQuickSave()} title="Save (Ctrl+S)" aria-label="Save">
          <Save className="h-3.5 w-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="hidden sm:inline-flex" disabled={historyLen === 0} onClick={undo} title="Undo (Ctrl+Z)" aria-label="Undo">
          <Undo2 className="h-3.5 w-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="hidden sm:inline-flex" disabled={futureLen === 0} onClick={redo} title="Redo (Ctrl+Y)" aria-label="Redo">
          <Redo2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* 2 · View: floors and view tools, centred */}
      <div className="flex flex-1 items-center justify-center gap-1.5 sm:gap-2">
        <DropdownMenu
          title="Which floors to show"
          items={floorItems}
          className="rounded-sm border border-[#282b31] bg-[#16181c]"
          trigger={
            <>
              <Layers className="h-3.5 w-3.5" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
              <span className="hidden whitespace-nowrap sm:inline">{floorLabel}</span>
            </>
          }
        />
        <div className="md:hidden">
          <DropdownMenu
            ariaLabel="View tools"
            title="View tools"
            items={viewToolItems}
            showChevron={false}
            className="w-8 justify-center rounded-sm border border-[#282b31] bg-[#16181c] px-0"
            trigger={<SlidersHorizontal className="h-3.5 w-3.5 text-[#c8c6be]" />}
          />
        </div>
        <div className="hidden items-center gap-0.5 rounded-sm border border-[#282b31] bg-[#16181c] md:flex" role="group" aria-label="View tools">
          <ToolButton icon={PenSquare} label="2D Plan" title="Edit the 2D floor plan" onClick={() => setShow2DEditor(true)} />
          <ToolButton
            icon={Footprints}
            label="Walk"
            title="First-person walkthrough (WASD + mouse)"
            active={view.cameraMode === "walkthrough"}
            onClick={() => setView({ cameraMode: view.cameraMode === "walkthrough" ? "orbit" : "walkthrough" })}
          />
          <ToolButton
            icon={Scissors}
            label="Cut"
            title="Horizontal section cut"
            active={view.sectionCutEnabled}
            onClick={() => setView({ sectionCutEnabled: !view.sectionCutEnabled })}
          />
          <ToolButton
            icon={Box}
            label={view.projection === "perspective" ? "Persp" : "Ortho"}
            title={view.projection === "perspective" ? "Perspective view. Click for a flat orthographic view" : "Orthographic view. Click for perspective"}
            active={view.projection === "orthographic"}
            onClick={() => setView({ projection: view.projection === "perspective" ? "orthographic" : "perspective" })}
          />
        </div>
      </div>

      {/* 3 · Analyse and share */}
      <div className="flex shrink-0 items-center gap-1.5">
        {onOpenSiteLocation && (
          <Button
            variant="outline"
            size="default"
            onClick={onOpenSiteLocation}
            className="rounded-sm border-[#282b31] bg-[#16181c] text-[#f4f2ec] hover:bg-[#1d2026]"
            title="Place construction on a real Google Maps / satellite location"
          >
            <MapPin
              className="h-3.5 w-3.5"
              style={{
                color: project.site?.location?.showSatelliteGround
                  ? "#34d399"
                  : "var(--site-accent-text, #fbbf24)",
              }}
            />
            <span className="hidden xl:inline">Site Map</span>
          </Button>
        )}
        {onOpenAgents && settings.agentsShowToolbarButton !== false && (
          <Button
            variant="outline"
            size="default"
            onClick={onOpenAgents}
            className="rounded-sm border-[#282b31] bg-[#16181c] text-[#f4f2ec] hover:bg-[#1d2026]"
            title="Studio Agents (Design Copilot, Styler, Vastu & BOQ — AI or offline)"
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
            <span className="hidden xl:inline">Agents</span>
          </Button>
        )}
        {onOpenAnalysis && (
          <Button
            variant="outline"
            size="default"
            onClick={onOpenAnalysis}
            className="rounded-sm border-[#282b31] bg-[#16181c] text-[#f4f2ec] hover:bg-[#1d2026]"
            title="Cost estimate (BOQ) and Vastu check"
          >
            <Calculator className="h-3.5 w-3.5" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
            <span className="hidden xl:inline">Estimate &amp; Vastu</span>
          </Button>
        )}

        <div className="flex items-center overflow-hidden rounded-sm border border-[#3d424b]" role="group" aria-label="Share">
          <button
            type="button"
            onClick={onOpenExport}
            title="Drawing set, DXF, presentation PDF and 3D models"
            className="inline-flex h-8 items-center gap-1.5 bg-[#16181c] px-2.5 text-xs font-medium text-[#f4f2ec] hover:bg-[#1d2026] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Export</span>
          </button>
          {onOpenVideo && (
            <button
              type="button"
              onClick={onOpenVideo}
              title="Drone orbit and day-to-night videos for Reels, Shorts and YouTube"
              className="inline-flex h-8 items-center gap-1.5 border-l border-[#3d424b] bg-[#16181c] px-2.5 text-xs font-medium text-[#f4f2ec] hover:bg-[#1d2026] cursor-pointer"
            >
              <Film className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Video</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleRenderCapture}
            title="Save a high-resolution PNG of the current view"
            style={{
              backgroundColor: "var(--site-accent, #f59e0b)",
              color: "var(--site-accent-ink, #111214)",
            }}
            className="inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Render</span>
          </button>
        </div>

        {/* 4 · Help and settings */}
        <Divider />
        {onToggleRightPanel && (
          <button
            type="button"
            onClick={onToggleRightPanel}
            title={rightCollapsed ? "Show inspector & lighting" : "Toggle inspector & lighting"}
            aria-label="Toggle inspector and lighting"
            aria-pressed={mobilePanel === "right" || !rightCollapsed}
            className={cn(
              "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border transition-colors cursor-pointer",
              mobilePanel === "right"
                ? "border-[var(--site-accent,#f59e0b)] bg-[var(--site-accent,#f59e0b)] text-[var(--site-accent-ink,#111214)]"
                : !rightCollapsed
                  ? "border-[#282b31] bg-[#16181c] text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec] lg:text-[var(--site-accent-text,#fbbf24)]"
                  : "border-[#282b31] bg-[#16181c] text-[#8f8e87] hover:bg-[#1d2026] hover:text-[#f4f2ec]"
            )}
          >
            <PanelRight className="h-4 w-4" />
          </button>
        )}
        <DropdownMenu
          align="right"
          ariaLabel="Help"
          title="Help"
          items={helpItems}
          showChevron={false}
          className="w-8 justify-center rounded-sm px-0"
          trigger={<HelpCircle className="h-4 w-4" />}
        />
        <Link href="/settings" title="Brand, designer, page and AI settings" aria-label="Settings" className="hidden sm:inline-flex">
          <Button variant="ghost" size="icon">
            <Settings className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </header>
  );
};
