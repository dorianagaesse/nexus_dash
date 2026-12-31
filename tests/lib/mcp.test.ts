import { afterEach, expect, test, vi } from "vitest";
import { connectorConfig } from "@/lib/mcp/config";
import { chatClient, codexClient, authorization, serverMetadata } from "@/lib/mcp/oauth";
import { catalog, schemas } from "@/lib/mcp/catalog";
const c = {
  origin: "https://nd.example",
  resource: "https://nd.example/mcp",
  writes: false,
  scopes: ["project:read", "task:read"],
};
const valid = {
  client_id: chatClient,
  redirect_uri: "https://chatgpt.com/connector_platform_oauth_redirect",
  state: "nonce",
  response_type: "code",
  code_challenge: "a".repeat(43),
  code_challenge_method: "S256",
  resource: c.resource,
};
afterEach(() => vi.unstubAllEnvs());
test("disabled with missing or mismatched deployment pins", () => {
  vi.stubEnv("ND_MCP_MODE", "").stubEnv("ND_MCP_ORIGIN", c.origin);
  expect(connectorConfig()).toBeNull();
  vi.stubEnv("ND_MCP_MODE", "read").stubEnv("VERCEL", "1");
  expect(connectorConfig()).toBeNull();
  vi.stubEnv("VERCEL", "").stubEnv("VERCEL_ENV", "");
  expect(connectorConfig()?.scopes).not.toContain("task:write");
  vi.stubEnv("ND_MCP_ORIGIN", "https://name:example@nd.example");
  expect(connectorConfig()).toBeNull();
});
test("issuer-aware ChatGPT and Codex public clients with fixed callback paths", () => {
  expect(authorization(new URLSearchParams(valid), c)).toBeTruthy();
  expect(serverMetadata(c).authorization_response_iss_parameter_supported).toBe(true);
  for (const port of [1234, 49451]) {
    expect(
      authorization(
        new URLSearchParams({
          ...valid,
          client_id: codexClient,
          redirect_uri: "http://127.0.0.1:" + port + "/callback",
        }),
        c
      )
    ).toBeTruthy();
  }
});
test("chat uses separate preview-only consent with precise mutation hints", () => {
  vi.stubEnv("ND_MCP_MODE", "chat")
    .stubEnv("ND_MCP_ORIGIN", c.origin)
    .stubEnv("VERCEL", "")
    .stubEnv("VERCEL_ENV", "");
  const config = connectorConfig()!;
  expect(config.scopes).toContain("task:execute");
  expect(config.scopes).not.toContain("task:write");
  const scope = "task:read task:execute";
  expect(authorization(new URLSearchParams({ ...valid, scope }), config)).toBeTruthy();
  expect(
    authorization(
      new URLSearchParams({
        ...valid,
        scope,
        client_id: codexClient,
        redirect_uri: "http://127.0.0.1:1234/callback",
      }),
      config
    )
  ).toBeNull();
  expect(catalog(["task:execute"])).toEqual([]);
  expect(catalog(["task:read", "task:write"]).some((t) => t.name === "create_task")).toBe(false);
  expect(
    catalog(config.scopes)
      .filter((t) => !t.annotations.readOnlyHint)
      .map((t) => [t.name, t.annotations.destructiveHint])
  ).toEqual([
    ["create_task", false],
    ["move_task", true],
  ]);
  expect(
    schemas.move_task.safeParse({ requestKey: "move", reference: "ND-1", status: "Done" }).success
  ).toBe(false);
  expect(
    schemas.create_task.safeParse({ requestKey: "create", title: "Test task", related: ["ND-1"] })
      .success
  ).toBe(false);
  vi.stubEnv("VERCEL_ENV", "production")
    .stubEnv("ND_MCP_ENV", "production")
    .stubEnv("ND_MCP_PILOT_USER", "pilot")
    .stubEnv("COMMIT_SHA", "revision")
    .stubEnv("ND_MCP_REVISION", "revision");
  expect(connectorConfig()).toBeNull();
});
const invalid: Record<string, string>[] = [
  { client_id: "unknown" },
  { state: "" },
  { resource: "https://example.net/mcp" },
  { redirect_uri: valid.redirect_uri + "?next=test" },
  { code_challenge_method: "plain" },
  { code_challenge: "" },
  { scope: "task:write" },
  { client_id: codexClient, redirect_uri: "http://localhost.example:5555/callback" },
];
test.each(invalid)("invalid OAuth parameters %j", (override) => {
  expect(authorization(new URLSearchParams({ ...valid, ...override }), c)).toBeNull();
});
test("catalog only exposes permitted tools with strict arguments", () => {
  const tools = catalog(c.scopes);
  expect(tools.every((t) => t.annotations.readOnlyHint)).toBe(true);
  expect(tools.map((t) => t.name)).not.toContain("epics");
  expect(catalog(["task:write"])).toEqual([]);
  expect(
    catalog(["task:read", "task:write"]).filter((t) => !t.annotations.readOnlyHint)
  ).toHaveLength(4);
  expect(schemas.search_tasks.safeParse({ projectId: "untrusted" }).success).toBe(false);
  expect(schemas.search_tasks.safeParse({ limit: 99 }).success).toBe(false);
  expect(
    schemas.propose_edit.safeParse({
      reference: "ND-1",
      requestKey: "abc",
      revision: 1,
      relatedTaskIds: [],
    }).success
  ).toBe(false);
});
