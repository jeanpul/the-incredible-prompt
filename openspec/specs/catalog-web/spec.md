# catalog-web Specification

## Purpose

Lets visitors browse the TIP catalog in a browser: see every prompt as a card with a screenshot of its app, narrow the catalog by category, read a prompt in full and try its app.

## Requirements

### Requirement: Mosaic of prompt cards
The home page SHALL show every prompt of the catalog as a card linking to its prompt page. A card SHALL show the app's screenshot, the title, the author, the category, the tool and model, and the prompt size in bytes. A prompt without a published app SHALL show a placeholder saying the app is not generated yet.

#### Scenario: Published prompt card
- **GIVEN** the catalog holds `pocket-groovebox`, published
- **WHEN** a visitor opens the home page
- **THEN** a card shows its screenshot, "Pocket Groovebox", its author, "TIP No-Tools 1K", "claude-code · claude-opus-5-5" and "947 bytes"

#### Scenario: Open a prompt from its card
- **WHEN** a visitor clicks the card of `pocket-groovebox`
- **THEN** the browser goes to `/p/pocket-groovebox`

#### Scenario: Prompt without app
- **GIVEN** a prompt with no published app
- **WHEN** a visitor opens the home page
- **THEN** its card shows a "Not generated yet" placeholder instead of a screenshot

### Requirement: Filter the mosaic
The home page SHALL offer filters for mode, size, tool and model, built from the values the catalog uses. Selecting values SHALL show only matching prompts and SHALL be kept in the page URL's query string, so that a filtered view can be shared, reloaded and navigated with the browser's back button. A filtered view with no match SHALL say so and offer to clear the filters.

#### Scenario: Filter by mode
- **GIVEN** the catalog holds No-Tools and Agentic prompts
- **WHEN** a visitor selects the No-Tools mode
- **THEN** only No-Tools prompts are shown and the URL contains `mode=no-tools`

#### Scenario: Shared filtered URL
- **WHEN** a visitor opens `/?mode=no-tools&size=1K`
- **THEN** the filters show No-Tools and 1K as selected and only matching prompts are shown

#### Scenario: No match
- **GIVEN** filters that match no prompt
- **WHEN** the mosaic is shown
- **THEN** the page says no prompt matches and offers a button that clears the filters

### Requirement: Prompt page
The page `/p/<slug>` SHALL show the prompt's title, author, category, tool, model, effort and extra tools, the full prompt text exactly as written with its size in bytes and a button that copies it, the entry description rendered as Markdown, and, when published, the run details. An unknown slug SHALL show a "prompt not found" page with a link to the home page.

#### Scenario: Read a prompt
- **WHEN** a visitor opens `/p/pocket-groovebox`
- **THEN** the page shows the full text of its `PROMPT.md`, "947 bytes", the entry description and the run details

#### Scenario: Copy the prompt
- **WHEN** a visitor clicks the copy button on a prompt page
- **THEN** the clipboard holds the exact prompt text

#### Scenario: Unknown prompt
- **WHEN** a visitor opens `/p/does-not-exist`
- **THEN** the page says the prompt was not found and links to the home page

### Requirement: Entry descriptions cannot inject HTML
The entry description SHALL be rendered as Markdown with raw HTML disabled: any HTML in an entry SHALL be shown as text or dropped, never executed or rendered as markup.

#### Scenario: Entry with a script tag
- **GIVEN** an entry description containing `<script>alert(1)</script>` and `<img src=x onerror=alert(1)>`
- **WHEN** a visitor opens its prompt page
- **THEN** no script runs and no image element is created from that HTML

### Requirement: Try the app on its page
When a prompt has a published app, its page SHALL show the app running in an iframe loaded from the demo origin, with a `sandbox` attribute that allows scripts and does not allow same-origin, and a link that opens the app alone in a new tab. A prompt without an app SHALL say the app is not generated yet.

#### Scenario: App in a sandboxed iframe
- **WHEN** a visitor opens `/p/pocket-groovebox`
- **THEN** the page holds an iframe whose source is `<demo origin>/pocket-groovebox/` and whose `sandbox` attribute includes `allow-scripts` and not `allow-same-origin`

#### Scenario: Open the app alone
- **WHEN** a visitor clicks "Open in a new tab" on a prompt page
- **THEN** the app opens in a new tab at its demo URL

### Requirement: Usable on a phone
Every page SHALL fit a 375-pixel-wide screen without horizontal scrolling; the mosaic SHALL use one column at that width and more columns on wider screens.

#### Scenario: Mosaic on a phone
- **WHEN** a visitor opens the home page in a 375-pixel-wide window
- **THEN** cards are shown in one column and the page does not scroll horizontally

### Requirement: Errors from the API are shown
When the API cannot be reached or returns an error, the page SHALL say that the catalog could not be loaded and offer to retry, instead of showing an empty catalog.

#### Scenario: API unavailable
- **GIVEN** the API does not answer
- **WHEN** a visitor opens the home page
- **THEN** the page shows an error message with a "Retry" button, not an empty mosaic
