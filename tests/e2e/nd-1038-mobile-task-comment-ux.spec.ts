import { expect, test } from "@playwright/test";

import { prisma } from "../../lib/prisma";
import { signInAsVerifiedUser } from "./helpers/auth-helpers";
import { uniqueProjectName } from "./helpers/project-helpers";

test.describe("ND-1038 mobile task modal, comments, and board UX", () => {
  test("supports one-tap mobile lane switching, zero-zoom comment input, visible Add comment button, and bounded task menus", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    const ownerId = await signInAsVerifiedUser(page);
    const projectName = uniqueProjectName("nd1038-mobile-ux");

    const project = await prisma.project.create({
      data: {
        name: projectName,
        description: "Mobile task and comment UX verification fixture.",
        ownerId,
        memberships: { create: { userId: ownerId, role: "owner" } },
      },
      select: { id: true },
    });

    try {
      const longParagraphs = Array.from(
        { length: 8 },
        (_, i) =>
          `<p>Detailed mobile specification paragraph ${i + 1} with enough content to push below-the-fold comments down on a small screen.</p>`
      ).join("");

      const task = await prisma.task.create({
        data: {
          title: "Mobile comments and navigation polish",
          description: longParagraphs,
          status: "Backlog",
          position: 0,
          projectId: project.id,
          createdByUserId: ownerId,
          updatedByUserId: ownerId,
        },
        select: { id: true, title: true },
      });

      await prisma.task.create({
        data: {
          title: "Completed mobile item",
          description: "<p>Already finished.</p>",
          status: "Done",
          position: 0,
          completedAt: new Date(),
          projectId: project.id,
          createdByUserId: ownerId,
          updatedByUserId: ownerId,
        },
      });

      await prisma.taskComment.createMany({
        data: Array.from({ length: 5 }, (_, index) => ({
          taskId: task.id,
          authorUserId: ownerId,
          content: `<p>Existing mobile thread comment #${index + 1} with notes to scroll.</p>`,
        })),
      });

      await page.goto(`/projects/${project.id}#kanban`);
      await expect(page.getByRole("heading", { name: "Kanban board" })).toBeVisible();

      // One-tap mobile lane pill switching with no horizontal viewport overflow.
      const doneTab = page.locator('[data-kanban-lane-tab="Done"]');
      await expect(doneTab).toBeVisible();
      await doneTab.click();
      await expect(page.locator('[data-kanban-lane="Done"]')).toBeVisible();
      await expect(page.locator('[data-kanban-lane="Done"]')).toContainText(
        "Completed mobile item"
      );

      await page.locator('[data-kanban-lane-tab="Backlog"]').click();
      await expect(page.locator('[data-kanban-lane="Backlog"]')).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        )
      ).toBe(true);

      // Open task modal and verify mobile Details / Comments tabs.
      await page
        .getByRole("button", { name: new RegExp(task.title) })
        .first()
        .click();

      const commentsTab = page.getByTestId("task-mobile-tab-comments");
      await expect(commentsTab).toBeVisible();
      await commentsTab.click();

      const commentInput = page.locator("#task-comment-input");
      await expect(commentInput).toBeVisible();

      // Verify >= 16px computed font size on mobile so iOS Safari does not auto-zoom on focus.
      const computedFontSizePx = await commentInput.evaluate((el) =>
        Number.parseFloat(window.getComputedStyle(el).fontSize)
      );
      expect(computedFontSizePx).toBeGreaterThanOrEqual(16);

      // Focus input and type comment; Add comment button stays visible inside the mobile viewport.
      await commentInput.click();
      await page.keyboard.type("Posted cleanly from mobile");

      const addCommentButton = page.getByRole("button", { name: "Add comment" });
      await expect(addCommentButton).toBeVisible();
      await expect(addCommentButton).toBeEnabled();
      const buttonBox = await addCommentButton.boundingBox();
      expect(buttonBox).not.toBeNull();
      expect(buttonBox!.y).toBeGreaterThanOrEqual(0);
      expect(buttonBox!.y + buttonBox!.height).toBeLessThanOrEqual(844);

      const commentResponsePromise = page.waitForResponse(
        (response) =>
          response.url().includes("/comments") &&
          response.request().method() === "POST"
      );
      await addCommentButton.click();
      const commentResponse = await commentResponsePromise;
      expect(commentResponse.status()).toBe(201);
      // A 201 can arrive before React replaces the optimistic comment.
      // Verify the exact saved body, then reject any lingering duplicate.
      const { comment } = await commentResponse.json();
      const thread = page.getByTestId("task-comments-panel");
      await expect(
        thread.locator(`[id="task-comment-body-${comment.id}"]`).getByText("Posted cleanly from mobile")
      ).toBeVisible();
      await expect(thread.locator('[id^="task-comment-body-optimistic-comment-"]')).toHaveCount(0);
      await expect(thread.locator("article").getByText("Posted cleanly from mobile")).toHaveCount(1);
      expect(await prisma.taskComment.count({ where: { taskId: task.id } })).toBe(6);

      // Verify Task options -> Move to submenu stays within the 390px mobile viewport.
      await page.getByRole("button", { name: "Task options" }).click();
      await page.getByRole("button", { name: "Move to" }).click();
      const moveSubmenu = page.locator("#task-options-submenu-move");
      await expect(moveSubmenu).toBeVisible();
      const submenuBox = await moveSubmenu.boundingBox();
      expect(submenuBox).not.toBeNull();
      expect(submenuBox!.x).toBeGreaterThanOrEqual(0);
      expect(submenuBox!.x + submenuBox!.width).toBeLessThanOrEqual(390);
    } finally {
      await prisma.project.delete({ where: { id: project.id } });
      await prisma.user.delete({ where: { id: ownerId } });
    }
  });

  test("keeps the comment composer and Add comment button always visible on desktop while scrolling long tasks", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    const ownerId = await signInAsVerifiedUser(page);
    const projectName = uniqueProjectName("nd1038-desktop-dock");

    const project = await prisma.project.create({
      data: {
        name: projectName,
        description: "Desktop docked comment composer fixture.",
        ownerId,
        memberships: { create: { userId: ownerId, role: "owner" } },
      },
      select: { id: true },
    });

    try {
      const longDescription = Array.from(
        { length: 16 },
        (_, i) =>
          `<p>Long desktop task specification paragraph ${i + 1} to ensure the modal body overflows vertically on a 900px screen.</p>`
      ).join("");

      const task = await prisma.task.create({
        data: {
          title: "Desktop always-visible comment composer",
          description: longDescription,
          status: "Backlog",
          position: 0,
          projectId: project.id,
          createdByUserId: ownerId,
          updatedByUserId: ownerId,
        },
        select: { id: true, title: true },
      });

      await prisma.taskComment.createMany({
        data: Array.from({ length: 8 }, (_, index) => ({
          taskId: task.id,
          authorUserId: ownerId,
          content: `<p>Desktop thread comment #${index + 1} adding more scrollable height.</p>`,
        })),
      });

      await page.goto(`/projects/${project.id}?taskId=${task.id}`);
      await expect(page.getByRole("dialog", { name: task.title })).toBeVisible();

      const scrollBody = page.getByTestId("task-modal-scroll-body");
      const commentInput = page.locator("#task-comment-input");
      const addCommentButton = page.getByRole("button", { name: "Add comment" });

      // Confirm the task details + comments overflow the scrollable area,
      // while the docked comment composer and Add comment button stay inside the viewport.
      const overflowMetrics = await scrollBody.evaluate((el) => ({
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
      }));
      expect(overflowMetrics.scrollHeight).toBeGreaterThan(overflowMetrics.clientHeight);

      await expect(commentInput).toBeVisible();
      await expect(addCommentButton).toBeVisible();
      const inputBox = await commentInput.boundingBox();
      const buttonBox = await addCommentButton.boundingBox();
      expect(inputBox).not.toBeNull();
      expect(buttonBox).not.toBeNull();
      expect(inputBox!.y).toBeGreaterThanOrEqual(0);
      expect(buttonBox!.y + buttonBox!.height).toBeLessThanOrEqual(900);
    } finally {
      await prisma.project.delete({ where: { id: project.id } });
      await prisma.user.delete({ where: { id: ownerId } });
    }
  });
});
