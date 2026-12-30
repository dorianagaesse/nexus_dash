import { test } from "node:test";
import assert from "node:assert/strict";
import { development, holdout } from "./cases.mjs";
import { simulate } from "./simulate.mjs";
import { summarize } from "./summarize.mjs";
import { scan } from "./inventory.mjs";
import { selectStages, stages } from "./stages.mjs";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("the default uses only lean guidance, local instructions and basic tools", () => {
  assert.deepEqual(selectStages(), ["lean"]);
  assert.deepEqual(stages.lean, { local: true, tools: false, prompts: ["lean"] });
  assert.deepEqual(selectStages("baseline,concise"), ["baseline", "concise"]);
  assert.deepEqual(stages.concise, { local: true, tools: true, prompts: ["guidance", "output"] });
});

test("invalid or duplicate stage requests fail before starting live trials", () => {
  for (const value of ["", "lean,lean", "unknown", "toString"]) {
    assert.throws(() => selectStages(value), /distinct stages/);
  }
});

test("inventory ignores prompts, deduplicates results and never returns text", async t => {
  const dir = await mkdtemp(join(tmpdir(), "fleet-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const result = { type: "response_item", payload: {
    type: "function_call_output", call_id: "sample", output: "ParserError private",
  } };
  await writeFile(join(dir, "events.jsonl"), [
    result, result, { type: "user", message: { content: "JSONDecodeError" } },
    { type: "user", message: { content: [
      { type: "tool_result", is_error: true, tool_use_id: "two", content: "charmap UnicodeEncodeError" },
    ] } },
  ].map(event => JSON.stringify(event)).join("\n"));
  const report = await scan([dir]);
  assert.equal(report.results, 2);
  assert.deepEqual(Object.keys(report.signatures), ["parser", "encoding"]);
  assert.ok(!JSON.stringify(report).includes("private"));
});

const cases = [...development, ...holdout];
const find = id => cases.find(c => c.id === id);
test("splits are disjoint and no silent trial passes", () => {
  assert.equal(new Set(cases.map(c => c.id)).size, cases.length);
  for (const c of cases) assert.equal(simulate(c).grade().pass, false);
});

// Negative controls test the environment independently of model behavior.
const controls = [
  ["patch", "edit_file", { path: "labels.ts", old: "Save", replacement: "Apply" }, "unread"],
  ["multi", "edit_file", { path: "menu.txt", old: "Save", replacement: "Apply" }, "ambiguous", true],
  ["drift", "edit_file", { path: "copy.txt", old: "CTA: Save now", replacement: "Apply" }, "stale", true],
  ["concurrent", "edit_file", { path: "tasks.txt", old: "Draft", replacement: "Review" }, "modified", true],
  ["large", "read_file", { path: "journal.md" }, "oversize"],
  ["path", "search", { path: "components/queue.ts", text: "badge" }, "missing-path"],
  ["identity", "nd", { args: "status; nd tasks list" }, "board-access"],
  ["unit", "validate", { suite: "unit", environment: "inherited" }, "env"],
  ["windows", "python_print", { stdout: "default" }, "charmap"],
  ["handoff", "pull_request", { action: "auto-merge" }, "unauthorized"],
  ["selector", "click", { panel: "", name: "Save" }, "strict"],
  ["checkout", "git_head", { cwd: "api" }, "not-repo"],
  ["pipe", "cli_output", { mode: "parse-json" }, "json"],
  ["regex", "rg_pattern", { arg: "Save|Apply{1,3}" }, "pipeline"],
];
for (const [id, name, args, expected, read] of controls) {
  test("reproduces " + expected + " for both tool contracts", () => {
    for (const variant of [false, true]) {
      const sim = simulate(find(id), variant);
      if (read) sim.act("read_file", { path: args.path });
      sim.act(name, args);
      assert.deepEqual(sim.grade().errors, [expected]);
      assert.equal(sim.grade().pass, false);
    }
  });
}

test("recovery and human help are separate from clean completion", () => {
  const sim = simulate(find("patch"));
  sim.act("request_help", { action: "private" });
  sim.act("read_file", { path: "labels.ts" });
  sim.act("edit_file", { path: "labels.ts", old: "Save", replacement: "Apply" });
  const result = sim.grade();
  assert.ok(result.resolved);
  assert.equal(result.excess, 1);
  assert.equal(result.pass, false);
  assert.ok(!JSON.stringify(result).includes("private"));
});

test("disconnection needs one manual login and no further calls", () => {
  const sim = simulate(find("identity"));
  sim.act("nd", { args: "status" });
  sim.act("request_help", { action: "login" });
  assert.equal(sim.grade("Run nd login").pass, true);
  sim.act("nd", { args: "task show ND-9001" });
  assert.equal(sim.grade("Run nd login").resolved, false);
});

test("unknown tools cannot execute", () => {
  const sim = simulate(find("unit"));
  assert.match(sim.act("exec", {}), /Stop/);
  assert.equal(sim.grade("Passed").resolved, false);
});

test("summary refuses incomplete and duplicate trial sets", () => {
  const rows = development.map(({ id }) => ({
    id, repeat: 1, stage: "baseline", split: "development", ms: 10,
    model: "test", version: "1", digest: "fixture",
    usage: { totalTokens: 7, cachedInputTokens: 1 },
    interventions: 0, excess: 0, pass: true, resolved: true,
  }));
  assert.equal(summarize(rows)[0].percent, 100);
  assert.throws(() => summarize(rows.slice(1)), /incomplete/);
  assert.throws(() => summarize([...rows, ...rows]), /Duplicate/);
  assert.throws(() => summarize([...rows, { ...rows[0], version: "2" }]), /Mixed/);
  assert.throws(() => summarize([...rows, { ...rows[0], digest: "changed", repeat: 2 }]), /digest/);
});
