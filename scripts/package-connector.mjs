import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
const [target, origin, ...extra] = process.argv.slice(2);
if (
  !["preview", "production"].includes(target) ||
  !origin ||
  new URL(origin).origin !== origin ||
  new URL(origin).protocol !== "https:" ||
  (target === "production") !== (origin === "https://nexus-dash.app") ||
  (extra.includes("--chat") && (target !== "preview" || extra.includes("--writes"))) ||
  extra.some((x) => !["--writes", "--chat", "--meetings"].includes(x))
) {
  throw Error("Use preview|production HTTPS_ORIGIN [--writes|--chat] [--meetings]");
}
const out = path.resolve(".tmp", "nexusdash-" + target);
if (existsSync(out)) throw Error("Choose a clean build directory before packaging again");
cpSync("plugins/nexusdash", out, { recursive: true });
const edit = (name, fn) => {
  const file = path.join(out, name + ".json");
  const data = JSON.parse(readFileSync(file, "utf8"));
  fn(data);
  writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
};
edit("plugin", (plugin) => {
  const ui = plugin.extensions["com.openai"].interface;
  if (target === "preview") {
    plugin.name += "-preview";
    plugin.version += "-preview.1";
    ui.displayName += " Preview";
  }
  if (extra.includes("--chat")) {
    ui.capabilities.push("Write");
    ui.shortDescription = "Create and move tasks in ChatGPT";
    plugin.description =
      "Ask about one NexusDash project and create or move tasks directly in ChatGPT.";
  }
  if (extra.includes("--writes")) {
    ui.capabilities.push("Write");
    ui.shortDescription = "Review project work and propose task changes";
    plugin.description =
      "Ask about one NexusDash project and review proposed task changes in NexusDash.";
  }
});
edit("mcp", (config) => {
  const server = config.mcpServers.nexusdash;
  const auth = server.extensions["com.openai"].auth;
  server.url = origin + "/mcp";
  auth.authorizationUrl = origin + "/connect/authorize";
  auth.tokenUrl = origin + "/oauth/token";
  if (extra.includes("--chat")) auth.baseScopes.push("task:execute");
  if (extra.includes("--writes")) auth.baseScopes.push("task:write");
  if (extra.includes("--meetings")) auth.baseScopes.push("meeting:read");
  if (target === "preview") {
    config.mcpServers["nexusdash-preview"] = server;
    delete config.mcpServers.nexusdash;
  }
});
console.log(out);
