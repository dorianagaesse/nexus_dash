import assert from "node:assert/strict";
const [origin, mode] = process.argv.slice(2);
assert(["off", "read", "write", "chat"].includes(mode));
assert.equal(new URL(origin).origin, origin);
const resource = origin + "/mcp";
const response = await fetch(resource, {
  method: "POST",
  redirect: "error",
  headers: { "Content-Type": "application/json" },
  body: "{}",
});
assert.equal(response.status, mode === "off" ? 404 : 401);
if (mode !== "off") {
  const url = origin + "/.well-known/oauth-protected-resource/mcp";
  assert(response.headers.get("www-authenticate")?.includes(url));
  const metadata = await (await fetch(url, { redirect: "error" })).json();
  assert.equal(metadata.resource, resource);
  assert.deepEqual(metadata.authorization_servers, [origin]);
  const issuer = await (
    await fetch(origin + "/.well-known/oauth-authorization-server", { redirect: "error" })
  ).json();
  assert.equal(issuer.issuer, origin);
  assert.equal(issuer.authorization_endpoint, origin + "/connect/authorize");
  assert.equal(issuer.token_endpoint, origin + "/oauth/token");
  assert.equal(issuer.revocation_endpoint, origin + "/oauth/revoke");
  assert.deepEqual(issuer.code_challenge_methods_supported, ["S256"]);
  assert.equal(issuer.scopes_supported.includes("task:write"), mode === "write");
  assert.equal(issuer.scopes_supported.includes("task:execute"), mode === "chat");
  assert.deepEqual(issuer.scopes_supported, metadata.scopes_supported);
}
console.log("MCP public checks passed", mode);
