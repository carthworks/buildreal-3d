"use client";

import React, { useMemo } from "react";
import { Bounds2D, FloorData, LandscapingConfig, SiteConfig } from "@/types/building";
import { getArchitecturalTexture } from "@/lib/materialManager";
import { RealSiteContext } from "@/components/three/RealSiteContext";

interface EnvironmentManagerProps {
  buildingBounds: Bounds2D;
  groundFloor: FloorData;
  landscaping: LandscapingConfig;
  exteriorLightsOn: boolean;
  site?: SiteConfig;
}

const CANOPY_PALETTE = [
  "#5a7a30",
  "#6e8c3b",
  "#426124",
  "#7b9645",
  "#34501d",
];

const TREE_CLUSTERS: [number, number, number, number, number][] = [
  [0, 3.05, 0, 0.88, 0],
  [0.62, 2.8, 0.36, 0.72, 1],
  [-0.58, 2.86, 0.42, 0.76, 2],
  [0.45, 2.74, -0.52, 0.74, 3],
  [-0.52, 2.9, -0.45, 0.7, 4],
  [0.12, 3.65, 0.14, 0.78, 1],
  [-0.36, 3.5, -0.22, 0.66, 0],
  [0.44, 3.45, -0.18, 0.64, 3],
  [0.95, 2.48, 0.08, 0.58, 4],
  [-0.92, 2.55, -0.06, 0.62, 1],
  [0.05, 2.5, 0.88, 0.6, 2],
  [-0.12, 2.58, -0.86, 0.58, 0],
  [0.68, 3.15, 0.56, 0.52, 3],
  [-0.64, 3.2, 0.52, 0.54, 4],
  [0.52, 3.25, -0.58, 0.5, 1],
  [-0.56, 3.15, -0.52, 0.52, 2],
  [-0.1, 4.02, -0.05, 0.56, 3],
  [0.24, 3.85, 0.34, 0.48, 0],
  [-0.28, 3.82, 0.28, 0.48, 4],
];

const RealisticCanopyTree: React.FC<{
  position: [number, number, number];
  scale?: number;
  variant?: number;
}> = ({ position, scale = 1, variant = 0 }) => {
  const barkTex = useMemo(() => getArchitecturalTexture("wood", 1, 3), []);

  return (
    <group position={position} scale={scale} rotation={[0, variant * 1.15, 0]}>
      {/* Tapered Bark Trunk with Root Flare */}
      <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.11, 0.24, 2.35, 12]} />
        <meshStandardMaterial
          color="#5c4738"
          map={barkTex.map}
          bumpMap={barkTex.bumpMap}
          bumpScale={0.04}
          roughness={0.94}
        />
      </mesh>
      {/* Root buttresses */}
      <mesh position={[0, 0.14, 0]} receiveShadow>
        <cylinderGeometry args={[0.21, 0.34, 0.28, 10]} />
        <meshStandardMaterial color="#4e3c2f" roughness={0.95} />
      </mesh>

      {/* 4 Primary Angled Branches */}
      {[
        [0.42, 2.25, 0.22, 0.25, 0.62, 0.48],
        [-0.4, 2.3, -0.18, -0.22, -0.58, 0.44],
        [0.14, 2.35, -0.38, -0.52, 0.15, 0.42],
        [-0.18, 2.2, 0.38, 0.52, -0.14, 0.4],
      ].map(([bx, by, bz, rx, rz, rY], idx) => (
        <mesh
          key={idx}
          position={[bx, by, bz]}
          rotation={[rx, rY, rz]}
          castShadow
        >
          <cylinderGeometry args={[0.045, 0.08, 1.15, 8]} />
          <meshStandardMaterial color="#584334" roughness={0.92} />
        </mesh>
      ))}

      {/* Overlapping Soft Organic Foliage Clusters */}
      {TREE_CLUSTERS.map(([cx, cy, cz, rad, colorIdx], idx) => (
        <mesh key={idx} position={[cx, cy, cz]} castShadow receiveShadow>
          <icosahedronGeometry args={[rad, 2]} />
          <meshStandardMaterial
            color={CANOPY_PALETTE[(colorIdx + variant) % CANOPY_PALETTE.length]}
            roughness={0.88}
          />
        </mesh>
      ))}
    </group>
  );
};

const CypressTree: React.FC<{
  position: [number, number, number];
  scale?: number;
}> = ({ position, scale = 1 }) => (
  <group position={position} scale={scale}>
    <mesh position={[0, 0.55, 0]} castShadow>
      <cylinderGeometry args={[0.07, 0.11, 1.1, 8]} />
      <meshStandardMaterial color="#4f3c2d" roughness={0.94} />
    </mesh>
    {[
      [0, 1.3, 0, 0.44],
      [0, 1.85, 0, 0.4],
      [0, 2.4, 0, 0.34],
      [0, 2.92, 0, 0.27],
      [0, 3.38, 0, 0.19],
      [0, 3.74, 0, 0.12],
    ].map(([x, y, z, r], i) => (
      <mesh key={i} position={[x, y, z]} castShadow receiveShadow>
        <icosahedronGeometry args={[r, 2]} />
        <meshStandardMaterial
          color={i % 2 === 0 ? "#314f2d" : "#3a5c35"}
          roughness={0.88}
        />
      </mesh>
    ))}
  </group>
);

const GardenShrub: React.FC<{
  position: [number, number, number];
  hasFlowers?: boolean;
}> = ({ position, hasFlowers = false }) => (
  <group position={position}>
    <mesh position={[0, 0.26, 0]} castShadow receiveShadow>
      <icosahedronGeometry args={[0.34, 2]} />
      <meshStandardMaterial color="#3c5e35" roughness={0.88} />
    </mesh>
    <mesh position={[0.24, 0.2, 0.14]} castShadow>
      <icosahedronGeometry args={[0.24, 2]} />
      <meshStandardMaterial color="#4c7041" roughness={0.88} />
    </mesh>
    <mesh position={[-0.2, 0.18, -0.12]} castShadow>
      <icosahedronGeometry args={[0.22, 2]} />
      <meshStandardMaterial color="#33522d" roughness={0.88} />
    </mesh>
    {hasFlowers &&
      [
        [0.12, 0.44, 0.18, "#e28ca8"],
        [-0.14, 0.45, 0.1, "#e8c068"],
        [0.05, 0.48, -0.12, "#d8736a"],
        [0.24, 0.34, 0.2, "#f0e7d8"],
      ].map(([x, y, z, col], i) => (
        <mesh key={i} position={[x as number, y as number, z as number]}>
          <sphereGeometry args={[0.045, 8, 8]} />
          <meshStandardMaterial color={col as string} roughness={0.68} />
        </mesh>
      ))}
  </group>
);

const OutdoorBollardLight: React.FC<{
  position: [number, number, number];
  on: boolean;
}> = ({ position, on }) => (
  <group position={position}>
    <mesh position={[0, 0.35, 0]} castShadow>
      <cylinderGeometry args={[0.05, 0.06, 0.7, 12]} />
      <meshStandardMaterial color="#23262d" metalness={0.7} roughness={0.32} />
    </mesh>
    <mesh position={[0, 0.64, 0]}>
      <cylinderGeometry args={[0.046, 0.046, 0.14, 12]} />
      <meshStandardMaterial
        color="#fff6df"
        emissive="#ffca6b"
        emissiveIntensity={on ? 2.6 : 0.15}
      />
    </mesh>
    {on && (
      <pointLight
        position={[0, 0.72, 0]}
        color="#ffd280"
        intensity={1.4}
        distance={5.5}
        decay={2}
      />
    )}
  </group>
);

export const EnvironmentManager: React.FC<EnvironmentManagerProps> = ({
  buildingBounds,
  groundFloor,
  landscaping,
  exteriorLightsOn,
  site,
}) => {
  const realLocation = site?.location?.showSatelliteGround ? site.location : null;
  const hasRealMap = Boolean(realLocation);
  const naturalGroundTex = useMemo(
    () => getArchitecturalTexture("natural_ground", 26, 26),
    []
  );
  const grassTex = useMemo(() => getArchitecturalTexture("grass", 18, 18), []);
  const paverTex = useMemo(() => getArchitecturalTexture("concrete_paver", 4, 8), []);
  const wallTex = useMemo(() => getArchitecturalTexture("plaster", 8, 2), []);
  const concreteTex = useMemo(() => getArchitecturalTexture("concrete", 4, 2), []);
  const asphaltTex = useMemo(() => getArchitecturalTexture("asphalt", 18, 3), []);

  const margin = landscaping.plotMargin;
  const plotMinX = buildingBounds.minX - margin * 0.72;
  const plotMaxX = buildingBounds.maxX + margin * 0.72;
  const plotMinZ = buildingBounds.minZ - margin * 0.6;
  const plotMaxZ = buildingBounds.maxZ + margin * 0.92;
  const plotW = plotMaxX - plotMinX;
  const plotD = plotMaxZ - plotMinZ;
  const plotCx = (plotMinX + plotMaxX) / 2;
  const plotCz = (plotMinZ + plotMaxZ) / 2;

  const parkingRoom = groundFloor.rooms.find((r) => r.type === "parking");
  const drivewayCenterX = parkingRoom
    ? (parkingRoom.bounds.minX + parkingRoom.bounds.maxX) / 2
    : buildingBounds.maxX - 1.8;
  const drivewayWidth = parkingRoom
    ? Math.max(3.2, parkingRoom.bounds.maxX - parkingRoom.bounds.minX + 0.2)
    : 3.4;

  const footpathX = parkingRoom
    ? Math.min(
        buildingBounds.minX + (buildingBounds.maxX - buildingBounds.minX) * 0.45,
        drivewayCenterX - 3.6
      )
    : plotCx;

  const gateLeft = drivewayCenterX - drivewayWidth / 2;
  const gateRight = drivewayCenterX + drivewayWidth / 2;
  const wallH = 1.65;

  return (
    <group name="environment_landscape">
      {/* Real-world Satellite Ground & OSM 3D Neighbors (when placed on a real site) */}
      {realLocation ? (
        <RealSiteContext
          location={realLocation}
          northAngleDeg={site?.northAngleDeg ?? 0}
          buildingBounds={buildingBounds}
        />
      ) : (
        /* Extended Neighborhood Terrain (Sunlit Natural Earth + Patchy Organic Grass) */
        <mesh position={[plotCx, -0.18, plotCz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[180, 180]} />
          <meshStandardMaterial
            color="#d8ccb8"
            map={naturalGroundTex.map}
            bumpMap={naturalGroundTex.bumpMap}
            bumpScale={naturalGroundTex.bumpScale}
            roughnessMap={naturalGroundTex.roughnessMap}
            roughness={0.96}
          />
        </mesh>
      )}

      {/* Residential Grass Lawn Plot */}
      {landscaping.showLawn && (
        <mesh position={[plotCx, -0.09, plotCz]} receiveShadow>
          <boxGeometry args={[plotW, 0.16, plotD]} />
          <meshStandardMaterial
            color="#98ab78"
            map={grassTex.map}
            bumpMap={grassTex.bumpMap}
            bumpScale={0.045}
            roughnessMap={grassTex.roughnessMap}
            roughness={0.95}
          />
        </mesh>
      )}

      {/* Paved Front Asphalt Street, Concrete Curb & Jointed Sidewalk (hidden when real satellite map supplies streets) */}
      {!hasRealMap && (
      <group position={[plotCx, -0.11, plotMaxZ + 4.4]}>
        <mesh receiveShadow>
          <boxGeometry args={[120, 0.12, 6.4]} />
          <meshStandardMaterial
            color="#4c5159"
            map={asphaltTex.map}
            bumpMap={asphaltTex.bumpMap}
            bumpScale={0.03}
            roughnessMap={asphaltTex.roughnessMap}
            roughness={0.92}
          />
        </mesh>
        {/* Dashed road center markings */}
        {Array.from({ length: 14 }).map((_, i) => (
          <mesh key={i} position={[-36 + i * 5.5, 0.065, 0]}>
            <boxGeometry args={[2.6, 0.01, 0.15]} />
            <meshStandardMaterial color="#d4d4d8" roughness={0.8} />
          </mesh>
        ))}
        {/* Raised concrete street curb */}
        <mesh position={[0, 0.06, -3.12]} receiveShadow>
          <boxGeometry args={[120, 0.16, 0.2]} />
          <meshStandardMaterial color="#9fa1a6" roughness={0.85} />
        </mesh>
        {/* Expansion-jointed concrete sidewalk */}
        <mesh position={[0, 0.04, -3.9]} receiveShadow>
          <boxGeometry args={[120, 0.14, 1.4]} />
          <meshStandardMaterial color="#b4b0a8" roughness={0.88} />
        </mesh>
      </group>
      )}

      {/* Travertine/Cobble Paver Driveway */}
      {landscaping.showDriveway && (
        <mesh
          position={[
            drivewayCenterX,
            -0.01,
            (buildingBounds.maxZ + plotMaxZ + 1.4) / 2,
          ]}
          receiveShadow
        >
          <boxGeometry
            args={[
              drivewayWidth,
              0.04,
              Math.max(2, plotMaxZ - buildingBounds.maxZ + 1.6),
            ]}
          />
          <meshStandardMaterial
            color="#a3a7ad"
            map={paverTex.map}
            bumpMap={paverTex.bumpMap}
            bumpScale={0.035}
            roughnessMap={paverTex.roughnessMap}
            roughness={0.86}
          />
        </mesh>
      )}

      {/* Stepping-Stone Entry Footpath */}
      {landscaping.showFootpath && (
        <group>
          {Array.from({
            length: Math.max(4, Math.floor((plotMaxZ - buildingBounds.maxZ) / 0.85)),
          }).map((_, i) => (
            <mesh
              key={i}
              position={[
                footpathX,
                -0.005,
                buildingBounds.maxZ + 1.2 + i * 0.85,
              ]}
              receiveShadow
            >
              <boxGeometry args={[1.38, 0.04, 0.62]} />
              <meshStandardMaterial color="#ccc6bc" roughness={0.78} />
            </mesh>
          ))}
        </group>
      )}

      {/* Compound Boundary Walls */}
      {landscaping.showBoundaryWall && (
        <group>
          <mesh position={[plotCx, wallH / 2 - 0.05, plotMinZ]} castShadow receiveShadow>
            <boxGeometry args={[plotW, wallH, 0.24]} />
            <meshStandardMaterial
              color={landscaping.boundaryWallColor}
              map={wallTex.map}
              roughnessMap={wallTex.roughnessMap}
              roughness={0.85}
            />
          </mesh>
          <mesh position={[plotMinX, wallH / 2 - 0.05, plotCz]} castShadow receiveShadow>
            <boxGeometry args={[0.24, wallH, plotD]} />
            <meshStandardMaterial
              color={landscaping.boundaryWallColor}
              map={wallTex.map}
              roughnessMap={wallTex.roughnessMap}
              roughness={0.85}
            />
          </mesh>
          <mesh position={[plotMaxX, wallH / 2 - 0.05, plotCz]} castShadow receiveShadow>
            <boxGeometry args={[0.24, wallH, plotD]} />
            <meshStandardMaterial
              color={landscaping.boundaryWallColor}
              map={wallTex.map}
              roughnessMap={wallTex.roughnessMap}
              roughness={0.85}
            />
          </mesh>

          {gateLeft > plotMinX + 0.5 && (
            <mesh
              position={[(plotMinX + gateLeft) / 2, wallH / 2 - 0.05, plotMaxZ]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[gateLeft - plotMinX, wallH, 0.24]} />
              <meshStandardMaterial
                color={landscaping.boundaryWallColor}
                map={wallTex.map}
                roughness={0.85}
              />
            </mesh>
          )}
          {plotMaxX > gateRight + 0.5 && (
            <mesh
              position={[(gateRight + plotMaxX) / 2, wallH / 2 - 0.05, plotMaxZ]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[plotMaxX - gateRight, wallH, 0.24]} />
              <meshStandardMaterial
                color={landscaping.boundaryWallColor}
                map={wallTex.map}
                roughness={0.85}
              />
            </mesh>
          )}

          {/* Wall Coping Trim */}
          <mesh position={[plotCx, wallH - 0.04, plotMinZ]}>
            <boxGeometry args={[plotW + 0.06, 0.06, 0.28]} />
            <meshStandardMaterial color="#3c3e44" roughness={0.65} />
          </mesh>

          {[gateLeft, gateRight, plotMinX, plotMaxX].map((px, idx) => (
            <group key={idx} position={[px, 0, plotMaxZ]}>
              <mesh position={[0, (wallH + 0.24) / 2 - 0.05, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.42, wallH + 0.24, 0.42]} />
                <meshStandardMaterial color="#58544f" roughness={0.8} />
              </mesh>
              <mesh position={[0, wallH + 0.22, 0]} castShadow>
                <boxGeometry args={[0.48, 0.08, 0.48]} />
                <meshStandardMaterial color="#272a30" roughness={0.5} />
              </mesh>
              {landscaping.showOutdoorLights && (idx === 0 || idx === 1) && (
                <group position={[0, wallH + 0.36, 0]}>
                  <mesh>
                    <boxGeometry args={[0.16, 0.22, 0.16]} />
                    <meshStandardMaterial
                      color="#fff7e2"
                      emissive="#ffcb6e"
                      emissiveIntensity={exteriorLightsOn ? 2.8 : 0.2}
                    />
                  </mesh>
                  {exteriorLightsOn && (
                    <pointLight
                      position={[0, 0.15, 0]}
                      color="#ffd585"
                      intensity={2.0}
                      distance={8}
                      decay={2}
                    />
                  )}
                </group>
              )}
            </group>
          ))}
        </group>
      )}

      {/* Compound Gate */}
      {landscaping.showCompoundGate && (
        <group position={[drivewayCenterX, 0, plotMaxZ]}>
          {[-1, 1].map((side) => {
            const leafW = drivewayWidth / 2 - 0.14;
            return (
              <group
                key={side}
                position={[side * (drivewayWidth / 2 - 0.12), 0, 0]}
                rotation={[0, side * 0.24, 0]}
              >
                <group position={[-side * (leafW / 2), 0.78, 0]}>
                  <mesh castShadow>
                    <boxGeometry args={[leafW, 1.48, 0.06]} />
                    <meshStandardMaterial color="#272a30" metalness={0.7} roughness={0.35} />
                  </mesh>
                  {Array.from({ length: 6 }).map((_, sIdx) => (
                    <mesh key={sIdx} position={[0, -0.5 + sIdx * 0.2, 0]}>
                      <boxGeometry args={[leafW - 0.14, 0.13, 0.075]} />
                      <meshStandardMaterial color="#855a37" roughness={0.55} />
                    </mesh>
                  ))}
                </group>
              </group>
            );
          })}
        </group>
      )}

      {/* Architectural Stone-Coped Planter Boxes, Shrubs & Flowers */}
      {landscaping.showGarden && (
        <group>
          {(() => {
            const bedW = Math.max(1.8, footpathX - buildingBounds.minX - 1.2);
            const bedX = (buildingBounds.minX + footpathX - 1.2) / 2;
            const bedZ = buildingBounds.maxZ + 1.75;
            return (
              <group position={[bedX, 0, bedZ]}>
                {/* Stone planter surround */}
                <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
                  <boxGeometry args={[bedW + 0.12, 0.28, 0.98]} />
                  <meshStandardMaterial color="#6e685f" roughness={0.85} />
                </mesh>
                {/* Dark organic mulch bed */}
                <mesh position={[0, 0.27, 0]} receiveShadow>
                  <boxGeometry args={[bedW - 0.06, 0.04, 0.8]} />
                  <meshStandardMaterial color="#3c2b1e" roughness={0.96} />
                </mesh>
              </group>
            );
          })()}
          <GardenShrub position={[buildingBounds.minX + 0.8, 0.2, buildingBounds.maxZ + 1.75]} hasFlowers />
          <GardenShrub position={[buildingBounds.minX + 2.1, 0.2, buildingBounds.maxZ + 1.75]} hasFlowers />
          <GardenShrub position={[buildingBounds.minX - 1.1, 0, buildingBounds.maxZ - 0.5]} />
          <GardenShrub position={[buildingBounds.minX - 1.1, 0, buildingBounds.minZ + 1.2]} hasFlowers />
          <GardenShrub position={[plotMinX + 1.4, 0, plotMaxZ - 1.2]} hasFlowers />
          <GardenShrub position={[plotMaxX - 1.3, 0, plotMinZ + 1.4]} />
        </group>
      )}

      {/* Multi-Branch Canopy Trees & Ornamental Cypress Spires */}
      {landscaping.showTrees && (
        <group>
          <RealisticCanopyTree position={[plotMinX + 2.1, 0, plotMaxZ - 2.3]} scale={1.08} variant={0} />
          <RealisticCanopyTree position={[plotMinX + 1.9, 0, plotMinZ + 2.2]} scale={1.22} variant={1} />
          <RealisticCanopyTree position={[plotMaxX - 2.0, 0, plotMinZ + 2.1]} scale={1.04} variant={2} />
          <RealisticCanopyTree position={[plotMinX - 4.2, 0, plotCz]} scale={1.32} variant={3} />
          <RealisticCanopyTree position={[plotMaxX + 4.5, 0, plotMaxZ - 3.0]} scale={1.18} variant={0} />

          {/* Columnar Cypresses framing the entrance & east corner */}
          <CypressTree position={[footpathX - 1.55, 0, plotMaxZ - 0.9]} scale={0.92} />
          <CypressTree position={[plotMaxX - 1.1, 0, plotMaxZ - 1.2]} scale={1.0} />
        </group>
      )}

      {/* Outdoor Pathway Bollard Lights */}
      {landscaping.showOutdoorLights && (
        <group>
          <OutdoorBollardLight
            position={[footpathX - 0.95, 0, buildingBounds.maxZ + 2.2]}
            on={exteriorLightsOn}
          />
          <OutdoorBollardLight
            position={[footpathX - 0.95, 0, plotMaxZ - 1.4]}
            on={exteriorLightsOn}
          />
          <OutdoorBollardLight
            position={[drivewayCenterX - drivewayWidth / 2 - 0.35, 0, buildingBounds.maxZ + 2.4]}
            on={exteriorLightsOn}
          />
          <OutdoorBollardLight
            position={[drivewayCenterX + drivewayWidth / 2 + 0.35, 0, buildingBounds.maxZ + 2.4]}
            on={exteriorLightsOn}
          />
        </group>
      )}

      {/* Detailed Neighboring Context Residences (replaced by real OSM blocks when satellite ground is active) */}
      {landscaping.showNeighbors && !hasRealMap && (
        <group>
          <group position={[plotMinX - 10.5, 0, plotCz - 1]}>
            {/* Concrete plinth base */}
            <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
              <boxGeometry args={[9.7, 0.4, 10.4]} />
              <meshStandardMaterial
                color="#9c9890"
                map={concreteTex.map}
                roughness={0.9}
              />
            </mesh>
            {/* Textured plaster body */}
            <mesh position={[0, 3.2, 0]} castShadow receiveShadow>
              <boxGeometry args={[9.5, 6.0, 10.2]} />
              <meshStandardMaterial
                color="#ddd5c8"
                map={wallTex.map}
                bumpMap={wallTex.bumpMap}
                bumpScale={0.02}
                roughness={0.88}
              />
            </mesh>
            {/* Mid-floor slab band */}
            <mesh position={[0, 3.25, 0]} castShadow>
              <boxGeometry args={[9.75, 0.22, 10.45]} />
              <meshStandardMaterial color="#b9b2a7" map={concreteTex.map} roughness={0.82} />
            </mesh>
            <mesh position={[0, 6.42, 0]} castShadow>
              <boxGeometry args={[10.5, 0.35, 11.2]} />
              <meshStandardMaterial color="#45484f" roughness={0.72} />
            </mesh>
            <mesh position={[0, 6.72, 0]} castShadow>
              <boxGeometry args={[10.1, 0.35, 10.8]} />
              <meshStandardMaterial color="#d4cec4" map={wallTex.map} roughness={0.85} />
            </mesh>
            {[-2.4, 2.4].map((wx) =>
              [1.8, 4.6].map((wy) => (
                <group key={`${wx}_${wy}`} position={[wx, wy, 5.14]}>
                  {/* Chajja sunshade & stone sill */}
                  <mesh position={[0, 0.82, 0.14]} castShadow>
                    <boxGeometry args={[2.46, 0.08, 0.32]} />
                    <meshStandardMaterial color="#b4aea4" roughness={0.78} />
                  </mesh>
                  <mesh position={[0, -0.8, 0.06]}>
                    <boxGeometry args={[2.36, 0.07, 0.16]} />
                    <meshStandardMaterial color="#c9c2b6" roughness={0.76} />
                  </mesh>
                  <mesh>
                    <boxGeometry args={[2.22, 1.52, 0.1]} />
                    <meshStandardMaterial color="#5c432d" roughness={0.48} />
                  </mesh>
                  <mesh position={[0, 0, 0.03]}>
                    <boxGeometry args={[2.06, 1.36, 0.06]} />
                    <meshStandardMaterial
                      color="#26384a"
                      emissive="#ffdca0"
                      emissiveIntensity={exteriorLightsOn ? 0.55 : 0.04}
                      roughness={0.12}
                      metalness={0.25}
                    />
                  </mesh>
                </group>
              ))
            )}
          </group>

          <group position={[plotMaxX + 10.8, 0, plotCz - 0.5]}>
            {/* Concrete plinth base */}
            <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
              <boxGeometry args={[9.4, 0.36, 9.8]} />
              <meshStandardMaterial color="#9c9890" map={concreteTex.map} roughness={0.9} />
            </mesh>
            <mesh position={[0, 2.5, 0]} castShadow receiveShadow>
              <boxGeometry args={[9.2, 4.7, 9.6]} />
              <meshStandardMaterial
                color="#d8d4cc"
                map={wallTex.map}
                bumpMap={wallTex.bumpMap}
                bumpScale={0.02}
                roughness={0.88}
              />
            </mesh>
            <mesh position={[0, 5.02, 0]} castShadow>
              <boxGeometry args={[10.1, 0.4, 10.4]} />
              <meshStandardMaterial color="#6e4a38" roughness={0.8} />
            </mesh>
            {[-2.2, 2.2].map((wx) => (
              <group key={wx} position={[wx, 2.3, 4.84]}>
                <mesh position={[0, 0.86, 0.14]} castShadow>
                  <boxGeometry args={[2.36, 0.08, 0.32]} />
                  <meshStandardMaterial color="#b4aea4" roughness={0.78} />
                </mesh>
                <mesh position={[0, -0.84, 0.06]}>
                  <boxGeometry args={[2.26, 0.07, 0.16]} />
                  <meshStandardMaterial color="#c9c2b6" roughness={0.76} />
                </mesh>
                <mesh>
                  <boxGeometry args={[2.12, 1.62, 0.1]} />
                  <meshStandardMaterial color="#5c432d" roughness={0.48} />
                </mesh>
                <mesh position={[0, 0, 0.03]}>
                  <boxGeometry args={[1.96, 1.46, 0.06]} />
                  <meshStandardMaterial
                    color="#26384a"
                    emissive="#ffdca0"
                    emissiveIntensity={exteriorLightsOn ? 0.45 : 0.04}
                    roughness={0.12}
                    metalness={0.25}
                  />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      )}
    </group>
  );
};
