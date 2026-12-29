import assert from "node:assert/strict";
import { getEncoding } from "js-tiktoken";
import { cases, phases, select } from "./cases.mjs";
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
for (const [name, code] of Object.entries(cases)) {
  const times = [];
  let payload;
  for (let i = 0; i < 6; i++) {
    const start = performance.now();
    const res = await fetch("http://127.0.0.1:8793/" + name, { method: "POST" });
    payload = await res.json();
    times.push(Math.round(performance.now() - start));
    if (Object.hasOwn(expected, name)) {
      assert.equal(res.status, 200, name);
      assert.deepEqual(payload.result, expected[name]);
    } else {
      assert.equal(res.status, 403, name);
      assert.equal(payload.denied, true);
    }
  }
  if (payload.denied) {
    console.log(name, "denied");
    continue;
  }
  // Lower-bound payload estimates assuming equivalent filtering on all paths.
  const rows = select(
    {
      lookup: { take: 1 },
      list: { take: 20 },
      overdue: { overdue: true },
      milestones: { status: "Blocked", overdue: true },
      empty: { status: "Done" },
    }[name]
  );
  const aggregate = ["overdue", "milestones"].includes(name);
  const extra = name === "milestones" ? count(phases) : 0;
  const compact = rows.map(({ reference, title, status, epic, assignee }) =>
    aggregate ? { reference, title, status, epic, assignee } : { reference, title, status }
  );
  const cli = aggregate
    ? count(rows) + extra
    : count(rows.map((t, i) => formatTaskSummaryLine({ ...t, id: "synthetic-" + i })).join("\n"));
  const [first, ...rest] = times;
  rest.sort((a, b) => a - b);
  console.log({
    name,
    cli,
    compact: count(compact) + extra,
    workerInputAndResult: count(code) + count(payload.result),
    workerReads: payload.calls,
    first,
    median: rest[2],
    max: rest[4],
  });
}
