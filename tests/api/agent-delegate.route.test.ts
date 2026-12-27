import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";

const { requireApiPrincipalMock, delegateWorkerIdentityMock } = vi.hoisted(
  () => ({
    requireApiPrincipalMock: vi.fn(),
    delegateWorkerIdentityMock: vi.fn(),
  })
);

vi.mock("@/lib/auth/api-guard", () => ({
  requireApiPrincipal: requireApiPrincipalMock,
}));

vi.mock("@/lib/services/agent-runtime-service", () => ({
  delegateWorkerIdentity: delegateWorkerIdentityMock,
}));

import { POST } from "@/app/api/projects/[projectId]/agent-identities/delegate/route";

describe("POST /api/projects/:projectId/agent-identities/delegate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("rejects human sessions, legacy API-key bearers without a runtime session, and cross-project bearers", async () => {
    requireApiPrincipalMock.mockResolvedValueOnce({
      ok: true,
      principal: { kind: "human", actorUserId: "u1", requestId: "r1" },
    });
    const humanRes = await POST(
      new NextRequest("http://localhost/api/projects/p1/agent-identities/delegate", {
        method: "POST",
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ projectId: "p1" }) }
    );
    expect(humanRes.status).toBe(403);
    expect(await humanRes.json()).toEqual({ error: "agent-principal-required" });

    // Legacy API-key bearer (no sessionId / deviceId) MUST be rejected.
    requireApiPrincipalMock.mockResolvedValueOnce({
      ok: true,
      principal: {
        kind: "agent",
        actorUserId: "u1",
        ownerUserId: "u1",
        credentialId: "legacy-cred",
        projectId: "p1",
        scopes: ["project:read", "task:read"],
        tokenId: "tok-legacy",
        requestId: "r-legacy",
      },
    });
    const legacyRes = await POST(
      new NextRequest("http://localhost/api/projects/p1/agent-identities/delegate", {
        method: "POST",
        body: JSON.stringify({
          name: "ds-1",
          installSecretHash: "a".repeat(64),
          scopes: ["task:read"],
        }),
      }),
      { params: Promise.resolve({ projectId: "p1" }) }
    );
    expect(legacyRes.status).toBe(403);
    expect(await legacyRes.json()).toEqual({ error: "runtime-session-required" });
    expect(delegateWorkerIdentityMock).not.toHaveBeenCalled();

    // Cross-project runtime bearer MUST be rejected.
    requireApiPrincipalMock.mockResolvedValueOnce({
      ok: true,
      principal: {
        kind: "agent",
        actorUserId: "u1",
        ownerUserId: "u1",
        credentialId: "oscar",
        projectId: "other-project",
        sessionId: "sess-1",
        deviceId: "dev-1",
        scopes: ["project:read"],
        tokenId: "tok1",
        requestId: "r2",
      },
    });
    const crossRes = await POST(
      new NextRequest("http://localhost/api/projects/p1/agent-identities/delegate", {
        method: "POST",
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ projectId: "p1" }) }
    );
    expect(crossRes.status).toBe(403);
    expect(await crossRes.json()).toEqual({ error: "project-scope-mismatch" });
  });

  test("forwards validated runtime-session orchestrator bearers and defaults omitted Done decision to false", async () => {
    requireApiPrincipalMock.mockResolvedValueOnce({
      ok: true,
      principal: {
        kind: "agent",
        actorUserId: "u1",
        ownerUserId: "u1",
        credentialId: "oscar",
        projectId: "p1",
        sessionId: "sess-1",
        deviceId: "dev-1",
        scopes: ["project:read", "task:read", "task:write"],
        tokenId: "tok1",
        requestId: "r3",
      },
    });
    delegateWorkerIdentityMock.mockResolvedValueOnce({
      ok: true,
      status: 201,
      data: {
        identity: { id: "worker-1", name: "ds-1" },
        device: { id: "dev-1", name: "ds-1 (delegated)" },
      },
    });

    const res = await POST(
      new NextRequest("http://localhost/api/projects/p1/agent-identities/delegate", {
        method: "POST",
        body: JSON.stringify({
          name: "ds-1",
          installSecretHash: "a".repeat(64),
          scopes: ["task:read"],
        }),
      }),
      { params: Promise.resolve({ projectId: "p1" }) }
    );

    expect(res.status).toBe(201);
    expect(delegateWorkerIdentityMock).toHaveBeenCalledWith({
      ownerUserId: "u1",
      projectId: "p1",
      orchestratorCredentialId: "oscar",
      orchestratorScopes: ["project:read", "task:read", "task:write"],
      orchestratorCanMoveTasksToDone: false,
      body: {
        name: "ds-1",
        installSecretHash: "a".repeat(64),
        scopes: ["task:read"],
      },
    });
  });
});
