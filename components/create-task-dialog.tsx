"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link2, Paperclip, PlusSquare, Trash2, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";

import { TaskDeadlineField } from "@/components/kanban/task-deadline-field";
import { RelatedTaskSelector, type RelatedTaskOption } from "@/components/kanban/related-task-field";
import type {
  ProjectEpicOption,
  ProjectTaskCollaborator,
  TaskRelatedSummary,
  TaskMutationResponseTask,
  TaskCreateOptimisticDraft,
} from "@/components/kanban-board-types";
import { RichTextEditor } from "@/components/rich-text-editor";
import { RecoveryDraftNotice } from "@/components/recovery-draft-notice";
import { useToast } from "@/components/toast-provider";
import { AttachmentLinkComposer } from "@/components/ui/attachment-link-composer";
import { AssigneeSelect } from "@/components/ui/assignee-select";
import { Button } from "@/components/ui/button";
import { EpicSelect } from "@/components/ui/epic-select";
import {
  FORM_FOCUS_BORDER_CLASS,
  FORM_FOCUS_BORDER_SHELL_CLASS,
} from "@/components/ui/focus-border-styles";
import { CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { EmojiInputField } from "@/components/ui/emoji-field";
import {
  MAX_TASK_LABELS,
  getTaskLabelColor,
  normalizeTaskLabel,
} from "@/lib/task-label";
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_BYTES,
  DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_LABEL,
  MAX_ATTACHMENT_FILE_SIZE_BYTES,
  MAX_ATTACHMENT_FILE_SIZE_LABEL,
  UNSUPPORTED_ATTACHMENT_TYPE_ERROR,
} from "@/lib/task-attachment";
import { uploadFilesDirectInBackground } from "@/lib/direct-upload-client";
import { fetchProjectActivityMutation } from "@/lib/project-activity-client";
import { recoveryDraftKey, useRecoveryDraft } from "@/lib/hooks/use-recovery-draft";
import type { ProjectActorReference, ProjectActorSummary } from "@/lib/project-actor";
import {
  MAX_TASK_TITLE_LENGTH,
  TASK_TITLE_LIMIT_HINT_THRESHOLD,
} from "@/lib/task-title";

interface CreateTaskDialogProps {
  projectId: string;
  actorUserId: string;
  storageProvider: "local" | "r2";
  existingLabels: string[];
  availableTasks: RelatedTaskOption[];
  availableEpics: ProjectEpicOption[];
  availableAssignees: ProjectTaskCollaborator[];
  availableAgentOptions?: ProjectActorSummary[];
  onTaskCreateStarted?: (draft: TaskCreateOptimisticDraft) => string | null;
  onTaskCreated?: (
    task: TaskMutationResponseTask,
    optimisticTaskId: string | null
  ) => void;
  onOptimisticTaskDiscard?: (optimisticTaskId: string | null) => void;
}

interface PendingAttachmentLink {
  id: string;
  url: string;
}

function createLocalId(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function CreateTaskDialog({
  projectId,
  actorUserId,
  storageProvider,
  existingLabels,
  availableTasks,
  availableEpics,
  availableAssignees,
  availableAgentOptions = [],
  onTaskCreateStarted,
  onTaskCreated,
  onOptimisticTaskDiscard,
}: CreateTaskDialogProps) {
  const isMountedRef = useRef(true);
  const router = useRouter();
  const { pushToast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [deadlineDate, setDeadlineDate] = useState("");
  const [epicId, setEpicId] = useState("");
  const [assignee, setAssignee] = useState<ProjectActorReference | null>(null);
  const [labels, setLabels] = useState<string[]>([]);
  const [labelInput, setLabelInput] = useState("");
  const [relatedTaskSearch, setRelatedTaskSearch] = useState("");
  const [relatedTaskIds, setRelatedTaskIds] = useState<string[]>([]);
  const [linkUrl, setLinkUrl] = useState("");
  const [isLinkComposerOpen, setIsLinkComposerOpen] = useState(false);
  const [attachmentLinks, setAttachmentLinks] = useState<PendingAttachmentLink[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [titleCharCount, setTitleCharCount] = useState(0);
  const [title, setTitle] = useState("");
  const recoveryValue = useMemo(() => ({
    title, description, deadlineDate, epicId, assignee, labels,
    relatedTaskIds, attachmentLinks, linkUrl,
  }), [title, description, deadlineDate, epicId, assignee, labels,
    relatedTaskIds, attachmentLinks, linkUrl]);
  const recoveryBase = useMemo(() => ({
    title: "", description: "", deadlineDate: "", epicId: "",
    assignee: null as ProjectActorReference | null,
    labels: [] as string[], relatedTaskIds: [] as string[],
    attachmentLinks: [] as PendingAttachmentLink[], linkUrl: "",
  }), []);
  const taskRecovery = useRecoveryDraft({
    storageKey: isOpen
      ? recoveryDraftKey({ userId: actorUserId, projectId, surface: "task-create", mode: "create" })
      : null,
    value: recoveryValue,
    base: recoveryBase,
    restore: (draft) => {
      setTitle(draft.title);
      setTitleCharCount(draft.title.length);
      setDescription(draft.description);
      setDeadlineDate(draft.deadlineDate);
      setEpicId(draft.epicId);
      setAssignee(draft.assignee);
      setLabels(draft.labels);
      setRelatedTaskIds(draft.relatedTaskIds);
      setAttachmentLinks(draft.attachmentLinks);
      setLinkUrl(draft.linkUrl);
      setIsLinkComposerOpen(Boolean(draft.linkUrl));
    },
  });

  const maxAttachmentFileSizeBytes =
    storageProvider === "r2"
      ? DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_BYTES
      : MAX_ATTACHMENT_FILE_SIZE_BYTES;
  const maxAttachmentFileSizeLabel =
    storageProvider === "r2"
      ? DIRECT_UPLOAD_MAX_ATTACHMENT_FILE_SIZE_LABEL
      : MAX_ATTACHMENT_FILE_SIZE_LABEL;
  const attachmentFileSizeErrorMessage = `Attachment files must be ${maxAttachmentFileSizeLabel} or smaller.`;

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const resetDraft = () => {
    setTitle("");
    setDescription("");
    setDeadlineDate("");
    setEpicId("");
    setAssignee(null);
    setLabels([]);
    setLabelInput("");
    setRelatedTaskSearch("");
    setRelatedTaskIds([]);
    setLinkUrl("");
    setIsLinkComposerOpen(false);
    setAttachmentLinks([]);
    setSelectedFiles([]);
    setFileInputKey((previous) => previous + 1);
    setTitleCharCount(0);
  };

  const openDialog = () => {
    if (isSubmitting) return;
    resetDraft();
    setSubmitError(null);
    setIsOpen(true);
  };

  const closeDialog = () => {
    taskRecovery.flush();
    resetDraft();
    setIsOpen(false);
  };

  const discardRestoredDraft = () => {
    taskRecovery.discard();
    resetDraft();
    setSubmitError(null);
  };

  const mapCreateTaskError = (errorCode: string): string => {
    switch (errorCode) {
      case "title-too-short":
        return "Task title must be at least 2 characters long.";
      case "title-too-long":
        return `Task title must be ${MAX_TASK_TITLE_LENGTH} characters or fewer.`;
      case "project-not-found":
        return "Project not found.";
      case "attachment-link-invalid":
        return "One or more attachment links are invalid. Use http:// or https:// URLs.";
      case "deadline-invalid":
        return "Deadline must use a valid date.";
      case "epic-invalid":
        return "Epic must belong to this project.";
      case "assignee-invalid":
        return "Assignee must be an active project member or agent credential.";
      case "attachment-file-too-large":
        return attachmentFileSizeErrorMessage;
      case "attachment-file-type-invalid":
        return UNSUPPORTED_ATTACHMENT_TYPE_ERROR;
      case "create-failed":
        return "Could not create task. Please retry.";
      case "related-tasks-invalid":
        return "Related tasks must stay active and belong to this project.";
      default:
        return "Could not create task. Please retry.";
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    if (selectedFiles.some((file) => file.size > maxAttachmentFileSizeBytes)) {
      setSubmitError(attachmentFileSizeErrorMessage);
      return;
    }

    const formData = new FormData(event.currentTarget);
    const title = formData.get("title")?.toString().trim() ?? "";
    if (title.length < 2) {
      setSubmitError("Task title must be at least 2 characters long.");
      return;
    }
    if (title.length > MAX_TASK_TITLE_LENGTH) {
      setSubmitError(
        `Task title must be ${MAX_TASK_TITLE_LENGTH} characters or fewer.`
      );
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    const submittedRecovery = recoveryValue;
    taskRecovery.flush();

    const filesForBackgroundUpload =
      storageProvider === "r2" ? [...selectedFiles] : [];

    if (storageProvider === "r2") {
      formData.delete("attachmentFiles");
    }

    closeDialog();
    const optimisticTaskId =
      onTaskCreateStarted?.({
        title,
        labels,
        description: description.trim() || null,
        deadlineDate: deadlineDate.trim() || null,
        epicId: epicId.trim() || null,
        assignee,
        relatedTaskIds,
        attachmentLinks,
      }) ?? null;

    void (async () => {
      try {
        const response = await fetchProjectActivityMutation(
          projectId,
          `/api/projects/${projectId}/tasks`,
          {
            method: "POST",
            body: formData,
          }
        );

        const payload = (await response.json().catch(() => null)) as
          | {
              error?: string;
              taskId?: string;
              task?: TaskMutationResponseTask;
            }
          | null;

        if (!response.ok) {
          const message = mapCreateTaskError(payload?.error ?? "create-failed");
          onOptimisticTaskDiscard?.(optimisticTaskId);
          if (!isMountedRef.current) {
            return;
          }
          setSubmitError(message);
          pushToast({
            variant: "error",
            message,
          });
          return;
        }
        if (!isMountedRef.current) {
          return;
        }
        taskRecovery.saved(submittedRecovery);
        const createdTaskId =
          payload && typeof payload.taskId === "string" ? payload.taskId : null;
        if (payload?.task) {
          onTaskCreated?.(payload.task, optimisticTaskId);
        } else {
          onOptimisticTaskDiscard?.(optimisticTaskId);
          router.refresh();
        }
        pushToast({
          variant: "success",
          message: "Task created.",
        });

        const canRunBackgroundUploads =
          storageProvider === "r2" &&
          createdTaskId !== null &&
          filesForBackgroundUpload.length > 0;

        if (canRunBackgroundUploads) {
          void uploadFilesDirectInBackground({
            uploads: filesForBackgroundUpload.map((file) => ({
              file,
              uploadTargetUrl: `/api/projects/${projectId}/tasks/${createdTaskId}/attachments/upload-url`,
              finalizeUrl: `/api/projects/${projectId}/tasks/${createdTaskId}/attachments/direct`,
              cleanupUrl: `/api/projects/${projectId}/tasks/${createdTaskId}/attachments/direct/cleanup`,
              fallbackErrorMessage: `Could not upload file attachment "${file.name}".`,
            })),
            onItemError: (error) => {
              console.error("[CreateTaskDialog.backgroundUpload]", error);
            },
          }).then((progress) => {
            if (!isMountedRef.current) {
              return;
            }

            if (progress.failed > 0) {
              pushToast({
                variant: "error",
                message: `Attachment upload completed with ${progress.failed} failure(s).`,
              });
              return;
            }

            pushToast({
              variant: "success",
              message: `Attachment upload complete (${progress.total}).`,
            });

            if (progress.completed > progress.failed) {
              window.setTimeout(() => router.refresh(), 0);
            }
          });
        }
      } catch (error) {
        console.error("[CreateTaskDialog.handleSubmit]", error);
        onOptimisticTaskDiscard?.(optimisticTaskId);
        if (!isMountedRef.current) {
          return;
        }
        const message = "Could not create task. Please retry.";
        setSubmitError(message);
        pushToast({
          variant: "error",
          message,
        });
      } finally {
        if (isMountedRef.current) setIsSubmitting(false);
      }
    })();
  };

  const handleAddLink = (urlOverride?: string) => {
    const nextUrl = (urlOverride ?? linkUrl).trim();
    if (!nextUrl) {
      return;
    }

    setAttachmentLinks((previous) => [
      {
        id: createLocalId(),
        url: nextUrl,
      },
      ...previous,
    ]);
    setLinkUrl("");
    setIsLinkComposerOpen(false);
  };

  const handleRemoveLink = (linkId: string) => {
    setAttachmentLinks((previous) => previous.filter((link) => link.id !== linkId));
  };

  const serializedLinks = JSON.stringify(
    attachmentLinks.map((link) => ({
      name: "",
      url: link.url,
    }))
  );

  const serializedLabels = JSON.stringify(labels);
  const serializedRelatedTaskIds = JSON.stringify(relatedTaskIds);
  const relatedTaskById = useMemo(
    () => new Map(availableTasks.map((task) => [task.id, task])),
    [availableTasks]
  );
  const selectedRelatedTasks = useMemo<TaskRelatedSummary[]>(
    () =>
      relatedTaskIds
        .map((taskId) => relatedTaskById.get(taskId))
        .filter((task): task is RelatedTaskOption => Boolean(task))
        .map((task) => ({
          id: task.id,
          title: task.title,
          status: task.status,
          archivedAt: null,
        })),
    [relatedTaskById, relatedTaskIds]
  );

  const labelSuggestions = useMemo(() => {
    const query = labelInput.trim().toLowerCase();
    if (!query) {
      return [];
    }

    const selected = new Set(labels.map((label) => label.toLowerCase()));
    return existingLabels
      .filter((label) => label.toLowerCase().startsWith(query))
      .filter((label) => !selected.has(label.toLowerCase()))
      .slice(0, 6);
  }, [existingLabels, labelInput, labels]);

  const addLabel = (value: string) => {
    const normalizedLabel = normalizeTaskLabel(value);
    if (!normalizedLabel) {
      return;
    }

    if (labels.length >= MAX_TASK_LABELS) {
      return;
    }

    if (labels.some((label) => label.toLowerCase() === normalizedLabel.toLowerCase())) {
      setLabelInput("");
      return;
    }

    setLabels((previous) => [...previous, normalizedLabel]);
    setLabelInput("");
  };

  const removeLabel = (labelToRemove: string) => {
    setLabels((previous) => previous.filter((label) => label !== labelToRemove));
  };

  return (
    <div className="space-y-2">
      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (open) {
            openDialog();
          } else if (!isSubmitting) {
            closeDialog();
          }
        }}
      >
        <DialogTrigger asChild>
          <Button
            type="button"
            size="sm"
            className="h-10 w-full rounded-full px-4 sm:w-auto"
          >
            <PlusSquare className="h-4 w-4" />
            New task
          </Button>
        </DialogTrigger>
        <DialogContent
          aria-describedby={undefined}
          data-calendar-popover-scope="true"
          dismissible={!isSubmitting}
          className="flex max-h-[100dvh] w-full max-w-xl flex-col overflow-hidden sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl"
        >
                <CardHeader className="flex shrink-0 flex-row items-center justify-between space-y-0">
                  <DialogTitle className="text-lg">New task</DialogTitle>
                  <Button type="button" variant="ghost" size="icon" onClick={closeDialog} aria-label="Close task creation" disabled={isSubmitting}>
                    <X className="h-4 w-4" />
                  </Button>
                </CardHeader>
                <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit}>
                  <CardContent className="min-h-0 flex-1 overflow-y-auto [scrollbar-color:rgba(148,163,184,0.52)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[rgba(148,163,184,0.52)]">
                    <div className="grid min-h-0 auto-rows-max gap-4 overflow-x-hidden pr-1">
                      <div className="grid gap-2">
                        <label htmlFor="task-title" className="text-sm font-medium">
                          Title
                        </label>
                        <EmojiInputField
                          id="task-title"
                          value={title}
                          autoFocus
                          name="title"
                          required
                          minLength={2}
                          maxLength={MAX_TASK_TITLE_LENGTH}
                          onChange={(event) => {
                            setTitle(event.target.value);
                            setTitleCharCount(event.target.value.length);
                          }}
                          wrapperClassName={`rounded-md border border-input bg-background ${
                            FORM_FOCUS_BORDER_SHELL_CLASS
                          }`}
                          className="h-10 rounded-md border-0 bg-transparent px-3 text-base outline-none sm:text-sm"
                          placeholder="Implement drag sorting"
                        />
                        {titleCharCount >= TASK_TITLE_LIMIT_HINT_THRESHOLD ? (
                          <p
                            aria-live="polite"
                            className="text-right text-xs text-amber-600"
                          >
                            {titleCharCount}/{MAX_TASK_TITLE_LENGTH} characters
                          </p>
                        ) : null}
                      </div>

                      <div className="grid gap-2">
                        <label htmlFor="task-label-input" className="text-sm font-medium">
                          Labels
                        </label>
                        <div
                          className={`rounded-md border border-input bg-background p-2 ${
                            FORM_FOCUS_BORDER_SHELL_CLASS
                          }`}
                        >
                          <div className="flex flex-wrap gap-2">
                            {labels.map((label) => (
                              <span
                                key={label}
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-slate-900"
                                style={{ backgroundColor: getTaskLabelColor(label) }}
                              >
                                {label}
                                <button
                                  type="button"
                                  className="rounded-sm p-0.5 hover:bg-slate-900/10"
                                  onClick={() => removeLabel(label)}
                                  aria-label={`Remove label ${label}`}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ))}
                            <EmojiInputField
                              id="task-label-input"
                              value={labelInput}
                              onChange={(event) => setLabelInput(event.target.value)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === ",") {
                                  event.preventDefault();
                                  addLabel(labelInput);
                                }
                              }}
                              maxLength={60}
                              wrapperClassName="min-w-[120px] flex-1 sm:min-w-[160px]"
                              className="h-8 min-w-[120px] flex-1 bg-transparent px-1 text-base outline-none sm:min-w-[160px] sm:text-sm"
                              placeholder={
                                labels.length >= MAX_TASK_LABELS
                                  ? "Label limit reached"
                                  : "Type label and press Enter"
                              }
                              disabled={labels.length >= MAX_TASK_LABELS}
                            />
                          </div>
                        </div>
                        {labelSuggestions.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {labelSuggestions.map((suggestion) => (
                              <button
                                key={suggestion}
                                type="button"
                                onClick={() => addLabel(suggestion)}
                                className="rounded-full border border-border/70 bg-background px-2 py-1 text-xs text-foreground hover:bg-muted"
                              >
                                {suggestion}
                              </button>
                            ))}
                          </div>
                        ) : null}
                        <input type="hidden" name="labels" value={serializedLabels} />
                      </div>

                      <div className="grid gap-2">
                        <label htmlFor="task-description" className="text-sm font-medium">
                          Description
                        </label>
                        <RichTextEditor
                          id="task-description"
                          value={description}
                          onChange={setDescription}
                          placeholder="Optional implementation notes..."
                          mentionProjectId={projectId}
                          editorClassName={FORM_FOCUS_BORDER_CLASS}
                        />
                        <input type="hidden" name="description" value={description} />
                      </div>

                      <TaskDeadlineField
                        id="task-deadline-date"
                        label="Deadline"
                        name="deadlineDate"
                        value={deadlineDate}
                        onChange={setDeadlineDate}
                        disabled={isSubmitting}
                        helperText="Optional. Near deadlines are highlighted automatically on the board."
                        triggerClassName={FORM_FOCUS_BORDER_CLASS}
                      />

                      <div className="grid gap-2">
                        <label htmlFor="task-epic" className="text-sm font-medium">
                          Epic
                        </label>
                        <EpicSelect
                          id="task-epic"
                          name="epicId"
                          value={epicId}
                          onChange={setEpicId}
                          options={availableEpics}
                          className={FORM_FOCUS_BORDER_CLASS}
                        />
                        <p className="text-xs text-muted-foreground">
                          Optional. Link this task to a broader initiative without turning the
                          epic into a task.
                        </p>
                      </div>

                      <div className="grid gap-2">
                        <label htmlFor="task-assignee" className="text-sm font-medium">
                          Assignee
                        </label>
                        <AssigneeSelect
                          id="task-assignee"
                          value={assignee}
                          onChange={setAssignee}
                          options={availableAssignees}
                          agentOptions={availableAgentOptions}
                          className={FORM_FOCUS_BORDER_CLASS}
                        />
                        <input
                          type="hidden"
                          name="assigneeKind"
                          value={assignee?.kind ?? ""}
                        />
                        <input
                          type="hidden"
                          name="assigneeId"
                          value={assignee?.id ?? ""}
                        />
                        <p className="text-xs text-muted-foreground">
                          Optional. Leave unassigned until ownership is clear.
                        </p>
                      </div>

                      <div className="grid gap-2">
                        <label className="text-sm font-medium">Related tasks</label>
                        <RelatedTaskSelector
                          selectedTasks={selectedRelatedTasks}
                          availableTasks={availableTasks}
                          searchValue={relatedTaskSearch}
                          onSearchChange={setRelatedTaskSearch}
                          onAddTask={(taskId) => {
                            setRelatedTaskIds((previous) =>
                              previous.includes(taskId) ? previous : [...previous, taskId]
                            );
                            setRelatedTaskSearch("");
                          }}
                          onRemoveTask={(taskId) => {
                            setRelatedTaskIds((previous) =>
                              previous.filter((entry) => entry !== taskId)
                            );
                          }}
                          inputClassName={FORM_FOCUS_BORDER_CLASS}
                        />
                        <input
                          type="hidden"
                          name="relatedTaskIds"
                          value={serializedRelatedTaskIds}
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant={isLinkComposerOpen ? "secondary" : "ghost"}
                            size="icon"
                            onClick={() => setIsLinkComposerOpen((previous) => !previous)}
                            aria-label="Open attachment link input"
                          >
                            <Link2 className="h-4 w-4" />
                          </Button>
                          <input
                            key={fileInputKey}
                            id="task-create-attachment-files"
                            type="file"
                            name="attachmentFiles"
                            accept={ALLOWED_ATTACHMENT_MIME_TYPES.join(",")}
                            multiple
                            onChange={(event) => {
                              const nextFiles = Array.from(event.target.files ?? []);
                              const hasOversizedFile = nextFiles.some(
                                (file) => file.size > maxAttachmentFileSizeBytes
                              );

                              if (hasOversizedFile) {
                                setSelectedFiles([]);
                                setSubmitError(attachmentFileSizeErrorMessage);
                                setFileInputKey((previous) => previous + 1);
                                return;
                              }

                              setSelectedFiles(nextFiles);
                              setSubmitError(null);
                            }}
                            className="hidden"
                          />
                          <Button type="button" variant="ghost" size="icon" asChild>
                            <label
                              htmlFor="task-create-attachment-files"
                              aria-label="Upload attachment files"
                              className="cursor-pointer"
                            >
                              <Upload className="h-4 w-4" />
                            </label>
                          </Button>
                        </div>

                        {isLinkComposerOpen ? (
                          <AttachmentLinkComposer
                            value={linkUrl}
                            onValueChange={setLinkUrl}
                            onSubmit={handleAddLink}
                            isSubmitDisabled={!linkUrl.trim()}
                            className={`rounded-md border border-input bg-background ring-0 ${
                              FORM_FOCUS_BORDER_SHELL_CLASS
                            }`}
                            inputClassName="text-base sm:text-sm"
                          />
                        ) : null}

                        {attachmentLinks.length > 0 ? (
                          <div className="space-y-2">
                            {attachmentLinks.map((link) => (
                              <div
                                key={link.id}
                                className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-background px-2 py-1.5"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-medium text-foreground">
                                    {link.url}
                                  </p>
                                </div>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleRemoveLink(link.id)}
                                  aria-label="Remove staged link"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        ) : null}

                        {selectedFiles.length > 0 ? (
                          <div className="space-y-2 rounded-md border border-border/60 bg-background p-2">
                            {selectedFiles.map((file) => (
                              <p
                                key={`${file.name}-${file.size}`}
                                className="truncate text-[11px] text-muted-foreground"
                              >
                                <Paperclip className="mr-1 inline h-3 w-3" />
                                {file.name}
                              </p>
                            ))}
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => {
                                setSelectedFiles([]);
                                setFileInputKey((previous) => previous + 1);
                              }}
                              aria-label="Clear selected files"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : null}

                        <input type="hidden" name="attachmentLinks" value={serializedLinks} />
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter
                    data-calendar-popover-footer-boundary="true"
                    className="shrink-0 border-t border-border/60 bg-card/95 px-6 pb-6 pt-4 backdrop-blur supports-[backdrop-filter]:bg-card/90"
                  >
                    <div className="flex w-full flex-col gap-3">
                      {taskRecovery.conflict || taskRecovery.error ? (
                        <RecoveryDraftNotice draft={taskRecovery} onDiscard={discardRestoredDraft} />
                      ) : null}
                      {submitError ? (
                        <p className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                          {submitError}
                        </p>
                      ) : null}
                      <div className="flex w-full gap-2">
                        <Button type="submit" disabled={isSubmitting} className="flex-1">
                          {isSubmitting ? "Creating..." : "Create task"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => { discardRestoredDraft(); closeDialog(); }}
                          disabled={isSubmitting}
                          className="flex-1"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </CardFooter>
                </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
