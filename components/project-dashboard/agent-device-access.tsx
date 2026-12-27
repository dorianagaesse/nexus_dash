"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { AGENT_SCOPE_DEFINITIONS, type AgentScope } from "@/lib/agent-access";
import { agentDeviceState, agentIdentityState } from "@/lib/agent-device-state";

type Session = { id: string; client: string; createdAt: string; lastActiveAt: string; expiresAt: string; endedAt: string | null };
type Device = { id: string; name: string; scopes: AgentScope[]; canMoveTasksToDone: boolean; authorizedAt: string | null; revokedAt: string | null; expiresAt: string; pairingExpiresAt: string; sessions: Session[] };
export const readablePermissions = (scopes: AgentScope[]) => scopes.map(scope => AGENT_SCOPE_DEFINITIONS.find(item => item.scope === scope)?.label ?? scope).join(", ") || "None";
const timestamp = (value: string) => <time dateTime={value} title={value}>{new Date(value).toLocaleString()}</time>;

export function AgentDeviceAccess({ identity, now, busy, mutate, onLaunch }: {
  identity: {
    id: string;
    scopes: AgentScope[];
    canMoveTasksToDone: boolean;
    revokedAt: string | null;
    expiresAt: string | null;
    delegatedByCredentialId?: string | null;
    delegatedBy?: {
      revokedAt: string | null;
      expiresAt: string | null;
      canDelegateIdentities: boolean;
    } | null;
    devices: Device[];
  };
  now: number; busy: boolean; mutate: (command: Record<string, unknown>) => Promise<boolean>; onLaunch: (device: Device) => void;
}) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ key: string; message: string; error: boolean } | null>(null);
  const identityActive = agentIdentityState(identity, now) === "Active";
  const confirmButton = useRef<HTMLButtonElement>(null);
  const revokeTrigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { if (confirmId) confirmButton.current?.focus(); }, [confirmId]);
  const sessions = identity.devices.flatMap(device => device.sessions.map(session => ({ device, session })));
  const isActive = ({ device, session }: typeof sessions[number]) => identityActive && agentDeviceState(device, now) === "Paired" && !session.endedAt && Date.parse(session.expiresAt) > now;
  const active = sessions.filter(isActive);
  const historical = sessions.filter(item => !isActive(item));
  async function act(key: string, command: Record<string, unknown>, success: string, failure: string) {
    setPending(key); setFeedback(null);
    const ok = await mutate({ ...command, identityId: identity.id });
    setPending(null);
    setFeedback({ key, message: ok ? success : failure, error: !ok });
    if (ok) setConfirmId(null);
  }
  const result = (key: string) => feedback?.key === key && <p role={feedback.error ? "alert" : "status"} className={`text-sm ${feedback.error ? "text-destructive" : "text-muted-foreground"}`}>{feedback.message}</p>;
  return <div className="space-y-5">
    <section aria-label="Device authorizations" className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h5 className="text-sm font-semibold">Device authorizations</h5>
        {!!identity.devices.length && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {identity.devices.filter(d => agentDeviceState(d, now) === "Paired").length} paired
          </span>
        )}
      </div>
      {!identity.devices.length && (
        <p className="text-sm text-muted-foreground">
          {identityActive ? (
            <>
              No devices connected yet. Run{" "}
              <code className="font-mono text-xs text-foreground">nd login</code>{" "}
              above to connect a laptop.
            </>
          ) : (
            "No devices connected."
          )}
        </p>
      )}
      <ul className="divide-y divide-border">{identity.devices.map(device => {
        const deviceState = agentDeviceState(device, now);
        const canLaunchDevice = deviceState === "Paired" && identityActive;
        const effectiveScopes = canLaunchDevice ? readablePermissions(device.scopes.filter(scope => identity.scopes.includes(scope))) : "None (authorization inactive or pending)";
        const doneAllowed = canLaunchDevice && device.canMoveTasksToDone && identity.canMoveTasksToDone && device.scopes.includes("task:write") && identity.scopes.includes("task:write");
        return <li key={device.id} className="space-y-2 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="min-w-0 break-words">
              <strong className="font-medium text-foreground">{device.name}</strong>
              <span className="text-muted-foreground"> · {deviceState}</span>
            </span>
            {!device.revokedAt && <Button size="sm" variant="outline" className="h-auto min-h-9 max-w-full whitespace-normal" disabled={busy} onClick={event => { revokeTrigger.current = event.currentTarget; setConfirmId(device.id); setFeedback(null); }}>Revoke {device.name}</Button>}
          </div>
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer select-none hover:text-foreground">Permissions &amp; device details</summary>
            <div className="mt-2 space-y-2 pl-1">
              <p>Expires {timestamp(device.expiresAt)}<br />Effective permissions: {effectiveScopes}<br />Done moves {doneAllowed ? "allowed" : "denied"}</p>
              {canLaunchDevice && <Button size="sm" variant="ghost" className="h-auto min-h-9 max-w-full whitespace-normal px-2" onClick={() => onLaunch(device)}>Launch instructions for {device.name}</Button>}
            </div>
          </details>
          {confirmId === device.id && !device.revokedAt && <div className="space-y-2 rounded-md border border-destructive/30 bg-destructive/5 p-3">
            <p role="alert" className="text-sm">Revoking {device.name} ends all its sessions and prevents new launches. Other devices keep access. This device will need a new owner authorization and pairing.</p>
            <div className="flex flex-wrap gap-2"><Button ref={confirmButton} size="sm" variant="destructive" className="h-auto min-h-9 max-w-full whitespace-normal" disabled={busy} onClick={() => void act(device.id, { operation: "revoke-device", deviceId: device.id }, `${device.name} revoked. Its sessions no longer have access.`, "Device could not be revoked. Refresh identities and retry the confirmation.")}>{pending === device.id ? "Revoking device…" : `Confirm revoke ${device.name}`}</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => { setConfirmId(null); revokeTrigger.current?.focus(); }}>Cancel revocation</Button></div>
          </div>}
          {result(device.id)}
        </li>;
      })}</ul>
    </section>
    <section aria-label="Active sessions" className="space-y-2 border-t pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h5 className="text-sm font-medium">Active sessions ({active.length})</h5>
        {!active.length && <p className="text-xs text-muted-foreground">{identityActive ? "No active sessions right now." : "This identity is inactive. It cannot start sessions."}</p>}
      </div>
      {!!active.length && <ul className="divide-y divide-border">{active.map(({ device, session }) => <li key={session.id} className="space-y-2 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 text-sm"><p className="break-words font-medium">{session.client} · {device.name}</p><p className="text-xs text-muted-foreground">Last activity {timestamp(session.lastActiveAt)}</p></div>
          <Button size="sm" variant="outline" disabled={busy} aria-label={`End ${session.client} session on ${device.name}, started ${new Date(session.createdAt).toLocaleString()}, ${session.id}`}
            onClick={() => void act(session.id, { operation: "end-session", sessionId: session.id }, `${session.client} session ended. Other sessions keep their access.`, "Session could not be ended. Refresh identities, then try this session again.")}>
            {pending === session.id ? "Ending session…" : "End session"}
          </Button>
        </div>
        <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">Session details</summary><p>Started {timestamp(session.createdAt)} · Expires {timestamp(session.expiresAt)}</p><p className="break-all">Session ID: {session.id}</p></details>
        {result(session.id)}
      </li>)}</ul>}
      {feedback && !feedback.error && !active.some(item => item.session.id === feedback.key) && !identity.devices.some(d => d.id === feedback.key) && result(feedback.key)}
    </section>
    {!!historical.length && <details className="border-t pt-3"><summary className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground">Recent ended and expired sessions ({historical.length})</summary><p className="mt-2 text-xs text-muted-foreground">History includes sessions created in the last seven days.</p><ul className="mt-3 space-y-3">{historical.map(({ device, session }) => <li key={session.id} className="text-xs"><p className="font-medium">{session.client} · {device.name} · {session.endedAt ? "Ended" : Date.parse(session.expiresAt) <= now ? "Expired" : "Access revoked"}</p><p className="text-muted-foreground">Started {timestamp(session.createdAt)} · Last activity {timestamp(session.lastActiveAt)}<br />{session.endedAt ? <>Ended {timestamp(session.endedAt)}</> : <>Expires {timestamp(session.expiresAt)}</>}</p><details><summary className="cursor-pointer">Technical details</summary><p className="break-all">Session ID: {session.id}</p></details></li>)}</ul></details>}
  </div>;
}
