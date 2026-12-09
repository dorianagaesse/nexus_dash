import { effectiveProjectCapabilities } from "@/lib/project-capabilities";
import { loadLegacyTaskDashboard } from "./tasks/task-dashboard-data";
import { archiveStaleDoneTasks } from "@/lib/services/tasks/task-data";
export { projectKanbanTaskInclude, type ProjectKanbanTaskRecord } from "@/lib/services/tasks/task-data";
export { listProjectKanbanTasks, getProjectKanbanTaskById, type TaskListAssigneeFilter, type TaskListFilters } from "@/lib/services/tasks/task-read-use-cases";
import { Prisma, ProjectMembershipRole } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { loadEmojiCatalog } from "@/lib/emoji";
import { RESOURCE_TYPE_CONTEXT_CARD } from "@/lib/resource-type";
import {
  buildProjectPrincipalWhere,
  requireAgentProjectScopes,
  getProjectAccess,
  requireProjectRole,
  type AgentProjectAccessContext,
} from "@/lib/services/project-access-service";
import { withActorRlsContext } from "@/lib/services/rls-context";
import type { DbClient } from "@/lib/services/rls-context";
import {
  mapTaskPersonSummary,
  type TaskPersonSummary,
} from "@/lib/task-person";

interface ServiceErrorResult {
  ok: false;
  status: number;
  error: string;
}

interface ServiceSuccessResult<T> {
  ok: true;
  data: T;
}

type ServiceResult<T> = ServiceSuccessResult<T> | ServiceErrorResult;

function createError(status: number, error: string): ServiceErrorResult {
  return { ok: false, status, error };
}

type ProjectContextResourceRecord = Prisma.ResourceGetPayload<{
  include: {
    attachments: {
      include: {
        uploadedBy: {
          select: {
            id: true;
            name: true;
            email: true;
            username: true;
            usernameDiscriminator: true;
            avatarSeed: true;
          };
        };
      };
    };
    createdByUser: {
      select: {
        id: true;
        name: true;
        email: true;
        username: true;
        usernameDiscriminator: true;
        avatarSeed: true;
      };
    };
    createdByCredential: {
      select: {
        id: true;
        label: true;
        projectId: true;
        revokedAt: true;
        expiresAt: true;
      };
    };
    lastEditedByUser: {
      select: {
        id: true;
        name: true;
        email: true;
        username: true;
        usernameDiscriminator: true;
        avatarSeed: true;
      };
    };
    lastEditedByCredential: {
      select: {
        id: true;
        label: true;
        projectId: true;
        revokedAt: true;
        expiresAt: true;
      };
    };
  };
}>;

type ProjectSummaryRecord = Prisma.ProjectGetPayload<{
  select: {
    id: true;
    name: true;
    description: true;
    icon: true;
    ownerId: true;
    updatedAt: true;
    memberships: {
      select: {
        role: true;
        capabilities: true;
      };
    };
  };
}>;

interface ProjectSummaryStats {
  trackedTasks: number;
  openTasks: number;
  completedTasks: number;
  contextCards: number;
  meetingNotes: number;
  attachmentCount: number;
  isCalendarConnected: boolean;
}

type ProjectSummaryWithStatsRecord = ProjectSummaryRecord & {
  stats: ProjectSummaryStats;
};

interface ProjectWithCountsRecord {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  ownerId: string;
  updatedAt: Date;
  memberships: Array<{
    role: ProjectMembershipRole;
  }>;
  _count: {
    tasks: number;
    resources: number;
  };
  taskCompletion?: { total: number; completed: number };
}

export interface ProjectCollaboratorIdentitySummary extends TaskPersonSummary {
  projectRole: ProjectMembershipRole;
}

interface ProjectUpsertInput {
  actorUserId: string;
  name: string;
  description: string | null;
  icon?: unknown;
}

interface ProjectUpdateInput extends ProjectUpsertInput {
  projectId: string;
}

function normalizeActorUserId(actorUserId: string | null | undefined): string {
  if (typeof actorUserId !== "string") {
    return "";
  }

  return actorUserId.trim();
}

function normalizeProjectName(name: string | null | undefined): string {
  if (typeof name !== "string") {
    return "";
  }

  return name.trim();
}

function normalizeProjectDescription(
  description: string | null | undefined
): string | null {
  if (typeof description !== "string") {
    return null;
  }

  const normalizedDescription = description.trim();
  return normalizedDescription.length > 0 ? normalizedDescription : null;
}

async function normalizeProjectIcon(value: unknown): Promise<string | null | undefined> {
  if (value === undefined || value === null) return value;
  if (typeof value !== "string") throw new Error("invalid-project-icon");

  const icon = value.trim();
  if (!icon) return null;
  if (!(await loadEmojiCatalog()).entryByEmoji.has(icon)) {
    throw new Error("invalid-project-icon");
  }
  return icon;
}

function buildProjectCollaboratorIdentitySummary(input: {
  id: string;
  name: string | null;
  email: string | null;
  username: string | null;
  usernameDiscriminator: string | null;
  avatarSeed: string | null;
  projectRole: ProjectMembershipRole;
}): ProjectCollaboratorIdentitySummary {
  return {
    ...mapTaskPersonSummary(input)!,
    projectRole: input.projectRole,
  };
}

async function ensureSyntheticTestUserExists(actorUserId: string, db: DbClient = prisma) {
  const allowSyntheticUser =
    process.env.NODE_ENV === "test" || process.env.CI === "true";
  if (!allowSyntheticUser || actorUserId !== "test-user") {
    return;
  }

  await db.user.upsert({
    where: { id: actorUserId },
    update: {},
    create: { id: actorUserId },
  });
}

export async function listProjectsWithCounts(
  actorUserId: string,
  { includeTaskCompletion = false } = {}
): Promise<ProjectWithCountsRecord[]> {
  const normalizedActorUserId = normalizeActorUserId(actorUserId);
  if (!normalizedActorUserId) {
    return [];
  }

  return withActorRlsContext(normalizedActorUserId, async (db) => {
    const projects = await db.project.findMany({
      where: buildProjectPrincipalWhere(normalizedActorUserId),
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
            tasks: !includeTaskCompletion,
            resources: true,
          },
        },
      },
    });

    const collaboratorProjectIds = projects
      .filter((project) => project.ownerId !== normalizedActorUserId)
      .map((project) => project.id);

    const memberships =
      collaboratorProjectIds.length > 0
        ? await db.projectMembership.findMany({
            where: {
              userId: normalizedActorUserId,
              projectId: {
                in: collaboratorProjectIds,
              },
            },
            select: {
              projectId: true,
              role: true,
              capabilities: true,
            },
          })
        : [];

    const membershipByProjectId = new Map(
      memberships.map((membership) => [membership.projectId, membership])
    );
    const projectsWithAccess = projects.map((project) => {
      const membership = membershipByProjectId.get(project.id);
      const role = project.ownerId === normalizedActorUserId ? "owner" : membership?.role;
      const grants = role ? effectiveProjectCapabilities(role, membership?.capabilities) : [];
      return { project, membership, grants };
    });
    const readableProjectIds = projectsWithAccess
      .filter(({ grants }) => grants.includes("task:read"))
      .map(({ project }) => project.id);
    const taskCounts = includeTaskCompletion && readableProjectIds.length > 0
      ? await db.$queryRaw<Array<{ projectId: string; total: number; completed: number }>>`
          SELECT "projectId", COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE status = 'Done' OR "archivedAt" IS NOT NULL)::int AS completed
          FROM "Task"
          WHERE "projectId" IN (${Prisma.join(readableProjectIds)})
          GROUP BY "projectId"
        `
      : [];
    const taskCountsByProjectId = new Map(
      taskCounts.map(({ projectId, total, completed }) => [projectId, { total, completed }])
    );

    return projectsWithAccess.map(({ project, membership, grants }) => {
      const canReadTasks = grants.includes("task:read");
      const taskCompletion = includeTaskCompletion && canReadTasks
        ? taskCountsByProjectId.get(project.id) ?? { total: 0, completed: 0 }
        : undefined;

      return {
        ...project,
        memberships: membership ? [{ role: membership.role }] : [],
        _count: {
          tasks: taskCompletion?.total ?? (canReadTasks ? project._count.tasks : 0),
          resources: grants.includes("context:read") ? project._count.resources : 0,
        },
        ...(taskCompletion ? { taskCompletion } : {}),
      };
    });
  });
}

export type ProjectWithCounts = Awaited<
  ReturnType<typeof listProjectsWithCounts>
>[number];

export async function createProject(input: ProjectUpsertInput) {
  const actorUserId = normalizeActorUserId(input.actorUserId);
  const name = normalizeProjectName(input.name);
  const description = normalizeProjectDescription(input.description);
  if (!actorUserId) {
    throw new Error("unauthorized");
  }
  if (!name) {
    throw new Error("project-name-required");
  }
  const icon = await normalizeProjectIcon(input.icon);

  return withActorRlsContext(actorUserId, async (db) => {
    await ensureSyntheticTestUserExists(actorUserId, db);

    return db.project.create({
      data: {
        ownerId: actorUserId,
        name,
        description,
        ...(icon === undefined ? {} : { icon }),
        memberships: {
          create: {
            userId: actorUserId,
            role: "owner",
          },
        },
      },
    });
  });
}

export async function updateProject(input: ProjectUpdateInput) {
  const actorUserId = normalizeActorUserId(input.actorUserId);
  const name = normalizeProjectName(input.name);
  const description = normalizeProjectDescription(input.description);
  if (!actorUserId) {
    throw new Error("unauthorized");
  }
  if (!name) {
    throw new Error("project-name-required");
  }
  const icon = await normalizeProjectIcon(input.icon);

  return writeProjectUpdate(actorUserId, input.projectId, {
    name,
    description,
    ...(icon === undefined ? {} : { icon }),
  });
}

export async function updateProjectIcon(actorUserId: string, projectId: string, value: unknown) {
  const normalizedActorUserId = normalizeActorUserId(actorUserId);
  if (!normalizedActorUserId) throw new Error("unauthorized");

  const icon = await normalizeProjectIcon(value);
  if (icon === undefined) throw new Error("invalid-project-icon");

  return writeProjectUpdate(normalizedActorUserId, projectId, { icon });
}

async function writeProjectUpdate(
  actorUserId: string,
  projectId: string,
  data: Pick<Prisma.ProjectUpdateInput, "name" | "description" | "icon">
) {
  return withActorRlsContext(actorUserId, async (db) => {
    const access = await requireProjectRole({
      actorUserId,
      projectId,
      minimumRole: "owner",
      db,
    });
    if (!access.ok) {
      throw new Error(access.error);
    }

    return db.project.update({
      where: { id: projectId },
      data,
    });
  });
}

export async function deleteProject(input: {
  actorUserId: string;
  projectId: string;
}) {
  const actorUserId = normalizeActorUserId(input.actorUserId);
  if (!actorUserId) {
    throw new Error("unauthorized");
  }

  return withActorRlsContext(actorUserId, async (db) => {
    const access = await requireProjectRole({
      actorUserId,
      projectId: input.projectId,
      minimumRole: "owner",
      db,
    });
    if (!access.ok) {
      throw new Error(access.error);
    }

    return db.project.delete({
      where: { id: input.projectId },
    });
  });
}

export async function getProjectSummaryById(
  projectId: string,
  actorUserId: string,
  agentAccess?: AgentProjectAccessContext
): Promise<ProjectSummaryWithStatsRecord | null> {
  const normalizedActorUserId = normalizeActorUserId(actorUserId);
  if (!normalizedActorUserId) {
    return null;
  }

  const agentScopeAccess = requireAgentProjectScopes({
    agentAccess,
    projectId,
    requiredScopes: ["project:read"],
  });
  if (!agentScopeAccess.ok) {
    return null;
  }

  return withActorRlsContext(normalizedActorUserId, async (db) => {
    const access = await getProjectAccess({ actorUserId: normalizedActorUserId, projectId, db });
    if (!access.ok) return null;
    const canRead = (module: "task" | "context" | "meeting") => access.capabilities.includes(`${module}:read`) &&
      (!agentAccess || agentAccess.scopes.includes(`${module}:read`));
    const principalWhere = buildProjectPrincipalWhere(normalizedActorUserId);

    const [
      project,
      trackedTasks,
      openTasks,
      completedTasks,
      contextCards,
      meetingNotes,
      taskAttachmentCount,
      contextAttachmentCount,
    ] = await Promise.all([
      db.project.findFirst({
        where: {
          id: projectId,
          ...principalWhere,
        },
        select: {
          id: true,
          name: true,
          description: true,
          icon: true,
          ownerId: true,
          updatedAt: true,
          memberships: {
            where: { userId: normalizedActorUserId },
            select: {
              role: true,
              capabilities: true,
            },
            take: 1,
          },
        },
      }),
      canRead("task") ? db.task.count({
        where: {
          projectId,
          project: principalWhere,
        },
      }) : Promise.resolve(0),
      canRead("task") ? db.task.count({
        where: {
          projectId,
          project: principalWhere,
          archivedAt: null,
          status: {
            in: ["In Progress", "Blocked"],
          },
        },
      }) : Promise.resolve(0),
      canRead("task") ? db.task.count({
        where: {
          projectId,
          project: principalWhere,
          OR: [{ status: "Done" }, { archivedAt: { not: null } }],
        },
      }) : Promise.resolve(0),
      canRead("context") ? db.resource.count({
        where: {
          projectId,
          project: principalWhere,
          type: RESOURCE_TYPE_CONTEXT_CARD,
        },
      }) : Promise.resolve(0),
      canRead("meeting") ? db.projectMeetingNote.count({
        where: {
          projectId,
          project: principalWhere,
          ...(agentAccess
            ? { visibility: "team" }
            : {
                OR: [
                  { visibility: "team" },
                  { createdByUserId: normalizedActorUserId },
                ],
              }),
        },
      }) : Promise.resolve(0),
      canRead("task") ? db.taskAttachment.count({
        where: {
          task: {
            projectId,
            project: principalWhere,
          },
        },
      }) : Promise.resolve(0),
      canRead("context") ? db.resourceAttachment.count({
        where: {
          resource: {
            projectId,
            project: principalWhere,
            type: RESOURCE_TYPE_CONTEXT_CARD,
          },
        },
      }) : Promise.resolve(0),
    ]);

    if (!project) {
      return null;
    }

    const calendarConnection = await safeFindCalendarConnection(
      db,
      normalizedActorUserId
    );

    return {
      ...project,
      stats: {
        trackedTasks,
        openTasks,
        completedTasks,
        contextCards,
        meetingNotes,
        attachmentCount: taskAttachmentCount + contextAttachmentCount,
        isCalendarConnected: Boolean(calendarConnection),
      },
    };
  }) as Promise<ProjectSummaryWithStatsRecord | null>;
}

async function safeFindCalendarConnection(
  db: DbClient,
  actorUserId: string
): Promise<{ id: string } | null> {
  try {
    return await db.calendarConnection.findFirst({
      where: { userId: actorUserId, revokedAt: null },
      select: { id: true },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2021"
    ) {
      return null;
    }
    throw error;
  }
}

export async function listProjectCollaborators(
  projectId: string,
  actorUserId: string
): Promise<ProjectCollaboratorIdentitySummary[]> {
  const normalizedActorUserId = normalizeActorUserId(actorUserId);
  if (!normalizedActorUserId) {
    return [];
  }

  return withActorRlsContext(normalizedActorUserId, async (db) => {
    const project = await db.project.findFirst({
      where: {
        id: projectId,
        ...buildProjectPrincipalWhere(normalizedActorUserId),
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

    if (!project) {
      return [];
    }

    const collaboratorById = new Map<string, ProjectCollaboratorIdentitySummary>();
    const ownerSummary = buildProjectCollaboratorIdentitySummary({
      ...project.owner,
      projectRole: "owner",
    });
    collaboratorById.set(ownerSummary.id, ownerSummary);

    for (const membership of project.memberships) {
      if (collaboratorById.has(membership.user.id)) {
        continue;
      }

      collaboratorById.set(
        membership.user.id,
        buildProjectCollaboratorIdentitySummary({
          ...membership.user,
          projectRole: membership.role,
        })
      );
    }

    return Array.from(collaboratorById.values());
  });
}

export async function listProjectContextResources(
  projectId: string,
  actorUserId: string,
  agentAccess?: AgentProjectAccessContext
): Promise<ProjectContextResourceRecord[]> {
  const normalizedActorUserId = normalizeActorUserId(actorUserId);
  if (!normalizedActorUserId) {
    return [];
  }

  const agentScopeAccess = requireAgentProjectScopes({
    agentAccess,
    projectId,
    requiredScopes: ["context:read"],
  });
  if (!agentScopeAccess.ok) {
    return [];
  }

  return withActorRlsContext(normalizedActorUserId, async (db) => {
    const access = await requireProjectRole({ actorUserId, projectId, minimumRole: "viewer", capability: "context:read", db });
    if (!access.ok) return [];
    return db.resource.findMany({
      where: {
        projectId,
        project: buildProjectPrincipalWhere(normalizedActorUserId),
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
}

export async function getProjectDashboardById(projectId: string, actorUserId: string) {
  const normalizedActorUserId = normalizeActorUserId(actorUserId);
  if (!normalizedActorUserId) {
    return null;
  }

  return withActorRlsContext(normalizedActorUserId, async (db) => {
    const access = await getProjectAccess({ actorUserId, projectId, db });
    if (!access.ok || !access.capabilities.includes("task:read") || !access.capabilities.includes("context:read")) return null;
    if (access.capabilities.includes("task:write")) await archiveStaleDoneTasks(db, projectId, normalizedActorUserId);
    return loadLegacyTaskDashboard(db, projectId, normalizedActorUserId);
  });
}
