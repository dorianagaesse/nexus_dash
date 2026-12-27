import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";

import { buildAgentOpenApiDocument } from "@/lib/agent-onboarding";
import { runCli } from "../../packages/nd-cli/src/cli.mjs";

const PROJECT_PATH_PREFIX = "/api/projects/{projectId}";
const HTTP_METHODS = ["get", "post", "patch", "put", "delete"] as const;

interface OpenApiOperationPattern {
  signature: string;
  method: string;
  matcher: RegExp;
}

function escapeRegexLiteral(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractLiveProjectOpenApiOperations(): OpenApiOperationPattern[] {
  const document = buildAgentOpenApiDocument("https://nexus-dash.example");
  const operations: OpenApiOperationPattern[] = [];

  for (const [rawPath, pathItem] of Object.entries(document.paths)) {
    if (
      rawPath !== PROJECT_PATH_PREFIX &&
      !rawPath.startsWith(`${PROJECT_PATH_PREFIX}/`)
    ) {
      continue;
    }
    const relativeTemplate =
      rawPath === PROJECT_PATH_PREFIX
        ? "/"
        : rawPath.slice(PROJECT_PATH_PREFIX.length);
    const normalizedTemplate = relativeTemplate.replace(/\{[^/}]+\}/g, "{param}");
    const regexSource = relativeTemplate
      .split("/")
      .map((segment) =>
        /^\{[^/}]+\}$/.test(segment) ? "[^/]+" : escapeRegexLiteral(segment)
      )
      .join("/");
    const matcher = new RegExp(`^${regexSource}$`);

    for (const methodKey of HTTP_METHODS) {
      if (methodKey in pathItem && pathItem[methodKey as keyof typeof pathItem]) {
        const method = methodKey.toUpperCase();
        operations.push({
          signature: `${method} ${normalizedTemplate}`,
          method,
          matcher,
        });
      }
    }
  }

  return operations;
}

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

const task = {
  id: "task-950",
  reference: "ND-950",
  title: "CLI coverage",
  status: "In Progress",
  labels: ["feature"],
  assignee: null,
  description: "desc",
};

const comment = {
  id: "c1",
  content: "hello",
  createdAt: "2026-11-29T00:00:00.000Z",
  author: { id: "oscar", kind: "agent", displayName: "Oscar" },
};

const epic = {
  id: "e1",
  name: "Epic",
  description: "Epic description",
  status: "In progress",
  progressPercent: 50,
  taskCount: 2,
  completedTaskCount: 1,
  linkedTasks: [{ id: "task-950", referenceNumber: 950, title: "CLI", status: "In Progress", archivedAt: null }],
  archivedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const phase = {
  id: "p1",
  title: "Phase",
  description: null,
  targetDate: null,
  status: "planned",
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  events: [],
};

const roadmapEvent = {
  id: "ev1",
  phaseId: "p1",
  title: "Event",
  description: null,
  targetDate: null,
  status: "planned",
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const note = {
  id: "n1",
  projectId: "proj-1",
  title: "Note",
  visibility: "team",
  status: "open",
  scheduledAt: null,
  labels: [],
  participants: [],
  actions: [],
};

const card = {
  id: "c1",
  title: "Card",
  content: "Body",
  color: "#FDE2E4",
  createdAt: "2026-01-01T00:00:00.000Z",
  attachments: [],
};

describe("nd CLI project API coverage", () => {
  const tempDirs: string[] = [];

  async function makeTempDir(prefix: string) {
    const dir = await mkdtemp(join(tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(
        () => {}
      );
    }
  });

  test("every documented agent API operation is reachable through first-class commands", async () => {
    const homeDir = await makeTempDir("nd950-coverage-");
    const vault = createMemoryVault();
    const lines: string[] = [];
    const calls: Array<{ method: string; path: string; search: string; body: unknown }> = [];
    const fileDir = await makeTempDir("nd950-files-");
    const uploadFile = join(fileDir, "note.txt");
    await writeFile(uploadFile, "hello");
    const reorderFile = join(fileDir, "reorder.json");
    await writeFile(
      reorderFile,
      JSON.stringify({ columns: [{ status: "Backlog", taskIds: ["task-950"] }] })
    );
    const bulkFile = join(fileDir, "bulk.json");
    await writeFile(
      bulkFile,
      JSON.stringify({
        operations: [{ type: "create", task: { title: "Bulk task" } }],
      })
    );
    const downloadOut = join(fileDir, "shot.png");

    const fetchMock = vi.fn(async (input: URL | string, init?: RequestInit) => {
      const url = new URL(String(input));
      if (url.hostname === "files.example") {
        return new Response(new Uint8Array([1, 2, 3]), {
          status: 200,
          headers: {
            "content-type": "image/png",
            "content-disposition": 'attachment; filename="shot.png"',
          },
        });
      }
      const body =
        init?.body instanceof FormData || init?.body === undefined
          ? init?.body
          : JSON.parse(String(init.body));

      if (url.pathname === "/api/auth/agent/cli") {
        const payload = body as { operation?: string };
        if (payload?.operation === "begin") {
          return Response.json(
            {
              requestId: "req-1",
              userCode: "WXYZ-2345",
              pollSecret: "p".repeat(43),
              authorizePath: "/cli/authorize?code=WXYZ-2345",
              expiresAt: new Date(Date.now() + 600_000).toISOString(),
              intervalSeconds: 1,
            },
            { status: 201 }
          );
        }
        return Response.json({
          status: "approved",
          projectId: "proj-1",
          projectName: "NexusDash",
          identityId: "oscar",
          identityName: "Oscar",
          descriptiveLabels: [],
          deviceId: "dev-1",
          deviceName: "Laptop",
          scopes: ["project:read", "task:read", "task:write", "context:read", "context:write", "roadmap:read", "roadmap:write"],
          canMoveTasksToDone: true,
          deviceExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
        });
      }

      if (url.pathname === "/api/auth/agent/runtime") {
        return Response.json({
          accessToken: "jwt-1",
          expiresInSeconds: 300,
          sessionId: "sess-1",
          deviceId: "dev-1",
          identityId: "oscar",
          projectId: "proj-1",
          scopes: ["project:read"],
          identityName: "Oscar",
          descriptiveLabels: [],
          sessionExpiresAt: new Date(Date.now() + 12 * 3_600_000).toISOString(),
          deviceExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
          canMoveTasksToDone: true,
        });
      }

      const prefix = "/api/projects/proj-1";
      if (!url.pathname.startsWith(prefix)) {
        throw new Error(`Unhandled host/path: ${url}`);
      }
      const path = url.pathname.slice(prefix.length) || "/";
      calls.push({
        method: String(init?.method ?? "GET"),
        path,
        search: url.search,
        body,
      });

      const key = `${init?.method ?? "GET"} ${path}`;
      switch (key) {
        case "GET /":
          return Response.json({
            project: {
              id: "proj-1",
              name: "NexusDash",
              description: "Project description",
              stats: { trackedTasks: 3, openTasks: 2, completedTasks: 1, contextCards: 1 },
            },
          });
        case "GET /actors/search":
          return Response.json({
            actors: [
              {
                kind: "agent",
                id: "oscar",
                displayName: "Oscar",
                status: "active",
                isAssignable: true,
              },
            ],
          });
        case "GET /tasks":
          return Response.json({ tasks: [task] });
        case "POST /tasks":
          return Response.json({ task }, { status: 201 });
        case "GET /tasks/search":
          return Response.json({ taskIds: ["task-950"], totalMatches: 1, truncated: false });
        case "POST /tasks/bulk":
          return Response.json({
            results: [{ index: 0, ok: true, status: 201, taskId: "task-950", task }],
          });
        case "GET /tasks/task-950":
          return Response.json({ task });
        case "PATCH /tasks/task-950":
          return Response.json({ task });
        case "DELETE /tasks/task-950":
          return Response.json({ ok: true });
        case "POST /tasks/task-950/status":
          return Response.json({ task });
        case "POST /tasks/reorder":
          return Response.json({ ok: true });
        case "POST /tasks/task-950/archive":
          return Response.json({ ok: true, archivedAt: "2026-01-01T00:00:00.000Z" });
        case "DELETE /tasks/task-950/archive":
          return Response.json({ ok: true });
        case "GET /tasks/task-950/comments":
          return Response.json({ comments: [comment] });
        case "POST /tasks/task-950/comments":
          return Response.json({ comment }, { status: 201 });
        case "PATCH /tasks/task-950/comments/c1":
          return Response.json({ comment });
        case "DELETE /tasks/task-950/comments/c1":
          return Response.json({ ok: true });
        case "GET /tasks/task-950/comments/c1/reactions":
          return Response.json({
            reactions: [{ emoji: "👍", count: 1, reacted: true, reactions: [] }],
          });
        case "POST /tasks/task-950/comments/c1/reactions":
          return Response.json({
            reactions: [{ emoji: "👍", count: 1, reacted: true, reactions: [] }],
          });
        case "DELETE /tasks/task-950/comments/c1/reactions/r1":
          return Response.json({
            reactions: [{ emoji: "👍", count: 0, reacted: false, reactions: [] }],
          });
        case "POST /tasks/task-950/attachments":
          return Response.json({ attachment: { id: "att1", name: "note.txt" } });
        case "POST /tasks/task-950/attachments/upload-url":
          return Response.json({
            upload: {
              storageKey: "key-1",
              uploadUrl: "https://files.example/upload",
              method: "PUT",
              headers: { "content-type": "text/plain" },
              expiresInSeconds: 600,
              maxFileSizeBytes: 1000,
              maxFileSizeLabel: "1 KB",
            },
          });
        case "POST /tasks/task-950/attachments/direct":
          return Response.json({ attachment: { id: "att1", name: "note.txt" } });
        case "POST /tasks/task-950/attachments/direct/cleanup":
          return Response.json({ ok: true });
        case "DELETE /tasks/task-950/attachments/att1":
          return Response.json({ ok: true });
        case "GET /tasks/task-950/attachments/att1/download":
          return new Response(null, {
            status: 307,
            headers: { location: "https://files.example/signed" },
          });
        case "GET /epics":
          return Response.json({ epics: [epic] });
        case "POST /epics":
          return Response.json({ epic }, { status: 201 });
        case "PATCH /epics/e1":
          return Response.json({ epic });
        case "DELETE /epics/e1":
          return Response.json({ ok: true });
        case "POST /epics/e1/archive":
          return Response.json({ epic: { ...epic, archivedAt: "2026-01-01T00:00:00.000Z" } });
        case "DELETE /epics/e1/archive":
          return Response.json({ epic });
        case "GET /roadmap":
          return Response.json({ phases: [phase] });
        case "POST /roadmap":
          return Response.json({ phase }, { status: 201 });
        case "PATCH /roadmap/phases/p1":
          return Response.json({ phase });
        case "DELETE /roadmap/phases/p1":
          return Response.json({ ok: true });
        case "POST /roadmap/phases/p1/events":
          return Response.json({ event: roadmapEvent, phase });
        case "PATCH /roadmap/events/ev1":
          return Response.json({ event: roadmapEvent, phase });
        case "DELETE /roadmap/events/ev1":
          return Response.json({ ok: true, phaseId: "p1" });
        case "POST /roadmap/phases/reorder":
          return Response.json({ ok: true });
        case "POST /roadmap/events/reorder":
          return Response.json({ ok: true });
        case "POST /roadmap/events/move":
          return Response.json({ event: roadmapEvent, phase });
        case "GET /meeting-notes":
          return Response.json({ notes: [note] });
        case "POST /meeting-notes":
          return Response.json({ note }, { status: 201 });
        case "GET /meeting-notes/n1":
          return Response.json({ note });
        case "PATCH /meeting-notes/n1":
          return Response.json({ note });
        case "DELETE /meeting-notes/n1":
          return Response.json({ ok: true });
        case "PATCH /meeting-notes/n1/actions/a1":
          return Response.json({ note });
        case "GET /context-cards":
          return Response.json({ cards: [card] });
        case "POST /context-cards":
          return Response.json({ cardId: "c1", card }, { status: 201 });
        case "GET /context-cards/c1":
          return Response.json({ card });
        case "PATCH /context-cards/c1":
          return Response.json({ card });
        case "DELETE /context-cards/c1":
          return Response.json({ ok: true });
        case "POST /context-cards/c1/attachments/upload-url":
          return Response.json({
            upload: {
              storageKey: "key-2",
              uploadUrl: "https://files.example/upload",
              method: "PUT",
              headers: {},
              expiresInSeconds: 600,
              maxFileSizeBytes: 1000,
              maxFileSizeLabel: "1 KB",
            },
          });
        case "POST /context-cards/c1/attachments/direct":
          return Response.json({ attachment: { id: "ca1", name: "note.txt" } });
        case "POST /context-cards/c1/attachments/direct/cleanup":
          return Response.json({ ok: true });
        case "DELETE /context-cards/c1/attachments/ca1":
          return Response.json({ ok: true });
        case "GET /context-cards/c1/attachments/ca1/download":
          return new Response(null, {
            status: 307,
            headers: { location: "https://files.example/signed" },
          });
        case "GET /agent-attention/mentions":
          return Response.json({
            projectId: "proj-1",
            filters: {},
            items: [
              {
                id: "mention:1",
                eventType: "mention",
                occurredAt: "2026-01-01T00:00:00.000Z",
                summary: "Oscar mentioned you",
                artifact: { type: "task_comment", taskTitle: "CLI coverage" },
                currentState: { status: "In Progress", archivedAt: null },
              },
            ],
            nextCursor: null,
          });
        case "GET /agent-attention/assignments":
          return Response.json({
            projectId: "proj-1",
            filters: {},
            items: [
              {
                id: "assignment:task:task-950",
                eventType: "assignment",
                occurredAt: "2026-01-01T00:00:00.000Z",
                summary: "Assigned task",
                artifact: { type: "task", title: "CLI coverage" },
                currentState: {
                  assignmentState: "active",
                  status: "In Progress",
                  archivedAt: null,
                },
              },
            ],
            nextCursor: null,
          });
        case "POST /agent-identities/delegate":
          return Response.json(
            {
              identity: {
                id: "worker-1",
                name: "Worker",
                descriptiveLabels: [],
                projectId: "proj-1",
                projectName: "NexusDash",
                delegatedByCredentialId: "oscar",
                delegatedByName: "Oscar",
                scopes: ["task:read"],
                canMoveTasksToDone: false,
                canDelegateIdentities: false,
                expiresAt: "2026-12-27T08:00:00.000Z",
              },
              device: {
                id: "dev-worker-1",
                name: "Worker (delegated)",
                expiresAt: "2026-12-27T08:00:00.000Z",
              },
            },
            { status: 201 }
          );
        default:
          throw new Error(`Unhandled API route: ${key}`);
      }
    });

    const run = (argv: string[]) =>
      runCli(argv, {
        homeDir,
        vault,
        fetchImpl: fetchMock,
        pollIntervalMs: 5,
        stdout: (line: string) => lines.push(line),
      });

    await run(["login", "--base", "https://nexus-dash.app", "--no-browser"]);

    const commands: string[][] = [
      ["project", "show", "--json"],
      ["actors", "search", "oscar"],
      ["tasks", "list", "--sort", "recent", "--limit", "5", "--assignee", "self", "--label", "feature", "--epic", "e1"],
      ["tasks", "search", "ND-950"],
      ["task", "show", "ND-950", "--comments"],
      ["task", "update", "ND-950", "--title", "Updated", "--labels", "a,b", "--deadline", "2026-02-01", "--epic", "e1", "--assignee", "agent:oscar", "--add-related", "task-950", "--blocked-follow-up", "waiting"],
      ["task", "update", "ND-950", "--clear-epic", "--clear-deadline", "--clear-assignee", "--related", "task-950"],
      ["task", "create", "--title", "New task", "--label", "feature", "--label", "bug", "--deadline", "2026-02-01", "--assignee", "human:user-1", "--related", "task-950", "--attachment-link", "https://example.com"],
      ["task", "status", "ND-950", "In Progress"],
      ["task", "comment", "ND-950", "hello"],
      ["task", "comment", "edit", "ND-950", "c1", "edited"],
      ["task", "comment", "delete", "ND-950", "c1"],
      ["task", "comment", "reactions", "ND-950", "c1"],
      ["task", "comment", "react", "ND-950", "c1", "👍"],
      ["task", "comment", "unreact", "ND-950", "c1", "r1"],
      ["task", "delete", "ND-950"],
      ["task", "archive", "ND-950"],
      ["task", "unarchive", "ND-950"],
      ["tasks", "reorder", "--file", reorderFile],
      ["tasks", "bulk", "--file", bulkFile],
      ["epics", "list", "--include-archived"],
      ["epic", "show", "e1"],
      ["epic", "create", "--name", "Epic", "--description", "Epic description"],
      ["epic", "update", "e1", "--name", "Epic 2"],
      ["epic", "archive", "e1"],
      ["epic", "unarchive", "e1"],
      ["epic", "delete", "e1"],
      ["roadmap", "show"],
      ["roadmap", "phase", "create", "--title", "Phase", "--status", "active"],
      ["roadmap", "phase", "update", "p1", "--title", "Phase 2", "--clear-target-date"],
      ["roadmap", "phase", "reorder", "--ids", "p1,p2"],
      ["roadmap", "phase", "delete", "p1"],
      ["roadmap", "event", "create", "p1", "--title", "Event"],
      ["roadmap", "event", "update", "ev1", "--description", "Details"],
      ["roadmap", "event", "move", "ev1", "--phase", "p2", "--index", "1"],
      ["roadmap", "event", "reorder", "p1", "--ids", "ev1,ev2"],
      ["roadmap", "event", "delete", "ev1"],
      ["notes", "list", "--q", "retro"],
      ["note", "show", "n1"],
      ["note", "create", "--title", "Note", "--input-notes", "Input", "--label", "a", "--label", "b", "--participant", "Alice", "--action", "Follow up"],
      ["note", "update", "n1", "--title", "Note 2", "--status", "open"],
      ["note", "action", "update", "n1", "a1", "--completed", "true"],
      ["note", "action", "update", "n1", "a1", "--assignee", "agent:oscar"],
      ["note", "delete", "n1"],
      ["cards", "list"],
      ["card", "show", "c1"],
      ["card", "create", "--title", "Card", "--content", "Body", "--color", "#FDE2E4", "--attachment-link", "https://example.com"],
      ["card", "update", "c1", "--title", "Card 2"],
      ["card", "attachment", "upload-url", "c1", "--name", "note.txt", "--mime", "text/plain", "--size", "3"],
      ["card", "attachment", "finalize", "c1", "--storage-key", "key-2", "--name", "note.txt", "--mime", "text/plain", "--size", "3"],
      ["card", "attachment", "cleanup", "c1", "--storage-key", "key-2"],
      ["card", "attachment", "delete", "c1", "ca1"],
      ["card", "attachment", "download", "c1", "ca1", "--out", downloadOut],
      ["card", "delete", "c1"],
      ["attachment", "add", "ND-950", uploadFile],
      ["attachment", "upload-url", "ND-950", "--name", "note.txt", "--mime", "text/plain", "--size", "3"],
      ["attachment", "finalize", "ND-950", "--storage-key", "key-1", "--name", "note.txt", "--mime", "text/plain", "--size", "3"],
      ["attachment", "cleanup", "ND-950", "--storage-key", "key-1"],
      ["attachment", "delete", "ND-950", "att1"],
      ["attachment", "download", "ND-950", "att1", "--out", downloadOut],
      ["attention", "mentions", "--artifact-type", "task_comment", "--limit", "5"],
      ["attention", "assignments", "--state", "active", "--order", "desc"],
      ["delegate", "--name", "Worker", "--as", "worker-1", "--scopes", "task:read", "--ttl", "4h"],
    ];

    for (const command of commands) {
      lines.length = 0;
      const exitCode = await run(command);
      expect(exitCode, `nd ${command.join(" ")}`).toBe(0);
      expect(lines.join("\n"), `nd ${command.join(" ")}`).not.toMatch(
        /Unhandled|undefined/
      );
    }

    const firstClassCalls = [...calls];
    const openApiOperations = extractLiveProjectOpenApiOperations();
    expect(openApiOperations.length).toBeGreaterThanOrEqual(59);

    const missingFromCli = openApiOperations
      .filter(
        (operation) =>
          !firstClassCalls.some(
            (call) =>
              call.method === operation.method && operation.matcher.test(call.path)
          )
      )
      .map((operation) => operation.signature);
    expect(missingFromCli).toEqual([]);

    // Comment deletion is supported by the API and the CLI but is not yet
    // listed in the OpenAPI document, so allow it explicitly alongside live spec ops.
    const undocumentedOperations = [
      { method: "DELETE", matcher: /^\/tasks\/[^/]+\/comments\/[^/]+$/ },
    ];
    const unexpectedCalls = firstClassCalls.filter(
      (call) =>
        !openApiOperations.some(
          (op) => op.method === call.method && op.matcher.test(call.path)
        ) &&
        !undocumentedOperations.some(
          (op) => op.method === call.method && op.matcher.test(call.path)
        )
    );
    expect(unexpectedCalls).toEqual([]);

    // Also verify the raw `nd api` escape hatch separately (never counted toward first-class coverage).
    for (const rawCommand of [
      ["api", "GET", "tasks"],
      ["api", "POST", "tasks", "--body", '{"title":"Raw task"}'],
    ]) {
      lines.length = 0;
      const exitCode = await run(rawCommand);
      expect(exitCode, `nd ${rawCommand.join(" ")}`).toBe(0);
    }

    // Query parameters are forwarded verbatim.
    expect(calls.find((call) => call.path === "/tasks" && call.method === "GET")?.search).toContain(
      "sort=recent"
    );
    expect(calls.find((call) => call.path === "/actors/search")?.search).toContain("query=oscar");
    expect(calls.find((call) => call.path === "/agent-attention/assignments")?.search).toContain(
      "state=active"
    );
    // Multipart uploads include required kind="file" + file entry and leave boundary to fetch.
    const uploadCall = calls.find((call) => call.path === "/tasks/task-950/attachments");
    expect(uploadCall?.body).toBeInstanceOf(FormData);
    const uploadForm = uploadCall?.body as FormData;
    expect(uploadForm.get("kind")).toBe("file");
    expect(uploadForm.get("file")).toBeInstanceOf(File);
    // Downloads never forward the project bearer to the signed URL.
    const downloadRequests = fetchMock.mock.calls.filter(
      ([input]) => new URL(String(input)).hostname === "files.example"
    );
    expect(downloadRequests.length).toBeGreaterThan(0);
    for (const [, init] of downloadRequests) {
      expect(new Headers(init?.headers).has("authorization")).toBe(false);
    }
  }, 60_000);

  test("rejects missing arguments before any request is sent", async () => {
    const homeDir = await makeTempDir("nd950-errors-");
    const vault = createMemoryVault();
    const fetchMock = vi.fn(async () => {
      throw new Error("No request expected");
    });

    const run = (argv: string[]) =>
      runCli(argv, { homeDir, vault, fetchImpl: fetchMock, stdout: () => {} });

    await expect(run(["task", "update", "ND-950"])).rejects.toThrow(
      /at least one field/i
    );
    await expect(run(["task", "update", "ND-950", "--related", "a", "--add-related", "b"])).rejects.toThrow(
      /cannot be combined/i
    );
    await expect(run(["task", "update", "ND-950", "--epic", "e1", "--clear-epic"])).rejects.toThrow(
      /not both/i
    );
    await expect(run(["epic", "create", "--name", "Epic"])).rejects.toThrow(
      /--description/i
    );
    await expect(run(["note", "action", "update", "n1", "a1"])).rejects.toThrow(
      /exactly one/i
    );
    await expect(run(["note", "action", "update", "n1", "a1", "--completed", "maybe"])).rejects.toThrow(
      /true or false/i
    );
    await expect(run(["card", "create", "--title", "Card"])).rejects.toThrow(
      /--content/i
    );
    await expect(run(["card", "update", "c1", "--color", "#000000"])).rejects.toThrow(
      /--color/i
    );
    await expect(run(["attachment", "upload-url", "ND-950", "--name", "x"])).rejects.toThrow(
      /--mime/i
    );
    await expect(run(["roadmap", "phase", "reorder"])).rejects.toThrow(/--ids/i);
    await expect(run(["roadmap", "phase", "update", "p1"])).rejects.toThrow(
      /at least one field/i
    );
    await expect(run(["attention", "bogus"])).rejects.toThrow(/Unknown attention feed/i);
    await expect(run(["api", "BREW", "tasks"])).rejects.toThrow(/Unsupported method/i);
    await expect(run(["tasks", "bulk"])).rejects.toThrow(/--file/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
