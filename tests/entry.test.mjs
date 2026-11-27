import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "vitest";
import { checkFolder } from "../scripts/check.mjs";
import { extractHtml } from "../scripts/lib/answer.mjs";
import { categoryName, parseFrontMatter, sizeOf } from "../scripts/lib/entry.mjs";

function promptFolder(slug, header, prompt = "Build an app.\n", extra = {}) {
  const dir = path.join(mkdtempSync(path.join(tmpdir(), "tip-")), slug);
  mkdirSync(dir);
  writeFileSync(path.join(dir, "PROMPT.md"), prompt);
  writeFileSync(path.join(dir, "README.md"), `---\n${header}\n---\n`);
  for (const [name, content] of Object.entries(extra)) writeFileSync(path.join(dir, name), content);
  return dir;
}

const VALID = "title: T\nauthor: a\nmode: no-tools\ntool: claude-code\nmodel: claude-opus-5-5";

test("sizes follow the byte limits", () => {
  assert.equal(sizeOf(1024), "1K");
  assert.equal(sizeOf(1025), "4K");
  assert.equal(sizeOf(16384), "16K");
  assert.equal(sizeOf(16385), "Open");
  assert.equal(categoryName("agentic+", "4K"), "TIP Agentic+ 4K");
});

test("the header parser reads values and lists", () => {
  const meta = parseFrontMatter("---\ntitle: \"A: B\"\nextra-tools:\n  - web-search\n  - web-fetch\nmodel: m # comment\n---\n# body");
  assert.deepEqual(meta, { title: "A: B", "extra-tools": ["web-search", "web-fetch"], model: "m" });
  assert.equal(parseFrontMatter("# no header"), null);
});

test("HTML is extracted from bare or fenced answers", () => {
  assert.equal(extractHtml("<!DOCTYPE html><p>x</p>").warning, undefined);
  const fenced = extractHtml("Here:\n```html\n<!doctype html>\n```\n");
  assert.equal(fenced.html, "<!doctype html>\n");
  assert.ok(fenced.warning);
  assert.equal(extractHtml("no html").html, null);
});

test("a valid folder passes", () => {
  assert.deepEqual(checkFolder(promptFolder("good-one", VALID, "x", { "shot.png": "" })).problems, []);
});

test("invalid folders are reported", () => {
  assert.match(checkFolder(promptFolder("Bad_Name", VALID)).problems.join(), /kebab-case/);
  assert.match(checkFolder(promptFolder("extra", VALID, "x", { "data.json": "{}" })).problems.join(), /unexpected file/);
  assert.match(checkFolder(promptFolder("empty", VALID, "  \n")).problems.join(), /empty/);
  assert.match(
    checkFolder(promptFolder("wrong-tool", VALID.replace("no-tools", "agentic").replace("claude-code", "claude-api"))).problems.join(),
    /not supported in agentic mode/,
  );
  assert.match(
    checkFolder(promptFolder("db", VALID.replace("no-tools", "agentic+") + "\nextra-tools:\n  - postgresql")).problems.join(),
    /does not support these extra tools/,
  );
});
