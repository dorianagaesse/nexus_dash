import { isDeepStrictEqual } from "node:util";
import { expect, test, type APIResponse, type Locator } from "@playwright/test";
import { redactRequestHeaders } from "./redact-request-headers";

// These tests issue credentials or display one-time codes. Automatic artifacts
// can include request bodies, authorization headers and visible form values.
export function protectAgentReports() {
  test.use({ trace: "off", screenshot: "off", video: "off" });

  // The worker writes error-context.md before reporters receive the result.
  test.afterEach(({}, testInfo) => {
    for (const error of testInfo.errors) {
      redactRequestHeaders(error);
      // Failed locator assertions add their own accessibility snapshot even
      // with PLAYWRIGHT_NO_COPY_PROMPT set. It can contain the entire form.
      Reflect.deleteProperty(error, "errorContext");
    }
  });

  // Playwright also saves an accessibility snapshot on failure without a trace.
  const previous = process.env.PLAYWRIGHT_NO_COPY_PROMPT;
  test.beforeAll(({ trace }, testInfo) => {
    const reporters = testInfo.config.reporter;
    // Playwright appends PW_TEST_REPORTER outside config.reporter.
    const extra = process.env.PW_TEST_REPORTER;
    const consoleReporter = (name: string) => ["list", "line", "dot", "null"].includes(name);
    const consoleOnly = reporters.every(([name]) => consoleReporter(name)) &&
      (!extra || consoleReporter(extra));
    if (!consoleOnly && reporters[0][0] !== require.resolve("./redact-request-headers.ts")) {
      throw new Error("Agent tests require header redaction. Remove --reporter and PW_TEST_REPORTER overrides.");
    }
    if ((typeof trace === "string" ? trace : trace.mode) !== "off") {
      throw new Error("Agent tests require tracing off. Remove the trace override.");
    }
    process.env.PLAYWRIGHT_NO_COPY_PROMPT = "1";
  });
  test.afterAll(() => {
    if (previous === undefined) delete process.env.PLAYWRIGHT_NO_COPY_PROMPT;
    else process.env.PLAYWRIGHT_NO_COPY_PROMPT = previous;
  });
}

// A failed locator assertion can print the element's value in the call log.
export async function expectCredentialVisible(locator: Locator) {
  await expect.poll(() => locator.isVisible(), "Credential is visible").toBe(true);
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

// Playwright records the full request URL in step titles, even on success.
// Send only the storage provider's headers to the signed destination.
export async function putSignedUpload(
  upload: { uploadUrl: string; headers: Record<string, string> },
  bytes: Uint8Array
) {
  const response = await fetch(upload.uploadUrl, {
    method: "PUT",
    headers: upload.headers,
    body: new Uint8Array(bytes),
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
  }).catch(() => {
    throw new Error("Signed upload transport failed");
  });
  expect(response.ok, `Signed upload (HTTP ${response.status})`).toBe(true);
}
