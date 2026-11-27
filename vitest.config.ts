import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "scripts",
          environment: "node",
          include: ["tests/**/*.test.{mjs,ts}"],
        },
      },
      "site/api",
      "site/web",
    ],
  },
});
