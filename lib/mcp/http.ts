import { connectorConfig, type ConnectorConfig } from "./config";
import { ConnectorError, quota, ensure } from "@/lib/services/mcp/access";
import { readClientIpAddressFromHeaders } from "@/lib/http/request-metadata";
export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};
export const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { ...privateHeaders, ...extra } });

export async function boundedBody(request: Request, mime: string) {
  ensure(
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() === mime,
    "invalid_request"
  );
  const reader = request.body?.getReader();
  ensure(reader, "invalid_request");
  const decoder = new TextDecoder();
  let total = 0,
    body = "";
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    total += chunk.value.byteLength;
    if (total > 32768) {
      await reader.cancel();
      throw new ConnectorError("invalid_request");
    }
    body += decoder.decode(chunk.value, { stream: true });
  }
  return body + decoder.decode();
}
export async function endpoint(
  request: Request,
  kind: string,
  run: (config: ConnectorConfig) => Promise<Response> | Response
) {
  const c = connectorConfig();
  if (!c) return new Response(null, { status: 404 });
  // Vercel deployments may have many aliases. Only the pinned host is an OAuth resource.
  if (c.pilot && request.headers.get("host") !== new URL(c.origin).host)
    return new Response(null, { status: 404 });
  const start = Date.now();
  let status = 500;
  try {
    await quota(
      kind + ":" + (readClientIpAddressFromHeaders(request.headers) ?? "local"),
      kind === "mcp" ? 180 : 60
    );
    const origin = request.headers.get("origin");
    if (kind === "mcp" && origin && origin !== c.origin && origin !== "https://chatgpt.com")
      throw new ConnectorError("forbidden");
    const result = await run(c);
    status = result.status;
    return result;
  } catch (error) {
    const code = error instanceof ConnectorError ? error.message : "server_error";
    status =
      code === "rate_limited"
        ? 429
        : code === "unauthorized"
          ? 401
          : code === "forbidden"
            ? 403
            : code === "server_error"
              ? 500
              : 400;
    return json(
      { error: code },
      status,
      status === 401
        ? {
            "WWW-Authenticate": `Bearer resource_metadata="${c.origin}/.well-known/oauth-protected-resource/mcp"`,
          }
        : status === 429
          ? { "Retry-After": "60" }
          : {}
    );
  } finally {
    console.info("connector.request", { kind, status, ms: Date.now() - start });
  }
}
