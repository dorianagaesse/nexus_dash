import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { tmpdir } from "node:os";

export const model = "gpt-6.3-astra";

export function connect() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (/^(OPENAI|CODEX)_API_KEY$|^OPENAI_BASE_URL$|^CODEX_ACCESS_TOKEN$/i.test(key)) delete env[key];
  }
  const server = spawn(process.env.CODEX_BIN || "codex", [
    "app-server", "--forced-login-method", "chatgpt",
    "--disable", "plugins", "--disable", "apps", "--disable", "shell_tool",
    "-c", "mcp_servers={}", "-c", 'web_search="disabled"',
  ], { env, windowsHide: true, cwd: tmpdir(), stdio: ["pipe", "pipe", "ignore"] });
  let sequence = 0;
  const pending = new Map();
  const threads = new Map();
  const send = message => server.stdin.write(JSON.stringify(message) + "\n");
  function request(method, params = {}) {
    const id = ++sequence;
    const job = Promise.withResolvers();
    pending.set(id, { ...job, method });
    send({ id, method, params });
    return job.promise;
  }
  function stop() {
    for (const job of [...pending.values(), ...threads.values()]) job.reject(Error("Codex disconnected"));
    server.kill();
  }
  server.on("error", stop);
  server.stdin.on("error", stop);
  server.on("exit", stop);

  createInterface({ input: server.stdout }).on("line", line => {
    const { id, method, params, result, error } = JSON.parse(line);
    if (!method) {
      const job = pending.get(id);
      pending.delete(id);
      if (error) job?.reject(Error(job.method + " failed " + error.code));
      else job?.resolve(result);
      return;
    }
    const job = threads.get(params?.threadId);
    if (method === "item/tool/call" && job) {
      const text = job.act(params.tool, params.arguments);
      send({ id, result: { success: true, contentItems: [{ type: "inputText", text }] } });
    } else if (id != null) {
      send({ id, error: { code: -32601, message: "Unsupported" } });
    } else if (job && method === "thread/tokenUsage/updated") {
      job.usage = params.tokenUsage.total;
    } else if (job && method === "item/completed" && params.item.type === "agentMessage") {
      job.answer = params.item.text;
    } else if (job && method === "turn/completed") {
      if (params.turn.status !== "completed") job.reject(Error("Codex turn " + params.turn.status));
      else job.resolve({ usage: job.usage, answer: job.answer });
    }
  });

  async function init() {
    const { userAgent } = await request("initialize", {
      clientInfo: { name: "nd_fleet_eval", version: "1" },
      capabilities: { experimentalApi: true },
    });
    send({ method: "initialized" });
    const { account } = await request("account/read");
    if (account?.type !== "chatgpt") throw Error("ChatGPT login required");
    const version = userAgent.match(/\d+\.\d+\.\d+/)?.[0];
    if (!version || (version.startsWith("0.") && Number(version.split(".")[1]) < 180))
      throw Error("Use Codex CLI 0.180.0 or later with isolatedDynamicTools");
    return version;
  }
  async function quota() {
    const { rateLimits } = await request("account/rateLimits/read");
    return [rateLimits.primary, rateLimits.secondary].filter(Boolean).map(window => ({
      remaining: 100 - window.usedPercent, minutes: window.windowDurationMins,
      reset: window.resetsAt ? new Date(window.resetsAt * 1000).toISOString() : null,
    }));
  }
  async function run({ system, instructions, tools, act, prompt }) {
    const started = performance.now();
    const response = await request("thread/start", {
      model, modelProvider: "openai", allowProviderModelFallback: false,
      ephemeral: true, isolatedDynamicTools: true, dynamicTools: tools,
      environments: [], baseInstructions: system, developerInstructions: instructions,
      approvalPolicy: "never", sandbox: "read-only",
    });
    if (response.model !== model || response.modelProvider !== "openai") throw Error("Unexpected model");
    const threadId = response.thread.id;
    const job = { ...Promise.withResolvers(), act };
    threads.set(threadId, job);
    try {
      const [, result] = await Promise.all([
        request("turn/start", { threadId, input: [{ type: "text", text: prompt }], effort: "low" }),
        job.promise,
      ]);
      return { ...result, ms: Math.round(performance.now() - started) };
    } finally {
      threads.delete(threadId);
    }
  }
  return { init, quota, run, stop };
}
