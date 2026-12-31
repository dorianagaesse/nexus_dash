import type { ConnectorConfig } from "./config";

export const chatClient = "https://chatgpt.com/oauth/client.json";
export const codexClient = "https://chatgpt.com/oauth/codex/client.json";

export function clientName(clientId: string) {
  if (clientId === chatClient) return "ChatGPT";
  if (clientId === codexClient || clientId === "nd-codex") return "Codex";
  return null;
}

// Pin the two issuer-aware public clients. Never fetch arbitrary client URLs.
export function authorization(params: URLSearchParams, config: ConnectorConfig) {
  const read = (key: string) => params.get(key) ?? "";
  const clientId = read("client_id"),
    redirectUri = read("redirect_uri"),
    state = read("state");
  const challenge = read("code_challenge");
  const scopes = [
    ...new Set((read("scope") || "project:read task:read").split(" ").filter(Boolean)),
  ];
  const loopback = /^http:\/\/127\.0\.0\.1:([1-9]\d{0,4})\/callback$/.exec(redirectUri);
  if (
    !clientName(clientId) ||
    (scopes.includes("task:execute") && clientId !== chatClient) ||
    (clientId === chatClient
      ? redirectUri !== "https://chatgpt.com/connector_platform_oauth_redirect"
      : !loopback || Number(loopback[1]) > 65535)
  )
    return null;
  if (
    params.size > 16 ||
    [...params.keys()].some((k) => params.getAll(k).length !== 1) ||
    read("response_type") !== "code" ||
    read("resource") !== config.resource ||
    !/^[A-Za-z0-9_-]{43}$/.test(challenge) ||
    read("code_challenge_method") !== "S256" ||
    !state ||
    state.length > 512 ||
    !scopes.some((s) => s.endsWith(":read")) ||
    scopes.some((s) => !config.scopes.includes(s))
  )
    return null;
  return { clientId, redirectUri, state, challenge, scopes };
}
export function serverMetadata(c: ConnectorConfig) {
  return {
    issuer: c.origin,
    authorization_endpoint: c.origin + "/connect/authorize",
    token_endpoint: c.origin + "/oauth/token",
    revocation_endpoint: c.origin + "/oauth/revoke",
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"],
    authorization_response_iss_parameter_supported: true,
    client_id_metadata_document_supported: true,
    scopes_supported: c.scopes,
  };
}
export function resourceMetadata(c: ConnectorConfig) {
  return {
    resource: c.resource,
    authorization_servers: [c.origin],
    scopes_supported: c.scopes,
    bearer_methods_supported: ["header"],
    resource_name: "NexusDash",
  };
}
