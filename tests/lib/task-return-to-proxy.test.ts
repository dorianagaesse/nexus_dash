import { NextRequest } from "next/server";
import { describe, expect, test } from "vitest";

import { ND_CLI_VERSION, ND_CLI_VERSION_HEADER } from "@/lib/cli/nd-cli-version";
import { proxy } from "../../proxy";

describe("shared task return destination", () => {
  test("overwrites caller-supplied destinations with the actual project URL", () => {
    const response = proxy(new NextRequest("https://nexus-dash.app/projects/demo?taskId=one", {
      headers: { "x-nexusdash-return-to": "https://example.com" },
    }));
    expect(response.headers.get("x-middleware-request-x-nexusdash-return-to"))
      .toBe("/projects/demo?taskId=one");
    expect(response.headers.get(ND_CLI_VERSION_HEADER)).toBeNull();
  });

  test("removes a caller-supplied destination from API requests and advertises the CLI version", () => {
    const response = proxy(new NextRequest("https://nexus-dash.app/api/projects/demo", {
      headers: { "x-nexusdash-return-to": "/projects/other" },
    }));
    expect(response.headers.get("x-middleware-request-x-nexusdash-return-to")).toBeNull();
    expect(response.headers.get(ND_CLI_VERSION_HEADER)).toBe(ND_CLI_VERSION);
  });
});
