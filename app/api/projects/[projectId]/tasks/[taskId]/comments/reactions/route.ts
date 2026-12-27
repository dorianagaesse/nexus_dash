import { NextRequest, NextResponse } from "next/server";

import {
  getAgentProjectAccessContext,
  requireApiPrincipal,
} from "@/lib/auth/api-guard";
import { startServerTiming } from "@/lib/observability/server-timing";
import { listTaskCommentReactionsForTask } from "@/lib/services/project-task-comment-service";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ projectId: string; taskId: string }> }
) {
  const timing = startServerTiming("task.comments.reactions.list");
  const params = await props.params;
  if (!params.projectId || !params.taskId) {
    return NextResponse.json(
      { error: "Missing route parameters" },
      { status: 400, headers: timing.headers() }
    );
  }

  const principalResult = await requireApiPrincipal(request);
  if (!principalResult.ok) {
    return principalResult.response;
  }

  const result = await listTaskCommentReactionsForTask({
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
    { reactionsByComment: result.data.reactionsByComment },
    { headers: timing.headers() }
  );
}
