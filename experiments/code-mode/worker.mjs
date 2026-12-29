import { DynamicWorkerExecutor, resolveProvider } from "@cloudflare/codemode";
import { cases, select, phases } from "./cases.mjs";

const worker = {
  async fetch(request, env) {
    // Loopback-only test harness. Only the enumerated programs can run.
    const url = new URL(request.url);
    if (
      env.TRIAL !== "synthetic" ||
      url.hostname !== "127.0.0.1" ||
      url.pathname !== "/mcp" ||
      request.method !== "POST"
    )
      return new Response(null, { status: 404 });
    if (Number(request.headers.get("content-length")) > 2048)
      return new Response(null, { status: 413 });
    const rpc = await request.json().catch(() => null);
    if (rpc?.jsonrpc !== "2.0") return new Response(null, { status: 400 });
    const { id, method, params } = rpc;
    const respond = (result) => Response.json({ jsonrpc: "2.0", id, result });
    if (id === undefined) return new Response(null, { status: 202 });
    if (method === "initialize")
      return respond({
        protocolVersion: "2025-11-25",
        capabilities: { tools: {} },
        serverInfo: { name: "nd-synthetic", version: "0.1.0" },
      });
    if (method === "tools/list")
      return respond({
        tools: [
          {
            name: "synthetic_read",
            description: "Run one fixed synthetic read case.",
            annotations: { readOnlyHint: true, openWorldHint: false },
            inputSchema: {
              type: "object",
              properties: { scenario: { type: "string", enum: Object.keys(cases) } },
              required: ["scenario"],
              additionalProperties: false,
            },
          },
        ],
      });
    const name = params?.arguments?.scenario;
    if (
      method !== "tools/call" ||
      params?.name !== "synthetic_read" ||
      typeof name !== "string" ||
      !Object.hasOwn(cases, name) ||
      Object.keys(params.arguments).length !== 1
    )
      return Response.json({
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: "Invalid test case" },
      });
    const denied = () => respond({ isError: true, content: [{ type: "text", text: "denied" }] });
    const executor = new DynamicWorkerExecutor({
      loader: env.LOADER,
      globalOutbound: null,
      timeout: 2000,
      limits: { cpuMs: 100, subRequests: 10 },
    });
    let calls = 0,
      rows = 0;
    function read(allowed, fn) {
      return {
        execute: async (input) => {
          if (
            ++calls > 4 ||
            name === "revoked" ||
            Object.keys(input).some((k) => !allowed.includes(k))
          )
            throw Error("denied");
          const result = fn(input);
          rows += result.length;
          if (rows > 200) throw Error("limit");
          return result;
        },
      };
    }
    const provider = resolveProvider({
      name: "nd",
      tools: {
        tasks: read(["take", "status", "overdue"], (args) => {
          if (
            ("take" in args &&
              (!Number.isInteger(args.take) || args.take < 1 || args.take > 200)) ||
            ("status" in args && !["Blocked", "Backlog", "Done"].includes(args.status)) ||
            ("overdue" in args && typeof args.overdue !== "boolean")
          )
            throw Error("denied");
          return select(args);
        }),
        roadmap: read([], () => phases),
      },
    });
    const output = await executor.execute(cases[name], [provider]).catch(() => null);
    if (
      !output ||
      output.error ||
      output.logs?.length ||
      JSON.stringify(output.result ?? null).length > 4096
    )
      return denied();
    const value = { result: output.result, calls };
    return respond({
      content: [{ type: "text", text: JSON.stringify(value) }],
      structuredContent: value,
    });
  },
};
export default worker;
