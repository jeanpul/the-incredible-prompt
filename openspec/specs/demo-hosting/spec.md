# demo-hosting Specification

## Purpose

Lets visitors run published apps in their browser while treating them as untrusted code: an app can never read or act on the site's origin, its data or its future user sessions.

## Requirements

### Requirement: Apps are served from a separate origin
Published apps SHALL be served only by a demo server whose origin (scheme, host and port) differs from the site's. The app of a prompt SHALL be available at `<demo origin>/<slug>/`, which returns its `index.html`, and its other files at their path under `<demo origin>/<slug>/`. The site's origin SHALL NOT serve any app file.

#### Scenario: Open an app
- **WHEN** a browser requests `<demo origin>/pocket-groovebox/`
- **THEN** the response is 200 with the app's `index.html` as `text/html`

#### Scenario: App file requested on the site's origin
- **WHEN** a browser requests the path of an app file on the site's origin
- **THEN** the site's server does not return the app file

### Requirement: Every app response is sandboxed
Every response of the demo server SHALL carry a `Content-Security-Policy` header with a `sandbox` directive that allows scripts and does not allow same-origin, so that an app runs in an opaque origin even when opened outside an iframe.

#### Scenario: Sandbox header
- **WHEN** a browser requests any file of a published app
- **THEN** the response has a `Content-Security-Policy` header whose `sandbox` directive includes `allow-scripts` and not `allow-same-origin`

#### Scenario: App opened directly
- **WHEN** a visitor opens `<demo origin>/pocket-groovebox/` in a browser tab
- **THEN** the app runs, and reading `document.cookie` or `localStorage` from it fails as in an opaque origin

### Requirement: The demo server only serves published files
The demo server SHALL answer only `GET` and `HEAD` requests, SHALL serve only files inside the `app/` folder of a published prompt, SHALL return 404 for an unknown slug, a prompt without an app, or a path that resolves outside the app folder, and SHALL never set cookies.

#### Scenario: Unknown prompt
- **WHEN** a browser requests `<demo origin>/does-not-exist/`
- **THEN** the response is 404

#### Scenario: Path traversal
- **WHEN** a client requests `<demo origin>/pocket-groovebox/../../run.json` or any encoded variant of it
- **THEN** the response is 404 and no file outside the app folder is returned

#### Scenario: Write request
- **WHEN** a client sends `POST <demo origin>/pocket-groovebox/`
- **THEN** the response is 405
