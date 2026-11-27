# Design

## Context

The repository already holds the prompt entries (`prompts/<slug>/PROMPT.md` + `README.md`), the entry logic in JavaScript (`scripts/lib/entry.mjs`: header parsing, modes, sizes, categories), the entry check (`scripts/check.mjs`), and the generator (`scripts/generate.mjs`), which writes runs to the git-ignored `runs/<slug>/<ISO date>/` folder with `app/` and `run.json`. Tests use `node:test`. CI runs one workflow, Check, with no secrets.

Generated apps are untrusted code (see `openspec/config.yaml`). The motivation and scope are in proposal.md; the behaviour is in the five specs of this change.

## Goals / Non-Goals

**Goals:**
- The git repository stays the only source of truth; the database can be deleted and rebuilt at any time with one command.
- One Node.js process runs the whole site in production (API, front end, screenshots), plus a second listener for the demo origin.
- No build step for the API and no extra runtime for TypeScript.
- One test runner for unit and integration tests across scripts, API and front end.

**Non-Goals:**
- Persistent user data: this change stores nothing that the import cannot rebuild.
- Server-side rendering or SEO work.
- Caching layers, CDN, or performance tuning: the catalog is small.

## Decisions

### 1. Repository layout: npm workspaces under `site/`

```
site/
├── api/        Hono server, import command, database schema and migrations
├── web/        React front end
├── e2e/        Playwright tests and config
└── fixtures/   a small fake repository (prompts/ + published/) used by tests
published/      apps published by maintainers (committed)
scripts/        existing CLI scripts, plus publish.mjs
```

The root `package.json` declares `site/api` and `site/web` as workspaces. The scripts stay at the root, in JavaScript, because contributors use them without the site.

*Alternative:* a separate repository for the site. Rejected: the site reads `prompts/` and `published/`, and keeping both together lets one pull request change a rule and the site at once.

### 2. The database is a derived read model, rebuilt by the import

The import (`npm run site:import`) reads a repository folder (the repo root by default, `site/fixtures/repo` in tests), validates each entry with the existing `loadEntry` and check logic, and replaces the `prompts` table in one transaction. The database file is `site/data/tip.db` (git-ignored), overridable with `TIP_DB`; tests use `:memory:`.

The import reuses `scripts/lib/entry.mjs` and `scripts/check.mjs` directly, so the rules exist once. Importing JavaScript modules from TypeScript works natively; type checking uses `allowJs`.

*Alternative:* the API reads the files directly, with no database. Simpler today, but votes and rankings (next changes) need a database, and filtering and counting are plain SQL. Starting with the database now avoids moving the read path later.

### 3. Database schema: one `prompts` table

| Column | Type | Notes |
|---|---|---|
| `slug` | text, primary key | folder name |
| `title`, `author` | text | from the entry header |
| `mode`, `size`, `category` | text | `size` and `category` computed by `entry.mjs` |
| `tool`, `model` | text | declared in the entry |
| `effort` | text, nullable | |
| `extra_tools` | text (JSON array) | |
| `prompt_text`, `prompt_bytes`, `prompt_sha256` | text, integer, text | |
| `description` | text | entry `README.md` without its header |
| `has_app` | integer (boolean) | true when `published/<slug>/` is valid |
| `run_tool`, `run_model`, `run_claude_code_version` | text, nullable | from the published `run.json` |
| `run_started_at`, `run_duration_seconds`, `run_cost_usd` | text, integer, real, nullable | |

**Migration:** this is the first schema. Drizzle Kit generates `site/api/drizzle/0000_*.sql` from the TypeScript schema; the import and the server apply pending migrations at start. Later changes add tables (votes, users) through new migrations; they will reference `prompts.slug` and must survive an import, which only deletes and inserts rows in `prompts`.

### 4. API: Hono on Node.js 24, TypeScript run natively

The server builds two Hono apps:
- the **site app** on `PORT` (default 3000): `/api/*`, `/screenshots/<slug>.png` (read from `published/`), and, when `site/web/dist` exists, the built front end with the `index.html` fallback;
- the **demo app** on `DEMO_PORT` (default 3001): published app files, with the sandbox header.

Different ports are different origins, which satisfies `demo-hosting` locally. In production, `DEMO_ORIGIN` (the demo app's public URL, default `http://localhost:3001`) is used to build demo URLs; mapping it to its own host name is part of the deployment change.

Integration tests call `app.request()` on each app with no network listener.

Node.js 24 runs `.ts` files by stripping types, so the API has no build step: `tsconfig.json` sets `erasableSyntaxOnly`, `allowImportingTsExtensions` and `noEmit`, and `tsc --noEmit` checks types.

*Alternatives:* Express (no types, slower, middleware-heavy) and Fastify (good, but heavier and its test injection is less direct than `app.request()`). `tsx` to run TypeScript: an extra dependency that Node 24 no longer needs.

### 5. Demo isolation: separate origin, CSP sandbox, sandboxed iframe

Three layers, each enough on its own against a different case:
1. the demo app listens on another origin, so even a bug in the headers cannot give an app the site's origin;
2. every demo response sets `Content-Security-Policy: sandbox allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads`, so an app opened directly in a tab still runs in an opaque origin;
3. the front end embeds apps in `<iframe sandbox="allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock">`, never with `allow-same-origin`.

The demo app resolves each request path against `published/<slug>/app/`, rejects any path that resolves outside it (after decoding), and only accepts `GET` and `HEAD`.

### 6. Front end: Vite, React, React Router, Tailwind CSS, react-markdown

- A single-page app with two routes: `/` (mosaic) and `/p/:slug` (prompt page).
- Filters live in the URL search params (`useSearchParams`); the list is fetched from `/api/prompts` with the same params, the filter options from `/api/facets`.
- Data fetching uses a small `useApi` hook around `fetch` with loading, error and retry states. No data-fetching library: three read-only endpoints do not need a cache layer.
- In development, Vite proxies `/api` and `/screenshots` to the API, so the front end only uses relative URLs. Demo URLs come absolute from the API.
- Entry descriptions are rendered with react-markdown, which ignores raw HTML unless a plugin enables it; no such plugin is added.

### 7. Publishing: `scripts/publish.mjs`

`npm run publish -- <slug> [run-folder]`:
1. picks the run (latest folder name under `runs/<slug>/`, which are ISO dates, or the given one) and checks it: no warnings, `app/index.html` exists, `promptSha256` equals the hash of the current `PROMPT.md`;
2. copies `app/` (without `node_modules/` and `.git/`) and `run.json` into a temporary folder;
3. serves that `app/` on a random localhost port with a minimal `node:http` static server, opens it in headless Chromium at 1280×800, waits for the `load` event plus 1.5 seconds, and saves `screenshot.png`;
4. replaces `published/<slug>/` with the temporary folder in one rename, so a failure at any step leaves `published/` unchanged.

`scripts/check.mjs` gains a `checkPublished(dir)` function used both by `npm run check` and by the import.

### 8. Tests

- **Vitest** with a root `vitest.config.ts` that declares three projects: `scripts` (Node, replaces the current `node:test` file, which moves to Vitest), `site/api` (Node) and `site/web` (jsdom). `npm test` runs all three.
- **API integration tests** import `site/fixtures/repo` into an in-memory database and call the site and demo apps through `app.request()`.
- **Front-end tests** use Testing Library with a mocked `fetch`.
- **Publish tests** run the refusal cases without a browser; the success case launches Chromium.
- **Playwright** (`site/e2e/`) builds the front end, imports the fixture repository, starts the real server (both ports) and drives Chromium: mosaic, filters and URL, prompt page, copy button, sandboxed iframe, CSP header, phone width, XSS fixture, API error.
- The fixture repository holds three prompts in different categories (one published with a tiny static app, one unpublished, one whose description contains HTML) so every scenario has data.

### 9. CI

The Check workflow installs Chromium (`npx playwright install --with-deps chromium`), then runs `npm test`, `npm run check`, `npx tsc --noEmit` in each workspace, and `npm run test:e2e`. Still no secrets.

### New dependencies

| Dependency | Where | Why |
|---|---|---|
| `hono`, `@hono/node-server` | api | small typed HTTP framework with test requests without a server; Node adapter |
| `better-sqlite3` | api | fast synchronous SQLite driver, simple to use in tests with `:memory:` |
| `drizzle-orm` | api | typed queries on the schema |
| `drizzle-kit` (dev) | api | generates SQL migrations from the schema |
| `react`, `react-dom` | web | UI library chosen for the project |
| `react-router` | web | URL routes and search params for filters |
| `react-markdown` | web | renders entry descriptions as Markdown without raw HTML |
| `vite`, `@vitejs/plugin-react` (dev) | web | dev server and production build |
| `tailwindcss`, `@tailwindcss/vite` (dev) | web | styling chosen for the project |
| `typescript` (dev) | root | type checking only; Node runs the code |
| `vitest` (dev) | root | unit and integration tests for all projects |
| `@testing-library/react`, `jsdom` (dev) | web | component tests in a simulated DOM |
| `@testing-library/dom` (dev) | web | required peer dependency of `@testing-library/react` |
| `@playwright/test` (dev) | root | end-to-end tests and the publish screenshot |
| `@types/node` (dev) | root | types of the Node.js modules the API uses, for `tsc` |
| `@types/better-sqlite3`, `@types/react`, `@types/react-dom` (dev) | api, web | types |

Versions are pinned exactly in `package.json`, because Drizzle is still 0.x and its API changes between minor versions.

## Risks / Trade-offs

- [Published apps make the repository grow] → only static apps are accepted, `node_modules/` and `.git/` are never copied, and publish warns above 5 MB. Moving apps out of git is possible later without changing the specs.
- [CSP sandbox breaks apps that use `localStorage`, cookies or IndexedDB] → this is intended isolation. Pocket Groovebox keeps its state in the URL and works. The README will tell authors that published apps run in an opaque origin.
- [Screenshots of animated or interactive apps can catch an empty or loading screen] → fixed delay after `load`; the maintainer checks the image and republishes if needed.
- [better-sqlite3 is a native module] → prebuilt binaries exist for Node 24 on Linux, macOS and Windows; without one, npm compiles it, which needs a C++ toolchain.
- [Two origins need two host names in production] → handled by the deployment change; locally, two ports are enough.
- [The import trusts entries that passed the check] → it validates them again and skips invalid ones, so a bad merge cannot break the site.

## Migration Plan

No existing site or data. First setup for a maintainer:
1. `npm install` and `npx playwright install chromium`;
2. `npm run publish -- pocket-groovebox` using the existing local run, then commit `published/pocket-groovebox/`;
3. `npm run site:import` and `npm run site:dev`.

Rollback: delete `site/`, `published/` and the new scripts; the existing CLI and Check workflow keep working.

## Open Questions

- Public host names for the site and demo origins: decided in the deployment change; only `DEMO_ORIGIN` depends on it.
