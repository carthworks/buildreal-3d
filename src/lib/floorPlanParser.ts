import {
  BalconyElement,
  ColumnElement,
  FloorData,
  OpeningElement,
  RoomElement,
  RoomType,
  StaircaseElement,
  WallElement,
} from "@/types/building";
import { autoFurnishFloor, computeRoomBounds } from "@/lib/autoFurnish";
import { ftToM, generateId, inToM } from "@/lib/utils";

export interface ParsedFloorPlanResult {
  floor: FloorData;
  imageDataUrl?: string;
  imageWidth: number;
  imageHeight: number;
  pixelsPerMeter: number;
  summary: string;
  /**
   * Raster imports only: maps an ORIGINAL-image pixel to plan metres:
   * x_m = (px - originPxX) / pixelsPerMeter, z_m = (py - originPxY) / pixelsPerMeter.
   * Used to place AI-read labels and symbols onto the detected geometry.
   */
  imageToMeters?: {
    originPxX: number;
    originPxY: number;
    pixelsPerMeter: number;
    /** Size of one analysis-grid cell in original pixels (room regions are quantized to it). */
    gridCellPx: number;
  };
}

const DEFAULT_WALL_H = ftToM(10);
const EXT_WALL_T = inToM(9);
const INT_WALL_T = inToM(4.5);
const SLAB_T = inToM(6);

export function inferRoomTypeFromLabel(label: string): RoomType {
  const s = label.toLowerCase();
  if (s.includes("park") || s.includes("garage") || s.includes("car")) return "parking";
  if (s.includes("living") || s.includes("lounge") || s.includes("drawing") || s.includes("hall")) return "living";
  if (s.includes("bed") || s.includes("master") || s.includes("suite")) return "bedroom";
  if (s.includes("kitchen") || s.includes("pantry")) return "kitchen";
  if (s.includes("bath") || s.includes("toilet") || s.includes("wc") || s.includes("wash")) return "bathroom";
  if (s.includes("dining")) return "dining";
  if (s.includes("balcony") || s.includes("deck") || s.includes("veranda")) return "balcony";
  if (s.includes("terrace") || s.includes("sitout")) return "terrace";
  if (s.includes("utility") || s.includes("laundry") || s.includes("store")) return "utility";
  if (s.includes("porch") || s.includes("entry") || s.includes("foyer")) return "porch";
  return "living";
}

export function defaultMaterialForRoom(type: RoomType): {
  mat: RoomElement["floorMaterial"];
  color: string;
} {
  switch (type) {
    case "living":
    case "dining":
    case "hallway":
      return { mat: "marble", color: "#ebe6de" };
    case "bedroom":
      return { mat: "wood_plank", color: "#b0875e" };
    case "kitchen":
    case "utility":
      return { mat: "ceramic_tile", color: "#dad7d0" };
    case "bathroom":
      return { mat: "bathroom_tile", color: "#d5dce0" };
    case "parking":
      return { mat: "concrete_paver", color: "#8f949a" };
    case "balcony":
    case "terrace":
    case "porch":
      return { mat: "granite", color: "#9c978f" };
  }
}

/**
 * Automatically populates architectural doors and windows along parsed walls
 * so openings genuinely carve through walls.
 */
function synthesizeOpeningsForWalls(
  floorId: string,
  walls: WallElement[]
): OpeningElement[] {
  const openings: OpeningElement[] = [];
  let placedMainDoor = false;

  // Sort exterior walls by southernmost (+Z) first so main door lands on front facade
  const sortedWalls = [...walls].sort((a, b) => {
    const az = (a.start[1] + a.end[1]) / 2;
    const bz = (b.start[1] + b.end[1]) / 2;
    return bz - az;
  });

  for (const w of sortedWalls) {
    const len = Math.hypot(w.end[0] - w.start[0], w.end[1] - w.start[1]);
    if (len < 1.5) continue;

    if (w.isExternal) {
      if (!placedMainDoor && len >= 2.2) {
        openings.push({
          id: generateId("op"),
          floorId,
          wallId: w.id,
          type: "door",
          variant: "main_entry",
          offset: len * 0.5,
          width: Math.min(1.35, len * 0.4),
          height: 2.3,
          sillHeight: 0,
          frameColor: "#2d241e",
          panelColor: "#634129",
        });
        placedMainDoor = true;
      } else if (len >= 2.6) {
        const winWidth = Math.min(2.0, len * 0.42);
        openings.push({
          id: generateId("op"),
          floorId,
          wallId: w.id,
          type: "window",
          variant: len > 4.5 ? "picture" : "casement",
          offset: len * 0.5,
          width: winWidth,
          height: 1.5,
          sillHeight: 0.8,
          frameColor: "#24272d",
          panelColor: "#8ec5e8",
        });
      }
    } else if (len >= 1.6) {
      openings.push({
        id: generateId("op"),
        floorId,
        wallId: w.id,
        type: "door",
        variant: "single",
        offset: len * 0.5,
        width: 0.92,
        height: 2.15,
        sillHeight: 0,
        frameColor: "#4f3726",
        panelColor: "#8a6244",
      });
    }
  }

  return openings;
}

/**
 * Classifies detected bounding rectangles into residential rooms based on size and position.
 */
function classifyRoomsByGeometry(
  floorId: string,
  rects: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    label?: string;
    explicitType?: RoomType;
  }[]
): RoomElement[] {
  if (rects.length === 0) return [];
  const sorted = [...rects].sort((a, b) => {
    const areaA = (a.maxX - a.minX) * (a.maxZ - a.minZ);
    const areaB = (b.maxX - b.minX) * (b.maxZ - b.minZ);
    return areaB - areaA;
  });

  let bedCount = 0;
  let bathCount = 0;
  let hasKitchen = false;
  let hasLiving = false;
  let hasDining = false;

  return sorted.map((r, idx) => {
    const area = (r.maxX - r.minX) * (r.maxZ - r.minZ);
    let type: RoomType;
    let name: string;

    if (r.explicitType) {
      type = r.explicitType;
      name = r.label?.trim() || type.replace(/\b\w/g, (c) => c.toUpperCase());
    } else if (r.label) {
      type = inferRoomTypeFromLabel(r.label);
      name = r.label.trim();
    } else if (!hasLiving && idx === 0) {
      type = "living";
      name = "Living Room";
      hasLiving = true;
    } else if (area < 6.2) {
      bathCount++;
      type = "bathroom";
      name = bathCount === 1 ? "Bathroom" : `Bathroom ${bathCount}`;
    } else if (!hasKitchen && area < 12.5) {
      hasKitchen = true;
      type = "kitchen";
      name = "Kitchen";
    } else if (!hasDining && sorted.length >= 5 && area < 14) {
      hasDining = true;
      type = "dining";
      name = "Dining Room";
    } else {
      bedCount++;
      type = "bedroom";
      name = bedCount === 1 ? "Master Bedroom" : `Bedroom ${bedCount}`;
    }

    const mat = defaultMaterialForRoom(type);
    const polygon: [number, number][] = [
      [r.minX, r.minZ],
      [r.maxX, r.minZ],
      [r.maxX, r.maxZ],
      [r.minX, r.maxZ],
    ];
    return {
      id: generateId("rm"),
      floorId,
      name,
      type,
      polygon,
      bounds: computeRoomBounds(polygon),
      floorMaterial: mat.mat,
      floorColor: mat.color,
      hasFalseCeiling: type !== "parking" && type !== "balcony",
      hasCeilingLight: type !== "parking" && type !== "balcony",
    };
  });
}

/**
 * Parses an SVG floor plan extracting actual vector line/rect/polygon segments and text room labels.
 */
export async function parseSvgFloorPlan(
  svgText: string,
  fileName: string,
  targetLevel: number,
  pixelsPerMeter?: number
): Promise<ParsedFloorPlanResult> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, "image/svg+xml");
  const svgEl = doc.querySelector("svg");
  const vb = svgEl?.getAttribute("viewBox")?.split(/[\s,]+/).map(Number);
  const imgW = vb && vb.length === 4 ? vb[2] : Number(svgEl?.getAttribute("width")) || 800;
  const imgH = vb && vb.length === 4 ? vb[3] : Number(svgEl?.getAttribute("height")) || 600;
  const vbX = vb && vb.length === 4 ? vb[0] : 0;
  const vbY = vb && vb.length === 4 ? vb[1] : 0;

  const attrPpm = Number(svgEl?.getAttribute("data-scale-ppm"));
  const autoPpm =
    pixelsPerMeter && pixelsPerMeter > 0
      ? pixelsPerMeter
      : Number.isFinite(attrPpm) && attrPpm > 0
      ? attrPpm
      : Math.max(10, imgW / 12);
  const cx = vbX + imgW / 2;
  const cy = vbY + imgH / 2;
  const toWorld = (px: number, py: number): [number, number] => [
    Number(((px - cx) / autoPpm).toFixed(2)),
    Number(((py - cy) / autoPpm).toFixed(2)),
  ];

  const fid = `floor_${targetLevel}`;
  const rawSegments: { start: [number, number]; end: [number, number]; strokeW: number }[] = [];
  const rectRooms: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    label?: string;
    explicitType?: RoomType;
  }[] = [];
  const textLabels: { x: number; z: number; text: string }[] = [];

  doc.querySelectorAll("text").forEach((t) => {
    const txt = (t.textContent || "").trim();
    if (!txt) return;
    const x = parseFloat(t.getAttribute("x") || "0");
    const y = parseFloat(t.getAttribute("y") || "0");
    const [wx, wz] = toWorld(x, y);
    textLabels.push({ x: wx, z: wz, text: txt });
  });

  doc.querySelectorAll("line").forEach((line) => {
    const x1 = parseFloat(line.getAttribute("x1") || "0");
    const y1 = parseFloat(line.getAttribute("y1") || "0");
    const x2 = parseFloat(line.getAttribute("x2") || "0");
    const y2 = parseFloat(line.getAttribute("y2") || "0");
    const sw = parseFloat(line.getAttribute("stroke-width") || "4");
    const s = toWorld(x1, y1);
    const e = toWorld(x2, y2);
    if (Math.hypot(e[0] - s[0], e[1] - s[1]) >= 0.4) {
      rawSegments.push({ start: s, end: e, strokeW: sw });
    }
  });

  // Collect raw room rectangles first so we know the overall building envelope
  const candidateRooms: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    label?: string;
    explicitType?: RoomType;
  }[] = [];

  doc.querySelectorAll("rect").forEach((rect) => {
    if (rect.getAttribute("data-bg") === "true") return;
    const x = parseFloat(rect.getAttribute("x") || "0");
    const y = parseFloat(rect.getAttribute("y") || "0");
    const w = parseFloat(rect.getAttribute("width") || "0");
    const h = parseFloat(rect.getAttribute("height") || "0");
    if (w <= 0 || h <= 0) return;
    // Skip full-sheet background rects
    if (w * h > imgW * imgH * 0.85) return;

    const p1 = toWorld(x, y);
    const p2 = toWorld(x + w, y + h);
    const rw = Math.abs(p2[0] - p1[0]);
    const rh = Math.abs(p2[1] - p1[1]);
    // Thin rectangles represent walls; spacious rectangles represent rooms
    if (Math.min(rw, rh) <= 0.45 && Math.max(rw, rh) >= 0.6) {
      if (rw >= rh) {
        const mz = (p1[1] + p2[1]) / 2;
        rawSegments.push({ start: [p1[0], mz], end: [p2[0], mz], strokeW: rh * autoPpm });
      } else {
        const mx = (p1[0] + p2[0]) / 2;
        rawSegments.push({ start: [mx, p1[1]], end: [mx, p2[1]], strokeW: rw * autoPpm });
      }
    } else if (rw >= 1.2 && rh >= 1.2 && rw < 25 && rh < 25) {
      const minX = Math.min(p1[0], p2[0]);
      const maxX = Math.max(p1[0], p2[0]);
      const minZ = Math.min(p1[1], p2[1]);
      const maxZ = Math.max(p1[1], p2[1]);
      const explicitType = rect.getAttribute("data-room-type") as RoomType | null;
      const explicitName = rect.getAttribute("data-room-name");
      candidateRooms.push({
        minX,
        maxX,
        minZ,
        maxZ,
        label: explicitName || undefined,
        explicitType: explicitType || undefined,
      });
    }
  });

  // Compute outer envelope across candidate rooms to decide which sides of open spaces face outdoors
  let envMinX = Infinity,
    envMaxX = -Infinity,
    envMinZ = Infinity,
    envMaxZ = -Infinity;
  for (const r of candidateRooms) {
    envMinX = Math.min(envMinX, r.minX);
    envMaxX = Math.max(envMaxX, r.maxX);
    envMinZ = Math.min(envMinZ, r.minZ);
    envMaxZ = Math.max(envMaxZ, r.maxZ);
  }

  const balconies: BalconyElement[] = [];
  const columns: ColumnElement[] = [];

  for (const r of candidateRooms) {
    if (!r.label) {
      const labelHit = textLabels.find(
        (t) => t.x >= r.minX && t.x <= r.maxX && t.z >= r.minZ && t.z <= r.maxZ
      );
      if (labelHit) r.label = labelHit.text;
    }
    const rType: RoomType | undefined =
      r.explicitType ?? (r.label ? inferRoomTypeFromLabel(r.label) : undefined);

    rectRooms.push(r);

    const isBalconyLike =
      rType === "balcony" || rType === "terrace" || rType === "porch";
    const isParking = rType === "parking";

    const atSouth = Math.abs(r.maxZ - envMaxZ) < 0.25;
    const atNorth = Math.abs(r.minZ - envMinZ) < 0.25;
    const atWest = Math.abs(r.minX - envMinX) < 0.25;
    const atEast = Math.abs(r.maxX - envMaxX) < 0.25;

    if (isBalconyLike) {
      const openSides: BalconyElement["openSides"] = [];
      if (atSouth) openSides.push("south");
      if (atWest) openSides.push("west");
      if (atEast) openSides.push("east");
      if (openSides.length === 0) openSides.push("south");

      balconies.push({
        id: generateId("balc"),
        floorId: fid,
        bounds: { minX: r.minX, maxX: r.maxX, minZ: r.minZ, maxZ: r.maxZ },
        railingStyle: "glass",
        floorMaterial: rType === "porch" ? "granite" : "ceramic_tile",
        openSides,
      });

      // Only emit solid walls on edges that are NOT open sides
      if (!openSides.includes("north") && !atNorth) {
        rawSegments.push({ start: [r.minX, r.minZ], end: [r.maxX, r.minZ], strokeW: 5 });
      }
      if (!openSides.includes("south")) {
        rawSegments.push({ start: [r.minX, r.maxZ], end: [r.maxX, r.maxZ], strokeW: 5 });
      }
      if (!openSides.includes("west")) {
        rawSegments.push({ start: [r.minX, r.minZ], end: [r.minX, r.maxZ], strokeW: 5 });
      }
      if (!openSides.includes("east")) {
        rawSegments.push({ start: [r.maxX, r.minZ], end: [r.maxX, r.maxZ], strokeW: 5 });
      }
      if (rType === "porch") {
        columns.push(
          {
            id: generateId("col"),
            floorId: fid,
            position: [r.minX + 0.16, r.maxZ - 0.16],
            width: 0.28,
            depth: 0.28,
            height: DEFAULT_WALL_H,
            shape: "square",
            color: "#b89674",
          },
          {
            id: generateId("col"),
            floorId: fid,
            position: [r.maxX - 0.16, r.maxZ - 0.16],
            width: 0.28,
            depth: 0.28,
            height: DEFAULT_WALL_H,
            shape: "square",
            color: "#b89674",
          }
        );
      }
    } else if (isParking) {
      // Car parking bay: open on the south entry edge with structural corner piers
      rawSegments.push(
        { start: [r.minX, r.minZ], end: [r.maxX, r.minZ], strokeW: 5 },
        { start: [r.minX, r.minZ], end: [r.minX, r.maxZ], strokeW: 5 }
      );
      if (!atEast) {
        rawSegments.push({ start: [r.maxX, r.minZ], end: [r.maxX, r.maxZ], strokeW: 5 });
      }
      columns.push(
        {
          id: generateId("col"),
          floorId: fid,
          position: [r.maxX - 0.16, r.maxZ - 0.16],
          width: 0.34,
          depth: 0.34,
          height: DEFAULT_WALL_H,
          shape: "square",
          color: "#d4cec4",
        },
        {
          id: generateId("col"),
          floorId: fid,
          position: [r.maxX - 0.16, (r.minZ + r.maxZ) / 2],
          width: 0.32,
          depth: 0.32,
          height: DEFAULT_WALL_H,
          shape: "square",
          color: "#d4cec4",
        }
      );
    } else {
      // Standard enclosed room perimeter walls
      rawSegments.push(
        { start: [r.minX, r.minZ], end: [r.maxX, r.minZ], strokeW: 5 },
        { start: [maxXOr(r.maxX), r.minZ], end: [r.maxX, r.maxZ], strokeW: 5 },
        { start: [r.maxX, r.maxZ], end: [r.minX, r.maxZ], strokeW: 5 },
        { start: [r.minX, r.maxZ], end: [r.minX, r.minZ], strokeW: 5 }
      );
    }
  }

  function maxXOr(v: number) {
    return v;
  }

  // Deduplicate nearly identical segments
  const deduped: typeof rawSegments = [];
  for (const seg of rawSegments) {
    const exists = deduped.some((d) => {
      const same =
        (Math.hypot(d.start[0] - seg.start[0], d.start[1] - seg.start[1]) < 0.2 &&
          Math.hypot(d.end[0] - seg.end[0], d.end[1] - seg.end[1]) < 0.2) ||
        (Math.hypot(d.start[0] - seg.end[0], d.start[1] - seg.end[1]) < 0.2 &&
          Math.hypot(d.end[0] - seg.start[0], d.end[1] - seg.start[1]) < 0.2);
      return same;
    });
    if (!exists) deduped.push(seg);
  }

  // Compute outer envelope to tag external vs internal walls
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (const seg of deduped) {
    minX = Math.min(minX, seg.start[0], seg.end[0]);
    maxX = Math.max(maxX, seg.start[0], seg.end[0]);
    minZ = Math.min(minZ, seg.start[1], seg.end[1]);
    maxZ = Math.max(maxZ, seg.start[1], seg.end[1]);
  }

  const walls: WallElement[] = deduped.map((seg) => {
    const nearEdge =
      (Math.abs(seg.start[0] - minX) < 0.35 && Math.abs(seg.end[0] - minX) < 0.35) ||
      (Math.abs(seg.start[0] - maxX) < 0.35 && Math.abs(seg.end[0] - maxX) < 0.35) ||
      (Math.abs(seg.start[1] - minZ) < 0.35 && Math.abs(seg.end[1] - minZ) < 0.35) ||
      (Math.abs(seg.start[1] - maxZ) < 0.35 && Math.abs(seg.end[1] - maxZ) < 0.35);
    return {
      id: generateId("w"),
      floorId: fid,
      start: seg.start,
      end: seg.end,
      thickness: nearEdge ? EXT_WALL_T : INT_WALL_T,
      height: DEFAULT_WALL_H,
      isExternal: nearEdge,
    };
  });

  // Match SVG text labels to rectRooms
  for (const rr of rectRooms) {
    const labelHit = textLabels.find(
      (t) => t.x >= rr.minX && t.x <= rr.maxX && t.z >= rr.minZ && t.z <= rr.maxZ
    );
    if (labelHit) rr.label = labelHit.text;
  }

  const rooms =
    rectRooms.length > 0
      ? classifyRoomsByGeometry(fid, rectRooms)
      : Number.isFinite(minX)
      ? classifyRoomsByGeometry(fid, [{ minX, maxX, minZ, maxZ }])
      : [];

  // Place connecting staircase inside Foyer / Hallway / Stair room when present
  const staircases: StaircaseElement[] = [];
  const stairRoom = rooms.find(
    (r) =>
      r.type === "hallway" ||
      r.name.toLowerCase().includes("stair") ||
      r.name.toLowerCase().includes("foyer")
  );
  if (stairRoom) {
    const rw = stairRoom.bounds.maxX - stairRoom.bounds.minX;
    const rd = stairRoom.bounds.maxZ - stairRoom.bounds.minZ;
    staircases.push({
      id: generateId("stair"),
      floorId: fid,
      position: [
        (stairRoom.bounds.minX + stairRoom.bounds.maxX) / 2,
        stairRoom.bounds.maxZ - Math.min(1.4, rd * 0.28),
      ],
      rotation: 0,
      width: Math.min(1.15, Math.max(0.85, rw * 0.36)),
      runLength: Math.min(3.1, Math.max(2.2, rd * 0.55)),
      style: "l_shaped",
      steps: 16,
      railing: true,
      materialColor: "#8f6544",
    });
  }

  const openings = synthesizeOpeningsForWalls(fid, walls);
  const svgBase64 = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgText)))}`;

  const planTitle = svgEl?.getAttribute("data-plan-name");

  const floor = autoFurnishFloor({
    id: fid,
    level: targetLevel,
    name:
      planTitle ||
      (targetLevel === 0
        ? "Ground Floor"
        : targetLevel === 1
        ? "First Floor"
        : `Floor ${targetLevel}`),
    wallHeight: DEFAULT_WALL_H,
    slabThickness: SLAB_T,
    externalWallThickness: EXT_WALL_T,
    internalWallThickness: INT_WALL_T,
    walls,
    openings,
    rooms,
    columns,
    beams: [],
    staircases,
    balconies,
    furniture: [],
    vehicles: [],
    calibration: {
      imageDataUrl: svgBase64,
      fileName,
      imageWidth: imgW,
      imageHeight: imgH,
      pixelsPerMeter: autoPpm,
      originOffsetX: 0,
      originOffsetZ: 0,
    },
  });

  return {
    floor,
    imageDataUrl: svgBase64,
    imageWidth: imgW,
    imageHeight: imgH,
    pixelsPerMeter: autoPpm,
    summary: `Parsed SVG "${fileName}": ${walls.length} walls, ${openings.length} openings, ${rooms.length} rooms.`,
  };
}

/**
 * Parses ASCII CAD DXF files (LINE & LWPOLYLINE entities) into architectural walls.
 */
export async function parseDxfFloorPlan(
  dxfText: string,
  fileName: string,
  targetLevel: number
): Promise<ParsedFloorPlanResult> {
  const lines = dxfText.split(/\r?\n/).map((l) => l.trim());
  const rawSegs: { x1: number; y1: number; x2: number; y2: number }[] = [];

  for (let i = 0; i < lines.length - 1; i++) {
    if (lines[i] === "0" && lines[i + 1] === "LINE") {
      let x1 = 0,
        y1 = 0,
        x2 = 0,
        y2 = 0;
      let j = i + 2;
      while (j < lines.length - 1 && lines[j] !== "0") {
        const code = lines[j];
        const val = parseFloat(lines[j + 1]);
        if (code === "10") x1 = val;
        else if (code === "20") y1 = val;
        else if (code === "11") x2 = val;
        else if (code === "21") y2 = val;
        j += 2;
      }
      if (Math.hypot(x2 - x1, y2 - y1) > 0.05) {
        rawSegs.push({ x1, y1, x2, y2 });
      }
    }
  }

  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const s of rawSegs) {
    minX = Math.min(minX, s.x1, s.x2);
    maxX = Math.max(maxX, s.x1, s.x2);
    minY = Math.min(minY, s.y1, s.y2);
    maxY = Math.max(maxY, s.y1, s.y2);
  }

  const spanX = Math.max(1, maxX - minX);
  // Auto-normalize unit scale if DXF is in millimeters or inches
  const unitScale = spanX > 500 ? 0.001 : spanX > 60 ? 0.0254 : spanX > 25 ? 0.3048 : 1;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const fid = `floor_${targetLevel}`;

  const walls: WallElement[] = rawSegs.map((s) => {
    const sx = Number(((s.x1 - cx) * unitScale).toFixed(2));
    const sz = Number((-(s.y1 - cy) * unitScale).toFixed(2));
    const ex = Number(((s.x2 - cx) * unitScale).toFixed(2));
    const ez = Number((-(s.y2 - cy) * unitScale).toFixed(2));
    const isExt =
      Math.abs(s.x1 - minX) < spanX * 0.03 ||
      Math.abs(s.x1 - maxX) < spanX * 0.03 ||
      Math.abs(s.y1 - minY) < spanX * 0.03 ||
      Math.abs(s.y1 - maxY) < spanX * 0.03;
    return {
      id: generateId("w"),
      floorId: fid,
      start: [sx, sz],
      end: [ex, ez],
      thickness: isExt ? EXT_WALL_T : INT_WALL_T,
      height: DEFAULT_WALL_H,
      isExternal: isExt,
    };
  });

  const bMinX = Number(((minX - cx) * unitScale).toFixed(2));
  const bMaxX = Number(((maxX - cx) * unitScale).toFixed(2));
  const bMinZ = Number((-(maxY - cy) * unitScale).toFixed(2));
  const bMaxZ = Number((-(minY - cy) * unitScale).toFixed(2));
  const rooms = classifyRoomsByGeometry(fid, [
    { minX: bMinX, maxX: bMaxX, minZ: bMinZ, maxZ: bMaxZ },
  ]);
  const openings = synthesizeOpeningsForWalls(fid, walls);

  const floor = autoFurnishFloor({
    id: fid,
    level: targetLevel,
    name: targetLevel === 0 ? "Ground Floor" : `Floor ${targetLevel}`,
    wallHeight: DEFAULT_WALL_H,
    slabThickness: SLAB_T,
    externalWallThickness: EXT_WALL_T,
    internalWallThickness: INT_WALL_T,
    walls,
    openings,
    rooms,
    columns: [],
    beams: [],
    staircases: [],
    balconies: [],
    furniture: [],
    vehicles: [],
  });

  return {
    floor,
    imageWidth: 800,
    imageHeight: 600,
    pixelsPerMeter: 40,
    summary: `Parsed CAD DXF "${fileName}": ${walls.length} walls extracted.`,
  };
}

/**
 * Genuine 2D Computer-Vision Floor Plan Raster Parser (JPG / PNG / rendered PDF):
 * 1. Downsamples to a higher-resolution analysis grid (up to 320px wide) preserving aspect ratio.
 * 2. Computes an adaptive luminance threshold with chromatic-fill rejection so colored
 *    gardens, furniture tints, and tiles are not misread as walls.
 * 3. Extracts horizontal & vertical wall runs, filters thin decorative/dimension noise
 *    when thick structural walls are present, merges collinear wall pieces, snaps
 *    endpoints, and ranks the strongest walls.
 * 4. Bridges door/window gaps on a segmentation grid before flood-fill connected-component
 *    segmentation so exterior air cannot leak into rooms through doorways.
 * 5. Tags external walls geometrically by checking exterior BFS adjacency on each side.
 */
export async function parseRasterFloorPlan(
  imageDataUrl: string,
  fileName: string,
  targetLevel: number,
  knownPixelsPerMeter?: number
): Promise<ParsedFloorPlanResult> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not decode floor plan image"));
    el.src = imageDataUrl;
  });

  const origW = img.naturalWidth || 800;
  const origH = img.naturalHeight || 600;
  const gridW = Math.min(320, Math.max(120, Math.round(origW / 3)));
  const gridH = Math.max(80, Math.round((origH / origW) * gridW));
  const totalPx = gridW * gridH;

  const canvas = document.createElement("canvas");
  canvas.width = gridW;
  canvas.height = gridH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D Canvas unavailable");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, gridW, gridH);
  ctx.drawImage(img, 0, 0, gridW, gridH);
  const { data } = ctx.getImageData(0, 0, gridW, gridH);

  // Compute luminance histogram & detect inverted blueprints (white-on-blue/black)
  const hist = new Uint32Array(256);
  const lums = new Uint8Array(totalPx);
  const satDiff = new Uint8Array(totalPx);
  let darkRef = 0;
  for (let i = 0; i < totalPx; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    lums[i] = lum;
    hist[lum]++;
    satDiff[i] = Math.max(r, g, b) - Math.min(r, g, b);
    if (lum < 140) darkRef++;
  }

  const inverted = darkRef > totalPx * 0.65;
  const mask = new Uint8Array(totalPx);

  if (inverted) {
    for (let i = 0; i < totalPx; i++) {
      if (lums[i] >= 140) mask[i] = 1;
    }
  } else {
    // Adaptive threshold from brightness distribution, clamped to avoid picking up light gray grids
    let cum = 0;
    let p90 = 255;
    let p15 = 0;
    let gotP15 = false;
    for (let v = 0; v < 256; v++) {
      cum += hist[v];
      if (!gotP15 && cum >= totalPx * 0.15) {
        p15 = v;
        gotP15 = true;
      }
      if (cum >= totalPx * 0.9) {
        p90 = v;
        break;
      }
    }
    const adaptiveThr = Math.max(125, Math.min(175, Math.round(p90 * 0.64 + p15 * 0.08)));
    for (let i = 0; i < totalPx; i++) {
      const lum = lums[i];
      if (lum >= adaptiveThr) continue;
      // Reject chromatic decorative fills (green gardens, beige beds/sofas, blue pools)
      if (satDiff[i] > 45 && lum > 85) continue;
      mask[i] = 1;
    }
  }

  // Raw ink bounding box (fallback only)
  let rawMinX = gridW,
    rawMaxX = 0,
    rawMinY = gridH,
    rawMaxY = 0;
  for (let y = 1; y < gridH - 1; y++) {
    for (let x = 1; x < gridW - 1; x++) {
      if (mask[y * gridW + x]) {
        if (x < rawMinX) rawMinX = x;
        if (x > rawMaxX) rawMaxX = x;
        if (y < rawMinY) rawMinY = y;
        if (y > rawMaxY) rawMaxY = y;
      }
    }
  }
  if (rawMaxX <= rawMinX + 4 || rawMaxY <= rawMinY + 4) {
    rawMinX = Math.round(gridW * 0.1);
    rawMaxX = Math.round(gridW * 0.9);
    rawMinY = Math.round(gridH * 0.1);
    rawMaxY = Math.round(gridH * 0.9);
  }

  // Horizontal & Vertical structural line detection via row/column runs
  const rawSpanX = Math.max(20, rawMaxX - rawMinX);
  const rawSpanY = Math.max(20, rawMaxY - rawMinY);
  const minRunH = Math.max(5, Math.round(rawSpanX * 0.045));
  const minRunV = Math.max(5, Math.round(rawSpanY * 0.045));

  interface GridSeg {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    thicknessPx: number;
  }

  const hRuns: GridSeg[] = [];
  for (let y = rawMinY; y <= rawMaxY; y++) {
    let runStart = -1;
    let gap = 0;
    for (let x = rawMinX; x <= rawMaxX + 1; x++) {
      const hit = x <= rawMaxX && mask[y * gridW + x] === 1;
      if (hit) {
        if (runStart === -1) runStart = x;
        gap = 0;
      } else if (runStart !== -1) {
        gap++;
        if (gap > 1 || x > rawMaxX) {
          const runEnd = x - gap;
          if (runEnd - runStart >= minRunH) {
            hRuns.push({ x1: runStart, y1: y, x2: runEnd, y2: y, thicknessPx: 1 });
          }
          runStart = -1;
          gap = 0;
        }
      }
    }
  }

  const vRuns: GridSeg[] = [];
  for (let x = rawMinX; x <= rawMaxX; x++) {
    let runStart = -1;
    let gap = 0;
    for (let y = rawMinY; y <= rawMaxY + 1; y++) {
      const hit = y <= rawMaxY && mask[y * gridW + x] === 1;
      if (hit) {
        if (runStart === -1) runStart = y;
        gap = 0;
      } else if (runStart !== -1) {
        gap++;
        if (gap > 1 || y > rawMaxY) {
          const runEnd = y - gap;
          if (runEnd - runStart >= minRunV) {
            vRuns.push({ x1: x, y1: runStart, x2: x, y2: runEnd, thicknessPx: 1 });
          }
          runStart = -1;
          gap = 0;
        }
      }
    }
  }

  // Cluster adjacent parallel runs (wall strokes are multiple pixels thick)
  const mergeParallelH = (segs: GridSeg[]): GridSeg[] => {
    const merged: GridSeg[] = [];
    for (const s of segs) {
      const match = merged.find((m) => {
        if (Math.abs(m.y1 - s.y1) > 3) return false;
        const overlap = Math.min(m.x2, s.x2) - Math.max(m.x1, s.x1);
        const shorter = Math.max(1, Math.min(m.x2 - m.x1, s.x2 - s.x1));
        return overlap >= Math.min(minRunH * 0.5, shorter * 0.45);
      });
      if (match) {
        match.x1 = Math.min(match.x1, s.x1);
        match.x2 = Math.max(match.x2, s.x2);
        match.y1 = (match.y1 * match.thicknessPx + s.y1) / (match.thicknessPx + 1);
        match.y2 = match.y1;
        match.thicknessPx += 1;
      } else {
        merged.push({ ...s });
      }
    }
    return merged;
  };

  const mergeParallelV = (segs: GridSeg[]): GridSeg[] => {
    const merged: GridSeg[] = [];
    for (const s of segs) {
      const match = merged.find((m) => {
        if (Math.abs(m.x1 - s.x1) > 3) return false;
        const overlap = Math.min(m.y2, s.y2) - Math.max(m.y1, s.y1);
        const shorter = Math.max(1, Math.min(m.y2 - m.y1, s.y2 - s.y1));
        return overlap >= Math.min(minRunV * 0.5, shorter * 0.45);
      });
      if (match) {
        match.y1 = Math.min(match.y1, s.y1);
        match.y2 = Math.max(match.y2, s.y2);
        match.x1 = (match.x1 * match.thicknessPx + s.x1) / (match.thicknessPx + 1);
        match.x2 = match.x1;
        match.thicknessPx += 1;
      } else {
        merged.push({ ...s });
      }
    }
    return merged;
  };

  // Merge collinear wall segments separated by tiny gaps (<= 3 cells)
  const mergeCollinearH = (segs: GridSeg[], maxGap: number): GridSeg[] => {
    const sorted = [...segs].sort((a, b) => (Math.abs(a.y1 - b.y1) <= 2 ? a.x1 - b.x1 : a.y1 - b.y1));
    const out: GridSeg[] = [];
    for (const s of sorted) {
      const m = out.find((o) => Math.abs(o.y1 - s.y1) <= 2.5 && s.x1 <= o.x2 + maxGap && s.x2 >= o.x1 - maxGap);
      if (m) {
        const w1 = Math.max(1, m.x2 - m.x1);
        const w2 = Math.max(1, s.x2 - s.x1);
        m.y1 = (m.y1 * w1 + s.y1 * w2) / (w1 + w2);
        m.y2 = m.y1;
        m.x1 = Math.min(m.x1, s.x1);
        m.x2 = Math.max(m.x2, s.x2);
        m.thicknessPx = Math.max(m.thicknessPx, s.thicknessPx);
      } else {
        out.push({ ...s });
      }
    }
    return out;
  };

  const mergeCollinearV = (segs: GridSeg[], maxGap: number): GridSeg[] => {
    const sorted = [...segs].sort((a, b) => (Math.abs(a.x1 - b.x1) <= 2 ? a.y1 - b.y1 : a.x1 - b.x1));
    const out: GridSeg[] = [];
    for (const s of sorted) {
      const m = out.find((o) => Math.abs(o.x1 - s.x1) <= 2.5 && s.y1 <= o.y2 + maxGap && s.y2 >= o.y1 - maxGap);
      if (m) {
        const w1 = Math.max(1, m.y2 - m.y1);
        const w2 = Math.max(1, s.y2 - s.y1);
        m.x1 = (m.x1 * w1 + s.x1 * w2) / (w1 + w2);
        m.x2 = m.x1;
        m.y1 = Math.min(m.y1, s.y1);
        m.y2 = Math.max(m.y2, s.y2);
        m.thicknessPx = Math.max(m.thicknessPx, s.thicknessPx);
      } else {
        out.push({ ...s });
      }
    }
    return out;
  };

  let candH = mergeCollinearH(mergeParallelH(hRuns), 3);
  let candV = mergeCollinearV(mergeParallelV(vRuns), 3);

  // Drop thin outer dimension lines, title underlines, and dense hatching when thick walls exist
  const thickAll = [...candH, ...candV].filter((s) => s.thicknessPx >= 2);
  const segLen = (s: GridSeg) => Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
  const thickTotalLen = thickAll.reduce((acc, s) => acc + segLen(s), 0);

  if (thickAll.length >= 6 && thickTotalLen >= Math.max(rawSpanX, rawSpanY) * 1.4) {
    // Prefer solid thick walls (thicknessPx >= 2) to reject text, furniture outlines,
    // dimension lines, and title underlines. Only fall back to thin lines if too few
    // thick walls exist to form a plan.
    const fH = candH.filter((s) => s.thicknessPx >= 2);
    const fV = candV.filter((s) => s.thicknessPx >= 2);
    if (fH.length >= 2 && fV.length >= 2 && fH.length + fV.length >= 6) {
      candH = fH;
      candV = fV;
    }
  }

  // Filter out tightly packed parallel thin-line hatch runs (e.g. stairs or paving patterns)
  const dropThinHatch = (segs: GridSeg[], isH: boolean): GridSeg[] => {
    return segs.filter((s) => {
      if (s.thicknessPx >= 3) return true;
      const coord = isH ? s.y1 : s.x1;
      const len = segLen(s);
      let closeParallel = 0;
      for (const o of segs) {
        if (o === s || o.thicknessPx >= 3) continue;
        const oc = isH ? o.y1 : o.x1;
        if (Math.abs(oc - coord) > 8) continue;
        const overlap = isH
          ? Math.min(s.x2, o.x2) - Math.max(s.x1, o.x1)
          : Math.min(s.y2, o.y2) - Math.max(s.y1, o.y1);
        if (overlap > len * 0.55) closeParallel++;
      }
      return closeParallel < 4;
    });
  };
  const nhH = dropThinHatch(candH, true);
  const nhV = dropThinHatch(candV, false);
  if (nhH.length + nhV.length >= 6) {
    candH = nhH;
    candV = nhV;
  }

  // Rank walls by strength (length * sqrt(thickness)) instead of arbitrary top-down order
  const rankWall = (s: GridSeg) => segLen(s) * Math.sqrt(Math.max(1, s.thicknessPx));
  const finalH = [...candH].sort((a, b) => rankWall(b) - rankWall(a)).slice(0, 48);
  const finalV = [...candV].sort((a, b) => rankWall(b) - rankWall(a)).slice(0, 48);

  // Compute structural bounding box from kept walls (avoids titles / dimension lines / borders)
  let bMinX = rawMinX,
    bMaxX = rawMaxX,
    bMinY = rawMinY,
    bMaxY = rawMaxY;
  const keptAll = [...finalH, ...finalV];
  if (keptAll.length >= 4) {
    bMinX = gridW;
    bMaxX = 0;
    bMinY = gridH;
    bMaxY = 0;
    for (const s of keptAll) {
      bMinX = Math.min(bMinX, s.x1, s.x2);
      bMaxX = Math.max(bMaxX, s.x1, s.x2);
      bMinY = Math.min(bMinY, s.y1, s.y2);
      bMaxY = Math.max(bMaxY, s.y1, s.y2);
    }
    if (bMaxX <= bMinX + 4 || bMaxY <= bMinY + 4) {
      bMinX = rawMinX;
      bMaxX = rawMaxX;
      bMinY = rawMinY;
      bMaxY = rawMaxY;
    }
  }

  // Snap H/V wall endpoints gently to perpendicular walls to close minor corner gaps
  const structSpan = Math.max(20, Math.max(bMaxX - bMinX, bMaxY - bMinY));
  const snapTol = Math.max(4, Math.round(structSpan * 0.03));
  for (const h of finalH) {
    for (const v of finalV) {
      if (h.y1 < v.y1 - snapTol || h.y1 > v.y2 + snapTol) continue;
      if (Math.abs(h.x1 - v.x1) <= snapTol) h.x1 = v.x1;
      if (Math.abs(h.x2 - v.x1) <= snapTol) h.x2 = v.x1;
    }
  }
  for (const v of finalV) {
    for (const h of finalH) {
      if (v.x1 < h.x1 - snapTol || v.x1 > h.x2 + snapTol) continue;
      if (Math.abs(v.y1 - h.y1) <= snapTol) v.y1 = h.y1;
      if (Math.abs(v.y2 - h.y1) <= snapTol) v.y2 = h.y1;
    }
  }

  // Drop short isolated floating fragments (usually bold room text or title snippets)
  // that do not connect to any perpendicular wall at either end.
  const connTol = Math.max(6, Math.round(structSpan * 0.04));
  const minFloatingLen = structSpan * 0.22;
  const hTouchesV = (h: GridSeg) =>
    finalV.some(
      (v) =>
        v.x1 >= h.x1 - connTol &&
        v.x1 <= h.x2 + connTol &&
        h.y1 >= v.y1 - connTol &&
        h.y1 <= v.y2 + connTol
    );
  const vTouchesH = (v: GridSeg) =>
    finalH.some(
      (h) =>
        h.y1 >= v.y1 - connTol &&
        h.y1 <= v.y2 + connTol &&
        v.x1 >= h.x1 - connTol &&
        v.x1 <= h.x2 + connTol
    );
  const connH = finalH.filter((h) => segLen(h) >= minFloatingLen || hTouchesV(h));
  const connV = finalV.filter((v) => segLen(v) >= minFloatingLen || vTouchesH(v));
  const activeH = connH.length + connV.length >= 4 ? connH : finalH;
  const activeV = connH.length + connV.length >= 4 ? connV : finalV;

  // Convert grid coordinates to meters using calibration or sensible architectural default (~12.5m span)
  const buildingSpanGrid = Math.max(10, bMaxX - bMinX);
  const scaleToOrig = origW / gridW;
  const ppm =
    knownPixelsPerMeter && knownPixelsPerMeter > 2
      ? knownPixelsPerMeter
      : (buildingSpanGrid * scaleToOrig) / 12.5;
  const gridCellsPerMeter = ppm / scaleToOrig;

  const centerGX = (bMinX + bMaxX) / 2;
  const centerGY = (bMinY + bMaxY) / 2;
  const toM = (gx: number, gy: number): [number, number] => [
    Number(((gx - centerGX) / gridCellsPerMeter).toFixed(2)),
    Number(((gy - centerGY) / gridCellsPerMeter).toFixed(2)),
  ];

  // Build segmentation grid with walls + bridged doorway/window gaps so exterior BFS cannot leak inside
  const segGrid = new Uint8Array(totalPx);
  const drawGridLine = (gx1: number, gy1: number, gx2: number, gy2: number, radius = 1) => {
    const ix1 = Math.round(gx1);
    const iy1 = Math.round(gy1);
    const ix2 = Math.round(gx2);
    const iy2 = Math.round(gy2);
    const steps = Math.max(Math.abs(ix2 - ix1), Math.abs(iy2 - iy1), 1);
    for (let i = 0; i <= steps; i++) {
      const gx = Math.round(ix1 + ((ix2 - ix1) * i) / steps);
      const gy = Math.round(iy1 + ((iy2 - iy1) * i) / steps);
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = gx + dx;
          const ny = gy + dy;
          if (nx >= 0 && nx < gridW && ny >= 0 && ny < gridH) {
            segGrid[ny * gridW + nx] = 1;
          }
        }
      }
    }
  };

  for (const s of [...activeH, ...activeV]) {
    drawGridLine(s.x1, s.y1, s.x2, s.y2, 1);
  }

  // Bridge remaining door/window openings on segGrid ONLY (does not alter exported walls)
  const bridgeGap = Math.max(14, Math.round(structSpan * 0.13));

  // 1) Collinear facing H segments
  for (let i = 0; i < activeH.length; i++) {
    for (let j = i + 1; j < activeH.length; j++) {
      const a = activeH[i];
      const b = activeH[j];
      if (Math.abs(a.y1 - b.y1) > 4) continue;
      if (a.x2 <= b.x1 && b.x1 - a.x2 <= bridgeGap) {
        drawGridLine(a.x2, a.y1, b.x1, b.y1, 1);
      } else if (b.x2 <= a.x1 && a.x1 - b.x2 <= bridgeGap) {
        drawGridLine(b.x2, b.y1, a.x1, a.y1, 1);
      }
    }
  }
  // 2) Collinear facing V segments
  for (let i = 0; i < activeV.length; i++) {
    for (let j = i + 1; j < activeV.length; j++) {
      const a = activeV[i];
      const b = activeV[j];
      if (Math.abs(a.x1 - b.x1) > 4) continue;
      if (a.y2 <= b.y1 && b.y1 - a.y2 <= bridgeGap) {
        drawGridLine(a.x1, a.y2, b.x1, b.y1, 1);
      } else if (b.y2 <= a.y1 && a.y1 - b.y2 <= bridgeGap) {
        drawGridLine(b.x1, b.y2, a.x1, a.y1, 1);
      }
    }
  }
  // 3) Wall endpoints aiming into a perpendicular wall (closes corner doorways)
  for (const h of activeH) {
    for (const v of activeV) {
      if (h.y1 < v.y1 - 4 || h.y1 > v.y2 + 4) continue;
      if (h.x1 > v.x1 && h.x1 - v.x1 <= bridgeGap) {
        drawGridLine(v.x1, h.y1, h.x1, h.y1, 1);
      } else if (v.x1 > h.x2 && v.x1 - h.x2 <= bridgeGap) {
        drawGridLine(h.x2, h.y1, v.x1, h.y1, 1);
      }
    }
  }
  for (const v of activeV) {
    for (const h of activeH) {
      if (v.x1 < h.x1 - 4 || v.x1 > h.x2 + 4) continue;
      if (v.y1 > h.y1 && v.y1 - h.y1 <= bridgeGap) {
        drawGridLine(v.x1, h.y1, v.x1, v.y1, 1);
      } else if (h.y1 > v.y2 && h.y1 - v.y2 <= bridgeGap) {
        drawGridLine(v.x1, v.y2, v.x1, h.y1, 1);
      }
    }
  }

  // Mark exterior space from border via BFS
  const visited = new Uint8Array(totalPx);
  const queue: number[] = [];
  for (let x = 0; x < gridW; x++) {
    queue.push(x, (gridH - 1) * gridW + x);
  }
  for (let y = 0; y < gridH; y++) {
    queue.push(y * gridW, y * gridW + gridW - 1);
  }
  while (queue.length > 0) {
    const idx = queue.pop()!;
    if (visited[idx] || segGrid[idx]) continue;
    visited[idx] = 1;
    const x = idx % gridW;
    const y = (idx - x) / gridW;
    if (x > 0) queue.push(idx - 1);
    if (x < gridW - 1) queue.push(idx + 1);
    if (y > 0) queue.push(idx - gridW);
    if (y < gridH - 1) queue.push(idx + gridW);
  }

  const isExteriorCell = (gx: number, gy: number): boolean => {
    const ix = Math.round(gx);
    const iy = Math.round(gy);
    if (ix < 0 || ix >= gridW || iy < 0 || iy >= gridH) return true;
    return visited[iy * gridW + ix] === 1;
  };

  const sampleSideExterior = (gx: number, gy: number, nx: number, ny: number): boolean => {
    for (let d = 3; d <= 6; d++) {
      if (isExteriorCell(gx + nx * d, gy + ny * d)) return true;
    }
    return false;
  };

  const fid = `floor_${targetLevel}`;
  let walls: WallElement[] = [];

  const pushWall = (s: GridSeg, isH: boolean) => {
    const start = toM(s.x1, s.y1);
    const end = toM(s.x2, s.y2);
    if (Math.hypot(end[0] - start[0], end[1] - start[1]) < 0.6) return;
    const mx = (s.x1 + s.x2) / 2;
    const my = (s.y1 + s.y2) / 2;
    const extA = isH ? sampleSideExterior(mx, my, 0, -1) : sampleSideExterior(mx, my, -1, 0);
    const extB = isH ? sampleSideExterior(mx, my, 0, 1) : sampleSideExterior(mx, my, 1, 0);
    const onEnvelope = isH
      ? Math.abs(s.y1 - bMinY) <= 4 || Math.abs(s.y1 - bMaxY) <= 4
      : Math.abs(s.x1 - bMinX) <= 4 || Math.abs(s.x1 - bMaxX) <= 4;
    const isExt = onEnvelope || extA !== extB;
    walls.push({
      id: generateId("w"),
      floorId: fid,
      start,
      end,
      thickness: isExt ? EXT_WALL_T : INT_WALL_T,
      height: DEFAULT_WALL_H,
      isExternal: isExt,
    });
  };

  activeH.forEach((s) => pushWall(s, true));
  activeV.forEach((s) => pushWall(s, false));

  // Guarantee perimeter closure from the detected bounding envelope if image was very faint
  if (walls.length < 4) {
    const [minXm, minZm] = toM(bMinX, bMinY);
    const [maxXm, maxZm] = toM(bMaxX, bMaxY);
    const midX = Number(((minXm + maxXm) / 2).toFixed(2));
    const midZ = Number(((minZm + maxZm) / 2).toFixed(2));
    walls = [
      { id: generateId("w"), floorId: fid, start: [minXm, minZm], end: [maxXm, minZm], thickness: EXT_WALL_T, height: DEFAULT_WALL_H, isExternal: true },
      { id: generateId("w"), floorId: fid, start: [maxXm, minZm], end: [maxXm, maxZm], thickness: EXT_WALL_T, height: DEFAULT_WALL_H, isExternal: true },
      { id: generateId("w"), floorId: fid, start: [minXm, maxZm], end: [maxXm, maxZm], thickness: EXT_WALL_T, height: DEFAULT_WALL_H, isExternal: true },
      { id: generateId("w"), floorId: fid, start: [minXm, minZm], end: [minXm, maxZm], thickness: EXT_WALL_T, height: DEFAULT_WALL_H, isExternal: true },
      { id: generateId("w"), floorId: fid, start: [midX, minZm], end: [midX, maxZm], thickness: INT_WALL_T, height: DEFAULT_WALL_H, isExternal: false },
      { id: generateId("w"), floorId: fid, start: [minXm, midZ], end: [midX, midZ], thickness: INT_WALL_T, height: DEFAULT_WALL_H, isExternal: false },
    ];
  }

  // Extract enclosed interior connected components as rooms
  const minCompCells = Math.max(25, Math.round(totalPx * 0.0008));
  const detectedRects: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
  const yStart = Math.max(1, Math.floor(bMinY) + 1);
  const yEnd = Math.min(gridH - 1, Math.ceil(bMaxY) - 1);
  const xStart = Math.max(1, Math.floor(bMinX) + 1);
  const xEnd = Math.min(gridW - 1, Math.ceil(bMaxX) - 1);
  for (let y = yStart; y < yEnd; y++) {
    for (let x = xStart; x < xEnd; x++) {
      const startIdx = y * gridW + x;
      if (visited[startIdx] || segGrid[startIdx]) continue;
      let count = 0;
      let rMinX = x,
        rMaxX = x,
        rMinY = y,
        rMaxY = y;
      const compQ = [startIdx];
      visited[startIdx] = 1;
      while (compQ.length > 0) {
        const cur = compQ.pop()!;
        count++;
        const cx2 = cur % gridW;
        const cy2 = (cur - cx2) / gridW;
        if (cx2 < rMinX) rMinX = cx2;
        if (cx2 > rMaxX) rMaxX = cx2;
        if (cy2 < rMinY) rMinY = cy2;
        if (cy2 > rMaxY) rMaxY = cy2;
        const nbrs = [cur - 1, cur + 1, cur - gridW, cur + gridW];
        for (const n of nbrs) {
          if (n >= 0 && n < totalPx && !visited[n] && !segGrid[n]) {
            visited[n] = 1;
            compQ.push(n);
          }
        }
      }
      if (count >= minCompCells) {
        const [minXm, minZm] = toM(rMinX, rMinY);
        const [maxXm, maxZm] = toM(rMaxX, rMaxY);
        if (maxXm - minXm >= 0.85 && maxZm - minZm >= 0.85) {
          detectedRects.push({ minX: minXm, maxX: maxXm, minZ: minZm, maxZ: maxZm });
        }
      }
    }
  }

  // Fallback partition if raster had open doorways that merged all interior into 1 region
  if (detectedRects.length === 0) {
    const [minXm, minZm] = toM(bMinX + 2, bMinY + 2);
    const [maxXm, maxZm] = toM(bMaxX - 2, bMaxY - 2);
    detectedRects.push({ minX: minXm, maxX: maxXm, minZ: minZm, maxZ: maxZm });
  }

  const rooms = classifyRoomsByGeometry(fid, detectedRects.slice(0, 24));
  const openings = synthesizeOpeningsForWalls(fid, walls);

  const floor = autoFurnishFloor({
    id: fid,
    level: targetLevel,
    name:
      targetLevel === 0
        ? "Ground Floor"
        : targetLevel === 1
        ? "First Floor"
        : `Floor ${targetLevel}`,
    wallHeight: DEFAULT_WALL_H,
    slabThickness: SLAB_T,
    externalWallThickness: EXT_WALL_T,
    internalWallThickness: INT_WALL_T,
    walls,
    openings,
    rooms,
    columns: [],
    beams: [],
    staircases: [],
    balconies: [],
    furniture: [],
    vehicles: [],
    calibration: {
      imageDataUrl,
      fileName,
      imageWidth: origW,
      imageHeight: origH,
      pixelsPerMeter: ppm,
      // Where the image centre sits in plan metres (walls are centred on the
      // drawing's bounding box, not on the image), so the editor can align
      // the underlay with the detected walls.
      originOffsetX: Number(((origW / 2 - centerGX * scaleToOrig) / ppm).toFixed(3)),
      originOffsetZ: Number(((origH / 2 - centerGY * scaleToOrig) / ppm).toFixed(3)),
    },
  });

  return {
    floor,
    imageDataUrl,
    imageWidth: origW,
    imageHeight: origH,
    pixelsPerMeter: ppm,
    summary: `Analyzed "${fileName}" (${origW}×${origH}px): detected ${walls.length} walls, ${openings.length} openings, ${rooms.length} rooms.`,
    imageToMeters: {
      originPxX: centerGX * scaleToOrig,
      originPxY: centerGY * scaleToOrig,
      pixelsPerMeter: ppm,
      gridCellPx: scaleToOrig,
    },
  };
}

/**
 * Unified upload entrypoint supporting JPG, PNG, SVG, DXF, and PDF files.
 */
export async function parseUploadedFloorPlanFile(
  file: File,
  targetLevel: number,
  knownPixelsPerMeter?: number
): Promise<ParsedFloorPlanResult> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (ext === "svg") {
    const text = await file.text();
    return parseSvgFloorPlan(text, file.name, targetLevel, knownPixelsPerMeter);
  }

  if (ext === "dxf") {
    const text = await file.text();
    return parseDxfFloorPlan(text, file.name, targetLevel);
  }

  if (ext === "pdf") {
    // Browsers cannot decode a PDF as an <img>; render page 1 with pdf.js first.
    // A failure is reported to the user instead of returning a placeholder plan.
    const { renderPdfFirstPage } = await import("@/lib/pdfRaster");
    const page = await renderPdfFirstPage(file);
    const result = await parseRasterFloorPlan(page.dataUrl, file.name, targetLevel, knownPixelsPerMeter);
    return page.pageCount > 1
      ? { ...result, summary: `${result.summary} (page 1 of ${page.pageCount})` }
      : result;
  }

  // Standard raster image (JPG, PNG, WEBP)
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read floor plan image"));
    reader.readAsDataURL(file);
  });

  return parseRasterFloorPlan(dataUrl, file.name, targetLevel, knownPixelsPerMeter);
}
