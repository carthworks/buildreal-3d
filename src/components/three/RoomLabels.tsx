"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { FloorData, FloorVisibilityMode } from "@/types/building";
import {
  buildOccluders,
  roomLabelPoint,
  separateLabels,
  visibleAnchorHeight,
  type LabelBox,
  type Vec3,
} from "@/lib/roomLabels";
import { useRoomLabelStore } from "@/store/useRoomLabelStore";
import { mToFt } from "@/lib/utils";

interface RoomLabelsProps {
  floors: FloorData[];
  elevations: number[];
  activeFloorIndex: number;
  floorVisibility: FloorVisibilityMode;
  cutHeight: number | null;
  interiorLightsOn: boolean;
}

/**
 * Name and size of every room on the active floor, placed inside the room.
 * A label is hidden while walls, slabs or the roof hide its room, wraps to two
 * lines when the room looks narrow, and never covers another label.
 */
export const RoomLabels: React.FC<RoomLabelsProps> = ({
  floors,
  elevations,
  activeFloorIndex,
  floorVisibility,
  cutHeight,
  interiorLightsOn,
}) => {
  const floor = floors[activeFloorIndex];
  const floorY = elevations[activeFloorIndex] ?? 0;
  const anchors = useRef<Record<string, THREE.Group | null>>({});
  const tags = useRef<Record<string, HTMLDivElement | null>>({});

  const rooms = useMemo(
    () =>
      (floor?.rooms ?? [])
        .map((room) => ({
          room,
          w: room.bounds.maxX - room.bounds.minX,
          d: room.bounds.maxZ - room.bounds.minZ,
          point: roomLabelPoint(room),
          // Same rule RoomFloorMesh uses to draw the glowing ceiling panel.
          ceiling:
            room.hasFalseCeiling &&
            room.hasCeilingLight &&
            interiorLightsOn &&
            room.bounds.maxX - room.bounds.minX > 1.8 &&
            room.bounds.maxZ - room.bounds.minZ > 1.8
              ? floor.wallHeight
              : null,
        }))
        .filter((r) => r.w >= 0.2 && r.d >= 0.2),
    [floor, interiorLightsOn]
  );

  const occluders = useMemo(
    () => buildOccluders(floors, elevations, { floorVisibility, activeFloorIndex, cutHeight }),
    [floors, elevations, floorVisibility, activeFloorIndex, cutHeight]
  );

  useEffect(() => () => useRoomLabelStore.setState({ mostlyHidden: false }), []);

  const scratch = useMemo(() => ({ v: new THREE.Vector3(), dir: new THREE.Vector3() }), []);

  useFrame(({ camera, size }) => {
    const { v, dir } = scratch;
    const ortho = (camera as THREE.OrthographicCamera).isOrthographicCamera;
    camera.getWorldDirection(dir);
    const eye: Vec3 = [camera.position.x, camera.position.y, camera.position.z];
    // Orthographic rays are parallel, so each point has its own start.
    const eyeFor = (t: Vec3): Vec3 =>
      ortho ? [t[0] - dir.x * 150, t[1] - dir.y * 150, t[2] - dir.z * 150] : eye;

    const boxes: LabelBox[] = [];
    let hidden = 0;
    for (const { room, point, ceiling } of rooms) {
      const tag = tags.current[room.id];
      const anchor = anchors.current[room.id];
      if (!tag || !anchor) continue;
      const h = visibleAnchorHeight(eyeFor, point, floorY, occluders, cutHeight, ceiling);
      if (h === null) {
        hidden++;
        tag.style.opacity = "0";
        continue;
      }
      anchor.position.y = floorY + h;

      // Size of the room on screen at the label's height.
      const { minX, maxX, minZ, maxZ } = room.bounds;
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      let behind = false;
      for (const [x, z] of [[minX, minZ], [maxX, minZ], [minX, maxZ], [maxX, maxZ]]) {
        v.set(x, floorY + h, z).project(camera);
        if (v.z > 1) behind = true;
        const px = (v.x * 0.5 + 0.5) * size.width;
        const py = (-v.y * 0.5 + 0.5) * size.height;
        x0 = Math.min(x0, px);
        x1 = Math.max(x1, px);
        y0 = Math.min(y0, py);
        y1 = Math.max(y1, py);
      }
      const roomW = behind ? size.width : x1 - x0;
      const roomH = behind ? size.height : y1 - y0;
      const inlineW = Number(tag.dataset.inlineWidth) || 0;
      const stacked = inlineW > 0 && roomW < inlineW + 8;
      if (tag.dataset.stacked !== String(stacked)) tag.dataset.stacked = String(stacked);
      if (!stacked) tag.dataset.inlineWidth = String(tag.offsetWidth);

      v.set(point[0], floorY + h, point[1]).project(camera);
      if (v.z > 1) {
        tag.style.opacity = "0";
        continue;
      }
      boxes.push({
        id: room.id,
        x: (v.x * 0.5 + 0.5) * size.width,
        y: (-v.y * 0.5 + 0.5) * size.height,
        w: tag.offsetWidth,
        h: tag.offsetHeight,
        maxShift: Math.max(0, Math.min(60, (roomH - tag.offsetHeight) / 2)),
        depth: Math.hypot(point[0] - eye[0], floorY + h - eye[1], point[1] - eye[2]),
      });
    }

    for (const [id, dy] of separateLabels(boxes)) {
      const tag = tags.current[id];
      if (!tag) continue;
      tag.style.opacity = dy === null ? "0" : "1";
      if (dy !== null) tag.style.transform = `translateY(${dy}px)`;
    }

    const mostlyHidden = rooms.length > 0 && hidden * 2 > rooms.length;
    if (useRoomLabelStore.getState().mostlyHidden !== mostlyHidden) {
      useRoomLabelStore.setState({ mostlyHidden });
    }
  });

  return (
    <>
      {rooms.map(({ room, w, d, point }) => (
        <group
          key={room.id}
          position-x={point[0]}
          position-z={point[1]}
          ref={(el) => {
            anchors.current[room.id] = el;
          }}
        >
          <Html center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
            <div
              // A new name or size has a new width, so start measuring again.
              key={`${room.name}|${w.toFixed(2)}|${d.toFixed(2)}`}
              ref={(el) => {
                tags.current[room.id] = el;
              }}
              data-room-label={room.name}
              data-stacked="false"
              style={{ opacity: 0 }}
              className="group rounded border border-zinc-700/70 bg-zinc-950/80 px-1.5 py-0.5 text-center text-[11px] font-medium leading-tight text-zinc-100 whitespace-nowrap shadow transition-opacity duration-150"
            >
              {room.name}{" "}
              <span className="font-mono text-amber-400/90 group-data-[stacked=true]:block">
                {mToFt(w).toFixed(0)}&apos;×{mToFt(d).toFixed(0)}&apos;
              </span>
            </div>
          </Html>
        </group>
      ))}
    </>
  );
};
