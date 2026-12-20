"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { TopToolbar } from "@/components/dashboard/TopToolbar";
import { LeftSidebar } from "@/components/dashboard/LeftSidebar";
import { RightSidebar } from "@/components/dashboard/RightSidebar";
import { BottomToolbar } from "@/components/dashboard/BottomToolbar";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { ToastContainer, useToastStore } from "@/components/ui/ToastProvider";
import type { ShareableMedia } from "@/lib/shareMedia";
import { getSiteThemeStyle } from "@/lib/siteTheme";
import { useBuildingStore } from "@/store/useBuildingStore";
import { useSettingsStore } from "@/store/useSettingsStore";

const HouseViewport = dynamic(
  () =>
    import("@/components/three/HouseViewport").then((mod) => mod.HouseViewport),
  {
    ssr: false,
    loading: () => (
      <div className="drafting-grid-bg relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#0f1012] p-8">
        <div className="relative h-52 w-full max-w-md border border-[#282b31] bg-[#16181c]/70">
          <div className="absolute inset-x-0 top-1/2 h-px bg-[#282b31]" />
          <div className="absolute inset-y-0 left-1/2 w-px bg-[#282b31]" />
          <div className="absolute left-3 top-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8f8e87]">
            3D Viewport
          </div>
          <div className="absolute bottom-2.5 right-3 font-mono text-[10px] text-[#8f8e87]">
            WebGL
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 border border-[#282b31] bg-[#16181c] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider text-[#c8c6be]">
          <span
            className="h-2 w-2 animate-pulse rounded-full"
            style={{ backgroundColor: "var(--site-accent, #f59e0b)" }}
          />
          Initializing 3D Workbench...
        </div>
      </div>
    ),
  }
);

async function retryImport<T>(loader: () => Promise<T>): Promise<T> {
  try {
    return await loader();
  } catch (err) {
    await new Promise((r) => setTimeout(r, 300));
    try {
      return await loader();
    } catch {
      throw err;
    }
  }
}

const FloorPlanEditorModal = dynamic(
  () =>
    retryImport(() =>
      import("@/components/editor/FloorPlanEditorModal").then(
        (mod) => mod.FloorPlanEditorModal
      )
    ),
  { ssr: false }
);

const ExportModal = dynamic(
  () =>
    retryImport(() =>
      import("@/components/dashboard/ProjectExportModals").then(
        (mod) => mod.ExportModal
      )
    ),
  { ssr: false }
);

const ProjectsModal = dynamic(
  () =>
    retryImport(() =>
      import("@/components/dashboard/ProjectExportModals").then(
        (mod) => mod.ProjectsModal
      )
    ),
  { ssr: false }
);

const VideoExportModal = dynamic(
  () =>
    retryImport(() =>
      import("@/components/dashboard/VideoExportModal").then(
        (mod) => mod.VideoExportModal
      )
    ),
  { ssr: false }
);

const AnalysisModal = dynamic(
  () =>
    retryImport(() =>
      import("@/components/analysis/AnalysisModal").then(
        (mod) => mod.AnalysisModal
      )
    ),
  { ssr: false }
);

const StudioAgentsModal = dynamic(
  () =>
    retryImport(() =>
      import("@/components/dashboard/StudioAgentsModal").then(
        (mod) => mod.StudioAgentsModal
      )
    ),
  { ssr: false }
);

const WelcomeSlideModal = dynamic(
  () =>
    retryImport(() =>
      import("@/components/dashboard/WelcomeSlideModal").then(
        (mod) => mod.WelcomeSlideModal
      )
    ),
  { ssr: false }
);

const ShareMediaModal = dynamic(
  () =>
    retryImport(() =>
      import("@/components/dashboard/ShareMediaModal").then(
        (mod) => mod.ShareMediaModal
      )
    ),
  { ssr: false }
);

const SiteLocationModal = dynamic(
  () =>
    retryImport(() =>
      import("@/components/dashboard/SiteLocationModal").then(
        (mod) => mod.SiteLocationModal
      )
    ),
  { ssr: false }
);

export const BuildRealStudio: React.FC = () => {
  const project = useBuildingStore((s) => s.project);
  const show2DEditor = useBuildingStore((s) => s.show2DEditor);
  const setShow2DEditor = useBuildingStore((s) => s.setShow2DEditor);
  const undo = useBuildingStore((s) => s.undo);
  const redo = useBuildingStore((s) => s.redo);
  const setStatusMessage = useBuildingStore((s) => s.setStatusMessage);
  const setActiveSidebarTab = useBuildingStore((s) => s.setActiveSidebarTab);
  const startFromScratch = useBuildingStore((s) => s.startFromScratch);
  const loadSampleProject = useBuildingStore((s) => s.loadSampleProject);
  const hydrateSettings = useSettingsStore((s) => s.hydrateSettings);
  const settingsHydrated = useSettingsStore((s) => s.hydrated);
  const showWelcomeOnFirstVisit = useSettingsStore(
    (s) => s.settings.showWelcomeOnFirstVisit
  );
  const brandColor = useSettingsStore((s) => s.settings.brandColor);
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
  const [showSiteLocation, setShowSiteLocation] = useState(false);
  const [sharedMedia, setSharedMedia] = useState<ShareableMedia | null>(null);
  const [mobilePanel, setMobilePanel] = useState<"left" | "right" | null>(null);

  const handleOpenShareMedia = (next: ShareableMedia) => {
    setSharedMedia((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return next;
    });
  };

  const handleCloseShareMedia = () => {
    setSharedMedia((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  useEffect(() => {
    return () => {
      setSharedMedia((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return null;
      });
    };
  }, []);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);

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

  const handleToggleLeftPanel = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobilePanel((p) => (p === "left" ? null : "left"));
    } else {
      setLeftCollapsed((c) => !c);
    }
  };

  const handleToggleRightPanel = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobilePanel((p) => (p === "right" ? null : "right"));
    } else {
      setRightCollapsed((c) => !c);
    }
  };

  return (
    <div
      data-site-theme="dark"
      style={getSiteThemeStyle(brandColor, "dark")}
      className="flex h-dvh w-screen flex-col overflow-hidden bg-[#0f1012] text-[#f4f2ec]"
    >
      <TopToolbar
        onOpenProjects={() => setShowProjects(true)}
        onOpenExport={() => setShowExport(true)}
        onOpenAnalysis={() => setShowAnalysis(true)}
        onOpenAgents={() => setShowAgents(true)}
        onOpenSiteLocation={() => setShowSiteLocation(true)}
        onOpenVideo={() => setShowVideo(true)}
        onOpenWelcome={() => setShowWelcome(true)}
        onQuickSave={handleQuickSave}
        onRenderedImage={handleOpenShareMedia}
        mobilePanel={mobilePanel}
        leftCollapsed={leftCollapsed}
        rightCollapsed={rightCollapsed}
        onToggleLeftPanel={handleToggleLeftPanel}
        onToggleRightPanel={handleToggleRightPanel}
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
          desktopCollapsed={leftCollapsed}
          onClose={() => setMobilePanel(null)}
          onOpenSiteLocation={() => setShowSiteLocation(true)}
        />
        <main className="relative flex-1 min-w-0 h-full">
          <ErrorBoundary label="3D WebGL Viewport">
            <HouseViewport
              onOpenUploadPanel={() => {
                setActiveSidebarTab("upload");
                setLeftCollapsed(false);
                if (typeof window !== "undefined" && window.innerWidth < 1024) {
                  setMobilePanel("left");
                }
              }}
              onOpenInspector={() => {
                setRightCollapsed(false);
                if (typeof window !== "undefined" && window.innerWidth < 1024) {
                  setMobilePanel("right");
                }
              }}
            />
          </ErrorBoundary>
        </main>
        <RightSidebar
          mobileOpen={mobilePanel === "right"}
          desktopCollapsed={rightCollapsed}
          onClose={() => setMobilePanel(null)}
        />
      </div>

      <BottomToolbar />

      {/* Code-split Modals (loaded on demand) */}
      {show2DEditor && (
        <ErrorBoundary
          modal
          label="2D Floor Plan Editor"
          onClose={() => setShow2DEditor(false)}
        >
          <FloorPlanEditorModal />
        </ErrorBoundary>
      )}
      {showExport && (
        <ErrorBoundary
          modal
          label="Export Dialog"
          onClose={() => setShowExport(false)}
        >
          <ExportModal
            open={showExport}
            onClose={() => setShowExport(false)}
            onOpenVideo={() => {
              setShowExport(false);
              setShowVideo(true);
            }}
            onRenderedImage={handleOpenShareMedia}
          />
        </ErrorBoundary>
      )}
      {showVideo && (
        <ErrorBoundary
          modal
          label="Video & Reels"
          onClose={() => setShowVideo(false)}
        >
          <VideoExportModal
            open={showVideo}
            onClose={() => setShowVideo(false)}
          />
        </ErrorBoundary>
      )}
      {showAnalysis && (
        <ErrorBoundary
          modal
          label="Estimate & Vastu"
          onClose={() => setShowAnalysis(false)}
        >
          <AnalysisModal
            open={showAnalysis}
            onClose={() => setShowAnalysis(false)}
          />
        </ErrorBoundary>
      )}
      {showAgents && (
        <ErrorBoundary
          modal
          label="Studio Agents"
          onClose={() => setShowAgents(false)}
        >
          <StudioAgentsModal
            open={showAgents}
            onClose={() => setShowAgents(false)}
          />
        </ErrorBoundary>
      )}
      {showProjects && (
        <ErrorBoundary
          modal
          label="Project Manager"
          onClose={() => setShowProjects(false)}
        >
          <ProjectsModal
            open={showProjects}
            onClose={() => setShowProjects(false)}
            onSaveCurrent={handleQuickSave}
          />
        </ErrorBoundary>
      )}
      {showWelcome && (
        <ErrorBoundary
          modal
          label="Welcome Tour"
          onClose={handleCloseWelcome}
        >
          <WelcomeSlideModal
            open={showWelcome}
            onClose={handleCloseWelcome}
            onStartFromScratch={() => startFromScratch(true)}
            onLoadSampleVilla={() => loadSampleProject("villa")}
          />
        </ErrorBoundary>
      )}

      {sharedMedia && (
        <ErrorBoundary
          modal
          label="Share Render"
          onClose={handleCloseShareMedia}
        >
          <ShareMediaModal
            media={sharedMedia}
            onClose={handleCloseShareMedia}
          />
        </ErrorBoundary>
      )}

      {showSiteLocation && (
        <ErrorBoundary
          modal
          label="Site & Location"
          onClose={() => setShowSiteLocation(false)}
        >
          <SiteLocationModal
            open={showSiteLocation}
            onClose={() => setShowSiteLocation(false)}
          />
        </ErrorBoundary>
      )}

      <ToastContainer />
    </div>
  );
};
