"use client";

import React, { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Armchair,
  Building,
  Car,
  CheckCircle2,
  DoorOpen,
  Download,
  Eraser,
  FilePlus2,
  FileUp,
  Home,
  Layers,
  MapPin,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Trees,
  Upload,
  X,
} from "lucide-react";
import { LeftSidebarTab, useBuildingStore } from "@/store/useBuildingStore";
import {
  ExteriorMaterialType,
  FurnitureType,
  RoofStyle,
  VehicleType,
} from "@/types/building";
import {
  DimensionDefaultsFormValues,
  dimensionDefaultsSchema,
} from "@/schemas/building";
import { parseSvgFloorPlan } from "@/lib/floorPlanParser";
import { AiImportOutcome, importFloorPlan } from "@/lib/ai/visionImport";
import { useAiStatus } from "@/lib/ai/useAiStatus";
import { AiImportReportCard, AiImportToggle } from "@/components/dashboard/AiImportPanel";
import { Button } from "@/components/ui/button";
import { Badge, Input, Label, Separator } from "@/components/ui/primitives";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useToastStore } from "@/components/ui/ToastProvider";
import { cn, ftToM, inToM, mToFt } from "@/lib/utils";

const NAV_TABS: { id: LeftSidebarTab; label: string; icon: React.ElementType }[] = [
  { id: "upload", label: "Upload", icon: Upload },
  { id: "structure", label: "Structure", icon: Building },
  { id: "floors", label: "Floors", icon: Layers },
  { id: "rooms", label: "Rooms", icon: DoorOpen },
  { id: "furniture", label: "Furniture", icon: Armchair },
  { id: "materials", label: "Materials", icon: Palette },
  { id: "landscaping", label: "Landscape", icon: Trees },
  { id: "vehicles", label: "Vehicles", icon: Car },
];

const FURNITURE_CATALOG: {
  category: string;
  items: { type: FurnitureType; label: string }[];
}[] = [
  {
    category: "Living Room",
    items: [
      { type: "sofa", label: "Sectional Sofa" },
      { type: "coffee_table", label: "Coffee Table" },
      { type: "tv_unit", label: "TV Unit & OLED" },
      { type: "wall_panel", label: "Slatted Wall Panel" },
      { type: "indoor_plant", label: "Indoor Plant" },
    ],
  },
  {
    category: "Bedroom",
    items: [
      { type: "bed", label: "King Bed" },
      { type: "wardrobe", label: "Wardrobe" },
      { type: "side_table", label: "Nightstand & Lamp" },
      { type: "dressing_table", label: "Vanity & Mirror" },
      { type: "ceiling_fan", label: "Ceiling Fan" },
    ],
  },
  {
    category: "Kitchen & Dining",
    items: [
      { type: "kitchen_counter", label: "Modular Counter" },
      { type: "stove_chimney", label: "Stove & Chimney" },
      { type: "refrigerator", label: "Refrigerator" },
      { type: "kitchen_island", label: "Kitchen Island" },
      { type: "dining_table", label: "6-Seat Dining Set" },
      { type: "storage_cabinet", label: "Sideboard Cabinet" },
    ],
  },
  {
    category: "Bathroom & Lighting",
    items: [
      { type: "toilet", label: "Wall-Hung Toilet" },
      { type: "wash_basin", label: "Vanity Basin" },
      { type: "shower_enclosure", label: "Glass Shower" },
      { type: "bathtub", label: "Soaking Bathtub" },
      { type: "ceiling_light", label: "LED Chandelier" },
      { type: "pendant_light", label: "Linear Pendant" },
      { type: "outdoor_seating", label: "Patio Seating" },
    ],
  },
];

const SAMPLE_SVG_BLUEPRINT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 460">
  <rect x="40" y="40" width="240" height="200" fill="none" stroke="#111" stroke-width="8"/>
  <text x="160" y="140">Living Room</text>
  <rect x="280" y="40" width="160" height="200" fill="none" stroke="#111" stroke-width="8"/>
  <text x="360" y="140">Kitchen</text>
  <rect x="440" y="40" width="120" height="200" fill="none" stroke="#111" stroke-width="8"/>
  <text x="500" y="140">Bathroom</text>
  <rect x="40" y="240" width="260" height="180" fill="none" stroke="#111" stroke-width="8"/>
  <text x="170" y="330">Master Bedroom</text>
  <rect x="300" y="240" width="260" height="180" fill="none" stroke="#111" stroke-width="8"/>
  <text x="430" y="330">Car Parking</text>
</svg>`;

const CLEAR_FLOOR_PLANS = [
  {
    id: "3bhk_g",
    file: "01-modern-3bhk-ground-floor.svg",
    title: "Modern 3BHK Ground",
    badge: "L0 Ground",
    level: 0,
    dims: "44'×34'",
  },
  {
    id: "3bhk_f1",
    file: "02-modern-3bhk-first-floor.svg",
    title: "Modern 3BHK First",
    badge: "L1 First",
    level: 1,
    dims: "44'×34'",
  },
  {
    id: "3bhk_f2",
    file: "03-modern-3bhk-second-floor-penthouse.svg",
    title: "Penthouse & Terrace",
    badge: "L2 Second",
    level: 2,
    dims: "44'×34'",
  },
  {
    id: "4bhk_villa",
    file: "04-luxury-4bhk-villa-ground.svg",
    title: "Luxury 4BHK Villa",
    badge: "L0 Villa",
    level: 0,
    dims: "51'×38'",
  },
];

interface LeftSidebarProps {
  mobileOpen?: boolean;
  desktopCollapsed?: boolean;
  onClose?: () => void;
  onOpenSiteLocation?: () => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  mobileOpen = false,
  desktopCollapsed = false,
  onClose,
  onOpenSiteLocation,
}) => {
  const activeTab = useBuildingStore((s) => s.activeSidebarTab);
  const setActiveTab = useBuildingStore((s) => s.setActiveSidebarTab);
  const project = useBuildingStore((s) => s.project);
  const view = useBuildingStore((s) => s.view);
  const setView = useBuildingStore((s) => s.setView);
  const setShow2DEditor = useBuildingStore((s) => s.setShow2DEditor);
  const setSelectedObject = useBuildingStore((s) => s.setSelectedObject);
  const pushToast = useToastStore((s) => s.push);
  const integrateFloorPlan = useBuildingStore((s) => s.integrateFloorPlan);
  const addNewUpperFloor = useBuildingStore((s) => s.addNewUpperFloor);
  const removeFloor = useBuildingStore((s) => s.removeFloor);
  const updateFloorDimensions = useBuildingStore((s) => s.updateFloorDimensions);
  const autoFurnishActiveFloor = useBuildingStore((s) => s.autoFurnishActiveFloor);
  const addFurniture = useBuildingStore((s) => s.addFurniture);
  const addStaircase = useBuildingStore((s) => s.addStaircase);
  const addVehicle = useBuildingStore((s) => s.addVehicle);
  const updateExterior = useBuildingStore((s) => s.updateExterior);
  const updateLandscaping = useBuildingStore((s) => s.updateLandscaping);
  const loadSampleProject = useBuildingStore((s) => s.loadSampleProject);
  const startFromScratch = useBuildingStore((s) => s.startFromScratch);
  const clearActiveFloor = useBuildingStore((s) => s.clearActiveFloor);
  const setStatusMessage = useBuildingStore((s) => s.setStatusMessage);
  const updateSite = useBuildingStore((s) => s.updateSite);

  const activeFloor =
    project.floors[view.activeFloorIndex] ?? project.floors[0];

  const [uploadTargetLevel, setUploadTargetLevel] = useState<number>(0);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [useAiImport, setUseAiImport] = useState(true);
  const [lastImport, setLastImport] = useState<AiImportOutcome | null>(null);
  const { status: aiStatus, checking: aiChecking, refresh: refreshAi } = useAiStatus();
  const [targetRoomId, setTargetRoomId] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const dimForm = useForm<DimensionDefaultsFormValues>({
    resolver: zodResolver(dimensionDefaultsSchema),
    values: {
      wallHeightFt: Number(mToFt(activeFloor.wallHeight).toFixed(1)),
      externalWallIn: Number((activeFloor.externalWallThickness / 0.0254).toFixed(1)),
      internalWallIn: Number((activeFloor.internalWallThickness / 0.0254).toFixed(1)),
      slabThicknessIn: Number((activeFloor.slabThickness / 0.0254).toFixed(1)),
    },
  });

  const handleFileSelected = async (file: File) => {
    setIsParsing(true);
    setUploadStatus(`Analyzing ${file.name}...`);
    try {
      setLastImport(null);
      // AI is attempted whenever it is switched on and enabled in Settings, even
      // if the last status check failed: importFloorPlan keeps the built-in
      // parser result on any error.
      const outcome = await importFloorPlan(file, uploadTargetLevel, {
        useAi: useAiImport && aiStatus?.enabled !== false,
        onStage: setUploadStatus,
      });
      const parsed = outcome.parsed;
      setLastImport(outcome);
      // A north arrow read from the drawing sets the project's orientation (Vastu, elevations).
      if (outcome.report?.northArrowDeg != null) {
        updateSite({ northAngleDeg: Math.round(outcome.report.northArrowDeg) });
      }
      integrateFloorPlan(parsed.floor, uploadTargetLevel);
      setUploadStatus(parsed.summary);
      setStatusMessage(parsed.summary);
      setShow2DEditor(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Floor plan parse failed";
      setUploadStatus(msg);
    } finally {
      setIsParsing(false);
    }
  };

  const handleTestSvgBlueprint = async () => {
    const file = new File([SAMPLE_SVG_BLUEPRINT], "sample-civil-plan.svg", {
      type: "image/svg+xml",
    });
    await handleFileSelected(file);
  };

  const handleLoadClearPlan = async (plan: (typeof CLEAR_FLOOR_PLANS)[number]) => {
    setIsParsing(true);
    setLastImport(null);
    setUploadStatus(`Loading ${plan.title}...`);
    try {
      const res = await fetch(`/sample-plans/${plan.file}`);
      if (!res.ok) throw new Error(`Could not fetch ${plan.file}`);
      const svgText = await res.text();
      const targetLevel = Math.min(plan.level, project.floors.length);
      const parsed = await parseSvgFloorPlan(svgText, plan.file, targetLevel);
      integrateFloorPlan(parsed.floor, targetLevel);
      setUploadStatus(parsed.summary);
      setStatusMessage(parsed.summary);
      setShow2DEditor(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load floor plan";
      setUploadStatus(msg);
    } finally {
      setIsParsing(false);
    }
  };

  const onSubmitDims = (vals: DimensionDefaultsFormValues) => {
    updateFloorDimensions(activeFloor.id, {
      wallHeight: ftToM(vals.wallHeightFt),
      externalWallThickness: inToM(vals.externalWallIn),
      internalWallThickness: inToM(vals.internalWallIn),
      slabThickness: inToM(vals.slabThicknessIn),
    });
  };

  const hasParkingOnFloor = activeFloor.rooms.some((r) => r.type === "parking");
  const isFloorEmpty = activeFloor.walls.length === 0 && activeFloor.rooms.length === 0;
  const activeTabLabel =
    NAV_TABS.find((t) => t.id === activeTab)?.label ?? "Tools";

  return (
    <aside
      className={cn(
        "h-full shrink-0 border-r border-[#282b31] bg-[#0f1012] select-none",
        mobileOpen
          ? "flex absolute inset-y-0 left-0 z-40 max-w-[92vw] shadow-2xl lg:static lg:z-auto lg:max-w-none lg:shadow-none"
          : "hidden",
        !desktopCollapsed && "lg:flex",
        desktopCollapsed && !mobileOpen && "lg:hidden"
      )}
    >
      {/* Slim Vertical CAD Tool Rail */}
      <nav className="flex w-14 flex-col items-center gap-1 border-r border-[#282b31] bg-[#0f1012] py-2">
        {NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              title={tab.label}
              style={
                active
                  ? {
                      borderColor: "var(--site-accent, #f59e0b)",
                      color: "var(--site-accent-text, #fbbf24)",
                    }
                  : undefined
              }
              className={cn(
                "flex w-11 flex-col items-center justify-center gap-1 rounded-sm py-1.5 transition-colors cursor-pointer border",
                active
                  ? "bg-[var(--site-accent-soft,rgba(245,158,11,0.12))]"
                  : "text-[#8f8e87] hover:bg-[#16181c] hover:text-[#f4f2ec] border-transparent"
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="text-[9.5px] font-medium leading-none tracking-tight">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Active Tool Panel */}
      <div className="w-64 max-w-[calc(92vw-3.5rem)] overflow-y-auto p-3 space-y-4 lg:max-w-none">
        <div className="flex items-center justify-between border-b border-[#282b31] pb-2 lg:hidden">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#f4f2ec]">
            {activeTabLabel}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tools panel"
            className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-[#8f8e87] hover:bg-[#1d2026] hover:text-[#f4f2ec] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {/* 1. FLOOR PLAN UPLOAD */}
        {activeTab === "upload" && (
          <div className="space-y-3">
            <div>
              <h3 className="font-mono text-[10.5px] font-semibold text-[#f4f2ec] uppercase tracking-wider">
                Floor Plan Upload
              </h3>
              <p className="text-[11px] text-[#8f8e87] mt-0.5 leading-relaxed">
                Drop a JPG, PNG, PDF, SVG, or DXF drawing to generate or stack floors.
              </p>
            </div>

            <div className="space-y-1">
              <Label>Target Floor Level</Label>
              <select
                value={uploadTargetLevel}
                onChange={(e) => setUploadTargetLevel(Number(e.target.value))}
                className="w-full h-8 rounded-sm border border-[#32363e] bg-[#121418] px-2 text-xs text-[#f4f2ec] outline-none focus:border-[var(--site-accent,#f59e0b)]"
              >
                <option value={0}>Ground Floor (Replace Level 0)</option>
                <option value={1}>First Floor (Integrate Level 1)</option>
                <option value={2}>Second Floor (Integrate Level 2)</option>
                <option value={project.floors.length}>
                  Add New Upper Floor (Level {project.floors.length})
                </option>
              </select>
            </div>

            <AiImportToggle
              status={aiStatus}
              checking={aiChecking}
              enabled={useAiImport}
              onEnabledChange={setUseAiImport}
              onRefresh={refreshAi}
            />

            {/* Primary Focal Point: Upload Dropzone */}
            <div
              onClick={() => !isParsing && fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileSelected(file);
              }}
              className="flex flex-col items-center justify-center rounded-sm border border-dashed border-[var(--site-accent,#f59e0b)]/60 bg-[#16181c] px-3 py-6 text-center hover:border-[var(--site-accent,#f59e0b)] hover:bg-[#1d2026] transition-colors cursor-pointer"
            >
              <FileUp
                className="h-6 w-6 mb-2"
                style={{ color: "var(--site-accent-text, #fbbf24)" }}
              />
              <div className="font-display text-xs font-semibold text-[#f4f2ec]">
                {isParsing ? "Extracting Geometry..." : "Drop 2D Floor Plan Here"}
              </div>
              <div className="font-mono text-[10px] text-[#8f8e87] mt-1">
                JPG · PNG · PDF · SVG · DXF
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.svg,.pdf,.dxf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelected(file);
                  e.target.value = "";
                }}
              />
            </div>

            {uploadStatus && (
              <div className="flex items-start gap-1.5 rounded-sm border border-emerald-500/30 bg-emerald-500/10 p-2 text-[11px] text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>{uploadStatus}</span>
              </div>
            )}

            {lastImport && !isParsing && <AiImportReportCard outcome={lastImport} />}

            {/* Secondary Actions */}
            <div className="space-y-1.5">
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start rounded-sm border-[#282b31] bg-[#16181c] text-[#f4f2ec] hover:bg-[#1d2026]"
                onClick={() => {
                  setUploadStatus(null);
                  startFromScratch(true);
                }}
              >
                <FilePlus2 className="h-3.5 w-3.5" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
                Start From Scratch (Blank 2D)
              </Button>
              {!isFloorEmpty && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start rounded-sm text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec]"
                  onClick={() => {
                    const name = activeFloor.name;
                    setUploadStatus(null);
                    clearActiveFloor();
                    pushToast("info", `Cleared ${name} — press Ctrl+Z to undo`);
                  }}
                >
                  <Eraser className="h-3.5 w-3.5 text-[#8f8e87]" />
                  Clear {activeFloor.name}
                </Button>
              )}
            </div>

            <Separator />

            {/* Consolidated Collapsible Sample Plans */}
            <details open={isFloorEmpty} className="group space-y-2">
              <summary className="flex cursor-pointer list-none items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8f8e87] hover:text-[#f4f2ec]">
                <span>Sample Projects &amp; Blueprints (6)</span>
                <span className="transition-transform group-open:rotate-180">▾</span>
              </summary>

              <div className="divide-y divide-[#282b31] border-y border-[#282b31]">
                <button
                  type="button"
                  onClick={() => loadSampleProject("villa")}
                  className="flex w-full items-center gap-2 py-2 text-left text-[11.5px] font-medium text-[#f4f2ec] hover:text-[var(--site-accent-text,#fbbf24)] cursor-pointer"
                >
                  <Home className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
                  <span className="truncate">2-Story Modern Villa (Parking)</span>
                </button>
                <button
                  type="button"
                  onClick={() => loadSampleProject("bungalow")}
                  className="flex w-full items-center gap-2 py-2 text-left text-[11.5px] font-medium text-[#f4f2ec] hover:text-[var(--site-accent-text,#fbbf24)] cursor-pointer"
                >
                  <Home className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                  <span className="truncate">1-Story Cedar Bungalow</span>
                </button>
                <button
                  type="button"
                  onClick={handleTestSvgBlueprint}
                  className="flex w-full items-center gap-2 py-2 text-left text-[11.5px] font-medium text-[#f4f2ec] hover:text-[var(--site-accent-text,#fbbf24)] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span className="truncate">Sample Vector SVG Blueprint</span>
                </button>
                {CLEAR_FLOOR_PLANS.map((plan) => (
                  <div
                    key={plan.id}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[9.5px] font-semibold text-[#8f8e87] shrink-0">
                          {plan.badge.split(" ")[0]}
                        </span>
                        <span className="text-[11px] font-medium text-[#f4f2ec] truncate">
                          {plan.title}
                        </span>
                      </div>
                      <div className="text-[9.5px] text-[#8f8e87] font-mono tabular-nums mt-0.5">
                        {plan.dims} · SVG 1:25
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={isParsing}
                        onClick={() => handleLoadClearPlan(plan)}
                        className="h-6 rounded-sm border border-[#282b31] bg-[#16181c] px-2 text-[10px] font-medium text-[#f4f2ec] hover:bg-[#1d2026] disabled:opacity-40 cursor-pointer"
                      >
                        Load
                      </button>
                      <a
                        href={`/sample-plans/${plan.file}`}
                        download={plan.file}
                        title={`Download ${plan.file}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-sm border border-[#282b31] bg-[#16181c] text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec]"
                      >
                        <Download className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </details>
          </div>
        )}

        {/* 2. BUILDING STRUCTURE */}
        {activeTab === "structure" && (
          <div className="space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-zinc-100 uppercase tracking-wider">
                Building Structure
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Active Level: <strong className="text-amber-400">{activeFloor.name}</strong>
              </p>
            </div>

            <form onSubmit={dimForm.handleSubmit(onSubmitDims)} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Wall Height (ft)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    {...dimForm.register("wallHeightFt")}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Slab Thick (in)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    {...dimForm.register("slabThicknessIn")}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Ext. Wall (in)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    {...dimForm.register("externalWallIn")}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Int. Wall (in)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    {...dimForm.register("internalWallIn")}
                  />
                </div>
              </div>
              <Button type="submit" size="sm" className="w-full">
                Update Floor Proportions
              </Button>
            </form>

            <Separator />

            <div className="space-y-2">
              <Label className="uppercase tracking-wider text-[10px]">
                Roof Architecture
              </Label>
              <div className="grid grid-cols-1 gap-1">
                {(
                  [
                    { id: "modern_overhang", label: "Modern Overhang + Timber Soffit" },
                    { id: "flat_parapet", label: "Flat Slab + Parapet Terrace" },
                    { id: "pitched_tile", label: "Pitched Clay / Slate Roof Tiles" },
                  ] as { id: RoofStyle; label: string }[]
                ).map((r) => (
                  <button
                    key={r.id}
                    onClick={() => updateExterior({ roofStyle: r.id })}
                    className={`rounded-md px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                      project.exterior.roofStyle === r.id
                        ? "bg-amber-500 text-zinc-950 font-medium"
                        : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="uppercase tracking-wider text-[10px]">
                Balcony Railing Style
              </Label>
              <div className="grid grid-cols-3 gap-1">
                {(["glass", "metal", "wood_metal"] as const).map((style) => (
                  <button
                    key={style}
                    onClick={() => updateExterior({ railingStyle: style })}
                    className={`rounded px-2 py-1 text-[11px] capitalize cursor-pointer ${
                      project.exterior.railingStyle === style
                        ? "bg-amber-500 text-zinc-950 font-medium"
                        : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                    }`}
                  >
                    {style.replace("_", "+")}
                  </button>
                ))}
              </div>
            </div>

            <Separator />

            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() =>
                addStaircase(activeFloor.id, {
                  position: [0.5, 1.2],
                  rotation: 0,
                  width: 1.1,
                  runLength: 3.0,
                  style: "l_shaped",
                  steps: 16,
                  railing: true,
                  materialColor: "#8f6544",
                })
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Add Connecting Staircase
            </Button>
          </div>
        )}

        {/* 3. MULTI-FLOOR MANAGEMENT */}
        {activeTab === "floors" && (
          <div className="space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-zinc-100 uppercase tracking-wider">
                Multi-Floor Stack
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Add upper floors aligned to the ground footprint without losing lower levels.
              </p>
            </div>

            <div className="space-y-1.5">
              {project.floors.map((fl, idx) => (
                <div
                  key={fl.id}
                  onClick={() =>
                    setView({ activeFloorIndex: idx, floorVisibility: "isolated" })
                  }
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-2 cursor-pointer transition-colors ${
                    view.activeFloorIndex === idx
                      ? "border-amber-500/60 bg-amber-500/10"
                      : "border-zinc-800 bg-zinc-900/70 hover:bg-zinc-900"
                  }`}
                >
                  <div>
                    <div className="text-xs font-medium text-zinc-100">
                      {fl.name}
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      {fl.walls.length} walls • {fl.rooms.length} rooms •{" "}
                      {mToFt(fl.wallHeight).toFixed(0)}&apos; high
                    </div>
                  </div>
                  {project.floors.length > 1 && idx > 0 && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFloor(fl.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-400" />
                    </Button>
                  )}
                </div>
              ))}
            </div>

            <Button size="sm" className="w-full" onClick={() => addNewUpperFloor(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add{" "}
              {project.floors.length === 1
                ? "First Floor"
                : project.floors.length === 2
                ? "Second Floor Penthouse"
                : `Floor ${project.floors.length}`}
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => {
                setUploadTargetLevel(project.floors.length);
                setActiveTab("upload");
              }}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Upper Floor Plan...
            </Button>

            <Separator />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Exploded View Separation</Label>
                <span className="text-[11px] font-mono text-amber-400">
                  {view.explodedSpacing.toFixed(1)} m
                </span>
              </div>
              <Slider
                value={[view.explodedSpacing]}
                min={0.5}
                max={5}
                step={0.1}
                onValueChange={([v]) =>
                  setView({ explodedSpacing: v, floorVisibility: "exploded" })
                }
              />
            </div>
          </div>
        )}

        {/* 4. ROOMS */}
        {activeTab === "rooms" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-zinc-100 uppercase tracking-wider">
                Rooms ({activeFloor.rooms.length})
              </h3>
              <Badge>{activeFloor.name}</Badge>
            </div>

            <Button
              size="sm"
              className="w-full"
              onClick={autoFurnishActiveFloor}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Auto-Furnish All Rooms
            </Button>

            <div className="space-y-1.5">
              {activeFloor.rooms.map((rm) => {
                const wFt = mToFt(rm.bounds.maxX - rm.bounds.minX);
                const dFt = mToFt(rm.bounds.maxZ - rm.bounds.minZ);
                const area = Math.round(wFt * dFt);
                return (
                  <button
                    key={rm.id}
                    onClick={() =>
                      setSelectedObject({
                        kind: "room",
                        floorId: activeFloor.id,
                        id: rm.id,
                      })
                    }
                    className="flex w-full items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-2 text-left hover:border-amber-500/50 cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-medium text-zinc-100">
                        {rm.name}
                      </div>
                      <div className="text-[10px] text-zinc-400 capitalize">
                        {rm.type} • {rm.floorMaterial.replace("_", " ")}
                      </div>
                    </div>
                    <div className="text-right font-mono text-[10px] text-amber-400">
                      <div>
                        {wFt.toFixed(0)}&apos;×{dFt.toFixed(0)}&apos;
                      </div>
                      <div className="text-zinc-500">{area} sqft</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 5. FURNITURE CATALOG */}
        {activeTab === "furniture" && (
          <div className="space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-zinc-100 uppercase tracking-wider">
                Interior Furniture
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Choose target room and click an item to place it. Click any object in 3D to move, rotate, resize, or delete.
              </p>
            </div>

            <div className="space-y-1">
              <Label>Place Into Room</Label>
              <select
                value={targetRoomId || activeFloor.rooms[0]?.id || ""}
                onChange={(e) => setTargetRoomId(e.target.value)}
                className="w-full h-7 rounded border border-zinc-700 bg-zinc-900 px-2 text-xs text-zinc-100"
              >
                {activeFloor.rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.type})
                  </option>
                ))}
              </select>
            </div>

            {FURNITURE_CATALOG.map((cat) => (
              <div key={cat.category} className="space-y-1.5">
                <Label className="uppercase tracking-wider text-[10px]">
                  {cat.category}
                </Label>
                <div className="grid grid-cols-2 gap-1">
                  {cat.items.map((it) => (
                    <button
                      key={it.type}
                      onClick={() =>
                        addFurniture(
                          activeFloor.id,
                          targetRoomId || activeFloor.rooms[0]?.id || "",
                          it.type,
                          it.label
                        )
                      }
                      className="rounded-md border border-zinc-800 bg-zinc-900/80 px-2 py-1.5 text-left text-[11px] text-zinc-200 hover:border-amber-500/60 hover:bg-zinc-800 transition-colors cursor-pointer"
                    >
                      + {it.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 6. EXTERIOR MATERIALS */}
        {activeTab === "materials" && (
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-zinc-100 uppercase tracking-wider">
              Exterior Materials &amp; Finishes
            </h3>

            <div className="space-y-1.5">
              <Label>Primary Facade Cladding</Label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: "plaster", label: "Cement Plaster" },
                    { id: "paint", label: "Smooth Paint" },
                    { id: "brick", label: "Exposed Brick" },
                    { id: "stone", label: "Stone Cladding" },
                    { id: "wood", label: "Timber Siding" },
                    { id: "concrete", label: "Raw Concrete" },
                  ] as { id: ExteriorMaterialType; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => updateExterior({ wallMaterial: m.id })}
                    className={`rounded-md px-2 py-1.5 text-[11px] font-medium cursor-pointer ${
                      project.exterior.wallMaterial === m.id
                        ? "bg-amber-500 text-zinc-950"
                        : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Exterior Wall Color</Label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "#ebe5da",
                  "#f4f2ee",
                  "#d4c5b0",
                  "#b86b52",
                  "#8a8f96",
                  "#4b5563",
                  "#c9b296",
                  "#d9e2e5",
                ].map((col) => (
                  <button
                    key={col}
                    onClick={() => updateExterior({ wallColor: col })}
                    style={{ backgroundColor: col }}
                    className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                      project.exterior.wallColor === col
                        ? "border-amber-400 scale-110"
                        : "border-zinc-700"
                    }`}
                  />
                ))}
                <input
                  type="color"
                  value={project.exterior.wallColor}
                  onChange={(e) => updateExterior({ wallColor: e.target.value })}
                  className="h-6 w-6 rounded cursor-pointer bg-transparent"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Roof Color</Label>
              <div className="flex items-center gap-2">
                {["#3a3f47", "#5a3428", "#7c3f2c", "#2d353d", "#6e655c"].map((c) => (
                  <button
                    key={c}
                    onClick={() => updateExterior({ roofColor: c })}
                    style={{ backgroundColor: c }}
                    className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                      project.exterior.roofColor === c
                        ? "border-amber-400"
                        : "border-zinc-700"
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Plinth / Accent Stone Color</Label>
              <input
                type="color"
                value={project.exterior.accentColor}
                onChange={(e) => updateExterior({ accentColor: e.target.value })}
                className="h-7 w-full rounded border border-zinc-700 bg-zinc-900 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Fascia &amp; Trim Color</Label>
              <input
                type="color"
                value={project.exterior.trimColor}
                onChange={(e) => updateExterior({ trimColor: e.target.value })}
                className="h-7 w-full rounded border border-zinc-700 bg-zinc-900 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* 7. LANDSCAPING & OUTDOOR ENVIRONMENT */}
        {activeTab === "landscaping" && (
          <div className="space-y-3">
            {/* Real-World Site Location Card */}
            <div className="rounded-sm border border-[#282b31] bg-[#16181c] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#f4f2ec]">
                  <MapPin
                    className="h-3.5 w-3.5"
                    style={{
                      color: project.site?.location?.showSatelliteGround
                        ? "#34d399"
                        : "var(--site-accent-text, #fbbf24)",
                    }}
                  />
                  Real Site Map
                </span>
                {project.site?.location && (
                  <span className="rounded-sm bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9.5px] text-emerald-300">
                    Active
                  </span>
                )}
              </div>
              {project.site?.location ? (
                <>
                  <p className="text-[11px] text-[#c8c6be] line-clamp-2">
                    {project.site.location.areaLabel || project.site.location.address}
                  </p>
                  <p className="font-mono text-[10px] text-[#8f8e87]">
                    {project.site.location.lat.toFixed(5)}, {project.site.location.lng.toFixed(5)} · Z{project.site.location.zoom}
                  </p>
                  <div className="flex items-center justify-between pt-0.5">
                    <Label className="text-[11px] text-[#c8c6be]">Satellite ground</Label>
                    <Switch
                      checked={project.site.location.showSatelliteGround}
                      onCheckedChange={(checked) =>
                        updateSite({
                          location: {
                            ...project.site!.location!,
                            showSatelliteGround: checked,
                          },
                        })
                      }
                    />
                  </div>
                </>
              ) : (
                <p className="text-[11px] text-[#8f8e87]">
                  Place your house on a real Google Maps link, address, area, IP, or GPS plot.
                </p>
              )}
              {onOpenSiteLocation && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={onOpenSiteLocation}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  {project.site?.location ? "Adjust Location & Alignment" : "Pick Real Location"}
                </Button>
              )}
            </div>

            <Separator />

            <h3 className="text-xs font-semibold text-zinc-100 uppercase tracking-wider">
              Site &amp; Landscaping
            </h3>

            <div className="space-y-2.5">
              {(
                [
                  ["showLawn", "Grass Lawn"],
                  ["showTrees", "Trees & Canopy"],
                  ["showGarden", "Garden Shrubs & Flowers"],
                  ["showBoundaryWall", "Compound Boundary Walls"],
                  ["showCompoundGate", "Wood & Steel Gate"],
                  ["showDriveway", "Paver Driveway"],
                  ["showFootpath", "Stepping-Stone Footpath"],
                  ["showOutdoorLights", "Outdoor Bollard & Gate Lights"],
                  ["showNeighbors", "Neighboring Houses Context"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between">
                  <Label className="text-zinc-300">{label}</Label>
                  <Switch
                    checked={project.landscaping[key]}
                    onCheckedChange={(checked) =>
                      updateLandscaping({ [key]: checked })
                    }
                  />
                </div>
              ))}
            </div>

            <Separator />

            <div className="space-y-1.5">
              <div className="flex justify-between">
                <Label>Plot Yard Margin</Label>
                <span className="text-[11px] font-mono text-amber-400">
                  {mToFt(project.landscaping.plotMargin).toFixed(0)} ft
                </span>
              </div>
              <Slider
                value={[project.landscaping.plotMargin]}
                min={4}
                max={14}
                step={0.5}
                onValueChange={([v]) => updateLandscaping({ plotMargin: v })}
              />
            </div>
          </div>
        )}

        {/* 8. VEHICLES & CAR PARKING */}
        {activeTab === "vehicles" && (
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-zinc-100 uppercase tracking-wider">
              Car Parking &amp; Vehicles
            </h3>

            <div
              className={`rounded-lg border p-2.5 text-[11px] ${
                hasParkingOnFloor
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-zinc-700 bg-zinc-900 text-zinc-400"
              }`}
            >
              {hasParkingOnFloor
                ? "Car parking bay detected in floor plan — vehicle auto-aligned."
                : "No car parking bay detected on this floor (no vehicle auto-placed). You may still place one manually."}
            </div>

            <div className="space-y-1.5">
              <Label>Add Vehicle to {activeFloor.name}</Label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: "hatchback", label: "Hatchback" },
                    { id: "sedan", label: "Sedan" },
                    { id: "suv", label: "SUV" },
                    { id: "luxury", label: "Luxury Car" },
                  ] as { id: VehicleType; label: string }[]
                ).map((v) => (
                  <Button
                    key={v.id}
                    variant="outline"
                    size="sm"
                    onClick={() => addVehicle(activeFloor.id, v.id)}
                  >
                    + {v.label}
                  </Button>
                ))}
              </div>
            </div>

            <Separator />

            <div className="space-y-1.5">
              <Label>Vehicles on Floor ({activeFloor.vehicles.length})</Label>
              {activeFloor.vehicles.length === 0 ? (
                <p className="text-[11px] text-zinc-500">None placed.</p>
              ) : (
                activeFloor.vehicles.map((veh) => (
                  <button
                    key={veh.id}
                    onClick={() =>
                      setSelectedObject({
                        kind: "vehicle",
                        floorId: activeFloor.id,
                        id: veh.id,
                      })
                    }
                    className="flex w-full items-center justify-between rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-left hover:border-amber-500/60 cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-zinc-600"
                        style={{ backgroundColor: veh.color }}
                      />
                      <div>
                        <div className="text-xs font-medium text-zinc-100">
                          {veh.name}
                        </div>
                        <div className="text-[10px] text-zinc-400 uppercase">
                          {veh.type}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] text-amber-400">Edit →</span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
