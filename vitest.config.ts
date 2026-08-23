import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // harness/fixtures holds the *inputs* the agent proposes, not this repo's
    // own tests. Running them here would execute code against paths that only
    // exist once a plan is applied.
    include: ["tests/**/*.test.ts", "harness/**/*.test.ts"],
    exclude: ["harness/fixtures/**", "node_modules/**"],
    reporters: ["default"],
  },
});
