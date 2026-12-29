// From the repository root with Node 24 and the base commit available:
// node scripts/benchmark-task-deadlines.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";

const file = "lib/task-deadline.ts";
const base = "e93218f5208236fde49a935c337b9afbe57695be";

async function loadFormatter(source) {
  const js = stripTypeScriptTypes(source);
  const { formatTaskDeadlineForDisplay } = await import(`data:text/javascript,${encodeURIComponent(js)}`);
  return formatTaskDeadlineForDisplay;
}

const before = await loadFormatter(execFileSync("git", ["show", `${base}:${file}`], {
  encoding: "utf8",
}));
const after = await loadFormatter(readFileSync(file, "utf8"));

function median(samples) {
  const sorted = samples.toSorted((a, b) => a - b);
  const mid = sorted.length / 2;
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

console.log(process.version, Intl.DateTimeFormat().resolvedOptions().locale, base);
for (const count of [50, 500, 2500]) {
  const dates = Array.from({ length: count }, (_, day) =>
    new Date(Date.UTC(2026, 0, day + 1)).toISOString().slice(0, 10)
  );
  const render = (format) => dates.map((date) => format(date));
  const expected = render(before);
  assert.deepEqual(render(after), expected);
  await Promise.resolve();

  const baseline = [];
  const candidate = [];
  function measure(format, samples) {
    const start = performance.now();
    const labels = render(format);
    samples.push(performance.now() - start);
    assert.deepEqual(labels, expected);
  }

  for (let pass = 0; pass < 10; pass++) {
    if (pass % 2 === 0) measure(before, baseline);
    measure(after, candidate);
    if (pass % 2 !== 0) measure(before, baseline);
    // Let the synchronous batch finish before measuring another render.
    await Promise.resolve();
  }
  const oldMs = median(baseline);
  const newMs = median(candidate);
  console.log(`${count} labels: ${oldMs.toFixed(3)} ms -> ${newMs.toFixed(3)} ms (${(oldMs / newMs).toFixed(2)}x)`);
}
