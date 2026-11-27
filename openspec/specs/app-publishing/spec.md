# app-publishing Specification

## Purpose

Lets a maintainer turn a run generated on their machine into the reference app of a prompt, stored in the repository so the site can show it, and lets CI check that every published app matches its prompt.

## Requirements

### Requirement: Publish a run as a prompt's app
The publish command SHALL take a prompt slug and copy one of its local runs into `published/<slug>/`: the app files under `app/`, the run's `run.json`, and a `screenshot.png` of the app. By default it SHALL use the most recent run of that prompt; a specific run folder MAY be given instead.

#### Scenario: Publish the latest run
- **GIVEN** the prompt `pocket-groovebox` has two runs in `runs/pocket-groovebox/`
- **WHEN** the maintainer runs `npm run publish -- pocket-groovebox`
- **THEN** `published/pocket-groovebox/` contains the app files of the most recent run under `app/`, its `run.json` and a `screenshot.png`

#### Scenario: Publish a chosen run
- **WHEN** the maintainer runs the publish command with a specific run folder
- **THEN** that run is published instead of the most recent one

#### Scenario: Republish replaces the previous app
- **GIVEN** `published/<slug>/` already holds an app
- **WHEN** the maintainer publishes another run of that prompt
- **THEN** the folder holds only the files of the new run, its `run.json` and a new screenshot

### Requirement: Only valid runs can be published
The publish command SHALL refuse a run that reported warnings, that has no app, whose app has no `index.html` at its root, or whose prompt hash differs from the current `PROMPT.md` of the prompt. On refusal it SHALL explain why and leave `published/` unchanged.

#### Scenario: Run with warnings
- **GIVEN** a run whose `run.json` lists at least one warning
- **WHEN** the maintainer tries to publish it
- **THEN** the command fails, names the warnings, and `published/` is unchanged

#### Scenario: App that is not static
- **GIVEN** a run whose `app/` folder has no `index.html` at its root
- **WHEN** the maintainer tries to publish it
- **THEN** the command fails and says that only static apps can be published

#### Scenario: Prompt changed since the run
- **GIVEN** a run generated before `PROMPT.md` was edited
- **WHEN** the maintainer tries to publish it
- **THEN** the command fails and says the run was generated from another version of the prompt

#### Scenario: Prompt without runs
- **WHEN** the maintainer publishes a prompt that has no local run
- **THEN** the command fails and says to run `npm run generate` first

### Requirement: Screenshot of the published app
The publish command SHALL capture `screenshot.png` by opening the app's `index.html` in a headless browser at 1280×800 pixels, after the page has loaded and had time to render.

#### Scenario: Screenshot is captured
- **WHEN** a run is published
- **THEN** `published/<slug>/screenshot.png` is a 1280×800 PNG image of the app's first screen

### Requirement: CI validates published apps
`npm run check` SHALL validate every folder in `published/`: its name matches an existing prompt folder, it contains `app/index.html`, `run.json` and `screenshot.png`, and the prompt hash in `run.json` matches the current `PROMPT.md`. Any failure SHALL make the check fail with the reason.

#### Scenario: Valid published app
- **GIVEN** `published/pocket-groovebox/` was published from the current prompt
- **WHEN** `npm run check` runs
- **THEN** the published app is reported as valid

#### Scenario: Published app without prompt
- **GIVEN** `published/old-prompt/` exists but `prompts/old-prompt/` does not
- **WHEN** `npm run check` runs
- **THEN** the check fails and names the orphan folder

#### Scenario: Prompt edited after publishing
- **GIVEN** `PROMPT.md` of a published prompt was edited after its app was published
- **WHEN** `npm run check` runs
- **THEN** the check fails and says the app must be republished
