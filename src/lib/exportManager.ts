"use client";

import * as THREE from "three";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useBuildingStore } from "@/store/useBuildingStore";
import { drawPlanMiniature, hasPlan, miniatureHeightFor, planFloors } from "@/lib/planMiniature";

export interface RenderExportOptions {
  /** Add a 2D floor plan miniature to the image/sheet (default true). */
  includePlan?: boolean;
}

/** Direct access to the live 3D renderer, used by the video renderer. */
export interface SceneRenderContext {
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
  /** Pause ("never") or resume ("always") the viewport's own render loop. */
  setFrameloop: (mode: "always" | "demand" | "never") => void;
}

export interface SceneExportHandles {
  getBuildingGroup: () => THREE.Object3D | null;
  getFloorGroup: (floorId: string) => THREE.Object3D | null;
  captureScreenshot: () => string | null;
  getRenderContext?: () => SceneRenderContext | null;
}

let activeHandles: SceneExportHandles | null = null;

export function registerSceneExportHandles(handles: SceneExportHandles | null) {
  activeHandles = handles;
}

export function getSceneExportHandles(): SceneExportHandles | null {
  return activeHandles;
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

function loadImage(src: string, crossOrigin = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export interface CapturedPng {
  blob: Blob;
  url: string;
  filename: string;
}

export async function captureHighResPNG(
  fileName: string,
  options: RenderExportOptions = {}
): Promise<CapturedPng | null> {
  if (!activeHandles) return null;
  const rawDataUrl = activeHandles.captureScreenshot();
  if (!rawDataUrl) return null;

  const baseImg = await loadImage(rawDataUrl).catch(() => null);
  if (!baseImg) return null;

  const w = baseImg.naturalWidth || 1280;
  const h = baseImg.naturalHeight || 720;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(baseImg, 0, 0, w, h);

  const settings = useSettingsStore.getState().settings;
  const project = useBuildingStore.getState().project;
  const view = useBuildingStore.getState().view;

  if (settings.showViewportWatermark) {
    const s = Math.max(0.85, Math.min(2.0, w / 1100));
    const accent = settings.brandColor || "#f59e0b";
    const brandFull = `${settings.brandName || "BuildReal"} ${
      settings.brandAccentText || ""
    }`.trim();

    // Load optional logo safely before drawing
    let logoImg: HTMLImageElement | null = null;
    if (settings.logoDataUrl?.trim()) {
      logoImg = await loadImage(settings.logoDataUrl.trim(), true).catch(
        () => null
      );
    }

    // 1. Top-Left Brand Pill Badge
    const pad = Math.round(18 * s);
    const badgeH = Math.round(52 * s);
    const iconBox = Math.round(34 * s);
    ctx.save();
    ctx.font = `700 ${Math.round(15 * s)}px Inter, system-ui, sans-serif`;
    const brandW = ctx.measureText(brandFull).width;
    ctx.font = `600 ${Math.round(10 * s)}px Inter, system-ui, sans-serif`;
    const tagText = (settings.brandTagline || "ArchViz Studio").toUpperCase();
    const tagW = ctx.measureText(tagText).width;
    const pillW = Math.round(
      iconBox + Math.max(brandW, tagW) + 34 * s
    );

    drawRoundedRect(ctx, pad, pad, pillW, badgeH, 10 * s);
    ctx.fillStyle = "rgba(9, 11, 16, 0.84)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = Math.max(1, 1.2 * s);
    ctx.stroke();

    // Accent left stripe inside badge
    drawRoundedRect(ctx, pad, pad, 4 * s, badgeH, 2 * s);
    ctx.fillStyle = accent;
    ctx.fill();

    const iconX = pad + Math.round(11 * s);
    const iconY = pad + Math.round((badgeH - iconBox) / 2);

    let drewLogo = false;
    if (logoImg) {
      try {
        ctx.save();
        drawRoundedRect(ctx, iconX, iconY, iconBox, iconBox, 6 * s);
        ctx.clip();
        ctx.drawImage(logoImg, iconX, iconY, iconBox, iconBox);
        ctx.restore();
        drewLogo = true;
      } catch {
        drewLogo = false;
      }
    }
    if (!drewLogo) {
      drawRoundedRect(ctx, iconX, iconY, iconBox, iconBox, 6 * s);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.fillStyle = "#09090b";
      ctx.font = `800 ${Math.round(14 * s)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const initials = (settings.brandName || "BR")
        .replace(/[^a-zA-Z0-9]/g, "")
        .slice(0, 2)
        .toUpperCase();
      ctx.fillText(initials || "BR", iconX + iconBox / 2, iconY + iconBox / 2);
    }

    const textX = iconX + iconBox + Math.round(10 * s);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `700 ${Math.round(15 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = "#f8fafc";
    const namePart = settings.brandName || "BuildReal";
    ctx.fillText(namePart, textX, pad + Math.round(23 * s));
    if (settings.brandAccentText) {
      const namePartW = ctx.measureText(namePart + " ").width;
      ctx.fillStyle = accent;
      ctx.fillText(
        settings.brandAccentText,
        textX + namePartW,
        pad + Math.round(23 * s)
      );
    }

    ctx.font = `600 ${Math.round(9.5 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(tagText, textX, pad + Math.round(39 * s));
    ctx.restore();

    // 2. Bottom Architectural Presentation Footer Bar
    const footerH = Math.round(78 * s);
    const fy = h - footerH;
    ctx.save();
    const grad = ctx.createLinearGradient(0, fy, 0, h);
    grad.addColorStop(0, "rgba(9, 11, 16, 0.80)");
    grad.addColorStop(1, "rgba(9, 11, 16, 0.94)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, fy, w, footerH);

    // Thin top accent hairline
    ctx.fillStyle = accent;
    ctx.fillRect(0, fy, w, Math.max(1.5, 2 * s));

    // Left block: Project Name & Scene Summary
    const totalRooms = project.floors.reduce(
      (sum, f) => sum + f.rooms.length,
      0
    );
    const metaSummary = `${project.floors.length} Floor${
      project.floors.length > 1 ? "s" : ""
    }  •  ${totalRooms} Rooms  •  ${view.cameraPreset.toUpperCase()} View  •  ${project.lighting.preset.toUpperCase()} Lighting`;

    ctx.textAlign = "left";
    ctx.fillStyle = "#f8fafc";
    ctx.font = `700 ${Math.round(15 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(project.name, pad, fy + Math.round(29 * s));

    ctx.fillStyle = "#cbd5e1";
    ctx.font = `500 ${Math.round(11 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(metaSummary, pad, fy + Math.round(50 * s));

    // Right block: Firm, License, Designer Credit & Contact Details
    ctx.textAlign = "right";
    const rightX = w - pad;

    const firmLine = [
      settings.firmName || brandFull,
      settings.licenseNumber ? `Lic: ${settings.licenseNumber}` : "",
    ]
      .filter(Boolean)
      .join("  •  ");

    const designerLine =
      settings.footerCreditText?.trim() ||
      `Designed by ${settings.designerName || "Principal Architect"}${
        settings.designerRole ? ` (${settings.designerRole})` : ""
      }`;

    const dateStr = new Date().toLocaleDateString();
    const contactLine = [
      settings.location,
      settings.phone,
      settings.email,
      settings.website,
      dateStr,
    ]
      .filter(Boolean)
      .join("  •  ");

    ctx.fillStyle = "#f8fafc";
    ctx.font = `700 ${Math.round(13 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(firmLine, rightX, fy + Math.round(25 * s));

    ctx.fillStyle = accent;
    ctx.font = `600 ${Math.round(11.5 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(designerLine, rightX, fy + Math.round(44 * s));

    ctx.fillStyle = "#94a3b8";
    ctx.font = `500 ${Math.round(10 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(contactLine, rightX, fy + Math.round(62 * s));
    ctx.restore();
  }

  // Floor plan miniature: bottom-right, above the footer bar when there is one.
  if (options.includePlan !== false) {
    const floor =
      project.floors[view.activeFloorIndex] && hasPlan(project.floors[view.activeFloorIndex])
        ? project.floors[view.activeFloorIndex]
        : planFloors(project, 1)[0];
    if (floor) {
      const s = Math.max(0.85, Math.min(2.0, w / 1100));
      const margin = Math.round(18 * s);
      const footerH = settings.showViewportWatermark ? Math.round(78 * s) : 0;
      const boxW = Math.round(Math.min(Math.max(w * 0.24, 240), 620));
      const maxH = Math.round((h - footerH) * 0.5);
      const boxH = Math.min(maxH, miniatureHeightFor(floor, boxW));
      drawPlanMiniature(
        ctx,
        { x: w - margin - boxW, y: h - footerH - margin - boxH, w: boxW, h: boxH },
        floor,
        { accent: settings.brandColor || "#f59e0b", shadow: true, labelMode: "names" }
      );
    }
  }

  let blob: Blob | null = null;
  try {
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png", 1.0)
    );
  } catch {
    blob = null;
  }

  if (!blob) {
    // Fallback if a cross-origin logo tainted the canvas
    ctx.drawImage(baseImg, 0, 0, w, h);
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png", 1.0)
    );
  }

  if (!blob) return null;
  const filename = `${fileName}.png`;
  const url = URL.createObjectURL(blob);
  return { blob, url, filename };
}

export async function exportHighResPNG(
  fileName: string,
  options: RenderExportOptions = {}
): Promise<boolean> {
  const captured = await captureHighResPNG(fileName, options);
  if (!captured) return false;
  const a = document.createElement("a");
  a.href = captured.url;
  a.download = captured.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(captured.url), 1000);
  return true;
}

/**
 * Pure-TS PDF 1.4 binary builder embedding a high-res JPEG canvas image via /DCTDecode.
 */
function canvasToPdfBlob(
  sourceCanvas: HTMLCanvasElement,
  pageWidthPt = 841.89,
  pageHeightPt = 595.28
): Blob {
  // Flatten onto opaque white canvas to guarantee clean RGB JPEG encoding
  const flatCanvas = document.createElement("canvas");
  flatCanvas.width = sourceCanvas.width;
  flatCanvas.height = sourceCanvas.height;
  const fctx = flatCanvas.getContext("2d")!;
  fctx.fillStyle = "#ffffff";
  fctx.fillRect(0, 0, flatCanvas.width, flatCanvas.height);
  fctx.drawImage(sourceCanvas, 0, 0);

  const jpegDataUrl = flatCanvas.toDataURL("image/jpeg", 0.94);
  const base64 = jpegDataUrl.split(",")[1] || "";
  const binStr = atob(base64);
  const jpegBytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    jpegBytes[i] = binStr.charCodeAt(i);
  }

  const pxW = flatCanvas.width;
  const pxH = flatCanvas.height;
  const scale = Math.min(pageWidthPt / pxW, pageHeightPt / pxH);
  const drawW = (pxW * scale).toFixed(2);
  const drawH = (pxH * scale).toFixed(2);
  const offX = ((pageWidthPt - pxW * scale) / 2).toFixed(2);
  const offY = ((pageHeightPt - pxH * scale) / 2).toFixed(2);

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const pushStr = (s: string) => {
    const b = enc.encode(s);
    chunks.push(b);
    offset += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    offset += b.length;
  };

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");
  const offsets: number[] = [0];

  offsets.push(offset);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  offsets.push(offset);
  pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  offsets.push(offset);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidthPt.toFixed(
      2
    )} ${pageHeightPt.toFixed(
      2
    )}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  offsets.push(offset);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream\nendobj\n");

  const contentStream = `q ${drawW} 0 0 ${drawH} ${offX} ${offY} cm /Im0 Do Q\n`;
  offsets.push(offset);
  pushStr(
    `5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
  );

  const xrefOffset = offset;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return new Blob([out], { type: "application/pdf" });
}

export function exportCanvasAsPDF(
  canvas: HTMLCanvasElement,
  fileName: string
): boolean {
  try {
    const blob = canvasToPdfBlob(canvas, 841.89, 595.28);
    triggerDownload(blob, `${fileName}.pdf`);
    return true;
  } catch {
    return false;
  }
}

/**
 * Generates a publication-grade Landscape A4 Architectural Presentation Sheet (.PDF)
 * featuring the branded header, framed 3D render, building specifications, and designer title block.
 */
export async function exportBrandedPresentationPDF(
  fileName: string,
  options: RenderExportOptions = {}
): Promise<boolean> {
  if (!activeHandles) return false;
  const rawDataUrl = activeHandles.captureScreenshot();
  if (!rawDataUrl) return false;

  const baseImg = await loadImage(rawDataUrl).catch(() => null);
  if (!baseImg) return false;

  const W = 1684;
  const H = 1190;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  const settings = useSettingsStore.getState().settings;
  const project = useBuildingStore.getState().project;
  const view = useBuildingStore.getState().view;
  const accent = settings.brandColor || "#f59e0b";
  const brandFull = `${settings.brandName || "BuildReal"} ${
    settings.brandAccentText || ""
  }`.trim();

  // Sheet background
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, W, H);

  // Outer architectural border frame
  const margin = 36;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 3;
  ctx.strokeRect(margin, margin, W - margin * 2, H - margin * 2);

  // Top Header Strip
  const headerH = 92;
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(margin, margin, W - margin * 2, headerH);
  ctx.fillStyle = accent;
  ctx.fillRect(margin, margin + headerH - 4, W - margin * 2, 4);

  let logoImg: HTMLImageElement | null = null;
  if (settings.logoDataUrl?.trim()) {
    logoImg = await loadImage(settings.logoDataUrl.trim(), true).catch(
      () => null
    );
  }

  const iconSize = 54;
  const iconX = margin + 22;
  const iconY = margin + 17;
  let drewLogo = false;
  if (logoImg) {
    try {
      ctx.save();
      drawRoundedRect(ctx, iconX, iconY, iconSize, iconSize, 8);
      ctx.clip();
      ctx.drawImage(logoImg, iconX, iconY, iconSize, iconSize);
      ctx.restore();
      drewLogo = true;
    } catch {
      drewLogo = false;
    }
  }
  if (!drewLogo) {
    drawRoundedRect(ctx, iconX, iconY, iconSize, iconSize, 8);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = "#09090b";
    ctx.font = "800 22px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const initials = (settings.brandName || "BR")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 2)
      .toUpperCase();
    ctx.fillText(initials || "BR", iconX + iconSize / 2, iconY + iconSize / 2);
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 24px Inter, system-ui, sans-serif";
  const namePart = settings.brandName || "BuildReal";
  ctx.fillText(namePart, iconX + iconSize + 18, margin + 45);
  if (settings.brandAccentText) {
    const nw = ctx.measureText(namePart + " ").width;
    ctx.fillStyle = accent;
    ctx.fillText(settings.brandAccentText, iconX + iconSize + 18 + nw, margin + 45);
  }
  ctx.fillStyle = "#94a3b8";
  ctx.font = "600 13px Inter, system-ui, sans-serif";
  ctx.fillText(
    (settings.brandTagline || "ArchViz Studio").toUpperCase(),
    iconX + iconSize + 18,
    margin + 67
  );

  // Header Right: Project Name & Date
  ctx.textAlign = "right";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 22px Inter, system-ui, sans-serif";
  ctx.fillText(project.name, W - margin - 24, margin + 44);
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "500 13px monospace";
  ctx.fillText(
    `ARCHITECTURAL PRESENTATION SHEET  •  ${new Date().toLocaleDateString()}`,
    W - margin - 24,
    margin + 67
  );

  // Center Framed 3D Render Area
  const footerH = 196;
  const imgAreaX = margin + 20;
  const imgAreaY = margin + headerH + 18;
  const imgAreaH = H - margin * 2 - headerH - footerH - 36;
  // Plan column to the right of the render: one card per floor (up to 3).
  const plans = options.includePlan === false ? [] : planFloors(project, 3);
  const planColW = plans.length ? Math.round((W - margin * 2 - 40) * 0.27) : 0;
  const planGap = plans.length ? 16 : 0;
  const imgAreaW = W - margin * 2 - 40 - planColW - planGap;

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(imgAreaX, imgAreaY, imgAreaW, imgAreaH);

  const imgRatio = baseImg.naturalWidth / Math.max(1, baseImg.naturalHeight);
  const boxRatio = imgAreaW / Math.max(1, imgAreaH);
  let drawW = imgAreaW;
  let drawH = imgAreaH;
  let drawX = imgAreaX;
  let drawY = imgAreaY;
  if (imgRatio > boxRatio) {
    drawH = imgAreaW / imgRatio;
    drawY = imgAreaY + (imgAreaH - drawH) / 2;
  } else {
    drawW = imgAreaH * imgRatio;
    drawX = imgAreaX + (imgAreaW - drawW) / 2;
  }
  ctx.drawImage(baseImg, drawX, drawY, drawW, drawH);
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 2;
  ctx.strokeRect(imgAreaX, imgAreaY, imgAreaW, imgAreaH);

  if (plans.length) {
    const colX = imgAreaX + imgAreaW + planGap;
    const gap = 12;
    const cardH = Math.floor((imgAreaH - gap * (plans.length - 1)) / plans.length);
    plans.forEach((f, i) => {
      drawPlanMiniature(
        ctx,
        { x: colX, y: imgAreaY + i * (cardH + gap), w: planColW, h: cardH },
        f,
        { title: `${f.name} plan`, accent }
      );
    });
  }

  // Bottom Specification & Formal Title Block Strip
  const footY = H - margin - footerH;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(margin, footY, W - margin * 2, footerH);
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(margin, footY);
  ctx.lineTo(W - margin, footY);
  ctx.stroke();

  const splitX = Math.round(W * 0.56);
  ctx.beginPath();
  ctx.moveTo(splitX, footY);
  ctx.lineTo(splitX, H - margin);
  ctx.stroke();

  // Left: Building Specifications & Room Schedule
  const totalRooms = project.floors.reduce((sum, f) => sum + f.rooms.length, 0);
  const totalWalls = project.floors.reduce((sum, f) => sum + f.walls.length, 0);
  const totalSqFt = Math.round(
    project.floors.reduce(
      (sum, f) =>
        sum +
        f.rooms.reduce((rs, r) => {
          const wFt = (r.bounds.maxX - r.bounds.minX) / 0.3048;
          const dFt = (r.bounds.maxZ - r.bounds.minZ) / 0.3048;
          return rs + wFt * dFt;
        }, 0),
      0
    )
  );
  const roomNames = project.floors
    .flatMap((f) => f.rooms.map((r) => r.name))
    .slice(0, 8)
    .join(", ");

  ctx.textAlign = "left";
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 15px Inter, system-ui, sans-serif";
  ctx.fillText("PROJECT SPECIFICATIONS", margin + 22, footY + 32);

  ctx.fillStyle = "#334155";
  ctx.font = "600 13.5px Inter, system-ui, sans-serif";
  ctx.fillText(
    `Levels: ${project.floors.length} Floor(s)   •   Approx. Built-Up: ${totalSqFt.toLocaleString()} sq ft   •   Rooms: ${totalRooms}   •   Walls: ${totalWalls}`,
    margin + 22,
    footY + 62
  );
  ctx.fillText(
    `Exterior Cladding: ${project.exterior.wallMaterial.toUpperCase()}   •   Roof: ${project.exterior.roofStyle.replace(
      "_",
      " "
    ).toUpperCase()}   •   View: ${view.cameraPreset.toUpperCase()} (${project.lighting.preset.toUpperCase()})`,
    margin + 22,
    footY + 88
  );
  ctx.fillStyle = "#475569";
  ctx.font = "500 12.5px Inter, system-ui, sans-serif";
  ctx.fillText(
    `Spaces: ${roomNames || "Custom Architectural Layout"}`,
    margin + 22,
    footY + 118
  );
  ctx.fillStyle = "#64748b";
  ctx.font = "500 11.5px monospace";
  ctx.fillText(
    `Generated by ${brandFull} Architectural Visualization Studio`,
    margin + 22,
    footY + 158
  );

  // Right: Formal Architectural Title Block
  const tx = splitX + 24;
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 16px Inter, system-ui, sans-serif";
  ctx.fillText(
    settings.firmName || brandFull,
    tx,
    footY + 34
  );

  ctx.fillStyle = "#b45309";
  ctx.font = "700 15px Inter, system-ui, sans-serif";
  ctx.fillText(
    settings.footerCreditText?.trim() ||
      `Designed by ${settings.designerName || "Principal Architect"}${
        settings.designerRole ? ` — ${settings.designerRole}` : ""
      }`,
    tx,
    footY + 64
  );

  ctx.fillStyle = "#334155";
  ctx.font = "500 13px Inter, system-ui, sans-serif";
  if (settings.licenseNumber || settings.location) {
    ctx.fillText(
      [
        settings.licenseNumber ? `License / Reg: ${settings.licenseNumber}` : "",
        settings.location,
      ]
        .filter(Boolean)
        .join("   •   "),
      tx,
      footY + 94
    );
  }
  const contactStr = [settings.phone, settings.email, settings.website]
    .filter(Boolean)
    .join("   •   ");
  if (contactStr) {
    ctx.fillStyle = "#475569";
    ctx.font = "500 12.5px Inter, system-ui, sans-serif";
    ctx.fillText(contactStr, tx, footY + 122);
  }
  ctx.fillStyle = "#64748b";
  ctx.font = "600 11.5px monospace";
  ctx.fillText(
    `DRAWING NO: A-101   •   SHEET: ${plans.length ? "3D PERSPECTIVE + PLANS" : "3D PERSPECTIVE"}   •   DATE: ${new Date().toLocaleDateString()}`,
    tx,
    footY + 158
  );

  try {
    const pdfBlob = canvasToPdfBlob(canvas, 841.89, 595.28);
    triggerDownload(pdfBlob, `${fileName}.pdf`);
    return true;
  } catch {
    return false;
  }
}
