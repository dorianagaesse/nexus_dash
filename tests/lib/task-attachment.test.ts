import { describe, expect, test } from "vitest";

import {
  ATTACHMENT_KIND_FILE,
  ATTACHMENT_KIND_LINK,
  buildAttachmentInlineUrl,
  formatAttachmentFileSize,
  getAttachmentPreviewKind,
  isAllowedAttachmentMimeType,
  isAttachmentKind,
  isAttachmentPreviewable,
  isImageAttachment,
  normalizeAttachmentUrl,
  resolveAttachmentMimeType,
} from "@/lib/task-attachment";

describe("task-attachment", () => {
  test("validates attachment kinds", () => {
    expect(isAttachmentKind(ATTACHMENT_KIND_LINK)).toBe(true);
    expect(isAttachmentKind(ATTACHMENT_KIND_FILE)).toBe(true);
    expect(isAttachmentKind("unknown")).toBe(false);
  });

  test("validates allowed mime types", () => {
    expect(isAllowedAttachmentMimeType("application/pdf")).toBe(true);
    expect(isAllowedAttachmentMimeType(" image/heic ")).toBe(true);
    expect(isAllowedAttachmentMimeType("IMAGE/HEIF")).toBe(true);
    expect(isAllowedAttachmentMimeType("audio/wav")).toBe(true);
    expect(isAllowedAttachmentMimeType("audio/mpeg")).toBe(true);
    expect(isAllowedAttachmentMimeType("video/mp4")).toBe(true);
    expect(isAllowedAttachmentMimeType("application/zip")).toBe(true);
    expect(isAllowedAttachmentMimeType("text/html")).toBe(false);
    expect(isAllowedAttachmentMimeType("application/x-msdownload")).toBe(false);
  });

  test("resolves attachment mime type from mime value or file extension fallback", () => {
    expect(resolveAttachmentMimeType("image/jpeg", "photo.heic")).toBe("image/jpeg");
    expect(resolveAttachmentMimeType("", "photo.HEIC")).toBe("image/heic");
    expect(resolveAttachmentMimeType("application/octet-stream", "export.csv")).toBe(
      "text/csv"
    );
    expect(resolveAttachmentMimeType("", "voice.WAV")).toBe("audio/wav");
    expect(resolveAttachmentMimeType("application/octet-stream", "voice.mp3")).toBe(
      "audio/mpeg"
    );
    expect(resolveAttachmentMimeType("audio/x-wav", "voice.wav")).toBe("audio/x-wav");
    expect(resolveAttachmentMimeType("", "clip.mov")).toBe("video/quicktime");
    expect(resolveAttachmentMimeType("", "bundle.docx")).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
    expect(resolveAttachmentMimeType("text/html", "photo.heic")).toBeNull();
    expect(resolveAttachmentMimeType("", "script.exe")).toBeNull();
  });

  test("normalizes urls and rejects invalid protocols", () => {
    expect(normalizeAttachmentUrl("example.com/doc")).toBe("https://example.com/doc");
    expect(normalizeAttachmentUrl(" https://example.com/a?b=1 ")).toBe(
      "https://example.com/a?b=1"
    );
    expect(normalizeAttachmentUrl("")).toBeNull();
    expect(normalizeAttachmentUrl("ftp://example.com")).toBeNull();
  });

  test("formats file size values", () => {
    expect(formatAttachmentFileSize(null)).toBe("");
    expect(formatAttachmentFileSize(-1)).toBe("");
    expect(formatAttachmentFileSize(512)).toBe("512 B");
    expect(formatAttachmentFileSize(1024)).toBe("1.0 KB");
    expect(formatAttachmentFileSize(1024 * 1024)).toBe("1.0 MB");
  });

  test("identifies previewable types", () => {
    expect(getAttachmentPreviewKind("application/pdf")).toBe("pdf");
    expect(getAttachmentPreviewKind("image/png")).toBe("image");
    expect(getAttachmentPreviewKind("audio/wav")).toBe("audio");
    expect(getAttachmentPreviewKind("video/mp4")).toBe("video");
    expect(getAttachmentPreviewKind("text/plain")).toBeNull();
    expect(getAttachmentPreviewKind("application/zip")).toBeNull();

    expect(isAttachmentPreviewable(ATTACHMENT_KIND_FILE, "image/png")).toBe(true);
    expect(isAttachmentPreviewable(ATTACHMENT_KIND_LINK, "image/png")).toBe(false);
    expect(isAttachmentPreviewable(ATTACHMENT_KIND_FILE, "audio/mpeg")).toBe(true);
    expect(isAttachmentPreviewable(ATTACHMENT_KIND_FILE, "video/mp4")).toBe(true);
    expect(isAttachmentPreviewable(ATTACHMENT_KIND_FILE, "application/zip")).toBe(false);
    expect(isAttachmentPreviewable(ATTACHMENT_KIND_FILE, null)).toBe(false);
  });

  test("identifies image attachments by kind and mime type", () => {
    expect(isImageAttachment(ATTACHMENT_KIND_FILE, "image/png")).toBe(true);
    expect(isImageAttachment(ATTACHMENT_KIND_FILE, "application/pdf")).toBe(false);
    expect(isImageAttachment(ATTACHMENT_KIND_LINK, "image/png")).toBe(false);
    expect(isImageAttachment(ATTACHMENT_KIND_FILE, null)).toBe(false);
    expect(isImageAttachment(ATTACHMENT_KIND_FILE, undefined)).toBe(false);
  });

  test("builds inline url query safely", () => {
    expect(buildAttachmentInlineUrl(null)).toBeNull();
    expect(buildAttachmentInlineUrl("/api/download/file")).toBe(
      "/api/download/file?disposition=inline"
    );
    expect(buildAttachmentInlineUrl("/api/download/file?token=1")).toBe(
      "/api/download/file?token=1&disposition=inline"
    );
  });
});
