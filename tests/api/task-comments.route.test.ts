import { beforeEach, describe, expect, test, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  $transaction: vi.fn(),
  $queryRaw: vi.fn(),
  project: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  task: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  taskComment: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  taskAttachment: {
    findMany: vi.fn(),
    updateMany: vi.fn(),
  },
  taskCommentAgentMention: {
    findMany: vi.fn(),
    deleteMany: vi.fn(),
    createMany: vi.fn(),
  },
  notification: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    createMany: vi.fn(),
    updateMany: vi.fn(),
  },
  apiCredential: {
    findFirst: vi.fn(),
  },
}));

const apiGuardMock = vi.hoisted(() => ({
  getAgentProjectAccessContext: vi.fn(),
  requireApiPrincipal: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("@/lib/auth/api-guard", () => ({
  getAgentProjectAccessContext: apiGuardMock.getAgentProjectAccessContext,
  requireApiPrincipal: apiGuardMock.requireApiPrincipal,
}));

import {
  GET,
  POST,
} from "@/app/api/projects/[projectId]/tasks/[taskId]/comments/route";
import { PATCH } from "@/app/api/projects/[projectId]/tasks/[taskId]/comments/[commentId]/route";
import * as commentService from "@/lib/services/project-task-comment-service";

async function readJson(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

describe("task comments route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(async (callback) =>
      callback(prismaMock)
    );
    apiGuardMock.requireApiPrincipal.mockResolvedValue({
      ok: true,
      principal: {
        kind: "human",
        actorUserId: "test-user",
        requestId: "request-1",
      },
    });
    apiGuardMock.getAgentProjectAccessContext.mockReturnValue(undefined);
    prismaMock.project.findFirst.mockResolvedValue({
      ownerId: "test-user",
      memberships: [],
    });
    prismaMock.notification.findFirst.mockResolvedValue(null);
    prismaMock.notification.findMany.mockResolvedValue([]);
    prismaMock.notification.createMany.mockResolvedValue({ count: 1 });
    prismaMock.notification.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.apiCredential.findFirst.mockResolvedValue(null);
    prismaMock.project.update.mockResolvedValue({ id: "project-1" });
    prismaMock.task.update.mockResolvedValue({ id: "task-1" });
    prismaMock.$queryRaw.mockResolvedValue([]);
    prismaMock.taskCommentAgentMention.findMany.mockResolvedValue([]);
    prismaMock.taskCommentAgentMention.deleteMany.mockResolvedValue({
      count: 0,
    });
    prismaMock.taskCommentAgentMention.createMany.mockResolvedValue({
      count: 1,
    });
  });

  test("GET returns chronological task comments", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      projectId: "project-1",
    });
    prismaMock.taskComment.findMany.mockResolvedValueOnce([
      {
        id: "comment-1",
        content: "First update",
        createdAt: new Date("2026-04-19T09:00:00.000Z"),
        authorAgentCredentialId: null,
        authorAgentCredentialLabel: null,
        author: {
          id: "user-1",
          name: "Alice Example",
          email: "alice@example.com",
          username: "alice",
          usernameDiscriminator: "1234",
          avatarSeed: null,
        },
      },
      {
        id: "comment-2",
        content: "Second update",
        createdAt: new Date("2026-04-19T10:00:00.000Z"),
        authorAgentCredentialId: null,
        authorAgentCredentialLabel: null,
        author: {
          id: "user-2",
          name: null,
          email: "bob@example.com",
          username: null,
          usernameDiscriminator: null,
          avatarSeed: "seed-222",
        },
      },
    ]);

    const response = await GET(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments"
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(200);
    await expect(readJson(response)).resolves.toEqual({
      comments: [
        {
          id: "comment-1",
          content: "First update",
          createdAt: "2026-04-19T09:00:00.000Z",
          author: {
            id: "user-1",
            displayName: "alice",
            usernameTag: "alice#1234",
            avatarSeed: "user-1",
            kind: "user",
            agentCredentialId: null,
            agentCredentialLabel: null,
            agentCredentialDescriptiveLabels: [],
            owner: null,
          },
        },
        {
          id: "comment-2",
          content: "Second update",
          createdAt: "2026-04-19T10:00:00.000Z",
          author: {
            id: "user-2",
            displayName: "bob",
            usernameTag: null,
            avatarSeed: "seed-222",
            kind: "user",
            agentCredentialId: null,
            agentCredentialLabel: null,
            agentCredentialDescriptiveLabels: [],
            owner: null,
          },
        },
      ],
    });
    expect(prismaMock.taskComment.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        taskId: "task-1",
      },
      orderBy: [{ createdAt: "asc" }],
    }));
  });

  test("GET returns persisted agent comment identity", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      projectId: "project-1",
    });
    prismaMock.taskComment.findMany.mockResolvedValueOnce([
      {
        id: "comment-agent",
        content: "Agent update",
        createdAt: new Date("2026-04-19T09:30:00.000Z"),
        authorAgentCredentialId: null,
        authorAgentCredentialLabel: "Build bot",
        authorAgentCredentialDescriptiveLabels: ["GPT-6", "Codex"],
        author: {
          id: "owner-1",
          name: "Credential Owner",
          email: "owner@example.com",
          username: "owner",
          usernameDiscriminator: "0001",
          avatarSeed: null,
        },
      },
    ]);

    const response = await GET(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments"
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(200);
    await expect(readJson(response)).resolves.toEqual({
      comments: [
        {
          id: "comment-agent",
          content: "Agent update",
          createdAt: "2026-04-19T09:30:00.000Z",
          author: {
            id: "owner-1",
            displayName: "Build bot",
            usernameTag: null,
            avatarSeed: "nexusdash-agent-comment-avatar",
            kind: "agent",
            agentCredentialId: null,
            agentCredentialLabel: "Build bot",
            agentCredentialDescriptiveLabels: ["GPT-6", "Codex"],
            owner: {
              id: "owner-1",
              displayName: "owner",
              usernameTag: "owner#0001",
              avatarSeed: "owner-1",
            },
          },
        },
      ],
    });
  });

  test.each([{ descriptiveLabels: ["Current", "Codex"] }, { descriptiveLabels: [] }])("GET resolves current author labels $descriptiveLabels even after key deletion", async ({ descriptiveLabels }) => {
    prismaMock.task.findUnique.mockResolvedValueOnce({ id: "task-1", projectId: "project-1" });
    prismaMock.taskComment.findMany.mockResolvedValueOnce([{
      id: "comment-agent", content: "Old comment", createdAt: new Date("2026-04-19T09:30:00.000Z"),
      authorAgentCredentialId: null, authorAgentCredentialLabel: "Old name",
      authorAgentCredentialDescriptiveLabels: ["Old label"],
      authorAgentIdentity: { id: "agent-1", label: "Current name", descriptiveLabels },
      author: { id: "owner-1", name: "Owner", email: "owner@example.com", username: null, usernameDiscriminator: null, avatarSeed: null },
    }]);
    const response = await GET(new Request("http://localhost/api/projects/project-1/tasks/task-1/comments") as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) });
    expect(response.status).toBe(200);
    const { comments } = await response.json();
    expect(comments[0].author).toMatchObject({ id: "agent-1", kind: "agent", displayName: "Current name",
      agentCredentialId: null, agentCredentialDescriptiveLabels: descriptiveLabels });
    expect(JSON.stringify(comments)).not.toContain("Old label");
  });

  test("GET returns 404 when task is outside the project", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      projectId: "project-2",
    });

    const response = await GET(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments"
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(404);
    await expect(readJson(response)).resolves.toEqual({
      error: "task-not-found",
    });
    expect(prismaMock.taskComment.findMany).not.toHaveBeenCalled();
  });

  test("POST returns 400 for invalid json payload", async () => {
    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{",
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(400);
    await expect(readJson(response)).resolves.toEqual({
      error: "Invalid JSON payload",
    });
  });

  test("POST creates a task comment", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      projectId: "project-1",
    });
    prismaMock.taskComment.create.mockResolvedValueOnce({
      id: "comment-3",
      content: "Ready for review",
      createdAt: new Date("2026-04-19T11:00:00.000Z"),
      authorAgentCredentialId: null,
      authorAgentCredentialLabel: null,
      author: {
        id: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
      },
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "  Ready for review  ",
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(201);
    await expect(readJson(response)).resolves.toEqual({
      notifiedUserIds: [],
      comment: {
        id: "comment-3",
        content: "Ready for review",
        createdAt: "2026-04-19T11:00:00.000Z",
        author: {
          id: "test-user",
          displayName: "reviewer",
          usernameTag: "reviewer#0007",
          avatarSeed: "test-user",
          kind: "user",
          agentCredentialId: null,
          agentCredentialLabel: null,
          agentCredentialDescriptiveLabels: [],
          owner: null,
        },
      },
    });
    expect(prismaMock.taskComment.create).toHaveBeenCalledWith(expect.objectContaining({
      data: {
        taskId: "task-1",
        authorUserId: "test-user",
        authorAgentCredentialId: null,
        authorAgentCredentialLabel: null,
        authorAgentCredentialDescriptiveLabels: [],
        content: "<p>Ready for review</p>",
        updatedAt: null,
      },
    }));
    expect(prismaMock.task.update).toHaveBeenCalledWith({
      where: { id: "task-1" },
      data: {
        updatedByUserId: "test-user",
      },
      select: {
        id: true,
      },
    });
    expect(prismaMock.project.findUnique).not.toHaveBeenCalled();
  });

  test("POST persists comment before creating mention notifications", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      title: "Mentionable task",
      projectId: "project-1",
    });
    prismaMock.project.findUnique.mockResolvedValueOnce({
      id: "project-1",
      name: "Test project",
      ownerId: "owner-1",
      owner: {
        id: "owner-1",
        name: "Owner",
        email: "owner@example.com",
        username: "owner",
        usernameDiscriminator: "0001",
        avatarSeed: null,
      },
      memberships: [
        {
          userId: "test-user",
          user: {
            id: "test-user",
            name: "Reviewer",
            email: "reviewer@example.com",
            username: "reviewer",
            usernameDiscriminator: "0007",
            avatarSeed: null,
          },
        },
      ],
    });
    prismaMock.taskComment.create.mockResolvedValueOnce({
      id: "comment-mention",
      content: "Can you check this @owner#0001?",
      createdAt: new Date("2026-04-19T11:30:00.000Z"),
      authorAgentCredentialId: null,
      authorAgentCredentialLabel: null,
      author: {
        id: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
      },
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "Can you check this @owner#0001?",
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(201);
    expect(
      prismaMock.taskComment.create.mock.invocationCallOrder[0]
    ).toBeLessThan(
      prismaMock.notification.createMany.mock.invocationCallOrder[0]
    );
    expect(prismaMock.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          recipientUserId: "owner-1",
          sourceType: "task_comment_mention",
          sourceId: "comment-mention",
          targetPath:
            "/projects/project-1?taskId=task-1&commentId=comment-mention",
        }),
      ],
      skipDuplicates: true,
    });
  });

  test.each([
    { mention: "@owner#0001", discriminator: "0001", notificationFails: false },
    { mention: "@owner", discriminator: null, notificationFails: false },
    { mention: "@owner", discriminator: null, notificationFails: true },
  ])("POST reports a notification for $mention only after it persists (failure=$notificationFails)", async ({
    mention,
    discriminator,
    notificationFails,
  }) => {
    const content = `I need ${mention} here.`;
    if (notificationFails) {
      prismaMock.notification.createMany.mockRejectedValueOnce(new Error("notification write failed"));
    }

    apiGuardMock.requireApiPrincipal.mockResolvedValueOnce({
      ok: true,
      principal: {
        kind: "agent",
        actorUserId: "owner-1",
        ownerUserId: "owner-1",
        credentialId: "credential-1",
        projectId: "project-1",
        scopes: ["task:write"],
        tokenId: "token-1",
        requestId: "request-1",
      },
    });
    apiGuardMock.getAgentProjectAccessContext.mockReturnValueOnce({
      credentialId: "credential-1",
      projectId: "project-1",
      scopes: ["task:write"],
    });
    prismaMock.project.findFirst.mockResolvedValueOnce({
      ownerId: "owner-1",
      memberships: [],
    });
    prismaMock.apiCredential.findFirst.mockResolvedValueOnce({
      label: "Build bot",
    });
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      title: "Agent mention task",
      projectId: "project-1",
    });
    prismaMock.project.findUnique.mockResolvedValueOnce({
      id: "project-1",
      name: "Test project",
      owner: {
        id: "owner-1",
        name: "Owner",
        email: "owner@example.com",
        username: "owner",
        usernameDiscriminator: discriminator,
      },
      memberships: [],
    });
    prismaMock.taskComment.create.mockResolvedValueOnce({
      id: "comment-agent-mention",
      content,
      createdAt: new Date("2026-04-19T12:15:00.000Z"),
      authorAgentCredentialId: "credential-1",
      authorAgentCredentialLabel: "Build bot",
      author: {
        id: "owner-1",
        name: "Owner",
        email: "owner@example.com",
        username: "owner",
        usernameDiscriminator: discriminator,
        avatarSeed: null,
      },
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content,
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(201);
    await expect(readJson(response)).resolves.toMatchObject({
      notifiedUserIds: notificationFails ? [] : ["owner-1"],
      comment: {
        author: {
          id: "credential-1",
          displayName: "Build bot",
          usernameTag: null,
          avatarSeed: "nexusdash-agent-comment-avatar",
          kind: "agent",
          agentCredentialId: "credential-1",
          agentCredentialLabel: "Build bot",
          owner: {
            id: "owner-1",
            displayName: "owner",
            usernameTag: discriminator ? `owner#${discriminator}` : null,
            avatarSeed: "owner-1",
          },
        },
      },
    });
    expect(prismaMock.taskComment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          authorAgentCredentialId: "credential-1",
          authorAgentCredentialLabel: "Build bot",
        }),
      })
    );
    expect(prismaMock.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          recipientUserId: "owner-1",
          body:
            "Build bot mentioned you in a comment on Agent mention task.",
          sourceType: "task_comment_mention",
          sourceId: "comment-agent-mention",
          metadata: expect.objectContaining({
            authorDisplayName: "Owner",
            actorKind: "agent",
            actorUserId: "owner-1",
            actorDisplayName: "Build bot",
            actorCredentialId: "credential-1",
            actorCredentialLabel: "Build bot",
          }),
        }),
      ],
      skipDuplicates: true,
    });
  });

  test("POST does not notify humans when they mention themselves", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      title: "Self mention task",
      projectId: "project-1",
    });
    prismaMock.project.findUnique.mockResolvedValueOnce({
      id: "project-1",
      name: "Test project",
      owner: {
        id: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
      },
      memberships: [],
    });
    prismaMock.taskComment.create.mockResolvedValueOnce({
      id: "comment-self-mention",
      content: "Reminder for @reviewer#0007.",
      createdAt: new Date("2026-04-19T12:30:00.000Z"),
      authorAgentCredentialId: null,
      authorAgentCredentialLabel: null,
      author: {
        id: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
      },
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "Reminder for @reviewer#0007.",
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(201);
    expect(prismaMock.notification.createMany).not.toHaveBeenCalled();
  });

  test.each(["0002", null])("POST does not notify ambiguous bare mentions (member discriminator=%s)", async (discriminator) => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      title: "Ambiguous mention task",
      projectId: "project-1",
    });
    prismaMock.project.findUnique.mockResolvedValueOnce({
      id: "project-1",
      name: "Test project",
      owner: {
        id: "owner-1",
        name: "Alice Owner",
        email: "owner@example.com",
        username: "alice",
        usernameDiscriminator: "0001",
      },
      memberships: [
        {
          userId: "member-1",
          user: {
            id: "member-1",
            name: "Alice Member",
            email: "alice@example.com",
            username: "alice",
            usernameDiscriminator: discriminator,
          },
        },
      ],
    });
    prismaMock.taskComment.create.mockResolvedValueOnce({
      id: "comment-ambiguous",
      content: "Can @alice check this?",
      createdAt: new Date("2026-04-19T11:45:00.000Z"),
      authorAgentCredentialId: null,
      authorAgentCredentialLabel: null,
      author: {
        id: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
      },
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "Can @alice check this?",
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(201);
    await expect(readJson(response)).resolves.toMatchObject({ notifiedUserIds: [] });
    expect(prismaMock.notification.createMany).not.toHaveBeenCalled();
  });

  test("POST resolves selected display-only comment mentions without persisting discriminators", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      title: "Selected mention task",
      projectId: "project-1",
    });
    prismaMock.project.findUnique.mockResolvedValueOnce({
      id: "project-1",
      name: "Test project",
      owner: {
        id: "owner-1",
        name: "Alice Owner",
        email: "owner@example.com",
        username: "alice",
        usernameDiscriminator: "0001",
      },
      memberships: [
        {
          userId: "member-1",
          user: {
            id: "member-1",
            name: "Alice Member",
            email: "alice@example.com",
            username: "alice",
            usernameDiscriminator: "0002",
          },
        },
      ],
    });
    prismaMock.taskComment.create.mockResolvedValueOnce({
      id: "comment-selected",
      content: "Can @alice check this?",
      createdAt: new Date("2026-04-19T12:00:00.000Z"),
      authorAgentCredentialId: null,
      authorAgentCredentialLabel: null,
      author: {
        id: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
      },
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "Can @alice check this?",
            mentionSelections: [
              {
                userId: "member-1",
                username: "alice",
                discriminator: "0002",
              },
            ],
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(201);
    expect(prismaMock.taskComment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          content: "<p>Can @alice check this?</p>",
        }),
      })
    );
    expect(prismaMock.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          recipientUserId: "member-1",
          sourceType: "task_comment_mention",
          sourceId: "comment-selected",
          targetPath:
            "/projects/project-1?taskId=task-1&commentId=comment-selected",
        }),
      ],
      skipDuplicates: true,
    });
  });

  test("POST resolves dotted-username mention selections end to end", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      title: "Dotted username task",
      projectId: "project-1",
    });
    prismaMock.project.findUnique.mockResolvedValueOnce({
      id: "project-1",
      name: "Test project",
      owner: {
        id: "owner-1",
        name: "First Last",
        email: "first.last@example.com",
        username: "first.last",
        usernameDiscriminator: "0002",
      },
      memberships: [],
    });
    prismaMock.taskComment.create.mockResolvedValueOnce({
      id: "comment-dotted",
      content: "Nice work @first.last",
      createdAt: new Date("2026-04-19T13:00:00.000Z"),
      authorAgentCredentialId: null,
      authorAgentCredentialLabel: null,
      author: {
        id: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
      },
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "Nice work @first.last",
            mentionSelections: [
              {
                userId: "owner-1",
                username: "first.last",
                discriminator: "0002",
              },
            ],
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(201);
    expect(prismaMock.taskComment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          content: "<p>Nice work @first.last</p>",
        }),
      })
    );
    expect(prismaMock.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          recipientUserId: "owner-1",
          sourceType: "task_comment_mention",
          sourceId: "comment-dotted",
          targetPath:
            "/projects/project-1?taskId=task-1&commentId=comment-dotted",
        }),
      ],
      skipDuplicates: true,
    });
  });

  test("POST rejects a mention selection that no longer matches the tagged member", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      title: "Stale mention task",
      projectId: "project-1",
    });
    prismaMock.project.findUnique.mockResolvedValueOnce({
      id: "project-1",
      name: "Test project",
      owner: {
        id: "owner-1",
        name: "Alice Owner",
        email: "owner@example.com",
        username: "alice",
        usernameDiscriminator: "0001",
      },
      memberships: [
        {
          userId: "member-1",
          user: {
            id: "member-1",
            name: "Alice Member",
            email: "alice@example.com",
            username: "alice",
            usernameDiscriminator: "0002",
          },
        },
      ],
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "Can @alice check this?",
            mentionSelections: [
              {
                userId: "member-1",
                username: "alice",
                discriminator: "0001",
              },
            ],
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(400);
    await expect(readJson(response)).resolves.toEqual({
      error: "task-comment-mention-invalid",
    });
    expect(prismaMock.taskComment.create).not.toHaveBeenCalled();
    expect(prismaMock.notification.createMany).not.toHaveBeenCalled();
  });

  test("POST rejects a mention selection whose username is not mentioned", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      title: "Unmentioned selection task",
      projectId: "project-1",
    });
    prismaMock.project.findUnique.mockResolvedValueOnce({
      id: "project-1",
      name: "Test project",
      owner: {
        id: "owner-1",
        name: "Alice Owner",
        email: "owner@example.com",
        username: "alice",
        usernameDiscriminator: "0001",
      },
      memberships: [],
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "Can @alice check this?",
            mentionSelections: [
              {
                userId: "owner-1",
                username: "bob",
                discriminator: "0001",
              },
            ],
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(400);
    await expect(readJson(response)).resolves.toEqual({
      error: "task-comment-mention-invalid",
    });
    expect(prismaMock.taskComment.create).not.toHaveBeenCalled();
  });

  test.each(["POST", "PATCH"])("%s caps agent selections before filtering and preserves duplicates", async (method) => {
    const handler = method === "POST" ? POST : PATCH;
    const service = method === "POST"
      ? vi.spyOn(commentService, "createTaskCommentForProject")
      : vi.spyOn(commentService, "updateTaskCommentForProject");
    service.mockResolvedValueOnce({ ok: false, status: 404, error: "task-not-found" });
    try {
      const agentMentionSelections = [
        { credentialId: " bot " }, { credentialId: 42 }, { credentialId: " " },
        ...Array(45).fill(null),
        { credentialId: "bot" },
        { credentialId: " last " },
        { credentialId: "outside" },
      ];
      await handler(
        new Request("https://nexusdash.test", {
          method,
          body: JSON.stringify({ content: "Comment", agentMentionSelections }),
        }) as never,
        { params: Promise.resolve({ projectId: "p", taskId: "t", commentId: "c" }) }
      );
      expect(service).toHaveBeenCalledWith(expect.objectContaining({
        agentMentionSelections: [{ credentialId: "bot" }, { credentialId: "bot" }, { credentialId: "last" }],
      }));
    } finally {
      service.mockRestore();
    }
  });

  test("POST forwards agent mention selections and persists tagged-agent events", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      title: "Agent mention task",
      projectId: "project-1",
    });
    prismaMock.$queryRaw.mockResolvedValueOnce([
      {
        kind: "human",
        actorId: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
        label: null,
        revokedAt: null,
        expiresAt: null,
      },
      {
        kind: "agent",
        actorId: "credential-active",
        name: null,
        email: null,
        username: null,
        usernameDiscriminator: null,
        avatarSeed: null,
        label: "Release bot",
        revokedAt: null,
        expiresAt: null,
      },
    ]);
    prismaMock.taskComment.create.mockResolvedValueOnce({
      id: "comment-agent-mention",
      content: "@{Release bot} please cut the release",
      createdAt: new Date("2026-09-12T11:00:00.000Z"),
      authorAgentCredentialId: null,
      authorAgentCredentialLabel: null,
      author: {
        id: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
      },
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "@{Release bot} please cut the release",
            agentMentionSelections: [{ credentialId: "credential-active" }],
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(201);
    expect(prismaMock.taskCommentAgentMention.createMany).toHaveBeenCalledWith({
      data: [
        {
          commentId: "comment-agent-mention",
          taskId: "task-1",
          agentCredentialId: "credential-active",
          agentLabel: "Release bot",
          createdByUserId: "test-user",
          createdByCredentialId: null,
          createdByCredentialLabel: null,
        },
      ],
      skipDuplicates: true,
    });
  });

  test("POST does not notify humans whose username appears inside an agent mention label", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      title: "Agent label task",
      projectId: "project-1",
    });
    prismaMock.$queryRaw.mockResolvedValueOnce([
      {
        kind: "human",
        actorId: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
        label: null,
        revokedAt: null,
        expiresAt: null,
      },
      {
        kind: "agent",
        actorId: "credential-active",
        name: null,
        email: null,
        username: null,
        usernameDiscriminator: null,
        avatarSeed: null,
        label: "Nightly sync with @alice#0001",
        revokedAt: null,
        expiresAt: null,
      },
    ]);
    prismaMock.taskComment.create.mockResolvedValueOnce({
      id: "comment-agent-label",
      content: "Ping @{Nightly sync with @alice#0001} today",
      createdAt: new Date("2026-09-13T09:00:00.000Z"),
      authorAgentCredentialId: null,
      authorAgentCredentialLabel: null,
      author: {
        id: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
      },
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "Ping @{Nightly sync with @alice#0001} today",
            agentMentionSelections: [{ credentialId: "credential-active" }],
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(201);
    expect(prismaMock.taskCommentAgentMention.createMany).toHaveBeenCalledWith({
      data: [
        {
          commentId: "comment-agent-label",
          taskId: "task-1",
          agentCredentialId: "credential-active",
          agentLabel: "Nightly sync with @alice#0001",
          createdByUserId: "test-user",
          createdByCredentialId: null,
          createdByCredentialLabel: null,
        },
      ],
      skipDuplicates: true,
    });
    expect(prismaMock.notification.createMany).not.toHaveBeenCalled();
    expect(prismaMock.project.findUnique).not.toHaveBeenCalled();
  });

  test("POST accepts entity-escaped editor tokens for labels containing ampersands", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      title: "Entity label task",
      projectId: "project-1",
    });
    prismaMock.$queryRaw.mockResolvedValueOnce([
      {
        kind: "human",
        actorId: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
        label: null,
        revokedAt: null,
        expiresAt: null,
      },
      {
        kind: "agent",
        actorId: "credential-amp",
        name: null,
        email: null,
        username: null,
        usernameDiscriminator: null,
        avatarSeed: null,
        label: "R&D bot",
        revokedAt: null,
        expiresAt: null,
      },
    ]);
    prismaMock.taskComment.create.mockResolvedValueOnce({
      id: "comment-agent-amp",
      content: "<p>Ping @{R&amp;D bot} today</p>",
      createdAt: new Date("2026-09-13T10:00:00.000Z"),
      authorAgentCredentialId: null,
      authorAgentCredentialLabel: null,
      author: {
        id: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
      },
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            // The editor serializes the token as entity-escaped HTML text.
            content: "Ping @{R&amp;D bot} today",
            agentMentionSelections: [{ credentialId: "credential-amp" }],
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(201);
    expect(prismaMock.taskComment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          content: "<p>Ping @{R&amp;D bot} today</p>",
        }),
      })
    );
    expect(prismaMock.taskCommentAgentMention.createMany).toHaveBeenCalledWith({
      data: [
        {
          commentId: "comment-agent-amp",
          taskId: "task-1",
          agentCredentialId: "credential-amp",
          agentLabel: "R&D bot",
          createdByUserId: "test-user",
          createdByCredentialId: null,
          createdByCredentialLabel: null,
        },
      ],
      skipDuplicates: true,
    });
  });

  test("POST rejects an agent mention that is not an active project agent", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      title: "Agent mention task",
      projectId: "project-1",
    });
    prismaMock.$queryRaw.mockResolvedValueOnce([
      {
        kind: "human",
        actorId: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
        label: null,
        revokedAt: null,
        expiresAt: null,
      },
    ]);

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "@{Release bot} please cut the release",
            agentMentionSelections: [{ credentialId: "credential-outside" }],
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(400);
    await expect(readJson(response)).resolves.toEqual({
      error: "task-comment-agent-mention-invalid",
    });
    expect(prismaMock.taskComment.create).not.toHaveBeenCalled();
    expect(prismaMock.taskCommentAgentMention.createMany).not.toHaveBeenCalled();
  });

  test("POST ignores malformed agent mention selections", async () => {
    prismaMock.task.findUnique.mockResolvedValue({
      id: "task-1",
      title: "Agent mention task",
      projectId: "project-1",
    });
    prismaMock.taskComment.create.mockResolvedValue({
      id: "comment-plain",
      content: "No agent events",
      createdAt: new Date("2026-09-12T11:30:00.000Z"),
      authorAgentCredentialId: null,
      authorAgentCredentialLabel: null,
      author: {
        id: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
      },
    });

    for (const agentMentionSelections of [
      "not-an-array",
      [null, 42, { credentialId: 7 }, { credentialId: "   " }],
    ]) {
      const response = await POST(
        new Request(
          "http://localhost/api/projects/project-1/tasks/task-1/comments",
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              content: "No agent events",
              agentMentionSelections,
            }),
          }
        ) as never,
        { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
      );

      expect(response.status).toBe(201);
    }

    expect(prismaMock.$queryRaw).not.toHaveBeenCalled();
    expect(prismaMock.taskCommentAgentMention.createMany).not.toHaveBeenCalled();
  });

  test("POST returns 400 for empty content", async () => {
    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "   ",
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(400);
    await expect(readJson(response)).resolves.toEqual({
      error: "content-required",
    });
    expect(prismaMock.task.findUnique).not.toHaveBeenCalled();
  });

  test("POST persists sanitized rich text and strips unsafe markup", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: "task-1",
      projectId: "project-1",
    });
    prismaMock.taskComment.create.mockResolvedValueOnce({
      id: "comment-rich",
      content: "<p>Hold <strong>tight</strong></p><p>Safe</p>",
      createdAt: new Date("2026-09-13T09:00:00.000Z"),
      authorAgentCredentialId: null,
      authorAgentCredentialLabel: null,
      author: {
        id: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
      },
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content:
              '<p>Hold <strong>tight</strong></p><script>window.__ndPwned = 1;</script><p onclick="window.__ndPwned = 2">Safe</p>',
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(201);
    expect(prismaMock.taskComment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          content: "<p>Hold <strong>tight</strong></p><p>Safe</p>",
        }),
      })
    );
  });

  test("POST rejects comment content over the length cap before touching the task", async () => {
    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: `<p>${"a".repeat(4001)}</p>`,
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(400);
    await expect(readJson(response)).resolves.toEqual({
      error: "content-too-long",
    });
    expect(prismaMock.taskComment.create).not.toHaveBeenCalled();
    expect(prismaMock.task.findUnique).not.toHaveBeenCalled();
  });

  test("POST rejects comments with more than ten attachments", async () => {
    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "<p>Too many files</p>",
            attachmentIds: Array.from({ length: 11 }, (_, index) => `attachment-${index}`),
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(400);
    await expect(readJson(response)).resolves.toEqual({
      error: "too-many-comment-attachments",
    });
    expect(prismaMock.taskComment.create).not.toHaveBeenCalled();
    expect(prismaMock.task.findUnique).not.toHaveBeenCalled();
  });

  test("POST creates an attachment-only comment and binds its uploaded image", async () => {
    const screenshot = {
      id: "attachment-1",
      commentId: null,
      kind: "file",
      name: "repro.png",
      url: null,
      mimeType: "image/png",
      sizeBytes: 2048,
    };
    prismaMock.task.findUnique.mockResolvedValue({
      id: "task-1",
      title: "Screenshot task",
      projectId: "project-1",
    });
    prismaMock.taskAttachment.findMany
      .mockResolvedValueOnce([screenshot])
      .mockResolvedValueOnce([{ ...screenshot, commentId: "comment-image" }]);
    prismaMock.taskAttachment.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.taskComment.create.mockResolvedValue({
      id: "comment-image",
      content: "",
      createdAt: new Date("2026-09-13T00:00:00.000Z"),
      authorAgentCredentialId: null,
      authorAgentCredentialLabel: null,
      author: {
        id: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
      },
      attachments: [],
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ content: "", attachmentIds: ["attachment-1"] }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(201);
    expect(prismaMock.taskAttachment.updateMany).toHaveBeenCalledWith({
      where: {
        id: { in: ["attachment-1"] },
        taskId: "task-1",
        uploadedByUserId: "test-user",
        uploadedByKind: "human",
        uploadedByCredentialId: null,
        isCommentDraft: true,
        commentId: null,
      },
      data: { commentId: "comment-image", isCommentDraft: false },
    });
    await expect(readJson(response)).resolves.toMatchObject({
      comment: {
        id: "comment-image",
        attachments: [
          {
            id: "attachment-1",
            commentId: "comment-image",
            downloadUrl:
              "/api/projects/project-1/tasks/task-1/attachments/attachment-1/download",
          },
        ],
      },
    });
  });

  test("POST binds a supported file attachment to the comment", async () => {
    const report = {
      id: "attachment-2",
      commentId: null,
      kind: "file",
      name: "status-report.pdf",
      url: null,
      mimeType: "application/pdf",
      sizeBytes: 40960,
    };
    prismaMock.task.findUnique.mockResolvedValue({
      id: "task-1",
      title: "Screenshot task",
      projectId: "project-1",
    });
    prismaMock.taskAttachment.findMany
      .mockResolvedValueOnce([report])
      .mockResolvedValueOnce([{ ...report, commentId: "comment-file" }]);
    prismaMock.taskAttachment.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.taskComment.create.mockResolvedValue({
      id: "comment-file",
      content: "<p>Report attached</p>",
      createdAt: new Date("2026-09-17T00:00:00.000Z"),
      authorAgentCredentialId: null,
      authorAgentCredentialLabel: null,
      author: {
        id: "test-user",
        name: "Reviewer",
        email: "reviewer@example.com",
        username: "reviewer",
        usernameDiscriminator: "0007",
        avatarSeed: null,
      },
      attachments: [],
    });

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "<p>Report attached</p>",
            attachmentIds: ["attachment-2"],
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(201);
    expect(prismaMock.taskAttachment.updateMany).toHaveBeenCalledWith({
      where: {
        id: { in: ["attachment-2"] },
        taskId: "task-1",
        uploadedByUserId: "test-user",
        uploadedByKind: "human",
        uploadedByCredentialId: null,
        isCommentDraft: true,
        commentId: null,
      },
      data: { commentId: "comment-file", isCommentDraft: false },
    });
    await expect(readJson(response)).resolves.toMatchObject({
      comment: {
        id: "comment-file",
        attachments: [
          {
            id: "attachment-2",
            commentId: "comment-file",
            mimeType: "application/pdf",
            downloadUrl:
              "/api/projects/project-1/tasks/task-1/attachments/attachment-2/download",
          },
        ],
      },
    });
  });

  test("POST rejects attachments whose file type is unsupported", async () => {
    prismaMock.task.findUnique.mockResolvedValue({
      id: "task-1",
      title: "Screenshot task",
      projectId: "project-1",
    });
    prismaMock.taskAttachment.findMany.mockResolvedValue([
      { id: "attachment-3", kind: "file", mimeType: "application/x-msdownload" },
    ]);

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "<p>Installer attached</p>",
            attachmentIds: ["attachment-3"],
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(400);
    await expect(readJson(response)).resolves.toEqual({
      error: "task-comment-attachment-invalid",
    });
    expect(prismaMock.taskComment.create).not.toHaveBeenCalled();
  });

  test("POST rejects link attachments because comments only bind files", async () => {
    prismaMock.task.findUnique.mockResolvedValue({
      id: "task-1",
      title: "Screenshot task",
      projectId: "project-1",
    });
    prismaMock.taskAttachment.findMany.mockResolvedValue([
      { id: "attachment-4", kind: "link", mimeType: null },
    ]);

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "<p>Link attached</p>",
            attachmentIds: ["attachment-4"],
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(400);
    await expect(readJson(response)).resolves.toEqual({
      error: "task-comment-attachment-invalid",
    });
    expect(prismaMock.taskComment.create).not.toHaveBeenCalled();
  });

  test("POST rejects attachment ids that are not attachable by the actor", async () => {
    prismaMock.task.findUnique.mockResolvedValue({
      id: "task-1",
      title: "Screenshot task",
      projectId: "project-1",
    });
    prismaMock.taskAttachment.findMany.mockResolvedValue([]);

    const response = await POST(
      new Request(
        "http://localhost/api/projects/project-1/tasks/task-1/comments",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: "<p>See screenshot</p>",
            attachmentIds: ["someone-elses-attachment"],
          }),
        }
      ) as never,
      { params: Promise.resolve({ projectId: "project-1", taskId: "task-1" }) }
    );

    expect(response.status).toBe(400);
    await expect(readJson(response)).resolves.toEqual({
      error: "task-comment-attachment-invalid",
    });
    expect(prismaMock.taskComment.create).not.toHaveBeenCalled();
  });
});
