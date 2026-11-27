import { readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { importCatalog } from "../src/catalog/import.ts";
import { prompts } from "../src/db/schema.ts";
import { catalogOf, copyFixtureRepo, FIXTURE_REPO } from "./helpers.ts";

const all = (db: ReturnType<typeof catalogOf>["db"]) => db.select().from(prompts).orderBy(prompts.slug).all();

test("prompts with and without a published app are imported", () => {
  const { db, report } = catalogOf(FIXTURE_REPO);
  expect(report.imported).toEqual(["markdown-trap", "tiny-counter", "todo-agent"]);
  expect(report.skipped).toEqual([]);

  const [trap, counter, todo] = all(db);
  expect(counter).toMatchObject({
    category: "TIP No-Tools 1K",
    tool: "claude-api",
    promptText: readFileSync(path.join(FIXTURE_REPO, "prompts/tiny-counter/PROMPT.md"), "utf8"),
    promptBytes: 119,
    hasApp: true,
    runTool: "claude-api",
    runModel: "claude-opus-5-5",
    runStartedAt: "2026-11-27T09:00:00.000Z",
    runDurationSeconds: 42,
    runCostUsd: 0.0123,
  });
  expect(todo).toMatchObject({ category: "TIP Agentic 1K", effort: "high", extraTools: [], hasApp: false, runTool: null });
  expect(trap.category).toBe("TIP No-Tools 4K");
});

test("the stored description has no header", () => {
  const { db } = catalogOf(FIXTURE_REPO);
  const counter = all(db).find((p) => p.slug === "tiny-counter")!;
  expect(counter.description.startsWith("# Tiny Counter")).toBe(true);
  expect(counter.description).not.toContain("mode:");
});

test("an invalid entry is skipped with its reason and its published app is ignored", () => {
  const root = copyFixtureRepo();
  const readme = path.join(root, "prompts/tiny-counter/README.md");
  writeFileSync(readme, readFileSync(readme, "utf8").replace("mode: no-tools\n", ""));

  const { db, report } = catalogOf(root);
  expect(all(db).map((p) => p.slug)).toEqual(["markdown-trap", "todo-agent"]);
  expect(report.skipped).toEqual([{ slug: "tiny-counter", problems: [expect.stringContaining('"mode" is required')] }]);
  expect(report.ignoredApps.map((a) => a.slug)).toEqual(["tiny-counter"]);
});

test("a removed prompt disappears from the catalog", () => {
  const root = copyFixtureRepo();
  const { db } = catalogOf(root);
  rmSync(path.join(root, "prompts/todo-agent"), { recursive: true });
  importCatalog(db, root);
  expect(all(db).map((p) => p.slug)).toEqual(["markdown-trap", "tiny-counter"]);
});

test("importing twice gives the same catalog", () => {
  const { db } = catalogOf(FIXTURE_REPO);
  const first = all(db);
  importCatalog(db, FIXTURE_REPO);
  expect(all(db)).toEqual(first);
});

test("a failing import leaves the previous catalog unchanged", () => {
  const { db } = catalogOf(FIXTURE_REPO);
  const before = all(db);

  expect(() => importCatalog(db, "/does/not/exist")).toThrow(/no prompts\/ folder/);
  expect(all(db)).toEqual(before);

  // A failure in the middle of the transaction rolls back the deletes too.
  db.$client.exec("create trigger fail before insert on prompts when new.slug = 'todo-agent' begin select raise(abort, 'boom'); end");
  expect(() => importCatalog(db, FIXTURE_REPO)).toThrow(/boom/);
  expect(all(db)).toEqual(before);
});
