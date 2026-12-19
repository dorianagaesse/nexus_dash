import {
  parseFlags,
  parseIntegerFlag,
  renderJson,
  requirePositional,
} from "../args.mjs";
import { buildAttachmentForm, fileNameFromDisposition, writeAttachmentFile } from "../files.mjs";
import { resolveTaskIdentifier } from "../task-ref.mjs";

const ATTACHMENT_HELP = `Usage:
  nd attachment add <ND-ref|taskId> <file> [--name NAME] [--mime TYPE] [--json]
  nd attachment upload-url <ND-ref|taskId> --name NAME --mime TYPE --size BYTES [--json]
  nd attachment finalize <ND-ref|taskId> --storage-key KEY --name NAME --mime TYPE --size BYTES [--json]
  nd attachment cleanup <ND-ref|taskId> --storage-key KEY [--json]
  nd attachment delete <ND-ref|taskId> <attachmentId> [--json]
  nd attachment download <ND-ref|taskId> <attachmentId> [--out FILE] [--inline] [--profile NAME]
All commands accept --profile NAME.`;

function printUploadTarget(writeOut, upload) {
  writeOut(`Upload URL: ${upload.uploadUrl}`);
  writeOut(`Method: ${upload.method}`);
  for (const [header, value] of Object.entries(upload.headers ?? {})) {
    writeOut(`Header: ${header}: ${value}`);
  }
  writeOut(`Storage key: ${upload.storageKey}`);
  writeOut(
    `Expires in ${upload.expiresInSeconds}s · max ${upload.maxFileSizeLabel} (${upload.maxFileSizeBytes} bytes)`
  );
}

export async function runAttachmentsCommand(args, context) {
  const [subcommand, ...rest] = args;
  if (!subcommand || subcommand === "--help" || subcommand === "-h") {
    context.writeOut(ATTACHMENT_HELP);
    return 0;
  }

  if (subcommand === "add") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["name", "mime", "profile"],
    });
    if (flags.help) {
      context.writeOut(
        "Usage: nd attachment add <ND-ref|taskId> <file> [--name NAME] [--mime TYPE] [--json]"
      );
      return 0;
    }
    const targetRef = requirePositional(positionals, 0, "Task reference or task ID is required");
    const filePath = requirePositional(positionals, 1, "File path is required");
    const request = context.requestFor(flags.profile);
    const taskId = await resolveTaskIdentifier(targetRef, request);
    const { form, fileName, mimeType } = await buildAttachmentForm(filePath, {
      name: flags.name,
      mimeType: flags.mime,
    });
    const result = await request({
      method: "POST",
      path: `tasks/${taskId}/attachments`,
      formData: form,
    });
    const attachment = result.data?.attachment;
    if (flags.json) {
      context.writeOut(renderJson({ attachment }));
    } else {
      context.writeOut(
        `Uploaded ${attachment?.name ?? fileName} (${attachment?.id ?? "unknown id"}) to task ${taskId} as ${mimeType}.`
      );
    }
    return 0;
  }

  if (subcommand === "upload-url") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["name", "mime", "size", "profile"],
    });
    if (flags.help) {
      context.writeOut(
        "Usage: nd attachment upload-url <ND-ref|taskId> --name NAME --mime TYPE --size BYTES [--json]"
      );
      return 0;
    }
    const targetRef = requirePositional(positionals, 0, "Task reference or task ID is required");
    if (!flags.name?.trim()) throw new Error("--name is required");
    if (!flags.mime?.trim()) throw new Error("--mime is required");
    if (flags.size === undefined) throw new Error("--size BYTES is required");
    const request = context.requestFor(flags.profile);
    const taskId = await resolveTaskIdentifier(targetRef, request);
    const result = await request({
      method: "POST",
      path: `tasks/${taskId}/attachments/upload-url`,
      body: {
        name: flags.name.trim(),
        mimeType: flags.mime.trim(),
        sizeBytes: parseIntegerFlag(flags.size, "size", { min: 0 }),
      },
    });
    if (flags.json) {
      context.writeOut(renderJson(result.data));
    } else {
      printUploadTarget(context.writeOut, result.data?.upload ?? {});
    }
    return 0;
  }

  if (subcommand === "finalize") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["storage-key", "name", "mime", "size", "profile"],
    });
    if (flags.help) {
      context.writeOut(
        "Usage: nd attachment finalize <ND-ref|taskId> --storage-key KEY --name NAME --mime TYPE --size BYTES [--json]"
      );
      return 0;
    }
    const targetRef = requirePositional(positionals, 0, "Task reference or task ID is required");
    for (const required of ["storage-key", "name", "mime", "size"]) {
      if (flags[required] === undefined) {
        throw new Error(`--${required} is required`);
      }
    }
    const request = context.requestFor(flags.profile);
    const taskId = await resolveTaskIdentifier(targetRef, request);
    const result = await request({
      method: "POST",
      path: `tasks/${taskId}/attachments/direct`,
      body: {
        storageKey: flags["storage-key"],
        name: flags.name.trim(),
        mimeType: flags.mime.trim(),
        sizeBytes: parseIntegerFlag(flags.size, "size", { min: 0 }),
      },
    });
    const attachment = result.data?.attachment;
    if (flags.json) {
      context.writeOut(renderJson({ attachment }));
    } else {
      context.writeOut(
        `Finalized attachment ${attachment?.id ?? "unknown id"} (${attachment?.name ?? flags.name}) on task ${taskId}.`
      );
    }
    return 0;
  }

  if (subcommand === "cleanup") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["storage-key", "profile"],
    });
    if (flags.help) {
      context.writeOut(
        "Usage: nd attachment cleanup <ND-ref|taskId> --storage-key KEY [--json]"
      );
      return 0;
    }
    const targetRef = requirePositional(positionals, 0, "Task reference or task ID is required");
    if (!flags["storage-key"]) throw new Error("--storage-key is required");
    const request = context.requestFor(flags.profile);
    const taskId = await resolveTaskIdentifier(targetRef, request);
    const result = await request({
      method: "POST",
      path: `tasks/${taskId}/attachments/direct/cleanup`,
      body: { storageKey: flags["storage-key"] },
    });
    if (flags.json) {
      context.writeOut(renderJson(result.data));
    } else {
      context.writeOut(`Cleaned up pending upload on task ${taskId}.`);
    }
    return 0;
  }

  if (subcommand === "delete") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["profile"],
    });
    if (flags.help) {
      context.writeOut(
        "Usage: nd attachment delete <ND-ref|taskId> <attachmentId> [--json]"
      );
      return 0;
    }
    const targetRef = requirePositional(positionals, 0, "Task reference or task ID is required");
    const attachmentId = requirePositional(positionals, 1, "Attachment ID is required");
    const request = context.requestFor(flags.profile);
    const taskId = await resolveTaskIdentifier(targetRef, request);
    const result = await request({
      method: "DELETE",
      path: `tasks/${taskId}/attachments/${attachmentId}`,
    });
    if (flags.json) {
      context.writeOut(renderJson(result.data));
    } else {
      context.writeOut(`Deleted attachment ${attachmentId} from task ${taskId}.`);
    }
    return 0;
  }

  if (subcommand === "download") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["inline"],
      strings: ["out", "profile"],
    });
    if (flags.help) {
      context.writeOut(
        "Usage: nd attachment download <ND-ref|taskId> <attachmentId> [--out FILE] [--inline]"
      );
      return 0;
    }
    const targetRef = requirePositional(positionals, 0, "Task reference or task ID is required");
    const attachmentId = requirePositional(positionals, 1, "Attachment ID is required");
    const request = context.requestFor(flags.profile);
    const taskId = await resolveTaskIdentifier(targetRef, request);
    const download = await context.downloadFor(flags.profile)({
      path: `tasks/${taskId}/attachments/${attachmentId}/download`,
      inline: Boolean(flags.inline),
    });
    const outPath =
      flags.out ??
      fileNameFromDisposition(download.contentDisposition, attachmentId);
    await writeAttachmentFile(outPath, download.bytes);
    context.writeOut(
      `Downloaded ${download.bytes.length} bytes to ${outPath}${download.contentType ? ` (${download.contentType})` : ""}.`
    );
    return 0;
  }

  throw new Error(
    `Unknown attachment subcommand "${subcommand}". Run "nd attachments --help".`
  );
}
