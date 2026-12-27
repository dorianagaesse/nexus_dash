import { Paperclip, PlusSquare } from "lucide-react";

import {
  ContextCardActorChip,
} from "@/components/context-panel/context-card-actor-chip";
import { ContextCardOptionsMenu } from "@/components/context-panel/context-card-options-menu";
import type {
  ProjectContextAttachment,
  ProjectContextCard,
} from "@/components/project-context-panel-types";
import { RichTextContent } from "@/components/rich-text-content";
import {
  CONTEXT_CARD_PREVIEW_RICH_TEXT_CLASS,
  resolveAttachmentHref,
} from "@/components/project-context-panel-utils";
import type { MentionDisplayUser } from "@/components/ui/mention-hover-card";
import { SLIM_SCROLLBAR_CLASSES } from "@/components/ui/scrollbar";
import { ATTACHMENT_KIND_LINK, isAttachmentPreviewable } from "@/lib/task-attachment";
import { cn } from "@/lib/utils";

interface ContextCardsGridProps {
  canEdit: boolean;
  cards: ProjectContextCard[];
  cardAttachmentsById: Record<string, ProjectContextAttachment[]>;
  deletingCardId: string | null;
  mentionUsers: MentionDisplayUser[];
  onOpenPreview: (cardId: string, trigger?: HTMLButtonElement) => void;
  onEditCard: (cardId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onPreviewAttachment: (attachment: ProjectContextAttachment) => void;
}

export function ContextCardsGrid({
  canEdit,
  cards,
  cardAttachmentsById,
  deletingCardId,
  mentionUsers,
  onOpenPreview,
  onEditCard,
  onDeleteCard,
  onPreviewAttachment,
}: ContextCardsGridProps) {
  if (cards.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border/60 bg-background/50 px-5 py-8 text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-border/60 bg-muted/40 text-muted-foreground">
          <PlusSquare className="h-5 w-5" />
        </div>
        <p className="text-sm font-medium text-foreground">No context cards yet</p>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Context cards"
      tabIndex={0}
      className={cn(
        "grid min-w-0 gap-3 rounded-xl p-1 scroll-p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        "max-sm:grid-flow-col max-sm:auto-cols-[min(20rem,calc(100%_-_2rem))] max-sm:has-[>article:only-child]:auto-cols-fr",
        "overflow-x-auto overflow-y-hidden overscroll-x-contain sm:max-h-[clamp(14rem,58dvh,27rem)] sm:grid-cols-2 sm:overflow-x-hidden sm:overflow-y-auto xl:grid-cols-3",
        SLIM_SCROLLBAR_CLASSES,
        "[&::-webkit-scrollbar]:h-2"
      )}
    >
      {cards.map((card) => {
        const attachments = cardAttachmentsById[card.id] ?? card.attachments;
        const previewAttachments = attachments.slice(0, 2);

        return (
          <article
            key={card.id}
            className="flex h-[200px] min-w-0 cursor-pointer flex-col overflow-hidden rounded-xl border p-3 transition duration-150 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-18px_rgba(15,23,42,0.45)] hover:ring-2 hover:ring-slate-900/10"
            style={{ backgroundColor: card.color, borderColor: "rgb(15 23 42 / 0.15)" }}
            onClick={() => onOpenPreview(card.id)}
          >
            <div className="mb-1.5 flex items-start justify-between gap-2">
              <h3
                className="max-h-10 overflow-hidden text-sm font-semibold leading-5 text-slate-900"
                onDoubleClick={(event) => {
                  if (!canEdit) {
                    return;
                  }

                  event.stopPropagation();
                  onEditCard(card.id);
                }}
              >
                <button
                  type="button"
                  aria-haspopup="dialog"
                  className="block w-full cursor-pointer rounded-sm text-left wrap-anywhere focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-800"
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpenPreview(card.id, event.currentTarget);
                  }}
                >
                  {card.title}
                </button>
              </h3>
              {canEdit ? (
                <ContextCardOptionsMenu
                  cardId={card.id}
                  deletingCardId={deletingCardId}
                  onEditCard={onEditCard}
                  onDeleteCard={onDeleteCard}
                />
              ) : null}
            </div>
            <div
              className="relative min-h-0 flex-1 overflow-hidden"
              onDoubleClick={(event) => {
                if (!canEdit) {
                  return;
                }

                event.stopPropagation();
                onEditCard(card.id);
              }}
            >
              <RichTextContent
                html={card.content}
                emptyContentHtml="<p>No content.</p>"
                className={`pr-1 text-xs text-slate-800 ${CONTEXT_CARD_PREVIEW_RICH_TEXT_CLASS}`}
                mentionUsers={mentionUsers}
              />
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-8"
                style={{
                  background: `linear-gradient(to top, ${card.color}, transparent)`,
                }}
              />
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1">
              <ContextCardActorChip
                actor={card.projection.creator}
                label="Created"
                fallback="Unknown"
                timestamp={card.createdAt}
              />
              <ContextCardActorChip
                actor={card.projection.lastEditor}
                label="Last edit"
                fallback="No edits yet"
                timestamp={card.updatedAt}
              />
            </div>

            {attachments.length > 0 ? (
              <div className="mt-2 space-y-1">
                {previewAttachments.map((attachment) => {
                  const href = resolveAttachmentHref(attachment);
                  const canPreview =
                    isAttachmentPreviewable(attachment.kind, attachment.mimeType) &&
                    Boolean(attachment.downloadUrl);

                  if (canPreview) {
                    return (
                      <button
                        key={attachment.id}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onPreviewAttachment(attachment);
                        }}
                        className="flex min-w-0 items-center gap-1 text-xs text-slate-900 underline underline-offset-2"
                      >
                        <Paperclip className="h-3 w-3" />
                        <span className="truncate">{attachment.name}</span>
                      </button>
                    );
                  }

                  if (!href) {
                    return null;
                  }

                  return (
                    <div key={attachment.id} className="flex items-center gap-1">
                      <a
                        href={href}
                        target={attachment.kind === ATTACHMENT_KIND_LINK ? "_blank" : undefined}
                        rel={attachment.kind === ATTACHMENT_KIND_LINK ? "noreferrer" : undefined}
                        onClick={(event) => event.stopPropagation()}
                        className="flex min-w-0 flex-1 items-center gap-1 text-xs text-slate-900 underline underline-offset-2"
                      >
                        <Paperclip className="h-3 w-3" />
                        <span className="truncate">{attachment.name}</span>
                      </a>
                    </div>
                  );
                })}
                {attachments.length > previewAttachments.length ? (
                  <p className="text-xs text-slate-700">
                    +{attachments.length - previewAttachments.length} more attachment
                    {attachments.length - previewAttachments.length === 1 ? "" : "s"}
                  </p>
                ) : null}
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
