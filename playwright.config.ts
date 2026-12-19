import { defineConfig } from "@playwright/test";

const database = process.env.E2E_DATABASE_URL;
if (!database) throw new Error("Set E2E_DATABASE_URL to an isolated test database.");

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3314", channel: "chrome" },
  webServer: {
    command: "pnpm db:migrate && pnpm dev --hostname 127.0.0.1 --port 3314",
    env: {
      APP_MODE: "local", DATABASE_URL: database, MODEL_BASE_URL: "http://127.0.0.1:55440/v1", MODEL_NAME: "test",
      MODEL_API_KEY: "", MODEL_SETTINGS_ID: "", MODEL_ENDPOINT_NETWORK: "local",
    },
    url: "http://127.0.0.1:3314",
  },
});
