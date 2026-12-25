# Pulse Studio

A local-first, voice-controlled, two-deck audio mixer that runs entirely in the browser. It is built with plain HTML, CSS and JavaScript: no frameworks, no libraries and no runtime dependencies.

> **Status: work in progress.** Only the project setup exists so far. This README grows with each release, and anything not built yet is listed under "Known limitations".

## Run it locally

```bash
npm start        # serves this folder with a static file server, then open the address it prints
```

`npm start` uses `npx serve`. Any static file server works (for example `python -m http.server`). Open the page over `http://localhost`, not by double-clicking the file, so that modules and, later, the service worker behave as they will in production.

## Run the tests

```bash
npm test         # Node's built-in test runner: project rules and unit tests
```

Browser tests (Playwright) arrive in a later delivery.

## Project rules

- Plain HTML, CSS and JavaScript (ES modules). No frameworks, libraries, CDNs, preprocessors or TypeScript.
- No runtime dependencies. `package.json` lists none, and a test enforces it.
- A strict Content Security Policy is set in `index.html`. There are no inline scripts or styles.
- User audio, prompts and transcripts never leave the device. There is no analytics or telemetry.

## Repository layout

```
index.html        semantic shell
css/              styles (tokens, layout, layers)
js/               store/, audio/, ai/, storage/, components/, workers/
tests/            unit/ (node --test) and e2e/ (Playwright, dev only)
docs/             RFC, ADRs, reports, audio credits, weekly updates
evidence/         screenshots, traces and reports that prove the budgets
```

## Known limitations

Everything except the setup is still to be built.

## Audio credits

See `docs/AUDIO-CREDITS.md`.
