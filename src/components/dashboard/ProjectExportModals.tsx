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
import {
  exportBrandedPresentationPDF,
  exportBuildingGLTF,
  exportBuildingOBJ,
  exportHighResPNG,
} from "@/lib/exportManager";

export const ExportModal: React.FC<{ open: boolean; onClose: () => void; onOpenVideo?: () => void }> = ({
  open,
  onClose,
  onOpenVideo,
}) => {
  const project = useBuildingStore((s) => s.project);
  const activeFloorIndex = useBuildingStore((s) => s.view.activeFloorIndex);
  const setStatusMessage = useBuildingStore((s) => s.setStatusMessage);
  const [busy, setBusy] = useState(false);
  const [includePlan, setIncludePlan] = useState(true);
  const settings = useSettingsStore((s) => s.settings);

  if (!open) return null;

  const slug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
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
    a.download = `${slug}.buildreal.json`;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-xl border border-zinc-700/80 bg-zinc-950 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Export 3D Model &amp; Renders
            </h2>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="p-4 space-y-2.5">
          <Button
            className="w-full justify-start"
            disabled={busy}
            onClick={() =>
              run("Complete Building (.glb)", () =>
                exportBuildingGLTF(`${slug}-complete`, true)
              )
            }
          >
            <FileBox className="h-4 w-4" />
            Export Complete Building (.GLB Binary)
          </Button>

          <Button
            variant="outline"
            className="w-full justify-start"
            disabled={busy}
            onClick={() =>
              run("Complete Building (.gltf)", () =>
                exportBuildingGLTF(`${slug}-complete`, false)
              )
            }
          >
            <FileBox className="h-4 w-4 text-sky-400" />
            Export Complete Building (.GLTF JSON)
          </Button>

          <Button
            variant="outline"
            className="w-full justify-start"
            disabled={busy}
            onClick={() =>
              run("Wavefront OBJ (.obj)", () =>
                exportBuildingOBJ(`${slug}-complete`)
              )
            }
          >
            <FileBox className="h-4 w-4 text-emerald-400" />
            Export Complete Building (.OBJ)
          </Button>

          <Button
            variant="outline"
            className="w-full justify-start"
            disabled={busy}
            onClick={() =>
              run(`${activeFloor.name} (.glb)`, () =>
                exportBuildingGLTF(
                  `${slug}-${activeFloor.id}`,
                  true,
                  activeFloor.id
                )
              )
            }
          >
            <Layers className="h-4 w-4 text-amber-400" />
            Export Active Floor Only ({activeFloor.name} .GLB)
          </Button>

          {busy && (
            <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11.5px] text-amber-200">
              Preparing your file… large drawing sets can take a few seconds.
            </div>
          )}
          <div className="pt-1 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500">Drawings</div>
          <Button
            variant="secondary"
            className="w-full justify-start"
            disabled={busy}
            onClick={() =>
              run("Drawing set (.pdf)", () => exportDrawingSetPDF(project, settings, `${slug}-drawings`))
            }
          >
            <DraftingCompass className="h-4 w-4 text-sky-400" />
            Drawing Set: Plans, Elevations &amp; Schedule (.PDF)
          </Button>
          <Button
            variant="secondary"
            className="w-full justify-start"
            disabled={busy}
            onClick={() =>
              run("CAD floor plans (.dxf)", () => {
                downloadBlob(new Blob([projectToDxf(project)], { type: "application/dxf" }), `${slug}-plans.dxf`);
                return true;
              })
            }
          >
            <PenTool className="h-4 w-4 text-sky-400" />
            Floor Plans for AutoCAD (.DXF)
          </Button>

          <div className="pt-1 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500">Renders &amp; 3D</div>
          <label className="flex items-center justify-between rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs text-zinc-300">
            <span className="flex items-center gap-2">
              <LayoutGrid className="h-4 w-4 text-amber-400" />
              Include floor plan with PNG &amp; PDF renders
            </span>
            <Switch checked={includePlan} onCheckedChange={setIncludePlan} />
          </label>

          <Button
            variant="secondary"
            className="w-full justify-start"
            disabled={busy}
            onClick={() =>
              run("High-Resolution PNG", () => exportHighResPNG(`${slug}-render`, { includePlan }))
            }
          >
            <Camera className="h-4 w-4 text-amber-400" />
            Capture High-Resolution PNG Render
          </Button>

          {onOpenVideo && (
            <Button variant="secondary" className="w-full justify-start" disabled={busy} onClick={onOpenVideo}>
              <Film className="h-4 w-4 text-amber-400" />
              Video &amp; Reels: Drone Orbit, Day to Night (.MP4)
            </Button>
          )}

          <Button
            variant="secondary"
            className="w-full justify-start"
            disabled={busy}
            onClick={() =>
              run("Architectural Presentation (.pdf)", () =>
                exportBrandedPresentationPDF(`${slug}-presentation`, { includePlan })
              )
            }
          >
            <FileText className="h-4 w-4 text-emerald-400" />
            Export Architectural Presentation Sheet (.PDF)
          </Button>

          <Button
            variant="ghost"
            className="w-full justify-start"
            disabled={busy}
            onClick={() => run("Project Data JSON", exportProjectJson)}
          >
            <FileJson className="h-4 w-4 text-zinc-400" />
            Export Full Project Data (.JSON)
          </Button>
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-xl border border-zinc-700/80 bg-zinc-950 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Project Manager
            </h2>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose}>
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
