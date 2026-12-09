import { NextResponse } from "next/server";

import { readNdCliSkillMarkdown } from "@/lib/cli/nd-cli-bundle";
import { ND_CLI_VERSION, ND_CLI_VERSION_HEADER } from "@/lib/cli/nd-cli-version";

export async function GET() {
  const markdown = await readNdCliSkillMarkdown();
  return new NextResponse(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": 'inline; filename="SKILL.md"',
      "Cache-Control": "public, max-age=300",
      [ND_CLI_VERSION_HEADER]: ND_CLI_VERSION,
    },
  });
}
