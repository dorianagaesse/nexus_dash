import { isDeepStrictEqual } from "node:util";
import { expect, test, type APIResponse } from "@playwright/test";

// These tests issue credentials or display one-time codes. Automatic artifacts
// can include request bodies, authorization headers and visible form values.
export function protectAgentReports() {
  test.use({ trace: "off", screenshot: "off", video: "off" });

  // Playwright also saves an accessibility snapshot on failure without a trace.
  const previous = process.env.PLAYWRIGHT_NO_COPY_PROMPT;
  test.beforeAll(() => {
    process.env.PLAYWRIGHT_NO_COPY_PROMPT = "1";
  });
  test.afterAll(() => {
    if (previous === undefined) delete process.env.PLAYWRIGHT_NO_COPY_PROMPT;
    else process.env.PLAYWRIGHT_NO_COPY_PROMPT = previous;
  });
}

// Even successful assertion messages become step titles in HTML reports.
export function expectAgentResponseOk(
  response: Pick<APIResponse, "ok" | "status">,
  operation: string
) {
  expect(response.ok(), `${operation} (HTTP ${response.status()})`).toBe(true);
}

export function expectAgentError(body: unknown, error: string) {
  expect(isDeepStrictEqual(body, { error }), `Expected ${error} response`).toBe(true);
}
