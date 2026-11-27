#!/usr/bin/env node
// Checks every prompt folder and every published app (or the prompt folders
// given) without calling any model.
//
//   npm run check                       all prompts and published apps
//   npm run check -- prompts/a prompts/b
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { checkExtraTools } from "./lib/claude-code.mjs";
import { EntryError, loadEntry } from "./lib/entry.mjs";

const PROMPTS_DIR = "prompts";
const PUBLISHED_DIR = "published";
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// Besides PROMPT.md and README.md, a folder may hold media for its entry.
const MEDIA = /\.(png|jpe?g|gif|webp|svg|mp4|webm)$/i;

/** @param {string} dir @returns {{ slug: string, entry: import("./lib/entry.mjs").Entry | null, problems: string[] }} */
export function checkFolder(dir) {
  const problems = [];
  const slug = path.basename(dir);
  if (!SLUG.test(slug)) problems.push(`folder name "${slug}" must be lowercase-kebab-case`);

  for (const name of readdirSync(dir)) {
    if (name === "PROMPT.md" || name === "README.md") continue;
    const isFile = statSync(path.join(dir, name)).isFile();
    if (!isFile || !MEDIA.test(name)) {
      problems.push(`unexpected ${isFile ? "file" : "folder"} "${name}" (only PROMPT.md, README.md and media files)`);
    }
  }

  /** @type {import("./lib/entry.mjs").Entry | null} */
  let entry = null;
  try {
    entry = loadEntry(dir);
    if (!entry.prompt.trim()) problems.push("PROMPT.md is empty");
    if (entry.prompt.includes("�")) problems.push("PROMPT.md is not valid UTF-8 text");
    if (entry.meta.mode === "agentic+") checkExtraTools(entry.meta["extra-tools"]);
  } catch (error) {
    problems.push(...(error instanceof EntryError ? error.problems : [error.message]));
  }
  return { slug, entry, problems };
}

// Checks published/<slug>/: it matches a prompt folder, holds app/index.html,
// run.json and screenshot.png, and was generated from the current PROMPT.md.
/** @param {string} dir @param {string} [promptsDir] @returns {{ slug: string, run: any, problems: string[] }} */
export function checkPublished(dir, promptsDir = path.join(path.dirname(path.resolve(dir)), "..", PROMPTS_DIR)) {
  const problems = [];
  const slug = path.basename(dir);
  const promptDir = path.join(promptsDir, slug);
  if (!existsSync(path.join(promptDir, "PROMPT.md"))) {
    problems.push(`no prompt folder ${path.join(PROMPTS_DIR, slug)}: remove this published app or restore its prompt`);
  }
  for (const file of ["app/index.html", "run.json", "screenshot.png"]) {
    if (!existsSync(path.join(dir, file))) problems.push(`missing ${file}`);
  }

  let run = null;
  if (existsSync(path.join(dir, "run.json"))) {
    try {
      run = JSON.parse(readFileSync(path.join(dir, "run.json"), "utf8"));
    } catch (error) {
      problems.push(`run.json is not valid JSON: ${error.message}`);
    }
  }
  if (run) {
    if (run.warnings?.length) problems.push(`run.json lists warnings: ${run.warnings.join("; ")}`);
    if (existsSync(path.join(promptDir, "PROMPT.md"))) {
      const sha256 = createHash("sha256").update(readFileSync(path.join(promptDir, "PROMPT.md"))).digest("hex");
      if (run.promptSha256 !== sha256) {
        problems.push(`PROMPT.md changed since this app was published: republish it with npm run publish -- ${slug}`);
      }
    }
  }
  return { slug, run, problems };
}

function subfolders(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .map((name) => path.join(dir, name))
    .filter((d) => statSync(d).isDirectory())
    .sort();
}

function report(label, results, describe) {
  let failed = 0;
  for (const result of results) {
    if (result.problems.length) {
      failed++;
      console.log(`✗ ${result.slug}`);
      for (const problem of result.problems) console.log(`    - ${problem}`);
    } else {
      console.log(`✓ ${result.slug}  ${describe(result)}`);
    }
  }
  console.log(`\n${results.length - failed}/${results.length} ${label} valid\n`);
  return failed;
}

function main() {
  const args = process.argv.slice(2);
  const prompts = (args.length ? args.sort() : subfolders(PROMPTS_DIR)).map(checkFolder);
  let failed = report("prompts", prompts, ({ entry }) => `${entry.category} (${entry.bytes} bytes) · ${entry.meta.tool} · ${entry.meta.model}`);

  if (!args.length) {
    const published = subfolders(PUBLISHED_DIR).map((dir) => checkPublished(dir));
    failed += report("published apps", published, ({ run }) => `${run.tool} · ${run.model} · ${run.startedAt}`);
  }
  if (failed) process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) main();
