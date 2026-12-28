"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useBuildingStore } from "@/store/useBuildingStore";
import { Bounds2D, FloorData } from "@/types/building";

interface CameraAndWalkthroughProps {
  buildingBounds: Bounds2D;
  totalHeight: number;
  activeFloor: FloorData;
  activeFloorY: number;
}

/**
 * Checks whether a 2D point collides with any solid wall segment on the active floor,
 * allowing passage cleanly through any Door opening!
 */
function collidesWithWalls(
  x: number,
  z: number,
  floor: FloorData,
  playerRadius = 0.28
): boolean {
  for (const wall of floor.walls) {
    const dx = wall.end[0] - wall.start[0];
    const dz = wall.end[1] - wall.start[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;

    const ux = dx / len;
    const uz = dz / len;
    const relX = x - wall.start[0];
    const relZ = z - wall.start[1];
    const proj = relX * ux + relZ * uz;
    if (proj < -playerRadius || proj > len + playerRadius) continue;

    const perp = Math.abs(relX * -uz + relZ * ux);
    if (perp > wall.thickness / 2 + playerRadius) continue;

    // Check if player is walking through an open doorway along this wall
    const doorPass = floor.openings.some((op) => {
      if (op.wallId !== wall.id || op.type !== "door") return false;
      const half = op.width / 2 - 0.1;
      return proj >= op.offset - half && proj <= op.offset + half;
    });
    if (!doorPass) {
      return true;
    }
  }
  return false;
}

export const CameraAndWalkthrough: React.FC<CameraAndWalkthroughProps> = ({
  buildingBounds,
  totalHeight,
  activeFloor,
  activeFloorY,
}) => {
  const { camera, gl } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const cameraMode = useBuildingStore((s) => s.view.cameraMode);
  const cameraPreset = useBuildingStore((s) => s.view.cameraPreset);
  const cameraTriggerId = useBuildingStore((s) => s.view.cameraTriggerId);
  const zoomDelta = useBuildingStore((s) => s.view.zoomDelta);
  const zoomTriggerId = useBuildingStore((s) => s.view.zoomTriggerId);

  const cx = (buildingBounds.minX + buildingBounds.maxX) / 2;
  const cz = (buildingBounds.minZ + buildingBounds.maxZ) / 2;
  const span = Math.max(
    buildingBounds.maxX - buildingBounds.minX,
    buildingBounds.maxZ - buildingBounds.minZ,
    10
  );

  // Walkthrough keyboard + mouse-drag look state
  const keysRef = useRef<Record<string, boolean>>({});
  const yawRef = useRef(0);
  const pitchRef = useRef(0);
  const isLookingRef = useRef(false);
  const lastMouseRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Apply Camera Presets
  useEffect(() => {
    if (cameraMode !== "orbit") return;
    const target = new THREE.Vector3(cx, Math.max(1.5, totalHeight * 0.35), cz);
    const pos = new THREE.Vector3();

    switch (cameraPreset) {
      case "exterior":
        pos.set(
          cx + span * 1.15,
          Math.min(5.6, totalHeight * 0.52 + 1.65),
          cz + span * 1.45
        );
        target.set(cx, totalHeight * 0.4, cz);
        break;
      case "interior": {
        const living =
          activeFloor.rooms.find((r) => r.type === "living") ??
          activeFloor.rooms[0];
        if (living) {
          const rx = (living.bounds.minX + living.bounds.maxX) / 2;
          const rz = (living.bounds.minZ + living.bounds.maxZ) / 2;
          pos.set(rx - 0.8, activeFloorY + 1.65, rz + 1.2);
          target.set(rx + 1.2, activeFloorY + 1.35, rz - 1.2);
        } else {
          pos.set(cx, activeFloorY + 1.7, cz + 2);
        }
        break;
      }
      case "top":
        pos.set(cx, totalHeight + span * 1.55, cz + 0.01);
        target.set(cx, 0, cz);
        break;
      case "front":
        pos.set(cx, totalHeight * 0.52 + 1.2, cz + span * 1.65);
        break;
      case "side":
        pos.set(cx + span * 1.65, totalHeight * 0.52 + 1.2, cz);
        break;
      case "isometric":
        pos.set(cx - span * 1.15, totalHeight + span * 0.95, cz + span * 1.15);
        break;
    }

    camera.position.copy(pos);
    camera.lookAt(target);
    if (controlsRef.current) {
      controlsRef.current.target.copy(target);
      controlsRef.current.update();
    }
  }, [cameraPreset, cameraTriggerId, cameraMode, camera, cx, cz, span, totalHeight, activeFloor, activeFloorY]);

  // Handle bottom-toolbar zoom triggers
  useEffect(() => {
    if (zoomTriggerId === 0 || !controlsRef.current) return;
    const target = controlsRef.current.target;
    const dir = camera.position.clone().sub(target);
    const factor = zoomDelta > 0 ? 0.82 : 1.22;
    dir.multiplyScalar(factor);
    if (dir.length() > 2.2 && dir.length() < 90) {
      camera.position.copy(target).add(dir);
      controlsRef.current.update();
    }
  }, [zoomTriggerId, zoomDelta, camera]);

  // Enter First-Person Walkthrough mode
  useEffect(() => {
    if (cameraMode !== "walkthrough") return;
    const living =
      activeFloor.rooms.find((r) => r.type === "living") ??
      activeFloor.rooms[0];
    const startX = living
      ? (living.bounds.minX + living.bounds.maxX) / 2
      : cx;
    const startZ = living
      ? (living.bounds.minZ + living.bounds.maxZ) / 2 + 0.6
      : cz + 3;
    camera.position.set(startX, activeFloorY + 1.62, startZ);
    yawRef.current = 0;
    pitchRef.current = 0;

    const dom = gl.domElement;
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    const onMouseDown = (e: MouseEvent) => {
      isLookingRef.current = true;
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
    };
    const onMouseUp = () => {
      isLookingRef.current = false;
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!isLookingRef.current) return;
      const dx = e.clientX - lastMouseRef.current.x;
      const dy = e.clientY - lastMouseRef.current.y;
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
      yawRef.current -= dx * 0.0045;
      pitchRef.current = Math.max(
        -1.15,
        Math.min(1.15, pitchRef.current - dy * 0.0038)
      );
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    dom.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("mousemove", onMouseMove);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      dom.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("mousemove", onMouseMove);
      keysRef.current = {};
    };
  }, [cameraMode, activeFloor, activeFloorY, camera, cx, cz, gl]);

  // First-person movement & collision loop
  useFrame((_, delta) => {
    if (cameraMode !== "walkthrough") return;

    const euler = new THREE.Euler(pitchRef.current, yawRef.current, 0, "YXZ");
    camera.quaternion.setFromEuler(euler);

    const speed = (keysRef.current["ShiftLeft"] ? 5.2 : 3.2) * Math.min(delta, 0.05);
    const forward = new THREE.Vector3(0, 0, -1).applyEuler(
      new THREE.Euler(0, yawRef.current, 0)
    );
    const right = new THREE.Vector3(1, 0, 0).applyEuler(
      new THREE.Euler(0, yawRef.current, 0)
    );

    const move = new THREE.Vector3();
    if (keysRef.current["KeyW"] || keysRef.current["ArrowUp"]) move.add(forward);
    if (keysRef.current["KeyS"] || keysRef.current["ArrowDown"]) move.sub(forward);
    if (keysRef.current["KeyD"] || keysRef.current["ArrowRight"]) move.add(right);
    if (keysRef.current["KeyA"] || keysRef.current["ArrowLeft"]) move.sub(right);

    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed);
      const nextX = camera.position.x + move.x;
      const nextZ = camera.position.z + move.z;

      // Sliding collision resolution independently per axis
      if (!collidesWithWalls(nextX, camera.position.z, activeFloor)) {
        camera.position.x = nextX;
      }
      if (!collidesWithWalls(camera.position.x, nextZ, activeFloor)) {
        camera.position.z = nextZ;
      }
    }
    camera.position.y = activeFloorY + 1.62;
  });

  // The walkthrough and the guided tour drive the camera themselves.
  if (cameraMode !== "orbit") return null;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={2.2}
      maxDistance={72}
      maxPolarAngle={Math.PI / 2 - 0.03}
    />
  );
};
