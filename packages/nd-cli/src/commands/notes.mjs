import {
  parseActorReference,
  parseFlags,
  renderJson,
  repeatedFlag,
  requirePositional,
} from "../args.mjs";

const ACTION_UPDATE_USAGE =
  "nd note action update <noteId> <actionId> (--completed true|false | --assignee none|human:<id>|agent:<id>) [--json]";

const NOTES_HELP = `Usage:
  nd notes list [--q TEXT] [--json] [--profile NAME]
  nd note show <noteId> [--json] [--profile NAME]
  nd note create --title TITLE [--scheduled-at ISO] [--status STATUS] [--input-notes TEXT] [--output-notes TEXT] [--decisions TEXT] [--label LABEL] [--participant NAME] [--action CONTENT] [--json]
  nd note update <noteId> [--title TITLE] [--scheduled-at ISO] [--status STATUS] [--input-notes TEXT] [--output-notes TEXT] [--decisions TEXT] [--label LABEL] [--json]
  nd note delete <noteId> [--json] [--profile NAME]
  ${ACTION_UPDATE_USAGE}
All commands accept --profile NAME.`;

async function readTextField(flags, name, context) {
  const fileFlag = `${name}-file`;
  if (flags[fileFlag]) {
    return context.readTextFile(flags[fileFlag]);
  }
  return flags[name];
}

async function buildNoteFields(flags, context, { forCreate }) {
  const body = {};
  if (flags.title !== undefined) body.title = flags.title;
  if (flags["scheduled-at"] !== undefined) body.scheduledAt = flags["scheduled-at"];
  if (flags.status !== undefined) body.status = flags.status;
  for (const field of ["input-notes", "output-notes", "decisions"]) {
    const value = await readTextField(flags, field, context);
    if (value !== undefined) {
      const key = field.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      body[key] = value;
    }
  }
  const labels = repeatedFlag(flags, "label");
  if (labels !== undefined) body.labels = labels;
  const participants = repeatedFlag(flags, "participant");
  if (participants !== undefined) body.participants = participants;
  if (forCreate) {
    const actions = repeatedFlag(flags, "action");
    if (actions !== undefined) body.actions = actions.map((content) => ({ content }));
  }
  return body;
}

function formatNoteLine(note) {
  const scheduled = note.scheduledAt ? ` · ${note.scheduledAt}` : "";
  return `${note.id}  [${note.status ?? "no status"}]  ${note.title}${scheduled}`;
}

export async function runNotesCommand(args, context) {
  const [subcommand, ...rest] = args;
  if (!subcommand || subcommand === "--help" || subcommand === "-h") {
    context.writeOut(NOTES_HELP);
    return 0;
  }

  if (subcommand === "list") {
    const { flags } = parseFlags(rest, { booleans: ["json"], strings: ["q", "profile"] });
    if (flags.help) {
      context.writeOut("Usage: nd notes list [--q TEXT] [--json] [--profile NAME]");
      return 0;
    }
    const suffix = flags.q ? `?q=${encodeURIComponent(flags.q)}` : "";
    const result = await context.requestFor(flags.profile)({
      method: "GET",
      path: `meeting-notes${suffix}`,
    });
    const notes = result.data?.notes ?? [];
    if (flags.json) {
      context.writeOut(renderJson({ notes }));
      return 0;
    }
    if (!notes.length) {
      context.writeOut("No meeting notes matched.");
      return 0;
    }
    for (const note of notes) {
      context.writeOut(formatNoteLine(note));
    }
    return 0;
  }

  if (subcommand === "show" || subcommand === "get") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["profile"],
    });
    if (flags.help) {
      context.writeOut("Usage: nd note show <noteId> [--json] [--profile NAME]");
      return 0;
    }
    const noteId = requirePositional(positionals, 0, "Note ID is required: nd note show <noteId>");
    const result = await context.requestFor(flags.profile)({
      method: "GET",
      path: `meeting-notes/${noteId}`,
    });
    const note = result.data?.note;
    if (flags.json) {
      context.writeOut(renderJson({ note }));
      return 0;
    }
    context.writeOut(formatNoteLine(note));
    if (note.labels?.length) {
      context.writeOut(`Labels: ${note.labels.join(", ")}`);
    }
    for (const [label, key] of [
      ["Input notes", "inputNotes"],
      ["Output notes", "outputNotes"],
      ["Decisions", "decisions"],
    ]) {
      if (note[key]) {
        context.writeOut(`\n${label}:\n${note[key]}`);
      }
    }
    const participants = (note.participants ?? [])
      .map((entry) => (typeof entry === "string" ? entry : entry.displayName))
      .filter(Boolean);
    if (participants.length) {
      context.writeOut(`\nParticipants: ${participants.join(", ")}`);
    }
    if (note.actions?.length) {
      context.writeOut(`\nActions (${note.actions.length}):`);
      for (const action of note.actions) {
        const state = action.completedAt ? "completed" : "open";
        context.writeOut(`- ${action.content}  [${state}]  (${action.id})`);
      }
    }
    return 0;
  }

  if (subcommand === "create") {
    const { flags } = parseFlags(rest, {
      booleans: ["json"],
      arrays: ["label", "participant", "action"],
      strings: [
        "title",
        "scheduled-at",
        "status",
        "input-notes",
        "input-notes-file",
        "output-notes",
        "output-notes-file",
        "decisions",
        "decisions-file",
        "profile",
      ],
    });
    if (flags.help) {
      context.writeOut(
        "Usage: nd note create --title TITLE [--scheduled-at ISO] [--status STATUS] [--input-notes TEXT | --input-notes-file FILE] [--output-notes TEXT | --output-notes-file FILE] [--decisions TEXT | --decisions-file FILE] [--label LABEL] [--participant NAME] [--action CONTENT] [--json]"
      );
      return 0;
    }
    if (!flags.title?.trim()) {
      throw new Error("--title is required to create a meeting note");
    }
    const body = await buildNoteFields(flags, context, { forCreate: true });
    body.title = flags.title.trim();
    const result = await context.requestFor(flags.profile)({
      method: "POST",
      path: "meeting-notes",
      body,
    });
    const note = result.data?.note;
    if (flags.json) {
      context.writeOut(renderJson({ note }));
    } else {
      context.writeOut(`Created meeting note ${note.id}: ${note.title}`);
    }
    return 0;
  }

  if (subcommand === "update") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      arrays: ["label"],
      strings: [
        "title",
        "scheduled-at",
        "status",
        "input-notes",
        "input-notes-file",
        "output-notes",
        "output-notes-file",
        "decisions",
        "decisions-file",
        "profile",
      ],
    });
    if (flags.help) {
      context.writeOut(
        "Usage: nd note update <noteId> [--title TITLE] [--scheduled-at ISO] [--status STATUS] [--input-notes TEXT | --input-notes-file FILE] [--output-notes TEXT | --output-notes-file FILE] [--decisions TEXT | --decisions-file FILE] [--label LABEL] [--json]"
      );
      return 0;
    }
    const noteId = requirePositional(
      positionals,
      0,
      "Note ID is required: nd note update <noteId>"
    );
    const body = await buildNoteFields(flags, context, { forCreate: false });
    if (!Object.keys(body).length) {
      throw new Error(
        "Provide at least one field to update (--title, --scheduled-at, --status, notes, decisions, or --label)"
      );
    }
    const result = await context.requestFor(flags.profile)({
      method: "PATCH",
      path: `meeting-notes/${noteId}`,
      body,
    });
    const note = result.data?.note;
    if (flags.json) {
      context.writeOut(renderJson({ note }));
    } else {
      context.writeOut(formatNoteLine(note));
    }
    return 0;
  }

  if (subcommand === "delete") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["profile"],
    });
    if (flags.help) {
      context.writeOut("Usage: nd note delete <noteId> [--json] [--profile NAME]");
      return 0;
    }
    const noteId = requirePositional(
      positionals,
      0,
      "Note ID is required: nd note delete <noteId>"
    );
    const result = await context.requestFor(flags.profile)({
      method: "DELETE",
      path: `meeting-notes/${noteId}`,
    });
    if (flags.json) {
      context.writeOut(renderJson(result.data));
    } else {
      context.writeOut(`Deleted meeting note ${noteId}.`);
    }
    return 0;
  }

  if (subcommand === "action") {
    const [actionCommand, ...actionArgs] = rest;
    const usage = `Usage: ${ACTION_UPDATE_USAGE} [--profile NAME]`;
    if (actionCommand !== "update" || !actionArgs.length) {
      context.writeOut(usage);
      return 0;
    }
    const { flags, positionals } = parseFlags(actionArgs, {
      booleans: ["json"],
      strings: ["completed", "assignee", "profile"],
    });
    if (flags.help) {
      context.writeOut(usage);
      return 0;
    }
    const noteId = requirePositional(positionals, 0, "Note ID is required");
    const actionId = requirePositional(positionals, 1, "Action ID is required");
    const hasCompleted = flags.completed !== undefined;
    const hasAssignee = flags.assignee !== undefined;
    if (hasCompleted === hasAssignee) {
      throw new Error("Pass exactly one of --completed true|false or --assignee");
    }
    let body;
    if (hasCompleted) {
      const normalized = flags.completed.trim().toLowerCase();
      if (normalized !== "true" && normalized !== "false") {
        throw new Error("--completed must be true or false");
      }
      body = { completed: normalized === "true" };
    } else {
      body = {
        assignee:
          flags.assignee.trim().toLowerCase() === "none"
            ? null
            : parseActorReference(flags.assignee),
      };
    }
    const result = await context.requestFor(flags.profile)({
      method: "PATCH",
      path: `meeting-notes/${noteId}/actions/${actionId}`,
      body,
    });
    if (flags.json) {
      context.writeOut(renderJson(result.data));
    } else if (hasCompleted) {
      context.writeOut(
        `Marked action ${actionId} ${body.completed ? "completed" : "open"}.`
      );
    } else {
      context.writeOut(
        `Updated assignee for action ${actionId}${body.assignee ? ` to ${body.assignee.kind}:${body.assignee.id}` : ""}.`
      );
    }
    return 0;
  }

  throw new Error(`Unknown note subcommand "${subcommand}". Run "nd notes --help".`);
}
