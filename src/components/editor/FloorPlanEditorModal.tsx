"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  DoorOpen,
  Download,
  Eraser,
  Grid3X3,
  Layers,
  Moon,
  MousePointer2,
  Pencil,
  Ruler,
  Square,
  Sun,
  Trash2,
  X,
  AppWindow,
} from "lucide-react";
import { useBuildingStore } from "@/store/useBuildingStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { FloorData, RoomType, WallElement } from "@/types/building";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/primitives";
import { autoFurnishFloor, computeRoomBounds } from "@/lib/autoFurnish";
import { exportCanvasAsPDF } from "@/lib/exportManager";
import { ftToM, generateId, inToM, mToFt } from "@/lib/utils";

type EditorTool =
  | "select"
  | "wall_ext"
  | "wall_int"
  | "door"
  | "window"
  | "room"
  | "calibrate";

const ROOM_TYPES: { value: RoomType; label: string; color: string }[] = [
  { value: "living", label: "Living Room", color: "rgba(251, 191, 36, 0.22)" },
  { value: "bedroom", label: "Bedroom", color: "rgba(96, 165, 250, 0.22)" },
  { value: "kitchen", label: "Kitchen", color: "rgba(248, 113, 113, 0.22)" },
  { value: "bathroom", label: "Bathroom", color: "rgba(56, 189, 248, 0.24)" },
  { value: "dining", label: "Dining", color: "rgba(192, 132, 252, 0.22)" },
  { value: "balcony", label: "Balcony", color: "rgba(52, 211, 153, 0.24)" },
  { value: "utility", label: "Utility", color: "rgba(148, 163, 184, 0.24)" },
  { value: "parking", label: "Car Parking", color: "rgba(245, 158, 11, 0.28)" },
];

export const FloorPlanEditorModal: React.FC = () => {
  const show2DEditor = useBuildingStore((s) => s.show2DEditor);
  const setShow2DEditor = useBuildingStore((s) => s.setShow2DEditor);
  const project = useBuildingStore((s) => s.project);
  const activeFloorIndex = useBuildingStore((s) => s.view.activeFloorIndex);
  const integrateFloorPlan = useBuildingStore((s) => s.integrateFloorPlan);
  const settings = useSettingsStore((s) => s.settings);

  const sourceFloor = project.floors[activeFloorIndex] ?? project.floors[0];

  const [draft, setDraft] = useState<FloorData | null>(null);
  const [tool, setTool] = useState<EditorTool>("select");
  const [roomTypeToDraw, setRoomTypeToDraw] = useState<RoomType>("bedroom");
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState<[number, number] | null>(null);
  const [dragCurrent, setDragCurrent] = useState<[number, number] | null>(null);
  const [knownDistanceFt, setKnownDistanceFt] = useState("12");
  const [calibrationLinePx, setCalibrationLinePx] = useState<number | null>(null);
  const [bgOpacity, setBgOpacity] = useState(0.28);
  const [bgImg, setBgImg] = useState<HTMLImageElement | null>(null);
  const [blueprintTheme, setBlueprintTheme] = useState<"light" | "dark">("light");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Sync draft when modal opens
  useEffect(() => {
    if (show2DEditor && sourceFloor) {
      setDraft(JSON.parse(JSON.stringify(sourceFloor)));
      setSelectedWallId(null);
      setSelectedRoomId(null);
      setCalibrationLinePx(null);
      const isEmptyFloor =
        sourceFloor.walls.length === 0 && sourceFloor.rooms.length === 0;
      setTool(isEmptyFloor ? "wall_ext" : "select");
      if (sourceFloor.calibration?.imageDataUrl) {
        const img = new Image();
        img.onload = () => setBgImg(img);
        img.src = sourceFloor.calibration.imageDataUrl;
      } else {
        setBgImg(null);
      }
    }
  }, [show2DEditor, sourceFloor]);

  const CANVAS_W = 860;
  const CANVAS_H = 560;
  const PX_PER_M = 38;

  const worldToCanvas = (x: number, z: number): [number, number] => [
    CANVAS_W / 2 + x * PX_PER_M,
    CANVAS_H / 2 + z * PX_PER_M,
  ];

  const canvasToWorld = (px: number, py: number, snap = true): [number, number] => {
    const rawX = (px - CANVAS_W / 2) / PX_PER_M;
    const rawZ = (py - CANVAS_H / 2) / PX_PER_M;
    if (!snap) return [Number(rawX.toFixed(2)), Number(rawZ.toFixed(2))];
    return [
      Number((Math.round(rawX * 4) / 4).toFixed(2)),
      Number((Math.round(rawZ * 4) / 4).toFixed(2)),
    ];
  };

  // Render 2D blueprint canvas
  useEffect(() => {
    if (!show2DEditor || !draft || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;

    const isLight = blueprintTheme === "light";

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = isLight ? "#f8fafc" : "#10141c";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle CAD grid (1m major, 0.5m minor)
    for (let x = -14; x <= 14; x += 0.5) {
      const [cx] = worldToCanvas(x, 0);
      ctx.strokeStyle = isLight
        ? x % 1 === 0
          ? "rgba(15,23,42,0.09)"
          : "rgba(15,23,42,0.035)"
        : x % 1 === 0
        ? "rgba(148,163,184,0.14)"
        : "rgba(148,163,184,0.05)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, CANVAS_H);
      ctx.stroke();
    }
    for (let z = -10; z <= 10; z += 0.5) {
      const [, cy] = worldToCanvas(0, z);
      ctx.strokeStyle = isLight
        ? z % 1 === 0
          ? "rgba(15,23,42,0.09)"
          : "rgba(15,23,42,0.035)"
        : z % 1 === 0
        ? "rgba(148,163,184,0.14)"
        : "rgba(148,163,184,0.05)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(CANVAS_W, cy);
      ctx.stroke();
    }

    // Uploaded blueprint underlay
    if (bgImg) {
      ctx.save();
      ctx.globalAlpha = bgOpacity;
      const ppm = draft.calibration?.pixelsPerMeter || 50;
      const drawW = (bgImg.naturalWidth / ppm) * PX_PER_M;
      const drawH = (bgImg.naturalHeight / ppm) * PX_PER_M;
      ctx.drawImage(
        bgImg,
        CANVAS_W / 2 - drawW / 2,
        CANVAS_H / 2 - drawH / 2,
        drawW,
        drawH
      );
      ctx.restore();
    }

    // Draw Rooms
    for (const room of draft.rooms) {
      const [x1, y1] = worldToCanvas(room.bounds.minX, room.bounds.minZ);
      const [x2, y2] = worldToCanvas(room.bounds.maxX, room.bounds.maxZ);
      const meta = ROOM_TYPES.find((r) => r.value === room.type);
      ctx.fillStyle = meta?.color ?? "rgba(148,163,184,0.2)";
      ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
      ctx.strokeStyle =
        room.id === selectedRoomId
          ? "#f59e0b"
          : isLight
          ? "rgba(15,23,42,0.22)"
          : "rgba(226,232,240,0.35)";
      ctx.lineWidth = room.id === selectedRoomId ? 2 : 1;
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);

      // Room label + dimension
      const rwFt = mToFt(room.bounds.maxX - room.bounds.minX).toFixed(1);
      const rdFt = mToFt(room.bounds.maxZ - room.bounds.minZ).toFixed(1);
      ctx.fillStyle = isLight ? "#0f172a" : "#f1f5f9";
      ctx.font = "700 11px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(room.name, (x1 + x2) / 2, (y1 + y2) / 2 - 4);
      ctx.fillStyle = isLight ? "#475569" : "#94a3b8";
      ctx.font = "10px monospace";
      ctx.fillText(`${rwFt}' × ${rdFt}'`, (x1 + x2) / 2, (y1 + y2) / 2 + 10);
    }

    // Draw Walls
    let envMinX = Infinity,
      envMaxX = -Infinity,
      envMinZ = Infinity,
      envMaxZ = -Infinity;
    for (const w of draft.walls) {
      envMinX = Math.min(envMinX, w.start[0], w.end[0]);
      envMaxX = Math.max(envMaxX, w.start[0], w.end[0]);
      envMinZ = Math.min(envMinZ, w.start[1], w.end[1]);
      envMaxZ = Math.max(envMaxZ, w.start[1], w.end[1]);

      const [x1, y1] = worldToCanvas(w.start[0], w.start[1]);
      const [x2, y2] = worldToCanvas(w.end[0], w.end[1]);
      ctx.strokeStyle =
        w.id === selectedWallId
          ? "#f59e0b"
          : isLight
          ? w.isExternal
            ? "#0f172a"
            : "#475569"
          : w.isExternal
          ? "#f8fafc"
          : "#94a3b8";
      ctx.lineWidth = Math.max(3, w.thickness * PX_PER_M);
      ctx.lineCap = "square";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Wall length label
      const len = Math.hypot(w.end[0] - w.start[0], w.end[1] - w.start[1]);
      if (len > 1.3) {
        ctx.fillStyle = isLight ? "#334155" : "#cbd5e1";
        ctx.font = "600 9.5px monospace";
        ctx.textAlign = "center";
        ctx.fillText(
          `${mToFt(len).toFixed(1)}'`,
          (x1 + x2) / 2,
          (y1 + y2) / 2 - 7
        );
      }
    }

    // Draw Architectural Openings (Door swing arcs & Double-line Window glazing)
    for (const op of draft.openings) {
      const wall = draft.walls.find((w) => w.id === op.wallId);
      if (!wall) continue;
      const dx = wall.end[0] - wall.start[0];
      const dz = wall.end[1] - wall.start[1];
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len;
      const uz = dz / len;
      const sx = wall.start[0] + ux * (op.offset - op.width / 2);
      const sz = wall.start[1] + uz * (op.offset - op.width / 2);
      const ex = wall.start[0] + ux * (op.offset + op.width / 2);
      const ez = wall.start[1] + uz * (op.offset + op.width / 2);
      const [x1, y1] = worldToCanvas(sx, sz);
      const [x2, y2] = worldToCanvas(ex, ez);

      // Clear wall stroke beneath opening
      ctx.strokeStyle = isLight ? "#f8fafc" : "#10141c";
      ctx.lineWidth = Math.max(5, wall.thickness * PX_PER_M + 2);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      if (op.type === "door") {
        ctx.strokeStyle = "#ea580c";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Door leaf & quarter-circle swing arc
        const radiusPx = Math.hypot(x2 - x1, y2 - y1);
        const baseAngle = Math.atan2(y2 - y1, x2 - x1);
        ctx.save();
        ctx.strokeStyle = isLight ? "rgba(234,88,12,0.75)" : "rgba(251,146,60,0.85)";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(x1, y1, radiusPx, baseAngle, baseAngle + Math.PI / 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(
          x1 + Math.cos(baseAngle + Math.PI / 2) * radiusPx,
          y1 + Math.sin(baseAngle + Math.PI / 2) * radiusPx
        );
        ctx.stroke();
        ctx.restore();
      } else {
        // Double-line window glazing bars
        const nx = -uz;
        const nz = ux;
        const off = 2.5;
        ctx.strokeStyle = isLight ? "#0284c7" : "#38bdf8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x1 + nx * off, y1 + nz * off);
        ctx.lineTo(x2 + nx * off, y2 + nz * off);
        ctx.moveTo(x1 - nx * off, y1 - nz * off);
        ctx.lineTo(x2 - nx * off, y2 - nz * off);
        ctx.stroke();
      }
    }

    // Overall Outer Building Dimension Lines
    if (Number.isFinite(envMinX) && Number.isFinite(envMinZ)) {
      const [ox1, oy1] = worldToCanvas(envMinX, envMinZ);
      const [ox2, oy2] = worldToCanvas(envMaxX, envMaxZ);
      const dimColor = isLight ? "#0f172a" : "#e2e8f0";
      ctx.save();
      ctx.strokeStyle = dimColor;
      ctx.fillStyle = dimColor;
      ctx.lineWidth = 1;
      ctx.font = "700 10.5px monospace";
      ctx.textAlign = "center";

      // South width dimension line
      const dimY = Math.min(CANVAS_H - 18, oy2 + 24);
      ctx.beginPath();
      ctx.moveTo(ox1, dimY);
      ctx.lineTo(ox2, dimY);
      ctx.moveTo(ox1, dimY - 5);
      ctx.lineTo(ox1, dimY + 5);
      ctx.moveTo(ox2, dimY - 5);
      ctx.lineTo(ox2, dimY + 5);
      ctx.stroke();
      const totalW = envMaxX - envMinX;
      ctx.fillText(
        `${mToFt(totalW).toFixed(1)} ft (${totalW.toFixed(2)} m)`,
        (ox1 + ox2) / 2,
        dimY + 13
      );

      // West depth dimension line
      const dimX = Math.max(24, ox1 - 24);
      ctx.beginPath();
      ctx.moveTo(dimX, oy1);
      ctx.lineTo(dimX, oy2);
      ctx.moveTo(dimX - 5, oy1);
      ctx.lineTo(dimX + 5, oy1);
      ctx.moveTo(dimX - 5, oy2);
      ctx.lineTo(dimX + 5, oy2);
      ctx.stroke();
      const totalD = envMaxZ - envMinZ;
      ctx.save();
      ctx.translate(dimX - 8, (oy1 + oy2) / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(`${mToFt(totalD).toFixed(1)} ft (${totalD.toFixed(2)} m)`, 0, 0);
      ctx.restore();
      ctx.restore();
    }

    // North Arrow & Title Stamp
    ctx.save();
    const naX = CANVAS_W - 36;
    const naY = 38;
    ctx.strokeStyle = isLight ? "#0f172a" : "#e2e8f0";
    ctx.fillStyle = isLight ? "#0f172a" : "#e2e8f0";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(naX, naY, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(naX, naY - 12);
    ctx.lineTo(naX - 5, naY + 6);
    ctx.lineTo(naX, naY + 2);
    ctx.lineTo(naX + 5, naY + 6);
    ctx.closePath();
    ctx.fill();
    ctx.font = "700 10px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("N", naX, naY + 28);
    ctx.restore();

    // Architectural Title Block Box (Bottom-Right Corner)
    if (settings.showBlueprintTitleBlock) {
      ctx.save();
      const boxW = 248;
      const boxH = 68;
      const bx = CANVAS_W - boxW - 12;
      const by = CANVAS_H - boxH - 12;
      ctx.fillStyle = isLight ? "rgba(255,255,255,0.94)" : "rgba(15,23,42,0.92)";
      ctx.strokeStyle = isLight ? "#0f172a" : "#64748b";
      ctx.lineWidth = 1.5;
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeRect(bx, by, boxW, boxH);

      ctx.fillStyle = isLight ? "#0f172a" : "#f8fafc";
      ctx.font = "700 10.5px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(
        `${settings.brandName || "BuildReal"} ${settings.brandAccentText || ""} — ${draft.name}`.trim(),
        bx + 8,
        by + 15
      );

      ctx.strokeStyle = isLight ? "#cbd5e1" : "#334155";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx + 6, by + 21);
      ctx.lineTo(bx + boxW - 6, by + 21);
      ctx.stroke();

      ctx.fillStyle = isLight ? "#334155" : "#cbd5e1";
      ctx.font = "600 9.5px Inter, sans-serif";
      ctx.fillText(settings.firmName || "Architectural Studio", bx + 8, by + 34);

      ctx.font = "500 9px Inter, sans-serif";
      ctx.fillText(
        `Architect: ${settings.designerName || "Principal Architect"}${
          settings.designerRole ? ` (${settings.designerRole})` : ""
        }`,
        bx + 8,
        by + 47
      );

      const metaLine = [
        settings.licenseNumber,
        settings.location,
        settings.phone || settings.email,
      ]
        .filter(Boolean)
        .join(" • ");
      if (metaLine) {
        ctx.fillStyle = isLight ? "#64748b" : "#94a3b8";
        ctx.font = "8.5px monospace";
        ctx.fillText(metaLine.slice(0, 44), bx + 8, by + 60);
      }
      ctx.restore();
    }

    // Active drag preview
    if (dragStart && dragCurrent) {
      const [x1, y1] = worldToCanvas(dragStart[0], dragStart[1]);
      const [x2, y2] = worldToCanvas(dragCurrent[0], dragCurrent[1]);
      ctx.save();
      if (tool === "room") {
        ctx.fillStyle = "rgba(245, 158, 11, 0.22)";
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 2;
        ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
        ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
      } else {
        ctx.strokeStyle = tool === "calibrate" ? "#22c55e" : "#f59e0b";
        ctx.lineWidth = tool === "calibrate" ? 2 : 5;
        ctx.setLineDash(tool === "calibrate" ? [6, 4] : []);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        const distM = Math.hypot(
          dragCurrent[0] - dragStart[0],
          dragCurrent[1] - dragStart[1]
        );
        ctx.fillStyle = "#fef08a";
        ctx.font = "600 11px monospace";
        ctx.fillText(
          `${mToFt(distM).toFixed(1)} ft (${distM.toFixed(2)} m)`,
          (x1 + x2) / 2,
          (y1 + y2) / 2 - 10
        );
      }
      ctx.restore();
    }
  }, [show2DEditor, draft, bgImg, bgOpacity, selectedWallId, selectedRoomId, dragStart, dragCurrent, tool, blueprintTheme, settings]);

  if (!show2DEditor || !draft) return null;

  const getPointerPos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const py = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    return { px, py };
  };

  const findNearestWall = (
    wx: number,
    wz: number
  ): { wall: WallElement; offset: number; dist: number } | null => {
    let best: { wall: WallElement; offset: number; dist: number } | null = null;
    for (const w of draft.walls) {
      const dx = w.end[0] - w.start[0];
      const dz = w.end[1] - w.start[1];
      const lenSq = dx * dx + dz * dz;
      if (lenSq < 0.01) continue;
      const t = Math.max(
        0,
        Math.min(1, ((wx - w.start[0]) * dx + (wz - w.start[1]) * dz) / lenSq)
      );
      const px = w.start[0] + t * dx;
      const pz = w.start[1] + t * dz;
      const dist = Math.hypot(wx - px, wz - pz);
      if (dist < 0.45 && (!best || dist < best.dist)) {
        best = { wall: w, offset: t * Math.sqrt(lenSq), dist };
      }
    }
    return best;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { px, py } = getPointerPos(e);
    const [wx, wz] = canvasToWorld(px, py, tool !== "calibrate");

    if (tool === "select") {
      const hitWall = findNearestWall(wx, wz);
      if (hitWall) {
        setSelectedWallId(hitWall.wall.id);
        setSelectedRoomId(null);
        return;
      }
      const hitRoom = draft.rooms.find(
        (r) =>
          wx >= r.bounds.minX &&
          wx <= r.bounds.maxX &&
          wz >= r.bounds.minZ &&
          wz <= r.bounds.maxZ
      );
      setSelectedRoomId(hitRoom?.id ?? null);
      setSelectedWallId(null);
      return;
    }

    if (tool === "door" || tool === "window") {
      const hit = findNearestWall(wx, wz);
      if (!hit) return;
      const isDoor = tool === "door";
      setDraft({
        ...draft,
        openings: [
          ...draft.openings,
          {
            id: generateId("op"),
            floorId: draft.id,
            wallId: hit.wall.id,
            type: isDoor ? "door" : "window",
            variant: isDoor ? "single" : "casement",
            offset: Number(hit.offset.toFixed(2)),
            width: isDoor ? 0.95 : 1.6,
            height: isDoor ? 2.15 : 1.45,
            sillHeight: isDoor ? 0 : 0.85,
            frameColor: isDoor ? "#4f3726" : "#24272d",
            panelColor: isDoor ? "#8a6244" : "#8ec5e8",
          },
        ],
      });
      return;
    }

    setDragStart([wx, wz]);
    setDragCurrent([wx, wz]);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dragStart) return;
    const { px, py } = getPointerPos(e);
    setDragCurrent(canvasToWorld(px, py, tool !== "calibrate"));
  };

  const handleMouseUp = () => {
    if (!dragStart || !dragCurrent) return;
    const dist = Math.hypot(
      dragCurrent[0] - dragStart[0],
      dragCurrent[1] - dragStart[1]
    );

    if (tool === "calibrate" && dist > 0.2) {
      setCalibrationLinePx(dist * PX_PER_M);
    } else if ((tool === "wall_ext" || tool === "wall_int") && dist >= 0.4) {
      const isExt = tool === "wall_ext";
      setDraft({
        ...draft,
        walls: [
          ...draft.walls,
          {
            id: generateId("w"),
            floorId: draft.id,
            start: dragStart,
            end: dragCurrent,
            thickness: isExt ? draft.externalWallThickness : draft.internalWallThickness,
            height: draft.wallHeight,
            isExternal: isExt,
          },
        ],
      });
    } else if (tool === "room" && dist >= 0.6) {
      const minX = Math.min(dragStart[0], dragCurrent[0]);
      const maxX = Math.max(dragStart[0], dragCurrent[0]);
      const minZ = Math.min(dragStart[1], dragCurrent[1]);
      const maxZ = Math.max(dragStart[1], dragCurrent[1]);
      const polygon: [number, number][] = [
        [minX, minZ],
        [maxX, minZ],
        [maxX, maxZ],
        [minX, maxZ],
      ];
      const meta = ROOM_TYPES.find((r) => r.value === roomTypeToDraw);
      const id = generateId("rm");
      setDraft({
        ...draft,
        rooms: [
          ...draft.rooms,
          {
            id,
            floorId: draft.id,
            name: meta?.label ?? "Room",
            type: roomTypeToDraw,
            polygon,
            bounds: computeRoomBounds(polygon),
            floorMaterial:
              roomTypeToDraw === "parking"
                ? "concrete_paver"
                : roomTypeToDraw === "bedroom"
                ? "wood_plank"
                : roomTypeToDraw === "bathroom"
                ? "bathroom_tile"
                : "marble",
            floorColor:
              roomTypeToDraw === "parking"
                ? "#8f949a"
                : roomTypeToDraw === "bedroom"
                ? "#b0865d"
                : "#eae5dd",
            hasFalseCeiling: roomTypeToDraw !== "parking" && roomTypeToDraw !== "balcony",
            hasCeilingLight: roomTypeToDraw !== "parking" && roomTypeToDraw !== "balcony",
          },
        ],
      });
      setSelectedRoomId(id);
    }

    setDragStart(null);
    setDragCurrent(null);
  };

  const applyCalibrationScale = () => {
    if (!calibrationLinePx) return;
    const knownFt = parseFloat(knownDistanceFt);
    if (!Number.isFinite(knownFt) || knownFt <= 0) return;
    const targetMeters = ftToM(knownFt);
    const currentMeters = calibrationLinePx / PX_PER_M;
    const factor = targetMeters / currentMeters;

    const scaled: FloorData = {
      ...draft,
      walls: draft.walls.map((w) => ({
        ...w,
        start: [Number((w.start[0] * factor).toFixed(2)), Number((w.start[1] * factor).toFixed(2))],
        end: [Number((w.end[0] * factor).toFixed(2)), Number((w.end[1] * factor).toFixed(2))],
      })),
      openings: draft.openings.map((o) => ({
        ...o,
        offset: Number((o.offset * factor).toFixed(2)),
      })),
      rooms: draft.rooms.map((r) => {
        const poly: [number, number][] = r.polygon.map(([x, z]) => [
          Number((x * factor).toFixed(2)),
          Number((z * factor).toFixed(2)),
        ]);
        return { ...r, polygon: poly, bounds: computeRoomBounds(poly) };
      }),
      calibration: draft.calibration
        ? {
            ...draft.calibration,
            pixelsPerMeter: draft.calibration.pixelsPerMeter / factor,
          }
        : undefined,
    };
    setDraft(scaled);
    setCalibrationLinePx(null);
    setTool("select");
  };

  const selectedRoom = draft.rooms.find((r) => r.id === selectedRoomId);

  const handleClearCanvas = () => {
    setDraft({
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
      calibration: undefined,
    });
    setBgImg(null);
    setSelectedWallId(null);
    setSelectedRoomId(null);
    setCalibrationLinePx(null);
    setTool("wall_ext");
  };

  const handleApplyTo3D = () => {
    let nextDraft = draft;
    if (draft.rooms.length > 0 && draft.walls.length === 0) {
      let minX = Infinity,
        maxX = -Infinity,
        minZ = Infinity,
        maxZ = -Infinity;
      for (const r of draft.rooms) {
        minX = Math.min(minX, r.bounds.minX);
        maxX = Math.max(maxX, r.bounds.maxX);
        minZ = Math.min(minZ, r.bounds.minZ);
        maxZ = Math.max(maxZ, r.bounds.maxZ);
      }
      const generatedWalls: WallElement[] = [];
      const addWallUnique = (s: [number, number], e: [number, number]) => {
        const exists = generatedWalls.some(
          (w) =>
            (Math.hypot(w.start[0] - s[0], w.start[1] - s[1]) < 0.15 &&
              Math.hypot(w.end[0] - e[0], w.end[1] - e[1]) < 0.15) ||
            (Math.hypot(w.start[0] - e[0], w.start[1] - e[1]) < 0.15 &&
              Math.hypot(w.end[0] - s[0], w.end[1] - s[1]) < 0.15)
        );
        if (exists) return;
        const isExt =
          (Math.abs(s[0] - minX) < 0.25 && Math.abs(e[0] - minX) < 0.25) ||
          (Math.abs(s[0] - maxX) < 0.25 && Math.abs(e[0] - maxX) < 0.25) ||
          (Math.abs(s[1] - minZ) < 0.25 && Math.abs(e[1] - minZ) < 0.25) ||
          (Math.abs(s[1] - maxZ) < 0.25 && Math.abs(e[1] - maxZ) < 0.25);
        generatedWalls.push({
          id: generateId("w"),
          floorId: draft.id,
          start: s,
          end: e,
          thickness: isExt
            ? draft.externalWallThickness
            : draft.internalWallThickness,
          height: draft.wallHeight,
          isExternal: isExt,
        });
      };
      for (const r of draft.rooms) {
        const { minX: x1, maxX: x2, minZ: z1, maxZ: z2 } = r.bounds;
        addWallUnique([x1, z1], [x2, z1]);
        addWallUnique([x2, z1], [x2, z2]);
        addWallUnique([x2, z2], [x1, z2]);
        addWallUnique([x1, z2], [x1, z1]);
      }
      nextDraft = { ...draft, walls: generatedWalls };
    }
    const furnished = autoFurnishFloor(nextDraft);
    integrateFloorPlan(furnished, nextDraft.level);
    setShow2DEditor(false);
  };

  const handleDownload2DPng = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL("image/png", 1.0);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${draft.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-blueprint.png`;
    a.click();
  };

  const handleDownload2DPdf = () => {
    if (!canvasRef.current) return;
    exportCanvasAsPDF(
      canvasRef.current,
      `${draft.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-blueprint`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="flex w-full max-w-[1160px] flex-col overflow-hidden rounded-xl border border-zinc-700/80 bg-zinc-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-amber-500/15 text-amber-400">
              <Grid3X3 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                2D Floor Plan Calibration &amp; Manual Correction — {draft.name}
              </h2>
              <p className="text-[11px] text-zinc-400">
                Calibrate drawing scale using a known wall dimension, refine walls, place openings, or label rooms before generating the 3D house.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleClearCanvas}
              title="Clear 2D canvas and draw from scratch"
            >
              <Eraser className="h-3.5 w-3.5 text-amber-400" />
              Clear Canvas
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setBlueprintTheme((t) => (t === "light" ? "dark" : "light"))
              }
            >
              {blueprintTheme === "light" ? (
                <>
                  <Moon className="h-3.5 w-3.5" /> Dark Sheet
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5" /> Crisp White Sheet
                </>
              )}
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={() => setShow2DEditor(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 min-h-0">
          {/* Tool Palette */}
          <div className="w-60 border-r border-zinc-800 bg-zinc-900/60 p-3 flex flex-col gap-3 overflow-y-auto">
            <div className="space-y-1">
              <Label className="uppercase tracking-wider text-[10px]">Drawing Tools</Label>
              <div className="grid grid-cols-1 gap-1 pt-1">
                {[
                  { id: "select", label: "Select & Inspect", icon: MousePointer2 },
                  { id: "calibrate", label: "Calibrate Scale (Known Dim)", icon: Ruler },
                  { id: "wall_ext", label: "Draw External Wall (9\")", icon: Pencil },
                  { id: "wall_int", label: "Draw Internal Wall (4.5\")", icon: Layers },
                  { id: "door", label: "Place Door on Wall", icon: DoorOpen },
                  { id: "window", label: "Place Window on Wall", icon: AppWindow },
                  { id: "room", label: "Define Room Boundary", icon: Square },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setTool(t.id as EditorTool)}
                      className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                        tool === t.id
                          ? "bg-amber-500 text-zinc-950 font-medium"
                          : "bg-zinc-900/70 text-zinc-300 hover:bg-zinc-800"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {tool === "calibrate" && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 space-y-2">
                <p className="text-[11px] text-emerald-300 font-medium">
                  Scale Calibration
                </p>
                <p className="text-[10px] text-zinc-300">
                  Drag across a wall of known length on the canvas, then enter its real length in feet.
                </p>
                <div className="flex items-center gap-1.5">
                  <Input
                    type="number"
                    step="0.5"
                    value={knownDistanceFt}
                    onChange={(e) => setKnownDistanceFt(e.target.value)}
                    className="h-7 text-xs"
                  />
                  <span className="text-xs text-zinc-400">ft</span>
                </div>
                <Button
                  size="sm"
                  className="w-full"
                  disabled={!calibrationLinePx}
                  onClick={applyCalibrationScale}
                >
                  Apply Calibrated Scale
                </Button>
              </div>
            )}

            {tool === "room" && (
              <div className="space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 p-2.5">
                <Label>Room Type to Draw</Label>
                <select
                  value={roomTypeToDraw}
                  onChange={(e) => setRoomTypeToDraw(e.target.value as RoomType)}
                  className="w-full h-7 rounded border border-zinc-700 bg-zinc-950 px-2 text-xs text-zinc-100"
                >
                  {ROOM_TYPES.map((rt) => (
                    <option key={rt.value} value={rt.value}>
                      {rt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selectedWallId && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-amber-300">Selected Wall</span>
                  <Button
                    variant="destructive"
                    size="icon-sm"
                    onClick={() => {
                      setDraft({
                        ...draft,
                        walls: draft.walls.filter((w) => w.id !== selectedWallId),
                        openings: draft.openings.filter((o) => o.wallId !== selectedWallId),
                      });
                      setSelectedWallId(null);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    setDraft({
                      ...draft,
                      walls: draft.walls.map((w) =>
                        w.id === selectedWallId
                          ? {
                              ...w,
                              isExternal: !w.isExternal,
                              thickness: !w.isExternal
                                ? draft.externalWallThickness
                                : draft.internalWallThickness,
                            }
                          : w
                      ),
                    });
                  }}
                >
                  Toggle External / Internal
                </Button>
              </div>
            )}

            {selectedRoom && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-amber-300">Selected Room</span>
                  <Button
                    variant="destructive"
                    size="icon-sm"
                    onClick={() => {
                      setDraft({
                        ...draft,
                        rooms: draft.rooms.filter((r) => r.id !== selectedRoom.id),
                      });
                      setSelectedRoomId(null);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <Input
                  value={selectedRoom.name}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      rooms: draft.rooms.map((r) =>
                        r.id === selectedRoom.id ? { ...r, name: e.target.value } : r
                      ),
                    })
                  }
                />
                <select
                  value={selectedRoom.type}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      rooms: draft.rooms.map((r) =>
                        r.id === selectedRoom.id
                          ? { ...r, type: e.target.value as RoomType }
                          : r
                      ),
                    })
                  }
                  className="w-full h-7 rounded border border-zinc-700 bg-zinc-950 px-2 text-xs text-zinc-100"
                >
                  {ROOM_TYPES.map((rt) => (
                    <option key={rt.value} value={rt.value}>
                      {rt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {bgImg && (
              <div className="space-y-1 pt-1">
                <Label>Blueprint Underlay Opacity ({Math.round(bgOpacity * 100)}%)</Label>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={bgOpacity}
                  onChange={(e) => setBgOpacity(parseFloat(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>
            )}

            <div className="mt-auto text-[10px] text-zinc-500 space-y-1 border-t border-zinc-800 pt-2">
              <div>Walls: {draft.walls.length} • Openings: {draft.openings.length}</div>
              <div>Rooms: {draft.rooms.length} • Grid: 0.5 m snap</div>
            </div>
          </div>

          {/* 2D Canvas Viewport */}
          <div className="flex-1 flex items-center justify-center bg-[#0c0f15] p-3">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              className="max-h-full max-w-full rounded-lg border border-zinc-800 cursor-crosshair shadow-inner"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-900/70 px-4 py-2.5">
          <div className="flex items-center gap-3 text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-sm ${blueprintTheme === "light" ? "bg-slate-900 border border-slate-500" : "bg-white"}`} /> External Wall
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-sm ${blueprintTheme === "light" ? "bg-slate-600" : "bg-zinc-400"}`} /> Internal Wall
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-orange-500" /> Door &amp; Swing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> Window
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleDownload2DPng}>
              <Download className="h-3.5 w-3.5" />
              Download 2D Plan (PNG)
            </Button>
            <Button variant="outline" size="sm" onClick={handleDownload2DPdf}>
              <Download className="h-3.5 w-3.5 text-emerald-400" />
              Download 2D Plan (PDF)
            </Button>
            <Button variant="outline" onClick={() => setShow2DEditor(false)}>
              Cancel
            </Button>
            <Button onClick={handleApplyTo3D}>
              <Check className="h-3.5 w-3.5" />
              Generate &amp; Sync 3D Model
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
