import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const FIXTURE_REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site/fixtures/repo");

// A throwaway copy of the fixture repository that a test may change.
export function copyFixtureRepo() {
  const root = path.join(mkdtempSync(path.join(tmpdir(), "tip-repo-")), "repo");
  cpSync(FIXTURE_REPO, root, { recursive: true });
  return root;
}

// Writes a run of a fixture prompt to <root>/runs/<slug>/<name>/, as
// `npm run generate` would.
export function makeRun(root, slug, name, { warnings = [], index = true, sha256, files = {} } = {}) {
  const dir = path.join(root, "runs", slug, name);
  mkdirSync(path.join(dir, "app"), { recursive: true });
  if (index) writeFileSync(path.join(dir, "app", "index.html"), `<!doctype html><title>${name}</title><h1>${name}</h1>`);
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, "app", file)), { recursive: true });
    writeFileSync(path.join(dir, "app", file), content);
  }
  const promptSha256 = sha256 ?? createHash("sha256").update(readFileSync(path.join(root, "prompts", slug, "PROMPT.md"))).digest("hex");
  writeFileSync(
    path.join(dir, "run.json"),
    JSON.stringify({ prompt: slug, tool: "claude-code", model: "claude-opus-5-5", promptSha256, startedAt: name, durationSeconds: 1, warnings }),
  );
  return dir;
}

// Every file under dir, relative to it, to compare folders before and after.
export function listFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true }).map(String).sort();
}
