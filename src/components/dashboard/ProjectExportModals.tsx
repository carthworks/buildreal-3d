"use client";

import React, { useEffect, useState } from "react";
import {
  Camera,
  Download,
  FileBox,
  FileJson,
  FileText,
  Film,
  FolderOpen,
  Layers,
  LayoutGrid,
  DraftingCompass,
  PenTool,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useBuildingStore } from "@/store/useBuildingStore";
import { BuildingProject } from "@/types/building";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useSettingsStore } from "@/store/useSettingsStore";
import { exportDrawingSetPDF } from "@/lib/drawings/drawingSet";
import { projectToDxf } from "@/lib/drawings/dxf";
import { downloadBlob } from "@/lib/drawings/pdf";
import { buildExportFileBase } from "@/lib/exportFilename";
import {
  captureHighResPNG,
  exportBrandedPresentationPDF,
  exportBuildingGLTF,
  exportBuildingOBJ,
} from "@/lib/exportManager";
import type { ShareableMedia } from "@/lib/shareMedia";

export const ExportModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onOpenVideo?: () => void;
  onRenderedImage?: (media: ShareableMedia) => void;
}> = ({
  open,
  onClose,
  onOpenVideo,
  onRenderedImage,
}) => {
  const project = useBuildingStore((s) => s.project);
  const activeFloorIndex = useBuildingStore((s) => s.view.activeFloorIndex);
  const setStatusMessage = useBuildingStore((s) => s.setStatusMessage);
  const [busy, setBusy] = useState(false);
  const [includePlan, setIncludePlan] = useState(true);
  const settings = useSettingsStore((s) => s.settings);

  useEffect(() => {
    if (!open || busy) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const fileBase = (suffix: string) =>
    buildExportFileBase(settings, project.name, suffix);
  const activeFloor = project.floors[activeFloorIndex] ?? project.floors[0];

  const run = async (label: string, fn: () => Promise<boolean> | boolean) => {
    setBusy(true);
    setStatusMessage(`Preparing ${label}…`);
    try {
      // Let the busy state paint before heavy, synchronous canvas work starts.
      await new Promise((r) => setTimeout(r, 60));
      const ok = await fn();
      setStatusMessage(ok ? `Exported ${label}` : `Export failed for ${label}`);
      if (ok) onClose();
    } finally {
      setBusy(false);
    }
  };

  const exportProjectJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileBase("project")}.buildreal.json`;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (!busy && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Export deliverables and 3D models"
        className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-sm border border-[#282b31] bg-[#0f1012] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#282b31] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Download className="h-4 w-4" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
            <div>
              <h2 className="font-display text-sm font-semibold text-[#f4f2ec]">
                Export Deliverables &amp; 3D Models
              </h2>
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#8f8e87]">
                {project.name}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose} disabled={busy} aria-label="Close export dialog">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {busy && (
          <div className="mx-5 mt-4 rounded-sm border border-[var(--site-accent,#f59e0b)]/40 bg-[var(--site-accent-soft,rgba(245,158,11,0.12))] px-3 py-2 text-xs text-[#f4f2ec]">
            Preparing your file… large drawing sets can take a few seconds.
          </div>
        )}

        <div className="grid gap-6 p-5 md:grid-cols-2">
          {/* Column 1: Client Deliverables */}
          <div className="space-y-2.5">
            <div className="border-b border-[#282b31] pb-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#8f8e87]">
              Client Deliverables
            </div>

            <button
              type="button"
              disabled={busy}
              style={{
                backgroundColor: "var(--site-accent, #f59e0b)",
                color: "var(--site-accent-ink, #111214)",
              }}
              onClick={() =>
                run("Drawing set (.pdf)", () => exportDrawingSetPDF(project, settings, fileBase("drawings")))
              }
              className="flex w-full items-center gap-2.5 rounded-sm px-3 py-2.5 text-left text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-45 cursor-pointer"
            >
              <DraftingCompass className="h-4 w-4 shrink-0" />
              <span>
                <span className="block">A3 Drawing Set (.PDF)</span>
                <span className="block font-normal text-[10.5px] opacity-80">Plans, 4 elevations &amp; schedules</span>
              </span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run("High-Resolution PNG", async () => {
                  const captured = await captureHighResPNG(fileBase("render"), { includePlan });
                  if (!captured) return false;
                  const a = document.createElement("a");
                  a.href = captured.url;
                  a.download = captured.filename;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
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
                  return true;
                })
              }
              className="flex w-full items-center gap-2.5 rounded-sm border border-[#282b31] bg-[#16181c] px-3 py-2 text-left text-xs font-medium text-[#f4f2ec] hover:bg-[#1d2026] disabled:opacity-45 cursor-pointer"
            >
              <Camera className="h-4 w-4 shrink-0" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
              <span>Branded PNG Render</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run("Architectural Presentation (.pdf)", () =>
                  exportBrandedPresentationPDF(fileBase("presentation"), { includePlan })
                )
              }
              className="flex w-full items-center gap-2.5 rounded-sm border border-[#282b31] bg-[#16181c] px-3 py-2 text-left text-xs font-medium text-[#f4f2ec] hover:bg-[#1d2026] disabled:opacity-45 cursor-pointer"
            >
              <FileText className="h-4 w-4 shrink-0 text-[#c8c6be]" />
              <span>Presentation Sheet (.PDF)</span>
            </button>

            {onOpenVideo && (
              <button
                type="button"
                disabled={busy}
                onClick={onOpenVideo}
                className="flex w-full items-center gap-2.5 rounded-sm border border-[#282b31] bg-[#16181c] px-3 py-2 text-left text-xs font-medium text-[#f4f2ec] hover:bg-[#1d2026] disabled:opacity-45 cursor-pointer"
              >
                <Film className="h-4 w-4 shrink-0 text-[#c8c6be]" />
                <span>Video &amp; Reels (.MP4)</span>
              </button>
            )}

            <label className="mt-2 flex items-center justify-between gap-3 border-t border-[#282b31] pt-3 text-[11.5px] text-[#c8c6be]">
              <span className="flex items-center gap-2">
                <LayoutGrid className="h-3.5 w-3.5 text-[#8f8e87]" />
                Include plan inset in PNG &amp; PDF
              </span>
              <Switch checked={includePlan} onCheckedChange={setIncludePlan} />
            </label>
          </div>

          {/* Column 2: CAD & 3D Interchange */}
          <div className="space-y-2.5">
            <div className="border-b border-[#282b31] pb-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#8f8e87]">
              CAD &amp; 3D Interchange
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run("CAD floor plans (.dxf)", () => {
                  downloadBlob(new Blob([projectToDxf(project)], { type: "application/dxf" }), `${fileBase("plans")}.dxf`);
                  return true;
                })
              }
              className="flex w-full items-center gap-2.5 rounded-sm border border-[#282b31] bg-[#16181c] px-3 py-2 text-left text-xs font-medium text-[#f4f2ec] hover:bg-[#1d2026] disabled:opacity-45 cursor-pointer"
            >
              <PenTool className="h-4 w-4 shrink-0" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
              <span>AutoCAD Floor Plans (.DXF)</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => run("Complete Building (.glb)", () => exportBuildingGLTF(fileBase("complete"), true))}
              className="flex w-full items-center gap-2.5 rounded-sm border border-[#282b31] bg-[#16181c] px-3 py-2 text-left text-xs font-medium text-[#f4f2ec] hover:bg-[#1d2026] disabled:opacity-45 cursor-pointer"
            >
              <FileBox className="h-4 w-4 shrink-0 text-[#c8c6be]" />
              <span>Complete Building (.GLB)</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(`${activeFloor.name} (.glb)`, () =>
                  exportBuildingGLTF(fileBase(activeFloor.name || activeFloor.id), true, activeFloor.id)
                )
              }
              className="flex w-full items-center gap-2.5 rounded-sm border border-[#282b31] bg-[#16181c] px-3 py-2 text-left text-xs font-medium text-[#f4f2ec] hover:bg-[#1d2026] disabled:opacity-45 cursor-pointer"
            >
              <Layers className="h-4 w-4 shrink-0 text-[#c8c6be]" />
              <span className="truncate">Active Floor Only ({activeFloor.name} .GLB)</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => run("Complete Building (.gltf)", () => exportBuildingGLTF(fileBase("complete"), false))}
              className="flex w-full items-center gap-2.5 rounded-sm border border-[#282b31] bg-[#16181c] px-3 py-2 text-left text-xs font-medium text-[#f4f2ec] hover:bg-[#1d2026] disabled:opacity-45 cursor-pointer"
            >
              <FileBox className="h-4 w-4 shrink-0 text-[#8f8e87]" />
              <span>Complete Building (.GLTF)</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => run("Wavefront OBJ (.obj)", () => exportBuildingOBJ(fileBase("complete")))}
              className="flex w-full items-center gap-2.5 rounded-sm border border-[#282b31] bg-[#16181c] px-3 py-2 text-left text-xs font-medium text-[#f4f2ec] hover:bg-[#1d2026] disabled:opacity-45 cursor-pointer"
            >
              <FileBox className="h-4 w-4 shrink-0 text-[#8f8e87]" />
              <span>Wavefront Model (.OBJ)</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => run("Project Data JSON", exportProjectJson)}
              className="flex w-full items-center gap-2.5 rounded-sm border border-transparent px-3 py-2 text-left text-xs font-medium text-[#c8c6be] hover:border-[#282b31] hover:bg-[#16181c] hover:text-[#f4f2ec] disabled:opacity-45 cursor-pointer"
            >
              <FileJson className="h-4 w-4 shrink-0 text-[#8f8e87]" />
              <span>Full Project Backup (.JSON)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ProjectsModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSaveCurrent: () => Promise<void>;
}> = ({ open, onClose, onSaveCurrent }) => {
  const loadProject = useBuildingStore((s) => s.loadProject);
  const loadSampleProject = useBuildingStore((s) => s.loadSampleProject);
  const startFromScratch = useBuildingStore((s) => s.startFromScratch);
  const setStatusMessage = useBuildingStore((s) => s.setStatusMessage);

  const [savedProjects, setSavedProjects] = useState<BuildingProject[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchSaved = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/projects");
      if (res.ok) {
        const data = await res.json();
        if (data?.storage === "client-only") {
          const local = localStorage.getItem("buildreal_projects");
          setSavedProjects(local ? JSON.parse(local) : []);
        } else {
          setSavedProjects(data.projects ?? []);
        }
      } else {
        const local = localStorage.getItem("buildreal_projects");
        setSavedProjects(local ? JSON.parse(local) : []);
      }
    } catch {
      const local = localStorage.getItem("buildreal_projects");
      if (local) setSavedProjects(JSON.parse(local));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) fetchSaved();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/projects?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    } catch {
      // ignore
    }
    try {
      const local = localStorage.getItem("buildreal_projects");
      if (local) {
        const parsed = JSON.parse(local) as BuildingProject[];
        localStorage.setItem(
          "buildreal_projects",
          JSON.stringify(parsed.filter((p) => p.id !== id))
        );
      }
    } catch {
      // ignore
    }
    setSavedProjects((prev) => prev.filter((p) => p.id !== id));
    setStatusMessage("Deleted saved project");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Project Manager"
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-sm border border-[#282b31] bg-[#0f1012] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#282b31] px-4 py-3">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
            <h2 className="font-display text-sm font-semibold text-[#f4f2ec]">
              Project Manager
            </h2>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close project manager">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              onClick={async () => {
                await onSaveCurrent();
                await fetchSaved();
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Save Current Project
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                startFromScratch(true);
                onClose();
              }}
            >
              Blank / From Scratch
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                loadSampleProject("villa");
                onClose();
              }}
            >
              New Modern Villa
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                loadSampleProject("bungalow");
                onClose();
              }}
            >
              New Cedar Bungalow
            </Button>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Saved Projects ({savedProjects.length})
            </div>

            {loading ? (
              <div className="space-y-2">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="animate-shimmer flex items-center justify-between rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-3 py-3"
                  >
                    <div className="space-y-1.5">
                      <div className="h-3.5 w-36 rounded bg-zinc-800" />
                      <div className="h-2.5 w-48 rounded bg-zinc-800/60" />
                    </div>
                    <div className="h-7 w-14 rounded bg-zinc-800/80" />
                  </div>
                ))}
              </div>
            ) : savedProjects.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 px-6 py-8 text-center">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-700/60 bg-zinc-800/70 text-amber-400">
                  <FolderOpen className="h-5 w-5" />
                </div>
                <h3 className="text-xs font-semibold text-zinc-200">
                  No saved projects yet
                </h3>
                <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-zinc-400">
                  Save your current building model, materials, and furniture layout so you can reopen or export it anytime.
                </p>
                <Button
                  size="sm"
                  className="mt-4"
                  onClick={async () => {
                    await onSaveCurrent();
                    await fetchSaved();
                  }}
                >
                  <Plus className="h-3.5 w-3.5" /> Save Current Project
                </Button>
              </div>
            ) : (
              savedProjects.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-2.5"
                >
                  <div>
                    <div className="text-xs font-semibold text-zinc-100">
                      {p.name}
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      {p.floors.length} floor(s) • Updated{" "}
                      {new Date(p.updatedAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        loadProject(p);
                        onClose();
                      }}
                    >
                      Open
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => handleDelete(p.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-400" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
