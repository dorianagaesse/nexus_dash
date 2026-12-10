import { FolderKanban } from "lucide-react";

import { getSessionUserIdFromServer } from "@/lib/auth/session-user";
import { listProjectsWithCounts } from "@/lib/services/project-service";

import { deleteProjectAction, updateProjectAction, updateProjectIconAction } from "./actions";
import { ProjectListClient } from "./project-list-client";

const updatedAtFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export async function ProjectList() {
  const actorUserId = await getSessionUserIdFromServer();
  const projects = actorUserId
    ? await listProjectsWithCounts(actorUserId, { includeTaskCompletion: true })
    : [];

  if (projects.length === 0) {
    return (
      <div className="rounded-lg border border-border/60 bg-card p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <FolderKanban className="size-4" aria-hidden="true" />
          No projects yet
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Create one to start managing tasks and resources.
        </p>
      </div>
    );
  }

  return (
    <ProjectListClient
      projects={projects.map((project) => ({
        id: project.id,
        name: project.name,
        description: project.description,
        icon: project.icon,
        role: project.ownerId === actorUserId ? "owner" : project.memberships[0]?.role ?? "viewer",
        updatedAt: project.updatedAt.toISOString(),
        updatedAtLabel: updatedAtFormat.format(project.updatedAt),
        resourceCount: project._count.resources,
        taskCompletion: project.taskCompletion ?? null,
      }))}
      onUpdateProject={updateProjectAction}
      onUpdateIcon={updateProjectIconAction}
      onDeleteProject={deleteProjectAction}
    />
  );
}
