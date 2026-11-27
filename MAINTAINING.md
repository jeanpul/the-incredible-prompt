# Maintaining TIP

## Continuous integration

One GitHub Actions workflow, [Check](.github/workflows/check.yml), runs on every pull request and every push to `main`. It runs the unit and integration tests, `npm run check`, which validates every entry (folder name, header fields, mode, tool, extra tools and size) and every published app, the TypeScript checks of the site and the end-to-end tests in Chromium.

CI never runs a prompt and holds no secrets. A prompt is untrusted input: in agentic modes, the AI runs code with the credentials it is given. Generating apps is left to each person, on their own machine and with their own credentials.

## Reviewing a pull request

1. Wait for **Check** to pass.
2. Read `PROMPT.md` in full. Refuse any prompt that asks to print or send environment variables, tokens or keys, to download code to run, or to contact a server other than the ones the app obviously needs.
3. If you want to see the app, generate it on your machine:

   ```bash
   gh pr checkout <number>
   npm run generate -- <slug>
   ```

## Publishing an app

Only maintainers publish apps, from runs generated on their own machine. A published app is the reference app of a prompt: the site shows its screenshot and runs it in a sandbox.

1. Generate the prompt, then try the app in `runs/<slug>/<date>/app/`:

   ```bash
   npm run generate -- <slug>
   ```

2. Publish the run. By default the most recent run is used; you can name another run folder:

   ```bash
   npx playwright install chromium   # once
   npm run publish -- <slug>
   npm run publish -- <slug> 2026-11-27T10-33-00-431Z
   ```

   The command refuses a run that reported warnings, that has no `app/index.html`, or that was generated from another version of `PROMPT.md`. It copies `app/` (without `node_modules/` and `.git/`) and `run.json` to `published/<slug>/`, and takes `screenshot.png` at 1280×800, 1.5 seconds after the page loaded. It warns when the app weighs more than 5 MB. Publishing again replaces the previous app.

3. Look at `published/<slug>/screenshot.png`. If it shows a loading or empty screen, publish again.
4. Commit `published/<slug>/`. `npm run check` fails as long as a published app does not match the current `PROMPT.md`, so republish after any change to a prompt.

## Locally

```bash
npm test                         # unit and integration tests
npm run check                    # check every entry and published app
npm run generate -- <slug>       # generate one prompt's app
npm run publish -- <slug>        # publish its latest run to the site
npm run test:e2e                 # end-to-end tests of the site
```
