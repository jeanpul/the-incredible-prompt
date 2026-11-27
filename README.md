# The Incredible Prompt (TIP)

> One file. One prompt. One app.

**The Incredible Prompt** (TIP) collects and ranks the most extraordinary prompts for generating applications with AI.

We are not looking for the longest prompt or the best bag of tricks. We are looking for the text that, handed as is to an AI, produces on its own an app that works and amazes.

Like the demoscene with its 4 KB demos, or speedrunning with its categories, the idea is simple: constraints breed talent.

## Core rules

Whatever the category, a prompt must follow three rules.

### 1. A single file: `PROMPT.md`

Everything fits in one text file, `PROMPT.md`. No images, no mockups, no extra files. What the app must be is written in the prompt and nowhere else.

### 2. No preloaded context

The AI starts from scratch:

- no memory and no conversation history;
- no project instruction files (`CLAUDE.md`, `AGENTS.md`, `.cursorrules`…);
- no skills, no plugins, no custom system instructions;
- no starter repository or template: the working directory is empty.

### 3. One shot

The prompt is sent once. Nobody steps in afterwards: no follow-up, no fixes, no answering the AI's questions. Whatever comes out at the end is the result.

## Categories

As in speedrunning, every prompt competes in a category. A category combines a **mode** and a **size**, and is named **TIP &lt;mode&gt; &lt;size&gt;**: TIP No-Tools 1K, TIP Agentic 4K, TIP Agentic+ Open…

### Modes

| Mode | What the AI may do | Example |
|---|---|---|
| **No-Tools** | Answer once, with no tools at all. The app is entirely contained in the answer. This is the strictest mode. | A single model call that returns a self-contained HTML file. |
| **Agentic** | Work in a loop with the agent's built-in tools: read and write files, run commands. | Claude Code in non-interactive mode, with no configuration. |
| **Agentic+** | Also use the extra tools declared in the prompt's entry: web search, MCP servers, databases, package installs… | A full app with tests and a database. |

In Agentic+, tools are free to use but must be declared. A prompt that abuses a tool to get around the core rules (for example, by downloading a ready-made app) will be ruled out during evaluation and voting.

### Sizes

Size is the size of the `PROMPT.md` file, in bytes.

| Size | Limit |
|---|---|
| **1K** | 1,024 bytes |
| **4K** | 4,096 bytes |
| **16K** | 16,384 bytes |
| **Open** | no limit |

So a 900-byte prompt in No-Tools mode competes in **TIP No-Tools 1K**.

## Rankings

There is an **overall ranking** across all categories, plus one ranking per category. Every ranking can be filtered by mode, size, tool (Claude Code, Cursor, Codex…) and model.

Prompts are ranked on three criteria:

- **result**: what the app does, its quality, the impression it makes;
- **reliability**: run after run, the prompt still yields a working app;
- **economy**: for an equal result, the shorter prompt wins.

## Verification

Every prompt is checked in two ways.

- **By CI.** On every pull request, CI checks the entry: folder name, header fields, mode, tool and size. It also checks that every app published on the site was generated from the current version of its prompt. CI never runs a prompt and holds no API credentials.
- **By the community.** Anyone can clone the repository and generate any prompt on their own machine, with the same model or another one (see [Generate an app](#generate-an-app)), then publish their evaluation: does the app work, how good is it, does the prompt follow the rules? These evaluations and the votes feed the rankings.

## Generate an app

You need Node.js 24 or later. Runs through Claude Code also need Docker.

```bash
git clone <this-repo> && cd the-incredible-prompt
npm install
export ANTHROPIC_API_KEY=sk-ant-...
npm run generate -- pocket-groovebox
```

The script reads the prompt's entry and runs it with the declared tool:

- **`claude-api`** (No-Tools only): one Messages API call with the prompt as the only message, no system prompt and no tools. It needs `ANTHROPIC_API_KEY`.
- **`claude-code`** (every mode): Claude Code runs once, non-interactively, in a Docker container whose working directory starts empty. It gets no `CLAUDE.md`, memory, skills, plugins or MCP servers. In No-Tools mode all its tools are off; in Agentic mode web tools are off; in Agentic+ the tools declared in `extra-tools` are added. The image is built on the first run and pins the Claude Code version, so every run uses the same agent. It accepts `ANTHROPIC_API_KEY` or a Claude subscription token in `CLAUDE_CODE_OAUTH_TOKEN` (from `claude setup-token`).

In No-Tools mode, the HTML found in the answer is saved as `app/index.html`.

Each run is kept in `runs/<prompt>/<date>/`:

```
runs/pocket-groovebox/2026-11-27T10-30-00-000Z/
├── app/          the generated app
├── answer.md     No-Tools: the raw answer
├── claude-result.json   claude-code: Claude Code's final report
└── run.json      category, model, prompt hash, duration, tokens, cost, warnings
```

| Option | Effect |
|---|---|
| `--model <id>` | try the prompt with another model |
| `--tool <name>` | try the prompt with another tool |
| `--effort <level>` | override the effort level |
| `--budget <usd>` | spending cap for Claude Code runs (default: 10) |
| `--out <dir>` | write runs elsewhere |
| `--dry-run` | check the entry without calling any model |

Agentic runs execute code written by the AI. The container limits what it can reach on your machine, but it has network access, since it needs the API. Only run prompts you have read.

## Submit a prompt

1. Fork this repository.
2. Create a `prompts/<prompt-name>/` folder containing:
   - `PROMPT.md`: the prompt, and nothing else;
   - `README.md`: the prompt's entry.
3. Open a pull request.

```
prompts/
└── collaborative-spreadsheet/
    ├── PROMPT.md
    └── README.md
```

The entry introduces the prompt to visitors and tells `npm run generate` how to run it. It is never given to the AI. It starts with a header like this one:

```yaml
---
title: Collaborative spreadsheet
author: your-handle
mode: agentic+
tool: claude-code
model: claude-opus-5-5
effort: high
extra-tools:
  - web-search
---
```

| Field | Values |
|---|---|
| `mode` | `no-tools`, `agentic`, `agentic+` |
| `tool` | `claude-api` (no-tools only) or `claude-code` |
| `model` | the model ID, e.g. `claude-opus-5-5` |
| `effort` | optional: `low`, `medium`, `high`, `xhigh`, `max` (default: the model's own) |
| `extra-tools` | agentic+ only: `web-search`, `web-fetch` |

Then add whatever you like: a description, screenshots, what took you the most work. The entry is shown on the site as Markdown; HTML in it is shown as plain text.

Check your entry before opening the pull request:

```bash
npm run check -- prompts/collaborative-spreadsheet
```

### How your app is shown

Once your prompt is merged, a maintainer generates it on their machine and publishes the result to the site with a screenshot. Only static apps are published: the app must be an `index.html` file at the root of the generated folder, with its other files next to it, and must not need a build step or a server.

Published apps are untrusted code, so the site runs them in a sandbox, on another origin than the site. Your app can run scripts, open dialogs and pop-ups and use the pointer lock, but it runs in an opaque origin: **cookies, `localStorage`, `sessionStorage` and IndexedDB are unavailable**. Keep state in memory or in the URL (Pocket Groovebox stores its patterns in the URL hash), and handle storage errors.

## The website

The site lives in this repository: [`site/api`](site/api) (Node.js, TypeScript, Hono, SQLite) and [`site/web`](site/web) (React, Vite, Tailwind CSS). It reads the prompts in `prompts/` and the apps in `published/`; its database is rebuilt from them and can be deleted at any time.

```bash
npm install
npm run site:import    # build site/data/tip.db from prompts/ and published/
npm run site:dev       # import, then the API and the dev server: http://localhost:5173
```

In production, one Node.js process serves the API, the screenshots and the built front end on one port, and the published apps on a second port, which is another origin:

```bash
npm run build -w site/web
npm run site:import
npm run site:start     # site on http://localhost:3000, apps on http://localhost:3001
```

| Variable | Default | Use |
|---|---|---|
| `PORT` | `3000` | port of the site (API, screenshots, front end) |
| `DEMO_PORT` | `3001` | port of the server for published apps |
| `DEMO_ORIGIN` | `http://localhost:<DEMO_PORT>` | public URL of the apps server, used in app links |
| `TIP_DB` | `site/data/tip.db` | path of the SQLite database |
| `TIP_ROOT` | the repository root | folder holding `prompts/` and `published/` |
| `TIP_API_URL` | `http://localhost:3000` | API that the dev server forwards `/api` and `/screenshots` to |

Tests:

```bash
npm test                      # unit and integration tests (Vitest)
npm run typecheck             # TypeScript checks of site/api and site/web
npx playwright install chromium   # once, for the end-to-end tests and npm run publish
npm run test:e2e              # end-to-end tests (Playwright) on site/fixtures/repo
```

## License

This repository and all the prompts it contains are released under the [MIT License](LICENSE). By submitting a prompt, you agree to have it distributed under the same license.
