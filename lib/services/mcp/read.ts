import type { Prisma } from "@prisma/client";
import { getTaskLabelsFromStorage } from "@/lib/task-label";
import { formatTaskReference } from "@/lib/task-reference";
import { richTextToPlainText } from "@/lib/rich-text";
import { taskReference, taskSummary } from "@/packages/nd-cli/src/operations.mjs";
import { loadProjectActorRegistry } from "@/lib/services/project-actor-service";
import { withActorRlsContext } from "@/lib/services/rls-context";
import { allowed, type Read } from "@/lib/mcp/catalog";
import { ensure, type Principal } from "./access";

const plain = (html: string | null, length = 1500) => {
  const text = richTextToPlainText(html ?? "");
  return text.length > length ? text.slice(0, length) + "… [truncated]" : text;
};
export function numberOf(ref: string) {
  const n = Number(taskReference(ref)?.slice(3));
  ensure(Number.isInteger(n) && n > 0 && n <= 2147483647, "invalid_reference");
  return n;
}
export function lookup(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}
export async function read(p: Principal, call: Read, origin: string) {
  ensure(allowed(call.name, p.scopes));
  const { projectId, userId } = p;
  const has = (scope: string) => p.scopes.includes(scope);
  const offset = "offset" in call.args ? (call.args.offset ?? 0) : 0;
  const limit = "limit" in call.args ? (call.args.limit ?? 10) : 10;
  const bounds = { skip: offset, take: limit + 1 };
  const page = <T>(rows: T[]) => ({
    items: rows.slice(0, limit),
    nextOffset: rows.length > limit ? offset + limit : null,
  });
  return withActorRlsContext(userId, async (db) => {
    switch (call.name) {
      case "project_summary": {
        const project = await db.project.findUniqueOrThrow({
          where: { id: projectId },
          select: { id: true, name: true },
        });
        const lanes = has("task:read")
          ? await db.task.groupBy({
              by: ["status"],
              where: { projectId, archivedAt: null },
              _count: true,
            })
          : undefined;
        const epics = has("epic:read")
          ? await db.epic.count({ where: { projectId, archivedAt: null } })
          : undefined;
        return { project, lanes, epics, url: origin + "/projects/" + projectId };
      }
      case "search_tasks": {
        const a = call.args;
        const include = a.include ?? [];
        ensure(!(a.epicId || include.includes("epic")) || has("epic:read"));
        const where: Prisma.TaskWhereInput = {
          projectId,
          archivedAt: a.archived ? { not: null } : null,
          status: a.status,
          epicId: a.epicId,
          ...(a.assignee?.kind === "agent"
            ? { assigneeCredentialId: a.assignee.id }
            : { assigneeUserId: a.assignee?.id }),
          ...(a.dueBefore ? { deadlineAt: { lt: new Date(a.dueBefore) } } : {}),
          ...(a.query
            ? taskReference(a.query)
              ? { referenceNumber: numberOf(a.query) }
              : { title: { contains: lookup(a.query), mode: "insensitive" } }
            : {}),
          ...(a.label
            ? {
                OR: [
                  { label: { equals: lookup(a.label), mode: "insensitive" } },
                  {
                    labelsJson: { contains: lookup(JSON.stringify(a.label)), mode: "insensitive" },
                  },
                ],
              }
            : {}),
        };
        const rows = await db.task.findMany({
          where,
          ...bounds,
          orderBy: { referenceNumber: "desc" },
          select: {
            id: true,
            referenceNumber: true,
            status: true,
            title: true,
            deadlineAt: include.includes("deadline"),
            labelsJson: include.includes("labels"),
            label: include.includes("labels"),
            assigneeDisplayNameSnapshot: include.includes("assignee"),
            updatedAt: include.includes("updated"),
            epicId: include.includes("epic"),
          },
        });
        return page(
          rows.map((t) => ({
            ...taskSummary({ ...t, reference: formatTaskReference(t.referenceNumber) }),
            deadline: t.deadlineAt,
            labels: include.includes("labels")
              ? getTaskLabelsFromStorage(t.labelsJson, t.label)
              : undefined,
            assignee: t.assigneeDisplayNameSnapshot,
            updated: t.updatedAt,
            epicId: t.epicId,
          }))
        );
      }
      case "get_task":
      case "task_comments": {
        const task = await db.task.findFirst({
          where: { projectId, referenceNumber: numberOf(call.args.reference) },
          select: {
            id: true,
            title: true,
            description: true,
            contentRevision: true,
            status: true,
            archivedAt: true,
            updatedAt: true,
            deadlineAt: true,
            label: true,
            labelsJson: true,
            assigneeDisplayNameSnapshot: true,
            epicId: has("epic:read"),
          },
        });
        ensure(task, "not_found");
        if (call.name === "task_comments") {
          const comments = await db.taskComment.findMany({
            where: { taskId: task.id },
            ...bounds,
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: {
              createdAt: true,
              content: true,
              authorAgentCredentialLabel: true,
              author: { select: { name: true } },
            },
          });
          return page(
            comments.map((c) => ({
              at: c.createdAt,
              author: c.authorAgentCredentialLabel ?? c.author.name,
              text: plain(c.content, 800),
            }))
          );
        }
        const relations = await db.taskRelation.findMany({
          where: { projectId, OR: [{ leftTaskId: task.id }, { rightTaskId: task.id }] },
          take: 51,
          select: {
            leftTask: { select: { referenceNumber: true } },
            rightTask: { select: { referenceNumber: true } },
          },
          orderBy: [{ leftTaskId: "asc" }, { rightTaskId: "asc" }],
        });
        return {
          reference: call.args.reference,
          title: task.title,
          status: task.status,
          description: plain(task.description, 5000),
          revision: task.contentRevision,
          updated: task.updatedAt,
          archived: !!task.archivedAt,
          deadline: task.deadlineAt,
          assignee: task.assigneeDisplayNameSnapshot,
          epicId: task.epicId,
          labels: getTaskLabelsFromStorage(task.labelsJson, task.label),
          related: relations
            .slice(0, 50)
            .map((r) =>
              formatTaskReference(
                r.leftTask.referenceNumber === numberOf(call.args.reference)
                  ? r.rightTask.referenceNumber
                  : r.leftTask.referenceNumber
              )
            ),
          relationsTruncated: relations.length > 50,
          url: origin + "/projects/" + projectId + "?taskId=" + task.id + "#kanban",
        };
      }
      case "find_actor": {
        const registry = await loadProjectActorRegistry({ db, projectId });
        const q = call.args.query.toLowerCase();
        const matches =
          registry?.assignable.filter((a) =>
            q === "me"
              ? a.kind === "human" && a.id === userId
              : a.displayName.toLowerCase().includes(q) || a.usernameTag?.toLowerCase() === q
          ) ?? [];
        return {
          ambiguous: matches.length > 1,
          items: matches
            .slice(0, 10)
            .map(({ kind, id, displayName }) => ({ kind, id, displayName })),
          truncated: matches.length > 10,
        };
      }
      case "epics": {
        const a = call.args;
        const rows = await db.epic.findMany({
          where: {
            projectId,
            id: a.id,
            archivedAt: a.archived ? { not: null } : null,
            name: a.query ? { contains: lookup(a.query), mode: "insensitive" } : undefined,
          },
          select: { id: true, name: true, description: !!a.id },
          ...bounds,
          orderBy: { id: "asc" },
        });
        const counts = has("task:read")
          ? await db.task.groupBy({
              by: ["epicId", "status"],
              where: { projectId, epicId: { in: rows.map((r) => r.id) }, archivedAt: null },
              _count: true,
            })
          : undefined;
        return page(
          rows.map((r) => ({
            id: r.id,
            name: r.name,
            description: a.id ? plain(r.description) : undefined,
            lanes: counts?.filter((t) => t.epicId === r.id),
          }))
        );
      }
      case "context_cards": {
        const a = call.args;
        const rows = await db.resource.findMany({
          where: {
            projectId,
            id: a.id,
            name: a.query ? { contains: lookup(a.query), mode: "insensitive" } : undefined,
          },
          ...bounds,
          orderBy: { id: "asc" },
          select: { id: true, name: true, content: !!a.id },
        });
        return page(
          rows.map((r) => ({
            id: r.id,
            name: r.name,
            text: a.id ? plain(r.content, 4000) : undefined,
          }))
        );
      }
      case "roadmap": {
        const options = {
          ...bounds,
          orderBy: [{ position: "asc" as const }, { id: "asc" as const }],
          select: { id: true, title: true, status: true, targetDate: true },
        };
        if (call.args.phaseId)
          return page(
            await db.roadmapEvent.findMany({
              ...options,
              where: { projectId, phaseId: call.args.phaseId },
            })
          );
        return page(await db.roadmapPhase.findMany({ ...options, where: { projectId } }));
      }
      case "team_actions": {
        const rows = await db.projectMeetingNoteAction.findMany({
          where: { completedAt: null, meetingNote: { projectId, visibility: "team" } },
          ...bounds,
          orderBy: { id: "asc" },
          select: {
            content: true,
            assigneeDisplayNameSnapshot: true,
            meetingNote: { select: { title: true, id: true } },
          },
        });
        return page(
          rows.map((a) => ({
            meeting: a.meetingNote,
            text: plain(a.content, 500),
            assignee: a.assigneeDisplayNameSnapshot,
          }))
        );
      }
      case "change_status": {
        const intent = await db.mcpIntent.findUnique({
          where: { grantId_requestKey: { grantId: p.id, requestKey: call.args.requestKey } },
        });
        ensure(intent, "not_found");
        return intent.outcome ?? { status: intent.expiresAt <= new Date() ? "expired" : "pending" };
      }
    }
  });
}
