import { parseFlags, renderJson, requirePositional } from "../args.mjs";

const EPIC_HELP = `Usage:
  nd epics list [--include-archived] [--json] [--profile NAME]
  nd epic show <epicId> [--json] [--profile NAME]
  nd epic create --name NAME --description TEXT [--json] [--profile NAME]
  nd epic update <epicId> [--name NAME] [--description TEXT] [--json] [--profile NAME]
  nd epic delete <epicId> [--json] [--profile NAME]
  nd epic archive <epicId> [--json] [--profile NAME]
  nd epic unarchive <epicId> [--json] [--profile NAME]`;

function formatEpicLine(epic) {
  const archived = epic.archivedAt ? " · archived" : "";
  return `${epic.id}  [${epic.status}]  ${epic.name}  (${epic.progressPercent}% · ${epic.completedTaskCount}/${epic.taskCount} tasks${archived})`;
}

async function findEpic(request, epicId) {
  const result = await request({ method: "GET", path: "epics?includeArchived=true" });
  const epic = (result.data?.epics ?? []).find((entry) => entry.id === epicId);
  if (!epic) {
    throw new Error(`Epic "${epicId}" was not found in the bound project`);
  }
  return epic;
}

export async function runEpicsCommand(args, context) {
  const [subcommand, ...rest] = args;
  if (!subcommand || subcommand === "--help" || subcommand === "-h") {
    context.writeOut(EPIC_HELP);
    return 0;
  }

  if (subcommand === "list") {
    const { flags } = parseFlags(rest, {
      booleans: ["include-archived", "json"],
      strings: ["profile"],
    });
    if (flags.help) {
      context.writeOut("Usage: nd epics list [--include-archived] [--json] [--profile NAME]");
      return 0;
    }
    const suffix = flags["include-archived"] ? "?includeArchived=true" : "";
    const result = await context.requestFor(flags.profile)({
      method: "GET",
      path: `epics${suffix}`,
    });
    const epics = result.data?.epics ?? [];
    if (flags.json) {
      context.writeOut(renderJson({ epics }));
      return 0;
    }
    if (!epics.length) {
      context.writeOut("No epics in this project.");
      return 0;
    }
    for (const epic of epics) {
      context.writeOut(formatEpicLine(epic));
    }
    return 0;
  }

  if (subcommand === "show" || subcommand === "get") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["profile"],
    });
    if (flags.help) {
      context.writeOut("Usage: nd epic show <epicId> [--json] [--profile NAME]");
      return 0;
    }
    const epicId = requirePositional(positionals, 0, "Epic ID is required: nd epic show <epicId>");
    const request = context.requestFor(flags.profile);
    const epic = await findEpic(request, epicId);
    if (flags.json) {
      context.writeOut(renderJson({ epic }));
      return 0;
    }
    context.writeOut(formatEpicLine(epic));
    if (epic.description) {
      context.writeOut(`\n${epic.description}`);
    }
    if (epic.linkedTasks?.length) {
      context.writeOut(`\nLinked tasks (${epic.linkedTasks.length}):`);
      for (const task of epic.linkedTasks) {
        context.writeOut(
          `- ND-${task.referenceNumber}  [${task.status}]  ${task.title}  (${task.id})`
        );
      }
    }
    return 0;
  }

  if (subcommand === "create") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["name", "description", "description-file", "profile"],
    });
    if (flags.help) {
      context.writeOut(
        "Usage: nd epic create --name NAME --description TEXT [--json] [--profile NAME]"
      );
      return 0;
    }
    if (positionals.length) {
      throw new Error(`Unexpected argument "${positionals[0]}" for nd epic create`);
    }
    if (!flags.name?.trim()) {
      throw new Error("--name is required to create an epic");
    }
    const description = flags["description-file"]
      ? await context.readTextFile(flags["description-file"])
      : flags.description;
    if (description === undefined) {
      throw new Error("--description (or --description-file) is required to create an epic");
    }
    const result = await context.requestFor(flags.profile)({
      method: "POST",
      path: "epics",
      body: { name: flags.name.trim(), description },
    });
    const epic = result.data?.epic;
    if (flags.json) {
      context.writeOut(renderJson({ epic }));
    } else {
      context.writeOut(`Created epic ${epic.id}: ${epic.name}`);
    }
    return 0;
  }

  if (subcommand === "update") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["name", "description", "description-file", "profile"],
    });
    if (flags.help) {
      context.writeOut(
        "Usage: nd epic update <epicId> [--name NAME] [--description TEXT] [--json] [--profile NAME]"
      );
      return 0;
    }
    const epicId = requirePositional(
      positionals,
      0,
      "Epic ID is required: nd epic update <epicId>"
    );
    if (flags.name === undefined && flags.description === undefined && !flags["description-file"]) {
      throw new Error("Provide --name, --description, or --description-file to update an epic");
    }
    const request = context.requestFor(flags.profile);
    const current = await findEpic(request, epicId);
    const description = flags["description-file"]
      ? await context.readTextFile(flags["description-file"])
      : flags.description;
    const result = await request({
      method: "PATCH",
      path: `epics/${epicId}`,
      body: {
        name: flags.name?.trim() ?? current.name,
        description: description ?? current.description ?? "",
      },
    });
    const epic = result.data?.epic;
    if (flags.json) {
      context.writeOut(renderJson({ epic }));
    } else {
      context.writeOut(formatEpicLine(epic));
    }
    return 0;
  }

  if (subcommand === "delete") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["profile"],
    });
    if (flags.help) {
      context.writeOut("Usage: nd epic delete <epicId> [--json] [--profile NAME]");
      return 0;
    }
    const epicId = requirePositional(
      positionals,
      0,
      "Epic ID is required: nd epic delete <epicId>"
    );
    const result = await context.requestFor(flags.profile)({
      method: "DELETE",
      path: `epics/${epicId}`,
    });
    if (flags.json) {
      context.writeOut(renderJson(result.data));
    } else {
      context.writeOut(`Deleted epic ${epicId}.`);
    }
    return 0;
  }

  if (subcommand === "archive" || subcommand === "unarchive") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["profile"],
    });
    if (flags.help) {
      context.writeOut(
        `Usage: nd epic ${subcommand} <epicId> [--json] [--profile NAME]`
      );
      return 0;
    }
    const epicId = requirePositional(
      positionals,
      0,
      `Epic ID is required: nd epic ${subcommand} <epicId>`
    );
    const result = await context.requestFor(flags.profile)({
      method: subcommand === "archive" ? "POST" : "DELETE",
      path: `epics/${epicId}/archive`,
    });
    const epic = result.data?.epic;
    if (flags.json) {
      context.writeOut(renderJson({ epic }));
    } else {
      context.writeOut(
        `${subcommand === "archive" ? "Archived" : "Restored"} epic ${epicId}.`
      );
    }
    return 0;
  }

  throw new Error(`Unknown epic subcommand "${subcommand}". Run "nd epics --help".`);
}
