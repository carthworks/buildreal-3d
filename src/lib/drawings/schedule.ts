/** Door and window schedule: identical openings grouped under one mark (D1, W1, ...). */
import { BuildingProject } from "@/types/building";

export interface ScheduleRow {
  mark: string;
  type: "door" | "window";
  variant: string;
  widthM: number;
  heightM: number;
  sillM: number;
  /** count per floor name, in floor order */
  perFloor: Record<string, number>;
  total: number;
}

const VARIANT_LABEL: Record<string, string> = {
  "door:single": "Single leaf door",
  "door:double": "Double leaf door",
  "door:sliding": "Sliding door",
  "door:main_entry": "Main entrance door",
  "door:archway": "Open archway",
  "window:casement": "Casement window",
  "window:sliding": "Sliding window",
  "window:picture": "Fixed picture window",
  "window:bay": "Bay window",
  "window:ventilator": "Ventilator",
};

export function buildSchedule(p: BuildingProject): { rows: ScheduleRow[]; floors: string[] } {
  const floors = [...p.floors].sort((a, b) => a.level - b.level).filter((f) => f.openings.length > 0);
  const map = new Map<string, ScheduleRow>();
  for (const f of floors) {
    for (const o of f.openings) {
      const w = Math.round(o.width * 100) / 100;
      const h = Math.round(o.height * 100) / 100;
      const sill = o.type === "window" ? Math.round(o.sillHeight * 100) / 100 : 0;
      const key = `${o.type}|${o.variant}|${w}|${h}|${sill}`;
      let row = map.get(key);
      if (!row) {
        row = {
          mark: "",
          type: o.type,
          variant: VARIANT_LABEL[`${o.type}:${o.variant}`] ?? o.variant,
          widthM: w,
          heightM: h,
          sillM: sill,
          perFloor: {},
          total: 0,
        };
        map.set(key, row);
      }
      row.perFloor[f.name] = (row.perFloor[f.name] ?? 0) + 1;
      row.total++;
    }
  }
  const rows = [...map.values()].sort((a, b) =>
    a.type !== b.type ? (a.type === "door" ? -1 : 1) : b.widthM - a.widthM || b.heightM - a.heightM
  );
  let d = 0;
  let wn = 0;
  for (const r of rows) r.mark = r.type === "door" ? `D${++d}` : `W${++wn}`;
  return { rows, floors: floors.map((f) => f.name) };
}
