"use client";

import {
  Clock3,
  Coffee,
  Flag,
  Hand,
  Hash,
  Leaf,
  Lightbulb,
  Search,
  Smile,
  SmilePlus,
  Trophy,
  Plane,
} from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";
import {
  buildNextRecentEmojis,
  type EmojiCatalog,
  findEmojiMatches,
  getEmojiAssetUrl,
  getRecentEmojiEntries,
  EMOJI_RECENTS_STORAGE_KEY,
  loadEmojiCatalog,
  normalizeRecentEmojis,
} from "@/lib/emoji";
import { cn } from "@/lib/utils";

interface EmojiPickerButtonProps {
  onSelectEmoji: (emoji: string) => void;
  label?: string;
  trigger?: ReactNode;
  defaultOption?: { label: string; onSelect: () => void };
  inline?: boolean;
  disabled?: boolean;
  className?: string;
  presentation?: "default" | "field";
  onOpenChange?: (isOpen: boolean) => void;
}

interface PanelLayout {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
}

const VIEWPORT_MARGIN = 12;
const PANEL_GAP = 8;
const DESKTOP_PANEL_WIDTH = 320;
const MOBILE_PANEL_WIDTH = 300;
const MAX_PANEL_HEIGHT = 360;
const MIN_PANEL_HEIGHT = 240;
const MAX_RECENT_PREVIEW = 6;
const CATEGORY_ICONS = {
  "smileys-emotion": Smile,
  "people-body": Hand,
  "animals-nature": Leaf,
  "food-drink": Coffee,
  "travel-places": Plane,
  activities: Trophy,
  objects: Lightbulb,
  symbols: Hash,
  flags: Flag,
} as const;

export function EmojiPickerButton({
  onSelectEmoji,
  label,
  trigger,
  defaultOption,
  inline = false,
  disabled = false,
  className,
  presentation = "default",
  onOpenChange,
}: EmojiPickerButtonProps) {
  const [catalog, setCatalog] = useState<EmojiCatalog | null>(null);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [recentEmojis, setRecentEmojis] = useState<string[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [panelLayout, setPanelLayout] = useState<PanelLayout | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const hasCustomTrigger = trigger !== undefined;
  const isPanelVisible = isOpen && (inline || panelLayout !== null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    try {
      const storedRecents = window.localStorage.getItem(EMOJI_RECENTS_STORAGE_KEY);
      if (!storedRecents) {
        return;
      }

      const parsedRecents = JSON.parse(storedRecents);
      setRecentEmojis(normalizeRecentEmojis(parsedRecents));
    } catch (error) {
      console.error("[EmojiPickerButton.loadRecents]", error);
    }
  }, [isOpen]);

  useEffect(() => {
    onOpenChange?.(isOpen);
  }, [isOpen, onOpenChange]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setCatalogError(null);

    if (!catalog) {
      setIsLoadingCatalog(true);
      loadEmojiCatalog()
        .then((loadedCatalog) => {
          setCatalog(loadedCatalog);
          setActiveGroupId((previous) => previous || loadedCatalog.groups[0]?.id || "");
        })
        .catch((error) => {
          console.error("[EmojiPickerButton.loadCatalog]", error);
          setCatalogError("We couldn't load emojis right now.");
        })
        .finally(() => setIsLoadingCatalog(false));
    }
  }, [catalog, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery("");
      setPanelLayout(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isPanelVisible) searchInputRef.current?.focus();
  }, [isPanelVisible]);

  useEffect(() => {
    if (!isOpen || inline) {
      return;
    }

    const updatePanelLayout = () => {
      if (!buttonRef.current || typeof window === "undefined") {
        return;
      }

      const triggerRect = buttonRef.current.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const preferredWidth =
        viewportWidth < 640 ? MOBILE_PANEL_WIDTH : DESKTOP_PANEL_WIDTH;
      const width = Math.min(preferredWidth, viewportWidth - VIEWPORT_MARGIN * 2);
      const left = Math.min(
        Math.max(hasCustomTrigger ? triggerRect.left : triggerRect.right - width, VIEWPORT_MARGIN),
        viewportWidth - width - VIEWPORT_MARGIN
      );

      const availableBelow =
        viewportHeight - triggerRect.bottom - PANEL_GAP - VIEWPORT_MARGIN;
      const availableAbove = triggerRect.top - PANEL_GAP - VIEWPORT_MARGIN;
      const shouldOpenAbove =
        availableBelow < MIN_PANEL_HEIGHT && availableAbove > availableBelow;
      const maxHeight = Math.max(
        Math.min(
          shouldOpenAbove ? availableAbove : availableBelow,
          MAX_PANEL_HEIGHT
        ),
        MIN_PANEL_HEIGHT
      );
      const top = shouldOpenAbove
        ? Math.max(VIEWPORT_MARGIN, triggerRect.top - PANEL_GAP - maxHeight)
        : Math.min(
            viewportHeight - VIEWPORT_MARGIN - maxHeight,
            triggerRect.bottom + PANEL_GAP
          );

      setPanelLayout({
        left,
        top,
        width,
        maxHeight,
      });
    };

    updatePanelLayout();
    window.addEventListener("resize", updatePanelLayout);
    window.addEventListener("scroll", updatePanelLayout, true);

    return () => {
      window.removeEventListener("resize", updatePanelLayout);
      window.removeEventListener("scroll", updatePanelLayout, true);
    };
  }, [hasCustomTrigger, inline, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        (panelRef.current && panelRef.current.contains(target)) ||
        (buttonRef.current && buttonRef.current.contains(target))
      ) {
        return;
      }

      setIsOpen(false);
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        if (hasCustomTrigger && panelRef.current?.contains(document.activeElement)) {
          buttonRef.current?.focus();
        }
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [hasCustomTrigger, isOpen]);

  useEffect(() => {
    if (catalog && !catalog.groups.some((group) => group.id === activeGroupId)) {
      setActiveGroupId(catalog.groups[0]?.id || "");
    }
  }, [activeGroupId, catalog]);

  const activeGroup = useMemo(
    () => catalog?.groups.find((group) => group.id === activeGroupId) ?? catalog?.groups[0] ?? null,
    [activeGroupId, catalog]
  );

  const recentEntries = useMemo(
    () =>
      catalog
        ? getRecentEmojiEntries(catalog, recentEmojis).slice(0, MAX_RECENT_PREVIEW)
        : [],
    [catalog, recentEmojis]
  );
  const searchResults = useMemo(
    () => (catalog ? findEmojiMatches(catalog.entries, searchQuery) : []),
    [catalog, searchQuery]
  );

  const closeAfterSelection = () => {
    setIsOpen(false);
    if (inline || hasCustomTrigger) buttonRef.current?.focus();
  };

  const handleSelectEmoji = (emoji: string) => {
    onSelectEmoji(emoji);
    closeAfterSelection();
    setRecentEmojis((previous) => {
      const nextRecents = buildNextRecentEmojis(previous, emoji);

      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(EMOJI_RECENTS_STORAGE_KEY, JSON.stringify(nextRecents));
        } catch (error) {
          console.error("[EmojiPickerButton.persistRecents]", error);
        }
      }

      return nextRecents;
    });
  };

  const isFieldPresentation = presentation === "field";
  const hasSearchQuery = searchQuery.trim().length > 0;
  const renderPanel = (panel: ReactNode) => inline ? panel : createPortal(panel, document.body);

  return (
    <>
      <div className={cn("relative", className)}>
        <Button
          ref={buttonRef}
          type="button"
          size={isFieldPresentation ? "icon" : "sm"}
          variant={isOpen ? "secondary" : "outline"}
          className={cn(
            "text-muted-foreground",
            hasCustomTrigger
              ? "size-11 p-0"
              : isFieldPresentation
              ? "h-7 w-7 rounded-full border-border/70 bg-background/90 shadow-sm backdrop-blur"
              : "h-8 px-2.5 text-xs"
          )}
          onClick={() => setIsOpen((previous) => !previous)}
          aria-label={label ?? "Insert emoji"}
          aria-expanded={isOpen}
          disabled={disabled}
        >
          {trigger ?? (
            <>
              <SmilePlus className="h-3.5 w-3.5" />
              {isFieldPresentation ? <span className="sr-only">Emoji</span> : label ?? "Emoji"}
            </>
          )}
        </Button>
      </div>

      {isPanelVisible && typeof document !== "undefined"
        ? renderPanel(
            <div
              ref={panelRef}
              data-overlay-popover="true"
              className={cn(
                "overflow-hidden rounded-2xl border border-border/70 bg-background",
                inline
                  ? "order-last max-h-72 basis-full"
                  : "pointer-events-auto fixed z-[120] bg-background/96 shadow-2xl backdrop-blur"
              )}
              style={inline || !panelLayout ? undefined : {
                left: panelLayout.left,
                top: panelLayout.top,
                width: panelLayout.width,
                maxHeight: panelLayout.maxHeight,
              }}
            >
              <div className="flex max-h-[inherit] flex-col gap-3 p-3">
                <div className="relative shrink-0">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    aria-label="Search emoji"
                    placeholder="Search emoji or :shortcode:"
                    className="h-10 w-full rounded-full border border-border/70 bg-muted/30 pl-9 pr-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/40"
                  />
                </div>

                {defaultOption ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="shrink-0 self-start"
                    onClick={() => {
                      defaultOption.onSelect();
                      closeAfterSelection();
                    }}
                  >
                    {defaultOption.label}
                  </Button>
                ) : null}

                {isLoadingCatalog ? (
                  <>
                    <div
                      aria-hidden
                      className="grid min-h-[180px] grid-cols-9 gap-1"
                    >
                      {Array.from({ length: 27 }).map((_, index) => (
                        <Skeleton key={index} className="h-8 w-8 rounded-full" />
                      ))}
                    </div>
                    <SkeletonStatus label="Loading emojis..." />
                  </>
                ) : catalogError ? (
                  <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    {catalogError}
                  </div>
                ) : catalog ? (
                  <>
                    <div className="grid shrink-0 grid-cols-9 gap-1">
                      {catalog.groups.map((group) => {
                        const CategoryIcon =
                          CATEGORY_ICONS[group.id as keyof typeof CATEGORY_ICONS] ?? Smile;

                        return (
                          <button
                            key={group.id}
                            type="button"
                            className={cn(
                              "flex h-8 items-center justify-center rounded-full border transition",
                              inline ? "w-full" : "w-8",
                              activeGroup?.id === group.id
                                ? "border-primary/40 bg-primary/12"
                                : "border-transparent bg-transparent hover:border-border/70 hover:bg-accent"
                            )}
                            onClick={() => setActiveGroupId(group.id)}
                            aria-label={group.label}
                            title={group.label}
                          >
                            <CategoryIcon
                              aria-hidden="true"
                              className={cn(
                                "h-4.5 w-4.5",
                                activeGroup?.id === group.id
                                  ? "text-foreground"
                                  : "text-muted-foreground"
                              )}
                              strokeWidth={2}
                            />
                            <span className="sr-only">{group.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="scrollbar-hidden min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain pr-1">
                      {!hasSearchQuery && recentEntries.length > 0 ? (
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                            <Clock3 className="h-3.5 w-3.5" />
                            Recent
                          </div>
                          <EmojiGrid entries={recentEntries} onSelectEmoji={handleSelectEmoji} />
                        </div>
                      ) : null}

                      {!hasSearchQuery ? (
                        activeGroup ? (
                          <div className="space-y-2">
                            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                              {activeGroup.label}
                            </p>
                            <EmojiGrid
                              entries={activeGroup.entries}
                              onSelectEmoji={handleSelectEmoji}
                            />
                          </div>
                        ) : null
                      ) : searchResults.length > 0 ? (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                            <span>Results</span>
                            <span>{searchResults.length}</span>
                          </div>
                          <EmojiGrid entries={searchResults} onSelectEmoji={handleSelectEmoji} />
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-border/70 bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground">
                          No emoji matched that search yet.
                        </div>
                      )}
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          )
        : null}
    </>
  );
}

interface EmojiGridProps {
  entries: EmojiCatalog["entries"];
  onSelectEmoji: (emoji: string) => void;
}

function EmojiGrid({ entries, onSelectEmoji }: EmojiGridProps) {
  return (
    <div className="grid grid-cols-6 gap-1.5">
      {entries.map((entry) => (
        <button
          key={entry.hexcode}
          type="button"
          className="flex h-10 items-center justify-center rounded-xl border border-transparent bg-muted/30 text-xl transition hover:border-border/70 hover:bg-accent"
          onClick={() => onSelectEmoji(entry.emoji)}
          aria-label={`Insert ${entry.hoverLabel} (${entry.name})`}
          title={entry.hoverLabel}
        >
          {/* External artwork keeps the picker consistent across OS emoji fonts. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={getEmojiAssetUrl(entry.emoji)}
            alt=""
            aria-hidden="true"
            className="h-6 w-6"
            loading="lazy"
            draggable={false}
          />
        </button>
      ))}
    </div>
  );
}
