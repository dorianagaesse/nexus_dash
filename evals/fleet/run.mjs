import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { connect, model } from "./codex.mjs";
import { development, holdout } from "./cases.mjs";
import { simulate } from "./simulate.mjs";

const [split, stages, repeats = "3", jobs = "4", resume] = process.argv.slice(2);
const groups = { development, holdout };
const variants = ["baseline", "prompt", "workflow", "tools", "concise"];
const selected = stages?.split(",") ?? [];
if (!Object.hasOwn(groups, split) || !selected.length || selected.some(v => !variants.includes(v))
    || !/^[1-9]$/.test(repeats) || !/^[1-6]$/.test(jobs)) {
  throw Error("Usage: node evals/fleet/run.mjs development|holdout baseline[,prompt,workflow,tools,concise] [repeats 1-9] [jobs 1-6]");
}
const read = file => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
function context(stage) {
  const local = variants.indexOf(stage) >= 2;
  const source = file => local ? read(join(process.env.FLEET_WORKFLOW_ROOT || ".", file))
    : execFileSync("git", ["show", "e93218f5208236fde49a935c337b9afbe57695be:" + file], { encoding: "utf8" });
  const system = read("evals/fleet/system.md") + (stage === "baseline" ? "" : read("evals/fleet/guidance.md"))
    + (stage === "concise" ? read("evals/fleet/output.md") : "");
  const instructions = "# AGENTS.md\n" + source("AGENTS.md") + "\n# NexusDash skill\n" + source("packages/nd-cli/skill/SKILL.md");
  return { system, instructions };
}
const contexts = new Map(selected.map(stage => [stage, context(stage)]));
const simulator = read("evals/fleet/simulate.mjs");
const queue = [];
for (let repeat = 1; repeat <= Number(repeats); repeat++) {
  for (const c of groups[split]) {
    for (const stage of (repeat % 2 ? selected : selected.toReversed())) queue.push({ c, stage, repeat });
  }
}
mkdirSync(".tmp/fleet", { recursive: true });
const out = resume ?? ".tmp/fleet/" + split + "-" + Date.now() + ".jsonl";
function trial(c, stage) {
  const sim = simulate(c, variants.indexOf(stage) >= 3);
  const ctx = contexts.get(stage);
  const digest = createHash("sha256").update(JSON.stringify([ctx, sim.tools, c, simulator])).digest("hex");
  return { sim, ctx, digest };
}
const priorVersions = new Set();
if (resume) {
  if (!/^\.tmp\/fleet\/(development|holdout)-\d+\.jsonl$/.test(resume)) throw Error("Invalid resume path");
  for (const line of read(resume).trim().split("\n")) {
    const row = JSON.parse(line);
    priorVersions.add(row.version);
    const index = queue.findIndex(q => q.c.id === row.id && q.stage === row.stage && q.repeat === row.repeat);
    if (index < 0 || row.model !== model || row.split !== split || trial(queue[index].c, row.stage).digest !== row.digest)
      throw Error("Duplicate or incompatible resume data");
    queue.splice(index, 1);
  }
}
const client = connect();
const timer = setTimeout(client.stop, 240_000);
try {
  const version = await client.init();
  if (priorVersions.size && (priorVersions.size !== 1 || !priorVersions.has(version)))
    throw Error("Different Codex version in resume file");
  console.log({ version, model, out, trials: queue.length });
  while (queue.length) {
    timer.refresh();
    const quota = await client.quota();
    console.log(quota);
    if (!quota.length || quota.some(w => !(w.remaining > 25))) throw Error("Quota unavailable or reserve reached");
    await Promise.all(queue.splice(0, Number(jobs)).map(async ({ c, stage, repeat }) => {
      const { sim, ctx, digest } = trial(c, stage);
      const { usage, answer, ms } = await client.run({ ...ctx, ...sim, prompt: c.prompt });
      if (!usage?.totalTokens || !answer) throw Error("Incomplete telemetry or response");
      const row = { version, model, split, stage, repeat, id: c.id, digest, ms, usage, ...sim.grade(answer) };
      appendFileSync(out, JSON.stringify(row) + "\n");
      console.log(c.id, stage, repeat, row.pass, row.errors, row.interventions, ms, usage.totalTokens);
    }));
  }
  console.log(await client.quota());
} finally {
  clearTimeout(timer);
  client.stop();
}
