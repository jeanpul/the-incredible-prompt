# Tasks

## 1. Workspaces and test stack

- [x] 1.1 Add `site/api` and `site/web` as npm workspaces with exact-pinned dependencies from design.md, add `site/data/` to `.gitignore`, and verify `npm install` succeeds and `npm ls` reports no missing packages
- [x] 1.2 Add the root `vitest.config.ts` with the `scripts`, `site/api` and `site/web` projects, move `tests/entry.test.mjs` from `node:test` to Vitest, point `npm test` at Vitest, and verify the 5 existing tests pass under `npm test`
- [x] 1.3 Add `tsconfig.json` files (API: `erasableSyntaxOnly`, `allowImportingTsExtensions`, `noEmit`, `allowJs`; web: Vite defaults) and verify `npx tsc --noEmit` passes in both workspaces
- [x] 1.4 Create the fixture repository `site/fixtures/repo/` with three prompts (one published with a tiny static app, `run.json` and screenshot; one unpublished in another category; one whose description contains `<script>` and `<img onerror>`), and verify `node scripts/check.mjs` accepts its prompt folders

## 2. Publishing (app-publishing)

- [x] 2.1 Add `checkPublished(dir)` to `scripts/check.mjs` (matching prompt folder, `app/index.html`, `run.json`, `screenshot.png`, hash equal to the current `PROMPT.md`) and run it on `published/` in `npm run check`; verify with Vitest tests for a valid folder, an orphan folder, a missing file and an edited prompt
- [x] 2.2 Implement `scripts/publish.mjs` run selection and refusals (latest run or given folder, no run, warnings, no `index.html`, hash mismatch) leaving `published/` unchanged; verify each refusal with a Vitest test
- [x] 2.3 Implement the copy (excluding `node_modules/` and `.git/`), the localhost static server, the 1280×800 Chromium screenshot and the atomic replacement of `published/<slug>/`, with a warning above 5 MB; verify with a Vitest test that publishes a fixture run and checks the files and the PNG size, and one that republishes and checks old files are gone
- [x] 2.4 Add the `publish` npm script and document publishing in MAINTAINING.md and the sandboxed-app note for authors in README.md; verify the documented command runs as written

## 3. Database and import (catalog-import)

- [x] 3.1 Write the Drizzle schema of the `prompts` table from design.md, generate the first migration with Drizzle Kit, and verify migrating an empty `:memory:` database creates the table
- [x] 3.2 Implement the import (read `prompts/` and `published/` of a given root, reuse `loadEntry` and `checkPublished`, strip the entry header, replace the table in one transaction, report skipped prompts); verify with Vitest integration tests on the fixture repository: published and unpublished prompts, description without header, invalid entry skipped with its reason, published app of a skipped prompt ignored
- [x] 3.3 Verify the mirroring behaviour with Vitest tests: a removed prompt disappears, two imports give the same catalog, and a failing import leaves the previous catalog unchanged
- [x] 3.4 Add the `site:import` npm script (repo root by default, `TIP_DB` for the database path) and verify it imports `pocket-groovebox` from the real repository

## 4. Site API (catalog-api)

- [x] 4.1 Implement `GET /api/prompts` with sorting by title and the `mode`, `size`, `tool`, `model` filters, including 400 for unknown modes or sizes; verify with `app.request()` integration tests for every scenario of the spec
- [x] 4.2 Implement `GET /api/prompts/<slug>` with run details and 404 for unknown slugs; verify with integration tests
- [x] 4.3 Implement `GET /api/facets` with counts and rule ordering of modes and sizes; verify with integration tests
- [x] 4.4 Implement `GET /screenshots/<slug>.png` and the built front-end fallback to `index.html`; verify with integration tests for a published screenshot, a missing one (404) and `/p/pocket-groovebox` returning `index.html` when `site/web/dist` exists

## 5. Demo hosting (demo-hosting)

- [x] 5.1 Implement the demo app (`<slug>/` and files under it, `GET`/`HEAD` only, 405 otherwise, never sets cookies) and verify with `app.request()` integration tests for an app file, an unknown slug and a `POST`
- [x] 5.2 Add path resolution that rejects any path outside the app folder after decoding, and verify with integration tests for plain, encoded and double-encoded `../` paths
- [x] 5.3 Add the `Content-Security-Policy` sandbox header to every demo response and verify with an integration test that it includes `allow-scripts` and not `allow-same-origin`
- [x] 5.4 Start the site app on `PORT` and the demo app on `DEMO_PORT` from one entry point with migrations applied at start, build demo URLs from `DEMO_ORIGIN`, and add the `site:start` script; verify with an integration test that the site app returns 404 for an app file path

## 6. Web front end (catalog-web)

- [x] 6.1 Set up Vite, React, React Router, Tailwind CSS and the dev proxy, plus a `site:dev` script that starts the API and Vite together; verify `npm run site:dev` serves the home page and `npm run build -w site/web` produces `site/web/dist`
- [x] 6.2 Implement the `useApi` hook with loading, error and retry states; verify with unit tests for success, failure and retry
- [x] 6.3 Implement the mosaic and prompt cards (screenshot or "Not generated yet" placeholder, title, author, category, tool · model, bytes, link to `/p/<slug>`); verify with component tests for both card kinds
- [x] 6.4 Implement the filters from `/api/facets`, kept in the URL search params, with the empty-result message and clear button; verify with component tests that selecting a mode updates the URL and that an URL with filters preselects them
- [x] 6.5 Implement the prompt page (header fields, exact prompt text with bytes and copy button, Markdown description without raw HTML, run details, not-found page); verify with component tests including the HTML-injection fixture
- [x] 6.6 Implement the sandboxed iframe and the "Open in a new tab" link, or the "not generated yet" message; verify with a component test of the `sandbox` attribute and the iframe source
- [x] 6.7 Make the layout responsive (one column at 375 px, more on wider screens, no horizontal scroll) and verify by component class checks here and by the e2e phone test in group 7

## 7. End-to-end tests and CI

- [x] 7.1 Configure Playwright in `site/e2e/` to build the front end, import the fixture repository and start the server on both ports, with a `test:e2e` script; verify `npm run test:e2e` starts and stops the stack cleanly
- [x] 7.2 Write e2e tests for the mosaic, filters with shareable URL and back button, prompt page, copy to clipboard, and API error with retry; verify they pass in Chromium
- [x] 7.3 Write e2e tests for isolation: the iframe is sandboxed, the demo response carries the CSP header, the app opened alone cannot read `document.cookie` or `localStorage`, and the HTML-injection fixture runs no script; verify they pass
- [x] 7.4 Write the e2e phone-width test (375 px, one column, no horizontal scroll); verify it passes
- [x] 7.5 Update `.github/workflows/check.yml` to install Chromium, then run `npm test`, `npm run check`, `tsc --noEmit` in both workspaces and `npm run test:e2e`; verify the workflow file parses and the same commands pass locally

## 8. First published app and final checks

- [x] 8.1 Publish the existing local run of `pocket-groovebox` with `npm run publish -- pocket-groovebox`, check the screenshot by eye, and verify `npm run check` accepts `published/pocket-groovebox/`
- [x] 8.2 Document running the site (`site:import`, `site:dev`, `site:start`, environment variables) in README.md and verify the documented commands work from a fresh clone of the working tree
- [x] 8.3 Run `npm test`, `npm run check` and `npm run test:e2e` together and verify all pass, then open the site locally and check the mosaic, a prompt page and the Pocket Groovebox demo in a browser

## Workflow follow-up

- Verify the change with `openspec verify` after implementation.
- Archive the change once reviewed, so its specs become the project's main specs.
