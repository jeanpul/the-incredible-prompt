import assert from "node:assert/strict";
import { appendFileSync, cpSync, rmSync } from "node:fs";
import path from "node:path";
import { test } from "vitest";
import { checkPublished } from "../scripts/check.mjs";
import { copyFixtureRepo } from "./helpers.mjs";

test("a published app made from the current prompt is valid", () => {
  const root = copyFixtureRepo();
  const result = checkPublished(path.join(root, "published/tiny-counter"));
  assert.deepEqual(result.problems, []);
  assert.equal(result.run.tool, "claude-api");
});

test("a published app without prompt folder is an orphan", () => {
  const root = copyFixtureRepo();
  cpSync(path.join(root, "published/tiny-counter"), path.join(root, "published/old-prompt"), { recursive: true });
  assert.match(checkPublished(path.join(root, "published/old-prompt")).problems.join(), /no prompt folder prompts\/old-prompt/);
});

test("a published app with a missing file is reported", () => {
  const root = copyFixtureRepo();
  rmSync(path.join(root, "published/tiny-counter/screenshot.png"));
  assert.match(checkPublished(path.join(root, "published/tiny-counter")).problems.join(), /missing screenshot.png/);
});

test("a prompt edited after publishing asks for a republish", () => {
  const root = copyFixtureRepo();
  appendFileSync(path.join(root, "prompts/tiny-counter/PROMPT.md"), "Make it blue.\n");
  assert.match(
    checkPublished(path.join(root, "published/tiny-counter")).problems.join(),
    /PROMPT.md changed since this app was published: republish it/,
  );
});
