import { defineConfig } from "@playwright/test";

const port = process.env.E2E_PORT || "8790";
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm run build:app && npx tsx e2e/serve.ts",
    url: baseURL,
    // Never attach to a server that is already running: it may hold real reviews.
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
