import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4173",
    launchOptions: { executablePath: process.env.BROWSER_PATH || undefined },
    reducedMotion: "reduce",
  },
  webServer: { command: "node serve.mjs", url: "http://127.0.0.1:4173" },
});
