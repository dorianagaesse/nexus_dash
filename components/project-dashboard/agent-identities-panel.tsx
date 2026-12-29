"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Plus,
  RefreshCw,
} from "lucide-react";
import { matchAgentCredentialPreset, AGENT_CREDENTIAL_PRESETS, AGENT_SCOPE_DEFINITIONS, type AgentScope } from "@/lib/agent-access";
import { AgentCredentialLabelsField } from "./agent-credential-labels-field";
import { AgentCredentialDescriptiveLabels } from "@/components/agent-credential-descriptive-labels";
import { AGENT_DESCRIPTIVE_LABEL_PENDING_ERROR } from "@/lib/agent-credential-labels";
import { ProjectAgentPermissionFields } from "./project-agent-permission-fields";
import { AgentDeviceAccess } from "./agent-device-access";
import { Button } from "@/components/ui/button";
import { agentDeviceState, agentIdentityState } from "@/lib/agent-device-state";
import { AgentPairingGuidance } from "./agent-pairing-guidance";

type Session = {
  id: string;
  client: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  endedAt: string | null;
};
type Device = {
  id: string;
  name: string;
  scopes: AgentScope[];
  canMoveTasksToDone: boolean;
  authorizedAt: string | null;
  pairingExpiresAt: string;
  expiresAt: string;
  revokedAt: string | null;
  sessions: Session[];
};
type Identity = {
  id: string;
  name: string;
  descriptiveLabels: string[];
  identityMode: boolean;
  revokedAt: string | null;
  expiresAt: string | null;
  scopes: AgentScope[];
  canMoveTasksToDone: boolean;
  canDelegateIdentities?: boolean;
  delegatedByCredentialId?: string | null;
  delegatedByName?: string | null;
  delegatedBy?: {
    id: string;
    label: string;
    revokedAt: string | null;
    expiresAt: string | null;
    canDelegateIdentities: boolean;
  } | null;
  devices: Device[];
  auditEvents: {
    id: string;
    action: string;
    createdAt: string;
    metadata: Record<string, unknown> | null;
  }[];
};
const initialScopes: AgentScope[] = ["project:read", "task:read", "task:write"];
const PAIRING_POLL_ERROR =
  "Pairing status could not be checked. Refresh identities to try again.";
const fieldClass =
  "min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const statusClass = (state: string) =>
  state === "Active"
    ? "inline-flex shrink-0 items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
    : "inline-flex shrink-0 items-center rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-xs font-medium text-muted-foreground";
const quietSummaryClass =
  "flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-md py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden";
const date = (v: string) => new Date(v).toLocaleString();
const describePermissions = (scopes: AgentScope[]) =>
  scopes
    .map(
      (scope) =>
        AGENT_SCOPE_DEFINITIONS.find((s) => s.scope === scope)?.label ?? scope
    )
    .join(" · ");
const pairedDevicesLabel = (identity: Identity, now: number) => {
  const count = identity.devices.filter(
    (d) => agentDeviceState(d, now) === "Paired"
  ).length;
  return `${count} ${count === 1 ? "paired device" : "paired devices"}`;
};
const deviceSummary = (identity: Identity, now: number) => {
  const permissions = `${identity.scopes.length} ${
    identity.scopes.length === 1 ? "permission" : "permissions"
  }`;
  const pending = identity.devices.filter(
    (d) => agentDeviceState(d, now) === "Pending pairing"
  ).length;
  return `${permissions} · ${pairedDevicesLabel(identity, now)} · ${pending} pending`;
};

const presetCopy: Record<string, [string, string]> = {
  "read-only": ["View tasks", "Read project details and tasks."],
  "attention-read": ["Mentions and assignments", "See only this agent's mentions and assigned work."],
  "read-write": ["Edit tasks", "View project details and edit tasks without deleting them."],
  "full-access": ["Edit and delete tasks", "View project details, edit tasks and delete tasks."],
};

function ScopeChoices({
  scopes,
  onChange,
  allowed,
  compact = false,
}: {
  compact?: boolean;
  scopes: AgentScope[];
  onChange: (v: AgentScope[]) => void;
  allowed?: AgentScope[];
}) {
  const fields = <ProjectAgentPermissionFields value={scopes} onChange={onChange} allowed={allowed} />;
  const current = matchAgentCredentialPreset(scopes);
  const presets = AGENT_CREDENTIAL_PRESETS.filter(
    preset => !allowed || preset.scopes.every(scope => allowed.includes(scope))
  );
  return <fieldset className="min-w-0 space-y-2">
    <legend className="text-sm font-medium">Permissions</legend>
    {presets.length > 0 && (
      <>
        <div className="grid gap-2 sm:grid-cols-2">
          {presets.map(preset => {
            const [title, description] = presetCopy[preset.id] ?? [preset.label, preset.description];
            const checked = current?.id === preset.id;
            return (
              <label
                key={preset.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors focus-within:ring-2 focus-within:ring-ring ${checked ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"}`}
              >
                <input
                  type="radio"
                  name="permission-preset"
                  value={preset.id}
                  checked={checked}
                  onChange={() => onChange([...preset.scopes])}
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                />
                <span>
                  <span className="block text-sm font-medium">{title}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{description}</span>
                </span>
              </label>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          {!current && "Custom permissions selected. "}Choosing a preset replaces all module permissions.
        </p>
      </>
    )}
    {compact ? (
      <details className="group rounded-lg border px-3">
        <summary className={quietSummaryClass}>
          <span className="min-w-0">
            <span className="block text-foreground">Customize permissions</span>
            <span className="block py-1 text-xs font-normal">{describePermissions(scopes) || "No permissions selected"}</span>
          </span>
          <ChevronDown className="size-4 group-open:rotate-180" aria-hidden />
        </summary>
        {fields}
      </details>
    ) : fields}
  </fieldset>;
}

export function AgentIdentitiesPanel({
  projectId,
  legacyCredentialsSlot,
  legacyCredentialsOpen = false,
}: {
  projectId: string;
  legacyCredentialsSlot?: React.ReactNode;
  legacyCredentialsOpen?: boolean;
}) {
  const [identities, setIdentities] = useState<Identity[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [descriptiveLabels, setDescriptiveLabels] = useState<string[]>([]);
  const [labelDraft, setLabelDraft] = useState("");
  const [labelError, setLabelError] = useState<string | null>(null);
  const labelInputRef = useRef<HTMLInputElement>(null);
  const [scopes, setScopes] = useState<AgentScope[]>(initialScopes);
  const [done, setDone] = useState(false);
  const [canDelegate, setCanDelegate] = useState(false);
  const [deviceName, setDeviceName] = useState("");
  const [deviceScopes, setDeviceScopes] = useState<AgentScope[]>([]);
  const [deviceDone, setDeviceDone] = useState(false);
  const [pairing, setPairing] = useState<{ deviceId: string; code: string | null; expiresAt: string } | null>(null);
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [appOrigin, setAppOrigin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(legacyCredentialsOpen);
  const [copyFeedback, setCopyFeedback] = useState<{
    identityId: string;
    state: "copied" | "error";
  } | null>(null);
  const copyRequestIdRef = useRef(0);
  const selected = identities.find((i) => i.id === selectedId);
  const selectedIdentityState = selected
    ? agentIdentityState(selected, now)
    : null;
  const canLaunch = selectedIdentityState === "Active";
  const cliSetupCommands = selected
    ? `npm install -g ${appOrigin || "https://nexus-dash.app"}/api/cli/nd.tgz\nnd login${appOrigin && appOrigin !== "https://nexus-dash.app" ? ` --base ${appOrigin}` : ""} --project ${projectId} --identity ${selected.id}\nnd skill install`
    : "";
  const copiedCli =
    Boolean(selected) &&
    copyFeedback?.identityId === selected?.id &&
    copyFeedback?.state === "copied";
  const copyCliError =
    Boolean(selected) &&
    copyFeedback?.identityId === selected?.id &&
    copyFeedback?.state === "error"
      ? "Could not copy automatically. Select the commands and copy manually."
      : null;
  const pairingDevice = selected?.devices.find(d => d.id === pairing?.deviceId);
  const pairingState = pairingDevice ? agentDeviceState(pairingDevice, now) : "Expired";
  const pendingUntil = Math.max(0, ...(selected?.devices.filter(d => agentDeviceState(d, now) === "Pending pairing").map(d => Date.parse(d.pairingExpiresAt)) ?? []));
  // Edits and refreshes can remove grants while a device draft stays open.
  const effectiveDeviceScopes = deviceScopes.filter((scope) =>
    selected?.scopes.includes(scope)
  );
  const effectiveDeviceDone = deviceDone && !!selected?.canMoveTasksToDone;
  const endpoint = `/api/projects/${projectId}/agent-identities`;
  const refresh = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(endpoint, { cache: "no-store", signal });
    if (!response.ok)
      throw new Error("Agent identities could not be loaded. Try refreshing.");
    const data = await response.json();
    if (!signal?.aborted) { setIdentities(data.identities); setNow(Date.now()); }
    return data.identities as Identity[];
  }, [endpoint]);
  useEffect(() => {
    setAppOrigin(window.location.origin);
    refresh()
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [refresh]);
  useEffect(() => {
    if (!pendingUntil || pendingUntil <= Date.now()) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      setNow(Date.now());
      if (Date.now() >= pendingUntil || controller.signal.aborted) return;
      try {
        await refresh(controller.signal);
        if (!controller.signal.aborted)
          setError(current => current === PAIRING_POLL_ERROR ? null : current);
      } catch {
        if (!controller.signal.aborted) setError(PAIRING_POLL_ERROR);
      }
      if (!controller.signal.aborted) timer = setTimeout(tick, Math.max(0, Math.min(3000, pendingUntil - Date.now())));
    };
    timer = setTimeout(tick, Math.min(3000, pendingUntil - Date.now()));
    return () => { controller.abort(); clearTimeout(timer); };
  }, [pendingUntil, refresh]);
  useEffect(() => {
    if (pairingState !== "Pending pairing") setPairing(value => value?.code ? { ...value, code: null } : value);
  }, [pairingState]);
  useEffect(() => {
    if (legacyCredentialsOpen) {
      setAdvancedOpen(true);
    }
  }, [legacyCredentialsOpen]);
  useEffect(() => {
    if (copyFeedback?.state !== "copied") return;
    const timer = window.setTimeout(() => setCopyFeedback(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copyFeedback]);
  const copyCliCommands = async () => {
    if (!selected || !cliSetupCommands) return;
    const targetIdentityId = selected.id;
    const requestId = ++copyRequestIdRef.current;
    setCopyFeedback(null);
    try {
      await navigator.clipboard.writeText(cliSetupCommands);
      if (copyRequestIdRef.current !== requestId) return;
      setCopyFeedback({ identityId: targetIdentityId, state: "copied" });
    } catch {
      if (copyRequestIdRef.current !== requestId) return;
      setCopyFeedback({ identityId: targetIdentityId, state: "error" });
    }
  };
  const mutate = async (command: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(command),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          `Change could not be saved (${data.error}). Review the fields and try again.`
        );
      const latest = await refresh();
      setNow(Date.now());
      if (data.pairingCode) {
        const device = latest.find(i => i.id === command.identityId)?.devices.find(d => d.id === data.deviceId);
        if (device) setPairing({ deviceId: device.id, code: data.pairingCode, expiresAt: device.pairingExpiresAt });
      }
      if (data.identityId) {
        setSelectedId(data.identityId);
        setDeviceScopes(scopes);
        setDeviceDone(done);
      }
      return true;
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Change could not be saved. Try again."
      );
      return false;
    } finally {
      setBusy(false);
    }
  };
  const select = (identity: Identity) => {
    copyRequestIdRef.current += 1;
    setSelectedId(identity.id);
    setEditing(false);
    setPairing(null);
    setConfirmDeactivate(false);
    setCopyFeedback(null);
    setDeviceName("");
    setDeviceScopes(identity.scopes);
    setDeviceDone(identity.canMoveTasksToDone);
  };
  return (
    <section aria-label="Agent identities" className="min-w-0 space-y-5">
      {!editing && (
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 basis-72">
            <h3 className="text-xl font-semibold tracking-tight">
              Agent identities
            </h3>
            <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
              Give each agent its own identity. Reuse it on every laptop where that agent works.
            </p>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Button
              size="sm"
              variant="ghost"
              className="min-h-11 flex-1 sm:flex-none"
              disabled={busy || loading}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  await refresh();
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "Refresh failed. Try again."
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <RefreshCw className="size-4" aria-hidden />
              Refresh identities
            </Button>
            <Button
              size="sm"
              className="min-h-11 flex-1 sm:flex-none"
              disabled={busy}
              onClick={() => {
                setSelectedId(null);
                setConfirmDeactivate(false);
                setName("");
                setDescriptiveLabels([]);
                setLabelDraft("");
                setLabelError(null);
                setScopes(initialScopes);
                setDone(false);
                setCanDelegate(false);
                setEditing(true);
                setPairing(null);
              }}
            >
              <Plus className="size-4" aria-hidden />
              New identity
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 px-4 py-3 text-sm text-destructive"
        >
          {error}{" "}
          <button
            type="button"
            className="rounded-sm underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => {
              setError(null);
              void refresh().catch((e) => setError(e.message));
            }}
          >
            Refresh
          </button>
        </p>
      )}
      {loading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Loading identities…
        </p>
      ) : !identities.length && !editing ? (
        <p className="rounded-xl border border-dashed border-border px-5 py-6 text-sm leading-relaxed text-muted-foreground">
          Choose New identity to name your first agent and set its permissions. Then connect it with the nd CLI.
        </p>
      ) : null}
      <div hidden={editing} className="max-h-64 divide-y divide-border overflow-y-auto rounded-lg empty:hidden">
        {identities.map((identity) => (
          <button
            type="button"
            key={identity.id}
            aria-label={`${identity.name} ${identity.descriptiveLabels.join(" ")} ${deviceSummary(identity, now)}`.trim()}
            aria-pressed={selectedId === identity.id}
            disabled={busy}
            onClick={() => select(identity)}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${selectedId === identity.id ? "bg-primary/10 ring-1 ring-inset ring-primary/40" : ""}`}
          >
            <Bot
              className="size-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="break-words font-semibold [overflow-wrap:anywhere]">
                  {identity.name}
                </span>
                {identity.delegatedByName && (
                  <span className="inline-flex items-center rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                    Delegated by {identity.delegatedByName}
                    {identity.expiresAt ? ` · Expires ${date(identity.expiresAt)}` : ""}
                  </span>
                )}
                <AgentCredentialDescriptiveLabels
                  labels={identity.descriptiveLabels}
                />
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                {deviceSummary(identity, now)}
              </span>
            </span>
            <span className={statusClass(agentIdentityState(identity, now))}>
              {agentIdentityState(identity, now)}
            </span>
            <ChevronRight
              className={`hidden size-4 shrink-0 text-muted-foreground sm:block ${selectedId === identity.id ? "rotate-90" : ""}`}
              aria-hidden
            />
          </button>
        ))}
      </div>
      {editing && (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (labelDraft.trim()) {
              setLabelError(AGENT_DESCRIPTIVE_LABEL_PENDING_ERROR);
              labelInputRef.current?.focus();
              return;
            }
            if (
              await mutate({
                operation: selected ? "update" : "create",
                identityId: selectedId,
                name,
                descriptiveLabels,
                scopes,
                canMoveTasksToDone: done,
                ...(!(selected && (!selected.identityMode || selected.delegatedByCredentialId))
                  ? { canDelegateIdentities: canDelegate }
                  : {}),
              })
            )
              setEditing(false);
          }}
        >
          <h4 className="text-lg font-semibold tracking-tight">
            {selected ? `Edit ${selected.name}` : "Create identity"}
          </h4>
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <label className="block space-y-1 text-sm">
              Name
              <input
                autoFocus
                required
                maxLength={80}
                className={fieldClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <AgentCredentialLabelsField
              id="agent-identity-labels"
              label="Descriptive labels (optional)"
              labels={descriptiveLabels}
              onLabelsChange={setDescriptiveLabels}
              draft={labelDraft}
              onDraftChange={setLabelDraft}
              error={labelError}
              onErrorChange={setLabelError}
              inputRef={labelInputRef}
              disabled={busy}
            />
          </div>
          <ScopeChoices compact={!selected} scopes={scopes} onChange={setScopes} />
          <div className="divide-y border-y">
            <div className="py-2">
              <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm font-medium">
                <input
                  className="size-4 shrink-0 accent-primary"
                  type="checkbox"
                  checked={done}
                  onChange={(e) => setDone(e.target.checked)}
                />
                Allow moving tasks to Done
              </label>
              <p className="pl-7 text-xs text-muted-foreground">Done moves also require Tasks edit.</p>
            </div>
            {!(selected && (!selected.identityMode || selected.delegatedByCredentialId)) && (
              <details className="group pb-2">
                <summary className={quietSummaryClass}>
                  <span>Advanced permissions{canDelegate && " (delegation enabled)"}</span>
                  <ChevronDown className="size-4 group-open:rotate-180" aria-hidden />
                </summary>
                <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm font-medium">
                  <input
                    className="size-4 shrink-0 accent-primary"
                    type="checkbox"
                    checked={canDelegate}
                    onChange={(e) => setCanDelegate(e.target.checked)}
                  />
                  Allow this agent to create temporary agent identities
                </label>
                <p className="pl-7 text-xs leading-relaxed text-muted-foreground">
                  Temporary identities expire within 24 hours. They cannot exceed the permissions of this agent or create other identities.
                </p>
              </details>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              className="min-h-11"
              type="submit"
              disabled={busy || !scopes.length}
            >
              {busy
                ? "Saving…"
                : selected
                  ? "Save identity"
                  : "Create identity"}
            </Button>
            <Button
              variant="outline"
              className="min-h-11"
              type="button"
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
      {selected && !editing && (
        <div className="min-w-0 space-y-6 border-t pt-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 basis-48 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="break-words text-lg font-semibold tracking-tight [overflow-wrap:anywhere]">
                  {selected.name}
                </h4>
                {selectedIdentityState && (
                  <span className={statusClass(selectedIdentityState)}>
                    {selectedIdentityState}
                  </span>
                )}
                <AgentCredentialDescriptiveLabels
                  labels={selected.descriptiveLabels}
                />
              </div>
              <details className="text-xs text-muted-foreground">
                <summary className="cursor-pointer">Identity details</summary>
                <p className="mt-1 break-all">Identity ID: {selected.id}</p>
                <p>
                  {selected.identityMode
                    ? "Runtime identity"
                    : "Legacy credentials and paired devices share this actor and its history."}
                </p>
              </details>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="min-h-11"
              disabled={busy || !!selected.revokedAt}
              onClick={() => {
                setName(selected.name);
                setDescriptiveLabels(selected.descriptiveLabels);
                setLabelDraft("");
                setLabelError(null);
                setScopes(selected.scopes);
                setDone(selected.canMoveTasksToDone);
                setCanDelegate(Boolean(selected.canDelegateIdentities));
                setEditing(true);
              }}
            >
              Edit identity
            </Button>
          </div>
          <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted/40 px-4 py-3 text-sm [overflow-wrap:anywhere]">
            <div className="col-span-2 min-w-0">
              <dt className="text-xs font-medium text-muted-foreground">Permissions</dt>
              <dd className="mt-0.5 leading-relaxed text-foreground">
                {describePermissions(selected.scopes)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground">Move tasks to Done</dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {selected.canMoveTasksToDone && selected.scopes.includes("task:write") ? "Allowed" : "Not allowed"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground">Delegate workers</dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {selected.delegatedByName
                  ? selected.expiresAt
                    ? `Delegated by ${selected.delegatedByName} · Expires ${date(selected.expiresAt)}`
                    : `Delegated by ${selected.delegatedByName}`
                  : selected.canDelegateIdentities
                    ? "Allowed (orchestrator)"
                    : "Not allowed"}
              </dd>
            </div>
          </dl>
          {!selected.revokedAt && canLaunch && (
            <section
              aria-label="Connect standalone nd CLI"
              className="rounded-lg border border-border px-4 py-1"
            >
              <details key={selected.id} className="group">
                <summary className={quietSummaryClass}>
                  Connect standalone nd CLI &amp; agent skill
                  <ChevronDown className="size-4 shrink-0 group-open:rotate-180" aria-hidden />
                </summary>
                <div className="mt-3 min-w-0 space-y-3">
                  <p className="text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
                    Run these commands in a terminal on each laptop. Approve access for <strong>{selected.name}</strong> in your browser, then finish installing the nexusdash skill.
                  </p>
                  <code className="block min-w-0 max-w-full overflow-x-auto whitespace-pre-wrap break-all rounded-md border border-border bg-background px-3 py-2.5 font-mono text-xs leading-relaxed text-foreground">
                    {cliSetupCommands}
                  </code>
                  {copyCliError && (
                    <p role="alert" className="text-xs text-destructive">
                      {copyCliError}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Skill file:{" "}
                    <a
                      href={`${appOrigin || ""}/api/cli/skill`}
                      className="underline underline-offset-4 hover:text-foreground"
                    >
                      /api/cli/skill
                    </a>
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    className="min-h-10"
                    onClick={() => void copyCliCommands()}
                  >
                    {copiedCli ? (
                      <>
                        <Check className="size-3.5" aria-hidden />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5" aria-hidden />
                        Copy commands
                      </>
                    )}
                  </Button>
                </div>
              </details>
            </section>
          )}
          <AgentDeviceAccess key={selected.id} identity={selected} now={now} busy={busy} mutate={mutate}
            onLaunch={device => setPairing({ deviceId: device.id, code: null, expiresAt: device.pairingExpiresAt })} />
          {pairing && (
            <AgentPairingGuidance
              key={pairing.deviceId}
              origin={appOrigin}
              projectId={projectId}
              identityId={selected.id}
              code={pairingState === "Pending pairing" ? pairing.code : null}
              expiresAt={pairing.expiresAt}
              state={pairingState}
              identityState={selectedIdentityState ?? "Active"}
              onDismiss={() => setPairing(null)}
            />
          )}
        </div>
      )}
      {!editing && (selected || legacyCredentialsSlot) && (
        <div className="border-t pt-4">
          <button
            type="button"
            aria-expanded={advancedOpen}
            aria-controls="agent-advanced-legacy-section"
            onClick={() => setAdvancedOpen((open) => !open)}
            className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-md py-2 text-left text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>Advanced &amp; legacy</span>
            <ChevronDown
              className={`size-4 shrink-0 text-muted-foreground transition-transform ${advancedOpen ? "rotate-180" : ""}`}
              aria-hidden
            />
          </button>
          <div
            id="agent-advanced-legacy-section"
            hidden={!advancedOpen}
            className="mt-2 space-y-2 border-l border-border/60 pl-3"
          >
            {selected && !editing && !selected.revokedAt && canLaunch && (
              <details className="group">
                <summary className={quietSummaryClass}>
                  Authorize a device
                  <ChevronDown
                    className="size-4 shrink-0 text-muted-foreground group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <form
                  className="mt-3 space-y-5 pb-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!effectiveDeviceScopes.length) return;
                    await mutate({
                      operation: "authorize-device",
                      identityId: selected.id,
                      name: deviceName,
                      scopes: effectiveDeviceScopes,
                      canMoveTasksToDone: effectiveDeviceDone,
                    });
                  }}
                >
                  <p className="text-sm text-muted-foreground">
                    Legacy pairing-code flow: authorize a device for {selected.name} only, for 90 days.
                    Its permissions cannot exceed this identity’s permissions.
                  </p>
                  <label className="block space-y-1 text-sm">
                    Device name
                    <input
                      className={fieldClass}
                      required
                      maxLength={80}
                      value={deviceName}
                      onChange={(e) => setDeviceName(e.target.value)}
                      placeholder="Work laptop"
                    />
                  </label>
                  <ScopeChoices
                    scopes={effectiveDeviceScopes}
                    onChange={setDeviceScopes}
                    allowed={selected.scopes}
                  />
                  {selected.canMoveTasksToDone && (
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                      <input
                        className="size-4 shrink-0 accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                        type="checkbox"
                        checked={effectiveDeviceDone}
                        onChange={(e) => setDeviceDone(e.target.checked)}
                      />
                      Allow Done moves from this device (requires Tasks edit)
                    </label>
                  )}
                  <Button
                    type="submit"
                    className="min-h-11"
                    disabled={busy || !effectiveDeviceScopes.length}
                  >
                    Generate pairing code
                  </Button>
                </form>
              </details>
            )}
            {selected && !editing && (
              <details className="group">
                <summary className={quietSummaryClass}>
                  Recent activity
                  <ChevronDown
                    className="size-4 shrink-0 text-muted-foreground group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <ul className="mt-2 divide-y divide-border">
                  {selected.auditEvents.map((a) => (
                    <li
                      key={a.id}
                      className="break-words py-2.5 text-xs leading-relaxed [overflow-wrap:anywhere]"
                    >
                      <span>
                        {String(a.metadata?.operation ?? a.action).replaceAll(
                          "_",
                          " "
                        )}
                        {a.metadata?.client ? ` · ${a.metadata.client}` : ""}
                        {a.metadata?.deviceName
                          ? ` · ${a.metadata.deviceName}`
                          : ""}
                        {a.metadata?.path ? ` · ${a.metadata.path}` : ""}
                      </span>
                      <span className="block text-muted-foreground">
                        {date(a.createdAt)}
                        {a.metadata?.sessionId
                          ? ` · Session ${a.metadata.sessionId}`
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {selected && !editing && !selected.revokedAt && (
              <div className="flex flex-wrap items-center gap-3 border-t pt-5">
                <p className="min-w-0 flex-1 basis-64 text-xs leading-relaxed text-muted-foreground">
                  Deactivating ends all access. Assignments, mentions and
                  historical contributions remain attached to this identity.
                </p>
                <Button
                  variant="outline"
                  className="min-h-11 max-w-full whitespace-normal text-destructive hover:text-destructive"
                  disabled={busy}
                  onClick={() => {
                    if (!confirmDeactivate) setConfirmDeactivate(true);
                    else
                      void mutate({
                        operation: "deactivate",
                        identityId: selected.id,
                      });
                  }}
                >
                  {confirmDeactivate
                    ? `Confirm deactivate ${selected.name}`
                    : "Deactivate identity"}
                </Button>
                {confirmDeactivate && (
                  <Button
                    variant="ghost"
                    className="min-h-11"
                    onClick={() => setConfirmDeactivate(false)}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            )}
            {legacyCredentialsSlot}
          </div>
        </div>
      )}
    </section>
  );
}
