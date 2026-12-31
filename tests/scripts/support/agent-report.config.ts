import { defineConfig } from "@playwright/test";
import config from "../../../playwright.config";

export default defineConfig({
  ...config,
  testDir: ".",
  testMatch: "agent-report.spec.ts",
  webServer: undefined,
  retries: 1,
});
