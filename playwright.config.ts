import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 3000);
const localBaseURL = `http://127.0.0.1:${PORT}`;
const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL?.trim();
const vercelAutomationBypassSecret =
  process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim() || null;
const baseURL = externalBaseURL || localBaseURL;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  workers: 1,
  reporter: [
    // Redact transport errors before the list and HTML reporters read them.
    [require.resolve("./tests/e2e/helpers/redact-request-headers.ts")],
    ["list"],
    ["html", { open: "never" }],
  ],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    extraHTTPHeaders: vercelAutomationBypassSecret
      ? {
          "x-vercel-protection-bypass": vercelAutomationBypassSecret,
          "x-vercel-set-bypass-cookie": "true",
        }
      : undefined,
  },
  webServer: externalBaseURL
    ? undefined
    : {
        // Build is executed before Playwright launches; keep web server startup fast.
        command: `npx next start --hostname 127.0.0.1 --port ${PORT}`,
        env: {
          NEXUSDASH_TEST_RLS_CONTEXT: "enabled",
          ...(process.env.PLAYWRIGHT_APP_DATABASE_URL
            ? { DATABASE_URL: process.env.PLAYWRIGHT_APP_DATABASE_URL }
            : {}),
        },
        url: `${localBaseURL}/api/health/live`,
        timeout: 180_000,
        reuseExistingServer: !process.env.CI,
      },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
