// @vitest-environment jsdom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { AgentIdentitiesPanel } from "@/components/project-dashboard/agent-identities-panel";
import type { AgentScope } from "@/lib/agent-access";

(globalThis as { React?: typeof React }).React = React;
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("AgentIdentitiesPanel device grants", () => {
  let container: HTMLDivElement;
  let root: Root;
  let identity: {
    id: string;
    name: string;
    descriptiveLabels: string[];
    identityMode: boolean;
    revokedAt: string | null;
    expiresAt: string | null;
    scopes: AgentScope[];
    canMoveTasksToDone: boolean;
    devices: { id: string; name: string; scopes: AgentScope[]; canMoveTasksToDone: boolean; authorizedAt: string | null; revokedAt: string | null; expiresAt: string; pairingExpiresAt: string; sessions: [] }[];
    auditEvents: [];
  };
  let commands: Record<string, unknown>[];

  function button(text: string) {
    const result = Array.from(container.querySelectorAll("button")).find(
      (element) => element.textContent?.trim() === text
    );
    if (!result) throw new Error(`Missing button: ${text}`);
    return result;
  }

  function input(label: string, parent: ParentNode = container) {
    const accessibleLabel = ({ "Task Read": "Tasks read", "Task Write": "Tasks edit" } as Record<string, string>)[label];
    if (accessibleLabel) {
      const field = parent.querySelector<HTMLInputElement>(`input[aria-label="${accessibleLabel}"]`);
      if (field) return field;
    }
    const result = Array.from(parent.querySelectorAll("label"))
      .find((element) => element.textContent?.trim().startsWith(label))
      ?.querySelector("input");
    if (!result) throw new Error(`Missing input: ${label}`);
    return result;
  }

  async function click(element: HTMLElement) {
    await act(async () => element.click());
  }

  async function openAdvanced() {
    const toggle = Array.from(container.querySelectorAll("button")).find(
      (element) => element.textContent?.trim() === "Advanced & legacy"
    );
    if (toggle && toggle.getAttribute("aria-expanded") !== "true") {
      await click(toggle);
    }
  }

  async function authorize() {
    await openAdvanced();
    const name = input("Device name");
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value"
      )!.set!.call(name, "Work laptop");
      name.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await click(button("Generate pairing code"));
  }

  beforeEach(async () => {
    identity = {
      id: "oscar",
      name: "Oscar",
      descriptiveLabels: ["Orchestrator"],
      identityMode: true,
      revokedAt: null,
      expiresAt: null,
      scopes: ["task:read", "task:write"],
      canMoveTasksToDone: true,
      devices: [],
      auditEvents: [],
    };
    commands = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, options?: RequestInit) => {
        if (options?.method !== "POST") {
          return Response.json({ identities: [identity] });
        }
        const command = JSON.parse(String(options.body));
        commands.push(command);
        if (command.operation === "update") {
          identity = {
            ...identity,
            scopes: command.scopes,
            canMoveTasksToDone: command.canMoveTasksToDone,
          };
          // The real update endpoint does not return identityId.
          return Response.json({ updated: true });
        }
        if (command.operation === "authorize-device") {
          identity.devices.push({ id: "device-1", name: command.name, scopes: command.scopes, canMoveTasksToDone: command.canMoveTasksToDone,
            authorizedAt: null, revokedAt: null, expiresAt: new Date(Date.now() + 90 * 86400000).toISOString(), pairingExpiresAt: new Date(Date.now() + 600000).toISOString(), sessions: [] });
          return Response.json({ deviceId: "device-1", pairingCode: "one-time-test-code" });
        }
        throw new Error(`Unexpected operation: ${command.operation}`);
      })
    );
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () =>
      root.render(<AgentIdentitiesPanel projectId="project-1" />)
    );
    await click(
      Array.from(
        container.querySelectorAll<HTMLButtonElement>("button")
      ).find((element) => element.textContent?.includes("Oscar"))!
    );
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  test("authorizes with only the saved grants after reducing scopes and Done without reselecting", async () => {
    await click(button("Edit identity"));
    await click(input("Task Write"));
    await click(input("Allow moving tasks to Done"));
    await click(button("Save identity"));

    await openAdvanced();
    expect(container.textContent).not.toContain(
      "Allow Done moves from this device"
    );
    expect(container.querySelector("details form")?.textContent).not.toContain(
      "Task Write"
    );
    await authorize();

    expect(commands.at(-1)).toEqual({
      operation: "authorize-device",
      identityId: "oscar",
      name: "Work laptop",
      scopes: ["task:read"],
      canMoveTasksToDone: false,
    });
    expect(container.textContent).toContain("one-time-test-code");
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  test("disables pairing when refresh removes all selected device scopes and preserves narrower choices", async () => {
    await openAdvanced();
    // Leave only task:write selected for the new device.
    await click(input("Task Read"));
    await click(input("Allow Done moves from this device"));
    identity = { ...identity, scopes: ["task:read"] };
    await click(button("Refresh identities"));

    expect(button("Generate pairing code").disabled).toBe(true);
    expect(input("Task Read").checked).toBe(false);
    expect(input("Allow Done moves from this device").checked).toBe(false);
    await click(input("Task Read"));
    expect(button("Generate pairing code").disabled).toBe(false);
    await authorize();

    expect(commands.at(-1)).toMatchObject({
      operation: "authorize-device",
      scopes: ["task:read"],
      canMoveTasksToDone: false,
    });
  });

  test("pending pairing refreshes to consumed code and bound launch commands, then stops polling", async () => {
    vi.useFakeTimers();
    await authorize();
    expect(container.textContent).toContain("0 paired devices · 1 pending");
    expect(container.querySelector("[data-pairing-code]")?.textContent).toBe("one-time-test-code");
    identity.devices[0].authorizedAt = new Date().toISOString();
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(container.textContent).toContain("Device paired. Ready to launch.");
    expect(container.textContent).toContain("1 paired device · 0 pending");
    const identityButton = Array.from(
      container.querySelectorAll("button")
    ).find((element) => element.textContent?.includes("Oscar"));
    expect(identityButton?.getAttribute("aria-label")).toContain(
      "Oscar Orchestrator"
    );
    expect(identityButton?.getAttribute("aria-label")).toContain(
      "1 paired device · 0 pending"
    );
    expect(identityButton?.textContent).toContain("1 paired device · 0 pending");
    expect(
      container.querySelector(
        '[role="region"][aria-label="Device pairing instructions"]'
      )
    ).not.toBeNull();
    expect(container.querySelector("[data-pairing-code]")).toBeNull();
    expect(container.textContent).toContain("--project project-1 --identity oscar -- powershell.exe -NoProfile");
    const calls = vi.mocked(fetch).mock.calls.length;
    await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
    expect(vi.mocked(fetch).mock.calls).toHaveLength(calls);
  });

  test("expired codes are hidden and polling ends at the pairing deadline", async () => {
    vi.useFakeTimers();
    await authorize();
    await act(async () => { await vi.advanceTimersByTimeAsync(600000); });
    expect(container.querySelector("[data-pairing-code]")).toBeNull();
    expect(container.textContent).toContain("Pairing expired");
    const calls = vi.mocked(fetch).mock.calls.length;
    await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
    expect(vi.mocked(fetch).mock.calls).toHaveLength(calls);
  });

  test("clears a transient pairing polling error when polling recovers", async () => {
    vi.useFakeTimers();
    await authorize();
    vi.mocked(fetch).mockImplementationOnce(
      async () => new Response(null, { status: 500 })
    );
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Pairing status could not be checked."
    );
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  test("withdraws launch guidance when the identity is inactive or expired", async () => {
    vi.useFakeTimers();
    await authorize();
    identity.devices[0].authorizedAt = new Date().toISOString();
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(container.textContent).toContain("Device paired. Ready to launch.");

    identity.revokedAt = new Date().toISOString();
    await click(button("Refresh identities"));
    expect(container.textContent).toContain(
      "Device paired. Identity inactive, so launch is unavailable."
    );
    expect(container.textContent).toContain(
      "Runtime start is rejected while this identity is inactive."
    );
    expect(container.textContent).not.toContain("Copy Windows launch command");
    expect(container.textContent).not.toContain(
      "Launch instructions for Work laptop"
    );

    identity.revokedAt = null;
    identity.expiresAt = new Date(Date.now() - 1000).toISOString();
    await click(button("Refresh identities"));
    expect(container.textContent).toContain(
      "Device paired. Identity expired, so launch is unavailable."
    );
    expect(container.textContent).not.toContain("Copy Windows launch command");
  });
  test("keeps the displayed preset in sync with current grants and custom edits", async () => {
    await click(button("New identity"));
    const selectedPreset = () => container.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value;
    expect(selectedPreset()).toBe("read-write");
    await click(container.querySelector<HTMLInputElement>('input[value="read-only"]')!);
    expect(selectedPreset()).toBe("read-only");
    expect(input("Task Write").checked).toBe(false);
    await click(input("Task Read"));
    expect(selectedPreset()).toBeUndefined();
    expect(container.textContent).toContain("Custom permissions selected");
    const delegation = input("Allow this agent to create temporary agent identities");
    const advanced = delegation.closest("details")!;
    expect(advanced.open).toBe(false);
    expect(delegation.checked).toBe(false);
    await click(advanced.querySelector("summary")!);
    await click(delegation);
    expect(advanced.querySelector("summary")!.textContent).toContain("delegation enabled");
  });

  test("constrained attention grants show neither an empty module table nor reserved disclosure", async () => {
    identity.scopes = ["project:read", "attention:read"];
    await click(button("Refresh identities"));
    await openAdvanced();
    const deviceForm = container.querySelector("details form")!;
    expect(deviceForm.textContent).toContain("Mentions and assignments");
    expect(deviceForm.textContent).not.toContain("Module");
    expect(deviceForm.textContent).not.toContain("Reserved capabilities");
  });

  test("consolidates legacy disclosures behind Advanced & legacy and scopes clipboard copy to the active identity", async () => {
    const cliSection = container.querySelector<HTMLElement>(
      'section[aria-label="Connect standalone nd CLI"]'
    );
    const devicesSection = container.querySelector<HTMLElement>(
      'section[aria-label="Device authorizations"]'
    );
    expect(cliSection).not.toBeNull();
    expect(devicesSection).not.toBeNull();
    expect(
      cliSection!.compareDocumentPosition(devicesSection!) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    const setup = cliSection!.querySelector("details")!;
    expect(setup.open).toBe(false);
    await click(setup.querySelector("summary")!);
    expect(setup.open).toBe(true);
    expect(cliSection!.textContent).toContain("nd skill install");
    expect(cliSection!.querySelector('a[href$="/api/cli/skill"]')).not.toBeNull();

    // Advanced & legacy starts collapsed, hiding Authorize a device & Recent activity by default.
    const advancedToggle = button("Advanced & legacy");
    const advancedPanel = container.querySelector<HTMLElement>(
      "#agent-advanced-legacy-section"
    )!;
    expect(advancedToggle.getAttribute("aria-expanded")).toBe("false");
    expect(advancedPanel.hidden).toBe(true);
    expect(advancedPanel.textContent).toContain("Deactivate identity");

    await click(advancedToggle);
    expect(advancedToggle.getAttribute("aria-expanded")).toBe("true");
    expect(advancedPanel.hidden).toBe(false);
    expect(advancedPanel.textContent).toContain("Authorize a device");
    expect(advancedPanel.textContent).toContain("Recent activity");

    // Pending clipboard write started on Oscar must NOT show "Copied" after switching to Nova.
    const secondIdentity = {
      ...identity,
      id: "nova",
      name: "Nova",
      descriptiveLabels: ["Worker"],
    };
    vi.mocked(fetch).mockImplementationOnce(async () =>
      Response.json({ identities: [identity, secondIdentity] })
    );
    await click(button("Refresh identities"));

    let resolveCopy!: () => void;
    const writeText = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveCopy = resolve;
        })
    );
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    await click(button("Copy commands"));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0]?.[0]).toContain("--identity oscar");

    // Switch to Nova BEFORE clipboard write resolves.
    const novaBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((element) => element.textContent?.includes("Nova"))!;
    await click(novaBtn);
    expect(cliSection!.querySelector("details")!.open).toBe(false);

    await act(async () => {
      resolveCopy();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("--identity nova");
    expect(container.textContent).not.toContain("Copied");

    // Inactive identity with 0 devices must not tell user to run hidden "nd login above".
    const inactiveNova = { ...secondIdentity, revokedAt: new Date().toISOString() };
    vi.mocked(fetch).mockImplementationOnce(async () =>
      Response.json({ identities: [identity, inactiveNova] })
    );
    await click(button("Refresh identities"));
    expect(container.querySelector('section[aria-label="Connect standalone nd CLI"]')).toBeNull();
    expect(container.textContent).toContain("No devices connected.");
    expect(container.textContent).not.toContain("Run nd login above");
  });

  test("reflects parent live state and expiry in delegated worker status and CLI guidance", async () => {
    const workerExpiresAt = "2099-06-01T12:00:00.000Z";
    const delegatedWorker = {
      ...identity,
      id: "worker-1",
      name: "worker-ds-1",
      scopes: ["project:read", "task:read"],
      canMoveTasksToDone: false,
      canDelegateIdentities: false,
      expiresAt: workerExpiresAt,
      delegatedByCredentialId: "identity-1",
      delegatedByName: "Oscar",
      delegatedBy: {
        id: "identity-1",
        label: "Oscar",
        revokedAt: null as string | null,
        expiresAt: null as string | null,
        canDelegateIdentities: true,
      },
      devices: [],
    };
    vi.mocked(fetch).mockImplementation(async () =>
      new Response(JSON.stringify({ identities: [delegatedWorker] }), { status: 200 })
    );

    await click(button("Refresh identities"));
    const workerButton = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((el) => el.textContent?.includes("worker-ds-1"));
    expect(workerButton).toBeTruthy();
    await click(workerButton!);

    expect(container.textContent).toContain("Delegated by Oscar");
    expect(container.textContent).toContain("Expires ");
    expect(container.textContent).toContain("Active");
    expect(container.textContent).toContain("Connect standalone nd CLI & agent skill");

    // Disabling delegation on parent immediately marks worker Inactive and hides CLI setup.
    delegatedWorker.delegatedBy.canDelegateIdentities = false;
    await click(button("Refresh identities"));
    expect(container.textContent).toContain("Inactive");
    expect(container.textContent).not.toContain("Connect standalone nd CLI & agent skill");
    expect(container.textContent).not.toContain("Authorize a device");

    // Expiring parent marks worker Expired and keeps CLI setup hidden.
    delegatedWorker.delegatedBy.canDelegateIdentities = true;
    delegatedWorker.delegatedBy.expiresAt = "2020-01-01T00:00:00.000Z";
    await click(button("Refresh identities"));
    expect(container.textContent).toContain("Expired");
    expect(container.textContent).not.toContain("Connect standalone nd CLI & agent skill");

    // Revoking parent marks worker Inactive and keeps CLI setup hidden.
    delegatedWorker.delegatedBy.expiresAt = null;
    delegatedWorker.delegatedBy.revokedAt = "2026-01-01T00:00:00.000Z";
    await click(button("Refresh identities"));
    expect(container.textContent).toContain("Inactive");
    expect(container.textContent).not.toContain("Connect standalone nd CLI & agent skill");
  });

});
