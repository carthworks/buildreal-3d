"use client";

import { useEffect } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { tourPoseAt } from "@/lib/tour/planTour";
import { useTourStore } from "@/store/useTourStore";

/** Field of view for walking inside rooms: wider than the default, like a phone camera. */
function tourFov(aspect: number): number {
  return aspect < 1 ? 74 : aspect < 1.4 ? 66 : 60;
}

/**
 * Moves the camera along the planned tour while it plays.
 * Lives inside the Canvas; the controls are drawn by TourOverlay.
 */
export function GuidedTourCamera() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);

  // Wider lens during the tour; put the old one back afterwards.
  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const prevFov = camera.fov;
    const prevNear = camera.near;
    camera.near = 0.05;
    camera.fov = tourFov(size.width / Math.max(1, size.height));
    camera.updateProjectionMatrix();
    return () => {
      camera.fov = prevFov;
      camera.near = prevNear;
      camera.updateProjectionMatrix();
    };
  }, [camera, size.width, size.height]);

  const target = new THREE.Vector3();
  useFrame((_, delta) => {
    const st = useTourStore.getState();
    if (!st.active || !st.plan) return;
    let t = st.time;
    if (st.playing) {
      t = Math.min(st.plan.duration, t + Math.min(delta, 0.1));
      if (t >= st.plan.duration) st.setPlaying(false);
      st.setTime(t);
    }
    const pose = tourPoseAt(st.plan, t);
    camera.position.set(pose.position[0], pose.position[1], pose.position[2]);
    camera.lookAt(target.set(pose.target[0], pose.target[1], pose.target[2]));
  });

  return null;
}
