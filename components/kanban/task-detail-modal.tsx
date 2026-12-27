import { useProjectCapability } from "@/components/project-capability-provider";
import { AgentCredentialDescriptiveLabels } from "@/components/agent-credential-descriptive-labels";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode, RefObject } from "react";
import {
  Archive,
  ArrowRightLeft,
  Check,
  ChevronRight,
  Clock3,
  Flag,
  Link2,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Trash2,
  TriangleAlert,
  Undo2,
  Upload,
  UserRound,
  X,
} from "lucide-react";

import {
  type KanbanTask,
  type TaskAssigneeSummary,
  type TaskComment,
  type TaskCommentAgentMentionSelection,
  type TaskCommentMentionSelection,
  type TaskCommentReaction,
  type PendingAttachmentUpload,
  type ProjectEpicOption,
  type ProjectTaskCollaborator,
  type TaskAuthor,
  type TaskPersonSummary,
  type TaskAttachment,
} from "@/components/kanban-board-types";
import {
  formatFollowUpTimestamp,
  readApiError,
} from "@/components/kanban-board-utils";
import {
  RelatedTaskPill,
  RelatedTaskSelector,
  type RelatedTaskOption,
} from "@/components/kanban/related-task-field";
import { TaskCommentBody } from "@/components/kanban/task-comment-body";
import { CopyTaskLinkButton } from "@/components/kanban/copy-task-link-button";
import { AttachmentFileList } from "@/components/kanban/attachment-file-list";
import { ImageAttachmentGrid } from "@/components/kanban/image-attachment-grid";
import { TaskDeadlineField } from "@/components/kanban/task-deadline-field";
import { AttachmentPreviewModal } from "@/components/attachment-preview-modal";
import { RichTextContent } from "@/components/rich-text-content";
import { RichTextEditor } from "@/components/rich-text-editor";
import { AgentAvatar } from "@/components/ui/agent-avatar";
import { Badge } from "@/components/ui/badge";
import { AssigneeSelect } from "@/components/ui/assignee-select";
import { AttachmentLinkComposer } from "@/components/ui/attachment-link-composer";
import { Button } from "@/components/ui/button";
import { CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { EmojiInputField } from "@/components/ui/emoji-field";
import { EmojiPickerButton } from "@/components/ui/emoji-picker-button";
import { EpicSelect } from "@/components/ui/epic-select";
import {
  FORM_FOCUS_BORDER_CLASS,
  FORM_FOCUS_BORDER_SHELL_CLASS,
} from "@/components/ui/focus-border-styles";
import {
  buildMentionAutocompleteDisplayValue,
  type MentionAutocompleteMember,
} from "@/components/ui/mention-autocomplete";
import type { MentionDisplayUser } from "@/components/ui/mention-hover-card";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";
import { getEpicColorFromName } from "@/lib/epic";
import { cn } from "@/lib/utils";
import { useDismissibleMenu } from "@/lib/hooks/use-dismissible-menu";
import {
  decodeRichTextEntities,
  richTextToPlainText,
} from "@/lib/rich-text";
import { fetchProjectActivityMutation } from "@/lib/project-activity-client";
import {
  getProjectActorKey,
  type ProjectActorReference,
  type ProjectActorSummary,
} from "@/lib/project-actor";
import {
  hasAgentMentionToken,
  parseMentions,
} from "@/lib/mention";
import { formatProjectCollaboratorRole } from "@/lib/project-collaborator-role";
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  isImageAttachment,
} from "@/lib/task-attachment";
import {
  MAX_TASK_COMMENT_LENGTH,
  TASK_COMMENT_LIMIT_HINT_THRESHOLD,
} from "@/lib/task-comment";
import {
  formatTaskDeadlineForDisplay,
  getTaskDeadlineDayDelta,
  getTaskDeadlineUrgency,
  type TaskDeadlineUrgency,
} from "@/lib/task-deadline";
import { MAX_TASK_LABELS, getTaskLabelColor } from "@/lib/task-label";
import { TASK_STATUSES, type TaskStatus } from "@/lib/task-status";
import { RecoveryDraftNotice } from "@/components/recovery-draft-notice";
import type { RecoveryDraftState } from "@/lib/hooks/use-recovery-draft";

const EMPTY_RECOVERY_STATE: RecoveryDraftState = {
  restored: false,
  locallyStored: false,
  conflict: false,
  error: null,
  incompatibleDraft: null,
  discard: () => undefined,
  acceptConflict: () => undefined,
  saved: () => undefined,
  flush: () => undefined,
};
import {
  MAX_TASK_TITLE_LENGTH,
  TASK_TITLE_LIMIT_HINT_THRESHOLD,
} from "@/lib/task-title";

interface TaskDetailModalProps {
  projectId: string;
  canEdit: boolean;
  isOpen: boolean;
  selectedTask: KanbanTask | null;
  isEditMode: boolean;
  editTitle: string;
  editLabels: string[];
  editLabelInput: string;
  editLabelSuggestions: string[];
  editDescription: string;
  editDeadlineDate: string;
  editEpicId: string;
  editAssignee: ProjectActorReference | null;
  editRelatedTasks: KanbanTask["relatedTasks"];
  relatedTaskSearch: string;
  newBlockedFollowUpEntry: string;
  isUpdatingTask: boolean;
  taskModalError: string | null;
  taskEditRecovery?: RecoveryDraftState;
  onDiscardTaskEditRecovery?: () => void;
  liveSaveStatus?: ReactNode;
  liveSaveConflictReview?: ReactNode;
  isTaskLiveSaveConflicted?: boolean;
  attachmentError: string | null;
  isSubmittingAttachment: boolean;
  isArchivingTask: boolean;
  isArchivedTask: boolean;
  hasPendingAttachmentUploads: boolean;
  pendingAttachmentUploads: PendingAttachmentUpload[];
  isLinkComposerOpen: boolean;
  linkUrl: string;
  fileInputKey: number;
  previewAttachment: TaskAttachment | null;
  taskComments: TaskComment[];
  taskCommentsError: string | null;
  isLoadingTaskComments: boolean;
  newTaskComment: string;
  commentMentionSelections?: TaskCommentMentionSelection[];
  commentAgentMentionSelections?: CommentAgentMentionDraft[];
  onCommentMentionSelectionsChange?: (value: TaskCommentMentionSelection[] | ((previous: TaskCommentMentionSelection[]) => TaskCommentMentionSelection[])) => void;
  onCommentAgentMentionSelectionsChange?: (value: CommentAgentMentionDraft[] | ((previous: CommentAgentMentionDraft[]) => CommentAgentMentionDraft[])) => void;
  commentRecovery?: RecoveryDraftState;
  onDiscardCommentRecovery?: () => void;
  isSubmittingTaskComment: boolean;
  commentAttachments?: TaskAttachment[];
  pendingCommentAttachmentUploads?: PendingAttachmentUpload[];
  commentAttachmentInputKey?: number;
  onClose: () => void;
  onActivateEditMode: () => void;
  onToggleEditMode: (nextValue: boolean) => void;
  onEditTitleChange: (value: string) => void;
  onEditLabelInputChange: (value: string) => void;
  onAddEditLabel: (value: string) => void;
  onRemoveEditLabel: (label: string) => void;
  onEditDescriptionChange: (value: string) => void;
  onEditDeadlineDateChange: (value: string) => void;
  onEditEpicIdChange: (value: string) => void;
  onEditAssigneeChange: (value: ProjectActorReference | null) => void;
  onRelatedTaskSearchChange: (value: string) => void;
  onAddRelatedTask: (taskId: string) => void;
  onRemoveRelatedTask: (taskId: string) => void;
  availableEpicOptions: ProjectEpicOption[];
  availableAssignees: ProjectTaskCollaborator[];
  availableAgentOptions?: ProjectActorSummary[];
  mentionUsers: MentionDisplayUser[];
  availableRelatedTaskOptions: RelatedTaskOption[];
  onOpenRelatedTask: (taskId: string) => void;
  onNewBlockedFollowUpEntryChange: (value: string) => void;
  onAddBlockedFollowUpEntry: () => void | Promise<void>;
  onSaveTask: () => void | Promise<void>;
  onQuickEpicChange: (value: string) => void | Promise<void>;
  onQuickAssigneeChange: (value: ProjectActorReference | null) => void | Promise<void>;
  onToggleLinkComposer: () => void;
  onLinkUrlChange: (value: string) => void;
  onAddLinkAttachment: (urlOverride?: string) => void | Promise<void>;
  onAddFileAttachment: (file: File | null) => void | Promise<void>;
  onDeleteAttachment: (attachmentId: string) => void | Promise<void>;
  onPreviewAttachmentChange: (attachment: TaskAttachment | null) => void;
  onNewTaskCommentChange: (value: string) => void;
  onSubmitTaskComment: (
    mentionSelections?: TaskCommentMentionSelection[],
    agentMentionSelections?: TaskCommentAgentMentionSelection[],
    attachmentIds?: string[]
  ) => void | Promise<void>;
  onUpdateTaskComment?: (
    commentId: string,
    content: string,
    agentMentionSelections?: TaskCommentAgentMentionSelection[]
  ) => void | Promise<void>;
  currentActorUserId?: string;
  onAddCommentAttachments?: (files: File[]) => void | Promise<void>;
  onRemoveCommentAttachment?: (attachmentId: string) => void | Promise<void>;
  onMoveTask: (nextStatus: TaskStatus) => void;
  onArchiveTask: () => void | Promise<void>;
  onUnarchiveTask: () => void | Promise<void>;
  onRequestDeleteTask: () => void;
}

export function TaskDetailModal({
  projectId,
  canEdit,
  isOpen,
  selectedTask,
  isEditMode,
  editTitle,
  editLabels,
  editLabelInput,
  editLabelSuggestions,
  editDescription,
  editDeadlineDate,
  editEpicId,
  editAssignee,
  editRelatedTasks,
  relatedTaskSearch,
  newBlockedFollowUpEntry,
  isUpdatingTask,
  taskModalError,
  taskEditRecovery = EMPTY_RECOVERY_STATE,
  onDiscardTaskEditRecovery = () => undefined,
  liveSaveStatus = null,
  liveSaveConflictReview = null,
  attachmentError,
  isSubmittingAttachment,
  isArchivingTask,
  isArchivedTask,
  hasPendingAttachmentUploads,
  pendingAttachmentUploads,
  isLinkComposerOpen,
  linkUrl,
  fileInputKey,
  previewAttachment,
  taskComments,
  taskCommentsError,
  isLoadingTaskComments,
  newTaskComment,
  commentMentionSelections,
  commentAgentMentionSelections,
  onCommentMentionSelectionsChange,
  onCommentAgentMentionSelectionsChange,
  commentRecovery = EMPTY_RECOVERY_STATE,
  onDiscardCommentRecovery = () => undefined,
  isSubmittingTaskComment,
  commentAttachments = [],
  pendingCommentAttachmentUploads = [],
  commentAttachmentInputKey = 0,
  onClose,
  onActivateEditMode,
  onToggleEditMode,
  onEditTitleChange,
  onEditLabelInputChange,
  onAddEditLabel,
  onRemoveEditLabel,
  onEditDescriptionChange,
  onEditDeadlineDateChange,
  onEditEpicIdChange,
  onEditAssigneeChange,
  onRelatedTaskSearchChange,
  onAddRelatedTask,
  onRemoveRelatedTask,
  availableEpicOptions,
  availableAssignees,
  availableAgentOptions = [],
  mentionUsers,
  availableRelatedTaskOptions,
  onOpenRelatedTask,
  onNewBlockedFollowUpEntryChange,
  onAddBlockedFollowUpEntry,
  onSaveTask,
  onQuickEpicChange,
  onQuickAssigneeChange,
  onToggleLinkComposer,
  onLinkUrlChange,
  onAddLinkAttachment,
  onAddFileAttachment,
  onDeleteAttachment,
  onPreviewAttachmentChange,
  onNewTaskCommentChange,
  onSubmitTaskComment,
  onUpdateTaskComment,
  currentActorUserId,
  onAddCommentAttachments = () => undefined,
  onRemoveCommentAttachment = () => undefined,
  onMoveTask,
  onArchiveTask,
  onUnarchiveTask,
  onRequestDeleteTask,
}: TaskDetailModalProps) {
  const [localCommentMentionSelections, setLocalCommentMentionSelections] = useState<TaskCommentMentionSelection[]>([]);
  const [localCommentAgentMentionSelections, setLocalCommentAgentMentionSelections] = useState<CommentAgentMentionDraft[]>([]);
  const selectedTaskId = selectedTask?.id ?? "";
  const [mobileSectionState, setMobileSectionState] = useState<{
    taskKey: string;
    section: "details" | "comments";
  }>({ taskKey: "", section: "details" });
  const activeMobileTaskKey = isOpen ? selectedTaskId : "";
  const mobileActiveSection =
    mobileSectionState.taskKey === activeMobileTaskKey
      ? mobileSectionState.section
      : "details";
  const detailsTopRef = useRef<HTMLDivElement | null>(null);
  const commentsHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const jumpToMobileSection = useCallback(
    (section: "details" | "comments") => {
      setMobileSectionState({ taskKey: activeMobileTaskKey, section });
      const target =
        section === "comments" ? commentsHeadingRef.current : detailsTopRef.current;
      if (target && typeof target.scrollIntoView === "function") {
        const prefersReducedMotion =
          typeof window !== "undefined" &&
          typeof window.matchMedia === "function" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({
          behavior: prefersReducedMotion ? "auto" : "smooth",
          block: "start",
        });
      }
    },
    [activeMobileTaskKey]
  );
  const { style: mobileViewportStyle, isKeyboardOpen: isMobileKeyboardOpen } =
    useMobileVisualViewportState(isOpen);
  const [taskCommentReactions, setTaskCommentReactions] = useState<Map<string, TaskCommentReaction[]>>(new Map());
  const reactionsAbortControllerRef = useRef<AbortController | null>(null);
  const reactionContextRef = useRef({
    active: true,
    revision: 0,
    mutations: new Map<string, number>(),
  });
  useEffect(() => {
    const reactionContext = { active: true, revision: 0, mutations: new Map<string, number>() };
    reactionContextRef.current = reactionContext;
    return () => { reactionContext.active = false; };
  }, [projectId, selectedTaskId, isOpen]);

  const loadReactionsForComments = useCallback(
    async (comments: TaskComment[]) => {
      const reactionContext = reactionContextRef.current;
      reactionsAbortControllerRef.current?.abort();
      if (!isOpen || !selectedTaskId || comments.length === 0) {
        setTaskCommentReactions(new Map());
        return;
      }

      const abortController = new AbortController();
      reactionsAbortControllerRef.current = abortController;
      const revision = reactionContext.revision;

      const persistedComments = comments.filter(
        (comment) => !comment.id.startsWith("optimistic-comment-")
      );
      if (persistedComments.length === 0) {
        setTaskCommentReactions(new Map());
        return;
      }

      try {
        // One batched read per thread load; per-comment reads scaled with the
        // number of comments and saturated RLS transactions on activity bursts.
        const response = await fetch(
          `/api/projects/${projectId}/tasks/${selectedTaskId}/comments/reactions`,
          { cache: "no-store", signal: abortController.signal }
        );
        if (!response.ok) return;
        const payload = (await response.json()) as {
          reactionsByComment: Record<string, TaskCommentReaction[]>;
        };
        if (abortController.signal.aborted || !reactionContext.active || revision !== reactionContext.revision) return;
        setTaskCommentReactions(() => {
          const next = new Map<string, TaskCommentReaction[]>();
          for (const comment of persistedComments) {
            next.set(comment.id, payload.reactionsByComment[comment.id] ?? []);
          }
          return next;
        });
      } catch {
        // Aborts and network errors leave the previous map intact.
      }
    },
    [isOpen, projectId, selectedTaskId]
  );

  const toggleReaction = useCallback(
    async (commentId: string, emoji: string) => {
      const reactionContext = reactionContextRef.current;
      // A read started before this mutation must not replace its response.
      reactionsAbortControllerRef.current?.abort();
      const mutation = ++reactionContext.revision;
      reactionContext.mutations.set(commentId, mutation);
      try {
        const response = await fetchProjectActivityMutation(
          projectId,
          `/api/projects/${projectId}/tasks/${selectedTaskId}/comments/${commentId}/reactions`,
          { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emoji }) }
        );

        if (!response.ok) {
          throw new Error(await readApiError(response, "Failed to toggle reaction"));
        }

        const payload = (await response.json()) as { reactions: TaskCommentReaction[] };
        ++reactionContext.revision;
        if (!reactionContext.active || reactionContext.mutations.get(commentId) !== mutation) return;
        setTaskCommentReactions((prev) => {
          const next = new Map(prev);
          next.set(commentId, payload.reactions);
          return next;
        });
      } catch (error) {
        console.error("[TaskDetailModal.toggleReaction]", error);
      }
    },
    [projectId, selectedTaskId]
  );

  const handleAddReaction = useCallback(
    (commentId: string) => (emoji: string) => {
      void toggleReaction(commentId, emoji);
    },
    [toggleReaction]
  );

  useEffect(() => {
    void loadReactionsForComments(taskComments);
    return () => reactionsAbortControllerRef.current?.abort();
  }, [taskComments, loadReactionsForComments]);

  useEffect(() => {
    setTaskCommentReactions(new Map());
  }, [projectId, selectedTaskId]);

  if (!isOpen || !selectedTask) {
    return null;
  }

  const isEditing = canEdit && isEditMode;

  return (
    <>
      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open && !isUpdatingTask && !isArchivingTask) {
            onClose();
          }
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          data-calendar-popover-scope="true"
          dismissible={!isUpdatingTask && !isArchivingTask}
          style={mobileViewportStyle}
          className="flex h-[100dvh] max-h-[100dvh] w-full max-w-2xl flex-col overflow-hidden rounded-none sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl"
        >
            <DialogTitle className="sr-only">
              {isEditing ? `Edit ${selectedTask.title}` : selectedTask.title}
            </DialogTitle>
            <CardHeader className="flex shrink-0 flex-col gap-2.5 space-y-0 px-4 pb-3 pt-3 sm:gap-3 sm:px-6 sm:pb-5 sm:pt-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={
                      isArchivedTask
                        ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : undefined
                    }
                  >
                    {isArchivedTask ? "Archived" : selectedTask.status}
                  </Badge>
                  {selectedTask.reference ? (
                    <Badge
                      variant="outline"
                      aria-label={`Task reference ${selectedTask.reference}`}
                      className="select-all font-mono font-semibold tabular-nums text-muted-foreground"
                    >
                      {selectedTask.reference}
                    </Badge>
                  ) : null}
                </div>
                <div
                  data-task-modal-controls="true"
                  className="flex shrink-0 items-center gap-1"
                >
                  <CopyTaskLinkButton
                    key={selectedTask.id}
                    projectId={projectId}
                    taskId={selectedTask.id}
                  />
                  {!isEditing && canEdit ? (
                    <TaskOptionsMenu
                      currentStatus={selectedTask.status}
                      currentEpic={selectedTask.epic}
                      epicOptions={availableEpicOptions}
                      currentAssignee={selectedTask.assignee}
                      assigneeOptions={availableAssignees}
                      agentOptions={availableAgentOptions}
                      isArchived={isArchivedTask}
                      isMutating={isArchivingTask || isUpdatingTask}
                      onStartEdit={() => onToggleEditMode(true)}
                      onQuickEpicChange={onQuickEpicChange}
                      onQuickAssigneeChange={onQuickAssigneeChange}
                      onMoveTask={onMoveTask}
                      onArchiveTask={onArchiveTask}
                      onUnarchiveTask={onUnarchiveTask}
                      onRequestDeleteTask={onRequestDeleteTask}
                    />
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={onClose}
                    aria-label="Close task"
                    disabled={isUpdatingTask || isArchivingTask}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="min-w-0 space-y-2">
                {!isEditing ? (
                  <div className="space-y-2 sm:flex sm:items-end sm:justify-between sm:gap-4 sm:space-y-0">
                    <CardTitle
                      className="min-w-0 flex-1 text-lg leading-tight sm:text-xl"
                      onDoubleClick={() => {
                        if (!canEdit) {
                          return;
                        }

                        onActivateEditMode();
                      }}
                    >
                      {selectedTask.title}
                    </CardTitle>
                    <div className="flex flex-wrap items-start gap-2.5 sm:justify-end sm:gap-3">
                      {selectedTask.epic ? <TaskEpicBadge epic={selectedTask.epic} /> : null}
                      <TaskAssigneeBadge assignee={selectedTask.assignee} />
                    </div>
                  </div>
                ) : (
                  <>
                    <EmojiInputField
                      aria-label="Task title"
                      value={editTitle}
                      maxLength={MAX_TASK_TITLE_LENGTH}
                      onChange={(event) => onEditTitleChange(event.target.value)}
                      wrapperClassName={cn(
                        "rounded-md border border-input bg-background",
                        FORM_FOCUS_BORDER_SHELL_CLASS
                      )}
                      className="h-10 w-full rounded-md border-0 bg-transparent px-3 text-base outline-none sm:text-sm"
                    />
                    {editTitle.length >= TASK_TITLE_LIMIT_HINT_THRESHOLD ? (
                      <p
                        aria-live="polite"
                        className="text-right text-xs text-amber-600"
                      >
                        {editTitle.length}/{MAX_TASK_TITLE_LENGTH} characters
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            </CardHeader>
            {!isEditing ? (
              <nav
                aria-label="Task sections"
                data-testid="task-mobile-tabs"
                className="grid shrink-0 grid-cols-2 gap-1.5 border-y border-border/60 bg-muted/25 px-4 py-1.5 sm:hidden"
              >
                <button
                  type="button"
                  aria-current={mobileActiveSection === "details" ? "true" : undefined}
                  data-testid="task-mobile-tab-details"
                  onClick={() => jumpToMobileSection("details")}
                  className={cn(
                    "inline-flex min-h-9 touch-manipulation items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    mobileActiveSection === "details"
                      ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Details
                </button>
                <button
                  type="button"
                  aria-current={mobileActiveSection === "comments" ? "true" : undefined}
                  data-testid="task-mobile-tab-comments"
                  onClick={() => jumpToMobileSection("comments")}
                  className={cn(
                    "inline-flex min-h-9 touch-manipulation items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    mobileActiveSection === "comments"
                      ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Comments</span>
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                    {selectedTask.commentCount}
                  </span>
                </button>
              </nav>
            ) : null}
            {!isEditing ? (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <TaskReadOnlyContent
                  canEdit={canEdit}
                  selectedTask={selectedTask}
                  taskComments={taskComments}
                  taskCommentsError={taskCommentsError}
                  isLoadingTaskComments={isLoadingTaskComments}
                  newTaskComment={newTaskComment}
                  commentMentionSelections={commentMentionSelections ?? localCommentMentionSelections}
                  commentAgentMentionSelections={commentAgentMentionSelections ?? localCommentAgentMentionSelections}
                  onCommentMentionSelectionsChange={onCommentMentionSelectionsChange ?? setLocalCommentMentionSelections}
                  onCommentAgentMentionSelectionsChange={onCommentAgentMentionSelectionsChange ?? setLocalCommentAgentMentionSelections}
                  commentRecovery={commentRecovery}
                  onDiscardCommentRecovery={onDiscardCommentRecovery}
                  isSubmittingTaskComment={isSubmittingTaskComment}
                  commentAttachments={commentAttachments}
                  pendingCommentAttachmentUploads={pendingCommentAttachmentUploads}
                  commentAttachmentInputKey={commentAttachmentInputKey}
                  onPreviewAttachment={onPreviewAttachmentChange}
                  onActivateEditMode={onActivateEditMode}
                  onOpenRelatedTask={onOpenRelatedTask}
                  projectId={projectId}
                  mentionUsers={mentionUsers}
                  onNewTaskCommentChange={onNewTaskCommentChange}
                  onSubmitTaskComment={onSubmitTaskComment}
                  onAddCommentAttachments={onAddCommentAttachments}
                  onRemoveCommentAttachment={onRemoveCommentAttachment}
                  taskCommentReactions={taskCommentReactions}
                  toggleReaction={toggleReaction}
                  handleAddReaction={handleAddReaction}
                  currentActorUserId={currentActorUserId}
                  onUpdateTaskComment={onUpdateTaskComment}
                  detailsTopRef={detailsTopRef}
                  commentsHeadingRef={commentsHeadingRef}
                />
              </div>
            ) : (
              <CardContent className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-6 [scrollbar-color:rgba(148,163,184,0.52)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[rgba(148,163,184,0.52)]">
                <TaskEditContent
                  selectedTask={selectedTask}
                  editLabels={editLabels}
                  editLabelInput={editLabelInput}
                  editLabelSuggestions={editLabelSuggestions}
                  editDescription={editDescription}
                  editDeadlineDate={editDeadlineDate}
                  editEpicId={editEpicId}
                  editAssignee={editAssignee}
                  editRelatedTasks={editRelatedTasks}
                  relatedTaskSearch={relatedTaskSearch}
                  newBlockedFollowUpEntry={newBlockedFollowUpEntry}
                  isUpdatingTask={isUpdatingTask}
                  isSubmittingAttachment={isSubmittingAttachment}
                  hasPendingAttachmentUploads={hasPendingAttachmentUploads}
                  pendingAttachmentUploads={pendingAttachmentUploads}
                  isLinkComposerOpen={isLinkComposerOpen}
                  linkUrl={linkUrl}
                  fileInputKey={fileInputKey}
                  attachmentError={attachmentError}
                  taskModalError={taskModalError}
                  projectId={projectId}
                  onEditLabelInputChange={onEditLabelInputChange}
                  onAddEditLabel={onAddEditLabel}
                  onRemoveEditLabel={onRemoveEditLabel}
                  onEditDescriptionChange={onEditDescriptionChange}
                  onEditDeadlineDateChange={onEditDeadlineDateChange}
                  onEditEpicIdChange={onEditEpicIdChange}
                  onEditAssigneeChange={onEditAssigneeChange}
                  onRelatedTaskSearchChange={onRelatedTaskSearchChange}
                  onAddRelatedTask={onAddRelatedTask}
                  onRemoveRelatedTask={onRemoveRelatedTask}
                  availableEpicOptions={availableEpicOptions}
                  availableAssignees={availableAssignees}
                  availableAgentOptions={availableAgentOptions}
                  availableRelatedTaskOptions={availableRelatedTaskOptions}
                  onNewBlockedFollowUpEntryChange={onNewBlockedFollowUpEntryChange}
                  onAddBlockedFollowUpEntry={onAddBlockedFollowUpEntry}
                  onPreviewAttachment={onPreviewAttachmentChange}
                  onDeleteAttachment={onDeleteAttachment}
                  onToggleLinkComposer={onToggleLinkComposer}
                  onAddFileAttachment={onAddFileAttachment}
                  onLinkUrlChange={onLinkUrlChange}
                  onAddLinkAttachment={onAddLinkAttachment}
                  onSaveTask={onSaveTask}
                />
              </CardContent>
            )}
            <CardFooter
              data-calendar-popover-footer-boundary="true"
              className={cn(
                "shrink-0 border-t border-border/60 bg-card/95 px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur supports-[backdrop-filter]:bg-card/90 sm:pb-6 sm:pt-4",
                !isEditing && isMobileKeyboardOpen && !taskModalError && "hidden sm:flex"
              )}
            >
              <div className="flex w-full flex-col gap-3">
                {taskModalError ? (
                  <div className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {taskModalError}
                  </div>
                ) : null}
                {isEditing ? <RecoveryDraftNotice draft={taskEditRecovery} onDiscard={onDiscardTaskEditRecovery} /> : null}
                {isEditing ? liveSaveStatus : null}
                {isEditing ? liveSaveConflictReview : null}

                {isEditing ? (
                  <div className="flex w-full gap-2">
                    <Button
                      type="button"
                      onClick={() => void onSaveTask()}
                      disabled={
                        isUpdatingTask
                      }
                      aria-busy={isUpdatingTask ? "true" : undefined}
                      aria-label={isUpdatingTask ? "Saving changes..." : "Save changes"}
                      className="flex-1"
                    >
                      {isUpdatingTask ? "Saving..." : "Save changes"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => { onDiscardTaskEditRecovery(); onClose(); }}
                      disabled={isUpdatingTask}
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    onClick={onClose}
                    disabled={isUpdatingTask}
                    className="w-full"
                  >
                    Close
                  </Button>
                )}
              </div>
            </CardFooter>
        </DialogContent>
      </Dialog>
      <AttachmentPreviewModal
        attachment={previewAttachment}
        onClose={() => onPreviewAttachmentChange(null)}
      />
    </>
  );
}

const MOBILE_BREAKPOINT_PX = 640;
const KEYBOARD_SHRINK_THRESHOLD_PX = 60;

function useMobileVisualViewportState(isOpen: boolean): {
  style: CSSProperties | undefined;
  isKeyboardOpen: boolean;
} {
  const [viewportState, setViewportState] = useState<{
    style: CSSProperties | undefined;
    isKeyboardOpen: boolean;
  }>({ style: undefined, isKeyboardOpen: false });

  useEffect(() => {
    if (!isOpen || typeof window === "undefined" || !window.visualViewport) {
      return;
    }

    const visualViewport = window.visualViewport;
    const syncViewport = () => {
      if (window.innerWidth >= MOBILE_BREAKPOINT_PX) {
        setViewportState({ style: undefined, isKeyboardOpen: false });
        return;
      }

      const heightDelta = window.innerHeight - visualViewport.height;
      if (heightDelta > KEYBOARD_SHRINK_THRESHOLD_PX) {
        const nextHeight = Math.max(240, Math.round(visualViewport.height));
        const nextTop = Math.max(0, Math.round(visualViewport.offsetTop));
        setViewportState({
          style: {
            height: `${nextHeight}px`,
            maxHeight: `${nextHeight}px`,
            top: `${nextTop}px`,
            bottom: "auto",
          },
          isKeyboardOpen: true,
        });
        return;
      }

      setViewportState({ style: undefined, isKeyboardOpen: false });
    };

    syncViewport();
    visualViewport.addEventListener("resize", syncViewport);
    visualViewport.addEventListener("scroll", syncViewport);
    window.addEventListener("resize", syncViewport);

    return () => {
      visualViewport.removeEventListener("resize", syncViewport);
      visualViewport.removeEventListener("scroll", syncViewport);
      window.removeEventListener("resize", syncViewport);
    };
  }, [isOpen]);

  return isOpen ? viewportState : { style: undefined, isKeyboardOpen: false };
}

function getDeadlineToneClasses(urgency: TaskDeadlineUrgency): string {
  switch (urgency) {
    case "overdue":
      return "border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-200";
    case "soon":
      return "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-200";
    default:
      return "border-border/60 bg-muted/20 text-muted-foreground";
  }
}

function getDeadlineRelativeLabel(deadlineDate: string): string {
  const dayDelta = getTaskDeadlineDayDelta(deadlineDate);
  if (dayDelta === null) {
    return "";
  }

  if (dayDelta < 0) {
    return dayDelta === -1 ? "Overdue since yesterday" : `Overdue by ${Math.abs(dayDelta)} days`;
  }

  if (dayDelta === 0) {
    return "Due today";
  }

  if (dayDelta === 1) {
    return "Due tomorrow";
  }

  return `Due in ${dayDelta} days`;
}

function TaskDeadlineBadge({
  deadlineDate,
  status,
  archivedAt,
  compact = false,
}: {
  deadlineDate: string | null;
  status: string;
  archivedAt: string | null;
  compact?: boolean;
}) {
  if (!deadlineDate) {
    return null;
  }

  const urgency = getTaskDeadlineUrgency({
    deadlineDate,
    status,
    archivedAt,
  });
  const relativeLabel = getDeadlineRelativeLabel(deadlineDate);
  const label = formatTaskDeadlineForDisplay(deadlineDate);

  return (
    <div
      className={[
        "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium",
        getDeadlineToneClasses(urgency),
        compact ? "px-2 py-0.5 text-[11px]" : "",
      ].join(" ")}
      title={relativeLabel ? `${relativeLabel} (${label})` : label}
      aria-label={relativeLabel ? `${relativeLabel} (${label})` : `Deadline ${label}`}
    >
      <Clock3 className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
      <span>{label}</span>
      {relativeLabel ? (
        <span className="hidden sm:inline">- {relativeLabel}</span>
      ) : null}
    </div>
  );
}

function formatTaskActivityDate(value: string): string {
  return new Date(value).toLocaleDateString();
}

function buildTaskPersonHoverLabel(person: TaskPersonSummary): string {
  return person.usernameTag ?? person.displayName;
}

function TaskEpicBadge({
  epic,
  showLabel = true,
}: {
  epic: KanbanTask["epic"];
  showLabel?: boolean;
}) {
  if (!epic) {
    return null;
  }

  const color = getEpicColorFromName(epic.name);

  return (
    <div className="flex flex-col items-center gap-1 text-center sm:items-end sm:text-right">
      {showLabel ? (
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Epic
        </p>
      ) : null}
      <div
        className="inline-flex max-w-full items-center gap-2 rounded-full border px-2.5 py-1.5"
        style={{
          backgroundColor: color.soft,
          borderColor: color.border,
          color: color.accent,
        }}
        title={epic.name}
      >
        <Flag className="h-3.5 w-3.5" />
        <span className="max-w-[180px] truncate text-sm font-medium">{epic.name}</span>
      </div>
    </div>
  );
}

function TaskAssigneeAvatar({
  assignee,
  className,
}: {
  assignee: TaskAssigneeSummary;
  className?: string;
}) {
  if (assignee.kind === "agent") {
    return <AgentAvatar displayName={assignee.displayName} className={className} decorative />;
  }
  if (assignee.avatarSeed) {
    return (
      <UserAvatar
        avatarSeed={assignee.avatarSeed}
        displayName={assignee.displayName}
        className={cn(className, "border-border/70")}
        decorative
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full border border-border/60 bg-primary/10 text-xs font-semibold text-primary",
        className
      )}
    >
      {assignee.displayName.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

function TaskAssigneeBadge({ assignee }: { assignee: TaskAssigneeSummary | null }) {
  const needsReassignment = Boolean(assignee && !assignee.isAssignable);

  return (
    <div
      data-task-assignee-badge="true"
      className="flex flex-col items-center gap-1 text-center sm:items-end sm:text-right"
    >
      <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
        Assignee
      </p>
      <div
        className={cn(
          "inline-flex max-w-full items-center gap-2 rounded-full border px-2.5 py-1.5",
          needsReassignment
            ? "border-amber-500/45 bg-amber-500/[0.08]"
            : "border-border/60 bg-background/85"
        )}
        title={assignee ? assignee.usernameTag ?? assignee.displayName : "Unassigned"}
      >
        {assignee ? (
          <>
            <TaskAssigneeAvatar assignee={assignee} className="h-7 w-7" />
            <span
              data-task-assignee-name="true"
              className="max-w-[160px] truncate text-sm font-medium text-foreground"
            >
              {assignee.displayName}
            </span>
            {assignee.kind === "agent" ? (
              <span className="shrink-0 text-[10px] font-normal text-muted-foreground">agent</span>
            ) : null}
            {needsReassignment ? (
              <TriangleAlert
                aria-label="Needs reassignment"
                className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300"
              />
            ) : null}
          </>
        ) : (
          <>
            <span className="inline-flex h-7 w-7 shrink-0 rounded-full border border-dashed border-border/70 bg-muted/30" />
            <span className="text-sm text-muted-foreground">Unassigned</span>
          </>
        )}
      </div>
    </div>
  );
}

function TaskActivityInline({
  label,
  person,
  fallback,
  timestamp,
}: {
  label: string;
  person: TaskAuthor | null;
  fallback: string;
  timestamp: string;
}) {
  if (!person) {
    return (
      <div className="grid gap-1 rounded-xl border border-border/50 bg-background/75 px-2.5 py-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          {label}
        </p>
        <p className="text-xs text-muted-foreground">{fallback}</p>
      </div>
    );
  }

  return (
    <div
      className="grid min-w-0 gap-1 rounded-xl border border-border/50 bg-background/75 px-2.5 py-2"
      title={`${label}: ${buildTaskPersonHoverLabel(person)}`}
    >
      <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </p>
      <div className="flex min-w-0 items-center gap-1.5">
        {person.kind === "agent" ? (
          <AgentAvatar
            displayName={person.displayName}
            className="h-5 w-5 border-border/70"
            decorative
          />
        ) : (
          <UserAvatar
            avatarSeed={person.avatarSeed}
            displayName={person.displayName}
            className="h-5 w-5 border-border/70"
            decorative
          />
        )}
        <span className="max-w-[96px] truncate text-xs font-medium text-foreground">
          {person.displayName}
        </span>
      </div>
      <span className="text-[11px] text-muted-foreground">
        {formatTaskActivityDate(timestamp)}
      </span>
    </div>
  );
}

interface TaskOptionsMenuProps {
  currentStatus: TaskStatus;
  currentEpic: KanbanTask["epic"];
  epicOptions: ProjectEpicOption[];
  currentAssignee: TaskAssigneeSummary | null;
  assigneeOptions: ProjectTaskCollaborator[];
  agentOptions: ProjectActorSummary[];
  isArchived: boolean;
  isMutating: boolean;
  onStartEdit: () => void;
  onQuickEpicChange: (value: string) => void | Promise<void>;
  onQuickAssigneeChange: (value: ProjectActorReference | null) => void | Promise<void>;
  onMoveTask: (nextStatus: TaskStatus) => void;
  onArchiveTask: () => void | Promise<void>;
  onUnarchiveTask: () => void | Promise<void>;
  onRequestDeleteTask: () => void;
}

function TaskOptionsMenu({
  currentStatus,
  currentEpic,
  epicOptions,
  currentAssignee,
  assigneeOptions,
  agentOptions,
  isArchived,
  isMutating,
  onStartEdit,
  onQuickEpicChange,
  onQuickAssigneeChange,
  onMoveTask,
  onArchiveTask,
  onUnarchiveTask,
  onRequestDeleteTask,
}: TaskOptionsMenuProps) {
  const canDelete = useProjectCapability("task:delete");
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeSubmenu, setActiveSubmenu] = useState<"move" | "epic" | "assignee" | null>(null);

  const closeMenu = () => {
    setIsMenuOpen(false);
    setActiveSubmenu(null);
  };

  const menuRef = useDismissibleMenu<HTMLDivElement>(isMenuOpen, closeMenu);

  return (
    <div ref={menuRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Task options"
        aria-expanded={isMenuOpen}
        onClick={() => {
          setIsMenuOpen((previous) => {
            if (previous) {
              setActiveSubmenu(null);
            }

            return !previous;
          });
        }}
      >
        <MoreHorizontal className="h-4 w-4" />
      </Button>
      {isMenuOpen ? (
        <div className="absolute right-0 z-20 mt-1 max-h-[min(70dvh,28rem)] w-60 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-md border border-border/70 bg-background p-1 shadow-md sm:max-h-none sm:w-44 sm:overflow-visible">
          <Button
            type="button"
            variant="ghost"
            className="w-full justify-start"
            disabled={isMutating}
            onClick={() => {
              onStartEdit();
              closeMenu();
            }}
          >
            <Pencil className="h-4 w-4" />
            Edit
          </Button>
          {!isArchived ? (
            <div className="relative">
              <Button
                type="button"
                variant="ghost"
                className="w-full justify-between"
                disabled={isMutating}
                aria-haspopup="menu"
                aria-expanded={activeSubmenu === "move"}
                aria-controls="task-options-submenu-move"
                onClick={() =>
                  setActiveSubmenu((previous) => (previous === "move" ? null : "move"))
                }
              >
                <span className="inline-flex items-center gap-2">
                  <ArrowRightLeft className="h-4 w-4" />
                  Move to
                </span>
                <ChevronRight
                  className={cn(
                    "h-4 w-4 transition-transform sm:rotate-0",
                    activeSubmenu === "move" && "rotate-90"
                  )}
                />
              </Button>
              <div
                id="task-options-submenu-move"
                role="menu"
                className={cn(
                  "mt-1 ml-2 border-l border-border/60 pl-2 sm:absolute sm:right-full sm:top-0 sm:z-30 sm:ml-0 sm:mr-1 sm:mt-0 sm:w-36 sm:rounded-md sm:border sm:border-border/70 sm:bg-background sm:p-1 sm:shadow-md sm:transition",
                  activeSubmenu === "move"
                    ? "block sm:visible sm:pointer-events-auto sm:opacity-100"
                    : "hidden sm:block sm:invisible sm:pointer-events-none sm:opacity-0"
                )}
              >
                {TASK_STATUSES.map((nextStatus) => (
                  <Button
                    key={nextStatus}
                    type="button"
                    variant="ghost"
                    className="w-full justify-start"
                    disabled={nextStatus === currentStatus || isMutating}
                    onClick={() => {
                      onMoveTask(nextStatus);
                      closeMenu();
                    }}
                  >
                    {nextStatus}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          <div className="relative">
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-between"
              aria-label="Epic options"
              disabled={isMutating}
              aria-haspopup="menu"
              aria-expanded={activeSubmenu === "epic"}
              aria-controls="task-options-submenu-epic"
              onClick={() =>
                setActiveSubmenu((previous) => (previous === "epic" ? null : "epic"))
              }
            >
              <span className="inline-flex items-center gap-2">
                <Flag className="h-4 w-4" />
                Epic
              </span>
              <span className="inline-flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                <span className="max-w-[76px] truncate">{currentEpic?.name ?? "None"}</span>
                <ChevronRight
                  className={cn(
                    "h-4 w-4 shrink-0 transition-transform sm:rotate-0",
                    activeSubmenu === "epic" && "rotate-90"
                  )}
                />
              </span>
            </Button>
            <div
              id="task-options-submenu-epic"
              role="menu"
              data-task-options-submenu="epic"
              className={cn(
                "mt-1 ml-2 border-l border-border/60 pl-2 sm:absolute sm:right-full sm:top-0 sm:z-30 sm:ml-0 sm:mr-1 sm:mt-0 sm:w-64 sm:rounded-md sm:border sm:border-border/70 sm:bg-background sm:p-1 sm:shadow-md sm:transition",
                activeSubmenu === "epic"
                  ? "block sm:visible sm:pointer-events-auto sm:opacity-100"
                  : "hidden sm:block sm:invisible sm:pointer-events-none sm:opacity-0"
              )}
            >
              <div className="max-h-72 space-y-1 overflow-y-auto">
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full justify-between"
                  disabled={!currentEpic || isMutating}
                  onClick={() => {
                    void onQuickEpicChange("");
                    closeMenu();
                  }}
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-dashed border-border/70 bg-muted/30">
                      <Flag className="h-3.5 w-3.5 text-muted-foreground" />
                    </span>
                    <span className="min-w-0 text-left">
                      <span className="block truncate text-sm font-medium">No epic</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        Leave this task outside an epic
                      </span>
                    </span>
                  </span>
                  {!currentEpic ? <Check className="h-4 w-4" /> : null}
                </Button>

                {epicOptions.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-muted-foreground">
                    Create an epic in the Epics section to link it here.
                  </p>
                ) : (
                  epicOptions.map((epic) => {
                    const color = getEpicColorFromName(epic.name);
                    const isSelected = epic.id === currentEpic?.id;

                    return (
                      <Button
                        key={epic.id}
                        type="button"
                        variant="ghost"
                        className="h-auto w-full justify-between py-2"
                        disabled={isSelected || isMutating}
                        onClick={() => {
                          void onQuickEpicChange(epic.id);
                          closeMenu();
                        }}
                      >
                        <span className="inline-flex min-w-0 items-center gap-2">
                          <span
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border"
                            style={{
                              backgroundColor: color.soft,
                              borderColor: color.border,
                              color: color.accent,
                            }}
                          >
                            <Flag className="h-3.5 w-3.5" />
                          </span>
                          <span className="min-w-0 text-left">
                            <span className="block truncate text-sm font-medium">{epic.name}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {epic.archived ? "Archived · " : ""}
                              {epic.status} · {epic.progressPercent}% complete · {epic.taskCount} task
                              {epic.taskCount === 1 ? "" : "s"}
                            </span>
                          </span>
                        </span>
                        {isSelected ? <Check className="h-4 w-4" /> : null}
                      </Button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
          <div className="relative">
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-between"
              aria-label="Assignee options"
              disabled={isMutating}
              aria-haspopup="menu"
              aria-expanded={activeSubmenu === "assignee"}
              aria-controls="task-options-submenu-assignee"
              onClick={() =>
                setActiveSubmenu((previous) => (previous === "assignee" ? null : "assignee"))
              }
            >
              <span className="inline-flex items-center gap-2">
                <UserRound className="h-4 w-4" />
                Assignee
              </span>
              <span className="inline-flex items-center text-muted-foreground">
                <ChevronRight
                  className={cn(
                    "h-4 w-4 shrink-0 transition-transform sm:rotate-0",
                    activeSubmenu === "assignee" && "rotate-90"
                  )}
                />
              </span>
            </Button>
            <div
              id="task-options-submenu-assignee"
              role="menu"
              data-task-options-submenu="assignee"
              className={cn(
                "mt-1 ml-2 border-l border-border/60 pl-2 sm:absolute sm:right-full sm:top-0 sm:z-30 sm:ml-0 sm:mr-1 sm:mt-0 sm:w-64 sm:rounded-md sm:border sm:border-border/70 sm:bg-background sm:p-1 sm:shadow-md sm:transition",
                activeSubmenu === "assignee"
                  ? "block sm:visible sm:pointer-events-auto sm:opacity-100"
                  : "hidden sm:block sm:invisible sm:pointer-events-none sm:opacity-0"
              )}
            >
              <div className="max-h-72 space-y-1 overflow-y-auto">
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full justify-between"
                  disabled={!currentAssignee || isMutating}
                  onClick={() => {
                    void onQuickAssigneeChange(null);
                    closeMenu();
                  }}
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <span className="inline-flex h-7 w-7 shrink-0 rounded-full border border-dashed border-border/70 bg-muted/30" />
                    <span className="min-w-0 text-left">
                      <span className="block truncate text-sm font-medium">Unassigned</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        Leave without an assignee
                      </span>
                    </span>
                  </span>
                  {!currentAssignee ? <Check className="h-4 w-4" /> : null}
                </Button>

                {assigneeOptions.map((assignee) => {
                  const optionActor = { kind: "human" as const, id: assignee.id };
                  const isSelected =
                    currentAssignee !== null &&
                    getProjectActorKey(currentAssignee) === getProjectActorKey(optionActor);

                  return (
                    <Button
                      key={assignee.id}
                      type="button"
                      variant="ghost"
                      className="h-auto w-full justify-between py-2"
                      disabled={isSelected || isMutating}
                      onClick={() => {
                        void onQuickAssigneeChange(optionActor);
                        closeMenu();
                      }}
                    >
                      <span
                        className="inline-flex min-w-0 items-center gap-2"
                        title={buildTaskPersonHoverLabel(assignee)}
                      >
                        <UserAvatar
                          avatarSeed={assignee.avatarSeed}
                          displayName={assignee.displayName}
                          className="h-7 w-7 border-border/70"
                          decorative
                        />
                        <span className="min-w-0 text-left">
                          <span className="block truncate text-sm font-medium">
                            {assignee.displayName}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {formatProjectCollaboratorRole(assignee.projectRole)}
                          </span>
                        </span>
                      </span>
                      {isSelected ? <Check className="h-4 w-4" /> : null}
                    </Button>
                  );
                })}
                {agentOptions.map((agent) => {
                  const isSelected =
                    currentAssignee !== null &&
                    getProjectActorKey(currentAssignee) === getProjectActorKey(agent);

                  return (
                    <Button
                      key={`agent:${agent.id}`}
                      type="button"
                      variant="ghost"
                      className="h-auto min-h-12 w-full justify-between py-2"
                      disabled={isSelected || isMutating}
                      onClick={() => {
                        void onQuickAssigneeChange({ kind: "agent", id: agent.id });
                        closeMenu();
                      }}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <AgentAvatar
                          displayName={agent.displayName}
                          className="h-7 w-7"
                          decorative
                        />
                        <span className="min-w-0 text-left">
                          <span className="block truncate text-sm font-medium">
                            {agent.displayName}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            Agent credential
                          </span>
                        </span>
                      </span>
                      {isSelected ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Badge variant="outline" className="text-[10px]">
                          Agent
                        </Badge>
                      )}
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>
          {currentStatus === "Done" && !isArchived ? (
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-start"
              disabled={isMutating}
              onClick={() => {
                void onArchiveTask();
                closeMenu();
              }}
            >
              <Archive className="h-4 w-4" />
              {isMutating ? "Working..." : "Archive"}
            </Button>
          ) : null}
          {isArchived ? (
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-start"
              disabled={isMutating}
              onClick={() => {
                void onUnarchiveTask();
                closeMenu();
              }}
            >
              <Undo2 className="h-4 w-4" />
              Unarchive
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
            disabled={!canDelete || isMutating}
            onClick={() => {
              closeMenu();
              onRequestDeleteTask();
            }}
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function pruneCommentMentionSelections(
  selections: TaskCommentMentionSelection[],
  richTextValue: string
) {
  if (selections.length === 0) {
    return selections;
  }

  const visibleMentionUsernames = new Set(
    parseMentions(richTextToPlainText(richTextValue)).mentions.map((mention) =>
      mention.username.toLowerCase()
    )
  );

  return selections.filter((selection) =>
    visibleMentionUsernames.has(selection.username.toLowerCase())
  );
}

interface CommentAgentMentionDraft {
  credentialId: string;
  label: string;
}

function pruneCommentAgentMentionSelections(
  selections: CommentAgentMentionDraft[],
  richTextValue: string
) {
  if (selections.length === 0) {
    return selections;
  }

  // The stored token text is HTML-escaped (`@{R&amp;D bot}`); compare against
  // the decoded projection so labels with entities keep their selection.
  const plainText = decodeRichTextEntities(richTextToPlainText(richTextValue));
  const seenCredentialIds = new Set<string>();

  return selections.filter((selection) => {
    if (seenCredentialIds.has(selection.credentialId)) {
      return false;
    }
    if (!hasAgentMentionToken(plainText, selection.label)) {
      return false;
    }

    seenCredentialIds.add(selection.credentialId);
    return true;
  });
}

function buildCommentAgentMentionSelection(
  member: MentionAutocompleteMember
): CommentAgentMentionDraft | null {
  if (member.kind !== "agent") {
    return null;
  }

  const token = buildMentionAutocompleteDisplayValue(member);
  if (!token) {
    return null;
  }

  return {
    credentialId: member.id,
    label: member.displayName,
  };
}

function buildCommentMentionSelection(
  member: MentionAutocompleteMember
): TaskCommentMentionSelection | null {
  if (!member.usernameTag) {
    return null;
  }

  const [username, discriminator] = member.usernameTag.split("#", 2);
  if (!username) {
    return null;
  }

  return {
    userId: member.id,
    username,
    discriminator: discriminator || null,
  };
}

function TaskReadOnlyContent({
  canEdit,
  selectedTask,
  taskComments,
  taskCommentsError,
  isLoadingTaskComments,
  newTaskComment,
  commentMentionSelections,
  commentAgentMentionSelections,
  onCommentMentionSelectionsChange,
  onCommentAgentMentionSelectionsChange,
  commentRecovery,
  onDiscardCommentRecovery,
  isSubmittingTaskComment,
  commentAttachments,
  pendingCommentAttachmentUploads,
  commentAttachmentInputKey,
  onPreviewAttachment,
  onActivateEditMode,
  onOpenRelatedTask,
  projectId,
  mentionUsers,
  onNewTaskCommentChange,
  onSubmitTaskComment,
  onAddCommentAttachments,
  onRemoveCommentAttachment,
  taskCommentReactions,
  toggleReaction,
  handleAddReaction,
  currentActorUserId,
  onUpdateTaskComment,
  detailsTopRef,
  commentsHeadingRef,
}: {
  canEdit: boolean;
  selectedTask: KanbanTask;
  taskComments: TaskComment[];
  taskCommentsError: string | null;
  isLoadingTaskComments: boolean;
  newTaskComment: string;
  commentMentionSelections: TaskCommentMentionSelection[];
  commentAgentMentionSelections: CommentAgentMentionDraft[];
  onCommentMentionSelectionsChange: (value: TaskCommentMentionSelection[] | ((previous: TaskCommentMentionSelection[]) => TaskCommentMentionSelection[])) => void;
  onCommentAgentMentionSelectionsChange: (value: CommentAgentMentionDraft[] | ((previous: CommentAgentMentionDraft[]) => CommentAgentMentionDraft[])) => void;
  commentRecovery: RecoveryDraftState;
  onDiscardCommentRecovery: () => void;
  isSubmittingTaskComment: boolean;
  commentAttachments: TaskAttachment[];
  pendingCommentAttachmentUploads: PendingAttachmentUpload[];
  commentAttachmentInputKey: number;
  onPreviewAttachment: (attachment: TaskAttachment | null) => void;
  onActivateEditMode: () => void;
  onOpenRelatedTask: (taskId: string) => void;
  projectId: string;
  mentionUsers: MentionDisplayUser[];
  onNewTaskCommentChange: (value: string) => void;
  onSubmitTaskComment: (
    mentionSelections?: TaskCommentMentionSelection[],
    agentMentionSelections?: TaskCommentAgentMentionSelection[],
    attachmentIds?: string[]
  ) => void | Promise<void>;
  onAddCommentAttachments: (files: File[]) => void | Promise<void>;
  onRemoveCommentAttachment: (attachmentId: string) => void | Promise<void>;
  taskCommentReactions: Map<string, TaskCommentReaction[]>;
  toggleReaction: (commentId: string, emoji: string) => void;
  handleAddReaction: (commentId: string) => (emoji: string) => void;
  currentActorUserId?: string;
  onUpdateTaskComment?: (
    commentId: string,
    content: string,
    agentMentionSelections?: TaskCommentAgentMentionSelection[]
  ) => void | Promise<void>;
  detailsTopRef: RefObject<HTMLDivElement | null>;
  commentsHeadingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentContent, setEditingCommentContent] = useState("");
  const [editingAgentMentionSelections, setEditingAgentMentionSelections] = useState<
    CommentAgentMentionDraft[]
  >([]);
  const [isSavingCommentEdit, setIsSavingCommentEdit] = useState(false);
  const [editingCommentError, setEditingCommentError] = useState<string | null>(null);

  const handleEditCommentMentionSelect = useCallback(
    (member: MentionAutocompleteMember) => {
      const selectedAgentMention = buildCommentAgentMentionSelection(member);
      if (selectedAgentMention) {
        setEditingAgentMentionSelections((previousSelections) => [
          ...previousSelections,
          selectedAgentMention,
        ]);
      }
    },
    []
  );

  useEffect(() => {
    setEditingAgentMentionSelections((previousSelections) =>
      pruneCommentAgentMentionSelections(previousSelections, editingCommentContent)
    );
  }, [editingCommentContent]);

  const handleStartEditComment = useCallback((comment: TaskComment) => {
    setEditingCommentId(comment.id);
    setEditingCommentContent(comment.content);
    const initialAgentMentions: CommentAgentMentionDraft[] = (
      comment.agentMentions ?? []
    ).map((mention) => ({
      credentialId: mention.credentialId,
      label: mention.label,
    }));
    setEditingAgentMentionSelections(
      pruneCommentAgentMentionSelections(initialAgentMentions, comment.content)
    );
    setEditingCommentError(null);
  }, []);

  const handleCancelEditComment = useCallback(() => {
    setEditingCommentId(null);
    setEditingCommentContent("");
    setEditingAgentMentionSelections([]);
    setEditingCommentError(null);
  }, []);

  const handleSaveEditComment = useCallback(
    async (commentId: string) => {
      if (!onUpdateTaskComment) {
        return;
      }

      const plainText = richTextToPlainText(editingCommentContent);
      const targetComment = taskComments.find((c) => c.id === commentId);
      const hasAttachments = (targetComment?.attachments?.length ?? 0) > 0;
      if (!plainText && !hasAttachments) {
        setEditingCommentError("Comment cannot be empty.");
        return;
      }
      if (plainText.length > MAX_TASK_COMMENT_LENGTH) {
        setEditingCommentError("Comment must be 4000 characters or fewer.");
        return;
      }

      const submittedCommentId = commentId;
      const submittedContent = editingCommentContent;
      setIsSavingCommentEdit(true);
      setEditingCommentError(null);
      try {
        await onUpdateTaskComment(
          commentId,
          editingCommentContent,
          editingAgentMentionSelections.map((selection) => ({
            credentialId: selection.credentialId,
          }))
        );
        setEditingCommentId((currentId) =>
          currentId === submittedCommentId ? null : currentId
        );
        setEditingCommentContent((currentContent) =>
          currentContent === submittedContent ? "" : currentContent
        );
        setEditingAgentMentionSelections([]);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Could not update comment.";
        setEditingCommentError(message);
      } finally {
        setIsSavingCommentEdit(false);
      }
    },
    [
      editingAgentMentionSelections,
      editingCommentContent,
      onUpdateTaskComment,
      taskComments,
    ]
  );

  const renderedCommentAttachmentIds = new Set(
    taskComments.flatMap((comment) =>
      (comment.attachments ?? []).map((attachment) => attachment.id)
    )
  );
  const commentDraftAttachmentIds = new Set([
    ...commentAttachments.map((attachment) => attachment.id),
    ...renderedCommentAttachmentIds,
  ]);
  const taskAttachments = selectedTask.attachments.filter(
    (attachment) =>
      !attachment.commentId && !commentDraftAttachmentIds.has(attachment.id)
  );
  const descriptionImages = taskAttachments.filter(
    (attachment) => isImageAttachment(attachment.kind, attachment.mimeType)
  );
  const supplementaryAttachments = taskAttachments.filter(
    (attachment) => !isImageAttachment(attachment.kind, attachment.mimeType)
  );
  const visibleCommentDraftAttachments = commentAttachments.filter(
    (attachment) => !renderedCommentAttachmentIds.has(attachment.id)
  );
  const commentImages = visibleCommentDraftAttachments.filter((attachment) =>
    isImageAttachment(attachment.kind, attachment.mimeType)
  );
  const commentFiles = visibleCommentDraftAttachments.filter(
    (attachment) => !isImageAttachment(attachment.kind, attachment.mimeType)
  );
  const pendingCommentImages = pendingCommentAttachmentUploads.filter((upload) =>
    upload.mimeType?.startsWith("image/")
  );
  const pendingCommentFiles = pendingCommentAttachmentUploads.filter(
    (upload) => !upload.mimeType?.startsWith("image/")
  );
  const hasAttachments = supplementaryAttachments.length > 0;
  const hasRelatedTasks = selectedTask.relatedTasks.length > 0;
  const hasCommentDraftAttachments =
    visibleCommentDraftAttachments.length > 0 ||
    pendingCommentAttachmentUploads.length > 0;
  const commentDraftText = richTextToPlainText(newTaskComment);
  const commentDraftTooLong =
    commentDraftText.length > MAX_TASK_COMMENT_LENGTH;

  const handleCommentMentionSelect = (member: MentionAutocompleteMember) => {
    const selectedMention = buildCommentMentionSelection(member);
    if (selectedMention) {
      onCommentMentionSelectionsChange((previousSelections) => [
        ...previousSelections,
        selectedMention,
      ]);
    }

    const selectedAgentMention = buildCommentAgentMentionSelection(member);
    if (selectedAgentMention) {
      onCommentAgentMentionSelectionsChange((previousSelections) => [
        ...previousSelections,
        selectedAgentMention,
      ]);
    }
  };

  useEffect(() => {
    onCommentMentionSelectionsChange((previousSelections) =>
      pruneCommentMentionSelections(previousSelections, newTaskComment)
    );
    onCommentAgentMentionSelectionsChange((previousSelections) =>
      pruneCommentAgentMentionSelections(previousSelections, newTaskComment)
    );
  }, [newTaskComment, onCommentMentionSelectionsChange, onCommentAgentMentionSelectionsChange]);

  return (
    <>
      <div
        data-testid="task-modal-scroll-body"
        className="min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-6 sm:pb-5 sm:pt-5 [scrollbar-color:rgba(148,163,184,0.52)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[rgba(148,163,184,0.52)]"
      >
        <div
          ref={detailsTopRef}
          data-testid="task-details-panel"
          className="space-y-4 scroll-mt-4"
        >
        <TaskDeadlineBadge
          deadlineDate={selectedTask.deadlineDate}
          status={selectedTask.status}
          archivedAt={selectedTask.archivedAt}
        />
        {selectedTask.labels.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {selectedTask.labels.map((label) => (
              <span
                key={label}
                className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium text-slate-900"
                style={{
                  backgroundColor: getTaskLabelColor(label),
                }}
              >
                {label}
              </span>
            ))}
          </div>
        ) : null}
        {selectedTask.status === "Blocked" ? (
          <div
            className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-200"
            onDoubleClick={() => {
              if (!canEdit) {
                return;
              }

              onActivateEditMode();
            }}
          >
            <div className="mb-1 flex items-center gap-2 font-medium">
              <TriangleAlert className="h-4 w-4" />
              Blocked follow-up
            </div>
            {selectedTask.blockedFollowUps.length === 0 ? (
              <p className="whitespace-pre-wrap break-words">No follow-up added yet.</p>
            ) : (
              <div className="space-y-1.5">
                {selectedTask.blockedFollowUps.map((entry) => (
                  <article
                    key={entry.id}
                    className="grid gap-1 rounded-md border border-amber-500/30 bg-amber-500/5 px-2 py-1.5 sm:grid-cols-[90px_1fr] sm:gap-2"
                  >
                    <p className="text-[11px] font-medium opacity-90">
                      {formatFollowUpTimestamp(entry.createdAt)}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-[13px]">
                      {entry.content}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : null}
        <RichTextContent
          html={selectedTask.description}
          emptyContentHtml="<p>No description provided.</p>"
          className="text-sm text-muted-foreground"
          mentionUsers={mentionUsers}
          onDoubleClick={() => {
            if (!canEdit) {
              return;
            }

            onActivateEditMode();
          }}
        />
        <ImageAttachmentGrid
          attachments={descriptionImages}
          onPreview={onPreviewAttachment}
        />
        {hasAttachments ? (
          <div className="grid gap-2 rounded-md border border-border/60 bg-muted/20 p-3">
            <p className="text-sm font-medium">Attachments</p>
            <AttachmentFileList
              attachments={supplementaryAttachments}
              onPreview={onPreviewAttachment}
            />
          </div>
        ) : null}
        {hasRelatedTasks ? (
          <div className="grid gap-2 rounded-md border border-border/60 bg-muted/20 p-3">
            <p className="text-sm font-medium">Related tasks</p>
            <div className="flex flex-wrap gap-2">
              {selectedTask.relatedTasks.map((task) => (
                <RelatedTaskPill
                  key={task.id}
                  task={task}
                  onClick={() => onOpenRelatedTask(task.id)}
                />
              ))}
            </div>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <TaskActivityInline
            label="Created by"
            person={selectedTask.createdBy}
            fallback="Unknown creator"
            timestamp={selectedTask.createdAt}
          />
          <TaskActivityInline
            label="Last updated by"
            person={selectedTask.updatedBy}
            fallback="Unknown collaborator"
            timestamp={selectedTask.updatedAt}
          />
        </div>
        </div>
        <section
          aria-labelledby="task-comments-heading"
          data-testid="task-comments-panel"
          className="space-y-3 pt-2 sm:pt-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <h3
                ref={commentsHeadingRef}
                id="task-comments-heading"
                className="scroll-mt-4 text-sm font-medium"
              >
                Comments
              </h3>
            </div>
            <span className="text-xs text-muted-foreground">
              {selectedTask.commentCount} comment{selectedTask.commentCount === 1 ? "" : "s"}
            </span>
          </div>

          {isLoadingTaskComments && taskComments.length === 0 ? (
            <>
              <div aria-hidden className="space-y-2.5">
                {Array.from({ length: 2 }).map((_, index) => (
                  <div
                    key={index}
                    className="rounded-xl border border-border/50 bg-background/80 px-3 py-2"
                  >
                    <div className="flex items-start gap-2.5">
                      <Skeleton className="mt-0.5 h-8 w-8 shrink-0 rounded-full" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <Skeleton className="h-3 w-32" />
                        <Skeleton className="h-3 w-full" />
                        <Skeleton className="h-3 w-2/3" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <SkeletonStatus label="Loading comments..." />
            </>
          ) : taskComments.length > 0 ? (
            <div className="space-y-2.5">
              {taskComments.map((comment) => (
                <article
                  key={comment.id}
                  className="rounded-xl border border-border/50 bg-background/80 px-3 py-2.5 sm:py-2"
                >
                  <div className="flex items-start gap-2 sm:gap-2.5">
                    {isAgentCommentAuthor(comment.author) ? (
                      <AgentAvatar
                        displayName={comment.author.displayName}
                        className="mt-0.5 h-8 w-8 border-border/70"
                        decorative
                      />
                    ) : (
                      <UserAvatar
                        avatarSeed={comment.author.avatarSeed}
                        displayName={comment.author.displayName}
                        className="mt-0.5 h-8 w-8 border-border/70"
                        decorative
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <p className="text-sm font-medium">{comment.author.displayName}</p>
                          {isAgentCommentAuthor(comment.author) ? <AgentCredentialDescriptiveLabels labels={comment.author.agentCredentialDescriptiveLabels} /> : null}
                          {getCommentIdentityMeta(comment.author) ? (
                            <p className="text-[11px] text-muted-foreground">
                              {getCommentIdentityMeta(comment.author)}
                            </p>
                          ) : null}
                          <p className="text-[11px] text-muted-foreground">
                            {formatTaskCommentTimestamp(comment.createdAt)}
                          </p>
                          {comment.updatedAt ? (
                            <p
                              data-testid={`comment-edited-${comment.id}`}
                              className="text-[11px] text-muted-foreground"
                            >
                              (edited {formatTaskCommentTimestamp(comment.updatedAt)})
                            </p>
                          ) : null}
                        </div>
                        {canEdit &&
                        comment.author.kind === "user" &&
                        Boolean(currentActorUserId) &&
                        comment.author.id === currentActorUserId &&
                        editingCommentId !== comment.id ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={isSavingCommentEdit}
                            className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground sm:h-6 sm:w-6"
                            onClick={() => handleStartEditComment(comment)}
                            aria-label="Edit comment"
                            data-testid={`edit-comment-button-${comment.id}`}
                          >
                            <Pencil className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                          </Button>
                        ) : null}
                      </div>

                      {editingCommentId === comment.id ? (
                        <div
                          className="mt-2 space-y-2"
                          data-testid={`edit-comment-form-${comment.id}`}
                        >
                          <div
                            className={cn(
                              "rounded-md border border-input bg-background transition-colors focus-within:border-ring/60",
                              isSavingCommentEdit && "pointer-events-none opacity-60"
                            )}
                            aria-disabled={isSavingCommentEdit}
                          >
                            <RichTextEditor
                              id={`edit-comment-input-${comment.id}`}
                              value={editingCommentContent}
                              onChange={(value) => {
                                if (!isSavingCommentEdit) {
                                  setEditingCommentContent(value);
                                }
                              }}
                              placeholder="Edit comment..."
                              ariaLabel="Edit task comment"
                              mentionProjectId={projectId}
                              agentMentionsEnabled
                              onMentionSelect={handleEditCommentMentionSelect}
                              className="space-y-0"
                              editorClassName="min-h-11 border-0 focus-visible:border-transparent"
                              hideToolbar
                            />
                          </div>
                          {editingCommentError ? (
                            <p
                              className="text-xs text-destructive"
                              role="alert"
                              data-testid={`edit-comment-error-${comment.id}`}
                            >
                              {editingCommentError}
                            </p>
                          ) : null}
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={isSavingCommentEdit}
                              onClick={handleCancelEditComment}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={
                                isSavingCommentEdit ||
                                (!richTextToPlainText(editingCommentContent) &&
                                  (comment.attachments?.length ?? 0) === 0) ||
                                richTextToPlainText(editingCommentContent).length >
                                  MAX_TASK_COMMENT_LENGTH
                              }
                              onClick={() => void handleSaveEditComment(comment.id)}
                            >
                              {isSavingCommentEdit ? "Saving..." : "Save"}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <TaskCommentBody
                          commentId={comment.id}
                          authorDisplayName={comment.author.displayName}
                          content={comment.content}
                          mentionUsers={mentionUsers}
                        />
                      )}
                      <div className="mt-2 space-y-2">
                        <ImageAttachmentGrid
                          attachments={getCommentImageAttachments(comment)}
                          onPreview={onPreviewAttachment}
                          compact
                        />
                        <AttachmentFileList
                          attachments={getCommentFileAttachments(comment)}
                          onPreview={onPreviewAttachment}
                        />
                      </div>
                      {canEdit ? (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 sm:gap-1">
                          {(taskCommentReactions.get(comment.id) ?? []).map((reaction) => (
                            <button
                              key={reaction.emoji}
                              title={reaction.reactions?.map(({ actor }) => `${actor.displayName}${actor.kind === "agent" ? " (agent)" : ""}`).join(", ")}
                              type="button"
                              onClick={() => void toggleReaction(comment.id, reaction.emoji)}
                              className={cn(
                                "inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs transition-colors sm:min-h-0 sm:px-1.5",
                                reaction.reacted
                                  ? "border-primary/40 bg-primary/12 text-foreground"
                                  : "border-border/60 bg-muted/40 text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground"
                              )}
                            >
                              <span>{reaction.emoji}</span>
                              {reaction.count > 1 && <span>{reaction.count}</span>}
                            </button>
                          ))}
                          <EmojiPickerButton
                            presentation="field"
                            className="h-8 w-8 sm:h-6 sm:w-6"
                            onSelectEmoji={handleAddReaction(comment.id)}
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No comments yet.</p>
          )}

          {taskCommentsError ? (
            <p className="text-xs text-destructive">{taskCommentsError}</p>
          ) : null}
          {canEdit ? <RecoveryDraftNotice draft={commentRecovery} onDiscard={onDiscardCommentRecovery} /> : null}
        </section>
      </div>

      {canEdit ? (
        <div
          data-testid="task-comment-composer-dock"
          className="shrink-0 space-y-2 border-t border-border/60 bg-card/95 px-4 py-2.5 backdrop-blur supports-[backdrop-filter]:bg-card/90 sm:px-6 sm:py-3"
        >
            <label htmlFor="task-comment-input" className="sr-only">
              Task comment
            </label>
            <div
              role="region"
              aria-label="Comment composer"
              data-testid="task-comment-composer"
              className="group/composer rounded-md border border-input bg-background transition-colors focus-within:border-ring/60"
            >
              <RichTextEditor
                id="task-comment-input"
                value={newTaskComment}
                onChange={onNewTaskCommentChange}
                placeholder="Add a task comment..."
                ariaLabel="Task comment"
                mentionProjectId={projectId}
                agentMentionsEnabled
                onMentionSelect={handleCommentMentionSelect}
                className="space-y-0"
                editorClassName="min-h-11 max-h-28 overflow-y-auto border-0 focus-visible:border-transparent sm:max-h-36"
                onPasteFiles={onAddCommentAttachments}
                editorCornerActions={
                  <>
                    <input
                      key={commentAttachmentInputKey}
                      id="task-comment-attachment-file"
                      type="file"
                      accept={ALLOWED_ATTACHMENT_MIME_TYPES.join(",")}
                      multiple
                      onChange={(event) =>
                        void onAddCommentAttachments(
                          Array.from(event.target.files ?? [])
                        )
                      }
                      className="hidden"
                    />
                    <label
                      htmlFor="task-comment-attachment-file"
                      aria-label="Add files to comment"
                      // Keeps the caret in the comment input so the corner
                      // actions stay visible while the picker opens.
                      onMouseDown={(event) => event.preventDefault()}
                      className={cn(
                        // The 44px box is the tap target; the chip inside
                        // matches the emoji field button next to it.
                        "flex h-11 w-11 cursor-pointer items-center justify-center text-muted-foreground transition-opacity hover:text-foreground",
                        hasCommentDraftAttachments
                          ? "opacity-100"
                          : "pointer-events-none opacity-0 group-focus-within/composer:pointer-events-auto group-focus-within/composer:opacity-100 [@media(pointer:coarse)]:pointer-events-auto [@media(pointer:coarse)]:opacity-100"
                      )}
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-full border border-border/70 bg-background/90 shadow-sm backdrop-blur">
                        <Paperclip className="h-3.5 w-3.5" />
                      </span>
                    </label>
                  </>
                }
                hideToolbar
              />
              {hasCommentDraftAttachments ? (
                <div className="space-y-2 border-t border-border/60 px-3 py-2.5">
                  <ImageAttachmentGrid
                    attachments={commentImages}
                    pendingUploads={pendingCommentImages}
                    onPreview={onPreviewAttachment}
                    onRemove={onRemoveCommentAttachment}
                    compact
                  />
                  <AttachmentFileList
                    attachments={commentFiles}
                    pendingUploads={pendingCommentFiles}
                    onPreview={onPreviewAttachment}
                    onRemove={onRemoveCommentAttachment}
                  />
                </div>
              ) : null}
            </div>
            <div className="flex items-center justify-end gap-2">
              {commentDraftText.length >= TASK_COMMENT_LIMIT_HINT_THRESHOLD ? (
                <p
                  aria-live="polite"
                  className={cn(
                    "mr-auto text-xs",
                    commentDraftTooLong ? "text-destructive" : "text-amber-600"
                  )}
                >
                  {commentDraftText.length}/{MAX_TASK_COMMENT_LENGTH} characters
                </p>
              ) : null}
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  void onSubmitTaskComment(
                    commentMentionSelections,
                    commentAgentMentionSelections.map((selection) => ({
                      credentialId: selection.credentialId,
                    })),
                    commentAttachments.map((attachment) => attachment.id)
                  )
                }
                disabled={
                  isSubmittingTaskComment ||
                  pendingCommentAttachmentUploads.length > 0 ||
                  (!commentDraftText && commentAttachments.length === 0) ||
                  commentDraftTooLong
                }
                aria-busy={isSubmittingTaskComment ? "true" : undefined}
                aria-label={isSubmittingTaskComment ? "Posting comment..." : "Add comment"}
                className="min-h-11 w-full sm:w-auto"
              >
                {isSubmittingTaskComment ? "Posting..." : "Add comment"}
              </Button>
            </div>
          </div>
      ) : null}
    </>
  );
}

interface TaskEditContentProps {
  selectedTask: KanbanTask;
  editLabels: string[];
  editLabelInput: string;
  editLabelSuggestions: string[];
  editDescription: string;
  editDeadlineDate: string;
  editEpicId: string;
  editAssignee: ProjectActorReference | null;
  editRelatedTasks: KanbanTask["relatedTasks"];
  relatedTaskSearch: string;
  newBlockedFollowUpEntry: string;
  isUpdatingTask: boolean;
  isSubmittingAttachment: boolean;
  hasPendingAttachmentUploads: boolean;
  pendingAttachmentUploads: PendingAttachmentUpload[];
  isLinkComposerOpen: boolean;
  linkUrl: string;
  fileInputKey: number;
  attachmentError: string | null;
  taskModalError: string | null;
  projectId: string;
  onEditLabelInputChange: (value: string) => void;
  onAddEditLabel: (value: string) => void;
  onRemoveEditLabel: (label: string) => void;
  onEditDescriptionChange: (value: string) => void;
  onEditDeadlineDateChange: (value: string) => void;
  onEditEpicIdChange: (value: string) => void;
  onEditAssigneeChange: (value: ProjectActorReference | null) => void;
  onRelatedTaskSearchChange: (value: string) => void;
  onAddRelatedTask: (taskId: string) => void;
  onRemoveRelatedTask: (taskId: string) => void;
  availableEpicOptions: ProjectEpicOption[];
  availableAssignees: ProjectTaskCollaborator[];
  availableAgentOptions: ProjectActorSummary[];
  availableRelatedTaskOptions: RelatedTaskOption[];
  onNewBlockedFollowUpEntryChange: (value: string) => void;
  onAddBlockedFollowUpEntry: () => void | Promise<void>;
  onPreviewAttachment: (attachment: TaskAttachment | null) => void;
  onDeleteAttachment: (attachmentId: string) => void | Promise<void>;
  onToggleLinkComposer: () => void;
  onAddFileAttachment: (file: File | null) => void | Promise<void>;
  onLinkUrlChange: (value: string) => void;
  onAddLinkAttachment: (urlOverride?: string) => void | Promise<void>;
  onSaveTask: () => void | Promise<void>;
}

function TaskEditContent({
  selectedTask,
  editLabels,
  editLabelInput,
  editLabelSuggestions,
  editDescription,
  editDeadlineDate,
  editEpicId,
  editAssignee,
  editRelatedTasks,
  relatedTaskSearch,
  newBlockedFollowUpEntry,
  isUpdatingTask,
  isSubmittingAttachment,
  hasPendingAttachmentUploads,
  pendingAttachmentUploads,
  isLinkComposerOpen,
  linkUrl,
  fileInputKey,
  attachmentError,
  taskModalError,
  projectId,
  onEditLabelInputChange,
  onAddEditLabel,
  onRemoveEditLabel,
  onEditDescriptionChange,
  onEditDeadlineDateChange,
  onEditEpicIdChange,
  onEditAssigneeChange,
  onRelatedTaskSearchChange,
  onAddRelatedTask,
  onRemoveRelatedTask,
  availableEpicOptions,
  availableAssignees,
  availableAgentOptions,
  availableRelatedTaskOptions,
  onNewBlockedFollowUpEntryChange,
  onAddBlockedFollowUpEntry,
  onPreviewAttachment,
  onDeleteAttachment,
  onToggleLinkComposer,
  onAddFileAttachment,
  onLinkUrlChange,
  onAddLinkAttachment,
  onSaveTask,
}: TaskEditContentProps) {
  const taskAttachments = selectedTask.attachments.filter(
    (attachment) => !attachment.commentId
  );
  const descriptionImages = taskAttachments.filter((attachment) =>
    isImageAttachment(attachment.kind, attachment.mimeType)
  );
  const supplementaryAttachments = taskAttachments.filter(
    (attachment) => !isImageAttachment(attachment.kind, attachment.mimeType)
  );
  const pendingImages = pendingAttachmentUploads.filter((upload) =>
    upload.mimeType?.startsWith("image/")
  );
  const pendingFiles = pendingAttachmentUploads.filter(
    (upload) => !upload.mimeType?.startsWith("image/")
  );
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-x-hidden pr-1">
        <div className="grid gap-2">
          <label htmlFor="task-edit-label-input" className="text-sm font-medium">
            Labels
          </label>
          <div
            className={cn(
              "rounded-md border border-input bg-background p-2",
              FORM_FOCUS_BORDER_SHELL_CLASS
            )}
          >
            <div className="flex flex-wrap gap-2">
              {editLabels.map((label) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-slate-900"
                  style={{
                    backgroundColor: getTaskLabelColor(label),
                  }}
                >
                  {label}
                  <button
                    type="button"
                    className="rounded-sm p-0.5 hover:bg-slate-900/10"
                    onClick={() => onRemoveEditLabel(label)}
                    aria-label={`Remove label ${label}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <EmojiInputField
                id="task-edit-label-input"
                value={editLabelInput}
                onChange={(event) => onEditLabelInputChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === ",") {
                    event.preventDefault();
                    onAddEditLabel(editLabelInput);
                  }
                }}
                maxLength={60}
                wrapperClassName="min-w-[120px] flex-1 sm:min-w-[160px]"
                className="h-8 min-w-[120px] flex-1 bg-transparent px-1 text-base outline-none sm:min-w-[160px] sm:text-sm"
                placeholder={
                  editLabels.length >= MAX_TASK_LABELS
                    ? "Label limit reached"
                    : "Type label and press Enter"
                }
                disabled={editLabels.length >= MAX_TASK_LABELS}
              />
            </div>
          </div>
          {editLabelSuggestions.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {editLabelSuggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => onAddEditLabel(suggestion)}
                  className="rounded-full border border-border/70 bg-background px-2 py-1 text-xs text-foreground hover:bg-muted"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="grid gap-2">
          <label className="text-sm font-medium">Description</label>
          <RichTextEditor
            id={`task-description-editor-${selectedTask.id}`}
            value={editDescription}
            onChange={onEditDescriptionChange}
            placeholder="Task details..."
            mentionProjectId={projectId}
            editorClassName={FORM_FOCUS_BORDER_CLASS}
            onPasteFiles={(files) => {
              for (const file of files) {
                void onAddFileAttachment(file);
              }
            }}
          />
          <ImageAttachmentGrid
            attachments={descriptionImages}
            pendingUploads={pendingImages}
            onPreview={onPreviewAttachment}
            onRemove={onDeleteAttachment}
          />
        </div>

        <TaskDeadlineField
          id="task-edit-deadline"
          label="Deadline"
          value={editDeadlineDate}
          onChange={onEditDeadlineDateChange}
          disabled={isUpdatingTask}
          triggerClassName={FORM_FOCUS_BORDER_CLASS}
        />

        <div className="grid gap-2">
          <label htmlFor="task-edit-epic" className="text-sm font-medium">
            Epic
          </label>
          <EpicSelect
            id="task-edit-epic"
            value={editEpicId}
            onChange={onEditEpicIdChange}
            disabled={isUpdatingTask}
            options={availableEpicOptions}
            className={FORM_FOCUS_BORDER_CLASS}
          />
        </div>

        <div className="grid gap-2">
          <label htmlFor="task-edit-assignee" className="text-sm font-medium">
            Assignee
          </label>
          <AssigneeSelect
            id="task-edit-assignee"
            value={
              selectedTask.assignee &&
              editAssignee &&
              getProjectActorKey(selectedTask.assignee) === getProjectActorKey(editAssignee)
                ? selectedTask.assignee
                : editAssignee
            }
            onChange={onEditAssigneeChange}
            disabled={isUpdatingTask}
            options={availableAssignees}
            agentOptions={availableAgentOptions}
            className={FORM_FOCUS_BORDER_CLASS}
          />
        </div>

        {selectedTask.status === "Blocked" ? (
          <div className="grid gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2">
            {selectedTask.blockedFollowUps.length === 0 ? (
              <p className="text-xs text-amber-700/80 dark:text-amber-200/90">
                No follow-up entries yet.
              </p>
            ) : (
              <div className="space-y-1.5">
                {selectedTask.blockedFollowUps.map((entry) => (
                  <article
                    key={entry.id}
                    className="grid gap-1 rounded-md border border-amber-500/30 bg-amber-500/5 px-2 py-1.5 sm:grid-cols-[90px_1fr] sm:gap-2"
                  >
                    <p className="text-[11px] font-medium text-amber-800/90 dark:text-amber-100/90">
                      {formatFollowUpTimestamp(entry.createdAt)}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-[13px] text-amber-900 dark:text-amber-100">
                      {entry.content}
                    </p>
                  </article>
                ))}
              </div>
            )}

            <p className="text-xs font-medium uppercase tracking-[0.18em] text-amber-800/80 dark:text-amber-100/80">
              New follow-up
            </p>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <EmojiInputField
                value={newBlockedFollowUpEntry}
                onChange={(event) => onNewBlockedFollowUpEntryChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void onAddBlockedFollowUpEntry();
                  }
                }}
                maxLength={1200}
                placeholder="Add follow-up and press Enter"
                wrapperClassName="flex-1"
                className={cn(
                  "h-9 flex-1 rounded-md border border-input bg-background px-3 text-base sm:text-sm",
                  FORM_FOCUS_BORDER_CLASS
                )}
                disabled={isUpdatingTask}
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void onAddBlockedFollowUpEntry()}
                disabled={isUpdatingTask || !newBlockedFollowUpEntry.trim()}
                className="w-full sm:w-auto"
              >
                Add
              </Button>
            </div>
          </div>
        ) : null}

        <div className="space-y-2">
          {taskAttachments.length === 0 && pendingAttachmentUploads.length === 0 ? (
            <p className="text-xs text-muted-foreground">No attachments yet.</p>
          ) : null}
          <AttachmentFileList
            attachments={supplementaryAttachments}
            pendingUploads={pendingFiles}
            onPreview={onPreviewAttachment}
            onRemove={onDeleteAttachment}
            removeDisabled={isSubmittingAttachment || hasPendingAttachmentUploads}
          />

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant={isLinkComposerOpen ? "secondary" : "ghost"}
              size="icon"
              onClick={onToggleLinkComposer}
              disabled={isSubmittingAttachment || hasPendingAttachmentUploads}
              aria-label="Open attachment link input"
            >
              <Link2 className="h-4 w-4" />
            </Button>
            <input
              key={fileInputKey}
              id="task-edit-attachment-file"
              type="file"
              accept={ALLOWED_ATTACHMENT_MIME_TYPES.join(",")}
              onChange={(event) => void onAddFileAttachment(event.target.files?.[0] ?? null)}
              className="hidden"
            />
            <Button type="button" variant="ghost" size="icon" asChild>
              <label
                htmlFor="task-edit-attachment-file"
                aria-label="Upload attachment file"
                className="cursor-pointer"
              >
                <Upload className="h-4 w-4" />
              </label>
            </Button>
          </div>

          {isLinkComposerOpen ? (
            <AttachmentLinkComposer
              value={linkUrl}
              onValueChange={onLinkUrlChange}
              onSubmit={onAddLinkAttachment}
              isSubmitDisabled={
                isSubmittingAttachment || hasPendingAttachmentUploads || !linkUrl.trim()
              }
              className={cn(
                "rounded-md border border-input bg-background ring-0",
                FORM_FOCUS_BORDER_SHELL_CLASS
              )}
              inputClassName="text-base sm:text-sm"
            />
          ) : null}

          {attachmentError ? (
            <div className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {attachmentError}
            </div>
          ) : null}
        </div>

        <div className="grid gap-2">
          <label className="text-sm font-medium">Related tasks</label>
          <RelatedTaskSelector
            selectedTasks={editRelatedTasks}
            availableTasks={availableRelatedTaskOptions}
            searchValue={relatedTaskSearch}
            onSearchChange={onRelatedTaskSearchChange}
            onAddTask={onAddRelatedTask}
            onRemoveTask={onRemoveRelatedTask}
            inputClassName={FORM_FOCUS_BORDER_CLASS}
          />
        </div>
      </div>
    </div>
  );
}

function getCommentImageAttachments(comment: TaskComment): TaskAttachment[] {
  return (comment.attachments ?? []).filter((attachment) =>
    isImageAttachment(attachment.kind, attachment.mimeType)
  );
}

function getCommentFileAttachments(comment: TaskComment): TaskAttachment[] {
  return (comment.attachments ?? []).filter(
    (attachment) => !isImageAttachment(attachment.kind, attachment.mimeType)
  );
}

function formatTaskCommentTimestamp(createdAt: string): string {
  return new Date(createdAt).toLocaleString();
}

function getCommentIdentityMeta(author: TaskComment["author"]): string | null {
  if (isAgentCommentAuthor(author)) {
    const owner = author.owner;
    if (!owner) {
      return null;
    }

    return `via ${owner.usernameTag ?? owner.displayName}`;
  }

  if (!author.usernameTag || author.usernameTag === author.displayName) {
    return null;
  }

  return author.usernameTag;
}

function isAgentCommentAuthor(author: TaskComment["author"]): boolean {
  return author.kind === "agent";
}
