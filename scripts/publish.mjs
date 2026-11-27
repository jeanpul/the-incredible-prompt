#!/usr/bin/env node
// Publishes a local run of a prompt as its reference app, for the site:
// copies the app and its run.json into published/<slug>/ and takes a
// screenshot of the app. Only maintainers publish; the result is committed.
//
//   npm run publish -- <slug>               the most recent run
//   npm run publish -- <slug> <run-folder>  a chosen run (folder name or path)
import { createHash } from "node:crypto";
import { cpSync, createReadStream, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { checkFolder } from "./check.mjs";
import { contentType, resolveAppFile, SANDBOX_CSP } from "./lib/static.mjs";

export const SCREENSHOT = { width: 1280, height: 800 };
const RENDER_DELAY_MS = 1500;
const SIZE_WARNING_BYTES = 5 * 1024 * 1024;
const SKIPPED = new Set(["node_modules", ".git"]);

export class PublishError extends Error {}

// Picks the run to publish and checks it. Throws PublishError with the reason.
export function selectRun({ root, slug, run }) {
  const promptDir = path.join(root, "prompts", slug);
  if (!existsSync(promptDir)) throw new PublishError(`no prompt folder prompts/${slug}`);
  const { entry, problems } = checkFolder(promptDir);
  if (problems.length) throw new PublishError(`the entry of ${slug} is invalid:\n  - ${problems.join("\n  - ")}`);

  const runsDir = path.join(root, "runs", slug);
  let runDir;
  if (run) {
    runDir = [run, path.join(runsDir, run)].find((dir) => existsSync(path.join(dir, "run.json")));
    if (!runDir) throw new PublishError(`no run.json in ${run} or ${path.join("runs", slug, run)}`);
  } else {
    const runs = existsSync(runsDir)
      ? readdirSync(runsDir).filter((name) => existsSync(path.join(runsDir, name, "run.json"))).sort()
      : [];
    if (!runs.length) throw new PublishError(`${slug} has no local run: run \`npm run generate -- ${slug}\` first`);
    runDir = path.join(runsDir, runs.at(-1));
  }

  const info = JSON.parse(readFileSync(path.join(runDir, "run.json"), "utf8"));
  if (info.warnings?.length) {
    throw new PublishError(`this run reported warnings, so it cannot be published:\n  - ${info.warnings.join("\n  - ")}`);
  }
  if (!existsSync(path.join(runDir, "app"))) throw new PublishError("this run has no app/ folder");
  if (!existsSync(path.join(runDir, "app", "index.html"))) {
    throw new PublishError("app/index.html is missing: only static apps, with an index.html at the root of app/, can be published");
  }
  if (info.promptSha256 !== entry.sha256) {
    throw new PublishError(`this run was generated from another version of PROMPT.md: run \`npm run generate -- ${slug}\` again`);
  }
  return { runDir: path.resolve(runDir), run: info };
}

function copyApp(from, to, notes) {
  cpSync(from, to, {
    recursive: true,
    filter: (source) => {
      if (SKIPPED.has(path.basename(source))) return false;
      if (lstatSync(source).isSymbolicLink()) {
        notes.push(`skipped the symbolic link ${path.relative(from, source)}`);
        return false;
      }
      return true;
    },
  });
}

function folderBytes(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile())
    .reduce((sum, item) => sum + statSync(path.join(item.parentPath, item.name)).size, 0);
}

// Serves appDir on a random localhost port, with the same sandbox header as
// the site's demo server.
function serveApp(appDir) {
  const server = createServer((req, res) => {
    const file = resolveAppFile(appDir, new URL(req.url, "http://localhost").pathname.slice(1));
    res.setHeader("Content-Security-Policy", SANDBOX_CSP);
    if (req.method !== "GET" || !file) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "Content-Type": contentType(file) });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

export async function takeScreenshot(appDir, file) {
  const { chromium } = await import("@playwright/test");
  const server = await serveApp(appDir);
  let browser;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport: SCREENSHOT });
    await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: "load" });
    await page.waitForTimeout(RENDER_DELAY_MS);
    await page.screenshot({ path: file });
  } finally {
    await browser?.close();
    server.close();
  }
}

// Publishes a run into published/<slug>/. published/ is left unchanged when
// any step fails.
export async function publish({ root = process.cwd(), slug, run, screenshot = takeScreenshot }) {
  const selected = selectRun({ root, slug, run });
  const publishedDir = path.join(root, "published");
  const target = path.join(publishedDir, slug);
  mkdirSync(publishedDir, { recursive: true });

  const suffix = `${process.pid}-${Date.now()}`;
  const temp = path.join(publishedDir, `.publish-${slug}-${suffix}`);
  const old = path.join(publishedDir, `.old-${slug}-${suffix}`);
  const notes = [];
  try {
    copyApp(path.join(selected.runDir, "app"), path.join(temp, "app"), notes);
    cpSync(path.join(selected.runDir, "run.json"), path.join(temp, "run.json"));
    await screenshot(path.join(temp, "app"), path.join(temp, "screenshot.png"));

    const bytes = folderBytes(temp);
    if (bytes > SIZE_WARNING_BYTES) {
      notes.push(`the published app weighs ${(bytes / 1024 / 1024).toFixed(1)} MB: it will make the repository grow`);
    }

    if (existsSync(target)) renameSync(target, old);
    try {
      renameSync(temp, target);
    } catch (error) {
      if (existsSync(old)) renameSync(old, target);
      throw error;
    }
    rmSync(old, { recursive: true, force: true });
    return { publishedDir: target, runDir: selected.runDir, run: selected.run, bytes, notes };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

async function main() {
  const [slug, run] = process.argv.slice(2);
  if (!slug || slug === "--help" || slug === "-h") {
    console.log("usage: npm run publish -- <slug> [run-folder]");
    process.exitCode = slug ? 0 : 2;
    return;
  }
  try {
    const result = await publish({ slug, run });
    for (const note of result.notes) console.log(`! ${note}`);
    const sha = createHash("sha256").update(readFileSync(path.join(result.publishedDir, "screenshot.png"))).digest("hex").slice(0, 12);
    console.log(`✓ published ${path.relative(process.cwd(), result.runDir)} to published/${slug}/ (screenshot ${sha})`);
    console.log(`  Look at published/${slug}/screenshot.png, then commit published/${slug}/.`);
  } catch (error) {
    if (!(error instanceof PublishError)) throw error;
    console.error(`✗ cannot publish ${slug}: ${error.message}`);
    process.exitCode = 1;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
