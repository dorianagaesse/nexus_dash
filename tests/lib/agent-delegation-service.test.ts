import crypto from "node:crypto";
import { beforeEach, describe, expect, test, vi } from "vitest";

const { prismaMock, txMock, withActorRlsContextMock, issueTokenMock } =
  vi.hoisted(() => {
    const tx = {
      $queryRaw: vi.fn(),
      apiCredential: {
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      agentRuntimeDevice: {
        create: vi.fn(),
        findUnique: vi.fn(),
      },
      agentRuntimeCredential: {
        create: vi.fn(),
        findFirst: vi.fn(),
      },
      agentRuntimeSession: {
        create: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      authAuditEvent: {
        create: vi.fn(),
      },
    };
    return {
      prismaMock: { $queryRaw: vi.fn() },
      txMock: tx,
      withActorRlsContextMock: vi.fn(
        async (_actorId: string, fn: (db: typeof tx) => unknown) => fn(tx)
      ),
      issueTokenMock: vi.fn(() => ({
        accessToken: "jwt-worker-1",
        tokenId: "tok-1",
        expiresInSeconds: 300,
      })),
    };
  });

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/services/rls-context", () => ({
  withActorRlsContext: withActorRlsContextMock,
}));
vi.mock("@/lib/auth/agent-token-service", () => ({
  issueAgentAccessToken: issueTokenMock,
}));

import {
  delegateWorkerIdentity,
  exchangeRuntimeAccess,
  validateRuntimeRequest,
} from "@/lib/services/agent-runtime-service";

const sha256Hex = (value: string) =>
  crypto.createHash("sha256").update(value).digest("hex");

describe("orchestrator worker identity delegation (ND-1224)", () => {
  const validHash = sha256Hex("a".repeat(43));

  beforeEach(() => {
    vi.clearAllMocks();
    txMock.$queryRaw.mockResolvedValue([{ id: "proj-1" }]);
  });

  function mockOrchestrator(overrides: Record<string, unknown> = {}) {
    txMock.apiCredential.findFirst.mockResolvedValueOnce({
      id: "oscar",
      label: "Oscar",
      projectId: "proj-1",
      identityMode: true,
      revokedAt: null,
      expiresAt: null,
      canMoveTasksToDone: true,
      canDelegateIdentities: true,
      delegatedByCredentialId: null,
      scopeGrants: [
        { scope: "project_read" },
        { scope: "task_read" },
        { scope: "task_write" },
      ],
      project: { ownerId: "owner-1", name: "NexusDash" },
      ...overrides,
    });
  }

  test("requires explicit strict-subset scopes, runtime identity mode, and fail-closed Done check", async () => {
    // Omitted scopes rejected before DB access.
    expect(
      await delegateWorkerIdentity({
        ownerUserId: "owner-1",
        projectId: "proj-1",
        orchestratorCredentialId: "oscar",
        orchestratorScopes: ["project:read", "task:read", "task:write"],
        orchestratorCanMoveTasksToDone: true,
        body: { name: "worker-1", installSecretHash: validHash },
      })
    ).toEqual({ ok: false, status: 400, error: "invalid-scopes" });
    expect(withActorRlsContextMock).not.toHaveBeenCalled();

    // Invalid TTL (> 24h) rejected.
    expect(
      await delegateWorkerIdentity({
        ownerUserId: "owner-1",
        projectId: "proj-1",
        orchestratorCredentialId: "oscar",
        orchestratorScopes: ["project:read", "task:read", "task:write"],
        orchestratorCanMoveTasksToDone: true,
        body: {
          name: "worker-1",
          installSecretHash: validHash,
          scopes: ["task:read"],
          ttlSeconds: 86_401,
        },
      })
    ).toEqual({ ok: false, status: 400, error: "invalid-ttl" });

    // Legacy non-identityMode credential cannot delegate even if flag were true.
    mockOrchestrator({ identityMode: false });
    expect(
      await delegateWorkerIdentity({
        ownerUserId: "owner-1",
        projectId: "proj-1",
        orchestratorCredentialId: "oscar",
        orchestratorScopes: ["project:read", "task:read", "task:write"],
        orchestratorCanMoveTasksToDone: true,
        body: {
          name: "worker-1",
          installSecretHash: validHash,
          scopes: ["task:read"],
        },
      })
    ).toEqual({ ok: false, status: 403, error: "delegation-not-allowed" });

    // Delegated worker attempting re-delegation (depth > 1) rejected.
    mockOrchestrator({ delegatedByCredentialId: "parent-1" });
    expect(
      await delegateWorkerIdentity({
        ownerUserId: "owner-1",
        projectId: "proj-1",
        orchestratorCredentialId: "worker-1",
        orchestratorScopes: ["project:read", "task:read", "task:write"],
        orchestratorCanMoveTasksToDone: true,
        body: {
          name: "grandchild",
          installSecretHash: validHash,
          scopes: ["task:read"],
        },
      })
    ).toEqual({ ok: false, status: 403, error: "delegation-depth-exceeded" });

    // Equal scope set rejected (must be strict subset).
    mockOrchestrator();
    expect(
      await delegateWorkerIdentity({
        ownerUserId: "owner-1",
        projectId: "proj-1",
        orchestratorCredentialId: "oscar",
        orchestratorScopes: ["project:read", "task:read", "task:write"],
        orchestratorCanMoveTasksToDone: true,
        body: {
          name: "equal-worker",
          installSecretHash: validHash,
          scopes: ["project:read", "task:read", "task:write"],
        },
      })
    ).toEqual({ ok: false, status: 403, error: "delegation-scope-exceeded" });

    // Missing live Done decision fails CLOSED even if orchestrator DB row allows Done.
    mockOrchestrator({ canMoveTasksToDone: true });
    expect(
      await delegateWorkerIdentity({
        ownerUserId: "owner-1",
        projectId: "proj-1",
        orchestratorCredentialId: "oscar",
        orchestratorScopes: ["project:read", "task:read", "task:write"],
        orchestratorCanMoveTasksToDone: undefined,
        body: {
          name: "done-worker",
          installSecretHash: validHash,
          scopes: ["task:read", "task:write"],
          canMoveTasksToDone: true,
        },
      })
    ).toEqual({ ok: false, status: 403, error: "delegation-done-exceeded" });
  });

  test("mints strictly narrower worker identity with SHA-256 proof hash and audit log", async () => {
    mockOrchestrator();
    txMock.apiCredential.create.mockResolvedValueOnce({ id: "worker-1" });
    txMock.agentRuntimeDevice.create.mockResolvedValueOnce({ id: "dev-worker-1" });
    txMock.agentRuntimeCredential.create.mockResolvedValueOnce({ id: "cred-1" });
    txMock.authAuditEvent.create.mockResolvedValueOnce({ id: "audit-1" });

    const result = await delegateWorkerIdentity({
      ownerUserId: "owner-1",
      projectId: "proj-1",
      orchestratorCredentialId: "oscar",
      orchestratorScopes: ["project:read", "task:read", "task:write"],
      orchestratorCanMoveTasksToDone: true,
      body: {
        name: "worker-ds-1",
        installSecretHash: validHash,
        scopes: ["project:read", "task:read"],
        descriptiveLabels: ["deepseek"],
        ttlSeconds: 3600,
      },
    });

    expect(result.ok).toBe(true);
    expect(result.status).toBe(201);
    if (result.ok) {
      expect(result.data.identity).toMatchObject({
        id: "worker-1",
        name: "worker-ds-1",
        delegatedByCredentialId: "oscar",
        delegatedByName: "Oscar",
        scopes: ["project:read", "task:read"],
        canDelegateIdentities: false,
        canMoveTasksToDone: false,
      });
    }
    expect(txMock.agentRuntimeCredential.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          deviceId: "dev-worker-1",
          tokenHash: validHash,
        }),
      })
    );
  });

  test("cascades parent revocation, expiry, delegation disable, and scope narrowing on worker requests and runtime exchange", async () => {
    const future = new Date(Date.now() + 3_600_000);
    const past = new Date(Date.now() - 60_000);

    const makeSession = (parentOverrides: Record<string, unknown> = {}) => ({
      id: "sess-1",
      deviceId: "dev-worker-1",
      client: "nd CLI (ds-1)",
      scopes: ["project_read", "task_read", "task_write"],
      canMoveTasksToDone: true,
      expiresAt: future,
      endedAt: null,
      device: {
        id: "dev-worker-1",
        name: "worker-ds-1 (delegated)",
        authorizedByUserId: "owner-1",
        authorizedAt: new Date(),
        revokedAt: null,
        expiresAt: future,
        scopes: ["project_read", "task_read", "task_write"],
        canMoveTasksToDone: true,
        credentials: [{ id: "cred-1" }],
        identity: {
          id: "worker-1",
          projectId: "proj-1",
          revokedAt: null,
          expiresAt: future,
          canMoveTasksToDone: true,
          delegatedByCredentialId: "oscar",
          scopeGrants: [
            { scope: "project_read" },
            { scope: "task_read" },
            { scope: "task_write" },
          ],
          delegatedBy: {
            id: "oscar",
            revokedAt: null,
            expiresAt: null,
            canDelegateIdentities: true,
            canMoveTasksToDone: true,
            scopeGrants: [
              { scope: "project_read" },
              { scope: "task_read" },
              { scope: "task_write" },
            ],
            ...parentOverrides,
          },
          project: { ownerId: "owner-1" },
        },
      },
    });

    // Narrowed parent scopes immediately narrow worker live scopes.
    txMock.agentRuntimeSession.findFirst.mockResolvedValueOnce(
      makeSession({ scopeGrants: [{ scope: "project_read" }], canMoveTasksToDone: false })
    );
    const narrowed = await validateRuntimeRequest({
      credentialId: "worker-1",
      projectId: "proj-1",
      ownerUserId: "owner-1",
      sessionId: "sess-1",
      deviceId: "dev-worker-1",
      scopes: ["project:read", "task:read"],
    });
    expect(narrowed.ok).toBe(true);
    if (narrowed.ok) {
      expect(narrowed.data.scopes).toEqual(["project:read"]);
      expect(narrowed.data.canMoveTasksToDone).toBe(false);
    }

    // Parent revoked -> already-issued bearer fails closed.
    txMock.agentRuntimeSession.findFirst.mockResolvedValueOnce(
      makeSession({ revokedAt: past })
    );
    expect(
      await validateRuntimeRequest({
        credentialId: "worker-1",
        projectId: "proj-1",
        ownerUserId: "owner-1",
        sessionId: "sess-1",
        deviceId: "dev-worker-1",
        scopes: ["project:read"],
      })
    ).toEqual({ ok: false, status: 401, error: "runtime-access-denied" });

    // Parent expired -> already-issued bearer fails closed.
    txMock.agentRuntimeSession.findFirst.mockResolvedValueOnce(
      makeSession({ expiresAt: past })
    );
    expect(
      await validateRuntimeRequest({
        credentialId: "worker-1",
        projectId: "proj-1",
        ownerUserId: "owner-1",
        sessionId: "sess-1",
        deviceId: "dev-worker-1",
        scopes: ["project:read"],
      })
    ).toEqual({ ok: false, status: 401, error: "runtime-access-denied" });

    // Parent delegation capability turned off -> runtime start fails closed.
    prismaMock.$queryRaw.mockResolvedValueOnce([
      { device_id: "dev-worker-1", owner_id: "owner-1" },
    ]);
    txMock.agentRuntimeDevice.findUnique.mockResolvedValueOnce(
      makeSession({ canDelegateIdentities: false }).device
    );
    expect(
      await exchangeRuntimeAccess({
        operation: "start",
        projectId: "proj-1",
        identityId: "worker-1",
        proof: "a".repeat(43),
        client: "nd CLI (ds-1)",
      })
    ).toEqual({ ok: false, status: 401, error: "runtime-access-denied" });
  });
});
