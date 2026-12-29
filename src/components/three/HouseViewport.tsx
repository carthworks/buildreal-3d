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
import { AlertTriangle, Pencil, SlidersHorizontal, Upload, Wand2, X } from "lucide-react";
import { useBuildingStore } from "@/store/useBuildingStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { computeBuildingBounds, computeFloorBounds } from "@/lib/autoFurnish";
import { detectFloorCollisions } from "@/lib/furnitureCollision";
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
import { RoomLabels } from "@/components/three/RoomLabels";
import { VehicleMesh } from "@/components/three/VehicleManager";
import { EnvironmentManager } from "@/components/three/EnvironmentManager";
import { LightingManager } from "@/components/three/LightingManager";
import { CameraAndWalkthrough } from "@/components/three/CameraAndWalkthrough";
import { registerSceneExportHandles } from "@/lib/exportManager";
import { renderSceneFrame } from "@/lib/render/frameRenderer";
import { PostFX } from "@/components/three/PostFX";
import { GuidedTourCamera } from "@/components/three/GuidedTourCamera";
import { TourOverlay } from "@/components/three/TourOverlay";
import {
  PerfOverlay,
  PerfProbe,
  ShadowUpdater,
  usePerfToggle,
} from "@/components/three/RenderHelpers";
import { useVideoRenderStore } from "@/store/useVideoRenderStore";
import { useRoomLabelStore } from "@/store/useRoomLabelStore";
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
        renderSceneFrame(gl, scene, camera);
        return gl.domElement.toDataURL("image/png", 1.0);
      },
      getRenderContext: () => ({ gl, scene, camera, setFrameloop }),
    });
    return () => registerSceneExportHandles(null);
  }, [gl, scene, camera, setFrameloop, buildingRef, floorRefs]);

  return null;
};

/** 0 = daylight, 1 = full night; drives bloom strength and window glow. */
function nightnessOf(preset: string, paletteMix: number | null | undefined): number {
  if (typeof paletteMix === "number") return THREE.MathUtils.clamp((paletteMix - 0.45) / 0.45, 0, 1);
  return preset === "night" ? 1 : preset === "sunset" ? 0.4 : preset === "evening" ? 0.25 : 0;
}

const ArchitecturalScene: React.FC<{ perfOpen: boolean }> = ({ perfOpen }) => {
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

  const collisionsByFloor = useMemo(
    () => new Map(project.floors.map((f) => [f.id, detectFloorCollisions(f)])),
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

  // Sphere around house + garden plot (same margins the environment uses).
  const plotMargin = project.landscaping.plotMargin;
  const shadowFocus = useMemo(() => {
    const b = buildingBounds;
    const minX = b.minX - plotMargin * 0.72;
    const maxX = b.maxX + plotMargin * 0.72;
    const minZ = b.minZ - plotMargin * 0.6;
    const maxZ = b.maxZ + plotMargin * 0.92;
    const h = totalHeight + 2.5; // roof, parapet, trees
    const center: [number, number, number] = [(minX + maxX) / 2, h / 2, (minZ + maxZ) / 2];
    const radius = Math.hypot((maxX - minX) / 2, (maxZ - minZ) / 2, h / 2) + 1.5;
    return { center, radius };
  }, [buildingBounds, plotMargin, totalHeight]);

  const nightness = nightnessOf(lighting.preset, paletteMix);
  const windowGlow = lighting.interiorLightsOn ? nightness : 0;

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
        shadowFocus={shadowFocus}
      />

      {view.renderQuality !== "low" && <ShadowUpdater />}
      {view.renderQuality !== "low" && (
        <PostFX
          quality={view.renderQuality}
          grade={view.colorGrade}
          vignette={view.vignette}
          nightness={nightness}
        />
      )}
      {perfOpen && <PerfProbe />}
      {view.cameraMode === "tour" && <GuidedTourCamera />}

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
          site={project.site}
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
                      nightGlow={windowGlow}
                    />
                  );
                })}

                {/* Room Flooring & False Ceilings */}
                {floor.rooms.map((room) => (
                  <RoomFloorMesh
                    key={room.id}
                    room={room}
                    wallHeight={floor.wallHeight}
                    isSelected={
                      selectedObject?.kind === "room" &&
                      selectedObject.id === room.id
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
                    isColliding={
                      !videoRendering &&
                      Boolean(collisionsByFloor.get(floor.id)?.byItemId[item.id])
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

        {/* Room names & sizes, placed inside each room of the active floor */}
        {view.showRoomLabels && !videoRendering && (
          <RoomLabels
            floors={project.floors}
            elevations={floorElevations}
            activeFloorIndex={view.activeFloorIndex}
            floorVisibility={view.floorVisibility}
            cutHeight={view.sectionCutEnabled ? view.sectionCutHeight : null}
            interiorLightsOn={lighting.interiorLightsOn}
          />
        )}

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

interface HouseViewportProps {
  onOpenUploadPanel?: () => void;
  onOpenInspector?: () => void;
}

export const HouseViewport: React.FC<HouseViewportProps> = ({
  onOpenUploadPanel,
  onOpenInspector,
}) => {
  const project = useBuildingStore((s) => s.project);
  const renderQuality = useBuildingStore((s) => s.view.renderQuality);
  const cameraMode = useBuildingStore((s) => s.view.cameraMode);
  const measureMode = useBuildingStore((s) => s.view.measureMode);
  const selectedObject = useBuildingStore((s) => s.selectedObject);
  const setSelectedObject = useBuildingStore((s) => s.setSelectedObject);
  const setView = useBuildingStore((s) => s.setView);
  const setShow2DEditor = useBuildingStore((s) => s.setShow2DEditor);
  const setActiveSidebarTab = useBuildingStore((s) => s.setActiveSidebarTab);
  const setActiveFloorIndex = useBuildingStore((s) => s.setActiveFloorIndex);
  const fixFloorCollisions = useBuildingStore((s) => s.fixFloorCollisions);
  const floorVisibility = useBuildingStore((s) => s.view.floorVisibility);
  const activeFloorIndex = useBuildingStore((s) => s.view.activeFloorIndex);
  const videoRendering = useVideoRenderStore((s) => s.rendering);
  const showRoomLabels = useBuildingStore((s) => s.view.showRoomLabels);
  const setStatusMessage = useBuildingStore((s) => s.setStatusMessage);
  const cameraTriggerId = useBuildingStore((s) => s.view.cameraTriggerId);
  const labelsMostlyHidden = useRoomLabelStore((s) => s.mostlyHidden);
  const settings = useSettingsStore((s) => s.settings);
  const perfOpen = usePerfToggle();

  const collisionRecords = useMemo(() => {
    const visibleFloors =
      floorVisibility === "isolated"
        ? project.floors[activeFloorIndex]
          ? [project.floors[activeFloorIndex]]
          : []
        : project.floors;
    return visibleFloors.flatMap((f) => detectFloorCollisions(f).records);
  }, [project.floors, floorVisibility, activeFloorIndex]);

  const handleShowNextCollision = () => {
    if (collisionRecords.length === 0) return;
    const currentIdx = selectedObject
      ? collisionRecords.findIndex(
          (r) =>
            selectedObject.kind === "furniture" &&
            r.floorId === selectedObject.floorId &&
            r.itemId === selectedObject.id
        )
      : -1;
    const next = collisionRecords[(currentIdx + 1) % collisionRecords.length];
    const nextFloorIdx = project.floors.findIndex((f) => f.id === next.floorId);
    if (nextFloorIdx >= 0 && nextFloorIdx !== activeFloorIndex) {
      setActiveFloorIndex(nextFloorIdx);
    }
    setSelectedObject({
      kind: "furniture",
      floorId: next.floorId,
      id: next.itemId,
    });
    onOpenInspector?.();
  };

  const selectedLabel = useMemo(() => {
    if (!selectedObject) return null;
    const fl = project.floors.find((f) => f.id === selectedObject.floorId);
    if (!fl) return selectedObject.kind;
    if (selectedObject.kind === "room") {
      return fl.rooms.find((r) => r.id === selectedObject.id)?.name ?? "Room";
    }
    if (selectedObject.kind === "furniture") {
      return fl.furniture.find((f) => f.id === selectedObject.id)?.name ?? "Furniture";
    }
    if (selectedObject.kind === "vehicle") {
      const v = fl.vehicles.find((x) => x.id === selectedObject.id);
      return v ? v.type.toUpperCase() : "Vehicle";
    }
    if (selectedObject.kind === "opening") {
      const o = fl.openings.find((x) => x.id === selectedObject.id);
      return o ? `${o.type} (${o.variant.replace("_", " ")})` : "Opening";
    }
    if (selectedObject.kind === "staircase") return "Staircase";
    const w = fl.walls.find((x) => x.id === selectedObject.id);
    return w ? (w.isExternal ? "External Wall" : "Internal Wall") : "Wall";
  }, [project.floors, selectedObject]);

  const isProjectEmpty = project.floors.every(
    (f) =>
      f.walls.length === 0 && f.rooms.length === 0 && f.balconies.length === 0
  );

  const showLabelHint =
    showRoomLabels && labelsMostlyHidden && cameraMode === "orbit" && !videoRendering && !isProjectEmpty;

  /** Shows the active floor alone, cut open below its ceilings, seen from above. */
  const showRoomsFromAbove = () => {
    const below = project.floors
      .slice(0, activeFloorIndex)
      .reduce((y, f) => y + f.wallHeight + f.slabThickness, 0);
    setView({
      floorVisibility: "isolated",
      sectionCutEnabled: true,
      sectionCutHeight: Number((below + 2.2).toFixed(2)),
      cameraPreset: "top",
      cameraTriggerId: cameraTriggerId + 1,
    });
    setStatusMessage("Section cut is on to show the rooms. Turn it off under Scene to close the house.");
  };

  const hasActiveHud =
    cameraMode === "walkthrough" ||
    measureMode ||
    (!videoRendering && collisionRecords.length > 0 && !isProjectEmpty);

  const dpr: [number, number] =
    renderQuality === "ultra"
      ? [1.5, 2]
      : renderQuality === "high"
      ? [1, 1.75]
      : renderQuality === "medium"
      ? [1, 1.25]
      : [0.75, 1];

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0f1012]">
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
        <ArchitecturalScene perfOpen={perfOpen} />
      </Canvas>

      <PerfOverlay open={perfOpen} quality={renderQuality} />
      {cameraMode === "tour" && !videoRendering && <TourOverlay />}

      {/* Brand & Designer Watermark Pill */}
      {settings.showViewportWatermark && (
        <div
          className={`pointer-events-none absolute top-3 left-3 z-10 items-center gap-2 rounded-sm border border-[#282b31] bg-[#0f1012]/80 px-2.5 py-1.5 shadow-lg backdrop-blur-md ${
            hasActiveHud ? "hidden sm:inline-flex" : "inline-flex"
          }`}
        >
          <span
            className="h-2 w-2 rounded-full shrink-0"
            style={{ backgroundColor: settings.brandColor || "#f59e0b" }}
          />
          <div className="leading-tight">
            <div className="font-display text-[11px] font-semibold text-[#f4f2ec]">
              {settings.brandName || "BuildReal"} {settings.brandAccentText}
              {settings.firmName ? ` • ${settings.firmName}` : ""}
            </div>
            <div className="text-[10px] text-[#c8c6be]">
              Designed by {settings.designerName || "Principal Architect"}
              {settings.designerRole ? ` (${settings.designerRole})` : ""}
            </div>
          </div>
        </div>
      )}

      {/* Non-overlapping Top-Center HUD Stack */}
      {hasActiveHud && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 flex max-w-[calc(100%-1.5rem)] flex-col items-center gap-1.5">
          {cameraMode === "walkthrough" && (
            <div className="flex items-center gap-2.5 rounded-sm border border-[var(--site-accent,#f59e0b)]/50 bg-[#0f1012]/90 px-3.5 py-1.5 text-xs text-[#f4f2ec] shadow-lg backdrop-blur-md">
              <span
                className="h-2 w-2 shrink-0 rounded-full animate-pulse"
                style={{ backgroundColor: "var(--site-accent, #f59e0b)" }}
              />
              <span className="truncate">
                <strong style={{ color: "var(--site-accent-text, #fbbf24)" }}>Walkthrough</strong>
                <span className="sm:hidden"> · WASD + drag</span>
                <span className="hidden sm:inline"> · WASD / Arrows to walk · Drag mouse to look · Doorways open for passage</span>
              </span>
              <button
                onClick={() => setView({ cameraMode: "orbit" })}
                className="pointer-events-auto shrink-0 rounded-sm bg-[#282b31] px-2 py-0.5 text-[11px] font-medium text-[#f4f2ec] hover:bg-[#3d424b] cursor-pointer"
              >
                Exit
              </button>
            </div>
          )}

          {measureMode && (
            <div className="flex items-center gap-2 rounded-sm border border-emerald-500/40 bg-[#0f1012]/90 px-3.5 py-1.5 text-xs text-emerald-300 shadow-lg backdrop-blur-md">
              <span className="truncate">
                <span className="sm:hidden">Measure active · Click 2 points</span>
                <span className="hidden sm:inline">Measurement Tool Active — Click any two 3D points to measure distance</span>
              </span>
            </div>
          )}

          {!videoRendering && collisionRecords.length > 0 && !isProjectEmpty && (
            <div className="pointer-events-auto flex items-center gap-2 rounded-sm border border-red-500/50 bg-[#1a0d0e]/92 px-3 py-1.5 text-xs text-red-100 shadow-lg backdrop-blur-md">
              <span className="h-2 w-2 shrink-0 rounded-full bg-red-500 animate-pulse" />
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400" />
              <span className="truncate font-medium">
                {collisionRecords.length} object collision{collisionRecords.length === 1 ? "" : "s"}
              </span>
              <button
                type="button"
                onClick={handleShowNextCollision}
                className="shrink-0 rounded-sm border border-red-400/40 bg-red-500/15 px-2 py-0.5 text-[11px] font-medium text-red-100 hover:bg-red-500/25 cursor-pointer"
              >
                Show
              </button>
              <button
                type="button"
                onClick={() =>
                  fixFloorCollisions(
                    floorVisibility === "isolated"
                      ? project.floors[activeFloorIndex]?.id
                      : undefined
                  )
                }
                className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-red-500 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-red-400 cursor-pointer"
              >
                <Wand2 className="h-3 w-3" />
                Fix All
              </button>
            </div>
          )}
        </div>
      )}

      {/* Room labels are on, but the closed house hides the rooms */}
      {showLabelHint && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-20 inline-flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-sm border border-[#3d424b] bg-[#0f1012]/92 px-3 py-1.5 text-xs text-[#f4f2ec] shadow-2xl backdrop-blur-md ${
            selectedObject ? "bottom-16" : "bottom-4"
          }`}
        >
          <span className="truncate">Rooms are hidden by the walls and roof</span>
          <button
            type="button"
            onClick={showRoomsFromAbove}
            className="shrink-0 rounded-sm border border-[#3d424b] bg-[#282b31] px-2 py-0.5 text-[11px] font-medium text-[#f4f2ec] hover:bg-[#3d424b] cursor-pointer"
          >
            Show rooms from above
          </button>
        </div>
      )}

      {/* 3D Selection HUD Pill */}
      {selectedObject && !isProjectEmpty && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 inline-flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-sm border border-[#3d424b] bg-[#0f1012]/92 px-3 py-1.5 text-xs shadow-2xl backdrop-blur-md">
          <span
            className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: "var(--site-accent-text, #fbbf24)" }}
          >
            {selectedObject.kind}
          </span>
          <span className="h-3 w-px shrink-0 bg-[#3d424b]" />
          <span className="truncate font-medium text-[#f4f2ec]">{selectedLabel}</span>
          {onOpenInspector && (
            <button
              type="button"
              onClick={onOpenInspector}
              className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-[#3d424b] bg-[#16181c] px-2 py-0.5 text-[11px] font-medium text-[#f4f2ec] hover:bg-[#1d2026] cursor-pointer"
            >
              <SlidersHorizontal className="h-3 w-3" />
              Inspect
            </button>
          )}
          <button
            type="button"
            onClick={() => setSelectedObject(null)}
            aria-label="Deselect object"
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm text-[#8f8e87] hover:bg-[#1d2026] hover:text-[#f4f2ec] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Empty Building Site Quick-Start Card */}
      {isProjectEmpty && (
        <div className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 z-10 w-[min(92%,460px)]">
          <div className="pointer-events-auto flex flex-col items-center gap-2.5 rounded-sm border border-[#3d424b] bg-[#0f1012]/90 px-5 py-4 text-center shadow-2xl backdrop-blur-md">
            <div>
              <div className="font-display text-xs font-semibold text-[#f4f2ec]">
                Empty Building Site — Ready to Build From Scratch
              </div>
              <p className="text-[11px] text-[#8f8e87] mt-0.5">
                Draft walls and rooms in the 2D blueprint editor or upload an existing floor plan to generate your 3D house.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={() => setShow2DEditor(true)}
                style={{
                  backgroundColor: "var(--site-accent, #f59e0b)",
                  color: "var(--site-accent-ink, #111214)",
                }}
                className="inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                Draw Plan From Scratch (2D)
              </button>
              <button
                onClick={() =>
                  onOpenUploadPanel
                    ? onOpenUploadPanel()
                    : setActiveSidebarTab("upload")
                }
                className="inline-flex items-center gap-1.5 rounded-sm border border-[#3d424b] bg-[#16181c] px-3 py-1.5 text-xs font-medium text-[#f4f2ec] hover:bg-[#1d2026] transition-colors cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
                Upload 2D Floor Plan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
