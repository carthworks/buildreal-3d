"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { OpeningElement, WallElement } from "@/types/building";
import { getArchitecturalTexture } from "@/lib/materialManager";

interface OpeningGeneratorProps {
  opening: OpeningElement;
  wall: WallElement;
  isSelected: boolean;
  onSelect: () => void;
  clippingPlanes?: THREE.Plane[];
  interiorLightsOn?: boolean;
  /** 0..1 warm interior glow seen through the glass after dark. */
  nightGlow?: number;
}

/**
 * Renders realistic architectural doors and windows positioned accurately
 * inside wall cut-outs with sun-shading chajja hoods, granite entry steps,
 * double-glazed reflective glass, and pleated curtains.
 */
export const OpeningMesh: React.FC<OpeningGeneratorProps> = ({
  opening,
  wall,
  isSelected,
  onSelect,
  clippingPlanes = [],
  interiorLightsOn = true,
  nightGlow = 0,
}) => {
  // Lit rooms read through the glass at night: warm emissive, a little less see-through.
  const glow = Math.max(0, Math.min(1, nightGlow));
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

    // Outward normal sign relative to building origin (0,0)
    const mx = (wall.start[0] + wall.end[0]) / 2;
    const mz = (wall.start[1] + wall.end[1]) / 2;
    const nx = Math.sin(angle);
    const nz = Math.cos(angle);
    const outwardSign = mx * nx + mz * nz >= 0 ? 1 : -1;

    return {
      pos: [cx, opening.sillHeight, cz] as [number, number, number],
      angle,
      outwardSign,
    };
  }, [wall, opening.offset, opening.width, opening.sillHeight]);

  const w = opening.width;
  const h = opening.height;
  const t = wall.thickness;
  const frameDepth = t + 0.035;
  const frameThick = 0.055;
  const out = transform.outwardSign;

  const marbleTex = useMemo(() => getArchitecturalTexture("marble", 2, 1), []);
  const frameColor = isSelected ? "#f59e0b" : opening.frameColor;

  if (opening.type === "door") {
    const isArchway = opening.variant === "archway";
    const isSliding = opening.variant === "sliding";
    const isMain =
      opening.variant === "main_entry" || opening.variant === "double";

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
            roughness={0.5}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
        <mesh position={[w / 2 - frameThick / 2, h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[frameThick, h, frameDepth]} />
          <meshStandardMaterial
            color={frameColor}
            roughness={0.5}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
        <mesh position={[0, h - frameThick / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, frameThick, frameDepth]} />
          <meshStandardMaterial
            color={frameColor}
            roughness={0.5}
            clippingPlanes={clippingPlanes}
          />
        </mesh>

        {/* Threshold Granite Sill */}
        <mesh position={[0, 0.014, 0]} receiveShadow>
          <boxGeometry args={[w + 0.04, 0.028, frameDepth + 0.05]} />
          <meshStandardMaterial
            color="#504d49"
            roughness={0.34}
            metalness={0.15}
            clippingPlanes={clippingPlanes}
          />
        </mesh>

        {/* Main Entry Architectural Portico Canopy & Granite Steps */}
        {isMain && wall.isExternal && (
          <group>
            {/* Wooden & Metal Portico Trim Surround */}
            <mesh position={[0, h + 0.08, out * (t / 2 + 0.16)]} castShadow>
              <boxGeometry args={[w + 0.36, 0.11, 0.36]} />
              <meshStandardMaterial
                color="#292c33"
                metalness={0.55}
                roughness={0.35}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
            {/* Warm Entry Recessed Downlight under Portico */}
            <mesh position={[0, h + 0.022, out * (t / 2 + 0.18)]}>
              <cylinderGeometry args={[0.055, 0.055, 0.015, 12]} />
              <meshStandardMaterial
                color="#fff6df"
                emissive="#ffcf75"
                emissiveIntensity={interiorLightsOn ? 2.2 : 0.2}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
            {/* Frosted Architectural Glass Sidelight Accent */}
            <mesh position={[-w / 2 + 0.16, h / 2, 0]}>
              <boxGeometry args={[0.16, h - 0.14, 0.02]} />
              <meshPhysicalMaterial
                color="#bdd9eb"
                transparent
                opacity={0.48}
                roughness={0.25}
                metalness={0.1}
                clearcoat={1}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
            {/* 3-Riser Veined Marble/Concrete Entry Steps + Flanking Potted Plants */}
            {[
              { y: -0.025, z: 0.34, sw: w + 0.54, sd: 0.56, sh: 0.09 },
              { y: -0.095, z: 0.62, sw: w + 0.66, sd: 0.44, sh: 0.09 },
              { y: -0.155, z: 0.88, sw: w + 0.78, sd: 0.34, sh: 0.07 },
            ].map((step, sIdx) => (
              <mesh
                key={sIdx}
                position={[0, step.y, out * (t / 2 + step.z)]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[step.sw, step.sh, step.sd]} />
                <meshStandardMaterial
                  color="#dbd5ca"
                  map={marbleTex.map}
                  roughnessMap={marbleTex.roughnessMap}
                  roughness={0.42}
                  clippingPlanes={clippingPlanes}
                />
              </mesh>
            ))}

            {/* Flanking White Ceramic Entry Planters */}
            {[-1, 1].map((side) => (
              <group
                key={side}
                position={[
                  side * (w / 2 + 0.34),
                  0.02,
                  out * (t / 2 + 0.28),
                ]}
              >
                {/* White ceramic pot */}
                <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
                  <cylinderGeometry args={[0.15, 0.11, 0.28, 14]} />
                  <meshStandardMaterial
                    color="#f2f0ec"
                    roughness={0.32}
                    clippingPlanes={clippingPlanes}
                  />
                </mesh>
                {/* Soil fill */}
                <mesh position={[0, 0.275, 0]}>
                  <cylinderGeometry args={[0.135, 0.135, 0.02, 12]} />
                  <meshStandardMaterial
                    color="#3d2b1f"
                    roughness={0.95}
                    clippingPlanes={clippingPlanes}
                  />
                </mesh>
                {/* Layered natural green foliage */}
                {[
                  [0, 0.42, 0, 0.16, "#3f6a28"],
                  [0.09, 0.38, 0.07, 0.12, "#558235"],
                  [-0.08, 0.39, -0.06, 0.12, "#32581e"],
                  [0.04, 0.48, -0.05, 0.11, "#66943f"],
                ].map(([fx, fy, fz, fr, fc], fIdx) => (
                  <mesh
                    key={fIdx}
                    position={[fx as number, fy as number, fz as number]}
                    castShadow
                  >
                    <icosahedronGeometry args={[fr as number, 1]} />
                    <meshStandardMaterial
                      color={fc as string}
                      roughness={0.82}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                ))}
              </group>
            ))}
          </group>
        )}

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
                  <mesh position={[-panelW / 2 + 0.025, 0, 0]} castShadow>
                    <boxGeometry args={[0.045, panelH, 0.04]} />
                    <meshStandardMaterial
                      color={frameColor}
                      metalness={0.62}
                      roughness={0.3}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                  <mesh position={[panelW / 2 - 0.025, 0, 0]} castShadow>
                    <boxGeometry args={[0.045, panelH, 0.04]} />
                    <meshStandardMaterial
                      color={frameColor}
                      metalness={0.62}
                      roughness={0.3}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                  <mesh position={[0, panelH / 2 - 0.025, 0]}>
                    <boxGeometry args={[panelW, 0.045, 0.04]} />
                    <meshStandardMaterial
                      color={frameColor}
                      metalness={0.62}
                      roughness={0.3}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                  <mesh position={[0, -panelH / 2 + 0.025, 0]}>
                    <boxGeometry args={[panelW, 0.045, 0.04]} />
                    <meshStandardMaterial
                      color={frameColor}
                      metalness={0.62}
                      roughness={0.3}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                  {/* Double-Glazed Reflective Architectural Glass */}
                  <mesh>
                    <boxGeometry args={[panelW - 0.08, panelH - 0.08, 0.016]} />
                    <meshPhysicalMaterial
                      color="#1c2e3d"
                      transparent
                      opacity={0.42 + glow * 0.3}
                      roughness={0.04}
                      metalness={0.18}
                      reflectivity={1}
                      clearcoat={1}
                      clearcoatRoughness={0.04}
                      envMapIntensity={2.2 - glow * 1.4}
                      emissive="#ffb35c"
                      emissiveIntensity={glow * 1.5}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                  <mesh position={[-side * (panelW / 2 - 0.08), -0.05, 0.03]}>
                    <boxGeometry args={[0.018, 0.28, 0.03]} />
                    <meshStandardMaterial
                      color="#d4d4d8"
                      metalness={0.88}
                      roughness={0.2}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                </group>
              );
            })}
          </group>
        )}

        {/* Solid Architectural Timber Door Leaf */}
        {!isArchway && !isSliding && (
          <group
            position={[-w / 2 + frameThick, 0, 0]}
            rotation={[0, opening.openAngle ?? (isMain ? 0.06 : 0.2), 0]}
          >
            {(() => {
              const leafW = w - frameThick * 2 - 0.01;
              const leafH = h - frameThick - 0.02;
              return (
                <group position={[leafW / 2, leafH / 2 + 0.02, 0]}>
                  <mesh castShadow receiveShadow>
                    <boxGeometry args={[leafW, leafH, 0.05]} />
                    <meshStandardMaterial
                      color={opening.panelColor}
                      roughness={0.44}
                      metalness={0.05}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                  {isMain && (
                    <>
                      {[-0.24, 0, 0.24].map((xRatio, idx) => (
                        <mesh
                          key={idx}
                          position={[leafW * xRatio, 0, out * 0.028]}
                          castShadow
                        >
                          <boxGeometry args={[0.035, leafH - 0.22, 0.014]} />
                          <meshStandardMaterial
                            color="#3b2618"
                            roughness={0.55}
                            clippingPlanes={clippingPlanes}
                          />
                        </mesh>
                      ))}
                      <mesh position={[leafW / 2 - 0.14, 0, out * 0.055]} castShadow>
                        <cylinderGeometry args={[0.013, 0.013, 0.82, 12]} />
                        <meshStandardMaterial
                          color="#d4af5a"
                          metalness={0.9}
                          roughness={0.2}
                          clippingPlanes={clippingPlanes}
                        />
                      </mesh>
                    </>
                  )}
                  {!isMain && (
                    <>
                      <mesh position={[0, 0.28, 0.027]}>
                        <boxGeometry args={[leafW * 0.68, leafH * 0.36, 0.008]} />
                        <meshStandardMaterial
                          color={opening.panelColor}
                          roughness={0.5}
                          clippingPlanes={clippingPlanes}
                        />
                      </mesh>
                      {[-1, 1].map((side) => (
                        <mesh
                          key={side}
                          position={[leafW / 2 - 0.1, -0.06, side * 0.048]}
                        >
                          <boxGeometry args={[0.11, 0.02, 0.024]} />
                          <meshStandardMaterial
                            color="#c4c9d1"
                            metalness={0.85}
                            roughness={0.22}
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
      ? Math.max(2, Math.round(w / 1.0))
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
      {/* Two-Piece Chamfered Stone Exterior Sill Ledge */}
      <mesh position={[0, -0.022, out * 0.02]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.14, 0.044, frameDepth + 0.14]} />
        <meshStandardMaterial
          color="#d4cec4"
          roughness={0.68}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      <mesh position={[0, -0.052, out * 0.03]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.08, 0.024, frameDepth + 0.08]} />
        <meshStandardMaterial
          color="#b8b1a6"
          roughness={0.75}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {/* Exterior Concrete / Stone Sun-Shading Eyebrow Hood (Chajja) */}
      {wall.isExternal && opening.variant !== "ventilator" && (
        <mesh position={[0, h + 0.04, out * (t / 2 + 0.1)]} castShadow receiveShadow>
          <boxGeometry args={[w + 0.24, 0.075, 0.24]} />
          <meshStandardMaterial
            color="#353942"
            roughness={0.55}
            metalness={0.25}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      )}

      {/* Outer Anodized Aluminum Window Frame */}
      <mesh position={[0, h - frameThick / 2, 0]} castShadow>
        <boxGeometry args={[w, frameThick, frameDepth]} />
        <meshStandardMaterial
          color={frameColor}
          metalness={0.65}
          roughness={0.28}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      <mesh position={[0, frameThick / 2, 0]} castShadow>
        <boxGeometry args={[w, frameThick, frameDepth]} />
        <meshStandardMaterial
          color={frameColor}
          metalness={0.65}
          roughness={0.28}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      <mesh position={[-w / 2 + frameThick / 2, h / 2, 0]} castShadow>
        <boxGeometry args={[frameThick, h, frameDepth]} />
        <meshStandardMaterial
          color={frameColor}
          metalness={0.65}
          roughness={0.28}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      <mesh position={[w / 2 - frameThick / 2, h / 2, 0]} castShadow>
        <boxGeometry args={[frameThick, h, frameDepth]} />
        <meshStandardMaterial
          color={frameColor}
          metalness={0.65}
          roughness={0.28}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {/* Vertical Mullions */}
      {Array.from({ length: panes - 1 }).map((_, idx) => {
        const mx = -w / 2 + ((idx + 1) * w) / panes;
        return (
          <mesh key={idx} position={[mx, h / 2, 0]} castShadow>
            <boxGeometry args={[0.04, h - frameThick, frameDepth * 0.78]} />
            <meshStandardMaterial
              color={frameColor}
              metalness={0.65}
              roughness={0.28}
              clippingPlanes={clippingPlanes}
            />
          </mesh>
        );
      })}

      {/* Horizontal Transom Bar */}
      {h > 1.35 && (
        <mesh position={[0, h * 0.74, 0]}>
          <boxGeometry args={[w - frameThick, 0.032, frameDepth * 0.72]} />
          <meshStandardMaterial
            color={frameColor}
            metalness={0.65}
            roughness={0.28}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      )}

      {/* Double-Glazed Reflective Architectural Glass Pane */}
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w - frameThick * 1.4, h - frameThick * 1.4, 0.018]} />
        <meshPhysicalMaterial
          color="#1c2e3d"
          transparent
          opacity={0.44 + glow * 0.3}
          roughness={0.04}
          metalness={0.18}
          reflectivity={1}
          clearcoat={1}
          clearcoatRoughness={0.04}
          envMapIntensity={2.2 - glow * 1.4}
          emissive="#ffb35c"
          emissiveIntensity={glow * 1.5}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {/* Pleated Multi-Fold Interior Architectural Drapery Curtains */}
      {wall.isExternal && w >= 1.5 && opening.variant !== "ventilator" && (
        <group position={[0, h / 2 + 0.08, -out * (t / 2 + 0.075)]}>
          {/* Curtain Rod + Finials */}
          <mesh rotation={[0, 0, Math.PI / 2]} position={[0, h / 2 + 0.08, 0]}>
            <cylinderGeometry args={[0.012, 0.012, w + 0.42, 10]} />
            <meshStandardMaterial
              color="#2c2e34"
              metalness={0.8}
              roughness={0.28}
              clippingPlanes={clippingPlanes}
            />
          </mesh>
          {/* Left & Right 4-Fold Pleated Drapes */}
          {[-1, 1].map((side) => (
            <group key={side} position={[side * (w / 2 + 0.02), -0.18, 0]}>
              {[-0.09, -0.03, 0.03, 0.09].map((foldX, fIdx) => (
                <mesh key={fIdx} position={[foldX, 0, (fIdx % 2) * 0.015]} castShadow>
                  <cylinderGeometry args={[0.038, 0.044, h + 0.44, 10]} />
                  <meshStandardMaterial
                    color="#e4ddd0"
                    roughness={0.92}
                    clippingPlanes={clippingPlanes}
                  />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      )}
    </group>
  );
};
