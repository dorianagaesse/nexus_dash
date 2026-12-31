import { randomUUID } from "node:crypto";
import pg from "pg";
import { expect, test, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { withActorRlsContext } from "@/lib/services/rls-context";
import { authenticate, digest, disconnect, quota } from "@/lib/services/mcp/access";
import { execute, propose, review } from "@/lib/services/mcp/changes";
import { read } from "@/lib/services/mcp/read";
import { chatClient, codexClient } from "@/lib/mcp/oauth";

test("MCP grants, content visibility and atomic human approvals under the runtime role", async () => {
  expect(process.env.NEXUSDASH_TEST_RLS_CONTEXT).toBe("enabled");
  const admin = new pg.Client({ connectionString: process.env.RLS_TEST_ADMIN_DATABASE_URL });
  await admin.connect();
  const user = randomUUID(),
    other = randomUUID(),
    project = randomUUID(),
    outside = randomUUID();
  const token = digest(randomUUID());
  const scopes = ["task:read", "task:write", "meeting:read"];
  const c = {
    origin: "http://localhost:3000",
    resource: "http://localhost:3000/mcp",
    writes: true,
    scopes,
  };
  try {
    await admin.query('INSERT INTO "User" (id,"updatedAt") VALUES ($1,now()), ($2,now())', [
      user,
      other,
    ]);
    await admin.query(
      'INSERT INTO "Project" (id,name,"ownerId","updatedAt") VALUES ($1,\'A\',$3,now()),($2,\'B\',$3,now())',
      [project, outside, other]
    );
    await admin.query(
      'INSERT INTO "ProjectMembership" (id,"projectId","userId",role,"updatedAt") VALUES ($1,$2,$3,\'editor\',now())',
      [randomUUID(), project, user]
    );
    const grant = await prisma.mcpGrant.create({
      data: {
        projectId: project,
        userId: user,
        clientId: codexClient,
        redirectUri: "http://127.0.0.1:3971/callback",
        challenge: "unused",
        resource: c.resource,
        scopes,
        accessHash: digest(token),
        accessUntil: new Date(Date.now() + 300000),
        expiresAt: new Date(Date.now() + 300000),
      },
    });
    const get = () => authenticate("Bearer " + token, c);
    const p = await get();
    await expect(
      authenticate("Bearer " + token, { ...c, resource: "https://other.invalid/mcp" })
    ).rejects.toThrow("unauthorized");
    await expect(read(p, { name: "epics", args: {} }, c.origin)).rejects.toThrow("forbidden");
    await expect(
      read(p, { name: "search_tasks", args: { epicId: "hidden" } }, c.origin)
    ).rejects.toThrow("forbidden");
    // Even the human author's own private actions must stay outside the connector.
    for (const [target, visibility, title] of [
      [project, "private", "Private"],
      [project, "team", "Shared"],
      [outside, "team", "Foreign"],
    ]) {
      const note = randomUUID();
      const author = target === project ? user : other;
      await admin.query(
        `INSERT INTO "ProjectMeetingNote"
        (id,"projectId",title,visibility,"createdByUserId","updatedByUserId","updatedAt")
        VALUES ($1,$2,$3,$4,$5,$5,now())`,
        [note, target, title, visibility, author]
      );
      await admin.query(
        `INSERT INTO "ProjectMeetingNoteAction"
        (id,"meetingNoteId",content,position,"updatedAt","createdByUserId","creatorKind")
        VALUES ($1,$2,$3,0,now(),$4,'human')`,
        [randomUUID(), note, title, author]
      );
    }
    const actions = await read(p, { name: "team_actions", args: {} }, c.origin);
    expect(actions).toMatchObject({ items: [{ text: "Shared" }], nextOffset: null });
    await expect(authenticate("Bearer " + token, { ...c, pilot: other })).rejects.toThrow(
      "unauthorized"
    );
    const proposal = {
      name: "propose_create" as const,
      args: { requestKey: "once", title: "One change" },
    };
    await propose(p, proposal, c);
    await expect(
      propose(p, { ...proposal, args: { ...proposal.args, title: "Changed" } }, c)
    ).rejects.toThrow("request_key_in_use");
    const find = (actor: string, kind: "human" | "agent" = "human") =>
      withActorRlsContext(actor, (db) => db.mcpIntent.findMany({ where: { grantId: grant.id } }), {
        actorKind: kind,
      });
    expect(await find(other)).toHaveLength(0);
    expect(await find(user, "agent")).toHaveLength(0);
    const [intent] = await find(user);
    await expect(review(other, intent.id, c, "apply")).rejects.toThrow();
    const attempts = await Promise.allSettled([
      review(user, intent.id, c, "apply"),
      review(user, intent.id, c, "apply"),
    ]);
    if (attempts[0].status === "rejected" && attempts[1].status === "rejected")
      throw attempts[0].reason;
    expect(attempts.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(
      (await admin.query('SELECT id FROM "Task" WHERE "projectId"=$1', [project])).rowCount
    ).toBe(1);
    // A grant can span cold starts. Retry and revocation depend only on persisted state.
    await propose(p, { ...proposal, args: { ...proposal.args, requestKey: "old" } }, c);
    const old = (await find(user)).find((x) => x.requestKey === "old")!;
    await admin.query('UPDATE "McpIntent" SET "expiresAt"=now() WHERE id=$1', [old.id]);
    await expect(review(user, old.id, c, "apply")).rejects.toThrow("unavailable");
    await propose(p, { ...proposal, args: { ...proposal.args, requestKey: "no-more" } }, c);
    expect((await find(user)).find((x) => x.id === old.id)).toMatchObject({
      payload: null,
      outcome: { status: "expired" },
    });
    const chat = { ...c, writes: false, scopes: ["task:read", "task:execute"] };
    const chatToken = digest(randomUUID());
    const chatGrant = await prisma.mcpGrant.create({
      data: {
        projectId: project,
        userId: user,
        clientId: chatClient,
        redirectUri: "https://chatgpt.com/connector_platform_oauth_redirect",
        challenge: "unused",
        resource: c.resource,
        scopes: chat.scopes,
        accessHash: digest(chatToken),
        accessUntil: new Date(Date.now() + 300000),
        expiresAt: new Date(Date.now() + 300000),
      },
    });
    const direct = await authenticate("Bearer " + chatToken, chat);
    const create = {
      name: "create_task" as const,
      args: { requestKey: "retry", title: "Single direct change" },
    };
    await expect(execute(p, create, chat)).rejects.toThrow("forbidden");
    await expect(execute(direct, create, c)).rejects.toThrow("forbidden");
    const results = await Promise.all([
      execute(direct, create, chat),
      execute(direct, create, chat),
    ]);
    expect(results[0]).toMatchObject({ status: "applied" });
    expect(results[1]).toEqual(results[0]);
    expect(
      (
        await admin.query('SELECT id FROM "Task" WHERE "projectId"=$1 AND title=$2', [
          project,
          create.args.title,
        ])
      ).rowCount
    ).toBe(1);
    const pending = (await find(user)).find((x) => x.requestKey === "no-more")!;
    await admin.query('UPDATE "ProjectMembership" SET capabilities=$1::jsonb WHERE "userId"=$2', [
      JSON.stringify(["task:read"]),
      user,
    ]);
    expect((await get()).scopes).toEqual(["task:read"]);
    await expect(execute(direct, create, chat)).rejects.toThrow("forbidden");
    await disconnect(user, chatGrant.id);
    await expect(execute(direct, create, chat)).rejects.toThrow("unauthorized");
    await expect(review(user, pending.id, c, "apply")).rejects.toThrow();
    await admin.query(
      `INSERT INTO "Task" (id,"projectId",title,status,"createdByUserId","updatedByUserId","updatedAt")
       SELECT $1||'-'||n, $1, 'Blocked '||n, 'Blocked', $2, $2, now() FROM generate_series(1,31) n`,
      [project, user]
    );
    const reader = await get();
    const blocked = async (offset: number) =>
      read(
        reader,
        {
          name: "search_tasks",
          args: { status: "Blocked", offset, limit: 25 },
        },
        c.origin
      ) as Promise<{
        items: { reference: string; status: string; title: string }[];
        nextOffset: number | null;
      }>;
    const first = await blocked(0);
    expect(first.nextOffset).toBe(25);
    expect(first.items).toHaveLength(25);
    const last = await blocked(first.nextOffset!);
    expect(last.nextOffset).toBeNull();
    const rows = first.items.concat(last.items);
    expect(new Set(rows.map((r) => r.reference)).size).toBe(31);
    expect(
      rows.every(
        (r) => r.status === "Blocked" && Object.keys(JSON.parse(JSON.stringify(r))).length === 3
      )
    ).toBe(true);
    await expect(propose(reader, proposal, c)).rejects.toThrow("forbidden");
    const subject = "trial:" + randomUUID();
    const now = vi.spyOn(Date, "now").mockReturnValue(Date.now());
    try {
      await quota(subject, 1);
      await expect(quota(subject, 1)).rejects.toThrow("rate_limited");
    } finally {
      now.mockRestore();
    }
    await disconnect(other, grant.id);
    expect((await get()).projectId).toBe(project);
    await admin.query('DELETE FROM "ProjectMembership" WHERE "userId"=$1', [user]);
    await expect(get()).rejects.toThrow("unauthorized");
    await disconnect(user, grant.id);
    expect(await prisma.mcpGrant.findUnique({ where: { id: grant.id } })).toBeNull();
  } finally {
    await admin.query('DELETE FROM "Project" WHERE id IN ($1,$2)', [project, outside]);
    await admin.query('DELETE FROM "User" WHERE id IN ($1,$2)', [user, other]);
    await admin.end();
  }
});
