"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, ThreeEvent, useThree } from "@react-three/fiber";
import {
  Grid,
  Html,
  Line,
  OrthographicCamera,
  PerspectiveCamera,
} from "@react-three/drei";
import { Pencil, Upload } from "lucide-react";
import { useBuildingStore } from "@/store/useBuildingStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { computeBuildingBounds, computeFloorBounds } from "@/lib/autoFurnish";
import { WallMesh } from "@/components/three/WallGenerator";
import { OpeningMesh } from "@/components/three/OpeningGenerators";
import {
  BalconyMesh,
  BeamMesh,
  ColumnMesh,
  RoofMesh,
  RoomFloorMesh,
  StaircaseMesh,
  StructuralSlabMesh,
} from "@/components/three/ArchitecturalElements";
import { FurnitureMesh } from "@/components/three/FurnitureGenerator";
import { VehicleMesh } from "@/components/three/VehicleManager";
import { EnvironmentManager } from "@/components/three/EnvironmentManager";
import { LightingManager } from "@/components/three/LightingManager";
import { CameraAndWalkthrough } from "@/components/three/CameraAndWalkthrough";
import { registerSceneExportHandles } from "@/lib/exportManager";
import { useVideoRenderStore } from "@/store/useVideoRenderStore";
import { mToFt } from "@/lib/utils";

const ExportBridge: React.FC<{
  buildingRef: React.RefObject<THREE.Group | null>;
  floorRefs: React.MutableRefObject<Record<string, THREE.Group | null>>;
}> = ({ buildingRef, floorRefs }) => {
  const { gl, scene, camera, setFrameloop } = useThree();

  useEffect(() => {
    registerSceneExportHandles({
      getBuildingGroup: () => buildingRef.current,
      getFloorGroup: (floorId) => floorRefs.current[floorId] ?? null,
      captureScreenshot: () => {
        gl.render(scene, camera);
        return gl.domElement.toDataURL("image/png", 1.0);
      },
      getRenderContext: () => ({ gl, scene, camera, setFrameloop }),
    });
    return () => registerSceneExportHandles(null);
  }, [gl, scene, camera, setFrameloop, buildingRef, floorRefs]);

  return null;
};

const ArchitecturalScene: React.FC = () => {
  const project = useBuildingStore((s) => s.project);
  const view = useBuildingStore((s) => s.view);
  // While a video renders, lighting may be animated without touching the project.
  const lightingOverride = useVideoRenderStore((s) => s.lighting);
  const paletteMix = useVideoRenderStore((s) => s.paletteMix);
  const lighting = lightingOverride ?? project.lighting;
  const videoRendering = useVideoRenderStore((s) => s.rendering);
  const storeSelectedObject = useBuildingStore((s) => s.selectedObject);
  // Videos never show the grid, selection highlights or measurements.
  const selectedObject = videoRendering ? null : storeSelectedObject;
  const setSelectedObject = useBuildingStore((s) => s.setSelectedObject);
  const addMeasurement = useBuildingStore((s) => s.addMeasurement);
  const setStatusMessage = useBuildingStore((s) => s.setStatusMessage);

  const buildingRef = useRef<THREE.Group | null>(null);
  const floorRefs = useRef<Record<string, THREE.Group | null>>({});
  const [measureAnchor, setMeasureAnchor] = useState<[number, number, number] | null>(null);

  const buildingBounds = useMemo(
    () => computeBuildingBounds(project.floors),
    [project.floors]
  );

  // Compute elevation Y for each floor (accounting for slab thickness and exploded view)
  const floorElevations = useMemo(() => {
    const elevations: number[] = [];
    let y = 0;
    for (let i = 0; i < project.floors.length; i++) {
      const extraExplode =
        view.floorVisibility === "exploded" ? i * view.explodedSpacing : 0;
      elevations.push(y + extraExplode);
      y += project.floors[i].wallHeight + project.floors[i].slabThickness;
    }
    return elevations;
  }, [project.floors, view.floorVisibility, view.explodedSpacing]);

  const totalHeight = useMemo(() => {
    return project.floors.reduce(
      (acc, f) => acc + f.wallHeight + f.slabThickness,
      0
    );
  }, [project.floors]);

  // Horizontal section cut clipping plane
  const clippingPlanes = useMemo(() => {
    if (!view.sectionCutEnabled) return [];
    return [new THREE.Plane(new THREE.Vector3(0, -1, 0), view.sectionCutHeight)];
  }, [view.sectionCutEnabled, view.sectionCutHeight]);

  const activeFloor =
    project.floors[view.activeFloorIndex] ?? project.floors[0];
  const activeFloorY = floorElevations[view.activeFloorIndex] ?? 0;

  const topFloor = project.floors[project.floors.length - 1];
  const topFloorBounds = useMemo(
    () => (topFloor ? computeFloorBounds(topFloor) : buildingBounds),
    [topFloor, buildingBounds]
  );
  const roofY =
    (floorElevations[project.floors.length - 1] ?? 0) +
    (topFloor?.wallHeight ?? 3.05);

  const handleSceneClick = (e: ThreeEvent<MouseEvent>) => {
    if (view.measureMode) {
      e.stopPropagation();
      const pt: [number, number, number] = [
        Number(e.point.x.toFixed(2)),
        Number(e.point.y.toFixed(2)),
        Number(e.point.z.toFixed(2)),
      ];
      if (!measureAnchor) {
        setMeasureAnchor(pt);
        setStatusMessage("Measurement start point placed — click destination point");
      } else {
        addMeasurement({ start: measureAnchor, end: pt });
        const d = Math.hypot(
          pt[0] - measureAnchor[0],
          pt[1] - measureAnchor[1],
          pt[2] - measureAnchor[2]
        );
        setStatusMessage(`Measured ${mToFt(d).toFixed(2)} ft (${d.toFixed(2)} m)`);
        setMeasureAnchor(null);
      }
      return;
    }
  };

  return (
    <>
      <ExportBridge buildingRef={buildingRef} floorRefs={floorRefs} />

      {/* Perspective or Orthographic Camera */}
      {view.projection === "orthographic" ? (
        <OrthographicCamera
          makeDefault
          zoom={26}
          position={[18, 16, 22]}
          near={-100}
          far={250}
        />
      ) : (
        <PerspectiveCamera
          makeDefault
          fov={38}
          position={[16, 5.2, 20]}
          near={0.12}
          far={260}
        />
      )}

      <LightingManager
        lighting={lighting}
        quality={view.renderQuality}
        paletteMix={paletteMix ?? undefined}
      />

      <CameraAndWalkthrough
        buildingBounds={buildingBounds}
        totalHeight={totalHeight}
        activeFloor={activeFloor}
        activeFloorY={activeFloorY}
      />

      {/* Interactive Measurement Click Surface & Floor Grid */}
      {view.showGrid && !videoRendering && (
        <Grid
          position={[0, 0.005, 0]}
          args={[50, 50]}
          cellSize={1}
          cellThickness={0.5}
          cellColor="#475569"
          sectionSize={5}
          sectionThickness={1}
          sectionColor="#f59e0b"
          fadeDistance={48}
        />
      )}

      {/* Outdoor Landscaping & Neighborhood Environment */}
      <group onClick={handleSceneClick}>
        <EnvironmentManager
          buildingBounds={buildingBounds}
          groundFloor={project.floors[0]}
          landscaping={project.landscaping}
          exteriorLightsOn={lighting.exteriorLightsOn}
        />

        {/* Complete Multi-Floor Architectural Building */}
        <group
          ref={buildingRef}
          name="buildreal_house_model"
          onPointerMissed={() => {
            if (!view.measureMode) setSelectedObject(null);
          }}
        >
          {project.floors.map((floor, floorIdx) => {
            const isVisible =
              view.floorVisibility !== "isolated" ||
              floorIdx === view.activeFloorIndex;
            if (!isVisible) return null;

            const floorY = floorElevations[floorIdx] ?? 0;
            const fBounds = computeFloorBounds(floor);
            const hasFloorGeometry =
              floor.walls.length > 0 ||
              floor.rooms.length > 0 ||
              floor.balconies.length > 0;
            const showRoofOnThisFloor =
              floorIdx === project.floors.length - 1 &&
              view.floorVisibility !== "isolated" &&
              hasFloorGeometry;

            return (
              <group
                key={floor.id}
                name={floor.id}
                ref={(el) => {
                  floorRefs.current[floor.id] = el;
                }}
                position={[0, floorY, 0]}
              >
                {/* Structural Floor Slab */}
                {hasFloorGeometry && (
                  <StructuralSlabMesh
                    bounds={fBounds}
                    thickness={floor.slabThickness}
                    color={floorIdx === 0 ? "#8e8a83" : "#d9d4cb"}
                    clippingPlanes={clippingPlanes}
                  />
                )}

                {/* Walls with true carved Door & Window Openings */}
                {floor.walls.map((wall) => (
                  <WallMesh
                    key={wall.id}
                    wall={wall}
                    openings={floor.openings.filter((o) => o.wallId === wall.id)}
                    exterior={project.exterior}
                    exteriorLightsOn={lighting.exteriorLightsOn}
                    isSelected={
                      selectedObject?.kind === "wall" &&
                      selectedObject.id === wall.id
                    }
                    onSelect={() =>
                      setSelectedObject({
                        kind: "wall",
                        floorId: floor.id,
                        id: wall.id,
                      })
                    }
                    clippingPlanes={clippingPlanes}
                  />
                ))}

                {/* Doors & Windows */}
                {floor.openings.map((opening) => {
                  const hostWall = floor.walls.find(
                    (w) => w.id === opening.wallId
                  );
                  if (!hostWall) return null;
                  return (
                    <OpeningMesh
                      key={opening.id}
                      opening={opening}
                      wall={hostWall}
                      isSelected={
                        selectedObject?.kind === "opening" &&
                        selectedObject.id === opening.id
                      }
                      onSelect={() =>
                        setSelectedObject({
                          kind: "opening",
                          floorId: floor.id,
                          id: opening.id,
                        })
                      }
                      clippingPlanes={clippingPlanes}
                      interiorLightsOn={lighting.interiorLightsOn}
                    />
                  );
                })}

                {/* Room Flooring, False Ceilings & Labels */}
                {floor.rooms.map((room) => (
                  <RoomFloorMesh
                    key={room.id}
                    room={room}
                    wallHeight={floor.wallHeight}
                    isSelected={
                      selectedObject?.kind === "room" &&
                      selectedObject.id === room.id
                    }
                    showLabel={
                      view.showRoomLabels &&
                      (view.floorVisibility === "isolated" ||
                        floorIdx === view.activeFloorIndex)
                    }
                    interiorLightsOn={lighting.interiorLightsOn}
                    onSelect={() =>
                      setSelectedObject({
                        kind: "room",
                        floorId: floor.id,
                        id: room.id,
                      })
                    }
                    clippingPlanes={clippingPlanes}
                  />
                ))}

                {/* Structural Columns & Beams */}
                {floor.columns.map((col) => (
                  <ColumnMesh
                    key={col.id}
                    column={col}
                    exteriorLightsOn={lighting.exteriorLightsOn}
                    clippingPlanes={clippingPlanes}
                  />
                ))}
                {floor.beams.map((beam) => (
                  <BeamMesh
                    key={beam.id}
                    beam={beam}
                    wallHeight={floor.wallHeight}
                    clippingPlanes={clippingPlanes}
                  />
                ))}

                {/* Connecting Staircases (only connect to an upper floor or when isolated) */}
                {(floorIdx < project.floors.length - 1 ||
                  view.floorVisibility === "isolated") &&
                  floor.staircases.map((stair) => (
                    <StaircaseMesh
                      key={stair.id}
                      stair={stair}
                      floorHeight={floor.wallHeight + floor.slabThickness}
                      isSelected={
                        selectedObject?.kind === "staircase" &&
                        selectedObject.id === stair.id
                      }
                      onSelect={() =>
                        setSelectedObject({
                          kind: "staircase",
                          floorId: floor.id,
                          id: stair.id,
                        })
                      }
                      clippingPlanes={clippingPlanes}
                    />
                  ))}

                {/* Balconies & Terraces */}
                {floor.balconies.map((balc) => (
                  <BalconyMesh
                    key={balc.id}
                    balcony={balc}
                    exterior={project.exterior}
                    exteriorLightsOn={lighting.exteriorLightsOn}
                    clippingPlanes={clippingPlanes}
                  />
                ))}

                {/* Interior Furniture & Appliances */}
                {floor.furniture.map((item) => (
                  <FurnitureMesh
                    key={item.id}
                    item={item}
                    isSelected={
                      selectedObject?.kind === "furniture" &&
                      selectedObject.id === item.id
                    }
                    interiorLightsOn={lighting.interiorLightsOn}
                    onSelect={() =>
                      setSelectedObject({
                        kind: "furniture",
                        floorId: floor.id,
                        id: item.id,
                      })
                    }
                    clippingPlanes={clippingPlanes}
                  />
                ))}

                {/* Vehicles (only placed if parking exists or explicitly added) */}
                {floor.vehicles.map((veh) => (
                  <VehicleMesh
                    key={veh.id}
                    vehicle={veh}
                    isSelected={
                      selectedObject?.kind === "vehicle" &&
                      selectedObject.id === veh.id
                    }
                    lightsOn={lighting.exteriorLightsOn}
                    onSelect={() =>
                      setSelectedObject({
                        kind: "vehicle",
                        floorId: floor.id,
                        id: veh.id,
                      })
                    }
                    clippingPlanes={clippingPlanes}
                  />
                ))}

                {/* Top Roof Structure */}
                {showRoofOnThisFloor && (
                  <RoofMesh
                    bounds={topFloorBounds}
                    yBase={floor.wallHeight}
                    exterior={project.exterior}
                    exteriorLightsOn={lighting.exteriorLightsOn}
                    clippingPlanes={clippingPlanes}
                  />
                )}
              </group>
            );
          })}
        </group>

        {/* 3D Measurement Lines */}
        {!videoRendering && view.measurements.map((m, idx) => {
          const dist = Math.hypot(
            m.end[0] - m.start[0],
            m.end[1] - m.start[1],
            m.end[2] - m.start[2]
          );
          const mid: [number, number, number] = [
            (m.start[0] + m.end[0]) / 2,
            (m.start[1] + m.end[1]) / 2 + 0.3,
            (m.start[2] + m.end[2]) / 2,
          ];
          return (
            <group key={idx}>
              <Line points={[m.start, m.end]} color="#f59e0b" lineWidth={2.5} />
              <mesh position={m.start}>
                <sphereGeometry args={[0.08, 10, 10]} />
                <meshBasicMaterial color="#f59e0b" />
              </mesh>
              <mesh position={m.end}>
                <sphereGeometry args={[0.08, 10, 10]} />
                <meshBasicMaterial color="#f59e0b" />
              </mesh>
              <Html position={mid} center>
                <div className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-zinc-950 shadow whitespace-nowrap font-mono">
                  {mToFt(dist).toFixed(2)} ft ({dist.toFixed(2)} m)
                </div>
              </Html>
            </group>
          );
        })}

        {measureAnchor && (
          <mesh position={measureAnchor}>
            <sphereGeometry args={[0.1, 12, 12]} />
            <meshBasicMaterial color="#22c55e" />
          </mesh>
        )}

        {/* Roof height reference marker when section cut is active */}
        {view.sectionCutEnabled && (
          <mesh position={[0, Math.min(view.sectionCutHeight, roofY), 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[10.5, 10.65, 48]} />
            <meshBasicMaterial color="#f59e0b" transparent opacity={0.4} side={THREE.DoubleSide} />
          </mesh>
        )}
      </group>
    </>
  );
};

export const HouseViewport: React.FC = () => {
  const project = useBuildingStore((s) => s.project);
  const renderQuality = useBuildingStore((s) => s.view.renderQuality);
  const cameraMode = useBuildingStore((s) => s.view.cameraMode);
  const measureMode = useBuildingStore((s) => s.view.measureMode);
  const setView = useBuildingStore((s) => s.setView);
  const setShow2DEditor = useBuildingStore((s) => s.setShow2DEditor);
  const setActiveSidebarTab = useBuildingStore((s) => s.setActiveSidebarTab);
  const settings = useSettingsStore((s) => s.settings);

  const isProjectEmpty = project.floors.every(
    (f) =>
      f.walls.length === 0 && f.rooms.length === 0 && f.balconies.length === 0
  );

  const dpr: [number, number] =
    renderQuality === "ultra"
      ? [1.5, 2]
      : renderQuality === "high"
      ? [1, 1.75]
      : renderQuality === "medium"
      ? [1, 1.25]
      : [0.75, 1];

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#10141c]">
      <Canvas
        shadows={renderQuality !== "low" ? "soft" : false}
        dpr={dpr}
        gl={{
          antialias: renderQuality !== "low",
          preserveDrawingBuffer: true,
          localClippingEnabled: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        <ArchitecturalScene />
      </Canvas>

      {/* Brand & Designer Watermark Pill */}
      {settings.showViewportWatermark && (
        <div className="pointer-events-none absolute top-3 left-3 z-10 inline-flex items-center gap-2 rounded-lg border border-zinc-700/70 bg-zinc-950/75 px-2.5 py-1.5 shadow-lg backdrop-blur-md">
          <span
            className="h-2 w-2 rounded-full shrink-0"
            style={{ backgroundColor: settings.brandColor || "#f59e0b" }}
          />
          <div className="leading-tight">
            <div className="text-[11px] font-semibold text-zinc-100">
              {settings.brandName || "BuildReal"} {settings.brandAccentText}
              {settings.firmName ? ` • ${settings.firmName}` : ""}
            </div>
            <div className="text-[10px] text-zinc-300">
              Designed by {settings.designerName || "Principal Architect"}
              {settings.designerRole ? ` (${settings.designerRole})` : ""}
            </div>
          </div>
        </div>
      )}

      {/* Walkthrough HUD Overlay */}
      {cameraMode === "walkthrough" && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-full border border-amber-500/40 bg-zinc-950/85 px-4 py-1.5 text-xs text-zinc-100 shadow-lg backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
          <span>
            <strong className="text-amber-400">Walkthrough Mode:</strong> WASD / Arrows to walk • Drag mouse to look • Doorways open for passage
          </span>
          <button
            onClick={() => setView({ cameraMode: "orbit" })}
            className="pointer-events-auto ml-1 rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700 cursor-pointer"
          >
            Exit
          </button>
        </div>
      )}

      {/* Measurement Mode Indicator */}
      {measureMode && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full border border-emerald-500/40 bg-zinc-950/85 px-4 py-1.5 text-xs text-emerald-300 shadow-lg backdrop-blur-md">
          Measurement Tool Active — Click any two 3D points to measure distance
        </div>
      )}

      {/* Empty Building Site Quick-Start Card */}
      {isProjectEmpty && (
        <div className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 z-10 w-[min(92%,460px)]">
          <div className="pointer-events-auto flex flex-col items-center gap-2.5 rounded-xl border border-zinc-700/80 bg-zinc-950/88 px-5 py-4 text-center shadow-2xl backdrop-blur-md">
            <div>
              <div className="text-xs font-semibold text-zinc-100">
                Empty Building Site — Ready to Build From Scratch
              </div>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Draft walls and rooms in the 2D blueprint editor or upload an existing floor plan to generate your 3D house.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={() => setShow2DEditor(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 shadow hover:bg-amber-400 transition-colors cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                Draw Plan From Scratch (2D)
              </button>
              <button
                onClick={() => setActiveSidebarTab("upload")}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-amber-400" />
                Upload 2D Floor Plan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
