import { NextRequest, NextResponse } from "next/server";

import { requireApiPrincipal } from "@/lib/auth/api-guard";
import { delegateWorkerIdentity } from "@/lib/services/agent-runtime-service";

type Context = { params: Promise<{ projectId: string }> };

export async function POST(request: NextRequest, context: Context) {
  const principalResult = await requireApiPrincipal(request);
  if (!principalResult.ok) {
    return principalResult.response;
  }

  const principal = principalResult.principal;
  const { projectId } = await context.params;
  if (principal.kind !== "agent") {
    return NextResponse.json(
      { error: "agent-principal-required" },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (!principal.sessionId || !principal.deviceId) {
    return NextResponse.json(
      { error: "runtime-session-required" },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (principal.projectId !== projectId) {
    return NextResponse.json(
      { error: "project-scope-mismatch" },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "invalid-json" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "invalid-payload" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const result = await delegateWorkerIdentity({
    ownerUserId: principal.ownerUserId,
    projectId,
    orchestratorCredentialId: principal.credentialId,
    orchestratorScopes: principal.scopes,
    orchestratorCanMoveTasksToDone: principal.canMoveTasksToDone === true,
    body: body as Record<string, unknown>,
  });

  return NextResponse.json(result.ok ? result.data : { error: result.error }, {
    status: result.status,
    headers: { "Cache-Control": "no-store" },
  });
}
