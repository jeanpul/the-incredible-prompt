import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

// The catalog: one row per valid prompt entry. Rebuilt from the repository by
// the import, which only deletes and inserts rows of this table.
export const prompts = sqliteTable("prompts", {
  slug: text("slug").primaryKey(),
  title: text("title").notNull(),
  author: text("author").notNull(),
  mode: text("mode").notNull(),
  size: text("size").notNull(),
  category: text("category").notNull(),
  tool: text("tool").notNull(),
  model: text("model").notNull(),
  effort: text("effort"),
  extraTools: text("extra_tools", { mode: "json" }).$type<string[]>().notNull(),
  promptText: text("prompt_text").notNull(),
  promptBytes: integer("prompt_bytes").notNull(),
  promptSha256: text("prompt_sha256").notNull(),
  description: text("description").notNull(),
  hasApp: integer("has_app", { mode: "boolean" }).notNull(),
  runTool: text("run_tool"),
  runModel: text("run_model"),
  runClaudeCodeVersion: text("run_claude_code_version"),
  runStartedAt: text("run_started_at"),
  runDurationSeconds: integer("run_duration_seconds"),
  runCostUsd: real("run_cost_usd"),
});

export type PromptRow = typeof prompts.$inferSelect;
