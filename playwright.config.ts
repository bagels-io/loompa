import { defineConfig, devices } from "@playwright/test";

// Runs against a built app on this project's test port, started here unless one is
// already running:  npm run build && npm run test:e2e
// BASE_URL points it somewhere else. One worker: bagels-dev runs one headless browser at a time.
const port = Number(process.env.PORT ?? "3292");

export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: process.env.BASE_URL ?? `http://localhost:${port}`, trace: "retain-on-failure" },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: `npx next start -p ${port}`,
        url: `http://localhost:${port}/up`,
        reuseExistingServer: true,
        // A throwaway database, so tests never touch real data.
        env: { DATA_DIR: "test-results/data", GATE: "none" },
      },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], browserName: "chromium" } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
});
