import assert from "node:assert/strict";
import { getEncoding } from "js-tiktoken";
import { cases, phases, select, filters } from "./cases.mjs";
import { formatTaskSummaryLine } from "../../packages/nd-cli/src/format.mjs";

const encoding = getEncoding("o200k_base");
const count = (value) =>
  encoding.encode(typeof value === "string" ? value : JSON.stringify(value)).length;
const expected = {
  lookup: "Task 1",
  list: Array.from({ length: 20 }, (_, i) => "ND-" + (i + 1)),
  overdue: Object.fromEntries(
    Object.entries(Object.groupBy(select({ overdue: true }), (t) => t.epic + "/" + t.assignee)).map(
      ([key, v]) => [key, v.length]
    )
  ),
  milestones: phases.map((p) => ({
    phase: p.title,
    refs: select({ status: "Blocked", overdue: true })
      .filter((t) => p.epics.includes(t.epic))
      .map((t) => t.reference),
  })),
  empty: 0,
};
let id = 0;
async function request(method, params = {}) {
  const res = await fetch("http://127.0.0.1:8793/mcp", {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }),
  });
  assert.equal(res.status, 200);
  const msg = await res.json();
  assert.equal(msg.id, id);
  return msg;
}
assert.equal(
  (
    await request("initialize", {
      protocolVersion: "2025-11-25",
      capabilities: {},
      clientInfo: { name: "benchmark", version: "0.1" },
    })
  ).result.serverInfo.name,
  "nd-synthetic"
);
const [tool, baseline] = (await request("tools/list")).result.tools;
assert.equal(baseline.name, "compact_read");
assert.ok(baseline.annotations.readOnlyHint);
function answer(name, { tasks, phases }) {
  switch (name) {
    case "lookup":
      return tasks[0].title;
    case "list":
      return tasks.map((t) => t.reference);
    case "empty":
      return tasks.length;
    case "overdue": {
      const counts = {};
      for (const t of tasks) {
        const key = t.epic + "/" + t.assignee;
        counts[key] = (counts[key] ?? 0) + 1;
      }
      return counts;
    }
    case "milestones":
      return phases.map((p) => ({
        phase: p.title,
        refs: tasks.filter((t) => p.epics.includes(t.epic)).map((t) => t.reference),
      }));
    default:
      throw Error("unknown question");
  }
}
assert.ok(tool.annotations.readOnlyHint);
assert.equal(
  (
    await request("tools/call", {
      name: tool.name,
      arguments: { scenario: "list", code: "unsupported" },
    })
  ).error.code,
  -32602
);
for (const [name, code] of Object.entries(cases)) {
  const times = [],
    baselineTimes = [];
  let compact;
  let payload;
  for (let i = 0; i < 6; i++) {
    if (Object.hasOwn(expected, name)) {
      const before = performance.now();
      compact = (
        await request("tools/call", { name: baseline.name, arguments: { scenario: name } })
      ).result.structuredContent;
      baselineTimes.push(Math.round(performance.now() - before));
      assert.deepEqual(answer(name, compact), expected[name]);
    }
    const start = performance.now();
    const { result } = await request("tools/call", {
      name: tool.name,
      arguments: { scenario: name },
    });
    payload = result.structuredContent;
    times.push(Math.round(performance.now() - start));
    if (Object.hasOwn(expected, name)) {
      assert.ok(!result.isError, name);
      assert.deepEqual(payload.result, expected[name]);
    } else {
      assert.equal(result.isError, true, name);
      assert.equal(result.content[0].text, "denied");
      assert.equal(payload, undefined);
    }
  }
  if (!payload) {
    console.log(name, "denied");
    continue;
  }
  // Compare one structured payload per call. The CLI column remains a projection.
  const rows = select(filters[name]);
  const aggregate = ["overdue", "milestones"].includes(name);
  const extra = name === "milestones" ? count(phases) : 0;
  const cli = aggregate
    ? count(rows) + extra
    : count(rows.map((t, i) => formatTaskSummaryLine({ ...t, id: "synthetic-" + i })).join("\n"));
  const [first, ...rest] = times;
  rest.sort((a, b) => a - b);
  console.log({
    name,
    cli,
    compact: count(compact),
    compactMedian: baselineTimes.slice(1).sort((a, b) => a - b)[2],
    compactMax: Math.max(...baselineTimes.slice(1)),
    workerResult: count(payload),
    workerInputAndResult: count(code) + count(payload),
    workerReads: payload.calls,
    first,
    median: rest[2],
    max: rest[4],
  });
}
