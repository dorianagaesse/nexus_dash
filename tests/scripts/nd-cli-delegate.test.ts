import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";

import { runCli } from "../../packages/nd-cli/src/cli.mjs";
import { parseTtlSeconds } from "../../packages/nd-cli/src/commands/delegate.mjs";
import { grantVaultKey, readProfile, writeProfile } from "../../packages/nd-cli/src/profiles.mjs";

function createMemoryVault() {
  const map = new Map<string, string>();
  return {
    map,
    async write(key: string, value: string) {
      map.set(key, String(value));
    },
    async read(key: string) {
      return map.get(key) ?? null;
    },
    async remove(key: string) {
      map.delete(key);
    },
  };
}

describe("nd delegate CLI command", () => {
  const tempDirs: string[] = [];

  async function makeTempDir(prefix: string) {
    const dir = await mkdtemp(join(tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
    }
  });

  test("parses valid TTL durations and rejects out-of-range values", () => {
    expect(parseTtlSeconds(undefined)).toBeUndefined();
    expect(parseTtlSeconds("5m")).toBe(300);
    expect(parseTtlSeconds("4h")).toBe(14_400);
    expect(parseTtlSeconds("24h")).toBe(86_400);
    expect(parseTtlSeconds("600")).toBe(600);
    expect(() => parseTtlSeconds("60s")).toThrow(/between 5m/i);
    expect(() => parseTtlSeconds("48h")).toThrow(/between 5m/i);
    expect(() => parseTtlSeconds("forever")).toThrow(/Invalid --ttl/i);
  });

  test("mints a worker identity using SHA-256 secret hash and stores an isolated local profile", async () => {
    const homeDir = await makeTempDir("nd1224-cli-delegate-");
    const vault = createMemoryVault();
    const oscarProfile = {
      profile: "default",
      origin: "https://nexus-dash.app",
      projectId: "proj-1",
      projectName: "NexusDash",
      identityId: "oscar",
      identityName: "Oscar",
      deviceId: "dev-oscar",
      deviceName: "Laptop",
      scopes: ["project:read", "task:read", "task:write"],
      canMoveTasksToDone: false,
    };
    await writeProfile(oscarProfile, { homeDir });
    await vault.write(grantVaultKey(oscarProfile), "oscar-secret");

    let sentBody: Record<string, unknown> | null = null;
    const fetchMock = vi.fn(async (input: URL | string, init?: RequestInit) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/auth/agent/runtime") {
        return Response.json({
          accessToken: "bearer-oscar",
          accessTokenExpiresAt: new Date(Date.now() + 300_000).toISOString(),
          sessionId: "sess-oscar",
          sessionExpiresAt: new Date(Date.now() + 3_600_000).toISOString(),
          projectId: "proj-1",
          identityId: "oscar",
          identityName: "Oscar",
          deviceId: "dev-oscar",
        });
      }
      if (url.pathname === "/api/projects/proj-1/agent-identities/delegate") {
        sentBody = JSON.parse(String(init?.body));
        return Response.json(
          {
            identity: {
              id: "worker-1",
              name: sentBody?.name,
              descriptiveLabels: sentBody?.descriptiveLabels ?? [],
              projectId: "proj-1",
              projectName: "NexusDash",
              delegatedByCredentialId: "oscar",
              delegatedByName: "Oscar",
              scopes: sentBody?.scopes ?? ["task:read"],
              canMoveTasksToDone: false,
              canDelegateIdentities: false,
              expiresAt: "2026-12-27T08:00:00.000Z",
            },
            device: {
              id: "dev-worker-1",
              name: "worker-ds-1 (delegated)",
              expiresAt: "2026-12-27T08:00:00.000Z",
            },
          },
          { status: 201 }
        );
      }
      throw new Error(`Unhandled URL: ${url}`);
    });

    const out: string[] = [];
    const exitCode = await runCli(
      [
        "delegate",
        "--name",
        "worker-ds-1",
        "--as",
        "ds-1",
        "--scopes",
        "project:read,task:read",
        "--label",
        "deepseek",
        "--ttl",
        "4h",
      ],
      {
        homeDir,
        vault,
        fetchImpl: fetchMock,
        stdout: (line: string) => out.push(line),
      }
    );
    expect(exitCode).toBe(0);
    expect(out.join("\n")).toContain('Delegated worker "worker-ds-1" (worker-1)');
    expect(out.join("\n")).toContain("ND_PROFILE=ds-1");

    // Verify stored vault secret hashes to the exact installSecretHash sent to the server.
    const savedWorker = await readProfile("ds-1", { homeDir });
    expect(savedWorker).toMatchObject({
      profile: "ds-1",
      identityId: "worker-1",
      deviceId: "dev-worker-1",
      scopes: ["project:read", "task:read"],
    });
    const storedSecret = await vault.read(grantVaultKey(savedWorker));
    expect(storedSecret).toBeTruthy();
    expect(
      createHash("sha256").update(storedSecret!).digest("hex")
    ).toBe(sentBody!.installSecretHash);
    expect(sentBody!.ttlSeconds).toBe(14_400);

    // Omitting --scopes fails before sending any HTTP request.
    const callsBeforeOmitted = fetchMock.mock.calls.length;
    await expect(
      runCli(["delegate", "--name", "worker-no-scopes", "--as", "ds-2"], {
        homeDir,
        vault,
        fetchImpl: fetchMock,
        stdout: () => {},
      })
    ).rejects.toThrow(/--scopes is required/i);
    expect(fetchMock.mock.calls.length).toBe(callsBeforeOmitted);

    // Refuses to overwrite existing profile without --replace.
    await expect(
      runCli(
        ["delegate", "--name", "worker-ds-2", "--as", "ds-1", "--scopes", "task:read"],
        {
          homeDir,
          vault,
          fetchImpl: fetchMock,
          stdout: () => {},
        }
      )
    ).rejects.toThrow(/already exists.*--replace/i);

    // Failed vault write during --replace preserves the existing working profile + grant, then retry succeeds.
    let failNextWrite = true;
    const flakyVault = {
      ...vault,
      async write(key: string, value: string) {
        if (failNextWrite) {
          failNextWrite = false;
          throw new Error("OS vault locked");
        }
        return vault.write(key, value);
      },
    };
    await expect(
      runCli(
        [
          "delegate",
          "--name",
          "worker-ds-replacement",
          "--as",
          "ds-1",
          "--scopes",
          "task:read",
          "--replace",
        ],
        {
          homeDir,
          vault: flakyVault,
          fetchImpl: fetchMock,
          stdout: () => {},
        }
      )
    ).rejects.toThrow(/OS vault locked/);

    // Original ds-1 profile & grant remain completely intact after vault failure!
    const preserved = await readProfile("ds-1", { homeDir });
    expect(preserved).toMatchObject({
      profile: "ds-1",
      identityId: "worker-1",
      identityName: "worker-ds-1",
      deviceId: "dev-worker-1",
    });
    expect(await vault.read(grantVaultKey(preserved))).toBe(storedSecret);

    // Retry with unlocked vault succeeds cleanly.
    expect(
      await runCli(
        [
          "delegate",
          "--name",
          "worker-ds-replacement",
          "--as",
          "ds-1",
          "--scopes",
          "task:read",
          "--replace",
        ],
        {
          homeDir,
          vault: flakyVault,
          fetchImpl: fetchMock,
          stdout: () => {},
        }
      )
    ).toBe(0);
    expect(await readProfile("ds-1", { homeDir })).toMatchObject({
      profile: "ds-1",
      identityName: "worker-ds-replacement",
    });
  });

  test("top-level nd --help documents --scopes as required for nd delegate", async () => {
    const out: string[] = [];
    const code = await runCli(["--help"], {
      stdout: (line: string) => out.push(line),
    });
    expect(code).toBe(0);
    const help = out.join("\n");
    expect(help).toContain("nd delegate --name WORKER --as PROFILE --scopes s1,s2");
    expect(help).not.toContain("[--scopes s1,s2]");
  });
});
