"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireVerifiedSessionUserIdFromServer } from "@/lib/auth/server-guard";
import { logServerError } from "@/lib/observability/logger";
import {
  createProject,
  deleteProject,
  updateProject,
  updateProjectIcon,
} from "@/lib/services/project-service";

const PROJECTS_PATH = "/projects";
const MIN_NAME_LENGTH = 2;

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  if (typeof value !== "string") {
    return "";
  }
  return value.trim();
}

function redirectWithStatus(status: string): never {
  redirect(`${PROJECTS_PATH}?status=${status}`);
}

function redirectWithError(error: string): never {
  redirect(`${PROJECTS_PATH}?error=${error}`);
}

export async function createProjectAction(formData: FormData): Promise<void> {
  const actorUserId = await requireVerifiedSessionUserIdFromServer();

  const name = readText(formData, "name");
  const descriptionText = readText(formData, "description");

  if (name.length < MIN_NAME_LENGTH) {
    redirectWithError("name-too-short");
  }

  try {
    await createProject({
      actorUserId,
      name,
      description: descriptionText.length > 0 ? descriptionText : null,
      icon: formData.get("icon") ?? undefined,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "invalid-project-icon") {
      redirectWithError(error.message);
    }
    logServerError("createProjectAction", error);
    redirectWithError("create-failed");
  }

  revalidatePath(PROJECTS_PATH);
  redirectWithStatus("created");
}

export async function updateProjectAction(formData: FormData): Promise<void> {
  const actorUserId = await requireVerifiedSessionUserIdFromServer();

  const projectId = readText(formData, "projectId");
  const name = readText(formData, "name");
  const descriptionText = readText(formData, "description");

  if (!projectId) {
    redirectWithError("missing-project-id");
  }

  if (name.length < MIN_NAME_LENGTH) {
    redirectWithError("name-too-short");
  }

  try {
    await updateProject({
      actorUserId,
      projectId,
      name,
      description: descriptionText.length > 0 ? descriptionText : null,
      icon: formData.get("icon") ?? undefined,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "invalid-project-icon") {
      redirectWithError(error.message);
    }
    logServerError("updateProjectAction", error);
    redirectWithError("update-failed");
  }

  revalidatePath(PROJECTS_PATH);
  redirectWithStatus("updated");
}

export async function deleteProjectAction(formData: FormData): Promise<void> {
  const actorUserId = await requireVerifiedSessionUserIdFromServer();

  const projectId = readText(formData, "projectId");

  if (!projectId) {
    redirectWithError("missing-project-id");
  }

  try {
    await deleteProject({ actorUserId, projectId });
  } catch (error) {
    logServerError("deleteProjectAction", error);
    redirectWithError("delete-failed");
  }

  revalidatePath(PROJECTS_PATH);
  redirectWithStatus("deleted");
}

export async function updateProjectIconAction(projectId: string, icon: string | null): Promise<boolean> {
  const actorUserId = await requireVerifiedSessionUserIdFromServer();

  try {
    await updateProjectIcon(actorUserId, projectId, icon);
  } catch (error) {
    logServerError("updateProjectIconAction", error);
    return false;
  }

  revalidatePath(PROJECTS_PATH);
  return true;
}
