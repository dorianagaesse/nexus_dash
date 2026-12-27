import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { prisma } from "@/lib/prisma";
import {
  delegateWorkerIdentity,
  exchangeRuntimeAccess,
  manageAgentIdentities,
  validateRuntimeRequest,
} from "@/lib/services/agent-runtime-service";

const describeIfDb = process.env.DATABASE_URL ? describe : describe.skip;

const sha256Hex = (value: string) =>
  crypto.createHash("sha256").update(value).digest("hex");

describeIfDb("orchestrator worker identity delegation (ND-1224)", () => {
  const runId = crypto.randomUUID().slice(0, 8);
  let ownerId = "";
  let projectId = "";

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        email: `nd1224-owner-${runId}@example.com`,
        name: "ND1224 Owner",
        passwordHash: "hash",
      },
    });
    ownerId = owner.id;
    const project = await prisma.project.create({
      data: { ownerId, name: `ND1224 Project ${runId}` },
    });
    projectId = project.id;
  });

  afterAll(async () => {
    if (projectId) {
      await prisma.project.deleteMany({ where: { id: projectId } });
    }
    if (ownerId) {
      await prisma.user.deleteMany({ where: { id: ownerId } });
    }
  });

  test("mints scope-capped short-lived workers, blocks escalations, and cascades parent revocation", async () => {
    // 1. Create a standard non-delegating identity and verify delegation is denied.
    const regularCreated = await manageAgentIdentities({
      actorUserId: ownerId,
      projectId,
      command: {
        operation: "create",
        name: "Regular Agent",
        scopes: ["project:read", "task:read"],
        canMoveTasksToDone: false,
      },
    });
    expect(regularCreated.ok).toBe(true);
    if (!regularCreated.ok) return;
    const regularId = (regularCreated.data as { identityId: string }).identityId;

    const secret0 = crypto.randomBytes(32).toString("base64url");
    const deniedNonOrchestrator = await delegateWorkerIdentity({
      ownerUserId: ownerId,
      projectId,
      orchestratorCredentialId: regularId,
      orchestratorScopes: ["project:read", "task:read"],
      body: { name: "Blocked worker", installSecretHash: sha256Hex(secret0) },
    });
    expect(deniedNonOrchestrator).toEqual({
      ok: false,
      status: 403,
      error: "delegation-not-allowed",
    });

    // 2. Create an owner-enabled orchestrator identity (Oscar).
    const oscarCreated = await manageAgentIdentities({
      actorUserId: ownerId,
      projectId,
      command: {
        operation: "create",
        name: "Oscar Orchestrator",
        scopes: ["project:read", "task:read", "task:write"],
        canMoveTasksToDone: false,
        canDelegateIdentities: true,
      },
    });
    expect(oscarCreated.ok).toBe(true);
    if (!oscarCreated.ok) return;
    const oscarId = (oscarCreated.data as { identityId: string }).identityId;

    // 3. Reject scope escalation, Done escalation, excessive TTL, and bad hash.
    const workerSecret = crypto.randomBytes(32).toString("base64url");
    const workerHash = sha256Hex(workerSecret);

    expect(
      await delegateWorkerIdentity({
        ownerUserId: ownerId,
        projectId,
        orchestratorCredentialId: oscarId,
        orchestratorScopes: ["project:read", "task:read", "task:write"],
        orchestratorCanMoveTasksToDone: false,
        body: {
          name: "Scope Escalator",
          installSecretHash: workerHash,
          scopes: ["task:read", "task:delete"],
        },
      })
    ).toEqual({ ok: false, status: 403, error: "delegation-scope-exceeded" });

    expect(
      await delegateWorkerIdentity({
        ownerUserId: ownerId,
        projectId,
        orchestratorCredentialId: oscarId,
        orchestratorScopes: ["project:read", "task:read", "task:write"],
        orchestratorCanMoveTasksToDone: false,
        body: {
          name: "Done Escalator",
          installSecretHash: workerHash,
          scopes: ["task:read", "task:write"],
          canMoveTasksToDone: true,
        },
      })
    ).toEqual({ ok: false, status: 403, error: "delegation-done-exceeded" });

    expect(
      await delegateWorkerIdentity({
        ownerUserId: ownerId,
        projectId,
        orchestratorCredentialId: oscarId,
        orchestratorScopes: ["project:read", "task:read", "task:write"],
        body: {
          name: "Too Long",
          installSecretHash: workerHash,
          ttlSeconds: 86_401,
        },
      })
    ).toEqual({ ok: false, status: 400, error: "invalid-ttl" });

    // 4. Successfully delegate a short-lived worker identity with zero plaintext secret in DB.
    const delegated = await delegateWorkerIdentity({
      ownerUserId: ownerId,
      projectId,
      orchestratorCredentialId: oscarId,
      orchestratorScopes: ["project:read", "task:read", "task:write"],
      orchestratorCanMoveTasksToDone: false,
      body: {
        name: "worker-ds-1",
        installSecretHash: workerHash,
        scopes: ["project:read", "task:read", "task:write"],
        descriptiveLabels: ["deepseek"],
        ttlSeconds: 3600,
      },
    });
    expect(delegated.ok).toBe(true);
    expect(delegated.status).toBe(201);
    if (!delegated.ok) return;
    const workerId = delegated.data.identity.id;
    const workerDeviceId = delegated.data.device.id;
    expect(delegated.data.identity.delegatedByCredentialId).toBe(oscarId);
    expect(delegated.data.identity.canDelegateIdentities).toBe(false);

    // Owner list surfaces delegation lineage cleanly.
    const listed = await manageAgentIdentities({ actorUserId: ownerId, projectId });
    expect(listed.ok).toBe(true);
    if (listed.ok && "identities" in listed.data) {
      const workerRow = listed.data.identities.find((i) => i.id === workerId);
      expect(workerRow?.delegatedByCredentialId).toBe(oscarId);
      expect(workerRow?.delegatedByName).toBe("Oscar Orchestrator");
      expect(workerRow?.canDelegateIdentities).toBe(false);
    }

    // 5. Delegated worker CANNOT re-delegate (depth > 1 rejected).
    const grandChildSecret = crypto.randomBytes(32).toString("base64url");
    expect(
      await delegateWorkerIdentity({
        ownerUserId: ownerId,
        projectId,
        orchestratorCredentialId: workerId,
        orchestratorScopes: ["project:read", "task:read"],
        body: {
          name: "Grandchild",
          installSecretHash: sha256Hex(grandChildSecret),
        },
      })
    ).toEqual({ ok: false, status: 403, error: "delegation-depth-exceeded" });

    // 6. Worker starts a runtime session using its local proof and passes live request validation.
    const started = await exchangeRuntimeAccess({
      operation: "start",
      projectId,
      identityId: workerId,
      proof: workerSecret,
      client: "nd CLI (ds-1)",
    });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    const sessionId = (started.data as { sessionId: string }).sessionId;

    const validBefore = await validateRuntimeRequest({
      credentialId: workerId,
      projectId,
      ownerUserId: ownerId,
      sessionId,
      deviceId: workerDeviceId,
      scopes: ["project:read", "task:read", "task:write"],
    });
    expect(validBefore.ok).toBe(true);
    if (validBefore.ok) {
      expect(validBefore.data.scopes).toEqual([
        "project:read",
        "task:read",
        "task:write",
      ]);
    }

    // 7. Narrowing parent orchestrator's scopes immediately narrows the worker's live scopes!
    await manageAgentIdentities({
      actorUserId: ownerId,
      projectId,
      command: {
        operation: "update",
        identityId: oscarId,
        name: "Oscar Orchestrator",
        scopes: ["project:read", "task:read"],
        canMoveTasksToDone: false,
        canDelegateIdentities: true,
      },
    });
    const narrowed = await validateRuntimeRequest({
      credentialId: workerId,
      projectId,
      ownerUserId: ownerId,
      sessionId,
      deviceId: workerDeviceId,
      scopes: ["project:read", "task:read", "task:write"],
    });
    expect(narrowed.ok).toBe(true);
    if (narrowed.ok) {
      expect(narrowed.data.scopes).toEqual(["project:read", "task:read"]);
    }

    // 8. Deactivating the parent orchestrator immediately invalidates the worker (cascade fail-closed)!
    await manageAgentIdentities({
      actorUserId: ownerId,
      projectId,
      command: { operation: "deactivate", identityId: oscarId },
    });
    expect(
      await validateRuntimeRequest({
        credentialId: workerId,
        projectId,
        ownerUserId: ownerId,
        sessionId,
        deviceId: workerDeviceId,
        scopes: ["project:read", "task:read"],
      })
    ).toEqual({ ok: false, status: 401, error: "runtime-access-denied" });

    expect(
      await exchangeRuntimeAccess({
        operation: "start",
        projectId,
        identityId: workerId,
        proof: workerSecret,
        client: "nd CLI (ds-1)",
      })
    ).toEqual({ ok: false, status: 401, error: "runtime-access-denied" });
  });
});
