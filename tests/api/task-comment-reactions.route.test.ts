import { beforeEach, describe, expect, test, vi } from "vitest";

const projectAccessServiceMock = vi.hoisted(() => ({
  requireAgentProjectScopes: vi.fn(() => ({ ok: true })),
  requireProjectRole: vi.fn(() => Promise.resolve({ ok: true, role: "editor" as const })),
}));

const rlsContextMock = vi.hoisted(() => ({
  withActorRlsContext: vi.fn(),
}));

const apiGuardMock = vi.hoisted(() => ({
  getAgentProjectAccessContext: vi.fn(() => undefined),
  requireApiPrincipal: vi.fn(() => Promise.resolve({ ok: true, principal: { kind: "human", actorUserId: "test-user", requestId: "req-1" } })),
}));

vi.mock("@/lib/services/project-access-service", () => ({
  requireAgentProjectScopes: projectAccessServiceMock.requireAgentProjectScopes,
  requireProjectRole: projectAccessServiceMock.requireProjectRole,
}));

vi.mock("@/lib/services/rls-context", () => ({
  withActorRlsContext: rlsContextMock.withActorRlsContext,
}));

vi.mock("@/lib/auth/api-guard", () => ({
  getAgentProjectAccessContext: apiGuardMock.getAgentProjectAccessContext,
  requireApiPrincipal: apiGuardMock.requireApiPrincipal,
}));

import {
  listTaskCommentReactionsForTask,
  listTaskCommentReactionsForComment,
  addTaskCommentReaction,
  removeTaskCommentReaction,
} from "@/lib/services/project-task-comment-service";

function createMockDb(overrides: Partial<{
  taskComment: { findUnique: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> };
  task: { findUnique: ReturnType<typeof vi.fn> };
  taskCommentReaction: { findUnique: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> };
}> = {}) {
  return {
    $executeRaw: vi.fn(),
    user: { findUnique: vi.fn().mockResolvedValue({ id: "test-user", name: "Me", username: "me" }) },
    apiCredential: { findFirst: vi.fn().mockResolvedValue({ id: "credential-1", label: "Agent A", revokedAt: null, expiresAt: null }) },
    taskComment: {
      findUnique: vi.fn(() => Promise.resolve({ id: "comment-1", taskId: "task-1" })),
      findMany: vi.fn(() => Promise.resolve([{ id: "comment-1", reactions: [] }])),
      ...overrides.taskComment,
    },
    task: {
      findUnique: vi.fn(() => Promise.resolve({ id: "task-1", projectId: "project-1" })),
      ...overrides.task,
    },
    taskCommentReaction: {
      findUnique: vi.fn(() => null),
      findMany: vi.fn(() => []),
      create: vi.fn(() => Promise.resolve({ id: "r-new", emoji: "👍", userId: "test-user", commentId: "comment-1", createdAt: new Date() })),
      delete: vi.fn(() => Promise.resolve({ id: "r1", emoji: "👍", userId: "test-user", commentId: "comment-1", createdAt: new Date() })),
      deleteMany: vi.fn(() => Promise.resolve({ count: 1 })),
      ...overrides.taskCommentReaction,
    },
  };
}

describe("task comment reactions service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test.each([
    ["list", "task:read"],
    ["add", "task:write"],
    ["remove", "task:write"],
  ] as const)("%s honors denied task capability before accessing reactions", async (operation, capability) => {
    const db = createMockDb();
    projectAccessServiceMock.requireProjectRole.mockResolvedValueOnce({
      ok: false, status: 403, error: "project-capability-denied",
    } as never);
    rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actor, callback) => callback(db));
    const input = { actorUserId: "test-user", projectId: "project-1" };
    const result = operation === "list"
      ? await listTaskCommentReactionsForComment({ ...input, commentId: "comment-1" })
      : operation === "add"
        ? await addTaskCommentReaction({ ...input, commentId: "comment-1", emoji: "x" })
        : await removeTaskCommentReaction({ ...input, commentId: "comment-1", reactionId: "r1" });
    expect(result).toEqual({ ok: false, status: 403, error: "project-capability-denied" });
    expect(projectAccessServiceMock.requireProjectRole).toHaveBeenCalledWith(expect.objectContaining({ capability }));
    expect(db.taskComment.findUnique).not.toHaveBeenCalled();
    expect(db.taskCommentReaction.findUnique).not.toHaveBeenCalled();
    expect(db.taskCommentReaction.findMany).not.toHaveBeenCalled();
    expect(db.taskCommentReaction.create).not.toHaveBeenCalled();
    expect(db.taskCommentReaction.deleteMany).not.toHaveBeenCalled();
  });

  test("listTaskCommentReactionsForComment returns grouped reactions", async () => {
    const mockDb = createMockDb({
      taskCommentReaction: {
        findMany: vi.fn(() => Promise.resolve([
          { id: "reaction-1", emoji: "👍", createdAt: new Date(), user: { id: "user-1", name: "Alice", email: "alice@example.com", username: "alice", usernameDiscriminator: "1234", avatarSeed: "seed-alice" } },
          { id: "reaction-2", emoji: "👍", createdAt: new Date(), user: { id: "test-user", name: "Me", email: "me@example.com", username: "me", usernameDiscriminator: "5678", avatarSeed: "seed-me" } },
          { id: "reaction-3", emoji: "🎉", createdAt: new Date(), user: { id: "user-2", name: "Bob", email: "bob@example.com", username: "bob", usernameDiscriminator: "9999", avatarSeed: "seed-bob" } },
        ])),
      },
    });
    rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actorUserId: string, operation: (db: unknown) => unknown) =>
      operation(mockDb as never)
    );

    const result = await listTaskCommentReactionsForComment({ taskId: "task-1",
      actorUserId: "test-user",
      projectId: "project-1",
      commentId: "comment-1",
    });

    expect(result.ok).toBe(true);
    const reactions = result.data?.reactions ?? [];
    expect(reactions).toContainEqual(expect.objectContaining({ emoji: "👍", count: 2, reacted: true }));
    expect(reactions).toContainEqual(expect.objectContaining({ emoji: "🎉", count: 1, reacted: false }));
  });

  test("listTaskCommentReactionsForComment returns 404 when comment not found", async () => {
    const mockDb = createMockDb({
      taskComment: { findUnique: vi.fn(() => Promise.resolve(null)) },
    });
    rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actorUserId: string, operation: (db: unknown) => unknown) =>
      operation(mockDb as never)
    );

    const result = await listTaskCommentReactionsForComment({ taskId: "task-1",
      actorUserId: "test-user",
      projectId: "project-1",
      commentId: "nonexistent",
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(404);
    expect(result.error).toBe("comment-not-found");
  });

  test("addTaskCommentReaction adds reaction when none exists", async () => {
    const mockDb = createMockDb({
      taskCommentReaction: {
        findMany: vi.fn()
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([
            { id: "r-new", emoji: "👍", userId: "test-user", commentId: "comment-1", createdAt: new Date(), user: { id: "test-user", name: "Me", email: "m@example.com", username: "me", usernameDiscriminator: "5678", avatarSeed: "seed-me" } },
          ]),
      },
    });
    rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actorUserId: string, operation: (db: unknown) => unknown) =>
      operation(mockDb as never)
    );

    const result = await addTaskCommentReaction({ taskId: "task-1",
      actorUserId: "test-user",
      projectId: "project-1",
      commentId: "comment-1",
      emoji: "👍",
    });

    expect(result.ok).toBe(true);
    const reactions = result.data?.reactions ?? [];
    expect(reactions).toContainEqual(expect.objectContaining({ emoji: "👍", reacted: true }));
  });

  test("addTaskCommentReaction replaces existing reaction when switching emoji", async () => {
    const mockDb = createMockDb({
      taskCommentReaction: {
        findMany: vi.fn()
          .mockResolvedValueOnce([
            { id: "r1", emoji: "👍", userId: "test-user", commentId: "comment-1", createdAt: new Date(), user: { id: "test-user", name: "Me", email: "m@example.com", username: "me", usernameDiscriminator: "5678", avatarSeed: "seed-me" } },
          ])
          .mockResolvedValueOnce([
            { id: "r-new", emoji: "🎉", userId: "test-user", commentId: "comment-1", createdAt: new Date(), user: { id: "test-user", name: "Me", email: "m@example.com", username: "me", usernameDiscriminator: "5678", avatarSeed: "seed-me" } },
          ]),
      },
    });
    rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actorUserId: string, operation: (db: unknown) => unknown) =>
      operation(mockDb as never)
    );

    const result = await addTaskCommentReaction({ taskId: "task-1",
      actorUserId: "test-user",
      projectId: "project-1",
      commentId: "comment-1",
      emoji: "🎉",
    });

    expect(result.ok).toBe(true);
    const reactions = result.data?.reactions ?? [];
    expect(reactions).toContainEqual(expect.objectContaining({ emoji: "🎉", reacted: true }));
    expect(reactions).not.toContainEqual(expect.objectContaining({ emoji: "👍" }));
  });

  test("addTaskCommentReaction removes own reaction when clicking same emoji (toggle off)", async () => {
    const mockDb = createMockDb({
      taskCommentReaction: {
        findMany: vi.fn()
          .mockResolvedValueOnce([
            { id: "r1", emoji: "👍", userId: "test-user", commentId: "comment-1", createdAt: new Date(), user: { id: "test-user", name: "Me", email: "m@example.com", username: "me", usernameDiscriminator: "5678", avatarSeed: "seed-me" } },
          ])
          .mockResolvedValueOnce([]),
      },
    });
    rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actorUserId: string, operation: (db: unknown) => unknown) =>
      operation(mockDb as never)
    );

    const result = await addTaskCommentReaction({ taskId: "task-1",
      actorUserId: "test-user",
      projectId: "project-1",
      commentId: "comment-1",
      emoji: "👍",
    });

    expect(result.ok).toBe(true);
    expect(result.data?.reactions).toEqual([]);
  });

  test("addTaskCommentReaction returns 400 when emoji is empty", async () => {
    const result = await addTaskCommentReaction({ taskId: "task-1",
      actorUserId: "test-user",
      projectId: "project-1",
      commentId: "comment-1",
      emoji: "",
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(400);
    expect(result.error).toBe("emoji-required");
  });

  test("removeTaskCommentReaction removes owned reaction", async () => {
    const mockDb = createMockDb({
      taskCommentReaction: {
        findUnique: vi.fn(() => Promise.resolve({
          id: "r1", emoji: "👍", userId: "test-user", commentId: "comment-1", createdAt: new Date(),
          comment: { id: "comment-1", taskId: "task-1" },
        })),
        findMany: vi.fn(() => Promise.resolve([])),
      },
    });
    rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actorUserId: string, operation: (db: unknown) => unknown) =>
      operation(mockDb as never)
    );

    const result = await removeTaskCommentReaction({ commentId: "comment-1", taskId: "task-1",
      actorUserId: "test-user",
      projectId: "project-1",
      reactionId: "r1",
    });

    expect(result.ok).toBe(true);
    expect(result.data?.reactions).toEqual([]);
  });

  test("removeTaskCommentReaction returns 404 when reaction not found", async () => {
    const mockDb = createMockDb({
      taskCommentReaction: { findUnique: vi.fn(() => Promise.resolve(null)) },
    });
    rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actorUserId: string, operation: (db: unknown) => unknown) =>
      operation(mockDb as never)
    );

    const result = await removeTaskCommentReaction({ commentId: "comment-1", taskId: "task-1",
      actorUserId: "test-user",
      projectId: "project-1",
      reactionId: "nonexistent",
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(404);
    expect(result.error).toBe("reaction-not-found");
  });

  test("removeTaskCommentReaction returns 403 when actor does not own reaction", async () => {
    const mockDb = createMockDb({
      taskCommentReaction: {
        findUnique: vi.fn(() => Promise.resolve({
          id: "r1", emoji: "👍", userId: "other-user", commentId: "comment-1", createdAt: new Date(),
          comment: { id: "comment-1", taskId: "task-1" },
        })),
      },
    });
    rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actorUserId: string, operation: (db: unknown) => unknown) =>
      operation(mockDb as never)
    );

    const result = await removeTaskCommentReaction({ commentId: "comment-1", taskId: "task-1",
      actorUserId: "test-user",
      projectId: "project-1",
      reactionId: "r1",
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(403);
    expect(result.error).toBe("not-reaction-owner");
  });
});
test("listTaskCommentReactionsForTask groups reactions per comment and includes comments without reactions", async () => {
  const user = { id: "test-user", name: "Me", email: "me@example.test", username: "me", usernameDiscriminator: "1234", avatarSeed: "me" };
  const other = { id: "user-2", name: "Alice", email: "alice@example.test", username: "alice", usernameDiscriminator: "5678", avatarSeed: "alice" };
  const db = createMockDb({
    taskComment: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: "comment-1",
          reactions: [
            { id: "r1", emoji: "👍", createdAt: new Date(), actorKind: "human", actorCredentialId: null, actorDisplayNameSnapshot: "Me", user },
            { id: "r2", emoji: "👍", createdAt: new Date(), actorKind: "human", actorCredentialId: null, actorDisplayNameSnapshot: "Alice", user: other },
            { id: "r3", emoji: "🎉", createdAt: new Date(), actorKind: "human", actorCredentialId: null, actorDisplayNameSnapshot: "Alice", user: other },
          ],
        },
        { id: "comment-2", reactions: [] },
      ]),
    },
  });
  rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actor, operation) => operation(db));

  const result = await listTaskCommentReactionsForTask({ taskId: "task-1", actorUserId: "test-user", projectId: "project-1" });

  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(Object.keys(result.data.reactionsByComment).sort()).toEqual(["comment-1", "comment-2"]);
  expect(result.data.reactionsByComment["comment-1"]).toContainEqual(expect.objectContaining({ emoji: "👍", count: 2, reacted: true }));
  expect(result.data.reactionsByComment["comment-1"]).toContainEqual(expect.objectContaining({ emoji: "🎉", count: 1, reacted: false }));
  expect(result.data.reactionsByComment["comment-2"]).toEqual([]);
  expect(db.taskComment.findMany).toHaveBeenCalledTimes(1);
  expect(db.taskComment.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { taskId: "task-1" } }));
  expect(db.taskCommentReaction.findMany).not.toHaveBeenCalled();
});

test("listTaskCommentReactionsForTask returns 404 for a task outside the project without reading comments", async () => {
  const db = createMockDb({
    task: { findUnique: vi.fn().mockResolvedValue({ id: "task-1", projectId: "other-project" }) },
  });
  rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actor, operation) => operation(db));

  const result = await listTaskCommentReactionsForTask({ taskId: "task-1", actorUserId: "test-user", projectId: "project-1" });

  expect(result).toEqual({ ok: false, status: 404, error: "task-not-found" });
  expect(db.taskComment.findMany).not.toHaveBeenCalled();
});

test("listTaskCommentReactionsForTask honors denied task capability before reading comments", async () => {
  const db = createMockDb();
  projectAccessServiceMock.requireProjectRole.mockResolvedValueOnce({ ok: false, status: 403, error: "project-capability-denied" } as never);
  rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actor, operation) => operation(db));

  const result = await listTaskCommentReactionsForTask({ taskId: "task-1", actorUserId: "test-user", projectId: "project-1" });

  expect(result).toEqual({ ok: false, status: 403, error: "project-capability-denied" });
  expect(projectAccessServiceMock.requireProjectRole).toHaveBeenCalledWith(expect.objectContaining({ capability: "task:read" }));
  expect(db.taskComment.findMany).not.toHaveBeenCalled();
});

test("listTaskCommentReactionsForTask stops on a denied agent scope before the database", async () => {
  projectAccessServiceMock.requireAgentProjectScopes.mockReturnValueOnce({ ok: false, status: 403, error: "agent-scope-denied" } as never);

  const result = await listTaskCommentReactionsForTask({
    taskId: "task-1",
    actorUserId: "test-user",
    projectId: "project-1",
    agentAccess: { projectId: "project-1", credentialId: "a", scopes: ["task:read"] },
  });

  expect(result).toEqual({ ok: false, status: 403, error: "agent-scope-denied" });
  expect(rlsContextMock.withActorRlsContext).not.toHaveBeenCalled();
});

test("listTaskCommentReactionsForTask returns reactions-list-failed when the read throws", async () => {
  const db = createMockDb({
    taskComment: { findMany: vi.fn().mockRejectedValue(new Error("boom")) },
  });
  rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actor, operation) => operation(db));

  const result = await listTaskCommentReactionsForTask({ taskId: "task-1", actorUserId: "test-user", projectId: "project-1" });

  expect(result).toEqual({ ok: false, status: 500, error: "reactions-list-failed" });
});

test("agent reaction state excludes the human and another credential with the same owner", async () => {
  const user = { id: "test-user", name: "Me", email: "me@example.test", username: "me", usernameDiscriminator: "1234", avatarSeed: "me" };
  const rows = [
    { id: "human", actorKind: "human", actorCredentialId: null, emoji: "human", user },
    { id: "a", actorKind: "agent", actorCredentialId: "a", actorDisplayNameSnapshot: "Agent A", emoji: "agent-a", user },
    { id: "b", actorKind: "agent", actorCredentialId: "b", actorDisplayNameSnapshot: "Agent B", emoji: "agent-b", user },
    { id: "deleted", actorKind: "agent", actorCredentialId: null, actorDisplayNameSnapshot: "Former agent", emoji: "deleted", user },
  ].map(row => ({ ...row, createdAt: new Date() }));
  const db = createMockDb({ taskCommentReaction: { findMany: vi.fn().mockResolvedValue(rows) } });
  rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actor, operation) => operation(db));
  const result = await listTaskCommentReactionsForComment({ taskId: "task-1", actorUserId: "test-user", projectId: "project-1", commentId: "comment-1", agentAccess: { projectId: "project-1", credentialId: "a", scopes: ["task:read"] } });
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.data.reactions.map(group => group.reacted)).toEqual([false, true, false, false]);
  expect(result.data.reactions[3].reactions[0]).toMatchObject({ user: null, actor: { kind: "agent", id: null, displayName: "Former agent" } });
});

test("denied reaction scope stops before database writes", async () => {
  projectAccessServiceMock.requireAgentProjectScopes.mockReturnValueOnce({ ok: false, status: 403, error: "agent-scope-denied" } as never);
  const result = await addTaskCommentReaction({ taskId: "task-1", actorUserId: "test-user", projectId: "project-1", commentId: "comment-1", emoji: "x", agentAccess: { projectId: "project-1", credentialId: "a", scopes: ["task:read"] } });
  expect(result).toEqual({ ok: false, status: 403, error: "agent-scope-denied" });
});

import { GET, POST } from "@/app/api/projects/[projectId]/tasks/[taskId]/comments/[commentId]/reactions/route";
import { DELETE } from "@/app/api/projects/[projectId]/tasks/[taskId]/comments/[commentId]/reactions/[reactionId]/route";
import { GET as getTaskCommentReactionsBatch } from "@/app/api/projects/[projectId]/tasks/[taskId]/comments/reactions/route";

function batchReactionsRequest() {
  return new Request("http://localhost/api/projects/project-1/tasks/task-1/comments/reactions") as never;
}

test("batched reactions route returns 400 when route parameters are missing", async () => {
  const response = await getTaskCommentReactionsBatch(batchReactionsRequest(), {
    params: Promise.resolve({ projectId: "project-1", taskId: "" }),
  });

  expect(response.status).toBe(400);
  expect((await response.json()).error).toBe("Missing route parameters");
});

test("batched reactions route returns reactionsByComment from one read", async () => {
  const user = { id: "test-user", name: "Me", email: "me@example.test", username: "me", usernameDiscriminator: "1234", avatarSeed: "me" };
  const db = createMockDb({
    taskComment: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: "comment-1",
          reactions: [
            { id: "r1", emoji: "👍", createdAt: new Date(), actorKind: "human", actorCredentialId: null, actorDisplayNameSnapshot: "Me", user },
          ],
        },
        { id: "comment-2", reactions: [] },
      ]),
    },
  });
  rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actor, operation) => operation(db));

  const response = await getTaskCommentReactionsBatch(batchReactionsRequest(), {
    params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }),
  });

  expect(response.status).toBe(200);
  const payload = (await response.json()) as { reactionsByComment: Record<string, Array<{ emoji: string; count: number; reacted: boolean }>> };
  expect(Object.keys(payload.reactionsByComment).sort()).toEqual(["comment-1", "comment-2"]);
  expect(payload.reactionsByComment["comment-1"]).toContainEqual(expect.objectContaining({ emoji: "👍", count: 1, reacted: true }));
  expect(payload.reactionsByComment["comment-2"]).toEqual([]);
  expect(db.taskComment.findMany).toHaveBeenCalledTimes(1);
});

test("batched reactions route returns 404 for a foreign project without reading reactions", async () => {
  const db = createMockDb({
    task: { findUnique: vi.fn().mockResolvedValue({ id: "task-1", projectId: "other-project" }) },
  });
  rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actor, operation) => operation(db));

  const response = await getTaskCommentReactionsBatch(batchReactionsRequest(), {
    params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }),
  });

  expect(response.status).toBe(404);
  expect((await response.json()).error).toBe("task-not-found");
  expect(db.taskComment.findMany).not.toHaveBeenCalled();
  expect(db.taskCommentReaction.findMany).not.toHaveBeenCalled();
});

test.each(["GET", "POST", "DELETE"])("%s rejects every mismatched parent without reading or changing reactions", async method => {
  for (const mismatch of ["task", "project", ...(method === "DELETE" ? ["comment"] : [])]) {
    const db = createMockDb({
      taskCommentReaction: { findUnique: vi.fn().mockResolvedValue({ id: "reaction-1", userId: "test-user", commentId: "comment-1", comment: { id: "comment-1", taskId: "task-1" } }) },
    });
    rlsContextMock.withActorRlsContext.mockImplementationOnce(async (_actor, operation) => operation(db));
    const params = { projectId: mismatch === "project" ? "other-project" : "project-1", taskId: mismatch === "task" ? "other-task" : "task-1", commentId: mismatch === "comment" ? "other-comment" : "comment-1", reactionId: "reaction-1" };
    const request = new Request("http://localhost/reactions", method === "POST" ? { method, headers: { "content-type": "application/json" }, body: JSON.stringify({ emoji: "x" }) } : { method });
    const response = await ({ GET, POST, DELETE }[method as "GET" | "POST" | "DELETE"])(request as never, { params: Promise.resolve(params) });
    expect(response.status).toBe(404);
    expect((await response.json()).error).toBe(method === "DELETE" ? "reaction-not-found" : "comment-not-found");
    expect(db.taskCommentReaction.findMany).not.toHaveBeenCalled();
    expect(db.taskCommentReaction.create).not.toHaveBeenCalled();
    expect(db.taskCommentReaction.deleteMany).not.toHaveBeenCalled();
    expect(db.taskCommentReaction.delete).not.toHaveBeenCalled();
  }
});
