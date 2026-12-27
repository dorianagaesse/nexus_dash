import crypto from "node:crypto";
import pg from "pg";
import { describe, expect, test } from "vitest";

import { agentIdentityState } from "@/lib/agent-device-state";
import { requireApiPrincipal } from "@/lib/auth/api-guard";
import { prisma } from "@/lib/prisma";
import {
  delegateWorkerIdentity,
  exchangeRuntimeAccess,
  manageAgentIdentities,
} from "@/lib/services/agent-runtime-service";

const sha256Hex = (value: string) =>
  crypto.createHash("sha256").update(value).digest("hex");

const adminUrl = process.env.RLS_TEST_ADMIN_DATABASE_URL;
const runtimeUrl = process.env.RLS_TEST_RUNTIME_DATABASE_URL;

describe("ND-1224 real application delegation cascade under NOBYPASSRLS runtime role", () => {
  test("enforces parent disablement, expiry, and revocation on existing bearers, renew, and start", async () => {
    expect(adminUrl, "RLS_TEST_ADMIN_DATABASE_URL must be set").toBeTruthy();
    expect(runtimeUrl, "RLS_TEST_RUNTIME_DATABASE_URL must be set").toBeTruthy();
    expect(process.env.NEXUSDASH_TEST_RLS_CONTEXT).toBe("enabled");

    // 1. Prove the application Prisma singleton itself is connected as a NOBYPASSRLS role.
    const roleRows = await prisma.$queryRaw<
      Array<{ current_user: string; rolbypassrls: boolean }>
    >`
      SELECT current_user, rolbypassrls
      FROM pg_roles
      WHERE rolname = current_user
    `;
    expect(roleRows).toHaveLength(1);
    expect(roleRows[0].rolbypassrls).toBe(false);
    expect(roleRows[0].current_user).toBe("nexusdash_rls_test");

    const suffix = crypto.randomUUID().replaceAll("-", "");
    const ownerId = `rls_del_owner_${suffix}`;
    const projectId = `rls_del_project_${suffix}`;
    const admin = new pg.Client({ connectionString: adminUrl });
    await admin.connect();

    const makeBearerRequest = (token: string) =>
      new Request(`http://127.0.0.1:3000/api/projects/${projectId}/tasks`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });

    try {
      await admin.query(
        `INSERT INTO "User" ("id", "email", "createdAt", "updatedAt")
         VALUES ($1, $2, NOW(), NOW())`,
        [ownerId, `${ownerId}@example.test`]
      );
      await admin.query(
        `INSERT INTO "Project" ("id", "ownerId", "name", "createdAt", "updatedAt")
         VALUES ($1, $2, 'ND1224 NOBYPASSRLS Cascade', NOW(), NOW())`,
        [projectId, ownerId]
      );

      const oscarScopes = ["project:read", "task:read", "task:write"] as const;
      const created = await manageAgentIdentities({
        actorUserId: ownerId,
        projectId,
        command: {
          operation: "create",
          name: "Oscar Orchestrator",
          scopes: [...oscarScopes],
          canMoveTasksToDone: false,
          canDelegateIdentities: true,
        },
      });
      expect(created.ok).toBe(true);
      if (!created.ok || !("identityId" in created.data)) {
        throw new Error("Expected orchestrator identityId");
      }
      const oscarId = created.data.identityId as string;

      const authorized = await manageAgentIdentities({
        actorUserId: ownerId,
        projectId,
        command: {
          operation: "authorize-device",
          identityId: oscarId,
          name: "Orchestrator Laptop",
          scopes: [...oscarScopes],
          canMoveTasksToDone: false,
        },
      });
      expect(authorized.ok).toBe(true);
      if (!authorized.ok || !("pairingCode" in authorized.data)) {
        throw new Error("Expected pairingCode");
      }

      const paired = await exchangeRuntimeAccess({
        operation: "pair",
        projectId,
        identityId: oscarId,
        proof: authorized.data.pairingCode,
      });
      expect(paired.ok).toBe(true);
      if (!paired.ok || !("runtimeCredential" in paired.data)) {
        throw new Error("Expected runtimeCredential");
      }

      const oscarStarted = await exchangeRuntimeAccess({
        operation: "start",
        projectId,
        identityId: oscarId,
        proof: paired.data.runtimeCredential,
        client: "Codex Orchestrator",
      });
      expect(oscarStarted.ok).toBe(true);
      if (!oscarStarted.ok || !("accessToken" in oscarStarted.data)) {
        throw new Error("Expected orchestrator accessToken");
      }

      const oscarAuth = await requireApiPrincipal(
        makeBearerRequest(oscarStarted.data.accessToken as string)
      );
      expect(oscarAuth.ok).toBe(true);

      const workerProof = crypto.randomBytes(32).toString("base64url");
      const delegated = await delegateWorkerIdentity({
        ownerUserId: ownerId,
        projectId,
        orchestratorCredentialId: oscarId,
        orchestratorScopes: [...oscarScopes],
        orchestratorCanMoveTasksToDone: false,
        body: {
          name: "worker-rls-1",
          installSecretHash: sha256Hex(workerProof),
          scopes: ["project:read", "task:read"],
          ttlSeconds: 3600,
        },
      });
      expect(delegated.ok).toBe(true);
      if (!delegated.ok) {
        throw new Error(`Delegation failed: ${delegated.error}`);
      }
      const workerId = delegated.data.identity.id;

      const startWorkerSession = async () => {
        const started = await exchangeRuntimeAccess({
          operation: "start",
          projectId,
          identityId: workerId,
          proof: workerProof,
          client: "nd CLI (worker)",
        });
        expect(started.ok).toBe(true);
        if (!started.ok || !("accessToken" in started.data)) {
          throw new Error("Expected worker session");
        }
        const bearer = started.data.accessToken as string;
        const sessionId = started.data.sessionId as string;

        const principal = await requireApiPrincipal(makeBearerRequest(bearer));
        expect(principal.ok).toBe(true);
        const renewed = await exchangeRuntimeAccess({
          operation: "renew",
          projectId,
          identityId: workerId,
          proof: workerProof,
          sessionId,
        });
        expect(renewed.ok).toBe(true);
        return { bearer, sessionId };
      };

      const assertWorkerDeniedEverywhere = async (
        bearer: string,
        sessionId: string
      ) => {
        const existingBearerResult = await requireApiPrincipal(
          makeBearerRequest(bearer)
        );
        expect(existingBearerResult.ok).toBe(false);
        if (!existingBearerResult.ok) {
          expect(existingBearerResult.response.status).toBe(401);
        }

        const renewResult = await exchangeRuntimeAccess({
          operation: "renew",
          projectId,
          identityId: workerId,
          proof: workerProof,
          sessionId,
        });
        expect(renewResult.ok).toBe(false);
        expect(renewResult.status).toBe(401);

        const startResult = await exchangeRuntimeAccess({
          operation: "start",
          projectId,
          identityId: workerId,
          proof: workerProof,
          client: "nd CLI (worker)",
        });
        expect(startResult.ok).toBe(false);
        expect(startResult.status).toBe(401);
      };

      const readListedWorkerState = async () => {
        const listed = await manageAgentIdentities({
          actorUserId: ownerId,
          projectId,
        });
        expect(listed.ok).toBe(true);
        if (!listed.ok || !("identities" in listed.data)) {
          throw new Error("Expected identities list");
        }
        const raw = (listed.data.identities as Array<{
          id: string;
          revokedAt: Date | null;
          expiresAt: Date | null;
          delegatedByCredentialId: string | null;
          delegatedBy: {
            revokedAt: Date | null;
            expiresAt: Date | null;
            canDelegateIdentities: boolean;
          } | null;
        }>).find((item) => item.id === workerId);
        if (!raw) throw new Error("Expected worker in list");
        return agentIdentityState({
          revokedAt: raw.revokedAt?.toISOString() ?? null,
          expiresAt: raw.expiresAt?.toISOString() ?? null,
          delegatedByCredentialId: raw.delegatedByCredentialId,
          delegatedBy: raw.delegatedBy
            ? {
                revokedAt: raw.delegatedBy.revokedAt?.toISOString() ?? null,
                expiresAt: raw.delegatedBy.expiresAt?.toISOString() ?? null,
                canDelegateIdentities: raw.delegatedBy.canDelegateIdentities,
              }
            : null,
        });
      };

      // Case A: Parent delegation disablement cascades immediately to existing bearer, renew, start, and UI state.
      const sessionA = await startWorkerSession();
      expect(await readListedWorkerState()).toBe("Active");

      const disabled = await manageAgentIdentities({
        actorUserId: ownerId,
        projectId,
        command: {
          operation: "update",
          identityId: oscarId,
          name: "Oscar Orchestrator",
          scopes: [...oscarScopes],
          canMoveTasksToDone: false,
          canDelegateIdentities: false,
        },
      });
      expect(disabled.ok).toBe(true);
      await assertWorkerDeniedEverywhere(sessionA.bearer, sessionA.sessionId);
      expect(await readListedWorkerState()).toBe("Inactive");

      // Re-enable parent delegation and open a fresh session for Case B.
      const reenabled = await manageAgentIdentities({
        actorUserId: ownerId,
        projectId,
        command: {
          operation: "update",
          identityId: oscarId,
          name: "Oscar Orchestrator",
          scopes: [...oscarScopes],
          canMoveTasksToDone: false,
          canDelegateIdentities: true,
        },
      });
      expect(reenabled.ok).toBe(true);
      const sessionB = await startWorkerSession();
      expect(await readListedWorkerState()).toBe("Active");

      // Case B: Parent expiry cascades immediately to existing bearer, renew, start, and UI state.
      await admin.query(
        `UPDATE "ApiCredential" SET "expiresAt" = NOW() - INTERVAL '1 minute' WHERE id = $1`,
        [oscarId]
      );
      await assertWorkerDeniedEverywhere(sessionB.bearer, sessionB.sessionId);
      expect(await readListedWorkerState()).toBe("Expired");

      // Clear parent expiry and open a fresh session for Case C.
      await admin.query(
        `UPDATE "ApiCredential" SET "expiresAt" = NULL WHERE id = $1`,
        [oscarId]
      );
      const sessionC = await startWorkerSession();
      expect(await readListedWorkerState()).toBe("Active");

      // Case C: Parent deactivation/revocation cascades immediately to existing bearer, renew, start, and UI state.
      const deactivated = await manageAgentIdentities({
        actorUserId: ownerId,
        projectId,
        command: {
          operation: "deactivate",
          identityId: oscarId,
        },
      });
      expect(deactivated.ok).toBe(true);
      await assertWorkerDeniedEverywhere(sessionC.bearer, sessionC.sessionId);
      expect(await readListedWorkerState()).toBe("Inactive");
    } finally {
      await admin.query(`DELETE FROM "Project" WHERE id = $1`, [projectId]);
      await admin.query(`DELETE FROM "User" WHERE id = $1`, [ownerId]);
      await admin.end();
      await prisma.$disconnect();
    }
  });
});
