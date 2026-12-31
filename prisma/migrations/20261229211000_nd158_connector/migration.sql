CREATE TABLE "McpGrant" (
  id TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "projectId" TEXT NOT NULL REFERENCES "Project"(id) ON DELETE CASCADE,
  resource TEXT NOT NULL, "clientId" TEXT NOT NULL, "redirectUri" TEXT NOT NULL,
  scopes TEXT[] NOT NULL, challenge TEXT NOT NULL,
  "codeHash" TEXT UNIQUE, "accessHash" TEXT UNIQUE, "refreshHash" TEXT UNIQUE,
  retired TEXT[] NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL, "accessUntil" TIMESTAMP(3), "revokedAt" TIMESTAMP(3)
);
CREATE INDEX "McpGrant_userId_idx" ON "McpGrant" ("userId");
CREATE INDEX "McpGrant_expiresAt_idx" ON "McpGrant" ("expiresAt");
CREATE INDEX "McpGrant_retired_idx" ON "McpGrant" USING GIN (retired);
CREATE TABLE "McpQuota" (key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL);
CREATE INDEX "McpQuota_expiresAt_idx" ON "McpQuota" ("expiresAt");
CREATE TABLE "McpIntent" (
  id TEXT PRIMARY KEY, "grantId" TEXT NOT NULL REFERENCES "McpGrant"(id) ON DELETE CASCADE,
  "userId" TEXT NOT NULL, "projectId" TEXT NOT NULL, "requestKey" TEXT NOT NULL,
  "payloadHash" TEXT NOT NULL, fingerprint TEXT NOT NULL, payload JSONB, outcome JSONB, "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("grantId", "requestKey")
);
ALTER TABLE "McpIntent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "McpIntent" FORCE ROW LEVEL SECURITY;
CREATE POLICY mcp_intent_select ON "McpIntent" FOR SELECT USING ("userId" = app.current_user_id()
  AND COALESCE(NULLIF(current_setting('app.actor_kind', true), ''), 'human') = 'human'
  AND app.has_project_capability("projectId", 'task:write')
  AND EXISTS (SELECT 1 FROM "McpGrant" g WHERE g.id = "McpIntent"."grantId"
    AND g."userId" = "McpIntent"."userId" AND g."projectId" = "McpIntent"."projectId"));
CREATE POLICY mcp_intent_insert ON "McpIntent" FOR INSERT WITH CHECK ("userId" = app.current_user_id()
  AND COALESCE(NULLIF(current_setting('app.actor_kind', true), ''), 'human') = 'human'
  AND app.has_project_capability("projectId", 'task:write')
  AND EXISTS (SELECT 1 FROM "McpGrant" g WHERE g.id = "McpIntent"."grantId"
    AND g."userId" = "McpIntent"."userId" AND g."projectId" = "McpIntent"."projectId"));
CREATE POLICY mcp_intent_update ON "McpIntent" FOR UPDATE USING ("userId" = app.current_user_id()
  AND COALESCE(NULLIF(current_setting('app.actor_kind', true), ''), 'human') = 'human'
  AND app.has_project_capability("projectId", 'task:write')
  AND EXISTS (SELECT 1 FROM "McpGrant" g WHERE g.id = "McpIntent"."grantId"
    AND g."userId" = "McpIntent"."userId" AND g."projectId" = "McpIntent"."projectId")) WITH CHECK ("userId" = app.current_user_id()
  AND COALESCE(NULLIF(current_setting('app.actor_kind', true), ''), 'human') = 'human'
  AND app.has_project_capability("projectId", 'task:write')
  AND EXISTS (SELECT 1 FROM "McpGrant" g WHERE g.id = "McpIntent"."grantId"
    AND g."userId" = "McpIntent"."userId" AND g."projectId" = "McpIntent"."projectId"));
CREATE POLICY mcp_intent_delete ON "McpIntent" FOR DELETE USING ("userId" = app.current_user_id()
  AND COALESCE(NULLIF(current_setting('app.actor_kind', true), ''), 'human') = 'human'
  AND app.has_project_capability("projectId", 'task:write')
  AND EXISTS (SELECT 1 FROM "McpGrant" g WHERE g.id = "McpIntent"."grantId"
    AND g."userId" = "McpIntent"."userId" AND g."projectId" = "McpIntent"."projectId"));
