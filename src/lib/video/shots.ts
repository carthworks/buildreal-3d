import * as THREE from "three";

export interface SceneFrame {
  center: THREE.Vector3;
  size: THREE.Vector3;
  /** Ground level of the building. */
  minY: number;
}

export interface CameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

const deg = THREE.MathUtils.degToRad;
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

export function sceneFrameFromObject(obj: THREE.Object3D | null): SceneFrame {
  const box = new THREE.Box3();
  if (obj) box.setFromObject(obj);
  if (!obj || box.isEmpty()) {
    box.set(new THREE.Vector3(-6, 0, -5), new THREE.Vector3(6, 6, 5));
  }
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  return { center, size, minY: box.min.y };
}

/** Vertical field of view per aspect: tall frames get a wider lens. */
export function fovForAspect(aspect: number): number {
  if (aspect < 0.7) return 52;
  if (aspect < 1.05) return 44;
  return 38;
}

/**
 * Camera distance that keeps the house in frame for this lens and aspect.
 * In tall frames the sides may crop slightly, so the house still fills the frame.
 */
export function fitDistance(frame: SceneFrame, fovDeg: number, aspect: number, elevationDeg: number): number {
  const vHalf = deg(fovDeg) / 2;
  const hHalf = Math.atan(Math.tan(vHalf) * aspect);
  const horizRadius = Math.hypot(frame.size.x, frame.size.z) / 2;
  const sideCrop = aspect < 0.7 ? 0.78 : aspect < 1.05 ? 0.92 : 1;
  const vertExtent =
    (frame.size.y / 2) * Math.cos(deg(elevationDeg)) + horizRadius * Math.sin(deg(elevationDeg));
  const dH = (horizRadius * sideCrop) / Math.tan(hHalf);
  const dV = vertExtent / Math.tan(vHalf);
  return Math.max(dH, dV) * 1.12 + horizRadius * 0.35;
}

function lookTarget(frame: SceneFrame): THREE.Vector3 {
  return new THREE.Vector3(frame.center.x, frame.minY + frame.size.y * 0.38, frame.center.z);
}

function onSphere(target: THREE.Vector3, distance: number, azimuth: number, elevationDeg: number): THREE.Vector3 {
  const el = deg(elevationDeg);
  return new THREE.Vector3(
    target.x + distance * Math.cos(el) * Math.sin(azimuth),
    target.y + distance * Math.sin(el),
    target.z + distance * Math.cos(el) * Math.cos(azimuth)
  );
}

/** Azimuth (radians) of a camera position around the house, so shots start from the user's view. */
export function azimuthOf(position: THREE.Vector3, frame: SceneFrame): number {
  return Math.atan2(position.x - frame.center.x, position.z - frame.center.z);
}

/** Drone orbit: one full turn, gently descending, easing in and out. */
export function droneOrbitPose(frame: SceneFrame, aspect: number, startAzimuth: number, t: number): CameraPose {
  const fov = fovForAspect(aspect);
  const elevation = 30 - 8 * t; // 30° → 22°
  const distance = fitDistance(frame, fov, aspect, 30);
  const target = lookTarget(frame);
  const azimuth = startAzimuth + Math.PI * 2 * easeInOutSine(t);
  return { position: onSphere(target, distance, azimuth, elevation), target, fov };
}

/** Day to night: low three-quarter view with a slow push-in. */
export function dayNightPose(frame: SceneFrame, aspect: number, startAzimuth: number, t: number): CameraPose {
  const fov = fovForAspect(aspect);
  const base = fitDistance(frame, fov, aspect, 12);
  const distance = base * (1.2 - 0.14 * easeInOutSine(t));
  const target = lookTarget(frame);
  // Slight drift sideways so the shot feels alive.
  const azimuth = startAzimuth + deg(-6 + 12 * easeInOutSine(t));
  return { position: onSphere(target, distance, azimuth, 12), target, fov };
}
