import { readFileSync } from "node:fs";
import { development, holdout } from "./cases.mjs";

export function summarize(rows) {
  if (!rows.length) throw Error("No measurements");
  if (new Set(rows.map(r => JSON.stringify([r.model, r.version]))).size !== 1)
    throw Error("Mixed model or Codex version");
  const groups = Object.groupBy(rows, r => r.split + "/" + r.stage);
  return Object.entries(groups).map(([group, trials]) => {
    const cases = { development, holdout }[trials[0].split];
    const max = Math.max(...trials.map(t => t.repeat));
    const keys = new Set(trials.map(t => t.id + "/" + t.repeat));
    for (const repeated of Object.values(Object.groupBy(trials, t => t.id))) {
      if (!repeated[0].digest || new Set(repeated.map(t => t.digest)).size !== 1)
        throw Error("Missing or inconsistent fixture digest in " + group);
    }
    if (keys.size !== trials.length || trials.length !== cases.length * max ||
        trials.some(t => !cases.some(c => c.id === t.id) || !Number.isInteger(t.repeat) || t.repeat < 1))
      throw Error("Duplicate or incomplete trials in " + group);
    const sum = fn => trials.reduce((total, t) => total + Number(fn(t)), 0);
    const times = trials.map(t => t.ms).sort((a, b) => a - b);
    const failures = trials.filter(t => !t.pass).map(t => t.id);
    return {
      group, trials: trials.length, passes: sum(t => t.pass),
      percent: +(100 * sum(t => t.pass) / trials.length).toFixed(1),
      resolved: sum(t => t.resolved),
      tokens: sum(t => t.usage.totalTokens), cached: sum(t => t.usage.cachedInputTokens),
      meanMs: Math.round(sum(t => t.ms) / trials.length),
      medianMs: (times[Math.floor((times.length - 1) / 2)] + times[Math.floor(times.length / 2)]) / 2,
      help: sum(t => t.interventions), excess: sum(t => t.excess),
      failures: Object.fromEntries([...new Set(failures)].map(id => [id, failures.filter(f => f === id).length])),
    };
  });
}

if (import.meta.main) {
  const rows = process.argv.slice(2).flatMap(file =>
    readFileSync(file, "utf8").trim().split(/\r?\n/).map(line => JSON.parse(line)));
  console.log(JSON.stringify(summarize(rows), null, 2));
}
