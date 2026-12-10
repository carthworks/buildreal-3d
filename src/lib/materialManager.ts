"use client";

import * as THREE from "three";

export interface ProceduralTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughness: number;
  metalness: number;
  bumpScale: number;
}

const textureCache = new Map<string, ProceduralTextureSet>();

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function getArchitecturalTexture(
  kind:
    | "plaster"
    | "paint"
    | "brick"
    | "stone"
    | "wood"
    | "concrete"
    | "marble"
    | "wood_plank"
    | "ceramic_tile"
    | "bathroom_tile"
    | "concrete_paver"
    | "granite"
    | "carpet"
    | "roof_tiles"
    | "grass",
  repeatX = 2,
  repeatY = 2
): ProceduralTextureSet {
  const key = `${kind}_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [c, ctx] = createCanvas(size);
  const [bc, bctx] = createCanvas(size);
  const rand = seededRand(kind.length * 919 + 42);

  let roughness = 0.78;
  let metalness = 0.02;
  let bumpScale = 0.025;

  if (kind === "plaster" || kind === "paint") {
    ctx.fillStyle = "#f2f0ec";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);
    const count = kind === "plaster" ? 3600 : 1200;
    for (let i = 0; i < count; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = Math.floor(225 + (rand() - 0.5) * (kind === "plaster" ? 26 : 10));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
      const bv = Math.floor(128 + (rand() - 0.5) * (kind === "plaster" ? 65 : 22));
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 2, 2);
    }
    roughness = kind === "plaster" ? 0.88 : 0.68;
    bumpScale = kind === "plaster" ? 0.02 : 0.008;
  } else if (kind === "brick") {
    // Running bond brick courses
    ctx.fillStyle = "#d5cfc4"; // mortar
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#262626"; // recessed mortar
    bctx.fillRect(0, 0, size, size);

    const rows = 8;
    const cols = 4;
    const rh = size / rows;
    const cw = size / cols;
    const mortar = 3;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw / 2);
      for (let col = -1; col <= cols; col++) {
        const bx = col * cw + offset + mortar / 2;
        const by = r * rh + mortar / 2;
        const shade = Math.floor(205 + (rand() - 0.5) * 44);
        ctx.fillStyle = `rgb(${shade},${Math.floor(shade * 0.84)},${Math.floor(shade * 0.78)})`;
        ctx.fillRect(bx, by, cw - mortar, rh - mortar);
        const bShade = Math.floor(185 + (rand() - 0.5) * 45);
        bctx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
        bctx.fillRect(bx, by, cw - mortar, rh - mortar);
      }
    }
    roughness = 0.86;
    bumpScale = 0.055;
  } else if (kind === "stone") {
    // Stacked architectural ashlar stone cladding
    ctx.fillStyle = "#52504c";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#282828";
    bctx.fillRect(0, 0, size, size);
    const rows = 6;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      let x = -(rand() * 35);
      while (x < size) {
        const w = 48 + rand() * 58;
        const tone = Math.floor(165 + (rand() - 0.5) * 65);
        ctx.fillStyle = `rgb(${tone},${tone - 4},${tone - 10})`;
        ctx.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
        const bt = Math.floor(155 + rand() * 80);
        bctx.fillStyle = `rgb(${bt},${bt},${bt})`;
        bctx.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
        x += w;
      }
    }
    roughness = 0.88;
    bumpScale = 0.07;
  } else if (kind === "wood" || kind === "wood_plank") {
    ctx.fillStyle = "#d9c4a9";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#909090";
    bctx.fillRect(0, 0, size, size);
    const planks = kind === "wood_plank" ? 6 : 8;
    const ph = size / planks;
    for (let p = 0; p < planks; p++) {
      const y0 = p * ph;
      const base = 200 + (rand() - 0.5) * 32;
      ctx.fillStyle = `rgb(${Math.floor(base)},${Math.floor(base * 0.88)},${Math.floor(base * 0.74)})`;
      ctx.fillRect(0, y0, size, ph - 1.5);
      // Grain lines
      for (let g = 0; g < 18; g++) {
        const gy = y0 + rand() * (ph - 2);
        ctx.strokeStyle = `rgba(90, 58, 30, ${0.06 + rand() * 0.12})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(size * 0.33, gy + (rand() - 0.5) * 3, size * 0.66, gy + (rand() - 0.5) * 3, size, gy);
        ctx.stroke();
      }
      // Plank groove
      ctx.fillStyle = "rgba(55, 36, 20, 0.45)";
      ctx.fillRect(0, y0 + ph - 1.5, size, 1.5);
      bctx.fillStyle = "#303030";
      bctx.fillRect(0, y0 + ph - 1.5, size, 1.5);
      // Cross joint
      const jointX = ((p * 97 + 40) % size);
      ctx.fillRect(jointX, y0, 1.5, ph);
      bctx.fillRect(jointX, y0, 1.5, ph);
    }
    roughness = kind === "wood_plank" ? 0.42 : 0.65;
    bumpScale = 0.025;
  } else if (kind === "marble") {
    ctx.fillStyle = "#f4f2ee";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#c0c0c0";
    bctx.fillRect(0, 0, size, size);
    // Soft marble veins
    for (let v = 0; v < 14; v++) {
      ctx.strokeStyle = `rgba(155, 148, 138, ${0.08 + rand() * 0.14})`;
      ctx.lineWidth = 0.8 + rand() * 2.2;
      ctx.beginPath();
      let x = rand() * size;
      let y = 0;
      ctx.moveTo(x, y);
      for (let s = 1; s <= 6; s++) {
        x += (rand() - 0.5) * 55;
        y = (s / 6) * size;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Large tile seams
    ctx.strokeStyle = "rgba(180,175,168,0.38)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0, 0, size / 2, size / 2);
    ctx.strokeRect(size / 2, 0, size / 2, size / 2);
    ctx.strokeRect(0, size / 2, size / 2, size / 2);
    ctx.strokeRect(size / 2, size / 2, size / 2, size / 2);
    roughness = 0.18;
    metalness = 0.05;
    bumpScale = 0.008;
  } else if (kind === "ceramic_tile" || kind === "bathroom_tile") {
    const grid = kind === "bathroom_tile" ? 6 : 4;
    const step = size / grid;
    ctx.fillStyle = "#c8c9cb";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#484848";
    bctx.fillRect(0, 0, size, size);
    for (let y = 0; y < grid; y++) {
      for (let x = 0; x < grid; x++) {
        const v = Math.floor(234 + (rand() - 0.5) * 14);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
        bctx.fillStyle = "#dadada";
        bctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
      }
    }
    roughness = kind === "bathroom_tile" ? 0.25 : 0.34;
    bumpScale = 0.018;
  } else if (kind === "concrete_paver" || kind === "concrete" || kind === "granite") {
    ctx.fillStyle = "#c9cacb";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#888888";
    bctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 4200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = Math.floor(190 + (rand() - 0.5) * 58);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
      const bv = Math.floor(128 + (rand() - 0.5) * 70);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 2, 2);
    }
    if (kind === "concrete_paver") {
      const rows = 6;
      const cols = 3;
      const rh = size / rows;
      const cw = size / cols;
      ctx.strokeStyle = "rgba(65,68,72,0.55)";
      ctx.lineWidth = 2;
      bctx.strokeStyle = "#202020";
      bctx.lineWidth = 2.5;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw / 2);
        for (let col = -1; col <= cols; col++) {
          ctx.strokeRect(col * cw + off, r * rh, cw, rh);
          bctx.strokeRect(col * cw + off, r * rh, cw, rh);
        }
      }
    }
    roughness = kind === "granite" ? 0.38 : 0.85;
    bumpScale = kind === "concrete_paver" ? 0.045 : 0.025;
  } else if (kind === "roof_tiles") {
    ctx.fillStyle = "#cfcfcf";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#505050";
    bctx.fillRect(0, 0, size, size);
    const rows = 6;
    const cols = 8;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cw;
        const y = r * rh;
        const grad = ctx.createLinearGradient(x, y, x + cw, y);
        const shade = Math.floor(195 + (rand() - 0.5) * 28);
        grad.addColorStop(0, `rgb(${shade - 25},${shade - 25},${shade - 25})`);
        grad.addColorStop(0.5, `rgb(${shade + 20},${shade + 20},${shade + 20})`);
        grad.addColorStop(1, `rgb(${shade - 30},${shade - 30},${shade - 30})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, cw, rh - 2);
        ctx.fillStyle = "rgba(25,20,18,0.45)";
        ctx.fillRect(x, y + rh - 2.5, cw, 2.5);

        const bgrad = bctx.createLinearGradient(x, y, x + cw, y);
        bgrad.addColorStop(0, "#404040");
        bgrad.addColorStop(0.5, "#f0f0f0");
        bgrad.addColorStop(1, "#404040");
        bctx.fillStyle = bgrad;
        bctx.fillRect(x, y, cw, rh - 2);
      }
    }
    roughness = 0.72;
    bumpScale = 0.07;
  } else if (kind === "grass") {
    ctx.fillStyle = "#4d7c3f";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);
    // Organic patches
    for (let p = 0; p < 30; p++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 16 + rand() * 34;
      ctx.fillStyle = rand() > 0.5 ? "rgba(96, 140, 62, 0.25)" : "rgba(52, 92, 42, 0.25)";
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine grass blades
    for (let i = 0; i < 6500; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const g = Math.floor(105 + rand() * 58);
      const r = Math.floor(g * 0.62);
      const b = Math.floor(g * 0.42);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 1.5, 3);
      const bv = Math.floor(95 + rand() * 115);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 1.5, 3);
    }
    roughness = 0.94;
    bumpScale = 0.06;
  } else {
    // Carpet
    ctx.fillStyle = "#dcd6ce";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 4500; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = Math.floor(210 + (rand() - 0.5) * 35);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
      bctx.fillStyle = `rgb(${v - 70},${v - 70},${v - 70})`;
      bctx.fillRect(x, y, 2, 2);
    }
    roughness = 0.95;
    bumpScale = 0.04;
  }

  const set: ProceduralTextureSet = {
    map: configureTexture(c, repeatX, repeatY, true),
    bumpMap: configureTexture(bc, repeatX, repeatY, false),
    roughness,
    metalness,
    bumpScale,
  };
  textureCache.set(key, set);
  return set;
}
