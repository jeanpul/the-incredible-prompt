#!/usr/bin/env node
// npm run site:dev
// Imports the catalog, then runs the API (restarted on change) and the Vite
// dev server together. Stops both on Ctrl+C or when one of them exits.
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const VITE = path.join(path.dirname(createRequire(import.meta.url).resolve("vite/package.json")), "bin/vite.js");

const imported = spawnSync(process.execPath, ["site/api/src/import-cli.ts"], { stdio: "inherit" });
if (imported.status !== 0) process.exit(imported.status ?? 1);

const children = [
  spawn(process.execPath, ["--watch-path=site/api/src", "--watch-path=scripts", "site/api/src/server.ts"], { stdio: "inherit" }),
  spawn(process.execPath, [VITE], { cwd: "site/web", stdio: "inherit" }),
];

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill("SIGTERM");
  process.exitCode = code;
}
for (const child of children) child.on("exit", (code) => stop(code ?? 0));
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
