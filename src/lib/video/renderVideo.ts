"use client";

import * as THREE from "three";
import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import { getSceneExportHandles } from "@/lib/exportManager";
import { renderSceneFrame } from "@/lib/render/frameRenderer";
import { planTour, tourPoseAt, type TourPlan } from "@/lib/tour/planTour";
import { useBuildingStore } from "@/store/useBuildingStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useVideoRenderStore } from "@/store/useVideoRenderStore";
import { drawBrandBug, drawEndCard, drawTitleOverlay, loadLogo, type CardContent } from "./cards";
import { dayNightMix, lightingAtMix } from "./lighting";
import { azimuthOf, dayNightPose, droneOrbitPose, sceneFrameFromObject, type CameraPose } from "./shots";
import {
  TITLE_CARD_SEC,
  VIDEO_QUALITIES,
  motionBlurTimes,
  planTimeline,
  videoSize,
  type VideoOptions,
} from "./types";

export interface RenderProgress {
  frame: number;
  totalFrames: number;
  /** The frame just rendered, for a live preview. */
  canvas: HTMLCanvasElement;
  label: string;
}

export class VideoNotSupportedError extends Error {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Picks an H.264 profile the browser can encode at this size. */
async function pickCodec(width: number, height: number, bitrate: number, fps: number): Promise<string> {
  if (typeof window === "undefined" || !("VideoEncoder" in window)) {
    throw new VideoNotSupportedError(
      "This browser can’t encode video. Use the desktop app, Chrome or Edge."
    );
  }
  const area = width * height;
  const candidates =
    area <= 1920 * 1088
      ? ["avc1.640028", "avc1.4d0028", "avc1.42e028"]
      : area <= 2560 * 1600
      ? ["avc1.640032", "avc1.4d0032"]
      : ["avc1.640033", "avc1.4d0033", "avc1.640034"];
  for (const codec of candidates) {
    try {
      const res = await VideoEncoder.isConfigSupported({ codec, width, height, bitrate, framerate: fps });
      if (res.supported) return codec;
    } catch {
      /* try next */
    }
  }
  throw new VideoNotSupportedError(
    `This computer can’t encode H.264 video at ${width}×${height}. Try a lower quality.`
  );
}

/**
 * Renders the selected shots frame by frame (so the video is smooth on any PC)
 * and encodes them to an MP4 with the browser's built-in H.264 encoder.
 */
export async function renderVideo(
  opts: VideoOptions,
  onProgress: (p: RenderProgress) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const handles = getSceneExportHandles();
  const ctx3d = handles?.getRenderContext?.();
  if (!handles || !ctx3d) throw new Error("The 3D view isn’t ready yet. Try again in a moment.");

  const { width, height } = videoSize(opts.format, opts.quality);
  const bitrate = VIDEO_QUALITIES.find((q) => q.id === opts.quality)?.bitrate ?? 12_000_000;
  const fps = opts.fps;
  const codec = await pickCodec(width, height, bitrate, fps);

  const segments = planTimeline(opts);
  const totalFrames = Math.round(opts.lengthSec * fps);

  const settings = useSettingsStore.getState().settings;
  const cards: CardContent = {
    title: opts.titleCard.title,
    subtitle: opts.titleCard.subtitle,
    brand: settings,
    logo: await loadLogo(settings.logoDataUrl),
  };

  // Encoder → MP4
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: "avc", width, height, frameRate: fps },
    fastStart: "in-memory",
  });
  let encodeError: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => {
      encodeError = e instanceof Error ? e : new Error(String(e));
    },
  });
  encoder.configure({ codec, width, height, bitrate, framerate: fps, latencyMode: "quality" });

  // Output canvas: 3D frame + overlays
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("Could not create a drawing surface.");
  const lastShot = document.createElement("canvas");
  lastShot.width = width;
  lastShot.height = height;
  const lastCtx = lastShot.getContext("2d")!;

  const { gl, scene, camera, setFrameloop } = ctx3d;
  const prevPixelRatio = gl.getPixelRatio();
  const prevSize = gl.getSize(new THREE.Vector2());
  const videoStore = useVideoRenderStore.getState();

  const frameInfo = sceneFrameFromObject(handles.getBuildingGroup());
  const startAzimuth = azimuthOf(camera.position, frameInfo);
  const videoCam = new THREE.PerspectiveCamera(40, width / height, 0.1, 500);
  const applyPose = (pose: CameraPose) => {
    videoCam.fov = pose.fov;
    videoCam.aspect = width / height;
    videoCam.position.copy(pose.position);
    videoCam.lookAt(pose.target);
    videoCam.updateProjectionMatrix();
  };

  // Walkthrough tour: one plan per tour segment, sized to fit its share of the video.
  const tourPlans = new Map<number, TourPlan | null>();
  const building = useBuildingStore.getState();
  for (const seg of segments) {
    if (seg.shot !== "tour") continue;
    tourPlans.set(seg.startFrame, planTour(building.project, { speed: "quick", maxDurationSec: seg.frames / fps }));
  }
  const tourFov = width / height < 1 ? 74 : width / height < 1.4 ? 66 : 60;
  const tourPose = (plan: TourPlan, t01: number): CameraPose => {
    const p = tourPoseAt(plan, t01 * plan.duration);
    return {
      position: new THREE.Vector3(...p.position),
      target: new THREE.Vector3(...p.target),
      fov: tourFov,
    };
  };
  // The tour needs every floor in place and no section cut.
  const viewBefore = building.view;
  const needsTourView =
    tourPlans.size > 0 && (viewBefore.floorVisibility !== "all" || viewBefore.sectionCutEnabled);

  videoStore.setRendering(true);
  if (needsTourView) building.setView({ floorVisibility: "all", sectionCutEnabled: false });
  setFrameloop("never");
  // Let React drop helpers (grid, selection) before the first frame.
  await sleep(50);

  try {
    gl.setPixelRatio(1);
    gl.setSize(width, height, false);
    let lightingActive = false;

    for (const seg of segments) {
      for (let f = 0; f < seg.frames; f++) {
        if (signal?.aborted) throw new DOMException("Render cancelled", "AbortError");
        if (encodeError) throw encodeError;
        const i = seg.startFrame + f;
        const t = seg.frames > 1 ? f / (seg.frames - 1) : 0;
        let label = "";
        let blurred = false;

        if (seg.shot === "end") {
          label = "End card";
          const alpha = Math.min(1, f / Math.max(1, Math.round(0.6 * fps)));
          ctx.drawImage(lastShot, 0, 0);
          drawEndCard(ctx, width, height, alpha, cards);
        } else {
          const plan = seg.shot === "tour" ? tourPlans.get(seg.startFrame) ?? null : null;
          if (seg.shot === "orbit" || seg.shot === "tour") {
            label = seg.shot === "tour" ? "Walkthrough tour" : "Drone orbit";
            const poseAt = (t01: number) =>
              plan ? tourPose(plan, t01) : droneOrbitPose(frameInfo, width / height, startAzimuth, t01);
            if (lightingActive) {
              videoStore.setLightingOverride(null, null);
              lightingActive = false;
              await sleep(32);
            }
            if (opts.motionBlur) {
              // Average sub-frames across the shutter interval (running mean).
              const times = motionBlurTimes(f, seg.frames);
              times.forEach((ts, k) => {
                applyPose(poseAt(ts));
                renderSceneFrame(gl, scene, videoCam);
                ctx.globalAlpha = 1 / (k + 1);
                ctx.drawImage(gl.domElement, 0, 0, width, height);
              });
              ctx.globalAlpha = 1;
              blurred = true;
            } else {
              applyPose(poseAt(t));
            }
          } else {
            label = "Day to night";
            const mix = dayNightMix(t);
            useVideoRenderStore.getState().setLightingOverride(lightingAtMix(mix), mix);
            lightingActive = true;
            // Give React a moment to apply the new lighting to the scene.
            await sleep(24);
            applyPose(dayNightPose(frameInfo, width / height, startAzimuth, t));
          }
          if (!blurred) {
            renderSceneFrame(gl, scene, videoCam);
            ctx.drawImage(gl.domElement, 0, 0, width, height);
          }
          lastCtx.drawImage(out, 0, 0);

          const timeSec = i / fps;
          if (opts.brandBug && !(opts.titleCard.enabled && timeSec < TITLE_CARD_SEC)) {
            drawBrandBug(ctx, width, height, 1, cards);
          }
          if (opts.titleCard.enabled && timeSec < TITLE_CARD_SEC + 0.6) {
            const fadeIn = Math.min(1, timeSec / 0.5);
            const fadeOut = Math.min(1, Math.max(0, (TITLE_CARD_SEC + 0.6 - timeSec) / 0.6));
            drawTitleOverlay(ctx, width, height, Math.min(fadeIn, fadeOut), cards);
          }
        }

        const frame = new VideoFrame(out, {
          timestamp: Math.round((i * 1_000_000) / fps),
          duration: Math.round(1_000_000 / fps),
        });
        encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
        frame.close();
        while (encoder.encodeQueueSize > 4) await sleep(4);

        onProgress({ frame: i + 1, totalFrames, canvas: out, label });
        if (seg.shot !== "dayNight") await sleep(0); // keep the window responsive
      }
    }

    await encoder.flush();
    if (encodeError) throw encodeError;
    muxer.finalize();
    return new Blob([target.buffer], { type: "video/mp4" });
  } finally {
    try {
      if (encoder.state !== "closed") encoder.close();
    } catch {
      /* already closed */
    }
    useVideoRenderStore.getState().setLightingOverride(null, null);
    useVideoRenderStore.getState().setRendering(false);
    if (needsTourView) {
      useBuildingStore.getState().setView({
        floorVisibility: viewBefore.floorVisibility,
        sectionCutEnabled: viewBefore.sectionCutEnabled,
      });
    }
    gl.setPixelRatio(prevPixelRatio);
    gl.setSize(prevSize.x, prevSize.y, false);
    setFrameloop("always");
  }
}
