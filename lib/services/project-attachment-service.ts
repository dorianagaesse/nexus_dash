import { isTaskAttachmentUploader, isTaskUploadStorageKey, taskUploadStorageOwnerId, taskAttachmentActor, taskAttachmentActorSelect, type TaskAttachmentActor, type TaskAttachmentActorFields } from "@/lib/task-attachment-actor";
import { resolveTaskAttachmentUploader } from "@/lib/services/task-attachment-actor-service";
import {
  createAttachmentSignedUploadUrl,
  deleteAttachmentFile,
  getAttachmentDownloadUrl,
  readAttachmentFile,
  readAttachmentStoredFileMetadata,
  saveAttachmentFile,
} from "@/lib/attachment-storage";
import { prisma } from "@/lib/prisma";
import { RESOURCE_TYPE_CONTEXT_CARD } from "@/lib/resource-type";
import type { AgentScope } from "@/lib/agent-access";
import {
  ATTACHMENT_KIND_FILE,
  ATTACHMENT_KIND_LINK,
  DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_BYTES,
  DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_LABEL,
  isAttachmentKind,
  MAX_ATTACHMENT_FILE_SIZE_LABEL,
  MAX_ATTACHMENT_FILE_SIZE_BYTES,
  normalizeAttachmentUrl,
  resolveAttachmentMimeType,
  UNSUPPORTED_ATTACHMENT_TYPE_ERROR,
} from "@/lib/task-attachment";
import { logServerError } from "@/lib/observability/logger";
import { isAttachmentStorageUnavailableError } from "@/lib/storage/errors";
import {
  requireAgentProjectScopes,
  requireProjectRole,
  type AgentProjectAccessContext,
} from "@/lib/services/project-access-service";
import {
  recordProjectActivityEvent,
  touchProjectActivity,
} from "@/lib/services/project-activity-service";
import { withActorRlsContext } from "@/lib/services/rls-context";
import type { DbClient } from "@/lib/services/rls-context";

import { resolveContextCardMutationActor } from "@/lib/services/context-card-actor-service";

import type { ParsedAttachmentLink } from "@/lib/services/attachment-input-service";

interface ServiceErrorResult {
  ok: false;
  status: number;
  error: string;
}

interface ServiceSuccessResult<T> {
  ok: true;
  data: T;
}

type ServiceResult<T> = ServiceSuccessResult<T> | ServiceErrorResult;

export interface AttachmentResponsePayload {
  id: string;
  kind: string;
  name: string;
  url: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  downloadUrl: string | null;
}

export interface TaskAttachmentResponsePayload extends AttachmentResponsePayload {
  commentId: string | null;
  uploadedBy?: TaskAttachmentActor;
}

export interface AttachmentDownloadPayload {
  mode: "proxy" | "redirect";
  contentType?: string;
  contentDisposition?: string;
  content?: Uint8Array;
  redirectUrl?: string;
}

export interface AttachmentDirectUploadTargetPayload {
  storageKey: string;
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresInSeconds: number;
  maxFileSizeBytes: number;
  maxFileSizeLabel: string;
}

interface DirectUploadInput {
  name: string;
  mimeType: string;
  sizeBytes: number;
}

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  if (typeof value !== "string") {
    return "";
  }
  return value.trim();
}

function createError(status: number, error: string): ServiceErrorResult {
  return { ok: false, status, error };
}

async function resolveUploaderDisplaySnapshot(input: {
  db: DbClient;
  actorUserId: string;
}): Promise<string> {
  const user = await input.db.user.findUnique({
    where: { id: input.actorUserId },
    select: {
      name: true,
      email: true,
      username: true,
      usernameDiscriminator: true,
      avatarSeed: true,
      id: true,
    },
  });
  if (!user) {
    return "Unknown uploader";
  }
  return (
    user.username?.trim() ||
    user.name?.trim() ||
    user.email?.split("@", 1)[0]?.trim() ||
    "Unknown uploader"
  );
}

function normalizeActorUserId(actorUserId: string | null | undefined): string {
  if (typeof actorUserId !== "string") {
    return "";
  }

  return actorUserId.trim();
}

function isPositiveFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function normalizeDirectUploadInput(
  input: DirectUploadInput
): ServiceResult<{
  name: string;
  mimeType: string;
  sizeBytes: number;
}> {
  const normalizedName = input.name.trim() || "file";
  const resolvedMimeType = resolveAttachmentMimeType(input.mimeType, normalizedName);

  if (!isPositiveFiniteNumber(input.sizeBytes)) {
    return createError(400, "File is empty");
  }

  if (input.sizeBytes > DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_BYTES) {
    return createError(
      400,
      `File exceeds ${DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_LABEL} limit`
    );
  }

  if (!resolvedMimeType) {
    return createError(
      400,
      UNSUPPORTED_ATTACHMENT_TYPE_ERROR
    );
  }

  return {
    ok: true,
    data: {
      name: normalizedName,
      mimeType: resolvedMimeType,
      sizeBytes: input.sizeBytes,
    },
  };
}

function buildStoragePrefix(
  uploaderUserId: string,
  projectId: string,
  scope: "task" | "context-card",
  ownerId: string
): string {
  return `v1/${uploaderUserId}/${projectId}/${scope}/${ownerId}/`;
}

function hasExpectedStoragePrefix(
  storageKey: string,
  uploaderUserId: string,
  projectId: string,
  scope: "task" | "context-card",
  ownerId: string
): boolean {
  // Prefix ownership is tied to original uploader key lineage, not current actor.
  return storageKey.startsWith(
    buildStoragePrefix(uploaderUserId, projectId, scope, ownerId)
  );
}

function getAttachmentUploadErrorMessage(error: unknown): string {
  if (isAttachmentStorageUnavailableError(error)) {
    return "Attachment storage is not configured for this environment. Configure STORAGE_PROVIDER=r2 and R2 credentials, then redeploy.";
  }

  return "Failed to upload attachment";
}

function requireAttachmentAgentScopes(input: {
  agentAccess?: AgentProjectAccessContext;
  projectId: string;
  requiredScopes: AgentScope[];
}): ServiceErrorResult | null {
  const scopeAccess = requireAgentProjectScopes({
    agentAccess: input.agentAccess,
    projectId: input.projectId,
    requiredScopes: input.requiredScopes,
  });

  if (scopeAccess.ok) {
    return null;
  }

  return createError(scopeAccess.status, scopeAccess.error);
}

export function mapTaskAttachmentResponse(
  projectId: string,
  taskId: string,
  attachment: TaskAttachmentActorFields & {
    id: string;
    commentId?: string | null;
    kind: string;
    name: string;
    url: string | null;
    mimeType: string | null;
    sizeBytes: number | null;
  }
): TaskAttachmentResponsePayload {
  return {
    ...(taskAttachmentActor(attachment) ? { uploadedBy: taskAttachmentActor(attachment) } : {}),
    id: attachment.id,
    kind: attachment.kind,
    name: attachment.name,
    url: attachment.url,
    mimeType: attachment.mimeType,
    sizeBytes: attachment.sizeBytes,
    commentId: attachment.commentId ?? null,
    downloadUrl:
      attachment.kind === ATTACHMENT_KIND_FILE
        ? `/api/projects/${projectId}/tasks/${taskId}/attachments/${attachment.id}/download`
        : null,
  };
}

async function touchTaskActivity(
  db: DbClient,
  taskId: string,
  actorUserId: string,
  uploader: TaskAttachmentActorFields
) {
  await db.task.update({
    where: { id: taskId },
    data: {
      updatedByUserId: actorUserId,
      updatedByCredentialId: uploader.uploadedByCredentialId ?? null,
      updatedByCredentialLabel: uploader.uploadedByKind === "agent" ? uploader.uploadedByDisplayNameSnapshot : null,
    },
    select: {
      id: true,
    },
  });
}

export function mapContextAttachmentResponse(
  projectId: string,
  cardId: string,
  attachment: {
    id: string;
    kind: string;
    name: string;
    url: string | null;
    mimeType: string | null;
    sizeBytes: number | null;
  }
): AttachmentResponsePayload {
  return {
    ...attachment,
    downloadUrl:
      attachment.kind === ATTACHMENT_KIND_FILE
        ? `/api/projects/${projectId}/context-cards/${cardId}/attachments/${attachment.id}/download`
        : null,
  };
}

export async function createTaskAttachmentsFromDraft(input: {
  actorUserId: string;
  projectId: string;
  taskId: string;
  links: ParsedAttachmentLink[];
  files: File[];
  db?: DbClient;
  agentAccess?: AgentProjectAccessContext;
}): Promise<void> {
  const db = input.db ?? prisma;
  if (!input.links.length && !input.files.length) return;
  const uploader = await resolveTaskAttachmentUploader({ ...input, db });
  if (!uploader.ok) throw new Error(uploader.error);
  const savedStorageKeys: string[] = [];

  try {
    if (input.links.length > 0) {
      await db.taskAttachment.createMany({
        data: input.links.map((link) => ({
          taskId: input.taskId,
          ...uploader.data,
          kind: ATTACHMENT_KIND_LINK,
          name: link.name,
          url: link.url,
        })),
      });
    }

    for (const file of input.files) {
      const storedFile = await saveAttachmentFile({
        scope: "task",
        actorUserId: input.actorUserId,
        projectId: input.projectId,
        ownerId: input.taskId,
        file,
      });
      savedStorageKeys.push(storedFile.storageKey);

      const resolvedMimeType =
        resolveAttachmentMimeType(storedFile.mimeType, storedFile.originalName) ??
        "application/octet-stream";

      await db.taskAttachment.create({
        data: {
          taskId: input.taskId,
          ...uploader.data,
          kind: ATTACHMENT_KIND_FILE,
          name: storedFile.originalName,
          storageKey: storedFile.storageKey,
          mimeType: resolvedMimeType,
          sizeBytes: storedFile.sizeBytes,
        },
      });
    }
  } catch (error) {
    await Promise.all(
      savedStorageKeys.map((storageKey) =>
        deleteAttachmentFile(storageKey).catch((cleanupError) => {
          logServerError("createTaskAttachmentsFromDraft.cleanup", cleanupError);
        })
      )
    );
    throw error;
  }
}

export async function createContextAttachmentsFromDraft(input: {
  actorUserId: string;
  projectId: string;
  cardId: string;
  links: ParsedAttachmentLink[];
  files: File[];
  db?: DbClient;
  uploaderDisplayNameSnapshot?: string;
  uploaderCredentialId?: string | null;
}): Promise<void> {
  const db = input.db ?? prisma;
  const savedStorageKeys: string[] = [];

  const uploaderDisplayNameSnapshot =
    input.uploaderDisplayNameSnapshot ?? "Unknown uploader";

  try {
    if (input.links.length > 0) {
      await db.resourceAttachment.createMany({
        data: input.links.map((link) => ({
          resourceId: input.cardId,
          uploadedByUserId: input.actorUserId,
          uploadedByKind: input.uploaderCredentialId ? "agent" as const : "human" as const,
          uploadedByCredentialId: input.uploaderCredentialId ?? null,
          uploadedByDisplayNameSnapshot: uploaderDisplayNameSnapshot,
          kind: ATTACHMENT_KIND_LINK,
          name: link.name,
          url: link.url,
        })),
      });
    }

    for (const file of input.files) {
      const storedFile = await saveAttachmentFile({
        scope: "context-card",
        actorUserId: input.actorUserId,
        projectId: input.projectId,
        ownerId: input.cardId,
        file,
      });
      savedStorageKeys.push(storedFile.storageKey);

      const resolvedMimeType =
        resolveAttachmentMimeType(storedFile.mimeType, storedFile.originalName) ??
        "application/octet-stream";

      await db.resourceAttachment.create({
        data: {
          resourceId: input.cardId,
          uploadedByUserId: input.actorUserId,
          uploadedByKind: input.uploaderCredentialId ? "agent" : "human",
          uploadedByCredentialId: input.uploaderCredentialId ?? null,
          uploadedByDisplayNameSnapshot: uploaderDisplayNameSnapshot,
          kind: ATTACHMENT_KIND_FILE,
          name: storedFile.originalName,
          storageKey: storedFile.storageKey,
          mimeType: resolvedMimeType,
          sizeBytes: storedFile.sizeBytes,
        },
      });
    }
  } catch (error) {
    await Promise.all(
      savedStorageKeys.map((storageKey) =>
        deleteAttachmentFile(storageKey).catch((cleanupError) => {
          logServerError(
            "createContextAttachmentsFromDraft.cleanup",
            cleanupError
          );
        })
      )
    );
    throw error;
  }
}

export async function createTaskAttachmentFromForm(input: {
  actorUserId: string;
  projectId: string;
  taskId: string;
  formData: FormData;
  agentAccess?: AgentProjectAccessContext;
}): Promise<ServiceResult<AttachmentResponsePayload>> {
  const actorUserId = normalizeActorUserId(input.actorUserId);
  if (!actorUserId) {
    return createError(401, "unauthorized");
  }

  const scopeError = requireAttachmentAgentScopes({ agentAccess: input.agentAccess, projectId: input.projectId, requiredScopes: ["task:write"] });
  if (scopeError) return scopeError;

  return withActorRlsContext(actorUserId, async (db) => {
    const access = await requireProjectRole({
      actorUserId,
      projectId: input.projectId,
      minimumRole: "editor",
      capability: "task:write",
      db,
    });
    if (!access.ok) {
      return createError(access.status, access.error);
    }
    const uploader = await resolveTaskAttachmentUploader({ db, actorUserId, projectId: input.projectId, agentAccess: input.agentAccess });
    if (!uploader.ok) return createError(uploader.status, uploader.error);

    const task = await db.task.findUnique({
      where: { id: input.taskId },
      select: { id: true, projectId: true },
    });

    if (!task || task.projectId !== input.projectId) {
      return createError(404, "Task not found");
    }

    const rawCommentDraft = readText(input.formData, "isCommentDraft");
    if (rawCommentDraft && rawCommentDraft !== "true" && rawCommentDraft !== "false") {
      return createError(400, "Invalid comment draft flag");
    }
    const isCommentDraft = rawCommentDraft === "true";
    const kind = readText(input.formData, "kind");
    if (isCommentDraft && kind !== ATTACHMENT_KIND_FILE) {
      return createError(400, "Comment drafts require a file attachment");
    }

    if (!isAttachmentKind(kind)) {
      return createError(400, "Invalid attachment kind");
    }

    if (kind === ATTACHMENT_KIND_LINK) {
      const rawUrl = readText(input.formData, "url");
      const normalizedUrl = normalizeAttachmentUrl(rawUrl);
      const providedName = readText(input.formData, "name");

      if (!normalizedUrl) {
        return createError(400, "Invalid link URL");
      }

      try {
        const attachment = await db.taskAttachment.create({
          data: {
            taskId: input.taskId,
            ...uploader.data,
            kind: ATTACHMENT_KIND_LINK,
            name: providedName || new URL(normalizedUrl).hostname,
            url: normalizedUrl,
          },
          select: {
            id: true,
            commentId: true,
            kind: true,
            name: true,
            url: true,
            mimeType: true,
            sizeBytes: true,
            ...taskAttachmentActorSelect,
          },
        });

        await touchTaskActivity(db, input.taskId, actorUserId, uploader.data);
        await recordProjectActivityEvent({
          db,
          projectId: input.projectId,
          actorUserId,
          domain: "task",
          action: "updated",
          entityId: input.taskId,
          payload: {
            actor: taskAttachmentActor(uploader.data),
            taskId: input.taskId,
            attachment: mapTaskAttachmentResponse(
              input.projectId,
              input.taskId,
              attachment
            ),
          },
        });

        return {
          ok: true,
          data: mapTaskAttachmentResponse(input.projectId, input.taskId, attachment),
        };
      } catch (error) {
        logServerError("createTaskAttachmentFromForm.link", error);
        return createError(500, "Failed to create attachment");
      }
    }

    const fileEntry = input.formData.get("file");

    if (!(fileEntry instanceof File)) {
      return createError(400, "Missing file");
    }

    if (fileEntry.size <= 0) {
      return createError(400, "File is empty");
    }

    if (fileEntry.size > MAX_ATTACHMENT_FILE_SIZE_BYTES) {
      return createError(400, `File exceeds ${MAX_ATTACHMENT_FILE_SIZE_LABEL} limit`);
    }

    const resolvedFormMimeType = resolveAttachmentMimeType(
      fileEntry.type,
      fileEntry.name
    );
    if (!resolvedFormMimeType) {
      return createError(
        400,
        UNSUPPORTED_ATTACHMENT_TYPE_ERROR
      );
    }

    const providedName = readText(input.formData, "name");
    let storageKey: string | null = null;

    try {
      const storedFile = await saveAttachmentFile({
        scope: "task",
        actorUserId,
        projectId: input.projectId,
        ownerId: taskUploadStorageOwnerId(input.taskId, input.agentAccess?.credentialId),
        file: fileEntry,
      });
      storageKey = storedFile.storageKey;

      const resolvedStoredMimeType =
        resolveAttachmentMimeType(storedFile.mimeType, storedFile.originalName) ??
        resolvedFormMimeType;

      const attachment = await db.taskAttachment.create({
        data: {
          taskId: input.taskId,
          isCommentDraft,
          ...uploader.data,
          kind: ATTACHMENT_KIND_FILE,
          name: providedName || storedFile.originalName,
          storageKey: storedFile.storageKey,
          mimeType: resolvedStoredMimeType,
          sizeBytes: storedFile.sizeBytes,
        },
        select: {
          id: true,
          commentId: true,
          kind: true,
          name: true,
          url: true,
          mimeType: true,
          sizeBytes: true,
          ...taskAttachmentActorSelect,
        },
      });

      if (!isCommentDraft) {
        await touchTaskActivity(db, input.taskId, actorUserId, uploader.data);
        await recordProjectActivityEvent({
          db,
          projectId: input.projectId,
          actorUserId,
          domain: "task",
          action: "updated",
          entityId: input.taskId,
          payload: {
            actor: taskAttachmentActor(uploader.data),
            taskId: input.taskId,
            attachment: mapTaskAttachmentResponse(
              input.projectId,
              input.taskId,
              attachment
            ),
          },
        });
      }

      return {
        ok: true,
        data: mapTaskAttachmentResponse(input.projectId, input.taskId, attachment),
      };
    } catch (error) {
      if (storageKey) {
        await deleteAttachmentFile(storageKey).catch((cleanupError) => {
          logServerError("createTaskAttachmentFromForm.cleanup", cleanupError);
        });
      }

      logServerError("createTaskAttachmentFromForm.file", error);
      return createError(500, getAttachmentUploadErrorMessage(error));
    }
  });
}

export async function createContextAttachmentFromForm(input: {
  actorUserId: string;
  projectId: string;
  cardId: string;
  formData: FormData;
}): Promise<ServiceResult<AttachmentResponsePayload>> {
  const actorUserId = normalizeActorUserId(input.actorUserId);
  if (!actorUserId) {
    return createError(401, "unauthorized");
  }

  return withActorRlsContext(actorUserId, async (db) => {
    const access = await requireProjectRole({
      actorUserId,
      projectId: input.projectId,
      minimumRole: "editor",
      capability: "context:write",
      db,
    });
    if (!access.ok) {
      return createError(access.status, access.error);
    }

    const card = await db.resource.findUnique({
      where: { id: input.cardId },
      select: { id: true, projectId: true, type: true },
    });

    if (
      !card ||
      card.projectId !== input.projectId ||
      card.type !== RESOURCE_TYPE_CONTEXT_CARD
    ) {
      return createError(404, "Context card not found");
    }

    const uploaderDisplayNameSnapshot = await resolveUploaderDisplaySnapshot({
      db,
      actorUserId,
    });

    const kind = readText(input.formData, "kind");

    if (!isAttachmentKind(kind)) {
      return createError(400, "Invalid attachment kind");
    }

    if (kind === ATTACHMENT_KIND_LINK) {
      const rawUrl = readText(input.formData, "url");
      const normalizedUrl = normalizeAttachmentUrl(rawUrl);
      const providedName = readText(input.formData, "name");

      if (!normalizedUrl) {
        return createError(400, "Invalid link URL");
      }

      try {
        const attachment = await db.resourceAttachment.create({
          data: {
            resourceId: input.cardId,
            uploadedByUserId: actorUserId,
            uploadedByKind: "human",
            uploadedByDisplayNameSnapshot: uploaderDisplayNameSnapshot,
            kind: ATTACHMENT_KIND_LINK,
            name: providedName || new URL(normalizedUrl).hostname,
            url: normalizedUrl,
          },
          select: {
            id: true,
            kind: true,
            name: true,
            url: true,
            mimeType: true,
            sizeBytes: true,
          },
        });

        await touchProjectActivity({ db, projectId: input.projectId });

        return {
          ok: true,
          data: mapContextAttachmentResponse(
            input.projectId,
            input.cardId,
            attachment
          ),
        };
      } catch (error) {
        logServerError("createContextAttachmentFromForm.link", error);
        return createError(500, "Failed to create attachment");
      }
    }

    const fileEntry = input.formData.get("file");

    if (!(fileEntry instanceof File)) {
      return createError(400, "Missing file");
    }

    if (fileEntry.size <= 0) {
      return createError(400, "File is empty");
    }

    if (fileEntry.size > MAX_ATTACHMENT_FILE_SIZE_BYTES) {
      return createError(400, `File exceeds ${MAX_ATTACHMENT_FILE_SIZE_LABEL} limit`);
    }

    const resolvedFormMimeType = resolveAttachmentMimeType(
      fileEntry.type,
      fileEntry.name
    );
    if (!resolvedFormMimeType) {
      return createError(
        400,
        UNSUPPORTED_ATTACHMENT_TYPE_ERROR
      );
    }

    const providedName = readText(input.formData, "name");
    let storageKey: string | null = null;

    try {
      const storedFile = await saveAttachmentFile({
        scope: "context-card",
        actorUserId,
        projectId: input.projectId,
        ownerId: input.cardId,
        file: fileEntry,
      });
      storageKey = storedFile.storageKey;

      const resolvedStoredMimeType =
        resolveAttachmentMimeType(storedFile.mimeType, storedFile.originalName) ??
        resolvedFormMimeType;

      const attachment = await db.resourceAttachment.create({
        data: {
          resourceId: input.cardId,
          uploadedByUserId: actorUserId,
          uploadedByKind: "human",
          uploadedByDisplayNameSnapshot: uploaderDisplayNameSnapshot,
          kind: ATTACHMENT_KIND_FILE,
          name: providedName || storedFile.originalName,
          storageKey: storedFile.storageKey,
          mimeType: resolvedStoredMimeType,
          sizeBytes: storedFile.sizeBytes,
        },
        select: {
          id: true,
          kind: true,
          name: true,
          url: true,
          mimeType: true,
          sizeBytes: true,
        },
      });

      await touchProjectActivity({ db, projectId: input.projectId });

      return {
        ok: true,
        data: mapContextAttachmentResponse(input.projectId, input.cardId, attachment),
      };
    } catch (error) {
      if (storageKey) {
        await deleteAttachmentFile(storageKey).catch((cleanupError) => {
          logServerError("createContextAttachmentFromForm.cleanup", cleanupError);
        });
      }

      logServerError("createContextAttachmentFromForm.file", error);
      return createError(500, getAttachmentUploadErrorMessage(error));
    }
  });
}

export async function createTaskAttachmentUploadTarget(input: {
  actorUserId: string;
  projectId: string;
  taskId: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  agentAccess?: AgentProjectAccessContext;
}): Promise<ServiceResult<{ upload: AttachmentDirectUploadTargetPayload }>> {
  const actorUserId = normalizeActorUserId(input.actorUserId);
  if (!actorUserId) {
    return createError(401, "unauthorized");
  }

  const agentScopeError = requireAttachmentAgentScopes({
    agentAccess: input.agentAccess,
    projectId: input.projectId,
    requiredScopes: ["task:write"],
  });
  if (agentScopeError) {
    return agentScopeError;
  }

  return withActorRlsContext(actorUserId, async (db) => {
    const access = await requireProjectRole({
      actorUserId,
      projectId: input.projectId,
      minimumRole: "editor",
      capability: "task:write",
      db,
    });
    if (!access.ok) {
      return createError(access.status, access.error);
    }

    const task = await db.task.findUnique({
      where: { id: input.taskId },
      select: { id: true, projectId: true },
    });

    if (!task || task.projectId !== input.projectId) {
      return createError(404, "Task not found");
    }

    const normalizedUpload = normalizeDirectUploadInput({
      name: input.name,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    });

    if (!normalizedUpload.ok) {
      return normalizedUpload;
    }

    try {
      const signedUpload = await createAttachmentSignedUploadUrl({
        scope: "task",
        actorUserId,
        projectId: input.projectId,
        ownerId: taskUploadStorageOwnerId(input.taskId, input.agentAccess?.credentialId),
        originalName: normalizedUpload.data.name,
        mimeType: normalizedUpload.data.mimeType,
        sizeBytes: normalizedUpload.data.sizeBytes,
      });

      if (!signedUpload) {
        return createError(
          400,
          "Direct upload is not available for the current storage provider."
        );
      }

      return {
        ok: true,
        data: {
          upload: {
            ...signedUpload,
            maxFileSizeBytes: DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_BYTES,
            maxFileSizeLabel: DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_LABEL,
          },
        },
      };
    } catch (error) {
      logServerError("createTaskAttachmentUploadTarget", error);
      return createError(500, getAttachmentUploadErrorMessage(error));
    }
  });
}

export async function finalizeTaskAttachmentDirectUpload(input: {
  actorUserId: string;
  projectId: string;
  taskId: string;
  isCommentDraft?: unknown;
  storageKey: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  agentAccess?: AgentProjectAccessContext;
}): Promise<ServiceResult<AttachmentResponsePayload>> {
  if (input.isCommentDraft !== undefined && typeof input.isCommentDraft !== "boolean") {
    return createError(400, "Invalid comment draft flag");
  }
  const isCommentDraft = input.isCommentDraft === true;
  const actorUserId = normalizeActorUserId(input.actorUserId);
  if (!actorUserId) {
    return createError(401, "unauthorized");
  }

  const agentScopeError = requireAttachmentAgentScopes({
    agentAccess: input.agentAccess,
    projectId: input.projectId,
    requiredScopes: ["task:write"],
  });
  if (agentScopeError) {
    return agentScopeError;
  }

  return withActorRlsContext(actorUserId, async (db) => {
    const access = await requireProjectRole({
      actorUserId,
      projectId: input.projectId,
      minimumRole: "editor",
      capability: "task:write",
      db,
    });
    if (!access.ok) {
      return createError(access.status, access.error);
    }
    const uploader = await resolveTaskAttachmentUploader({ db, actorUserId, projectId: input.projectId, agentAccess: input.agentAccess });
    if (!uploader.ok) return createError(uploader.status, uploader.error);

    const task = await db.task.findUnique({
      where: { id: input.taskId },
      select: { id: true, projectId: true },
    });

    if (!task || task.projectId !== input.projectId) {
      return createError(404, "Task not found");
    }

    const normalizedStorageKey = input.storageKey.trim();
    if (
      !isTaskUploadStorageKey(normalizedStorageKey, actorUserId, input.projectId, input.taskId, input.agentAccess?.credentialId)
    ) {
      return createError(400, "Invalid storage key");
    }

    const normalizedUpload = normalizeDirectUploadInput({
      name: input.name,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    });

    if (!normalizedUpload.ok) {
      return normalizedUpload;
    }

    // Serialize finalization and cleanup of the same object, including retries.
    await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${normalizedStorageKey}, 0))`;
    if (await db.taskAttachment.findFirst({ where: { storageKey: normalizedStorageKey }, select: { id: true } })) {
      return createError(409, "Upload already finalized");
    }

    try {
      const metadata = await readAttachmentStoredFileMetadata(normalizedStorageKey);
      if (!metadata) {
        return createError(404, "Uploaded file not found");
      }

      const resolvedSizeBytes = metadata.sizeBytes ?? normalizedUpload.data.sizeBytes;
      const resolvedMimeType =
        resolveAttachmentMimeType(metadata.mimeType, normalizedUpload.data.name) ??
        normalizedUpload.data.mimeType;

      if (resolvedSizeBytes <= 0) {
        await deleteAttachmentFile(normalizedStorageKey).catch((cleanupError) => {
          logServerError("finalizeTaskAttachmentDirectUpload.cleanup", cleanupError);
        });
        return createError(400, "File is empty");
      }

      if (resolvedSizeBytes > DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_BYTES) {
        await deleteAttachmentFile(normalizedStorageKey).catch((cleanupError) => {
          logServerError("finalizeTaskAttachmentDirectUpload.cleanup", cleanupError);
        });
        return createError(
          400,
          `File exceeds ${DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_LABEL} limit`
        );
      }

      if (!resolveAttachmentMimeType(resolvedMimeType, normalizedUpload.data.name)) {
        await deleteAttachmentFile(normalizedStorageKey).catch((cleanupError) => {
          logServerError("finalizeTaskAttachmentDirectUpload.cleanup", cleanupError);
        });
        return createError(
          400,
          UNSUPPORTED_ATTACHMENT_TYPE_ERROR
        );
      }

      const attachment = await db.taskAttachment.create({
        data: {
          taskId: input.taskId,
          isCommentDraft,
          ...uploader.data,
          kind: ATTACHMENT_KIND_FILE,
          name: normalizedUpload.data.name,
          storageKey: normalizedStorageKey,
          mimeType: resolvedMimeType,
          sizeBytes: resolvedSizeBytes,
        },
        select: {
          id: true,
          commentId: true,
          kind: true,
          name: true,
          url: true,
          mimeType: true,
          sizeBytes: true,
          ...taskAttachmentActorSelect,
        },
      });

      if (!isCommentDraft) {
        await touchTaskActivity(db, input.taskId, actorUserId, uploader.data);
        await recordProjectActivityEvent({
          db,
          projectId: input.projectId,
          actorUserId,
          domain: "task",
          action: "updated",
          entityId: input.taskId,
          payload: {
            actor: taskAttachmentActor(uploader.data),
            taskId: input.taskId,
            attachment: mapTaskAttachmentResponse(
              input.projectId,
              input.taskId,
              attachment
            ),
          },
        });
      }

      return {
        ok: true,
        data: mapTaskAttachmentResponse(input.projectId, input.taskId, attachment),
      };
    } catch (error) {
      await deleteAttachmentFile(normalizedStorageKey).catch((cleanupError) => {
        logServerError("finalizeTaskAttachmentDirectUpload.cleanup", cleanupError);
      });
      logServerError("finalizeTaskAttachmentDirectUpload", error);
      return createError(500, "Failed to upload attachment");
    }
  }, { forceTransaction: true });
}

export async function createContextAttachmentUploadTarget(input: {
  actorUserId: string;
  projectId: string;
  cardId: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  agentAccess?: AgentProjectAccessContext;
}): Promise<ServiceResult<{ upload: AttachmentDirectUploadTargetPayload }>> {
  const actorUserId = normalizeActorUserId(input.actorUserId);
  if (!actorUserId) {
    return createError(401, "unauthorized");
  }

  const agentScopeError = requireAttachmentAgentScopes({
    agentAccess: input.agentAccess,
    projectId: input.projectId,
    requiredScopes: ["context:write"],
  });
  if (agentScopeError) {
    return agentScopeError;
  }

  return withActorRlsContext(actorUserId, async (db) => {
    const access = await requireProjectRole({
      actorUserId,
      projectId: input.projectId,
      minimumRole: "editor",
      capability: "context:write",
      db,
    });
    if (!access.ok) {
      return createError(access.status, access.error);
    }

    const card = await db.resource.findUnique({
      where: { id: input.cardId },
      select: { id: true, projectId: true, type: true },
    });

    if (
      !card ||
      card.projectId !== input.projectId ||
      card.type !== RESOURCE_TYPE_CONTEXT_CARD
    ) {
      return createError(404, "Context card not found");
    }

    if (input.agentAccess) {
      const uploader = await resolveContextCardMutationActor({
        db, actorUserId, projectId: input.projectId, agentAccess: input.agentAccess,
      });
      if (!uploader.ok) return createError(uploader.status, uploader.error);
    }

    const normalizedUpload = normalizeDirectUploadInput({
      name: input.name,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    });

    if (!normalizedUpload.ok) {
      return normalizedUpload;
    }

    try {
      const signedUpload = await createAttachmentSignedUploadUrl({
        scope: "context-card",
        actorUserId,
        projectId: input.projectId,
        ownerId: input.cardId,
        originalName: normalizedUpload.data.name,
        mimeType: normalizedUpload.data.mimeType,
        sizeBytes: normalizedUpload.data.sizeBytes,
      });

      if (!signedUpload) {
        return createError(
          400,
          "Direct upload is not available for the current storage provider."
        );
      }

      return {
        ok: true,
        data: {
          upload: {
            ...signedUpload,
            maxFileSizeBytes: DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_BYTES,
            maxFileSizeLabel: DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_LABEL,
          },
        },
      };
    } catch (error) {
      logServerError("createContextAttachmentUploadTarget", error);
      return createError(500, getAttachmentUploadErrorMessage(error));
    }
  });
}

async function lockAndFindContextAttachment(db: DbClient, storageKey: string) {
  // Hold the same lock through the database write or storage deletion.
  await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${storageKey}, 0))`;
  return db.resourceAttachment.findFirst({ where: { storageKey }, select: { id: true } });
}

export async function finalizeContextAttachmentDirectUpload(input: {
  actorUserId: string;
  projectId: string;
  cardId: string;
  storageKey: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  agentAccess?: AgentProjectAccessContext;
}): Promise<ServiceResult<AttachmentResponsePayload>> {
  const actorUserId = normalizeActorUserId(input.actorUserId);
  if (!actorUserId) {
    return createError(401, "unauthorized");
  }

  const agentScopeError = requireAttachmentAgentScopes({
    agentAccess: input.agentAccess,
    projectId: input.projectId,
    requiredScopes: ["context:write"],
  });
  if (agentScopeError) {
    return agentScopeError;
  }

  return withActorRlsContext(actorUserId, async (db) => {
    const access = await requireProjectRole({
      actorUserId,
      projectId: input.projectId,
      minimumRole: "editor",
      capability: "context:write",
      db,
    });
    if (!access.ok) {
      return createError(access.status, access.error);
    }

    const card = await db.resource.findUnique({
      where: { id: input.cardId },
      select: { id: true, projectId: true, type: true },
    });

    if (
      !card ||
      card.projectId !== input.projectId ||
      card.type !== RESOURCE_TYPE_CONTEXT_CARD
    ) {
      return createError(404, "Context card not found");
    }

    const normalizedStorageKey = input.storageKey.trim();
    if (
      !hasExpectedStoragePrefix(
        normalizedStorageKey,
        actorUserId,
        input.projectId,
        "context-card",
        input.cardId
      )
    ) {
      return createError(400, "Invalid storage key");
    }

    const normalizedUpload = normalizeDirectUploadInput({
      name: input.name,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    });

    if (!normalizedUpload.ok) {
      return normalizedUpload;
    }

    const agentUploader = input.agentAccess
      ? await resolveContextCardMutationActor({
          db, actorUserId, projectId: input.projectId, agentAccess: input.agentAccess,
        })
      : null;
    if (agentUploader && !agentUploader.ok) {
      return createError(agentUploader.status, agentUploader.error);
    }
    const uploaderDisplayNameSnapshot = agentUploader?.ok
      ? agentUploader.actor.displayNameSnapshot
      : await resolveUploaderDisplaySnapshot({ db, actorUserId });

    if (await lockAndFindContextAttachment(db, normalizedStorageKey)) {
      return createError(409, "Upload already finalized");
    }

    try {
      const metadata = await readAttachmentStoredFileMetadata(normalizedStorageKey);
      if (!metadata) {
        return createError(404, "Uploaded file not found");
      }

      const resolvedSizeBytes = metadata.sizeBytes ?? normalizedUpload.data.sizeBytes;
      const resolvedMimeType =
        resolveAttachmentMimeType(metadata.mimeType, normalizedUpload.data.name) ??
        normalizedUpload.data.mimeType;

      if (resolvedSizeBytes <= 0) {
        await deleteAttachmentFile(normalizedStorageKey).catch((cleanupError) => {
          logServerError("finalizeContextAttachmentDirectUpload.cleanup", cleanupError);
        });
        return createError(400, "File is empty");
      }

      if (resolvedSizeBytes > DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_BYTES) {
        await deleteAttachmentFile(normalizedStorageKey).catch((cleanupError) => {
          logServerError("finalizeContextAttachmentDirectUpload.cleanup", cleanupError);
        });
        return createError(
          400,
          `File exceeds ${DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_LABEL} limit`
        );
      }

      if (!resolveAttachmentMimeType(resolvedMimeType, normalizedUpload.data.name)) {
        await deleteAttachmentFile(normalizedStorageKey).catch((cleanupError) => {
          logServerError("finalizeContextAttachmentDirectUpload.cleanup", cleanupError);
        });
        return createError(
          400,
          UNSUPPORTED_ATTACHMENT_TYPE_ERROR
        );
      }

      const attachment = await db.resourceAttachment.create({
        data: {
          resourceId: input.cardId,
          uploadedByUserId: actorUserId,
          uploadedByKind: agentUploader?.ok ? "agent" : "human",
          uploadedByCredentialId: agentUploader?.ok ? agentUploader.actor.credentialId : null,
          uploadedByDisplayNameSnapshot: uploaderDisplayNameSnapshot,
          kind: ATTACHMENT_KIND_FILE,
          name: normalizedUpload.data.name,
          storageKey: normalizedStorageKey,
          mimeType: resolvedMimeType,
          sizeBytes: resolvedSizeBytes,
        },
        select: {
          id: true,
          kind: true,
          name: true,
          url: true,
          mimeType: true,
          sizeBytes: true,
        },
      });

      await touchProjectActivity({ db, projectId: input.projectId });

      return {
        ok: true,
        data: mapContextAttachmentResponse(input.projectId, input.cardId, attachment),
      };
    } catch (error) {
      await deleteAttachmentFile(normalizedStorageKey).catch((cleanupError) => {
        logServerError("finalizeContextAttachmentDirectUpload.cleanup", cleanupError);
      });
      logServerError("finalizeContextAttachmentDirectUpload", error);
      return createError(500, "Failed to upload attachment");
    }
  }, { forceTransaction: true });
}

export async function cleanupTaskDirectUploadObject(input: {
  actorUserId: string;
  projectId: string;
  taskId: string;
  storageKey: string;
  agentAccess?: AgentProjectAccessContext;
}): Promise<ServiceResult<{ ok: true }>> {
  const actorUserId = normalizeActorUserId(input.actorUserId);
  if (!actorUserId) {
    return createError(401, "unauthorized");
  }

  const agentScopeError = requireAttachmentAgentScopes({
    agentAccess: input.agentAccess,
    projectId: input.projectId,
    requiredScopes: ["task:write"],
  });
  if (agentScopeError) {
    return agentScopeError;
  }

  return withActorRlsContext(actorUserId, async (db) => {
    const access = await requireProjectRole({
      actorUserId,
      projectId: input.projectId,
      minimumRole: "editor",
      capability: "task:write",
      db,
    });
    if (!access.ok) {
      return createError(access.status, access.error);
    }

    const task = await db.task.findUnique({
      where: { id: input.taskId },
      select: { id: true, projectId: true },
    });

    if (!task || task.projectId !== input.projectId) {
      return createError(404, "Task not found");
    }

    const normalizedStorageKey = input.storageKey.trim();
    if (
      !isTaskUploadStorageKey(normalizedStorageKey, actorUserId, input.projectId, input.taskId, input.agentAccess?.credentialId)
    ) {
      return createError(400, "Invalid storage key");
    }

    // Serialize finalization and cleanup of the same object, including retries.
    await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${normalizedStorageKey}, 0))`;
    if (await db.taskAttachment.findFirst({ where: { storageKey: normalizedStorageKey }, select: { id: true } })) {
      return createError(409, "Upload already finalized");
    }

    try {
      await deleteAttachmentFile(normalizedStorageKey).catch((error) => {
        logServerError("cleanupTaskDirectUploadObject.cleanup", error);
      });

      return {
        ok: true,
        data: { ok: true },
      };
    } catch (error) {
      logServerError("cleanupTaskDirectUploadObject", error);
      return createError(500, "Failed to cleanup uploaded file");
    }
  }, { forceTransaction: true });
}

export async function cleanupContextDirectUploadObject(input: {
  actorUserId: string;
  projectId: string;
  cardId: string;
  storageKey: string;
  agentAccess?: AgentProjectAccessContext;
}): Promise<ServiceResult<{ ok: true }>> {
  const actorUserId = normalizeActorUserId(input.actorUserId);
  if (!actorUserId) {
    return createError(401, "unauthorized");
  }

  const agentScopeError = requireAttachmentAgentScopes({
    agentAccess: input.agentAccess,
    projectId: input.projectId,
    requiredScopes: ["context:write"],
  });
  if (agentScopeError) {
    return agentScopeError;
  }

  return withActorRlsContext(actorUserId, async (db) => {
    const access = await requireProjectRole({
      actorUserId,
      projectId: input.projectId,
      minimumRole: "editor",
      capability: "context:write",
      db,
    });
    if (!access.ok) {
      return createError(access.status, access.error);
    }

    const card = await db.resource.findUnique({
      where: { id: input.cardId },
      select: { id: true, projectId: true, type: true },
    });

    if (
      !card ||
      card.projectId !== input.projectId ||
      card.type !== RESOURCE_TYPE_CONTEXT_CARD
    ) {
      return createError(404, "Context card not found");
    }

    const normalizedStorageKey = input.storageKey.trim();
    if (
      !hasExpectedStoragePrefix(
        normalizedStorageKey,
        actorUserId,
        input.projectId,
        "context-card",
        input.cardId
      )
    ) {
      return createError(400, "Invalid storage key");
    }

    if (await lockAndFindContextAttachment(db, normalizedStorageKey)) {
      return createError(409, "Upload already finalized");
    }

    try {
      await deleteAttachmentFile(normalizedStorageKey).catch((error) => {
        logServerError("cleanupContextDirectUploadObject.cleanup", error);
      });

      return {
        ok: true,
        data: { ok: true },
      };
    } catch (error) {
      logServerError("cleanupContextDirectUploadObject", error);
      return createError(500, "Failed to cleanup uploaded file");
    }
  }, { forceTransaction: true });
}

export async function deleteTaskAttachmentForProject(input: {
  actorUserId: string;
  projectId: string;
  taskId: string;
  attachmentId: string;
  agentAccess?: AgentProjectAccessContext;
}): Promise<ServiceResult<{ ok: true }>> {
  const actorUserId = normalizeActorUserId(input.actorUserId);
  if (!actorUserId) {
    return createError(401, "unauthorized");
  }

  const agentScopeError = requireAttachmentAgentScopes({
    agentAccess: input.agentAccess,
    projectId: input.projectId,
    requiredScopes: ["task:write"],
  });
  if (agentScopeError) {
    return agentScopeError;
  }

  return withActorRlsContext(actorUserId, async (db) => {
    const access = await requireProjectRole({
      actorUserId,
      projectId: input.projectId,
      minimumRole: "editor",
      capability: "task:write",
      db,
    });
    if (!access.ok) {
      return createError(access.status, access.error);
    }
    const uploader = await resolveTaskAttachmentUploader({ db, actorUserId, projectId: input.projectId, agentAccess: input.agentAccess });
    if (!uploader.ok) return createError(uploader.status, uploader.error);

    try {
      const attachment = await db.taskAttachment.findUnique({
        where: { id: input.attachmentId },
        select: {
          id: true,
          kind: true,
          storageKey: true,
          ...taskAttachmentActorSelect,
          commentId: true,
          isCommentDraft: true,
          task: {
            select: {
              id: true,
              projectId: true,
            },
          },
        },
      });

      if (
        !attachment ||
        attachment.task.id !== input.taskId ||
        attachment.task.projectId !== input.projectId
      ) {
        return createError(404, "Attachment not found");
      }

      const isUploader = isTaskAttachmentUploader(attachment, actorUserId, input.agentAccess?.credentialId);
      const isHumanOwner = access.role === "owner" && !input.agentAccess;
      if (!isHumanOwner && (!isUploader || attachment.commentId !== null)) {
        return createError(403, "forbidden");
      }

      if (
        attachment.kind === ATTACHMENT_KIND_FILE &&
        attachment.storageKey &&
        !hasExpectedStoragePrefix(
          attachment.storageKey,
          attachment.uploadedByUserId,
          input.projectId,
          "task",
          input.taskId
        )
      ) {
        return createError(404, "Attachment not found");
      }

      await db.taskAttachment.delete({
        where: { id: attachment.id },
      });

      if (!attachment.isCommentDraft) {
        await touchTaskActivity(db, input.taskId, actorUserId, uploader.data);
        await recordProjectActivityEvent({
          db,
          projectId: input.projectId,
          actorUserId,
          domain: "task",
          action: "updated",
          entityId: input.taskId,
          payload: { taskId: input.taskId, deletedAttachmentId: attachment.id, actor: taskAttachmentActor(uploader.data) },
        });
      }

      if (attachment.kind === ATTACHMENT_KIND_FILE && attachment.storageKey) {
        await deleteAttachmentFile(attachment.storageKey).catch((error) => {
          logServerError("deleteTaskAttachmentForProject.cleanup", error);
        });
      }

      return {
        ok: true,
        data: { ok: true },
      };
    } catch (error) {
      logServerError("deleteTaskAttachmentForProject", error);
      return createError(500, "Failed to delete attachment");
    }
  });
}

export async function deleteContextAttachmentForProject(input: {
  actorUserId: string;
  projectId: string;
  cardId: string;
  attachmentId: string;
  agentAccess?: AgentProjectAccessContext;
}): Promise<ServiceResult<{ ok: true }>> {
  const actorUserId = normalizeActorUserId(input.actorUserId);
  if (!actorUserId) {
    return createError(401, "unauthorized");
  }

  const agentScopeError = requireAttachmentAgentScopes({
    agentAccess: input.agentAccess,
    projectId: input.projectId,
    requiredScopes: ["context:write"],
  });
  if (agentScopeError) {
    return agentScopeError;
  }

  return withActorRlsContext(actorUserId, async (db) => {
    const access = await requireProjectRole({
      actorUserId,
      projectId: input.projectId,
      minimumRole: "owner",
      capability: "context:write",
      db,
    });
    if (!access.ok) {
      return createError(access.status, access.error);
    }

    try {
      const attachment = await db.resourceAttachment.findUnique({
        where: { id: input.attachmentId },
        select: {
          id: true,
          kind: true,
          storageKey: true,
          uploadedByUserId: true,
          resource: {
            select: {
              id: true,
              projectId: true,
              type: true,
            },
          },
        },
      });

      if (
        !attachment ||
        attachment.resource.id !== input.cardId ||
        attachment.resource.projectId !== input.projectId ||
        attachment.resource.type !== RESOURCE_TYPE_CONTEXT_CARD
      ) {
        return createError(404, "Attachment not found");
      }

      if (
        attachment.kind === ATTACHMENT_KIND_FILE &&
        attachment.storageKey &&
        !hasExpectedStoragePrefix(
          attachment.storageKey,
          attachment.uploadedByUserId,
          input.projectId,
          "context-card",
          input.cardId
        )
      ) {
        return createError(404, "Attachment not found");
      }

      await db.resourceAttachment.delete({
        where: { id: attachment.id },
      });

      await touchProjectActivity({ db, projectId: input.projectId });

      if (attachment.kind === ATTACHMENT_KIND_FILE && attachment.storageKey) {
        await deleteAttachmentFile(attachment.storageKey).catch((error) => {
          logServerError("deleteContextAttachmentForProject.cleanup", error);
        });
      }

      return {
        ok: true,
        data: { ok: true },
      };
    } catch (error) {
      logServerError("deleteContextAttachmentForProject", error);
      return createError(500, "Failed to delete attachment");
    }
  });
}

export async function getTaskAttachmentDownload(input: {
  actorUserId: string;
  projectId: string;
  taskId: string;
  attachmentId: string;
  disposition: "inline" | "attachment";
  agentAccess?: AgentProjectAccessContext;
}): Promise<ServiceResult<AttachmentDownloadPayload>> {
  const actorUserId = normalizeActorUserId(input.actorUserId);
  if (!actorUserId) {
    return createError(401, "unauthorized");
  }

  const agentScopeError = requireAttachmentAgentScopes({
    agentAccess: input.agentAccess,
    projectId: input.projectId,
    requiredScopes: ["task:read"],
  });
  if (agentScopeError) {
    return agentScopeError;
  }

  return withActorRlsContext(actorUserId, async (db) => {
    const access = await requireProjectRole({
      actorUserId,
      projectId: input.projectId,
      minimumRole: "viewer",
      capability: "task:read",
      db,
    });
    if (!access.ok) {
      return createError(access.status, access.error);
    }

    try {
      const attachment = await db.taskAttachment.findUnique({
        where: { id: input.attachmentId },
        select: {
          isCommentDraft: true,
          kind: true,
          name: true,
          mimeType: true,
          storageKey: true,
          ...taskAttachmentActorSelect,
          task: {
            select: {
              id: true,
              projectId: true,
            },
          },
        },
      });

      if (
        !attachment ||
        attachment.task.id !== input.taskId ||
        attachment.task.projectId !== input.projectId ||
        (attachment.isCommentDraft && !isTaskAttachmentUploader(attachment, actorUserId, input.agentAccess?.credentialId)) ||
        attachment.kind !== ATTACHMENT_KIND_FILE ||
        !attachment.storageKey ||
        !hasExpectedStoragePrefix(
          attachment.storageKey,
          attachment.uploadedByUserId,
          input.projectId,
          "task",
          input.taskId
        )
      ) {
        return createError(404, "File attachment not found");
      }

      const contentType = attachment.mimeType || "application/octet-stream";
      const filename = encodeURIComponent(attachment.name || "attachment");
      const contentDisposition = `${input.disposition}; filename*=UTF-8''${filename}`;
      const signedUrl = await getAttachmentDownloadUrl({
        storageKey: attachment.storageKey,
        contentType,
        contentDisposition,
      });

      if (signedUrl) {
        return {
          ok: true,
          data: {
            mode: "redirect",
            redirectUrl: signedUrl,
          },
        };
      }

      const buffer = await readAttachmentFile(attachment.storageKey);

      return {
        ok: true,
        data: {
          mode: "proxy",
          content: new Uint8Array(buffer),
          contentType,
          contentDisposition,
        },
      };
    } catch (error) {
      logServerError("getTaskAttachmentDownload", error);
      return createError(500, "Failed to read attachment");
    }
  });
}

export async function getContextAttachmentDownload(input: {
  actorUserId: string;
  projectId: string;
  cardId: string;
  attachmentId: string;
  disposition: "inline" | "attachment";
  agentAccess?: AgentProjectAccessContext;
}): Promise<ServiceResult<AttachmentDownloadPayload>> {
  const actorUserId = normalizeActorUserId(input.actorUserId);
  if (!actorUserId) {
    return createError(401, "unauthorized");
  }

  const agentScopeError = requireAttachmentAgentScopes({
    agentAccess: input.agentAccess,
    projectId: input.projectId,
    requiredScopes: ["context:read"],
  });
  if (agentScopeError) {
    return agentScopeError;
  }

  return withActorRlsContext(actorUserId, async (db) => {
    const access = await requireProjectRole({
      actorUserId,
      projectId: input.projectId,
      minimumRole: "viewer",
      capability: "context:read",
      db,
    });
    if (!access.ok) {
      return createError(access.status, access.error);
    }

    try {
      const attachment = await db.resourceAttachment.findUnique({
        where: { id: input.attachmentId },
        select: {
          kind: true,
          name: true,
          mimeType: true,
          storageKey: true,
          uploadedByUserId: true,
          resource: {
            select: {
              id: true,
              projectId: true,
              type: true,
            },
          },
        },
      });

      if (
        !attachment ||
        attachment.resource.id !== input.cardId ||
        attachment.resource.projectId !== input.projectId ||
        attachment.resource.type !== RESOURCE_TYPE_CONTEXT_CARD ||
        attachment.kind !== ATTACHMENT_KIND_FILE ||
        !attachment.storageKey ||
        !hasExpectedStoragePrefix(
          attachment.storageKey,
          attachment.uploadedByUserId,
          input.projectId,
          "context-card",
          input.cardId
        )
      ) {
        return createError(404, "File attachment not found");
      }

      const contentType = attachment.mimeType || "application/octet-stream";
      const filename = encodeURIComponent(attachment.name || "attachment");
      const contentDisposition = `${input.disposition}; filename*=UTF-8''${filename}`;
      const signedUrl = await getAttachmentDownloadUrl({
        storageKey: attachment.storageKey,
        contentType,
        contentDisposition,
      });

      if (signedUrl) {
        return {
          ok: true,
          data: {
            mode: "redirect",
            redirectUrl: signedUrl,
          },
        };
      }

      const buffer = await readAttachmentFile(attachment.storageKey);

      return {
        ok: true,
        data: {
          mode: "proxy",
          content: new Uint8Array(buffer),
          contentType,
          contentDisposition,
        },
      };
    } catch (error) {
      logServerError("getContextAttachmentDownload", error);
      return createError(500, "Failed to read attachment");
    }
  });
}
