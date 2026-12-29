/**
 * DXF (AutoCAD R12, ASCII) export of the floor plans, in millimetres.
 * One file, floors placed side by side. Layers follow common AIA names so the
 * drawing drops into an existing CAD template.
 */
import { BuildingProject, FloorData, WallElement } from "@/types/building";
import { computeFloorBounds } from "@/lib/autoFurnish";
import { stairLocalToWorld, staircaseLocalRects } from "@/components/editor/plan/geometry";

const LAYERS: [string, number][] = [
  ["A-WALL", 7],
  ["A-DOOR", 30],
  ["A-GLAZ", 5],
  ["A-AREA-IDEN", 3],
  ["A-ANNO-DIMS", 1],
  ["A-ANNO-TTLB", 2],
  ["A-FLOR-STRS", 6],
  ["S-COLS", 4],
];

type P = [number, number];

class Dxf {
  private out: string[] = [];
  private g(code: number, value: string | number) {
    this.out.push(String(code), typeof value === "number" ? fmt(value) : value);
  }
  line(layer: string, a: P, b: P) {
    this.g(0, "LINE");
    this.g(8, layer);
    this.g(10, a[0]);
    this.g(20, a[1]);
    this.g(30, 0);
    this.g(11, b[0]);
    this.g(21, b[1]);
    this.g(31, 0);
  }
  arc(layer: string, c: P, r: number, startDeg: number, endDeg: number) {
    this.g(0, "ARC");
    this.g(8, layer);
    this.g(10, c[0]);
    this.g(20, c[1]);
    this.g(30, 0);
    this.g(40, r);
    this.g(50, norm(startDeg));
    this.g(51, norm(endDeg));
  }
  text(layer: string, at: P, height: number, s: string, center = true) {
    this.g(0, "TEXT");
    this.g(8, layer);
    this.g(10, at[0]);
    this.g(20, at[1]);
    this.g(30, 0);
    this.g(40, height);
    this.g(1, s.replace(/[\r\n]/g, " "));
    if (center) {
      this.g(72, 1);
      this.g(73, 2);
      this.g(11, at[0]);
      this.g(21, at[1]);
      this.g(31, 0);
    }
  }
  build(entities: (d: Dxf) => void): string {
    this.out = [];
    this.g(0, "SECTION");
    this.g(2, "HEADER");
    this.g(9, "$ACADVER");
    this.g(1, "AC1009");
    this.g(9, "$INSUNITS");
    this.g(70, 4); // millimetres
    this.g(0, "ENDSEC");
    this.g(0, "SECTION");
    this.g(2, "TABLES");
    this.g(0, "TABLE");
    this.g(2, "LAYER");
    this.g(70, LAYERS.length);
    for (const [name, color] of LAYERS) {
      this.g(0, "LAYER");
      this.g(2, name);
      this.g(70, 0);
      this.g(62, color);
      this.g(6, "CONTINUOUS");
    }
    this.g(0, "ENDTAB");
    this.g(0, "ENDSEC");
    this.g(0, "SECTION");
    this.g(2, "ENTITIES");
    entities(this);
    this.g(0, "ENDSEC");
    this.g(0, "EOF");
    return this.out.join("\n") + "\n";
  }
}

const fmt = (v: number) => (Math.round(v * 1000) / 1000).toString();
const norm = (d: number) => ((d % 360) + 360) % 360;
const MM = 1000;

/** Plan (x, z) in metres → DXF (x, y) in mm, y up. */
const toDxf = (p: P, ox: number): P => [(p[0] + ox) * MM, -p[1] * MM];

function wallFloorPlan(d: Dxf, f: FloorData, ox: number, sqft: boolean) {
  const T = (p: P) => toDxf(p, ox);
  for (const w of f.walls) drawWall(d, f, w, T);

  for (const o of f.openings) {
    const w = f.walls.find((x) => x.id === o.wallId);
    if (!w) continue;
    const L = Math.hypot(w.end[0] - w.start[0], w.end[1] - w.start[1]) || 1;
    const ux = (w.end[0] - w.start[0]) / L;
    const uz = (w.end[1] - w.start[1]) / L;
    const a: P = [w.start[0] + ux * (o.offset - o.width / 2), w.start[1] + uz * (o.offset - o.width / 2)];
    const b: P = [w.start[0] + ux * (o.offset + o.width / 2), w.start[1] + uz * (o.offset + o.width / 2)];
    if (o.type === "door" && o.variant === "archway") {
      continue; // open archway: the wall gap is the drawing
    } else if (o.type === "door" && o.variant === "sliding") {
      // Two sliding panels, offset either side of the wall centre-line
      const nx = -uz * (w.thickness / 5);
      const nz = ux * (w.thickness / 5);
      const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const ov = 0.05;
      d.line("A-DOOR", T([a[0] + nx, a[1] + nz]), T([mid[0] + ux * ov + nx, mid[1] + uz * ov + nz]));
      d.line("A-DOOR", T([mid[0] - ux * ov - nx, mid[1] - uz * ov - nz]), T([b[0] - nx, b[1] - nz]));
    } else if (o.type === "door") {
      // Hinge at a; swing matches the on-screen editor (plan angle base → base+90°, y flipped).
      const base = (Math.atan2(uz, ux) * 180) / Math.PI;
      const start = -(base + 90);
      const end = -base;
      const ha = T(a);
      const r = o.width * MM;
      const leaf: P = [ha[0] + Math.cos((start * Math.PI) / 180) * r, ha[1] + Math.sin((start * Math.PI) / 180) * r];
      d.line("A-DOOR", ha, leaf);
      d.arc("A-DOOR", ha, r, start, end);
    } else {
      const nx = -uz * (w.thickness / 4);
      const nz = ux * (w.thickness / 4);
      d.line("A-GLAZ", T([a[0] + nx, a[1] + nz]), T([b[0] + nx, b[1] + nz]));
      d.line("A-GLAZ", T([a[0] - nx, a[1] - nz]), T([b[0] - nx, b[1] - nz]));
      d.line("A-GLAZ", T(a), T(b));
    }
  }

  for (const r of f.rooms) {
    const c: P = [(r.bounds.minX + r.bounds.maxX) / 2, (r.bounds.minZ + r.bounds.maxZ) / 2];
    const area = (r.bounds.maxX - r.bounds.minX) * (r.bounds.maxZ - r.bounds.minZ);
    const at = T(c);
    d.text("A-AREA-IDEN", [at[0], at[1] + 160], 220, r.name.toUpperCase());
    d.text("A-AREA-IDEN", [at[0], at[1] - 160], 160, sqft ? `${Math.round(area * 10.7639)} SQ FT` : `${area.toFixed(1)} SQ M`);
  }

  f.columns.forEach((col, i) => {
    const [cx, cz] = col.position;
    if (col.shape === "round") {
      const rx = col.width / 2;
      const rz = col.depth / 2;
      const segs = 12;
      for (let k = 0; k < segs; k++) {
        const a0 = (k / segs) * Math.PI * 2;
        const a1 = ((k + 1) / segs) * Math.PI * 2;
        d.line("S-COLS", T([cx + Math.cos(a0) * rx, cz + Math.sin(a0) * rz]), T([cx + Math.cos(a1) * rx, cz + Math.sin(a1) * rz]));
      }
    } else {
      const hw = col.width / 2;
      const hd = col.depth / 2;
      const p1: P = [cx - hw, cz - hd];
      const p2: P = [cx + hw, cz - hd];
      const p3: P = [cx + hw, cz + hd];
      const p4: P = [cx - hw, cz + hd];
      d.line("S-COLS", T(p1), T(p2));
      d.line("S-COLS", T(p2), T(p3));
      d.line("S-COLS", T(p3), T(p4));
      d.line("S-COLS", T(p4), T(p1));
      d.line("S-COLS", T(p1), T(p3));
      d.line("S-COLS", T(p2), T(p4));
    }
    d.text("S-COLS", T([cx + col.width / 2 + 0.18, cz - col.depth / 2 - 0.12]), 140, `C${i + 1}`, false);
  });

  for (const s of f.staircases) {
    for (const r of staircaseLocalRects(s)) {
      const p1 = stairLocalToWorld(s, [r.minX, r.minZ]);
      const p2 = stairLocalToWorld(s, [r.maxX, r.minZ]);
      const p3 = stairLocalToWorld(s, [r.maxX, r.maxZ]);
      const p4 = stairLocalToWorld(s, [r.minX, r.maxZ]);
      d.line("A-FLOR-STRS", T(p1), T(p2));
      d.line("A-FLOR-STRS", T(p2), T(p3));
      d.line("A-FLOR-STRS", T(p3), T(p4));
      d.line("A-FLOR-STRS", T(p4), T(p1));
      if (r.kind !== "landing" && r.steps && r.steps > 1 && r.dir) {
        if (r.dir === "-z" || r.dir === "+z") {
          const dz = (r.maxZ - r.minZ) / r.steps;
          for (let i = 1; i < r.steps; i++) {
            const z = r.minZ + i * dz;
            d.line("A-FLOR-STRS", T(stairLocalToWorld(s, [r.minX, z])), T(stairLocalToWorld(s, [r.maxX, z])));
          }
        } else {
          const dx = (r.maxX - r.minX) / r.steps;
          for (let i = 1; i < r.steps; i++) {
            const x = r.minX + i * dx;
            d.line("A-FLOR-STRS", T(stairLocalToWorld(s, [x, r.minZ])), T(stairLocalToWorld(s, [x, r.maxZ])));
          }
        }
      }
    }
    const c = T(s.position);
    d.text("A-FLOR-STRS", c, 180, "STAIR UP");
  }

  // Overall dimensions (simple lines + text) and floor title
  const b = computeFloorBounds({ ...f, rooms: [], balconies: [] });
  const y = b.maxZ + 1.2;
  const x = b.minX - 1.2;
  d.line("A-ANNO-DIMS", T([b.minX, y]), T([b.maxX, y]));
  d.line("A-ANNO-DIMS", T([b.minX, y - 0.15]), T([b.minX, y + 0.15]));
  d.line("A-ANNO-DIMS", T([b.maxX, y - 0.15]), T([b.maxX, y + 0.15]));
  d.text("A-ANNO-DIMS", T([(b.minX + b.maxX) / 2, y + 0.35]), 200, lenText(b.maxX - b.minX, sqft));
  d.line("A-ANNO-DIMS", T([x, b.minZ]), T([x, b.maxZ]));
  d.line("A-ANNO-DIMS", T([x - 0.15, b.minZ]), T([x + 0.15, b.minZ]));
  d.line("A-ANNO-DIMS", T([x - 0.15, b.maxZ]), T([x + 0.15, b.maxZ]));
  d.text("A-ANNO-DIMS", T([x - 0.6, (b.minZ + b.maxZ) / 2]), 200, lenText(b.maxZ - b.minZ, sqft));
  d.text("A-ANNO-TTLB", T([(b.minX + b.maxX) / 2, b.minZ - 1.4]), 350, `${f.name.toUpperCase()} PLAN`);
}

function drawWall(d: Dxf, f: FloorData, w: WallElement, T: (p: P) => P) {
  const L = Math.hypot(w.end[0] - w.start[0], w.end[1] - w.start[1]);
  if (L < 1e-6) return;
  const ux = (w.end[0] - w.start[0]) / L;
  const uz = (w.end[1] - w.start[1]) / L;
  const nx = -uz * (w.thickness / 2);
  const nz = ux * (w.thickness / 2);
  const at = (t: number, side: 1 | -1): P => [w.start[0] + ux * t + nx * side, w.start[1] + uz * t + nz * side];

  // Gaps where openings are, sorted along the wall
  const gaps = f.openings
    .filter((o) => o.wallId === w.id)
    .map((o) => [Math.max(0, o.offset - o.width / 2), Math.min(L, o.offset + o.width / 2)] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  const solid: [number, number][] = [];
  let t = 0;
  for (const [g0, g1] of gaps) {
    if (g0 > t) solid.push([t, g0]);
    t = Math.max(t, g1);
  }
  if (t < L) solid.push([t, L]);

  for (const [s0, s1] of solid) {
    d.line("A-WALL", T(at(s0, 1)), T(at(s1, 1)));
    d.line("A-WALL", T(at(s0, -1)), T(at(s1, -1)));
    d.line("A-WALL", T(at(s0, 1)), T(at(s0, -1)));
    d.line("A-WALL", T(at(s1, 1)), T(at(s1, -1)));
  }
}

function lenText(m: number, ft: boolean) {
  if (!ft) return `${(m * 1000).toFixed(0)}`;
  const inches = Math.round(m / 0.0254);
  return `${Math.floor(inches / 12)}'-${inches % 12}"`;
}

export function projectToDxf(p: BuildingProject, opts: { feetLabels?: boolean } = {}): string {
  const floors = [...p.floors].filter((f) => f.walls.length > 0).sort((a, b) => a.level - b.level);
  const sqft = opts.feetLabels !== false;
  return new Dxf().build((d) => {
    // Floors left to right, 8 m apart (plus room for the dimension lines).
    let cursor = 0;
    for (const f of floors) {
      const b = computeFloorBounds(f);
      wallFloorPlan(d, f, cursor - b.minX, sqft);
      cursor += b.maxX - b.minX + 8;
    }
  });
}
