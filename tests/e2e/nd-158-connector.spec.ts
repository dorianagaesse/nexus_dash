import { test, expect } from "@playwright/test";
import { createHash, randomBytes } from "node:crypto";
import { signInAsVerifiedUser } from "./helpers/auth-helpers";
import { prisma } from "../../lib/prisma";
import { chatClient } from "../../lib/mcp/oauth";

test.use({ trace: "off", video: "off", screenshot: "off" });
test.describe("Private ND connector", () => {
  test("off by default", async ({ request }) => {
    test.skip(!!process.env.ND_MCP_MODE);
    expect((await request.post("/mcp", { data: {} })).status()).toBe(404);
  });
  test("consent, task approvals, conflict, token rotation and disconnect", async ({
    page,
    request,
    baseURL,
  }) => {
    const chat = process.env.ND_MCP_MODE === "chat";
    test.skip(
      (!chat && process.env.ND_MCP_MODE !== "write") || !!process.env.PLAYWRIGHT_BASE_URL,
      "Use disposable local PostgreSQL only"
    );
    test.setTimeout(120000);
    const ownerId = await signInAsVerifiedUser(page);
    const project = await prisma.project.create({ data: { ownerId, name: "Connected project" } });
    const resource = baseURL + "/mcp";
    const redirectUri = "https://chatgpt.com/connector_platform_oauth_redirect";
    const verifier = randomBytes(32).toString("base64url");
    const metadata = await request.get("/.well-known/oauth-authorization-server");
    expect(metadata.status()).toBe(200);
    expect((await metadata.json()).issuer).toBe(baseURL);
    expect((await request.post("/mcp", { data: {} })).status()).toBe(401);
    const params = new URLSearchParams({
      response_type: "code",
      resource,
      client_id: chatClient,
      redirect_uri: redirectUri,
      code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      state: "local-opaque-state",
      scope: `project:read task:read ${chat ? "task:execute" : "task:write"} epic:read offline_access`,
    });
    await page.route(redirectUri + "**", (route) =>
      route.fulfill({ contentType: "text/plain", body: "OAuth test callback" })
    );
    await page.goto("/connect/authorize?" + params);
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.waitForURL(redirectUri + "**");
    expect(new URL(page.url()).searchParams.get("error")).toBe("access_denied");
    expect(await prisma.mcpGrant.count({ where: { userId: ownerId } })).toBe(0);
    async function connect(projectId = project.id, writes = true) {
      await page.goto("/connect/authorize?" + params);
      await page.getByRole("combobox").selectOption(projectId);
      await expect(
        page.getByLabel(chat ? /Create tasks and change/ : /Propose task/)
      ).not.toBeChecked();
      if (writes) await page.getByLabel(chat ? /Create tasks and change/ : /Propose task/).check();
      await page.getByLabel(/Stay connected/).check();
      await page.getByRole("button", { name: "Allow access" }).click();
      await page.waitForURL(redirectUri + "**");
      const result = new URL(page.url()).searchParams;
      expect(result.get("iss")).toBe(baseURL);
      expect(result.get("state")).toBe(params.get("state"));
      const form = {
        grant_type: "authorization_code",
        code: result.get("code")!,
        resource,
        client_id: chatClient,
        redirect_uri: redirectUri,
        code_verifier: verifier,
      };
      expect(
        (
          await request.post("/oauth/token", { form: { ...form, code_verifier: "x".repeat(43) } })
        ).status()
      ).toBe(400);
      const token = await request.post("/oauth/token", { form });
      expect(token.status()).toBe(200);
      expect((await request.post("/oauth/token", { form })).status()).toBe(400);
      return token.json();
    }
    let tokens = await connect();
    const rpc = (method: string, params: object = {}) =>
      request.post("/mcp", {
        headers: { authorization: "Bearer " + tokens.access_token },
        data: { id: 1, jsonrpc: "2.0", method, params },
      });
    const call = async (name: string, args: object = {}) => {
      const response = await rpc("tools/call", { name, arguments: args });
      const body = await response.json();
      if (body.result?.isError || !body.result)
        throw new Error(JSON.stringify(body.error ?? body.result?.content));
      return body.result.structuredContent;
    };
    const approve = async (url: string, button = "Approve and apply") => {
      await page.goto(url);
      await page.getByRole("button", { name: button }).click();
      await expect(page.getByRole("status")).toContainText(
        button === "Cancel" ? "cancelled" : "applied"
      );
    };
    expect(
      (await (await rpc("initialize", { protocolVersion: "2025-11-25" })).json()).result.serverInfo
        .name
    ).toBe("nexusdash");
    const catalog = (await (await rpc("tools/list")).json()).result.tools;
    expect(catalog.some((tool: { name: string }) => tool.name === "propose_create")).toBe(!chat);
    expect(catalog.some((tool: { name: string }) => tool.name === "team_actions")).toBe(false);
    expect((await call("search_tasks")).items).toHaveLength(0);
    const create = { requestKey: "create1", title: "First hosted task", labels: ["feature"] };
    if (chat) {
      expect(
        catalog
          .filter((t: { annotations: { readOnlyHint: boolean } }) => !t.annotations.readOnlyHint)
          .map((t: { name: string }) => t.name)
      ).toEqual(["create_task", "move_task"]);
      await expect(call("propose_create", create)).rejects.toThrow("Tool unavailable");
      const created = await call("create_task", create);
      expect(created).toMatchObject({ status: "applied", action: "create_task" });
      expect(created).not.toHaveProperty("review");
      expect(await call("create_task", create)).toEqual(created);
      await expect(call("create_task", { ...create, title: "Different title" })).rejects.toThrow(
        "request_key_in_use"
      );
      const { reference } = created;
      const task = await call("get_task", { reference });
      const move = {
        reference,
        expectedUpdated: task.updated,
        expectedStatus: task.status,
        status: "Blocked",
        requestKey: "block",
      };
      await expect(call("move_task", move)).rejects.toThrow("blocked_note_required");
      const block = { ...move, blockedNote: "Pending review" };
      const moved = await call("move_task", block);
      expect(moved).toEqual({ status: "applied", action: "move_task", reference, lane: "Blocked" });
      expect(await call("move_task", block)).toEqual(moved);
      await expect(
        call("move_task", { ...move, requestKey: "stale", status: "In Progress" })
      ).rejects.toThrow("stale_task");
      expect((await call("search_tasks")).items).toEqual([
        { reference, title: create.title, status: "Blocked" },
      ]);
    } else {
      const proposed = await call("propose_create", create);
      expect(await prisma.task.count({ where: { projectId: project.id } })).toBe(0);
      await approve(proposed.review);
      const { reference } = await call("change_status", { requestKey: create.requestKey });
      expect(reference).toMatch(/^ND-/);
      expect((await call("propose_create", create)).status).toBe("applied");
      expect((await call("search_tasks")).items).toEqual([
        { reference, status: "Backlog", title: create.title },
      ]);
      const { revision } = await call("get_task", { reference });
      const edit = { requestKey: "edit1", reference, revision, title: "Revised task" };
      const stale = await call("propose_edit", { ...edit, requestKey: "stale" });
      await approve((await call("propose_edit", edit)).review);
      await page.goto(stale.review);
      await expect(page.getByText(/no longer available/)).toBeVisible();
      expect((await call("get_task", { reference })).labels).toEqual(["feature"]);
      await approve(
        (
          await call("propose_move", {
            requestKey: "move",
            reference,
            status: "Blocked",
            blockedNote: "Waiting for review",
          })
        ).review
      );
      expect((await call("get_task", { reference })).status).toBe("Blocked");
      const comment = { reference, requestKey: "comment", content: "Review requested" };
      await approve((await call("propose_comment", comment)).review, "Cancel");
      expect((await call("change_status", { requestKey: "comment" })).status).toBe("cancelled");
      await approve((await call("propose_comment", { ...comment, requestKey: "send" })).review);
      expect((await call("task_comments", { reference })).items).toHaveLength(1);
    }
    const refresh = {
      resource,
      client_id: chatClient,
      grant_type: "refresh_token",
      refresh_token: tokens.refresh_token,
    };
    const rotated = await request.post("/oauth/token", { form: refresh });
    expect(rotated.status()).toBe(200);
    expect((await rpc("tools/list")).status()).toBe(401);
    tokens = await rotated.json();
    expect((await rpc("tools/list")).status()).toBe(200);
    expect((await request.post("/oauth/token", { form: refresh })).status()).toBe(400);
    expect((await rpc("tools/list")).status()).toBe(401);
    tokens = await connect();
    const another = await prisma.project.create({ data: { ownerId, name: "Second project" } });
    const second = await connect(another.id, false);
    expect((await call("project_summary")).project.id).toBe(project.id);
    await page.goto("/connect");
    await page
      .locator("form")
      .filter({ hasText: project.name })
      .getByRole("button", { name: "Disconnect", exact: true })
      .click();
    await expect(page.getByRole("status")).toHaveText("Connection removed.");
    expect((await rpc("tools/list")).status()).toBe(401);
    tokens = second;
    expect((await call("project_summary")).project.id).toBe(another.id);
    expect((await call("search_tasks")).items).toHaveLength(0);
    expect(
      (await (await rpc("tools/list")).json()).result.tools.every(
        (t: { annotations: { readOnlyHint: boolean } }) => t.annotations.readOnlyHint
      )
    ).toBe(true);
    if (chat) await expect(call("create_task", create)).rejects.toThrow("Tool unavailable");
    await page.getByRole("button", { name: "Disconnect", exact: true }).click();
    await expect(page.getByText("No active connections.")).toBeVisible();
    expect((await rpc("tools/list")).status()).toBe(401);
  });
});
