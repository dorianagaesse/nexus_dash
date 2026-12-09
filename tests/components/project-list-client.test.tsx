// @vitest-environment jsdom

import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, test, vi } from "vitest";

import { ProjectListClient } from "@/app/projects/project-list-client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const sampleProject = {
  id: "project-1",
  role: "owner",
  name: "Launch Platform",
  description: "Core infrastructure and dashboard tools.",
  icon: null,
  updatedAt: "2026-12-08T10:00:00.000Z",
  updatedAtLabel: "Dec 8, 2026",
  taskCompletion: { total: 5, completed: 3 },
  resourceCount: 2,
} satisfies ComponentProps<typeof ProjectListClient>["projects"][number];

describe("ProjectListClient", () => {
  let container: HTMLDivElement;
  let root: Root;

  async function renderProject(project: ComponentProps<typeof ProjectListClient>["projects"][number] = sampleProject) {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <ProjectListClient projects={[project]} onUpdateProject={vi.fn()} onUpdateIcon={vi.fn()} onDeleteProject={vi.fn()} />
      );
    });
  }

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  async function openEditDialog() {
    const editButton = container.querySelector<HTMLButtonElement>('[aria-label="Edit project Launch Platform"]');
    expect(editButton).not.toBeNull();
    await act(async () => editButton!.click());
    return document.body.querySelector<HTMLElement>('[role="dialog"]')!;
  }

  function findButton(dialog: HTMLElement, label: string) {
    return Array.from(dialog.querySelectorAll("button")).find((button) => button.textContent?.trim() === label);
  }

  async function renameDraft(dialog: HTMLElement, name: string) {
    const input = dialog.querySelector<HTMLInputElement>(`#name-${sampleProject.id}`)!;
    const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    await act(async () => {
      setValue?.call(input, name);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  test("links to the project and displays completion without owner actions for a viewer", async () => {
    await renderProject({ ...sampleProject, role: "viewer" });

    expect(container.querySelector("h2")?.textContent).toContain(sampleProject.name);
    expect(container.querySelector("h2")?.closest("a")?.getAttribute("href")).toBe("/projects/project-1");
    expect(container.textContent).toContain(sampleProject.description);
    expect(container.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow")).toBe("60");
    expect(container.querySelectorAll("button")).toHaveLength(0);
  });

  test("styles Cancel as secondary and disables Save changes for a clean draft", async () => {
    await renderProject();
    const dialog = await openEditDialog();

    expect(findButton(dialog, "Cancel")?.className).toContain("bg-secondary");
    expect(findButton(dialog, "Save changes")?.disabled).toBe(true);
  });

  test("falls back to the folder when a saved emoji image fails to load", async () => {
    await renderProject({ ...sampleProject, icon: "🚀" });
    const icon = container.querySelector('button[aria-label="Project icon for Launch Platform"]');
    const emoji = icon?.querySelector("img");
    expect(emoji?.getAttribute("src")).toMatch(/\/1f680\.svg$/);

    await act(async () => emoji?.dispatchEvent(new Event("error")));

    expect(icon?.querySelector("img")).toBeNull();
    expect(icon?.querySelector("svg.lucide-folder-kanban")).not.toBeNull();
  });

  test("enables the primary Save changes button when the draft changes", async () => {
    await renderProject();
    const dialog = await openEditDialog();
    await renameDraft(dialog, "Updated Project Name");

    const saveButton = findButton(dialog, "Save changes");
    expect(saveButton?.disabled).toBe(false);
    expect(saveButton?.className).toContain("bg-primary");
  });

  test("discards changes when Cancel closes the edit dialog", async () => {
    await renderProject();
    const dialog = await openEditDialog();
    await renameDraft(dialog, "Unsaved Name");
    await act(async () => findButton(dialog, "Cancel")!.click());

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    const reopened = await openEditDialog();
    expect(reopened.querySelector<HTMLInputElement>(`#name-${sampleProject.id}`)?.value).toBe(sampleProject.name);
  });
});
