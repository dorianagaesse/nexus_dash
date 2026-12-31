import type { Reporter, TestCase, TestError, TestResult, TestStep } from "@playwright/test/reporter";

// A rejected API request includes header values in Playwright's call log.
const sensitiveHeader = /\b((?:proxy-)?authorization|(?:set-)?cookie|x-vercel-protection-bypass):[^\r\n]*/gi;

export function redactRequestHeaders(error: TestError) {
  for (const field of ["message", "stack", "value"] as const) {
    if (error[field]) error[field] = error[field].replace(sensitiveHeader, "$1: [redacted]");
  }
  if (error.cause) redactRequestHeaders(error.cause);
}

// Playwright shares errors between reporters. The HTML report also retains
// failed steps when a test catches and replaces the original error.
export default class RedactRequestHeaders implements Reporter {
  onStepEnd(_test: TestCase, _result: TestResult, step: TestStep) {
    if (step.error) redactRequestHeaders(step.error);
  }

  onTestEnd(_test: TestCase, result: TestResult) {
    result.errors.forEach(redactRequestHeaders);
  }

  onError(error: TestError) {
    redactRequestHeaders(error);
  }
}
