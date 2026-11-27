// End-to-end tests: builds the front end, imports the fixture repository into
// a throwaway database and starts the real server on both ports.
import { defineConfig, devices } from "@playwright/test";
import { tmpdir } from "node:os";
import path from "node:path";

export const PORT = 3100;
export const DEMO_PORT = 3101;
export const SITE = `http://localhost:${PORT}`;
export const DEMO = `http://localhost:${DEMO_PORT}`;

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  outputDir: "../../test-results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { baseURL: SITE, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run build -w site/web && node site/api/src/import-cli.ts site/fixtures/repo && node site/api/src/server.ts",
    cwd: "../..",
    url: `${SITE}/api/facets`,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: "pipe",
    env: {
      TIP_DB: path.join(tmpdir(), "tip-e2e.db"),
      TIP_ROOT: "site/fixtures/repo",
      PORT: String(PORT),
      DEMO_PORT: String(DEMO_PORT),
      DEMO_ORIGIN: DEMO,
    },
  },
});
