# catalog-import Specification

## Purpose

Keeps the site's database in step with the repository, which stays the source of truth: prompt entries come from `prompts/` and published apps from `published/`.

## Requirements

### Requirement: Import the catalog from the repository
The import command SHALL read every prompt folder in `prompts/` and every published app in `published/` of a given repository folder, and store in the database, for each prompt: slug, title, author, mode, size, category, tool, model, effort, extra tools, prompt text, prompt size in bytes, prompt hash, entry description, and, when published, its run details.

#### Scenario: Prompt with a published app
- **GIVEN** the repository holds `prompts/pocket-groovebox/` and `published/pocket-groovebox/`
- **WHEN** the import runs
- **THEN** the database holds the prompt `pocket-groovebox` with category `TIP No-Tools 1K`, its prompt text and its run details

#### Scenario: Prompt without a published app
- **GIVEN** a prompt folder with no matching folder in `published/`
- **WHEN** the import runs
- **THEN** the prompt is stored and marked as having no app

### Requirement: The entry description excludes the header
The stored entry description SHALL be the content of the entry's `README.md` after its YAML header, so that the header fields are never shown as text.

#### Scenario: Description without header
- **GIVEN** an entry whose `README.md` starts with a YAML header followed by `# Pocket Groovebox`
- **WHEN** the import runs
- **THEN** the stored description starts with `# Pocket Groovebox`

### Requirement: The import mirrors the repository
Each import SHALL replace the whole catalog in one transaction: prompts removed from the repository disappear, changed prompts are updated, and running the import twice in a row gives the same catalog. If the import fails, the previous catalog SHALL stay unchanged.

#### Scenario: Prompt removed from the repository
- **GIVEN** a prompt was imported, then its folder was deleted
- **WHEN** the import runs again
- **THEN** the prompt is no longer in the database

#### Scenario: Repeated import
- **WHEN** the import runs twice without any change to the repository
- **THEN** the catalog is the same after both runs

### Requirement: Invalid entries are skipped and reported
The import SHALL skip any prompt whose entry fails the same validation as `npm run check`, list each skipped prompt with its reasons, and still import the valid ones. A published app whose prompt is skipped or missing SHALL be ignored.

#### Scenario: One invalid entry
- **GIVEN** a repository with one valid prompt and one prompt whose entry has no `mode`
- **WHEN** the import runs
- **THEN** only the valid prompt is stored, and the output names the invalid prompt and says `mode` is missing
