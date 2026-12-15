# DoomScroll

An endless, cyberpunk-styled stream of random facts. Scroll and the next fact loads itself.

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=111)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

DoomScroll is a single-page React app. It pulls English facts from the [Useless Facts API](https://uselessfacts.jsph.pl/) and renders them as neon cards on a dark background. Infinite scroll fetches one more fact as you reach the bottom; a button loads ten at a time.

[Report a bug](https://github.com/Hum2a/infinite-scroll-facts/issues/new?template=bug_report.yml) · [Request a feature](https://github.com/Hum2a/infinite-scroll-facts/issues/new?template=feature_request.yml)

![DoomScroll logo](public/logo.png)

There is no hosted demo. Run the app locally with the steps below.

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [How it works](#how-it-works)
- [Deployment](#deployment)
- [Releasing](#releasing)
- [Contributing](#contributing)
- [Licence](#licence)
- [Contact](#contact)
- [Acknowledgements](#acknowledgements)

## Features

- Infinite scroll via `react-infinite-scroll-component` (one fact per scroll trigger)
- **Load More Funky Facts** loads ten facts in parallel; duplicate ids from the API are skipped, and a failed request shows an error with **Retry** instead of ending the feed
- Facts from `https://uselessfacts.jsph.pl/random.json?language=en`
- Cyberpunk layout: Orbitron and Rajdhani, neon borders, glitch subtitle, spinning logo
- Web app manifests and icons under `public/` (no service worker, so the app is not offline-capable)
- Open Graph, Twitter, and schema.org tags in `public/index.html`

## Tech stack

| Piece | Role |
| --- | --- |
| React 19 | UI |
| Vite 8 + Vitest | Dev server, production build, tests |
| `react-infinite-scroll-component` 6 | Scroll-triggered loading |
| CSS | Layout and animation (no CSS framework) |
| `web-vitals` | Optional performance reporting hook |
| Useless Facts API | Fact text (`id`, `text`) |

## Getting started

### Prerequisites

- Node.js 18 or newer
- npm (the lockfile is npm)

### Install

```bash
git clone https://github.com/Hum2a/infinite-scroll-facts.git
cd infinite-scroll-facts
npm install
```

### Environment variables

None. The API URL is hard-coded in `src/App.jsx`. Do not commit `.env` files if you add configuration later; `.gitignore` already ignores them.

### Run

```bash
npm start
```

Vite serves the app at [http://localhost:5173](http://localhost:5173) and reloads when you edit source files. The first paint requests ten facts in parallel.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` / `npm run dev` | Development server on port 5173 |
| `npm test` | Vitest (`src/App.test.jsx`) |
| `npm run build` | Production bundle in `build/` |
| `npm run preview` | Preview the production build |

`src/App.test.jsx` covers the first load, load-more, duplicate-id handling and the failure/Retry path with a mocked `fetch`.

`src/index.jsx` calls `reportWebVitals()` with no callback, so metrics are not logged. Pass `console.log` (or an analytics function) if you want them.

## Project structure

```
infinite-scroll-facts/
├── public/                 Static files copied into the build
│   ├── index.html          Title, SEO, and social meta tags
│   ├── manifest.json       Named PWA manifest (not linked from index.html)
│   ├── site.webmanifest    Manifest linked from index.html
│   ├── logo.png            Header logo
│   └── .well-known/        security.txt
├── src/
│   ├── App.js              Fetching, scroll, and the load-more button
│   ├── App.css             Cyberpunk styles and animations
│   ├── index.js            React root
│   ├── index.css           Base body styles
│   └── reportWebVitals.js  web-vitals loader
├── package.json
└── LICENSE
```

The app has one screen and no router.

## How it works

`fetchFacts(count)` requests `count` random facts in parallel (`Promise.allSettled`) and appends the new `{ id, text }` pairs to state. The scroll component’s `next` handler fetches one fact; the button and the initial effect fetch a batch of ten (`FACTS_PER_BATCH`).

The API can return the same `id` twice, so facts are deduplicated by `id` against everything already shown before rendering — no duplicate React keys. A failed or rate-limited request is treated as transient: facts that did arrive still show, an error with a **Retry** button appears (retrying only the failed count, with a small exponential backoff), and `hasMore` stays true so one failure never ends the feed. There is still no paging cursor or local cache.

Implemented in OVERDRIVE: search/filter over loaded facts, per-fact copy/share, facts-absorbed HUD. Planned ideas that are **not** implemented: accounts, a theme toggle, offline cache, and categories.

## Deployment

Live at https://doomscroll.humza.website (Cloudflare Workers static assets, `wrangler.jsonc` serves `./build`). **DOOM SCROLL OVERDRIVE** redesign uses React Bits components (see `src/components/react-bits/NOTICE.md`).

Agents deploy by activating the GitHub Actions workflow — no local wrangler auth needed:

```bash
gh workflow run deploy.yml --repo Hum2a/infinite-scroll-facts
```

It also runs on push to `master` (app paths only): install → test → build → wrangler deploy → live smoke check for "DOOM SCROLL OVERDRIVE". Requires repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (GitHub Settings → Secrets and variables → Actions; never paste values in chat or commits).

The browser calls `uselessfacts.jsph.pl` directly, so the host does not need an API key or a backend.

## Releasing

The npm package is [`doomscroll-facts`](packages/doomscroll-facts). Publish it from the Actions tab: open **Release** (`.github/workflows/release.yml`), choose **Run workflow**, and pick a `patch`, `minor`, or `major` bump. Leave **dry run** off to publish. A dry run installs, tests, builds, and bumps the version on the runner only. It does not publish to npm or push the commit and tag.

The workflow pushes the version commit and `v*` tag to the default branch (`master`) and opens a GitHub Release with generated notes. It uses npm trusted publishing (OIDC, with provenance). Until that is configured, a repository secret named `NPM_TOKEN` is used as `NODE_AUTH_TOKEN` when it exists.

One-time setup on [npmjs.com](https://www.npmjs.com/package/doomscroll-facts): package **Settings → Trusted Publisher → GitHub Actions**. Owner `Hum2a`, repository `infinite-scroll-facts`, workflow filename `release.yml`. Leave the environment empty unless you add one to the workflow.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Licence

[MIT](LICENSE) © 2026 Humza Butt.

## Contact

Humza Butt — [GitHub @Hum2a](https://github.com/Hum2a)

Security reports: [SECURITY.md](SECURITY.md). Other questions: [SUPPORT.md](SUPPORT.md).

## Acknowledgements

- [Useless Facts API](https://uselessfacts.jsph.pl/)
- [react-infinite-scroll-component](https://www.npmjs.com/package/react-infinite-scroll-component)
- [Vite](https://vite.dev/)
