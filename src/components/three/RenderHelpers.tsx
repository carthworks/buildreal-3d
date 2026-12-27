"use client";

import React, { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useBuildingStore } from "@/store/useBuildingStore";
import { useVideoRenderStore } from "@/store/useVideoRenderStore";
import { setShadowRefresh } from "@/lib/render/frameRenderer";

/**
 * Redraws shadow maps only when something changed, instead of every frame.
 * Orbiting the camera doesn't move the sun's shadows, so this saves the whole
 * shadow pass while the user looks around. A slow 2-per-second refresh catches
 * anything that loads later (textures, site context).
 */
export const ShadowUpdater: React.FC = () => {
  const gl = useThree((s) => s.gl);
  const burst = useRef(30);
  const tick = useRef(0);

  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    const refresh = () => {
      // React commits mesh changes a frame or two after the store changes.
      burst.current = Math.max(burst.current, 6);
    };
    setShadowRefresh(refresh);
    const unsubA = useBuildingStore.subscribe((s, prev) => {
      if (s.project !== prev.project || s.view !== prev.view) refresh();
    });
    const unsubB = useVideoRenderStore.subscribe(refresh);
    return () => {
      unsubA();
      unsubB();
      setShadowRefresh(null);
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);

  // Runs before the scene is drawn (negative priority).
  useFrame(() => {
    tick.current++;
    if (burst.current > 0) {
      burst.current--;
      gl.shadowMap.needsUpdate = true;
    } else if (tick.current % 30 === 0) {
      gl.shadowMap.needsUpdate = true;
    }
  }, -1);

  return null;
};

export interface PerfStats {
  fps: number;
  ms: number;
  calls: number;
  triangles: number;
  textures: number;
  geometries: number;
}

let perfListener: ((s: PerfStats) => void) | null = null;

/** Samples renderer.info inside the canvas and hands it to the overlay. */
export const PerfProbe: React.FC = () => {
  const gl = useThree((s) => s.gl);
  const acc = useRef({ frames: 0, time: 0, calls: 0, tris: 0 });

  useEffect(() => {
    // Count every pass of a frame (shadow, AO, effects), then reset ourselves.
    const prev = gl.info.autoReset;
    gl.info.autoReset = false;
    return () => {
      gl.info.autoReset = prev;
    };
  }, [gl]);

  useFrame((_, delta) => {
    const a = acc.current;
    a.frames++;
    a.time += delta;
    a.calls += gl.info.render.calls;
    a.tris += gl.info.render.triangles;
    gl.info.reset();
    if (a.time >= 0.5) {
      perfListener?.({
        fps: a.frames / a.time >= 10 ? Math.round(a.frames / a.time) : Math.round((a.frames / a.time) * 10) / 10,
        ms: Math.round((a.time / a.frames) * 1000 * 10) / 10,
        calls: Math.round(a.calls / a.frames),
        triangles: Math.round(a.tris / a.frames),
        textures: gl.info.memory.textures,
        geometries: gl.info.memory.geometries,
      });
      a.frames = 0;
      a.time = 0;
      a.calls = 0;
      a.tris = 0;
    }
  }, -2);

  return null;
};

/** Shift+P overlay: frame rate, draw calls and triangles for the current tier. */
export const PerfOverlay: React.FC<{ open: boolean; quality: string }> = ({ open, quality }) => {
  const [stats, setStats] = useState<PerfStats | null>(null);

  useEffect(() => {
    if (!open) return;
    perfListener = setStats;
    return () => {
      perfListener = null;
    };
  }, [open]);

  if (!open) return null;
  const fps = stats?.fps ?? 0;
  const tone = fps >= 50 ? "#4ade80" : fps >= 30 ? "#fbbf24" : "#f87171";
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 z-20 rounded-sm border border-[#282b31] bg-[#0f1012]/85 px-3 py-2 font-mono text-[10.5px] leading-relaxed text-[#c8c6be] shadow-lg backdrop-blur-md">
      <div className="mb-0.5 flex items-center justify-between gap-4 text-[10px] uppercase tracking-wider text-[#8f8e87]">
        <span>Performance</span>
        <span>{quality}</span>
      </div>
      <div>
        <span style={{ color: tone }} className="font-semibold">
          {fps} fps
        </span>{" "}
        · {stats?.ms ?? 0} ms
      </div>
      <div>{(stats?.calls ?? 0).toLocaleString()} draw calls</div>
      <div>{(stats?.triangles ?? 0).toLocaleString()} triangles</div>
      <div>
        {stats?.geometries ?? 0} geometries · {stats?.textures ?? 0} textures
      </div>
      <div className="mt-0.5 text-[9.5px] text-[#6b6a64]">Shift+P to hide</div>
    </div>
  );
};

/** Toggles the performance overlay with Shift+P (ignored while typing). */
export function usePerfToggle(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.shiftKey || e.key.toLowerCase() !== "p" || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      setOpen((o) => !o);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return open;
}
