import assert from "node:assert/strict";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "vitest";
import { checkPublished } from "../scripts/check.mjs";
import { publish, PublishError, SCREENSHOT } from "../scripts/publish.mjs";
import { copyFixtureRepo, listFiles, makeRun } from "./helpers.mjs";

// Refusal cases never reach the screenshot.
const noScreenshot = () => assert.fail("the screenshot must not be taken");

async function refused(root, options, pattern) {
  const before = listFiles(path.join(root, "published"));
  await assert.rejects(publish({ root, screenshot: noScreenshot, ...options }), (error) => {
    assert.ok(error instanceof PublishError);
    assert.match(error.message, pattern);
    return true;
  });
  assert.deepEqual(listFiles(path.join(root, "published")), before, "published/ must be unchanged");
}

test("a prompt without runs asks to generate it first", async () => {
  await refused(copyFixtureRepo(), { slug: "todo-agent" }, /has no local run: run `npm run generate -- todo-agent` first/);
});

test("a run with warnings is refused and its warnings are named", async () => {
  const root = copyFixtureRepo();
  makeRun(root, "todo-agent", "2026-11-27T10-00-00-000Z", { warnings: ["the answer was cut at max_tokens"] });
  await refused(root, { slug: "todo-agent" }, /reported warnings[\s\S]*cut at max_tokens/);
});

test("a run without index.html is refused as not static", async () => {
  const root = copyFixtureRepo();
  makeRun(root, "todo-agent", "2026-11-27T10-00-00-000Z", { index: false, files: { "package.json": "{}" } });
  await refused(root, { slug: "todo-agent" }, /only static apps/);
});

test("a run of another version of the prompt is refused", async () => {
  const root = copyFixtureRepo();
  makeRun(root, "tiny-counter", "2026-11-27T10-00-00-000Z");
  appendFileSync(path.join(root, "prompts/tiny-counter/PROMPT.md"), "Make it blue.\n");
  await refused(root, { slug: "tiny-counter" }, /generated from another version of PROMPT.md/);
});

test("the most recent of several valid runs is published by default", async () => {
  const root = copyFixtureRepo();
  makeRun(root, "todo-agent", "2026-11-27T10-00-00-000Z");
  makeRun(root, "todo-agent", "2026-11-27T11-00-00-000Z");
  makeRun(root, "todo-agent", "2026-11-26T23-00-00-000Z");

  const result = await publish({ root, slug: "todo-agent", screenshot: (appDir, file) => appendFileSync(file, "png") });
  assert.equal(path.basename(result.runDir), "2026-11-27T11-00-00-000Z");
  assert.match(readFileSync(path.join(result.publishedDir, "app/index.html"), "utf8"), /2026-11-27T11-00-00-000Z/);
  assert.equal(JSON.parse(readFileSync(path.join(result.publishedDir, "run.json"), "utf8")).startedAt, "2026-11-27T11-00-00-000Z");
});

test("the latest run is checked unless a run folder is given", async () => {
  const root = copyFixtureRepo();
  makeRun(root, "todo-agent", "2026-11-27T10-00-00-000Z");
  makeRun(root, "todo-agent", "2026-11-27T11-00-00-000Z", { warnings: ["late run failed"] });
  await refused(root, { slug: "todo-agent" }, /late run failed/);

  let shot = null;
  const result = await publish({
    root,
    slug: "todo-agent",
    run: "2026-11-27T10-00-00-000Z",
    screenshot: (appDir, file) => {
      shot = appDir;
      appendFileSync(file, "png");
    },
  });
  assert.ok(shot);
  assert.match(readFileSync(path.join(result.publishedDir, "app/index.html"), "utf8"), /2026-11-27T10-00-00-000Z/);
});

function pngSize(file) {
  const png = readFileSync(file);
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

test("publishing copies the app and run.json and takes a 1280×800 screenshot", { timeout: 60_000 }, async () => {
  const root = copyFixtureRepo();
  makeRun(root, "todo-agent", "2026-11-27T10-00-00-000Z", {
    files: { "app.js": "console.log(1)", "node_modules/x/index.js": "", ".git/HEAD": "" },
  });
  await publish({ root, slug: "todo-agent" });

  const dir = path.join(root, "published/todo-agent");
  assert.deepEqual(listFiles(dir), ["app", "app/app.js", "app/index.html", "run.json", "screenshot.png"]);
  assert.deepEqual(pngSize(path.join(dir, "screenshot.png")), SCREENSHOT);
  assert.deepEqual(checkPublished(dir).problems, []);
});

test("republishing replaces every file of the previous app", { timeout: 60_000 }, async () => {
  const root = copyFixtureRepo();
  makeRun(root, "tiny-counter", "2026-11-27T10-00-00-000Z", { files: { "new.js": "" } });
  await publish({ root, slug: "tiny-counter" });

  const dir = path.join(root, "published/tiny-counter");
  assert.deepEqual(listFiles(dir), ["app", "app/index.html", "app/new.js", "run.json", "screenshot.png"]);
  assert.equal(existsSync(path.join(dir, "app/app.js")), false);
  assert.deepEqual(listFiles(path.join(root, "published")).filter((name) => name.startsWith(".")), []);
});
