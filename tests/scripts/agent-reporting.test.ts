import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

const require = createRequire(import.meta.url);

async function runReport(options: string[], extraReporter?: string) {
  const dir = await mkdtemp(join(tmpdir(), "nd-report-"));
  const marker = randomUUID();
  try {
    const run = spawnSync(process.execPath, [
      require.resolve("@playwright/test/cli"), "test",
      "--config", "tests/scripts/support/agent-report.config.ts",
      "--output", join(dir, "results"),
      ...options,
    ], {
      env: {
        ...process.env,
        PLAYWRIGHT_HTML_OUTPUT_DIR: join(dir, "report"),
        PLAYWRIGHT_HTML_OPEN: "never",
        PW_TEST_REPORTER: extraReporter,
        TEST_HEADER_MARKER: marker,
        VERCEL_AUTOMATION_BYPASS_SECRET: marker,
      },
      encoding: "utf8",
      timeout: 45_000,
    });
    const log = run.stdout + run.stderr;
    expect(run.status, log).toBe(1);
    expect(log).not.toContain(marker);
    const files = await readdir(dir, { recursive: true });
    expect(files.some((name) => name.endsWith("trace.zip"))).toBe(false);
    const contexts = files.filter((name) => name.endsWith(".md"));
    expect(contexts.length).toBeGreaterThan(0);
    for (const file of contexts) {
      expect(await readFile(join(dir, file), "utf8")).not.toContain(marker);
    }

    // Playwright embeds the step and result errors in a ZIP in index.html.
    const html = await readFile(join(dir, "report", "index.html"), "utf8");
    const data = html.match(/data:application\/zip;base64,([A-Za-z0-9+/=]+)</);
    expect(data, "Expected an embedded Playwright report").not.toBeNull();
    const path = join(dir, "report.zip");
    await writeFile(path, Buffer.from(data![1], "base64"));
    const { ZipFile } = require("playwright-core/lib/coreBundle").utils;
    const zip = new ZipFile(path);
    try {
      const entries: string[] = await zip.entries();
      const report = (await Promise.all(entries.map((name) => zip.read(name)))).join("\n");
      expect(report).not.toContain(marker);
      return { log, report };
    } finally {
      zip.close();
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("agent reports retain transport diagnostics without headers on failure and retry", async () => {
  const { log, report } = await runReport(["--trace=on"]);
  expect(log).toMatch(/ECONNRESET|socket hang up/i);
  expect(log).toContain("Authorization: [redacted]");
  expect(report).toMatch(/ECONNRESET|socket hang up/i);
  expect(report).toContain("Signed upload (HTTP 204)");
  expect(report).toContain("Authentication retry failed");
  expect(report).toContain('"retry":1');
}, 50_000);

test.each([
  { flag: "html", extra: undefined },
  { flag: "list", extra: "html" },
])("rejects unredacted reports before requests (--reporter=$flag, PW_TEST_REPORTER=$extra)", async ({ flag, extra }) => {
  const { report } = await runReport(["--reporter=" + flag, "--retries=0"], extra);
  expect(report).toContain("Agent tests require header redaction");
  expect(report).not.toMatch(/ECONNRESET|socket hang up/i);
}, 50_000);
