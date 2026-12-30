// Run from the repository root with Node 24, npm ci and the base commit available.
// Times production React static rendering only. Both responsive layouts are rendered.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { compileFunction } from "node:vm";

process.env.NODE_ENV = "production";
const require = createRequire(import.meta.url);
const ts = require("typescript");
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

// Compile both copies of the grid and its local dependencies outside the timer.
// The pinned revision lets us compare the actual component without switching branches.
function loadGrid(ref) {
  function load(file) {
    const source = ref
      ? execFileSync("git", ["show", ref + ":" + file], { encoding: "utf8" })
      : readFileSync(file, "utf8");
    const { outputText } = ts.transpileModule(source, {
      fileName: file,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ESNext,
        jsx: ts.JsxEmit.ReactJSX,
      },
    });
    const exports = {};
    const resolve = (name) => name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name);
    compileFunction(outputText, ["require", "exports"], { filename: file })(resolve, exports);
    return exports;
  }
  return load("components/calendar-panel/calendar-week-grid.tsx").CalendarWeekGrid;
}

function fixture(count) {
  const weekDays = Array.from({ length: 7 }, (_, i) => new Date(2026, 0, 5 + i));
  const eventsByDay = new Map(weekDays.map((day) => [
    "2026-01-" + String(day.getDate()).padStart(2, "0"), { timed: [], allDay: [] },
  ]));
  const buckets = [...eventsByDay.values()];
  for (let i = 0; i < count; i++) {
    // All events are in the visible local window. Half have a compact desktop card.
    const start = new Date(2026, 0, 5 + i % 7, 8 + Math.floor(i / 7) % 9, (i % 4) * 15);
    const end = new Date(start.getTime() + (i % 2 ? 30 : 60) * 60000);
    buckets[i % 7].timed.push({
      id: String(i), summary: "Event " + i, start: start.toISOString(), end: end.toISOString(),
      calendarSourceId: "primary", calendarName: "Work", accountLabel: "Account",
      isAllDay: false, writable: true,
    });
  }
  return { weekDays, eventsByDay, eventsCount: count, canWrite: false };
}

const before = loadGrid("e93218f5208236fde49a935c337b9afbe57695be");
const after = loadGrid();
const { locale, timeZone } = Intl.DateTimeFormat().resolvedOptions();
console.log(process.version, locale, timeZone);
for (const count of [28, 500]) {
  const props = fixture(count);
  const render = (Grid) => renderToStaticMarkup(createElement(Grid, props));
  const expected = render(before);
  assert.equal(expected.match(/<article/g).length, count * 2);
  assert.ok(render(after) === expected, "Markup changed");

  const samples = new Map([[before, []], [after, []]]);
  for (let i = 0; i < 10; i++) {
    for (const Grid of i % 2 ? [before, after] : [after, before]) {
      const start = performance.now();
      const html = render(Grid);
      samples.get(Grid).push(performance.now() - start);
      assert.ok(html === expected, "Markup changed");
    }
  }
  function median(Grid) {
    const sorted = samples.get(Grid).toSorted((a, b) => a - b);
    return (sorted[4] + sorted[5]) / 2;
  }
  const beforeMs = median(before);
  const afterMs = median(after);
  console.log({ count, beforeMs, afterMs, speedup: beforeMs / afterMs });
}
