import { DynamicWorkerExecutor, resolveProvider } from "@cloudflare/codemode";
import { cases, select, phases } from "./cases.mjs";

const worker = {
  async fetch(request, env) {
    const name = new URL(request.url).pathname.slice(1);
    if (env.TRIAL !== "synthetic" || !Object.hasOwn(cases, name) || request.method !== "POST")
      return new Response(null, { status: 404 });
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
        tasks: read(["take", "status", "overdue"], select),
        roadmap: read([], () => phases),
      },
    });
    const output = await executor.execute(cases[name], [provider]);
    if (output.error || output.logs?.length || JSON.stringify(output.result ?? null).length > 4096)
      return Response.json({ denied: true, calls }, { status: 403 });
    return Response.json({ result: output.result, calls });
  },
};
export default worker;
