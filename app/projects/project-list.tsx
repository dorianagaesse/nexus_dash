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

export function ProjectListSkeleton() {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">Loading projects</span>
      <div aria-hidden="true" className="space-y-3 motion-safe:animate-pulse">
        <div className="h-11 max-w-sm rounded-md border border-input bg-muted/50" />
        <div className="divide-y divide-border/60 rounded-lg border border-border/60 bg-card">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="flex min-h-[4.75rem] items-center gap-4 px-3">
              <div className="size-8 shrink-0 rounded-md bg-muted" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-2/5 rounded bg-muted" />
                <div className="h-3 w-3/5 rounded bg-muted" />
              </div>
              <div className="hidden h-4 w-24 rounded bg-muted sm:block" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
