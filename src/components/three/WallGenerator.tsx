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
  exteriorLightsOn?: boolean;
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
 * opening forms an authentic architectural hole through the wall, and adds
 * chamfered stone plinths, upper stringcourse bands, and exterior wall sconces.
 */
export const WallMesh: React.FC<WallMeshProps> = ({
  wall,
  openings,
  exterior,
  isSelected,
  exteriorLightsOn = false,
  onSelect,
  clippingPlanes = [],
}) => {
  const { midX, midZ, length, angle, outwardSign, segments, sconceOffsets } =
    useMemo(() => {
      const dx = wall.end[0] - wall.start[0];
      const dz = wall.end[1] - wall.start[1];
      const len = Math.hypot(dx, dz);
      const ang = -Math.atan2(dz, dx);
      const mx = (wall.start[0] + wall.end[0]) / 2;
      const mz = (wall.start[1] + wall.end[1]) / 2;

      // Local +Z world direction after rotation [0, ang, 0] is (sin(ang), cos(ang))
      const nx = Math.sin(ang);
      const nz = Math.cos(ang);
      const dot = mx * nx + mz * nz;
      const outSign = dot >= 0 ? 1 : -1;

      const sortedOpenings = [...openings]
        .map((op) => {
          const clampedCenter = Math.max(
            op.width / 2 + 0.05,
            Math.min(len - op.width / 2 - 0.05, op.offset)
          );
          return {
            centerLocal: clampedCenter - len / 2,
            width: op.width,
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

        if (op.bottom > 0.02) {
          segs.push({
            xCenter: opCenter,
            yCenter: op.bottom / 2,
            width: opW,
            height: op.bottom,
          });
        }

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

      // Compute clear candidate sconce positions on external walls
      const sconces: number[] = [];
      if (wall.isExternal && len >= 4.2) {
        for (const candidate of [-len * 0.34, len * 0.34]) {
          const clear = sortedOpenings.every(
            (op) => Math.abs(op.centerLocal - candidate) > op.width / 2 + 0.38
          );
          if (clear) sconces.push(candidate);
        }
      }

      return {
        midX: mx,
        midZ: mz,
        length: len,
        angle: ang,
        outwardSign: outSign,
        segments: segs,
        sconceOffsets: sconces,
      };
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

  const stoneTex = useMemo(
    () => getArchitecturalTexture("stone", Math.max(1, Math.round(length / 2)), 1),
    [length]
  );

  const concreteTex = useMemo(
    () =>
      getArchitecturalTexture("concrete", Math.max(1, Math.round(length / 2)), 1),
    [length]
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
            roughnessMap={tex.roughnessMap}
            roughness={tex.roughness}
            metalness={tex.metalness}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      ))}

      {/* Subtle Concrete Mortar Coping Cap on Internal Partition Walls (Crisp Cutaway Detail) */}
      {!wall.isExternal && (
        <mesh position={[0, wall.height - 0.018, 0]} receiveShadow>
          <boxGeometry args={[length + 0.01, 0.036, wall.thickness + 0.012]} />
          <meshStandardMaterial
            color="#d2cdc4"
            map={concreteTex.map}
            roughnessMap={concreteTex.roughnessMap}
            roughness={0.86}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      )}

      {/* Architectural Concrete/Stone Plinth Base + Upper Concrete Tie-Beam Coping on External Walls */}
      {wall.isExternal && (
        <>
          <mesh position={[0, 0.13, 0]} receiveShadow>
            <boxGeometry args={[length + 0.04, 0.26, wall.thickness + 0.042]} />
            <meshStandardMaterial
              color={exterior.accentColor}
              map={stoneTex.map}
              bumpMap={stoneTex.bumpMap}
              bumpScale={0.045}
              roughnessMap={stoneTex.roughnessMap}
              roughness={0.88}
              clippingPlanes={clippingPlanes}
            />
          </mesh>
          {/* Upper RCC Concrete Tie-Beam / Coping Band */}
          <mesh position={[0, wall.height - 0.055, 0]} castShadow receiveShadow>
            <boxGeometry args={[length + 0.04, 0.11, wall.thickness + 0.048]} />
            <meshStandardMaterial
              color="#cfc9be"
              map={concreteTex.map}
              bumpMap={concreteTex.bumpMap}
              bumpScale={0.025}
              roughnessMap={concreteTex.roughnessMap}
              roughness={0.82}
              clippingPlanes={clippingPlanes}
            />
          </mesh>

          {/* Architectural Up-Down Exterior Wall Sconce Lights */}
          {sconceOffsets.map((sx, idx) => (
            <group
              key={idx}
              position={[sx, 1.85, outwardSign * (wall.thickness / 2 + 0.045)]}
            >
              <mesh castShadow>
                <boxGeometry args={[0.1, 0.26, 0.08]} />
                <meshStandardMaterial
                  color="#1f2329"
                  metalness={0.75}
                  roughness={0.32}
                  clippingPlanes={clippingPlanes}
                />
              </mesh>
              {/* Upper & Lower Warm Lens Glow */}
              <mesh position={[0, 0.135, 0]}>
                <boxGeometry args={[0.08, 0.015, 0.06]} />
                <meshStandardMaterial
                  color="#fff5dc"
                  emissive="#ffca72"
                  emissiveIntensity={exteriorLightsOn ? 2.6 : 0.15}
                  clippingPlanes={clippingPlanes}
                />
              </mesh>
              <mesh position={[0, -0.135, 0]}>
                <boxGeometry args={[0.08, 0.015, 0.06]} />
                <meshStandardMaterial
                  color="#fff5dc"
                  emissive="#ffca72"
                  emissiveIntensity={exteriorLightsOn ? 2.6 : 0.15}
                  clippingPlanes={clippingPlanes}
                />
              </mesh>
              {exteriorLightsOn && (
                <pointLight
                  position={[0, -0.05, outwardSign * 0.25]}
                  color="#ffd285"
                  intensity={1.35}
                  distance={4.8}
                  decay={2}
                />
              )}
            </group>
          ))}
        </>
      )}
    </group>
  );
};
