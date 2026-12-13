import { expect, test } from "@playwright/test";

import { prisma } from "../../lib/prisma";
import { signInAsVerifiedUser } from "./helpers/auth-helpers";
import { uniqueProjectName } from "./helpers/project-helpers";

test.describe("ND-1037 Tab mention autocomplete", () => {
  test("autocompletes the first mention in the list with Tab and keeps focus in the composer", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const ownerId = await signInAsVerifiedUser(page);
    const suffix = Date.now().toString(36);
    const projectName = uniqueProjectName("nd1037-tab-mention");
    const agentLabel = `TabBot ${suffix}`;

    const project = await prisma.project.create({
      data: {
        name: projectName,
        description: "Tab mention autocomplete fixture.",
        ownerId,
        memberships: { create: { userId: ownerId, role: "owner" } },
      },
      select: { id: true },
    });

    try {
      const task = await prisma.task.create({
        data: {
          title: "Verify Tab mention autocomplete",
          description: null,
          status: "Backlog",
          position: 0,
          projectId: project.id,
          createdByUserId: ownerId,
          updatedByUserId: ownerId,
        },
        select: { id: true, title: true },
      });
      await prisma.apiCredential.create({
        data: {
          projectId: project.id,
          createdByUserId: ownerId,
          label: agentLabel,
          publicId: `nd1037-agent-${suffix}`,
          secretHash: "not-a-real-secret-hash",
        },
        select: { id: true },
      });

      await page.goto(`/projects/${project.id}#kanban`);
      await expect(page.getByRole("heading", { name: "Kanban board" })).toBeVisible();

      const taskCard = page
        .getByRole("button", { name: new RegExp(task.title) })
        .first();
      await expect(taskCard).toBeVisible();
      await taskCard.click();

      const commentInput = page.locator("#task-comment-input");
      await expect(commentInput).toBeVisible();
      await commentInput.click();
      await page.keyboard.type("@TabB");

      const firstOption = page
        .getByRole("option", { name: new RegExp(agentLabel) })
        .first();
      await expect(firstOption).toBeVisible();
      await expect(firstOption).toHaveAttribute("aria-selected", "true");

      await page.keyboard.press("Tab");

      await expect(page.getByRole("listbox", { name: "Project people and agents" })).toBeHidden();
      const composerChip = commentInput.locator("[data-editor-mention='true']");
      await expect(composerChip).toHaveText(`@${agentLabel}`);
      await expect(composerChip).toHaveAttribute("data-mention-raw", `@{${agentLabel}}`);

      // Focus stays in the editor so the author can keep typing immediately.
      await page.keyboard.type("please check");
      await expect(commentInput).toContainText("please check");

      const commentResponsePromise = page.waitForResponse(
        (response) =>
          response.url().includes("/comments") &&
          response.request().method() === "POST"
      );
      await page.getByRole("button", { name: "Add comment" }).click();
      const commentResponse = await commentResponsePromise;
      expect(commentResponse.status()).toBe(201);
    } finally {
      await prisma.project.delete({ where: { id: project.id } });
      await prisma.user.delete({ where: { id: ownerId } });
    }
  });
});
