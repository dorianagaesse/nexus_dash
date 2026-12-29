// Optional, local-only signature screen. No child processes, model or raw output.
import { createReadStream } from "node:fs";
import { opendir } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";

const signatures = {
  disconnected: /No NexusDash identity is connected/i,
  parser: /ParserError|MissingArgument/,
  path: /os error [23]\)|file does not exist|file not found/i,
  unread: /has not been read yet|must read the file before/i,
  modified: /modified since read|modified since it was read/i,
  ambiguous: /multiple matches|found \d+ matches of the string/i,
  stale: /patch verification failed|failed to find expected lines|string to replace not found/i,
  encoding: /Unicode(Encode|Decode)Error/,
  strict: /strict mode violation/i,
  json: /JSONDecodeError|JSON\.parse.*SyntaxError/,
  git: /fatal: not a git repository/i,
};

export function outputs(event) {
  const p = event?.payload;
  if (event?.type === "response_item" && ["function_call_output", "custom_tool_call_output"].includes(p?.type))
    return [[p.call_id, p.output]];
  const blocks = event?.message?.content;
  if (event?.type !== "user" || !Array.isArray(blocks)) return [];
  return blocks.filter(b => b?.type === "tool_result" && b.is_error === true)
    .map(b => [b.tool_use_id, b.content]);
}

export async function scan(roots, before) {
  const seen = new Set();
  const report = { files: 0, unreadable: 0, malformed: 0, results: 0, signatures: {} };
  async function file(path) {
    const matched = new Set();
    report.files++;
    for await (const line of createInterface({ input: createReadStream(path), crlfDelay: Infinity })) {
      let event;
      try { event = JSON.parse(line); } catch { report.malformed++; continue; }
      if (before && !(Date.parse(event?.timestamp) < before)) continue;
      for (const [id, value] of outputs(event)) {
        if (typeof id !== "string" || seen.has(id)) continue;
        seen.add(id);
        report.results++;
        const sample = (typeof value === "string" ? value : JSON.stringify(value ?? "")).slice(0, 30000);
        for (const [key, pattern] of Object.entries(signatures)) {
          if (!pattern.test(sample)) continue;
          const item = report.signatures[key] ??= { results: 0, files: 0 };
          item.results++;
          if (!matched.has(key)) item.files++;
          matched.add(key);
        }
      }
    }
  }
  async function walk(root) {
    try {
      for await (const entry of await opendir(root)) {
        if (entry.isSymbolicLink()) continue;
        const path = join(root, entry.name);
        if (entry.isDirectory()) await walk(path);
        else if (entry.isFile() && entry.name.endsWith(".jsonl"))
          await file(path).catch(() => { report.unreadable++; });
      }
    } catch { report.unreadable++; }
  }
  for (const root of roots) await walk(root);
  return report;
}

if (import.meta.main) {
  const [cutoff, ...roots] = process.argv.slice(2);
  const before = Date.parse(cutoff);
  if (!Number.isFinite(before) || !roots.length) throw Error("Provide an ISO cutoff and one or more JSONL directories");
  const report = await scan(roots, before);
  console.log(JSON.stringify(report, null, 2));
  if (report.unreadable || !report.files) process.exitCode = 1;
}
