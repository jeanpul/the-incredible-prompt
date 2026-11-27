#!/usr/bin/env node
// Generates the app of one prompt, following the mode declared in its entry.
//
//   npm run generate -- pocket-groovebox [options]
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { EFFORTS, EntryError, TOOLS_BY_MODE, loadEntry } from "./lib/entry.mjs";

const USAGE = `Usage: npm run generate -- <prompt-slug-or-folder> [options]

Options:
  --model <id>       Run with another model than the entry declares
  --tool <name>      Run with another tool than the entry declares
  --effort <level>   Effort level: ${EFFORTS.join(", ")} (default: entry, else the model's default)
  --budget <usd>     Spending cap for Claude Code runs (default: 10)
  --out <dir>        Where to write runs (default: runs/)
  --dry-run          Check the entry and show what would run, without calling any model
  -h, --help         Show this help`;

const log = (message) => console.error(`[tip] ${message}`);

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      model: { type: "string" },
      tool: { type: "string" },
      effort: { type: "string" },
      budget: { type: "string", default: "10" },
      out: { type: "string", default: "runs" },
      "dry-run": { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help || positionals.length !== 1) {
    console.error(USAGE);
    process.exit(values.help ? 0 : 2);
  }
  if (values.effort && !EFFORTS.includes(values.effort)) {
    throw new UsageError(`--effort must be one of: ${EFFORTS.join(", ")}`);
  }
  const budgetUsd = Number(values.budget);
  if (!(budgetUsd > 0)) throw new UsageError("--budget must be a positive number");

  const entry = loadEntry(resolvePromptDir(positionals[0]));
  const { mode } = entry.meta;
  const tool = values.tool ?? entry.meta.tool;
  if (!TOOLS_BY_MODE[mode].includes(tool)) {
    throw new UsageError(`--tool must be one of: ${TOOLS_BY_MODE[mode].join(", ")} in ${mode} mode`);
  }
  const model = values.model ?? entry.meta.model;
  const effort = values.effort ?? entry.meta.effort ?? null;

  log(`${entry.meta.title} by ${entry.meta.author}`);
  log(`${entry.category} (${entry.bytes} bytes) · ${tool} · ${model}${effort ? ` · effort ${effort}` : ""}`);
  if (model !== entry.meta.model) log(`model overridden: the entry declares ${entry.meta.model}`);
  if (tool !== entry.meta.tool) log(`tool overridden: the entry declares ${entry.meta.tool}`);

  if (values["dry-run"]) {
    log("dry run: the entry is valid, nothing was sent");
    return;
  }

  const startedAt = new Date();
  const stamp = startedAt.toISOString().replace(/[:.]/g, "-");
  const outDir = path.resolve(values.out, entry.slug, stamp);
  mkdirSync(outDir, { recursive: true });

  let result;
  if (tool === "claude-api") {
    const { runNoTools } = await import("./lib/no-tools.mjs");
    log("Sending the prompt once, with no tools…");
    result = await runNoTools({ entry, model, effort, outDir });
  } else {
    const { runClaudeCode } = await import("./lib/claude-code.mjs");
    result = await runClaudeCode({ entry, model, effort, budgetUsd, outDir, log });
  }
  const finishedAt = new Date();

  const run = {
    prompt: entry.slug,
    title: entry.meta.title,
    category: entry.category,
    mode,
    tool,
    declaredTool: entry.meta.tool,
    model: result.model,
    declaredModel: entry.meta.model,
    effort,
    extraTools: entry.meta["extra-tools"],
    promptBytes: entry.bytes,
    promptSha256: entry.sha256,
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationSeconds: Math.round((finishedAt - startedAt) / 1000),
    ...result,
  };
  writeFileSync(path.join(outDir, "run.json"), JSON.stringify(run, null, 2) + "\n");

  for (const warning of result.warnings) log(`warning: ${warning}`);
  log(`done in ${run.durationSeconds}s → ${path.relative(process.cwd(), outDir)}`);
  if (result.app) log(`app: ${path.relative(process.cwd(), path.join(outDir, result.app))}`);
  if (result.warnings.length) process.exitCode = 1;
}

// Accepts a folder path or just a slug: "pocket-groovebox" → prompts/pocket-groovebox.
function resolvePromptDir(arg) {
  if (existsSync(arg)) return arg;
  const bySlug = path.join("prompts", arg);
  return existsSync(bySlug) ? bySlug : arg;
}

class UsageError extends Error {}

main().catch((error) => {
  if (error instanceof EntryError) {
    log("the entry is not valid:");
    for (const problem of error.problems) log(`  - ${problem}`);
    process.exit(2);
  }
  if (error instanceof UsageError) {
    log(error.message);
    console.error(USAGE);
    process.exit(2);
  }
  if (error?.status === 401) {
    log("authentication failed: claude-api needs ANTHROPIC_API_KEY (or an `ant auth login` profile)");
    process.exit(1);
  }
  log(`error: ${error?.message ?? error}`);
  process.exit(1);
});
