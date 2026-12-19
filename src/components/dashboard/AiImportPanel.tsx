"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw, Sparkles } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import type { AiStatus } from "@/types/ai";
import type { AiImportOutcome } from "@/lib/ai/visionImport";
import { cn } from "@/lib/utils";

/** "Read labels and dimensions with AI" switch with a live connection line. */
export function AiImportToggle({
  status,
  checking,
  enabled,
  onEnabledChange,
  onRefresh,
}: {
  status: AiStatus | null;
  checking: boolean;
  enabled: boolean;
  onEnabledChange: (v: boolean) => void;
  onRefresh: () => void;
}) {
  const off = status !== null && !status.enabled;
  const ready = !!status?.enabled && status.connected;
  const backupReady = !!status?.backup?.connected;
  const providerLabel = status?.provider === "openai_compatible" ? "External API" : "Ollama";

  let line: string;
  if (checking && !status) line = "Checking AI engine...";
  else if (!status) line = "AI engine status unknown";
  else if (off) line = "AI is turned off in Settings";
  else if (ready) line = `${providerLabel} · ${status.visionModel || "no vision model set"}`;
  else if (backupReady) line = `${providerLabel} unreachable · will use local Ollama backup`;
  else line = `${providerLabel} not reachable · built-in parser only`;

  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-900/60 p-2 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-200">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          Read labels &amp; dimensions with AI
        </label>
        <Switch checked={enabled && !off} disabled={off} onCheckedChange={onEnabledChange} />
      </div>
      <div className="flex items-center gap-1.5 text-[10px] text-zinc-400">
        <span
          className={cn(
            "inline-block h-1.5 w-1.5 rounded-full",
            ready ? "bg-emerald-400" : backupReady ? "bg-amber-400" : "bg-zinc-500"
          )}
        />
        <span className="truncate" title={status?.error || line}>
          {line}
        </span>
        <button
          type="button"
          onClick={onRefresh}
          className="ml-auto text-zinc-500 hover:text-zinc-200"
          title="Re-check AI engine"
        >
          <RefreshCw className={cn("h-3 w-3", checking && "animate-spin")} />
        </button>
        <Link href="/settings#ai-engine" className="text-amber-400/90 hover:text-amber-300">
          Settings
        </Link>
      </div>
      {enabled && !off && (
        <p className="text-[10px] leading-snug text-zinc-500">
          JPG, PNG and PDF only. If AI fails, the built-in parser result is used.
        </p>
      )}
    </div>
  );
}

/** What the AI changed, how the scale was set, and what to check. */
export function AiImportReportCard({ outcome }: { outcome: AiImportOutcome }) {
  const { report, ai, pdf } = outcome;

  if (!report) {
    if (!ai.fallbackReason && !pdf) return null;
    return (
      <div className="space-y-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-200">
        {ai.fallbackReason && (
          <div className="flex items-start gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p>{ai.fallbackReason}</p>
              <Link href="/settings#ai-engine" className="inline-block text-[10px] underline text-amber-300 hover:text-amber-100">
                Check AI Engine Settings
              </Link>
            </div>
          </div>
        )}
        {pdf && pdf.pageCount > 1 && (
          <p className="text-[10px] text-amber-200/80">
            PDF page {pdf.pageNumber} of {pdf.pageCount}
          </p>
        )}
      </div>
    );
  }

  const scaleText =
    report.scaleSource === "printed-room-dimensions"
      ? `From ${report.scaleSamples} printed room size${report.scaleSamples === 1 ? "" : "s"}${
          report.dimensionConvention === "centre-line" ? ", wall centre-lines" : report.dimensionConvention === "clear" ? ", clear sizes" : ""
        }${report.scaleSpreadPct !== null ? ` (±${report.scaleSpreadPct}%)` : ""}`
      : report.scaleSource === "overall-dimensions"
      ? "From overall building dimensions"
      : "Assumed: no readable dimensions";

  const sourceBadge = pdf?.textUsed
    ? "PDF text labels"
    : ai.model || "";

  return (
    <div className="rounded-md border border-sky-500/30 bg-sky-500/10 p-2 text-[11px] text-sky-100 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">
          {pdf?.textUsed
            ? "PDF labels on detected walls"
            : report.mode === "fused"
            ? "AI labels on detected walls"
            : "AI room layout"}
        </span>
        <span className="text-[10px] text-sky-300/80 truncate max-w-[45%]" title={pdf?.textUsed ? "Embedded PDF text" : `${ai.provider} ${ai.model}`}>
          {sourceBadge}
        </span>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-[10px]">
        <dt className="text-sky-300/70">Labels</dt>
        <dd>
          {report.labelsMatched} of {report.labelsTotal} placed
          {report.roomsUnlabelled > 0 ? `, ${report.roomsUnlabelled} room(s) unlabelled` : ""}
        </dd>
        <dt className="text-sky-300/70">Scale</dt>
        <dd>
          {scaleText} · {report.pixelsPerMeter} px/m
        </dd>
        <dt className="text-sky-300/70">Openings</dt>
        <dd>{report.openingsFromAi > 0 ? `${report.openingsFromAi} placed from symbols` : "Default placement"}</dd>
        {pdf && (pdf.pageCount > 1 || pdf.textUsed) && (
          <>
            <dt className="text-sky-300/70">PDF</dt>
            <dd>
              Page {pdf.pageNumber} of {pdf.pageCount}
              {pdf.textUsed ? " · embedded text used" : ""}
            </dd>
          </>
        )}
        {report.northArrowDeg !== null && (
          <>
            <dt className="text-sky-300/70">North</dt>
            <dd>{Math.round(report.northArrowDeg)}° from image-up</dd>
          </>
        )}
      </dl>
      {pdf?.textUsed && ai.fallbackReason && (
        <p className="text-[10px] text-amber-200/90">
          {ai.fallbackReason}{" "}
          <Link href="/settings#ai-engine" className="underline text-amber-300 hover:text-amber-100">
            Settings
          </Link>
        </p>
      )}
      {report.scaleSource !== "printed-room-dimensions" && (
        <p className="text-[10px] text-amber-200">
          Check the scale: measure one known wall in the 2D editor before using sizes or areas.
        </p>
      )}
      {(report.flagged.length > 0 || report.warnings.length > 0) && (
        <details className="text-[10px]">
          <summary className="cursor-pointer text-sky-300">
            {report.flagged.length + report.warnings.length} item(s) to check
          </summary>
          <ul className="mt-1 list-disc pl-4 space-y-0.5 text-sky-100/90">
            {report.warnings.map((w, i) => (
              <li key={`w${i}`}>{w}</li>
            ))}
            {report.flagged.map((f, i) => (
              <li key={`f${i}`}>{f}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
