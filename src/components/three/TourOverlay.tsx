"use client";

import React, { useEffect, useMemo } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, X } from "lucide-react";
import { useBuildingStore } from "@/store/useBuildingStore";
import { stopTour, useTourStore } from "@/store/useTourStore";
import { TOUR_SPEEDS, tourPoseAt, type TourSpeed } from "@/lib/tour/planTour";
import { fmtArea, fmtLen } from "@/components/editor/plan/units";

const clock = (s: number) => {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, "0")}`;
};

/** Small plan of the floor the camera is on, with the route and a "you are here" dot. */
function TourMiniMap({ floorIndex, x, z, heading }: { floorIndex: number; x: number; z: number; heading: number }) {
  const floor = useBuildingStore((s) => s.project.floors[floorIndex]);
  const plan = useTourStore((s) => s.plan);
  const box = useMemo(() => {
    if (!floor) return null;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const w of floor.walls) {
      for (const p of [w.start, w.end]) {
        minX = Math.min(minX, p[0]);
        maxX = Math.max(maxX, p[0]);
        minZ = Math.min(minZ, p[1]);
        maxZ = Math.max(maxZ, p[1]);
      }
    }
    if (!Number.isFinite(minX)) return null;
    const pad = 0.8;
    return { minX: minX - pad, minZ: minZ - pad, w: maxX - minX + pad * 2, h: maxZ - minZ + pad * 2 };
  }, [floor]);
  const routeOnFloor = useMemo(() => {
    if (!plan || !floor) return "";
    let y0 = 0;
    const floors = useBuildingStore.getState().project.floors;
    for (let i = 0; i < floorIndex; i++) y0 += floors[i].wallHeight + floors[i].slabThickness;
    return plan.points
      .filter((p) => Math.abs(p[1] - (y0 + 1.62)) < 0.3)
      .map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(2)} ${p[2].toFixed(2)}`)
      .join(" ");
  }, [plan, floor, floorIndex]);
  if (!floor || !box) return null;
  const sw = Math.max(box.w, box.h) / 90;
  return (
    <svg
      viewBox={`${box.minX} ${box.minZ} ${box.w} ${box.h}`}
      className="h-full w-full"
      role="img"
      aria-label={`Plan of ${floor.name} showing where the tour is`}
    >
      {floor.rooms.map((r) => (
        <polygon
          key={r.id}
          points={(r.polygon?.length ? r.polygon : [
            [r.bounds.minX, r.bounds.minZ],
            [r.bounds.maxX, r.bounds.minZ],
            [r.bounds.maxX, r.bounds.maxZ],
            [r.bounds.minX, r.bounds.maxZ],
          ]).map((p) => p.join(",")).join(" ")}
          fill="#1d2026"
        />
      ))}
      {floor.walls.map((w) => (
        <line key={w.id} x1={w.start[0]} y1={w.start[1]} x2={w.end[0]} y2={w.end[1]} stroke="#8f8e87" strokeWidth={Math.max(w.thickness, sw)} strokeLinecap="square" />
      ))}
      {routeOnFloor && <path d={routeOnFloor} fill="none" stroke="var(--site-accent, #f59e0b)" strokeOpacity={0.55} strokeWidth={sw * 1.6} strokeDasharray={`${sw * 4} ${sw * 3}`} />}
      <g transform={`translate(${x} ${z}) rotate(${(heading * 180) / Math.PI})`}>
        <path d={`M0 ${-sw * 9} L${sw * 5} ${sw * 4} L0 ${sw * 1.5} L${-sw * 5} ${sw * 4} Z`} fill="var(--site-accent, #f59e0b)" stroke="#0f1012" strokeWidth={sw * 0.8} />
      </g>
    </svg>
  );
}

/** On-screen controls for the guided walkthrough tour. */
export function TourOverlay() {
  const active = useTourStore((s) => s.active);
  const plan = useTourStore((s) => s.plan);
  const time = useTourStore((s) => s.time);
  const playing = useTourStore((s) => s.playing);
  const speed = useTourStore((s) => s.speed);
  const setPlaying = useTourStore((s) => s.setPlaying);
  const setTime = useTourStore((s) => s.setTime);
  const setSpeed = useTourStore((s) => s.setSpeed);
  const floors = useBuildingStore((s) => s.project.floors);

  const pose = plan ? tourPoseAt(plan, time) : null;
  const stop = plan && pose ? plan.stops[pose.stopIndex] : null;
  const arrived = !!(stop && time >= stop.time - 0.2);

  const goTo = (dir: 1 | -1) => {
    if (!plan) return;
    if (dir > 0) {
      const next = plan.stops.find((s) => s.time > time + 0.3);
      setTime(next ? next.time : plan.duration);
    } else {
      const prev = [...plan.stops].reverse().find((s) => s.time < time - 1.2);
      setTime(prev ? prev.time : 0);
    }
  };

  // Space: play/pause · ←/→: previous/next room · Esc: leave the tour.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (e.key === " ") {
        e.preventDefault();
        const st = useTourStore.getState();
        st.setPlaying(!st.playing);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(-1);
      } else if (e.key === "Escape") {
        stopTour();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // goTo reads the latest store values through `plan`/`time` captured each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, plan, time]);

  if (!active || !plan || !pose) return null;
  const ended = time >= plan.duration - 0.05;
  const heading = Math.atan2(pose.target[0] - pose.position[0], -(pose.target[2] - pose.position[2]));
  const floorName = floors[stop?.floorIndex ?? pose.floorIndex]?.name ?? "";

  return (
    <>
      {/* Where we are */}
      <div className="pointer-events-none absolute top-3 left-1/2 z-20 -translate-x-1/2 text-center">
        <div className="rounded-sm border border-[#282b31] bg-[#0f1012]/85 px-4 py-2 shadow-lg backdrop-blur-md">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#8f8e87]">
            {time < (plan.stops[0]?.time ?? 0) - 0.2 && plan.entrance ? "Arriving" : arrived ? "Now in" : "Heading to"} · {floorName}
          </div>
          <div className="font-display text-lg font-semibold leading-tight text-[#f4f2ec]">
            {time < (plan.stops[0]?.time ?? 0) - 0.2 && plan.entrance ? "Main entrance" : stop?.name ?? ""}
          </div>
          {stop && arrived && (
            <div className="text-[11.5px] text-[#c8c6be]">
              {fmtLen(stop.size[0], "ft")} × {fmtLen(stop.size[1], "ft")} · {fmtArea(stop.size[0] * stop.size[1], "ft")} ·{" "}
              {fmtArea(stop.size[0] * stop.size[1], "m")}
            </div>
          )}
        </div>
      </div>

      {/* Mini plan */}
      <div className="pointer-events-none absolute bottom-20 left-3 z-20 hidden h-36 w-44 rounded-sm border border-[#282b31] bg-[#0f1012]/85 p-1.5 shadow-lg backdrop-blur-md sm:block">
        <TourMiniMap floorIndex={stop && arrived ? stop.floorIndex : pose.floorIndex} x={pose.position[0]} z={pose.position[2]} heading={heading} />
      </div>

      {/* Controls */}
      <div className="absolute bottom-3 left-1/2 z-20 w-[min(640px,calc(100%-1.5rem))] -translate-x-1/2 rounded-sm border border-[#282b31] bg-[#0f1012]/90 px-3 py-2 shadow-lg backdrop-blur-md">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => goTo(-1)} aria-label="Previous room" title="Previous room (←)" className="flex h-9 w-9 items-center justify-center rounded-sm text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec] cursor-pointer">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying(!playing)}
            aria-label={ended ? "Replay tour" : playing ? "Pause tour" : "Play tour"}
            title={ended ? "Replay" : playing ? "Pause (Space)" : "Play (Space)"}
            className="flex h-9 w-9 items-center justify-center rounded-sm cursor-pointer"
            style={{ backgroundColor: "var(--site-accent, #f59e0b)", color: "var(--site-accent-ink, #111214)" }}
          >
            {ended ? <RotateCcw className="h-4 w-4" /> : playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button type="button" onClick={() => goTo(1)} aria-label="Next room" title="Next room (→)" className="flex h-9 w-9 items-center justify-center rounded-sm text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec] cursor-pointer">
            <ChevronRight className="h-4 w-4" />
          </button>

          <div className="mx-1 flex min-w-0 flex-1 flex-col gap-1">
            <input
              type="range"
              min={0}
              max={plan.duration}
              step={0.1}
              value={time}
              onChange={(e) => setTime(Number(e.target.value))}
              aria-label="Tour position"
              className="w-full accent-[var(--site-accent,#f59e0b)]"
            />
            <div className="flex justify-between font-mono text-[10px] text-[#8f8e87]">
              <span>{clock(time)}</span>
              <span className="truncate px-2">
                Room {Math.min(plan.stops.length, pose.stopIndex + 1)} of {plan.stops.length}
              </span>
              <span>{clock(plan.duration)}</span>
            </div>
          </div>

          <div className="hidden items-center rounded-sm border border-[#282b31] sm:flex" role="group" aria-label="Tour speed">
            {(Object.keys(TOUR_SPEEDS) as TourSpeed[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                aria-pressed={speed === s}
                className={`px-2 py-1.5 text-[11px] font-medium cursor-pointer ${speed === s ? "bg-[#282b31] text-[#f4f2ec]" : "text-[#8f8e87] hover:text-[#f4f2ec]"}`}
              >
                {TOUR_SPEEDS[s].label}
              </button>
            ))}
          </div>
          <button type="button" onClick={stopTour} aria-label="Exit tour" title="Exit tour (Esc)" className="flex h-9 items-center gap-1 rounded-sm px-2 text-[12px] text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec] cursor-pointer">
            <X className="h-4 w-4" /> <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
        {plan.skipped.length > 0 && (
          <div className="mt-1.5 border-t border-[#282b31] pt-1.5 text-[11px] text-[#8f8e87]">
            Not on the tour (no doorway to reach them): {plan.skipped.join(", ")}. Add a door in the 2D editor to include them.
          </div>
        )}
      </div>
    </>
  );
}
