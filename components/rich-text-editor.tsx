"use client";

import React, {
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Bold,
  Italic,
  KeyRound,
  List,
  ListOrdered,
  SquareCode,
  Underline,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmojiFieldShell } from "@/components/ui/emoji-field";
import {
  MentionAutocomplete,
  buildMentionAutocompleteValue,
  type MentionAutocompleteMember,
  type MentionAutocompleteState,
} from "@/components/ui/mention-autocomplete";
import {
  getActiveMentionTrigger,
  parseAgentMentions,
  parseMentions,
  stripMentionFormatCharacters,
} from "@/lib/mention";
import {
  createRichTextCodeBlock,
  createRichTextTokenBlock,
  RICH_TEXT_CODE_BLOCK,
  RICH_TEXT_TOKEN_BLOCK,
} from "@/lib/rich-text";
import {
  configureRichTextLink,
  getCompactLinkTitle,
  linkifyPlainTextUrls,
} from "@/lib/rich-text-links";
import { cn } from "@/lib/utils";

export interface RichTextEditorProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  editorClassName?: string;
  editorStyle?: React.CSSProperties;
  editorControls?: React.ReactNode;
  /** Actions pinned to the editor's top-right corner, left of the emoji button. */
  editorCornerActions?: React.ReactNode;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  mentionProjectId?: string;
  agentMentionsEnabled?: boolean;
  onMentionSelect?: (member: MentionAutocompleteMember) => void;
  onPasteFiles?: (files: File[]) => void;
  hideToolbar?: boolean;
}

const EDITOR_MENTION_CLASS =
  "mr-0.5 rounded-md bg-primary/15 px-1 py-0.5 font-medium text-primary not-italic cursor-default";

const MONOSPACE_FONT_FAMILY =
  "Consolas, 'Liberation Mono', Menlo, Monaco, monospace";
const STRUCTURED_BLOCK_SELECTOR =
  "[data-rich-block], p, div, h1, h2, blockquote, li, pre";
const BLOCK_BREAK_TAGS = new Set([
  "P",
  "DIV",
  "H1",
  "H2",
  "BLOCKQUOTE",
  "LI",
  "PRE",
]);
const EDITOR_RICH_SHELL_TAG = "nd-rich-shell";
const EDITOR_CARET_ANCHOR = "​";
const EDITOR_MENTION_SEPARATOR = "\u00a0";
const MAX_EDITOR_HISTORY = 100;
const EDITOR_BLOCK_ROW_SELECTOR = "[data-editor-block-row='true']";
const EDITOR_BLOCK_AFTER_ANCHOR_SELECTOR = "[data-editor-block-anchor='after']";
const EDITOR_ACTIONS_SELECTOR = "[data-editor-actions='true']";
const EDITOR_ACTION_BUTTON_SELECTOR = "button[data-editor-action]";
const EDITOR_RICH_SHELL_SELECTOR = `${EDITOR_RICH_SHELL_TAG}[data-editor-shell]`;
const EDITOR_MENTION_SELECTOR = "[data-editor-mention='true']";
const EDITOR_CARET_MARKER_SELECTOR = "[data-editor-caret-marker='true']";
const EDITOR_BLOCK_ROW_CLASS =
  "grid grid-cols-[minmax(0,1fr)_minmax(0,0.75rem)] items-start";
const EDITOR_BLOCK_AFTER_ANCHOR_CLASS = "my-2 block min-w-[0.75rem]";
const EDITOR_BLOCK_SHELL_CLASS =
  "relative my-2 block w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-border/70 bg-muted/35 shadow-[0_10px_24px_-22px_rgba(15,23,42,0.45)]";
const EDITOR_CODE_PRE_CLASS =
  "m-0 block w-full min-w-0 max-w-full overflow-x-hidden whitespace-pre-wrap px-3 py-3 pr-12 text-[12px] leading-6 text-foreground [overflow-wrap:anywhere]";
const EDITOR_TOKEN_SHELL_CLASS =
  "my-2 grid w-full min-w-0 max-w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 overflow-hidden rounded-xl border border-border/70 bg-muted/35 px-3 py-2.5 shadow-[0_10px_24px_-22px_rgba(15,23,42,0.45)]";
const EDITOR_TOKEN_INPUT_CLASS =
  "block w-full min-w-0 max-w-full overflow-x-auto whitespace-nowrap border-0 bg-transparent px-0 py-1 text-[12px] leading-6 text-foreground outline-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden";
const EDITOR_ACTIONS_CLASS = "flex shrink-0 items-center gap-1.5";
const EDITOR_ICON_BUTTON_CLASS =
  "inline-flex h-8 w-8 items-center justify-center rounded-full border border-border/70 bg-background/90 text-muted-foreground transition hover:border-foreground/20 hover:text-foreground";
const COPY_ICON_SVG =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
const CHECK_ICON_SVG =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4"><path d="M20 6 9 17l-5-5"></path></svg>';
const EYE_ICON_SVG =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4"><path d="M2.06 12.35a1 1 0 0 1 0-.7C3.98 7.33 7.7 4 12 4s8.02 3.33 9.94 7.65a1 1 0 0 1 0 .7C20.02 16.67 16.3 20 12 20s-8.02-3.33-9.94-7.65Z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
const EYE_OFF_ICON_SVG =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4"><path d="M10.58 10.58A3 3 0 0 0 12 15a3 3 0 0 0 2.42-4.42"></path><path d="M16.68 16.67A9.63 9.63 0 0 1 12 18c-4.3 0-8.02-3.33-9.94-7.65a1 1 0 0 1 0-.7 14.9 14.9 0 0 1 5.07-6.08"></path><path d="M14.12 5.11A9.53 9.53 0 0 1 12 5c4.3 0 8.02 3.33 9.94 7.65a1 1 0 0 1 0 .7 14.7 14.7 0 0 1-4.03 5.08"></path><path d="M2 2l20 20"></path></svg>';

function unwrapEditorMentionElements(root: ParentNode) {
  root
    .querySelectorAll<HTMLElement>(EDITOR_MENTION_SELECTOR)
    .forEach((mentionElement) => {
      mentionElement.replaceWith(
        document.createTextNode(
          mentionElement.dataset.mentionRaw ?? mentionElement.textContent ?? ""
        )
      );
    });
}

function normalizeEditorOnlyWhitespace(root: ParentNode) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];

  while (walker.nextNode()) {
    const textNode = walker.currentNode as Text;
    if (
      textNode.parentElement?.closest(
        `pre, code, button, input, textarea, [data-editor-token-input], [data-rich-block]`
      )
    ) {
      continue;
    }

    if (textNode.data.includes(EDITOR_MENTION_SEPARATOR)) {
      textNodes.push(textNode);
    }
  }

  for (const textNode of textNodes) {
    textNode.data = textNode.data.replaceAll(EDITOR_MENTION_SEPARATOR, " ");
  }
}

function normalizeEditorMentionLeadingSeparator(
  value: string,
  followsMention: boolean
): string {
  if (!followsMention || value.length === 0) {
    return value;
  }

  const firstCharacter = value[0];
  if (firstCharacter !== " " && firstCharacter !== EDITOR_MENTION_SEPARATOR) {
    return value;
  }

  return `${EDITOR_MENTION_SEPARATOR}${value.slice(1)}`;
}

function restoreEditorSelectionFromMarker(
  editor: HTMLDivElement,
  marker: HTMLElement | null
) {
  if (!marker || !editor.contains(marker)) {
    return;
  }

  const selection = window.getSelection();
  const range = document.createRange();
  range.setStartBefore(marker);
  range.collapse(true);
  selection?.removeAllRanges();
  selection?.addRange(range);
  marker.remove();
}

type EditorMentionItem = {
  startIndex: number;
  endIndex: number;
  raw: string;
  text: string;
  username: string | null;
  discriminator: string | null;
  agentLabel: string | null;
};

function collectEditorMentionItems(
  text: string,
  agentMentionsEnabled: boolean
): EditorMentionItem[] {
  const items: EditorMentionItem[] = parseMentions(text).mentions.map(
    (mention) => ({
      startIndex: mention.startIndex,
      endIndex: mention.endIndex,
      raw: mention.fullMatch,
      text: `@${mention.username}`,
      username: mention.username,
      discriminator: mention.discriminator,
      agentLabel: null,
    })
  );

  if (agentMentionsEnabled) {
    for (const mention of parseAgentMentions(text)) {
      items.push({
        startIndex: mention.startIndex,
        endIndex: mention.endIndex,
        raw: mention.fullMatch,
        text: `@${mention.label}`,
        username: null,
        discriminator: null,
        agentLabel: mention.label,
      });
    }
  }

  // Earlier patterns first keeps the longer span when an agent label itself
  // contains something mention-like; equal starts prefer the longer match.
  items.sort(
    (left, right) =>
      left.startIndex - right.startIndex || right.endIndex - left.endIndex
  );

  return items;
}

function highlightMentionsInEditor(
  editor: HTMLDivElement,
  options?: {
    activeMention?: EditorMentionTarget | null;
    preserveSelection?: boolean;
    agentMentionsEnabled?: boolean;
  }
) {
  if (typeof document === "undefined") return;

  let caretMarker: HTMLElement | null = null;
  if (options?.preserveSelection) {
    const range = getSelectionRange(editor);
    if (range?.collapsed) {
      caretMarker = document.createElement("span");
      caretMarker.dataset.editorCaretMarker = "true";
      caretMarker.textContent = EDITOR_CARET_ANCHOR;
      range.insertNode(caretMarker);
    }
  }

  unwrapEditorMentionElements(editor);
  editor.normalize();

  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  const textNodes: Array<{ textNode: Text; mentions: EditorMentionItem[] }> = [];
  const activeMention = options?.activeMention;

  while (walker.nextNode()) {
    const textNode = walker.currentNode as Text;
    const parentElement = textNode.parentElement;
    if (
      textNode === activeMention?.textNode ||
      parentElement?.closest(
        `pre, code, button, input, textarea, [data-editor-token-input], [data-rich-block], ${EDITOR_CARET_MARKER_SELECTOR}`
      )
    ) {
      continue;
    }

    const mentions = collectEditorMentionItems(
      textNode.data,
      Boolean(options?.agentMentionsEnabled)
    );
    if (mentions.length > 0) {
      textNodes.push({ textNode, mentions });
    }
  }

  for (const { textNode, mentions } of textNodes) {
    const fragment = document.createDocumentFragment();
    let lastIndex = 0;
    let previousNodeWasMention = false;

    for (const mention of mentions) {
      if (mention.startIndex < lastIndex) {
        continue;
      }

      if (mention.startIndex > lastIndex) {
        fragment.append(
          document.createTextNode(
            normalizeEditorMentionLeadingSeparator(
              textNode.data.slice(lastIndex, mention.startIndex),
              previousNodeWasMention
            )
          )
        );
        previousNodeWasMention = false;
      }

      const mentionElement = document.createElement("span");
      mentionElement.className = EDITOR_MENTION_CLASS;
      mentionElement.dataset.editorMention = "true";
      mentionElement.dataset.mentionRaw = mention.raw;
      if (mention.username) {
        mentionElement.dataset.mentionUsername = mention.username;
      }
      if (mention.discriminator) {
        mentionElement.dataset.mentionDiscriminator = mention.discriminator;
      }
      if (mention.agentLabel) {
        mentionElement.dataset.agentMentionLabel = mention.agentLabel;
      }
      mentionElement.setAttribute("contenteditable", "false");
      mentionElement.textContent = mention.text;
      fragment.append(mentionElement);
      previousNodeWasMention = true;
      lastIndex = mention.endIndex;
    }

    if (lastIndex < textNode.data.length) {
      fragment.append(
        document.createTextNode(
          normalizeEditorMentionLeadingSeparator(
            textNode.data.slice(lastIndex),
            previousNodeWasMention
          )
        )
      );
    }

    textNode.replaceWith(fragment);
  }

  restoreEditorSelectionFromMarker(editor, caretMarker);
}

type EditorSelectionSnapshot =
  | {
      type: "range";
      startPath: number[];
      startOffset: number;
      endPath: number[];
      endOffset: number;
    }
  | {
      type: "input";
      path: number[];
      selectionStart: number;
      selectionEnd: number;
    };

type EditorHistorySnapshot = {
  value: string;
  selection: EditorSelectionSnapshot | null;
};

type EditorMentionTarget = MentionAutocompleteState & {
  textNode: Text | null;
  endOffset: number;
};

function exec(command: string, value?: string) {
  document.execCommand(command, false, value);
}

function isEnterKey(event: Pick<KeyboardEvent, "key" | "code">): boolean {
  return event.key === "Enter" || event.code === "NumpadEnter";
}

function isSpaceKey(event: Pick<KeyboardEvent, "key">): boolean {
  return event.key === " ";
}

function isBackspaceKey(event: Pick<KeyboardEvent, "key" | "code">): boolean {
  return event.key === "Backspace";
}

function isArrowLeftKey(event: Pick<KeyboardEvent, "key" | "code">): boolean {
  return event.key === "ArrowLeft";
}

function isArrowRightKey(event: Pick<KeyboardEvent, "key" | "code">): boolean {
  return event.key === "ArrowRight";
}

function isArrowDownKey(event: Pick<KeyboardEvent, "key" | "code">): boolean {
  return event.key === "ArrowDown";
}

function isArrowUpKey(event: Pick<KeyboardEvent, "key" | "code">): boolean {
  return event.key === "ArrowUp";
}

function isEndKey(event: Pick<KeyboardEvent, "key" | "code">): boolean {
  return event.key === "End";
}

function isMentionAutocompleteNavigationKey(
  event: Pick<KeyboardEvent, "key">
): boolean {
  return (
    event.key === "ArrowDown" ||
    event.key === "ArrowUp" ||
    event.key === "Enter" ||
    event.key === "Escape"
  );
}

function isUndoShortcut(
  event: Pick<
    KeyboardEvent,
    "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey"
  >
): boolean {
  return (
    !event.altKey &&
    !event.shiftKey &&
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase() === "z"
  );
}

function isRedoShortcut(
  event: Pick<
    KeyboardEvent,
    "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey"
  >
): boolean {
  if (event.altKey || !(event.ctrlKey || event.metaKey)) {
    return false;
  }

  const normalizedKey = event.key.toLowerCase();
  return (
    (event.shiftKey && normalizedKey === "z") ||
    (!event.metaKey && !event.shiftKey && normalizedKey === "y")
  );
}

function supportsClipboardApi(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.clipboard?.writeText === "function"
  );
}

function preventToolbarMouseDown(event: MouseEvent<HTMLButtonElement>) {
  event.preventDefault();
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function normalizeBlockText(value: string): string {
  return value
    .replace(/\u00a0/g, " ")
    .replace(/\u200b/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function setMonospaceFont(element: HTMLElement) {
  element.style.fontFamily = MONOSPACE_FONT_FAMILY;
}

function setEditorCopyButtonState(
  button: HTMLButtonElement,
  state: "default" | "copied" | "retry" | "unavailable"
) {
  const icon = state === "copied" ? CHECK_ICON_SVG : COPY_ICON_SVG;
  const labelMap = {
    default: "Copy",
    copied: "Copied",
    retry: "Retry",
    unavailable: "Unavailable",
  } as const;

  button.innerHTML = icon;
  button.setAttribute("title", labelMap[state]);
}

function buildEditorIconButton(
  documentRef: Document,
  action: string,
  ariaLabel: string,
  iconSvg: string
) {
  const button = documentRef.createElement("button");
  button.type = "button";
  button.className = EDITOR_ICON_BUTTON_CLASS;
  button.dataset.editorAction = action;
  button.setAttribute("aria-label", ariaLabel);
  button.setAttribute("title", ariaLabel);
  button.setAttribute("contenteditable", "false");
  button.innerHTML = iconSvg;
  return button;
}

function setEditorTokenVisibility(
  toggleButton: HTMLButtonElement,
  valueElement: HTMLElement,
  revealed: boolean
) {
  valueElement.dataset.editorTokenVisible = revealed ? "true" : "false";
  valueElement.setAttribute(
    "aria-label",
    revealed ? "Visible token value" : "Hidden token value"
  );

  if (valueElement instanceof HTMLInputElement) {
    valueElement.type = revealed ? "text" : "password";
  } else {
    valueElement.style.setProperty(
      "-webkit-text-security",
      revealed ? "none" : "disc"
    );
  }

  toggleButton.setAttribute(
    "aria-label",
    revealed ? "Hide token value" : "Reveal token value"
  );
  toggleButton.setAttribute(
    "title",
    revealed ? "Hide token value" : "Reveal token value"
  );
  toggleButton.innerHTML = revealed ? EYE_OFF_ICON_SVG : EYE_ICON_SVG;
}

function extractNodeText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? "";
  }

  if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
    return Array.from(node.childNodes)
      .map((childNode) => extractNodeText(childNode))
      .join("");
  }

  if (!(node instanceof HTMLElement)) {
    return "";
  }

  if (node.matches(EDITOR_BLOCK_AFTER_ANCHOR_SELECTOR)) {
    return "";
  }

  if (
    node.matches(EDITOR_ACTIONS_SELECTOR) ||
    node.matches(EDITOR_ACTION_BUTTON_SELECTOR)
  ) {
    return "";
  }

  if (node.tagName === "BR") {
    return "\n";
  }

  if (node.dataset.richBlock === RICH_TEXT_TOKEN_BLOCK) {
    const inputValue =
      node.querySelector<HTMLInputElement>(
        'input[data-editor-token-input="true"]'
      )?.value ??
      node
        .querySelector<HTMLInputElement>(
          'input[data-editor-token-input="true"]'
        )
        ?.getAttribute("value");

    return inputValue ?? node.querySelector("code")?.textContent ?? "";
  }

  if (
    node.dataset.richBlock === RICH_TEXT_CODE_BLOCK ||
    node.tagName === "PRE"
  ) {
    return node.textContent ?? "";
  }

  const text = Array.from(node.childNodes)
    .map((childNode) => extractNodeText(childNode))
    .join("");

  return BLOCK_BREAK_TAGS.has(node.tagName) ? `${text}\n` : text;
}

function getSelectionRange(editor: HTMLDivElement | null): Range | null {
  if (!editor) {
    return null;
  }

  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) {
    return null;
  }

  const range = selection.getRangeAt(0);
  if (!editor.contains(range.commonAncestorContainer)) {
    return null;
  }

  return range;
}

function getCollapsedRangeViewportPosition(
  range: Range
): { top: number; left: number } | null {
  const firstRect = range.getClientRects()[0] ?? range.getBoundingClientRect();
  if (firstRect.width > 0 || firstRect.height > 0) {
    return {
      top: firstRect.bottom,
      left: firstRect.left,
    };
  }

  const marker = document.createElement("span");
  marker.textContent = "\u200b";
  const markerRange = range.cloneRange();
  markerRange.insertNode(marker);
  const markerRect = marker.getBoundingClientRect();
  const parent = marker.parentNode;
  marker.remove();
  parent?.normalize();

  if (markerRect.width === 0 && markerRect.height === 0) {
    return null;
  }

  return {
    top: markerRect.bottom,
    left: markerRect.left,
  };
}

function getActiveEditorMention(
  editor: HTMLDivElement
): EditorMentionTarget | null {
  const range = getSelectionRange(editor);
  if (
    !range ||
    !range.collapsed ||
    range.startContainer.nodeType !== Node.TEXT_NODE
  ) {
    return null;
  }

  const textNode = range.startContainer as Text;
  const trigger = getActiveMentionTrigger(textNode.data, range.startOffset);
  if (!trigger) {
    return null;
  }

  const position = getCollapsedRangeViewportPosition(range);
  if (!position) {
    return null;
  }

  return {
    isActive: true,
    query: trigger.query,
    startIndex: trigger.startIndex,
    position,
    textNode,
    endOffset: range.startOffset,
  };
}

function createInactiveEditorMentionState(): EditorMentionTarget {
  return {
    isActive: false,
    query: "",
    startIndex: -1,
    position: null,
    textNode: null,
    endOffset: -1,
  };
}

function getRangeText(range: Range): string {
  return normalizeBlockText(extractNodeText(range.cloneContents()));
}

function moveCaretAfter(node: Node | null) {
  if (!node) {
    return;
  }

  const selection = window.getSelection();
  if (!selection) {
    return;
  }

  const range = document.createRange();
  range.setStartAfter(node);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

function moveCaretBefore(node: Node | null) {
  if (!node) {
    return;
  }

  const selection = window.getSelection();
  if (!selection) {
    return;
  }

  const range = document.createRange();
  range.setStartBefore(node);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

function isEditorMentionElement(node: Node | null): node is HTMLElement {
  return node instanceof HTMLElement && node.matches(EDITOR_MENTION_SELECTOR);
}

function isWhitespaceTextNode(node: Node | null): node is Text {
  return (
    node?.nodeType === Node.TEXT_NODE && /^\s*$/.test(node.textContent ?? "")
  );
}

function getPreviousNonEmptySibling(node: Node | null): Node | null {
  let sibling = node?.previousSibling ?? null;
  while (
    isWhitespaceTextNode(sibling) &&
    (sibling.textContent ?? "").length === 0
  ) {
    sibling = sibling.previousSibling;
  }
  return sibling;
}

function getNextNonEmptySibling(node: Node | null): Node | null {
  let sibling = node?.nextSibling ?? null;
  while (
    isWhitespaceTextNode(sibling) &&
    (sibling.textContent ?? "").length === 0
  ) {
    sibling = sibling.nextSibling;
  }
  return sibling;
}

function getMentionBeforeCaret(range: Range): {
  mentionElement: HTMLElement;
  trailingTextNode: Text | null;
  trailingTextOffset: number;
} | null {
  if (!range.collapsed) {
    return null;
  }

  const startContainer = range.startContainer;

  if (startContainer.nodeType === Node.TEXT_NODE) {
    const textNode = startContainer as Text;
    const textBeforeCaret = textNode.data.slice(0, range.startOffset);
    if (/\S/.test(textBeforeCaret)) {
      return null;
    }

    const previousSibling = getPreviousNonEmptySibling(textNode);
    if (isEditorMentionElement(previousSibling)) {
      return {
        mentionElement: previousSibling,
        trailingTextNode: textNode,
        trailingTextOffset: range.startOffset,
      };
    }
  }

  if (startContainer instanceof Element) {
    let candidate =
      range.startOffset > 0
        ? (startContainer.childNodes[range.startOffset - 1] ?? null)
        : null;

    while (isWhitespaceTextNode(candidate)) {
      const previousSibling = candidate.previousSibling;
      if (!previousSibling) {
        break;
      }
      candidate = previousSibling;
    }

    if (isEditorMentionElement(candidate)) {
      return {
        mentionElement: candidate,
        trailingTextNode: null,
        trailingTextOffset: 0,
      };
    }
  }

  return null;
}

function getMentionAfterCaret(range: Range): HTMLElement | null {
  if (!range.collapsed) {
    return null;
  }

  const startContainer = range.startContainer;

  if (startContainer.nodeType === Node.TEXT_NODE) {
    const textNode = startContainer as Text;
    const textAfterCaret = textNode.data.slice(range.startOffset);
    if (/\S/.test(textAfterCaret)) {
      return null;
    }

    const nextSibling = getNextNonEmptySibling(textNode);
    return isEditorMentionElement(nextSibling) ? nextSibling : null;
  }

  if (startContainer instanceof Element) {
    let candidate = startContainer.childNodes[range.startOffset] ?? null;

    while (isWhitespaceTextNode(candidate)) {
      const nextSibling = candidate.nextSibling;
      if (!nextSibling) {
        break;
      }
      candidate = nextSibling;
    }

    return isEditorMentionElement(candidate) ? candidate : null;
  }

  return null;
}

function ensureMentionTrailingSpace(mentionElement: HTMLElement): Text {
  const nextSibling = mentionElement.nextSibling;
  if (nextSibling?.nodeType === Node.TEXT_NODE) {
    const textNode = nextSibling as Text;
    if (textNode.data.startsWith(EDITOR_MENTION_SEPARATOR)) {
      return textNode;
    }
    if (textNode.data.startsWith(" ")) {
      textNode.replaceData(0, 1, EDITOR_MENTION_SEPARATOR);
    } else {
      textNode.insertData(0, EDITOR_MENTION_SEPARATOR);
    }
    return textNode;
  }

  const textNode = mentionElement.ownerDocument.createTextNode(
    EDITOR_MENTION_SEPARATOR
  );
  mentionElement.after(textNode);
  return textNode;
}

function moveCaretAfterMention(mentionElement: HTMLElement) {
  const trailingTextNode = ensureMentionTrailingSpace(mentionElement);
  selectTextPosition(trailingTextNode, 1);
}

function selectTextPosition(textNode: Text, offset: number) {
  const selection = window.getSelection();
  if (!selection) {
    return;
  }

  const range = document.createRange();
  range.setStart(textNode, Math.max(0, Math.min(offset, textNode.data.length)));
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

function moveCaretToStart(node: Node) {
  const selection = window.getSelection();
  if (!selection) {
    return;
  }

  const range = document.createRange();
  range.selectNodeContents(node);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

function moveCaretToEnd(node: Node) {
  const selection = window.getSelection();
  if (!selection) {
    return;
  }

  const range = document.createRange();
  range.selectNodeContents(node);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

function getNodePath(root: Node, target: Node): number[] | null {
  const path: number[] = [];
  let currentNode: Node | null = target;

  while (currentNode && currentNode !== root) {
    const parentNode: Node | null = currentNode.parentNode;
    if (!parentNode) {
      return null;
    }

    let childIndex = -1;
    for (let index = 0; index < parentNode.childNodes.length; index += 1) {
      if (parentNode.childNodes[index] === currentNode) {
        childIndex = index;
        break;
      }
    }

    if (childIndex < 0) {
      return null;
    }

    path.unshift(childIndex);
    currentNode = parentNode;
  }

  return currentNode === root ? path : null;
}

function resolveNodePath(root: Node, path: number[]): Node | null {
  let currentNode: Node | null = root;

  for (const childIndex of path) {
    currentNode = currentNode.childNodes[childIndex] ?? null;
    if (!currentNode) {
      return null;
    }
  }

  return currentNode;
}

function clampOffsetForNode(node: Node, offset: number): number {
  if (node.nodeType === Node.TEXT_NODE) {
    return Math.min(offset, node.textContent?.length ?? 0);
  }

  return Math.min(offset, node.childNodes.length);
}

function captureEditorSelection(
  editor: HTMLDivElement
): EditorSelectionSnapshot | null {
  const activeElement = document.activeElement;
  if (
    activeElement instanceof HTMLInputElement &&
    editor.contains(activeElement)
  ) {
    const path = getNodePath(editor, activeElement);
    if (!path) {
      return null;
    }

    const caretOffset = activeElement.value.length;
    return {
      type: "input",
      path,
      selectionStart: activeElement.selectionStart ?? caretOffset,
      selectionEnd: activeElement.selectionEnd ?? caretOffset,
    };
  }

  const range = getSelectionRange(editor);
  if (!range) {
    return null;
  }

  const startPath = getNodePath(editor, range.startContainer);
  const endPath = getNodePath(editor, range.endContainer);
  if (!startPath || !endPath) {
    return null;
  }

  return {
    type: "range",
    startPath,
    startOffset: range.startOffset,
    endPath,
    endOffset: range.endOffset,
  };
}

function restoreEditorSelection(
  editor: HTMLDivElement,
  selectionSnapshot: EditorSelectionSnapshot | null
) {
  if (selectionSnapshot?.type === "input") {
    const inputNode = resolveNodePath(editor, selectionSnapshot.path);
    if (inputNode instanceof HTMLInputElement) {
      inputNode.focus();
      const selectionStart = Math.min(
        selectionSnapshot.selectionStart,
        inputNode.value.length
      );
      const selectionEnd = Math.min(
        selectionSnapshot.selectionEnd,
        inputNode.value.length
      );
      inputNode.setSelectionRange(selectionStart, selectionEnd);
      return;
    }
  }

  if (selectionSnapshot?.type === "range") {
    const startNode = resolveNodePath(editor, selectionSnapshot.startPath);
    const endNode = resolveNodePath(editor, selectionSnapshot.endPath);
    const selection = window.getSelection();

    if (startNode && endNode && selection) {
      const range = document.createRange();
      range.setStart(
        startNode,
        clampOffsetForNode(startNode, selectionSnapshot.startOffset)
      );
      range.setEnd(
        endNode,
        clampOffsetForNode(endNode, selectionSnapshot.endOffset)
      );

      editor.focus();
      selection.removeAllRanges();
      selection.addRange(range);
      return;
    }
  }

  editor.focus();

  if (
    editor.lastElementChild &&
    isEmptyEditorParagraph(editor.lastElementChild)
  ) {
    moveCaretToStart(editor.lastElementChild);
    return;
  }

  if (editor.lastChild) {
    moveCaretToEnd(editor.lastChild);
    return;
  }

  moveCaretToStart(editor);
}

function createEditorHistorySnapshot(
  editor: HTMLDivElement
): EditorHistorySnapshot {
  return {
    value: serializeEditorRichTextHtml(editor.innerHTML),
    selection: captureEditorSelection(editor),
  };
}

function pushHistorySnapshot(
  stack: EditorHistorySnapshot[],
  snapshot: EditorHistorySnapshot
) {
  const lastSnapshot = stack.at(-1);
  if (lastSnapshot?.value === snapshot.value) {
    return;
  }

  stack.push(snapshot);
  if (stack.length > MAX_EDITOR_HISTORY) {
    stack.shift();
  }
}

function createEmptyParagraph(documentRef: Document): HTMLParagraphElement {
  const paragraph = documentRef.createElement("p");
  paragraph.append(documentRef.createTextNode(EDITOR_CARET_ANCHOR));
  return paragraph;
}

function createEditorBlockAfterAnchor(documentRef: Document): HTMLSpanElement {
  const anchor = documentRef.createElement("span");
  anchor.dataset.editorBlockAnchor = "after";
  anchor.className = EDITOR_BLOCK_AFTER_ANCHOR_CLASS;
  anchor.append(documentRef.createTextNode(EDITOR_CARET_ANCHOR));
  return anchor;
}

function wrapStructuredShellInEditorRow(
  documentRef: Document,
  shell: HTMLElement
): HTMLDivElement {
  const row = documentRef.createElement("div");
  row.dataset.editorBlockRow = "true";
  row.className = EDITOR_BLOCK_ROW_CLASS;
  row.append(shell, createEditorBlockAfterAnchor(documentRef));
  return row;
}

function createFragmentFromHtml(html: string) {
  const template = document.createElement("template");
  template.innerHTML = html;

  return {
    fragment: template.content,
    lastNode: template.content.lastChild,
  };
}

function insertHtmlAtRange(range: Range, html: string) {
  const { fragment, lastNode } = createFragmentFromHtml(html);
  range.deleteContents();
  range.insertNode(fragment);
  moveCaretAfter(lastNode);
}

function replaceElementWithHtml(
  element: HTMLElement,
  html: string,
  caretMode: "after" | "inside-end" = "after"
) {
  const { fragment, lastNode } = createFragmentFromHtml(html);
  element.replaceWith(fragment);

  if (!lastNode) {
    return;
  }

  if (caretMode === "inside-end") {
    if (isEmptyEditorParagraph(lastNode as Element | null)) {
      moveCaretToStart(lastNode);
      return;
    }

    moveCaretToEnd(lastNode);
    return;
  }

  moveCaretAfter(lastNode);
}

function replaceElementWithFragment(element: Element, html: string) {
  const { fragment } = createFragmentFromHtml(html);
  element.replaceWith(fragment);
}

function replaceNodeWithHtml(node: ChildNode, html: string) {
  const { fragment, lastNode } = createFragmentFromHtml(html);
  node.replaceWith(fragment);
  moveCaretAfter(lastNode);
}

function insertTextAtRange(range: Range, text: string) {
  range.deleteContents();
  const textNode = document.createTextNode(text);
  range.insertNode(textNode);

  const selection = window.getSelection();
  if (!selection) {
    return;
  }

  const nextRange = document.createRange();
  nextRange.setStart(textNode, text.length);
  nextRange.collapse(true);
  selection.removeAllRanges();
  selection.addRange(nextRange);
}

function ensureParagraphHasCaretTarget(paragraph: HTMLParagraphElement) {
  if (paragraph.childNodes.length === 0) {
    paragraph.append(
      paragraph.ownerDocument.createTextNode(EDITOR_CARET_ANCHOR)
    );
  }
}

function moveSiblingsBeforeMarker(marker: HTMLElement, target: HTMLElement) {
  const parent = marker.parentNode;
  if (!parent) {
    return;
  }

  const nodesToMove: ChildNode[] = [];
  let node = parent.firstChild;
  while (node && node !== marker) {
    nodesToMove.push(node as ChildNode);
    node = node.nextSibling;
  }

  target.append(...nodesToMove);
}

function moveSiblingsAfterMarker(marker: HTMLElement, target: HTMLElement) {
  let node = marker.nextSibling;
  while (node) {
    const nextNode = node.nextSibling;
    target.append(node);
    node = nextNode;
  }
}

function insertParagraphBreakAtRange(
  editor: HTMLDivElement,
  range: Range
): boolean {
  if (!range.collapsed) {
    return false;
  }

  const documentRef = editor.ownerDocument;
  const marker = documentRef.createElement("span");
  marker.dataset.editorCaretMarker = "true";
  marker.textContent = EDITOR_CARET_ANCHOR;
  range.insertNode(marker);

  const currentParagraph = marker.closest("p") as HTMLParagraphElement | null;
  if (currentParagraph && editor.contains(currentParagraph)) {
    const nextParagraph = documentRef.createElement("p");
    moveSiblingsAfterMarker(marker, nextParagraph);
    marker.remove();
    ensureParagraphHasCaretTarget(nextParagraph);
    currentParagraph.after(nextParagraph);
    moveCaretToStart(nextParagraph);
    return true;
  }

  if (marker.parentNode !== editor) {
    marker.remove();
    return false;
  }

  const previousParagraph = documentRef.createElement("p");
  const nextParagraph = documentRef.createElement("p");
  moveSiblingsBeforeMarker(marker, previousParagraph);
  marker.remove();
  while (editor.firstChild) {
    nextParagraph.append(editor.firstChild);
  }
  ensureParagraphHasCaretTarget(previousParagraph);
  ensureParagraphHasCaretTarget(nextParagraph);
  editor.replaceChildren(previousParagraph, nextParagraph);
  moveCaretToStart(nextParagraph);
  return true;
}

const LIST_CONVERSION_EXCLUDED_ANCESTOR_SELECTOR =
  "ul, ol, li, blockquote, pre, code, [data-rich-block]";

/**
 * Detects a `* ` / `- ` shortcut typed at the very start of a plain paragraph.
 * The caret must sit directly after the marker character, the marker must be
 * the first visible text of the paragraph, and the paragraph must not already
 * live inside a list/quote/code structure (those keep native list editing).
 * Returns the paragraph to convert together with the raw marker text that
 * precedes the caret (including any zero-width caret anchors), or null when
 * the key should fall through to normal text insertion.
 */
function findListShortcutConversionTarget(
  editor: HTMLDivElement,
  range: Range
): { lineElement: HTMLElement; prefixText: string } | null {
  if (!range.collapsed) {
    return null;
  }

  const caretContainer = range.startContainer;
  const baseElement =
    caretContainer instanceof Element
      ? caretContainer
      : caretContainer.parentElement;
  if (!baseElement || !editor.contains(baseElement)) {
    return null;
  }

  // The caret can sit in a text node or directly on a block element (the
  // editor restores carets between text nodes after its input handling), so
  // resolve the editable line from the base element rather than the container.
  let lineElement: HTMLElement | null = null;
  const paragraph = findCurrentParagraph(editor, range);
  if (paragraph) {
    if (paragraph.closest(LIST_CONVERSION_EXCLUDED_ANCESTOR_SELECTOR)) {
      return null;
    }
    lineElement = paragraph;
  } else if (
    editor.childNodes.length === 1 &&
    editor.firstChild instanceof Text &&
    (caretContainer === editor || caretContainer === editor.firstChild)
  ) {
    // Typing into an empty editor creates one bare text node whose caret can
    // be anchored either inside the text node or on the editor element itself
    // (the mention/formatting pass restores carets between text nodes).
    lineElement = editor;
  } else if (
    baseElement !== editor &&
    baseElement.parentElement === editor &&
    (baseElement instanceof HTMLParagraphElement ||
      baseElement instanceof HTMLDivElement) &&
    !baseElement.closest(LIST_CONVERSION_EXCLUDED_ANCESTOR_SELECTOR)
  ) {
    lineElement = baseElement;
  }

  if (!lineElement) {
    return null;
  }

  const prefixRange = editor.ownerDocument.createRange();
  prefixRange.selectNodeContents(lineElement);
  prefixRange.setEnd(range.startContainer, range.startOffset);
  const prefixText = prefixRange.toString();

  const markerCandidate = stripMentionFormatCharacters(prefixText).replaceAll(
    EDITOR_MENTION_SEPARATOR,
    " "
  );
  if (markerCandidate !== "*" && markerCandidate !== "-") {
    return null;
  }

  return { lineElement, prefixText };
}

/**
 * Converts the whole paragraph line into a `<ul><li>` item, preserving all
 * inline formatting and mentions of the original line. The leading marker
 * characters (and any zero-width anchors merged into them) are removed; the
 * caret ends up at the start of the item content so typing continues inside
 * the bullet.
 */
function convertLineToBulletListItem(
  editor: HTMLDivElement,
  range: Range,
  lineElement: HTMLElement,
  prefixText: string
) {
  const documentRef = editor.ownerDocument;
  const caretMarker = documentRef.createElement("span");
  caretMarker.dataset.editorCaretMarker = "true";
  caretMarker.textContent = EDITOR_CARET_ANCHOR;
  range.insertNode(caretMarker);

  let remainingPrefixCharacters = prefixText.length;
  const prefixWalker = documentRef.createTreeWalker(
    lineElement,
    NodeFilter.SHOW_TEXT
  );
  while (remainingPrefixCharacters > 0) {
    const textNode = prefixWalker.nextNode()
      ? (prefixWalker.currentNode as Text)
      : null;
    if (!textNode) {
      break;
    }
    const deleteCount = Math.min(
      remainingPrefixCharacters,
      textNode.data.length
    );
    textNode.deleteData(0, deleteCount);
    remainingPrefixCharacters -= deleteCount;
  }

  const listItem = documentRef.createElement("li");
  while (lineElement.firstChild) {
    listItem.append(lineElement.firstChild);
  }

  const listElement = documentRef.createElement("ul");
  listElement.append(listItem);

  if (lineElement === editor) {
    editor.replaceChildren(listElement);
  } else {
    lineElement.replaceWith(listElement);
  }

  restoreEditorSelectionFromMarker(editor, caretMarker);
}

function createParagraphHtmlFromText(value: string): string {
  const normalizedValue = value.replace(/\r\n/g, "\n").trim();

  if (!normalizedValue) {
    return "<p><br /></p>";
  }

  return normalizedValue
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map(
      (paragraph) =>
        `<p>${paragraph.split("\n").map(escapeHtml).join("<br />")}</p>`
    )
    .join("");
}

function resolveStructuredBlockTarget(element: HTMLElement): HTMLElement {
  return (
    (element.closest(EDITOR_BLOCK_ROW_SELECTOR) as HTMLElement | null) ??
    (element.closest(EDITOR_RICH_SHELL_SELECTOR) as HTMLElement | null) ??
    element
  );
}

function findStructuredBlockAfterAnchor(
  target: HTMLElement
): HTMLSpanElement | null {
  return target.querySelector(
    EDITOR_BLOCK_AFTER_ANCHOR_SELECTOR
  ) as HTMLSpanElement | null;
}

function findContainingStructuredBlock(
  editor: HTMLDivElement,
  range: Range,
  blockType?: string
): HTMLElement | null {
  const resolveContainer = (node: Node) =>
    (node instanceof HTMLElement ? node : node.parentElement)?.closest(
      blockType ? `[data-rich-block="${blockType}"]` : "[data-rich-block]"
    ) as HTMLElement | null;

  const startBlock = resolveContainer(range.startContainer);
  const endBlock = resolveContainer(range.endContainer);

  if (
    startBlock &&
    endBlock &&
    startBlock === endBlock &&
    editor.contains(startBlock)
  ) {
    return startBlock;
  }

  return null;
}

function findActiveStructuredBlock(
  editor: HTMLDivElement,
  blockType?: string
): HTMLElement | null {
  const activeElement = document.activeElement;
  if (
    !(activeElement instanceof HTMLElement) ||
    !editor.contains(activeElement)
  ) {
    return null;
  }

  return activeElement.closest(
    blockType ? `[data-rich-block="${blockType}"]` : "[data-rich-block]"
  ) as HTMLElement | null;
}

function findTransformTarget(
  editor: HTMLDivElement,
  range: Range
): HTMLElement {
  const baseElement =
    range.startContainer instanceof HTMLElement
      ? range.startContainer
      : range.startContainer.parentElement;

  const target = baseElement?.closest(
    STRUCTURED_BLOCK_SELECTOR
  ) as HTMLElement | null;
  if (target && target !== editor && editor.contains(target)) {
    return resolveStructuredBlockTarget(target);
  }

  return editor;
}

function findDirectEditorTextNode(
  editor: HTMLDivElement,
  range: Range
): Text | null {
  if (
    range.startContainer.nodeType === Node.TEXT_NODE &&
    range.startContainer.parentNode === editor
  ) {
    return range.startContainer as Text;
  }

  if (range.startContainer !== editor) {
    return null;
  }

  const previousNode = editor.childNodes[range.startOffset - 1] ?? null;
  if (previousNode?.nodeType === Node.TEXT_NODE) {
    return previousNode as Text;
  }

  const nextNode = editor.childNodes[range.startOffset] ?? null;
  if (nextNode?.nodeType === Node.TEXT_NODE) {
    return nextNode as Text;
  }

  return null;
}

function isEmptyEditorParagraph(
  element: Element | null
): element is HTMLParagraphElement {
  return (
    element instanceof HTMLParagraphElement &&
    normalizeBlockText(extractNodeText(element)) === ""
  );
}

function ensureParagraphAfter(target: HTMLElement) {
  const nextElement = target.nextElementSibling;
  if (isEmptyEditorParagraph(nextElement)) {
    return nextElement;
  }

  const paragraph = createEmptyParagraph(target.ownerDocument);
  target.after(paragraph);
  return paragraph;
}

function moveCaretBelowBlock(
  target: HTMLElement,
  editor?: HTMLDivElement | null
) {
  const paragraph = ensureParagraphAfter(target);

  editor?.focus();
  moveCaretToStart(paragraph);
}

function ensureParagraphBefore(target: HTMLElement) {
  const previousElement = target.previousElementSibling;
  if (isEmptyEditorParagraph(previousElement)) {
    return {
      paragraph: previousElement,
      created: false,
    };
  }

  const paragraph = createEmptyParagraph(target.ownerDocument);
  target.before(paragraph);
  return {
    paragraph,
    created: true,
  };
}

function moveCaretAboveBlock(
  target: HTMLElement,
  editor?: HTMLDivElement | null
) {
  const { paragraph, created } = ensureParagraphBefore(target);

  editor?.focus();
  moveCaretToStart(paragraph);

  return created;
}

function moveCaretToParagraphAboveStructuredBlock(
  target: HTMLElement,
  editor?: HTMLDivElement | null
) {
  const paragraph = findAdjacentEditorParagraph(target, "previous");
  if (!paragraph) {
    return false;
  }

  editor?.focus();
  moveCaretToStart(paragraph);
  return true;
}

function moveCaretToAfterStructuredBlock(
  target: HTMLElement,
  editor?: HTMLDivElement | null
) {
  const afterAnchor = findStructuredBlockAfterAnchor(
    resolveStructuredBlockTarget(target)
  );
  if (!afterAnchor) {
    return;
  }

  editor?.focus();
  moveCaretToEnd(afterAnchor);
}

function findAdjacentEditorParagraph(
  target: Element,
  direction: "previous" | "next"
): HTMLParagraphElement | null {
  let sibling =
    direction === "previous"
      ? target.previousElementSibling
      : target.nextElementSibling;

  while (sibling) {
    if (sibling instanceof HTMLParagraphElement) {
      return sibling;
    }

    sibling =
      direction === "previous"
        ? sibling.previousElementSibling
        : sibling.nextElementSibling;
  }

  return null;
}

function removeStructuredBlock(target: HTMLElement, editor: HTMLDivElement) {
  const nextParagraph = findAdjacentEditorParagraph(target, "next");
  const previousParagraph = findAdjacentEditorParagraph(target, "previous");

  target.remove();

  const remainingElements = Array.from(editor.children);
  if (
    remainingElements.length === 0 ||
    remainingElements.every((child) => isEmptyEditorParagraph(child))
  ) {
    editor.innerHTML = "";
    editor.focus();
    moveCaretToStart(editor);
    return;
  }

  const fallbackParagraph =
    nextParagraph ??
    previousParagraph ??
    createEmptyParagraph(editor.ownerDocument);

  if (!fallbackParagraph.isConnected) {
    editor.append(fallbackParagraph);
  }

  editor.focus();

  if (nextParagraph) {
    moveCaretToStart(nextParagraph);
    return;
  }

  if (previousParagraph) {
    moveCaretToEnd(previousParagraph);
    return;
  }

  moveCaretToStart(fallbackParagraph);
}

function findCurrentParagraph(
  editor: HTMLDivElement,
  range: Range
): HTMLParagraphElement | null {
  const baseElement =
    range.startContainer instanceof HTMLElement
      ? range.startContainer
      : range.startContainer.parentElement;

  const paragraph = baseElement?.closest("p") as HTMLParagraphElement | null;
  if (!paragraph || !editor.contains(paragraph)) {
    return null;
  }

  return paragraph;
}

function findRootSelectionParagraph(
  editor: HTMLDivElement,
  range: Range
): HTMLParagraphElement | null {
  if (!range.collapsed || range.startContainer !== editor) {
    return null;
  }

  const previousNode = editor.childNodes[range.startOffset - 1] ?? null;
  if (isEmptyEditorParagraph(previousNode as Element | null)) {
    return previousNode as HTMLParagraphElement;
  }

  const nextNode = editor.childNodes[range.startOffset] ?? null;
  if (isEmptyEditorParagraph(nextNode as Element | null)) {
    return nextNode as HTMLParagraphElement;
  }

  return null;
}

function findAfterBlockAnchor(
  editor: HTMLDivElement,
  range: Range
): HTMLSpanElement | null {
  if (!range.collapsed) {
    return null;
  }

  const baseElement =
    range.startContainer instanceof HTMLElement
      ? range.startContainer
      : range.startContainer.parentElement;

  const afterAnchor = baseElement?.closest(
    EDITOR_BLOCK_AFTER_ANCHOR_SELECTOR
  ) as HTMLSpanElement | null;

  if (afterAnchor && editor.contains(afterAnchor)) {
    return afterAnchor;
  }

  return null;
}

function moveCaretToEndOfStructuredBlock(target: HTMLElement) {
  const tokenInput = target.querySelector<HTMLInputElement>(
    'input[data-editor-token-input="true"]'
  );

  if (tokenInput) {
    tokenInput.focus();
    const caretOffset = tokenInput.value.length;
    tokenInput.setSelectionRange(caretOffset, caretOffset);
    return;
  }

  const codeElement =
    target.querySelector(
      `pre[data-rich-block="${RICH_TEXT_CODE_BLOCK}"] code, div[data-rich-block="${RICH_TEXT_TOKEN_BLOCK}"] code`
    ) ?? target.querySelector("code");

  if (codeElement) {
    moveCaretToEnd(codeElement);
    return;
  }

  moveCaretToEnd(target);
}

function moveCaretToStartOfStructuredBlock(target: HTMLElement) {
  const tokenInput = target.querySelector<HTMLInputElement>(
    'input[data-editor-token-input="true"]'
  );

  if (tokenInput) {
    tokenInput.focus();
    tokenInput.setSelectionRange(0, 0);
    return;
  }

  const codeElement =
    target.querySelector(
      `pre[data-rich-block="${RICH_TEXT_CODE_BLOCK}"] code, div[data-rich-block="${RICH_TEXT_TOKEN_BLOCK}"] code`
    ) ?? target.querySelector("code");

  if (codeElement) {
    moveCaretToStart(codeElement);
    return;
  }

  moveCaretToStart(target);
}

function getElementTextContentWithBreaks(element: HTMLElement): string {
  return Array.from(element.childNodes)
    .map((childNode) => extractNodeText(childNode))
    .join("")
    .replace(/\u00a0/g, " ");
}

function getTextOffsetWithinElement(
  element: HTMLElement,
  range: Range
): number {
  const measurementRange = document.createRange();
  measurementRange.selectNodeContents(element);
  measurementRange.setEnd(range.startContainer, range.startOffset);

  return extractNodeText(measurementRange.cloneContents()).replace(
    /\u00a0/g,
    " "
  ).length;
}

function isRangeAtEndOfElement(element: HTMLElement, range: Range): boolean {
  if (!range.collapsed || !element.contains(range.startContainer)) {
    return false;
  }

  const contentLength = extractNodeText(element).replace(/\u00a0/g, " ").length;
  return getTextOffsetWithinElement(element, range) === contentLength;
}

function isRangeAtStartOfElement(element: HTMLElement, range: Range): boolean {
  if (!range.collapsed || !element.contains(range.startContainer)) {
    return false;
  }

  return getTextOffsetWithinElement(element, range) === 0;
}

function isRangeOnLastLineOfElement(
  element: HTMLElement,
  range: Range
): boolean {
  if (!range.collapsed || !element.contains(range.startContainer)) {
    return false;
  }

  const lineSplit = splitTextAroundCurrentLine(
    getElementTextContentWithBreaks(element),
    getTextOffsetWithinElement(element, range)
  );

  return lineSplit.after.length === 0;
}

function splitTextAroundCurrentLine(text: string, offset: number) {
  const normalizedText = text.replace(/\r\n/g, "\n");
  const lines = normalizedText.split("\n");
  let consumed = 0;
  let lineIndex = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const lineLength = lines[index]?.length ?? 0;
    if (offset <= consumed + lineLength) {
      lineIndex = index;
      break;
    }

    consumed += lineLength + 1;
    lineIndex = index;
  }

  return {
    before: lines.slice(0, lineIndex).join("\n"),
    current: lines[lineIndex] ?? "",
    after: lines.slice(lineIndex + 1).join("\n"),
  };
}

function trimTrailingEmptyParagraphHtml(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;

  if (isEmptyEditorParagraph(template.content.lastElementChild)) {
    template.content.lastElementChild?.remove();
  }

  return template.innerHTML;
}

export function buildEditorRichTextHtml(input: string): string {
  if (!input || typeof document === "undefined") {
    return input;
  }

  if (input.includes(`<${EDITOR_RICH_SHELL_TAG}`)) {
    return input;
  }

  const hasCodeBlocks = input.includes(
    `<pre data-rich-block="${RICH_TEXT_CODE_BLOCK}"`
  );
  const hasTokenBlocks = input.includes(
    `data-rich-block="${RICH_TEXT_TOKEN_BLOCK}"`
  );

  const hasPlainUrls = /https?:\/\//i.test(input);

  if (!hasCodeBlocks && !hasTokenBlocks && !hasPlainUrls) {
    return input;
  }

  const template = document.createElement("template");
  template.innerHTML = input;
  template.content.querySelectorAll<HTMLAnchorElement>("a[href]").forEach(configureRichTextLink);
  linkifyPlainTextUrls(template.content);

  template.content
    .querySelectorAll<HTMLElement>(
      `pre[data-rich-block="${RICH_TEXT_CODE_BLOCK}"]`
    )
    .forEach((preElement) => {
      const shell = document.createElement(EDITOR_RICH_SHELL_TAG);
      const row = wrapStructuredShellInEditorRow(document, shell);
      shell.dataset.editorShell = RICH_TEXT_CODE_BLOCK;
      shell.className = EDITOR_BLOCK_SHELL_CLASS;

      const actions = document.createElement("div");
      actions.className = `absolute right-2 top-2 z-10 ${EDITOR_ACTIONS_CLASS}`;
      actions.dataset.editorActions = "true";
      actions.setAttribute("contenteditable", "false");

      const copyButton = buildEditorIconButton(
        document,
        "copy-code",
        "Copy code block",
        COPY_ICON_SVG
      );
      actions.append(copyButton);

      preElement.className = EDITOR_CODE_PRE_CLASS;
      setMonospaceFont(preElement);

      const codeElement = preElement.querySelector("code");
      if (codeElement) {
        setMonospaceFont(codeElement);
      }

      preElement.replaceWith(row);
      shell.append(actions, preElement);
    });

  template.content
    .querySelectorAll<HTMLElement>(
      `div[data-rich-block="${RICH_TEXT_TOKEN_BLOCK}"]`
    )
    .forEach((tokenElement) => {
      tokenElement.querySelector("p, h1, h2, strong")?.remove();

      const shell = document.createElement(EDITOR_RICH_SHELL_TAG);
      const row = wrapStructuredShellInEditorRow(document, shell);
      shell.dataset.editorShell = RICH_TEXT_TOKEN_BLOCK;
      shell.className = EDITOR_TOKEN_SHELL_CLASS;
      shell.setAttribute("contenteditable", "false");

      tokenElement.className = "block min-w-0 max-w-full overflow-hidden";
      tokenElement.setAttribute("contenteditable", "false");

      const tokenValue =
        tokenElement
          .querySelector("code")
          ?.textContent?.replace(/\u00a0/g, " ")
          .trim() ?? "";
      const inputElement = document.createElement("input");
      inputElement.type = "password";
      inputElement.className = EDITOR_TOKEN_INPUT_CLASS;
      inputElement.dataset.editorTokenInput = "true";
      inputElement.value = tokenValue;
      inputElement.setAttribute("value", tokenValue);
      inputElement.setAttribute("autocomplete", "off");
      inputElement.setAttribute("autocapitalize", "off");
      inputElement.setAttribute("autocorrect", "off");
      inputElement.setAttribute("spellcheck", "false");
      inputElement.setAttribute("aria-label", "Hidden token value");
      setMonospaceFont(inputElement);

      if (!tokenValue) {
        return;
      }

      tokenElement.replaceChildren(inputElement);

      const actions = document.createElement("div");
      actions.className = EDITOR_ACTIONS_CLASS;
      actions.dataset.editorActions = "true";
      actions.setAttribute("contenteditable", "false");

      const toggleButton = buildEditorIconButton(
        document,
        "toggle-token-visibility",
        "Reveal token value",
        EYE_ICON_SVG
      );
      setEditorTokenVisibility(toggleButton, inputElement, false);

      const copyButton = buildEditorIconButton(
        document,
        "copy-token",
        "Copy token value",
        COPY_ICON_SVG
      );

      actions.append(toggleButton, copyButton);
      tokenElement.replaceWith(row);
      shell.append(tokenElement, actions);
    });

  const trailingElement = template.content
    .lastElementChild as HTMLElement | null;
  if (
    trailingElement?.matches(EDITOR_RICH_SHELL_SELECTOR) ||
    trailingElement?.matches(EDITOR_BLOCK_ROW_SELECTOR)
  ) {
    template.content.append(createEmptyParagraph(document));
  }

  return template.innerHTML;
}

export function serializeEditorRichTextHtml(input: string): string {
  if (!input || typeof document === "undefined") {
    return input;
  }

  const cleanedInput = stripMentionFormatCharacters(input);
  const hasEditorShells = cleanedInput.includes(`<${EDITOR_RICH_SHELL_TAG}`);
  const hasEditorMentions = cleanedInput.includes("data-editor-mention");
  const template = document.createElement("template");
  template.innerHTML = cleanedInput;
  linkifyPlainTextUrls(template.content);
  template.content.querySelectorAll<HTMLAnchorElement>("a[href]").forEach(configureRichTextLink);

  if (!hasEditorShells && !hasEditorMentions) {
    return template.innerHTML;
  }
  unwrapEditorMentionElements(template.content);

  if (!hasEditorShells) {
    normalizeEditorOnlyWhitespace(template.content);
    return stripMentionFormatCharacters(template.innerHTML);
  }

  template.content
    .querySelectorAll<HTMLElement>(EDITOR_BLOCK_ROW_SELECTOR)
    .forEach((rowElement) => {
      const shellElement = rowElement.querySelector<HTMLElement>(
        EDITOR_RICH_SHELL_SELECTOR
      );
      if (!shellElement) {
        return;
      }

      if (shellElement.dataset.editorShell === RICH_TEXT_CODE_BLOCK) {
        const codeText =
          shellElement
            .querySelector(
              `pre[data-rich-block="${RICH_TEXT_CODE_BLOCK}"] code`
            )
            ?.textContent?.replace(/\u00a0/g, " ")
            .trim() ?? "";
        const codeHtml = createRichTextCodeBlock(codeText);

        if (!codeHtml) {
          rowElement.remove();
          return;
        }

        replaceElementWithFragment(rowElement, codeHtml);
        return;
      }

      if (shellElement.dataset.editorShell === RICH_TEXT_TOKEN_BLOCK) {
        const tokenText =
          shellElement
            .querySelector<HTMLInputElement>(
              `div[data-rich-block="${RICH_TEXT_TOKEN_BLOCK}"] input[data-editor-token-input="true"]`
            )
            ?.value?.replace(/\u00a0/g, " ")
            .trim() ??
          shellElement
            .querySelector<HTMLInputElement>(
              `div[data-rich-block="${RICH_TEXT_TOKEN_BLOCK}"] input[data-editor-token-input="true"]`
            )
            ?.getAttribute("value")
            ?.replace(/\u00a0/g, " ")
            .trim() ??
          shellElement
            .querySelector(
              `div[data-rich-block="${RICH_TEXT_TOKEN_BLOCK}"] code`
            )
            ?.textContent?.replace(/\u00a0/g, " ")
            .trim() ??
          "";
        const tokenHtml = createRichTextTokenBlock(tokenText);

        if (!tokenHtml) {
          rowElement.remove();
          return;
        }

        replaceElementWithFragment(rowElement, tokenHtml);
      }
    });

  template.content
    .querySelectorAll<HTMLElement>(EDITOR_RICH_SHELL_SELECTOR)
    .forEach((shellElement) => {
      if (shellElement.closest(EDITOR_BLOCK_ROW_SELECTOR)) {
        return;
      }

      if (shellElement.dataset.editorShell === RICH_TEXT_CODE_BLOCK) {
        const codeText =
          shellElement
            .querySelector(
              `pre[data-rich-block="${RICH_TEXT_CODE_BLOCK}"] code`
            )
            ?.textContent?.replace(/\u00a0/g, " ")
            .trim() ?? "";
        const codeHtml = createRichTextCodeBlock(codeText);

        if (!codeHtml) {
          shellElement.remove();
          return;
        }

        replaceElementWithFragment(shellElement, codeHtml);
        return;
      }

      if (shellElement.dataset.editorShell === RICH_TEXT_TOKEN_BLOCK) {
        const tokenText =
          shellElement
            .querySelector<HTMLInputElement>(
              `div[data-rich-block="${RICH_TEXT_TOKEN_BLOCK}"] input[data-editor-token-input="true"]`
            )
            ?.value?.replace(/\u00a0/g, " ")
            .trim() ??
          shellElement
            .querySelector<HTMLInputElement>(
              `div[data-rich-block="${RICH_TEXT_TOKEN_BLOCK}"] input[data-editor-token-input="true"]`
            )
            ?.getAttribute("value")
            ?.replace(/\u00a0/g, " ")
            .trim() ??
          shellElement
            .querySelector(
              `div[data-rich-block="${RICH_TEXT_TOKEN_BLOCK}"] code`
            )
            ?.textContent?.replace(/\u00a0/g, " ")
            .trim() ??
          "";
        const tokenHtml = createRichTextTokenBlock(tokenText);

        if (!tokenHtml) {
          shellElement.remove();
          return;
        }

        replaceElementWithFragment(shellElement, tokenHtml);
      }
    });

  normalizeEditorOnlyWhitespace(template.content);
  return trimTrailingEmptyParagraphHtml(
    stripMentionFormatCharacters(template.innerHTML)
  );
}

function applyStructuredBlock(
  editor: HTMLDivElement | null,
  blockType: string,
  createBlock: (value: string) => string | null
): boolean {
  if (!editor) {
    return false;
  }

  const range = getSelectionRange(editor);
  const activeStructuredBlock = findActiveStructuredBlock(editor);
  const containingStructuredBlock = range
    ? findContainingStructuredBlock(editor, range)
    : activeStructuredBlock;

  if (range) {
    editor.focus();
  }

  if (containingStructuredBlock) {
    const replacementTarget = resolveStructuredBlockTarget(
      containingStructuredBlock
    );
    if (containingStructuredBlock.dataset.richBlock === blockType) {
      const plainTextHtml = createParagraphHtmlFromText(
        extractNodeText(replacementTarget)
      );
      replaceElementWithHtml(replacementTarget, plainTextHtml, "inside-end");
      return true;
    }

    const targetText = normalizeBlockText(extractNodeText(replacementTarget));
    if (!targetText) {
      return false;
    }

    const blockHtml = createBlock(targetText);
    if (!blockHtml) {
      return false;
    }

    replaceElementWithHtml(
      replacementTarget,
      buildEditorRichTextHtml(blockHtml)
    );
    return true;
  }

  if (!range) {
    return false;
  }

  const selectedText = range.collapsed ? "" : getRangeText(range);
  if (selectedText) {
    const blockHtml = createBlock(selectedText);
    if (!blockHtml) {
      return false;
    }

    insertHtmlAtRange(range, buildEditorRichTextHtml(blockHtml));
    return true;
  }

  const directEditorTextNode = findDirectEditorTextNode(editor, range);
  if (directEditorTextNode) {
    const targetText = normalizeBlockText(
      directEditorTextNode.textContent ?? ""
    );
    if (!targetText) {
      return false;
    }

    const blockHtml = createBlock(targetText);
    if (!blockHtml) {
      return false;
    }

    replaceNodeWithHtml(
      directEditorTextNode,
      buildEditorRichTextHtml(blockHtml)
    );
    return true;
  }

  const target = findTransformTarget(editor, range);
  const targetText = normalizeBlockText(extractNodeText(target));
  if (!targetText) {
    return false;
  }

  const targetContentText = getElementTextContentWithBreaks(target);
  if (!targetContentText.trim()) {
    return false;
  }

  if (!targetContentText.includes("\n")) {
    const blockHtml = createBlock(targetText);
    if (!blockHtml) {
      return false;
    }

    const enhancedBlockHtml = buildEditorRichTextHtml(blockHtml);

    if (target === editor) {
      editor.innerHTML = enhancedBlockHtml;

      if (isEmptyEditorParagraph(editor.lastElementChild)) {
        moveCaretToStart(editor.lastElementChild);
      } else if (editor.lastChild) {
        moveCaretToEnd(editor.lastChild);
      }

      return true;
    }

    replaceElementWithHtml(target, enhancedBlockHtml, "inside-end");
    return true;
  }

  const lineSplit = splitTextAroundCurrentLine(
    targetContentText,
    getTextOffsetWithinElement(target, range)
  );
  const currentLineText = lineSplit.current.trim();
  if (!currentLineText) {
    return false;
  }

  const currentLineBlockHtml = createBlock(currentLineText);
  if (!currentLineBlockHtml) {
    return false;
  }

  const beforeHtml = lineSplit.before
    ? createParagraphHtmlFromText(lineSplit.before)
    : "";
  const afterHtml = lineSplit.after
    ? createParagraphHtmlFromText(lineSplit.after)
    : "";
  const enhancedCurrentLineHtml = afterHtml
    ? trimTrailingEmptyParagraphHtml(
        buildEditorRichTextHtml(currentLineBlockHtml)
      )
    : buildEditorRichTextHtml(currentLineBlockHtml);
  const nextHtml = [beforeHtml, enhancedCurrentLineHtml, afterHtml]
    .filter(Boolean)
    .join("");

  if (target === editor) {
    editor.innerHTML = nextHtml;

    if (isEmptyEditorParagraph(editor.lastElementChild)) {
      moveCaretToStart(editor.lastElementChild);
    } else if (editor.lastChild) {
      moveCaretToEnd(editor.lastChild);
    }

    return true;
  }

  replaceElementWithHtml(target, nextHtml, "inside-end");
  return true;
}

export function RichTextEditor({
  id,
  value,
  onChange,
  placeholder,
  className,
  editorClassName,
  editorStyle,
  editorControls,
  editorCornerActions,
  ariaLabel,
  ariaLabelledBy,
  mentionProjectId,
  agentMentionsEnabled = false,
  onMentionSelect,
  onPasteFiles,
  hideToolbar = false,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const resetTimeoutRef = useRef<number | null>(null);
  const latestValueRef = useRef(value);
  const historyRef = useRef<{
    undo: EditorHistorySnapshot[];
    redo: EditorHistorySnapshot[];
  }>({
    undo: [],
    redo: [],
  });
  const pendingInputSnapshotRef = useRef<EditorHistorySnapshot | null>(null);
  const [mentionState, setMentionState] = useState<EditorMentionTarget>(
    createInactiveEditorMentionState
  );

  useEffect(() => {
    if (!editorRef.current) {
      return;
    }

    const hasExternalValueChange = value !== latestValueRef.current;
    const nextHtml = buildEditorRichTextHtml(value);
    let didUpdateEditorHtml = false;
    if (serializeEditorRichTextHtml(editorRef.current.innerHTML) !== value) {
      editorRef.current.innerHTML = nextHtml;
      didUpdateEditorHtml = true;
    }

    if (hasExternalValueChange) {
      latestValueRef.current = value;
      historyRef.current.undo = [];
      historyRef.current.redo = [];
      pendingInputSnapshotRef.current = null;
    }

    if (didUpdateEditorHtml || hasExternalValueChange) {
      highlightMentionsInEditor(editorRef.current, { agentMentionsEnabled });
    }
  }, [value, agentMentionsEnabled]);

  useEffect(
    () => () => {
      if (resetTimeoutRef.current !== null) {
        window.clearTimeout(resetTimeoutRef.current);
      }
    },
    []
  );

  const emitValue = (nextValue: string) => {
    if (nextValue === latestValueRef.current) {
      return;
    }

    latestValueRef.current = nextValue;
    onChange(nextValue);
  };

  const handleEditorPaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const imageFiles = Array.from(event.clipboardData.items)
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null);
    if (imageFiles.length > 0 && onPasteFiles) {
      event.preventDefault();
      onPasteFiles(imageFiles);
      return;
    }

    const pastedText =
      typeof event.clipboardData.getData === "function"
        ? event.clipboardData.getData("text/plain").trim()
        : "";
    if (!/^https?:\/\/[^\s<>]+$/i.test(pastedText)) {
      return;
    }

    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const editor = editorRef.current;
    if (!range || !editor?.contains(range.commonAncestorContainer)) {
      return;
    }

    event.preventDefault();
    range.deleteContents();
    const anchor = document.createElement("a");
    anchor.href = pastedText;
    anchor.textContent = getCompactLinkTitle(pastedText);
    configureRichTextLink(anchor);
    range.insertNode(anchor);
    range.setStartAfter(anchor);
    range.collapse(true);
    selection?.removeAllRanges();
    selection?.addRange(range);
    emitCurrentValue();
  };

  const emitCurrentValue = () => {
    if (!editorRef.current) {
      return;
    }

    emitValue(serializeEditorRichTextHtml(editorRef.current.innerHTML));
  };

  const closeMentionAutocomplete = () => {
    setMentionState(createInactiveEditorMentionState());
  };

  const refreshMentionAutocomplete = () => {
    const editor = editorRef.current;
    if (!mentionProjectId || !editor) {
      closeMentionAutocomplete();
      return;
    }

    setMentionState(
      getActiveEditorMention(editor) ?? createInactiveEditorMentionState()
    );
  };

  const handleMentionSelect = (member: MentionAutocompleteMember) => {
    const editor = editorRef.current;
    const currentMention = editor ? getActiveEditorMention(editor) : null;
    const targetMention = currentMention ?? mentionState;
    if (!editor || !targetMention.textNode || targetMention.startIndex < 0) {
      closeMentionAutocomplete();
      return;
    }

    const beforeSnapshot = createEditorHistorySnapshot(editor);
    const mentionValue = buildMentionAutocompleteValue(member);
    if (!mentionValue) {
      closeMentionAutocomplete();
      return;
    }

    const documentRef = editor.ownerDocument;
    const marker = documentRef.createElement("span");
    marker.dataset.editorCaretMarker = "true";
    marker.textContent = EDITOR_CARET_ANCHOR;

    const replacementRange = document.createRange();
    const replacementEndOffset = /\s/.test(
      targetMention.textNode.data[targetMention.endOffset] ?? ""
    )
      ? targetMention.endOffset + 1
      : targetMention.endOffset;
    replacementRange.setStart(targetMention.textNode, targetMention.startIndex);
    replacementRange.setEnd(targetMention.textNode, replacementEndOffset);
    replacementRange.deleteContents();

    const fragment = documentRef.createDocumentFragment();
    fragment.append(
      documentRef.createTextNode(mentionValue),
      documentRef.createTextNode(EDITOR_MENTION_SEPARATOR),
      marker
    );
    replacementRange.insertNode(fragment);

    highlightMentionsInEditor(editor, { agentMentionsEnabled });
    restoreEditorSelectionFromMarker(editor, marker);

    recordHistoryFromSnapshot(beforeSnapshot);
    emitCurrentValue();
    onMentionSelect?.(member);
    closeMentionAutocomplete();
  };

  const recordHistoryFromSnapshot = (
    beforeSnapshot: EditorHistorySnapshot | null
  ) => {
    const editor = editorRef.current;
    if (!editor || !beforeSnapshot) {
      return false;
    }

    const nextValue = serializeEditorRichTextHtml(editor.innerHTML);
    if (nextValue === beforeSnapshot.value) {
      return false;
    }

    pushHistorySnapshot(historyRef.current.undo, beforeSnapshot);
    historyRef.current.redo = [];
    return true;
  };

  const restoreHistorySnapshot = (direction: "undo" | "redo") => {
    const editor = editorRef.current;
    if (!editor) {
      return false;
    }

    const sourceStack =
      direction === "undo" ? historyRef.current.undo : historyRef.current.redo;
    const targetSnapshot = sourceStack.pop();
    if (!targetSnapshot) {
      return false;
    }

    pushHistorySnapshot(
      direction === "undo" ? historyRef.current.redo : historyRef.current.undo,
      createEditorHistorySnapshot(editor)
    );

    pendingInputSnapshotRef.current = null;
    editor.innerHTML = buildEditorRichTextHtml(targetSnapshot.value);
    restoreEditorSelection(editor, targetSnapshot.selection);
    emitValue(targetSnapshot.value);
    return true;
  };

  const runFormattingCommand = (command: string, commandValue?: string) => {
    const beforeSnapshot = editorRef.current
      ? createEditorHistorySnapshot(editorRef.current)
      : null;

    exec(command, commandValue);
    recordHistoryFromSnapshot(beforeSnapshot);
    emitCurrentValue();
  };

  const handleInsertCodeBlock = () => {
    const beforeSnapshot = editorRef.current
      ? createEditorHistorySnapshot(editorRef.current)
      : null;

    if (
      applyStructuredBlock(
        editorRef.current,
        RICH_TEXT_CODE_BLOCK,
        createRichTextCodeBlock
      )
    ) {
      recordHistoryFromSnapshot(beforeSnapshot);
      emitCurrentValue();
    }
  };

  const handleInsertTokenBlock = () => {
    const beforeSnapshot = editorRef.current
      ? createEditorHistorySnapshot(editorRef.current)
      : null;

    if (
      applyStructuredBlock(
        editorRef.current,
        RICH_TEXT_TOKEN_BLOCK,
        createRichTextTokenBlock
      )
    ) {
      recordHistoryFromSnapshot(beforeSnapshot);
      emitCurrentValue();
    }
  };

  const handleEditorMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;

    if (target?.closest(EDITOR_ACTION_BUTTON_SELECTOR)) {
      event.preventDefault();
    }
  };

  const handleEditorClick = async (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    const actionButton = target?.closest(
      EDITOR_ACTION_BUTTON_SELECTOR
    ) as HTMLButtonElement | null;

    if (!actionButton) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const editorShell = actionButton.closest(
      EDITOR_RICH_SHELL_SELECTOR
    ) as HTMLElement | null;
    if (!editorShell) {
      return;
    }

    if (actionButton.dataset.editorAction === "toggle-token-visibility") {
      const valueElement = editorShell.querySelector(
        'input[data-editor-token-input="true"]'
      ) as HTMLElement | null;

      if (!valueElement) {
        return;
      }

      const revealed = valueElement.dataset.editorTokenVisible === "true";
      setEditorTokenVisibility(actionButton, valueElement, !revealed);
      return;
    }

    const copyTarget =
      actionButton.dataset.editorAction === "copy-code"
        ? (editorShell.querySelector(
            `pre[data-rich-block="${RICH_TEXT_CODE_BLOCK}"] code`
          ) as HTMLElement | null)
        : ((editorShell.querySelector(
            `div[data-rich-block="${RICH_TEXT_TOKEN_BLOCK}"] input[data-editor-token-input="true"]`
          ) as HTMLInputElement | null) ??
          (editorShell.querySelector(
            `div[data-rich-block="${RICH_TEXT_TOKEN_BLOCK}"] code`
          ) as HTMLElement | null));

    const copyText =
      copyTarget instanceof HTMLInputElement
        ? copyTarget.value.replace(/\u00a0/g, " ").trim()
        : (copyTarget?.textContent?.replace(/\u00a0/g, " ").trim() ?? "");
    if (!copyText || !supportsClipboardApi()) {
      setEditorCopyButtonState(actionButton, "unavailable");
      return;
    }

    try {
      await navigator.clipboard.writeText(copyText);
      setEditorCopyButtonState(actionButton, "copied");

      if (resetTimeoutRef.current !== null) {
        window.clearTimeout(resetTimeoutRef.current);
      }

      resetTimeoutRef.current = window.setTimeout(() => {
        setEditorCopyButtonState(actionButton, "default");
      }, 1600);
    } catch {
      setEditorCopyButtonState(actionButton, "retry");
    }
  };

  const handleEditorKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const editor = editorRef.current;
    const target = event.target as HTMLElement | null;

    if (!editor) {
      return;
    }

    if (mentionState.isActive && isMentionAutocompleteNavigationKey(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    if (isUndoShortcut(event)) {
      event.preventDefault();
      restoreHistorySnapshot("undo");
      return;
    }

    if (isRedoShortcut(event)) {
      event.preventDefault();
      restoreHistorySnapshot("redo");
      return;
    }

    if (
      target instanceof HTMLInputElement &&
      target.dataset.editorTokenInput === "true"
    ) {
      const tokenShell = target.closest(
        EDITOR_RICH_SHELL_SELECTOR
      ) as HTMLElement | null;
      if (!tokenShell) {
        return;
      }
      const tokenTarget = resolveStructuredBlockTarget(tokenShell);

      if (
        isArrowRightKey(event) &&
        target.selectionStart === target.value.length &&
        target.selectionEnd === target.value.length
      ) {
        event.preventDefault();
        moveCaretToAfterStructuredBlock(tokenTarget, editor);
        return;
      }

      if (isArrowDownKey(event)) {
        event.preventDefault();
        moveCaretBelowBlock(tokenTarget, editor);
        return;
      }

      if (
        isArrowUpKey(event) &&
        target.selectionStart === 0 &&
        target.selectionEnd === 0 &&
        moveCaretToParagraphAboveStructuredBlock(tokenTarget, editor)
      ) {
        event.preventDefault();
        return;
      }

      if (isEndKey(event)) {
        event.preventDefault();
        const caretOffset = target.value.length;
        target.setSelectionRange(caretOffset, caretOffset);
        return;
      }

      if (isEnterKey(event)) {
        event.preventDefault();
        if (target.selectionStart === 0 && target.selectionEnd === 0) {
          const beforeSnapshot = createEditorHistorySnapshot(editor);
          const created = moveCaretAboveBlock(tokenTarget, editor);
          if (created) {
            recordHistoryFromSnapshot(beforeSnapshot);
            emitCurrentValue();
          }
        } else {
          moveCaretBelowBlock(tokenTarget, editor);
        }
        return;
      }

      if (isBackspaceKey(event) && target.value.length === 0) {
        event.preventDefault();
        const beforeSnapshot = createEditorHistorySnapshot(editor);
        removeStructuredBlock(tokenTarget, editor);
        recordHistoryFromSnapshot(beforeSnapshot);
        emitCurrentValue();
      }

      return;
    }

    const range = getSelectionRange(editor);
    if (!range) {
      return;
    }

    const mentionBeforeCaret = getMentionBeforeCaret(range);
    if (mentionBeforeCaret) {
      if (isBackspaceKey(event)) {
        event.preventDefault();
        const beforeSnapshot = createEditorHistorySnapshot(editor);
        if (
          mentionBeforeCaret.trailingTextNode &&
          mentionBeforeCaret.trailingTextOffset > 0
        ) {
          mentionBeforeCaret.trailingTextNode.deleteData(
            0,
            mentionBeforeCaret.trailingTextOffset
          );
          selectTextPosition(mentionBeforeCaret.trailingTextNode, 0);
          recordHistoryFromSnapshot(beforeSnapshot);
          emitCurrentValue();
          return;
        }

        const marker = editor.ownerDocument.createElement("span");
        marker.dataset.editorCaretMarker = "true";
        marker.textContent = EDITOR_CARET_ANCHOR;

        mentionBeforeCaret.mentionElement.before(marker);
        mentionBeforeCaret.mentionElement.remove();
        if (mentionBeforeCaret.trailingTextNode) {
          mentionBeforeCaret.trailingTextNode.deleteData(
            0,
            mentionBeforeCaret.trailingTextOffset
          );
          if (mentionBeforeCaret.trailingTextNode.data.length === 0) {
            mentionBeforeCaret.trailingTextNode.remove();
          }
        }

        restoreEditorSelectionFromMarker(editor, marker);
        recordHistoryFromSnapshot(beforeSnapshot);
        emitCurrentValue();
        return;
      }

      if (isArrowLeftKey(event)) {
        event.preventDefault();

        // When modifier keys are active, jump to before the mention element
        // (same as comment inputs: Ctrl+Left from after @mention lands before @)
        if (
          (event.ctrlKey || event.metaKey || event.altKey) &&
          mentionBeforeCaret.trailingTextNode &&
          mentionBeforeCaret.trailingTextOffset > 0
        ) {
          moveCaretBefore(mentionBeforeCaret.mentionElement);
          return;
        }

        if (
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          mentionBeforeCaret.trailingTextNode &&
          mentionBeforeCaret.trailingTextOffset > 0
        ) {
          selectTextPosition(mentionBeforeCaret.trailingTextNode, 0);
          return;
        }

        moveCaretBefore(mentionBeforeCaret.mentionElement);
        return;
      }

      if (isEnterKey(event)) {
        event.preventDefault();
        const beforeSnapshot = createEditorHistorySnapshot(editor);
        if (insertParagraphBreakAtRange(editor, range)) {
          recordHistoryFromSnapshot(beforeSnapshot);
          emitCurrentValue();
        }
        return;
      }
    }

    const mentionAfterCaret = getMentionAfterCaret(range);
    if (mentionAfterCaret && isArrowRightKey(event)) {
      event.preventDefault();
      moveCaretAfterMention(mentionAfterCaret);
      return;
    }

    const afterBlockAnchor = findAfterBlockAnchor(editor, range);
    if (afterBlockAnchor) {
      const blockTarget = resolveStructuredBlockTarget(afterBlockAnchor);

      if (isArrowLeftKey(event)) {
        event.preventDefault();
        moveCaretToEndOfStructuredBlock(blockTarget);
        return;
      }

      if (isBackspaceKey(event)) {
        event.preventDefault();
        const beforeSnapshot = createEditorHistorySnapshot(editor);
        removeStructuredBlock(blockTarget, editor);
        recordHistoryFromSnapshot(beforeSnapshot);
        emitCurrentValue();
      }

      return;
    }

    const currentParagraph =
      findCurrentParagraph(editor, range) ??
      findRootSelectionParagraph(editor, range);
    const previousElement =
      currentParagraph?.previousElementSibling as HTMLElement | null;
    const nextElement =
      currentParagraph?.nextElementSibling as HTMLElement | null;
    const hasStructuredBlockBeforeParagraph =
      previousElement?.matches(EDITOR_RICH_SHELL_SELECTOR) === true ||
      previousElement?.matches(EDITOR_BLOCK_ROW_SELECTOR) === true;
    const hasStructuredBlockAfterParagraph =
      nextElement?.matches(EDITOR_RICH_SHELL_SELECTOR) === true ||
      nextElement?.matches(EDITOR_BLOCK_ROW_SELECTOR) === true;
    if (
      isArrowUpKey(event) &&
      currentParagraph &&
      hasStructuredBlockBeforeParagraph
    ) {
      event.preventDefault();
      moveCaretToEndOfStructuredBlock(previousElement as HTMLElement);
      return;
    }

    if (
      isArrowDownKey(event) &&
      currentParagraph &&
      hasStructuredBlockAfterParagraph
    ) {
      event.preventDefault();
      moveCaretToStartOfStructuredBlock(nextElement as HTMLElement);
      return;
    }

    if (
      isBackspaceKey(event) &&
      currentParagraph &&
      isEmptyEditorParagraph(currentParagraph) &&
      hasStructuredBlockBeforeParagraph
    ) {
      event.preventDefault();
      moveCaretToAfterStructuredBlock(previousElement as HTMLElement, editor);
      return;
    }

    const codeBlock = findContainingStructuredBlock(
      editor,
      range,
      RICH_TEXT_CODE_BLOCK
    );
    if (codeBlock) {
      const codeShell = resolveStructuredBlockTarget(codeBlock);
      const codeElement = codeShell.querySelector(
        `pre[data-rich-block="${RICH_TEXT_CODE_BLOCK}"] code`
      ) as HTMLElement | null;

      if (
        isArrowRightKey(event) &&
        codeElement &&
        isRangeAtEndOfElement(codeElement, range)
      ) {
        event.preventDefault();
        moveCaretToAfterStructuredBlock(codeShell, editor);
        return;
      }

      if (
        isArrowDownKey(event) &&
        codeElement &&
        isRangeOnLastLineOfElement(codeElement, range)
      ) {
        event.preventDefault();
        moveCaretBelowBlock(codeShell, editor);
        return;
      }

      if (
        isArrowUpKey(event) &&
        codeElement &&
        isRangeAtStartOfElement(codeElement, range)
      ) {
        if (moveCaretToParagraphAboveStructuredBlock(codeShell, editor)) {
          event.preventDefault();
          return;
        }
      }

      if (isEndKey(event)) {
        event.preventDefault();
        moveCaretToEndOfStructuredBlock(codeShell);
        return;
      }

      if (
        isBackspaceKey(event) &&
        normalizeBlockText(extractNodeText(codeShell)) === ""
      ) {
        event.preventDefault();
        const beforeSnapshot = createEditorHistorySnapshot(editor);
        removeStructuredBlock(codeShell, editor);
        recordHistoryFromSnapshot(beforeSnapshot);
        emitCurrentValue();
        return;
      }

      if (!isEnterKey(event)) {
        return;
      }

      event.preventDefault();

      if (codeElement && isRangeAtStartOfElement(codeElement, range)) {
        const beforeSnapshot = createEditorHistorySnapshot(editor);
        const created = moveCaretAboveBlock(codeShell, editor);
        if (created) {
          recordHistoryFromSnapshot(beforeSnapshot);
          emitCurrentValue();
        }
      } else if (event.shiftKey) {
        const beforeSnapshot = createEditorHistorySnapshot(editor);
        insertTextAtRange(range, "\n");
        recordHistoryFromSnapshot(beforeSnapshot);
        emitCurrentValue();
      } else {
        moveCaretBelowBlock(codeShell, editor);
      }
      return;
    }

    const tokenBlock = findContainingStructuredBlock(
      editor,
      range,
      RICH_TEXT_TOKEN_BLOCK
    );
    if (tokenBlock) {
      const tokenShell = resolveStructuredBlockTarget(tokenBlock);

      if (isEndKey(event)) {
        event.preventDefault();
        moveCaretToEndOfStructuredBlock(tokenShell);
        return;
      }

      if (
        isBackspaceKey(event) &&
        normalizeBlockText(extractNodeText(tokenShell)) === ""
      ) {
        event.preventDefault();
        const beforeSnapshot = createEditorHistorySnapshot(editor);
        removeStructuredBlock(tokenShell, editor);
        recordHistoryFromSnapshot(beforeSnapshot);
        emitCurrentValue();
        return;
      }

      if (isEnterKey(event)) {
        event.preventDefault();
        moveCaretBelowBlock(tokenShell, editor);
      }
    }

    if (
      isSpaceKey(event) &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      const listShortcut = findListShortcutConversionTarget(editor, range);
      if (listShortcut) {
        event.preventDefault();
        const beforeSnapshot = createEditorHistorySnapshot(editor);
        convertLineToBulletListItem(
          editor,
          range,
          listShortcut.lineElement,
          listShortcut.prefixText
        );
        recordHistoryFromSnapshot(beforeSnapshot);
        emitCurrentValue();
      }
    }
  };

  const handleEditorBeforeInput = () => {
    if (!editorRef.current) {
      return;
    }

    pendingInputSnapshotRef.current = createEditorHistorySnapshot(
      editorRef.current
    );
  };

  const handleEditorInput = (event: FormEvent<HTMLDivElement>) => {
    const currentEditor = event.currentTarget as HTMLDivElement;
    const target = event.target as HTMLElement | null;
    const activeMention = mentionProjectId
      ? getActiveEditorMention(currentEditor)
      : null;

    if (
      target instanceof HTMLInputElement &&
      target.dataset.editorTokenInput === "true"
    ) {
      target.setAttribute("value", target.value);
    }

    if (/https?:\/\//i.test(currentEditor.textContent ?? "")) {
      const selection = window.getSelection();
      const activeRange = selection?.rangeCount ? selection.getRangeAt(0) : null;
      let caretMarker: HTMLSpanElement | null = null;
      if (
        activeRange?.collapsed &&
        currentEditor.contains(activeRange.commonAncestorContainer)
      ) {
        caretMarker = document.createElement("span");
        caretMarker.dataset.editorCaretMarker = "true";
        caretMarker.textContent = EDITOR_CARET_ANCHOR;
        activeRange.insertNode(caretMarker);
      }

      linkifyPlainTextUrls(currentEditor, { requireTrailingBoundary: true });
      restoreEditorSelectionFromMarker(currentEditor, caretMarker);
    }

    const nextValue = serializeEditorRichTextHtml(currentEditor.innerHTML);
    if (nextValue === latestValueRef.current) {
      pendingInputSnapshotRef.current = null;
      if (!activeMention) {
        highlightMentionsInEditor(currentEditor, {
          preserveSelection: true,
          agentMentionsEnabled,
        });
      }
      setMentionState(activeMention ?? createInactiveEditorMentionState());
      return;
    }

    const beforeSnapshot = pendingInputSnapshotRef.current ?? {
      value: latestValueRef.current,
      selection: null,
    };

    pendingInputSnapshotRef.current = null;

    recordHistoryFromSnapshot(beforeSnapshot);
    emitValue(nextValue);
    if (!activeMention) {
      highlightMentionsInEditor(currentEditor, {
        preserveSelection: true,
        agentMentionsEnabled,
      });
    }
    setMentionState(activeMention ?? createInactiveEditorMentionState());
  };

  const handleEditorKeyUp = (event: KeyboardEvent<HTMLDivElement>) => {
    if (mentionState.isActive && isMentionAutocompleteNavigationKey(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    refreshMentionAutocomplete();
  };

  return (
    <div className={cn("space-y-2", className)}>
      {!hideToolbar ? <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onMouseDown={preventToolbarMouseDown}
          onClick={() => runFormattingCommand("bold")}
        >
          <Bold className="h-4 w-4" />
          Bold
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onMouseDown={preventToolbarMouseDown}
          onClick={() => runFormattingCommand("formatBlock", "h1")}
        >
          Title 1
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onMouseDown={preventToolbarMouseDown}
          onClick={() => runFormattingCommand("formatBlock", "h2")}
        >
          Title 2
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onMouseDown={preventToolbarMouseDown}
          onClick={() => runFormattingCommand("italic")}
        >
          <Italic className="h-4 w-4" />
          Italic
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onMouseDown={preventToolbarMouseDown}
          onClick={() => runFormattingCommand("underline")}
        >
          <Underline className="h-4 w-4" />
          Underline
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onMouseDown={preventToolbarMouseDown}
          onClick={() => runFormattingCommand("insertUnorderedList")}
        >
          <List className="h-4 w-4" />
          Bullet list
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onMouseDown={preventToolbarMouseDown}
          onClick={() => runFormattingCommand("insertOrderedList")}
        >
          <ListOrdered className="h-4 w-4" />
          Numbered list
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onMouseDown={preventToolbarMouseDown}
          onClick={handleInsertCodeBlock}
        >
          <SquareCode className="h-4 w-4" />
          Code
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onMouseDown={preventToolbarMouseDown}
          onClick={handleInsertTokenBlock}
        >
          <KeyRound className="h-4 w-4" />
          Token
        </Button>
      </div> : null}

      <EmojiFieldShell
        targetRef={editorRef}
        buttonPlacement="top"
        buttonClassName={editorCornerActions ? "right-12" : undefined}
      >
        <div
          id={id}
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          data-placeholder={placeholder ?? "Write here..."}
          style={editorStyle}
          className={cn(
            "min-h-[140px] w-full max-w-full overflow-x-hidden rounded-md border border-input bg-background px-3 py-2 pr-14 text-base text-foreground transition-colors sm:text-sm",
            editorControls && "pb-16",
            editorCornerActions && "pr-20",
            "focus-visible:outline-none focus-visible:border-ring/60",
            "[&:empty:before]:pointer-events-none [&:empty:before]:text-muted-foreground [&:empty:before]:content-[attr(data-placeholder)]",
            "[overflow-wrap:anywhere] [&_blockquote]:border-l-2 [&_blockquote]:border-border/70 [&_blockquote]:pl-3",
            "[&_a]:cursor-pointer [&_a]:font-bold [&_a]:text-blue-700 [&_a]:no-underline [&_a]:[overflow-wrap:anywhere] [&_a]:transition-colors [&_a]:hover:text-blue-800 dark:[&_a]:text-blue-300 dark:[&_a]:hover:text-blue-200",
            "[&_a]:focus-visible:rounded-sm [&_a]:focus-visible:outline-none [&_a]:focus-visible:ring-2 [&_a]:focus-visible:ring-ring",
            "[&_nd-rich-shell]:w-full [&_nd-rich-shell]:max-w-full [&_nd-rich-shell]:min-w-0",
            "[&_pre[data-rich-block='code']]:my-0 [&_pre[data-rich-block='code']_code]:block [&_pre[data-rich-block='code']_code]:whitespace-pre-wrap [&_pre[data-rich-block='code']_code]:[overflow-wrap:anywhere]",
            "[&_pre[data-rich-block='code']_code]:[font-family:Consolas,Monaco,'Liberation_Mono',Menlo,monospace]",
            "[&_div[data-rich-block='token']]:w-full [&_div[data-rich-block='token']]:min-w-0 [&_div[data-rich-block='token']]:max-w-full [&_div[data-rich-block='token']_code]:w-full [&_div[data-rich-block='token']_code]:max-w-full [&_div[data-rich-block='token']_code]:[font-family:Consolas,Monaco,'Liberation_Mono',Menlo,monospace]",
            "[&_div[data-rich-block='token']_code]:selection:bg-foreground/20 [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-bold",
            "[&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5",
            editorClassName
          )}
          onMouseDown={handleEditorMouseDown}
          onClick={(event) => {
            void handleEditorClick(event);
            window.setTimeout(refreshMentionAutocomplete, 0);
          }}
          onKeyDown={handleEditorKeyDown}
          onKeyUp={handleEditorKeyUp}
          onBeforeInput={handleEditorBeforeInput}
          onInput={handleEditorInput}
          onPaste={handleEditorPaste}
        />
        {editorCornerActions ? (
          <div
            data-editor-corner-actions="true"
            className="absolute right-0 top-0 z-10 flex items-center"
          >
            {editorCornerActions}
          </div>
        ) : null}
        {editorControls ? (
          <div
            data-rich-text-editor-controls="true"
            className="absolute bottom-2 right-3 z-10"
          >
            {editorControls}
          </div>
        ) : null}
      </EmojiFieldShell>
      {mentionProjectId && mentionState.isActive ? (
        <MentionAutocomplete
          projectId={mentionProjectId}
          query={mentionState.query}
          position={mentionState.position}
          onSelect={handleMentionSelect}
          onClose={closeMentionAutocomplete}
          agentMentionsEnabled={agentMentionsEnabled}
        />
      ) : null}
    </div>
  );
}
