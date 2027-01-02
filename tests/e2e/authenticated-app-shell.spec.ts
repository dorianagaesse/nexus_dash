import { mkdir } from "node:fs/promises";
import path from "node:path";

import { expect, test } from "@playwright/test";

import { prisma } from "../../lib/prisma";
import { signInAsVerifiedUser } from "./helpers/auth-helpers";
import {
  createProjectFromProjectsPage,
  openNewestProjectDashboard,
  uniqueProjectName,
} from "./helpers/project-helpers";

const task333ScreenshotDirectory = process.env.TASK333_SCREENSHOT_DIR?.trim();

async function createProjectTaskNotification(
  page: Parameters<typeof signInAsVerifiedUser>[0],
  userId: string
) {
  const projectName = uniqueProjectName("shell-navigation");
  await createProjectFromProjectsPage(page, projectName);
  await openNewestProjectDashboard(page, projectName);
  const projectId = new URL(page.url()).pathname.split("/").at(-1);
  expect(projectId).toBeTruthy();

  const task = await prisma.task.create({
    data: {
      title: "Restore navigation context",
      projectId: projectId!,
      createdByUserId: userId,
      updatedByUserId: userId,
    },
  });
  await prisma.notification.create({
    data: {
      recipientUserId: userId,
      type: "task_assignment",
      title: "Assigned: Restore navigation context",
      body: "Open the task and return to notification triage.",
      targetPath: `/projects/${projectId}?taskId=${task.id}`,
      sourceType: "e2e_shell_navigation",
      sourceId: task.id,
      metadata: { projectId: projectId!, taskId: task.id },
    },
  });

  return { projectId: projectId!, taskId: task.id };
}

async function createProjectWithStatusTasks(userId: string) {
  const project = await prisma.project.create({
    data: {
      name: uniqueProjectName("shell-kanban"),
      description: "Mobile board navigation",
      ownerId: userId,
      memberships: {
        create: {
          userId,
          role: "owner",
        },
      },
      tasks: {
        create: [
          {
            title: "Plan the mobile board",
            status: "Backlog",
            position: 0,
            createdByUserId: userId,
            updatedByUserId: userId,
          },
          {
            title: "Review the active lane",
            status: "In Progress",
            position: 0,
            createdByUserId: userId,
            updatedByUserId: userId,
          },
        ],
      },
    },
    select: {
      id: true,
    },
  });

  return project.id;
}

test.describe("responsive authenticated app shell", () => {
  test("preserves project context through account detours and browser history", async ({
    page,
  }) => {
    const userId = await signInAsVerifiedUser(page);
    const { projectId, taskId } = await createProjectTaskNotification(
      page,
      userId
    );
    const projectPath = `/projects/${projectId}#kanban`;
    await page.goto(`/projects/${projectId}?taskId=${taskId}#kanban`);

    // The taskId deep link opens a modal dialog that aria-hides the shell nav,
    // so dismiss it before asserting on the aside navigation. Closing clears
    // the taskId while preserving the project and fragment.
    await page.getByRole("button", { name: "Close task" }).click();
    await expect(page.getByRole("button", { name: "Close task" })).toHaveCount(0);

    const desktopNavigation = page.locator(
      "aside nav[aria-label='Primary navigation']"
    );
    await expect(
      desktopNavigation.getByRole("link", { name: "Overview" })
    ).toHaveAttribute("aria-current", "page");
    await expect(
      desktopNavigation.locator("a", { hasText: "All projects" })
    ).not.toHaveAttribute("aria-current", "page");

    const notificationsLink = desktopNavigation.locator("a", { hasText: "Notifications" });
    await expect(notificationsLink).toHaveAttribute(
      "href",
      `/account/notifications?returnTo=${encodeURIComponent(projectPath)}`
    );
    const notificationsHref = await notificationsLink.getAttribute("href");
    expect(notificationsHref).toBeTruthy();
    await page.goto(notificationsHref!);
    await expect(page).toHaveURL(/\/account\/notifications\?returnTo=/);
    let currentUrl = new URL(page.url());
    expect(currentUrl.pathname).toBe("/account/notifications");
    expect(currentUrl.searchParams.get("returnTo")).toBe(projectPath);

    const userHubNavigation = page.getByRole("navigation", {
      name: "User hub navigation",
    });
    await expect(
      userHubNavigation.getByRole("link", { name: "Notifications" })
    ).toHaveAttribute("aria-current", "page");
    await userHubNavigation.getByRole("link", { name: "Account" }).click();
    await expect(page).toHaveURL(/\/account\?returnTo=/);
    currentUrl = new URL(page.url());
    expect(currentUrl.pathname).toBe("/account");
    expect(currentUrl.searchParams.get("returnTo")).toBe(projectPath);

    await page
      .getByRole("navigation", { name: "User hub navigation" })
      .getByRole("link", { name: "Settings" })
      .click();
    await expect(page).toHaveURL(/\/account\/settings\?returnTo=/);
    await expect(
      page
        .getByRole("navigation", { name: "User hub navigation" })
        .getByRole("link", { name: "Settings" })
    ).toHaveAttribute("aria-current", "page");

    await page.goBack();
    await expect(page).toHaveURL(/\/account\?returnTo=/);
    await expect(page.getByRole("heading", { name: "Account" })).toBeVisible();

    await page.getByRole("link", { name: "Return to project" }).click();
    await expect(page).toHaveURL(
      new RegExp(`${projectId}#kanban$`)
    );

    await page.goto(
      `/account/settings?returnTo=${encodeURIComponent(projectPath)}`
    );
    await expect(page).toHaveURL(/\/account\/settings\?returnTo=/);
    await page.goBack();
    await expect(page).toHaveURL(
      new RegExp(`${projectId}#kanban$`)
    );
  });

  test("returns from a notification target to the notification list", async ({
    page,
  }) => {
    const userId = await signInAsVerifiedUser(page);
    const { projectId, taskId } = await createProjectTaskNotification(
      page,
      userId
    );
    await page.goto("/account/notifications");

    await page
      .getByRole("article")
      .filter({ hasText: "Assigned: Restore navigation context" })
      .getByRole("link", { name: "Open" })
      .click();

    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}\\?`));

    const currentUrl = new URL(page.url());
    expect(currentUrl.pathname).toBe(`/projects/${projectId}`);
    expect(currentUrl.searchParams.get("taskId")).toBe(taskId);
    expect(currentUrl.searchParams.get("returnTo")).toContain(
      "/account/notifications"
    );

    await page.getByRole("button", { name: "Close task" }).click();
    await expect(page.getByRole("button", { name: "Close task" })).toHaveCount(0);
    await page.getByRole("link", { name: "Return to notifications" }).click();
    await expect(page).toHaveURL(/\/account\/notifications/);
    await expect(
      page.getByRole("heading", { name: "Notifications" })
    ).toBeVisible();
  });

  test("uses safe fallbacks for direct and unsafe entries", async ({
    page,
  }) => {
    await signInAsVerifiedUser(page);
    await page.goto(
      "/account/settings?returnTo=https%3A%2F%2Fevil.example%2Fphish"
    );

    const fallback = page.getByRole("link", { name: "Projects" }).first();
    await expect(fallback).toHaveAttribute("href", "/projects");
    await fallback.click();
    await expect(page).toHaveURL(/\/projects$/);
  });

  test("discloses the alpha state across responsive shells and themes", async ({
    page,
  }) => {
    await signInAsVerifiedUser(page);
    await page.goto("/projects");

    const screenshotDirectory = process.env.TASK_334_SCREENSHOT_DIR?.trim();
    const viewports = [
      { width: 375, height: 812, shell: "mobile" },
      { width: 768, height: 900, shell: "mobile" },
      { width: 1024, height: 900, shell: "desktop" },
      { width: 1440, height: 900, shell: "desktop" },
    ] as const;

    if (screenshotDirectory) {
      await mkdir(path.resolve(screenshotDirectory), { recursive: true });
    }

    for (const theme of ["light", "dark"] as const) {
      await page.evaluate((nextTheme) => {
        window.localStorage.setItem("nexusdash-theme", nextTheme);
        document.documentElement.classList.toggle("dark", nextTheme === "dark");
      }, theme);

      for (const viewport of viewports) {
        await page.setViewportSize(viewport);
        const shell =
          viewport.shell === "desktop"
            ? page.locator("aside:visible")
            : page.locator("header:visible");
        const brand = shell.getByRole("link", {
          name: "NexusDash alpha — projects",
        });

        await expect(brand).toBeVisible();
        if (viewport.width < 640) {
          const icon = brand.locator('img[src="/nexus-dash-icon.svg"]');
          await expect(icon).toBeVisible();
          await expect
            .poll(() => icon.evaluate((img: HTMLImageElement) => img.naturalWidth))
            .toBeGreaterThan(0);
        } else {
          const logo = brand.locator("svg");
          await expect(logo).toBeVisible();
          await expect(logo.locator("path").first()).toHaveCSS(
            "stroke",
            theme === "light" ? "rgb(0, 0, 0)" : "rgb(255, 255, 255)"
          );
          await expect(logo.locator("path").last()).toHaveCSS("fill", /-dash/);
        }
        await expect(
          brand.locator('[data-product-state="alpha"]')
        ).toHaveText("Alpha");
        await expect(
          page.locator('[data-product-state="alpha"]:visible')
        ).toHaveCount(1);
        await expect(brand).not.toContainText("Project workspace");
        if (viewport.shell === "desktop") {
          await expect(brand).toContainText(/v\d+\.\d+\.\d+/);
        }

        const brandBox = await brand.boundingBox();
        expect(brandBox).not.toBeNull();
        expect(brandBox!.x).toBeGreaterThanOrEqual(0);
        expect(brandBox!.x + brandBox!.width).toBeLessThanOrEqual(
          viewport.width
        );
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth
          )
        ).toBe(true);

        if (viewport.shell === "mobile") {
          const headerActions = brand.locator("xpath=following-sibling::div[1]");
          const headerActionsBox = await headerActions.boundingBox();
          expect(headerActionsBox).not.toBeNull();
          expect(brandBox!.x + brandBox!.width).toBeLessThanOrEqual(
            headerActionsBox!.x
          );
        }

        if (screenshotDirectory) {
          await page.screenshot({
            path: path.resolve(
              screenshotDirectory,
              `${theme}-${viewport.width}.png`
            ),
          });
        }
      }
    }
  });

  test("fits labeled controls and reserved content at 390px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAsVerifiedUser(page);
    await page.goto("/projects");

    const mobileNavigation = page.locator(
      "nav[aria-label='Primary navigation']:visible"
    );
    const mobileBrand = page
      .locator("header:visible")
      .getByRole("link", { name: "NexusDash alpha — projects" });
    await expect(mobileBrand).toBeVisible();
    await expect(
      mobileBrand.locator('[data-product-state="alpha"]')
    ).toHaveText("Alpha");
    await expect(mobileNavigation).toBeVisible();
    await expect(mobileNavigation.getByRole("link")).toHaveCount(3);
    await expect(page.getByRole("button", { name: /Switch to .* mode/ })).toBeVisible();
    await page.getByRole("button", { name: "Account menu" }).click();
    await expect(
      page.getByRole("menuitem", { name: "Account", exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: "Settings", exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: "Notifications", exact: true })
    ).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /Switch to/ })).toHaveCount(0);
    await expect(page.getByRole("menuitem", { name: "Log out" })).toBeVisible();
    await page.getByRole("menuitem", { name: "Account", exact: true }).click();

    const userHubNavigation = page.getByRole("navigation", {
      name: "User hub navigation",
    });
    await expect(userHubNavigation).toBeVisible();
    await expect(userHubNavigation.getByRole("link")).toHaveCount(3);
    const hubGeometry = await userHubNavigation
      .getByRole("link")
      .evaluateAll((links) =>
        links.map((link) => {
          const rect = link.getBoundingClientRect();
          return { width: rect.width, height: rect.height };
        })
      );
    expect(hubGeometry.every(({ height }) => height >= 44)).toBe(true);
    await userHubNavigation.getByRole("link", { name: "Notifications" }).click();
    await expect(page).toHaveURL(/\/account\/notifications\?returnTo=/);
    await page.goBack();
    await expect(page).toHaveURL(/\/account\?returnTo=/);

    const geometry = await mobileNavigation
      .getByRole("link")
      .evaluateAll((links) =>
        links.map((link) => {
          const rect = link.getBoundingClientRect();
          return { width: rect.width, height: rect.height };
        })
      );
    expect(geometry.every(({ height }) => height >= 44)).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    ).toBe(true);

    const brandBox = await mobileBrand.boundingBox();
    const themeToggleBox = await page
      .getByRole("button", { name: /Switch to .* mode/ })
      .boundingBox();
    expect(brandBox).not.toBeNull();
    expect(themeToggleBox).not.toBeNull();
    expect(brandBox!.x + brandBox!.width).toBeLessThanOrEqual(themeToggleBox!.x);

    const navigationBox = await mobileNavigation.boundingBox();
    const mainBox = await page.locator("#app-main-content").boundingBox();
    expect(navigationBox).not.toBeNull();
    expect(mainBox).not.toBeNull();
    expect(navigationBox!.y).toBeGreaterThan(0);
  });

  test("submits feedback from mobile and keeps the desktop entry above identity", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await signInAsVerifiedUser(page);
    await page.route("**/api/feedback", async (route) => {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ delivery: "sent" }),
      });
    });
    await page.goto("/projects");

    const mobileTrigger = page.getByRole("button", {
      name: "Report a bug or feedback",
      exact: true,
    });
    await expect(mobileTrigger).toBeVisible();
    const mobileTriggerBox = await mobileTrigger.boundingBox();
    expect(mobileTriggerBox?.height).toBeGreaterThanOrEqual(44);
    expect(mobileTriggerBox?.width).toBeGreaterThanOrEqual(44);
    if (task333ScreenshotDirectory) {
      await page.screenshot({
        path: path.resolve(task333ScreenshotDirectory, "mobile-feedback-trigger.png"),
        fullPage: true,
      });
      await page.evaluate(() => document.documentElement.classList.add("dark"));
      await page.waitForTimeout(300);
      await page.screenshot({
        path: path.resolve(
          task333ScreenshotDirectory,
          "mobile-feedback-trigger-dark.png"
        ),
        fullPage: true,
      });
      await page.evaluate(() => document.documentElement.classList.remove("dark"));
    }
    await mobileTrigger.click();

    const feedbackDialog = page.getByRole("dialog", {
      name: "Report a bug or share feedback",
    });
    await expect(feedbackDialog).toBeVisible();
    await feedbackDialog
      .locator("label")
      .filter({ hasText: "An idea or suggestion" })
      .click();
    await feedbackDialog
      .getByLabel("Your message")
      .fill("A compact roadmap summary would help on mobile.");
    await feedbackDialog
      .locator("label")
      .filter({ hasText: "Include diagnostics" })
      .click();
    if (task333ScreenshotDirectory) {
      await page.screenshot({
        path: path.resolve(task333ScreenshotDirectory, "mobile-feedback-sheet.png"),
        fullPage: true,
      });
      await page.evaluate(() => document.documentElement.classList.add("dark"));
      await page.waitForTimeout(300);
      await page.screenshot({
        path: path.resolve(
          task333ScreenshotDirectory,
          "mobile-feedback-sheet-dark.png"
        ),
        fullPage: true,
      });
      await page.evaluate(() => document.documentElement.classList.remove("dark"));
    }

    const feedbackRequestPromise = page.waitForRequest("**/api/feedback");
    await feedbackDialog.getByRole("button", { name: "Send report" }).click();
    const feedbackRequest = await feedbackRequestPromise;
    expect(feedbackRequest.postDataJSON()).toEqual({
      reportType: "feedback",
      message: "A compact roadmap summary would help on mobile.",
      pagePath: "/projects",
      diagnostics: null,
    });
    await expect(feedbackDialog).not.toBeVisible();
    await expect(
      page.getByText("Thanks—your report was sent to the NexusDash team.")
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    ).toBe(true);

    await page.setViewportSize({ width: 1440, height: 900 });
    const desktopTrigger = page.getByRole("button", {
      name: "Report a bug or feedback",
      exact: true,
    });
    const identityArea = page.locator("[data-account-identity-area]");
    await expect(desktopTrigger).toBeVisible();
    await expect(identityArea).toBeVisible();
    const desktopTriggerBox = await desktopTrigger.boundingBox();
    const identityAreaBox = await identityArea.boundingBox();
    expect(desktopTriggerBox).not.toBeNull();
    expect(identityAreaBox).not.toBeNull();
    expect(desktopTriggerBox!.y).toBeLessThan(identityAreaBox!.y);
    expect(
      await desktopTrigger.evaluate(
        (element) => element.scrollWidth <= element.clientWidth
      )
    ).toBe(true);
    if (task333ScreenshotDirectory) {
      await page.screenshot({
        path: path.resolve(task333ScreenshotDirectory, "desktop-feedback-trigger.png"),
        fullPage: true,
      });
      await page.evaluate(() => document.documentElement.classList.add("dark"));
      await page.waitForTimeout(300);
      await page.screenshot({
        path: path.resolve(
          task333ScreenshotDirectory,
          "desktop-feedback-trigger-dark.png"
        ),
        fullPage: true,
      });
      await page.evaluate(() => document.documentElement.classList.remove("dark"));
    }
    await desktopTrigger.click();
    await expect(
      page.getByRole("dialog", {
        name: "Report a bug or share feedback",
      })
    ).toBeVisible();
    if (task333ScreenshotDirectory) {
      await page.waitForTimeout(300);
      await page.screenshot({
        path: path.resolve(task333ScreenshotDirectory, "desktop-feedback-dialog.png"),
        fullPage: true,
      });
      await page.evaluate(() => document.documentElement.classList.add("dark"));
      await page.waitForTimeout(300);
      await page.screenshot({
        path: path.resolve(
          task333ScreenshotDirectory,
          "desktop-feedback-dialog-dark.png"
        ),
        fullPage: true,
      });
      await page.evaluate(() => document.documentElement.classList.remove("dark"));
    }
  });

  test("switches Kanban lanes from arrows attached to the mobile list", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const userId = await signInAsVerifiedUser(page);
    const projectId = await createProjectWithStatusTasks(userId);

    await page.goto(`/projects/${projectId}#kanban`);
    await expect(
      page.getByRole("heading", { name: "Kanban board" })
    ).toBeVisible();

    await expect(
      page.getByRole("navigation", { name: "Kanban status navigation" })
    ).toHaveCount(0);
    await expect(page.getByText("Plan the mobile board")).toBeVisible();
    await expect(page.getByText("Review the active lane")).not.toBeVisible();

    await page
      .locator('[data-kanban-lane="Backlog"]')
      .getByRole("button", { name: "Next list: In Progress" })
      .click();

    await expect(page.getByText("Review the active lane")).toBeVisible();
    await expect(page.getByText("Plan the mobile board")).not.toBeVisible();
    await expect(
      page
        .locator('[data-kanban-lane="In Progress"]')
        .getByRole("button", { name: "Previous list: Backlog" })
    ).toBeFocused();
  });
});
