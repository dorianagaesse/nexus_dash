import { z } from "zod";
import {
  allowed,
  catalog,
  direct,
  type Direct,
  instructions,
  isTool,
  schemas,
  writes,
  type Proposal,
  type Read,
} from "@/lib/mcp/catalog";
import { boundedBody, endpoint, json, privateHeaders } from "@/lib/mcp/http";
import { authenticate, ConnectorError, quota } from "@/lib/services/mcp/access";
import { read } from "@/lib/services/mcp/read";
import { execute, propose } from "@/lib/services/mcp/changes";

const versions = ["2025-11-25", "2025-06-18", "2025-03-26"];
const rpc = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string().max(128), z.int()]).optional(),
  method: z.string().max(100),
  params: z.record(z.string(), z.unknown()).optional(),
});
function error(id: unknown, code: number, message: string, status = 200) {
  return json({ jsonrpc: "2.0", id, error: { code, message } }, status);
}

// Stateless Streamable HTTP. No server push, session IDs, or remote execution.
export function POST(request: Request) {
  return endpoint(request, "mcp", async (c) => {
    const p = await authenticate(request.headers.get("authorization"), c);
    const version = request.headers.get("mcp-protocol-version");
    if (version && !versions.includes(version))
      return error(null, -32600, "Unsupported protocol version", 400);
    const body = await boundedBody(request, "application/json");
    let input;
    try {
      input = JSON.parse(body);
    } catch {
      return error(null, -32700, "Parse error", 400);
    }
    const parsed = rpc.safeParse(input);
    if (!parsed.success) return error(null, -32600, "Invalid request", 400);
    const { id, method, params } = parsed.data;
    const ok = (result: unknown) => json({ jsonrpc: "2.0", id, result });
    if (id === undefined) return new Response(null, { status: 202, headers: privateHeaders });
    if (method === "initialize") {
      const v = params?.protocolVersion;
      if (typeof v !== "string") return error(id, -32602, "Missing protocolVersion");
      return ok({
        protocolVersion: versions.includes(v) ? v : versions[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "nexusdash", version: "0.1.0" },
        instructions,
      });
    }
    if (method === "ping") return ok({});
    if (method === "tools/list") return ok({ tools: catalog(p.scopes) });
    if (method !== "tools/call") return error(id, -32601, "Method not found");
    const name = params?.name;
    if (typeof name !== "string" || !isTool(name) || !allowed(name, p.scopes))
      return error(id, -32602, "Tool unavailable");
    const args = schemas[name].safeParse(params?.arguments ?? {});
    if (!args.success) return error(id, -32602, "Invalid tool arguments");
    await quota("user:" + p.userId, 100);
    await quota(
      "tool:" + p.userId + ":" + p.projectId + ":" + name,
      Object.hasOwn(writes, name) || Object.hasOwn(direct, name) ? 15 : 60
    );
    const audit = {
      tool: name,
      actor: p.userId,
      project: p.projectId,
      client: p.clientId,
      grant: p.id,
    };
    try {
      const call = { name, args: args.data };
      const value = Object.hasOwn(direct, name)
        ? await execute(p, call as Direct, c)
        : Object.hasOwn(writes, name)
          ? await propose(p, call as Proposal, c)
          : await read(p, call as Read, c.origin);
      const text = JSON.stringify(value);
      if (text.length > 32000) throw new ConnectorError("result_too_large_reduce_limit");
      console.info("connector.call", { ...audit, result: "ok" });
      return ok({ content: [{ type: "text", text }], structuredContent: value });
    } catch (e) {
      const reason = e instanceof ConnectorError ? e.message : "operation_failed";
      console.warn("connector.call", { ...audit, result: reason });
      return ok({ isError: true, content: [{ type: "text", text: reason }] });
    }
  });
}
