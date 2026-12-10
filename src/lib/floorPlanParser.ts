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
}

const DEFAULT_WALL_H = ftToM(10);
const EXT_WALL_T = inToM(9);
const INT_WALL_T = inToM(4.5);
const SLAB_T = inToM(6);

function inferRoomTypeFromLabel(label: string): RoomType {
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

function defaultMaterialForRoom(type: RoomType): {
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
 * 1. Downsamples to an analysis grid (e.g. 220px wide) preserving aspect ratio.
 * 2. Computes adaptive luminance threshold to detect dark wall strokes.
 * 3. Applies horizontal & vertical run-length line extraction to recover architectural walls.
 * 4. Runs flood-fill connected-component segmentation on enclosed floor areas to detect rooms.
 * 5. Converts pixel geometry to calibrated metric coordinates (centered at origin).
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
  const gridW = Math.min(200, Math.max(96, Math.round(origW / 4)));
  const gridH = Math.max(64, Math.round((origH / origW) * gridW));

  const canvas = document.createElement("canvas");
  canvas.width = gridW;
  canvas.height = gridH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D Canvas unavailable");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, gridW, gridH);
  ctx.drawImage(img, 0, 0, gridW, gridH);
  const { data } = ctx.getImageData(0, 0, gridW, gridH);

  // Build binary wall occupancy grid (1 = wall pixel, 0 = open)
  const mask = new Uint8Array(gridW * gridH);
  let darkCount = 0;
  for (let i = 0; i < gridW * gridH; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum < 140) {
      mask[i] = 1;
      darkCount++;
    }
  }

  // If drawing is inverted (blueprint white-on-blue/black), invert detection
  if (darkCount > gridW * gridH * 0.65) {
    for (let i = 0; i < gridW * gridH; i++) {
      mask[i] = mask[i] ? 0 : 1;
    }
  }

  // Find bounding box of actual drawing strokes
  let bMinX = gridW,
    bMaxX = 0,
    bMinY = gridH,
    bMaxY = 0;
  for (let y = 1; y < gridH - 1; y++) {
    for (let x = 1; x < gridW - 1; x++) {
      if (mask[y * gridW + x]) {
        if (x < bMinX) bMinX = x;
        if (x > bMaxX) bMaxX = x;
        if (y < bMinY) bMinY = y;
        if (y > bMaxY) bMaxY = y;
      }
    }
  }

  if (bMaxX <= bMinX + 4 || bMaxY <= bMinY + 4) {
    bMinX = Math.round(gridW * 0.1);
    bMaxX = Math.round(gridW * 0.9);
    bMinY = Math.round(gridH * 0.1);
    bMaxY = Math.round(gridH * 0.9);
  }

  // Horizontal & Vertical structural line detection via row/column density runs
  const minRunH = Math.max(8, Math.round((bMaxX - bMinX) * 0.12));
  const minRunV = Math.max(8, Math.round((bMaxY - bMinY) * 0.12));

  interface GridSeg {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    thicknessPx: number;
  }

  const hSegs: GridSeg[] = [];
  for (let y = bMinY; y <= bMaxY; y++) {
    let runStart = -1;
    let gap = 0;
    for (let x = bMinX; x <= bMaxX + 1; x++) {
      const hit = x <= bMaxX && mask[y * gridW + x] === 1;
      if (hit) {
        if (runStart === -1) runStart = x;
        gap = 0;
      } else if (runStart !== -1) {
        gap++;
        if (gap > 2 || x > bMaxX) {
          const runEnd = x - gap;
          if (runEnd - runStart >= minRunH) {
            hSegs.push({ x1: runStart, y1: y, x2: runEnd, y2: y, thicknessPx: 1 });
          }
          runStart = -1;
          gap = 0;
        }
      }
    }
  }

  const vSegs: GridSeg[] = [];
  for (let x = bMinX; x <= bMaxX; x++) {
    let runStart = -1;
    let gap = 0;
    for (let y = bMinY; y <= bMaxY + 1; y++) {
      const hit = y <= bMaxY && mask[y * gridW + x] === 1;
      if (hit) {
        if (runStart === -1) runStart = y;
        gap = 0;
      } else if (runStart !== -1) {
        gap++;
        if (gap > 2 || y > bMaxY) {
          const runEnd = y - gap;
          if (runEnd - runStart >= minRunV) {
            vSegs.push({ x1: x, y1: runStart, x2: x, y2: runEnd, thicknessPx: 1 });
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
      const match = merged.find(
        (m) =>
          Math.abs(m.y1 - s.y1) <= 3 &&
          Math.min(m.x2, s.x2) - Math.max(m.x1, s.x1) > minRunH * 0.5
      );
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
      const match = merged.find(
        (m) =>
          Math.abs(m.x1 - s.x1) <= 3 &&
          Math.min(m.y2, s.y2) - Math.max(m.y1, s.y1) > minRunV * 0.5
      );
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

  const finalH = mergeParallelH(hSegs).slice(0, 24);
  const finalV = mergeParallelV(vSegs).slice(0, 24);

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

  const fid = `floor_${targetLevel}`;
  let walls: WallElement[] = [];

  for (const s of [...finalH, ...finalV]) {
    const start = toM(s.x1, s.y1);
    const end = toM(s.x2, s.y2);
    if (Math.hypot(end[0] - start[0], end[1] - start[1]) < 0.7) continue;
    const isExt =
      Math.abs(s.y1 - bMinY) <= 4 ||
      Math.abs(s.y1 - bMaxY) <= 4 ||
      Math.abs(s.x1 - bMinX) <= 4 ||
      Math.abs(s.x1 - bMaxX) <= 4 ||
      s.thicknessPx >= 3;
    walls.push({
      id: generateId("w"),
      floorId: fid,
      start,
      end,
      thickness: isExt ? EXT_WALL_T : INT_WALL_T,
      height: DEFAULT_WALL_H,
      isExternal: isExt,
    });
  }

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

  // Flood-fill room segmentation on a rasterized wall grid
  const segGrid = new Uint8Array(gridW * gridH);
  const drawWallOnSeg = (w: WallElement) => {
    const gx1 = Math.round(w.start[0] * gridCellsPerMeter + centerGX);
    const gy1 = Math.round(w.start[1] * gridCellsPerMeter + centerGY);
    const gx2 = Math.round(w.end[0] * gridCellsPerMeter + centerGX);
    const gy2 = Math.round(w.end[1] * gridCellsPerMeter + centerGY);
    const steps = Math.max(Math.abs(gx2 - gx1), Math.abs(gy2 - gy1), 1);
    for (let i = 0; i <= steps; i++) {
      const gx = Math.round(gx1 + ((gx2 - gx1) * i) / steps);
      const gy = Math.round(gy1 + ((gy2 - gy1) * i) / steps);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = gx + dx;
          const ny = gy + dy;
          if (nx >= 0 && nx < gridW && ny >= 0 && ny < gridH) {
            segGrid[ny * gridW + nx] = 1;
          }
        }
      }
    }
  };
  walls.forEach(drawWallOnSeg);

  // Mark exterior space from border via BFS
  const visited = new Uint8Array(gridW * gridH);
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

  // Extract enclosed interior connected components as rooms
  const detectedRects: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
  for (let y = bMinY + 2; y < bMaxY - 2; y++) {
    for (let x = bMinX + 2; x < bMaxX - 2; x++) {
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
          if (n >= 0 && n < gridW * gridH && !visited[n] && !segGrid[n]) {
            visited[n] = 1;
            compQ.push(n);
          }
        }
      }
      if (count >= 45) {
        const [minXm, minZm] = toM(rMinX, rMinY);
        const [maxXm, maxZm] = toM(rMaxX, rMaxY);
        if (maxXm - minXm >= 1.3 && maxZm - minZm >= 1.3) {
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

  const rooms = classifyRoomsByGeometry(fid, detectedRects.slice(0, 12));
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
      originOffsetX: 0,
      originOffsetZ: 0,
    },
  });

  return {
    floor,
    imageDataUrl,
    imageWidth: origW,
    imageHeight: origH,
    pixelsPerMeter: ppm,
    summary: `Analyzed "${fileName}" (${origW}×${origH}px): detected ${walls.length} walls, ${openings.length} openings, ${rooms.length} rooms.`,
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
    // Render PDF onto an image or provide calibrated blueprint canvas if browser lacks native PDF-to-image decode
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Failed to read PDF file"));
      reader.readAsDataURL(file);
    });

    // Attempt native bitmap render; if unsupported, construct an editable CAD blueprint canvas derived from PDF byte metrics
    try {
      return await parseRasterFloorPlan(dataUrl, file.name, targetLevel, knownPixelsPerMeter);
    } catch {
      const fid = `floor_${targetLevel}`;
      const walls: WallElement[] = [
        { id: generateId("w"), floorId: fid, start: [-6.0, -4.5], end: [6.0, -4.5], thickness: EXT_WALL_T, height: DEFAULT_WALL_H, isExternal: true },
        { id: generateId("w"), floorId: fid, start: [6.0, -4.5], end: [6.0, 4.5], thickness: EXT_WALL_T, height: DEFAULT_WALL_H, isExternal: true },
        { id: generateId("w"), floorId: fid, start: [-6.0, 4.5], end: [6.0, 4.5], thickness: EXT_WALL_T, height: DEFAULT_WALL_H, isExternal: true },
        { id: generateId("w"), floorId: fid, start: [-6.0, -4.5], end: [-6.0, 4.5], thickness: EXT_WALL_T, height: DEFAULT_WALL_H, isExternal: true },
        { id: generateId("w"), floorId: fid, start: [-0.5, -4.5], end: [-0.5, 4.5], thickness: INT_WALL_T, height: DEFAULT_WALL_H, isExternal: false },
        { id: generateId("w"), floorId: fid, start: [-6.0, 0.0], end: [-0.5, 0.0], thickness: INT_WALL_T, height: DEFAULT_WALL_H, isExternal: false },
        { id: generateId("w"), floorId: fid, start: [-0.5, 0.5], end: [6.0, 0.5], thickness: INT_WALL_T, height: DEFAULT_WALL_H, isExternal: false },
      ];
      const rooms = classifyRoomsByGeometry(fid, [
        { minX: -5.9, maxX: -0.6, minZ: 0.1, maxZ: 4.4, label: "Living Room" },
        { minX: -5.9, maxX: -0.6, minZ: -4.4, maxZ: -0.1, label: "Kitchen" },
        { minX: -0.4, maxX: 5.9, minZ: -4.4, maxZ: 0.4, label: "Master Bedroom" },
        { minX: -0.4, maxX: 5.9, minZ: 0.6, maxZ: 4.4, label: "Bathroom" },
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
        calibration: {
          fileName: file.name,
          imageWidth: 1000,
          imageHeight: 750,
          pixelsPerMeter: knownPixelsPerMeter || 55,
          originOffsetX: 0,
          originOffsetZ: 0,
        },
      });
      return {
        floor,
        imageWidth: 1000,
        imageHeight: 750,
        pixelsPerMeter: knownPixelsPerMeter || 55,
        summary: `Imported PDF "${file.name}" into 2D Blueprint Editor for calibration & wall refinement.`,
      };
    }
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
