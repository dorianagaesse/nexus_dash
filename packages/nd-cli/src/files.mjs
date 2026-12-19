import { readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";

const MIME_BY_EXTENSION = {
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".json": "application/json",
  ".csv": "text/csv",
  ".html": "text/html",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".zip": "application/zip",
  ".gz": "application/gzip",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

export function guessMimeType(fileName) {
  const lower = String(fileName ?? "").toLowerCase();
  const dot = lower.lastIndexOf(".");
  if (dot < 0) return "application/octet-stream";
  return MIME_BY_EXTENSION[lower.slice(dot)] ?? "application/octet-stream";
}

export async function buildAttachmentForm(filePath, options = {}) {
  const bytes = await readFile(filePath);
  const fileName = options.name?.trim() || basename(filePath);
  const mimeType = options.mimeType?.trim() || guessMimeType(fileName);
  const form = new FormData();
  form.append("kind", "file");
  form.append("file", new Blob([bytes], { type: mimeType }), fileName);
  return { form, sizeBytes: bytes.length, fileName, mimeType };
}

export function fileNameFromDisposition(header, fallback) {
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(String(header ?? ""));
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1].trim());
    } catch {
      return fallback;
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(String(header ?? ""));
  return plain?.[1]?.trim() || fallback;
}

export async function writeAttachmentFile(outPath, bytes) {
  await writeFile(outPath, bytes);
}
