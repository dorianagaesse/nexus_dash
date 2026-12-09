import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseFlags, renderJson, repeatedFlag } from "../args.mjs";

export const SKILL_NAME = "nexusdash";
export const BUNDLED_SKILL_PATH = fileURLToPath(
  new URL("../../skill/SKILL.md", import.meta.url)
);

export const SKILL_TARGETS = [
  {
    id: "agents",
    label: "Shared (~/.agents/skills)",
    detectDir: ".agents",
    skillsRelDir: [".agents", "skills"],
    alwaysDefault: true,
  },
  {
    id: "antigravity",
    label: "Antigravity / Gemini (~/.gemini/skills)",
    detectDir: ".gemini",
    skillsRelDir: [".gemini", "skills"],
    alwaysDefault: false,
  },
  {
    id: "claude",
    label: "Claude Code (~/.claude/skills)",
    detectDir: ".claude",
    skillsRelDir: [".claude", "skills"],
    alwaysDefault: false,
  },
  {
    id: "codex",
    label: "Codex (~/.codex/skills)",
    detectDir: ".codex",
    skillsRelDir: [".codex", "skills"],
    alwaysDefault: false,
  },
];

const SKILL_TARGET_MAP = new Map(SKILL_TARGETS.map((target) => [target.id, target]));

const SKILL_HELP = `Usage:
  nd skill install [--target agents|antigravity|claude|codex] [--all] [--dir PATH] [--json]
  nd skill status [--json]
  nd skill uninstall [--target agents|antigravity|claude|codex] [--all] [--dir PATH] [--json]
  nd skill show
  nd skill path

By default, "nd skill install" installs into ~/.agents/skills/nexusdash/SKILL.md
and any detected client directories (~/.gemini, ~/.claude, ~/.codex).
Pass --all to install into every supported client directory.`;

async function pathExists(targetPath) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export async function readBundledSkill() {
  return readFile(BUNDLED_SKILL_PATH, "utf8");
}

function resolveTargetFile(userHome, target) {
  return join(userHome, ...target.skillsRelDir, SKILL_NAME, "SKILL.md");
}

async function resolveSelectedDestinations(flags, userHome) {
  const explicitTargets = (repeatedFlag(flags, "target") ?? []).map((value) =>
    value.trim().toLowerCase()
  );
  for (const id of explicitTargets) {
    if (!SKILL_TARGET_MAP.has(id)) {
      throw new Error(
        `Unknown skill target "${id}". Choose from: ${SKILL_TARGETS.map((t) => t.id).join(", ")}.`
      );
    }
  }

  const customDirs = (flags.dir ?? []).map((dir) => resolve(dir));
  const destinations = [];
  const seen = new Set();

  const pushDestination = (id, label, filePath) => {
    const key = resolve(filePath).toLowerCase();
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    destinations.push({ id, label, path: filePath });
  };

  if (customDirs.length > 0 && explicitTargets.length === 0 && !flags.all) {
    for (const dir of customDirs) {
      pushDestination("custom", `Custom (${dir})`, join(dir, SKILL_NAME, "SKILL.md"));
    }
    return destinations;
  }

  let selectedTargets;
  if (flags.all) {
    selectedTargets = SKILL_TARGETS;
  } else if (explicitTargets.length > 0) {
    selectedTargets = explicitTargets.map((id) => SKILL_TARGET_MAP.get(id));
  } else {
    selectedTargets = [];
    for (const target of SKILL_TARGETS) {
      if (target.alwaysDefault || (await pathExists(join(userHome, target.detectDir)))) {
        selectedTargets.push(target);
      }
    }
  }

  for (const target of selectedTargets) {
    pushDestination(target.id, target.label, resolveTargetFile(userHome, target));
  }
  for (const dir of customDirs) {
    pushDestination("custom", `Custom (${dir})`, join(dir, SKILL_NAME, "SKILL.md"));
  }
  return destinations;
}

export async function runSkillCommand(args, context) {
  const [subcommand, ...rest] = args;
  if (!subcommand || subcommand === "--help" || subcommand === "-h" || subcommand === "help") {
    context.writeOut(SKILL_HELP);
    return 0;
  }

  const userHome = context.userHome ?? homedir();

  if (subcommand === "path") {
    const { flags } = parseFlags(rest, { booleans: ["json"] });
    if (flags.help) {
      context.writeOut("Usage: nd skill path [--json]");
      return 0;
    }
    context.writeOut(
      flags.json ? renderJson({ path: BUNDLED_SKILL_PATH }) : BUNDLED_SKILL_PATH
    );
    return 0;
  }

  if (subcommand === "show") {
    const { flags } = parseFlags(rest, {});
    if (flags.help) {
      context.writeOut("Usage: nd skill show");
      return 0;
    }
    const content = await readBundledSkill();
    context.writeOut(content.trimEnd());
    return 0;
  }

  if (subcommand === "status") {
    const { flags } = parseFlags(rest, { booleans: ["json"] });
    if (flags.help) {
      context.writeOut("Usage: nd skill status [--json]");
      return 0;
    }
    const bundled = await readBundledSkill();
    const targets = [];
    for (const target of SKILL_TARGETS) {
      const filePath = resolveTargetFile(userHome, target);
      const clientDetected =
        target.alwaysDefault || (await pathExists(join(userHome, target.detectDir)));
      let state = "not_installed";
      try {
        const installedContent = await readFile(filePath, "utf8");
        state = installedContent === bundled ? "up_to_date" : "outdated";
      } catch (error) {
        if (error?.code !== "ENOENT") {
          throw error;
        }
      }
      targets.push({
        id: target.id,
        label: target.label,
        path: filePath,
        clientDetected,
        state,
      });
    }

    if (flags.json) {
      context.writeOut(
        renderJson({
          skill: SKILL_NAME,
          sourcePath: BUNDLED_SKILL_PATH,
          targets,
        })
      );
      return 0;
    }

    for (const entry of targets) {
      const statusLabel =
        entry.state === "up_to_date"
          ? "installed (up to date)"
          : entry.state === "outdated"
            ? "installed (outdated — run `nd skill install`)"
            : entry.clientDetected
              ? "not installed (client detected)"
              : "not installed";
      context.writeOut(`${entry.id}: ${statusLabel} — ${entry.path}`);
    }
    return 0;
  }

  if (subcommand === "install") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["all", "json"],
      arrays: ["target", "dir"],
    });
    if (flags.help) {
      context.writeOut(SKILL_HELP);
      return 0;
    }
    if (positionals.length > 0) {
      throw new Error(`Unexpected argument "${positionals[0]}" for nd skill install`);
    }

    const content = await readBundledSkill();
    const destinations = await resolveSelectedDestinations(flags, userHome);
    const installed = [];
    for (const destination of destinations) {
      await mkdir(dirname(destination.path), { recursive: true });
      await writeFile(destination.path, content, "utf8");
      installed.push(destination);
    }

    if (flags.json) {
      context.writeOut(
        renderJson({
          skill: SKILL_NAME,
          installed,
        })
      );
      return 0;
    }

    context.writeOut(
      `Installed global "${SKILL_NAME}" skill to ${installed.length} location${installed.length === 1 ? "" : "s"}:`
    );
    for (const entry of installed) {
      context.writeOut(`- ${entry.id}: ${entry.path}`);
    }
    context.writeOut(
      'Start a new coding client session so the "nexusdash" skill is indexed.'
    );
    return 0;
  }

  if (subcommand === "uninstall") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["all", "json"],
      arrays: ["target", "dir"],
    });
    if (flags.help) {
      context.writeOut(
        "Usage: nd skill uninstall [--target agents|antigravity|claude|codex] [--all] [--dir PATH] [--json]"
      );
      return 0;
    }
    if (positionals.length > 0) {
      throw new Error(`Unexpected argument "${positionals[0]}" for nd skill uninstall`);
    }

    const destinations = await resolveSelectedDestinations(
      flags.all || (flags.target?.length ?? 0) > 0 || (flags.dir?.length ?? 0) > 0
        ? flags
        : { ...flags, all: true },
      userHome
    );
    const removed = [];
    for (const destination of destinations) {
      if (await pathExists(destination.path)) {
        await rm(destination.path, { force: true });
        await rm(dirname(destination.path), { recursive: false }).catch(() => {});
        removed.push(destination);
      }
    }

    if (flags.json) {
      context.writeOut(renderJson({ skill: SKILL_NAME, removed }));
      return 0;
    }
    if (!removed.length) {
      context.writeOut(`No installed "${SKILL_NAME}" skill files found.`);
      return 0;
    }
    context.writeOut(`Removed "${SKILL_NAME}" skill from ${removed.length} location${removed.length === 1 ? "" : "s"}:`);
    for (const entry of removed) {
      context.writeOut(`- ${entry.id}: ${entry.path}`);
    }
    return 0;
  }

  throw new Error(
    `Unknown skill subcommand "${subcommand}". Run "nd skill --help".`
  );
}
