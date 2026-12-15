import { NextRequest, NextResponse } from "next/server";

import {
  getAgentProjectAccessContext,
  requireApiPrincipal,
} from "@/lib/auth/api-guard";
import { logServerWarning } from "@/lib/observability/logger";
import { startServerTiming } from "@/lib/observability/server-timing";
import { recordProjectActivityEventVersion } from "@/lib/project-activity-event-response";
import { withProjectActivityVersionHeader } from "@/lib/project-activity-version";
import {
  createTaskCommentForProject,
  listTaskCommentsForProject,
} from "@/lib/services/project-task-comment-service";

interface TaskCommentCreateRequestBody {
  content?: unknown;
  attachmentIds?: unknown;
  mentionSelections?: unknown;
  agentMentionSelections?: unknown;
}

function parseAttachmentIds(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .slice(0, 11)
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function parseMentionSelections(
  value: unknown
): Array<{ userId: string; username: string; discriminator: string | null }> {
  if (!Array.isArray(value)) {
    return [];
  }

  const selections: Array<{
    userId: string;
    username: string;
    discriminator: string | null;
  }> = [];

  for (const entry of value.slice(0, 50)) {
    if (!entry || typeof entry !== "object") {
      continue;
    }

    const candidate = entry as Record<string, unknown>;
    const userId =
      typeof candidate.userId === "string" ? candidate.userId.trim() : "";
    const username =
      typeof candidate.username === "string" ? candidate.username.trim() : "";
    const discriminator =
      typeof candidate.discriminator === "string"
        ? candidate.discriminator.trim()
        : null;

    if (!userId || !username) {
      continue;
    }

    selections.push({
      userId,
      username,
      discriminator: discriminator || null,
    });
  }

  return selections;
}

function parseAgentMentionSelections(
  value: unknown
): Array<{ credentialId: string }> {
  if (!Array.isArray(value)) {
    return [];
  }

  const selections: Array<{ credentialId: string }> = [];

  for (const entry of value.slice(0, 50)) {
    if (!entry || typeof entry !== "object") {
      continue;
    }

    const candidate = entry as Record<string, unknown>;
    const credentialId =
      typeof candidate.credentialId === "string"
        ? candidate.credentialId.trim()
        : "";

    if (!credentialId) {
      continue;
    }

    selections.push({ credentialId });
  }

  return selections;
}

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ projectId: string; taskId: string }> }
) {
  const timing = startServerTiming("task.comments.list");
  const params = await props.params;
  if (!params.projectId || !params.taskId) {
    return NextResponse.json({ error: "Missing route parameters" }, { status: 400 });
  }

  const principalResult = await requireApiPrincipal(request);
  if (!principalResult.ok) {
    return principalResult.response;
  }

  const result = await listTaskCommentsForProject({
    actorUserId: principalResult.principal.actorUserId,
    projectId: params.projectId,
    taskId: params.taskId,
    agentAccess: getAgentProjectAccessContext(principalResult.principal),
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: timing.headers() }
    );
  }

  return NextResponse.json(
    {
      comments: result.data.comments.map((comment) => ({
        id: comment.id,
        content: comment.content,
        createdAt: comment.createdAt,
        ...(comment.updatedAt ? { updatedAt: comment.updatedAt } : {}),
        author: comment.author,
        ...(comment.attachments.length > 0
          ? { attachments: comment.attachments }
          : {}),
        ...(comment.agentMentions.length > 0
          ? { agentMentions: comment.agentMentions }
          : {}),
      })),
    },
    { headers: timing.headers() }
  );
}

export async function POST(
  request: NextRequest,
  props: { params: Promise<{ projectId: string; taskId: string }> }
) {
  const timing = startServerTiming("task.comment.create");
  const params = await props.params;
  if (!params.projectId || !params.taskId) {
    return NextResponse.json({ error: "Missing route parameters" }, { status: 400 });
  }

  const principalResult = await requireApiPrincipal(request);
  if (!principalResult.ok) {
    return principalResult.response;
  }

  let payload: TaskCommentCreateRequestBody;
  try {
    payload = (await request.json()) as TaskCommentCreateRequestBody;
  } catch (error) {
    logServerWarning(
      "POST /api/projects/:projectId/tasks/:taskId/comments.invalidJson",
      "Invalid JSON payload",
      { error }
    );
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const result = await createTaskCommentForProject({
    actorUserId: principalResult.principal.actorUserId,
    projectId: params.projectId,
    taskId: params.taskId,
    content: typeof payload.content === "string" ? payload.content : "",
    attachmentIds: parseAttachmentIds(payload.attachmentIds),
    mentionSelections: parseMentionSelections(payload.mentionSelections),
    agentMentionSelections: parseAgentMentionSelections(
      payload.agentMentionSelections
    ),
    agentAccess: getAgentProjectAccessContext(principalResult.principal),
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: timing.headers() }
    );
  }

  const comment = {
    id: result.data.comment.id,
    content: result.data.comment.content,
    createdAt: result.data.comment.createdAt,
    ...(result.data.comment.updatedAt
      ? { updatedAt: result.data.comment.updatedAt }
      : {}),
    author: result.data.comment.author,
    ...(result.data.comment.attachments.length > 0
      ? { attachments: result.data.comment.attachments }
      : {}),
    ...(result.data.comment.agentMentions.length > 0
      ? { agentMentions: result.data.comment.agentMentions }
      : {}),
  };
  const version = await recordProjectActivityEventVersion({
    actorUserId: principalResult.principal.actorUserId,
    projectId: params.projectId,
    domain: "task-comment",
    action: "created",
    entityId: result.data.comment.id,
    payload: {
      taskId: params.taskId,
      comment,
    },
  });

  return NextResponse.json(
    {
      comment,
      notifiedUserIds: result.data.notifiedUserIds,
    },
    {
      status: 201,
      headers: withProjectActivityVersionHeader(timing.headers(), version),
    }
  );
}
