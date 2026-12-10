import { beforeEach, describe, expect, test, vi } from "vitest";

import { Prisma } from "@prisma/client";

const prismaMock = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  task: {
    findFirst: vi.fn(),
    updateMany: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
  project: {
    create: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
  },
  projectMembership: {
    findMany: vi.fn(),
  },
  user: {
    upsert: vi.fn(),
  },
  resource: {
    findMany: vi.fn(),
    count: vi.fn(),
  },
  taskAttachment: {
    count: vi.fn(),
  },
  resourceAttachment: {
    count: vi.fn(),
  },
  projectMeetingNote: {
    count: vi.fn(),
  },
  calendarConnection: {
    findFirst: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

// Authorization is covered with real service queries in project-capabilities.test.ts.
vi.mock("@/lib/services/project-access-service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/services/project-access-service")>();
  const { PROJECT_CAPABILITIES } = await import("@/lib/project-capabilities");
  return { ...actual,
    getProjectAccess: vi.fn(async () => ({ ok: true, role: "owner", capabilities: [...PROJECT_CAPABILITIES] })),
    requireProjectRole: vi.fn(async () => ({ ok: true, role: "owner", capabilities: [...PROJECT_CAPABILITIES] })),
  };
});

import {
  createProject,
  getProjectDashboardById,
  getProjectKanbanTaskById,
  getProjectSummaryById,
  listProjectCollaborators,
  listProjectsWithCounts,
  listProjectContextResources,
  listProjectKanbanTasks,
} from "@/lib/services/project-service";
import { RESOURCE_TYPE_CONTEXT_CARD } from "@/lib/resource-type";

describe("project-service", () => {
  const actorUserId = "user-1";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("archives stale done tasks before loading dashboard", async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce({ id: "task-1" });
    prismaMock.task.updateMany.mockResolvedValueOnce({ count: 1 });
    prismaMock.project.findFirst.mockResolvedValueOnce({ id: "project-1" });

    const result = await getProjectDashboardById("project-1", actorUserId);

    expect(result).toEqual({ id: "project-1" });
    expect(prismaMock.task.findFirst).toHaveBeenCalledTimes(1);
    expect(prismaMock.task.updateMany).toHaveBeenCalledTimes(1);

    const updateManyCall = prismaMock.task.updateMany.mock.calls[0][0];
    expect(updateManyCall.where).toMatchObject({
      projectId: "project-1",
      status: "Done",
      archivedAt: null,
    });
    expect(updateManyCall.where.OR).toHaveLength(2);
    expect(updateManyCall.where.OR[0].completedAt.lte).toBeInstanceOf(Date);
    expect(updateManyCall.where.OR[1].updatedAt.lte).toBeInstanceOf(Date);
    expect(updateManyCall.data).toEqual({ archivedAt: expect.any(Date) });
  });

  test("skips archive write when no stale done task exists", async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce(null);
    prismaMock.project.findFirst.mockResolvedValueOnce({ id: "project-1" });

    await getProjectDashboardById("project-1", actorUserId);

    expect(prismaMock.task.findFirst).toHaveBeenCalledTimes(1);
    expect(prismaMock.task.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.project.findFirst).toHaveBeenCalledTimes(1);
  });

  test("loads summary with task count projection", async () => {
    prismaMock.project.findFirst.mockResolvedValueOnce({
      id: "project-1",
      name: "Project 1",
      description: null,
      updatedAt: new Date("2026-05-30T10:00:00.000Z"),
    });
    prismaMock.task.count
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1);
    prismaMock.resource.count.mockResolvedValueOnce(1);
    prismaMock.projectMeetingNote.count.mockResolvedValueOnce(2);
    prismaMock.taskAttachment.count.mockResolvedValueOnce(3);
    prismaMock.resourceAttachment.count.mockResolvedValueOnce(3);
    prismaMock.calendarConnection.findFirst.mockResolvedValueOnce({
      id: "connection-1",
    });

    const result = await getProjectSummaryById("project-1", actorUserId);

    expect(result).toMatchObject({
      id: "project-1",
      stats: {
        trackedTasks: 4,
        openTasks: 1,
        completedTasks: 1,
        contextCards: 1,
        meetingNotes: 2,
        attachmentCount: 6,
        isCalendarConnected: true,
      },
    });
    expect(prismaMock.project.findFirst).toHaveBeenCalledWith({
      where: {
        id: "project-1",
        OR: [
          { ownerId: actorUserId },
          { memberships: { some: { userId: actorUserId } } },
        ],
      },
      select: {
        id: true,
        name: true,
        description: true,
        icon: true,
        ownerId: true,
        updatedAt: true,
        memberships: {
          where: { userId: actorUserId },
          select: {
            role: true,
            capabilities: true,
          },
          take: 1,
        },
      },
    });
    expect(prismaMock.task.count).toHaveBeenNthCalledWith(1, {
      where: {
        projectId: "project-1",
        project: {
          OR: [
            { ownerId: actorUserId },
            { memberships: { some: { userId: actorUserId } } },
          ],
        },
      },
    });
    expect(prismaMock.task.count).toHaveBeenNthCalledWith(2, {
      where: {
        projectId: "project-1",
        project: {
          OR: [
            { ownerId: actorUserId },
            { memberships: { some: { userId: actorUserId } } },
          ],
        },
        archivedAt: null,
        status: {
          in: ["In Progress", "Blocked"],
        },
      },
    });
    expect(prismaMock.task.count).toHaveBeenNthCalledWith(3, {
      where: {
        projectId: "project-1",
        project: {
          OR: [
            { ownerId: actorUserId },
            { memberships: { some: { userId: actorUserId } } },
          ],
        },
        OR: [{ status: "Done" }, { archivedAt: { not: null } }],
      },
    });
    expect(prismaMock.resource.count).toHaveBeenCalledWith({
      where: {
        projectId: "project-1",
        project: {
          OR: [
            { ownerId: actorUserId },
            { memberships: { some: { userId: actorUserId } } },
          ],
        },
        type: RESOURCE_TYPE_CONTEXT_CARD,
      },
    });
    expect(prismaMock.projectMeetingNote.count).toHaveBeenCalledWith({
      where: {
        projectId: "project-1",
        project: {
          OR: [
            { ownerId: actorUserId },
            { memberships: { some: { userId: actorUserId } } },
          ],
        },
        OR: [{ visibility: "team" }, { createdByUserId: actorUserId }],
      },
    });
    expect(prismaMock.taskAttachment.count).toHaveBeenCalledWith({
      where: {
        task: {
          projectId: "project-1",
          project: {
            OR: [
              { ownerId: actorUserId },
              { memberships: { some: { userId: actorUserId } } },
            ],
          },
        },
      },
    });
    expect(prismaMock.resourceAttachment.count).toHaveBeenCalledWith({
      where: {
        resource: {
          projectId: "project-1",
          project: {
            OR: [
              { ownerId: actorUserId },
              { memberships: { some: { userId: actorUserId } } },
            ],
          },
          type: RESOURCE_TYPE_CONTEXT_CARD,
        },
      },
    });
    expect(prismaMock.calendarConnection.findFirst).toHaveBeenCalledWith({
      where: { userId: actorUserId, revokedAt: null },
      select: { id: true },
    });
  });

  test("returns summary when calendar credential table is missing", async () => {
    prismaMock.project.findFirst.mockResolvedValueOnce({
      id: "project-1",
      name: "Project 1",
      description: null,
      updatedAt: new Date("2026-05-30T10:00:00.000Z"),
    });
    prismaMock.task.count
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1);
    prismaMock.resource.count.mockResolvedValueOnce(1);
    prismaMock.projectMeetingNote.count.mockResolvedValueOnce(2);
    prismaMock.taskAttachment.count.mockResolvedValueOnce(3);
    prismaMock.resourceAttachment.count.mockResolvedValueOnce(3);
    const p2021 = Object.create(Prisma.PrismaClientKnownRequestError.prototype);
    p2021.code = "P2021";
    prismaMock.calendarConnection.findFirst.mockRejectedValueOnce(p2021);

    const result = await getProjectSummaryById("project-1", actorUserId);

    expect(result).toMatchObject({
      id: "project-1",
      stats: {
        trackedTasks: 4,
        openTasks: 1,
        completedTasks: 1,
        contextCards: 1,
        meetingNotes: 2,
        attachmentCount: 6,
        isCalendarConnected: false,
      },
    });
  });

  test("rethrows non-P2021 errors from the calendar connection query", async () => {
    prismaMock.project.findFirst.mockResolvedValueOnce({
      id: "project-1",
      name: "Project 1",
      description: null,
      updatedAt: new Date("2026-05-30T10:00:00.000Z"),
    });
    prismaMock.task.count
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1);
    prismaMock.resource.count.mockResolvedValueOnce(1);
    prismaMock.projectMeetingNote.count.mockResolvedValueOnce(2);
    prismaMock.taskAttachment.count.mockResolvedValueOnce(3);
    prismaMock.resourceAttachment.count.mockResolvedValueOnce(3);
    prismaMock.calendarConnection.findFirst.mockRejectedValueOnce(
      new Error("connection-refused")
    );

    await expect(
      getProjectSummaryById("project-1", actorUserId)
    ).rejects.toThrow("connection-refused");
  });

  test("archives stale done tasks before loading kanban tasks", async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce({ id: "task-1" });
    prismaMock.task.updateMany.mockResolvedValueOnce({ count: 1 });
    prismaMock.task.findMany.mockResolvedValueOnce([
      { id: "task-a", status: "Backlog" },
    ]);

    const result = await listProjectKanbanTasks("project-1", actorUserId);

    expect(result).toEqual([{ id: "task-a", status: "Backlog" }]);
    expect(prismaMock.task.findFirst).toHaveBeenCalledTimes(1);
    expect(prismaMock.task.updateMany).toHaveBeenCalledTimes(1);
    expect(prismaMock.task.findMany).toHaveBeenCalledWith({
      where: {
        projectId: "project-1",
        project: {
          OR: [
            { ownerId: actorUserId },
            { memberships: { some: { userId: actorUserId } } },
          ],
        },
      },
      orderBy: [{ status: "asc" }, { position: "asc" }, { createdAt: "asc" }],
      include: {
        _count: {
          select: {
            comments: true,
          },
        },
        attachments: {
          where: { isCommentDraft: false },
          orderBy: [{ createdAt: "desc" }],
        },
        blockedFollowUps: {
          orderBy: [{ createdAt: "desc" }],
        },
        outgoingRelations: {
          select: {
            rightTask: {
              select: {
                id: true,
                title: true,
                status: true,
                archivedAt: true,
              },
            },
          },
        },
        incomingRelations: {
          select: {
            leftTask: {
              select: {
                id: true,
                title: true,
                status: true,
                archivedAt: true,
              },
            },
          },
        },
        createdByUser: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            usernameDiscriminator: true,
            avatarSeed: true,
          },
        },
        updatedByUser: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            usernameDiscriminator: true,
            avatarSeed: true,
          },
        },
        assigneeUser: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            usernameDiscriminator: true,
            avatarSeed: true,
          },
        },
        assigneeAssignedByUser: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            usernameDiscriminator: true,
            avatarSeed: true,
          },
        },
        epic: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  });

  test("applies an epicId filter to kanban task listing", async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce(null);
    prismaMock.task.findMany.mockResolvedValueOnce([]);

    await listProjectKanbanTasks("project-1", actorUserId, undefined, {
      epicId: "epic-9",
    });

    expect(prismaMock.task.findMany.mock.calls[0][0].where).toEqual({
      projectId: "project-1",
      epicId: { equals: "epic-9" },
      project: {
        OR: [
          { ownerId: actorUserId },
          { memberships: { some: { userId: actorUserId } } },
        ],
      },
    });
  });

  test("applies a label filter across legacy and JSON label storage", async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce(null);
    prismaMock.task.findMany.mockResolvedValueOnce([]);

    await listProjectKanbanTasks("project-1", actorUserId, undefined, {
      label: "Docs",
    });

    expect(prismaMock.task.findMany.mock.calls[0][0].where).toEqual({
      projectId: "project-1",
      OR: [
        { label: { equals: "Docs", mode: "insensitive" } },
        {
          labelsJson: {
            contains: '"Docs"',
            mode: "insensitive",
          },
        },
      ],
      project: {
        OR: [
          { ownerId: actorUserId },
          { memberships: { some: { userId: actorUserId } } },
        ],
      },
    });
  });

  test("composes epicId and label filters with AND", async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce(null);
    prismaMock.task.findMany.mockResolvedValueOnce([]);

    await listProjectKanbanTasks("project-1", actorUserId, undefined, {
      epicId: "epic-9",
      label: "Docs",
    });

    expect(prismaMock.task.findMany.mock.calls[0][0].where).toEqual({
      projectId: "project-1",
      epicId: { equals: "epic-9" },
      OR: [
        { label: { equals: "Docs", mode: "insensitive" } },
        {
          labelsJson: {
            contains: '"Docs"',
            mode: "insensitive",
          },
        },
      ],
      project: {
        OR: [
          { ownerId: actorUserId },
          { memberships: { some: { userId: actorUserId } } },
        ],
      },
    });
  });

  test("ignores empty-string filter values", async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce(null);
    prismaMock.task.findMany.mockResolvedValueOnce([]);

    await listProjectKanbanTasks("project-1", actorUserId, undefined, {
      epicId: "   ",
      label: "",
    });

    expect(prismaMock.task.findMany.mock.calls[0][0].where).toEqual({
      projectId: "project-1",
      project: {
        OR: [
          { ownerId: actorUserId },
          { memberships: { some: { userId: actorUserId } } },
        ],
      },
    });
  });

  test("lists project collaborators with owner included once", async () => {
    prismaMock.project.findFirst.mockResolvedValueOnce({
      owner: {
        id: "user-1",
        name: "Owner",
        email: "owner@example.com",
        username: "owner",
        usernameDiscriminator: "1111",
        avatarSeed: null,
      },
      memberships: [
        {
          role: "owner",
          user: {
            id: "user-1",
            name: "Owner Duplicate",
            email: "owner@example.com",
            username: "owner",
            usernameDiscriminator: "1111",
            avatarSeed: null,
          },
        },
        {
          role: "editor",
          user: {
            id: "user-2",
            name: "Editor",
            email: "editor@example.com",
            username: null,
            usernameDiscriminator: null,
            avatarSeed: "seed-editor",
          },
        },
      ],
    });

    const result = await listProjectCollaborators("project-1", actorUserId);

    expect(result).toEqual([
      {
        id: "user-1",
        displayName: "owner",
        usernameTag: "owner#1111",
        avatarSeed: "user-1",
        projectRole: "owner",
      },
      {
        id: "user-2",
        displayName: "Editor",
        usernameTag: null,
        avatarSeed: "seed-editor",
        projectRole: "editor",
      },
    ]);
    expect(prismaMock.project.findFirst).toHaveBeenCalledWith({
      where: {
        id: "project-1",
        OR: [
          { ownerId: actorUserId },
          { memberships: { some: { userId: actorUserId } } },
        ],
      },
      select: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            usernameDiscriminator: true,
            avatarSeed: true,
          },
        },
        memberships: {
          orderBy: [{ createdAt: "asc" }],
          select: {
            role: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                username: true,
                usernameDiscriminator: true,
                avatarSeed: true,
              },
            },
          },
        },
      },
    });
  });

  test("loads context resources filtered to context-card type", async () => {
    prismaMock.resource.findMany.mockResolvedValueOnce([{ id: "res-1" }]);

    const result = await listProjectContextResources("project-1", actorUserId);

    expect(result).toEqual([{ id: "res-1" }]);
    expect(prismaMock.resource.findMany).toHaveBeenCalledWith({
      where: {
        projectId: "project-1",
        project: {
          OR: [
            { ownerId: actorUserId },
            { memberships: { some: { userId: actorUserId } } },
          ],
        },
        type: RESOURCE_TYPE_CONTEXT_CARD,
      },
      orderBy: [{ createdAt: "desc" }],
      include: {
        attachments: {
          orderBy: [{ createdAt: "desc" }],
          include: {
            uploadedBy: {
              select: {
                id: true,
                name: true,
                email: true,
                username: true,
                usernameDiscriminator: true,
                avatarSeed: true,
              },
            },
          },
        },
        createdByUser: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            usernameDiscriminator: true,
            avatarSeed: true,
          },
        },
        createdByCredential: {
          select: {
            id: true,
            label: true,
            projectId: true,
            revokedAt: true,
            expiresAt: true,
          },
        },
        lastEditedByUser: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            usernameDiscriminator: true,
            avatarSeed: true,
          },
        },
        lastEditedByCredential: {
          select: {
            id: true,
            label: true,
            projectId: true,
            revokedAt: true,
            expiresAt: true,
          },
        },
      },
    });
  });

  test("creates synthetic test user before project insert when actor is test-user", async () => {
    prismaMock.user.upsert.mockResolvedValueOnce({ id: "test-user" });
    prismaMock.project.create.mockResolvedValueOnce({ id: "project-1" });

    const result = await createProject({
      actorUserId: "test-user",
      name: "Project 1",
      description: null,
    });

    expect(result).toEqual({ id: "project-1" });
    expect(prismaMock.user.upsert).toHaveBeenCalledWith({
      where: { id: "test-user" },
      update: {},
      create: { id: "test-user" },
    });
    expect(prismaMock.project.create).toHaveBeenCalledWith({
      data: {
        ownerId: "test-user",
        name: "Project 1",
        description: null,
        memberships: {
          create: {
            userId: "test-user",
            role: "owner",
          },
        },
      },
    });
  });

  test("batches completion counts only for projects with task read access", async () => {
    const base = {
      name: "Project",
      description: null,
      updatedAt: new Date(),
      _count: { resources: 1 },
    };
    prismaMock.project.findMany.mockResolvedValueOnce([
      { ...base, id: "owned", ownerId: actorUserId },
      { ...base, id: "readable", ownerId: "user-2" },
      { ...base, id: "restricted", ownerId: "user-2" },
    ]);
    prismaMock.projectMembership.findMany.mockResolvedValueOnce([
      { projectId: "readable", role: "viewer", capabilities: ["task:read"] },
      { projectId: "restricted", role: "editor", capabilities: ["context:read"] },
    ]);
    prismaMock.$queryRaw.mockResolvedValueOnce([
      { projectId: "owned", total: 3, completed: 2 },
    ]);

    const projects = await listProjectsWithCounts(actorUserId, { includeTaskCompletion: true });

    expect(prismaMock.$queryRaw).toHaveBeenCalledTimes(1);
    expect(prismaMock.$queryRaw.mock.calls[0][1].values).toEqual(["owned", "readable"]);
    expect(projects.map(({ taskCompletion, _count }) => [taskCompletion, _count.tasks])).toEqual([
      [{ total: 3, completed: 2 }, 3],
      [{ total: 0, completed: 0 }, 0],
      [undefined, 0],
    ]);
  });

  test("lists projects with owner and collaborator roles without nested membership reads", async () => {
    prismaMock.project.findMany.mockResolvedValueOnce([
      {
        id: "project-owner",
        name: "Owned project",
        description: null,
        ownerId: actorUserId,
        updatedAt: new Date("2026-03-20T10:00:00.000Z"),
        memberships: [],
        _count: {
          tasks: 2,
          resources: 1,
        },
      },
      {
        id: "project-editor",
        name: "Shared project",
        description: "Shared",
        ownerId: "user-2",
        updatedAt: new Date("2026-03-20T09:00:00.000Z"),
        memberships: [],
        _count: {
          tasks: 4,
          resources: 3,
        },
      },
    ]);
    prismaMock.projectMembership.findMany.mockResolvedValueOnce([
      {
        projectId: "project-editor",
        role: "editor",
      },
    ]);

    const result = await listProjectsWithCounts(actorUserId);

    expect(result).toEqual([
      {
        id: "project-owner",
        name: "Owned project",
        description: null,
        ownerId: actorUserId,
        updatedAt: new Date("2026-03-20T10:00:00.000Z"),
        memberships: [],
        _count: {
          tasks: 2,
          resources: 1,
        },
      },
      {
        id: "project-editor",
        name: "Shared project",
        description: "Shared",
        ownerId: "user-2",
        updatedAt: new Date("2026-03-20T09:00:00.000Z"),
        memberships: [{ role: "editor" }],
        _count: {
          tasks: 4,
          resources: 3,
        },
      },
    ]);

    expect(prismaMock.project.findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { ownerId: actorUserId },
          { memberships: { some: { userId: actorUserId } } },
        ],
      },
      orderBy: [{ updatedAt: "desc" }],
      select: {
        id: true,
        name: true,
        description: true,
        icon: true,
        ownerId: true,
        updatedAt: true,
        _count: {
          select: {
            tasks: true,
            resources: true,
          },
        },
      },
    });
    expect(prismaMock.projectMembership.findMany).toHaveBeenCalledWith({
      where: {
        userId: actorUserId,
        projectId: {
          in: ["project-editor"],
        },
      },
      select: {
        projectId: true,
        role: true,
        capabilities: true,
      },
    });
  });

  test("rejects createProject when the runtime name is missing", async () => {
    await expect(
      createProject({
        actorUserId,
        name: undefined as unknown as string,
        description: undefined as unknown as string | null,
      })
    ).rejects.toThrow("project-name-required");

    expect(prismaMock.project.create).not.toHaveBeenCalled();
  });

  describe("getProjectKanbanTaskById", () => {
    const taskRecord = {
      id: "task-9",
      title: "Task 9",
      status: "Backlog",
      position: 0,
    };

    test("rejects an empty actor id without querying the database", async () => {
      const result = await getProjectKanbanTaskById(
        "project-1",
        "task-9",
        "   "
      );

      expect(result).toEqual({
        ok: false,
        status: 401,
        error: "unauthorized",
      });
      expect(prismaMock.task.findFirst).not.toHaveBeenCalled();
    });

    test("rejects an agent whose scopes lack task:read", async () => {
      const result = await getProjectKanbanTaskById(
        "project-1",
        "task-9",
        actorUserId,
        {
          credentialId: "credential-1",
          projectId: "project-1",
          scopes: [],
        }
      );

      expect(result).toEqual({
        ok: false,
        status: 403,
        error: "forbidden",
      });
      expect(prismaMock.task.findFirst).not.toHaveBeenCalled();
    });

    test("hides tasks from an agent scoped to another project", async () => {
      const result = await getProjectKanbanTaskById(
        "project-1",
        "task-9",
        actorUserId,
        {
          credentialId: "credential-1",
          projectId: "project-other",
          scopes: ["task:read"],
        }
      );

      expect(result).toEqual({
        ok: false,
        status: 404,
        error: "project-not-found",
      });
      expect(prismaMock.task.findFirst).not.toHaveBeenCalled();
    });

    test("loads an authorized project task without archiving anything", async () => {
      prismaMock.task.findFirst.mockResolvedValueOnce(taskRecord);

      const result = await getProjectKanbanTaskById(
        "project-1",
        "task-9",
        actorUserId
      );

      expect(result).toEqual({
        ok: true,
        data: { task: taskRecord },
      });
      expect(prismaMock.task.findFirst).toHaveBeenCalledTimes(1);
      expect(prismaMock.task.findFirst).toHaveBeenCalledWith({
        where: {
          id: "task-9",
          projectId: "project-1",
          project: {
            OR: [
              { ownerId: actorUserId },
              { memberships: { some: { userId: actorUserId } } },
            ],
          },
        },
        include: {
          _count: {
            select: {
              comments: true,
            },
          },
          attachments: {
            where: { isCommentDraft: false },
            orderBy: [{ createdAt: "desc" }],
          },
          blockedFollowUps: {
            orderBy: [{ createdAt: "desc" }],
          },
          outgoingRelations: {
            select: {
              rightTask: {
                select: {
                  id: true,
                  title: true,
                  status: true,
                  archivedAt: true,
                },
              },
            },
          },
          incomingRelations: {
            select: {
              leftTask: {
                select: {
                  id: true,
                  title: true,
                  status: true,
                  archivedAt: true,
                },
              },
            },
          },
          createdByUser: {
            select: {
              id: true,
              name: true,
              email: true,
              username: true,
              usernameDiscriminator: true,
              avatarSeed: true,
            },
          },
          updatedByUser: {
            select: {
              id: true,
              name: true,
              email: true,
              username: true,
              usernameDiscriminator: true,
              avatarSeed: true,
            },
          },
          assigneeUser: {
            select: {
              id: true,
              name: true,
              email: true,
              username: true,
              usernameDiscriminator: true,
              avatarSeed: true,
            },
          },
          assigneeAssignedByUser: {
            select: {
              id: true,
              name: true,
              email: true,
              username: true,
              usernameDiscriminator: true,
              avatarSeed: true,
            },
          },
          epic: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });
      expect(prismaMock.task.updateMany).not.toHaveBeenCalled();
    });

    test("loads a project task for an agent scoped to task:read", async () => {
      prismaMock.task.findFirst.mockResolvedValueOnce(taskRecord);

      const result = await getProjectKanbanTaskById(
        "project-1",
        "task-9",
        actorUserId,
        {
          credentialId: "credential-1",
          projectId: "project-1",
          scopes: ["task:read"],
        }
      );

      expect(result).toEqual({
        ok: true,
        data: { task: { ...taskRecord, epic: null } },
      });
      expect(prismaMock.task.findFirst).toHaveBeenCalledTimes(1);
    });

    test("resolves a task the actor cannot access to not found", async () => {
      prismaMock.task.findFirst.mockResolvedValueOnce(null);

      const result = await getProjectKanbanTaskById(
        "project-1",
        "task-9",
        actorUserId
      );

      expect(result).toEqual({
        ok: false,
        status: 404,
        error: "Task not found",
      });
      expect(prismaMock.task.findFirst).toHaveBeenCalledTimes(1);
      expect(prismaMock.task.updateMany).not.toHaveBeenCalled();
    });
  });
});
