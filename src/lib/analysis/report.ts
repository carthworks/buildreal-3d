"use client";

/** Two-page PDF report: cost estimate (BOQ) and Vastu check. */
import { BuildingProject } from "@/types/building";
import { BrandSettings } from "@/types/settings";
import { fitView } from "@/components/editor/plan/geometry";
import { renderPlan } from "@/components/editor/plan/renderPlan";
import { A3_LANDSCAPE_PT, canvasesToPdfBlob, downloadBlob } from "@/lib/drawings/pdf";
import { drawSheetFrame, drawTable, newSheet, sheetTitle } from "@/lib/drawings/sheet";
import { Estimate, MASONRY_SPECS, RCC_SPECS, SQFT, inr, inrShort } from "./estimate";
import { VastuResult, ZONE_NAMES } from "./vastu";

export function exportReportPDF(
  p: BuildingProject,
  s: BrandSettings,
  est: Estimate,
  vastu: VastuResult,
  fileName: string
) {
  const brand = `${s.brandName || "BuildReal"} ${s.brandAccentText || ""}`.trim();
  const info = (title: string, no: string) => ({
    brand,
    firm: s.firmName || brand,
    designer: `Prepared by ${s.designerName || "Principal Architect"}`,
    project: p.name,
    sheetTitle: title,
    sheetNo: no,
    note: s.location || undefined,
    accent: s.brandColor,
  });

  // Page 1: estimate
  const [c1, x1] = newSheet();
  const b1 = drawSheetFrame(x1, info("Cost estimate", "E-01"));
  const mas = MASONRY_SPECS[est.specs.masonry];
  const rcc = RCC_SPECS[est.specs.concreteGrade];
  sheetTitle(
    x1,
    b1.x,
    b1.y + 30,
    `Cost estimate · ${inrShort(est.total)}`,
    `Spec: ${mas.label} · ${rcc.label} · Built-up ${Math.round(est.builtUpM2 * SQFT).toLocaleString("en-IN")} sq ft · ${inr(est.perSqFt)}/sq ft`
  );
  const rows: string[][] = [];
  let group = "";
  for (const l of est.lines) {
    if (l.group !== group) {
      rows.push([`§${l.group}`]);
      group = l.group;
    }
    rows.push([
      l.item,
      l.qty < 10 && l.unit === "nos" ? String(Math.round(l.qty)) : l.qty.toFixed(l.unit === "nos" ? 0 : 1),
      l.unit,
      inr(l.rate),
      inr(l.amount),
      l.basis === "measured" ? "Measured" : "Allowance",
    ]);
  }
  const totalsStart = rows.length;
  rows.push(["Subtotal", "", "", "", inr(est.subtotal), ""]);
  rows.push(["Contractor overhead and profit", "", "", "", inr(est.overhead), ""]);
  rows.push(["Contingency", "", "", "", inr(est.contingency), ""]);
  rows.push(["TOTAL", "", "", "", inr(est.total), ""]);
  drawTable(
    x1,
    b1.x,
    b1.y + 70,
    [
      { label: "Item", width: 980 },
      { label: "Qty", width: 170, align: "right" },
      { label: "Unit", width: 110, align: "center" },
      { label: "Rate", width: 220, align: "right" },
      { label: "Amount", width: 260, align: "right" },
      { label: "Basis", width: 180, align: "center" },
    ],
    rows,
    { rowH: Math.min(38, Math.floor((b1.h - 90) / (rows.length + 1))), font: 19, boldRows: [totalsStart, totalsStart + 3] }
  );
  // Materials box on the right
  const mx = b1.x + 1920 + 40;
  x1.fillStyle = "#f8fafc";
  x1.fillRect(mx, b1.y + 70, b1.x + b1.w - mx, 330);
  x1.strokeStyle = "#cbd5e1";
  x1.strokeRect(mx, b1.y + 70, b1.x + b1.w - mx, 330);
  x1.fillStyle = "#0f172a";
  x1.textAlign = "left";
  x1.font = "700 24px Inter, system-ui, sans-serif";
  x1.fillText("Materials (approx.)", mx + 20, b1.y + 110);
  x1.font = "500 21px Inter, system-ui, sans-serif";
  const m = est.materials;
  [
    `Cement: ${m.cementBags.toLocaleString("en-IN")} bags`,
    `Steel: ${(m.steelKg / 1000).toFixed(1)} t`,
    `Sand: ${(m.sandM3 * 35.315).toFixed(0)} cft`,
    `Aggregate: ${(m.aggregateM3 * 35.315).toFixed(0)} cft`,
    `${m.masonryUnitLabel}: ${m.bricks.toLocaleString("en-IN")}`,
  ].forEach((t, i) => x1.fillText(t, mx + 20, b1.y + 155 + i * 46));

  // Page 2: Stage-wise cash flow & procurement schedule
  const [cCf, xCf] = newSheet();
  const bCf = drawSheetFrame(xCf, info("Cash flow & procurement", "E-02"));
  const totalWeeks = est.stages[est.stages.length - 1]?.endWeek ?? 0;
  sheetTitle(
    xCf,
    bCf.x,
    bCf.y + 30,
    `Stage-wise cash flow & procurement · ${totalWeeks} weeks`,
    `Spec: ${mas.label} · ${rcc.label} · Amounts include overhead & contingency apportioned by stage.`
  );
  const cfRows = est.stages.map((st) => [
    st.name,
    `W${st.startWeek}–W${st.endWeek}`,
    inr(st.amount),
    `${st.pct}%`,
    `${st.cumulativePct}%`,
    st.cementBags ? `${st.cementBags.toLocaleString("en-IN")} bags` : "—",
    st.steelKg ? `${(st.steelKg / 1000).toFixed(2)} t` : "—",
    st.sandM3 ? `${st.sandM3.toFixed(1)} m³` : "—",
    st.aggregateM3 ? `${st.aggregateM3.toFixed(1)} m³` : "—",
    st.masonryUnits ? st.masonryUnits.toLocaleString("en-IN") : "—",
  ]);
  cfRows.push([
    "Total",
    `${totalWeeks} wks`,
    inr(est.total),
    "100%",
    "100%",
    `${m.cementBags.toLocaleString("en-IN")} bags`,
    `${(m.steelKg / 1000).toFixed(2)} t`,
    `${m.sandM3.toFixed(1)} m³`,
    `${m.aggregateM3.toFixed(1)} m³`,
    m.bricks.toLocaleString("en-IN"),
  ]);
  drawTable(
    xCf,
    bCf.x,
    bCf.y + 80,
    [
      { label: "Construction stage", width: 560 },
      { label: "Timeline", width: 170, align: "center" },
      { label: "Payment", width: 220, align: "right" },
      { label: "Share", width: 120, align: "right" },
      { label: "Cumul.", width: 120, align: "right" },
      { label: "Cement", width: 180, align: "right" },
      { label: "Steel", width: 150, align: "right" },
      { label: "Sand", width: 150, align: "right" },
      { label: "Aggregate", width: 170, align: "right" },
      { label: m.masonryUnitLabel, width: 200, align: "right" },
    ],
    cfRows,
    { rowH: 52, font: 19, boldRows: [cfRows.length - 1] }
  );

  // Page 3: Vastu
  const [c2, x2] = newSheet();
  const b2 = drawSheetFrame(x2, info("Vastu check", "E-03"));
  sheetTitle(
    x2,
    b2.x,
    b2.y + 30,
    `Vastu check · ${vastu.score}%`,
    `North is ${vastu.northAngleDeg}° clockwise from plan-up. Based on common Vastu guidelines; consult your Vastu advisor for final decisions.`
  );
  const ground = [...p.floors].filter((f) => f.walls.length + f.rooms.length > 0).sort((a, b) => a.level - b.level)[0];
  const planW = 900;
  const planH = 760;
  if (ground) {
    const off = document.createElement("canvas");
    off.width = planW;
    off.height = planH;
    const o = off.getContext("2d")!;
    const k = 1.5; // larger labels for print
    o.scale(k, k);
    renderPlan(o, {
      width: planW / k,
      height: planH / k,
      view: fitView(ground, planW / k, planH / k, 50 / k),
      floor: ground,
      theme: "light",
      unit: "ft",
      showDimensions: false,
      wallLabels: false,
      labelMode: "names",
      showGrid: false,
      showNorth: true,
      northAngleDeg: vastu.northAngleDeg,
      vastuGrid: true,
    });
    x2.drawImage(off, b2.x, b2.y + 80);
    x2.strokeStyle = "#cbd5e1";
    x2.strokeRect(b2.x, b2.y + 80, planW, planH);
    x2.fillStyle = "#64748b";
    x2.font = "500 20px Inter, system-ui, sans-serif";
    x2.fillText(`${ground.name}, with the 3 × 3 Vastu grid`, b2.x, b2.y + 80 + planH + 34);
  }
  const verdictText = { good: "Ideal", ok: "Acceptable", avoid: "Avoid" } as const;
  drawTable(
    x2,
    b2.x + planW + 50,
    b2.y + 80,
    [
      { label: "Element", width: 270 },
      { label: "Room", width: 290 },
      { label: "Floor", width: 180 },
      { label: "Zone", width: 300 },
      { label: "Verdict", width: 150, align: "center" },
    ],
    vastu.items.map((i) => [i.label, i.name, i.floorName, ZONE_NAMES[i.zone], verdictText[i.verdict]]),
    { rowH: 40, font: 19 }
  );

  downloadBlob(canvasesToPdfBlob([c1, cCf, c2], A3_LANDSCAPE_PT, 0.9), `${fileName}.pdf`);
}
