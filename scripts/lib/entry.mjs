// Loads and validates a prompt folder: prompts/<slug>/PROMPT.md + README.md.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export const MODES = ["no-tools", "agentic", "agentic+"];

// Which tool runs each mode. Other tools (Cursor, Codex…) can be added here.
export const TOOLS_BY_MODE = {
  "no-tools": ["claude-api", "claude-code"],
  agentic: ["claude-code"],
  "agentic+": ["claude-code"],
};

export const SIZES = [
  { name: "1K", limit: 1024 },
  { name: "4K", limit: 4096 },
  { name: "16K", limit: 16384 },
  { name: "Open", limit: Infinity },
];

export const EFFORTS = ["low", "medium", "high", "xhigh", "max"];

export const MODE_LABELS = { "no-tools": "No-Tools", agentic: "Agentic", "agentic+": "Agentic+" };

export function sizeOf(bytes) {
  return SIZES.find((s) => bytes <= s.limit).name;
}

export function categoryName(mode, size) {
  return `TIP ${MODE_LABELS[mode]} ${size}`;
}

// Parses the YAML header of the entry. Only the subset TIP uses is supported:
// `key: value` lines and `key:` followed by `  - item` lines.
export function parseFrontMatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;

  const meta = {};
  let listKey = null;
  for (const raw of match[1].split(/\r?\n/)) {
    const line = raw.replace(/\s+#.*$/, "");
    if (!line.trim()) continue;

    const item = line.match(/^\s+-\s+(.+)$/);
    if (item && listKey) {
      meta[listKey].push(unquote(item[1].trim()));
      continue;
    }

    const pair = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (!pair) throw new Error(`cannot read this header line: "${raw}"`);
    const [, key, value] = pair;
    if (value === "") {
      meta[key] = [];
      listKey = key;
    } else {
      meta[key] = unquote(value.trim());
      listKey = null;
    }
  }
  return meta;
}

function unquote(value) {
  return value.replace(/^(["'])(.*)\1$/, "$2");
}

/**
 * @typedef {object} Entry
 * @property {string} slug
 * @property {string} dir
 * @property {string} promptPath
 * @property {string} prompt
 * @property {string} sha256
 * @property {number} bytes
 * @property {string} size
 * @property {string} category
 * @property {{ title: string, author: string, mode: string, tool: string, model: string, effort?: string, "extra-tools": string[], [key: string]: any }} meta
 */

/** @param {string} dir @returns {Entry} */
export function loadEntry(dir) {
  const promptPath = path.join(dir, "PROMPT.md");
  const entryPath = path.join(dir, "README.md");
  const errors = [];

  if (!existsSync(promptPath)) errors.push(`missing ${promptPath}`);
  if (!existsSync(entryPath)) errors.push(`missing ${entryPath}`);
  if (errors.length) throw new EntryError(errors);

  const promptBuffer = readFileSync(promptPath);
  const meta = parseFrontMatter(readFileSync(entryPath, "utf8"));
  if (!meta) throw new EntryError([`${entryPath} must start with a --- YAML header ---`]);

  for (const key of ["title", "author", "mode", "tool", "model"]) {
    if (!meta[key]) errors.push(`header field "${key}" is required`);
  }
  if (meta.mode && !MODES.includes(meta.mode)) {
    errors.push(`mode "${meta.mode}" is not one of: ${MODES.join(", ")}`);
  }
  if (meta.mode && meta.tool && MODES.includes(meta.mode) && !TOOLS_BY_MODE[meta.mode].includes(meta.tool)) {
    errors.push(`tool "${meta.tool}" is not supported in ${meta.mode} mode (supported: ${TOOLS_BY_MODE[meta.mode].join(", ")})`);
  }
  if (meta.effort && !EFFORTS.includes(meta.effort)) {
    errors.push(`effort "${meta.effort}" is not one of: ${EFFORTS.join(", ")}`);
  }
  const extraTools = meta["extra-tools"] ?? [];
  if (!Array.isArray(extraTools)) errors.push(`"extra-tools" must be a list`);
  if (meta.mode !== "agentic+" && extraTools.length) {
    errors.push(`"extra-tools" is only allowed in agentic+ mode`);
  }
  if (errors.length) throw new EntryError(errors);

  const bytes = promptBuffer.length;
  const size = sizeOf(bytes);
  return {
    slug: path.basename(path.resolve(dir)),
    dir: path.resolve(dir),
    promptPath: path.resolve(promptPath),
    prompt: promptBuffer.toString("utf8"),
    sha256: createHash("sha256").update(promptBuffer).digest("hex"),
    bytes,
    size,
    category: categoryName(meta.mode, size),
    meta: { ...meta, "extra-tools": extraTools },
  };
}

export class EntryError extends Error {
  constructor(problems) {
    super(problems.join("\n"));
    this.problems = problems;
  }
}
