"use client";

import React, { useMemo } from "react";
import { Bounds2D, FloorData, LandscapingConfig } from "@/types/building";
import { getArchitecturalTexture } from "@/lib/materialManager";

interface EnvironmentManagerProps {
  buildingBounds: Bounds2D;
  groundFloor: FloorData;
  landscaping: LandscapingConfig;
  exteriorLightsOn: boolean;
}

const StylizedTree: React.FC<{
  position: [number, number, number];
  scale?: number;
  variant?: number;
}> = ({ position, scale = 1, variant = 0 }) => {
  const leafColors = ["#3a6b35", "#487c3e", "#2e592d", "#518244"];
  const leafColor = leafColors[variant % leafColors.length];
  return (
    <group position={position} scale={scale}>
      {/* Sculpted Trunk */}
      <mesh position={[0, 1.1, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.12, 0.2, 2.2, 10]} />
        <meshStandardMaterial color="#59412e" roughness={0.92} />
      </mesh>
      {/* Multi-tier realistic organic canopy */}
      <mesh position={[0, 2.65, 0]} castShadow receiveShadow>
        <dodecahedronGeometry args={[1.25, 1]} />
        <meshStandardMaterial color={leafColor} roughness={0.86} />
      </mesh>
      <mesh position={[0.68, 2.25, 0.45]} castShadow>
        <dodecahedronGeometry args={[0.82, 1]} />
        <meshStandardMaterial color={leafColor} roughness={0.86} />
      </mesh>
      <mesh position={[-0.65, 2.35, -0.35]} castShadow>
        <dodecahedronGeometry args={[0.88, 1]} />
        <meshStandardMaterial color="#3d7038" roughness={0.86} />
      </mesh>
      <mesh position={[0.1, 3.45, -0.15]} castShadow>
        <dodecahedronGeometry args={[0.78, 1]} />
        <meshStandardMaterial color="#4e8544" roughness={0.84} />
      </mesh>
    </group>
  );
};

const GardenShrub: React.FC<{
  position: [number, number, number];
  hasFlowers?: boolean;
}> = ({ position, hasFlowers = false }) => (
  <group position={position}>
    <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
      <dodecahedronGeometry args={[0.38, 1]} />
      <meshStandardMaterial color="#3c6e37" roughness={0.88} />
    </mesh>
    <mesh position={[0.24, 0.22, 0.14]} castShadow>
      <dodecahedronGeometry args={[0.26, 1]} />
      <meshStandardMaterial color="#4b7f40" roughness={0.88} />
    </mesh>
    {hasFlowers &&
      [
        [0.12, 0.46, 0.18, "#f472b6"],
        [-0.14, 0.48, 0.1, "#fbbf24"],
        [0.05, 0.52, -0.12, "#f87171"],
      ].map(([x, y, z, col], i) => (
        <mesh key={i} position={[x as number, y as number, z as number]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshStandardMaterial color={col as string} roughness={0.6} />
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
      <cylinderGeometry args={[0.055, 0.065, 0.7, 12]} />
      <meshStandardMaterial color="#25282e" metalness={0.65} roughness={0.35} />
    </mesh>
    <mesh position={[0, 0.64, 0]}>
      <cylinderGeometry args={[0.05, 0.05, 0.14, 12]} />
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
        intensity={1.5}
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
}) => {
  const grassTex = useMemo(() => getArchitecturalTexture("grass", 18, 18), []);
  const paverTex = useMemo(() => getArchitecturalTexture("concrete_paver", 4, 8), []);
  const wallTex = useMemo(() => getArchitecturalTexture("plaster", 8, 2), []);

  const margin = landscaping.plotMargin;
  const plotMinX = buildingBounds.minX - margin * 0.72;
  const plotMaxX = buildingBounds.maxX + margin * 0.72;
  const plotMinZ = buildingBounds.minZ - margin * 0.6;
  const plotMaxZ = buildingBounds.maxZ + margin * 0.92;
  const plotW = plotMaxX - plotMinX;
  const plotD = plotMaxZ - plotMinZ;
  const plotCx = (plotMinX + plotMaxX) / 2;
  const plotCz = (plotMinZ + plotMaxZ) / 2;

  // Locate car parking room if present to align driveway & compound gate
  const parkingRoom = groundFloor.rooms.find((r) => r.type === "parking");
  const drivewayCenterX = parkingRoom
    ? (parkingRoom.bounds.minX + parkingRoom.bounds.maxX) / 2
    : buildingBounds.maxX - 1.8;
  const drivewayWidth = parkingRoom
    ? Math.max(3.2, parkingRoom.bounds.maxX - parkingRoom.bounds.minX + 0.2)
    : 3.4;

  // Footpath aligns to south main door or center-left entrance
  const footpathX = parkingRoom
    ? Math.min(buildingBounds.minX + (buildingBounds.maxX - buildingBounds.minX) * 0.45, drivewayCenterX - 3.6)
    : plotCx;

  const gateLeft = drivewayCenterX - drivewayWidth / 2;
  const gateRight = drivewayCenterX + drivewayWidth / 2;
  const wallH = 1.65;

  return (
    <group name="environment_landscape">
      {/* Extended Neighborhood Ground Plane */}
      <mesh position={[plotCx, -0.18, plotCz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[180, 180]} />
        <meshStandardMaterial color="#58704a" roughness={0.96} />
      </mesh>

      {/* Residential Grass Lawn Plot */}
      {landscaping.showLawn && (
        <mesh position={[plotCx, -0.09, plotCz]} receiveShadow>
          <boxGeometry args={[plotW, 0.16, plotD]} />
          <meshStandardMaterial
            color="#8bb36f"
            map={grassTex.map}
            bumpMap={grassTex.bumpMap}
            bumpScale={0.04}
            roughness={0.95}
          />
        </mesh>
      )}

      {/* Paved Front Street & Sidewalk */}
      <group position={[plotCx, -0.11, plotMaxZ + 4.4]}>
        <mesh receiveShadow>
          <boxGeometry args={[120, 0.12, 6.2]} />
          <meshStandardMaterial color="#343840" roughness={0.9} />
        </mesh>
        {/* Dashed road center line */}
        {Array.from({ length: 14 }).map((_, i) => (
          <mesh key={i} position={[-36 + i * 5.5, 0.065, 0]}>
            <boxGeometry args={[2.6, 0.01, 0.16]} />
            <meshStandardMaterial color="#d4d4d8" roughness={0.8} />
          </mesh>
        ))}
        {/* Concrete sidewalk */}
        <mesh position={[0, 0.04, -3.7]} receiveShadow>
          <boxGeometry args={[120, 0.14, 1.35]} />
          <meshStandardMaterial color="#b4b0a8" roughness={0.88} />
        </mesh>
      </group>

      {/* Driveway Leading to Car Parking */}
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
            bumpScale={0.03}
            roughness={0.85}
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
              <boxGeometry args={[1.35, 0.04, 0.62]} />
              <meshStandardMaterial color="#ccc6bc" roughness={0.78} />
            </mesh>
          ))}
        </group>
      )}

      {/* Compound Boundary Walls */}
      {landscaping.showBoundaryWall && (
        <group>
          {/* Back North Boundary Wall */}
          <mesh position={[plotCx, wallH / 2 - 0.05, plotMinZ]} castShadow receiveShadow>
            <boxGeometry args={[plotW, wallH, 0.24]} />
            <meshStandardMaterial
              color={landscaping.boundaryWallColor}
              map={wallTex.map}
              roughness={0.85}
            />
          </mesh>
          {/* West Boundary Wall */}
          <mesh position={[plotMinX, wallH / 2 - 0.05, plotCz]} castShadow receiveShadow>
            <boxGeometry args={[0.24, wallH, plotD]} />
            <meshStandardMaterial
              color={landscaping.boundaryWallColor}
              map={wallTex.map}
              roughness={0.85}
            />
          </mesh>
          {/* East Boundary Wall */}
          <mesh position={[plotMaxX, wallH / 2 - 0.05, plotCz]} castShadow receiveShadow>
            <boxGeometry args={[0.24, wallH, plotD]} />
            <meshStandardMaterial
              color={landscaping.boundaryWallColor}
              map={wallTex.map}
              roughness={0.85}
            />
          </mesh>

          {/* Front South Wall (Left of driveway gate) */}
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
          {/* Front South Wall (Right of driveway gate) */}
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

          {/* Gate Pillars with Caps */}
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
              {/* Gate Pillar Lamp */}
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

      {/* Compound Gate (Modern Slatted Wood & Steel Double Gate — slightly open invitingly) */}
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
                  {/* Steel outer frame */}
                  <mesh castShadow>
                    <boxGeometry args={[leafW, 1.48, 0.06]} />
                    <meshStandardMaterial color="#272a30" metalness={0.7} roughness={0.35} />
                  </mesh>
                  {/* Warm wood infill slats */}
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

      {/* Garden Plants, Shrubs, and Flower Beds */}
      {landscaping.showGarden && (
        <group>
          {/* Front Facade Planter Bed */}
          <mesh
            position={[
              (buildingBounds.minX + footpathX - 1.2) / 2,
              0.12,
              buildingBounds.maxZ + 1.75,
            ]}
            receiveShadow
          >
            <boxGeometry
              args={[Math.max(1.8, footpathX - buildingBounds.minX - 1.2), 0.24, 0.9]}
            />
            <meshStandardMaterial color="#594638" roughness={0.92} />
          </mesh>
          <GardenShrub position={[buildingBounds.minX + 0.8, 0, buildingBounds.maxZ + 1.75]} hasFlowers />
          <GardenShrub position={[buildingBounds.minX + 2.1, 0, buildingBounds.maxZ + 1.75]} hasFlowers />
          <GardenShrub position={[buildingBounds.minX - 1.1, 0, buildingBounds.maxZ - 0.5]} />
          <GardenShrub position={[buildingBounds.minX - 1.1, 0, buildingBounds.minZ + 1.2]} hasFlowers />
          <GardenShrub position={[plotMinX + 1.4, 0, plotMaxZ - 1.2]} hasFlowers />
          <GardenShrub position={[plotMaxX - 1.3, 0, plotMinZ + 1.4]} />
        </group>
      )}

      {/* Lush Landscaping Trees */}
      {landscaping.showTrees && (
        <group>
          <StylizedTree position={[plotMinX + 2.1, 0, plotMaxZ - 2.3]} scale={1.1} variant={0} />
          <StylizedTree position={[plotMinX + 1.9, 0, plotMinZ + 2.2]} scale={1.25} variant={1} />
          <StylizedTree position={[plotMaxX - 2.0, 0, plotMinZ + 2.1]} scale={1.05} variant={2} />
          <StylizedTree position={[plotMinX - 4.2, 0, plotCz]} scale={1.35} variant={3} />
          <StylizedTree position={[plotMaxX + 4.5, 0, plotMaxZ - 3.0]} scale={1.2} variant={0} />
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

      {/* Optional Neighboring Houses Context */}
      {landscaping.showNeighbors && (
        <group>
          {/* Left Neighbor Villa */}
          <group position={[plotMinX - 10.5, 0, plotCz - 1]}>
            <mesh position={[0, 3.1, 0]} castShadow receiveShadow>
              <boxGeometry args={[9.5, 6.2, 10.2]} />
              <meshStandardMaterial color="#d9d2c7" roughness={0.88} />
            </mesh>
            <mesh position={[0, 6.4, 0]} castShadow>
              <boxGeometry args={[10.3, 0.4, 11.0]} />
              <meshStandardMaterial color="#4a4e54" roughness={0.75} />
            </mesh>
            {/* Subtle neighbor windows */}
            {[-2.4, 2.4].map((wx) =>
              [1.8, 4.5].map((wy) => (
                <mesh key={`${wx}_${wy}`} position={[wx, wy, 5.14]}>
                  <boxGeometry args={[2.1, 1.4, 0.08]} />
                  <meshStandardMaterial
                    color="#394b5e"
                    emissive="#ffdca0"
                    emissiveIntensity={exteriorLightsOn ? 0.45 : 0}
                    roughness={0.2}
                  />
                </mesh>
              ))
            )}
          </group>

          {/* Right Neighbor House */}
          <group position={[plotMaxX + 10.8, 0, plotCz - 0.5]}>
            <mesh position={[0, 2.4, 0]} castShadow receiveShadow>
              <boxGeometry args={[9.2, 4.8, 9.6]} />
              <meshStandardMaterial color="#cfd4d6" roughness={0.88} />
            </mesh>
            <mesh position={[0, 5.0, 0]} castShadow>
              <boxGeometry args={[9.8, 0.45, 10.2]} />
              <meshStandardMaterial color="#5c4033" roughness={0.8} />
            </mesh>
            {[-2.2, 2.2].map((wx) => (
              <mesh key={wx} position={[wx, 2.2, 4.84]}>
                <boxGeometry args={[2.0, 1.5, 0.08]} />
                <meshStandardMaterial
                  color="#394b5e"
                  emissive="#ffdca0"
                  emissiveIntensity={exteriorLightsOn ? 0.35 : 0}
                  roughness={0.2}
                />
              </mesh>
            ))}
          </group>
        </group>
      )}
    </group>
  );
};
