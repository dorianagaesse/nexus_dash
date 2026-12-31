import {
  parseFlags,
  parseJsonValue,
  readJsonFile,
  renderJson,
  requirePositional,
} from "../args.mjs";

export async function runProjectCommand(args, context) {
  const { flags } = parseFlags(args, { booleans: ["json"], strings: ["profile"] });
  if (flags.help) {
    context.writeOut("Usage: nd project show [--json] [--profile NAME]");
    return 0;
  }
  const result = await context.requestFor(flags.profile)({
    method: "GET",
    path: "",
  });
  const project = result.data?.project;
  if (flags.json) {
    context.writeOut(renderJson({ project }));
    return 0;
  }
  const stats = project?.stats ?? {};
  context.writeOut(`${project?.name ?? "Project"} (${project?.id ?? ""})`);
  if (project?.description) {
    context.writeOut(project.description);
  }
  context.writeOut(
    `Tasks: ${stats.trackedTasks ?? 0} tracked · ${stats.openTasks ?? 0} open · ${stats.completedTasks ?? 0} done · ${stats.contextCards ?? 0} context cards`
  );
  return 0;
}

export async function runActorsCommand(args, context) {
  const [subcommand, ...rest] = args;
  const usage = "Usage: nd actors search [query] [--json] [--profile NAME]";
  if (subcommand === "--help" || subcommand === "-h") {
    context.writeOut(usage);
    return 0;
  }
  if (subcommand && subcommand !== "search") {
    throw new Error(`Unknown actors subcommand "${subcommand}". Run "nd actors search".`);
  }
  const { flags, positionals } = parseFlags(rest, {
    booleans: ["json"],
    strings: ["profile"],
  });
  if (flags.help) {
    context.writeOut(usage);
    return 0;
  }
  const query = positionals.join(" ").trim();
  const suffix = query ? `?query=${encodeURIComponent(query)}` : "";
  const result = await context.requestFor(flags.profile)({
    method: "GET",
    path: `actors/search${suffix}`,
  });
  const actors = result.data?.actors ?? [];
  if (flags.json) {
    context.writeOut(renderJson({ actors }));
    return 0;
  }
  if (!actors.length) {
    context.writeOut("No matching actors.");
    return 0;
  }
  for (const actor of actors) {
    const detail = [
      actor.kind,
      actor.status,
      actor.isAssignable ? "assignable" : "not assignable",
    ].join(", ");
    context.writeOut(
      `${actor.displayName}  (${actor.id})  [${detail}]`
    );
  }
  return 0;
}

const API_METHODS = new Set(["GET", "POST", "PATCH", "DELETE"]);

export async function runApiCommand(args, context) {
  const { flags, positionals } = parseFlags(args, {
    booleans: ["compact"],
    strings: ["profile", "body", "body-file"],
  });
  if (flags.help) {
    context.writeOut(
      "Usage: nd api <GET|POST|PATCH|DELETE> <path> [--body JSON | --body-file FILE] [--profile NAME]"
    );
    return 0;
  }
  const method = requirePositional(
    positionals,
    0,
    "HTTP method is required: nd api <GET|POST|PATCH|DELETE> <path>"
  ).toUpperCase();
  if (!API_METHODS.has(method)) {
    throw new Error(`Unsupported method "${method}". Use GET, POST, PATCH, or DELETE.`);
  }
  const path = requirePositional(
    positionals,
    1,
    "API path is required: nd api <METHOD> <path>"
  );
  if (flags.body !== undefined && flags["body-file"] !== undefined) {
    throw new Error("Pass either --body or --body-file, not both");
  }
  const body =
    flags.body !== undefined
      ? parseJsonValue(flags.body, "--body")
      : flags["body-file"] !== undefined
        ? await readJsonFile(flags["body-file"], "Body")
        : undefined;

  const result = await context.requestFor(flags.profile)({
    method,
    path,
    ...(body === undefined ? {} : { body }),
  });
  context.writeOut(
    flags.compact ? JSON.stringify(result.data ?? null) : renderJson(result.data ?? null)
  );
  return 0;
}
