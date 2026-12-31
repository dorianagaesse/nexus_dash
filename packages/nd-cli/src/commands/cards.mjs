import {
  parseFlags,
  parseIntegerFlag,
  renderJson,
  repeatedFlag,
  requirePositional,
} from "../args.mjs";
import { fileNameFromDisposition, writeAttachmentFile } from "../files.mjs";

export const CONTEXT_CARD_COLORS = [
  "#FDE2E4",
  "#FDECC8",
  "#E5F4E3",
  "#DFF3F9",
  "#E8E4FB",
  "#FBE4F3",
  "#F1F3D8",
  "#E7EEF8",
];

const ATTACHMENT_USAGE = {
  "upload-url": "nd card attachment upload-url <cardId> --name NAME --mime TYPE --size BYTES [--json]",
  finalize: "nd card attachment finalize <cardId> --storage-key KEY --name NAME --mime TYPE --size BYTES [--json]",
  cleanup: "nd card attachment cleanup <cardId> --storage-key KEY [--json]",
  delete: "nd card attachment delete <cardId> <attachmentId> [--json]",
  download: "nd card attachment download <cardId> <attachmentId> [--out FILE] [--inline]",
};

const CARDS_HELP = `Usage:
  nd cards list [--json] [--profile NAME]
  nd card show <cardId> [--json] [--profile NAME]
  nd card create --title TITLE --content TEXT [--color HEX] [--attachment-link URL] [--json]
  nd card update <cardId> [--title TITLE] [--content TEXT] [--color HEX] [--json]
  nd card delete <cardId> [--json] [--profile NAME]
  ${Object.values(ATTACHMENT_USAGE).join("\n  ")}
All commands accept --profile NAME.`;

function readColor(flags) {
  if (flags.color === undefined) return undefined;
  const color = flags.color.trim().toUpperCase();
  if (!CONTEXT_CARD_COLORS.includes(color)) {
    throw new Error(
      `--color must be one of ${CONTEXT_CARD_COLORS.join(", ")}`
    );
  }
  return color;
}

function formatCardLine(card) {
  const attachments = card.attachments?.length
    ? ` · ${card.attachments.length} attachments`
    : "";
  return `${card.id}  ${card.title}${attachments}`;
}

export async function runCardsCommand(args, context) {
  const [subcommand, ...rest] = args;
  if (!subcommand || subcommand === "--help" || subcommand === "-h") {
    context.writeOut(CARDS_HELP);
    return 0;
  }

  if (subcommand === "list") {
    const { flags } = parseFlags(rest, { booleans: ["json"], strings: ["profile"] });
    if (flags.help) {
      context.writeOut("Usage: nd cards list [--json] [--profile NAME]");
      return 0;
    }
    const result = await context.requestFor(flags.profile)({
      method: "GET",
      path: "context-cards",
    });
    const cards = result.data?.cards ?? [];
    if (flags.json) {
      context.writeOut(renderJson({ cards }));
      return 0;
    }
    if (!cards.length) {
      context.writeOut("No context cards in this project.");
      return 0;
    }
    for (const card of cards) {
      context.writeOut(formatCardLine(card));
    }
    return 0;
  }

  if (subcommand === "show" || subcommand === "get") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["profile"],
    });
    if (flags.help) {
      context.writeOut("Usage: nd card show <cardId> [--json] [--profile NAME]");
      return 0;
    }
    const cardId = requirePositional(positionals, 0, "Card ID is required: nd card show <cardId>");
    const result = await context.requestFor(flags.profile)({
      method: "GET",
      path: `context-cards/${cardId}`,
    });
    const card = result.data?.card;
    if (flags.json) {
      context.writeOut(renderJson({ card }));
      return 0;
    }
    context.writeOut(formatCardLine(card));
    context.writeOut(`Color: ${card.color}`);
    if (card.content) {
      context.writeOut(`\n${card.content}`);
    }
    if (card.attachments?.length) {
      context.writeOut(`\nAttachments (${card.attachments.length}):`);
      for (const attachment of card.attachments) {
        context.writeOut(`- ${attachment.name}  (${attachment.id})`);
      }
    }
    return 0;
  }

  if (subcommand === "create") {
    const { flags } = parseFlags(rest, {
      booleans: ["json"],
      arrays: ["attachment-link"],
      strings: ["title", "content", "content-file", "color", "profile"],
    });
    if (flags.help) {
      context.writeOut(
        "Usage: nd card create --title TITLE --content TEXT [--color HEX] [--attachment-link URL] [--json]"
      );
      return 0;
    }
    if (!flags.title?.trim()) throw new Error("--title is required");
    const content = flags["content-file"]
      ? await context.readTextFile(flags["content-file"])
      : flags.content;
    if (content === undefined) {
      throw new Error("--content (or --content-file) is required");
    }
    const links = repeatedFlag(flags, "attachment-link");
    const color = readColor(flags);
    const result = await context.requestFor(flags.profile)({
      method: "POST",
      path: "context-cards",
      body: {
        title: flags.title.trim(),
        content,
        ...(color ? { color } : {}),
        ...(links?.length ? { attachmentLinks: links.map((url) => ({ url })) } : {}),
      },
    });
    const card = result.data?.card;
    if (flags.json) {
      context.writeOut(renderJson({ card }));
    } else {
      context.writeOut(`Created context card ${card.id}: ${card.title}`);
    }
    return 0;
  }

  if (subcommand === "update") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["title", "content", "content-file", "color", "profile"],
    });
    if (flags.help) {
      context.writeOut(
        "Usage: nd card update <cardId> [--title TITLE] [--content TEXT] [--color HEX] [--json]"
      );
      return 0;
    }
    const cardId = requirePositional(positionals, 0, "Card ID is required: nd card update <cardId>");
    const content = flags["content-file"]
      ? await context.readTextFile(flags["content-file"])
      : flags.content;
    const color = readColor(flags);
    const body = {
      ...(flags.title !== undefined ? { title: flags.title } : {}),
      ...(content !== undefined ? { content } : {}),
      ...(color !== undefined ? { color } : {}),
    };
    if (!Object.keys(body).length) {
      throw new Error("Provide at least one field to update (--title, --content, or --color)");
    }
    const result = await context.requestFor(flags.profile)({
      method: "PATCH",
      path: `context-cards/${cardId}`,
      body,
    });
    const card = result.data?.card;
    if (flags.json) {
      context.writeOut(renderJson({ card }));
    } else {
      context.writeOut(formatCardLine(card));
    }
    return 0;
  }

  if (subcommand === "delete") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["profile"],
    });
    if (flags.help) {
      context.writeOut("Usage: nd card delete <cardId> [--json] [--profile NAME]");
      return 0;
    }
    const cardId = requirePositional(positionals, 0, "Card ID is required: nd card delete <cardId>");
    const result = await context.requestFor(flags.profile)({
      method: "DELETE",
      path: `context-cards/${cardId}`,
    });
    if (flags.json) {
      context.writeOut(renderJson(result.data));
    } else {
      context.writeOut(`Deleted context card ${cardId}.`);
    }
    return 0;
  }

  if (subcommand === "attachment") {
    return runCardAttachmentCommand(rest, context);
  }

  throw new Error(`Unknown card subcommand "${subcommand}". Run "nd cards --help".`);
}

async function runCardAttachmentCommand(args, context) {
  const [action, ...rest] = args;
  if (!action || action === "--help" || action === "-h") {
    context.writeOut(
      "Usage: nd card attachment upload-url|finalize|cleanup|delete|download <cardId> ..."
    );
    return 0;
  }

  function showHelp() {
    context.writeOut(`Usage: ${ATTACHMENT_USAGE[action]} [--profile NAME]`);
    return 0;
  }

  if (action === "upload-url" || action === "finalize") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["storage-key", "name", "mime", "size", "profile"],
    });
    if (flags.help) return showHelp();
    const cardId = requirePositional(positionals, 0, "Card ID is required");
    for (const required of action === "upload-url"
      ? ["name", "mime", "size"]
      : ["storage-key", "name", "mime", "size"]) {
      if (flags[required] === undefined) {
        throw new Error(`--${required} is required`);
      }
    }
    const payload = {
      name: flags.name.trim(),
      mimeType: flags.mime.trim(),
      sizeBytes: parseIntegerFlag(flags.size, "size", { min: 0 }),
    };
    const result = await context.requestFor(flags.profile)({
      method: "POST",
      path:
        action === "upload-url"
          ? `context-cards/${cardId}/attachments/upload-url`
          : `context-cards/${cardId}/attachments/direct`,
      body:
        action === "upload-url"
          ? payload
          : { storageKey: flags["storage-key"], ...payload },
    });
    if (flags.json) {
      context.writeOut(renderJson(result.data));
      return 0;
    }
    if (action === "upload-url") {
      const upload = result.data?.upload ?? {};
      context.writeOut(`Upload URL: ${upload.uploadUrl}`);
      context.writeOut(`Method: ${upload.method}`);
      for (const [header, value] of Object.entries(upload.headers ?? {})) {
        context.writeOut(`Header: ${header}: ${value}`);
      }
      context.writeOut(`Storage key: ${upload.storageKey}`);
      return 0;
    }
    context.writeOut(
      `Finalized attachment ${result.data?.attachment?.id ?? "unknown id"} on context card ${cardId}.`
    );
    return 0;
  }

  if (action === "cleanup") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["storage-key", "profile"],
    });
    if (flags.help) return showHelp();
    const cardId = requirePositional(positionals, 0, "Card ID is required");
    if (!flags["storage-key"]) throw new Error("--storage-key is required");
    const result = await context.requestFor(flags.profile)({
      method: "POST",
      path: `context-cards/${cardId}/attachments/direct/cleanup`,
      body: { storageKey: flags["storage-key"] },
    });
    context.writeOut(
      flags.json
        ? renderJson(result.data)
        : `Cleaned up pending upload on context card ${cardId}.`
    );
    return 0;
  }

  if (action === "delete") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["json"],
      strings: ["profile"],
    });
    if (flags.help) return showHelp();
    const cardId = requirePositional(positionals, 0, "Card ID is required");
    const attachmentId = requirePositional(positionals, 1, "Attachment ID is required");
    const result = await context.requestFor(flags.profile)({
      method: "DELETE",
      path: `context-cards/${cardId}/attachments/${attachmentId}`,
    });
    context.writeOut(
      flags.json
        ? renderJson(result.data)
        : `Deleted attachment ${attachmentId} from context card ${cardId}.`
    );
    return 0;
  }

  if (action === "download") {
    const { flags, positionals } = parseFlags(rest, {
      booleans: ["inline"],
      strings: ["out", "profile"],
    });
    if (flags.help) return showHelp();
    const cardId = requirePositional(positionals, 0, "Card ID is required");
    const attachmentId = requirePositional(positionals, 1, "Attachment ID is required");
    const download = await context.downloadFor(flags.profile)({
      path: `context-cards/${cardId}/attachments/${attachmentId}/download`,
      inline: Boolean(flags.inline),
    });
    const outPath =
      flags.out ??
      fileNameFromDisposition(download.contentDisposition, attachmentId);
    await writeAttachmentFile(outPath, download.bytes);
    context.writeOut(`Downloaded ${download.bytes.length} bytes to ${outPath}.`);
    return 0;
  }

  throw new Error(`Unknown card attachment action "${action}".`);
}
