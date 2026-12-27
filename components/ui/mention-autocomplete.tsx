"use client";

import {
  type MouseEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { createPortal } from "react-dom";

import { AgentAvatar } from "@/components/ui/agent-avatar";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/ui/user-avatar";
import { buildAgentMentionToken, getActiveMentionTrigger } from "@/lib/mention";
import { cn } from "@/lib/utils";

export interface MentionAutocompleteMember {
  kind: "human" | "agent";
  id: string;
  displayName: string;
  usernameTag: string | null;
  avatarSeed: string | null;
  projectRole: "owner" | "editor" | "viewer" | null;
  isOwner: boolean;
}

export function buildMentionAutocompleteValue(
  member: MentionAutocompleteMember
): string {
  if (member.kind === "human" && member.usernameTag) {
    return `@${member.usernameTag}`;
  }
  if (member.kind === "agent") {
    // Structured agent token; the server only persists a tagged-agent event
    // when the matching selection arrives with this exact token.
    return buildAgentMentionToken(member.displayName);
  }

  return "";
}

export function buildMentionAutocompleteDisplayValue(
  member: MentionAutocompleteMember
): string {
  if (member.kind === "agent") {
    return buildAgentMentionToken(member.displayName);
  }

  const username = member.usernameTag?.split("#", 1)[0] ?? "";
  return username ? `@${username}` : "";
}

function isMemberSelectable(
  member: MentionAutocompleteMember,
  agentMentionsEnabled: boolean
): boolean {
  if (member.kind === "human") {
    // A member without a username tag has no mention token, so the row stays
    // inert with an explicit reason instead of inserting nothing.
    return Boolean(member.usernameTag);
  }

  // Credential labels that contain braces or line breaks have no encodable
  // `@{Label}` token, so the picker keeps those rows inert with an explicit
  // reason instead of inserting nothing.
  return (
    agentMentionsEnabled && buildAgentMentionToken(member.displayName) !== ""
  );
}

interface MentionAutocompleteProps {
  projectId: string;
  query: string;
  position: { top: number; left: number } | null;
  onSelect: (member: MentionAutocompleteMember) => void;
  onClose: () => void;
  agentMentionsEnabled?: boolean;
}

interface PanelLayout {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: "below" | "above";
}

export interface MentionAutocompleteState {
  isActive: boolean;
  query: string;
  startIndex: number;
  position: { top: number; left: number } | null;
}

const VIEWPORT_MARGIN = 12;
const PANEL_GAP = 8;
const DESKTOP_PANEL_WIDTH = 280;
const MOBILE_PANEL_WIDTH = 260;
const MAX_PANEL_HEIGHT = 280;
const MIN_PANEL_ITEMS = 4;
const MIN_VISIBLE_PANEL_HEIGHT = 96;
const ESTIMATED_CARET_LINE_HEIGHT = 24;

export function MentionAutocomplete({
  projectId,
  query,
  position,
  onSelect,
  onClose,
  agentMentionsEnabled = false,
}: MentionAutocompleteProps) {
  const [members, setMembers] = useState<MentionAutocompleteMember[]>([]);
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [panelLayout, setPanelLayout] = useState<PanelLayout | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Search members when query changes
  useEffect(() => {
    if (!position) {
      setMembers([]);
      setLoadedQuery(null);
      setError(null);
      return;
    }

    const searchMembers = async () => {
      // Cancel previous request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      abortControllerRef.current = new AbortController();

      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(
          `/api/projects/${encodeURIComponent(projectId)}/actors/search?query=${encodeURIComponent(query)}`,
          { signal: abortControllerRef.current.signal }
        );

        if (!response.ok) {
          throw new Error("Failed to load members");
        }

        const data = await response.json();
        const actors: MentionAutocompleteMember[] = data.actors ?? [];
        const firstSelectableIndex = actors.findIndex((actor) =>
          isMemberSelectable(actor, agentMentionsEnabled)
        );
        setMembers(actors);
        setLoadedQuery(query);
        setActiveIndex(firstSelectableIndex >= 0 ? firstSelectableIndex : 0);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          // Ignore abort errors
          return;
        }
        setError("Could not load members");
        setMembers([]);
        setLoadedQuery(null);
      } finally {
        setIsLoading(false);
      }
    };

    const debounceTimeout = setTimeout(searchMembers, 150);
    return () => {
      clearTimeout(debounceTimeout);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [projectId, query, position, agentMentionsEnabled]);

  // Calculate panel position
  useEffect(() => {
    if (!position || typeof window === "undefined") {
      setPanelLayout(null);
      return;
    }

    const calculateLayout = () => {
      const visualViewport = window.visualViewport;
      const viewportWidth = visualViewport?.width ?? window.innerWidth;
      const viewportHeight = visualViewport?.height ?? window.innerHeight;
      const viewportTop = visualViewport?.offsetTop ?? 0;
      const viewportBottom = viewportTop + viewportHeight;

      const panelWidth = Math.min(
        viewportWidth < 640 ? MOBILE_PANEL_WIDTH : DESKTOP_PANEL_WIDTH,
        Math.max(180, viewportWidth - VIEWPORT_MARGIN * 2)
      );

      let left = position.left;
      if (left + panelWidth + VIEWPORT_MARGIN > viewportWidth) {
        left = viewportWidth - panelWidth - VIEWPORT_MARGIN;
      }
      if (left < VIEWPORT_MARGIN) {
        left = VIEWPORT_MARGIN;
      }

      const belowTop = position.top + PANEL_GAP;
      const spaceBelow = viewportBottom - belowTop - VIEWPORT_MARGIN;
      const aboveAnchorBottom =
        position.top - ESTIMATED_CARET_LINE_HEIGHT - PANEL_GAP;
      const spaceAbove = aboveAnchorBottom - (viewportTop + VIEWPORT_MARGIN);
      const preferredMinHeight = MIN_PANEL_ITEMS * 48;

      if (spaceBelow < preferredMinHeight && spaceAbove > spaceBelow) {
        const maxHeight = Math.max(
          Math.min(MAX_PANEL_HEIGHT, spaceAbove),
          MIN_VISIBLE_PANEL_HEIGHT
        );
        const bottom = Math.max(
          VIEWPORT_MARGIN,
          window.innerHeight - aboveAnchorBottom
        );

        setPanelLayout({
          bottom,
          left,
          width: panelWidth,
          maxHeight,
          placement: "above",
        });
        return;
      }

      const maxHeight = Math.max(
        Math.min(MAX_PANEL_HEIGHT, spaceBelow),
        Math.min(preferredMinHeight, Math.max(MIN_VISIBLE_PANEL_HEIGHT, spaceBelow))
      );

      setPanelLayout({
        top: Math.max(viewportTop + VIEWPORT_MARGIN, belowTop),
        left,
        width: panelWidth,
        maxHeight,
        placement: "below",
      });
    };

    calculateLayout();

    let resizeTimeout: number | null = null;
    const handleResize = () => {
      if (resizeTimeout) {
        window.clearTimeout(resizeTimeout);
      }

      resizeTimeout = window.setTimeout(() => {
        resizeTimeout = null;
        calculateLayout();
      }, 100);
    };

    window.addEventListener("resize", handleResize);
    window.visualViewport?.addEventListener("resize", handleResize);
    window.visualViewport?.addEventListener("scroll", handleResize);
    return () => {
      if (resizeTimeout) {
        window.clearTimeout(resizeTimeout);
      }
      window.removeEventListener("resize", handleResize);
      window.visualViewport?.removeEventListener("resize", handleResize);
      window.visualViewport?.removeEventListener("scroll", handleResize);
    };
  }, [position]);

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.isComposing) {
        return;
      }

      switch (event.key) {
        case "ArrowDown":
          if (!members.length) return;
          event.preventDefault();
          event.stopPropagation();
          setActiveIndex((prev) => (prev + 1) % members.length);
          break;
        case "ArrowUp":
          if (!members.length) return;
          event.preventDefault();
          event.stopPropagation();
          setActiveIndex(
            (prev) => (prev - 1 + members.length) % members.length
          );
          break;
        case "Enter": {
          if (isLoading || error || loadedQuery !== query || !members.length) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          const activeMember = members[activeIndex];
          if (
            activeMember &&
            isMemberSelectable(activeMember, agentMentionsEnabled)
          ) {
            onSelect(activeMember);
          }
          break;
        }
        case "Tab": {
          if (
            event.shiftKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.altKey
          ) {
            return;
          }
          if (isLoading || error || loadedQuery !== query || !members.length) {
            return;
          }
          const activeMember = members[activeIndex];
          if (
            activeMember &&
            isMemberSelectable(activeMember, agentMentionsEnabled)
          ) {
            event.preventDefault();
            event.stopPropagation();
            onSelect(activeMember);
          }
          break;
        }
        case "Escape":
          event.preventDefault();
          event.stopPropagation();
          onClose();
          break;
      }
    },
    [
      members,
      activeIndex,
      onSelect,
      onClose,
      agentMentionsEnabled,
      isLoading,
      error,
      loadedQuery,
      query,
    ]
  );

  useEffect(() => {
    if (!position) {
      return;
    }

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [handleKeyDown, position]);

  // Mouse interaction on panel items
  const handleMouseEnter = (index: number) => {
    setActiveIndex(index);
  };

  const handleItemClick = (member: MentionAutocompleteMember) => {
    onSelect(member);
  };

  // Don't render if no active position
  if (!position) {
    return null;
  }

  // Don't render if panel layout not calculated yet
  if (!panelLayout) {
    return null;
  }

  const panel = (
    <div
      ref={panelRef}
      role="listbox"
      aria-label="Project people and agents"
      data-overlay-popover="true"
      data-mention-placement={panelLayout.placement}
      className={cn(
        "pointer-events-auto fixed z-[120] overflow-hidden rounded-xl border border-border/70 bg-background/95 shadow-[0_10px_24px_-22px_rgba(15,23,42,0.45)] backdrop-blur-sm",
        "transition-all duration-150 ease-out"
      )}
      style={{
        ...(panelLayout.placement === "above"
          ? { bottom: panelLayout.bottom }
          : { top: panelLayout.top }),
        left: panelLayout.left,
        width: panelLayout.width,
        maxHeight: panelLayout.maxHeight,
      }}
    >
      <div
        className="overflow-y-auto overflow-x-hidden p-1"
        style={{ maxHeight: panelLayout.maxHeight }}
      >
        {isLoading && (
          <>
            <div aria-hidden className="space-y-1 px-2 py-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex items-center gap-2 px-1 py-1.5">
                  <Skeleton className="h-6 w-6 shrink-0 rounded-full" />
                  <Skeleton className="h-3.5 w-32" />
                </div>
              ))}
            </div>
            <SkeletonStatus label="Loading..." />
          </>
        )}

        {error && !isLoading && (
          <div className="flex items-center justify-center px-3 py-4 text-sm text-destructive">
            {error}
          </div>
        )}

        {!isLoading && !error && members.length === 0 && (
          <div className="flex items-center justify-center px-3 py-4 text-sm text-muted-foreground">
            No people or agents found
          </div>
        )}

        {!isLoading && !error && members.length > 0 && (
          <div role="presentation" className="space-y-0.5">
            {members.map((member, index) => {
              const isSelectable = isMemberSelectable(
                member,
                agentMentionsEnabled
              );
              const showAgentComingSoon =
                member.kind === "agent" && !agentMentionsEnabled;
              const showAgentTokenUnsupported =
                member.kind === "agent" &&
                agentMentionsEnabled &&
                !isSelectable;
              const showHumanTagMissing =
                member.kind === "human" && !member.usernameTag;

              return (
                <div
                  key={`${member.kind}:${member.id}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  aria-disabled={!isSelectable}
                  title={
                    showAgentComingSoon
                      ? "Agent mentions are not available here yet"
                      : showAgentTokenUnsupported
                        ? "This credential label cannot be mentioned"
                        : showHumanTagMissing
                          ? "This member has no username yet, so they cannot be mentioned"
                          : undefined
                  }
                  className={cn(
                    "flex min-h-12 items-center gap-3 rounded-lg px-2 py-2 transition-colors",
                    isSelectable ? "cursor-pointer" : "cursor-not-allowed",
                    index === activeIndex ? "bg-muted/70" : "hover:bg-muted/40"
                  )}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => handleMouseEnter(index)}
                  onClick={(e: MouseEvent) => {
                    e.preventDefault();
                    if (isSelectable) {
                      handleItemClick(member);
                    }
                  }}
                >
                  {member.kind === "agent" ? (
                    <AgentAvatar
                      displayName={member.displayName}
                      decorative
                      className="h-8 w-8 shrink-0"
                    />
                  ) : (
                    <UserAvatar
                      avatarSeed={member.avatarSeed ?? member.id}
                      displayName={member.displayName}
                      className="h-8 w-8 shrink-0 border border-border/50"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium leading-tight">
                      {member.displayName}
                    </p>
                    {showAgentComingSoon ? (
                      <p className="truncate text-xs leading-tight text-muted-foreground">
                        Agent — mention support coming soon
                      </p>
                    ) : showAgentTokenUnsupported ? (
                      <p className="truncate text-xs leading-tight text-muted-foreground">
                        Agent — label can&apos;t be mentioned
                      </p>
                    ) : showHumanTagMissing ? (
                      <p className="truncate text-xs leading-tight text-muted-foreground">
                        Member — no username to mention yet
                      </p>
                    ) : member.kind === "human" && member.usernameTag ? (
                      <p className="truncate text-xs text-muted-foreground leading-tight">
                        {member.usernameTag}
                      </p>
                    ) : null}
                  </div>
                  {member.kind === "agent" ? (
                    <span className="shrink-0 rounded-full border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                      Agent
                    </span>
                  ) : member.isOwner ? (
                    <span className="shrink-0 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                      Owner
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  // Use portal to render at document body level
  if (typeof document !== "undefined") {
    return createPortal(panel, document.body);
  }

  return panel;
}

/**
 * Hook to detect @mention query in a text input and provide cursor position.
 * Returns the query string (without @) and cursor position for autocomplete.
 */
export function useMentionAutocomplete(
  text: string,
  cursorPosition: number,
  targetRef: RefObject<HTMLTextAreaElement | HTMLInputElement | null>
): MentionAutocompleteState {
  const [mentionState, setMentionState] = useState<MentionAutocompleteState>({
    isActive: false,
    query: "",
    startIndex: -1,
    position: null,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const trigger = getActiveMentionTrigger(text, cursorPosition);
    if (!trigger) {
      setMentionState({
        isActive: false,
        query: "",
        startIndex: -1,
        position: null,
      });
      return;
    }

    const target = targetRef.current;
    if (!target) {
      setMentionState({
        isActive: false,
        query: "",
        startIndex: -1,
        position: null,
      });
      return;
    }

    const position = getEditableTextCaretPosition(target, cursorPosition);
    if (!position) {
      setMentionState({
        isActive: false,
        query: "",
        startIndex: -1,
        position: null,
      });
      return;
    }

    setMentionState({
      isActive: true,
      query: trigger.query,
      startIndex: trigger.startIndex,
      position,
    });
  }, [text, cursorPosition, targetRef]);

  return mentionState;
}

function getEditableTextCaretPosition(
  target: HTMLTextAreaElement | HTMLInputElement,
  cursorPosition: number
): { top: number; left: number } | null {
  if (typeof document === "undefined") {
    return null;
  }

  const computedStyle = window.getComputedStyle(target);
  const mirror = document.createElement("div");
  const styleProperties = [
    "boxSizing",
    "width",
    "height",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
    "borderTopWidth",
    "borderRightWidth",
    "borderBottomWidth",
    "borderLeftWidth",
    "fontFamily",
    "fontSize",
    "fontWeight",
    "fontStyle",
    "letterSpacing",
    "textTransform",
    "lineHeight",
    "textIndent",
    "textAlign",
    "tabSize",
  ] as const;

  mirror.style.position = "absolute";
  mirror.style.visibility = "hidden";
  mirror.style.pointerEvents = "none";
  mirror.style.whiteSpace =
    target instanceof HTMLTextAreaElement ? "pre-wrap" : "pre";
  mirror.style.overflowWrap = "break-word";
  mirror.style.top = "0";
  mirror.style.left = "-9999px";
  mirror.style.overflow = "hidden";

  for (const property of styleProperties) {
    mirror.style[property] = computedStyle[property];
  }

  const textBeforeCursor = target.value.slice(0, cursorPosition);
  const marker = document.createElement("span");
  marker.textContent = "\u200b";
  mirror.textContent = textBeforeCursor;
  mirror.append(marker);
  document.body.append(mirror);

  const targetRect = target.getBoundingClientRect();
  const mirrorRect = mirror.getBoundingClientRect();
  const markerRect = marker.getBoundingClientRect();
  const lineHeight = parseFloat(computedStyle.lineHeight) || 20;
  const position = {
    top:
      targetRect.top +
      (markerRect.top - mirrorRect.top) +
      lineHeight -
      target.scrollTop,
    left:
      targetRect.left + (markerRect.left - mirrorRect.left) - target.scrollLeft,
  };

  mirror.remove();
  return position;
}
