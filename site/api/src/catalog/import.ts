// Loads the catalog from a repository folder (prompts/ and published/) into
// the database. The repository stays the source of truth: each import
// replaces the whole catalog in one transaction.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { checkFolder, checkPublished } from "../../../../scripts/check.mjs";
import type { Db } from "../db/index.ts";
import { prompts } from "../db/schema.ts";

type Row = typeof prompts.$inferInsert;

export interface Problem {
  slug: string;
  problems: string[];
}

export interface ImportReport {
  imported: string[];
  skipped: Problem[];
  ignoredApps: Problem[];
}

function subfolders(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => statSync(path.join(dir, name)).isDirectory())
    .sort();
}

// The entry's README.md without its YAML header.
export function entryDescription(readme: string): string {
  return readme.replace(/^---\r?\n[\s\S]*?\r?\n---[ \t]*(\r?\n|$)/, "").replace(/^\s*\n/, "");
}

export function readCatalog(root: string): { rows: Row[]; report: ImportReport } {
  const promptsDir = path.join(root, "prompts");
  if (!existsSync(promptsDir)) throw new Error(`no prompts/ folder in ${root}`);

  const report: ImportReport = { imported: [], skipped: [], ignoredApps: [] };
  const rows = new Map<string, Row>();
  for (const slug of subfolders(promptsDir)) {
    const dir = path.join(promptsDir, slug);
    const { entry, problems } = checkFolder(dir);
    if (problems.length || !entry) {
      report.skipped.push({ slug, problems });
      continue;
    }
    rows.set(slug, {
      slug,
      title: entry.meta.title,
      author: entry.meta.author,
      mode: entry.meta.mode,
      size: entry.size,
      category: entry.category,
      tool: entry.meta.tool,
      model: entry.meta.model,
      effort: entry.meta.effort ?? null,
      extraTools: entry.meta["extra-tools"],
      promptText: entry.prompt,
      promptBytes: entry.bytes,
      promptSha256: entry.sha256,
      description: entryDescription(readFileSync(path.join(dir, "README.md"), "utf8")),
      hasApp: false,
    });
  }

  const publishedDir = path.join(root, "published");
  for (const slug of subfolders(publishedDir)) {
    const row = rows.get(slug);
    if (!row) {
      report.ignoredApps.push({ slug, problems: ["its prompt is missing or was skipped"] });
      continue;
    }
    const { run, problems } = checkPublished(path.join(publishedDir, slug), promptsDir);
    if (problems.length) {
      report.ignoredApps.push({ slug, problems });
      continue;
    }
    Object.assign(row, {
      hasApp: true,
      runTool: run.tool ?? null,
      runModel: run.model ?? null,
      runClaudeCodeVersion: run.claudeCodeVersion ?? null,
      runStartedAt: run.startedAt ?? null,
      runDurationSeconds: run.durationSeconds ?? null,
      runCostUsd: run.costUsd ?? null,
    });
  }

  report.imported = [...rows.keys()];
  return { rows: [...rows.values()], report };
}

export function importCatalog(db: Db, root: string): ImportReport {
  const { rows, report } = readCatalog(root);
  db.transaction((tx) => {
    tx.delete(prompts).run();
    for (const row of rows) tx.insert(prompts).values(row).run();
  });
  return report;
}
