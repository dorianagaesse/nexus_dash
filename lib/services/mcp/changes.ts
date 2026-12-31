import { Prisma } from "@prisma/client";
import { getTaskLabelsFromStorage } from "@/lib/task-label";

import { parseCreateTaskJsonInput } from "@/lib/task-contracts";
import { type Proposal, type Direct, allowed, direct, writes } from "@/lib/mcp/catalog";
import type { ConnectorConfig } from "@/lib/mcp/config";
import { withActorRlsContext, withHumanUnitOfWork } from "@/lib/services/rls-context";
import {
  loadProjectActorRegistry,
  resolveAssignableProjectActorFromRegistry,
} from "@/lib/services/project-actor-service";
import {
  createTaskForProject,
  updateTaskForProject,
  moveTaskStatusForProject,
} from "@/lib/services/project-task-service";
import { createTaskCommentForProject } from "@/lib/services/project-task-comment-service";
import { recordProjectActivityEvent } from "@/lib/services/project-activity-service";
import { digest, ensure, principal, type Principal } from "./access";
import { numberOf } from "./read";

type Tx = Prisma.TransactionClient;

function storedCall(value: Prisma.JsonValue): Proposal {
  const payload = value as Proposal;
  ensure(payload && Object.hasOwn(writes, payload.name));
  return { name: payload.name, args: writes[payload.name].parse(payload.args) } as Proposal;
}

async function prepare(db: Tx, p: Principal, call: Proposal | Direct, lock = false) {
  ensure(allowed(call.name, p.scopes));
  const { projectId } = p;
  const project = await db.project.findUniqueOrThrow({
    where: { id: projectId },
    select: { name: true },
  });
  const a = call.args;
  const number = "reference" in a ? numberOf(a.reference) : null;
  if (lock && number !== null) {
    await db.$queryRaw`SELECT id FROM "Task" WHERE "projectId"=${projectId} AND "referenceNumber"=${number} FOR UPDATE`;
  }
  const task =
    number === null
      ? null
      : await db.task.findFirst({
          where: { projectId, referenceNumber: number, archivedAt: null },
          select: {
            id: true,
            title: true,
            status: true,
            contentRevision: true,
            updatedAt: true,
            description: true,
            deadlineAt: true,
            assigneeDisplayNameSnapshot: true,
            label: true,
            labelsJson: true,
            epicId: p.scopes.includes("epic:read"),
          },
        });
  ensure(number === null || task, "not_found");
  if (call.name === "propose_edit") {
    ensure(task?.contentRevision === call.args.revision, "stale_revision");
    ensure(Object.keys(a).length > 3, "empty_edit");
  }
  if (call.name === "move_task") {
    ensure(
      task?.status === call.args.expectedStatus &&
        task.updatedAt.toISOString() === call.args.expectedUpdated,
      "stale_task"
    );
  }
  if (call.name === "propose_move" || call.name === "move_task") {
    ensure(call.args.status !== task?.status, "same_lane");
    ensure(
      (call.args.status === "Blocked") === !!call.args.blockedNote,
      "blocked_note_required_only_for_blocked"
    );
  }
  let epic, assignee;
  if ("epicId" in a) {
    ensure(p.scopes.includes("epic:read"));
    if (a.epicId) {
      epic = await db.epic.findFirst({
        where: { id: a.epicId, projectId, archivedAt: null },
        select: { name: true },
      });
      ensure(epic, "epic_unavailable");
    }
  }
  if ("assignee" in a && a.assignee) {
    const registry = await loadProjectActorRegistry({ db, projectId });
    const result = resolveAssignableProjectActorFromRegistry({
      registry,
      reference: a.assignee,
      assigneeInvalidError: "invalid_assignee",
    });
    ensure(result.ok, "invalid_assignee");
    assignee = result.actor.displayNameSnapshot;
  }
  const add =
    call.name === "propose_create"
      ? call.args.related
      : call.name === "propose_edit"
        ? call.args.addRelated
        : undefined;
  const remove = call.name === "propose_edit" ? call.args.removeRelated : undefined;
  const refs = [...(add ?? []), ...(remove ?? [])].map(numberOf);
  const related = refs.length
    ? await db.task.findMany({
        where: { projectId, referenceNumber: { in: refs }, archivedAt: null },
        orderBy: { referenceNumber: "asc" },
        select: { id: true, title: true, referenceNumber: true },
      })
    : [];
  ensure(
    related.length === refs.length && !related.some((r) => r.id === task?.id),
    "invalid_relations"
  );
  const ids = (list?: string[]) =>
    list?.map((ref) => related.find((r) => r.referenceNumber === numberOf(ref))!.id);
  const before = task
    ? {
        title: task.title,
        status: task.status,
        revision: task.contentRevision,
        updatedAt: task.updatedAt,
        ...("description" in a ? { description: task.description } : {}),
        ...("assignee" in a ? { assignee: task.assigneeDisplayNameSnapshot } : {}),
        ...("deadlineDate" in a ? { deadline: task.deadlineAt } : {}),
        ...("epicId" in a ? { epicId: task.epicId } : {}),
        ...("labels" in a ? { labels: getTaskLabelsFromStorage(task.labelsJson, task.label) } : {}),
      }
    : null;
  const preview = {
    project: project.name,
    taskId: task?.id,
    action: call.name,
    before,
    requested: a,
    epic,
    assignee,
    related,
  };
  return {
    preview,
    taskId: task?.id,
    add: ids(add),
    remove: ids(remove),
    fingerprint: digest(JSON.stringify([p.id, p.userId, projectId, p.clientId, preview])),
  };
}

export async function propose(p: Principal, call: Proposal, config: ConnectorConfig) {
  ensure(config.writes && allowed(call.name, p.scopes));
  // Normalize field order before hashing, including direct service callers.
  call = storedCall(call as Prisma.JsonValue);
  return withActorRlsContext(p.userId, async (db) => {
    const { requestKey } = call.args;
    const where = { grantId_requestKey: { grantId: p.id, requestKey } };
    await db.mcpIntent.updateMany({
      where: {
        grantId: p.id,
        expiresAt: { lte: new Date() },
        outcome: { equals: Prisma.DbNull },
        payload: { not: Prisma.DbNull },
      },
      data: { payload: Prisma.DbNull, outcome: { status: "expired" } },
    });
    const existing = await db.mcpIntent.findUnique({ where });
    if (existing?.outcome) {
      ensure(existing.payloadHash === digest(JSON.stringify(call)), "request_key_in_use");
      return existing.outcome;
    }
    const { fingerprint } = await prepare(db, p, call);
    const intent = await db.mcpIntent.upsert({
      where,
      update: {},
      create: {
        grantId: p.id,
        projectId: p.projectId,
        userId: p.userId,
        requestKey,
        payloadHash: digest(JSON.stringify(call)),
        payload: call as Prisma.InputJsonValue,
        fingerprint,
        expiresAt: new Date(Date.now() + 600000),
      },
    });
    ensure(fingerprint === intent.fingerprint, "request_key_in_use");
    ensure(intent.expiresAt > new Date(), "expired_use_new_request_key");
    return {
      status: "pending",
      requestKey,
      expires: intent.expiresAt,
      review: config.origin + "/connect/review/" + intent.id,
    };
  });
}

async function apply(
  db: Tx,
  p: Principal,
  call: Proposal | Direct,
  prep: Awaited<ReturnType<typeof prepare>>
) {
  const { userId: actorUserId, projectId } = p;
  const taskId = prep.taskId!;
  const common = { actorUserId, projectId };
  if (call.name === "propose_comment") {
    const result = await createTaskCommentForProject({
      ...common,
      taskId,
      content: call.args.content,
    });
    ensure(result.ok, "comment_failed");
    const { comment } = result.data;
    await recordProjectActivityEvent({
      db,
      ...common,
      domain: "task-comment",
      action: "created",
      entityId: comment.id,
      payload: { taskId, comment },
    });
    return { reference: call.args.reference, commentId: comment.id };
  }
  if (call.name === "propose_move" || call.name === "move_task") {
    const { status, blockedNote } = call.args;
    const result = await moveTaskStatusForProject(projectId, taskId, { status }, actorUserId);
    ensure(result.ok, "move_failed");
    let finalTask = result.data.task;
    if (blockedNote) {
      const updated = await updateTaskForProject(
        projectId,
        taskId,
        { blockedFollowUpEntry: blockedNote },
        actorUserId
      );
      ensure(updated.ok, "note_failed");
      finalTask = updated.data.task;
    }
    await recordProjectActivityEvent({
      db,
      ...common,
      domain: "task",
      action: "moved",
      entityId: taskId,
      payload: { task: finalTask },
    });
    return { reference: call.args.reference, lane: status };
  }
  if (call.name === "propose_create" || call.name === "create_task") {
    const parsed = parseCreateTaskJsonInput({ ...call.args, relatedTaskIds: prep.add ?? [] });
    ensure(parsed.ok, "invalid_task");
    const result = await createTaskForProject({ ...common, ...parsed.data });
    ensure(result.ok, "creation_failed");
    return { reference: result.data.task.reference, revision: result.data.task.contentRevision };
  }
  const { reference, revision, title, description, labels, deadlineDate, assignee, epicId } =
    call.args;
  const changes = JSON.parse(
    JSON.stringify({
      title,
      description,
      labels,
      deadlineDate,
      assignee,
      epicId,
      addRelatedTaskIds: prep.add,
      removeRelatedTaskIds: prep.remove,
    })
  );
  const updated = await updateTaskForProject(
    projectId,
    taskId,
    changes,
    actorUserId,
    undefined,
    revision
  );
  ensure(updated.ok, "edit_failed");
  return { reference, revision: updated.data.task.contentRevision };
}

// Only a separately consented ChatGPT grant can commit these two operations.
// There is no tool for turning a pending proposal into a direct operation.
export async function execute(
  caller: Principal & { accessHash: string },
  input: Direct,
  c: ConnectorConfig
) {
  ensure(Object.hasOwn(direct, input.name) && allowed(input.name, caller.scopes));
  const call = { name: input.name, args: direct[input.name].parse(input.args) } as Direct;
  const { requestKey } = call.args;
  const payloadHash = digest(JSON.stringify(call));
  return withHumanUnitOfWork(caller.userId, async (db) => {
    await db.$queryRaw`SELECT id FROM "McpGrant" WHERE id=${caller.id} FOR UPDATE`;
    const p = await principal(db, c, { accessHash: caller.accessHash });
    ensure(
      p.id === caller.id &&
        p.userId === caller.userId &&
        p.projectId === caller.projectId &&
        allowed(call.name, p.scopes)
    );
    const existing = await db.mcpIntent.findUnique({
      where: { grantId_requestKey: { grantId: p.id, requestKey } },
    });
    if (existing) {
      ensure(existing.payloadHash === payloadHash && existing.outcome, "request_key_in_use");
      return existing.outcome;
    }
    const prep = await prepare(db, p, call, true);
    const change = await apply(db, p, call, prep);
    const outcome = { status: "applied", action: call.name, ...change };
    await db.mcpIntent.create({
      data: {
        grantId: p.id,
        projectId: p.projectId,
        userId: p.userId,
        requestKey,
        payloadHash,
        fingerprint: prep.fingerprint,
        outcome,
        expiresAt: new Date(),
      },
    });
    return outcome;
  });
}

// Review is accessible only through a human ND session. No MCP call can approve.
export async function review(
  userId: string,
  id: string,
  c: ConnectorConfig,
  decision?: "apply" | "cancel"
) {
  ensure(c.writes);
  let audit: Record<string, string> | undefined;
  const result = await withHumanUnitOfWork(userId, async (db) => {
    const initial = await db.mcpIntent.findFirst({
      where: { id, userId },
      select: { grantId: true },
    });
    ensure(initial, "unavailable");
    await db.$queryRaw`SELECT id FROM "McpGrant" WHERE id=${initial.grantId} FOR UPDATE`;
    const intent = await db.mcpIntent.findUniqueOrThrow({ where: { id } });
    ensure(
      intent.userId === userId &&
        intent.grantId === initial.grantId &&
        !intent.outcome &&
        intent.expiresAt > new Date(),
      "unavailable"
    );
    const p = await principal(db, c, { id: intent.grantId, userId });
    ensure(p.projectId === intent.projectId && p.scopes.includes("task:write"));
    const call = storedCall(intent.payload);
    if (decision)
      audit = {
        actor: userId,
        client: p.clientId,
        grant: p.id,
        project: p.projectId,
        tool: call.name,
        id,
      };
    if (decision === "cancel") {
      await db.mcpIntent.update({
        where: { id },
        data: { outcome: { status: "cancelled" }, payload: Prisma.DbNull },
      });
      return { status: "cancelled" } as const;
    }
    const prep = await prepare(db, p, call, !!decision);
    ensure(prep.fingerprint === intent.fingerprint, "stale");
    if (!decision) {
      const account = await db.user.findUniqueOrThrow({
        where: { id: userId },
        select: { name: true, email: true },
      });
      return {
        status: "pending",
        client: p.clientId,
        actor: account.name || account.email || userId,
        preview: { ...prep.preview, action: call.name },
      } as const;
    }
    ensure(intent.expiresAt > new Date(), "expired");
    const change = await apply(db, p, call, prep);
    const outcome = { status: "applied", action: call.name, ...change } as const;
    await db.mcpIntent.update({ where: { id }, data: { outcome, payload: Prisma.DbNull } });
    return outcome;
  });
  // Log an effect only after its transaction has committed.
  if (audit) console.info("connector.approval", { ...audit, result: result.status });
  return result;
}
