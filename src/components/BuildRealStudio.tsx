"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { TopToolbar } from "@/components/dashboard/TopToolbar";
import { LeftSidebar } from "@/components/dashboard/LeftSidebar";
import { RightSidebar } from "@/components/dashboard/RightSidebar";
import { BottomToolbar } from "@/components/dashboard/BottomToolbar";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { ToastContainer, useToastStore } from "@/components/ui/ToastProvider";
import { useBuildingStore } from "@/store/useBuildingStore";
import { useSettingsStore } from "@/store/useSettingsStore";

const HouseViewport = dynamic(
  () =>
    import("@/components/three/HouseViewport").then((mod) => mod.HouseViewport),
  {
    ssr: false,
    loading: () => (
      <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#0f131a] p-8">
        <div className="animate-shimmer h-64 w-full max-w-2xl rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-6">
          <div className="flex items-center justify-between">
            <div className="h-3.5 w-36 rounded bg-zinc-800" />
            <div className="h-3 w-20 rounded bg-zinc-800/70" />
          </div>
          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="h-28 rounded-xl bg-zinc-800/60" />
            <div className="h-28 rounded-xl bg-zinc-800/45" />
            <div className="h-28 rounded-xl bg-zinc-800/60" />
          </div>
          <div className="mt-5 h-3 w-48 rounded bg-zinc-800/70" />
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/90 px-3.5 py-1.5 text-xs font-medium text-zinc-300 shadow-lg">
          <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
          Initializing BuildReal 3D WebGL Engine...
        </div>
      </div>
    ),
  }
);

const FloorPlanEditorModal = dynamic(
  () =>
    import("@/components/editor/FloorPlanEditorModal").then(
      (mod) => mod.FloorPlanEditorModal
    ),
  { ssr: false }
);

const ExportModal = dynamic(
  () =>
    import("@/components/dashboard/ProjectExportModals").then(
      (mod) => mod.ExportModal
    ),
  { ssr: false }
);

const ProjectsModal = dynamic(
  () =>
    import("@/components/dashboard/ProjectExportModals").then(
      (mod) => mod.ProjectsModal
    ),
  { ssr: false }
);

const VideoExportModal = dynamic(
  () =>
    import("@/components/dashboard/VideoExportModal").then(
      (mod) => mod.VideoExportModal
    ),
  { ssr: false }
);

const AnalysisModal = dynamic(
  () =>
    import("@/components/analysis/AnalysisModal").then(
      (mod) => mod.AnalysisModal
    ),
  { ssr: false }
);

const StudioAgentsModal = dynamic(
  () =>
    import("@/components/dashboard/StudioAgentsModal").then(
      (mod) => mod.StudioAgentsModal
    ),
  { ssr: false }
);

const WelcomeSlideModal = dynamic(
  () =>
    import("@/components/dashboard/WelcomeSlideModal").then(
      (mod) => mod.WelcomeSlideModal
    ),
  { ssr: false }
);

export const BuildRealStudio: React.FC = () => {
  const project = useBuildingStore((s) => s.project);
  const show2DEditor = useBuildingStore((s) => s.show2DEditor);
  const undo = useBuildingStore((s) => s.undo);
  const redo = useBuildingStore((s) => s.redo);
  const setStatusMessage = useBuildingStore((s) => s.setStatusMessage);
  const startFromScratch = useBuildingStore((s) => s.startFromScratch);
  const loadSampleProject = useBuildingStore((s) => s.loadSampleProject);
  const hydrateSettings = useSettingsStore((s) => s.hydrateSettings);
  const settingsHydrated = useSettingsStore((s) => s.hydrated);
  const showWelcomeOnFirstVisit = useSettingsStore(
    (s) => s.settings.showWelcomeOnFirstVisit
  );
  const pageTitle = useSettingsStore((s) => s.settings.pageTitle);
  const pushToast = useToastStore((s) => s.push);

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
  const [showAgents, setShowAgents] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<"left" | "right" | null>(null);

  const launchHandledRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined" || !settingsHydrated || launchHandledRef.current) return;
    launchHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const panel = params.get("panel");
    const mode = params.get("mode");
    const sample = params.get("sample");
    const forceWelcome = params.get("welcome") === "1";

    if (panel === "agents") {
      setShowAgents(true);
    } else if (panel === "analysis") {
      setShowAnalysis(true);
    }

    if (sample === "villa" || sample === "bungalow") {
      loadSampleProject(sample);
    } else if (mode === "scratch") {
      startFromScratch(true);
    }

    const hasDeepLink =
      panel === "agents" ||
      panel === "analysis" ||
      mode === "scratch" ||
      sample === "villa" ||
      sample === "bungalow";
    const seen = localStorage.getItem("buildreal_welcome_seen") === "true";
    if (forceWelcome || (!seen && !hasDeepLink && showWelcomeOnFirstVisit !== false)) {
      setShowWelcome(true);
    }

    if (hasDeepLink) {
      window.history.replaceState({}, "", window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsHydrated]);

  const handleCloseWelcome = () => {
    setShowWelcome(false);
    if (
      typeof window !== "undefined" &&
      window.location.search.includes("welcome=1")
    ) {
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
        (e.key.toLowerCase() === "y" ||
          (e.shiftKey && e.key.toLowerCase() === "z"))
      ) {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveRef.current();
      } else if (e.key === "Escape") {
        setMobilePanel(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo]);

  const saveToLocalStorage = () => {
    const existing = JSON.parse(
      localStorage.getItem("buildreal_projects") || "[]"
    );
    const updated = { ...project, updatedAt: new Date().toISOString() };
    const filtered = existing.filter(
      (p: { id: string }) => p.id !== project.id
    );
    localStorage.setItem(
      "buildreal_projects",
      JSON.stringify([updated, ...filtered])
    );
  };

  const handleQuickSave = async () => {
    setStatusMessage("Saving project...");
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(project),
      });
      if (res.ok) {
        const data = (await res.json()) as { saved?: boolean; storage?: string };
        if (data.saved && data.storage !== "client-only") {
          setStatusMessage(`Saved "${project.name}" to project storage`);
          pushToast("success", `Saved "${project.name}"`);
          return;
        }
      }
      saveToLocalStorage();
      setStatusMessage(`Saved "${project.name}" in browser storage`);
      pushToast("success", `Saved "${project.name}" locally`);
    } catch {
      saveToLocalStorage();
      setStatusMessage(`Saved "${project.name}" locally`);
      pushToast("success", `Saved "${project.name}" locally`);
    }
  };

  useEffect(() => {
    saveRef.current = () => void handleQuickSave();
  });

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <TopToolbar
        onOpenProjects={() => setShowProjects(true)}
        onOpenExport={() => setShowExport(true)}
        onOpenAnalysis={() => setShowAnalysis(true)}
        onOpenAgents={() => setShowAgents(true)}
        onOpenVideo={() => setShowVideo(true)}
        onOpenWelcome={() => setShowWelcome(true)}
        onQuickSave={handleQuickSave}
        mobilePanel={mobilePanel}
        onToggleLeftPanel={() =>
          setMobilePanel((p) => (p === "left" ? null : "left"))
        }
        onToggleRightPanel={() =>
          setMobilePanel((p) => (p === "right" ? null : "right"))
        }
      />

      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        {mobilePanel !== null && (
          <button
            type="button"
            aria-label="Close open side panel"
            onClick={() => setMobilePanel(null)}
            className="absolute inset-0 z-30 bg-black/55 backdrop-blur-[1px] lg:hidden"
          />
        )}
        <LeftSidebar
          mobileOpen={mobilePanel === "left"}
          onClose={() => setMobilePanel(null)}
        />
        <main className="relative flex-1 min-w-0 h-full">
          <ErrorBoundary label="3D WebGL Viewport">
            <HouseViewport />
          </ErrorBoundary>
        </main>
        <RightSidebar
          mobileOpen={mobilePanel === "right"}
          onClose={() => setMobilePanel(null)}
        />
      </div>

      <BottomToolbar />

      {/* Code-split Modals (loaded on demand) */}
      {show2DEditor && (
        <ErrorBoundary label="2D Floor Plan Editor">
          <FloorPlanEditorModal />
        </ErrorBoundary>
      )}
      {showExport && (
        <ExportModal
          open={showExport}
          onClose={() => setShowExport(false)}
          onOpenVideo={() => {
            setShowExport(false);
            setShowVideo(true);
          }}
        />
      )}
      {showVideo && (
        <VideoExportModal
          open={showVideo}
          onClose={() => setShowVideo(false)}
        />
      )}
      {showAnalysis && (
        <AnalysisModal
          open={showAnalysis}
          onClose={() => setShowAnalysis(false)}
        />
      )}
      {showAgents && (
        <StudioAgentsModal
          open={showAgents}
          onClose={() => setShowAgents(false)}
        />
      )}
      {showProjects && (
        <ProjectsModal
          open={showProjects}
          onClose={() => setShowProjects(false)}
          onSaveCurrent={handleQuickSave}
        />
      )}
      {showWelcome && (
        <WelcomeSlideModal
          open={showWelcome}
          onClose={handleCloseWelcome}
          onStartFromScratch={() => startFromScratch(true)}
          onLoadSampleVilla={() => loadSampleProject("villa")}
        />
      )}

      <ToastContainer />
    </div>
  );
};
