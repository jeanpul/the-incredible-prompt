import { openDb } from "../src/db/index.ts";
import { importCatalog } from "../src/catalog/import.ts";
export { copyFixtureRepo, FIXTURE_REPO, makeRun } from "../../../tests/helpers.mjs";

export function catalogOf(root: string) {
  const db = openDb(":memory:");
  const report = importCatalog(db, root);
  return { db, report };
}

export const DEMO_ORIGIN = "http://demo.test";
