import { taskAttachmentActor } from "@/lib/task-attachment-actor";
import { Columns3 } from "lucide-react";

import { KanbanBoard, type KanbanTask } from "@/components/kanban-board";
import type { ProjectEpicOption } from "@/components/kanban-board-types";
import {
  PROJECT_SECTION_CARD_CLASS,
  PROJECT_SECTION_HEADER_CLASS,
} from "@/components/project-dashboard/project-section-chrome";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  listProjectKanbanTasks,
  type ProjectCollaboratorIdentitySummary,
} from "@/lib/services/project-service";
import { listProjectEpics } from "@/lib/services/project-epic-service";
import { loadProjectActorRegistryForActor } from "@/lib/services/project-actor-service";
import { mapTaskStoredActor } from "@/lib/services/project-task-response";
import { mapTaskEpicSummary } from "@/lib/epic";
import { mapTaskAuthorRecord } from "@/lib/task-author";
import { mergeRelatedTaskSummaries } from "@/lib/task-related";
import { ATTACHMENT_KIND_FILE } from "@/lib/task-attachment";
import { formatTaskDeadlineDate } from "@/lib/task-deadline";
import { formatTaskReference } from "@/lib/task-reference";
import { getTaskLabelsFromStorage } from "@/lib/task-label";
import { isTaskStatus } from "@/lib/task-status";

type ProjectKanbanTask = Awaited<
  ReturnType<typeof listProjectKanbanTasks>
>[number];
type TaskAttachment = ProjectKanbanTask["attachments"][number];
type TaskBlockedFollowUp = ProjectKanbanTask["blockedFollowUps"][number];

interface KanbanBoardSectionProps {
  projectId: string;
  actorUserId: string;
  canEdit: boolean;
  storageProvider: "local" | "r2";
  collaborators: ProjectCollaboratorIdentitySummary[];
  initialTaskId?: string | null;
  activityVersion: string;
}

export async function KanbanBoardSection({
  projectId,
  actorUserId,
  canEdit,
  storageProvider,
  collaborators,
  initialTaskId,
  activityVersion,
}: KanbanBoardSectionProps) {
  const [tasks, epics, actorRegistry] = await Promise.all([
    listProjectKanbanTasks(projectId, actorUserId),
    listProjectEpics(projectId, actorUserId, undefined, { includeArchived: true }),
    loadProjectActorRegistryForActor({ projectId, actorUserId }),
  ]);
  const projectActors = actorRegistry?.assignable ?? [];
  const kanbanTasks: KanbanTask[] = [];
  const archivedDoneTasks: KanbanTask[] = [];
  const epicOptions: ProjectEpicOption[] = [];
  const archivedEpicOptions: ProjectEpicOption[] = [];
  epics.forEach((epic) => {
    const option: ProjectEpicOption = {
      id: epic.id,
      name: epic.name,
      status: epic.status,
      progressPercent: epic.progressPercent,
      taskCount: epic.taskCount,
    };

    if (epic.archivedAt) {
      archivedEpicOptions.push({ ...option, archived: true });
      return;
    }

    epicOptions.push(option);
  });

  tasks.forEach((task: ProjectKanbanTask) => {
    if (!isTaskStatus(task.status)) {
      return;
    }

    const normalizedTask: KanbanTask = {
      id: task.id,
      reference: formatTaskReference(task.referenceNumber) ?? null,
      contentRevision: task.contentRevision,
      title: task.title,
      description: task.description,
      deadlineDate: formatTaskDeadlineDate(task.deadlineAt),
      commentCount: task._count.comments,
      labels: getTaskLabelsFromStorage(task.labelsJson, task.label),
      blockedFollowUps: task.blockedFollowUps.map(
        (entry: TaskBlockedFollowUp) => ({
          id: entry.id,
          content: entry.content,
          createdAt: entry.createdAt.toISOString(),
        })
      ),
      epic: mapTaskEpicSummary(task.epic),
      assignee: mapTaskStoredActor({
        kind: task.assigneeKind,
        userId: task.assigneeUserId,
        credentialId: task.assigneeCredentialId,
        displayNameSnapshot: task.assigneeDisplayNameSnapshot,
        user: task.assigneeUser,
        registry: actorRegistry,
      }),
      createdBy: mapTaskAuthorRecord({
        author: task.createdByUser,
        agentCredentialId: task.createdByCredentialId,
        agentCredentialLabel: task.createdByCredentialLabel,
      }),
      updatedBy: mapTaskAuthorRecord({
        author: task.updatedByUser,
        agentCredentialId: task.updatedByCredentialId,
        agentCredentialLabel: task.updatedByCredentialLabel,
      }),
      createdAt: task.createdAt.toISOString(),
      updatedAt: task.updatedAt.toISOString(),
      archivedAt: task.archivedAt ? task.archivedAt.toISOString() : null,
      relatedTasks: mergeRelatedTaskSummaries(task),
      status: task.status,
      position: task.position,
      attachments: task.attachments.map((attachment: TaskAttachment) => ({
        uploadedBy: taskAttachmentActor(attachment),
        id: attachment.id,
        commentId: attachment.commentId,
        kind: attachment.kind,
        name: attachment.name,
        url: attachment.url,
        mimeType: attachment.mimeType,
        sizeBytes: attachment.sizeBytes,
        downloadUrl:
          attachment.kind === ATTACHMENT_KIND_FILE
            ? `/api/projects/${projectId}/tasks/${task.id}/attachments/${attachment.id}/download`
            : null,
      })),
    };

    if (task.status === "Done" && task.archivedAt) {
      archivedDoneTasks.push(normalizedTask);
      return;
    }

    kanbanTasks.push(normalizedTask);
  });

  return (
    <KanbanBoard
      canEdit={canEdit}
      projectId={projectId}
      storageProvider={storageProvider}
      initialTasks={kanbanTasks}
      initialActivityVersion={activityVersion}
      archivedDoneTasks={archivedDoneTasks}
      epics={epicOptions}
      archivedEpics={archivedEpicOptions}
      collaborators={collaborators}
      projectActors={projectActors}
      actorUserId={actorUserId}
      initialTaskId={initialTaskId}
    />
  );
}

export function KanbanBoardSkeleton() {
  return (
    <Card className={PROJECT_SECTION_CARD_CLASS}>
      <CardHeader className={PROJECT_SECTION_HEADER_CLASS}>
        <CardTitle className="flex items-center gap-2 text-base">
          <Columns3 className="h-4 w-4" />
          Kanban board
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 py-5 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton
            key={index}
            className="h-40 rounded-xl border border-dashed border-muted-foreground/30 bg-muted/40"
          />
        ))}
      </CardContent>
    </Card>
  );
}
