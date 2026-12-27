"use client";

import type * as THREE from "three";

/**
 * One place that draws a finished frame of the 3D view.
 *
 * When the effects pipeline is on (Medium quality and above) it renders through
 * the post-processing chain (bloom, ambient occlusion, colour grade, vignette).
 * Exports and the video renderer call this instead of `gl.render`, so the PNG,
 * PDF and MP4 look the same as the viewport.
 */
export type FrameRenderer = (camera: THREE.Camera) => void;

let active: FrameRenderer | null = null;
let shadowRefresh: (() => void) | null = null;

export function setFrameRenderer(fn: FrameRenderer | null) {
  active = fn;
}

/** Registered by the shadow updater; makes the next frame redraw shadow maps. */
export function setShadowRefresh(fn: (() => void) | null) {
  shadowRefresh = fn;
}

export function requestShadowRefresh() {
  shadowRefresh?.();
}

/** Draws one frame with every effect the current quality tier uses. */
export function renderSceneFrame(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera
) {
  // Exports must never show a stale shadow.
  gl.shadowMap.needsUpdate = true;
  if (active) active(camera);
  else gl.render(scene, camera);
}
