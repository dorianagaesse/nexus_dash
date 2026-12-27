import { readFile } from "node:fs/promises";
import { createCliVault } from "./vault.mjs";
import { listProfiles, readProfile, resolveProfileName } from "./profiles.mjs";
import {
  ensureRuntimeBearer,
  loginWithBrowser,
  logoutProfile,
  projectApiDownload,
  projectApiRequest,
} from "./runtime.mjs";
import {
  csvFlag,
  parseActorReference,
  parseFlags,
  readJsonFile,
  repeatedFlag,
} from "./args.mjs";
import { formatTaskSummaryLine, stripHtml } from "./format.mjs";
import { resolveTaskIdentifier } from "./task-ref.mjs";
import { runActorsCommand, runApiCommand, runProjectCommand } from "./commands/misc.mjs";
import { runEpicsCommand } from "./commands/epics.mjs";
import { runRoadmapCommand } from "./commands/roadmap.mjs";
import { runNotesCommand } from "./commands/notes.mjs";
import { runCardsCommand } from "./commands/cards.mjs";
import { runAttachmentsCommand } from "./commands/attachments.mjs";
import { runAttentionCommand } from "./commands/attention.mjs";
import { runDelegateCommand } from "./commands/delegate.mjs";
import { runSkillCommand } from "./commands/skill.mjs";
import { CLI_VERSION } from "./version.mjs";

const MAIN_HELP = `nd - Standalone NexusDash CLI

Operator setup:
  nd login [--base ORIGIN] [--profile NAME] [--name DEVICE] [--project ID] [--identity ID] [--replace] [--no-browser]
  nd delegate --name WORKER --as PROFILE [--scopes s1,s2] [--ttl 8h] [--label LABEL] [--allow-done] [--replace]
  nd skill install|status|uninstall|show|path [--target agents|antigravity|claude|codex] [--all]
  nd status [--profile NAME] [--json]
  nd profiles [--json]
  nd logout [--profile NAME]
  nd --version

Tasks (run from any coding client):
  nd tasks search <query> [--limit N] [--json] [--profile NAME]
  nd tasks list [--status LANE] [--assignee self|unassigned] [--label LABEL] [--epic ID] [--sort recent] [--limit N]
  nd task show <ND-123|taskId> [--comments] [--json] [--profile NAME]
  nd task create --title TITLE [--description TEXT | --description-file FILE] [--label LABEL] [--epic ID] [--deadline DATE] [--assignee KIND:ID] [--related ID,ID] [--json]
  nd task update <ND-123|taskId> [--title] [--description] [--label] [--labels A,B] [--epic ID|--clear-epic] [--deadline DATE|--clear-deadline] [--assignee KIND:ID|--clear-assignee] [--add-related IDS] [--remove-related IDS] [--blocked-follow-up TEXT] [--json]
  nd task status <ND-123|taskId> <Backlog|"In Progress"|Blocked|Done> [--blocked-note TEXT]
  nd task delete <ND-123|taskId>
  nd task archive <ND-123|taskId> | nd task unarchive <ND-123|taskId>
  nd task comment <ND-123|taskId> <message | --body-file FILE>
  nd task comments <ND-123|taskId> [--json]
  nd task comment edit <ND-123|taskId> <commentId> <message | --body-file FILE>
  nd task comment delete <ND-123|taskId> <commentId>
  nd task comment reactions <ND-123|taskId> <commentId>
  nd task comment react <ND-123|taskId> <commentId> <emoji>
  nd task comment unreact <ND-123|taskId> <commentId> <reactionId>
  nd tasks reorder --file COLUMNS.json
  nd tasks bulk --file OPERATIONS.json

Project structure:
  nd project show [--json]
  nd actors search [query] [--json]
  nd epics list [--include-archived] | nd epic show|create|update|delete|archive|unarchive ...
  nd roadmap show | nd roadmap phase|event create|update|delete|reorder|move ...
  nd notes list|show|create|update|delete | nd note action update ...
  nd cards list|show|create|update|delete | nd card attachment ...
  nd attachment add|upload-url|finalize|cleanup|delete|download ...
  nd attention mentions|assignments [filters]

Escape hatch:
  nd api <GET|POST|PATCH|DELETE> <path> [--body JSON | --body-file FILE]

Run "nd <command> --help" for command-specific flags. All commands accept --profile NAME.

Identity selection granularity:
  Each execution resolves ND_PROFILE (default "default") or --profile NAME.
  There is no mutable global switch command, so changing one profile never changes another execution's actor.
`;

export async function runCli(argv, dependencies = {}) {
  const writeOut =
    dependencies.stdout ?? ((text) => process.stdout.write(`${text}\n`));
  const writeErr =
    dependencies.stderr ?? ((text) => process.stderr.write(`${text}\n`));
  const cliVersion = dependencies.cliVersion ?? CLI_VERSION;
  let staleCliWarned = false;
  const onStaleCliVersion = (notice) => {
    if (staleCliWarned) {
      return;
    }
    staleCliWarned = true;
    writeErr(notice);
  };
  const vault =
    dependencies.vault ?? createCliVault({ homeDir: dependencies.homeDir });
  const fetchImpl = dependencies.fetchImpl ?? globalThis.fetch;
  const requestFor = (profile) => (req) =>
    projectApiRequest({
      ...req,
      profile,
      vault,
      fetchImpl,
      homeDir: dependencies.homeDir,
      cliVersion,
      onStaleCliVersion,
    });
  const downloadFor = (profile) => (req) =>
    projectApiDownload({
      ...req,
      profile,
      vault,
      fetchImpl,
      homeDir: dependencies.homeDir,
      cliVersion,
      onStaleCliVersion,
    });
  const context = {
    writeOut,
    requestFor,
    downloadFor,
    readTextFile: (filePath) => readFile(filePath, "utf8"),
    userHome: dependencies.userHome,
    homeDir: dependencies.homeDir,
    vault,
  };

  if (!argv.length || argv[0] === "--help" || argv[0] === "-h" || argv[0] === "help") {
    writeOut(MAIN_HELP.trimEnd());
    return 0;
  }

  if (argv[0] === "--version" || argv[0] === "-v" || argv[0] === "version") {
    writeOut(`nd v${cliVersion}`);
    return 0;
  }

  const [topCommand, ...rest] = argv;

  if (topCommand === "login") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["replace", "no-browser", "json"],
      strings: ["base", "profile", "name", "project", "identity"],
    });
    if (flags.help) {
      writeOut(
        "Usage: nd login [--base ORIGIN] [--profile NAME] [--name DEVICE] [--project ID] [--identity ID] [--replace] [--no-browser] [--json]"
      );
      return 0;
    }
    if (positionals.length) {
      throw new Error(`Unexpected argument "${positionals[0]}" for nd login`);
    }

    const saved = await loginWithBrowser({
      base: flags.base,
      profile: flags.profile,
      deviceName: flags.name,
      projectId: flags.project,
      identityId: flags.identity,
      replace: Boolean(flags.replace),
      openBrowser: !flags["no-browser"],
      vault,
      fetchImpl,
      homeDir: dependencies.homeDir,
      pollIntervalMs: dependencies.pollIntervalMs,
      timeoutMs: dependencies.timeoutMs,
      cliVersion,
      onStaleCliVersion,
      onPrompt: ({ profile, userCode, authorizeUrl, existingIdentityName }) => {
        if (!flags.json) {
          if (existingIdentityName) {
            writeOut(
              `Reconnecting profile "${profile}" for identity "${existingIdentityName}"...`
            );
          }
          writeOut(`Confirmation code: ${userCode}`);
          writeOut(`Approve in browser: ${authorizeUrl}`);
          writeOut("Waiting for browser approval...");
        }
      },
    });

    if (flags.json) {
      writeOut(JSON.stringify(saved, null, 2));
    } else {
      writeOut(
        `Connected profile "${saved.profile}" to identity "${saved.identityName}" (${saved.identityId}) in project "${saved.projectName}". Credential stored in OS vault.`
      );
    }
    return 0;
  }

  if (topCommand === "status" || topCommand === "whoami") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["profile"],
    });
    if (flags.help) {
      writeOut("Usage: nd status [--profile NAME] [--json]");
      return 0;
    }
    if (positionals.length) {
      throw new Error(`Unexpected argument "${positionals[0]}"`);
    }

    const profile = resolveProfileName(flags.profile);
    const profileMeta = await readProfile(profile, {
      homeDir: dependencies.homeDir,
    });
    if (!profileMeta) {
      throw new Error(
        `No NexusDash identity is connected for profile "${profile}". Run "${profile === "default" ? "nd login" : `nd login --profile ${profile}`}" in your terminal.`
      );
    }

    const session = await ensureRuntimeBearer({
      profileMeta,
      vault,
      fetchImpl,
      forceRenew: true,
      cliVersion,
      onStaleCliVersion,
    });
    const live = session.liveStatus;
    const summary = {
      profile: profileMeta.profile,
      origin: profileMeta.origin,
      projectId: profileMeta.projectId,
      projectName: profileMeta.projectName,
      identityId: profileMeta.identityId,
      identityName: live?.identityName ?? profileMeta.identityName,
      descriptiveLabels:
        live?.descriptiveLabels ?? profileMeta.descriptiveLabels ?? [],
      deviceId: profileMeta.deviceId,
      deviceName: profileMeta.deviceName,
      scopes: live?.scopes ?? profileMeta.scopes,
      canMoveTasksToDone:
        live?.canMoveTasksToDone ?? profileMeta.canMoveTasksToDone,
      sessionExpiresAt: session.sessionExpiresAt,
      deviceExpiresAt: live?.deviceExpiresAt ?? profileMeta.deviceExpiresAt,
    };

    if (flags.json) {
      writeOut(JSON.stringify(summary, null, 2));
    } else {
      writeOut(
        `Profile: ${summary.profile}\nProject: ${summary.projectName} (${summary.projectId})\nIdentity: ${summary.identityName} (${summary.identityId})\nInstallation: ${summary.deviceName} (${summary.deviceId})\nPermissions: ${summary.scopes.join(", ")}\nMove tasks to Done: ${summary.canMoveTasksToDone ? "allowed" : "not allowed"}`
      );
    }
    return 0;
  }

  if (topCommand === "profiles") {
    const { flags } = parseFlags(rest, { booleans: ["json"] });
    if (flags.help) {
      writeOut("Usage: nd profiles [--json]");
      return 0;
    }
    const activeName = resolveProfileName(undefined);
    const profiles = await listProfiles({ homeDir: dependencies.homeDir });
    if (flags.json) {
      writeOut(JSON.stringify({ selectedProfile: activeName, profiles }, null, 2));
      return 0;
    }
    if (!profiles.length) {
      writeOut('No CLI profiles configured. Run "nd login" in your terminal.');
      return 0;
    }
    for (const item of profiles) {
      const marker = item.profile === activeName ? "*" : " ";
      writeOut(
        `${marker} ${item.profile}  ${item.identityName} (${item.identityId})  project: ${item.projectName}  installation: ${item.deviceName}`
      );
    }
    return 0;
  }

  if (topCommand === "logout") {
    const { flags } = parseFlags(rest, { booleans: ["json"], strings: ["profile"] });
    if (flags.help) {
      writeOut("Usage: nd logout [--profile NAME] [--json]");
      return 0;
    }
    const outcome = await logoutProfile({
      profile: flags.profile,
      vault,
      fetchImpl,
      homeDir: dependencies.homeDir,
    });
    if (flags.json) {
      writeOut(JSON.stringify(outcome, null, 2));
    } else if (outcome.removed) {
      writeOut(
        `Disconnected profile "${outcome.profile}" (${outcome.identityName}) and cleared OS vault credentials.`
      );
    } else {
      writeOut(`Profile "${outcome.profile}" was not connected.`);
    }
    return 0;
  }

  if (topCommand === "skill") {
    return runSkillCommand(rest, context);
  }

  if (topCommand === "delegate") {
    return runDelegateCommand(rest, context);
  }

  if (topCommand === "task" || topCommand === "tasks") {
    const [subcommand, ...subArgs] = rest;
    if (!subcommand || subcommand === "--help" || subcommand === "-h") {
      writeOut(
        `Usage:
  nd tasks search <query> [--limit N] [--json] [--profile NAME]
  nd tasks list [--status LANE] [--assignee self|unassigned] [--label LABEL] [--epic ID] [--sort recent] [--limit N] [--json]
  nd task show <ND-123|taskId> [--comments] [--json] [--profile NAME]
  nd task create --title TITLE [--description TEXT | --description-file FILE] [--label LABEL] [--epic ID] [--deadline DATE] [--assignee KIND:ID] [--related ID,ID] [--json]
  nd task update <ND-123|taskId> [--title] [--description] [--label] [--labels A,B] [--epic ID|--clear-epic] [--deadline DATE|--clear-deadline] [--assignee KIND:ID|--clear-assignee] [--add-related IDS] [--remove-related IDS] [--blocked-follow-up TEXT] [--json]
  nd task status <ND-123|taskId> <Backlog|"In Progress"|Blocked|Done> [--blocked-note TEXT]
  nd task delete <ND-123|taskId>
  nd task archive <ND-123|taskId> | nd task unarchive <ND-123|taskId>
  nd task comment <ND-123|taskId> <message | --body-file FILE>
  nd task comments <ND-123|taskId> [--json]
  nd task comment edit <ND-123|taskId> <commentId> <message | --body-file FILE>
  nd task comment delete <ND-123|taskId> <commentId>
  nd task comment reactions <ND-123|taskId> <commentId>
  nd task comment react <ND-123|taskId> <commentId> <emoji>
  nd task comment unreact <ND-123|taskId> <commentId> <reactionId>
  nd tasks reorder --file COLUMNS.json
  nd tasks bulk --file OPERATIONS.json`
      );
      return 0;
    }

    const callApi = requestFor;

    if (subcommand === "search") {
      const { flags, positionals } = parseFlags(subArgs, {
        booleans: ["json"],
        strings: ["limit", "profile"],
      });
      if (flags.help) {
        writeOut("Usage: nd tasks search <query> [--limit N] [--json] [--profile NAME]");
        return 0;
      }
      const query = positionals.join(" ").trim();
      if (!query) {
        throw new Error("Search query is required: nd tasks search <query>");
      }
      const limit = flags.limit ? Number.parseInt(flags.limit, 10) : 20;
      if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
        throw new Error("--limit must be an integer between 1 and 200");
      }

      const request = callApi(flags.profile);
      const searchResult = await request({
        method: "GET",
        path: `tasks/search?q=${encodeURIComponent(query)}&limit=${limit}`,
      });
      const taskIds = Array.isArray(searchResult.data?.taskIds)
        ? searchResult.data.taskIds
        : [];

      const tasks = [];
      if (taskIds.length > 0) {
        const board = await request({ method: "GET", path: "tasks" });
        const byId = new Map(
          (board.data?.tasks ?? []).map((entry) => [entry.id, entry])
        );
        for (const id of taskIds) {
          if (byId.has(id)) {
            tasks.push(byId.get(id));
          } else {
            const detail = await request({
              method: "GET",
              path: `tasks/${id}`,
            }).catch(() => null);
            if (detail?.data?.task) {
              tasks.push(detail.data.task);
            }
          }
        }
      }

      const summaryTasks = tasks.map((task) => ({
        id: task.id,
        reference: task.reference ?? null,
        title: task.title,
        status: task.status,
        labels: task.labels ?? [],
        assignee: task.assignee
          ? {
              id: task.assignee.id,
              kind: task.assignee.kind,
              displayName: task.assignee.displayName,
            }
          : null,
      }));

      if (flags.json) {
        writeOut(
          JSON.stringify(
            {
              query,
              totalMatches: searchResult.data?.totalMatches ?? summaryTasks.length,
              truncated: Boolean(searchResult.data?.truncated),
              tasks: summaryTasks,
            },
            null,
            2
          )
        );
        return 0;
      }

      if (!summaryTasks.length) {
        writeOut(`No tasks matched "${query}".`);
        return 0;
      }
      for (const task of summaryTasks) {
        writeOut(formatTaskSummaryLine(task));
      }
      return 0;
    }

    if (subcommand === "list") {
      const { flags } = parseFlags(subArgs, {
        booleans: ["json"],
        strings: ["status", "assignee", "label", "epic", "sort", "limit", "profile"],
      });
      if (flags.help) {
        writeOut(
          "Usage: nd tasks list [--status LANE] [--assignee self|unassigned] [--label LABEL] [--epic ID] [--sort recent] [--limit N] [--json] [--profile NAME]"
        );
        return 0;
      }
      if (flags.sort !== undefined && flags.sort !== "recent") {
        throw new Error("--sort only supports \"recent\"");
      }
      const params = new URLSearchParams();
      if (flags.assignee) params.set("assignee", flags.assignee);
      if (flags.label) params.set("label", flags.label);
      if (flags.epic) params.set("epicId", flags.epic);
      if (flags.sort) params.set("sort", flags.sort);
      if (flags.limit) params.set("limit", flags.limit);
      const queryString = params.toString();

      const request = callApi(flags.profile);
      const result = await request({
        method: "GET",
        path: queryString ? `tasks?${queryString}` : "tasks",
      });
      let tasks = result.data?.tasks ?? [];
      if (flags.status) {
        const needle = flags.status.trim().toLowerCase();
        tasks = tasks.filter(
          (entry) => String(entry.status ?? "").toLowerCase() === needle
        );
      }

      if (flags.json) {
        writeOut(JSON.stringify({ tasks }, null, 2));
        return 0;
      }
      if (!tasks.length) {
        writeOut("No matching tasks.");
        return 0;
      }
      for (const task of tasks) {
        writeOut(formatTaskSummaryLine(task));
      }
      return 0;
    }

    if (subcommand === "show" || subcommand === "get") {
      const { flags, positionals } = parseFlags(subArgs, {
        booleans: ["comments", "json"],
        strings: ["profile"],
      });
      if (flags.help) {
        writeOut("Usage: nd task show <ND-123|taskId> [--comments] [--json] [--profile NAME]");
        return 0;
      }
      const request = callApi(flags.profile);
      const taskId = await resolveTaskIdentifier(positionals[0], request);
      const detail = await request({ method: "GET", path: `tasks/${taskId}` });
      const task = detail.data?.task;
      const comments = flags.comments
        ? (
            await request({
              method: "GET",
              path: `tasks/${taskId}/comments`,
            })
          ).data?.comments ?? []
        : undefined;

      if (flags.json) {
        writeOut(
          JSON.stringify(
            comments ? { task, comments } : { task },
            null,
            2
          )
        );
        return 0;
      }

      writeOut(`${task.reference ?? task.id}: ${task.title}`);
      writeOut(`ID: ${task.id} · Status: ${task.status} · Labels: ${(task.labels ?? []).join(", ") || "none"}`);
      if (task.description) {
        writeOut(`\n${task.description}`);
      }
      if (comments) {
        writeOut(`\nComments (${comments.length}):`);
        for (const entry of comments) {
          writeOut(
            `- [${entry.createdAt}] ${entry.author?.displayName ?? "Unknown"} (${entry.author?.kind ?? "unknown"}): ${stripHtml(entry.content)}`
          );
        }
      }
      return 0;
    }

    if (subcommand === "comments") {
      const { flags, positionals } = parseFlags(subArgs, {
        booleans: ["json"],
        strings: ["profile"],
      });
      if (flags.help) {
        writeOut("Usage: nd task comments <ND-123|taskId> [--json] [--profile NAME]");
        return 0;
      }
      const request = callApi(flags.profile);
      const taskId = await resolveTaskIdentifier(positionals[0], request);
      const response = await request({
        method: "GET",
        path: `tasks/${taskId}/comments`,
      });
      const comments = response.data?.comments ?? [];
      if (flags.json) {
        writeOut(JSON.stringify({ comments }, null, 2));
        return 0;
      }
      if (!comments.length) {
        writeOut("No comments on this task.");
        return 0;
      }
      for (const entry of comments) {
        writeOut(
          `[${entry.createdAt}] ${entry.author?.displayName ?? "Unknown"} (${entry.author?.id ?? ""}): ${stripHtml(entry.content)}`
        );
      }
      return 0;
    }

    if (
      subcommand === "comment" &&
      ["edit", "delete", "reactions", "react", "unreact"].includes(subArgs[0])
    ) {
      return runTaskCommentAction(subArgs[0], subArgs.slice(1), { callApi, writeOut });
    }

    if (subcommand === "comment") {
      const { flags, positionals } = parseFlags(subArgs, {
        booleans: ["json"],
        strings: ["body-file", "profile"],
      });
      if (flags.help) {
        writeOut(
          "Usage: nd task comment <ND-123|taskId> <message | --body-file FILE> [--json] [--profile NAME]"
        );
        return 0;
      }
      const [targetRef, ...messageParts] = positionals;
      const content = flags["body-file"]
        ? (await readFile(flags["body-file"], "utf8")).trim()
        : messageParts.join(" ").trim();
      if (!content) {
        throw new Error("Comment text is required (pass inline text or --body-file FILE)");
      }

      const request = callApi(flags.profile);
      const taskId = await resolveTaskIdentifier(targetRef, request);
      const created = await request({
        method: "POST",
        path: `tasks/${taskId}/comments`,
        body: { content },
      });
      const comment = created.data?.comment;
      if (flags.json) {
        writeOut(JSON.stringify({ taskId, comment }, null, 2));
      } else {
        writeOut(
          `Comment ${comment.id} added to task ${taskId} as ${comment.author?.displayName ?? created.profileMeta.identityName} (${comment.author?.id ?? created.profileMeta.identityId}).`
        );
      }
      return 0;
    }

    if (subcommand === "status") {
      const { flags, positionals } = parseFlags(subArgs, {
        booleans: ["json"],
        strings: ["blocked-note", "profile"],
      });
      if (flags.help) {
        writeOut(
          'Usage: nd task status <ND-123|taskId> <Backlog|"In Progress"|Blocked|Done> [--blocked-note TEXT] [--json] [--profile NAME]'
        );
        return 0;
      }
      const [targetRef, ...statusParts] = positionals;
      const nextStatus = statusParts.join(" ").trim();
      if (!nextStatus) {
        throw new Error("Target status is required (Backlog, In Progress, Blocked, or Done)");
      }
      const request = callApi(flags.profile);
      const taskId = await resolveTaskIdentifier(targetRef, request);
      const moved = await request({
        method: "POST",
        path: `tasks/${taskId}/status`,
        body: {
          status: nextStatus,
          ...(flags["blocked-note"] ? { blockedNote: flags["blocked-note"] } : {}),
        },
      });
      const task = moved.data?.task;
      if (flags.json) {
        writeOut(JSON.stringify({ task }, null, 2));
      } else {
        writeOut(`Moved ${task.reference ?? task.id} to ${task.status}.`);
      }
      return 0;
    }

    if (subcommand === "create") {
      const { flags } = parseFlags(subArgs, {
        booleans: ["json"],
        arrays: ["label", "attachment-link"],
        strings: [
          "title",
          "description",
          "description-file",
          "epic",
          "deadline",
          "assignee",
          "related",
          "profile",
        ],
      });
      if (flags.help) {
        writeOut(
          "Usage: nd task create --title TITLE [--description TEXT | --description-file FILE] [--label LABEL] [--epic ID] [--deadline YYYY-MM-DD] [--assignee agent:<id>|human:<id>] [--related ID,ID] [--attachment-link URL] [--json]"
        );
        return 0;
      }
      if (!flags.title?.trim()) {
        throw new Error("--title is required to create a task");
      }
      const description = flags["description-file"]
        ? await readFile(flags["description-file"], "utf8")
        : flags.description;
      const labels = repeatedFlag(flags, "label");
      const relatedTaskIds = csvFlag(flags, "related");
      const links = repeatedFlag(flags, "attachment-link");
      const request = callApi(flags.profile);
      const created = await request({
        method: "POST",
        path: "tasks",
        body: {
          title: flags.title.trim(),
          ...(description !== undefined ? { description } : {}),
          ...(labels?.length ? { labels } : {}),
          ...(flags.epic ? { epicId: flags.epic } : {}),
          ...(flags.deadline ? { deadlineDate: flags.deadline } : {}),
          ...(flags.assignee ? { assignee: parseActorReference(flags.assignee) } : {}),
          ...(relatedTaskIds?.length ? { relatedTaskIds } : {}),
          ...(links?.length ? { attachmentLinks: links.map((url) => ({ url })) } : {}),
        },
      });
      const task = created.data?.task;
      if (flags.json) {
        writeOut(JSON.stringify({ task }, null, 2));
      } else {
        writeOut(formatTaskSummaryLine(task));
      }
      return 0;
    }

    if (subcommand === "update") {
      const { flags, positionals } = parseFlags(subArgs, {
        booleans: ["json", "clear-epic", "clear-deadline", "clear-assignee"],
        arrays: ["label"],
        strings: [
          "title",
          "description",
          "description-file",
          "labels",
          "epic",
          "deadline",
          "assignee",
          "related",
          "add-related",
          "remove-related",
          "blocked-follow-up",
          "profile",
        ],
      });
      if (flags.help) {
        writeOut(
          "Usage: nd task update <ND-123|taskId> [--title TITLE] [--description TEXT | --description-file FILE] [--label LABEL] [--labels A,B] [--epic ID|--clear-epic] [--deadline DATE|--clear-deadline] [--assignee KIND:ID|--clear-assignee] [--related IDS] [--add-related IDS] [--remove-related IDS] [--blocked-follow-up TEXT] [--json]"
        );
        return 0;
      }
      const description = flags["description-file"]
        ? await readFile(flags["description-file"], "utf8")
        : flags.description;
      if (flags.epic !== undefined && flags["clear-epic"]) {
        throw new Error("Pass either --epic or --clear-epic, not both");
      }
      if (flags.deadline !== undefined && flags["clear-deadline"]) {
        throw new Error("Pass either --deadline or --clear-deadline, not both");
      }
      if (flags.assignee !== undefined && flags["clear-assignee"]) {
        throw new Error("Pass either --assignee or --clear-assignee, not both");
      }
      const replaceRelated = csvFlag(flags, "related");
      const addRelated = csvFlag(flags, "add-related");
      const removeRelated = csvFlag(flags, "remove-related");
      if (replaceRelated && (addRelated || removeRelated)) {
        throw new Error("--related cannot be combined with --add-related or --remove-related");
      }
      const labels =
        flags.labels !== undefined
          ? csvFlag(flags, "labels")
          : repeatedFlag(flags, "label");
      const changes = {
        ...(flags.title !== undefined ? { title: flags.title } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(labels !== undefined ? { labels } : {}),
        ...(flags.epic !== undefined ? { epicId: flags.epic } : {}),
        ...(flags["clear-epic"] ? { epicId: null } : {}),
        ...(flags.deadline !== undefined ? { deadlineDate: flags.deadline } : {}),
        ...(flags["clear-deadline"] ? { deadlineDate: null } : {}),
        ...(flags.assignee !== undefined
          ? { assignee: parseActorReference(flags.assignee) }
          : {}),
        ...(flags["clear-assignee"] ? { assignee: null } : {}),
        ...(replaceRelated ? { relatedTaskIds: replaceRelated } : {}),
        ...(addRelated ? { addRelatedTaskIds: addRelated } : {}),
        ...(removeRelated ? { removeRelatedTaskIds: removeRelated } : {}),
        ...(flags["blocked-follow-up"] !== undefined
          ? { blockedFollowUpEntry: flags["blocked-follow-up"] }
          : {}),
      };
      if (!Object.keys(changes).length) {
        throw new Error(
          "Provide at least one field to update (--title, --description, --label/--labels, --epic, --deadline, --assignee, --related, or --blocked-follow-up)"
        );
      }
      const request = callApi(flags.profile);
      const taskId = await resolveTaskIdentifier(positionals[0], request);
      const updated = await request({
        method: "PATCH",
        path: `tasks/${taskId}`,
        body: changes,
      });
      const task = updated.data?.task;
      if (flags.json) {
        writeOut(JSON.stringify({ task }, null, 2));
      } else {
        writeOut(formatTaskSummaryLine(task));
      }
      return 0;
    }

    if (subcommand === "delete") {
      const { flags, positionals } = parseFlags(subArgs, {
        booleans: ["json"],
        strings: ["profile"],
      });
      if (flags.help) {
        writeOut("Usage: nd task delete <ND-123|taskId> [--json] [--profile NAME]");
        return 0;
      }
      const request = callApi(flags.profile);
      const taskId = await resolveTaskIdentifier(positionals[0], request);
      const result = await request({ method: "DELETE", path: `tasks/${taskId}` });
      if (flags.json) {
        writeOut(JSON.stringify(result.data, null, 2));
      } else {
        writeOut(`Deleted task ${taskId}.`);
      }
      return 0;
    }

    if (subcommand === "archive" || subcommand === "unarchive") {
      const { flags, positionals } = parseFlags(subArgs, {
        booleans: ["json"],
        strings: ["profile"],
      });
      if (flags.help) {
        writeOut(
          `Usage: nd task ${subcommand} <ND-123|taskId> [--json] [--profile NAME]`
        );
        return 0;
      }
      const request = callApi(flags.profile);
      const taskId = await resolveTaskIdentifier(positionals[0], request);
      const result = await request({
        method: subcommand === "archive" ? "POST" : "DELETE",
        path: `tasks/${taskId}/archive`,
      });
      if (flags.json) {
        writeOut(JSON.stringify(result.data, null, 2));
      } else {
        writeOut(
          `${subcommand === "archive" ? "Archived" : "Restored"} task ${taskId}${result.data?.archivedAt ? ` at ${result.data.archivedAt}` : ""}.`
        );
      }
      return 0;
    }

    if (subcommand === "reorder") {
      const { flags } = parseFlags(subArgs, {
        booleans: ["json"],
        strings: ["file", "profile"],
      });
      if (flags.help) {
        writeOut(
          "Usage: nd tasks reorder --file COLUMNS.json [--json] [--profile NAME]\nThe file must contain {\"columns\":[{\"status\":\"Backlog\",\"taskIds\":[...]},...]}."
        );
        return 0;
      }
      if (!flags.file) {
        throw new Error("--file is required (JSON body with a columns array)");
      }
      const body = await readJsonFile(flags.file, "Reorder");
      const result = await callApi(flags.profile)({
        method: "POST",
        path: "tasks/reorder",
        body,
      });
      if (flags.json) {
        writeOut(JSON.stringify(result.data, null, 2));
      } else {
        writeOut("Task order updated.");
      }
      return 0;
    }

    if (subcommand === "bulk") {
      const { flags } = parseFlags(subArgs, {
        booleans: ["json"],
        strings: ["file", "profile"],
      });
      if (flags.help) {
        writeOut(
          "Usage: nd tasks bulk --file OPERATIONS.json [--json] [--profile NAME]\nThe file must contain {\"operations\":[...]} with at most 50 create/update/status operations."
        );
        return 0;
      }
      if (!flags.file) {
        throw new Error("--file is required (JSON body with an operations array)");
      }
      const body = await readJsonFile(flags.file, "Bulk");
      const result = await callApi(flags.profile)({
        method: "POST",
        path: "tasks/bulk",
        body,
      });
      const results = result.data?.results ?? [];
      if (flags.json) {
        writeOut(JSON.stringify({ results }, null, 2));
        return 0;
      }
      for (const entry of results) {
        if (entry.ok) {
          writeOut(
            `[${entry.index}] ok · ${entry.status} · ${entry.task?.reference ?? entry.taskId ?? "task"}`
          );
        } else {
          writeOut(
            `[${entry.index}] failed · ${entry.status} · ${entry.error ?? "unknown error"}`
          );
        }
      }
      return 0;
    }

    throw new Error(`Unknown task subcommand "${subcommand}". Run "nd tasks --help".`);
  }

  if (topCommand === "project") {
    return runProjectCommand(rest, context);
  }

  if (topCommand === "actors") {
    return runActorsCommand(rest, context);
  }

  if (topCommand === "epic" || topCommand === "epics") {
    return runEpicsCommand(rest, context);
  }

  if (topCommand === "roadmap") {
    return runRoadmapCommand(rest, context);
  }

  if (topCommand === "note" || topCommand === "notes") {
    return runNotesCommand(rest, context);
  }

  if (topCommand === "card" || topCommand === "cards") {
    return runCardsCommand(rest, context);
  }

  if (topCommand === "attachment" || topCommand === "attachments") {
    return runAttachmentsCommand(rest, context);
  }

  if (topCommand === "attention") {
    return runAttentionCommand(rest, context);
  }

  if (topCommand === "api") {
    return runApiCommand(rest, context);
  }

  throw new Error(`Unknown command "${topCommand}". Run "nd --help".`);
}

async function runTaskCommentAction(action, args, { callApi, writeOut }) {
  const { flags, positionals } = parseFlags(args, {
    booleans: ["json"],
    strings: ["body-file", "profile"],
  });
  if (flags.help) {
    const usages = {
      edit: "nd task comment edit <ND-123|taskId> <commentId> <message | --body-file FILE>",
      delete: "nd task comment delete <ND-123|taskId> <commentId>",
      reactions: "nd task comment reactions <ND-123|taskId> <commentId>",
      react: "nd task comment react <ND-123|taskId> <commentId> <emoji>",
      unreact: "nd task comment unreact <ND-123|taskId> <commentId> <reactionId>",
    };
    writeOut(`Usage: ${usages[action]} [--json] [--profile NAME]`);
    return 0;
  }

  const request = callApi(flags.profile);
  const taskId = await resolveTaskIdentifier(positionals[0], request);
  const commentId = positionals[1];
  if (!commentId) {
    throw new Error(`Comment ID is required: ${usagesFor(action)}`);
  }
  const base = `tasks/${taskId}/comments/${commentId}`;

  if (action === "edit") {
    const content = flags["body-file"]
      ? (await readFile(flags["body-file"], "utf8")).trim()
      : positionals.slice(2).join(" ").trim();
    if (!content) {
      throw new Error("Comment text is required (pass inline text or --body-file FILE)");
    }
    const result = await request({
      method: "PATCH",
      path: base,
      body: { content },
    });
    const comment = result.data?.comment;
    if (flags.json) {
      writeOut(JSON.stringify({ comment }, null, 2));
    } else {
      writeOut(`Updated comment ${comment?.id ?? commentId} on task ${taskId}.`);
    }
    return 0;
  }

  if (action === "delete") {
    const result = await request({ method: "DELETE", path: base });
    if (flags.json) {
      writeOut(JSON.stringify(result.data, null, 2));
    } else {
      writeOut(`Deleted comment ${commentId} from task ${taskId}.`);
    }
    return 0;
  }

  if (action === "reactions") {
    const result = await request({ method: "GET", path: `${base}/reactions` });
    const reactions = result.data?.reactions ?? [];
    if (flags.json) {
      writeOut(JSON.stringify({ reactions }, null, 2));
      return 0;
    }
    if (!reactions.length) {
      writeOut("No reactions on this comment.");
      return 0;
    }
    for (const reaction of reactions) {
      writeOut(`${reaction.emoji}  ${reaction.count}${reaction.reacted ? " (you)" : ""}`);
    }
    return 0;
  }

  if (action === "react") {
    const emoji = positionals.slice(2).join(" ").trim();
    if (!emoji) {
      throw new Error("Emoji is required: nd task comment react <ref> <commentId> <emoji>");
    }
    const result = await request({
      method: "POST",
      path: `${base}/reactions`,
      body: { emoji },
    });
    if (flags.json) {
      writeOut(JSON.stringify(result.data, null, 2));
    } else {
      writeOut(`Toggled ${emoji} on comment ${commentId}.`);
    }
    return 0;
  }

  const reactionId = positionals.slice(2).join(" ").trim();
  if (!reactionId) {
    throw new Error(
      "Reaction ID is required: nd task comment unreact <ref> <commentId> <reactionId>"
    );
  }
  const result = await request({
    method: "DELETE",
    path: `${base}/reactions/${reactionId}`,
  });
  if (flags.json) {
    writeOut(JSON.stringify(result.data, null, 2));
  } else {
    writeOut(`Removed reaction ${reactionId} from comment ${commentId}.`);
  }
  return 0;
}

function usagesFor(action) {
  const map = {
    edit: "nd task comment edit <ND-123|taskId> <commentId> <message>",
    delete: "nd task comment delete <ND-123|taskId> <commentId>",
    reactions: "nd task comment reactions <ND-123|taskId> <commentId>",
    react: "nd task comment react <ND-123|taskId> <commentId> <emoji>",
    unreact: "nd task comment unreact <ND-123|taskId> <commentId> <reactionId>",
  };
  return map[action] ?? `nd task comment ${action}`;
}
