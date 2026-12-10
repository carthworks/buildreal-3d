"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import {
  ExteriorConfig,
  OpeningElement,
  WallElement,
} from "@/types/building";
import { getArchitecturalTexture } from "@/lib/materialManager";

interface WallMeshProps {
  wall: WallElement;
  openings: OpeningElement[];
  exterior: ExteriorConfig;
  isSelected: boolean;
  onSelect: () => void;
  clippingPlanes?: THREE.Plane[];
}

interface WallSegmentBox {
  xCenter: number;
  yCenter: number;
  width: number;
  height: number;
}

/**
 * Slices a wall cleanly around all doors & windows along its span so every
 * opening forms an authentic architectural hole through the wall.
 */
export const WallMesh: React.FC<WallMeshProps> = ({
  wall,
  openings,
  exterior,
  isSelected,
  onSelect,
  clippingPlanes = [],
}) => {
  const { midX, midZ, length, angle, segments } = useMemo(() => {
    const dx = wall.end[0] - wall.start[0];
    const dz = wall.end[1] - wall.start[1];
    const len = Math.hypot(dx, dz);
    const ang = -Math.atan2(dz, dx);
    const mx = (wall.start[0] + wall.end[0]) / 2;
    const mz = (wall.start[1] + wall.end[1]) / 2;

    const sortedOpenings = [...openings]
      .map((op) => {
        const clampedCenter = Math.max(
          op.width / 2 + 0.05,
          Math.min(len - op.width / 2 - 0.05, op.offset)
        );
        return {
          left: Math.max(0, clampedCenter - op.width / 2),
          right: Math.min(len, clampedCenter + op.width / 2),
          bottom: Math.max(0, op.sillHeight),
          top: Math.min(wall.height, op.sillHeight + op.height),
        };
      })
      .filter((o) => o.right - o.left > 0.05)
      .sort((a, b) => a.left - b.left);

    const segs: WallSegmentBox[] = [];
    let cursor = 0;

    for (const op of sortedOpenings) {
      if (op.left > cursor + 0.01) {
        const segW = op.left - cursor;
        segs.push({
          xCenter: cursor + segW / 2 - len / 2,
          yCenter: wall.height / 2,
          width: segW,
          height: wall.height,
        });
      }

      const opW = op.right - op.left;
      const opCenter = op.left + opW / 2 - len / 2;

      // Sill section under window
      if (op.bottom > 0.02) {
        segs.push({
          xCenter: opCenter,
          yCenter: op.bottom / 2,
          width: opW,
          height: op.bottom,
        });
      }

      // Header/Lintel section above door or window
      if (wall.height - op.top > 0.02) {
        const topH = wall.height - op.top;
        segs.push({
          xCenter: opCenter,
          yCenter: op.top + topH / 2,
          width: opW,
          height: topH,
        });
      }

      cursor = Math.max(cursor, op.right);
    }

    if (len - cursor > 0.01) {
      const segW = len - cursor;
      segs.push({
        xCenter: cursor + segW / 2 - len / 2,
        yCenter: wall.height / 2,
        width: segW,
        height: wall.height,
      });
    }

    return { midX: mx, midZ: mz, length: len, angle: ang, segments: segs };
  }, [wall, openings]);

  const materialType = wall.isExternal
    ? wall.material ?? exterior.wallMaterial
    : "paint";
  const baseColor = isSelected
    ? "#f59e0b"
    : wall.isExternal
    ? wall.color ?? exterior.wallColor
    : wall.interiorColor ?? "#f2eee7";

  const tex = useMemo(
    () =>
      getArchitecturalTexture(
        materialType,
        Math.max(1, Math.round(length / 2.2)),
        Math.max(1, Math.round(wall.height / 2.2))
      ),
    [materialType, length, wall.height]
  );

  if (length < 0.05) return null;

  return (
    <group
      position={[midX, 0, midZ]}
      rotation={[0, angle, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {segments.map((seg, i) => (
        <mesh
          key={i}
          position={[seg.xCenter, seg.yCenter, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[seg.width, seg.height, wall.thickness]} />
          <meshStandardMaterial
            color={baseColor}
            map={tex.map}
            bumpMap={tex.bumpMap}
            bumpScale={tex.bumpScale}
            roughness={tex.roughness}
            metalness={tex.metalness}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      ))}

      {/* Subtle architectural plinth / skirting base on external walls */}
      {wall.isExternal && (
        <mesh position={[0, 0.075, 0]} receiveShadow>
          <boxGeometry args={[length + 0.02, 0.15, wall.thickness + 0.025]} />
          <meshStandardMaterial
            color={exterior.accentColor}
            roughness={0.85}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      )}
    </group>
  );
};
