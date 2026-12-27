"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Clapperboard, Film, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useBuildingStore } from "@/store/useBuildingStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { ShareMediaActions } from "@/components/dashboard/ShareMediaModal";
import { buildExportFileBase } from "@/lib/exportFilename";
import { renderVideo, VideoNotSupportedError } from "@/lib/video/renderVideo";
import {
  VIDEO_FORMATS,
  VIDEO_QUALITIES,
  VIDEO_SHOTS,
  videoSize,
  type VideoFormat,
  type VideoLength,
  type VideoOptions,
  type VideoQuality,
  type VideoShot,
} from "@/lib/video/types";

const PREFS_KEY = "buildreal_video_prefs";

interface Prefs {
  format: VideoFormat;
  quality: VideoQuality;
  lengthSec: VideoLength;
  shots: VideoShot[];
  titleEnabled: boolean;
  subtitle: string;
  endEnabled: boolean;
  brandBug: boolean;
  motionBlur: boolean;
}

const DEFAULT_PREFS: Prefs = {
  format: "reel",
  quality: "hd",
  lengthSec: 15,
  shots: ["orbit", "dayNight"],
  titleEnabled: true,
  subtitle: "",
  endEnabled: true,
  brandBug: true,
  motionBlur: true,
};

function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    /* storage unavailable */
  }
  return DEFAULT_PREFS;
}

function savePrefs(p: Prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable */
  }
}

function formatTime(sec: number): string {
  if (!isFinite(sec) || sec < 0) return "–";
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return m > 0 ? `${m} min ${s.toString().padStart(2, "0")} s` : `${s} s`;
}

type Phase =
  | { kind: "setup" }
  | { kind: "rendering"; frame: number; total: number; label: string; startedAt: number }
  | { kind: "done"; blob: Blob; url: string; sizeMb: number; filename: string; seconds: number }
  | { kind: "error"; message: string };

const Segmented = <T extends string | number>({
  value,
  options,
  onChange,
  disabled,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
  disabled?: boolean;
}) => (
  <div className="grid gap-1 rounded-sm border border-[#282b31] bg-[#16181c] p-0.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
    {options.map((o) => {
      const active = value === o.id;
      return (
        <button
          key={String(o.id)}
          type="button"
          disabled={disabled}
          onClick={() => onChange(o.id)}
          style={
            active
              ? {
                  backgroundColor: "var(--site-accent, #f59e0b)",
                  color: "var(--site-accent-ink, #111214)",
                }
              : undefined
          }
          className={`rounded-sm px-2 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors cursor-pointer disabled:cursor-not-allowed ${
            active ? "font-semibold" : "text-[#c8c6be] hover:bg-[#1d2026]"
          }`}
        >
          {o.label}
        </button>
      );
    })}
  </div>
);

export const VideoExportModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const project = useBuildingStore((s) => s.project);
  const setStatusMessage = useBuildingStore((s) => s.setStatusMessage);
  const settings = useSettingsStore((s) => s.settings);

  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [title, setTitle] = useState("");
  const [phase, setPhase] = useState<Phase>({ kind: "setup" });
  const abortRef = useRef<AbortController | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (open) {
      setPrefs(loadPrefs());
      setTitle(project.name);
    }
  }, [open, project.name]);

  // Free the finished video when the window closes.
  useEffect(() => {
    return () => {
      if (phase.kind === "done") URL.revokeObjectURL(phase.url);
    };
  }, [phase]);

  const update = (patch: Partial<Prefs>) => {
    setPrefs((p) => {
      const next = { ...p, ...patch };
      savePrefs(next);
      return next;
    });
  };

  const size = useMemo(() => videoSize(prefs.format, prefs.quality), [prefs.format, prefs.quality]);
  const formatSpec = VIDEO_FORMATS.find((f) => f.id === prefs.format) ?? VIDEO_FORMATS[0];
  const rendering = phase.kind === "rendering";
  const missingContact = !settings.phone && !settings.email && !settings.website;

  useEffect(() => {
    if (!open || rendering) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPhase({ kind: "setup" });
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, rendering, onClose]);

  if (!open) return null;

  const toggleShot = (shot: VideoShot) => {
    const has = prefs.shots.includes(shot);
    if (has && prefs.shots.length === 1) return; // keep at least one shot
    const shots = VIDEO_SHOTS.map((s) => s.id).filter((id) => (id === shot ? !has : prefs.shots.includes(id)));
    update({ shots });
  };

  const start = async () => {
    const options: VideoOptions = {
      format: prefs.format,
      quality: prefs.quality,
      lengthSec: prefs.lengthSec,
      shots: prefs.shots,
      fps: 30,
      titleCard: { enabled: prefs.titleEnabled, title: title.trim() || project.name, subtitle: prefs.subtitle.trim() },
      endCard: { enabled: prefs.endEnabled },
      brandBug: prefs.brandBug,
      motionBlur: prefs.motionBlur,
    };
    const controller = new AbortController();
    abortRef.current = controller;
    const startedAt = performance.now();
    setPhase({ kind: "rendering", frame: 0, total: prefs.lengthSec * 30, label: "Starting", startedAt });
    setStatusMessage("Rendering video…");
    // Let the progress screen paint before the heavy work starts.
    await new Promise((r) => setTimeout(r, 60));
    try {
      let lastUi = 0;
      const blob = await renderVideo(
        options,
        (p) => {
          const now = performance.now();
          if (now - lastUi < 120 && p.frame !== p.totalFrames) return;
          lastUi = now;
          const pv = previewRef.current;
          if (pv) {
            const pctx = pv.getContext("2d");
            pctx?.drawImage(p.canvas, 0, 0, pv.width, pv.height);
          }
          setPhase({ kind: "rendering", frame: p.frame, total: p.totalFrames, label: p.label, startedAt });
        },
        controller.signal
      );
      const filename = `${buildExportFileBase(settings, project.name, `${prefs.format}-${prefs.lengthSec}s`)}.mp4`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      const seconds = (performance.now() - startedAt) / 1000;
      setPhase({ kind: "done", blob, url, sizeMb: blob.size / 1_048_576, filename, seconds });
      setStatusMessage(`Video saved: ${filename}`);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setPhase({ kind: "setup" });
        setStatusMessage("Video render cancelled");
        return;
      }
      const message =
        e instanceof VideoNotSupportedError
          ? e.message
          : `The video couldn’t be rendered: ${e instanceof Error ? e.message : String(e)}`;
      setPhase({ kind: "error", message });
      setStatusMessage("Video render failed");
    } finally {
      abortRef.current = null;
    }
  };

  const close = () => {
    if (rendering) return;
    setPhase({ kind: "setup" });
    onClose();
  };

  // Preview box sized to the format's shape.
  const previewW = formatSpec.width >= formatSpec.height ? 320 : Math.round((320 * formatSpec.width) / formatSpec.height);
  const previewH = formatSpec.width >= formatSpec.height ? Math.round((320 * formatSpec.height) / formatSpec.width) : 320;

  let eta = "";
  if (phase.kind === "rendering" && phase.frame > 5) {
    const elapsed = (performance.now() - phase.startedAt) / 1000;
    eta = formatTime((elapsed / phase.frame) * (phase.total - phase.frame));
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4"
      onClick={(e) => {
        if (!rendering && e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Video and Reels"
        className="w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-sm border border-[#282b31] bg-[#0f1012] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#282b31] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <Film className="h-4 w-4 shrink-0" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
            <h2 className="font-display text-sm font-semibold text-[#f4f2ec]">Video &amp; Reels</h2>
            <span className="hidden truncate text-[11px] text-[#8f8e87] sm:inline">Drone shots and day-to-night clips, saved as MP4</span>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={close} disabled={rendering} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="grid gap-5 p-4 md:grid-cols-[minmax(0,1fr)_340px]">
          {/* Options */}
          <div className="space-y-4">
            <section className="space-y-2">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500">Format</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {VIDEO_FORMATS.map((f) => {
                  const active = prefs.format === f.id;
                  const boxH = 34;
                  const boxW = Math.round((boxH * f.width) / f.height);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      disabled={rendering}
                      onClick={() => update({ format: f.id })}
                      title={f.use}
                      className={`flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-center transition-colors cursor-pointer disabled:cursor-not-allowed ${
                        active ? "border-amber-500 bg-amber-500/10" : "border-zinc-800 bg-zinc-900/60 hover:border-zinc-600"
                      }`}
                    >
                      <span className="flex h-[40px] items-center">
                        <span
                          className={`block rounded-sm border-2 ${active ? "border-amber-400" : "border-zinc-500"}`}
                          style={{ width: Math.min(boxW, 60), height: boxH }}
                        />
                      </span>
                      <span className="text-xs font-semibold text-zinc-100">{f.label}</span>
                      <span className="text-[10.5px] text-zinc-400">{f.ratio}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-zinc-500">{formatSpec.use}</p>
            </section>

            <section className="space-y-2">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500">Shots</div>
              <div className="grid gap-2 sm:grid-cols-2">
                {VIDEO_SHOTS.map((s) => {
                  const on = prefs.shots.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2.5 ${
                        on ? "border-amber-500/60 bg-amber-500/5" : "border-zinc-800 bg-zinc-900/60"
                      }`}
                    >
                      <span>
                        <span className="block text-xs font-semibold text-zinc-100">{s.label}</span>
                        <span className="block text-[11px] text-zinc-400">{s.description}</span>
                      </span>
                      <Switch checked={on} onCheckedChange={() => toggleShot(s.id)} disabled={rendering} aria-label={s.label} />
                    </label>
                  );
                })}
              </div>
              {prefs.shots.length > 1 && (
                <p className="text-[11px] text-zinc-500">Shots play in this order and share the length equally.</p>
              )}
            </section>

            <div className="grid gap-4 sm:grid-cols-2">
              <section className="space-y-2">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500">Length</div>
                <Segmented<VideoLength>
                  value={prefs.lengthSec}
                  disabled={rendering}
                  onChange={(v) => update({ lengthSec: v })}
                  options={[
                    { id: 15, label: "15 s" },
                    { id: 30, label: "30 s" },
                    { id: 60, label: "60 s" },
                  ]}
                />
              </section>
              <section className="space-y-2">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500">Quality</div>
                <Segmented<VideoQuality>
                  value={prefs.quality}
                  disabled={rendering}
                  onChange={(v) => update({ quality: v })}
                  options={VIDEO_QUALITIES.map((q) => ({ id: q.id, label: q.id === "draft" ? "Draft" : q.id === "hd" ? "1080p" : "4K" }))}
                />
              </section>
            </div>
            <p className="-mt-2 text-[11px] text-zinc-500">
              {size.width} × {size.height} px · 30 fps · MP4 (H.264)
              {prefs.quality === "uhd" && " · 4K takes about four times longer"}
            </p>

            <section className="space-y-2">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500">Titles &amp; branding</div>
              <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
                <label className="flex items-center justify-between text-xs text-zinc-200">
                  <span>Title over the opening shot</span>
                  <Switch checked={prefs.titleEnabled} onCheckedChange={(v) => update({ titleEnabled: v })} disabled={rendering} aria-label="Title over the opening shot" />
                </label>
                {prefs.titleEnabled && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="space-y-1">
                      <span className="text-[11px] text-zinc-400">Title</span>
                      <input
                        value={title}
                        disabled={rendering}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100 outline-none focus:border-amber-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-zinc-400">Subtitle</span>
                      <input
                        value={prefs.subtitle}
                        disabled={rendering}
                        placeholder="3BHK · 1,850 sqft · East-facing"
                        onChange={(e) => update({ subtitle: e.target.value })}
                        className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-amber-500"
                      />
                    </label>
                  </div>
                )}
                <label className="flex items-center justify-between text-xs text-zinc-200">
                  <span>End card with your contact details (last 3 s)</span>
                  <Switch checked={prefs.endEnabled} onCheckedChange={(v) => update({ endEnabled: v })} disabled={rendering} aria-label="End card" />
                </label>
                {prefs.endEnabled && missingContact && (
                  <p className="text-[11px] text-amber-300">
                    No phone, email or website yet.{" "}
                    <Link href="/settings#designer" className="underline">Add them in Settings</Link> so the end card can show them.
                  </p>
                )}
                <label className="flex items-center justify-between text-xs text-zinc-200">
                  <span>Brand label in the corner</span>
                  <Switch checked={prefs.brandBug} onCheckedChange={(v) => update({ brandBug: v })} disabled={rendering} aria-label="Brand label" />
                </label>
                <label className="flex items-center justify-between text-xs text-zinc-200">
                  <span>
                    Camera motion blur
                    <span className="block text-[11px] text-zinc-500">Smoother drone moves; takes longer to render</span>
                  </span>
                  <Switch checked={prefs.motionBlur} onCheckedChange={(v) => update({ motionBlur: v })} disabled={rendering} aria-label="Camera motion blur" />
                </label>
              </div>
            </section>
          </div>

          {/* Preview & status */}
          <div className="flex flex-col gap-3">
            <div className="flex min-h-[340px] items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/60 p-2.5">
              {phase.kind === "done" ? (
                <video
                  src={phase.url}
                  controls
                  autoPlay
                  muted
                  loop
                  playsInline
                  style={{ width: previewW, height: previewH }}
                  className="rounded bg-black"
                />
              ) : (
                <div className="relative" style={{ width: previewW, height: previewH }}>
                  <canvas
                    ref={previewRef}
                    width={previewW * 2}
                    height={previewH * 2}
                    className={`h-full w-full rounded bg-zinc-950 ${rendering ? "" : "hidden"}`}
                  />
                  {!rendering && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded border border-dashed border-zinc-700 text-center">
                      <Clapperboard className="h-6 w-6 text-zinc-500" />
                      <span className="px-4 text-[11px] text-zinc-400">
                        {formatSpec.label} {formatSpec.ratio} preview appears here while it renders
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {phase.kind === "rendering" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11.5px] text-zinc-300">
                  <span>
                    {phase.label} · frame {phase.frame} of {phase.total}
                  </span>
                  <span className="text-zinc-400">{eta && `about ${eta} left`}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-zinc-800" role="progressbar" aria-valuemin={0} aria-valuemax={phase.total} aria-valuenow={phase.frame}>
                  <div className="h-full bg-amber-500 transition-[width]" style={{ width: `${(phase.frame / Math.max(1, phase.total)) * 100}%` }} />
                </div>
                <p className="text-[11px] text-zinc-500">
                  Each frame is rendered in full quality, so the video is smooth even on a slower PC. Keep this window open.
                </p>
                <Button variant="outline" className="w-full" onClick={() => abortRef.current?.abort()}>
                  Cancel
                </Button>
              </div>
            )}

            {phase.kind === "done" && (
              <div className="space-y-3">
                <p className="text-[11.5px] text-emerald-300">
                  Saved {phase.filename} · {phase.sizeMb.toFixed(1)} MB · rendered in {formatTime(phase.seconds)}
                </p>
                <ShareMediaActions
                  compact
                  media={{
                    kind: "video",
                    blob: phase.blob,
                    url: phase.url,
                    filename: phase.filename,
                    projectName: title.trim() || project.name,
                    sizeBytes: phase.blob.size,
                  }}
                />
                <Button variant="outline" className="w-full" onClick={() => setPhase({ kind: "setup" })}>
                  <RotateCcw className="h-4 w-4" />
                  Render another
                </Button>
              </div>
            )}

            {phase.kind === "error" && (
              <div className="space-y-2">
                <p className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-[11.5px] text-red-200">{phase.message}</p>
                <Button variant="outline" className="w-full" onClick={() => setPhase({ kind: "setup" })}>
                  Back to options
                </Button>
              </div>
            )}

            {phase.kind === "setup" && (
              <div className="space-y-2">
                <Button className="w-full" onClick={start}>
                  <Film className="h-4 w-4" />
                  Render {prefs.lengthSec} s {formatSpec.label.toLowerCase()} video
                </Button>
                <p className="text-[11px] text-zinc-500">
                  Uses the current materials and landscaping. The drone orbit starts from your current view.
                  A 15 s 1080p reel takes about 1–3 minutes.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
