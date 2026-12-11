"use client";

/**
 * Drawing set (multi-page PDF): one plan sheet per floor, an elevations sheet
 * (front, right, rear, left) and a door/window schedule with an area statement.
 */
import { BuildingProject } from "@/types/building";
import { BrandSettings } from "@/types/settings";
import { fitView } from "@/components/editor/plan/geometry";
import { renderPlan } from "@/components/editor/plan/renderPlan";
import { DisplayUnit, fmtLen } from "@/components/editor/plan/units";
import { takeoffProject } from "@/lib/analysis/takeoff";
import { SQFT } from "@/lib/analysis/estimate";
import { ElevationSide, SIDE_LABEL, facingName, renderElevation } from "./elevations";
import { buildSchedule } from "./schedule";
import { A3_LANDSCAPE_PT, canvasesToPdfBlob, downloadBlob } from "./pdf";
import { SheetInfo, drawSheetFrame, drawTable, newSheet, sheetTitle } from "./sheet";

export function buildDrawingSetPages(p: BuildingProject, s: BrandSettings, unit: DisplayUnit = "ft"): HTMLCanvasElement[] {
  const brand = `${s.brandName || "BuildReal"} ${s.brandAccentText || ""}`.trim();
  const base = (title: string, no: string): SheetInfo => ({
    brand,
    firm: s.firmName || brand,
    designer: `Designed by ${s.designerName || "Principal Architect"}`,
    project: p.name,
    sheetTitle: title,
    sheetNo: no,
    note: s.location || undefined,
    accent: s.brandColor,
  });
  const pages: HTMLCanvasElement[] = [];
  const floors = [...p.floors].filter((f) => f.walls.length + f.rooms.length > 0).sort((a, b) => a.level - b.level);
  const take = takeoffProject(p);

  // 1. Floor plans
  floors.forEach((f, i) => {
    const [c, ctx] = newSheet();
    const box = drawSheetFrame(ctx, base(`${f.name} plan`, `A-${101 + i}`));
    const t = take.floors.find((x) => x.floorId === f.id);
    sheetTitle(
      ctx,
      box.x,
      box.y + 30,
      `${f.name} plan`,
      t ? `Carpet ${Math.round(t.carpetM2 * SQFT).toLocaleString("en-IN")} sq ft · Built-up ${Math.round(t.builtUpM2 * SQFT).toLocaleString("en-IN")} sq ft · Wall height ${fmtLen(f.wallHeight, unit)}` : undefined
    );
    const pw = box.w;
    const ph = box.h - 80;
    const off = document.createElement("canvas");
    off.width = pw;
    off.height = ph;
    const octx = off.getContext("2d")!;
    // Draw at 1.8× so labels and line weights read at A3 (the renderer's
    // sizes are tuned for the screen).
    const k = 1.8;
    octx.scale(k, k);
    renderPlan(octx, {
      width: pw / k,
      height: ph / k,
      view: fitView(f, pw / k, ph / k, 130 / k),
      floor: f,
      theme: "light",
      unit,
      showDimensions: true,
      showGrid: false,
      showNorth: true,
      northAngleDeg: p.site?.northAngleDeg ?? 0,
    });
    ctx.drawImage(off, box.x, box.y + 80);
    pages.push(c);
  });

  // 2. Elevations
  {
    const [c, ctx] = newSheet();
    const box = drawSheetFrame(ctx, base("Elevations", `A-${201}`));
    sheetTitle(ctx, box.x, box.y + 30, "Elevations", "Generated from the 3D model. Levels in metres above finished floor level (FFL).");
    const sides: ElevationSide[] = ["front", "right", "rear", "left"];
    const top = box.y + 80;
    const cellW = box.w / 2;
    const cellH = (box.h - 80) / 2;
    sides.forEach((side, i) => {
      const cx = box.x + (i % 2) * cellW;
      const cy = top + Math.floor(i / 2) * cellH;
      renderElevation(ctx, { x: cx + 10, y: cy + 6, w: cellW - 20, h: cellH - 64 }, p, side);
      ctx.textAlign = "center";
      ctx.fillStyle = "#0f172a";
      ctx.font = "700 26px Inter, system-ui, sans-serif";
      ctx.fillText(`${SIDE_LABEL[side].toUpperCase()}`, cx + cellW / 2, cy + cellH - 30);
      ctx.fillStyle = "#64748b";
      ctx.font = "500 20px Inter, system-ui, sans-serif";
      ctx.fillText(`Faces ${facingName(p, side)}`, cx + cellW / 2, cy + cellH - 6);
    });
    pages.push(c);
  }

  // 3. Schedule + area statement
  {
    const [c, ctx] = newSheet();
    const box = drawSheetFrame(ctx, base("Door & window schedule", `A-${301}`));
    sheetTitle(ctx, box.x, box.y + 30, "Door & window schedule");
    const sch = buildSchedule(p);
    const floorCols = sch.floors.map((n) => ({ label: n.replace(/ floor/i, ""), width: 150, align: "center" as const }));
    const cols = [
      { label: "Mark", width: 110 },
      { label: "Description", width: 420 },
      { label: "Width", width: 160, align: "right" as const },
      { label: "Height", width: 160, align: "right" as const },
      { label: "Sill", width: 140, align: "right" as const },
      ...floorCols,
      { label: "Total", width: 120, align: "center" as const },
    ];
    const rows = sch.rows.map((r) => [
      r.mark,
      r.variant,
      fmtLen(r.widthM, unit),
      fmtLen(r.heightM, unit),
      r.type === "window" ? fmtLen(r.sillM, unit) : "—",
      ...sch.floors.map((n) => String(r.perFloor[n] ?? "")),
      String(r.total),
    ]);
    let y = drawTable(ctx, box.x, box.y + 70, cols, rows.length ? rows : [["—", "No doors or windows drawn yet"]]);

    y += 70;
    sheetTitle(ctx, box.x, y, "Area statement");
    const areaRows = take.floors.map((f) => [
      f.name,
      `${Math.round(f.carpetM2 * SQFT).toLocaleString("en-IN")}`,
      `${Math.round(f.builtUpM2 * SQFT).toLocaleString("en-IN")}`,
      `${f.carpetM2.toFixed(1)}`,
      `${f.builtUpM2.toFixed(1)}`,
    ]);
    areaRows.push([
      "Total",
      `${Math.round(take.carpetM2 * SQFT).toLocaleString("en-IN")}`,
      `${Math.round(take.builtUpM2 * SQFT).toLocaleString("en-IN")}`,
      `${take.carpetM2.toFixed(1)}`,
      `${take.builtUpM2.toFixed(1)}`,
    ]);
    y = drawTable(
      ctx,
      box.x,
      y + 40,
      [
        { label: "Floor", width: 360 },
        { label: "Carpet (sq ft)", width: 260, align: "right" },
        { label: "Built-up (sq ft)", width: 260, align: "right" },
        { label: "Carpet (m²)", width: 220, align: "right" },
        { label: "Built-up (m²)", width: 220, align: "right" },
      ],
      areaRows,
      { boldRows: [areaRows.length - 1] }
    );

    ctx.fillStyle = "#475569";
    ctx.font = "500 20px Inter, system-ui, sans-serif";
    ctx.textAlign = "left";
    const notes = [
      "Notes",
      "1. Carpet area is the sum of room areas; built-up area adds the plan area of walls.",
      "2. Door and window sizes are clear opening sizes. Heights are from finished floor level.",
      "3. Drawings are generated from the BuildReal model for presentation and coordination. Verify all dimensions on site.",
    ];
    notes.forEach((n, i) => {
      ctx.font = i === 0 ? "700 22px Inter, system-ui, sans-serif" : "500 20px Inter, system-ui, sans-serif";
      ctx.fillText(n, box.x, y + 70 + i * 34);
    });
    pages.push(c);
  }
  return pages;
}

export function exportDrawingSetPDF(p: BuildingProject, s: BrandSettings, fileName: string, unit: DisplayUnit = "ft"): boolean {
  const pages = buildDrawingSetPages(p, s, unit);
  if (pages.length === 0) return false;
  downloadBlob(canvasesToPdfBlob(pages, A3_LANDSCAPE_PT, 0.9), `${fileName}.pdf`);
  return true;
}
