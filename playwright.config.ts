import { defineConfig, devices } from "@playwright/test";

const BASE = process.env.BASE;
export default defineConfig({
  testDir: "e2e", timeout: 45_000, fullyParallel: true, workers: 3, retries: 0, reporter: "line",
  use: { baseURL: BASE ?? "http://localhost:3012", trace: "retain-on-failure" },
  webServer: BASE ? undefined : { command: "node scripts/serve.mjs 3012", url: "http://localhost:3012", reuseExistingServer: true },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }, { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 } } }],
});
