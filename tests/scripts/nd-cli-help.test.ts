import { readFile, writeFile } from "node:fs/promises";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { runCli } from "../../packages/nd-cli/src/cli.mjs";
import {
  projectApiDownload,
  projectApiRequest,
} from "../../packages/nd-cli/src/runtime.mjs";

vi.mock("node:fs/promises", () => ({ readFile: vi.fn(), writeFile: vi.fn() }));
vi.mock("../../packages/nd-cli/src/runtime.mjs", () => ({
  projectApiRequest: vi.fn(async () => ({ data: {} })),
  projectApiDownload: vi.fn(async () => ({ bytes: Buffer.from("file") })),
}));

const upload = (name = "a.txt") => [
  "--name", name, "--mime", "text/plain", "--size", "4",
];
const cases: [string, string[]][] = [
  ["card attachment upload-url", ["card1", ...upload()]],
  ["card attachment finalize", ["card1", "--storage-key", "key", ...upload()]],
  ["card attachment cleanup", ["card1", "--storage-key", "key"]],
  ["card attachment delete", ["card1", "file1", "--json"]],
  ["card attachment download", ["card1", "file1", "--out", "a.txt"]],
  ["note action update", ["note1", "action1", "--completed", "true"]],
  ["actors", []],
  ["actors search", ["Oscar"]],
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe.each(["--help", "-h"])("nd %s", (help) => {
  test.each(cases)("%s shows usage without I/O", async (command, args) => {
    const stdout = vi.fn();
    const io = vi.fn();
    const vault = { read: io, write: io, remove: io };
    const tails = args.length
      ? [[...args, help], [help, ...args], [help]]
      : [[help]];
    for (const tail of tails) {
      stdout.mockClear();
      const code = await runCli([...command.split(" "), ...tail], {
        stdout,
        fetchImpl: io,
        vault,
      });
      expect(code).toBe(0);
      expect(projectApiRequest).not.toHaveBeenCalled();
      expect(projectApiDownload).not.toHaveBeenCalled();
      expect(readFile).not.toHaveBeenCalled();
      expect(writeFile).not.toHaveBeenCalled();
      expect(io).not.toHaveBeenCalled();
      expect(stdout).toHaveBeenCalledWith(
        expect.stringContaining(`Usage: nd ${command}`)
      );
    }
  });

  test("treats text after -- as an attachment ID", async () => {
    await runCli(["card", "attachment", "delete", "card1", "--", help], {
      stdout: vi.fn(),
    });
    expect(projectApiRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "DELETE",
        path: `context-cards/card1/attachments/${help}`,
      })
    );
  });

  test("treats text after -- as a search query", async () => {
    await runCli(["actors", "search", "--", help], { stdout: vi.fn() });
    expect(projectApiRequest).toHaveBeenCalledWith(
      expect.objectContaining({ path: `actors/search?query=${help}` })
    );
  });
});

test("accepts -h as a literal attachment name", async () => {
  await runCli(
    ["card", "attachment", "upload-url", "card1", ...upload("-h")],
    { stdout: vi.fn() }
  );
  expect(projectApiRequest).toHaveBeenCalledWith(
    expect.objectContaining({ body: expect.objectContaining({ name: "-h" }) })
  );
});
