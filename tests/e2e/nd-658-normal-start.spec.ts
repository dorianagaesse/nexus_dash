import { expect, test } from "@playwright/test";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { LocalBroker } from "../../scripts/agent-runtime/local-broker.mjs";
import { createVault } from "../../scripts/agent-runtime/vault.mjs";
import { pairDevice } from "../../scripts/agent-runtime/client.mjs";
import { signInAsVerifiedUser } from "./helpers/auth-helpers";
import { runOrdinaryClientSmoke } from "./helpers/agent-client-smoke";
import { expectAgentResponseOk, protectAgentReports } from "./helpers/agent-reporting";

protectAgentReports();

// Native stores require an unlocked desktop vault. The dedicated native job
// enables this on Linux/macOS; Windows runs it with the signed-in user's DPAPI.
test("independent CLI processes select and retain runtime identities through the native vault", async ({ page }, testInfo) => {
  test.skip(process.platform !== "win32" && process.env.ND_NATIVE_VAULT_TEST !== "1", "Needs native unlocked OS vault; run the native identity workflow");
  test.setTimeout(process.env.ND_LONG_RUNTIME_TEST === "1" || process.env.ND_ACTUAL_CLIENT_TEST === "1" ? 720_000 : 180_000);
  await signInAsVerifiedUser(page);
  const created = await page.request.post("/api/projects", { data: { name: `ND658 ordinary clients ${Date.now()}` } });
  expect(created.status()).toBe(201);
  const { project } = await created.json();
  const root = `/api/projects/${project.id}`;
  const base = String(testInfo.project.use.baseURL);
  const scopes = ["task:read", "task:write"];
  const manage = async (command: Record<string, unknown>) => {
    const response = await page.request.post(`${root}/agent-identities`, { data: command });
    expectAgentResponseOk(response, "Manage agent identity");
    return response.json();
  };
  const oscar = await manage({ operation: "create", name: "Oscar", descriptiveLabels: ["Orchestrator"], scopes, canMoveTasksToDone: true });
  const nova = await manage({ operation: "create", name: "Nova", scopes, canMoveTasksToDone: false });
  const vault = createVault();
  const directory = await mkdtemp(join(tmpdir(), "nd658-native-"));
  const binding = (identityId: string) => ({ base, projectId: project.id, identityId });
  for (const identity of [oscar, nova]) {
    const authorization = await manage({ operation: "authorize-device", identityId: identity.identityId,
      name: `Native ${process.platform}`, scopes, canMoveTasksToDone: identity === oscar });
    await pairDevice(binding(identity.identityId), authorization.pairingCode, vault);
  }
  // The POSIX native workflow exercises detached startup and can signal the
  // broker for graceful teardown. Keep in-process teardown on Windows.
  const broker = process.platform === "win32" ? await new LocalBroker(directory, vault).start() : null;
  // No wrapper, inherited ND variables or persistent shell. Every command below
  // is a fresh Node process, identical to a terminal tool in an existing client.
  const cli = async (command: string, args: string[], expectedCode = 0) => {
    const env = { ...process.env };
    for (const name of Object.keys(env)) if (/^ND_AGENT_|^NEXUSDASH_.*(?:KEY|TOKEN)/i.test(name)) delete env[name];
    const result = await new Promise<{ code: number; stdout: string; stderr: string }>((accept) => {
      execFile(process.execPath, [resolve("scripts/nd-agent.mjs"), "session", command, "--broker", directory, ...args],
        { env, windowsHide: true, timeout: 60_000 }, (error, stdout, stderr) => accept({ code: error ? Number(error.code) || 1 : 0, stdout, stderr }));
    });
    expect(/nd_agent_|accessToken|runtimeCredential|pairingCode/.test(result.stderr), "CLI errors omit credentials").toBe(false);
    expect(result.code, `nd-agent session ${command}`).toBe(expectedCode);
    return result.stdout.trim() ? JSON.parse(result.stdout) : null;
  };
  const open = (identityId: string, client: string) => cli("open", ["--base", base, "--project", project.id, "--identity", identityId, "--client", client]);
  let fileNumber = 0;
  const request = async (sessionId: string, method: string, path: string, body?: unknown, expectedCode = 0) => {
    const args = ["--session", sessionId, "--method", method, "--path", path];
    if (body) {
      const file = join(directory, `body-${++fileNumber}.json`);
      await writeFile(file, JSON.stringify(body));
      args.push("--body-file", file);
    }
    return cli("request", args, expectedCode);
  };
  try {
    const [a, b] = await Promise.all([
      open(oscar.identityId, "Codex CLI / conversation A"),
      open(oscar.identityId, "Codex VS Code / conversation B"),
    ]);
    const n = await open(nova.identityId, "Claude Code / DeepSeek conversation C");
    expect(new Set([a.sessionId, b.sessionId, n.sessionId]).size).toBe(3);
    expect(a.identityId).toBe(b.identityId);
    expect(a.canMoveTasksToDone).toBe(true);
    expect(n.canMoveTasksToDone).toBe(false);
    expect(/accessToken|runtimeCredential|capability/.test(JSON.stringify(a)), "Session omits credentials").toBe(false);
    if (process.env.ND_ACTUAL_CLIENT_TEST === "1") {
      const clients = await runOrdinaryClientSmoke({ directory, base, projectId: project.id, oscarId: oscar.identityId, novaId: nova.identityId });
      const results = clients.map(({ client, code, output }) => ({
        client, code, passed: /"passed"\s*:\s*true/.test(output),
      }));
      await testInfo.attach("actual-client-smoke", { body: JSON.stringify(results, null, 2), contentType: "application/json" });
      for (const result of results) {
        expect(result.code, result.client).toBe(0);
        expect(result.passed, result.client).toBe(true);
      }
      const snapshot = await (await page.request.get(`${root}/agent-identities`)).json();
      const clientSessions = snapshot.identities.flatMap((identity: { devices: { sessions: { id: string; client: string }[] }[] }) => identity.devices.flatMap((device) => device.sessions))
        .filter((session: { client: string }) => ["Codex ordinary A", "Codex ordinary B", "Claude Code ordinary C", "Claude Code ordinary D"].includes(session.client));
      expect(new Set(clientSessions.map((session: { id: string }) => session.id)).size).toBe(4);
      const actualTasks = (await (await page.request.get(`${root}/tasks`)).json()).tasks;
      for (const [name, identityId, status] of [["Codex ordinary A", oscar.identityId, "Done"], ["Codex ordinary B", oscar.identityId, "Done"],
        ["Claude Code ordinary C", nova.identityId, "Backlog"], ["Claude Code ordinary D", oscar.identityId, "Done"]]) {
        expect(actualTasks.find((task: { title: string }) => task.title === `${name} updated contribution`)).toMatchObject({ createdBy: { id: identityId }, status });
      }
    }
    if (process.env.ND_LONG_RUNTIME_TEST === "1") {
      // Let the issued five-minute bearer really expire. Request renewal is
      // automatic and must retain the original session, device and actor.
      await new Promise<void>((accept) => setTimeout(accept, 301_000));
      await request(n.sessionId, "GET", `${root}/tasks`);
      expect((await cli("status", ["--session", n.sessionId])).sessionId).toBe(n.sessionId);
    }
    const made = await request(a.sessionId, "POST", `${root}/tasks`, { title: "Normal-start contribution", assignee: { kind: "agent", id: oscar.identityId } });
    const task = made.task;
    expect(task.createdBy.id).toBe(oscar.identityId);
    const search = await request(b.sessionId, "GET", `${root}/tasks/search?q=Normal-start`);
    expect(JSON.stringify(search)).toContain(task.id);
    await request(a.sessionId, "PATCH", `${root}/tasks/${task.id}`, { title: "Updated through another shell invocation" });
    const comment = await request(b.sessionId, "POST", `${root}/tasks/${task.id}/comments`, { content: "Same persistent actor" });
    expect(comment.comment.author.id).toBe(oscar.identityId);
    await request(n.sessionId, "POST", `${root}/tasks/${task.id}/status`, { status: "Done" }, 1);
    await request(a.sessionId, "POST", `${root}/tasks/${task.id}/status`, { status: "Done" });
    await request(a.sessionId, "GET", "/api/projects/wrong/tasks", undefined, 1);
    await cli("status", [], 1);
    await manage({ operation: "update", identityId: oscar.identityId, name: "Oscar renamed", descriptiveLabels: ["Coordinator"], scopes: ["task:read"], canMoveTasksToDone: false });
    const reduced = await cli("status", ["--session", b.sessionId]);
    expect(reduced).toMatchObject({ identityName: "Oscar renamed", scopes: ["task:read"], canMoveTasksToDone: false });
    await request(b.sessionId, "POST", `${root}/tasks`, { title: "Must not write" }, 1);
    await cli("close", ["--session", a.sessionId]);
    await request(a.sessionId, "GET", `${root}/tasks`, undefined, 1);
    await request(b.sessionId, "GET", `${root}/tasks`);
    await manage({ operation: "end-session", identityId: oscar.identityId, sessionId: b.sessionId });
    await cli("status", ["--session", b.sessionId], 1);
    await request(b.sessionId, "GET", `${root}/tasks`, undefined, 1);
    await request(n.sessionId, "GET", `${root}/tasks`);
    // A subsequent permission increase cannot raise Nova's original ceiling.
    await manage({ operation: "update", identityId: nova.identityId, name: "Nova", scopes, canMoveTasksToDone: true });
    expect((await cli("status", ["--session", n.sessionId])).canMoveTasksToDone).toBe(false);
    await manage({ operation: "deactivate", identityId: oscar.identityId });
    const retained = await request(n.sessionId, "GET", `${root}/tasks/${task.id}/comments`);
    expect(retained.comments.find((entry: { id: string }) => entry.id === comment.comment.id).author.id).toBe(oscar.identityId);
    const journal = await readFile(join(directory, "sessions.json"), "utf8");
    expect(/accessToken|runtimeCredential|capability/.test(journal), "Journal omits credentials").toBe(false);
    await testInfo.attach("native-cli-evidence", { body: JSON.stringify({ platform: process.platform, oscarId: oscar.identityId,
      sessions: [a.sessionId, b.sessionId, n.sessionId], broker: "independent", commandProcesses: "fresh per invocation",
      clientNames: "descriptive test labels; this does not prove real IDE conversations or physical laptops" }, null, 2), contentType: "application/json" });
  } finally {
    if (broker) {
      await broker.close();
    } else {
      const endpointFile = join(directory, "endpoint.json");
      const endpoint = await readFile(endpointFile, "utf8").catch((error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return null;
        throw error;
      });
      if (endpoint) {
        const { pid } = JSON.parse(endpoint);
        process.kill(pid, "SIGTERM");
        await expect.poll(async () => readFile(join(directory, "broker.lock"), "utf8").catch((error: NodeJS.ErrnoException) => {
          if (error.code === "ENOENT") return null;
          throw error;
        }), { timeout: 20_000 }).toBeNull();
      }
    }
  }
});
