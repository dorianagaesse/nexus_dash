import { parseFlags, parseIntegerFlag, renderJson } from "../args.mjs";

const ATTENTION_HELP = `Usage:
  nd attention mentions [--artifact-type task_comment|task|meeting_todo] [--since ISO] [--until ISO] [--limit N] [--order asc|desc] [--cursor C] [--json]
  nd attention assignments [--state active|completed] [--artifact-type task|meeting_todo] [--since ISO] [--until ISO] [--limit N] [--order asc|desc] [--cursor C] [--json]
Both accept --profile NAME.`;

function buildQuery(flags, { assignments }) {
  const params = new URLSearchParams();
  const artifactTypes = assignments
    ? new Set(["task", "meeting_todo"])
    : new Set(["task_comment", "task", "meeting_todo"]);
  if (flags["artifact-type"] !== undefined) {
    if (!artifactTypes.has(flags["artifact-type"])) {
      throw new Error(
        `--artifact-type must be one of ${[...artifactTypes].join(", ")}`
      );
    }
    params.set("artifactType", flags["artifact-type"]);
  }
  if (flags.state !== undefined) {
    if (assignments && flags.state !== "active" && flags.state !== "completed") {
      throw new Error("--state must be active or completed");
    }
    params.set("state", flags.state);
  }
  if (flags.since !== undefined) params.set("since", flags.since);
  if (flags.until !== undefined) params.set("until", flags.until);
  if (flags.limit !== undefined) {
    params.set(
      "limit",
      String(parseIntegerFlag(flags.limit, "limit", { min: 1, max: 100 }))
    );
  }
  if (flags.order !== undefined) {
    if (flags.order !== "asc" && flags.order !== "desc") {
      throw new Error("--order must be asc or desc");
    }
    params.set("order", flags.order);
  }
  if (flags.cursor !== undefined) params.set("cursor", flags.cursor);
  const query = params.toString();
  return query ? `?${query}` : "";
}

function formatItem(item) {
  const state = item.currentState?.assignmentState ?? item.currentState?.status;
  const artifact =
    item.artifact?.type === "task_comment"
      ? item.artifact.taskTitle
      : item.artifact?.title ?? item.artifact?.content ?? "";
  return `${item.occurredAt ?? "unknown time"}  [${item.eventType}${state ? `/${state}` : ""}]  ${item.summary ?? artifact}  (${item.id})`;
}

export async function runAttentionCommand(args, context) {
  const [subcommand, ...rest] = args;
  if (!subcommand || subcommand === "--help" || subcommand === "-h") {
    context.writeOut(ATTENTION_HELP);
    return 0;
  }
  if (subcommand !== "mentions" && subcommand !== "assignments") {
    throw new Error(
      `Unknown attention feed "${subcommand}". Use mentions or assignments.`
    );
  }
  const { flags } = parseFlags(rest, {
    booleans: ["json"],
    strings: [
      "artifact-type",
      "state",
      "since",
      "until",
      "limit",
      "order",
      "cursor",
      "profile",
    ],
  });
  if (flags.help) {
    context.writeOut(ATTENTION_HELP);
    return 0;
  }
  const query = buildQuery(flags, { assignments: subcommand === "assignments" });
  const result = await context.requestFor(flags.profile)({
    method: "GET",
    path: `agent-attention/${subcommand}${query}`,
  });
  const items = result.data?.items ?? [];
  if (flags.json) {
    context.writeOut(renderJson(result.data));
    return 0;
  }
  if (!items.length) {
    context.writeOut(`No ${subcommand} recorded.`);
    return 0;
  }
  for (const item of items) {
    context.writeOut(formatItem(item));
  }
  if (result.data?.nextCursor) {
    context.writeOut(`Next cursor: ${result.data.nextCursor}`);
  }
  return 0;
}
