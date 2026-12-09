import { NextResponse } from "next/server";

import { buildNdCliTarball } from "@/lib/cli/nd-cli-bundle";
import { ND_CLI_VERSION, ND_CLI_VERSION_HEADER } from "@/lib/cli/nd-cli-version";

export async function GET() {
  const tarball = await buildNdCliTarball();
  return new NextResponse(new Uint8Array(tarball), {
    status: 200,
    headers: {
      "Content-Type": "application/gzip",
      "Content-Disposition": 'attachment; filename="nexusdash-nd-cli.tgz"',
      "Cache-Control": "public, max-age=300",
      [ND_CLI_VERSION_HEADER]: ND_CLI_VERSION,
    },
  });
}
