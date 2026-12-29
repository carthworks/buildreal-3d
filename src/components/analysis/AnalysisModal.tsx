"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Calculator, CalendarRange, Compass, Download, FileSpreadsheet, RotateCcw, RotateCw, X } from "lucide-react";
import { useBuildingStore } from "@/store/useBuildingStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useEstimateRatesStore } from "@/store/useEstimateRatesStore";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ProjectTakeoff, takeoffProject } from "@/lib/analysis/takeoff";
import {
  ConcreteGrade,
  Estimate,
  EstimateRates,
  MASONRY_SPECS,
  MasonrySpec,
  RCC_SPECS,
  SQFT,
  buildEstimate,
  estimateToCsv,
  inr,
  inrShort,
} from "@/lib/analysis/estimate";
import { VastuItem, ZONE_NAMES, analyseProject } from "@/lib/analysis/vastu";
import { exportReportPDF } from "@/lib/analysis/report";
import { downloadBlob } from "@/lib/drawings/pdf";
import { buildExportFileBase } from "@/lib/exportFilename";
import { fitView } from "@/components/editor/plan/geometry";
import { renderPlan } from "@/components/editor/plan/renderPlan";

type Tab = "estimate" | "cashflow" | "vastu";

/** Published Chennai range for standard construction, 2026 (for orientation only). */
const BENCHMARK = { low: 2000, high: 2700, label: "Typical Chennai standard construction, 2026" };

export const AnalysisModal: React.FC<{ open: boolean; onClose: () => void; initialTab?: Tab }> = ({ open, onClose, initialTab }) => {
  const project = useBuildingStore((s) => s.project);
  const updateSite = useBuildingStore((s) => s.updateSite);
  const settings = useSettingsStore((s) => s.settings);
  const { rates, hydrated, hydrate, setRates, reset } = useEstimateRatesStore();
  const [tab, setTab] = useState<Tab>(initialTab ?? "estimate");
  const [unit, setUnit] = useState<"sqft" | "m2">("sqft");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (open && !hydrated) hydrate();
    if (open && initialTab) setTab(initialTab);
  }, [open, hydrated, hydrate, initialTab]);

  const take = useMemo(() => takeoffProject(project), [project]);
  const est = useMemo(() => buildEstimate(take, rates), [take, rates]);
  const baselineEst = useMemo(
    () =>
      buildEstimate(take, {
        ...rates,
        specs: { masonry: "clay_brick", concreteGrade: "M20" },
      }),
    [take, rates]
  );
  const vastu = useMemo(() => analyseProject(project), [project]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const fileBase = (suffix: string) =>
    buildExportFileBase(settings, project.name, suffix);
  const empty = take.floors.length === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Estimate and Vastu"
        className="flex h-full max-h-[900px] w-full max-w-[1400px] flex-col overflow-hidden rounded-sm border border-[#282b31] bg-[#0f1012] shadow-2xl"
      >
        <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[#282b31] px-4 py-2.5">
          <div className="font-display text-sm font-semibold text-[#f4f2ec]">Estimate &amp; Vastu</div>
          <div className="flex rounded-sm border border-[#282b31] bg-[#16181c] p-0.5 sm:ml-3">
            {(
              [
                ["estimate", "Cost estimate", Calculator],
                ["cashflow", "Cash flow", CalendarRange],
                ["vastu", "Vastu check", Compass],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-[12px] font-medium cursor-pointer",
                  tab === id ? "bg-[#282b31] text-[#f4f2ec]" : "text-[#8f8e87] hover:text-[#f4f2ec]"
                )}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {tab === "estimate" && (
              <div className="flex rounded-sm border border-[#282b31] p-0.5 text-[11px]">
                {(["sqft", "m2"] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={cn(
                      "rounded-sm px-2 py-0.5 font-mono cursor-pointer",
                      unit === u ? "bg-[#282b31] text-[#f4f2ec]" : "text-[#8f8e87]"
                    )}
                  >
                    {u === "sqft" ? "sq ft" : "m²"}
                  </button>
                ))}
              </div>
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={empty}
              className="rounded-sm border-[#282b31] bg-[#16181c] text-[#f4f2ec] hover:bg-[#1d2026]"
              onClick={() => downloadBlob(new Blob([estimateToCsv(est)], { type: "text/csv" }), `${fileBase("estimate")}.csv`)}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button
              size="sm"
              disabled={empty || exporting}
              style={{
                backgroundColor: "var(--site-accent, #f59e0b)",
                color: "var(--site-accent-ink, #111214)",
              }}
              className="rounded-sm font-semibold hover:opacity-90"
              onClick={async () => {
                setExporting(true);
                await new Promise((r) => setTimeout(r, 60)); // let the busy state paint
                try {
                  exportReportPDF(project, settings, est, vastu, fileBase("estimate-vastu"));
                } finally {
                  setExporting(false);
                }
              }}
            >
              <Download className="h-3.5 w-3.5" /> {exporting ? "Preparing…" : "PDF report"}
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {empty ? (
          <div className="flex flex-1 items-center justify-center text-sm text-zinc-400">
            Draw or import a floor plan first. The estimate is measured from walls, rooms and openings.
          </div>
        ) : tab === "estimate" ? (
          <EstimateView
            est={est}
            baselineTotal={baselineEst.total}
            take={take}
            unit={unit}
            rates={rates}
            setRates={setRates}
            reset={reset}
          />
        ) : tab === "cashflow" ? (
          <CashFlowView est={est} />
        ) : (
          <VastuView
            project={project}
            items={vastu.items}
            score={vastu.score}
            north={vastu.northAngleDeg}
            setNorth={(d) => updateSite({ northAngleDeg: ((Math.round(d) % 360) + 360) % 360 })}
          />
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------

function EstimateView({
  est,
  baselineTotal,
  take,
  unit,
  rates,
  setRates,
  reset,
}: {
  est: Estimate;
  baselineTotal: number;
  take: ProjectTakeoff;
  unit: "sqft" | "m2";
  rates: EstimateRates;
  setRates: (r: EstimateRates) => void;
  reset: () => void;
}) {
  const q = (qty: number, u: string) => {
    if (unit === "sqft" && u === "m²") return { v: qty * SQFT, u: "sq ft" };
    if (unit === "sqft" && u === "m³") return { v: qty * 35.3147, u: "cft" };
    return { v: qty, u };
  };
  const rateIn = (rate: number, u: string) => (unit === "sqft" && u === "m²" ? rate / SQFT : unit === "sqft" && u === "m³" ? rate / 35.3147 : rate);
  const groups = [...new Set(est.lines.map((l) => l.group))];
  const builtUp = unit === "sqft" ? `${Math.round(est.builtUpM2 * SQFT).toLocaleString("en-IN")} sq ft` : `${est.builtUpM2.toFixed(1)} m²`;
  const carpet = unit === "sqft" ? `${Math.round(est.carpetM2 * SQFT).toLocaleString("en-IN")} sq ft` : `${est.carpetM2.toFixed(1)} m²`;
  const pos = Math.max(0, Math.min(1, (est.perSqFt - 1200) / (3600 - 1200)));
  const bLow = (BENCHMARK.low - 1200) / 2400;
  const bHigh = (BENCHMARK.high - 1200) / 2400;
  const delta = est.total - baselineTotal;
  const specs = rates.specs ?? { masonry: "clay_brick", concreteGrade: "M20" };
  const activeMas = MASONRY_SPECS[specs.masonry];
  const activeRcc = RCC_SPECS[specs.concreteGrade];
  const colCount = take.floors.reduce((s, f) => s + f.columnCount, 0);
  const colRccM3 = take.floors.reduce((s, f) => s + f.columnRccM3, 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      <div className="min-w-0 flex-1 overflow-x-auto p-4 lg:overflow-y-auto">
        {/* Specification Switcher */}
        <div className="mb-3 flex flex-wrap items-center gap-2.5 rounded-sm border border-[#282b31] bg-[#16181c] px-3 py-2">
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-[#8f8e87]">Masonry</span>
            {(Object.keys(MASONRY_SPECS) as MasonrySpec[]).map((ms) => {
              const active = specs.masonry === ms;
              return (
                <button
                  key={ms}
                  type="button"
                  onClick={() => setRates({ ...rates, specs: { ...specs, masonry: ms } })}
                  className={cn(
                    "rounded-sm border px-2 py-1 text-[11px] font-medium cursor-pointer transition-colors",
                    active
                      ? "border-[var(--site-accent,#f59e0b)]/70 bg-[var(--site-accent,#f59e0b)]/15 text-[#f4f2ec]"
                      : "border-[#282b31] bg-[#0f1012] text-[#8f8e87] hover:text-[#f4f2ec]"
                  )}
                >
                  {MASONRY_SPECS[ms].shortLabel}
                </button>
              );
            })}
          </div>
          <div className="h-4 w-px bg-[#282b31] hidden sm:block" />
          <div className="flex items-center gap-1">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-[#8f8e87]">RCC</span>
            {(["M20", "M25"] as ConcreteGrade[]).map((gr) => {
              const active = specs.concreteGrade === gr;
              return (
                <button
                  key={gr}
                  type="button"
                  onClick={() => setRates({ ...rates, specs: { ...specs, concreteGrade: gr } })}
                  className={cn(
                    "rounded-sm border px-2 py-1 font-mono text-[11px] font-medium cursor-pointer transition-colors",
                    active
                      ? "border-[var(--site-accent,#f59e0b)]/70 bg-[var(--site-accent,#f59e0b)]/15 text-[#f4f2ec]"
                      : "border-[#282b31] bg-[#0f1012] text-[#8f8e87] hover:text-[#f4f2ec]"
                  )}
                >
                  {gr}
                </button>
              );
            })}
          </div>
          <div className="ml-auto text-[11px] font-mono">
            {delta === 0 ? (
              <span className="text-[#8f8e87]">Baseline ({activeMas.shortLabel} + {specs.concreteGrade})</span>
            ) : delta < 0 ? (
              <span className="rounded-sm bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                Saves {inrShort(Math.abs(delta))} vs Clay+M20
              </span>
            ) : (
              <span className="rounded-sm bg-amber-500/15 px-2 py-0.5 text-amber-300">
                +{inrShort(delta)} vs Clay+M20
              </span>
            )}
          </div>
        </div>
        {colCount > 0 && (
          <div className="mb-3 text-[11px] text-[#8f8e87]">
            Drawing includes <span className="font-mono text-[#f4f2ec]">{colCount}</span> placed structural column(s) (~
            <span className="font-mono text-[#f4f2ec]">{colRccM3.toFixed(2)} m³</span> concrete volume). Active mix: {activeRcc.label}.
          </div>
        )}
        <table className="w-full min-w-[540px] text-[12px]">
          <thead className="sticky top-0 bg-zinc-950">
            <tr className="border-b border-zinc-800 text-left text-[11px] uppercase tracking-wider text-zinc-500">
              <th className="py-2 pr-2 font-medium">Item</th>
              <th className="py-2 pr-2 text-right font-medium">Quantity</th>
              <th className="py-2 pr-2 text-right font-medium">Rate</th>
              <th className="py-2 pr-2 text-right font-medium">Amount</th>
              <th className="py-2 text-center font-medium">Basis</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => {
              const lines = est.lines.filter((l) => l.group === g);
              const sub = lines.reduce((s, l) => s + l.amount, 0);
              return (
                <React.Fragment key={g}>
                  <tr className="border-b border-zinc-800/70 bg-zinc-900/60">
                    <td className="py-1.5 pl-1 font-semibold text-zinc-200" colSpan={3}>
                      {g}
                    </td>
                    <td className="py-1.5 pr-2 text-right font-mono font-semibold text-zinc-200">{inr(sub)}</td>
                    <td className="text-center text-[10.5px] text-zinc-500">{Math.round((sub / est.subtotal) * 100)}%</td>
                  </tr>
                  {lines.map((l) => {
                    const qq = q(l.qty, l.unit);
                    return (
                      <tr key={l.item} className="border-b border-zinc-900 hover:bg-zinc-900/40" title={l.note}>
                        <td className="py-1.5 pl-3 pr-2 text-zinc-300">{l.item}</td>
                        <td className="py-1.5 pr-2 text-right font-mono text-zinc-300">
                          {qq.v.toLocaleString("en-IN", { maximumFractionDigits: l.unit === "nos" ? 0 : 1 })} {qq.u}
                        </td>
                        <td className="py-1.5 pr-2 text-right font-mono text-zinc-400">{inr(rateIn(l.rate, l.unit))}</td>
                        <td className="py-1.5 pr-2 text-right font-mono text-zinc-100">{inr(l.amount)}</td>
                        <td className="py-1.5 text-center">
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[10px]",
                              l.basis === "measured" ? "bg-emerald-500/10 text-emerald-300" : "bg-zinc-800 text-zinc-400"
                            )}
                          >
                            {l.basis === "measured" ? "measured" : "allowance"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              );
            })}
            {[
              ["Subtotal", est.subtotal],
              [`Contractor overhead and profit (${rates.overheadPct}%)`, est.overhead],
              [`Contingency (${rates.contingencyPct}%)`, est.contingency],
            ].map(([k, v]) => (
              <tr key={k as string} className="border-b border-zinc-900">
                <td className="py-1.5 pl-1 text-zinc-300" colSpan={3}>
                  {k}
                </td>
                <td className="py-1.5 pr-2 text-right font-mono text-zinc-200">{inr(v as number)}</td>
                <td />
              </tr>
            ))}
            <tr>
              <td className="py-2.5 pl-1 text-[13px] font-semibold text-zinc-100" colSpan={3}>
                Total
              </td>
              <td className="py-2.5 pr-2 text-right font-mono text-[14px] font-semibold text-amber-300">{inr(est.total)}</td>
              <td />
            </tr>
          </tbody>
        </table>
        <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
          Measured lines are read from the drawing. Allowances (foundations, frame, services) use standard ratios on built-up area.
          Masonry, RCC and plaster are priced from material prices × standard consumption plus labour, so changing the cement or
          steel price updates them. Indicative estimate, not a quotation; excludes land, approvals, GST and interiors.
        </p>
      </div>

      <aside className="w-full shrink-0 border-t border-[#282b31] p-4 space-y-4 lg:w-[340px] lg:overflow-y-auto lg:border-l lg:border-t-0">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="text-[11px] uppercase tracking-wider text-zinc-500">Estimated cost</div>
          <div className="mt-1 text-[28px] font-semibold text-amber-300">{inrShort(est.total)}</div>
          <div className="text-[12px] text-zinc-400">
            {inr(est.perSqFt)} per sq ft of built-up area
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[11.5px]">
            <div className="rounded-md bg-zinc-950 p-2">
              <div className="text-zinc-500">Built-up</div>
              <div className="font-mono text-zinc-200">{builtUp}</div>
            </div>
            <div className="rounded-md bg-zinc-950 p-2">
              <div className="text-zinc-500">Carpet</div>
              <div className="font-mono text-zinc-200">{carpet}</div>
            </div>
          </div>
          <div className="mt-4">
            <div className="relative h-2 rounded-full bg-zinc-800">
              <div className="absolute h-2 rounded-full bg-emerald-500/40" style={{ left: `${bLow * 100}%`, width: `${(bHigh - bLow) * 100}%` }} />
              <div className="absolute -top-1 h-4 w-1 rounded bg-amber-400" style={{ left: `calc(${pos * 100}% - 2px)` }} />
            </div>
            <div className="mt-1.5 text-[10.5px] leading-snug text-zinc-500">
              Green band: {BENCHMARK.label}, ₹{BENCHMARK.low.toLocaleString("en-IN")}–{BENCHMARK.high.toLocaleString("en-IN")} per sq ft
              (market reports). Marker: this estimate.
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 p-4">
          <div className="mb-2 text-[11px] uppercase tracking-wider text-zinc-500">Materials (approx.)</div>
          {[
            ["Cement", `${est.materials.cementBags.toLocaleString("en-IN")} bags`],
            ["Steel", `${(est.materials.steelKg / 1000).toFixed(1)} t`],
            ["Sand", `${Math.round(est.materials.sandM3 * 35.315).toLocaleString("en-IN")} cft`],
            ["Aggregate", `${Math.round(est.materials.aggregateM3 * 35.315).toLocaleString("en-IN")} cft`],
            [est.materials.masonryUnitLabel, est.materials.bricks.toLocaleString("en-IN")],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between py-0.5 text-[12px]">
              <span className="text-zinc-400">{k}</span>
              <span className="font-mono text-zinc-200">{v}</span>
            </div>
          ))}
        </div>

        <RatesEditor rates={rates} setRates={setRates} reset={reset} />
      </aside>
    </div>
  );
}

function RatesEditor({ rates, setRates, reset }: { rates: EstimateRates; setRates: (r: EstimateRates) => void; reset: () => void }) {
  const num = (label: string, value: number, onChange: (v: number) => void, suffix: string) => (
    <label key={label} className="grid grid-cols-[1fr_96px] items-center gap-2 text-[11.5px]">
      <span className="text-zinc-400">
        {label} <span className="text-zinc-600">{suffix}</span>
      </span>
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v) && v >= 0) onChange(v);
        }}
        className="h-7 rounded-md border border-zinc-800 bg-zinc-900 px-2 text-right font-mono text-[11.5px] text-zinc-100 outline-none focus:border-amber-500/70"
      />
    </label>
  );
  const m = rates.material;
  const specs = rates.specs ?? { masonry: "clay_brick", concreteGrade: "M20" };
  const masSpec = MASONRY_SPECS[specs.masonry];
  return (
    <details className="rounded-xl border border-zinc-800 p-4" open>
      <summary className="cursor-pointer text-[11px] uppercase tracking-wider text-zinc-500">Rate card (₹)</summary>
      <div className="mt-3 space-y-1.5">
        {num("Cement", m.cementBag, (v) => setRates({ ...rates, material: { ...m, cementBag: v } }), "/bag")}
        {num("Steel (TMT)", m.steelKg, (v) => setRates({ ...rates, material: { ...m, steelKg: v } }), "/kg")}
        {num("M-sand", m.sandM3, (v) => setRates({ ...rates, material: { ...m, sandM3: v } }), "/m³")}
        {num("Aggregate", m.aggregateM3, (v) => setRates({ ...rates, material: { ...m, aggregateM3: v } }), "/m³")}
        {num(
          masSpec.shortLabel,
          m[masSpec.rateKey],
          (v) => setRates({ ...rates, material: { ...m, [masSpec.rateKey]: v } }),
          "each"
        )}
        <div className="my-2 h-px bg-zinc-800" />
        {num("RCC labour + shuttering", rates.labour.rccM3, (v) => setRates({ ...rates, labour: { ...rates.labour, rccM3: v } }), "/m³")}
        {num("Window (UPVC/alu)", rates.windowM2, (v) => setRates({ ...rates, windowM2: v }), "/m²")}
        {num("Electrical", rates.electricalPerBuiltUpM2, (v) => setRates({ ...rates, electricalPerBuiltUpM2: v }), "/m²")}
        {num("Plumbing per bathroom", rates.plumbingPerBathroom, (v) => setRates({ ...rates, plumbingPerBathroom: v }), "")}
        {num("Vitrified tiles", rates.flooringM2.ceramic_tile, (v) => setRates({ ...rates, flooringM2: { ...rates.flooringM2, ceramic_tile: v } }), "/m²")}
        {num("Marble", rates.flooringM2.marble, (v) => setRates({ ...rates, flooringM2: { ...rates.flooringM2, marble: v } }), "/m²")}
        <div className="my-2 h-px bg-zinc-800" />
        {num("Overhead and profit", rates.overheadPct, (v) => setRates({ ...rates, overheadPct: Math.min(40, v) }), "%")}
        {num("Contingency", rates.contingencyPct, (v) => setRates({ ...rates, contingencyPct: Math.min(30, v) }), "%")}
      </div>
      <Button variant="ghost" size="sm" className="mt-3 w-full" onClick={reset}>
        <RotateCcw className="h-3.5 w-3.5" /> Reset to Chennai defaults
      </Button>
      <p className="mt-2 text-[10.5px] text-[#8f8e87]">Rates are saved locally in this browser.</p>
    </details>
  );
}

// ---------------------------------------------------------------------------

function CashFlowView({ est }: { est: Estimate }) {
  const totalWeeks = est.stages[est.stages.length - 1]?.endWeek ?? 0;
  const totalMonths = totalWeeks > 0 ? (totalWeeks / 4.33).toFixed(1) : "0";
  const peakStage = est.stages.reduce(
    (best, st) => (st.amount > best.amount ? st : best),
    est.stages[0]
  );
  const activeMas = MASONRY_SPECS[est.specs.masonry];
  const activeRcc = RCC_SPECS[est.specs.concreteGrade];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
      {/* KPI strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Budget", value: inrShort(est.total), sub: inr(est.total) },
          { label: "Est. Timeline", value: `${totalWeeks} weeks`, sub: `~${totalMonths} months sequential` },
          { label: "Peak Cash Stage", value: peakStage ? inrShort(peakStage.amount) : "—", sub: peakStage ? `${peakStage.name.replace(/^\d+\.\s*/, "")} (${peakStage.pct}%)` : "" },
          { label: "Active Spec", value: `${activeMas.shortLabel} · ${est.specs.concreteGrade}`, sub: activeRcc.label },
        ].map((k) => (
          <div key={k.label} className="rounded-sm border border-[#282b31] bg-[#16181c] p-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#8f8e87]">{k.label}</div>
            <div className="mt-1 text-lg font-semibold text-[#f4f2ec]">{k.value}</div>
            <div className="truncate text-[11px] text-[#8f8e87]">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Horizontal Gantt + Cash-Flow Bars */}
      <div className="rounded-sm border border-[#282b31] bg-[#121418] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="font-mono text-[10.5px] uppercase tracking-wider text-[#8f8e87]">
            Construction Timeline &amp; Cumulative Spend
          </div>
          <div className="font-mono text-[10px] text-[#8f8e87]">W1 → W{totalWeeks}</div>
        </div>
        <div className="space-y-2">
          {est.stages.map((st) => {
            const leftPct = totalWeeks > 0 ? ((st.startWeek - 1) / totalWeeks) * 100 : 0;
            const widthPct = totalWeeks > 0 ? (st.durationWeeks / totalWeeks) * 100 : 0;
            return (
              <div key={st.index} className="grid grid-cols-[200px_1fr_115px] items-center gap-3 text-[11.5px]">
                <div className="truncate text-[#f4f2ec]" title={st.name}>
                  {st.name}
                </div>
                <div className="relative h-5 rounded-sm bg-[#1d2026] overflow-hidden">
                  <div
                    className="absolute inset-y-0.5 rounded-sm transition-all"
                    style={{
                      left: `${leftPct}%`,
                      width: `${Math.max(2, widthPct)}%`,
                      backgroundColor: "var(--site-accent, #f59e0b)",
                    }}
                    title={`W${st.startWeek}–W${st.endWeek} (${st.durationWeeks} wks)`}
                  />
                  <span className="absolute right-2 top-0.5 font-mono text-[10px] text-[#c8c6be]">
                    W{st.startWeek}–W{st.endWeek}
                  </span>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <span className="text-[#f4f2ec]">{inrShort(st.amount)}</span>{" "}
                  <span className="text-[#8f8e87]">({st.pct}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Stage-wise Procurement Schedule Table */}
      <div className="overflow-x-auto rounded-sm border border-[#282b31]">
        <table className="w-full min-w-[780px] text-[12px]">
          <thead className="bg-[#16181c]">
            <tr className="border-b border-[#282b31] text-left font-mono text-[10.5px] uppercase tracking-wider text-[#8f8e87]">
              <th className="py-2 pl-3 pr-2 font-medium">Stage</th>
              <th className="py-2 px-2 text-center font-medium">Weeks</th>
              <th className="py-2 px-2 text-right font-medium">Payment (₹)</th>
              <th className="py-2 px-2 text-right font-medium">Cumul. %</th>
              <th className="py-2 px-2 text-right font-medium">Cement</th>
              <th className="py-2 px-2 text-right font-medium">Steel</th>
              <th className="py-2 px-2 text-right font-medium">Sand</th>
              <th className="py-2 px-2 text-right font-medium">Aggregate</th>
              <th className="py-2 pl-2 pr-3 text-right font-medium">{est.materials.masonryUnitLabel}</th>
            </tr>
          </thead>
          <tbody>
            {est.stages.map((st) => (
              <tr key={st.index} className="border-b border-[#1d2026] hover:bg-[#16181c]/70">
                <td className="py-2 pl-3 pr-2 text-[#f4f2ec]">{st.name}</td>
                <td className="py-2 px-2 text-center font-mono text-[#c8c6be]">W{st.startWeek}–W{st.endWeek}</td>
                <td className="py-2 px-2 text-right font-mono text-amber-300">{inr(st.amount)}</td>
                <td className="py-2 px-2 text-right font-mono text-[#c8c6be]">{st.cumulativePct}%</td>
                <td className="py-2 px-2 text-right font-mono text-[#c8c6be]">{st.cementBags ? `${st.cementBags.toLocaleString("en-IN")} bags` : "—"}</td>
                <td className="py-2 px-2 text-right font-mono text-[#c8c6be]">{st.steelKg ? `${(st.steelKg / 1000).toFixed(2)} t` : "—"}</td>
                <td className="py-2 px-2 text-right font-mono text-[#c8c6be]">{st.sandM3 ? `${st.sandM3.toFixed(1)} m³` : "—"}</td>
                <td className="py-2 px-2 text-right font-mono text-[#c8c6be]">{st.aggregateM3 ? `${st.aggregateM3.toFixed(1)} m³` : "—"}</td>
                <td className="py-2 pl-2 pr-3 text-right font-mono text-[#c8c6be]">{st.masonryUnits ? st.masonryUnits.toLocaleString("en-IN") : "—"}</td>
              </tr>
            ))}
            <tr className="bg-[#16181c] font-semibold">
              <td className="py-2 pl-3 pr-2 text-[#f4f2ec]">Total</td>
              <td className="py-2 px-2 text-center font-mono text-[#f4f2ec]">{totalWeeks} wks</td>
              <td className="py-2 px-2 text-right font-mono text-amber-300">{inr(est.total)}</td>
              <td className="py-2 px-2 text-right font-mono text-[#f4f2ec]">100%</td>
              <td className="py-2 px-2 text-right font-mono text-[#f4f2ec]">{est.materials.cementBags.toLocaleString("en-IN")} bags</td>
              <td className="py-2 px-2 text-right font-mono text-[#f4f2ec]">{(est.materials.steelKg / 1000).toFixed(2)} t</td>
              <td className="py-2 px-2 text-right font-mono text-[#f4f2ec]">{est.materials.sandM3.toFixed(1)} m³</td>
              <td className="py-2 px-2 text-right font-mono text-[#f4f2ec]">{est.materials.aggregateM3.toFixed(1)} m³</td>
              <td className="py-2 pl-2 pr-3 text-right font-mono text-[#f4f2ec]">{est.materials.bricks.toLocaleString("en-IN")}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-[#8f8e87]">
        Includes contractor overhead and contingency apportioned proportionally across stages. Timeline assumes sequential residential execution; curing overlaps can reduce total calendar duration.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------

function VastuView({
  project,
  items,
  score,
  north,
  setNorth,
}: {
  project: ReturnType<typeof useBuildingStore.getState>["project"];
  items: VastuItem[];
  score: number;
  north: number;
  setNorth: (deg: number) => void;
}) {
  const floors = useMemo(
    () => [...project.floors].filter((f) => f.walls.length + f.rooms.length > 0).sort((a, b) => a.level - b.level),
    [project.floors]
  );
  const [floorId, setFloorId] = useState(floors[0]?.id);
  const floor = floors.find((f) => f.id === floorId) ?? floors[0];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const W = 720;
  const H = 560;

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !floor) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = W * dpr;
    c.height = H * dpr;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderPlan(ctx, {
      width: W,
      height: H,
      view: fitView(floor, W, H, 50),
      floor,
      theme: "light",
      unit: "ft",
      showDimensions: false,
      wallLabels: false,
      labelMode: "names",
      showGrid: false,
      showNorth: true,
      northAngleDeg: north,
      vastuGrid: true,
    });
  }, [floor, north]);

  const sorted = [...items].sort((a, b) => order(a.verdict) - order(b.verdict));
  const counts = { good: 0, ok: 0, avoid: 0 };
  items.forEach((i) => counts[i.verdict]++);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      <div className="flex min-w-0 flex-1 flex-col items-center gap-3 p-4 lg:overflow-y-auto">
        <div className="flex w-full max-w-[720px] flex-wrap items-center gap-2">
          <div className="flex flex-wrap rounded-sm border border-[#282b31] bg-[#16181c] p-0.5">
            {floors.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFloorId(f.id)}
                className={cn(
                  "rounded-sm px-2.5 py-1 text-[11.5px] cursor-pointer",
                  f.id === floor?.id ? "bg-[#282b31] text-[#f4f2ec]" : "text-[#8f8e87]"
                )}
              >
                {f.name}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1.5 text-[12px] text-[#c8c6be]">
            <span className="text-[#8f8e87]">North</span>
            <Button variant="outline" size="icon-sm" onClick={() => setNorth(north - 15)} aria-label="Rotate north anticlockwise">
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
            <input
              type="number"
              value={north}
              onChange={(e) => setNorth(Number(e.target.value) || 0)}
              className="h-7 w-16 rounded-sm border border-[#32363e] bg-[#121418] px-2 text-right font-mono tabular-nums text-[12px] text-[#f4f2ec]"
              aria-label="North direction in degrees clockwise from plan up"
            />
            <span className="text-[#8f8e87]">°</span>
            <Button variant="outline" size="icon-sm" onClick={() => setNorth(north + 15)} aria-label="Rotate north clockwise">
              <RotateCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        <canvas ref={canvasRef} className="w-full max-w-[720px] h-auto aspect-[720/560] border border-[#282b31]" />
        <p className="max-w-[720px] text-[11px] text-[#8f8e87]">
          Set North to match the site (0° means the top of the plan faces North). AI import sets it automatically when the drawing has a
          north arrow. The purple grid shows the 8 directions and the centre (Brahmasthan).
        </p>
      </div>

      <aside className="w-full shrink-0 border-t border-[#282b31] p-4 lg:w-[380px] lg:overflow-y-auto lg:border-l lg:border-t-0">
        <div className="flex items-center gap-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <ScoreRing value={score} />
          <div className="text-[12px] text-zinc-300">
            <div className="text-[13px] font-semibold text-zinc-100">Vastu score</div>
            <div className="mt-1 text-emerald-300">{counts.good} ideal</div>
            <div className="text-zinc-300">{counts.ok} acceptable</div>
            <div className="text-red-300">{counts.avoid} to reconsider</div>
          </div>
        </div>
        <ul className="mt-4 space-y-2">
          {sorted.map((i, k) => (
            <li key={k} className="rounded-lg border border-zinc-800 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-zinc-100">
                  {i.label} <span className="text-zinc-500">· {i.name}</span>
                </span>
                <VerdictChip v={i.verdict} />
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-500">
                {i.floorName} · {ZONE_NAMES[i.zone]}
              </div>
              <div className="mt-1 text-[11.5px] leading-snug text-zinc-400">{i.advice}</div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[10.5px] leading-snug text-zinc-500">
          Based on commonly followed Vastu guidelines, which differ between practitioners. The rules are editable in
          src/lib/analysis/vastu.ts. Advisory only.
        </p>
      </aside>
    </div>
  );
}

const order = (v: VastuItem["verdict"]) => (v === "avoid" ? 0 : v === "ok" ? 1 : 2);

function VerdictChip({ v }: { v: VastuItem["verdict"] }) {
  const map = {
    good: ["Ideal", "bg-emerald-500/15 text-emerald-300"],
    ok: ["Acceptable", "bg-zinc-800 text-zinc-300"],
    avoid: ["Reconsider", "bg-red-500/15 text-red-300"],
  } as const;
  return <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-medium", map[v][1])}>{map[v][0]}</span>;
}

function ScoreRing({ value }: { value: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const color = value >= 70 ? "#34d399" : value >= 45 ? "#fbbf24" : "#f87171";
  return (
    <svg width="68" height="68" viewBox="0 0 68 68" aria-label={`Vastu score ${value}%`}>
      <circle cx="34" cy="34" r={r} stroke="#27272a" strokeWidth="7" fill="none" />
      <circle
        cx="34"
        cy="34"
        r={r}
        stroke={color}
        strokeWidth="7"
        fill="none"
        strokeDasharray={`${(value / 100) * c} ${c}`}
        strokeLinecap="round"
        transform="rotate(-90 34 34)"
      />
      <text x="34" y="39" textAnchor="middle" fontSize="15" fontWeight="700" fill="#f4f4f5">
        {value}%
      </text>
    </svg>
  );
}
