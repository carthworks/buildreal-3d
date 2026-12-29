"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import {
  BalconyElement,
  BeamElement,
  Bounds2D,
  ColumnElement,
  ExteriorConfig,
  RoomElement,
  StaircaseElement,
} from "@/types/building";
import { getArchitecturalTexture } from "@/lib/materialManager";

/**
 * Floor Slab & Room Flooring Generator
 */
export const RoomFloorMesh: React.FC<{
  room: RoomElement;
  wallHeight: number;
  isSelected: boolean;
  interiorLightsOn: boolean;
  onSelect: () => void;
  clippingPlanes?: THREE.Plane[];
}> = ({
  room,
  wallHeight,
  isSelected,
  interiorLightsOn,
  onSelect,
  clippingPlanes = [],
}) => {
  const w = room.bounds.maxX - room.bounds.minX;
  const d = room.bounds.maxZ - room.bounds.minZ;
  const cx = (room.bounds.minX + room.bounds.maxX) / 2;
  const cz = (room.bounds.minZ + room.bounds.maxZ) / 2;

  const tex = useMemo(
    () =>
      getArchitecturalTexture(
        room.floorMaterial,
        Math.max(1, Math.round(w / 1.4)),
        Math.max(1, Math.round(d / 1.4))
      ),
    [room.floorMaterial, w, d]
  );

  if (w < 0.2 || d < 0.2) return null;

  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Finished Room Flooring */}
      <mesh position={[cx, 0.012, cz]} receiveShadow>
        <boxGeometry args={[w, 0.024, d]} />
        <meshStandardMaterial
          color={isSelected ? "#fbbf24" : room.floorColor}
          map={tex.map}
          bumpMap={tex.bumpMap}
          bumpScale={tex.bumpScale}
          roughnessMap={tex.roughnessMap}
          roughness={tex.roughness}
          metalness={tex.metalness}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {/* Architectural False Ceiling & Cove LED Strip */}
      {room.hasFalseCeiling && w > 1.8 && d > 1.8 && (
        <group position={[cx, wallHeight - 0.06, cz]}>
          {/* Perimeter dropped soffit rim */}
          <mesh position={[0, 0, -d / 2 + 0.16]}>
            <boxGeometry args={[w - 0.1, 0.1, 0.32]} />
            <meshStandardMaterial color="#f5f3ef" roughness={0.85} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh position={[0, 0, d / 2 - 0.16]}>
            <boxGeometry args={[w - 0.1, 0.1, 0.32]} />
            <meshStandardMaterial color="#f5f3ef" roughness={0.85} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh position={[-w / 2 + 0.16, 0, 0]}>
            <boxGeometry args={[0.32, 0.1, d - 0.64]} />
            <meshStandardMaterial color="#f5f3ef" roughness={0.85} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh position={[w / 2 - 0.16, 0, 0]}>
            <boxGeometry args={[0.32, 0.1, d - 0.64]} />
            <meshStandardMaterial color="#f5f3ef" roughness={0.85} clippingPlanes={clippingPlanes} />
          </mesh>
          {/* Warm LED cove glow */}
          {interiorLightsOn && room.hasCeilingLight && (
            <mesh position={[0, -0.02, 0]}>
              <boxGeometry args={[w - 0.72, 0.012, d - 0.72]} />
              <meshStandardMaterial
                color="#fff6e0"
                emissive="#ffe2a8"
                emissiveIntensity={0.45}
                roughness={0.4}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          )}
        </group>
      )}

    </group>
  );
};

/**
 * Structural Floor Slab under each level
 */
export const StructuralSlabMesh: React.FC<{
  bounds: Bounds2D;
  thickness: number;
  color?: string;
  yOffset?: number;
  clippingPlanes?: THREE.Plane[];
}> = ({
  bounds,
  thickness,
  color = "#d6d1c8",
  yOffset = 0,
  clippingPlanes = [],
}) => {
  const w = bounds.maxX - bounds.minX + 0.35;
  const d = bounds.maxZ - bounds.minZ + 0.35;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;
  const tex = useMemo(() => getArchitecturalTexture("concrete", 4, 4), []);

  return (
    <mesh position={[cx, yOffset - thickness / 2, cz]} castShadow receiveShadow>
      <boxGeometry args={[w, thickness, d]} />
      <meshStandardMaterial
        color={color}
        map={tex.map}
        roughnessMap={tex.roughnessMap}
        roughness={0.82}
        clippingPlanes={clippingPlanes}
      />
    </mesh>
  );
};

/**
 * Structural Columns & Beams
 */
export const ColumnMesh: React.FC<{
  column: ColumnElement;
  exteriorLightsOn?: boolean;
  clippingPlanes?: THREE.Plane[];
}> = ({ column, exteriorLightsOn = false, clippingPlanes = [] }) => {
  const tex = useMemo(() => getArchitecturalTexture("stone", 1, 3), []);
  return (
    <group position={[column.position[0], column.height / 2, column.position[1]]}>
      {column.shape === "round" ? (
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[column.width / 2, column.width / 2, column.height, 20]} />
          <meshStandardMaterial
            color={column.color}
            map={tex.map}
            bumpMap={tex.bumpMap}
            bumpScale={0.04}
            roughnessMap={tex.roughnessMap}
            roughness={0.82}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      ) : (
        <mesh castShadow receiveShadow>
          <boxGeometry args={[column.width, column.height, column.depth]} />
          <meshStandardMaterial
            color={column.color}
            map={tex.map}
            bumpMap={tex.bumpMap}
            bumpScale={0.055}
            roughnessMap={tex.roughnessMap}
            roughness={0.82}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      )}
      {/* Chamfered Base Plinth Collar */}
      <mesh position={[0, -column.height / 2 + 0.09, 0]} receiveShadow>
        <boxGeometry args={[column.width + 0.1, 0.18, column.depth + 0.1]} />
        <meshStandardMaterial color="#3c3a37" roughness={0.76} clippingPlanes={clippingPlanes} />
      </mesh>
      {/* Top Capital Collar */}
      <mesh position={[0, column.height / 2 - 0.07, 0]} castShadow>
        <boxGeometry args={[column.width + 0.08, 0.14, column.depth + 0.08]} />
        <meshStandardMaterial color="#353840" roughness={0.65} clippingPlanes={clippingPlanes} />
      </mesh>
      {/* Subtle Column Front Warm Sconce */}
      <group position={[0, 0.25, column.depth / 2 + 0.035]}>
        <mesh>
          <boxGeometry args={[0.08, 0.2, 0.06]} />
          <meshStandardMaterial color="#1f2329" metalness={0.75} roughness={0.32} clippingPlanes={clippingPlanes} />
        </mesh>
        <mesh position={[0, -0.105, 0]}>
          <boxGeometry args={[0.065, 0.015, 0.045]} />
          <meshStandardMaterial
            color="#fff6df"
            emissive="#ffca72"
            emissiveIntensity={exteriorLightsOn ? 2.4 : 0.15}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      </group>
    </group>
  );
};

export const BeamMesh: React.FC<{
  beam: BeamElement;
  wallHeight: number;
  clippingPlanes?: THREE.Plane[];
}> = ({ beam, wallHeight, clippingPlanes = [] }) => {
  const dx = beam.end[0] - beam.start[0];
  const dz = beam.end[1] - beam.start[1];
  const len = Math.hypot(dx, dz);
  const angle = -Math.atan2(dz, dx);
  const mx = (beam.start[0] + beam.end[0]) / 2;
  const mz = (beam.start[1] + beam.end[1]) / 2;
  if (len < 0.1) return null;

  return (
    <mesh
      position={[mx, wallHeight - beam.depth / 2, mz]}
      rotation={[0, angle, 0]}
      castShadow
      receiveShadow
    >
      <boxGeometry args={[len, beam.depth, beam.width]} />
      <meshStandardMaterial
        color={beam.color}
        roughness={0.78}
        clippingPlanes={clippingPlanes}
      />
    </mesh>
  );
};

/**
 * Architectural Staircase Generator (Straight, L-Shaped, U-Shaped)
 */
export const StaircaseMesh: React.FC<{
  stair: StaircaseElement;
  floorHeight: number;
  isSelected: boolean;
  onSelect: () => void;
  clippingPlanes?: THREE.Plane[];
}> = ({ stair, floorHeight, isSelected, onSelect, clippingPlanes = [] }) => {
  const steps = Math.max(8, stair.steps);
  const stepRise = floorHeight / steps;
  const woodTex = useMemo(() => getArchitecturalTexture("wood_plank", 1, 1), []);
  const treadColor = isSelected ? "#f59e0b" : stair.materialColor;

  if (stair.style === "u_shaped") {
    const gap = 0.15;
    const firstHalf = Math.floor(steps / 2);
    const secondHalf = steps - firstHalf;
    const flightLen = Math.max(0.6, stair.runLength - stair.width);
    const treadDepth = flightLen / Math.max(1, firstHalf);
    const landingY = firstHalf * stepRise;
    const landingZ = -(flightLen + stair.width / 2);
    const landingW = stair.width * 2 + gap;
    const landingCx = (stair.width + gap) / 2;
    const returnX = stair.width + gap;

    return (
      <group
        position={[stair.position[0], 0, stair.position[1]]}
        rotation={[0, stair.rotation, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        {/* Lower flight (-Z) */}
        {Array.from({ length: firstHalf }).map((_, i) => (
          <group key={`ua_${i}`} position={[0, (i + 0.5) * stepRise, -(i + 0.5) * treadDepth]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[stair.width, 0.055, treadDepth + 0.03]} />
              <meshStandardMaterial color={treadColor} map={woodTex.map} roughness={0.48} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0, -stepRise * 0.5, 0]}>
              <boxGeometry args={[0.16, stepRise, treadDepth]} />
              <meshStandardMaterial color="#272a30" metalness={0.6} roughness={0.4} clippingPlanes={clippingPlanes} />
            </mesh>
            {stair.railing && i % 2 === 0 && (
              <mesh position={[stair.width / 2 - 0.04, 0.48, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 0.92, 8]} />
                <meshStandardMaterial color="#272a30" metalness={0.7} roughness={0.3} clippingPlanes={clippingPlanes} />
              </mesh>
            )}
          </group>
        ))}

        {/* Full double-width mid-landing */}
        <mesh position={[landingCx, landingY, landingZ]} castShadow receiveShadow>
          <boxGeometry args={[landingW, 0.08, stair.width]} />
          <meshStandardMaterial color={treadColor} map={woodTex.map} roughness={0.48} clippingPlanes={clippingPlanes} />
        </mesh>

        {/* Return flight (+Z) */}
        {Array.from({ length: secondHalf }).map((_, i) => (
          <group
            key={`ub_${i}`}
            position={[
              returnX,
              landingY + (i + 0.5) * stepRise,
              -(flightLen - (i + 0.5) * treadDepth),
            ]}
          >
            <mesh castShadow receiveShadow>
              <boxGeometry args={[stair.width, 0.055, treadDepth + 0.03]} />
              <meshStandardMaterial color={treadColor} map={woodTex.map} roughness={0.48} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0, -stepRise * 0.5, 0]}>
              <boxGeometry args={[0.16, stepRise, treadDepth]} />
              <meshStandardMaterial color="#272a30" metalness={0.6} roughness={0.4} clippingPlanes={clippingPlanes} />
            </mesh>
            {stair.railing && i % 2 === 0 && (
              <mesh position={[-stair.width / 2 + 0.04, 0.48, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 0.92, 8]} />
                <meshStandardMaterial color="#272a30" metalness={0.7} roughness={0.3} clippingPlanes={clippingPlanes} />
              </mesh>
            )}
          </group>
        ))}
      </group>
    );
  }

  if (stair.style === "l_shaped") {
    const firstHalf = Math.floor(steps / 2);
    const secondHalf = steps - firstHalf;
    const treadDepth = (stair.runLength - stair.width) / Math.max(1, firstHalf);
    const landingY = firstHalf * stepRise;
    const landingZ = -(firstHalf * treadDepth + stair.width / 2);

    return (
      <group
        position={[stair.position[0], 0, stair.position[1]]}
        rotation={[0, stair.rotation, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        {/* Lower flight */}
        {Array.from({ length: firstHalf }).map((_, i) => (
          <group key={`a_${i}`} position={[0, (i + 0.5) * stepRise, -(i + 0.5) * treadDepth]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[stair.width, 0.055, treadDepth + 0.03]} />
              <meshStandardMaterial
                color={treadColor}
                map={woodTex.map}
                roughness={0.48}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
            {/* Central steel spine stringer */}
            <mesh position={[0, -stepRise * 0.5, 0]}>
              <boxGeometry args={[0.16, stepRise, treadDepth]} />
              <meshStandardMaterial color="#272a30" metalness={0.6} roughness={0.4} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Handrail baluster */}
            {stair.railing && i % 2 === 0 && (
              <mesh position={[stair.width / 2 - 0.04, 0.48, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 0.92, 8]} />
                <meshStandardMaterial color="#272a30" metalness={0.7} roughness={0.3} clippingPlanes={clippingPlanes} />
              </mesh>
            )}
          </group>
        ))}

        {/* Mid-landing */}
        <mesh position={[0, landingY, landingZ]} castShadow receiveShadow>
          <boxGeometry args={[stair.width, 0.08, stair.width]} />
          <meshStandardMaterial
            color={treadColor}
            map={woodTex.map}
            roughness={0.48}
            clippingPlanes={clippingPlanes}
          />
        </mesh>

        {/* Upper flight turning +X */}
        {Array.from({ length: secondHalf }).map((_, i) => (
          <group
            key={`b_${i}`}
            position={[
              stair.width / 2 + (i + 0.5) * treadDepth,
              landingY + (i + 0.5) * stepRise,
              landingZ,
            ]}
          >
            <mesh castShadow receiveShadow>
              <boxGeometry args={[treadDepth + 0.03, 0.055, stair.width]} />
              <meshStandardMaterial
                color={treadColor}
                map={woodTex.map}
                roughness={0.48}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
            <mesh position={[0, -stepRise * 0.5, 0]}>
              <boxGeometry args={[treadDepth, stepRise, 0.16]} />
              <meshStandardMaterial color="#272a30" metalness={0.6} roughness={0.4} clippingPlanes={clippingPlanes} />
            </mesh>
            {stair.railing && i % 2 === 0 && (
              <mesh position={[0, 0.48, stair.width / 2 - 0.04]}>
                <cylinderGeometry args={[0.012, 0.012, 0.92, 8]} />
                <meshStandardMaterial color="#272a30" metalness={0.7} roughness={0.3} clippingPlanes={clippingPlanes} />
              </mesh>
            )}
          </group>
        ))}
      </group>
    );
  }

  // Straight staircase default
  const treadDepth = stair.runLength / steps;
  return (
    <group
      position={[stair.position[0], 0, stair.position[1]]}
      rotation={[0, stair.rotation, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {Array.from({ length: steps }).map((_, i) => (
        <group key={i} position={[0, (i + 0.5) * stepRise, -(i + 0.5) * treadDepth]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[stair.width, 0.055, treadDepth + 0.03]} />
            <meshStandardMaterial
              color={treadColor}
              map={woodTex.map}
              roughness={0.48}
              clippingPlanes={clippingPlanes}
            />
          </mesh>
          <mesh position={[0, -stepRise / 2, 0]}>
            <boxGeometry args={[0.16, stepRise, treadDepth]} />
            <meshStandardMaterial color="#272a30" metalness={0.6} roughness={0.4} clippingPlanes={clippingPlanes} />
          </mesh>
          {stair.railing && i % 2 === 0 && (
            <mesh position={[stair.width / 2 - 0.04, 0.48, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.92, 8]} />
              <meshStandardMaterial color="#272a30" metalness={0.7} roughness={0.3} clippingPlanes={clippingPlanes} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
};

/**
 * Balcony / Terrace Deck with Tempered Glass or Architectural Metal Railing
 */
export const BalconyMesh: React.FC<{
  balcony: BalconyElement;
  exterior: ExteriorConfig;
  exteriorLightsOn?: boolean;
  clippingPlanes?: THREE.Plane[];
}> = ({ balcony, exterior, exteriorLightsOn = false, clippingPlanes = [] }) => {
  const { minX, maxX, minZ, maxZ } = balcony.bounds;
  const w = maxX - minX;
  const d = maxZ - minZ;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const railH = 1.02;
  const style = exterior.railingStyle ?? balcony.railingStyle;
  const floorTex = useMemo(
    () => getArchitecturalTexture(balcony.floorMaterial, Math.max(1, Math.round(w / 1.5)), Math.max(1, Math.round(d / 1.5))),
    [balcony.floorMaterial, w, d]
  );

  const renderRailEdge = (
    key: string,
    pos: [number, number, number],
    len: number,
    rotY: number
  ) => {
    const postCount = Math.max(2, Math.ceil(len / 1.35) + 1);
    return (
      <group key={key} position={pos} rotation={[0, rotY, 0]}>
        {/* Top Handrail */}
        <mesh position={[0, railH, 0]} castShadow>
          <boxGeometry args={[len, 0.045, 0.06]} />
          <meshStandardMaterial
            color={style === "wood_metal" ? "#7a5233" : "#272a30"}
            metalness={style === "wood_metal" ? 0.1 : 0.72}
            roughness={style === "wood_metal" ? 0.45 : 0.32}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
        {/* Bottom Shoe Rail */}
        <mesh position={[0, 0.04, 0]}>
          <boxGeometry args={[len, 0.05, 0.05]} />
          <meshStandardMaterial color="#272a30" metalness={0.7} roughness={0.35} clippingPlanes={clippingPlanes} />
        </mesh>
        {/* Posts + Brushed Stainless Glass Spigot Clamps */}
        {Array.from({ length: postCount }).map((_, i) => {
          const px = -len / 2 + (i * len) / (postCount - 1);
          return (
            <group key={i} position={[px, 0, 0]}>
              <mesh position={[0, railH / 2, 0]} castShadow>
                <boxGeometry args={[0.042, railH, 0.042]} />
                <meshStandardMaterial color="#272a30" metalness={0.75} roughness={0.3} clippingPlanes={clippingPlanes} />
              </mesh>
              {style === "glass" && (
                <>
                  <mesh position={[0, 0.14, 0]}>
                    <boxGeometry args={[0.075, 0.075, 0.06]} />
                    <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} clippingPlanes={clippingPlanes} />
                  </mesh>
                  <mesh position={[0, 0.86, 0]}>
                    <boxGeometry args={[0.075, 0.055, 0.06]} />
                    <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} clippingPlanes={clippingPlanes} />
                  </mesh>
                </>
              )}
            </group>
          );
        })}
        {/* Tempered Architectural Glass or Horizontal Metal Bars */}
        {style === "glass" ? (
          <mesh position={[0, railH / 2, 0]}>
            <boxGeometry args={[len - 0.06, railH - 0.12, 0.016]} />
            <meshPhysicalMaterial
              color="#1f3547"
              transparent
              opacity={0.38}
              roughness={0.04}
              metalness={0.18}
              reflectivity={1}
              clearcoat={1}
              envMapIntensity={2.0}
              clippingPlanes={clippingPlanes}
            />
          </mesh>
        ) : (
          [0.24, 0.44, 0.64, 0.84].map((barY) => (
            <mesh key={barY} position={[0, barY, 0]}>
              <boxGeometry args={[len - 0.04, 0.018, 0.018]} />
              <meshStandardMaterial color="#343840" metalness={0.78} roughness={0.32} clippingPlanes={clippingPlanes} />
            </mesh>
          ))
        )}
      </group>
    );
  };

  return (
    <group>
      {/* Cantilevered Balcony Slab */}
      <mesh position={[cx, -0.07, cz]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.16, d]} />
        <meshStandardMaterial
          color="#d2ccc2"
          map={floorTex.map}
          roughnessMap={floorTex.roughnessMap}
          roughness={floorTex.roughness}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      {/* Dark Architectural Concrete Drip Fascia Trim */}
      <mesh position={[cx, -0.09, maxZ + 0.01]}>
        <boxGeometry args={[w + 0.04, 0.19, 0.035]} />
        <meshStandardMaterial color={exterior.trimColor} roughness={0.52} metalness={0.2} clippingPlanes={clippingPlanes} />
      </mesh>
      {/* Subtle Under-Deck Linear LED Strip */}
      <mesh position={[cx, -0.165, maxZ - 0.08]}>
        <boxGeometry args={[Math.max(0.5, w - 0.4), 0.015, 0.03]} />
        <meshStandardMaterial
          color="#fff6df"
          emissive="#ffcf75"
          emissiveIntensity={exteriorLightsOn ? 2.2 : 0.08}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {balcony.openSides.includes("south") &&
        renderRailEdge("s", [cx, 0, maxZ - 0.04], w, 0)}
      {balcony.openSides.includes("north") &&
        renderRailEdge("n", [cx, 0, minZ + 0.04], w, 0)}
      {balcony.openSides.includes("west") &&
        renderRailEdge("w", [minX + 0.04, 0, cz], d, Math.PI / 2)}
      {balcony.openSides.includes("east") &&
        renderRailEdge("e", [maxX - 0.04, 0, cz], d, Math.PI / 2)}
    </group>
  );
};

/**
 * Architectural Roof Generator (Modern Overhang, Flat Parapet, or Pitched Clay/Slate Tile Roof)
 */
export const RoofMesh: React.FC<{
  bounds: Bounds2D;
  yBase: number;
  exterior: ExteriorConfig;
  exteriorLightsOn: boolean;
  clippingPlanes?: THREE.Plane[];
}> = ({ bounds, yBase, exterior, exteriorLightsOn, clippingPlanes = [] }) => {
  const w = bounds.maxX - bounds.minX;
  const d = bounds.maxZ - bounds.minZ;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;

  const tileTex = useMemo(
    () =>
      getArchitecturalTexture(
        "roof_tiles",
        Math.max(2, Math.round(w / 1.8)),
        Math.max(2, Math.round(d / 1.8))
      ),
    [w, d]
  );
  const woodTex = useMemo(() => getArchitecturalTexture("wood", 4, 4), []);

  if (exterior.roofStyle === "pitched_tile") {
    const overhang = 0.65;
    const rw = w + overhang * 2;
    const rd = d + overhang * 2;
    const ridgeH = Math.min(3.2, Math.max(1.7, rd * 0.24));
    const slopeLen = Math.hypot(rd / 2, ridgeH);
    const slopeAngle = Math.atan2(ridgeH, rd / 2);

    return (
      <group position={[cx, yBase, cz]}>
        {/* Eaves Ceiling Base */}
        <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
          <boxGeometry args={[rw, 0.16, rd]} />
          <meshStandardMaterial color={exterior.trimColor} roughness={0.65} clippingPlanes={clippingPlanes} />
        </mesh>

        {/* Front & Back Sloped Tile Roof Planes */}
        <mesh
          position={[0, ridgeH / 2 + 0.14, rd / 4]}
          rotation={[slopeAngle, 0, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[rw + 0.1, 0.14, slopeLen + 0.15]} />
          <meshStandardMaterial
            color={exterior.roofColor}
            map={tileTex.map}
            bumpMap={tileTex.bumpMap}
            bumpScale={tileTex.bumpScale}
            roughness={0.72}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
        <mesh
          position={[0, ridgeH / 2 + 0.14, -rd / 4]}
          rotation={[-slopeAngle, 0, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[rw + 0.1, 0.14, slopeLen + 0.15]} />
          <meshStandardMaterial
            color={exterior.roofColor}
            map={tileTex.map}
            bumpMap={tileTex.bumpMap}
            bumpScale={tileTex.bumpScale}
            roughness={0.72}
            clippingPlanes={clippingPlanes}
          />
        </mesh>

        {/* Ridge Cap */}
        <mesh position={[0, ridgeH + 0.18, 0]} castShadow>
          <boxGeometry args={[rw + 0.16, 0.18, 0.26]} />
          <meshStandardMaterial color={exterior.roofColor} roughness={0.65} clippingPlanes={clippingPlanes} />
        </mesh>

        {/* Gable End Triangular Walls */}
        {[-1, 1].map((side) => {
          const shape = new THREE.Shape();
          shape.moveTo(-rd / 2 + 0.15, 0);
          shape.lineTo(rd / 2 - 0.15, 0);
          shape.lineTo(0, ridgeH);
          shape.closePath();
          return (
            <mesh
              key={side}
              position={[side * (w / 2), 0.12, 0]}
              rotation={[0, Math.PI / 2, 0]}
              castShadow
              receiveShadow
            >
              <extrudeGeometry args={[shape, { depth: 0.18, bevelEnabled: false }]} />
              <meshStandardMaterial color={exterior.wallColor} roughness={0.85} clippingPlanes={clippingPlanes} />
            </mesh>
          );
        })}
      </group>
    );
  }

  // Modern Overhang or Flat Parapet Contemporary Roof
  const overhang = exterior.roofStyle === "modern_overhang" ? 0.72 : 0.22;
  const rw = w + overhang * 2;
  const rd = d + overhang * 2;
  const parapetH = exterior.roofStyle === "flat_parapet" ? 0.78 : 0.42;

  return (
    <group position={[cx, yBase, cz]}>
      {/* Main Roof Structural Slab */}
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <boxGeometry args={[rw, 0.24, rd]} />
        <meshStandardMaterial color={exterior.roofColor} roughness={0.78} clippingPlanes={clippingPlanes} />
      </mesh>

      {/* Warm Timber Soffit Cladding Underneath Overhang */}
      {exterior.roofStyle === "modern_overhang" && (
        <mesh position={[0, -0.005, 0]} receiveShadow>
          <boxGeometry args={[rw - 0.08, 0.02, rd - 0.08]} />
          <meshStandardMaterial
            color="#9e744e"
            map={woodTex.map}
            roughness={0.55}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      )}

      {/* Perimeter Architectural Parapet Walls + Coping Trim */}
      <mesh position={[0, 0.24 + parapetH / 2, rd / 2 - 0.1]} castShadow receiveShadow>
        <boxGeometry args={[rw, parapetH, 0.2]} />
        <meshStandardMaterial color={exterior.wallColor} roughness={0.82} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh position={[0, 0.24 + parapetH / 2, -rd / 2 + 0.1]} castShadow receiveShadow>
        <boxGeometry args={[rw, parapetH, 0.2]} />
        <meshStandardMaterial color={exterior.wallColor} roughness={0.82} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh position={[-rw / 2 + 0.1, 0.24 + parapetH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.2, parapetH, rd - 0.4]} />
        <meshStandardMaterial color={exterior.wallColor} roughness={0.82} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh position={[rw / 2 - 0.1, 0.24 + parapetH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.2, parapetH, rd - 0.4]} />
        <meshStandardMaterial color={exterior.wallColor} roughness={0.82} clippingPlanes={clippingPlanes} />
      </mesh>

      {/* Dark Metal Coping Cap on all 4 parapet sides */}
      <mesh position={[0, 0.24 + parapetH + 0.03, rd / 2 - 0.1]}>
        <boxGeometry args={[rw + 0.08, 0.065, 0.26]} />
        <meshStandardMaterial color={exterior.trimColor} metalness={0.55} roughness={0.35} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh position={[0, 0.24 + parapetH + 0.03, -rd / 2 + 0.1]}>
        <boxGeometry args={[rw + 0.08, 0.065, 0.26]} />
        <meshStandardMaterial color={exterior.trimColor} metalness={0.55} roughness={0.35} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh position={[-rw / 2 + 0.1, 0.24 + parapetH + 0.03, 0]}>
        <boxGeometry args={[0.26, 0.065, rd - 0.36]} />
        <meshStandardMaterial color={exterior.trimColor} metalness={0.55} roughness={0.35} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh position={[rw / 2 - 0.1, 0.24 + parapetH + 0.03, 0]}>
        <boxGeometry args={[0.26, 0.065, rd - 0.36]} />
        <meshStandardMaterial color={exterior.trimColor} metalness={0.55} roughness={0.35} clippingPlanes={clippingPlanes} />
      </mesh>

      {/* Architectural Rooftop Glass Skylight Curb */}
      {rw >= 5.0 && rd >= 4.5 && (
        <group position={[0, 0.25, -rd * 0.1]}>
          <mesh position={[0, 0.11, 0]} castShadow>
            <boxGeometry args={[2.2, 0.22, 1.55]} />
            <meshStandardMaterial color="#272a32" metalness={0.65} roughness={0.32} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh position={[0, 0.23, 0]}>
            <boxGeometry args={[2.04, 0.04, 1.38]} />
            <meshPhysicalMaterial
              color="#1b2d3b"
              transparent
              opacity={0.52}
              roughness={0.04}
              metalness={0.22}
              reflectivity={1}
              clearcoat={1}
              envMapIntensity={2.2}
              clippingPlanes={clippingPlanes}
            />
          </mesh>
          {/* Skylight center mullion */}
          <mesh position={[0, 0.24, 0]}>
            <boxGeometry args={[0.05, 0.05, 1.4]} />
            <meshStandardMaterial color="#272a32" metalness={0.7} roughness={0.3} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
      )}

      {/* Modern Slatted Cedar Rooftop Pergola Feature */}
      {rw >= 7.0 && rd >= 6.0 && (
        <group position={[-rw * 0.24, 0.24, rd * 0.18]}>
          {/* 4 Corner Steel Pergola Posts */}
          {[
            [-1.7, -1.1],
            [1.7, -1.1],
            [-1.7, 1.1],
            [1.7, 1.1],
          ].map(([px, pz], i) => (
            <mesh key={i} position={[px, 0.52, pz]} castShadow>
              <boxGeometry args={[0.1, 1.04, 0.1]} />
              <meshStandardMaterial color="#252830" metalness={0.68} roughness={0.32} clippingPlanes={clippingPlanes} />
            </mesh>
          ))}
          {/* Outer Perimeter Steel Beams */}
          {[-1.1, 1.1].map((pz, i) => (
            <mesh key={`b_${i}`} position={[0, 1.04, pz]} castShadow>
              <boxGeometry args={[3.56, 0.12, 0.1]} />
              <meshStandardMaterial color="#252830" metalness={0.68} roughness={0.32} clippingPlanes={clippingPlanes} />
            </mesh>
          ))}
          {/* Cedar Louver Slats */}
          {Array.from({ length: 11 }).map((_, idx) => (
            <mesh key={idx} position={[-1.5 + idx * 0.3, 1.08, 0]} castShadow>
              <boxGeometry args={[0.06, 0.14, 2.32]} />
              <meshStandardMaterial color="#8f623e" map={woodTex.map} roughness={0.55} clippingPlanes={clippingPlanes} />
            </mesh>
          ))}
        </group>
      )}

      {/* Exterior Soffit Recessed Downlights along front & side eaves */}
      {exterior.roofStyle === "modern_overhang" && (
        <>
          {[-0.36, -0.14, 0.14, 0.36].map((frac, idx) => (
            <mesh key={`f_${idx}`} position={[rw * frac, -0.02, rd / 2 - 0.32]}>
              <cylinderGeometry args={[0.065, 0.065, 0.02, 12]} />
              <meshStandardMaterial
                color="#fff6df"
                emissive="#ffcf75"
                emissiveIntensity={exteriorLightsOn ? 2.6 : 0.15}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          ))}
          {[-0.25, 0.25].map((frac, idx) => (
            <React.Fragment key={`s_${idx}`}>
              <mesh position={[-rw / 2 + 0.32, -0.02, rd * frac]}>
                <cylinderGeometry args={[0.06, 0.06, 0.02, 12]} />
                <meshStandardMaterial
                  color="#fff6df"
                  emissive="#ffcf75"
                  emissiveIntensity={exteriorLightsOn ? 2.4 : 0.15}
                  clippingPlanes={clippingPlanes}
                />
              </mesh>
              <mesh position={[rw / 2 - 0.32, -0.02, rd * frac]}>
                <cylinderGeometry args={[0.06, 0.06, 0.02, 12]} />
                <meshStandardMaterial
                  color="#fff6df"
                  emissive="#ffcf75"
                  emissiveIntensity={exteriorLightsOn ? 2.4 : 0.15}
                  clippingPlanes={clippingPlanes}
                />
              </mesh>
            </React.Fragment>
          ))}
        </>
      )}
    </group>
  );
};
