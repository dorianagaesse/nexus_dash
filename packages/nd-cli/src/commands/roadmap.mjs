import {
  csvFlag,
  parseFlags,
  parseIntegerFlag,
  renderJson,
  requirePositional,
} from "../args.mjs";

const ROADMAP_HELP = `Usage:
  nd roadmap show [--json] [--profile NAME]
  nd roadmap phase create --title TITLE [--description TEXT] [--target-date YYYY-MM-DD] [--status planned|active|reached]
  nd roadmap phase update <phaseId> [--title TITLE] [--description TEXT] [--target-date DATE] [--status STATE]
  nd roadmap phase delete <phaseId>
  nd roadmap phase reorder --ids ID[,ID...]
  nd roadmap event create <phaseId> --title TITLE [--description TEXT] [--target-date DATE] [--status STATE]
  nd roadmap event update <eventId> [--title TITLE] [--description TEXT] [--target-date DATE] [--status STATE]
  nd roadmap event delete <eventId>
  nd roadmap event reorder <phaseId> --ids ID[,ID...]
  nd roadmap event move <eventId> --phase <phaseId> --index N
All commands accept --json and --profile NAME.`;

const STATUSES = new Set(["planned", "active", "reached"]);

function readStatus(flags) {
  if (flags.status === undefined) return undefined;
  const status = flags.status.trim().toLowerCase();
  if (!STATUSES.has(status)) {
    throw new Error(`--status must be one of planned, active, or reached`);
  }
  return status;
}

function readContent(changes, flags) {
  if (flags["description-file"]) {
    changes.description = flags["description-file"];
  } else if (flags.description !== undefined) {
    changes.description = flags.description;
  }
  if (flags["clear-description"]) {
    changes.description = null;
  }
  if (flags["target-date"] !== undefined) {
    changes.targetDate = flags["target-date"];
  }
  if (flags["clear-target-date"]) {
    changes.targetDate = null;
  }
  const status = readStatus(flags);
  if (status !== undefined) {
    changes.status = status;
  }
  return changes;
}

function formatEventLine(event) {
  const date = event.targetDate ? ` · ${event.targetDate}` : "";
  return `  - ${event.id}  [${event.status}]  ${event.title}${date}`;
}

export async function runRoadmapCommand(args, context) {
  const [subcommand, ...rest] = args;
  if (!subcommand || subcommand === "--help" || subcommand === "-h") {
    context.writeOut(ROADMAP_HELP);
    return 0;
  }

  if (subcommand === "show" || subcommand === "get") {
    const { flags } = parseFlags(rest, { booleans: ["json"], strings: ["profile"] });
    if (flags.help) {
      context.writeOut("Usage: nd roadmap show [--json] [--profile NAME]");
      return 0;
    }
    const result = await context.requestFor(flags.profile)({
      method: "GET",
      path: "roadmap",
    });
    const phases = result.data?.phases ?? [];
    if (flags.json) {
      context.writeOut(renderJson({ phases }));
      return 0;
    }
    if (!phases.length) {
      context.writeOut("The roadmap has no phases.");
      return 0;
    }
    for (const phase of phases) {
      const date = phase.targetDate ? ` · target ${phase.targetDate}` : "";
      context.writeOut(`${phase.id}  [${phase.status}]  ${phase.title}${date}`);
      if (phase.description) {
        context.writeOut(`  ${phase.description}`);
      }
      for (const event of phase.events ?? []) {
        context.writeOut(formatEventLine(event));
      }
    }
    return 0;
  }

  if (subcommand !== "phase" && subcommand !== "phases" && subcommand !== "event" && subcommand !== "events") {
    throw new Error(`Unknown roadmap subcommand "${subcommand}". Run "nd roadmap --help".`);
  }

  const kind = subcommand.startsWith("phase") ? "phase" : "event";
  const [action, ...actionArgs] = rest;
  if (!action || action === "--help" || action === "-h") {
    context.writeOut(ROADMAP_HELP);
    return 0;
  }

  if (action === "create") {
    const { flags, positionals } = parseFlags(actionArgs, {
      booleans: ["json"],
      strings: [
        "title",
        "description",
        "description-file",
        "target-date",
        "status",
        "profile",
      ],
    });
    if (flags.help) {
      context.writeOut(
        `Usage: nd roadmap ${kind} create ${kind === "event" ? "<phaseId> " : ""}--title TITLE [--description TEXT] [--target-date DATE] [--status STATE] [--json]`
      );
      return 0;
    }
    const phaseId = kind === "event"
      ? requirePositional(positionals, 0, "Phase ID is required: nd roadmap event create <phaseId> --title TITLE")
      : undefined;
    if (!flags.title?.trim()) {
      throw new Error("--title is required");
    }
    const changes = readContent({}, flags);
    if (flags["description-file"]) {
      changes.description = await context.readTextFile(flags["description-file"]);
    }
    const result = await context.requestFor(flags.profile)({
      method: "POST",
      path: kind === "phase" ? "roadmap" : `roadmap/phases/${phaseId}/events`,
      body: { title: flags.title.trim(), ...changes },
    });
    if (flags.json) {
      context.writeOut(renderJson(result.data));
      return 0;
    }
    if (kind === "phase") {
      context.writeOut(`Created phase ${result.data?.phase?.id}: ${result.data?.phase?.title}`);
    } else {
      context.writeOut(`Created event ${result.data?.event?.id}: ${result.data?.event?.title}`);
    }
    return 0;
  }

  if (action === "update") {
    const { flags, positionals } = parseFlags(actionArgs, {
      booleans: ["json", "clear-description", "clear-target-date"],
      strings: [
        "title",
        "description",
        "description-file",
        "target-date",
        "status",
        "profile",
      ],
    });
    if (flags.help) {
      context.writeOut(
        `Usage: nd roadmap ${kind} update <${kind}Id> [--title TITLE] [--description TEXT] [--target-date DATE] [--status STATE] [--json]`
      );
      return 0;
    }
    const targetId = requirePositional(
      positionals,
      0,
      `${kind === "phase" ? "Phase" : "Event"} ID is required`
    );
    const changes = readContent({}, flags);
    if (flags.title !== undefined) {
      changes.title = flags.title;
    }
    if (!Object.keys(changes).length) {
      throw new Error(
        `Provide at least one field to update (--title, --description, --target-date, or --status)`
      );
    }
    if (flags["description-file"]) {
      changes.description = await context.readTextFile(flags["description-file"]);
    }
    const result = await context.requestFor(flags.profile)({
      method: "PATCH",
      path: kind === "phase"
        ? `roadmap/phases/${targetId}`
        : `roadmap/events/${targetId}`,
      body: changes,
    });
    if (flags.json) {
      context.writeOut(renderJson(result.data));
      return 0;
    }
    const record = kind === "phase" ? result.data?.phase : result.data?.event;
    context.writeOut(`Updated ${kind} ${record?.id ?? targetId}.`);
    return 0;
  }

  if (action === "delete") {
    const { flags, positionals } = parseFlags(actionArgs, {
      booleans: ["json"],
      strings: ["profile"],
    });
    if (flags.help) {
      context.writeOut(`Usage: nd roadmap ${kind} delete <${kind}Id> [--json]`);
      return 0;
    }
    const targetId = requirePositional(
      positionals,
      0,
      `${kind === "phase" ? "Phase" : "Event"} ID is required`
    );
    const result = await context.requestFor(flags.profile)({
      method: "DELETE",
      path: kind === "phase"
        ? `roadmap/phases/${targetId}`
        : `roadmap/events/${targetId}`,
    });
    if (flags.json) {
      context.writeOut(renderJson(result.data));
    } else {
      context.writeOut(`Deleted ${kind} ${targetId}.`);
    }
    return 0;
  }

  if (action === "reorder") {
    const { flags, positionals } = parseFlags(actionArgs, {
      booleans: ["json"],
      strings: ["ids", "profile"],
    });
    if (flags.help) {
      context.writeOut(
        `Usage: nd roadmap ${kind} reorder ${kind === "event" ? "<phaseId> " : ""}--ids ID[,ID...] [--json]`
      );
      return 0;
    }
    const ids = csvFlag(flags, "ids");
    if (!ids?.length) {
      throw new Error("--ids is required (comma-separated IDs in the new order)");
    }
    const phaseId = kind === "event"
      ? requirePositional(positionals, 0, "Phase ID is required: nd roadmap event reorder <phaseId> --ids ...")
      : undefined;
    const result = await context.requestFor(flags.profile)({
      method: "POST",
      path: kind === "phase"
        ? "roadmap/phases/reorder"
        : "roadmap/events/reorder",
      body: kind === "phase" ? { phaseIds: ids } : { phaseId, eventIds: ids },
    });
    if (flags.json) {
      context.writeOut(renderJson(result.data));
    } else {
      context.writeOut(`Reordered ${ids.length} ${kind}${ids.length === 1 ? "" : "s"}.`);
    }
    return 0;
  }

  if (action === "move" && kind === "event") {
    const { flags, positionals } = parseFlags(actionArgs, {
      booleans: ["json"],
      strings: ["phase", "index", "profile"],
    });
    if (flags.help) {
      context.writeOut(
        "Usage: nd roadmap event move <eventId> --phase <phaseId> --index N [--json]"
      );
      return 0;
    }
    const eventId = requirePositional(
      positionals,
      0,
      "Event ID is required: nd roadmap event move <eventId> --phase <phaseId> --index N"
    );
    if (!flags.phase) {
      throw new Error("--phase <phaseId> is required");
    }
    if (flags.index === undefined) {
      throw new Error("--index N is required");
    }
    const result = await context.requestFor(flags.profile)({
      method: "POST",
      path: "roadmap/events/move",
      body: {
        eventId,
        targetPhaseId: flags.phase,
        targetIndex: parseIntegerFlag(flags.index, "index", { min: 0 }),
      },
    });
    if (flags.json) {
      context.writeOut(renderJson(result.data));
    } else {
      context.writeOut(
        `Moved event ${eventId} to phase ${flags.phase} at index ${flags.index}.`
      );
    }
    return 0;
  }

  throw new Error(`Unknown roadmap ${kind} action "${action}". Run "nd roadmap --help".`);
}
