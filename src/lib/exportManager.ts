"use client";

import * as THREE from "three";

export interface SceneExportHandles {
  getBuildingGroup: () => THREE.Object3D | null;
  getFloorGroup: (floorId: string) => THREE.Object3D | null;
  captureScreenshot: () => string | null;
}

let activeHandles: SceneExportHandles | null = null;

export function registerSceneExportHandles(handles: SceneExportHandles | null) {
  activeHandles = handles;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportBuildingGLTF(
  fileName: string,
  binary: boolean,
  onlyFloorId?: string
): Promise<boolean> {
  if (!activeHandles) return false;
  const target = onlyFloorId
    ? activeHandles.getFloorGroup(onlyFloorId)
    : activeHandles.getBuildingGroup();
  if (!target) return false;

  const { GLTFExporter } = await import(
    "three/examples/jsm/exporters/GLTFExporter.js"
  );
  const exporter = new GLTFExporter();

  return new Promise((resolve) => {
    exporter.parse(
      target,
      (result) => {
        if (binary && result instanceof ArrayBuffer) {
          triggerDownload(
            new Blob([result], { type: "model/gltf-binary" }),
            `${fileName}.glb`
          );
        } else {
          const json = JSON.stringify(result, null, 2);
          triggerDownload(
            new Blob([json], { type: "application/json" }),
            `${fileName}.gltf`
          );
        }
        resolve(true);
      },
      () => resolve(false),
      { binary }
    );
  });
}

export async function exportBuildingOBJ(
  fileName: string,
  onlyFloorId?: string
): Promise<boolean> {
  if (!activeHandles) return false;
  const target = onlyFloorId
    ? activeHandles.getFloorGroup(onlyFloorId)
    : activeHandles.getBuildingGroup();
  if (!target) return false;

  const { OBJExporter } = await import(
    "three/examples/jsm/exporters/OBJExporter.js"
  );
  const exporter = new OBJExporter();
  const objText = exporter.parse(target);
  triggerDownload(new Blob([objText], { type: "text/plain" }), `${fileName}.obj`);
  return true;
}

export function exportHighResPNG(fileName: string): boolean {
  if (!activeHandles) return false;
  const dataUrl = activeHandles.captureScreenshot();
  if (!dataUrl) return false;
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = `${fileName}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return true;
}
