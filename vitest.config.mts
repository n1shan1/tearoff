import { defineConfig } from "vitest/config";

// The day with random failures takes a second or two here, and longer on a busy or slow machine.
export default defineConfig({ test: { include: ["tests/**/*.test.ts"], testTimeout: 30_000 } });
