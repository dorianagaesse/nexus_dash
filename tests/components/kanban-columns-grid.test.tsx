// @vitest-environment jsdom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, test, vi } from "vitest";

const dragDropContextHandlers = vi.hoisted(
  () =>
    ({} as {
      onDragStart?: (start: unknown) => void;
      onDragUpdate?: (update: unknown) => void;
      onDragEnd?: (result: unknown) => void;
    })
);

vi.mock("@hello-pangea/dnd", async () => {
  const ReactModule = await import("react");

  return {
    DragDropContext: ({
      children,
      onDragStart,
      onDragUpdate,
      onDragEnd,
    }: {
      children: React.ReactNode;
      onDragStart?: (start: unknown) => void;
      onDragUpdate?: (update: unknown) => void;
      onDragEnd?: (result: unknown) => void;
    }) => {
      dragDropContextHandlers.onDragStart = onDragStart;
      dragDropContextHandlers.onDragUpdate = onDragUpdate;
      dragDropContextHandlers.onDragEnd = onDragEnd;
      return ReactModule.createElement(ReactModule.Fragment, null, children);
    },
    Droppable: ({
      children,
      droppableId,
    }: {
      children: (provided: unknown, snapshot: unknown) => React.ReactNode;
      droppableId: string;
    }) =>
      children(
        {
          innerRef: () => undefined,
          droppableProps: { "data-test-droppable": droppableId },
          placeholder: null,
        },
        { isDraggingOver: false }
      ),
    Draggable: ({
      children,
      draggableId,
    }: {
      children: (provided: unknown, snapshot: unknown) => React.ReactNode;
      draggableId: string;
    }) =>
      children(
        {
          innerRef: () => undefined,
          draggableProps: {
            "data-test-draggable": draggableId,
            style: {},
          },
          dragHandleProps: {},
        },
        { isDragging: false }
      ),
  };
});

import { KanbanColumnsGrid } from "@/components/kanban/kanban-columns-grid";
import type { KanbanTask } from "@/components/kanban-board-types";
import { createEmptyColumns } from "@/components/kanban-board-utils";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function createTask(id: string, status: KanbanTask["status"]): KanbanTask {
  const actor = {
    id: "user-1",
    displayName: "Project owner",
    usernameTag: "owner#0001",
    avatarSeed: "owner",
  };

  return {
    id,
    reference: `ND-${id}`,
    title: `Task ${id}`,
    description: `<p>Description for ${id}</p>`,
    deadlineDate: null,
    commentCount: 0,
    labels: [],
    blockedFollowUps: [],
    status,
    position: 0,
    archivedAt: null,
    attachments: [],
    relatedTasks: [],
    epic: null,
    assignee: null,
    createdBy: actor,
    updatedBy: actor,
    createdAt: "2026-08-29T08:00:00.000Z",
    updatedAt: "2026-08-29T08:00:00.000Z",
  };
}

function createRenderer() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  return { container, root };
}

async function renderGrid(
  root: Root,
  options: {
    canEdit?: boolean;
    isFiltering?: boolean;
    isAwaitingSearchResults?: boolean;
    onKeyboardDropIntent?: (
      source: { droppableId: string; index: number },
      destination: { droppableId: string; index: number }
    ) => void;
    onSelectTask?: (task: KanbanTask) => void;
    relatedTaskGraph?: Map<string, string[]>;
    titleOverride?: string;
    deadlineDate?: string;
  } = {}
) {
  const columns = createEmptyColumns<KanbanTask>();
  columns.Backlog = [createTask("1", "Backlog"), createTask("2", "Backlog")];
  if (options.titleOverride) {
    columns.Backlog[0] = {
      ...columns.Backlog[0],
      title: options.titleOverride,
    };
  }
  columns["In Progress"] = [createTask("3", "In Progress")];
  columns.Done = [createTask("4", "Done")];
  if (options.deadlineDate) {
    for (const task of Object.values(columns).flat()) {
      task.deadlineDate = options.deadlineDate;
    }
  }
  const archivedTask = {
    ...createTask("5", "Done"),
    archivedAt: "2026-08-29T09:00:00.000Z",
  };

  await act(async () => {
    root.render(
      <KanbanColumnsGrid
        canEdit={options.canEdit ?? true}
        columns={columns}
        archivedDoneTasks={[archivedTask]}
        mentionUsers={[]}
        relatedTaskGraph={options.relatedTaskGraph ?? new Map()}
        isFiltering={options.isFiltering ?? false}
        isAwaitingSearchResults={options.isAwaitingSearchResults ?? false}
        onDragEnd={vi.fn()}
        onKeyboardDropIntent={options.onKeyboardDropIntent ?? vi.fn()}
        onSelectTask={options.onSelectTask ?? vi.fn()}
        onEditTask={vi.fn()}
      />
    );
  });
}

function archiveDetails(container: HTMLElement) {
  return container.querySelector<HTMLDetailsElement>(
    'details:has(> summary)'
  );
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("KanbanColumnsGrid bounded lanes", () => {
  const APP_SCROLLBAR_TOKENS = [
    "[scrollbar-color:rgba(148,163,184,0.52)_transparent]",
    "[scrollbar-width:thin]",
    "[&::-webkit-scrollbar]:w-2",
    "[&::-webkit-scrollbar-track]:rounded-full",
    "[&::-webkit-scrollbar-track]:bg-transparent",
    "[&::-webkit-scrollbar-thumb]:rounded-full",
    "[&::-webkit-scrollbar-thumb]:bg-[rgba(148,163,184,0.52)]",
  ];

  test("shares one UTC deadline formatter across cards during a synchronous render", async () => {
    const { container, root } = createRenderer();
    const constructor = vi.spyOn(Intl, "DateTimeFormat");
    try {
      await renderGrid(root, { deadlineDate: "2024-02-29" });
      expect(container.querySelectorAll('[aria-label^="Deadline "]')).toHaveLength(4);
      expect(constructor.mock.calls.filter(([, options]) => options?.timeZone === "UTC"))
        .toHaveLength(1);
    } finally {
      constructor.mockRestore();
      await act(async () => root.unmount());
    }
  });

  test("keeps lane metadata and archive controls outside named task scrollers", async () => {
    const { container, root } = createRenderer();
    await renderGrid(root);

    const lanes = Array.from(
      container.querySelectorAll<HTMLElement>("[data-kanban-lane]")
    );
    const scrollers = Array.from(
      container.querySelectorAll<HTMLElement>("[data-kanban-lane-scroll]")
    );

    expect(lanes).toHaveLength(4);
    expect(scrollers).toHaveLength(4);
    lanes.forEach((lane) => {
      expect(lane.className).toContain("h-[clamp(20rem,64dvh,42rem)]");
      expect(lane.className).toContain("flex-col");
    });
    lanes.slice(1).forEach((lane) => {
      expect(lane.className).toContain("xl:flex");
    });
    scrollers.forEach((scroller) => {
      expect(scroller.getAttribute("role")).toBe("region");
      expect(scroller.tabIndex).toBe(0);
      expect(scroller.className).toContain("overflow-y-auto");
      expect(scroller.className).toContain("overscroll-y-contain");
      expect(scroller.className).toContain("[scrollbar-gutter:stable]");
      expect(scroller.getAttribute("aria-labelledby")).not.toBeNull();
      APP_SCROLLBAR_TOKENS.forEach((token) => {
        expect(scroller.className).toContain(token);
      });
    });

    const doneScroller = container.querySelector<HTMLElement>(
      '[data-kanban-lane-scroll="Done"]'
    );
    const archiveSummary = Array.from(
      container.querySelectorAll("summary")
    ).find((summary) => summary.textContent?.includes("Archive (1)"));

    expect(archiveSummary).toBeDefined();
    expect(doneScroller?.contains(archiveSummary ?? null)).toBe(false);

    await act(async () => root.unmount());
  });

  test("highlights related cards while hovering and clears them on leave", async () => {
    const { container, root } = createRenderer();
    await renderGrid(root, {
      relatedTaskGraph: new Map([["1", ["2"]]]),
    });

    const first = container.querySelector<HTMLElement>('[data-kanban-task-card="1"]');
    const related = container.querySelector<HTMLElement>('[data-kanban-task-card="2"]');
    await act(async () => {
      first?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    });
    expect(first?.className).toContain("bg-muted/35");
    expect(related?.className).toContain("bg-muted/35");

    await act(async () => {
      first?.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
    });
    expect(first?.className).not.toContain("bg-muted/35");
    expect(related?.className).not.toContain("bg-muted/35");

    await act(async () => root.unmount());
  });

  test("preserves independent native scroll positions while switching mobile lanes", async () => {
    const { container, root } = createRenderer();
    await renderGrid(root);

    const backlogScroller = container.querySelector<HTMLElement>(
      '[data-kanban-lane-scroll="Backlog"]'
    );
    const progressScroller = container.querySelector<HTMLElement>(
      '[data-kanban-lane-scroll="In Progress"]'
    );
    expect(backlogScroller).not.toBeNull();
    expect(progressScroller).not.toBeNull();

    if (!backlogScroller || !progressScroller) {
      return;
    }

    backlogScroller.scrollTop = 96;
    progressScroller.scrollTop = 24;

    const backlogNextButton = container.querySelector<HTMLButtonElement>(
      '[data-kanban-lane="Backlog"] button[aria-label="Next list: In Progress"]'
    );
    await act(async () => backlogNextButton?.click());

    const backlogLane = container.querySelector<HTMLElement>(
      '[data-kanban-lane="Backlog"]'
    );
    const progressLane = container.querySelector<HTMLElement>(
      '[data-kanban-lane="In Progress"]'
    );
    expect(backlogLane?.classList.contains("hidden")).toBe(true);
    expect(progressLane?.classList.contains("hidden")).toBe(false);

    const progressPreviousButton = container.querySelector<HTMLButtonElement>(
      '[data-kanban-lane="In Progress"] button[aria-label="Previous list: Backlog"]'
    );
    await act(async () => progressPreviousButton?.click());

    expect(container.querySelector('[data-kanban-lane-scroll="Backlog"]')).toBe(
      backlogScroller
    );
    expect(backlogScroller.scrollTop).toBe(96);
    expect(progressScroller.scrollTop).toBe(24);

    await act(async () => root.unmount());
  });

  test("steps through mobile lanes with accessible 44px arrows and reciprocal focus", async () => {
    const { container, root } = createRenderer();
    await renderGrid(root);

    expect(
      container.querySelector('[aria-label="Kanban status navigation"]')
    ).toBeNull();

    const backlogLane = container.querySelector<HTMLElement>(
      '[data-kanban-lane="Backlog"]'
    );
    const backlogPrevious = backlogLane?.querySelector<HTMLButtonElement>(
      'button[aria-label="No previous list"]'
    );
    const backlogNext = backlogLane?.querySelector<HTMLButtonElement>(
      'button[aria-label="Next list: In Progress"]'
    );

    expect(backlogPrevious?.disabled).toBe(true);
    expect(backlogNext?.disabled).toBe(false);
    expect(backlogNext?.className).toContain("h-11");
    expect(backlogNext?.className).toContain("w-11");
    expect(backlogNext?.className).toContain("xl:hidden");

    await act(async () => backlogNext?.click());

    const progressLane = container.querySelector<HTMLElement>(
      '[data-kanban-lane="In Progress"]'
    );
    const progressPrevious = progressLane?.querySelector<HTMLButtonElement>(
      'button[aria-label="Previous list: Backlog"]'
    );
    const progressNext = progressLane?.querySelector<HTMLButtonElement>(
      'button[aria-label="Next list: Blocked"]'
    );
    expect(progressLane?.classList.contains("hidden")).toBe(false);
    expect(document.activeElement).toBe(progressPrevious);

    await act(async () => progressNext?.click());
    const blockedNext = container.querySelector<HTMLButtonElement>(
      '[data-kanban-lane="Blocked"] button[aria-label="Next list: Done"]'
    );
    await act(async () => blockedNext?.click());

    const doneLane = container.querySelector<HTMLElement>(
      '[data-kanban-lane="Done"]'
    );
    const donePrevious = doneLane?.querySelector<HTMLButtonElement>(
      'button[aria-label="Previous list: Blocked"]'
    );
    const doneNext = doneLane?.querySelector<HTMLButtonElement>(
      'button[aria-label="No next list"]'
    );
    expect(doneLane?.classList.contains("hidden")).toBe(false);
    expect(doneNext?.disabled).toBe(true);
    expect(document.activeElement).toBe(donePrevious);

    await act(async () => donePrevious?.click());
    const blockedReciprocal = container.querySelector<HTMLButtonElement>(
      '[data-kanban-lane="Blocked"] button[aria-label="Next list: Done"]'
    );
    expect(document.activeElement).toBe(blockedReciprocal);
    expect(container.textContent).toContain("Showing Blocked list, 0 tasks");

    await act(async () => root.unmount());
  });

  test("gives the archived Done scroller the lane scroller focus treatment", async () => {
    const { container, root } = createRenderer();
    await renderGrid(root);

    expect(container.querySelector('[aria-label="Archived Done tasks"]')).toBeNull();
    const details = archiveDetails(container);
    await act(async () => {
      if (details) {
        details.open = true;
        details.dispatchEvent(new Event("toggle", { bubbles: true }));
      }
    });

    const archiveRegion = container.querySelector<HTMLElement>(
      '[aria-label="Archived Done tasks"]'
    );
    expect(archiveRegion).not.toBeNull();
    expect(archiveRegion?.getAttribute("role")).toBe("region");
    expect(archiveRegion?.tabIndex).toBe(0);
    [
      "overflow-y-auto",
      "overscroll-y-contain",
      "focus-visible:outline-none",
      "focus-visible:ring-2",
      "focus-visible:ring-inset",
      "focus-visible:ring-ring",
      ...APP_SCROLLBAR_TOKENS,
    ].forEach((token) => {
      expect(archiveRegion?.className).toContain(token);
    });

    await act(async () => root.unmount());
  });

  test("keeps task cards keyboard-operable when editing is disabled", async () => {
    const { container, root } = createRenderer();
    const onSelectTask = vi.fn();
    await renderGrid(root, { canEdit: false, onSelectTask });

    const card = container.querySelector<HTMLElement>(
      '[data-kanban-task-id="1"]'
    );
    expect(card).not.toBeNull();
    expect(card?.getAttribute("role")).toBe("button");
    expect(card?.tabIndex).toBe(0);

    await act(async () => {
      card?.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        })
      );
    });
    expect(onSelectTask).toHaveBeenCalledTimes(1);
    expect(onSelectTask).toHaveBeenCalledWith(
      expect.objectContaining({ id: "1", title: "Task 1" })
    );

    onSelectTask.mockClear();
    await act(async () => {
      card?.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: " ",
          bubbles: true,
          cancelable: true,
        })
      );
    });
    expect(onSelectTask).toHaveBeenCalledTimes(1);
    expect(onSelectTask).toHaveBeenCalledWith(
      expect.objectContaining({ id: "1" })
    );

    onSelectTask.mockClear();
    await act(async () => {
      card?.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        })
      );
    });
    expect(onSelectTask).not.toHaveBeenCalled();

    await act(async () => root.unmount());
  });
});

describe("KanbanColumnsGrid task search loading", () => {
  test("replaces lane cards and the archive group with skeletons while searching", async () => {
    const { container, root } = createRenderer();
    await renderGrid(root, { isAwaitingSearchResults: true });

    expect(container.querySelectorAll("[data-kanban-task-card]")).toHaveLength(0);
    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(0);
    expect(archiveDetails(container)).toBeNull();
    expect(container.textContent).toContain("Searching tasks");

    await renderGrid(root, { isAwaitingSearchResults: false });

    expect(
      container.querySelectorAll("[data-kanban-task-card]").length
    ).toBeGreaterThan(0);
    expect(archiveDetails(container)).not.toBeNull();

    await act(async () => root.unmount());
  });
});

describe("KanbanColumnsGrid filtered archive auto-open", () => {
  function openArchive(container: HTMLElement) {
    const details = archiveDetails(container);
    expect(details).not.toBeNull();
    return act(async () => {
      if (!details) {
        return;
      }
      details.open = true;
      details.dispatchEvent(new Event("toggle", { bubbles: true }));
    });
  }

  test("auto-opens the Archive group while filtering and closes it again on clear", async () => {
    const { container, root } = createRenderer();
    await renderGrid(root, { isFiltering: true });

    expect(archiveDetails(container)?.open).toBe(true);

    await renderGrid(root, { isFiltering: false });
    expect(archiveDetails(container)?.open).toBe(false);

    await act(async () => root.unmount());
  });

  test("restores a manually opened Archive group instead of collapsing it on clear", async () => {
    const { container, root } = createRenderer();
    await renderGrid(root);

    const details = archiveDetails(container);
    expect(details?.open).toBe(false);
    await openArchive(container);
    expect(archiveDetails(container)?.open).toBe(true);

    await renderGrid(root, { isFiltering: true });
    expect(archiveDetails(container)?.open).toBe(true);

    await renderGrid(root, { isFiltering: false });
    expect(archiveDetails(container)?.open).toBe(true);

    await act(async () => root.unmount());
  });

  test("stays collapsed while filtering when the user closed an auto-opened Archive", async () => {
    const { container, root } = createRenderer();
    await renderGrid(root, { isFiltering: true });
    expect(archiveDetails(container)?.open).toBe(true);

    await act(async () => {
      const details = archiveDetails(container);
      if (details) {
        details.open = false;
        details.dispatchEvent(new Event("toggle", { bubbles: true }));
      }
    });
    expect(archiveDetails(container)?.open).toBe(false);

    await renderGrid(root, { isFiltering: false });
    expect(archiveDetails(container)?.open).toBe(false);

    await act(async () => root.unmount());
  });
});

describe("KanbanColumnsGrid overlong task titles", () => {
  test("clamps a long spaced title to two lines with the full text intact in the DOM", async () => {
    const longTitle =
      "Investigate and document why the cross-project attachment sync keeps losing provenance metadata on deep-link reshare";
    const { container, root } = createRenderer();
    await renderGrid(root, { titleOverride: longTitle });

    const heading = container.querySelector<HTMLElement>(
      '[data-kanban-task-card="1"] h3'
    );

    expect(heading).not.toBeNull();
    expect(heading?.textContent).toBe(longTitle);
    expect(heading?.className).toContain("line-clamp-2");
    expect(heading?.className).toContain("[overflow-wrap:anywhere]");

    await act(async () => root.unmount());
  });

  test("clamps a long unbroken word so it can wrap and never overflows the card", async () => {
    const longWord = "Supercalifragilisticanticonstitutionallyambivalenttasktitle";
    const { container, root } = createRenderer();
    await renderGrid(root, { titleOverride: longWord });

    const heading = container.querySelector<HTMLElement>(
      '[data-kanban-task-card="1"] h3'
    );

    expect(heading).not.toBeNull();
    expect(heading?.textContent).toBe(longWord);
    expect(heading?.className).toContain("line-clamp-2");
    expect(heading?.className).toContain("[overflow-wrap:anywhere]");

    await act(async () => root.unmount());
  });
});

describe("KanbanColumnsGrid keyboard drop intent", () => {
  function startKeyboardDrag(source: { droppableId: string; index: number }) {
    dragDropContextHandlers.onDragStart?.({
      mode: "SNAP",
      draggableId: "1",
      type: "DEFAULT",
      source,
    });
  }

  function pressSpace(card: HTMLElement | null) {
    return act(async () => {
      card?.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: " ",
          bubbles: true,
          cancelable: true,
        })
      );
    });
  }

  test("reports the SNAP drop intent once per drag when Space confirms a move", async () => {
    const { container, root } = createRenderer();
    const onKeyboardDropIntent = vi.fn();
    await renderGrid(root, { onKeyboardDropIntent });

    await act(async () => {
      startKeyboardDrag({ droppableId: "Backlog", index: 0 });
      dragDropContextHandlers.onDragUpdate?.({
        destination: { droppableId: "Backlog", index: 1 },
      });
    });

    const card = container.querySelector<HTMLElement>(
      '[data-kanban-task-card="1"]'
    );
    await pressSpace(card);

    expect(onKeyboardDropIntent).toHaveBeenCalledTimes(1);
    expect(onKeyboardDropIntent).toHaveBeenCalledWith(
      { droppableId: "Backlog", index: 0 },
      { droppableId: "Backlog", index: 1 }
    );

    await pressSpace(card);
    expect(onKeyboardDropIntent).toHaveBeenCalledTimes(1);

    await act(async () => root.unmount());
  });

  test("skips the intent for same-slot keyboard drops and pointer drags", async () => {
    const { container, root } = createRenderer();
    const onKeyboardDropIntent = vi.fn();
    await renderGrid(root, { onKeyboardDropIntent });

    const card = container.querySelector<HTMLElement>(
      '[data-kanban-task-card="1"]'
    );

    await act(async () => {
      startKeyboardDrag({ droppableId: "Backlog", index: 0 });
      dragDropContextHandlers.onDragUpdate?.({
        destination: { droppableId: "Backlog", index: 0 },
      });
    });
    await pressSpace(card);
    expect(onKeyboardDropIntent).not.toHaveBeenCalled();

    await act(async () => {
      dragDropContextHandlers.onDragStart?.({
        mode: "FLUID",
        draggableId: "1",
        type: "DEFAULT",
        source: { droppableId: "Backlog", index: 0 },
      });
      dragDropContextHandlers.onDragUpdate?.({
        destination: { droppableId: "Backlog", index: 1 },
      });
    });
    await pressSpace(card);
    expect(onKeyboardDropIntent).not.toHaveBeenCalled();

    await act(async () => root.unmount());
  });

  test("switches mobile lanes in one tap via the lane pill strip with task counts", async () => {
    const { container, root } = createRenderer();
    await renderGrid(root);

    const laneTabs = container.querySelector<HTMLElement>(
      '[data-kanban-mobile-lane-tabs="true"]'
    );
    expect(laneTabs).not.toBeNull();
    expect(laneTabs?.className).toContain("xl:hidden");

    const backlogTab = container.querySelector<HTMLButtonElement>(
      '[data-kanban-lane-tab="Backlog"]'
    );
    const doneTab = container.querySelector<HTMLButtonElement>(
      '[data-kanban-lane-tab="Done"]'
    );
    expect(backlogTab?.getAttribute("aria-selected")).toBe("true");
    expect(backlogTab?.textContent).toContain("2");
    expect(doneTab?.textContent).toContain("2");

    await act(async () => doneTab?.click());

    expect(doneTab?.getAttribute("aria-selected")).toBe("true");
    expect(
      container
        .querySelector<HTMLElement>('[data-kanban-lane="Done"]')
        ?.classList.contains("hidden")
    ).toBe(false);
    expect(
      container
        .querySelector<HTMLElement>('[data-kanban-lane="Backlog"]')
        ?.classList.contains("hidden")
    ).toBe(true);

    await act(async () => root.unmount());
  });
});
