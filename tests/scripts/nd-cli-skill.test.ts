import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";

import { runCli } from "../../packages/nd-cli/src/cli.mjs";
import { BUNDLED_SKILL_PATH, readBundledSkill } from "../../packages/nd-cli/src/commands/skill.mjs";

describe("nd skill global installer and bundled SKILL.md", () => {
  const tempDirs: string[] = [];

  async function makeTempDir(prefix: string) {
    const dir = await mkdtemp(join(tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 200,
      }).catch(() => {});
    }
  });

  test("bundled SKILL.md stays compact and covers identity, discovery, safety, and recovery rules", async () => {
    const markdown = await readBundledSkill();
    const lines = markdown.trim().split(/\r?\n/);

    expect(lines.length).toBeLessThanOrEqual(80);
    expect(markdown).toMatch(/^---\r?\nname: nexusdash\r?\ndescription: /);
    expect(markdown).toContain("nd status");
    expect(markdown).toContain("ND_PROFILE");
    expect(markdown).toContain("--profile");
    expect(markdown).toContain("nd --help");
    expect(markdown).toContain("nd tasks search");
    expect(markdown).toContain("Done");
    expect(markdown).toContain("nd login");
    expect(markdown).toContain("nd skill install");
    expect(markdown).toContain(".config/.nd-*.env");
  });

  test("nd skill install auto-detects client homes, reports status, and uninstalls without touching siblings", async () => {
    const userHome = await makeTempDir("nd1014-home-");
    // Simulate a machine with Antigravity (~/.gemini) and Claude Code (~/.claude), but not Codex.
    await mkdir(join(userHome, ".gemini", "skills", "other-skill"), { recursive: true });
    await writeFile(
      join(userHome, ".gemini", "skills", "other-skill", "SKILL.md"),
      "keep me",
      "utf8"
    );
    await mkdir(join(userHome, ".claude"), { recursive: true });

    const out: string[] = [];
    const run = (argv: string[]) => {
      out.length = 0;
      return runCli(argv, {
        userHome,
        stdout: (line: string) => out.push(line),
      });
    };

    // path + show
    expect(await run(["skill", "path"])).toBe(0);
    expect(out[0]).toBe(BUNDLED_SKILL_PATH);

    expect(await run(["skill", "show"])).toBe(0);
    expect(out.join("\n")).toContain("name: nexusdash");

    // Auto-detected install writes shared ~/.agents + detected ~/.gemini & ~/.claude, skips ~/.codex.
    expect(await run(["skill", "install", "--json"])).toBe(0);
    const installResult = JSON.parse(out.join("\n"));
    expect(installResult.installed.map((entry: { id: string }) => entry.id)).toEqual([
      "agents",
      "antigravity",
      "claude",
    ]);

    const bundled = await readBundledSkill();
    expect(
      await readFile(join(userHome, ".agents", "skills", "nexusdash", "SKILL.md"), "utf8")
    ).toBe(bundled);
    expect(
      await readFile(join(userHome, ".gemini", "skills", "nexusdash", "SKILL.md"), "utf8")
    ).toBe(bundled);
    expect(
      await readFile(join(userHome, ".claude", "skills", "nexusdash", "SKILL.md"), "utf8")
    ).toBe(bundled);

    // Status reflects up_to_date vs not_installed and catches stale edits.
    await writeFile(
      join(userHome, ".claude", "skills", "nexusdash", "SKILL.md"),
      "# stale copy\n",
      "utf8"
    );
    expect(await run(["skill", "status", "--json"])).toBe(0);
    const statusResult = JSON.parse(out.join("\n"));
    const byId = Object.fromEntries(
      statusResult.targets.map((entry: { id: string; state: string }) => [
        entry.id,
        entry.state,
      ])
    );
    expect(byId).toEqual({
      agents: "up_to_date",
      antigravity: "up_to_date",
      claude: "outdated",
      codex: "not_installed",
    });

    // --all installs into codex as well and refreshes outdated claude copy.
    expect(await run(["skill", "install", "--all"])).toBe(0);
    expect(
      await readFile(join(userHome, ".codex", "skills", "nexusdash", "SKILL.md"), "utf8")
    ).toBe(bundled);
    expect(
      await readFile(join(userHome, ".claude", "skills", "nexusdash", "SKILL.md"), "utf8")
    ).toBe(bundled);

    // Custom --dir install works independently.
    const customDir = await makeTempDir("nd1014-custom-");
    expect(await run(["skill", "install", "--dir", customDir])).toBe(0);
    expect(
      await readFile(join(customDir, "nexusdash", "SKILL.md"), "utf8")
    ).toBe(bundled);

    // Unknown target fails cleanly.
    await expect(run(["skill", "install", "--target", "bogus"])).rejects.toThrow(
      /Unknown skill target/i
    );

    // Uninstall removes only nexusdash/SKILL.md and preserves sibling skills.
    expect(await run(["skill", "uninstall", "--json"])).toBe(0);
    const removedResult = JSON.parse(out.join("\n"));
    expect(removedResult.removed).toHaveLength(4);
    expect(
      await readFile(join(userHome, ".gemini", "skills", "other-skill", "SKILL.md"), "utf8")
    ).toBe("keep me");
  });
});
