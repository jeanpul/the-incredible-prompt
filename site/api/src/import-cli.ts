// npm run site:import [-- <repository folder>]
// Rebuilds the site's database from the repository (its root by default).
import path from "node:path";
import { importCatalog } from "./catalog/import.ts";
import { openDb } from "./db/index.ts";
import { REPO_ROOT } from "./paths.ts";

const root = path.resolve(process.argv[2] ?? process.env.TIP_ROOT ?? REPO_ROOT);
const db = openDb();
const report = importCatalog(db, root);
db.$client.close();

console.log(`Imported ${report.imported.length} prompt(s) from ${root}: ${report.imported.join(", ") || "none"}`);
for (const { slug, problems } of report.skipped) {
  console.log(`✗ skipped prompt ${slug}:\n    - ${problems.join("\n    - ")}`);
}
for (const { slug, problems } of report.ignoredApps) {
  console.log(`✗ ignored published app ${slug}:\n    - ${problems.join("\n    - ")}`);
}
