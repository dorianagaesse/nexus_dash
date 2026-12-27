import { expect, type Page } from "@playwright/test";

function uniqueSuffix(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function uniqueProjectName(prefix: string): string {
  return `${prefix}-${uniqueSuffix()}`;
}

export async function createProjectFromProjectsPage(
  page: Page,
  projectName: string,
  description = "Smoke test project"
): Promise<void> {
  await page.goto("/projects");

  const createProjectButton = page.getByRole("button", { name: "Create project" }).first();
  const createNameField = page.locator("#create-name");

  await expect(createProjectButton).toBeVisible();
  await createProjectButton.click();

  if (!(await createNameField.isVisible().catch(() => false))) {
    await expect(createProjectButton).toBeVisible();
    await createProjectButton.click();
  }

  await expect(createNameField).toBeVisible();

  await createNameField.fill(projectName);
  await page.locator("#create-description").fill(description);

  const createForm = createNameField.locator("xpath=ancestor::form");
  await createForm.getByRole("button", { name: "Create project" }).click();

  await expect(page).toHaveURL(/\/projects(\?.*)?$/);
  await expect(page.getByRole("heading", { name: projectName })).toBeVisible();
}

export async function openNewestProjectDashboard(
  page: Page,
  projectName: string
): Promise<void> {
  await page.getByRole("region", { name: "Project list" })
    .getByRole("link", { name: projectName, exact: true })
    .click();
  await expect(page).toHaveURL(/\/projects\/[^/?#]+/);
  await expect(page.getByRole("heading", { name: "Kanban board" })).toBeVisible();
}
