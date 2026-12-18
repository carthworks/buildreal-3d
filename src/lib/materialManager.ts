"use client";

import * as THREE from "three";

export interface ProceduralTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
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
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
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
    | "grass"
    | "natural_ground"
    | "asphalt",
  repeatX = 2,
  repeatY = 2
): ProceduralTextureSet {
  const key = `${kind}_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const [c, ctx] = createCanvas(size);
  const [bc, bctx] = createCanvas(size);
  const [rc, rctx] = createCanvas(size);
  const rand = seededRand(kind.length * 919 + 137);

  let roughness = 0.78;
  let metalness = 0.02;
  let bumpScale = 0.025;

  // Base neutral roughness canvas
  rctx.fillStyle = "#c8c8c8";
  rctx.fillRect(0, 0, size, size);

  if (kind === "plaster" || kind === "paint") {
    ctx.fillStyle = "#f4f1eb";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = kind === "plaster" ? "#e2e2e2" : "#b8b8b8";
    rctx.fillRect(0, 0, size, size);

    // Subtle architectural trowel arcs for stucco/plaster realism
    if (kind === "plaster") {
      for (let t = 0; t < 48; t++) {
        const x = rand() * size;
        const y = rand() * size;
        const rad = 22 + rand() * 44;
        ctx.strokeStyle = rand() > 0.5 ? "rgba(255,253,248,0.22)" : "rgba(218,212,202,0.18)";
        ctx.lineWidth = 4 + rand() * 8;
        ctx.beginPath();
        ctx.arc(x, y, rad, rand() * Math.PI, rand() * Math.PI + 1.4);
        ctx.stroke();

        bctx.strokeStyle = rand() > 0.5 ? "rgba(155,155,155,0.35)" : "rgba(105,105,105,0.35)";
        bctx.lineWidth = 4 + rand() * 7;
        bctx.beginPath();
        bctx.arc(x, y, rad, rand() * Math.PI, rand() * Math.PI + 1.4);
        bctx.stroke();
      }
    }

    const count = kind === "plaster" ? 12000 : 4000;
    for (let i = 0; i < count; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = Math.floor(234 + (rand() - 0.5) * (kind === "plaster" ? 26 : 10));
      ctx.fillStyle = `rgb(${v},${v - 1},${v - 3})`;
      ctx.fillRect(x, y, 2, 2);
      const bv = Math.floor(128 + (rand() - 0.5) * (kind === "plaster" ? 72 : 20));
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 2, 2);
    }
    roughness = kind === "plaster" ? 0.9 : 0.72;
    bumpScale = kind === "plaster" ? 0.028 : 0.008;
  } else if (kind === "brick") {
    // Realistic running-bond terracotta brick courses with crisp pale recessed mortar
    ctx.fillStyle = "#dbd5c9";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#1c1c1c";
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = "#f4f4f4"; // matte rough mortar
    rctx.fillRect(0, 0, size, size);

    const rows = 14;
    const cols = 6;
    const rh = size / rows;
    const cw = size / cols;
    const mortar = 4.5;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw / 2);
      for (let col = -1; col <= cols; col++) {
        const bx = col * cw + offset + mortar / 2;
        const by = r * rh + mortar / 2;
        const bw = cw - mortar;
        const bh = rh - mortar;
        const shade = Math.floor(214 + (rand() - 0.5) * 46);
        const warmShift = Math.floor((rand() - 0.45) * 18);
        ctx.fillStyle = `rgb(${Math.min(255, shade + warmShift)},${Math.floor(shade * 0.78)},${Math.floor(shade * 0.68)})`;
        ctx.fillRect(bx, by, bw, bh);

        // Kiln surface speckles & subtle clay streaks on each brick
        for (let s = 0; s < 18; s++) {
          ctx.fillStyle = rand() > 0.48 ? "rgba(62,32,20,0.18)" : "rgba(255,244,230,0.14)";
          ctx.fillRect(bx + rand() * bw, by + rand() * bh, 3.5, 2);
        }

        // Subtle recessed mortar shadow line at top/left of each brick
        ctx.fillStyle = "rgba(38,24,18,0.16)";
        ctx.fillRect(bx, by + bh - 1.5, bw, 1.5);

        const bShade = Math.floor(205 + (rand() - 0.5) * 40);
        bctx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
        bctx.fillRect(bx, by, bw, bh);

        const rShade = Math.floor(170 + (rand() - 0.5) * 34);
        rctx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
        rctx.fillRect(bx, by, bw, bh);
      }
    }
    roughness = 0.88;
    bumpScale = 0.078;
  } else if (kind === "stone") {
    // Natural stacked slate / ashlar stone cladding
    ctx.fillStyle = "#484540";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#1c1c1c";
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = "#ebebeb";
    rctx.fillRect(0, 0, size, size);

    const rowHeights = [52, 68, 46, 72, 58, 64, 48, 54, 50];
    let y = 0;
    let rIdx = 0;
    while (y < size) {
      const rh = rowHeights[rIdx % rowHeights.length];
      let x = -(rand() * 48);
      while (x < size) {
        const w = 74 + rand() * 88;
        const tone = Math.floor(168 + (rand() - 0.5) * 68);
        const warm = Math.floor(rand() * 14);
        ctx.fillStyle = `rgb(${tone + warm},${tone + 2},${tone - 8})`;
        ctx.fillRect(x + 2.5, y + 2.5, w - 5, rh - 5);

        // Natural mineral stratification veins inside stone block
        for (let m = 0; m < 6; m++) {
          ctx.fillStyle = rand() > 0.5 ? "rgba(255,250,240,0.09)" : "rgba(35,32,28,0.12)";
          ctx.fillRect(x + 4 + rand() * (w - 14), y + 4 + rand() * (rh - 10), 14 + rand() * 24, 2);
        }

        const bt = Math.floor(165 + rand() * 82);
        bctx.fillStyle = `rgb(${bt},${bt},${bt})`;
        bctx.fillRect(x + 2.5, y + 2.5, w - 5, rh - 5);

        const rt = Math.floor(150 + rand() * 60);
        rctx.fillStyle = `rgb(${rt},${rt},${rt})`;
        rctx.fillRect(x + 2.5, y + 2.5, w - 5, rh - 5);

        x += w;
      }
      y += rh;
      rIdx++;
    }
    roughness = 0.88;
    bumpScale = 0.085;
  } else if (kind === "wood" || kind === "wood_plank") {
    ctx.fillStyle = "#d9c2a6";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#909090";
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = kind === "wood_plank" ? "#888888" : "#b8b8b8";
    rctx.fillRect(0, 0, size, size);

    const planks = kind === "wood_plank" ? 8 : 10;
    const ph = size / planks;
    for (let p = 0; p < planks; p++) {
      const y0 = p * ph;
      const base = 204 + (rand() - 0.5) * 34;
      ctx.fillStyle = `rgb(${Math.floor(base)},${Math.floor(base * 0.87)},${Math.floor(base * 0.72)})`;
      ctx.fillRect(0, y0, size, ph - 2);

      // Rich organic wood grain & cathedral rings
      for (let g = 0; g < 26; g++) {
        const gy = y0 + rand() * (ph - 3);
        ctx.strokeStyle = `rgba(78, 48, 22, ${0.06 + rand() * 0.14})`;
        ctx.lineWidth = 0.9 + rand() * 1.4;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(
          size * 0.33,
          gy + (rand() - 0.5) * 5,
          size * 0.66,
          gy + (rand() - 0.5) * 5,
          size,
          gy
        );
        ctx.stroke();
      }
      // Recessed plank bevel groove
      ctx.fillStyle = "rgba(46, 30, 16, 0.52)";
      ctx.fillRect(0, y0 + ph - 2, size, 2);
      bctx.fillStyle = "#282828";
      bctx.fillRect(0, y0 + ph - 2, size, 2);
      rctx.fillStyle = "#e0e0e0";
      rctx.fillRect(0, y0 + ph - 2, size, 2);

      const jointX = (p * 173 + 64) % size;
      ctx.fillRect(jointX, y0, 2, ph);
      bctx.fillRect(jointX, y0, 2, ph);
    }
    roughness = kind === "wood_plank" ? 0.44 : 0.64;
    bumpScale = 0.03;
  } else if (kind === "marble") {
    ctx.fillStyle = "#f4f1ec";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#c8c8c8";
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = "#363636"; // polished low roughness
    rctx.fillRect(0, 0, size, size);

    for (let v = 0; v < 24; v++) {
      ctx.strokeStyle = `rgba(148, 140, 130, ${0.07 + rand() * 0.15})`;
      ctx.lineWidth = 0.8 + rand() * 2.4;
      ctx.beginPath();
      let x = rand() * size;
      let y = 0;
      ctx.moveTo(x, y);
      for (let s = 1; s <= 8; s++) {
        x += (rand() - 0.5) * 68;
        y = (s / 8) * size;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(175,170,162,0.42)";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, size / 2, size / 2);
    ctx.strokeRect(size / 2, 0, size / 2, size / 2);
    ctx.strokeRect(0, size / 2, size / 2, size / 2);
    ctx.strokeRect(size / 2, size / 2, size / 2, size / 2);
    roughness = 0.16;
    metalness = 0.06;
    bumpScale = 0.008;
  } else if (kind === "ceramic_tile" || kind === "bathroom_tile") {
    const grid = kind === "bathroom_tile" ? 8 : 4;
    const step = size / grid;
    ctx.fillStyle = "#bdbec2";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#424242";
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = "#e0e0e0";
    rctx.fillRect(0, 0, size, size);

    for (let y = 0; y < grid; y++) {
      for (let x = 0; x < grid; x++) {
        const v = Math.floor(236 + (rand() - 0.5) * 14);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x * step + 2.5, y * step + 2.5, step - 5, step - 5);
        bctx.fillStyle = "#dcdcdc";
        bctx.fillRect(x * step + 2.5, y * step + 2.5, step - 5, step - 5);
        rctx.fillStyle = "#525252";
        rctx.fillRect(x * step + 2.5, y * step + 2.5, step - 5, step - 5);
      }
    }
    roughness = kind === "bathroom_tile" ? 0.24 : 0.32;
    bumpScale = 0.022;
  } else if (kind === "concrete_paver" || kind === "concrete" || kind === "granite") {
    ctx.fillStyle = "#c4c5c7";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#888888";
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = kind === "granite" ? "#686868" : "#d4d4d4";
    rctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 14000; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = Math.floor(194 + (rand() - 0.5) * 58);
      ctx.fillStyle = `rgb(${v},${v},${v - 2})`;
      ctx.fillRect(x, y, 2, 2);
      const bv = Math.floor(128 + (rand() - 0.5) * 76);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 2, 2);
    }
    if (kind === "concrete_paver") {
      const rows = 8;
      const cols = 4;
      const rh = size / rows;
      const cw = size / cols;
      ctx.strokeStyle = "rgba(55,58,62,0.68)";
      ctx.lineWidth = 3;
      bctx.strokeStyle = "#181818";
      bctx.lineWidth = 3.5;
      rctx.strokeStyle = "#f2f2f2";
      rctx.lineWidth = 3.5;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw / 2);
        for (let col = -1; col <= cols; col++) {
          const px = col * cw + off;
          const py = r * rh;
          // Subtle individual stone tint variation
          const shade = Math.floor((rand() - 0.5) * 26);
          ctx.fillStyle = shade > 0 ? `rgba(255,250,242,0.08)` : `rgba(40,42,46,0.08)`;
          ctx.fillRect(px + 2, py + 2, cw - 4, rh - 4);
          ctx.strokeRect(px, py, cw, rh);
          bctx.strokeRect(px, py, cw, rh);
          rctx.strokeRect(px, py, cw, rh);
        }
      }
    }
    roughness = kind === "granite" ? 0.36 : 0.86;
    bumpScale = kind === "concrete_paver" ? 0.05 : 0.025;
  } else if (kind === "roof_tiles") {
    ctx.fillStyle = "#cfcfcf";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#505050";
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = "#b5b5b5";
    rctx.fillRect(0, 0, size, size);

    const rows = 8;
    const cols = 10;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cw;
        const y = r * rh;
        const grad = ctx.createLinearGradient(x, y, x + cw, y);
        const shade = Math.floor(195 + (rand() - 0.5) * 28);
        grad.addColorStop(0, `rgb(${shade - 28},${shade - 28},${shade - 28})`);
        grad.addColorStop(0.5, `rgb(${shade + 20},${shade + 20},${shade + 20})`);
        grad.addColorStop(1, `rgb(${shade - 32},${shade - 32},${shade - 32})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, cw, rh - 3);
        ctx.fillStyle = "rgba(22,18,16,0.5)";
        ctx.fillRect(x, y + rh - 3, cw, 3);

        const bgrad = bctx.createLinearGradient(x, y, x + cw, y);
        bgrad.addColorStop(0, "#383838");
        bgrad.addColorStop(0.5, "#f0f0f0");
        bgrad.addColorStop(1, "#383838");
        bctx.fillStyle = bgrad;
        bctx.fillRect(x, y, cw, rh - 3);
      }
    }
    roughness = 0.72;
    bumpScale = 0.075;
  } else if (kind === "natural_ground") {
    // Sunlit natural sandy earth mottled with irregular organic grass patches (plan_natural aesthetic)
    ctx.fillStyle = "#b59570";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#7c7c7c";
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = "#f0f0f0";
    rctx.fillRect(0, 0, size, size);

    // Broad warm clay/sand soil variation
    for (let p = 0; p < 65; p++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 28 + rand() * 72;
      ctx.fillStyle =
        rand() > 0.5
          ? "rgba(206, 178, 140, 0.34)"
          : "rgba(138, 108, 76, 0.3)";
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Irregular patchy meadow grass clusters over earth
    for (let g = 0; g < 75; g++) {
      const gx = rand() * size;
      const gy = rand() * size;
      const rad = 18 + rand() * 54;
      ctx.fillStyle =
        rand() > 0.45
          ? "rgba(98, 122, 58, 0.44)"
          : "rgba(74, 98, 44, 0.38)";
      ctx.beginPath();
      ctx.arc(gx, gy, rad, 0, Math.PI * 2);
      ctx.fill();

      bctx.fillStyle = "rgba(175, 175, 175, 0.3)";
      bctx.beginPath();
      bctx.arc(gx, gy, rad * 0.85, 0, Math.PI * 2);
      bctx.fill();
    }

    // Fine soil pebbles, dry thatch, and scattered grass blades
    for (let i = 0; i < 24000; i++) {
      const x = rand() * size;
      const y = rand() * size;
      if (rand() < 0.42) {
        const g = Math.floor(96 + rand() * 52);
        ctx.fillStyle = `rgb(${Math.floor(g * 0.78)},${g},${Math.floor(g * 0.48)})`;
        ctx.fillRect(x, y, 1.5, 3.2);
      } else {
        const v = Math.floor(156 + (rand() - 0.5) * 64);
        ctx.fillStyle = `rgb(${v},${Math.floor(v * 0.84)},${Math.floor(v * 0.65)})`;
        ctx.fillRect(x, y, 2, 2);
      }
      const bv = Math.floor(88 + rand() * 124);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 1.8, 2.2);
    }
    roughness = 0.96;
    bumpScale = 0.065;
  } else if (kind === "grass") {
    // Muted natural residential olive/meadow lawn with subtle sunlit earth variation
    ctx.fillStyle = "#627945";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = "#ececec";
    rctx.fillRect(0, 0, size, size);

    for (let p = 0; p < 65; p++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 22 + rand() * 58;
      const roll = rand();
      ctx.fillStyle =
        roll > 0.62
          ? "rgba(124, 146, 76, 0.28)"
          : roll > 0.24
          ? "rgba(66, 90, 44, 0.28)"
          : "rgba(168, 140, 102, 0.22)";
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 22000; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const g = Math.floor(106 + rand() * 48);
      const r = Math.floor(g * 0.78);
      const b = Math.floor(g * 0.52);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 1.5, 3.5);
      const bv = Math.floor(92 + rand() * 124);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 1.5, 3.5);
    }
    roughness = 0.94;
    bumpScale = 0.058;
  } else if (kind === "asphalt") {
    // Weathered residential street asphalt
    ctx.fillStyle = "#363a40";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = "#dcdcdc";
    rctx.fillRect(0, 0, size, size);

    for (let p = 0; p < 30; p++) {
      ctx.fillStyle = rand() > 0.5 ? "rgba(68,72,78,0.18)" : "rgba(38,41,46,0.2)";
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 28 + rand() * 54, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 26000; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = Math.floor(54 + (rand() - 0.5) * 44);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x, y, 2, 2);
      const bv = Math.floor(128 + (rand() - 0.5) * 90);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 2, 2);
    }
    roughness = 0.9;
    bumpScale = 0.04;
  } else {
    // Carpet
    ctx.fillStyle = "#dcd6ce";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = "#f0f0f0";
    rctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 14000; i++) {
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
    roughnessMap: configureTexture(rc, repeatX, repeatY, false),
    roughness,
    metalness,
    bumpScale,
  };
  textureCache.set(key, set);
  return set;
}
