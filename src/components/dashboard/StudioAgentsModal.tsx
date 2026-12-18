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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex h-full max-h-[820px] w-full max-w-[1120px] flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl">
        {/* Header */}
        <header className="flex flex-wrap items-center gap-3 border-b border-zinc-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[14px] font-semibold text-zinc-100">
                Studio Agents
              </div>
              <div className="text-[11px] text-zinc-400">
                Works both with local/cloud AI and 100% offline deterministic rules
              </div>
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-3">
            {/* Engine Status Pill */}
            <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/90 px-2.5 py-1 text-[11px]">
              <Cpu
                className={cn(
                  "h-3.5 w-3.5",
                  aiConnected ? "text-emerald-400" : "text-zinc-400"
                )}
              />
              {checking ? (
                <span className="text-zinc-400">Checking AI...</span>
              ) : aiConnected ? (
                <span className="text-emerald-300">
                  AI Ready: {status?.provider === "ollama" ? "Ollama" : "API"} ·{" "}
                  {status?.textModel || status?.visionModel}
                </span>
              ) : (
                <span className="text-zinc-300">Offline Deterministic Mode</span>
              )}
              <button
                type="button"
                onClick={() => void refresh()}
                title="Re-check AI engine"
                className="text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                <RefreshCw className={cn("h-3 w-3", checking && "animate-spin")} />
              </button>
              <Link
                href="/settings#ai-engine"
                className="text-amber-400 hover:text-amber-300 underline-offset-2 hover:underline"
              >
                Settings
              </Link>
            </div>

            {/* Use AI Toggle */}
            <label className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1 text-[11px] text-zinc-200 cursor-pointer">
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
              aria-label="Close Studio Agents"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {/* Body */}
        <div className="flex flex-1 min-h-0 flex-col md:flex-row">
          {/* Agent Selector Rail */}
          <aside className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-zinc-800 bg-zinc-950/60 p-3 md:w-64 md:flex-col md:border-b-0 md:border-r">
            {AGENTS.map((a) => {
              const Icon = a.icon;
              const active = a.id === activeAgent;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setActiveAgent(a.id)}
                  className={cn(
                    "flex shrink-0 items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer md:w-full",
                    active
                      ? "border-amber-500/60 bg-amber-500/10 text-zinc-100"
                      : "border-transparent bg-zinc-900/40 text-zinc-400 hover:border-zinc-800 hover:text-zinc-200"
                  )}
                >
                  <Icon
                    className={cn(
                      "mt-0.5 h-4 w-4 shrink-0",
                      active ? "text-amber-400" : "text-zinc-500"
                    )}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">{a.label}</div>
                    <div className="hidden text-[10.5px] leading-snug text-zinc-400 md:block">
                      {a.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Live Project Snapshot */}
            <div className="mt-auto hidden rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3 text-[11px] text-zinc-400 md:block space-y-1.5">
              <div className="font-semibold text-zinc-200 truncate">
                {digest.projectName}
              </div>
              <div className="flex justify-between">
                <span>Built-up</span>
                <span className="text-zinc-200">{digest.builtUpSqFt} sq ft</span>
              </div>
              <div className="flex justify-between">
                <span>Vastu score</span>
                <span className="text-zinc-200">{digest.vastu.score}/100</span>
              </div>
              <div className="flex justify-between">
                <span>Est. cost</span>
                <span className="text-amber-300">
                  {inrShort(digest.estimate.totalInr)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Rate</span>
                <span className="text-zinc-200">
                  {inr(digest.estimate.perSqFtInr)}/sq ft
                </span>
              </div>
            </div>
          </aside>

          {/* Main Conversation + Presets */}
          <div className="flex flex-1 min-h-0 flex-col">
            {/* Styler One-Click Theme Presets */}
            {activeAgent === "styler" && (
              <div className="border-b border-zinc-800/80 bg-zinc-900/30 px-4 py-2.5">
                <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-400">
                  Instant Deterministic Themes (No AI Required)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STYLE_THEMES.map((theme) => {
                    const isDefault = theme.id === settings.agentsDefaultThemeId;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        disabled={running}
                        onClick={() => void runPrompt(`Apply ${theme.name}`, true)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium hover:border-amber-500/60 hover:text-white cursor-pointer",
                          isDefault
                            ? "border-amber-500/60 bg-amber-500/10 text-amber-100"
                            : "border-zinc-700/80 bg-zinc-900 text-zinc-200"
                        )}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-white/20"
                          style={{ backgroundColor: theme.exterior.wallColor }}
                        />
                        {theme.name}
                        {isDefault && <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Prompt Chips */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-zinc-800/80 px-4 py-2">
              <span className="text-[10.5px] font-medium text-zinc-500 mr-1">
                Try:
              </span>
              {meta.quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  disabled={running}
                  onClick={() => void runPrompt(qp)}
                  className="rounded-full border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-amber-500/50 hover:text-white cursor-pointer disabled:opacity-50"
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
                  className="ml-auto inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-300 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" /> Clear
                </button>
              )}
            </div>

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {agentEntries.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center px-6 py-8">
                  <meta.icon className="h-9 w-9 text-amber-400/70 mb-2.5" />
                  <div className="text-sm font-semibold text-zinc-200">
                    {meta.label}
                  </div>
                  <p className="mt-1 max-w-md text-xs text-zinc-400">
                    {meta.subtitle}. Pick a quick prompt above or type a request
                    below — works in{" "}
                    <span className="text-zinc-200 font-medium">
                      {useAi ? "AI Mode" : "Offline Deterministic Mode"}
                    </span>
                    .
                  </p>
                </div>
              ) : (
                agentEntries.map((entry) => (
                  <div key={entry.id} className="space-y-2">
                    {/* User Prompt Bubble */}
                    <div className="flex justify-end">
                      <div className="max-w-[80%] rounded-xl bg-amber-500/15 border border-amber-500/30 px-3.5 py-2 text-xs text-amber-100">
                        {entry.prompt}
                      </div>
                    </div>

                    {/* Agent Response Card */}
                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium border",
                            entry.mode === "ai"
                              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                              : "border-zinc-700 bg-zinc-800 text-zinc-300"
                          )}
                        >
                          {entry.mode === "ai"
                            ? `AI · ${entry.modelLabel ?? "Connected"}`
                            : "Deterministic (No AI)"}
                        </span>
                        {entry.fallbackNote && (
                          <span className="text-[10.5px] text-amber-300/90">
                            {entry.fallbackNote}
                          </span>
                        )}
                      </div>

                      <p className="text-xs leading-relaxed text-zinc-100">
                        {entry.response.summary}
                      </p>

                      {entry.response.bullets.length > 0 && (
                        <ul className="space-y-1 pl-4 text-[11.5px] text-zinc-300 list-disc">
                          {entry.response.bullets.map((b, i) => (
                            <li key={i}>{b}</li>
                          ))}
                        </ul>
                      )}

                      {entry.response.actions.length > 0 && (
                        <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-2.5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-400">
                              Proposed 3D Changes ({entry.response.actions.length})
                            </span>
                            <Button
                              size="sm"
                              disabled={entry.applied}
                              onClick={() => handleApply(entry.id, entry.response)}
                              className={cn(
                                "h-7 px-3 text-[11px] font-semibold",
                                entry.applied
                                  ? "bg-emerald-600/20 text-emerald-300 border border-emerald-500/40"
                                  : "bg-amber-500 text-zinc-950 hover:bg-amber-400"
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
                          <div className="flex flex-wrap gap-1.5">
                            {entry.response.actions.map((act, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-300"
                              >
                                <Check className="h-3 w-3 text-amber-400" />
                                {describeAgentAction(act)}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {running && (
                <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-2.5 text-xs text-zinc-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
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
              className="flex items-center gap-2 border-t border-zinc-800 bg-zinc-950 p-3"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={meta.placeholder}
                disabled={running}
                className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/70 focus:outline-none"
              />
              <Button
                type="submit"
                size="sm"
                disabled={running || !input.trim()}
                className="h-8 bg-amber-500 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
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
