import { defineConfig, devices } from "@playwright/test";

// The tests need an EMPTY database, since they start from first-run setup.
// On your own computer: npm run e2e:up, npm run test:e2e, npm run e2e:down.
const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3110";

export default defineConfig({
  testDir: "./e2e",
  // One story told in order, so one worker and no retries.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Pixel 7"],
    baseURL,
    // Set PW_CHANNEL=msedge to use an installed browser instead of downloading one.
    channel: process.env.PW_CHANNEL || undefined,
    trace: "retain-on-failure",
  },
  // In CI the built app is started here; locally it runs in Docker.
  webServer: process.env.CI
    ? { command: "npx next start -p 3110", url: `${baseURL}/api/health`, timeout: 120_000 }
    : undefined,
});
