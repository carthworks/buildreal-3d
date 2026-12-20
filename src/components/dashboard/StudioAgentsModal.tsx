"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Compass,
  Cpu,
  IndianRupee,
  Loader2,
  Palette,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useToastStore } from "@/components/ui/ToastProvider";
import {
  AgentId,
  AgentResponse,
  describeAgentAction,
} from "@/lib/ai/agentContract";
import {
  STYLE_THEMES,
  buildProjectDigest,
  runDeterministicAgent,
} from "@/lib/ai/agentFallback";
import { applyAgentActions } from "@/lib/ai/applyAgentActions";
import { useAiStatus } from "@/lib/ai/useAiStatus";
import { inr, inrShort } from "@/lib/analysis/estimate";
import { cn } from "@/lib/utils";
import { useBuildingStore } from "@/store/useBuildingStore";
import { useEstimateRatesStore } from "@/store/useEstimateRatesStore";
import { useSettingsStore } from "@/store/useSettingsStore";

interface AgentMeta {
  id: AgentId;
  label: string;
  subtitle: string;
  icon: React.ElementType;
  placeholder: string;
  quickPrompts: string[];
}

const AGENTS: AgentMeta[] = [
  {
    id: "design",
    label: "Design Copilot",
    subtitle: "Generate plans from text or edit walls, roof, floors & lighting",
    icon: Wand2,
    placeholder:
      'e.g. "Create a 30x40 East-facing 3BHK with parking" or "Switch exterior to brick with sunset lighting"',
    quickPrompts: [
      "Create a 30x40 East-facing 3BHK with car parking and utility",
      "Create a 20x40 2BHK with balcony",
      "Switch exterior to brick with pitched tile roof and sunset lighting",
      "Turn living room floor to marble and add an upper floor",
    ],
  },
  {
    id: "styler",
    label: "Styler",
    subtitle: "Apply cohesive architectural themes across facade, rooms & lighting",
    icon: Palette,
    placeholder: 'e.g. "Style as Warm Modern Indian" or "Chettinad courtyard vibe"',
    quickPrompts: [
      "Apply a Warm Modern Indian theme",
      "Make it Minimalist Contemporary with glass railings",
      "Give it a Japandi Calm timber look",
      "Suggest a fresh architectural style",
    ],
  },
  {
    id: "vastu",
    label: "Vastu & Audit",
    subtitle: "Check compass zones, entrance bearing, daylight & room proportions",
    icon: Compass,
    placeholder: 'e.g. "Audit Vastu & daylight" or "Optimize North orientation"',
    quickPrompts: [
      "Audit Vastu score and daylight across all rooms",
      "Optimize North orientation for the best Vastu score",
      "Check if this works as an East-facing plot",
    ],
  },
  {
    id: "boq",
    label: "BOQ Advisor",
    subtitle: "Review ₹ cost drivers, material quantities & value-engineering savings",
    icon: IndianRupee,
    placeholder: 'e.g. "Summarize BOQ & how to reduce cost"',
    quickPrompts: [
      "Summarize total BOQ cost and key material quantities",
      "How can I save money on flooring finishes?",
      "Review cost per sq ft and top expense groups",
    ],
  },
];

interface AgentChatEntry {
  id: string;
  agent: AgentId;
  prompt: string;
  mode: "ai" | "deterministic";
  modelLabel?: string;
  fallbackNote?: string;
  response: AgentResponse;
  applied: boolean;
}

export const StudioAgentsModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const project = useBuildingStore((s) => s.project);
  const settings = useSettingsStore((s) => s.settings);
  const hydrateSettings = useSettingsStore((s) => s.hydrateSettings);
  const { rates, hydrated, hydrate } = useEstimateRatesStore();
  const { status, checking, refresh } = useAiStatus();
  const pushToast = useToastStore((s) => s.push);

  const [activeAgent, setActiveAgent] = useState<AgentId>(settings.agentsDefaultTab);
  const [useAi, setUseAi] = useState(false);
  const [userToggledAi, setUserToggledAi] = useState(false);
  const [input, setInput] = useState("");
  const [running, setRunning] = useState(false);
  const [entries, setEntries] = useState<AgentChatEntry[]>([]);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const prevOpenRef = useRef(false);

  useEffect(() => {
    if (open && !hydrated) hydrate();
    if (open) {
      void hydrateSettings();
      void refresh();
    }
    if (open && !prevOpenRef.current) {
      setActiveAgent(settings.agentsDefaultTab);
      setUserToggledAi(false);
    }
    prevOpenRef.current = open;
  }, [open, hydrated, hydrate, hydrateSettings, refresh, settings.agentsDefaultTab]);

  const aiConnected = Boolean(status?.enabled && status?.connected);

  useEffect(() => {
    if (userToggledAi) return;
    if (settings.agentsDefaultMode === "offline") {
      setUseAi(false);
    } else if (status) {
      setUseAi(Boolean(status.enabled && status.connected));
    }
  }, [status, userToggledAi, settings.agentsDefaultMode]);

  const digest = useMemo(
    () => (open ? buildProjectDigest(project, rates) : null),
    [open, project, rates]
  );

  const agentEntries = useMemo(
    () => entries.filter((e) => e.agent === activeAgent),
    [entries, activeAgent]
  );

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [agentEntries.length, running]);

  useEffect(() => {
    if (!open || running) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, running, onClose]);

  if (!open || !digest) return null;

  const meta = AGENTS.find((a) => a.id === activeAgent) ?? AGENTS[0];

  const runPrompt = async (rawPrompt: string, forceDeterministic = false) => {
    const promptText = rawPrompt.trim();
    if (!promptText || running) return;
    setInput("");

    const id = `agent_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const recordResult = (
      mode: "ai" | "deterministic",
      response: AgentResponse,
      extra?: { modelLabel?: string; fallbackNote?: string }
    ) => {
      let applied = false;
      if (settings.agentsAutoApplyEdits && response.actions.length > 0) {
        const resApply = applyAgentActions(response.actions);
        if (resApply.applied.length > 0) {
          applied = true;
          pushToast(
            "success",
            `Auto-applied ${resApply.applied.length} change(s) — press Ctrl+Z to undo`
          );
        }
      }
      setEntries((prev) => [
        ...prev,
        {
          id,
          agent: activeAgent,
          prompt: promptText,
          mode,
          modelLabel: extra?.modelLabel,
          fallbackNote: extra?.fallbackNote,
          response,
          applied,
        },
      ]);
    };

    if (!useAi || forceDeterministic) {
      const response = runDeterministicAgent(activeAgent, promptText, project, rates);
      recordResult("deterministic", response);
      return;
    }

    setRunning(true);
    try {
      const res = await fetch("/api/ai/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agent: activeAgent,
          prompt: promptText,
          digest,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        response?: AgentResponse;
        provider?: string;
        model?: string;
        error?: string;
        reason?: string;
      };

      if (res.ok && data.ok && data.response) {
        const aiResponse = data.response;
        recordResult("ai", aiResponse, {
          modelLabel: data.model
            ? `${data.provider === "ollama" ? "Ollama" : "API"} · ${data.model}`
            : "AI",
        });
      } else {
        const fallback = runDeterministicAgent(activeAgent, promptText, project, rates);
        recordResult("deterministic", fallback, {
          fallbackNote:
            data.error ||
            (data.reason === "disabled"
              ? "AI engine disabled in settings — ran offline engine."
              : "AI engine unreachable — ran offline deterministic engine."),
        });
      }
    } catch {
      const fallback = runDeterministicAgent(activeAgent, promptText, project, rates);
      recordResult("deterministic", fallback, {
        fallbackNote: "Network/server error — ran offline deterministic engine.",
      });
    } finally {
      setRunning(false);
    }
  };

  const handleApply = (entryId: string, response: AgentResponse) => {
    const result = applyAgentActions(response.actions);
    setEntries((prev) =>
      prev.map((e) => (e.id === entryId ? { ...e, applied: true } : e))
    );
    if (result.applied.length > 0) {
      pushToast(
        "success",
        `Applied ${result.applied.length} change(s) — press Ctrl+Z to undo`
      );
    } else if (result.warnings.length > 0) {
      pushToast("info", result.warnings[0]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (!running && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Studio Agents"
        className="flex h-full max-h-[820px] w-full max-w-[1120px] flex-col overflow-hidden rounded-sm border border-[#282b31] bg-[#0f1012] shadow-2xl"
      >
        {/* Header */}
        <header className="flex flex-wrap items-center gap-2 border-b border-[#282b31] px-4 py-2.5 sm:gap-3 sm:py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
            <div>
              <div className="font-display text-sm font-semibold text-[#f4f2ec]">
                Studio Agents
              </div>
              <div className="hidden text-[11px] text-[#8f8e87] sm:block">
                AI-powered when connected, deterministic offline rules built in
              </div>
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Engine Status */}
            <div className="hidden items-center gap-2 border border-[#282b31] bg-[#16181c] px-2.5 py-1 font-mono text-[10.5px] sm:flex">
              <Cpu
                className={cn(
                  "h-3.5 w-3.5",
                  aiConnected ? "text-emerald-400" : "text-[#8f8e87]"
                )}
              />
              {checking ? (
                <span className="text-[#8f8e87]">Checking AI...</span>
              ) : aiConnected ? (
                <span className="text-emerald-300">
                  {status?.provider === "ollama" ? "Ollama" : "API"} ·{" "}
                  {status?.textModel || status?.visionModel}
                </span>
              ) : (
                <span className="text-[#c8c6be]">Offline Mode</span>
              )}
              <button
                type="button"
                onClick={() => void refresh()}
                title="Re-check AI engine"
                className="text-[#8f8e87] hover:text-[#f4f2ec] cursor-pointer"
              >
                <RefreshCw className={cn("h-3 w-3", checking && "animate-spin")} />
              </button>
              <Link
                href="/settings#ai-engine"
                className="underline-offset-2 hover:underline"
                style={{ color: "var(--site-accent-text, #fbbf24)" }}
              >
                Settings
              </Link>
            </div>

            {/* Use AI Toggle */}
            <label className="flex items-center gap-2 border border-[#282b31] bg-[#16181c] px-2.5 py-1 text-[11px] text-[#f4f2ec] cursor-pointer">
              <span>Use AI</span>
              <Switch
                checked={useAi}
                onCheckedChange={(checked) => {
                  setUserToggledAi(true);
                  setUseAi(checked);
                }}
              />
            </label>

            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              disabled={running}
              aria-label="Close Studio Agents"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {/* Body */}
        <div className="flex flex-1 min-h-0 flex-col md:flex-row">
          {/* Agent Selector Rail */}
          <aside className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#282b31] bg-[#16181c]/50 p-2 md:w-64 md:flex-col md:gap-0 md:border-b-0 md:border-r md:p-0">
            {AGENTS.map((a) => {
              const Icon = a.icon;
              const active = a.id === activeAgent;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setActiveAgent(a.id)}
                  style={
                    active
                      ? { borderColor: "var(--site-accent, #f59e0b)" }
                      : undefined
                  }
                  className={cn(
                    "flex shrink-0 items-start gap-2.5 border-b-2 px-3 py-2 text-left transition-colors cursor-pointer md:w-full md:border-b md:border-l-2 md:px-4 md:py-3",
                    active
                      ? "bg-[#0f1012] text-[#f4f2ec] md:border-b-[#282b31]"
                      : "border-transparent text-[#8f8e87] hover:bg-[#16181c] hover:text-[#f4f2ec] md:border-b-[#282b31]"
                  )}
                >
                  <Icon
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={
                      active
                        ? { color: "var(--site-accent-text, #fbbf24)" }
                        : undefined
                    }
                  />
                  <div className="min-w-0">
                    <div className="whitespace-nowrap text-xs font-semibold">{a.label}</div>
                    <div className="hidden text-[10.5px] leading-snug text-[#8f8e87] md:block">
                      {a.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Live Project Snapshot */}
            <div className="mt-auto hidden border-t border-[#282b31] bg-[#0f1012] p-4 text-[11px] text-[#8f8e87] md:block space-y-1.5">
              <div className="font-display font-semibold text-[#f4f2ec] truncate">
                {digest.projectName}
              </div>
              <div className="flex justify-between font-mono tabular-nums">
                <span>Built-up</span>
                <span className="text-[#f4f2ec]">{digest.builtUpSqFt} sq ft</span>
              </div>
              <div className="flex justify-between font-mono tabular-nums">
                <span>Vastu</span>
                <span className="text-[#f4f2ec]">{digest.vastu.score}/100</span>
              </div>
              <div className="flex justify-between font-mono tabular-nums">
                <span>Est. cost</span>
                <span style={{ color: "var(--site-accent-text, #fbbf24)" }}>
                  {inrShort(digest.estimate.totalInr)}
                </span>
              </div>
              <div className="flex justify-between font-mono tabular-nums">
                <span>Rate</span>
                <span className="text-[#f4f2ec]">
                  {inr(digest.estimate.perSqFtInr)}/sq ft
                </span>
              </div>
            </div>
          </aside>

          {/* Main Conversation + Presets */}
          <div className="flex flex-1 min-h-0 flex-col">
            {/* Styler One-Click Theme Presets */}
            {activeAgent === "styler" && (
              <div className="border-b border-[#282b31] bg-[#16181c]/40 px-4 py-2">
                <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8f8e87]">
                  Instant Deterministic Themes (Offline)
                </div>
                <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 md:flex-wrap md:overflow-visible md:pb-0">
                  {STYLE_THEMES.map((theme) => {
                    const isDefault = theme.id === settings.agentsDefaultThemeId;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        disabled={running}
                        onClick={() => void runPrompt(`Apply ${theme.name}`, true)}
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border px-2.5 py-1 text-[11px] font-medium hover:border-[var(--site-accent,#f59e0b)] hover:text-[#f4f2ec] cursor-pointer",
                          isDefault
                            ? "border-[var(--site-accent,#f59e0b)] bg-[var(--site-accent-soft,rgba(245,158,11,0.12))] text-[#f4f2ec]"
                            : "border-[#282b31] bg-[#16181c] text-[#c8c6be]"
                        )}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-sm border border-white/20"
                          style={{ backgroundColor: theme.exterior.wallColor }}
                        />
                        {theme.name}
                        {isDefault && <Star className="h-2.5 w-2.5 fill-current" style={{ color: "var(--site-accent-text, #fbbf24)" }} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Prompt Strip (single-row scroll on mobile) */}
            <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto border-b border-[#282b31] px-4 py-2 md:flex-wrap md:overflow-visible">
              <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-[#8f8e87] mr-1">
                Try
              </span>
              {meta.quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  disabled={running}
                  onClick={() => void runPrompt(qp)}
                  className="shrink-0 whitespace-nowrap rounded-sm border border-[#282b31] bg-[#16181c] px-2.5 py-1 text-[11px] text-[#c8c6be] hover:border-[#3d424b] hover:text-[#f4f2ec] cursor-pointer disabled:opacity-50"
                >
                  {qp}
                </button>
              ))}
              {agentEntries.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setEntries((prev) =>
                      prev.filter((e) => e.agent !== activeAgent)
                    )
                  }
                  className="ml-auto inline-flex shrink-0 items-center gap-1 text-[11px] text-[#8f8e87] hover:text-[#f4f2ec] cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" /> Clear
                </button>
              )}
            </div>

            {/* Command / Response Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {agentEntries.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center px-6 py-8">
                  <meta.icon
                    className="h-8 w-8 mb-2.5"
                    style={{ color: "var(--site-accent-text, #fbbf24)" }}
                  />
                  <div className="font-display text-sm font-semibold text-[#f4f2ec]">
                    {meta.label}
                  </div>
                  <p className="mt-1 max-w-md text-xs text-[#8f8e87]">
                    {meta.subtitle}. Pick a prompt above or type a command below — running in{" "}
                    <span className="text-[#f4f2ec] font-medium">
                      {useAi ? "AI Mode" : "Offline Deterministic Mode"}
                    </span>
                    .
                  </p>
                </div>
              ) : (
                agentEntries.map((entry) => (
                  <div key={entry.id} className="border border-[#282b31] bg-[#16181c]">
                    {/* Command Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#282b31] bg-[#0f1012] px-3.5 py-2">
                      <div className="text-xs font-medium text-[#f4f2ec]">
                        <span
                          className="mr-2 font-mono text-[10px] font-semibold uppercase"
                          style={{ color: "var(--site-accent-text, #fbbf24)" }}
                        >
                          Prompt
                        </span>
                        {entry.prompt}
                      </div>
                      <span
                        className={cn(
                          "font-mono text-[10px] uppercase tracking-wider",
                          entry.mode === "ai" ? "text-emerald-300" : "text-[#8f8e87]"
                        )}
                      >
                        {entry.mode === "ai"
                          ? `AI · ${entry.modelLabel ?? "Connected"}`
                          : "Offline Rules"}
                      </span>
                    </div>

                    {/* Response Body */}
                    <div className="p-3.5 space-y-2.5">
                      {entry.fallbackNote && (
                        <div
                          className="text-[11px]"
                          style={{ color: "var(--site-accent-text, #fbbf24)" }}
                        >
                          {entry.fallbackNote}
                        </div>
                      )}

                      <p className="text-xs leading-relaxed text-[#f4f2ec]">
                        {entry.response.summary}
                      </p>

                      {entry.response.bullets.length > 0 && (
                        <ul className="space-y-1 pl-4 text-[11.5px] text-[#c8c6be] list-disc">
                          {entry.response.bullets.map((b, i) => (
                            <li key={i}>{b}</li>
                          ))}
                        </ul>
                      )}

                      {entry.response.actions.length > 0 && (
                        <div className="border-t border-[#282b31] pt-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8f8e87]">
                              Proposed 3D Changes ({entry.response.actions.length})
                            </span>
                            <Button
                              size="sm"
                              disabled={entry.applied}
                              onClick={() => handleApply(entry.id, entry.response)}
                              style={
                                !entry.applied
                                  ? {
                                      backgroundColor: "var(--site-accent, #f59e0b)",
                                      color: "var(--site-accent-ink, #111214)",
                                    }
                                  : undefined
                              }
                              className={cn(
                                "h-7 rounded-sm px-3 text-[11px] font-semibold",
                                entry.applied
                                  ? "bg-emerald-600/20 text-emerald-300 border border-emerald-500/40"
                                  : "hover:opacity-90"
                              )}
                            >
                              {entry.applied ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Applied to 3D
                                </>
                              ) : (
                                <>
                                  <Play className="h-3 w-3" />
                                  Apply to 3D Studio
                                </>
                              )}
                            </Button>
                          </div>
                          <ul className="space-y-1 text-[11px] text-[#c8c6be]">
                            {entry.response.actions.map((act, idx) => (
                              <li key={idx} className="flex items-center gap-1.5">
                                <Check
                                  className="h-3 w-3 shrink-0"
                                  style={{ color: "var(--site-accent-text, #fbbf24)" }}
                                />
                                {describeAgentAction(act)}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {running && (
                <div className="flex items-center gap-2 border border-[#282b31] bg-[#16181c] px-3.5 py-2.5 text-xs text-[#c8c6be]">
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    style={{ color: "var(--site-accent-text, #fbbf24)" }}
                  />
                  Running {meta.label}...
                </div>
              )}
              <div ref={feedEndRef} />
            </div>

            {/* Prompt Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runPrompt(input);
              }}
              className="flex items-center gap-2 border-t border-[#282b31] bg-[#0f1012] p-3"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={meta.placeholder}
                disabled={running}
                className="flex-1 min-w-0 rounded-sm border border-[#32363e] bg-[#121418] px-3 py-2 text-xs text-[#f4f2ec] placeholder:text-[#8a8a84] focus:border-[var(--site-accent,#f59e0b)] focus:outline-none"
              />
              <Button
                type="submit"
                size="sm"
                disabled={running || !input.trim()}
                style={{
                  backgroundColor: "var(--site-accent, #f59e0b)",
                  color: "var(--site-accent-ink, #111214)",
                }}
                className="h-8 shrink-0 rounded-sm px-3.5 text-xs font-semibold hover:opacity-90"
              >
                <Send className="h-3.5 w-3.5" />
                Run
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
