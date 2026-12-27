// @vitest-environment jsdom

import React, { useState } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("next/image", async () => {
  const ReactModule = await import("react");

  return {
    default: (props: Record<string, unknown>) => {
      const { unoptimized, ...imageProps } = props;
      void unoptimized;

      return ReactModule.createElement("img", imageProps);
    },
  };
});

import { TaskDetailModal } from "@/components/kanban/task-detail-modal";
import type {
  KanbanTask,
  TaskComment,
} from "@/components/kanban-board-types";
import { MAX_TASK_COMMENT_LENGTH } from "@/lib/task-comment";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ownerSummary = {
  id: "owner-1",
  displayName: "owner",
  usernameTag: "owner#0001",
  avatarSeed: "owner-1",
};

const baseTask: KanbanTask = {
  id: "task-1",
  reference: "ND-42",
  contentRevision: 1,
  title: "Comment identity",
  description: null,
  deadlineDate: null,
  commentCount: 1,
  labels: [],
  blockedFollowUps: [],
  status: "Backlog",
  position: 0,
  archivedAt: null,
  attachments: [],
  relatedTasks: [],
  epic: null,
  assignee: null,
  createdBy: ownerSummary,
  updatedBy: ownerSummary,
  createdAt: "2026-05-31T09:00:00.000Z",
  updatedAt: "2026-05-31T09:00:00.000Z",
};

let taskForRender = baseTask;

function classNameTokens(element: Element | null | undefined): string[] {
  return (element?.className ?? "").split(/\s+/).filter(Boolean);
}

function createTestRenderer() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  return {
    container,
    root,
  };
}

function buildModalProps(comments: TaskComment[]) {
  return {
    projectId: "project-1",
    canEdit: false,
    isOpen: true,
    selectedTask: { ...taskForRender, commentCount: comments.length },
    isEditMode: false,
    editTitle: "",
    editLabels: [],
    editLabelInput: "",
    editLabelSuggestions: [],
    editDescription: "",
    editDeadlineDate: "",
    editEpicId: "",
    editAssignee: null,
    editRelatedTasks: [],
    relatedTaskSearch: "",
    newBlockedFollowUpEntry: "",
    isUpdatingTask: false,
    taskModalError: null,
    attachmentError: null,
    isSubmittingAttachment: false,
    isArchivingTask: false,
    isArchivedTask: false,
    hasPendingAttachmentUploads: false,
    pendingAttachmentUploads: [],
    isLinkComposerOpen: false,
    linkUrl: "",
    fileInputKey: 0,
    previewAttachment: null,
    taskComments: comments,
    taskCommentsError: null,
    isLoadingTaskComments: false,
    newTaskComment: "",
    isSubmittingTaskComment: false,
    onClose: vi.fn(),
    onActivateEditMode: vi.fn(),
    onToggleEditMode: vi.fn(),
    onEditTitleChange: vi.fn(),
    onEditLabelInputChange: vi.fn(),
    onAddEditLabel: vi.fn(),
    onRemoveEditLabel: vi.fn(),
    onEditDescriptionChange: vi.fn(),
    onEditDeadlineDateChange: vi.fn(),
    onEditEpicIdChange: vi.fn(),
    onEditAssigneeChange: vi.fn(),
    onRelatedTaskSearchChange: vi.fn(),
    onAddRelatedTask: vi.fn(),
    onRemoveRelatedTask: vi.fn(),
    availableEpicOptions: [],
    availableAssignees: [],
    mentionUsers: [],
    availableRelatedTaskOptions: [],
    onOpenRelatedTask: vi.fn(),
    onNewBlockedFollowUpEntryChange: vi.fn(),
    onAddBlockedFollowUpEntry: vi.fn(),
    onSaveTask: vi.fn(),
    onQuickEpicChange: vi.fn(),
    onQuickAssigneeChange: vi.fn(),
    onToggleLinkComposer: vi.fn(),
    onLinkUrlChange: vi.fn(),
    onAddLinkAttachment: vi.fn(),
    onAddFileAttachment: vi.fn(),
    onDeleteAttachment: vi.fn(),
    onPreviewAttachmentChange: vi.fn(),
    onNewTaskCommentChange: vi.fn(),
    onSubmitTaskComment: vi.fn(),
    onMoveTask: vi.fn(),
    onArchiveTask: vi.fn(),
    onUnarchiveTask: vi.fn(),
    onRequestDeleteTask: vi.fn(),
  };
}

type ModalProps = React.ComponentProps<typeof TaskDetailModal>;

async function renderWithRoot(
  root: Root,
  comments: TaskComment[],
  overrides?: Partial<ModalProps>
) {
  await act(async () => {
    root.render(<TaskDetailModal {...buildModalProps(comments)} {...overrides} />);
  });
}

function CommentComposerHarness({
  onSubmitTaskComment,
}: {
  onSubmitTaskComment: ModalProps["onSubmitTaskComment"];
}) {
  const [comment, setComment] = useState("");

  return (
    <>
      <TaskDetailModal
        {...buildModalProps([])}
        canEdit
        newTaskComment={comment}
        onNewTaskCommentChange={setComment}
        onSubmitTaskComment={onSubmitTaskComment}
      />
      <output data-testid="comment-value">{comment}</output>
    </>
  );
}

async function renderComposer(
  root: Root,
  onSubmitTaskComment: ModalProps["onSubmitTaskComment"]
) {
  await act(async () => {
    root.render(<CommentComposerHarness onSubmitTaskComment={onSubmitTaskComment} />);
  });
}

// jsdom has no layout engine, so Range#getClientRects does not exist at all.
// The composer's mention picker needs a non-zero caret rect to anchor itself.
const RANGE_VIEWPORT_RECT = {
  x: 0,
  y: 0,
  top: 0,
  left: 0,
  bottom: 16,
  right: 120,
  width: 120,
  height: 16,
  toJSON: () => ({}),
} as DOMRect;

const rangeClientRectsDescriptor = Object.getOwnPropertyDescriptor(
  Range.prototype,
  "getClientRects"
);

function installRangeClientRectsMock() {
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    writable: true,
    value: () => [RANGE_VIEWPORT_RECT],
  });
}

function restoreRangeClientRectsMock() {
  if (rangeClientRectsDescriptor) {
    Object.defineProperty(
      Range.prototype,
      "getClientRects",
      rangeClientRectsDescriptor
    );
    return;
  }

  delete (Range.prototype as { getClientRects?: unknown }).getClientRects;
}

function selectEditorText(textNode: Text, offset: number) {
  const selection = window.getSelection();
  const range = document.createRange();
  range.setStart(textNode, offset);
  range.collapse(true);
  selection?.removeAllRanges();
  selection?.addRange(range);
}

async function typeIntoCommentEditor(editor: HTMLDivElement, text: string) {
  const textNode = document.createTextNode(text);
  editor.replaceChildren(textNode);
  selectEditorText(textNode, text.length);

  await act(async () => {
    editor.dispatchEvent(
      new Event("beforeinput", { bubbles: true, cancelable: true })
    );
    editor.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function findButtonByText(text: string) {
  return Array.from(document.querySelectorAll("button")).find(
    (button) => button.textContent === text
  );
}

function waitForSearchDebounce() {
  return new Promise((resolve) => setTimeout(resolve, 200));
}

function stubActorSearchFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/actors/search")) {
        return Promise.resolve({
          ok: true,
          json: vi.fn().mockResolvedValue({
            actors: [
              {
                kind: "agent",
                id: "credential-1",
                displayName: "Release bot",
                usernameTag: null,
                avatarSeed: null,
                projectRole: null,
                isOwner: false,
              },
            ],
          }),
        });
      }
      const payload = url.includes("/comments/reactions")
        ? { reactionsByComment: {} }
        : { reactions: [] };
      return Promise.resolve({
        ok: true,
        json: vi.fn().mockResolvedValue(payload),
      });
    })
  );
}

describe("TaskDetailModal comments", () => {
  test("ignores reaction responses from a previously selected task even when abort is ignored", async () => {
    const { root } = createTestRenderer();
    const pending: ((value: Response) => void)[] = [];
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => pending.push(resolve))));
    const comment: TaskComment = { id: "comment-1", content: "<p>Hello</p>", createdAt: baseTask.createdAt, author: ownerSummary, reactions: [] };
    const group = [{ emoji: "👍", count: 1, reacted: false, reactions: [{ actor: { kind: "human", displayName: "Old task actor" } }] }];
    try {
      await renderWithRoot(root, [comment], { canEdit: true });
      await renderWithRoot(root, [{ ...comment, id: "comment-2" }], { canEdit: true, selectedTask: { ...baseTask, id: "task-2" } });
      await act(async () => { pending[1](new Response(JSON.stringify({ reactionsByComment: { "comment-2": group.map((g) => ({ ...g, reactions: [{ actor: { kind: "human", displayName: "New task actor" } }] })) } }))); });
      expect(document.querySelector("button[title='New task actor']")).not.toBeNull();
      await act(async () => { pending[0](new Response(JSON.stringify({ reactionsByComment: { "comment-1": group } }))); });
      expect(document.querySelector("button[title='New task actor']")).not.toBeNull();
      expect(document.querySelector("button[title='Old task actor']")).toBeNull();
    } finally { await act(async () => root.unmount()); }
  });

  test("loads reactions for the whole thread with one batched request", async () => {
    const { root } = createTestRenderer();
    const requestedUrls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = typeof input === "string" ? input : input.toString();
        requestedUrls.push(url);
        const payload = url.includes("/comments/reactions")
          ? { reactionsByComment: {} }
          : { reactions: [] };
        return Promise.resolve({
          ok: true,
          json: vi.fn().mockResolvedValue(payload),
        });
      })
    );
    const comments: TaskComment[] = ["comment-1", "comment-2", "comment-3"].map(
      (id, index) => ({
        id,
        content: `<p>Comment ${index + 1}</p>`,
        createdAt: baseTask.createdAt,
        author: ownerSummary,
        reactions: [],
      })
    );

    try {
      await renderWithRoot(root, comments, { canEdit: true });
      await act(async () => {});

      expect(
        requestedUrls.filter((url) => url.includes("/comments/reactions"))
      ).toEqual(["/api/projects/project-1/tasks/task-1/comments/reactions"]);
      expect(
        requestedUrls.some((url) => /\/comments\/[^/]+\/reactions$/.test(url))
      ).toBe(false);
    } finally {
      await act(async () => root.unmount());
    }
  });

  beforeEach(() => {
    taskForRender = baseTask;
    installRangeClientRectsMock();
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = typeof input === "string" ? input : input.toString();
        const payload = url.includes("/comments/reactions")
          ? { reactionsByComment: {} }
          : { reactions: [] };
        return Promise.resolve({
          ok: true,
          json: vi.fn().mockResolvedValue(payload),
        });
      })
    );
  });

  afterEach(() => {
    restoreRangeClientRectsMock();
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  test("keeps attachment previews inside the compact comment composer", async () => {
    const { root } = createTestRenderer();

    await renderWithRoot(root, [], {
      canEdit: true,
      commentAttachments: [
        {
          id: "attachment-1",
          commentId: null,
          kind: "file",
          name: "pasted.png",
          url: null,
          mimeType: "image/png",
          sizeBytes: 1024,
          downloadUrl: "/download/attachment-1",
        },
        {
          id: "attachment-2",
          commentId: null,
          kind: "file",
          name: "notes.pdf",
          url: null,
          mimeType: "application/pdf",
          sizeBytes: 2048,
          downloadUrl: "/download/attachment-2",
        },
      ],
    });

    const composer = document.querySelector('[data-testid="task-comment-composer"]');
    expect(composer?.querySelector("#task-comment-input")).not.toBeNull();
    expect(
      composer?.querySelector('[aria-label="Preview image pasted.png"]')
    ).not.toBeNull();
    expect(
      composer?.querySelector('button[aria-label="Remove file notes.pdf"]')
    ).not.toBeNull();
    expect(document.body.textContent).toContain("notes.pdf");
    expect(document.body.textContent).not.toContain("Title 1");
    expect(document.body.textContent).not.toContain("Bullet list");

    await act(async () => root.unmount());
  });

  test("pins the comment attachment trigger to the composer corner and gates it on focus", async () => {
    const { root } = createTestRenderer();

    await renderWithRoot(root, [], { canEdit: true });

    const composer = document.querySelector(
      '[data-testid="task-comment-composer"]'
    );
    const trigger = composer?.querySelector('[aria-label="Add files to comment"]');
    const fileInput = document.querySelector("#task-comment-attachment-file");

    // The trigger sits inside the comment input box (composer corner), not in
    // the action row next to "Add comment".
    expect(composer?.contains(fileInput)).toBe(true);
    expect(composer?.contains(trigger)).toBe(true);
    expect(trigger?.getAttribute("for")).toBe("task-comment-attachment-file");

    // Idle composer: hidden and inert until the input holds focus.
    expect(classNameTokens(composer)).toContain("group/composer");
    expect(classNameTokens(trigger)).toContain("opacity-0");
    expect(classNameTokens(trigger)).toContain("pointer-events-none");
    expect(classNameTokens(trigger)).toContain(
      "group-focus-within/composer:opacity-100"
    );
    expect(classNameTokens(trigger)).toContain(
      "group-focus-within/composer:pointer-events-auto"
    );

    await act(async () => root.unmount());
  });

  test("keeps the comment attachment trigger visible while draft attachments exist", async () => {
    const { root } = createTestRenderer();

    await renderWithRoot(root, [], {
      canEdit: true,
      commentAttachments: [
        {
          id: "attachment-1",
          commentId: null,
          kind: "file",
          name: "notes.pdf",
          url: null,
          mimeType: "application/pdf",
          sizeBytes: 2048,
          downloadUrl: "/download/attachment-1",
        },
      ],
    });

    const trigger = document.querySelector('[aria-label="Add files to comment"]');

    expect(classNameTokens(trigger)).toContain("opacity-100");
    expect(classNameTokens(trigger)).not.toContain("opacity-0");
    expect(classNameTokens(trigger)).not.toContain("pointer-events-none");

    await act(async () => root.unmount());
  });

  test("renders agent-authored comments with credential identity and shared avatar", async () => {
    const { root } = createTestRenderer();

    await renderWithRoot(root, [
      {
        id: "comment-agent",
        content: "Agent status update",
        createdAt: "2026-05-31T09:30:00.000Z",
        reactions: [],
        author: {
          id: "credential-1",
          kind: "agent",
          displayName: "Build bot",
          usernameTag: null,
          avatarSeed: "nexusdash-agent-comment-avatar",
          agentCredentialId: "credential-1",
          agentCredentialLabel: "Build bot",
          agentCredentialDescriptiveLabels: ["GPT-6", "Codex"],
          owner: ownerSummary,
        },
      },
    ]);

    expect(document.body.textContent).toContain("Build bot");
    expect(document.body.querySelector('[role="group"][aria-label="Descriptive labels"]')?.textContent).toContain("GPT-6");
    expect(document.body.querySelector('[role="group"][aria-label="Descriptive labels"]')?.textContent).toContain("Codex");
    expect(document.body.textContent).toContain("via owner#0001");
    expect(
      document.body.querySelector("[aria-label='Task reference ND-42']")
    ).not.toBeNull();
    expect(document.body.querySelectorAll("[data-agent-avatar='true']")).toHaveLength(1);

    await act(async () => {
      root.unmount();
    });
  });

  test("renders agent task attribution with the shared agent avatar", async () => {
    const { root } = createTestRenderer();
    const agentAuthor = {
      id: "credential-1",
      kind: "agent" as const,
      displayName: "Build bot",
      usernameTag: null,
      avatarSeed: "nexusdash-agent-comment-avatar",
      agentCredentialId: "credential-1",
      agentCredentialLabel: "Build bot",
      owner: ownerSummary,
    };
    taskForRender = {
      ...baseTask,
      createdBy: agentAuthor,
      updatedBy: agentAuthor,
    };

    await renderWithRoot(root, []);

    expect(
      document.body.querySelector(
        "[title='Created by: Build bot'] [data-agent-avatar='true']"
      )
    ).not.toBeNull();
    expect(
      document.body.querySelector(
        "[title='Last updated by: Build bot'] [data-agent-avatar='true']"
      )
    ).not.toBeNull();
    expect(document.body.querySelectorAll("[data-agent-avatar='true']")).toHaveLength(2);

    await act(async () => {
      root.unmount();
    });
  });

  test("keeps human-authored comments on the generated user avatar path", async () => {
    const { root } = createTestRenderer();

    await renderWithRoot(root, [
      {
        id: "comment-human",
        content: "Human status update",
        createdAt: "2026-05-31T09:30:00.000Z",
        reactions: [],
        author: {
          ...ownerSummary,
          kind: "user",
          agentCredentialId: null,
          agentCredentialLabel: null,
          owner: null,
        },
      },
    ]);

    expect(document.body.textContent).toContain("owner");
    expect(document.body.querySelectorAll("[data-agent-avatar='true']")).toHaveLength(0);

    await act(async () => {
      root.unmount();
    });
  });

  test("inserts an agent token chip and submits the tagged-agent selection", async () => {
    const { root } = createTestRenderer();
    const onSubmitTaskComment = vi.fn();
    stubActorSearchFetch();

    await renderComposer(root, onSubmitTaskComment);

    const editor = document.getElementById(
      "task-comment-input"
    ) as HTMLDivElement;
    expect(editor).not.toBeNull();

    await typeIntoCommentEditor(editor, "@rel");
    await act(async () => {
      await waitForSearchDebounce();
    });

    const agentOption = Array.from(
      document.querySelectorAll("[role='option']")
    ).find((option) => option.textContent?.includes("Release bot"));
    expect(agentOption).toBeDefined();
    expect(agentOption?.getAttribute("aria-disabled")).toBe("false");

    await act(async () => {
      agentOption?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true })
      );
    });

    const chip = editor.querySelector<HTMLElement>(
      "[data-editor-mention='true']"
    );
    expect(chip?.textContent).toBe("@Release bot");
    expect(chip?.dataset.mentionRaw).toBe("@{Release bot}");
    expect(chip?.dataset.agentMentionLabel).toBe("Release bot");
    expect(editor.textContent).not.toContain("{");
    expect(
      document.querySelector("output[data-testid='comment-value']")?.textContent
    ).toBe("@{Release bot} ");
    expect(document.querySelector("[role='option']")).toBeNull();

    const submitButton = findButtonByText("Add comment");
    expect(submitButton).toBeDefined();

    await act(async () => {
      submitButton?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true })
      );
    });

    expect(onSubmitTaskComment).toHaveBeenCalledWith(
      [],
      [{ credentialId: "credential-1" }],
      []
    );

    await act(async () => {
      root.unmount();
    });
  });

  test("drops the agent selection when the token stops matching", async () => {
    const { root } = createTestRenderer();
    const onSubmitTaskComment = vi.fn();
    stubActorSearchFetch();

    await renderComposer(root, onSubmitTaskComment);

    const editor = document.getElementById(
      "task-comment-input"
    ) as HTMLDivElement;

    await typeIntoCommentEditor(editor, "@rel");
    await act(async () => {
      await waitForSearchDebounce();
    });

    const agentOption = Array.from(
      document.querySelectorAll("[role='option']")
    ).find((option) => option.textContent?.includes("Release bot"));

    await act(async () => {
      agentOption?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true })
      );
    });
    expect(editor.querySelector("[data-editor-mention='true']")).not.toBeNull();

    await typeIntoCommentEditor(editor, "@{Release bot without close");
    expect(editor.querySelector("[data-editor-mention='true']")).toBeNull();
    expect(
      document.querySelector("output[data-testid='comment-value']")?.textContent
    ).toBe("@{Release bot without close");

    const submitButton = findButtonByText("Add comment");

    await act(async () => {
      submitButton?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true })
      );
    });

    expect(onSubmitTaskComment).toHaveBeenCalledWith([], [], []);

    await act(async () => {
      root.unmount();
    });
  });

  test("disables submission once the projected comment exceeds the length limit", async () => {
    const { root } = createTestRenderer();
    const onSubmitTaskComment = vi.fn();

    await renderComposer(root, onSubmitTaskComment);

    const editor = document.getElementById(
      "task-comment-input"
    ) as HTMLDivElement;

    await typeIntoCommentEditor(editor, "x".repeat(MAX_TASK_COMMENT_LENGTH));
    const submitButton = findButtonByText(
      "Add comment"
    ) as HTMLButtonElement | undefined;
    expect(submitButton?.disabled).toBe(false);

    await typeIntoCommentEditor(
      editor,
      "x".repeat(MAX_TASK_COMMENT_LENGTH + 1)
    );
    const overLimitButton = findButtonByText(
      "Add comment"
    ) as HTMLButtonElement | undefined;
    expect(overLimitButton?.disabled).toBe(true);
    expect(document.body.textContent).toContain(
      `${MAX_TASK_COMMENT_LENGTH + 1}/${MAX_TASK_COMMENT_LENGTH} characters`
    );

    await act(async () => {
      root.unmount();
    });
  });

  test("separates comment composer submit from task save flow (ND-142)", async () => {
    const { root } = createTestRenderer();
    const onSubmitTaskComment = vi.fn();
    const onSaveTask = vi.fn();

    await renderWithRoot(root, [], {
      canEdit: true,
      isEditMode: false,
      newTaskComment: "Draft comment content",
      onSubmitTaskComment,
      onSaveTask,
    });

    const composer = document.querySelector('[data-testid="task-comment-composer"]');
    expect(composer).not.toBeNull();

    const addCommentButton = findButtonByText("Add comment");
    expect(addCommentButton).not.toBeUndefined();

    // Verify Save changes button is NOT rendered in view mode
    const saveButton = findButtonByText("Save changes");
    expect(saveButton).toBeUndefined();

    // Verify footer only contains Close
    const closeButton = findButtonByText("Close");
    expect(closeButton).not.toBeUndefined();

    // Click Add comment
    await act(async () => {
      addCommentButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(onSubmitTaskComment).toHaveBeenCalledOnce();
    expect(onSaveTask).not.toHaveBeenCalled();

    await act(async () => {
      root.unmount();
    });
  });

  test("hides comment composer and renders task save flow when in edit mode (ND-142)", async () => {
    const { root } = createTestRenderer();
    const onSubmitTaskComment = vi.fn();
    const onSaveTask = vi.fn();

    await renderWithRoot(root, [], {
      canEdit: true,
      isEditMode: true,
      onSubmitTaskComment,
      onSaveTask,
    });

    // In edit mode, comment composer must NOT be rendered
    const composer = document.querySelector('[data-testid="task-comment-composer"]');
    expect(composer).toBeNull();

    const addCommentButton = findButtonByText("Add comment");
    expect(addCommentButton).toBeUndefined();

    // Save changes and Cancel buttons must be present in edit mode footer
    const saveButton = findButtonByText("Save changes");
    expect(saveButton).not.toBeUndefined();

    const cancelButton = findButtonByText("Cancel");
    expect(cancelButton).not.toBeUndefined();

    // Click Save changes
    await act(async () => {
      saveButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(onSaveTask).toHaveBeenCalledOnce();
    expect(onSubmitTaskComment).not.toHaveBeenCalled();

    await act(async () => {
      root.unmount();
    });
  });

  test("meets comments section accessibility semantics and aria attributes (ND-142)", async () => {
    const { root } = createTestRenderer();

    await renderWithRoot(root, [], {
      canEdit: true,
      isEditMode: false,
      newTaskComment: "Draft comment",
      isSubmittingTaskComment: false,
    });

    // Check section accessibility heading
    const section = document.querySelector('section[aria-labelledby="task-comments-heading"]');
    expect(section).not.toBeNull();

    const heading = document.getElementById("task-comments-heading");
    expect(heading?.tagName.toLowerCase()).toBe("h3");
    expect(heading?.textContent?.trim()).toBe("Comments");

    // Check composer region role and label
    const composer = document.querySelector('[data-testid="task-comment-composer"]');
    expect(composer?.getAttribute("role")).toBe("region");
    expect(composer?.getAttribute("aria-label")).toBe("Comment composer");

    // Check Add comment button aria-label and idle state
    const addCommentButton = findButtonByText("Add comment");
    expect(addCommentButton?.getAttribute("aria-label")).toBe("Add comment");
    expect(addCommentButton?.hasAttribute("aria-busy")).toBe(false);

    // Re-render in submitting state
    await renderWithRoot(root, [], {
      canEdit: true,
      isEditMode: false,
      newTaskComment: "Draft comment",
      isSubmittingTaskComment: true,
    });

    const postingButton = findButtonByText("Posting...");
    expect(postingButton?.getAttribute("aria-label")).toBe("Posting comment...");
    expect(postingButton?.getAttribute("aria-busy")).toBe("true");

    // Re-render in edit mode with isUpdatingTask: true
    await renderWithRoot(root, [], {
      canEdit: true,
      isEditMode: true,
      isUpdatingTask: true,
    });

    const savingButton = findButtonByText("Saving...");
    expect(savingButton?.getAttribute("aria-label")).toBe("Saving changes...");
    expect(savingButton?.getAttribute("aria-busy")).toBe("true");

    await act(async () => {
      root.unmount();
    });
  });

  describe("editing comments", () => {
    const user1Comment: TaskComment = {
      id: "comment-1",
      content: "<p>User 1 comment</p>",
      createdAt: "2026-10-04T09:00:00.000Z",
      updatedAt: null,
      author: {
        id: "user-1",
        displayName: "Alice",
        usernameTag: "alice#0001",
        avatarSeed: "alice",
        kind: "user",
        agentCredentialId: null,
        agentCredentialLabel: null,
        owner: null,
      },
      reactions: [],
    };

    const user2Comment: TaskComment = {
      id: "comment-2",
      content: "<p>User 2 comment</p>",
      createdAt: "2026-10-04T09:15:00.000Z",
      updatedAt: null,
      author: {
        id: "user-2",
        displayName: "Bob",
        usernameTag: "bob#0002",
        avatarSeed: "bob",
        kind: "user",
        agentCredentialId: null,
        agentCredentialLabel: null,
        owner: null,
      },
      reactions: [],
    };

    const agentComment: TaskComment = {
      id: "comment-3",
      content: "<p>Agent comment</p>",
      createdAt: "2026-10-04T09:30:00.000Z",
      updatedAt: null,
      author: {
        id: "cred-agent-1",
        displayName: "ReviewBot",
        usernameTag: null,
        avatarSeed: "agent-seed",
        kind: "agent",
        agentCredentialId: "cred-agent-1",
        agentCredentialLabel: "ReviewBot",
        owner: {
          id: "user-1",
          displayName: "Alice",
          usernameTag: "alice#0001",
          avatarSeed: "alice",
        },
      },
      reactions: [],
    };

    test("shows edit button only for comments authored by currentActorUserId", async () => {
      const { root } = createTestRenderer();
      const comments = [user1Comment, user2Comment, agentComment];

      await renderWithRoot(root, comments, {
        canEdit: true,
        currentActorUserId: "user-1",
      });

      expect(document.querySelector("[data-testid='edit-comment-button-comment-1']")).not.toBeNull();
      expect(document.querySelector("[data-testid='edit-comment-button-comment-2']")).toBeNull();
      expect(document.querySelector("[data-testid='edit-comment-button-comment-3']")).toBeNull();

      await act(async () => {
        root.unmount();
      });
    });

    test("hides edit buttons when canEdit is false", async () => {
      const { root } = createTestRenderer();
      const comments = [user1Comment];

      await renderWithRoot(root, comments, {
        canEdit: false,
        currentActorUserId: "user-1",
      });

      expect(document.querySelector("[data-testid='edit-comment-button-comment-1']")).toBeNull();

      await act(async () => {
        root.unmount();
      });
    });

    test("clicking edit opens inline editor and cancel restores viewing mode", async () => {
      const { root } = createTestRenderer();
      const comments = [user1Comment];

      await renderWithRoot(root, comments, {
        canEdit: true,
        currentActorUserId: "user-1",
      });

      expect(document.querySelector("[data-testid='edit-comment-form-comment-1']")).toBeNull();

      const editButton = document.querySelector(
        "[data-testid='edit-comment-button-comment-1']"
      ) as HTMLButtonElement;
      await act(async () => {
        editButton.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true })
        );
      });

      expect(document.querySelector("[data-testid='edit-comment-form-comment-1']")).not.toBeNull();

      const cancelButton = findButtonByText("Cancel") as HTMLButtonElement;
      expect(cancelButton).toBeDefined();

      await act(async () => {
        cancelButton.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true })
        );
      });

      expect(document.querySelector("[data-testid='edit-comment-form-comment-1']")).toBeNull();

      await act(async () => {
        root.unmount();
      });
    });

    test("saving an edit calls onUpdateTaskComment and displays error when it fails", async () => {
      const { root } = createTestRenderer();
      const onUpdateTaskComment = vi.fn().mockRejectedValue(new Error("Network error occurred"));
      const comments = [user1Comment];

      await renderWithRoot(root, comments, {
        canEdit: true,
        currentActorUserId: "user-1",
        onUpdateTaskComment,
      });

      const editButton = document.querySelector(
        "[data-testid='edit-comment-button-comment-1']"
      ) as HTMLButtonElement;
      await act(async () => {
        editButton.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true })
        );
      });

      const saveButton = findButtonByText("Save") as HTMLButtonElement;
      await act(async () => {
        saveButton.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true })
        );
      });

      expect(onUpdateTaskComment).toHaveBeenCalledWith(
        "comment-1",
        "<p>User 1 comment</p>",
        []
      );

      const errorElement = document.querySelector("[data-testid='edit-comment-error-comment-1']");
      expect(errorElement).not.toBeNull();
      expect(errorElement?.textContent).toBe("Network error occurred");
      expect(document.querySelector("[data-testid='edit-comment-form-comment-1']")).not.toBeNull();

      await act(async () => {
        root.unmount();
      });
    });

    test("saving an edit successfully resolves and closes the inline editor", async () => {
      const { root } = createTestRenderer();
      const onUpdateTaskComment = vi.fn().mockResolvedValue(undefined);
      const comments = [user1Comment];

      await renderWithRoot(root, comments, {
        canEdit: true,
        currentActorUserId: "user-1",
        onUpdateTaskComment,
      });

      const editButton = document.querySelector(
        "[data-testid='edit-comment-button-comment-1']"
      ) as HTMLButtonElement;
      await act(async () => {
        editButton.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true })
        );
      });

      const saveButton = findButtonByText("Save") as HTMLButtonElement;
      await act(async () => {
        saveButton.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true })
        );
      });

      expect(onUpdateTaskComment).toHaveBeenCalledWith(
        "comment-1",
        "<p>User 1 comment</p>",
        []
      );
      expect(document.querySelector("[data-testid='edit-comment-form-comment-1']")).toBeNull();

      await act(async () => {
        root.unmount();
      });
    });

    test("renders edited timestamp when comment has updatedAt", async () => {
      const { root } = createTestRenderer();
      const editedComment: TaskComment = {
        ...user1Comment,
        updatedAt: "2026-10-04T12:00:00.000Z",
      };

      await renderWithRoot(root, [editedComment], {
        canEdit: true,
        currentActorUserId: "user-1",
      });

      const editedBadge = document.querySelector(
        "[data-testid='comment-edited-comment-1']"
      );
      expect(editedBadge).not.toBeNull();
      expect(editedBadge?.textContent).toContain("(edited");

      await act(async () => {
        root.unmount();
      });
    });

    test("hides formatting toolbar buttons in edit mode and supports auto-bullet list conversion", async () => {
      const { root } = createTestRenderer();
      const onUpdateTaskComment = vi.fn().mockResolvedValue(undefined);
      const comments = [user1Comment];

      await renderWithRoot(root, comments, {
        canEdit: true,
        currentActorUserId: "user-1",
        onUpdateTaskComment,
      });

      const editButton = document.querySelector(
        "[data-testid='edit-comment-button-comment-1']"
      ) as HTMLButtonElement;
      await act(async () => {
        editButton.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true })
        );
      });

      const editForm = document.querySelector(
        "[data-testid='edit-comment-form-comment-1']"
      );
      const editInput = document.querySelector(
        "#edit-comment-input-comment-1"
      ) as HTMLDivElement | null;
      expect(editForm).not.toBeNull();
      expect(editInput).not.toBeNull();
      expect(classNameTokens(editInput)).toContain("min-h-11");
      expect(classNameTokens(editInput)).toContain("border-0");

      for (const toolbarLabel of [
        "Bold",
        "Title 1",
        "Title 2",
        "Italic",
        "Underline",
        "Bullet list",
        "Numbered list",
        "Code",
        "Token",
      ]) {
        expect(editForm?.textContent).not.toContain(toolbarLabel);
      }

      const paragraph = editInput!.querySelector("p")!;
      paragraph.textContent = "-User 1 comment";
      const textNode = paragraph.firstChild as Text;
      selectEditorText(textNode, 1);

      await act(async () => {
        editInput!.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: " ",
            code: "Space",
            bubbles: true,
            cancelable: true,
          })
        );
      });

      expect(editInput!.innerHTML).toBe("<ul><li>User 1 comment</li></ul>");

      const saveButton = findButtonByText("Save") as HTMLButtonElement;
      await act(async () => {
        saveButton.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true })
        );
      });

      expect(onUpdateTaskComment).toHaveBeenCalledWith(
        "comment-1",
        "<ul><li>User 1 comment</li></ul>",
        []
      );

      await act(async () => {
        root.unmount();
      });
    });

    test("does not duplicate a draft attachment in the composer while an optimistic comment already renders it", async () => {
      const { root } = createTestRenderer();
      const pastedImage = {
        id: "attachment-paste-1",
        kind: "file" as const,
        name: "comment-paste.png",
        url: null,
        mimeType: "image/png",
        sizeBytes: 128,
        downloadUrl: "/api/projects/project-1/tasks/task-1/attachments/attachment-paste-1",
      };
      const optimisticComment: TaskComment = {
        id: "optimistic-comment-1",
        content: "",
        createdAt: "2026-05-31T10:05:00.000Z",
        author: {
          ...ownerSummary,
          kind: "user",
        },
        reactions: [],
        attachments: [pastedImage],
      };

      taskForRender = {
        ...baseTask,
        attachments: [pastedImage],
      };

      await renderWithRoot(root, [optimisticComment], {
        canEdit: true,
        currentActorUserId: "owner-1",
        commentAttachments: [pastedImage],
        isLoadingTaskComments: true,
      });

      const previewButtons = document.querySelectorAll(
        "button[aria-label='Preview image comment-paste.png']"
      );
      expect(previewButtons).toHaveLength(1);

      await act(async () => {
        root.unmount();
      });
    });
  });

  describe("mobile task navigation and comment composer UX (ND-1038)", () => {
    test("keeps both Details and Comments visible while jumping between sections on mobile and resets active state on task change", async () => {
      const { root } = createTestRenderer();
      const sampleComment: TaskComment = {
        id: "comment-mobile-1",
        content: "<p>Mobile thread comment</p>",
        createdAt: "2026-10-04T09:00:00.000Z",
        updatedAt: null,
        author: {
          ...ownerSummary,
          kind: "user",
        },
        reactions: [],
      };

      await renderWithRoot(root, [sampleComment], {
        canEdit: true,
        newTaskComment: "Ready to post",
      });

      const detailsTab = document.querySelector<HTMLButtonElement>(
        '[data-testid="task-mobile-tab-details"]'
      );
      const commentsTab = document.querySelector<HTMLButtonElement>(
        '[data-testid="task-mobile-tab-comments"]'
      );
      const detailsPanel = document.querySelector<HTMLElement>(
        '[data-testid="task-details-panel"]'
      );
      const commentsPanel = document.querySelector<HTMLElement>(
        '[data-testid="task-comments-panel"]'
      );
      const commentsHeading = document.getElementById("task-comments-heading");
      const scrollSpy = vi.fn();
      if (commentsHeading) {
        commentsHeading.scrollIntoView = scrollSpy;
      }

      expect(detailsTab?.getAttribute("aria-current")).toBe("true");
      expect(commentsTab?.getAttribute("aria-current")).toBeNull();
      expect(classNameTokens(detailsPanel)).not.toContain("hidden");
      expect(classNameTokens(commentsPanel)).not.toContain("hidden");

      await act(async () => {
        commentsTab?.click();
      });

      expect(detailsTab?.getAttribute("aria-current")).toBeNull();
      expect(commentsTab?.getAttribute("aria-current")).toBe("true");
      expect(scrollSpy).toHaveBeenCalledTimes(1);
      expect(classNameTokens(detailsPanel)).not.toContain("hidden");
      expect(classNameTokens(commentsPanel)).not.toContain("hidden");

      // Switching to another task resets mobile active section back to Details.
      await renderWithRoot(root, [], {
        canEdit: true,
        selectedTask: { ...baseTask, id: "task-2", title: "Second task", commentCount: 0 },
      });

      expect(
        document
          .querySelector<HTMLButtonElement>('[data-testid="task-mobile-tab-details"]')
          ?.getAttribute("aria-current")
      ).toBe("true");

      await act(async () => {
        root.unmount();
      });
    });

    test("uses 16px mobile text sizing on the comment input and docks Add comment directly with the composer", async () => {
      const { root } = createTestRenderer();

      await renderWithRoot(root, [], {
        canEdit: true,
        newTaskComment: "Check mobile composer",
      });

      const commentInput = document.querySelector<HTMLElement>("#task-comment-input");
      const scrollBody = document.querySelector<HTMLElement>(
        '[data-testid="task-modal-scroll-body"]'
      );
      const composerDock = document.querySelector<HTMLElement>(
        '[data-testid="task-comment-composer-dock"]'
      );
      const addCommentButton = Array.from(
        composerDock?.querySelectorAll("button") ?? []
      ).find((button) => button.textContent?.trim() === "Add comment");

      expect(classNameTokens(commentInput)).toContain("text-base");
      expect(classNameTokens(commentInput)).toContain("sm:text-sm");
      expect(classNameTokens(scrollBody)).toContain("overflow-y-auto");
      expect(classNameTokens(scrollBody)).not.toContain("sm:overflow-visible");
      expect(composerDock).not.toBeNull();
      expect(classNameTokens(composerDock)).toContain("shrink-0");
      expect(classNameTokens(composerDock)).toContain("border-t");
      expect(classNameTokens(composerDock)).not.toContain("sm:border-t-0");
      expect(addCommentButton).toBeDefined();
      // Activity metadata must not sit inside the composer dock pushing Add comment off-screen.
      expect(composerDock?.textContent).not.toContain("Created by");
      expect(composerDock?.textContent).not.toContain("Last updated by");

      await act(async () => {
        root.unmount();
      });
    });
  });
});
