import { defineConfig } from "@playwright/test";
import { config } from "dotenv";

config({ path: ".env.test", quiet: true });

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) throw new Error("Set TEST_DATABASE_URL to a dedicated PostgreSQL test database in .env.test or your shell.");

const accessCode = "checkins-browser-test";
const baseURL = "http://localhost:3210";
process.env.TEST_DEMO_ACCESS_CODE = accessCode;

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: { baseURL, browserName: "chromium", trace: "retain-on-failure" },
  webServer: {
    command: "npm run db:migrate && npm run db:seed && npm run build && npm run start -- --hostname localhost --port 3210",
    url: baseURL,
    timeout: 120_000,
    env: {
      DATABASE_URL: databaseUrl,
      DEMO_ACCESS_CODE: accessCode,
      SESSION_SECRET: "checkins-playwright-session-secret-only",
      GEMINI_API_KEY: "",
    },
  },
});
