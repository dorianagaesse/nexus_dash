import crypto from "node:crypto";
import { ApiCredentialScope, type Prisma } from "@prisma/client";
import { parseAgentScopes, type AgentScope } from "@/lib/agent-access";
import { issueAgentAccessToken } from "@/lib/auth/agent-token-service";
import { parseAgentCredentialDescriptiveLabels } from "@/lib/agent-credential-labels";
import { prisma } from "@/lib/prisma";
import { requireProjectRole } from "@/lib/services/project-access-service";
import { withActorRlsContext } from "@/lib/services/rls-context";

type Db = Prisma.TransactionClient;
type Failure = { ok: false; status: number; error: string };
const fail = (status = 401, error = "runtime-access-denied"): Failure => ({
  ok: false,
  status,
  error,
});
const success = <T>(data: T, status = 200) => ({
  ok: true as const,
  status,
  data,
});
const hash = (value: string) =>
  crypto.createHash("sha256").update(value).digest("hex");
const secret = () => crypto.randomBytes(32).toString("base64url");
const text = (v: unknown, max = 80) =>
  typeof v === "string" && v.trim().length <= max ? v.trim() : "";
const toDb = (scopes: AgentScope[]) =>
  scopes.map((s) => s.replace(":", "_") as ApiCredentialScope);
const fromDb = (scopes: ApiCredentialScope[]) =>
  parseAgentScopes(scopes.map((s) => s.replace("_", ":")));
// Shared databases may contain grants from a newer deployment. Filter before
// Prisma deserializes unknown enum values, as legacy credential reads do.
const supportedScopeGrants = {
  where: { scope: { in: Object.values(ApiCredentialScope) } },
  select: { scope: true },
};
const scopesFrom = (v: unknown) =>
  Array.isArray(v) && v.length > 0 && parseAgentScopes(v).length === v.length
    ? toDb(parseAgentScopes(v))
    : null;
const alive = (v: { revokedAt: Date | null; expiresAt: Date | null }) =>
  !v.revokedAt && (!v.expiresAt || v.expiresAt.getTime() > Date.now());
const INSTALL_SECRET_HASH_PATTERN = /^[a-f0-9]{64}$/;
const MIN_DELEGATION_TTL_SECONDS = 300;
const DEFAULT_DELEGATION_TTL_SECONDS = 8 * 3600;
const MAX_DELEGATION_TTL_SECONDS = 24 * 3600;

type DelegationParentRecord = {
  id: string;
  revokedAt: Date | null;
  expiresAt: Date | null;
  canDelegateIdentities: boolean;
  canMoveTasksToDone: boolean;
  scopeGrants: Array<{ scope: ApiCredentialScope }>;
};

const delegationParentInclude = {
  select: {
    id: true,
    revokedAt: true,
    expiresAt: true,
    canDelegateIdentities: true,
    canMoveTasksToDone: true,
    scopeGrants: supportedScopeGrants,
  },
};

function isDelegationChainAlive(identity: {
  revokedAt: Date | null;
  expiresAt: Date | null;
  delegatedByCredentialId: string | null;
  delegatedBy: DelegationParentRecord | null;
}): boolean {
  if (!alive(identity)) return false;
  if (!identity.delegatedByCredentialId) return true;
  return Boolean(
    identity.delegatedBy &&
      alive(identity.delegatedBy) &&
      identity.delegatedBy.canDelegateIdentities
  );
}

// Serialize runtime grant/session creation with project ownership transfers.
// The transfer updates this same row before retiring the old authorizations.
async function lockRuntimeOwner(db: Db, projectId: string, ownerId: string) {
  const rows = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM "Project" WHERE id = ${projectId} AND "ownerId" = ${ownerId}
    FOR SHARE
  `;
  return rows.length === 1;
}

async function audit(
  db: Db,
  input: { projectId: string; identityId: string; actorUserId: string },
  operation: string,
  details: Prisma.InputJsonObject = {},
  agent = false
) {
  await db.authAuditEvent.create({
    data: {
      projectId: input.projectId,
      credentialId: input.identityId,
      actorUserId: input.actorUserId,
      actorKind: agent ? "agent" : "human",
      action: agent ? "token_exchanged" : "credential_capabilities_updated",
      metadata: { operation, ...details },
    },
  });
}

// ApiCredential remains the stable actor anchor so assignments, mentions and
// snapshots keep their IDs. identityMode anchors never contain a usable API key.
export async function manageAgentIdentities(input: {
  actorUserId: string;
  projectId: string;
  command?: Record<string, unknown>;
}) {
  if (!input.actorUserId.trim()) return fail();
  return withActorRlsContext(
    input.actorUserId,
    async (db) => {
      const access = await requireProjectRole({
        ...input,
        minimumRole: "owner",
        db,
      });
      if (!access.ok) return access;
      const c = input.command;
      if (!c) {
        const records = await db.apiCredential.findMany({
          where: { projectId: input.projectId },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            label: true,
            descriptiveLabels: true,
            avatarSeed: true,
            identityMode: true,
            revokedAt: true,
            expiresAt: true,
            canMoveTasksToDone: true,
            canDelegateIdentities: true,
            delegatedByCredentialId: true,
            delegatedBy: {
              select: {
                id: true,
                label: true,
                revokedAt: true,
                expiresAt: true,
                canDelegateIdentities: true,
              },
            },
            scopeGrants: supportedScopeGrants,
            runtimeDevices: {
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                name: true,
                scopes: true,
                canMoveTasksToDone: true,
                authorizedAt: true,
                pairingExpiresAt: true,
                expiresAt: true,
                revokedAt: true,
                createdAt: true,
                sessions: {
                  orderBy: { createdAt: "desc" },
                  where: {
                    OR: [
                      { endedAt: null, expiresAt: { gt: new Date() } },
                      {
                        createdAt: {
                          gte: new Date(Date.now() - 7 * 86400_000),
                        },
                      },
                    ],
                  },
                  select: {
                    id: true,
                    client: true,
                    createdAt: true,
                    expiresAt: true,
                    endedAt: true,
                    lastActiveAt: true,
                  },
                },
              },
            },
            auditEvents: {
              orderBy: { createdAt: "desc" },
              take: 15,
              select: {
                id: true,
                action: true,
                metadata: true,
                createdAt: true,
              },
            },
          },
        });
        return success({
          identities: records.map((r) => ({
            ...r,
            name: r.label,
            delegatedByName: r.delegatedBy?.label ?? null,
            scopes: fromDb(r.scopeGrants.map((g) => g.scope)),
            devices: r.runtimeDevices.map((d) => ({
              ...d,
              scopes: fromDb(d.scopes),
            })),
          })),
        });
      }
      const op = text(c.operation);
      const identityId = text(c.identityId, 128);
      const name = text(c.name);
      const scopes = scopesFrom(c.scopes);
      const descriptiveLabels = parseAgentCredentialDescriptiveLabels(c.descriptiveLabels === undefined ? [] : c.descriptiveLabels);
      if (op === "create") {
        const canDelegateIdentities =
          c.canDelegateIdentities === undefined
            ? false
            : typeof c.canDelegateIdentities === "boolean"
              ? c.canDelegateIdentities
              : null;
        if (
          !name ||
          !scopes ||
          !descriptiveLabels ||
          typeof c.canMoveTasksToDone !== "boolean" ||
          canDelegateIdentities === null
        )
          return fail(400, "invalid-identity");
        const identity = await db.apiCredential.create({
          data: {
            projectId: input.projectId,
            createdByUserId: input.actorUserId,
            identityMode: true,
            label: name,
            descriptiveLabels,
            avatarSeed: text(c.avatarSeed, 64) || null,
            publicId: `identity_${crypto.randomUUID()}`,
            secretHash: "disabled:runtime-only",
            canMoveTasksToDone: c.canMoveTasksToDone,
            canDelegateIdentities,
            scopeGrants: { create: scopes.map((scope) => ({ scope })) },
          },
          select: { id: true },
        });
        await audit(
          db,
          { ...input, identityId: identity.id },
          "identity_created"
        );
        return success({ identityId: identity.id }, 201);
      }
      const identity = await db.apiCredential.findFirst({
        where: { id: identityId, projectId: input.projectId },
        include: { scopeGrants: supportedScopeGrants },
      });
      if (!identity) return fail(404, "identity-not-found");
      const context = { ...input, identityId };
      if (op === "update") {
        const canDelegateIdentities =
          c.canDelegateIdentities === undefined
            ? identity.canDelegateIdentities
            : typeof c.canDelegateIdentities === "boolean"
              ? c.canDelegateIdentities
              : null;
        if (
          !name ||
          !scopes ||
          !descriptiveLabels ||
          typeof c.canMoveTasksToDone !== "boolean" ||
          canDelegateIdentities === null ||
          (canDelegateIdentities &&
            (!identity.identityMode || identity.delegatedByCredentialId !== null))
        )
          return fail(400, "invalid-identity");
        await db.apiCredential.update({
          where: { id: identityId },
          data: {
            label: name,
            descriptiveLabels,
            avatarSeed: text(c.avatarSeed, 64) || null,
            canMoveTasksToDone: c.canMoveTasksToDone,
            canDelegateIdentities,
            scopeGrants: {
              deleteMany: {},
              create: scopes.map((scope) => ({ scope })),
            },
          },
        });
        await audit(db, context, "identity_updated", {
          scopes,
          canMoveTasksToDone: c.canMoveTasksToDone,
          canDelegateIdentities,
        });
      } else if (op === "deactivate") {
        // Keep responsibility and attribution references; deactivation makes the
        // actor inactive, never deletes or silently reassigns its work.
        const now = new Date();
        await db.apiCredential.update({
          where: { id: identityId },
          data: { revokedAt: now, revokedByUserId: input.actorUserId },
        });
        await db.agentRuntimeSession.updateMany({
          where: {
            endedAt: null,
            OR: [
              { device: { identityId } },
              { device: { identity: { delegatedByCredentialId: identityId } } },
            ],
          },
          data: { endedAt: now },
        });
        await audit(db, context, "identity_deactivated");
      } else if (op === "authorize-device") {
        if (
          !alive(identity) ||
          !name ||
          !scopes ||
          typeof c.canMoveTasksToDone !== "boolean" ||
          scopes.some(
            (s) => !identity.scopeGrants.some((g) => g.scope === s)
          ) ||
          (c.canMoveTasksToDone && !identity.canMoveTasksToDone)
        )
          return fail(400, "invalid-device-grants");
        if (!(await lockRuntimeOwner(db, input.projectId, input.actorUserId)))
          return fail();
        const pairingCode = secret();
        const device = await db.agentRuntimeDevice.create({
          data: {
            identityId,
            authorizedByUserId: input.actorUserId,
            name,
            scopes,
            canMoveTasksToDone: c.canMoveTasksToDone,
            pairingHash: hash(pairingCode),
            pairingExpiresAt: new Date(Date.now() + 10 * 60_000),
            expiresAt: new Date(Date.now() + 90 * 86400_000),
          },
          select: { id: true },
        });
        await audit(db, context, "device_authorized", {
          deviceId: device.id,
          name,
          scopes,
        });
        return success({ deviceId: device.id, pairingCode }, 201);
      } else if (op === "revoke-device") {
        const deviceId = text(c.deviceId, 128);
        const changed = await db.agentRuntimeDevice.updateMany({
          where: { id: deviceId, identityId },
          data: { revokedAt: new Date(), pairingHash: null },
        });
        if (!changed.count) return fail(404, "device-not-found");
        await db.agentRuntimeCredential.updateMany({
          where: { deviceId },
          data: { revokedAt: new Date() },
        });
        await db.agentRuntimeSession.updateMany({
          where: { deviceId, endedAt: null },
          data: { endedAt: new Date() },
        });
        await audit(db, context, "device_revoked", { deviceId });
      } else if (op === "end-session") {
        const sessionId = text(c.sessionId, 128);
        const changed = await db.agentRuntimeSession.updateMany({
          where: { id: sessionId, device: { identityId } },
          data: { endedAt: new Date() },
        });
        if (!changed.count) return fail(404, "session-not-found");
        await audit(db, context, "session_ended", { sessionId });
      } else return fail(400, "invalid-operation");
      return success({ updated: true });
    },
    { forceTransaction: true }
  );
}

// The security-definer lookup accepts only a 256-bit proof hash and returns the
// minimum binding needed to establish an owner RLS transaction. No list access.
async function resolveRuntimeProof(proof: string, pairing: boolean) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(proof)) return null;
  const rows = await prisma.$queryRaw<
    Array<{ device_id: string; owner_id: string }>
  >`
    SELECT * FROM app.resolve_agent_runtime_proof(${hash(proof)}, ${pairing})
  `;
  return rows[0] ?? null;
}

export async function exchangeRuntimeAccess(input: Record<string, unknown>) {
  const operation = text(input.operation);
  const pairing = operation === "pair";
  if (!["pair", "start", "renew", "end"].includes(operation))
    return fail(400, "invalid-operation");
  const projectId = text(input.projectId, 128);
  if (!projectId || projectId !== input.projectId) return fail();
  const proof = text(input.proof, 128);
  const binding = await resolveRuntimeProof(proof, pairing);
  if (!binding) return fail();
  return withActorRlsContext(
    binding.owner_id,
    async (db) => {
      if (!(await lockRuntimeOwner(db, projectId, binding.owner_id))) return fail();
      const device = await db.agentRuntimeDevice.findUnique({
        where: { id: binding.device_id },
        include: {
          identity: {
            include: {
              scopeGrants: supportedScopeGrants,
              delegatedBy: delegationParentInclude,
              project: { select: { ownerId: true } },
            },
          },
        },
      });
      if (
        !device ||
        !alive(device) ||
        !isDelegationChainAlive(device.identity) ||
        device.identity.project.ownerId !== binding.owner_id ||
        device.authorizedByUserId !== binding.owner_id ||
        device.identity.id !== input.identityId ||
        device.identity.projectId !== input.projectId
      )
        return fail();
      const identity = device.identity;
      const context = {
        projectId: identity.projectId,
        identityId: identity.id,
        actorUserId: binding.owner_id,
      };
      if (pairing) {
        const consumed = await db.agentRuntimeDevice.updateMany({
          where: {
            id: device.id,
            pairingHash: hash(proof),
            pairingExpiresAt: { gt: new Date() },
            authorizedAt: null,
            revokedAt: null,
          },
          data: { pairingHash: null, authorizedAt: new Date() },
        });
        if (consumed.count !== 1) return fail();
        const runtimeCredential = secret();
        await db.agentRuntimeCredential.create({
          data: {
            deviceId: device.id,
            tokenHash: hash(runtimeCredential),
            expiresAt: device.expiresAt,
          },
        });
        await audit(
          db,
          context,
          "device_paired",
          { deviceId: device.id },
          true
        );
        return success({
          runtimeCredential,
          deviceId: device.id,
          identityId: identity.id,
          projectId: identity.projectId,
        });
      }
      const credential = await db.agentRuntimeCredential.findFirst({
        where: {
          deviceId: device.id,
          tokenHash: hash(proof),
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      });
      if (!credential || !device.authorizedAt) return fail();
      const parentScopes = identity.delegatedBy
        ? identity.delegatedBy.scopeGrants.map((g) => g.scope)
        : null;
      const currentScopes = device.scopes.filter(
        (s) =>
          identity.scopeGrants.some((g) => g.scope === s) &&
          (!parentScopes || parentScopes.includes(s))
      );
      const effectiveIdentityDone =
        identity.canMoveTasksToDone &&
        (!identity.delegatedBy || identity.delegatedBy.canMoveTasksToDone);
      let session;
      if (operation === "start") {
        if (!currentScopes.length) return fail(403, "runtime-permissions-empty");
        const client = text(input.client);
        if (!client || input.sessionId != null)
          return fail(400, "invalid-session-binding");
        const expiryCandidates = [
          Date.now() + 12 * 3600_000,
          device.expiresAt.getTime(),
          credential.expiresAt.getTime(),
          ...(identity.expiresAt ? [identity.expiresAt.getTime()] : []),
          ...(identity.delegatedBy?.expiresAt
            ? [identity.delegatedBy.expiresAt.getTime()]
            : []),
        ];
        session = await db.agentRuntimeSession.create({
          data: {
            deviceId: device.id,
            client,
            scopes: currentScopes,
            canMoveTasksToDone:
              effectiveIdentityDone && device.canMoveTasksToDone,
            expiresAt: new Date(Math.min(...expiryCandidates)),
          },
        });
      } else {
        session = await db.agentRuntimeSession.findFirst({
          where: {
            id: text(input.sessionId, 128),
            deviceId: device.id,
            endedAt: null,
            expiresAt: { gt: new Date() },
          },
        });
        if (!session) return fail();
      }
      if (operation === "end") {
        await db.agentRuntimeSession.update({
          where: { id: session.id },
          data: { endedAt: new Date() },
        });
        await audit(
          db,
          context,
          "session_ended",
          {
            sessionId: session.id,
            deviceId: device.id,
            client: session.client,
          },
          true
        );
        return success({ ended: true });
      }
      const scopes = fromDb(
        currentScopes.filter((s) => session.scopes.includes(s))
      );
      if (!scopes.length) return fail(403, "runtime-permissions-empty");
      const token = issueAgentAccessToken({
        credentialId: identity.id,
        credentialPublicId: identity.publicId,
        ownerUserId: binding.owner_id,
        projectId: identity.projectId,
        scopes,
        sessionId: session.id,
        deviceId: device.id,
        ttlSeconds: Math.min(
          300,
          Math.floor((session.expiresAt.getTime() - Date.now()) / 1000)
        ),
      });
      await audit(
        db,
        context,
        operation === "start" ? "session_started" : "session_renewed",
        {
          sessionId: session.id,
          deviceId: device.id,
          client: session.client,
          tokenId: token.tokenId,
        },
        true
      );
      return success({
        accessToken: token.accessToken,
        expiresInSeconds: token.expiresInSeconds,
        sessionId: session.id,
        deviceId: device.id,
        identityId: identity.id,
        projectId: identity.projectId,
        scopes,
        identityName: identity.label,
        descriptiveLabels: identity.descriptiveLabels,
        sessionExpiresAt: session.expiresAt.toISOString(),
        deviceExpiresAt: device.expiresAt.toISOString(),
        canMoveTasksToDone:
          scopes.includes("task:write") && effectiveIdentityDone &&
          device.canMoveTasksToDone && session.canMoveTasksToDone,
      });
    },
    { forceTransaction: true }
  );
}

export async function validateRuntimeRequest(input: {
  credentialId: string;
  projectId: string;
  ownerUserId: string;
  sessionId: string;
  deviceId: string;
  scopes: AgentScope[];
}) {
  return withActorRlsContext(input.ownerUserId, async (db) => {
    const session = await db.agentRuntimeSession.findFirst({
      where: {
        id: input.sessionId,
        deviceId: input.deviceId,
        endedAt: null,
        expiresAt: { gt: new Date() },
        device: { identityId: input.credentialId },
      },
      include: {
        device: {
          include: {
            credentials: {
              where: { revokedAt: null, expiresAt: { gt: new Date() } },
              select: { id: true },
              take: 1,
            },
            identity: {
              include: {
                scopeGrants: supportedScopeGrants,
                delegatedBy: delegationParentInclude,
                project: { select: { ownerId: true } },
              },
            },
          },
        },
      },
    });
    if (
      !session ||
      !alive(session.device) ||
      !session.device.authorizedAt ||
      !session.device.credentials.length ||
      !isDelegationChainAlive(session.device.identity) ||
      session.device.identity.projectId !== input.projectId ||
      session.device.authorizedByUserId !== input.ownerUserId ||
      session.device.identity.project.ownerId !== input.ownerUserId
    )
      return fail();
    const identity = session.device.identity;
    const parentScopes = identity.delegatedBy
      ? identity.delegatedBy.scopeGrants.map((g) => g.scope)
      : null;
    const scopes = input.scopes.filter((s) => {
      const scope = toDb([s])[0];
      return (
        session.scopes.includes(scope) &&
        session.device.scopes.includes(scope) &&
        identity.scopeGrants.some((g) => g.scope === scope) &&
        (!parentScopes || parentScopes.includes(scope))
      );
    });
    if (!scopes.length) return fail(403, "runtime-permissions-empty");
    await db.agentRuntimeSession.update({
      where: { id: session.id },
      data: { lastActiveAt: new Date() },
    });
    return success({
      scopes,
      canMoveTasksToDone:
        identity.canMoveTasksToDone &&
        (!identity.delegatedBy || identity.delegatedBy.canMoveTasksToDone) &&
        session.device.canMoveTasksToDone &&
        session.canMoveTasksToDone,
      client: session.client,
      deviceName: session.device.name,
    });
  });
}

export async function delegateWorkerIdentity(input: {
  ownerUserId: string;
  projectId: string;
  orchestratorCredentialId: string;
  orchestratorScopes: AgentScope[];
  orchestratorCanMoveTasksToDone?: boolean;
  body: Record<string, unknown>;
}) {
  const name = text(input.body.name, 80);
  if (!name) return fail(400, "invalid-worker-name");

  const installSecretHash = text(input.body.installSecretHash, 64);
  if (!INSTALL_SECRET_HASH_PATTERN.test(installSecretHash)) {
    return fail(400, "invalid-install-secret-hash");
  }

  const deviceName =
    text(input.body.deviceName, 80) || `${name} (delegated)`.slice(0, 80);

  const descriptiveLabels = parseAgentCredentialDescriptiveLabels(
    input.body.descriptiveLabels === undefined ? [] : input.body.descriptiveLabels
  );
  if (!descriptiveLabels) return fail(400, "invalid-labels");

  let ttlSeconds = DEFAULT_DELEGATION_TTL_SECONDS;
  if (input.body.ttlSeconds !== undefined) {
    if (
      typeof input.body.ttlSeconds !== "number" ||
      !Number.isInteger(input.body.ttlSeconds) ||
      input.body.ttlSeconds < MIN_DELEGATION_TTL_SECONDS ||
      input.body.ttlSeconds > MAX_DELEGATION_TTL_SECONDS
    ) {
      return fail(400, "invalid-ttl");
    }
    ttlSeconds = input.body.ttlSeconds;
  }

  if (!Array.isArray(input.body.scopes) || input.body.scopes.length === 0) {
    return fail(400, "invalid-scopes");
  }
  const requestedScopes = parseAgentScopes(input.body.scopes);
  if (
    requestedScopes.length === 0 ||
    requestedScopes.length !== input.body.scopes.length
  ) {
    return fail(400, "invalid-scopes");
  }

  const canMoveTasksToDone =
    input.body.canMoveTasksToDone === undefined
      ? false
      : typeof input.body.canMoveTasksToDone === "boolean"
        ? input.body.canMoveTasksToDone
        : null;
  if (canMoveTasksToDone === null) return fail(400, "invalid-done-flag");

  return withActorRlsContext(
    input.ownerUserId,
    async (db) => {
      if (!(await lockRuntimeOwner(db, input.projectId, input.ownerUserId))) {
        return fail();
      }
      const orchestrator = await db.apiCredential.findFirst({
        where: {
          id: input.orchestratorCredentialId,
          projectId: input.projectId,
        },
        include: {
          scopeGrants: supportedScopeGrants,
          project: { select: { ownerId: true, name: true } },
        },
      });
      if (
        !orchestrator ||
        !alive(orchestrator) ||
        orchestrator.project.ownerId !== input.ownerUserId
      ) {
        return fail();
      }
      if (orchestrator.delegatedByCredentialId !== null) {
        return fail(403, "delegation-depth-exceeded");
      }
      if (!orchestrator.identityMode || !orchestrator.canDelegateIdentities) {
        return fail(403, "delegation-not-allowed");
      }

      const liveOrchestratorScopes = new Set(
        fromDb(orchestrator.scopeGrants.map((g) => g.scope)).filter((scope) =>
          input.orchestratorScopes.includes(scope)
        )
      );
      if (
        requestedScopes.some((scope) => !liveOrchestratorScopes.has(scope)) ||
        requestedScopes.length >= liveOrchestratorScopes.size
      ) {
        return fail(403, "delegation-scope-exceeded");
      }

      const orchestratorAllowsDone =
        orchestrator.canMoveTasksToDone &&
        input.orchestratorCanMoveTasksToDone === true;
      if (
        canMoveTasksToDone &&
        (!orchestratorAllowsDone || !requestedScopes.includes("task:write"))
      ) {
        return fail(403, "delegation-done-exceeded");
      }

      const now = new Date();
      let expiresAt = new Date(now.getTime() + ttlSeconds * 1000);
      if (
        orchestrator.expiresAt &&
        orchestrator.expiresAt.getTime() < expiresAt.getTime()
      ) {
        expiresAt = orchestrator.expiresAt;
      }

      const dbScopes = toDb(requestedScopes);
      const worker = await db.apiCredential.create({
        data: {
          projectId: input.projectId,
          createdByUserId: input.ownerUserId,
          identityMode: true,
          label: name,
          descriptiveLabels,
          publicId: `identity_${crypto.randomUUID()}`,
          secretHash: "disabled:runtime-only",
          canMoveTasksToDone,
          canDelegateIdentities: false,
          delegatedByCredentialId: orchestrator.id,
          expiresAt,
          scopeGrants: { create: dbScopes.map((scope) => ({ scope })) },
        },
        select: { id: true },
      });

      const device = await db.agentRuntimeDevice.create({
        data: {
          identityId: worker.id,
          authorizedByUserId: input.ownerUserId,
          name: deviceName,
          scopes: dbScopes,
          canMoveTasksToDone,
          authorizedAt: now,
          pairingExpiresAt: now,
          expiresAt,
        },
        select: { id: true },
      });

      await db.agentRuntimeCredential.create({
        data: {
          deviceId: device.id,
          tokenHash: installSecretHash,
          expiresAt,
        },
      });

      await audit(
        db,
        {
          projectId: input.projectId,
          identityId: orchestrator.id,
          actorUserId: input.ownerUserId,
        },
        "worker_identity_delegated",
        {
          workerIdentityId: worker.id,
          workerName: name,
          deviceId: device.id,
          scopes: requestedScopes,
          canMoveTasksToDone,
          expiresAt: expiresAt.toISOString(),
        },
        true
      );

      return success(
        {
          identity: {
            id: worker.id,
            name,
            descriptiveLabels,
            projectId: input.projectId,
            projectName: orchestrator.project.name,
            delegatedByCredentialId: orchestrator.id,
            delegatedByName: orchestrator.label,
            scopes: requestedScopes,
            canMoveTasksToDone,
            canDelegateIdentities: false,
            expiresAt: expiresAt.toISOString(),
          },
          device: {
            id: device.id,
            name: deviceName,
            expiresAt: expiresAt.toISOString(),
          },
        },
        201
      );
    },
    { forceTransaction: true }
  );
}
