// Runs a prompt once through Claude Code, non-interactively, inside a Docker
// container whose /app directory starts empty. Used for every mode:
//   no-tools  → all tools off, the answer is the app
//   agentic   → built-in tools, web tools off
//   agentic+  → built-in tools, plus the extra tools the entry declares
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { saveAnswer } from "./answer.mjs";

// Pinned so that every run of a prompt uses the same agent.
export const CLAUDE_CODE_VERSION = "2.1.332";
const IMAGE = `tip-agentic:${CLAUDE_CODE_VERSION}`;
const DOCKER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docker/agentic");

const WEB_TOOLS = ["WebSearch", "WebFetch"];
const EXTRA_TOOLS = {
  "web-search": ["WebSearch"],
  "web-fetch": ["WebFetch"],
};
export const SUPPORTED_EXTRA_TOOLS = Object.keys(EXTRA_TOOLS);

// An API key is used when present, else a Claude subscription token.
const AUTH_VARS = [
  { name: "ANTHROPIC_API_KEY", auth: "api-key" },
  { name: "CLAUDE_CODE_OAUTH_TOKEN", auth: "oauth" },
];

export function checkExtraTools(extraTools) {
  const unknown = extraTools.filter((tool) => !EXTRA_TOOLS[tool]);
  if (unknown.length) {
    throw new Error(
      `the runner does not support these extra tools yet: ${unknown.join(", ")} ` +
        `(supported: ${SUPPORTED_EXTRA_TOOLS.join(", ")})`,
    );
  }
}

export function claudeArgs({ mode, extraTools, model, effort, budgetUsd }) {
  let tools;
  if (mode === "no-tools") {
    tools = ["--tools", ""];
  } else {
    const allowed = new Set(mode === "agentic+" ? extraTools.flatMap((t) => EXTRA_TOOLS[t]) : []);
    const denied = WEB_TOOLS.filter((tool) => !allowed.has(tool));
    tools = denied.length ? ["--disallowed-tools", denied.join(",")] : [];
  }
  return [
    "--print",
    "--safe-mode", // no CLAUDE.md, skills, plugins, hooks or custom agents
    "--strict-mcp-config", // no MCP servers
    "--permission-mode", "bypassPermissions", // the container is the sandbox
    "--no-session-persistence",
    "--output-format", "json",
    "--model", model,
    ...(effort ? ["--effort", effort] : []),
    ...(budgetUsd ? ["--max-budget-usd", String(budgetUsd)] : []),
    ...tools,
  ];
}

export function ensureImage({ log }) {
  if (spawnSync("docker", ["version"], { stdio: "ignore" }).status !== 0) {
    throw new Error("Docker is required to run Claude Code, and it is not running or not installed");
  }
  if (spawnSync("docker", ["image", "inspect", IMAGE], { stdio: "ignore" }).status === 0) return;

  log(`Building the ${IMAGE} image (first run only)…`);
  const build = spawnSync(
    "docker",
    ["build", "--build-arg", `CLAUDE_CODE_VERSION=${CLAUDE_CODE_VERSION}`, "-t", IMAGE, DOCKER_DIR],
    { stdio: "inherit" },
  );
  if (build.status !== 0) throw new Error(`docker build failed for ${IMAGE}`);
}

export async function runClaudeCode({ entry, model, effort, budgetUsd, outDir, log }) {
  const credential = AUTH_VARS.find(({ name }) => process.env[name]);
  if (!credential) {
    throw new Error(`Claude Code needs ${AUTH_VARS.map((v) => v.name).join(" or ")} in the environment`);
  }
  const mode = entry.meta.mode;
  checkExtraTools(entry.meta["extra-tools"]);
  ensureImage({ log });

  const appDir = path.join(outDir, "app");
  mkdirSync(appDir, { recursive: true });

  const uid = process.getuid?.();
  const gid = process.getgid?.();
  const args = [
    "run", "--rm",
    "--cap-drop", "ALL",
    "--security-opt", "no-new-privileges",
    ...(uid !== undefined ? ["--user", `${uid}:${gid}`] : []),
    "-e", credential.name,
    "-v", `${entry.promptPath}:/tip/PROMPT.md:ro`,
    "-v", `${appDir}:/app`,
    "-v", `${outDir}:/tip/out`,
    IMAGE,
    ...claudeArgs({ mode, extraTools: entry.meta["extra-tools"], model, effort, budgetUsd }),
  ];

  log(mode === "no-tools" ? "Sending the prompt once, with no tools…" : "Claude Code is working in the container. This can take a while…");
  const run = spawnSync("docker", args, { stdio: ["ignore", "inherit", "inherit"] });

  const resultPath = path.join(outDir, "claude-result.json");
  const result = existsSync(resultPath) ? safeJson(readFileSync(resultPath, "utf8")) : null;
  const warnings = [];
  if (run.status !== 0) warnings.push(`the container exited with status ${run.status}`);
  if (!result) warnings.push("Claude Code did not write a JSON result");
  else if (result.is_error) {
    const reason = result.terminal_reason ?? result.subtype ?? "unknown";
    warnings.push(`Claude Code stopped with an error (${reason}): ${String(result.result ?? "").slice(0, 200)}`);
  }

  let app = "app/";
  if (mode === "no-tools" && result && !result.is_error) {
    const saved = saveAnswer(String(result.result ?? ""), outDir);
    app = saved.app;
    warnings.push(...saved.warnings);
  }

  return {
    model,
    modelsUsed: Object.keys(result?.modelUsage ?? {}),
    auth: credential.auth,
    claudeCodeVersion: CLAUDE_CODE_VERSION,
    stopReason: result?.terminal_reason ?? result?.subtype ?? null,
    turns: result?.num_turns ?? null,
    costUsd: result?.total_cost_usd ?? null,
    usage: result?.usage ?? null,
    app,
    warnings,
  };
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
