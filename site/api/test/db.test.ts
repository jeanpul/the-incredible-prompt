import { expect, test } from "vitest";
import { openDb } from "../src/db/index.ts";

test("migrating an empty database creates the prompts table", () => {
  const db = openDb(":memory:");
  const columns = db.$client.prepare("select name from pragma_table_info('prompts')").all() as { name: string }[];
  expect(columns.map((c) => c.name)).toEqual(expect.arrayContaining(["slug", "category", "prompt_text", "has_app", "run_cost_usd"]));
});
