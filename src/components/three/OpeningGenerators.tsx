"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { OpeningElement, WallElement } from "@/types/building";

interface OpeningGeneratorProps {
  opening: OpeningElement;
  wall: WallElement;
  isSelected: boolean;
  onSelect: () => void;
  clippingPlanes?: THREE.Plane[];
  interiorLightsOn?: boolean;
}

/**
 * Renders realistic architectural doors and windows positioned accurately
 * inside the wall opening cut-out.
 */
export const OpeningMesh: React.FC<OpeningGeneratorProps> = ({
  opening,
  wall,
  isSelected,
  onSelect,
  clippingPlanes = [],
}) => {
  const transform = useMemo(() => {
    const dx = wall.end[0] - wall.start[0];
    const dz = wall.end[1] - wall.start[1];
    const len = Math.hypot(dx, dz) || 1;
    const angle = -Math.atan2(dz, dx);
    const ux = dx / len;
    const uz = dz / len;
    const clampedOffset = Math.max(
      opening.width / 2 + 0.06,
      Math.min(len - opening.width / 2 - 0.06, opening.offset)
    );
    const cx = wall.start[0] + ux * clampedOffset;
    const cz = wall.start[1] + uz * clampedOffset;
    return { pos: [cx, opening.sillHeight, cz] as [number, number, number], angle };
  }, [wall, opening.offset, opening.width, opening.sillHeight]);

  const w = opening.width;
  const h = opening.height;
  const t = wall.thickness;
  const frameDepth = t + 0.03;
  const frameThick = 0.055;

  const frameColor = isSelected ? "#f59e0b" : opening.frameColor;

  if (opening.type === "door") {
    const isArchway = opening.variant === "archway";
    const isSliding = opening.variant === "sliding";
    const isMain = opening.variant === "main_entry" || opening.variant === "double";

    return (
      <group
        position={transform.pos}
        rotation={[0, transform.angle, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        {/* Outer Door Jambs & Header */}
        <mesh position={[-w / 2 + frameThick / 2, h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[frameThick, h, frameDepth]} />
          <meshStandardMaterial
            color={frameColor}
            roughness={0.55}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
        <mesh position={[w / 2 - frameThick / 2, h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[frameThick, h, frameDepth]} />
          <meshStandardMaterial
            color={frameColor}
            roughness={0.55}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
        <mesh position={[0, h - frameThick / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, frameThick, frameDepth]} />
          <meshStandardMaterial
            color={frameColor}
            roughness={0.55}
            clippingPlanes={clippingPlanes}
          />
        </mesh>

        {/* Threshold sill */}
        <mesh position={[0, 0.012, 0]} receiveShadow>
          <boxGeometry args={[w, 0.024, frameDepth + 0.04]} />
          <meshStandardMaterial
            color="#5a5652"
            roughness={0.4}
            metalness={0.15}
            clippingPlanes={clippingPlanes}
          />
        </mesh>

        {/* Sliding Glass Patio / Balcony Door */}
        {isSliding && (
          <group>
            {[-1, 1].map((side) => {
              const panelW = (w - frameThick * 2) / 2 + 0.03;
              const panelH = h - frameThick - 0.03;
              const zOff = side * 0.026;
              const xOff = (side * (w - frameThick * 2)) / 4;
              return (
                <group key={side} position={[xOff, panelH / 2 + 0.02, zOff]}>
                  {/* Aluminum stiles */}
                  <mesh position={[-panelW / 2 + 0.025, 0, 0]} castShadow>
                    <boxGeometry args={[0.045, panelH, 0.04]} />
                    <meshStandardMaterial
                      color={frameColor}
                      metalness={0.55}
                      roughness={0.35}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                  <mesh position={[panelW / 2 - 0.025, 0, 0]} castShadow>
                    <boxGeometry args={[0.045, panelH, 0.04]} />
                    <meshStandardMaterial
                      color={frameColor}
                      metalness={0.55}
                      roughness={0.35}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                  <mesh position={[0, panelH / 2 - 0.025, 0]}>
                    <boxGeometry args={[panelW, 0.045, 0.04]} />
                    <meshStandardMaterial
                      color={frameColor}
                      metalness={0.55}
                      roughness={0.35}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                  <mesh position={[0, -panelH / 2 + 0.025, 0]}>
                    <boxGeometry args={[panelW, 0.045, 0.04]} />
                    <meshStandardMaterial
                      color={frameColor}
                      metalness={0.55}
                      roughness={0.35}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                  {/* Realistic tempered glass */}
                  <mesh>
                    <boxGeometry args={[panelW - 0.08, panelH - 0.08, 0.012]} />
                    <meshPhysicalMaterial
                      color={opening.panelColor || "#a7d5f0"}
                      transparent
                      opacity={0.34}
                      roughness={0.05}
                      metalness={0.1}
                      reflectivity={0.9}
                      clearcoat={1}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                  {/* Pull Handle */}
                  <mesh position={[-side * (panelW / 2 - 0.08), -0.05, 0.03]}>
                    <boxGeometry args={[0.018, 0.28, 0.03]} />
                    <meshStandardMaterial
                      color="#d4d4d8"
                      metalness={0.85}
                      roughness={0.22}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                </group>
              );
            })}
          </group>
        )}

        {/* Solid Architectural Timber Door Leaf (Main Entry or Single Interior) */}
        {!isArchway && !isSliding && (
          <group
            position={[-w / 2 + frameThick, 0, 0]}
            rotation={[0, opening.openAngle ?? (isMain ? 0.06 : 0.22), 0]}
          >
            {(() => {
              const leafW = w - frameThick * 2 - 0.01;
              const leafH = h - frameThick - 0.02;
              return (
                <group position={[leafW / 2, leafH / 2 + 0.02, 0]}>
                  <mesh castShadow receiveShadow>
                    <boxGeometry args={[leafW, leafH, 0.048]} />
                    <meshStandardMaterial
                      color={opening.panelColor}
                      roughness={0.48}
                      metalness={0.05}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                  {/* Molded architectural wood groove panels */}
                  {isMain && (
                    <>
                      {[-0.24, 0, 0.24].map((xRatio, idx) => (
                        <mesh
                          key={idx}
                          position={[leafW * xRatio, 0, 0.026]}
                          castShadow
                        >
                          <boxGeometry args={[0.035, leafH - 0.22, 0.012]} />
                          <meshStandardMaterial
                            color="#3b2618"
                            roughness={0.6}
                            clippingPlanes={clippingPlanes}
                          />
                        </mesh>
                      ))}
                      {/* Long brushed-brass pull bar on main entrance */}
                      <mesh position={[leafW / 2 - 0.14, 0, 0.055]} castShadow>
                        <cylinderGeometry args={[0.012, 0.012, 0.75, 12]} />
                        <meshStandardMaterial
                          color="#d4af5a"
                          metalness={0.88}
                          roughness={0.22}
                          clippingPlanes={clippingPlanes}
                        />
                      </mesh>
                    </>
                  )}
                  {!isMain && (
                    <>
                      {/* Recessed panel bevel */}
                      <mesh position={[0, 0.28, 0.025]}>
                        <boxGeometry args={[leafW * 0.68, leafH * 0.36, 0.008]} />
                        <meshStandardMaterial
                          color={opening.panelColor}
                          roughness={0.55}
                          clippingPlanes={clippingPlanes}
                        />
                      </mesh>
                      {/* Lever Handle both sides */}
                      {[-1, 1].map((side) => (
                        <mesh
                          key={side}
                          position={[leafW / 2 - 0.1, -0.06, side * 0.048]}
                        >
                          <boxGeometry args={[0.11, 0.02, 0.024]} />
                          <meshStandardMaterial
                            color="#c4c9d1"
                            metalness={0.85}
                            roughness={0.25}
                            clippingPlanes={clippingPlanes}
                          />
                        </mesh>
                      ))}
                    </>
                  )}
                </group>
              );
            })()}
          </group>
        )}
      </group>
    );
  }

  // Architectural Window (Casement, Sliding, Picture, Bay, Ventilator)
  const panes =
    opening.variant === "ventilator"
      ? 1
      : opening.variant === "picture"
      ? Math.max(2, Math.round(w / 1.1))
      : 2;

  return (
    <group
      position={transform.pos}
      rotation={[0, transform.angle, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Stone / Concrete Exterior Sill Ledge */}
      <mesh position={[0, -0.025, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.12, 0.05, frameDepth + 0.12]} />
        <meshStandardMaterial
          color="#d8d3ca"
          roughness={0.72}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {/* Outer Window Frame */}
      <mesh position={[0, h - frameThick / 2, 0]} castShadow>
        <boxGeometry args={[w, frameThick, frameDepth]} />
        <meshStandardMaterial
          color={frameColor}
          metalness={0.5}
          roughness={0.36}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      <mesh position={[0, frameThick / 2, 0]} castShadow>
        <boxGeometry args={[w, frameThick, frameDepth]} />
        <meshStandardMaterial
          color={frameColor}
          metalness={0.5}
          roughness={0.36}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      <mesh position={[-w / 2 + frameThick / 2, h / 2, 0]} castShadow>
        <boxGeometry args={[frameThick, h, frameDepth]} />
        <meshStandardMaterial
          color={frameColor}
          metalness={0.5}
          roughness={0.36}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      <mesh position={[w / 2 - frameThick / 2, h / 2, 0]} castShadow>
        <boxGeometry args={[frameThick, h, frameDepth]} />
        <meshStandardMaterial
          color={frameColor}
          metalness={0.5}
          roughness={0.36}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {/* Vertical Mullions */}
      {Array.from({ length: panes - 1 }).map((_, idx) => {
        const mx = -w / 2 + ((idx + 1) * w) / panes;
        return (
          <mesh key={idx} position={[mx, h / 2, 0]} castShadow>
            <boxGeometry args={[0.036, h - frameThick, frameDepth * 0.72]} />
            <meshStandardMaterial
              color={frameColor}
              metalness={0.5}
              roughness={0.36}
              clippingPlanes={clippingPlanes}
            />
          </mesh>
        );
      })}

      {/* Horizontal Transom Bar for taller windows */}
      {h > 1.35 && (
        <mesh position={[0, h * 0.74, 0]}>
          <boxGeometry args={[w - frameThick, 0.03, frameDepth * 0.65]} />
          <meshStandardMaterial
            color={frameColor}
            metalness={0.5}
            roughness={0.36}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      )}

      {/* Physically Realistic Reflective Glass Pane */}
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w - frameThick * 1.4, h - frameThick * 1.4, 0.014]} />
        <meshPhysicalMaterial
          color={opening.panelColor || "#99cbe8"}
          transparent
          opacity={0.36}
          roughness={0.05}
          metalness={0.12}
          reflectivity={0.95}
          clearcoat={1}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {/* Interior Architectural Drapes / Curtains on large exterior living/bedroom windows */}
      {wall.isExternal && w >= 1.5 && opening.variant !== "ventilator" && (
        <group position={[0, h / 2 + 0.08, -t / 2 - 0.07]}>
          {/* Curtain rod */}
          <mesh rotation={[0, 0, Math.PI / 2]} position={[0, h / 2 + 0.08, 0]}>
            <cylinderGeometry args={[0.012, 0.012, w + 0.36, 10]} />
            <meshStandardMaterial
              color="#3a3b40"
              metalness={0.75}
              roughness={0.3}
              clippingPlanes={clippingPlanes}
            />
          </mesh>
          {/* Left & Right draped fabric curtains */}
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[side * (w / 2 + 0.02), -0.18, 0]}
              castShadow
            >
              <boxGeometry args={[0.26, h + 0.45, 0.05]} />
              <meshStandardMaterial
                color="#e5ded2"
                roughness={0.92}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
};
