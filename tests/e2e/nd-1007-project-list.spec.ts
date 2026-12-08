import { expect, test } from "@playwright/test";

import { prisma } from "../../lib/prisma";
import { signInAsVerifiedUser } from "./helpers/auth-helpers";
import { createProjectFromProjectsPage, uniqueProjectName } from "./helpers/project-helpers";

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
