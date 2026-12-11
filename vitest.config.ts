import path from "node:path";
import { defineConfig } from "vitest/config";
import { APP_TIMEZONE } from "./src/lib/time/app-timezone";

// Tests run in the same timezone the server is pinned to in production
// (src/instrumentation.ts), so date math is tested the way it really runs.
process.env.TZ = APP_TIMEZONE;

// Minimal config for pure-logic unit tests (no DOM/rendering needed).
// Mirrors the "@/*" -> "./src/*" path alias from tsconfig.json.
export default defineConfig({
  test: {
    environment: "node",
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
