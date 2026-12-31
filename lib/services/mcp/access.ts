import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import {
  getProjectAccess,
  buildProjectPrincipalWhere,
} from "@/lib/services/project-access-service";
import { withActorRlsContext, type DbClient } from "@/lib/services/rls-context";
import { authorization, chatClient, clientName } from "@/lib/mcp/oauth";
import type { ConnectorConfig } from "@/lib/mcp/config";

const secret = () => randomBytes(32).toString("base64url");
export const digest = (s: string) => createHash("sha256").update(s).digest("base64url");
const after = (seconds: number) => new Date(Date.now() + seconds * 1000);
export class ConnectorError extends Error {}
export function ensure(condition: unknown, message = "forbidden"): asserts condition {
  if (!condition) throw new ConnectorError(message);
}

export async function quota(subject: string, limit: number) {
  const key = digest(subject) + ":" + Math.floor(Date.now() / 60000);
  const bucket = await prisma.mcpQuota.upsert({
    where: { key },
    create: { key, attempts: 1, expiresAt: after(120) },
    update: { attempts: { increment: 1 } },
  });
  ensure(bucket.attempts <= limit, "rate_limited");
  if (Math.random() < 0.02) {
    await prisma.mcpQuota.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    await prisma.mcpGrant.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  }
}

export function projectOptions(userId: string) {
  return withActorRlsContext(userId, (db) =>
    db.project.findMany({
      where: buildProjectPrincipalWhere(userId),
      select: { name: true, id: true },
      orderBy: { name: "asc" },
    })
  );
}
export function connections(userId: string, resource: string) {
  return prisma.mcpGrant.findMany({
    where: {
      userId,
      resource,
      revokedAt: null,
      accessHash: { not: null },
      expiresAt: { gt: new Date() },
    },
    select: { id: true, clientId: true, projectId: true, scopes: true, expiresAt: true },
    orderBy: { createdAt: "desc" },
  });
}
export async function disconnect(userId: string, id: string) {
  const deleted = await prisma.mcpGrant.deleteMany({ where: { userId, id } });
  if (deleted.count) console.info("connector.disconnect", { actor: userId, grant: id });
}
function permitted(scope: string, clientId: string, capabilities: readonly string[]) {
  if (scope === "task:execute")
    return clientId === chatClient && capabilities.includes("task:write");
  return scope === "project:read" || capabilities.includes(scope);
}

export async function consent(
  userId: string,
  projectId: string,
  params: URLSearchParams,
  approved: string[],
  config: ConnectorConfig
) {
  ensure(!config.pilot || config.pilot === userId);
  const request = authorization(params, config);
  ensure(request, "invalid_request");
  await quota("consent:" + userId, 20);
  const { clientId, redirectUri, state, challenge } = request;
  const callback = new URL(redirectUri);
  callback.searchParams.set("state", state);
  callback.searchParams.set("iss", config.origin);
  if (!approved.length) {
    callback.searchParams.set("error", "access_denied");
    return callback.href;
  }
  const access = await withActorRlsContext(userId, (db) =>
    getProjectAccess({ actorUserId: userId, projectId, db })
  );
  ensure(access.ok);
  const scopes = request.scopes.filter(
    (s) =>
      approved.includes(s) &&
      (s === "offline_access" || permitted(s, clientId, access.capabilities))
  );
  ensure(
    scopes.some((s) => s.endsWith(":read")) &&
      (!scopes.some((s) => s === "task:write" || s === "task:execute") ||
        scopes.includes("task:read")),
    "invalid_scope"
  );
  const code = secret();
  await prisma.mcpGrant.create({
    data: {
      clientId,
      userId,
      projectId,
      redirectUri,
      challenge,
      scopes,
      resource: config.resource,
      codeHash: digest(code),
      expiresAt: after(120),
    },
  });
  callback.searchParams.set("code", code);
  return callback.href;
}

export async function exchange(p: URLSearchParams, c: ConnectorConfig) {
  const clientId = p.get("client_id") ?? "";
  const refreshing = p.get("grant_type") === "refresh_token";
  ensure(
    clientName(clientId) &&
      p.get("resource") === c.resource &&
      (refreshing || p.get("grant_type") === "authorization_code"),
    "invalid_request"
  );
  const input = p.get(refreshing ? "refresh_token" : "code") ?? "";
  ensure(/^[\w-]{43}$/.test(input), "invalid_grant");
  const hash = digest(input);
  const match = refreshing ? { refreshHash: hash } : { codeHash: hash };
  const where = {
    clientId,
    resource: c.resource,
    revokedAt: null,
    expiresAt: { gt: new Date() },
    ...match,
  };
  const grant = await prisma.mcpGrant.findFirst({ where });
  if (!grant && refreshing) {
    // A replay of an already rotated credential invalidates that family only.
    await prisma.mcpGrant.deleteMany({
      where: { clientId, resource: c.resource, retired: { has: hash } },
    });
  }
  ensure(grant && (!c.pilot || c.pilot === grant.userId), "invalid_grant");
  // A refresh may never widen or silently change the original scope set.
  if (p.has("scope"))
    ensure(
      p.get("scope")?.split(" ").sort().join(" ") === [...grant.scopes].sort().join(" "),
      "invalid_scope"
    );
  if (!refreshing) {
    const verifier = p.get("code_verifier") ?? "";
    ensure(
      p.get("redirect_uri") === grant.redirectUri &&
        /^[A-Za-z0-9._~-]{43,128}$/.test(verifier) &&
        digest(verifier) === grant.challenge,
      "invalid_grant"
    );
  }
  const access = await withActorRlsContext(grant.userId, (db) =>
    getProjectAccess({ actorUserId: grant.userId, projectId: grant.projectId, db })
  );
  ensure(access.ok, "invalid_grant");
  const accessToken = secret(),
    refreshToken = grant.scopes.includes("offline_access") ? secret() : undefined;
  const ttl = 300;
  const changed = await prisma.mcpGrant.updateMany({
    where: { ...where, id: grant.id },
    data: {
      codeHash: null,
      accessHash: digest(accessToken),
      accessUntil: after(ttl),
      refreshHash: refreshToken ? digest(refreshToken) : null,
      ...(refreshing
        ? { retired: { push: hash } }
        : { expiresAt: after(refreshToken ? 30 * 86400 : ttl) }),
    },
  });
  ensure(changed.count === 1, "invalid_grant");
  console.info("connector.grant", {
    client: grant.clientId,
    actor: grant.userId,
    project: grant.projectId,
    grant: grant.id,
    result: refreshing ? "renewed" : "connected",
  });
  return {
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: ttl,
    refresh_token: refreshToken,
    scope: grant.scopes.join(" "),
  };
}
export async function revoke(p: URLSearchParams, c: ConnectorConfig) {
  const hash = digest(p.get("token") ?? "");
  const where = {
    clientId: p.get("client_id") ?? "",
    resource: c.resource,
    OR: [{ refreshHash: hash }, { accessHash: hash }],
  };
  const grant = await prisma.mcpGrant.findFirst({ where, select: { id: true, userId: true } });
  if (grant) await disconnect(grant.userId, grant.id);
}

export async function principal(
  db: DbClient,
  c: ConnectorConfig,
  credential: { accessHash: string } | { id: string; userId: string }
) {
  const grant = await db.mcpGrant.findFirst({
    where: {
      ...credential,
      resource: c.resource,
      expiresAt: { gt: new Date() },
      revokedAt: null,
      ...("accessHash" in credential
        ? { accessUntil: { gt: new Date() } }
        : { accessHash: { not: null } }),
    },
    select: { id: true, projectId: true, userId: true, scopes: true, clientId: true },
  });
  ensure(grant && (!c.pilot || c.pilot === grant.userId), "unauthorized");
  const { userId, projectId } = grant;
  const access = await withActorRlsContext(userId, (tx) =>
    getProjectAccess({ actorUserId: userId, projectId, db: tx })
  );
  ensure(access.ok, "unauthorized");
  const scopes = grant.scopes.filter(
    (s) => c.scopes.includes(s) && permitted(s, grant.clientId, access.capabilities)
  );
  return { ...grant, scopes };
}
export type Principal = Awaited<ReturnType<typeof principal>>;
export async function authenticate(header: string | null, c: ConnectorConfig) {
  const bearer = /^Bearer ([\w-]{43})$/i.exec(header ?? "");
  ensure(bearer, "unauthorized");
  const accessHash = digest(bearer[1]);
  return { ...(await principal(prisma, c, { accessHash })), accessHash };
}
