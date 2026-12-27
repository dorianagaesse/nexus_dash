import { expect, test, type Locator } from "@playwright/test";

import { prisma } from "../../lib/prisma";
import { signInAsVerifiedUser } from "./helpers/auth-helpers";
import { createProjectFromProjectsPage, uniqueProjectName } from "./helpers/project-helpers";

async function expectEmojiImage(container: Locator, hexcode: string) {
  const image = container.locator("img");
  await expect(image).toHaveAttribute("src", new RegExp(`/${hexcode}\\.svg$`));
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
}

test("shows searchable project completion and preserves task read restrictions across viewports", async ({
  page,
}) => {
  const userId = await signInAsVerifiedUser(page);
  const { id: otherOwnerId } = await prisma.user.create({ data: {} });
  const completedAt = new Date();
  const projects = await prisma.project.createManyAndReturn({
    data: Array.from({ length: 18 }, (_, index) => ({
      ownerId: userId,
      name: `Project ${index + 1}`,
    })),
    select: { id: true },
  });
  const primary = await prisma.project.create({
    data: {
      ownerId: userId,
      name: "Release readiness",
      description: "Review the launch checklist",
      tasks: {
        create: [
          { title: "Finish build", status: "Done", createdByUserId: userId, updatedByUserId: userId },
          {
            title: "Archive completed work",
            status: "Backlog",
            archivedAt: completedAt,
            createdByUserId: userId,
            updatedByUserId: userId,
          },
          { title: "Plan rollout", status: "Backlog", createdByUserId: userId, updatedByUserId: userId },
        ],
      },
    },
  });
  await prisma.project.create({
    data: {
      name: "Limited project",
      ownerId: otherOwnerId,
      memberships: { create: { userId, role: "viewer", capabilities: ["context:read"] } },
      tasks: {
        create: { title: "Restricted task", status: "Done", createdByUserId: otherOwnerId, updatedByUserId: otherOwnerId },
      },
    },
  });
  await prisma.project.create({ data: { name: "Private project", ownerId: otherOwnerId } });

  await page.goto("/projects");
  const list = page.getByRole("region", { name: "Project list" });
  const search = page.getByRole("textbox", { name: "Search projects" });
  await expect(list.getByRole("listitem")).toHaveCount(projects.length + 2);
  expect(await list.evaluate((element) => element.scrollHeight)).toBeGreaterThan(
    await list.evaluate((element) => element.clientHeight)
  );
  await expect(list.getByText("Completion", { exact: true })).toBeVisible();

  const progress = list.getByRole("progressbar", { name: "Release readiness completion" });
  await expect(progress).toHaveAttribute("aria-valuenow", "67");
  await expect(progress).toHaveAttribute("aria-valuetext", "67% complete, 2 of 3 tasks completed");

  await search.fill(" LAUNCH CHECKLIST ");
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(progress).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(list.getByText("Completion", { exact: true })).toBeHidden();
  await expect(progress).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await search.fill("limited");
  await expect(list.getByText("Task metrics unavailable")).toBeVisible();
  await expect(list.getByRole("progressbar")).toHaveCount(0);
  await expect(list.getByRole("button", { name: /Edit project|Delete project/ })).toHaveCount(0);
  await expect(list.getByRole("button", { name: "Project icon for Limited project" })).toHaveCount(0);

  await search.fill("private project");
  await expect(page.getByText("No matching projects. Try another search.")).toBeVisible();
  await page.getByRole("button", { name: "Clear project search" }).click();
  await expect(search).toBeFocused();
  await expect(list.getByText("No tasks").first()).toBeVisible();

  await list.getByRole("link", { name: primary.name, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/projects/${primary.id}$`));
});

test("owners can edit and delete projects from the list", async ({ page }) => {
  await signInAsVerifiedUser(page);
  const name = uniqueProjectName("project-list");
  await createProjectFromProjectsPage(page, name);

  const editButton = page.getByRole("button", { name: `Edit project ${name}` });
  await expect(editButton).toBeVisible();
  await editButton.click();
  const editDialog = page.getByRole("dialog", { name: "Edit project" });
  await expect(editDialog.getByRole("button", { name: "Save changes" })).toBeDisabled();
  const newName = `${name} revised`;
  await editDialog.getByRole("textbox", { name: "Name" }).fill(newName);
  await editDialog.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("link", { name: newName, exact: true })).toBeVisible();

  const deleteButton = page.getByRole("button", { name: `Delete project ${newName}` });
  await deleteButton.click();
  const deleteDialog = page.getByRole("alertdialog", { name: "Delete project" });
  await expect(deleteDialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await deleteDialog.getByRole("button", { name: "Cancel" }).click();
  await expect(deleteButton).toBeFocused();

  await deleteButton.click();
  await deleteDialog.getByRole("button", { name: "Delete project" }).click();
  await expect(page.getByRole("heading", { name: "No projects yet" })).toBeVisible();
});

test("owners can choose, replace, and remove a project emoji", async ({ page }) => {
  await page.route("https://cdn.jsdelivr.net/gh/jdecked/twemoji@*/assets/svg/*.svg", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36"><circle cx="18" cy="18" r="18" /></svg>',
    })
  );
  await signInAsVerifiedUser(page);
  const name = uniqueProjectName("project-emoji");
  await page.goto("/projects");
  await page.getByRole("button", { name: "Create project", exact: true }).click();
  const create = page.getByRole("dialog", { name: "New project" });
  const createName = create.getByRole("textbox", { name: "Name", exact: true });
  await createName.fill(name);
  const createIcon = create.getByRole("button", { name: "Project icon" });
  await expect(createIcon.locator("svg.lucide-folder-kanban")).toBeVisible();
  const createIconBox = (await createIcon.boundingBox())!;
  expect(createIconBox.y + createIconBox.height).toBeLessThan((await createName.boundingBox())!.y);
  await createIcon.click();
  const emojiSearch = page.getByRole("searchbox", { name: "Search emoji" });
  await expect(emojiSearch).toBeFocused();
  await emojiSearch.fill(":rocket:");
  await page.getByRole("button", { name: /Insert :rocket:/ }).click();
  await expect(createIcon).toBeFocused();
  await expectEmojiImage(createIcon, "1f680");
  await create.getByRole("button", { name: "Create project", exact: true }).click();

  const project = page.getByRole("link", { name, exact: true });
  const rowIcon = page.getByRole("button", { name: `Project icon for ${name}` });
  await expectEmojiImage(rowIcon, "1f680");
  await page.reload();
  await expectEmojiImage(rowIcon, "1f680");

  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const iconBox = (await rowIcon.boundingBox())!;
    const nameBox = (await project.boundingBox())!;
    expect(iconBox.x + iconBox.width).toBeLessThan(nameBox.x);
    expect(iconBox.y).toBeLessThan(nameBox.y + nameBox.height);
    expect(nameBox.y).toBeLessThan(iconBox.y + iconBox.height);
  }
  await rowIcon.click();
  await page.getByRole("button", { name: "Use folder" }).click();
  await expect(rowIcon.locator("svg.lucide-folder-kanban")).toBeVisible();

  const projectPath = await project.getAttribute("href");
  const projectId = projectPath!.split("/").at(-1)!;
  await prisma.project.update({
    where: { id: projectId },
    data: { description: "Updated from another tab" },
  });
  await rowIcon.press("Enter");
  await expect(emojiSearch).toBeFocused();
  await emojiSearch.fill(":sparkles:");
  await page.getByRole("button", { name: /Insert :sparkles:/ }).click();
  await expectEmojiImage(rowIcon, "2728");
  await expect(page.getByText("Updated from another tab")).toBeVisible();
  await expect(page).toHaveURL(/\/projects(?:\?.*)?$/);

  await page.getByRole("button", { name: `Edit project ${name}` }).click();
  const edit = page.getByRole("dialog", { name: "Edit project" });
  await expect(edit.getByRole("status")).toHaveText("Selected emoji ✨");
  const editIcon = edit.getByRole("button", { name: "Project icon" });
  const editIconBox = (await editIcon.boundingBox())!;
  const editName = edit.getByRole("textbox", { name: "Name", exact: true });
  expect(editIconBox.y + editIconBox.height).toBeLessThan((await editName.boundingBox())!.y);
  await editIcon.click();
  await emojiSearch.fill(":seedling:");
  await page.getByRole("button", { name: /Insert :seedling:/ }).click();
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expectEmojiImage(rowIcon, "1f331");

  const endpoint = `/api${projectPath}`;
  const invalidIcon = await page.request.patch(endpoint, { data: { name, icon: "🚀🌱" } });
  expect(invalidIcon.status()).toBe(400);
  const legacyEdit = await page.request.patch(endpoint, { data: { name } });
  expect(legacyEdit.ok()).toBe(true);
  expect((await legacyEdit.json()).project.icon).toBe("🌱");

  await project.click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: `Project settings: ${name}` });
  await expect(settings.getByRole("group", { name: "Project icon" }).getByRole("status"))
    .toHaveText("Selected emoji 🌱");
  const settingsIcon = settings.getByRole("button", { name: "Project icon" });
  await settingsIcon.click();
  await expect(emojiSearch).toBeFocused();
  await emojiSearch.fill(":rocket:");
  await settings.getByRole("button", { name: /Insert :rocket:/ }).click();
  await expect(settings.getByRole("group", { name: "Project icon" }).getByRole("status"))
    .toHaveText("Selected emoji 🚀");
  await settingsIcon.click();
  await settings.getByRole("button", { name: "Use folder" }).click();
  await settings.getByRole("button", { name: "Save changes" }).click();
  await expect(settings).toBeHidden();
  await page.goto("/projects");
  await expect(rowIcon.locator("svg.lucide-folder-kanban")).toBeVisible();
});
