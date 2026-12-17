// @vitest-environment jsdom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { MentionAutocomplete } from "@/components/ui/mention-autocomplete";

(globalThis as { React?: typeof React }).React = React;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe("MentionAutocomplete actor options", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    document.querySelectorAll("[data-overlay-popover='true']").forEach((node) =>
      node.remove()
    );
    container.remove();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  test("renders humans and active credential labels from the actor search", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          actors: [
            {
              kind: "human",
              id: "user-1",
              displayName: "Alice",
              usernameTag: "alice#1234",
              avatarSeed: "alice-seed",
              projectRole: "editor",
              isOwner: false,
            },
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
      })
    );
    const onSelect = vi.fn();

    act(() => {
      root.render(
        <MentionAutocomplete
          projectId="project-1"
          query=""
          position={{ top: 20, left: 20 }}
          onSelect={onSelect}
          onClose={vi.fn()}
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(160);
    });

    const options = Array.from(document.querySelectorAll("[role='option']"));
    const human = options.find((option) => option.textContent?.includes("Alice"));
    const agent = options.find((option) =>
      option.textContent?.includes("Release bot")
    );

    expect(human?.getAttribute("aria-disabled")).toBe("false");
    expect(agent?.getAttribute("aria-disabled")).toBe("true");
    expect(agent?.textContent).toContain("Agent");
    expect(fetch).toHaveBeenCalledWith(
      "/api/projects/project-1/actors/search?query=",
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
    expect(onSelect).not.toHaveBeenCalled();
  });

  function stubActorSearch(displayName = "Release bot") {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          actors: [
            {
              kind: "agent",
              id: "credential-1",
              displayName,
              usernameTag: null,
              avatarSeed: null,
              projectRole: null,
              isOwner: false,
            },
          ],
        }),
      })
    );
  }

  test("selects agents by click when agent mentions are enabled", async () => {
    stubActorSearch();
    const onSelect = vi.fn();

    act(() => {
      root.render(
        <MentionAutocomplete
          projectId="project-1"
          query="rel"
          position={{ top: 20, left: 20 }}
          onSelect={onSelect}
          onClose={vi.fn()}
          agentMentionsEnabled
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(160);
    });

    const agent = Array.from(
      document.querySelectorAll("[role='option']")
    ).find((option) => option.textContent?.includes("Release bot"));

    expect(agent?.getAttribute("aria-disabled")).toBe("false");
    expect(agent?.textContent).not.toContain("coming soon");

    act(() => {
      agent?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true })
      );
    });

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toMatchObject({
      kind: "agent",
      id: "credential-1",
      displayName: "Release bot",
    });
  });

  test("keeps agents without an encodable token inert when mentions are enabled", async () => {
    stubActorSearch("Release {bot}");
    const onSelect = vi.fn();

    act(() => {
      root.render(
        <MentionAutocomplete
          projectId="project-1"
          query="rel"
          position={{ top: 20, left: 20 }}
          onSelect={onSelect}
          onClose={vi.fn()}
          agentMentionsEnabled
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(160);
    });

    const agent = Array.from(
      document.querySelectorAll("[role='option']")
    ).find((option) => option.textContent?.includes("Release {bot}"));

    expect(agent?.getAttribute("aria-disabled")).toBe("true");
    expect(agent?.textContent).toContain("can't be mentioned");

    act(() => {
      agent?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true })
      );
    });

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        })
      );
    });

    expect(onSelect).not.toHaveBeenCalled();
  });

  test("keeps humans without a username tag inert with an explicit reason", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          actors: [
            {
              kind: "human",
              id: "user-9",
              displayName: "Corelia",
              usernameTag: null,
              avatarSeed: null,
              projectRole: "owner",
              isOwner: true,
            },
          ],
        }),
      })
    );
    const onSelect = vi.fn();

    act(() => {
      root.render(
        <MentionAutocomplete
          projectId="project-1"
          query=""
          position={{ top: 20, left: 20 }}
          onSelect={onSelect}
          onClose={vi.fn()}
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(160);
    });

    const human = document.querySelector("[role='option']");
    expect(human?.getAttribute("aria-disabled")).toBe("true");
    expect(human?.textContent).toContain("no username to mention yet");

    act(() => {
      human?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true })
      );
    });

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        })
      );
    });

    expect(onSelect).not.toHaveBeenCalled();
  });

  test("selects agents with Enter when agent mentions are enabled", async () => {
    stubActorSearch();
    const onSelect = vi.fn();

    act(() => {
      root.render(
        <MentionAutocomplete
          projectId="project-1"
          query="rel"
          position={{ top: 20, left: 20 }}
          onSelect={onSelect}
          onClose={vi.fn()}
          agentMentionsEnabled
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(160);
    });

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        })
      );
    });

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toMatchObject({
      kind: "agent",
      id: "credential-1",
    });
  });

  test("autocompletes the first mention in the list with Tab and prevents default focus movement", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          actors: [
            {
              kind: "human",
              id: "user-1",
              displayName: "Alice",
              usernameTag: "alice#1234",
              avatarSeed: "alice-seed",
              projectRole: "editor",
              isOwner: false,
            },
            {
              kind: "human",
              id: "user-2",
              displayName: "Bob",
              usernameTag: "bob#5678",
              avatarSeed: "bob-seed",
              projectRole: "editor",
              isOwner: false,
            },
          ],
        }),
      })
    );
    const onSelect = vi.fn();

    act(() => {
      root.render(
        <MentionAutocomplete
          projectId="project-1"
          query="a"
          position={{ top: 20, left: 20 }}
          onSelect={onSelect}
          onClose={vi.fn()}
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(160);
    });

    const tabEvent = new KeyboardEvent("keydown", {
      key: "Tab",
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      window.dispatchEvent(tabEvent);
    });

    expect(tabEvent.defaultPrevented).toBe(true);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toMatchObject({
      kind: "human",
      id: "user-1",
      usernameTag: "alice#1234",
    });
  });

  test("autocompletes the highlighted mention after ArrowDown + Tab", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          actors: [
            {
              kind: "human",
              id: "user-1",
              displayName: "Alice",
              usernameTag: "alice#1234",
              avatarSeed: "alice-seed",
              projectRole: "editor",
              isOwner: false,
            },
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
      })
    );
    const onSelect = vi.fn();

    act(() => {
      root.render(
        <MentionAutocomplete
          projectId="project-1"
          query=""
          position={{ top: 20, left: 20 }}
          onSelect={onSelect}
          onClose={vi.fn()}
          agentMentionsEnabled
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(160);
    });

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowDown",
          bubbles: true,
          cancelable: true,
        })
      );
    });

    const tabEvent = new KeyboardEvent("keydown", {
      key: "Tab",
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      window.dispatchEvent(tabEvent);
    });

    expect(tabEvent.defaultPrevented).toBe(true);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toMatchObject({
      kind: "agent",
      id: "credential-1",
      displayName: "Release bot",
    });
  });

  test("defaults active selection to the first selectable mention when earlier rows are inert", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          actors: [
            {
              kind: "human",
              id: "user-inert",
              displayName: "NoTag",
              usernameTag: null,
              avatarSeed: null,
              projectRole: "viewer",
              isOwner: false,
            },
            {
              kind: "human",
              id: "user-1",
              displayName: "Alice",
              usernameTag: "alice#1234",
              avatarSeed: "alice-seed",
              projectRole: "editor",
              isOwner: false,
            },
          ],
        }),
      })
    );
    const onSelect = vi.fn();

    act(() => {
      root.render(
        <MentionAutocomplete
          projectId="project-1"
          query=""
          position={{ top: 20, left: 20 }}
          onSelect={onSelect}
          onClose={vi.fn()}
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(160);
    });

    const tabEvent = new KeyboardEvent("keydown", {
      key: "Tab",
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      window.dispatchEvent(tabEvent);
    });

    expect(tabEvent.defaultPrevented).toBe(true);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toMatchObject({
      kind: "human",
      id: "user-1",
      usernameTag: "alice#1234",
    });
  });

  test("ignores Shift+Tab and does not trap Tab when no selectable mention is loaded", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          actors: [
            {
              kind: "human",
              id: "user-1",
              displayName: "Alice",
              usernameTag: "alice#1234",
              avatarSeed: "alice-seed",
              projectRole: "editor",
              isOwner: false,
            },
          ],
        }),
      })
    );
    const onSelect = vi.fn();

    act(() => {
      root.render(
        <MentionAutocomplete
          projectId="project-1"
          query=""
          position={{ top: 20, left: 20 }}
          onSelect={onSelect}
          onClose={vi.fn()}
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(160);
    });

    const shiftTabEvent = new KeyboardEvent("keydown", {
      key: "Tab",
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      window.dispatchEvent(shiftTabEvent);
    });

    expect(shiftTabEvent.defaultPrevented).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();

    // Update query to trigger debounce before results for the new query arrive.
    act(() => {
      root.render(
        <MentionAutocomplete
          projectId="project-1"
          query="bob"
          position={{ top: 20, left: 20 }}
          onSelect={onSelect}
          onClose={vi.fn()}
        />
      );
    });

    const staleTabEvent = new KeyboardEvent("keydown", {
      key: "Tab",
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      window.dispatchEvent(staleTabEvent);
    });

    expect(staleTabEvent.defaultPrevented).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
  });

  test("does not trap Tab when all results are inert", async () => {
    stubActorSearch("Release {bot}");
    const onSelect = vi.fn();

    act(() => {
      root.render(
        <MentionAutocomplete
          projectId="project-1"
          query="rel"
          position={{ top: 20, left: 20 }}
          onSelect={onSelect}
          onClose={vi.fn()}
          agentMentionsEnabled
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(160);
    });

    const tabEvent = new KeyboardEvent("keydown", {
      key: "Tab",
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      window.dispatchEvent(tabEvent);
    });

    expect(tabEvent.defaultPrevented).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
  });

  test("flips the autocomplete popover above the caret when space below is constrained", async () => {
    stubActorSearch();
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 667,
    });
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 390,
    });

    act(() => {
      root.render(
        <MentionAutocomplete
          projectId="project-1"
          query="rel"
          position={{ top: 600, left: 24 }}
          onSelect={vi.fn()}
          onClose={vi.fn()}
          agentMentionsEnabled
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(160);
    });

    const popover = document.querySelector<HTMLElement>("[role='listbox']");
    expect(popover?.dataset.mentionPlacement).toBe("above");
    expect(popover?.style.bottom).not.toBe("");
    expect(popover?.style.top).toBe("");
  });
});
