import { readFile } from "node:fs/promises";

export function parseFlags(args, spec) {
  const booleans = new Set(spec.booleans ?? []);
  const strings = new Set(spec.strings ?? []);
  const arrays = new Set(spec.arrays ?? []);
  const flags = {};
  const positionals = [];

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (token === "--") {
      positionals.push(...args.slice(index + 1));
      break;
    }
    if (token === "-h" || token === "--help") {
      flags.help = true;
      continue;
    }
    if (token.startsWith("--")) {
      const name = token.slice(2);
      if (booleans.has(name)) {
        flags[name] = true;
        continue;
      }
      if (strings.has(name) || arrays.has(name)) {
        const value = args[index + 1];
        if (value === undefined || value.startsWith("--")) {
          throw new Error(`Option --${name} requires a value`);
        }
        if (arrays.has(name)) {
          (flags[name] ??= []).push(value);
        } else {
          if (flags[name] !== undefined) {
            throw new Error(`Duplicate option --${name}`);
          }
          flags[name] = value;
        }
        index += 1;
        continue;
      }
      throw new Error(`Unknown option: ${token}`);
    }
    positionals.push(token);
  }

  return { flags, positionals };
}

export function splitList(value) {
  return String(value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function csvFlag(flags, name) {
  return flags[name] === undefined ? undefined : splitList(flags[name]);
}

export function repeatedFlag(flags, name) {
  return flags[name] === undefined ? undefined : flags[name].flatMap(splitList);
}

export async function readJsonFile(filePath, label = "JSON body") {
  const raw = (await readFile(filePath, "utf8")).trim();
  if (!raw) {
    throw new Error(`${label} file ${filePath} is empty`);
  }
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(
      `${label} file ${filePath} is not valid JSON: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

export function parseJsonValue(raw, label = "JSON body") {
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(
      `${label} is not valid JSON: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

export function parseActorReference(value) {
  const match = /^(human|agent):(.+)$/.exec(String(value ?? "").trim());
  if (!match) {
    throw new Error(
      `Actor reference must be formatted as "human:<id>" or "agent:<id>" (received "${value}")`
    );
  }
  return { kind: match[1], id: match[2].trim() };
}

export function parseIntegerFlag(value, name, { min, max } = {}) {
  if (!/^-?\d+$/.test(String(value ?? "").trim())) {
    throw new Error(`--${name} must be an integer`);
  }
  const parsed = Number.parseInt(value, 10);
  if (min !== undefined && parsed < min) {
    throw new Error(`--${name} must be at least ${min}`);
  }
  if (max !== undefined && parsed > max) {
    throw new Error(`--${name} must be at most ${max}`);
  }
  return parsed;
}

export function formatTimestamp(value) {
  if (!value) return "unknown time";
  return value;
}

export function renderJson(value) {
  return JSON.stringify(value, null, 2);
}

export function requirePositional(positionals, index, message) {
  const value = positionals[index];
  if (value === undefined || value === "") {
    throw new Error(message);
  }
  return value;
}
