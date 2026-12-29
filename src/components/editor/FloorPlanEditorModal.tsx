"use client";

/**
 * 2D floor plan editor.
 *
 * Layout: top bar (name, undo/redo, zoom, export, apply) · tool rail · canvas ·
 * inspector · status bar. Drawing logic lives in ./plan (geometry, snapping,
 * rendering, history); this file wires input to it.
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AppWindow,
  Check,
  Columns3,
  Copy,
  DoorOpen,
  Download,
  Eraser,
  FileDown,
  Footprints,
  Hand,
  Keyboard,
  Magnet,
  Maximize,
  Minus,
  Moon,
  MousePointer2,
  Plus,
  Redo2,
  Ruler,
  SlidersHorizontal,
  Square,
  Sun,
  Trash2,
  Undo2,
  X,
  PenLine,
  Ruler as RulerIcon,
  LayoutGrid,
  Compass,
  PenTool,
  Layers,
  ChevronDown,
} from "lucide-react";
import { defaultFloorName, useBuildingStore } from "@/store/useBuildingStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { FloorData, OpeningElement, WallElement } from "@/types/building";
import { Button } from "@/components/ui/button";
import { autoFurnishFloor } from "@/lib/autoFurnish";
import { buildExportFileBase } from "@/lib/exportFilename";
import { exportCanvasAsPDF } from "@/lib/exportManager";
import { projectToDxf } from "@/lib/drawings/dxf";
import { downloadBlob } from "@/lib/drawings/pdf";
import { generateId } from "@/lib/utils";
import { cn } from "@/lib/utils";
import {
  Pt,
  SnapResult,
  View,
  addRectWalls,
  cloneFloorContent,
  deleteTarget,
  dist,
  fitView,
  hitTest,
  makeColumn,
  makeRoom,
  makeStaircase,
  makeVehicleForParking,
  makeWall,
  moveColumn,
  moveJoint,
  moveStaircase,
  moveVehicle,
  moveWall,
  nearestWallForOpening,
  projectOnSegment,
  r2,
  rotateStaircase,
  rotateVehicle,
  rp,
  scaleFloor,
  setRoomBounds,
  snapPoint,
  snapStep,
  toScreen,
  toWorld,
  wallLength,
  zoomAt,
} from "./plan/geometry";
import { Preview, Theme, renderPlan } from "./plan/renderPlan";
import { useUndoable } from "./plan/useUndoable";
import { DEFAULT_TOOL_OPTIONS, Inspector, ROOM_LABELS, Tool, ToolOptions } from "./plan/Inspector";
import { DisplayUnit, fmtLen, parseLengthInput } from "./plan/units";

type Sel = { kind: "wall" | "opening" | "room" | "vehicle" | "column" | "staircase"; id: string } | null;

type Drag =
  | { type: "pan"; start: Pt; view: View; moved: boolean }
  | { type: "joint"; wallId: string; from: Pt; fixed: Pt; only?: string; orig: FloorData; downScreen: Pt; moved: boolean }
  | { type: "wall"; id: string; start: Pt; orig: FloorData; downScreen: Pt; moved: boolean }
  | { type: "room"; id: string; start: Pt; orig: FloorData; downScreen: Pt; moved: boolean }
  | { type: "room-corner"; id: string; fixed: Pt; orig: FloorData; moved: boolean }
  | { type: "opening"; id: string; orig: FloorData; downScreen: Pt; moved: boolean }
  | { type: "vehicle"; id: string; start: Pt; orig: FloorData; downScreen: Pt; moved: boolean }
  | { type: "vehicle-rotate"; id: string; orig: FloorData; moved: boolean }
  | { type: "column"; id: string; start: Pt; orig: FloorData; downScreen: Pt; moved: boolean }
  | { type: "staircase"; id: string; start: Pt; orig: FloorData; downScreen: Pt; moved: boolean }
  | { type: "staircase-rotate"; id: string; orig: FloorData; moved: boolean }
  | { type: "room-draw"; a: Pt; b: Pt }
  | { type: "measure"; a: Pt; b: Pt }
  | { type: "wall-first"; downScreen: Pt };

type NewFloorSpec = {
  kind: "create";
  level: number;
  name: string;
  copyFromFloorId: string | null;
  copyMode: "all" | "structure" | "blank";
};

const TOOLS: { id: Tool; label: string; key: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "select", label: "Select", key: "V", icon: MousePointer2 },
  { id: "pan", label: "Pan", key: "H", icon: Hand },
  { id: "wall", label: "Wall", key: "W", icon: PenLine },
  { id: "room", label: "Room", key: "R", icon: Square },
  { id: "door", label: "Door", key: "D", icon: DoorOpen },
  { id: "window", label: "Window", key: "N", icon: AppWindow },
  { id: "column", label: "Column", key: "C", icon: Columns3 },
  { id: "staircase", label: "Staircase", key: "S", icon: Footprints },
  { id: "measure", label: "Measure & scale", key: "M", icon: Ruler },
  { id: "eraser", label: "Eraser", key: "E", icon: Eraser },
];

const STATUS_HINT: Record<Tool, string> = {
  select: "Click to select · drag to move · drag empty space to pan",
  pan: "Drag to pan · scroll to zoom",
  wall: "Click to add corners · type a length + Enter · Shift = straight · Esc to finish",
  room: "Drag to draw a room",
  door: "Click a wall to place a door",
  window: "Click a wall to place a window",
  column: "Click to place an RCC column (snaps to corners & floor below)",
  staircase: "Click to place a staircase · rotate in Select mode",
  measure: "Drag across a known dimension to set the scale",
  eraser: "Click anything to delete it",
};

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);

export const FloorPlanEditorModal: React.FC = () => {
  const show2DEditor = useBuildingStore((s) => s.show2DEditor);
  const setShow2DEditor = useBuildingStore((s) => s.setShow2DEditor);
  const project = useBuildingStore((s) => s.project);
  const activeFloorIndex = useBuildingStore((s) => s.view.activeFloorIndex);
  const integrateFloorPlan = useBuildingStore((s) => s.integrateFloorPlan);
  const settings = useSettingsStore((s) => s.settings);
  const northAngleDeg = useBuildingStore((s) => s.project.site?.northAngleDeg ?? 0);
  const updateSite = useBuildingStore((s) => s.updateSite);
  const setActiveFloorIndex = useBuildingStore((s) => s.setActiveFloorIndex);
  const createFloor = useBuildingStore((s) => s.createFloor);

  const hist = useUndoable<FloorData>();
  const draft = hist.present;

  const [tool, setToolState] = useState<Tool>("select");
  const [opts, setOpts] = useState<ToolOptions>(DEFAULT_TOOL_OPTIONS);
  const [sel, setSel] = useState<Sel>(null);
  const [hover, setHover] = useState<Sel>(null);
  const [view, setView] = useState<View>({ scale: 38, ox: 400, oy: 300 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [theme, setTheme] = useState<Theme>("light");
  const [unit, setUnit] = useState<DisplayUnit>("ft");
  const [snapOn, setSnapOn] = useState(true);
  const [showDims, setShowDims] = useState(true);
  const [showVastu, setShowVastu] = useState(false);
  const [bgImg, setBgImg] = useState<HTMLImageElement | null>(null);
  const [bg, setBg] = useState({ visible: true, opacity: 0.35 });
  const [cursor, setCursor] = useState<{ screen: Pt; world: Pt; snap: SnapResult } | null>(null);
  const [chain, setChain] = useState<{ start: Pt; anchor: Pt; count: number } | null>(null);
  const [lengthBuf, setLengthBuf] = useState("");
  const [measure, setMeasure] = useState<{ a: Pt; b: Pt } | null>(null);
  const [spaceDown, setSpaceDown] = useState(false);
  const [shiftDown, setShiftDown] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  /** Floor the editor is showing (an index into project.floors). */
  const [editIndex, setEditIndex] = useState(0);
  /** Floor the user asked to switch to (or new floor spec) while this one has unsaved edits. */
  const [pendingSwitch, setPendingSwitch] = useState<number | NewFloorSpec | null>(null);
  const [floorMenuOpen, setFloorMenuOpen] = useState(false);
  const [showBelow, setShowBelow] = useState(true);
  /** "below" = floor directly below editIndex, or an explicit floor.id */
  const [ghostFloorId, setGhostFloorId] = useState<string>("below");
  const [dragTick, setDragTick] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const initialJson = useRef("");
  const needsFit = useRef(false);

  const step = snapStep(view.scale, unit);

  // The floor immediately below the one being edited.
  const floorBelow = useMemo(
    () => (editIndex > 0 ? project.floors[editIndex - 1] ?? null : null),
    [project.floors, editIndex]
  );

  // Chosen underlay floor for tracing and vertical snapping.
  const ghostFloor = useMemo(() => {
    if (ghostFloorId === "below") return floorBelow;
    const found = project.floors.find((f) => f.id === ghostFloorId);
    if (found && draft && found.id === draft.id) return floorBelow;
    return found ?? floorBelow;
  }, [ghostFloorId, floorBelow, project.floors, draft]);

  // ---- open / close / switch floor ----------------------------------------
  /** Loads one floor of the project into the editor (fresh undo history). */
  const loadFloor = (index: number, fitToScreen: boolean) => {
    const floors = useBuildingStore.getState().project.floors;
    const i = Math.max(0, Math.min(index, floors.length - 1));
    const src = floors[i];
    if (!src) return;
    setEditIndex(i);
    const copy: FloorData = JSON.parse(JSON.stringify(src));
    if (copy.vehicles.length === 0) {
      const parkingRooms = copy.rooms.filter((r) => r.type === "parking");
      if (parkingRooms.length > 0) {
        copy.vehicles = parkingRooms.map((r) => makeVehicleForParking(copy.id, r));
      }
    }
    initialJson.current = JSON.stringify(copy);
    hist.reset(copy);
    setSel(null);
    setHover(null);
    setChain(null);
    setLengthBuf("");
    setMeasure(null);
    setConfirmDiscard(false);
    setPendingSwitch(null);
    setFloorMenuOpen(false);
    setToolState(copy.walls.length === 0 && copy.rooms.length === 0 ? "wall" : "select");
    // Switching floors keeps the zoom and position, so floors line up on screen.
    if (fitToScreen) needsFit.current = true;
    if (copy.calibration?.imageDataUrl) {
      const img = new Image();
      img.onload = () => setBgImg(img);
      img.src = copy.calibration.imageDataUrl;
    } else setBgImg(null);
  };

  useEffect(() => {
    if (!show2DEditor) return;
    loadFloor(activeFloorIndex, true);
    // Only when the editor opens; edits to the project while open are not pulled in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show2DEditor]);

  // ---- canvas sizing ------------------------------------------------------
  useLayoutEffect(() => {
    if (!show2DEditor) return;
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setSize({ w: Math.floor(r.width), h: Math.floor(r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [show2DEditor, draft === null]);

  const underlayExtents = useMemo(() => {
    if (!bgImg || !draft?.calibration) return null;
    const ppm = draft.calibration.pixelsPerMeter || 50;
    const w = bgImg.naturalWidth / ppm;
    const h = bgImg.naturalHeight / ppm;
    const ox = draft.calibration.originOffsetX || 0;
    const oz = draft.calibration.originOffsetZ || 0;
    return { minX: ox - w / 2, maxX: ox + w / 2, minZ: oz - h / 2, maxZ: oz + h / 2 };
  }, [bgImg, draft?.calibration]);

  const fit = useCallback(() => {
    if (!draft || size.w === 0) return;
    const hasContent = draft.walls.length + draft.rooms.length > 0;
    setView(fitView(draft, size.w, size.h, 80, hasContent ? null : underlayExtents));
  }, [draft, size, underlayExtents]);

  useEffect(() => {
    if (needsFit.current && draft && size.w > 0) {
      needsFit.current = false;
      fit();
    }
  }, [draft, size, fit]);

  // ---- derived preview ----------------------------------------------------
  const preview: Preview | null = useMemo(() => {
    if (!draft) return null;
    const d = dragRef.current;
    if (d?.type === "room-draw") return { kind: "room", a: d.a, b: d.b, type: opts.roomType };
    if (d?.type === "measure") return { kind: "measure", a: d.a, b: d.b };
    if (tool === "measure" && measure) return { kind: "measure", a: measure.a, b: measure.b };
    if (tool === "wall" && chain && cursor) {
      let b = cursor.snap.p;
      let lengthText: string | undefined;
      if (lengthBuf) {
        const L = parseLengthInput(lengthBuf, unit);
        const dir = unitDir(chain.anchor, cursor.snap.p);
        if (L) b = rp([chain.anchor[0] + dir[0] * L, chain.anchor[1] + dir[1] * L]);
        lengthText = `${lengthBuf}${L ? "" : " ?"}`;
      }
      return {
        kind: "wall",
        a: chain.anchor,
        b,
        isExternal: opts.wallExternal,
        thickness: opts.wallExternal ? draft.externalWallThickness : draft.internalWallThickness,
        lengthText,
      };
    }
    if ((tool === "door" || tool === "window") && cursor) {
      const width = tool === "door" ? opts.doorWidth : opts.windowWidth;
      const hit = nearestWallForOpening(draft, cursor.world, 22 / view.scale + 0.15, width);
      if (hit) return { kind: "opening", wallId: hit.wall.id, offset: hit.offset, width, type: tool };
    }
    if (tool === "column" && cursor) {
      return {
        kind: "column",
        pos: cursor.snap.p,
        width: opts.columnWidth,
        depth: opts.columnDepth,
        shape: opts.columnShape,
      };
    }
    if (tool === "staircase" && cursor) {
      return {
        kind: "staircase",
        stair: makeStaircase(draft, cursor.snap.p, {
          style: opts.stairStyle,
          width: opts.stairWidth,
          runLength: opts.stairRunLength,
          steps: opts.stairSteps,
        }),
      };
    }
    return null;
    // dragTick re-evaluates while dragging (dragRef is a ref)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, tool, chain, cursor, lengthBuf, unit, opts, view.scale, measure, dragTick]);

  // ---- render -------------------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!show2DEditor || !draft || !canvas || size.w === 0) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== size.w * dpr || canvas.height !== size.h * dpr) {
      canvas.width = size.w * dpr;
      canvas.height = size.h * dpr;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const raf = requestAnimationFrame(() => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const showSnap =
        cursor &&
        !spaceDown &&
        (tool === "wall" ||
          tool === "room" ||
          tool === "column" ||
          tool === "staircase" ||
          tool === "measure" ||
          (dragRef.current && ["joint", "room-corner", "room-draw", "column", "staircase"].includes(dragRef.current.type)));
      renderPlan(ctx, {
        width: size.w,
        height: size.h,
        view,
        floor: draft,
        theme,
        unit,
        showDimensions: showDims,
        showGrid: true,
        underlay:
          bgImg && bg.visible && draft.calibration
            ? {
                img: bgImg,
                opacity: bg.opacity,
                ppm: draft.calibration.pixelsPerMeter || 50,
                offsetX: draft.calibration.originOffsetX || 0,
                offsetZ: draft.calibration.originOffsetZ || 0,
              }
            : null,
        selection: sel,
        hover: tool === "select" || tool === "eraser" ? hover : null,
        preview,
        snap: showSnap ? cursor!.snap : null,
        chainStart: tool === "wall" && chain && chain.count >= 2 ? chain.start : null,
        showNorth: true,
        northAngleDeg,
        vastuGrid: showVastu,
        ghostFloor: showBelow ? ghostFloor : null,
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [show2DEditor, draft, size, view, theme, unit, showDims, bgImg, bg, sel, hover, preview, cursor, chain, tool, spaceDown, northAngleDeg, showVastu, showBelow, ghostFloor]);

  // ---- helpers ------------------------------------------------------------
  const setTool = (t: Tool) => {
    setToolState(t);
    setChain(null);
    setLengthBuf("");
    setMeasure(null);
    setHover(null);
    if (t !== "select") setSel(null);
  };

  const screenOf = (e: { clientX: number; clientY: number }): Pt => {
    const r = canvasRef.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  const snap = (raw: Pt, anchor?: Pt | null, exclude?: Pt[], ortho = shiftDown): SnapResult =>
    snapPoint(raw, {
      floor: draft!,
      view,
      gridOn: snapOn,
      gridStep: step,
      anchor,
      ortho,
      exclude,
      ghostFloor: showBelow ? ghostFloor : null,
    });

  const commit = hist.commit;

  const addWall = (a: Pt, b: Pt) => {
    if (!draft || dist(a, b) < 0.05) return false;
    commit((cur) => ({ ...cur, walls: [...cur.walls, makeWall(cur, a, b, opts.wallExternal)] }));
    return true;
  };

  /** Adds a segment from the chain anchor to p and continues (or closes) the chain. */
  const chainTo = (p: Pt) => {
    if (!chain) return;
    if (!addWall(chain.anchor, p)) return;
    const closes = chain.count >= 2 && dist(p, chain.start) < 1e-3;
    setChain(closes ? null : { start: chain.start, anchor: p, count: chain.count + 1 });
    setLengthBuf("");
  };

  const applyLengthBuffer = () => {
    if (!chain || !cursor) return;
    const L = parseLengthInput(lengthBuf, unit);
    if (!L) return;
    const dir = unitDir(chain.anchor, cursor.snap.p);
    chainTo(rp([chain.anchor[0] + dir[0] * L, chain.anchor[1] + dir[1] * L]));
  };

  const deleteSelection = () => {
    if (!sel || !draft) return;
    commit(deleteTarget(draft, sel));
    setSel(null);
  };

  const nudge = (dx: number, dz: number) => {
    if (!sel || !draft) return;
    if (sel.kind === "wall") commit(moveWall(draft, sel.id, [dx, dz]));
    else if (sel.kind === "vehicle") commit(moveVehicle(draft, sel.id, [dx, dz]));
    else if (sel.kind === "column") commit(moveColumn(draft, sel.id, [dx, dz]));
    else if (sel.kind === "staircase") commit(moveStaircase(draft, sel.id, [dx, dz]));
    else if (sel.kind === "room") {
      const r = draft.rooms.find((x) => x.id === sel.id);
      if (r) {
        const b = r.bounds;
        commit({ ...draft, rooms: draft.rooms.map((x) => (x.id === r.id ? setRoomBounds(r, b.minX + dx, b.maxX + dx, b.minZ + dz, b.maxZ + dz) : x)) });
      }
    } else if (sel.kind === "opening") {
      const op = draft.openings.find((o) => o.id === sel.id);
      const w = op && draft.walls.find((x) => x.id === op.wallId);
      if (op && w) {
        const len = wallLength(w);
        const ux = (w.end[0] - w.start[0]) / len;
        const uz = (w.end[1] - w.start[1]) / len;
        const along = dx * ux + dz * uz;
        const half = op.width / 2 + 0.05;
        const offset = r2(Math.min(len - half, Math.max(half, op.offset + along)));
        commit({ ...draft, openings: draft.openings.map((o) => (o.id === op.id ? { ...o, offset } : o)) });
      }
    }
  };

  const zoomBy = (factor: number) => setView((v) => zoomAt(v, [size.w / 2, size.h / 2], factor));

  const isDirty = () => !!draft && JSON.stringify(draft) !== initialJson.current;

  /** Writes the draft into the 3D model (closing room-only plans with walls first). */
  const saveDraftToProject = () => {
    if (!draft) return;
    let next: FloorData = draft;
    if (draft.rooms.length > 0 && draft.walls.length === 0) {
      next = draft.rooms.reduce((f, r) => addRectWalls(f, [r.bounds.minX, r.bounds.minZ], [r.bounds.maxX, r.bounds.maxZ], false), draft);
      // outer boundary walls become external
      next = { ...next, walls: next.walls.map((w) => markExternal(w, next)) };
    }
    integrateFloorPlan(next.rooms.length > 0 ? autoFurnishFloor(next) : next, next.level);
  };

  const goToFloor = (target: number | NewFloorSpec) => {
    if (typeof target === "number") {
      const n = useBuildingStore.getState().project.floors.length;
      target = Math.max(0, Math.min(target, n - 1));
      if (target === editIndex) {
        setFloorMenuOpen(false);
        return;
      }
    }
    setFloorMenuOpen(false);
    setConfirmDiscard(false);
    if (isDirty()) {
      setPendingSwitch(target);
      return;
    }
    switchNow(target);
  };

  const switchNow = (target: number | NewFloorSpec) => {
    let index: number;
    if (typeof target !== "number") {
      index = createFloor({
        level: target.level,
        name: target.name,
        copyFromFloorId: target.copyFromFloorId,
        copyMode: target.copyMode,
      });
    } else index = target;
    setActiveFloorIndex(index);
    loadFloor(index, false);
  };

  const resolvePendingSwitch = (save: boolean) => {
    if (pendingSwitch === null) return;
    if (save && draft) saveDraftToProject();
    switchNow(pendingSwitch);
  };

  const copyFromSourceFloor = (source: FloorData, mode: "all" | "structure") => {
    if (!draft) return;
    const copied = cloneFloorContent(source, draft, mode);
    commit(copied);
    setSel(null);
    setChain(null);
    setFloorMenuOpen(false);
    setToolState("select");
    if (size.w > 0 && copied.walls.length + copied.rooms.length + copied.columns.length > 0) {
      setView(fitView(copied, size.w, size.h, 80));
    }
  };

  const requestClose = () => {
    if (isDirty()) setConfirmDiscard(true);
    else setShow2DEditor(false);
  };

  // ---- pointer input ------------------------------------------------------
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draft) return;
    const screen = screenOf(e);
    const world = toWorld(view, screen);
    e.currentTarget.setPointerCapture(e.pointerId);
    // Take focus off toolbar buttons so Enter/Space go to the editor, not a button.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setConfirmDiscard(false);

    // Pan: middle button, space held, or pan tool
    if (e.button === 1 || spaceDown || tool === "pan") {
      dragRef.current = { type: "pan", start: screen, view, moved: false };
      setDragTick((t) => t + 1);
      return;
    }
    if (e.button !== 0) return;

    if (tool === "select") {
      const t = hitTest(draft, view, world, sel);
      if (!t) {
        setSel(null);
        dragRef.current = { type: "pan", start: screen, view, moved: false };
      } else if (t.kind === "wall-end") {
        const w = draft.walls.find((x) => x.id === t.id)!;
        const from = t.end === "start" ? w.start : w.end;
        const fixed = t.end === "start" ? w.end : w.start;
        dragRef.current = { type: "joint", wallId: w.id, from, fixed, only: e.altKey ? w.id : undefined, orig: draft, downScreen: screen, moved: false };
      } else if (t.kind === "room-corner") {
        const r = draft.rooms.find((x) => x.id === t.id)!;
        const c = [
          [r.bounds.minX, r.bounds.minZ],
          [r.bounds.maxX, r.bounds.minZ],
          [r.bounds.maxX, r.bounds.maxZ],
          [r.bounds.minX, r.bounds.maxZ],
        ] as Pt[];
        dragRef.current = { type: "room-corner", id: r.id, fixed: c[(t.corner + 2) % 4], orig: draft, moved: false };
      } else if (t.kind === "vehicle-rotate") {
        dragRef.current = { type: "vehicle-rotate", id: t.id, orig: draft, moved: false };
      } else if (t.kind === "staircase-rotate") {
        dragRef.current = { type: "staircase-rotate", id: t.id, orig: draft, moved: false };
      } else {
        setSel({ kind: t.kind, id: t.id });
        const start = snap(world).p;
        if (t.kind === "wall") dragRef.current = { type: "wall", id: t.id, start, orig: draft, downScreen: screen, moved: false };
        else if (t.kind === "room") dragRef.current = { type: "room", id: t.id, start, orig: draft, downScreen: screen, moved: false };
        else if (t.kind === "vehicle") dragRef.current = { type: "vehicle", id: t.id, start: snapOn ? start : world, orig: draft, downScreen: screen, moved: false };
        else if (t.kind === "column") dragRef.current = { type: "column", id: t.id, start, orig: draft, downScreen: screen, moved: false };
        else if (t.kind === "staircase") dragRef.current = { type: "staircase", id: t.id, start, orig: draft, downScreen: screen, moved: false };
        else dragRef.current = { type: "opening", id: t.id, orig: draft, downScreen: screen, moved: false };
      }
      setDragTick((x) => x + 1);
      return;
    }

    if (tool === "eraser") {
      const t = hitTest(draft, view, world, null);
      if (t && (t.kind === "wall" || t.kind === "opening" || t.kind === "room" || t.kind === "vehicle" || t.kind === "column" || t.kind === "staircase")) {
        commit(deleteTarget(draft, t));
        setHover(null);
      }
      return;
    }

    if (tool === "column") {
      const p = snap(world).p;
      const col = makeColumn(draft, p, {
        width: opts.columnWidth,
        depth: opts.columnDepth,
        shape: opts.columnShape,
      });
      commit({ ...draft, columns: [...draft.columns, col] });
      setSel({ kind: "column", id: col.id });
      return;
    }

    if (tool === "staircase") {
      const p = snap(world).p;
      const st = makeStaircase(draft, p, {
        style: opts.stairStyle,
        width: opts.stairWidth,
        runLength: opts.stairRunLength,
        steps: opts.stairSteps,
      });
      commit({ ...draft, staircases: [...draft.staircases, st] });
      setSel({ kind: "staircase", id: st.id });
      return;
    }

    if (tool === "wall") {
      const p = snap(world, chain?.anchor ?? null).p;
      if (!chain) {
        setChain({ start: p, anchor: p, count: 0 });
        dragRef.current = { type: "wall-first", downScreen: screen };
      } else if (lengthBuf && parseLengthInput(lengthBuf, unit)) {
        applyLengthBuffer();
      } else {
        chainTo(p);
      }
      return;
    }

    if (tool === "room") {
      const a = snap(world).p;
      dragRef.current = { type: "room-draw", a, b: a };
      setDragTick((x) => x + 1);
      return;
    }

    if (tool === "door" || tool === "window") {
      // Use the click position itself, not the last hover preview, which can be stale.
      const width = tool === "door" ? opts.doorWidth : opts.windowWidth;
      const hit = nearestWallForOpening(draft, world, 22 / view.scale + 0.15, width);
      if (hit) {
        const isDoor = tool === "door";
        const op: OpeningElement = {
          id: generateId("op"),
          floorId: draft.id,
          wallId: hit.wall.id,
          type: isDoor ? "door" : "window",
          variant: isDoor ? opts.doorVariant : opts.windowVariant,
          offset: hit.offset,
          width,
          height: isDoor ? (opts.doorVariant === "main_entry" ? 2.3 : 2.15) : 1.4,
          sillHeight: isDoor ? 0 : 0.85,
          frameColor: isDoor ? "#4f3726" : "#24272d",
          panelColor: isDoor ? "#8a6244" : "#8ec5e8",
        };
        commit({ ...draft, openings: [...draft.openings, op] });
      }
      return;
    }

    if (tool === "measure") {
      const a = snapPoint(world, { floor: draft, view, gridOn: false, gridStep: step }).p;
      setMeasure(null);
      dragRef.current = { type: "measure", a, b: a };
      setDragTick((x) => x + 1);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draft) return;
    const screen = screenOf(e);
    const world = toWorld(view, screen);
    const d = dragRef.current;
    const ortho = e.shiftKey;

    // cursor + snap for previews
    const anchor = tool === "wall" ? chain?.anchor ?? null : d?.type === "joint" ? d.fixed : null;
    const exclude = d?.type === "joint" ? [d.from] : undefined;
    const sr =
      tool === "measure"
        ? snapPoint(world, { floor: draft, view, gridOn: false, gridStep: step })
        : snap(world, anchor, exclude, ortho);
    setCursor({ screen, world, snap: sr });

    if (!d) {
      if (tool === "select" || tool === "eraser") {
        const t = hitTest(draft, view, world, tool === "select" ? sel : null);
        setHover(
          t && (t.kind === "wall" || t.kind === "opening" || t.kind === "room" || t.kind === "vehicle" || t.kind === "column" || t.kind === "staircase")
            ? { kind: t.kind, id: t.id }
            : null
        );
      }
      return;
    }

    const movedEnough = (down: Pt) => dist(down, screen) > 3;

    switch (d.type) {
      case "pan":
        d.moved = true;
        setView({ ...d.view, ox: d.view.ox + screen[0] - d.start[0], oy: d.view.oy + screen[1] - d.start[1] });
        return;
      case "joint":
        if (!d.moved && !movedEnough(d.downScreen)) return;
        d.moved = true;
        hist.preview(moveJoint(d.orig, d.from, sr.p, d.only));
        return;
      case "wall": {
        if (!d.moved && !movedEnough(d.downScreen)) return;
        d.moved = true;
        const p = snap(world, null, undefined, false).p;
        let delta: Pt = [p[0] - d.start[0], p[1] - d.start[1]];
        if (ortho) delta = Math.abs(delta[0]) > Math.abs(delta[1]) ? [delta[0], 0] : [0, delta[1]];
        hist.preview(moveWall(d.orig, d.id, delta));
        return;
      }
      case "room": {
        if (!d.moved && !movedEnough(d.downScreen)) return;
        d.moved = true;
        const p = snap(world, null, undefined, false).p;
        const dx = p[0] - d.start[0];
        const dz = p[1] - d.start[1];
        hist.preview({
          ...d.orig,
          rooms: d.orig.rooms.map((r) =>
            r.id === d.id ? setRoomBounds(r, r.bounds.minX + dx, r.bounds.maxX + dx, r.bounds.minZ + dz, r.bounds.maxZ + dz) : r
          ),
          vehicles: d.orig.vehicles.map((v) =>
            v.roomId === d.id
              ? { ...v, position: [r2(v.position[0] + dx), v.position[1], r2(v.position[2] + dz)] }
              : v
          ),
        });
        return;
      }
      case "vehicle": {
        if (!d.moved && !movedEnough(d.downScreen)) return;
        d.moved = true;
        const p = snapOn ? snap(world, null, undefined, false).p : world;
        let delta: Pt = [p[0] - d.start[0], p[1] - d.start[1]];
        if (ortho) delta = Math.abs(delta[0]) > Math.abs(delta[1]) ? [delta[0], 0] : [0, delta[1]];
        hist.preview(moveVehicle(d.orig, d.id, delta));
        return;
      }
      case "vehicle-rotate": {
        const v = d.orig.vehicles.find((x) => x.id === d.id);
        if (!v) return;
        d.moved = true;
        let ang = Math.atan2(world[0] - v.position[0], world[1] - v.position[2]);
        if (ortho) {
          const snapRad = Math.PI / 4;
          ang = Math.round(ang / snapRad) * snapRad;
        } else if (snapOn) {
          const snapRad = Math.PI / 12;
          ang = Math.round(ang / snapRad) * snapRad;
        }
        hist.preview(rotateVehicle(d.orig, d.id, ang));
        return;
      }
      case "column": {
        if (!d.moved && !movedEnough(d.downScreen)) return;
        d.moved = true;
        const p = snap(world, null, undefined, false).p;
        hist.preview(moveColumn(d.orig, d.id, [p[0] - d.start[0], p[1] - d.start[1]]));
        return;
      }
      case "staircase": {
        if (!d.moved && !movedEnough(d.downScreen)) return;
        d.moved = true;
        const p = snap(world, null, undefined, false).p;
        hist.preview(moveStaircase(d.orig, d.id, [p[0] - d.start[0], p[1] - d.start[1]]));
        return;
      }
      case "staircase-rotate": {
        const st = d.orig.staircases.find((x) => x.id === d.id);
        if (!st) return;
        d.moved = true;
        let ang = Math.atan2(world[0] - st.position[0], world[1] - st.position[1]);
        const snapRad = ortho ? Math.PI / 4 : snapOn ? Math.PI / 12 : 0;
        if (snapRad > 0) ang = Math.round(ang / snapRad) * snapRad;
        hist.preview(rotateStaircase(d.orig, d.id, ang));
        return;
      }
      case "room-corner": {
        d.moved = true;
        const p = sr.p;
        hist.preview({
          ...d.orig,
          rooms: d.orig.rooms.map((r) => (r.id === d.id ? setRoomBounds(r, d.fixed[0], p[0], d.fixed[1], p[1]) : r)),
        });
        return;
      }
      case "opening": {
        if (!d.moved && !movedEnough(d.downScreen)) return;
        d.moved = true;
        const op = d.orig.openings.find((o) => o.id === d.id);
        const w = op && d.orig.walls.find((x) => x.id === op.wallId);
        if (!op || !w) return;
        const len = wallLength(w);
        const pr = projectOnSegment(world, w.start, w.end);
        const half = op.width / 2 + 0.05;
        let offset = pr.t * len;
        if (snapOn) offset = Math.round(offset / step) * step;
        offset = r2(Math.min(len - half, Math.max(half, offset)));
        hist.preview({ ...d.orig, openings: d.orig.openings.map((o) => (o.id === d.id ? { ...o, offset } : o)) });
        return;
      }
      case "room-draw":
      case "measure":
        d.b = d.type === "measure" ? sr.p : snap(world).p;
        setDragTick((x) => x + 1);
        return;
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d || !draft) return;
    const screen = screenOf(e);

    switch (d.type) {
      case "joint":
      case "wall":
      case "room":
      case "room-corner":
      case "opening":
      case "vehicle":
      case "vehicle-rotate":
      case "column":
      case "staircase":
      case "staircase-rotate":
        if (d.moved) hist.commitFrom(d.orig);
        break;
      case "room-draw": {
        const w = Math.abs(d.b[0] - d.a[0]);
        const h = Math.abs(d.b[1] - d.a[1]);
        if (w >= 0.3 && h >= 0.3) {
          const label = ROOM_LABELS[opts.roomType];
          const same = draft.rooms.filter((r) => r.type === opts.roomType).length;
          const room = makeRoom(draft.id, opts.roomType, same ? `${label} ${same + 1}` : label, d.a, d.b);
          commit((cur) => {
            let next: FloorData = { ...cur, rooms: [...cur.rooms, room] };
            if (opts.roomType === "parking") {
              next = { ...next, vehicles: [...next.vehicles, makeVehicleForParking(cur.id, room)] };
            }
            if (opts.roomWalls) {
              const before = new Set(cur.walls.map((w) => w.id));
              next = addRectWalls(next, d.a, d.b, false);
              // New walls on the outer boundary are external (9"), the rest internal.
              const withNew = next;
              next = { ...next, walls: next.walls.map((w) => (before.has(w.id) ? w : markExternal(w, withNew))) };
            }
            return next;
          });
          setSel({ kind: "room", id: room.id });
        }
        break;
      }
      case "measure":
        if (dist(d.a, d.b) > 0.05) setMeasure({ a: d.a, b: d.b });
        break;
      case "wall-first":
        // Press-drag-release draws the first segment directly.
        if (chain && dist(d.downScreen, screen) > 6) {
          const p = snap(toWorld(view, screen), chain.anchor).p;
          if (addWall(chain.anchor, p)) setChain({ start: chain.start, anchor: p, count: 1 });
        }
        break;
    }
    setDragTick((x) => x + 1);
  };

  const onDoubleClick = () => {
    if (tool === "wall") {
      setChain(null);
      setLengthBuf("");
    }
  };

  // Wheel zoom (non-passive so the page does not scroll)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const s: Pt = [e.clientX - r.left, e.clientY - r.top];
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      setView((v) => zoomAt(v, s, factor));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [show2DEditor, draft === null]);

  // ---- keyboard -----------------------------------------------------------
  const keyRef = useRef<(e: KeyboardEvent, down: boolean) => void>(() => {});
  keyRef.current = (e, down) => {
    if (e.key === "Shift") setShiftDown(down);
    if (isTyping(e.target)) return;
    if (!down) {
      if (e.key === " ") {
        e.preventDefault();
        setSpaceDown(false);
      }
      return;
    }
    // A focused toolbar button must not swallow Enter/Space meant for the canvas.
    if ((e.key === "Enter" || e.key === " ") && e.target instanceof HTMLButtonElement) e.preventDefault();
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key;

    if (mod && (k === "z" || k === "Z")) {
      e.preventDefault();
      setChain(null);
      setLengthBuf("");
      if (e.shiftKey) hist.redo();
      else hist.undo();
      return;
    }
    if (mod && (k === "y" || k === "Y")) {
      e.preventDefault();
      hist.redo();
      return;
    }
    if (mod) return;

    // Typing a length while drawing walls
    if (tool === "wall" && chain && /^[0-9.'"\- ]$|^[mMcC]$|^[fFtTiInN]$/.test(k) && (lengthBuf || /^[0-9.]$/.test(k))) {
      e.preventDefault();
      setLengthBuf((b) => (b + k).slice(0, 14));
      return;
    }
    if (k === "Backspace" && lengthBuf) {
      e.preventDefault();
      setLengthBuf((b) => b.slice(0, -1));
      return;
    }

    switch (k) {
      case " ":
        e.preventDefault();
        setSpaceDown(true);
        return;
      case "Escape":
        e.preventDefault();
        if (lengthBuf) setLengthBuf("");
        else if (dragRef.current && "orig" in dragRef.current) {
          hist.revert(dragRef.current.orig);
          dragRef.current = null;
        } else if (chain) setChain(null);
        else if (measure) setMeasure(null);
        else if (showHelp) setShowHelp(false);
        else if (sel) setSel(null);
        else if (tool !== "select") setTool("select");
        return;
      case "Enter":
        e.preventDefault();
        if (lengthBuf) applyLengthBuffer();
        else if (chain) setChain(null);
        return;
      case "Delete":
      case "Backspace":
        e.preventDefault();
        deleteSelection();
        return;
      case "ArrowLeft":
      case "ArrowRight":
      case "ArrowUp":
      case "ArrowDown": {
        if (!sel) return;
        e.preventDefault();
        const s = step * (e.shiftKey ? 4 : 1);
        nudge(k === "ArrowLeft" ? -s : k === "ArrowRight" ? s : 0, k === "ArrowUp" ? -s : k === "ArrowDown" ? s : 0);
        return;
      }
      case "f":
      case "F":
        fit();
        return;
      case "+":
      case "=":
        zoomBy(1.25);
        return;
      case "-":
      case "_":
        zoomBy(0.8);
        return;
      case "g":
      case "G":
        setSnapOn((v) => !v);
        return;
      case "?":
        setShowHelp((v) => !v);
        return;
      case "PageUp":
        e.preventDefault();
        goToFloor(editIndex + 1);
        return;
      case "PageDown":
        e.preventDefault();
        goToFloor(editIndex - 1);
        return;
    }
    const t = TOOLS.find((x) => x.key.toLowerCase() === k.toLowerCase());
    if (t) setTool(t.id);
  };

  useEffect(() => {
    if (!show2DEditor) return;
    const kd = (e: KeyboardEvent) => keyRef.current(e, true);
    const ku = (e: KeyboardEvent) => keyRef.current(e, false);
    const blur = () => {
      setSpaceDown(false);
      setShiftDown(false);
    };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("blur", blur);
    };
  }, [show2DEditor]);

  if (!show2DEditor || !draft) return null;

  // ---- actions ------------------------------------------------------------
  const quickShell = () => {
    const w = (unit === "ft" ? 40 * 0.3048 : 12) / 2;
    const d = (unit === "ft" ? 30 * 0.3048 : 9) / 2;
    const next = addRectWalls(draft, [-r2(w), -r2(d)], [r2(w), r2(d)], true);
    commit(next);
    setView(fitView(next, size.w, size.h, 80));
    setTool("wall");
  };

  const clearDrawing = () => {
    commit({
      ...draft,
      walls: [],
      openings: [],
      rooms: [],
      columns: [],
      beams: [],
      staircases: [],
      balconies: [],
      furniture: [],
      vehicles: [],
    });
    setSel(null);
    setChain(null);
    setTool("wall");
  };

  const applyScale = (real: number) => {
    if (!measure) return;
    const factor = real / dist(measure.a, measure.b);
    if (!Number.isFinite(factor) || factor <= 0) return;
    commit(scaleFloor(draft, factor));
    setView((v) => ({ ...v, scale: v.scale / factor }));
    setMeasure(null);
    setTool("select");
  };

  const applyTo3D = () => {
    saveDraftToProject();
    setShow2DEditor(false);
  };

  const exportCanvas = (): HTMLCanvasElement => {
    const W = 1754;
    const H = 1240;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d")!;
    renderPlan(ctx, {
      width: W,
      height: H,
      view: fitView(draft, W, H, 150),
      floor: draft,
      theme,
      unit,
      showDimensions: true,
      showGrid: false,
      showNorth: true,
      northAngleDeg,
      titleBlock: settings.showBlueprintTitleBlock
        ? {
            title: `${settings.brandName || "BuildReal"} ${settings.brandAccentText || ""} — ${draft.name}`.replace(/\s+/g, " ").trim(),
            lines: [
              settings.firmName || "Architectural Studio",
              `Architect: ${settings.designerName || "Principal Architect"}${settings.designerRole ? ` (${settings.designerRole})` : ""}`,
              [settings.licenseNumber, settings.location, settings.phone || settings.email].filter(Boolean).join(" • "),
            ].filter(Boolean),
          }
        : null,
    });
    return c;
  };
  const makeFileBase = () =>
    buildExportFileBase(settings, project.name, `${draft.name}-plan`);
  const downloadPng = () => {
    const a = document.createElement("a");
    a.href = exportCanvas().toDataURL("image/png");
    a.download = `${makeFileBase()}.png`;
    a.click();
  };
  const downloadPdf = () => exportCanvasAsPDF(exportCanvas(), makeFileBase());
  const downloadDxf = () => {
    const dxf = projectToDxf({ ...project, floors: [draft] });
    downloadBlob(new Blob([dxf], { type: "application/dxf" }), `${makeFileBase()}.dxf`);
  };

  const isEmpty =
    draft.walls.length === 0 &&
    draft.rooms.length === 0 &&
    draft.columns.length === 0 &&
    draft.staircases.length === 0;
  const zoomPct = Math.round((view.scale / 38) * 100);
  const floorBelowHasContent =
    !!floorBelow &&
    floorBelow.walls.length + floorBelow.rooms.length + floorBelow.columns.length + floorBelow.staircases.length > 0;

  const cursorCss =
    spaceDown || tool === "pan"
      ? dragRef.current?.type === "pan"
        ? "grabbing"
        : "grab"
      : tool === "select"
      ? hover
        ? "move"
        : "default"
      : tool === "eraser"
      ? hover
        ? "pointer"
        : "default"
      : (tool === "door" || tool === "window") && !preview
      ? "not-allowed"
      : "crosshair";

  // ---- UI -----------------------------------------------------------------
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-1.5 backdrop-blur-sm sm:p-3">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="2D Floor Plan Editor"
        className="flex h-full max-h-[940px] w-full max-w-[1640px] flex-col overflow-hidden rounded-sm border border-[#282b31] bg-[#0f1012] shadow-2xl"
      >
        {/* Top bar */}
        <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[#282b31] px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <LayoutGrid className="h-4 w-4 shrink-0" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
            <div className="min-w-0">
              <input
                value={draft.name}
                onChange={(e) => hist.preview({ ...draft, name: e.target.value.slice(0, 60) })}
                className="w-32 truncate rounded-sm bg-transparent px-1 font-display text-sm font-semibold text-[#f4f2ec] outline-none hover:bg-[#16181c] focus:bg-[#16181c] sm:w-52"
                aria-label="Floor name"
              />
              <div className="hidden px-1 font-mono text-[10px] text-[#8f8e87] sm:block">Floor plan editor · Level {draft.level}</div>
            </div>
            <FloorSwitcher
              floors={project.floors.map((f, i) => ({
                index: i,
                id: f.id,
                name: i === editIndex ? draft.name || f.name : f.name,
                level: f.level,
                walls: (i === editIndex ? draft : f).walls.length,
                rooms: (i === editIndex ? draft : f).rooms.length,
                columns: (i === editIndex ? draft : f).columns.length,
              }))}
              current={editIndex}
              open={floorMenuOpen}
              onOpenChange={setFloorMenuOpen}
              onPick={goToFloor}
              onCopyPrev={
                floorBelowHasContent && floorBelow
                  ? (mode) => copyFromSourceFloor(floorBelow, mode)
                  : undefined
              }
              prevFloorName={floorBelow?.name}
              onClear={() => {
                setFloorMenuOpen(false);
                clearDrawing();
              }}
              canClear={!isEmpty}
              canAdd={project.floors.length < 10}
              dirty={isDirty()}
            />
          </div>

          <div className="order-3 flex w-full items-center justify-center gap-1 rounded-sm border border-[#282b31] bg-[#16181c] p-0.5 sm:order-none sm:mx-auto sm:w-auto">
            <IconBtn label="Undo (Ctrl+Z)" onClick={hist.undo} disabled={!hist.canUndo}>
              <Undo2 className="h-4 w-4" />
            </IconBtn>
            <IconBtn label="Redo (Ctrl+Shift+Z)" onClick={hist.redo} disabled={!hist.canRedo}>
              <Redo2 className="h-4 w-4" />
            </IconBtn>
            <div className="mx-1 h-5 w-px bg-zinc-800" />
            <IconBtn label="Zoom out (−)" onClick={() => zoomBy(0.8)}>
              <Minus className="h-4 w-4" />
            </IconBtn>
            <button
              type="button"
              onClick={fit}
              title="Fit to screen (F)"
              className="w-14 rounded-md py-1 text-center font-mono text-[11.5px] text-zinc-300 hover:bg-zinc-800"
            >
              {zoomPct}%
            </button>
            <IconBtn label="Zoom in (+)" onClick={() => zoomBy(1.25)}>
              <Plus className="h-4 w-4" />
            </IconBtn>
            <IconBtn label="Fit to screen (F)" onClick={fit}>
              <Maximize className="h-4 w-4" />
            </IconBtn>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-1">
            <IconBtn label={theme === "light" ? "Dark sheet" : "Light sheet"} onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}>
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </IconBtn>
            <IconBtn label="Export PNG" onClick={downloadPng}>
              <Download className="h-4 w-4" />
            </IconBtn>
            <IconBtn label="Export PDF" onClick={downloadPdf}>
              <FileDown className="h-4 w-4" />
            </IconBtn>
            <IconBtn label="Export DXF for AutoCAD" onClick={downloadDxf} disabled={draft.walls.length === 0}>
              <PenTool className="h-4 w-4" />
            </IconBtn>
            <IconBtn label="Clear drawing (undoable)" onClick={clearDrawing} disabled={isEmpty}>
              <Trash2 className="h-4 w-4" />
            </IconBtn>
            <IconBtn label="Keyboard shortcuts (?)" onClick={() => setShowHelp((v) => !v)}>
              <Keyboard className="h-4 w-4" />
            </IconBtn>
            <button
              type="button"
              onClick={() => setMobileInspectorOpen((v) => !v)}
              aria-label="Toggle properties panel"
              title="Properties"
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-sm border transition-colors cursor-pointer lg:hidden",
                mobileInspectorOpen
                  ? "border-[var(--site-accent,#f59e0b)] bg-[var(--site-accent,#f59e0b)] text-[var(--site-accent-ink,#111214)]"
                  : "border-[#282b31] bg-[#16181c] text-[#c8c6be] hover:bg-[#1d2026]"
              )}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
            <div className="mx-1 hidden h-5 w-px bg-[#282b31] sm:block" />
            {confirmDiscard ? (
              <div className="flex items-center gap-1.5 rounded-sm border border-red-500/30 bg-red-500/10 py-1 pl-2.5 pr-1">
                <span className="text-[12px] text-red-200">Discard?</span>
                <Button size="sm" variant="ghost" onClick={() => setConfirmDiscard(false)}>
                  Keep
                </Button>
                <Button size="sm" variant="destructive" onClick={() => setShow2DEditor(false)}>
                  Discard
                </Button>
              </div>
            ) : (
              <Button variant="ghost" size="sm" className="hidden h-8 sm:inline-flex" onClick={requestClose}>
                Cancel
              </Button>
            )}
            <Button
              className="h-8 rounded-sm font-semibold"
              style={{
                backgroundColor: "var(--site-accent, #f59e0b)",
                color: "var(--site-accent-ink, #111214)",
              }}
              onClick={applyTo3D}
              disabled={isEmpty && !isDirty()}
            >
              <Check className="h-4 w-4" />
              <span className="hidden sm:inline">Apply to 3D</span>
              <span className="sm:hidden">Apply</span>
            </Button>
            <IconBtn label="Close" onClick={requestClose}>
              <X className="h-4 w-4" />
            </IconBtn>
          </div>
        </header>

        {pendingSwitch !== null && (
          <div
            role="alertdialog"
            aria-label="Unsaved changes"
            className="flex shrink-0 flex-wrap items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[12px] text-amber-100"
          >
            <span className="mr-auto">
              <b>{draft.name}</b> has changes that aren’t in the 3D model yet. Before opening{" "}
              <b>
                {typeof pendingSwitch !== "number"
                  ? `${pendingSwitch.name} (Level ${pendingSwitch.level})`
                  : project.floors[pendingSwitch]?.name ?? "the other floor"}
              </b>
              :
            </span>
            <Button size="sm" variant="ghost" onClick={() => setPendingSwitch(null)}>
              Stay here
            </Button>
            <Button size="sm" variant="destructive" onClick={() => resolvePendingSwitch(false)}>
              Discard changes
            </Button>
            <Button
              size="sm"
              onClick={() => resolvePendingSwitch(true)}
              style={{ backgroundColor: "var(--site-accent, #f59e0b)", color: "var(--site-accent-ink, #111214)" }}
            >
              <Check className="h-4 w-4" />
              Apply to 3D and switch
            </Button>
          </div>
        )}

        <div className="relative flex min-h-0 flex-1">
          {mobileInspectorOpen && (
            <button
              type="button"
              aria-label="Close properties panel"
              onClick={() => setMobileInspectorOpen(false)}
              className="absolute inset-0 z-20 bg-black/50 lg:hidden"
            />
          )}
          {/* Tool rail */}
          <nav className="flex w-14 shrink-0 flex-col items-center gap-1 border-r border-zinc-800 bg-zinc-950 py-2">
            {TOOLS.map((t, i) => {
              const Icon = t.icon;
              const active = tool === t.id;
              return (
                <React.Fragment key={t.id}>
                  {(i === 2 || i === 6) && <div className="my-1 h-px w-7 bg-zinc-800" />}
                  <button
                    type="button"
                    onClick={() => setTool(t.id)}
                    title={`${t.label} (${t.key})`}
                    aria-label={t.label}
                    aria-pressed={active}
                    className={cn(
                      "group relative flex h-10 w-10 items-center justify-center rounded-xl transition",
                      active ? "bg-amber-500 text-zinc-950 shadow-[0_0_0_1px_rgba(245,158,11,0.4)]" : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                    <span className={cn("absolute bottom-0.5 right-1 text-[8.5px] font-semibold", active ? "text-zinc-900/70" : "text-zinc-600")}>
                      {t.key}
                    </span>
                    <span className="pointer-events-none absolute left-12 z-10 hidden whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-100 shadow-lg group-hover:block">
                      {t.label} <span className="ml-1 text-zinc-500">{t.key}</span>
                    </span>
                  </button>
                </React.Fragment>
              );
            })}
          </nav>

          {/* Canvas */}
          <div className="relative min-w-0 flex-1 bg-zinc-900">
            <div ref={wrapRef} className="absolute inset-0">
              <canvas
                ref={canvasRef}
                style={{ width: size.w, height: size.h, cursor: cursorCss, touchAction: "none" }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onPointerLeave={() => {
                  if (!dragRef.current) {
                    setCursor(null);
                    setHover(null);
                  }
                }}
                onDoubleClick={onDoubleClick}
                onContextMenu={(e) => e.preventDefault()}
              />
            </div>

            {/* Typed length chip */}
            {lengthBuf && cursor && (
              <div
                className="pointer-events-none absolute z-10 rounded-lg border border-amber-500/60 bg-zinc-950/95 px-2.5 py-1.5 font-mono text-[12px] text-amber-100 shadow-xl"
                style={{ left: cursor.screen[0] + 16, top: cursor.screen[1] + 16 }}
              >
                Length: {lengthBuf}
                <span className="ml-2 text-zinc-500">{parseLengthInput(lengthBuf, unit) ? "↵ to place" : "…"}</span>
              </div>
            )}

            {/* Empty state */}
            {isEmpty && !chain && !dragRef.current && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="pointer-events-auto w-[360px] rounded-2xl border border-zinc-700/70 bg-zinc-950/90 p-5 text-center shadow-2xl backdrop-blur">
                  <div className="text-[15px] font-semibold text-zinc-100">Start your floor plan</div>
                  <p className="mt-1 text-[12px] text-zinc-400">
                    {bgImg ? "Trace over the reference image, or start from a shape." : "Draw walls corner by corner, or drop in a room."}
                  </p>
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <StartCard icon={PenLine} label="Draw walls" k="W" onClick={() => setTool("wall")} />
                    <StartCard icon={Square} label="Draw a room" k="R" onClick={() => setTool("room")} />
                    <StartCard icon={LayoutGrid} label={unit === "ft" ? "40' × 30' shell" : "12 × 9 m shell"} onClick={quickShell} />
                  </div>
                  {floorBelowHasContent && floorBelow && (
                    <button
                      type="button"
                      onClick={() => copyFromSourceFloor(floorBelow, "all")}
                      className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3 py-2 text-[12px] font-medium text-amber-100 transition hover:bg-amber-500/25 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy from {floorBelow.name}
                    </button>
                  )}
                  <p className="mt-3 text-[11px] text-zinc-500">Scroll to zoom · Space + drag to pan · Ctrl+Z to undo</p>
                </div>
              </div>
            )}

            {/* Shortcuts */}
            {showHelp && <ShortcutSheet onClose={() => setShowHelp(false)} />}
          </div>

          <Inspector
            floor={draft}
            selection={sel}
            tool={tool}
            unit={unit}
            options={opts}
            onOptions={(o) => setOpts((cur) => ({ ...cur, ...o }))}
            onCommit={(next) => commit(next)}
            onDelete={deleteSelection}
            onClearSelection={() => setSel(null)}
            measure={measure ? { length: dist(measure.a, measure.b) } : null}
            onApplyScale={applyScale}
            underlay={bgImg ? bg : null}
            north={northAngleDeg}
            onNorth={(d) => updateSite({ northAngleDeg: ((Math.round(d) % 360) + 360) % 360 })}
            onUnderlay={(u) => setBg((cur) => ({ ...cur, ...u }))}
            mobileOpen={mobileInspectorOpen}
            onClose={() => setMobileInspectorOpen(false)}
          />
        </div>

        {/* Status bar */}
        <footer className="flex h-8 shrink-0 items-center gap-3 overflow-x-auto border-t border-[#282b31] bg-[#0f1012] px-3 text-[11px] text-[#8f8e87]">
          <span className="flex-1 truncate pl-10 text-zinc-500">
            {chain && tool === "wall" && cursor
              ? `${fmtLen(dist(chain.anchor, cursor.snap.p), unit)} · ${cursor.snap.angleDeg ?? 0}°${cursor.snap.kind === "endpoint" ? " · on corner" : ""}`
              : STATUS_HINT[tool]}
          </span>
          <span className="w-40 text-right font-mono text-zinc-500">
            {cursor ? `X ${fmtLen(cursor.snap.p[0], unit)}  Y ${fmtLen(cursor.snap.p[1], unit)}` : ""}
          </span>
          <Toggle on={snapOn} onClick={() => setSnapOn((v) => !v)} title="Snap (G)">
            <Magnet className="h-3.5 w-3.5" /> Snap {snapOn ? fmtLen(step, unit) : "off"}
          </Toggle>
          {project.floors.length > 1 && (
            <div className="flex items-center gap-1">
              <Toggle
                on={showBelow}
                onClick={() => setShowBelow((v) => !v)}
                title="Show reference floor faintly underneath for alignment & snapping"
              >
                <Layers className="h-3.5 w-3.5" /> Underlay
              </Toggle>
              {showBelow && (
                <select
                  value={ghostFloorId}
                  onChange={(e) => setGhostFloorId(e.target.value)}
                  aria-label="Underlay reference floor"
                  className="h-6 rounded border border-zinc-800 bg-zinc-900 px-1.5 text-[10.5px] text-zinc-300 outline-none focus:border-amber-500/60"
                >
                  {floorBelow && <option value="below">{floorBelow.name} (below)</option>}
                  {project.floors
                    .filter((f) => f.id !== draft.id && f.id !== floorBelow?.id)
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                </select>
              )}
            </div>
          )}
          <Toggle on={showVastu} onClick={() => setShowVastu((v) => !v)} title="Vastu zones (3 × 3 grid by compass direction)">
            <Compass className="h-3.5 w-3.5" /> Vastu
          </Toggle>
          <Toggle on={showDims} onClick={() => setShowDims((v) => !v)} title="Show dimensions">
            <RulerIcon className="h-3.5 w-3.5" /> Dimensions
          </Toggle>
          <div className="flex rounded-md border border-zinc-800 p-0.5">
            {(["ft", "m"] as DisplayUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className={cn("rounded px-2 py-0.5 text-[11px]", unit === u ? "bg-zinc-700 text-white" : "text-zinc-400 hover:text-zinc-200")}
              >
                {u === "ft" ? "ft-in" : "m"}
              </button>
            ))}
          </div>
        </footer>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------

function unitDir(a: Pt, b: Pt): Pt {
  const L = dist(a, b);
  return L < 1e-6 ? [1, 0] : [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
}

function markExternal(w: WallElement, f: FloorData): WallElement {
  const xs = f.walls.flatMap((x) => [x.start[0], x.end[0]]);
  const zs = f.walls.flatMap((x) => [x.start[1], x.end[1]]);
  const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const on = (a: number, b: number, e: number) => Math.abs(a - e) < 0.05 && Math.abs(b - e) < 0.05;
  const ext =
    on(w.start[0], w.end[0], minX) || on(w.start[0], w.end[0], maxX) || on(w.start[1], w.end[1], minZ) || on(w.start[1], w.end[1], maxZ);
  return { ...w, isExternal: ext, thickness: ext ? f.externalWallThickness : f.internalWallThickness };
}

function IconBtn({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-300 transition hover:bg-zinc-800 hover:text-white disabled:pointer-events-none disabled:opacity-35"
    >
      {children}
    </button>
  );
}

function Toggle({ on, onClick, title, children }: { on: boolean; onClick: () => void; title: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 transition",
        on ? "text-amber-300 hover:bg-zinc-800" : "text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300"
      )}
    >
      {children}
    </button>
  );
}

function StartCard({
  icon: Icon,
  label,
  k,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  k?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-2 py-3 text-[11.5px] text-zinc-200 transition hover:border-amber-500/60 hover:bg-zinc-800"
    >
      <Icon className="h-5 w-5 text-amber-400" />
      {label}
      {k && <kbd className="rounded border border-zinc-700 px-1 text-[10px] text-zinc-500">{k}</kbd>}
    </button>
  );
}

function ShortcutSheet({ onClose }: { onClose: () => void }) {
  const rows: [string, string][] = [
    ["V H W R D N C S M E", "Select · Pan · Wall · Room · Door · Window · Column · Stair · Measure · Eraser"],
    ["Ctrl+Z / Ctrl+Shift+Z", "Undo / redo"],
    ["Del", "Delete selection"],
    ["Arrows (+Shift)", "Nudge selection"],
    ["Esc", "Finish / cancel / deselect"],
    ["Enter", "Place typed length / finish walls"],
    ["Shift", "Straight lines while drawing"],
    ["Alt + drag corner", "Move one wall end only"],
    ["Space + drag", "Pan"],
    ["Wheel  ·  F  ·  + −", "Zoom · fit · zoom"],
    ["G", "Snap on / off"],
    ["PgUp / PgDn", "Floor above / below"],
  ];
  return (
    <div className="absolute right-3 top-3 z-20 w-[min(92vw,380px)] rounded-sm border border-[#3d424b] bg-[#0f1012]/95 p-4 shadow-2xl backdrop-blur">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[13px] font-semibold text-zinc-100">Keyboard shortcuts</span>
        <button type="button" onClick={onClose} className="text-zinc-500 hover:text-zinc-200" aria-label="Close shortcuts">
          <X className="h-4 w-4" />
        </button>
      </div>
      <ul className="space-y-1.5">
        {rows.map(([k, v]) => (
          <li key={k} className="grid grid-cols-[150px_1fr] gap-2 text-[11.5px]">
            <span className="font-mono text-zinc-300">{k}</span>
            <span className="text-zinc-400">{v}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface FloorChoice {
  index: number;
  id: string;
  name: string;
  level: number;
  walls: number;
  rooms: number;
  columns: number;
}

/** Header dropdown that switches floors, copies from a previous floor, clears, or creates a numbered floor. */
function FloorSwitcher({
  floors,
  current,
  open,
  onOpenChange,
  onPick,
  onCopyPrev,
  prevFloorName,
  onClear,
  canClear,
  canAdd,
  dirty,
}: {
  floors: FloorChoice[];
  current: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (target: number | NewFloorSpec) => void;
  onCopyPrev?: (mode: "all" | "structure") => void;
  prevFloorName?: string;
  onClear: () => void;
  canClear: boolean;
  canAdd: boolean;
  dirty: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [creating, setCreating] = useState(false);
  const [newLevel, setNewLevel] = useState(1);
  const [newName, setNewName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [copyMode, setCopyMode] = useState<"all" | "structure" | "blank">("all");
  const [sourceFloorId, setSourceFloorId] = useState<string>("");

  useEffect(() => {
    if (!open) {
      setCreating(false);
      return;
    }
    const maxLvl = floors.reduce((m, f) => Math.max(m, f.level), -1);
    const nextLvl = Math.min(10, maxLvl + 1);
    setNewLevel(nextLvl);
    setNewName(defaultFloorName(nextLvl));
    setNameTouched(false);
    setCopyMode("all");
    const defaultSrc =
      [...floors].sort((a, b) => b.level - a.level).find((f) => f.level < nextLvl) ??
      floors[current] ??
      floors[0];
    setSourceFloorId(defaultSrc?.id ?? "");

    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOpenChange(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const cur = floors[current];
  const ordered = [...floors].sort((a, b) => b.level - a.level);
  const levelTaken = floors.some((f) => f.level === newLevel);

  const submitCreate = () => {
    if (levelTaken || !Number.isFinite(newLevel) || newLevel < 0 || newLevel > 10) return;
    onPick({
      kind: "create",
      level: Math.round(newLevel),
      name: newName.trim() || defaultFloorName(Math.round(newLevel)),
      copyFromFloorId: copyMode === "blank" ? null : sourceFloorId || null,
      copyMode,
    });
    setCreating(false);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title="Switch, copy, clear or add floors (PgUp / PgDn)"
        className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-[#282b31] bg-[#16181c] px-2.5 text-[12px] font-medium text-[#f4f2ec] hover:bg-[#1d2026] cursor-pointer"
      >
        <Layers className="h-3.5 w-3.5" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
        <span className="hidden sm:inline">Floor</span>
        <span className="font-mono text-[11px] text-[#c8c6be]">
          {cur ? (cur.level === 0 ? "G" : `L${cur.level}`) : "–"} · {current + 1}/{floors.length}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-[#8f8e87]" />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label="Floors"
          className="absolute left-0 top-full z-30 mt-1 w-72 overflow-hidden rounded-sm border border-[#3d424b] bg-[#0f1012] shadow-2xl"
        >
          <div className="border-b border-[#282b31] px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-[#8f8e87]">
            Edit floor
          </div>
          <div className="max-h-52 overflow-y-auto">
            {ordered.map((f) => {
              const active = f.index === current;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => onPick(f.index)}
                  className={cn(
                    "flex w-full items-center gap-2.5 px-3 py-2 text-left text-[12px] cursor-pointer",
                    active ? "bg-[#1d2026] text-[#f4f2ec]" : "text-[#c8c6be] hover:bg-[#16181c]"
                  )}
                >
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border font-mono text-[10.5px]"
                    style={
                      active
                        ? { backgroundColor: "var(--site-accent, #f59e0b)", color: "var(--site-accent-ink, #111214)", borderColor: "transparent" }
                        : { borderColor: "#3d424b" }
                    }
                  >
                    {f.level === 0 ? "G" : f.level}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{f.name}</span>
                    <span className="block text-[10.5px] text-[#8f8e87]">
                      {f.walls === 0 && f.rooms === 0 && f.columns === 0
                        ? "Empty"
                        : `${f.rooms} rm · ${f.walls} wl${f.columns ? ` · ${f.columns} col` : ""}`}
                      {active && dirty ? " · unsaved" : ""}
                    </span>
                  </span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--site-accent-text, #fbbf24)" }} />}
                </button>
              );
            })}
          </div>

          {/* Current floor actions */}
          <div className="border-t border-[#282b31] p-1.5 space-y-1 bg-[#121418]">
            {onCopyPrev && prevFloorName && (
              <>
                <button
                  type="button"
                  onClick={() => onCopyPrev("all")}
                  className="flex w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-[11.5px] text-[#f4f2ec] hover:bg-[#1d2026] cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5 text-amber-400" />
                  <span className="truncate">Copy {prevFloorName} (full)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onCopyPrev("structure")}
                  className="flex w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-[11.5px] text-[#c8c6be] hover:bg-[#1d2026] cursor-pointer"
                >
                  <Columns3 className="h-3.5 w-3.5 text-cyan-400" />
                  <span className="truncate">Copy structure only (walls/cols/stairs)</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClear}
              disabled={!canClear}
              className="flex w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-[11.5px] text-red-300 hover:bg-red-500/10 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear current floor &amp; redraw
            </button>
          </div>

          {/* New numbered floor form */}
          {canAdd && !creating && (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="flex w-full items-center gap-2 border-t border-[#282b31] px-3 py-2 text-left text-[12px] font-medium text-[#f4f2ec] hover:bg-[#16181c] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-amber-400" /> New floor (choose number &amp; copy)…
            </button>
          )}
          {canAdd && creating && (
            <div className="border-t border-[#282b31] bg-[#16181c] p-3 space-y-2.5 text-[11.5px]">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#8f8e87]">
                <span>Create new floor</span>
                <button type="button" onClick={() => setCreating(false)} className="hover:text-[#f4f2ec] cursor-pointer">
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-[72px_1fr] gap-2">
                <label className="space-y-1">
                  <span className="block text-[10px] text-[#8f8e87]">Floor #</span>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={newLevel}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(10, Math.round(Number(e.target.value) || 0)));
                      setNewLevel(val);
                      if (!nameTouched) setNewName(defaultFloorName(val));
                    }}
                    className={cn(
                      "h-7 w-full rounded-sm border bg-[#0f1012] px-2 font-mono text-[11.5px] text-[#f4f2ec] outline-none",
                      levelTaken ? "border-red-500/70" : "border-[#282b31] focus:border-amber-500/70"
                    )}
                  />
                </label>
                <label className="space-y-1">
                  <span className="block text-[10px] text-[#8f8e87]">Name</span>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => {
                      setNameTouched(true);
                      setNewName(e.target.value.slice(0, 40));
                    }}
                    className="h-7 w-full rounded-sm border border-[#282b31] bg-[#0f1012] px-2 text-[11.5px] text-[#f4f2ec] outline-none focus:border-amber-500/70"
                  />
                </label>
              </div>
              {levelTaken && (
                <div className="text-[10.5px] text-red-300">Floor {newLevel} already exists. Pick another number.</div>
              )}
              <div className="space-y-1">
                <span className="block text-[10px] text-[#8f8e87]">Start from</span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      ["all", "Copy full"],
                      ["structure", "Structure"],
                      ["blank", "Blank"],
                    ] as const
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setCopyMode(m)}
                      className={cn(
                        "rounded-sm border py-1 text-[10.5px] font-medium cursor-pointer",
                        copyMode === m
                          ? "border-amber-500/70 bg-amber-500/15 text-amber-100"
                          : "border-[#282b31] bg-[#0f1012] text-[#8f8e87] hover:text-[#f4f2ec]"
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {copyMode !== "blank" && (
                <label className="block space-y-1">
                  <span className="block text-[10px] text-[#8f8e87]">Copy from</span>
                  <select
                    value={sourceFloorId}
                    onChange={(e) => setSourceFloorId(e.target.value)}
                    className="h-7 w-full rounded-sm border border-[#282b31] bg-[#0f1012] px-2 text-[11.5px] text-[#f4f2ec] outline-none focus:border-amber-500/70"
                  >
                    {ordered.map((f) => (
                      <option key={f.id} value={f.id}>
                        L{f.level} · {f.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <Button
                size="sm"
                className="w-full h-7 rounded-sm font-semibold"
                disabled={levelTaken}
                onClick={submitCreate}
                style={{ backgroundColor: "var(--site-accent, #f59e0b)", color: "var(--site-accent-ink, #111214)" }}
              >
                Create &amp; edit floor
              </Button>
            </div>
          )}
          <div className="border-t border-[#282b31] px-3 py-1.5 text-[10.5px] text-[#6b6a64]">
            {cur ? `Editing ${cur.name}. ` : ""}PgUp / PgDn also switch floors.
          </div>
        </div>
      )}
    </div>
  );
}
