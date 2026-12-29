import { randomUUID } from "node:crypto";
import pg from "pg";
import { expect, test } from "vitest";
import { prisma } from "@/lib/prisma";
import { withActorRlsContext } from "@/lib/services/rls-context";
import { authenticate, digest, disconnect } from "@/lib/services/mcp/access";
import { propose, review } from "@/lib/services/mcp/changes";
import { read } from "@/lib/services/mcp/read";
import { codexClient } from "@/lib/mcp/oauth";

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
    if (attempts.every((x) => x.status === "rejected")) throw attempts[0].reason;
    expect(attempts.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(
      (await admin.query('SELECT id FROM "Task" WHERE "projectId"=$1', [project])).rowCount
    ).toBe(1);
    await propose(p, { ...proposal, args: { ...proposal.args, requestKey: "no-more" } }, c);
    const pending = (await find(user)).find((x) => x.requestKey === "no-more")!;
    await admin.query('UPDATE "ProjectMembership" SET capabilities=$1::jsonb WHERE "userId"=$2', [
      JSON.stringify(["task:read"]),
      user,
    ]);
    expect((await get()).scopes).toEqual(["task:read"]);
    await expect(review(user, pending.id, c, "apply")).rejects.toThrow();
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
