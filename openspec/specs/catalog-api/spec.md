# catalog-api Specification

## Purpose

Gives the web front end, and anyone else, read-only JSON access to the catalog: the list of prompts with filters, the details of one prompt, and the filter values that exist.

## Requirements

### Requirement: List prompts
`GET /api/prompts` SHALL return a JSON list of every prompt in the catalog, sorted by title. Each item SHALL include slug, title, author, category, mode, size, prompt size in bytes, tool, model, whether an app is published, and, when it is, the URLs of its screenshot and of its demo.

#### Scenario: Catalog with one published prompt
- **GIVEN** the catalog holds `pocket-groovebox`, published
- **WHEN** a client requests `GET /api/prompts`
- **THEN** the response is 200 with one item whose category is `TIP No-Tools 1K` and which has a screenshot URL and a demo URL

#### Scenario: Prompt without app
- **GIVEN** the catalog holds a prompt with no published app
- **WHEN** a client requests `GET /api/prompts`
- **THEN** its item says no app is published and has no screenshot or demo URL

### Requirement: Filter the list
`GET /api/prompts` SHALL accept the optional query parameters `mode`, `size`, `tool` and `model`, each with one value, and return only the prompts matching all given parameters. An unknown `mode` or `size` value SHALL return 400 with an error message; a `tool` or `model` value that no prompt uses SHALL return an empty list.

#### Scenario: Filter by mode and size
- **GIVEN** the catalog holds prompts in `TIP No-Tools 1K`, `TIP No-Tools 4K` and `TIP Agentic 1K`
- **WHEN** a client requests `GET /api/prompts?mode=no-tools&size=1K`
- **THEN** only the `TIP No-Tools 1K` prompts are returned

#### Scenario: Invalid mode
- **WHEN** a client requests `GET /api/prompts?mode=turbo`
- **THEN** the response is 400 and its message lists the valid modes

#### Scenario: Model nobody uses
- **WHEN** a client requests `GET /api/prompts?model=unknown-model`
- **THEN** the response is 200 with an empty list

### Requirement: Get one prompt
`GET /api/prompts/<slug>` SHALL return everything the list gives for that prompt, plus the effort, the extra tools, the full prompt text, its hash, the entry description, and, when published, the run details: tool and model actually used, Claude Code version when relevant, date, duration and cost. An unknown slug SHALL return 404 with an error message.

#### Scenario: Published prompt
- **WHEN** a client requests `GET /api/prompts/pocket-groovebox`
- **THEN** the response is 200 and includes the full prompt text, the entry description and the run details

#### Scenario: Unknown prompt
- **WHEN** a client requests `GET /api/prompts/does-not-exist`
- **THEN** the response is 404 with a JSON error message

### Requirement: List filter values
`GET /api/facets` SHALL return, for each of `mode`, `size`, `tool` and `model`, the values used by at least one prompt, each with its number of prompts. Modes and sizes SHALL be listed in the order of the rules (No-Tools, Agentic, Agentic+; 1K, 4K, 16K, Open).

#### Scenario: Facets of a small catalog
- **GIVEN** the catalog holds two `claude-code` prompts and one `claude-api` prompt
- **WHEN** a client requests `GET /api/facets`
- **THEN** the `tool` facet lists `claude-code` with 2 and `claude-api` with 1

### Requirement: Serve screenshots
`GET /screenshots/<slug>.png` SHALL return the screenshot of a published app as a PNG image, and 404 for a prompt without one.

#### Scenario: Screenshot of a published app
- **WHEN** a client requests `GET /screenshots/pocket-groovebox.png`
- **THEN** the response is 200 with content type `image/png`

### Requirement: Serve the web app
In production, the same server SHALL serve the built web front end: any `GET` request outside `/api/` and `/screenshots/` that does not match a built file SHALL return the front end's `index.html`, so that every page URL can be opened directly.

#### Scenario: Open a prompt page directly
- **WHEN** a browser requests `GET /p/pocket-groovebox` from the production server
- **THEN** the response is 200 with the front end's `index.html`
