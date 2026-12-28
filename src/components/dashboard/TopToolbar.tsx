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
  Route,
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
import { startTour, stopTour } from "@/store/useTourStore";
import { useToastStore } from "@/components/ui/ToastProvider";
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

const Divider = () => <div className="mx-1 hidden h-5 w-px shrink-0 bg-[#282b31] sm:block" aria-hidden="true" />;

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
      "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-sm px-2.5 text-xs font-medium transition-colors cursor-pointer",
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

  const toggleTour = () => {
    if (view.cameraMode === "tour") {
      stopTour();
      return;
    }
    const err = startTour();
    if (err) useToastStore.getState().push("info", err, 5000);
  };

  const toggleWalk = () => setView({ cameraMode: view.cameraMode === "walkthrough" ? "orbit" : "walkthrough" });
  const toggleCut = () => setView({ sectionCutEnabled: !view.sectionCutEnabled });
  const toggleProjection = () =>
    setView({ projection: view.projection === "perspective" ? "orthographic" : "perspective" });

  // View options that are toggled now and then: kept in one menu.
  const viewOptionItems: MenuItem[] = [
    { type: "label", label: "View options" },
    {
      label: "Section cut",
      hint: "Slice through the building; set the height in the right panel",
      icon: Scissors,
      checked: view.sectionCutEnabled,
      onSelect: toggleCut,
    },
    {
      label: "Orthographic (flat) view",
      hint: view.projection === "orthographic" ? "On. Choose again for perspective" : "No perspective, like a measured drawing",
      icon: Box,
      checked: view.projection === "orthographic",
      onSelect: toggleProjection,
    },
  ];

  // Narrow screens: every view tool in one menu.
  const compactViewItems: MenuItem[] = [
    { type: "label", label: "Explore" },
    { label: "2D Plan", icon: PenSquare, onSelect: () => setShow2DEditor(true) },
    { label: "Walk", hint: "First person: W A S D + mouse", icon: Footprints, checked: view.cameraMode === "walkthrough", onSelect: toggleWalk },
    { label: "Guided tour", hint: "Walks itself through every room", icon: Route, checked: view.cameraMode === "tour", onSelect: toggleTour },
    { type: "divider" },
    ...viewOptionItems,
  ];

  const toolItems: MenuItem[] = [
    ...(onOpenAgents && settings.agentsShowToolbarButton !== false
      ? [
          {
            label: "Studio Agents",
            hint: "Design Copilot, Styler, Vastu & BOQ advisors",
            icon: Sparkles,
            onSelect: onOpenAgents,
          } as MenuItem,
        ]
      : []),
    ...(onOpenAnalysis
      ? [{ label: "Estimate & Vastu", hint: "Cost estimate (BOQ) and Vastu check", icon: Calculator, onSelect: onOpenAnalysis } as MenuItem]
      : []),
    ...(onOpenSiteLocation
      ? [
          {
            label: "Site & location",
            hint: project.site?.location?.showSatelliteGround
              ? "Satellite ground is on"
              : "Place the house on a real map location",
            icon: MapPin,
            onSelect: onOpenSiteLocation,
          } as MenuItem,
        ]
      : []),
  ];

  // Phones: the Tools menu is folded into the view menu to save room.
  const phoneViewItems: MenuItem[] =
    toolItems.length > 0 ? [...compactViewItems, { type: "divider" }, { type: "label", label: "Tools" }, ...toolItems] : compactViewItems;

  const shareItems: MenuItem[] = [
    { label: "Drawings, PDF & 3D files", hint: "Drawing set, DXF, presentation PDF, GLB/OBJ", icon: Download, onSelect: onOpenExport },
    ...(onOpenVideo
      ? [{ label: "Video & Reels", hint: "Drone orbit, day to night, walkthrough tour", icon: Film, onSelect: onOpenVideo } as MenuItem]
      : []),
    { type: "divider" },
    { label: "Render PNG", hint: "High-resolution picture of this view", icon: Camera, onSelect: () => void handleRenderCapture() },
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


  const panelToggleClass = (open: boolean, mobileOpen: boolean) =>
    cn(
      "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border transition-colors cursor-pointer",
      mobileOpen
        ? "border-[var(--site-accent,#f59e0b)] bg-[var(--site-accent,#f59e0b)] text-[var(--site-accent-ink,#111214)]"
        : open
          ? "border-[#282b31] bg-[#16181c] text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec] lg:text-[var(--site-accent-text,#fbbf24)]"
          : "border-[#282b31] bg-[#16181c] text-[#8f8e87] hover:bg-[#1d2026] hover:text-[#f4f2ec]"
    );

  const groupClass = "flex items-center rounded-sm border border-[#282b31] bg-[#16181c]";
  const menuInGroup = "h-8 rounded-sm px-2 text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec]";
  const viewOptionsOn = view.sectionCutEnabled || view.projection === "orthographic";

  return (
    <header className="flex h-12 shrink-0 items-center gap-1.5 border-b border-[#282b31] bg-[#0f1012]/95 px-3 select-none">
      {/* 1 · Brand and project */}
      <div className="flex min-w-0 shrink items-center gap-1.5">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-sm py-0.5 pr-1 transition-opacity hover:opacity-85"
          title="BuildReal 3D Home & Latest Updates"
        >
          {settings.logoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={settings.logoDataUrl} alt={settings.brandName} className="h-7 w-7 rounded-sm border border-[#3d424b] object-cover" />
          ) : (
            <div
              className="flex h-7 w-7 items-center justify-center rounded-sm"
              style={{ backgroundColor: "var(--site-accent, #f59e0b)", color: "var(--site-accent-ink, #111214)" }}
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
            title={leftCollapsed ? "Show design tools" : "Hide design tools"}
            aria-label="Toggle design tools"
            aria-pressed={mobilePanel === "left" || !leftCollapsed}
            className={panelToggleClass(!leftCollapsed, mobilePanel === "left")}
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
            className="h-8 w-40 rounded-sm border border-[var(--site-accent,#f59e0b)] bg-[#16181c] px-2 text-xs font-medium text-[#f4f2ec] outline-none sm:w-52"
          />
        ) : (
          <DropdownMenu
            title="Project: rename, open, save, undo, clear"
            items={projectItems}
            chevronClassName="hidden sm:block"
            className="min-w-0 rounded-sm"
            trigger={
              <span className="max-w-[72px] truncate whitespace-nowrap font-display font-semibold sm:max-w-[120px] xl:max-w-[160px] 2xl:max-w-[220px]">
                {project.name}
              </span>
            }
          />
        )}

        <div className={cn(groupClass, "hidden lg:flex")} role="group" aria-label="Save and history">
          <button type="button" onClick={() => void onQuickSave()} title="Save (Ctrl+S)" aria-label="Save" className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec] cursor-pointer">
            <Save className="h-3.5 w-3.5" />
          </button>
          <button type="button" disabled={historyLen === 0} onClick={undo} title="Undo (Ctrl+Z)" aria-label="Undo" className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec] cursor-pointer disabled:cursor-not-allowed disabled:opacity-35">
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button type="button" disabled={futureLen === 0} onClick={redo} title="Redo (Ctrl+Y)" aria-label="Redo" className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec] cursor-pointer disabled:cursor-not-allowed disabled:opacity-35">
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 2 · Explore: floors, 2D plan, walk, tour, view options */}
      <div className="flex min-w-0 flex-1 items-center justify-center">
        <div className={cn(groupClass, "gap-0.5 p-0.5")} role="group" aria-label="Explore">
          <DropdownMenu
            title="Which floors to show"
            items={floorItems}
            chevronClassName="hidden lg:block"
            className={menuInGroup}
            trigger={
              <>
                <Layers className="h-3.5 w-3.5" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
                <span className="hidden whitespace-nowrap lg:inline">{floorLabel}</span>
              </>
            }
          />
          <span className="mx-0.5 hidden h-5 w-px bg-[#282b31] lg:block" aria-hidden="true" />
          <div className="hidden items-center gap-0.5 lg:flex">
            <ToolButton icon={PenSquare} label="2D Plan" title="Edit the 2D floor plan" onClick={() => setShow2DEditor(true)} />
            <ToolButton
              icon={Footprints}
              label="Walk"
              title="First-person walk (W A S D + mouse)"
              active={view.cameraMode === "walkthrough"}
              onClick={toggleWalk}
            />
            <ToolButton
              icon={Route}
              label="Tour"
              title="Guided tour: walks in the front door and through every room (Space, ← →, Esc)"
              active={view.cameraMode === "tour"}
              onClick={toggleTour}
            />
          </div>
          <span className="mx-0.5 h-5 w-px bg-[#282b31]" aria-hidden="true" />
          <div className="hidden lg:block">
            <DropdownMenu
              ariaLabel="View options"
              title="View options: section cut, orthographic view"
              items={viewOptionItems}
              className={cn(menuInGroup, viewOptionsOn && "text-[var(--site-accent-text,#fbbf24)]")}
              trigger={
                <>
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span className="hidden whitespace-nowrap 2xl:inline">View</span>
                </>
              }
            />
          </div>
          <div className="hidden sm:block lg:hidden">
            <DropdownMenu
              ariaLabel="View tools"
              title="2D plan, walk, tour and view options"
              items={compactViewItems}
              align="right"
              showChevron={false}
              className={menuInGroup}
              trigger={<SlidersHorizontal className="h-3.5 w-3.5" />}
            />
          </div>
          <div className="sm:hidden">
            <DropdownMenu
              ariaLabel="View and tools"
              title="2D plan, walk, tour, view options and tools"
              items={phoneViewItems}
              align="right"
              showChevron={false}
              className={menuInGroup}
              trigger={<SlidersHorizontal className="h-3.5 w-3.5" />}
            />
          </div>
        </div>
      </div>

      {/* 3 · Tools and share */}
      <div className="flex shrink-0 items-center gap-1.5">
        {toolItems.length > 0 && (
          <div className="hidden sm:block">
          <DropdownMenu
            align="right"
            ariaLabel="Tools"
            title="Studio Agents, Estimate & Vastu, Site & location"
            items={toolItems}
            chevronClassName="hidden sm:block"
            className="h-8 rounded-sm border border-[#282b31] bg-[#16181c] text-[#f4f2ec] hover:bg-[#1d2026]"
            trigger={
              <>
                <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
                <span className="hidden whitespace-nowrap xl:inline">Tools</span>
              </>
            }
          />
          </div>
        )}

        <div className="flex items-center rounded-sm border border-[#3d424b]" role="group" aria-label="Share">
          <DropdownMenu
            align="right"
            ariaLabel="Export"
            title="Drawings, PDF, 3D files and videos"
            items={shareItems}
            chevronClassName="hidden sm:block"
            className="h-8 rounded-none rounded-l-sm bg-[#16181c] text-[#f4f2ec] hover:bg-[#1d2026]"
            trigger={
              <>
                <Download className="h-3.5 w-3.5" />
                <span className="hidden whitespace-nowrap xl:inline">Export</span>
              </>
            }
          />
          <button
            type="button"
            onClick={handleRenderCapture}
            title="Save a high-resolution PNG of the current view"
            style={{ backgroundColor: "var(--site-accent, #f59e0b)", color: "var(--site-accent-ink, #111214)" }}
            className="inline-flex h-8 items-center gap-1.5 rounded-r-sm px-3 text-xs font-semibold whitespace-nowrap transition-opacity hover:opacity-90 cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Render</span>
          </button>
        </div>

        {/* 4 · Panels, help and settings */}
        <Divider />
        {onToggleRightPanel && (
          <button
            type="button"
            onClick={onToggleRightPanel}
            title={rightCollapsed ? "Show inspector & lighting" : "Hide inspector & lighting"}
            aria-label="Toggle inspector and lighting"
            aria-pressed={mobilePanel === "right" || !rightCollapsed}
            className={panelToggleClass(!rightCollapsed, mobilePanel === "right")}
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
          className="hidden w-8 justify-center rounded-sm px-0 sm:inline-flex"
          trigger={<HelpCircle className="h-4 w-4" />}
        />
        <Link
          href="/settings"
          title="Brand, designer, page and AI settings"
          aria-label="Settings"
          className="hidden h-8 w-8 items-center justify-center rounded-sm text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec] sm:inline-flex"
        >
          <Settings className="h-4 w-4" />
        </Link>
      </div>
    </header>
  );
};
