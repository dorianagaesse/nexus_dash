// Run from the repository root with Node 24, npm ci and the base commit available.
// Times the full filter hook through production React, excluding card rendering and I/O.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { JSDOM } from "jsdom";

process.env.NODE_ENV = "production";
const { window } = new JSDOM();
Object.assign(globalThis, { window, document: window.document });
const { createElement } = await import("react");
const { createRoot } = await import("react-dom/client");
const { flushSync } = await import("react-dom");

const file = "components/kanban/hooks/use-kanban-filters.ts";
const base = "e93218f5208236fde49a935c337b9afbe57695be";
const source = execFileSync("git", ["show", base + ":" + file], { encoding: "utf8" });
const current = new URL("../" + file, import.meta.url);
const original = current.href + "?original";
const utils = "components/kanban/kanban-filter-utils.ts";
const oldUtils = new URL("../" + utils + "?original", import.meta.url).href;
const oldSource = execFileSync("git", ["show", base + ":" + utils], { encoding: "utf8" });
registerHooks({
  resolve(name, context, next) {
    if (context.parentURL === original && name + ".ts" === "@/" + utils) return next(oldUtils, context);
    return next(name.startsWith("@/") ? new URL("../" + name.slice(2) + ".ts", import.meta.url).href : name, context);
  },
  load(url, context, next) {
    if (url !== original && url !== oldUtils) return next(url, context);
    return { shortCircuit: true, format: "module", source: stripTypeScriptTypes(url === original ? source : oldSource) };
  },
});
const before = (await import(original)).useKanbanFilters;
const after = (await import(current)).useKanbanFilters;

function fixture(count) {
  const tasks = Array.from({ length: count }, (_, i) => ({
    id: String((i * 73) % count), reference: "ND-" + i, status: "Backlog",
    title: "Test task #" + i, description: "Action ".repeat(30),
    labels: ["release", "soon", "bug", "Needs review"], epic: null,
    blockedFollowUps: [], assignee: null, attachments: [], relatedTasks: [], commentCount: 0, archivedAt: null,
  }));
  return {
    projectId: "example", localEpicOptions: [], archivedDoneTasks: [],
    columns: { Backlog: tasks, "In Progress": [], Blocked: [], Done: [] },
  };
}

function measure(useFilters, props) {
  let result;
  function Board(input) {
    result = useFilters(input);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const elapsed = (run) => {
    const start = performance.now();
    flushSync(run);
    return performance.now() - start;
  };
  const render = (input) => elapsed(() => root.render(createElement(Board, input)));
  const mount = render(props);
  const backlog = props.columns.Backlog.slice();
  backlog[0] = { ...backlog[0], title: "Updated" };
  const updated = { ...props, columns: { ...props.columns, Backlog: backlog } };
  const edit = render(updated);
  assert.equal(result.allTasks[0].title, "Updated");
  assert.equal(result.visibleColumns.Backlog, backlog);
  const activate = elapsed(() => result.setTaskSearchQuery("a"));
  assert.equal(result.hasActiveFilters, true);
  const typing = elapsed(() => result.setTaskSearchQuery("ab"));
  const revalidate = render(props);
  const refresh = render(structuredClone(props));
  root.unmount(); // Cancel the search during its 200 ms debounce.
  return { mount, edit, activate, typing, revalidate, refresh };
}

console.log(process.version, Intl.DateTimeFormat().resolvedOptions().locale, base);
for (const count of [100, 1000, 10000]) {
  const props = fixture(count);
  const samples = new Map([[before, []], [after, []]]);
  for (const hook of samples.keys()) measure(hook, props);
  for (let i = 0; i < 10; i++) {
    for (const hook of i % 2 ? [before, after] : [after, before]) {
      samples.get(hook).push(measure(hook, props));
    }
  }
  for (const step of Object.keys(samples.get(before)[0])) {
    const median = (hook) => {
      const ms = samples.get(hook).map((sample) => sample[step]).sort((a, b) => a - b);
      return ((ms[4] + ms[5]) / 2).toFixed(3);
    };
    console.log(count, step, median(before), "->", median(after), "ms");
  }
}
window.close();
