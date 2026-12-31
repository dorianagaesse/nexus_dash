import crypto from "node:crypto";
import { expect, test } from "@playwright/test";
import { signInAsVerifiedUser } from "./helpers/auth-helpers";
import {
  expectAgentError,
  expectAgentResponseOk,
  protectAgentReports,
} from "./helpers/agent-reporting";

protectAgentReports();

const sha256Hex = (value: string) =>
  crypto.createHash("sha256").update(value).digest("hex");

test("ND-1224: orchestrator runtime bearer delegates strict-subset worker and parent revocation cascades immediately", async ({
  page,
}) => {
  await signInAsVerifiedUser(page);
  const created = await page.request.post("/api/projects", {
    data: { name: "ND1224 Delegation E2E" },
  });
  expectAgentResponseOk(created, "Create project");
  const { project } = await created.json();
  const identitiesEndpoint = `/api/projects/${project.id}/agent-identities`;
  const delegateEndpoint = `/api/projects/${project.id}/agent-identities/delegate`;

  // 1. Legacy API-key bearer (no runtime session/device) MUST be rejected at /delegate.
  const legacyCreated = await page.request.post(
    `/api/projects/${project.id}/agent-access`,
    {
      data: {
        label: "Legacy Bot",
        scopes: ["project:read", "task:read", "task:write"],
      },
    }
  );
  expectAgentResponseOk(legacyCreated, "Issue legacy API key");
  const { apiKey } = await legacyCreated.json();
  const legacyTokenRes = await page.request.post("/api/auth/agent/token", {
    headers: { Authorization: `ApiKey ${apiKey}` },
  });
  expectAgentResponseOk(legacyTokenRes, "Exchange legacy API key");
  const { accessToken: legacyBearer } = await legacyTokenRes.json();

  const legacyDelegateRes = await page.request.post(delegateEndpoint, {
    headers: { Authorization: `Bearer ${legacyBearer}` },
    data: {
      name: "Blocked Legacy Worker",
      installSecretHash: sha256Hex(crypto.randomBytes(32).toString("base64url")),
      scopes: ["task:read"],
    },
  });
  expect(legacyDelegateRes.status()).toBe(403);
  expectAgentError(await legacyDelegateRes.json(), "runtime-session-required");

  // 2. Owner creates Oscar orchestrator with canDelegateIdentities=true and pairs a device.
  const oscarScopes = ["project:read", "task:read", "task:write"];
  const oscarCreated = await page.request.post(identitiesEndpoint, {
    data: {
      operation: "create",
      name: "Oscar Orchestrator",
      scopes: oscarScopes,
      canMoveTasksToDone: false,
      canDelegateIdentities: true,
    },
  });
  expectAgentResponseOk(oscarCreated, "Create orchestrator");
  const { identityId: oscarId } = await oscarCreated.json();

  const authDev = await page.request.post(identitiesEndpoint, {
    data: {
      operation: "authorize-device",
      identityId: oscarId,
      name: "Orchestrator Laptop",
      scopes: oscarScopes,
      canMoveTasksToDone: false,
    },
  });
  expectAgentResponseOk(authDev, "Authorize device");
  const { pairingCode } = await authDev.json();

  const paired = await page.request.post("/api/auth/agent/runtime", {
    data: {
      operation: "pair",
      projectId: project.id,
      identityId: oscarId,
      proof: pairingCode,
    },
  });
  expectAgentResponseOk(paired, "Pair device");
  const { runtimeCredential: oscarProof } = await paired.json();

  const oscarSessionRes = await page.request.post("/api/auth/agent/runtime", {
    data: {
      operation: "start",
      projectId: project.id,
      identityId: oscarId,
      proof: oscarProof,
      client: "Codex Orchestrator",
    },
  });
  expectAgentResponseOk(oscarSessionRes, "Start orchestrator session");
  const { accessToken: oscarBearer } = await oscarSessionRes.json();

  // 3. Omitted scopes (400) and equal scopes (403) are rejected.
  const workerSecret = crypto.randomBytes(32).toString("base64url");
  const workerHash = sha256Hex(workerSecret);

  const omittedRes = await page.request.post(delegateEndpoint, {
    headers: { Authorization: `Bearer ${oscarBearer}` },
    data: { name: "No Scopes", installSecretHash: workerHash },
  });
  expect(omittedRes.status()).toBe(400);

  const equalRes = await page.request.post(delegateEndpoint, {
    headers: { Authorization: `Bearer ${oscarBearer}` },
    data: {
      name: "Equal Scopes",
      installSecretHash: workerHash,
      scopes: oscarScopes,
    },
  });
  expect(equalRes.status()).toBe(403);
  expectAgentError(await equalRes.json(), "delegation-scope-exceeded");

  // 4. Strict-subset delegation succeeds (201).
  const delegatedRes = await page.request.post(delegateEndpoint, {
    headers: { Authorization: `Bearer ${oscarBearer}` },
    data: {
      name: "worker-ds-1",
      installSecretHash: workerHash,
      scopes: ["project:read", "task:read"],
      descriptiveLabels: ["deepseek"],
      ttlSeconds: 3600,
    },
  });
  expect(delegatedRes.status()).toBe(201);
  const { identity: worker } = await delegatedRes.json();
  expect(worker.delegatedByCredentialId).toBe(oscarId);
  expect(worker.canDelegateIdentities).toBe(false);

  // 5. Worker starts a session, calls GET /tasks, renews, and cannot re-delegate.
  const workerStartRes = await page.request.post("/api/auth/agent/runtime", {
    data: {
      operation: "start",
      projectId: project.id,
      identityId: worker.id,
      proof: workerSecret,
      client: "nd CLI (ds-1)",
    },
  });
  expectAgentResponseOk(workerStartRes, "Start worker session");
  const { accessToken: workerBearer, sessionId: workerSessionId } =
    await workerStartRes.json();

  const workerTasksRes = await page.request.get(
    `/api/projects/${project.id}/tasks`,
    { headers: { Authorization: `Bearer ${workerBearer}` } }
  );
  expect(workerTasksRes.status()).toBe(200);

  const workerRenewRes = await page.request.post("/api/auth/agent/runtime", {
    data: {
      operation: "renew",
      projectId: project.id,
      identityId: worker.id,
      proof: workerSecret,
      sessionId: workerSessionId,
    },
  });
  expect(workerRenewRes.status()).toBe(200);

  const grandchildRes = await page.request.post(delegateEndpoint, {
    headers: { Authorization: `Bearer ${workerBearer}` },
    data: {
      name: "Grandchild",
      installSecretHash: sha256Hex(crypto.randomBytes(32).toString("base64url")),
      scopes: ["task:read"],
    },
  });
  expect(grandchildRes.status()).toBe(403);
  expectAgentError(await grandchildRes.json(), "delegation-depth-exceeded");

  // 6. Owner deactivates Oscar -> worker's already-issued bearer, renew, AND start all fail closed (401)!
  const deactivateRes = await page.request.post(identitiesEndpoint, {
    data: { operation: "deactivate", identityId: oscarId },
  });
  expect(deactivateRes.ok()).toBeTruthy();

  expect(
    (
      await page.request.get(`/api/projects/${project.id}/tasks`, {
        headers: { Authorization: `Bearer ${workerBearer}` },
      })
    ).status()
  ).toBe(401);

  expect(
    (
      await page.request.post("/api/auth/agent/runtime", {
        data: {
          operation: "renew",
          projectId: project.id,
          identityId: worker.id,
          proof: workerSecret,
          sessionId: workerSessionId,
        },
      })
    ).status()
  ).toBe(401);

  expect(
    (
      await page.request.post("/api/auth/agent/runtime", {
        data: {
          operation: "start",
          projectId: project.id,
          identityId: worker.id,
          proof: workerSecret,
          client: "nd CLI (ds-1)",
        },
      })
    ).status()
  ).toBe(401);
});
