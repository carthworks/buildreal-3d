"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { TopToolbar } from "@/components/dashboard/TopToolbar";
import { AnalysisModal } from "@/components/analysis/AnalysisModal";
import { LeftSidebar } from "@/components/dashboard/LeftSidebar";
import { RightSidebar } from "@/components/dashboard/RightSidebar";
import { BottomToolbar } from "@/components/dashboard/BottomToolbar";
import { VideoExportModal } from "@/components/dashboard/VideoExportModal";
import {
  ExportModal,
  ProjectsModal,
} from "@/components/dashboard/ProjectExportModals";
import { WelcomeSlideModal } from "@/components/dashboard/WelcomeSlideModal";
import { FloorPlanEditorModal } from "@/components/editor/FloorPlanEditorModal";
import { useBuildingStore } from "@/store/useBuildingStore";
import { useSettingsStore } from "@/store/useSettingsStore";

const HouseViewport = dynamic(
  () =>
    import("@/components/three/HouseViewport").then((mod) => mod.HouseViewport),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#0f131a]">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-zinc-700 border-t-amber-500" />
          <div className="text-xs font-medium text-zinc-300">
            Initializing BuildReal 3D WebGL Engine...
          </div>
        </div>
      </div>
    ),
  }
);

export const BuildRealStudio: React.FC = () => {
  const project = useBuildingStore((s) => s.project);
  const undo = useBuildingStore((s) => s.undo);
  const redo = useBuildingStore((s) => s.redo);
  const setStatusMessage = useBuildingStore((s) => s.setStatusMessage);
  const startFromScratch = useBuildingStore((s) => s.startFromScratch);
  const loadSampleProject = useBuildingStore((s) => s.loadSampleProject);
  const hydrateSettings = useSettingsStore((s) => s.hydrateSettings);
  const pageTitle = useSettingsStore((s) => s.settings.pageTitle);

  useEffect(() => {
    hydrateSettings();
  }, [hydrateSettings]);

  useEffect(() => {
    if (pageTitle?.trim()) {
      document.title = pageTitle.trim();
    }
  }, [pageTitle]);

  const [showProjects, setShowProjects] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const forceWelcome = params.get("welcome") === "1";
    const seen = localStorage.getItem("buildreal_welcome_seen") === "true";
    if (forceWelcome || !seen) {
      setShowWelcome(true);
    }
  }, []);

  const handleCloseWelcome = () => {
    setShowWelcome(false);
    if (typeof window !== "undefined" && window.location.search.includes("welcome=1")) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  };

  // Ctrl+S calls the latest save handler (defined below).
  const saveRef = useRef<() => void>(() => {});

  // Global keyboard shortcuts (Ctrl+Z, Ctrl+Y, Ctrl+S)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))
      ) {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo]);

  const handleQuickSave = async () => {
    setStatusMessage("Saving project...");
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(project),
      });
      if (res.ok) {
        setStatusMessage(`Saved "${project.name}" to project storage`);
      } else {
        throw new Error("Server save unavailable");
      }
    } catch {
      const existing = JSON.parse(
        localStorage.getItem("buildreal_projects") || "[]"
      );
      const filtered = existing.filter(
        (p: { id: string }) => p.id !== project.id
      );
      localStorage.setItem(
        "buildreal_projects",
        JSON.stringify([project, ...filtered])
      );
      setStatusMessage(`Saved "${project.name}" locally`);
    }
  };

  useEffect(() => {
    saveRef.current = () => void handleQuickSave();
  });

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <TopToolbar
        onOpenProjects={() => setShowProjects(true)}
        onOpenExport={() => setShowExport(true)}
        onOpenAnalysis={() => setShowAnalysis(true)}
        onOpenVideo={() => setShowVideo(true)}
        onOpenWelcome={() => setShowWelcome(true)}
        onQuickSave={handleQuickSave}
      />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <LeftSidebar />
        <main className="relative flex-1 min-w-0 h-full">
          <HouseViewport />
        </main>
        <RightSidebar />
      </div>

      <BottomToolbar />

      {/* Modals */}
      <FloorPlanEditorModal />
      <ExportModal
        open={showExport}
        onClose={() => setShowExport(false)}
        onOpenVideo={() => {
          setShowExport(false);
          setShowVideo(true);
        }}
      />
      <VideoExportModal open={showVideo} onClose={() => setShowVideo(false)} />
      <AnalysisModal open={showAnalysis} onClose={() => setShowAnalysis(false)} />
      <ProjectsModal
        open={showProjects}
        onClose={() => setShowProjects(false)}
        onSaveCurrent={handleQuickSave}
      />
      <WelcomeSlideModal
        open={showWelcome}
        onClose={handleCloseWelcome}
        onStartFromScratch={() => startFromScratch(true)}
        onLoadSampleVilla={() => loadSampleProject("villa")}
      />
    </div>
  );
};
