// @vitest-environment jsdom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { KanbanTask } from "@/components/kanban-board-types";
import { createEmptyColumns } from "@/components/kanban-board-utils";
import { useKanbanFilters } from "@/components/kanban/hooks/use-kanban-filters";
import * as filters from "@/components/kanban/kanban-filter-utils";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function task(id: string, title: string) {
  return { id, title, labels: [], attachments: [], relatedTasks: [] } as unknown as KanbanTask;
}

describe("board search invalidation", () => {
  let root: Root;
  let result: ReturnType<typeof useKanbanFilters>;
  const fetchMock = vi.fn();

  function Harness({ title }: { title: string }) {
    const input = React.useMemo(() => ({
      projectId: "p",
      columns: { ...createEmptyColumns<KanbanTask>(), Backlog: [task("open", title)] },
      archivedDoneTasks: [task("closed", "Closed")],
      localEpicOptions: [],
    }), [title]);
    result = useKanbanFilters(input);
    return null;
  }

  const render = (title: string) => act(() => root.render(<Harness title={title} />));
  const search = (query: string) => act(() => result.setTaskSearchQuery(query));
  const debounce = () => act(async () => vi.advanceTimersByTimeAsync(200));

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", fetchMock.mockReset());
    root = createRoot(document.createElement("div"));
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test("skips idle revisions and uses the latest open and archived tasks when searching", async () => {
    const compare = vi.spyOn(filters, "haveSearchableTasksChanged");
    render("Old");
    search("  ");
    render("Updated");
    await debounce();
    expect(compare).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.allTasks.map((task) => task.title)).toEqual(["Updated", "Closed"]);

    search("u");
    search("updated");
    expect(compare).not.toHaveBeenCalled();
    const snapshot = result.allTasks;
    fetchMock.mockResolvedValueOnce(Response.json({ taskIds: ["open"] }));
    await debounce();
    expect(result.visibleArchivedDoneTasks).toEqual([]);

    render("Edited");
    expect(compare).toHaveBeenCalledWith(snapshot, result.allTasks);
    fetchMock.mockResolvedValueOnce(Response.json({ taskIds: [] }));
    await debounce();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.visibleColumns.Backlog).toEqual([]);
  });

  test("equivalent fresh arrays do not restart the search", async () => {
    function Fresh() {
      result = useKanbanFilters({
        projectId: "p",
        columns: { ...createEmptyColumns<KanbanTask>(), Backlog: [task("open", "Open")] },
        archivedDoneTasks: [],
        localEpicOptions: [],
      });
      return null;
    }
    fetchMock.mockResolvedValue(Response.json({ taskIds: ["open"] }));
    act(() => root.render(<Fresh />));
    search("open");
    await debounce();
    act(() => root.render(<Fresh />));
    await debounce();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  test("clearing aborts slow work and a fresh search can retry a dropped connection", async () => {
    const stale = Promise.withResolvers<Response>();
    fetchMock.mockReturnValueOnce(stale.promise);
    render("Open");
    search("open");
    await debounce();
    search("");
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
    expect(result.visibleArchivedDoneTasks).toHaveLength(1);

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    search("closed");
    await debounce();
    expect(result.taskSearchError).toBe("offline");
    fetchMock.mockResolvedValueOnce(Response.json({ taskIds: ["closed"] }));
    act(() => result.retryTaskSearch());
    await debounce();
    await act(async () => stale.resolve(Response.json({ taskIds: ["open"] })));
    expect(result.taskSearchError).toBeNull();
    expect(result.visibleColumns.Backlog).toEqual([]);
    expect(result.visibleArchivedDoneTasks).toHaveLength(1);
  });
});
