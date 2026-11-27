# Proposal

## Why

TIP prompts and their apps only exist as files in the repository today: to see what a prompt produces, you have to clone the repo and generate it yourself. A public site where anyone can browse the prompts, see what each app looks like and try it in the browser is the first step before votes and rankings can exist.

## What Changes

- Add a maintainer command, `npm run publish -- <slug>`, that takes a local run of a prompt, checks it, captures a screenshot of the app and copies the app, its `run.json` and the screenshot into `published/<slug>/`, to be committed.
- Extend `npm run check` so CI also validates `published/`: every published folder matches an existing prompt, is complete, and was generated from the current `PROMPT.md`.
- Add an import command that loads the prompt entries (`prompts/`) and published apps (`published/`) into a SQLite database, which the site reads.
- Add a read-only HTTP API (Node.js, TypeScript, Hono) to list prompts with filters by mode, size, tool and model, get one prompt's details, and list the available filter values.
- Serve published apps from a separate origin, with headers that sandbox them, so that untrusted generated code can never act on the site's origin.
- Add a web front end (React, Vite, Tailwind CSS): a mosaic of cards with screenshots and categories, filters kept in the URL, and a page per prompt showing its entry, its full prompt text, its run details and the app running in a sandboxed iframe.
- Publish the existing Pocket Groovebox run as the first app of the catalog.
- Set up the npm workspaces (`site/web`, `site/api`) and the test stack: Vitest for unit and integration tests, Playwright for end-to-end tests.

### Out of scope

- Votes, evaluations, user accounts and authentication.
- Rankings and scores.
- Deployment and hosting (domain names, server, backups): the site runs locally and is production-ready as one Node.js process, but putting it online is a later change.
- Apps that need a build step or a server to run: only static apps (an `index.html` at the root of the app) can be published.
- Several published runs per prompt: one reference run per prompt.
- Community-submitted runs: only maintainers publish apps.
- Full-text search.
- Moving the entry logic (`scripts/lib/entry.mjs`) to a shared TypeScript package.

## Capabilities

### New Capabilities

- `app-publishing`: how a maintainer turns a local run into a published app (checks, screenshot, files in `published/`), and how `npm run check` validates published apps.
- `catalog-import`: how prompt entries and published apps are loaded into the SQLite database.
- `catalog-api`: the read-only HTTP API that lists, filters and describes prompts.
- `demo-hosting`: how published apps are served to browsers while staying isolated from the site's origin.
- `catalog-web`: the web pages that let visitors browse the catalog, filter it, read a prompt and try its app.

### Modified Capabilities

None: no specs exist yet.

## Impact

- **New code**: `site/api/` (API, import, demo server), `site/web/` (front end), `site/e2e/` (end-to-end tests), `scripts/publish.mjs`.
- **Changed code**: `scripts/check.mjs` (validates `published/`), root `package.json` (workspaces, scripts).
- **New data in the repo**: `published/<slug>/` folders (app files, `run.json`, `screenshot.png`), committed by maintainers.
- **New dependencies**: hono and @hono/node-server, better-sqlite3, drizzle-orm and drizzle-kit, react, react-dom, react-router, react-markdown, vite, @vitejs/plugin-react, tailwindcss and @tailwindcss/vite, typescript, vitest, @testing-library/react, jsdom, @playwright/test. Each is justified in design.md.
- **Developer setup**: Playwright needs a Chromium download (`npx playwright install chromium`) for screenshots and end-to-end tests.
- **CI**: the Check workflow also runs the workspace tests and the end-to-end suite.
