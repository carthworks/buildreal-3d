"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Cpu, KeyRound, Loader2, PlugZap, Save, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Separator } from "@/components/ui/primitives";
import { Switch } from "@/components/ui/switch";
import type { AiProvider, AiSettingsPublic, AiStatus } from "@/types/ai";
import { cn } from "@/lib/utils";

type Form = Omit<AiSettingsPublic, "externalApiKeySet" | "externalApiKeyHint"> & {
  /** Typed only to replace the stored key; never pre-filled. */
  newApiKey: string;
};

const REMOTE_HTTP = /^http:\/\/(?!localhost|127\.0\.0\.1|\[::1\])/i;

/**
 * AI Engine card: local Ollama, or any OpenAI-compatible endpoint (a cloud
 * API, a client's on-prem server, LM Studio / vLLM, a remote Ollama /v1).
 * Saved server-side in .data/ai-settings.json; the API key never comes back
 * to the browser.
 */
export function AiEngineSettings() {
  const [form, setForm] = useState<Form | null>(null);
  const [keySet, setKeySet] = useState(false);
  const [keyHint, setKeyHint] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/ai/settings", { cache: "no-store" });
      const data = (await res.json()) as { settings: AiSettingsPublic };
      apply(data.settings);
      await runTest();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function apply(s: AiSettingsPublic) {
    const { externalApiKeySet, externalApiKeyHint, ...rest } = s;
    setForm({ ...rest, newApiKey: "" });
    setKeySet(externalApiKeySet);
    setKeyHint(externalApiKeyHint);
  }

  async function runTest() {
    setTesting(true);
    try {
      const res = await fetch("/api/ai/status", { cache: "no-store" });
      setStatus((await res.json()) as AiStatus);
    } catch {
      setStatus(null);
    } finally {
      setTesting(false);
    }
  }

  async function save(extra?: { clearExternalApiKey?: boolean }) {
    if (!form) return;
    setSaving(true);
    setNotice(null);
    try {
      const { newApiKey, ...rest } = form;
      const res = await fetch("/api/ai/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...rest, externalApiKey: newApiKey, ...extra }),
      });
      const data = (await res.json()) as { settings?: AiSettingsPublic; error?: string };
      if (!res.ok || !data.settings) throw new Error(data.error || "Save failed");
      apply(data.settings);
      const urlDropped = form.externalBaseUrl.trim() && !data.settings.externalBaseUrl;
      setNotice(
        urlDropped
          ? "Saved, but the external URL was not valid (use http:// or https://)."
          : "AI settings saved."
      );
      await runTest();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (!form) {
    return (
      <section
        id="ai-engine"
        className="border border-[var(--site-border)] bg-[var(--site-surface)] p-5 text-xs text-[var(--site-muted)]"
      >
        Loading AI settings...
      </section>
    );
  }

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm({ ...form, [k]: v });
  const isExternal = form.provider === "openai_compatible";
  const modelOptions = status?.provider === form.provider ? status.models : [];

  return (
    <section
      id="ai-engine"
      className="border border-[var(--site-border)] bg-[var(--site-surface)] p-5 space-y-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Cpu className="h-4 w-4 text-[var(--site-accent-text)]" />
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--site-ink)]">
          AI Engine
        </h2>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[11px] text-[var(--site-muted)]">Enable AI features</span>
          <Switch checked={form.enabled} onCheckedChange={(v) => set("enabled", v)} />
        </div>
      </div>
      <Separator />

      <div className="space-y-1.5">
        <Label>Provider</Label>
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              ["ollama", "Local Ollama", "Runs on this computer. Private, no API cost."],
              [
                "openai_compatible",
                "External API",
                "Any OpenAI-compatible endpoint: cloud or a client's server.",
              ],
            ] as [AiProvider, string, string][]
          ).map(([value, title, desc]) => (
            <button
              key={value}
              type="button"
              onClick={() => set("provider", value)}
              className={cn(
                "border p-3 text-left transition-colors cursor-pointer",
                form.provider === value
                  ? "border-[var(--site-accent)] bg-[var(--site-accent-soft)]"
                  : "border-[var(--site-border)] bg-[var(--site-bg)] hover:border-[var(--site-border-strong)]"
              )}
            >
              <div className="text-xs font-semibold text-[var(--site-ink)]">{title}</div>
              <div className="mt-0.5 text-[11px] text-[var(--site-muted)]">{desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Local Ollama (also the backup for External) */}
      <div className="space-y-3 border border-[var(--site-border)] bg-[var(--site-bg)] p-4">
        <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--site-body)]">
          Local Ollama{isExternal ? " (backup)" : ""}
        </div>
        <div className="space-y-1">
          <Label>Ollama URL (this computer only)</Label>
          <Input
            value={form.ollamaBaseUrl}
            onChange={(e) => set("ollamaBaseUrl", e.target.value)}
            placeholder="http://127.0.0.1:11434"
          />
          <p className="text-[11px] text-[var(--site-muted)]">
            For Ollama on another machine, choose External API with http://HOST:11434/v1.
          </p>
        </div>
        <ModelField
          label="Vision model (reads floor plans)"
          value={form.ollamaVisionModel}
          onChange={(v) => set("ollamaVisionModel", v)}
          options={form.provider === "ollama" ? modelOptions.map((m) => m.name) : []}
          listId="ollama-models"
          placeholder="qwen2.5vl:7b"
        />
        <ModelField
          label="Text model (Studio Agents: Design, Styler, Vastu, BOQ)"
          value={form.ollamaTextModel}
          onChange={(v) => set("ollamaTextModel", v)}
          options={form.provider === "ollama" ? modelOptions.map((m) => m.name) : []}
          listId="ollama-models-text"
          placeholder="qwen2.5:14b"
        />
      </div>

      {isExternal && (
        <div className="space-y-3 border border-[var(--site-border)] bg-[var(--site-bg)] p-4">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--site-body)]">
            External API (OpenAI-compatible)
          </div>
          <div className="space-y-1">
            <Label>Base URL</Label>
            <Input
              value={form.externalBaseUrl}
              onChange={(e) => set("externalBaseUrl", e.target.value)}
              placeholder="https://api.openai.com/v1"
            />
            {REMOTE_HTTP.test(form.externalBaseUrl.trim()) && (
              <p className="text-[11px] text-[var(--site-accent-text)]">
                Plain http to another machine sends images
                {keySet || form.newApiKey ? " and the API key" : ""} unencrypted. Use https unless
                this is a trusted local network.
              </p>
            )}
          </div>
          <div className="space-y-1">
            <Label className="flex items-center gap-1">
              <KeyRound className="h-3 w-3" /> API key
            </Label>
            <Input
              type="password"
              autoComplete="off"
              value={form.newApiKey}
              onChange={(e) => set("newApiKey", e.target.value)}
              placeholder={
                keySet
                  ? `Saved (ends ${keyHint || "****"}). Type to replace.`
                  : "Leave blank if the server needs none"
              }
            />
            {keySet && (
              <button
                type="button"
                className="text-[11px] text-[var(--site-muted)] hover:text-[var(--site-danger-ink)] cursor-pointer"
                onClick={() => save({ clearExternalApiKey: true })}
              >
                Remove saved key
              </button>
            )}
          </div>
          <ModelField
            label="Vision model"
            value={form.externalVisionModel}
            onChange={(v) => set("externalVisionModel", v)}
            options={modelOptions.map((m) => m.name)}
            listId="external-models"
            placeholder="e.g. gpt-4o-mini, or your server's model id"
          />
          <ModelField
            label="Text model (Studio Agents: Design, Styler, Vastu, BOQ)"
            value={form.externalTextModel}
            onChange={(v) => set("externalTextModel", v)}
            options={modelOptions.map((m) => m.name)}
            listId="external-models-text"
            placeholder="optional"
          />
          <label className="flex items-center justify-between gap-2 text-xs text-[var(--site-body)]">
            If the external API fails, try local Ollama first
            <Switch
              checked={form.useOllamaAsBackup}
              onCheckedChange={(v) => set("useOllamaAsBackup", v)}
            />
          </label>
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-40 space-y-1">
          <Label>Request timeout (seconds)</Label>
          <Input
            type="number"
            min={15}
            max={600}
            value={form.requestTimeoutSec}
            onChange={(e) => set("requestTimeoutSec", Number(e.target.value))}
          />
        </div>
        <p className="pb-1 text-[11px] text-[var(--site-muted)]">
          Vision models on a CPU-only laptop can take 1–3 minutes per plan.
        </p>
      </div>

      <p className="text-[11px] text-[var(--site-muted)]">
        Every AI step has a fallback: if all providers fail, the built-in parser result is used, so
        imports never block on AI.
      </p>

      <Separator />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => save()}
          disabled={saving}
          className="inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
          style={{
            backgroundColor: "var(--site-accent)",
            color: "var(--site-accent-ink)",
          }}
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          Save AI settings
        </button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={runTest}
          disabled={testing}
          className="rounded-none border-[var(--site-border-strong)] bg-[var(--site-bg)] text-[var(--site-ink)] hover:bg-[var(--site-elevated)]"
        >
          {testing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <PlugZap className="h-3.5 w-3.5" />
          )}
          Test saved connection
        </Button>
        {notice && <span className="text-[11px] text-[var(--site-body)]">{notice}</span>}
      </div>

      {status && <StatusLine status={status} />}
    </section>
  );
}

function StatusLine({ status }: { status: AiStatus }) {
  const name = status.provider === "openai_compatible" ? "External API" : "Ollama";
  const hasVision =
    !status.visionModel ||
    status.models.length === 0 ||
    status.models.some(
      (m) => m.name === status.visionModel || m.name.split(":")[0] === status.visionModel
    );
  return (
    <div className="space-y-1 text-[11px]">
      <div
        className="flex items-center gap-1.5 font-medium"
        style={{ color: status.connected ? "var(--site-success-ink)" : "var(--site-danger-ink)" }}
      >
        {status.connected ? (
          <CheckCircle2 className="h-3.5 w-3.5" />
        ) : (
          <XCircle className="h-3.5 w-3.5" />
        )}
        {status.connected
          ? `${name} connected${status.models.length ? ` · ${status.models.length} models` : ""}`
          : `${name} not connected`}
      </div>
      {status.error && <div className="text-[var(--site-muted)]">{status.error}</div>}
      {status.connected && !status.visionModel && (
        <div className="text-[var(--site-accent-text)]">Set a vision model to use AI plan reading.</div>
      )}
      {status.connected && status.visionModel && !hasVision && (
        <div className="text-[var(--site-accent-text)]">
          Vision model &quot;{status.visionModel}&quot; is not in the server&apos;s list.
          {status.provider === "ollama" ? ` Run: ollama pull ${status.visionModel}` : ""}
        </div>
      )}
      {status.backup && (
        <div
          style={{
            color: status.backup.connected ? "var(--site-success-ink)" : "var(--site-muted)",
          }}
        >
          Ollama backup: {status.backup.connected ? "ready" : status.backup.error || "not reachable"}
        </div>
      )}
    </div>
  );
}

function ModelField({
  label,
  value,
  onChange,
  options,
  listId,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  listId: string;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        list={listId}
        placeholder={placeholder}
      />
      <datalist id={listId}>
        {options.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </div>
  );
}
