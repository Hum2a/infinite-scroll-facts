# doomscroll-facts

Random facts from the [Useless Facts API](https://uselessfacts.jsph.pl/), with a built-in offline list when the network is down. Framework-free core, an optional React feed, and a CLI.

```bash
npm install doomscroll-facts
npx doomscroll-facts
```

MIT licensed. No runtime dependencies. React is an optional peer dependency, used only by the `/react` entry.

## Core

```ts
import { factOfTheDay, facts, randomFact } from 'doomscroll-facts';

const one = await randomFact({ language: 'en' });
const today = await factOfTheDay();
const batch = await facts(5, { language: 'de' });
```

| Function | Returns |
| --- | --- |
| `randomFact(options?)` | One fact from `GET /api/v2/facts/random`. |
| `factOfTheDay(options?)` | The API's fact of the day (`/today`). Offline, the same UTC date always picks the same fallback fact. |
| `facts(count, options?)` | `count` facts with duplicate ids removed. `count` is an integer from 1 to 25. |

`options`:

- `language` — passed to the API. `en` and `de` are the languages the API documents. Default `en`.
- `signal` — an `AbortSignal`. Aborting rejects with `AbortError` and does **not** use the offline list.
- `date` — used only by `factOfTheDay` for the offline pick. Default is now.

Each fact looks like:

```ts
interface Fact {
  id: string;
  text: string;
  language: string;
  source: string;
  sourceUrl?: string;
  permalink?: string;
  offline: boolean;
}
```

`offline: true` and `source: "offline"` mean the built-in list was used (network error, non-OK response, or not enough unique API facts to fill `facts(n)`).

## React

```tsx
import { FactFeed, useInfiniteFacts } from 'doomscroll-facts/react';

export function Page() {
  return <FactFeed className="feed" factClassName="card" />;
}
```

`useInfiniteFacts({ language, pageSize, root, rootMargin })` returns:

- `facts`, `loading`, `error`, `hasMore`
- `loadMore()` — request the next page
- `sentinelRef` — attach to an element after the list. An `IntersectionObserver` calls `loadMore` when it scrolls into view (default `rootMargin` is `240px`).

`<FactFeed />` is unstyled. Theme it with `className` and `factClassName`, or with the `data-doomscroll-feed`, `data-doomscroll-fact`, and `data-doomscroll-status` attributes. `renderFact`, `renderLoader`, `renderError`, and `renderEnd` replace the default nodes.

Install `react` yourself (`>=18`). The core and the CLI install without it.

## CLI

```bash
npx doomscroll-facts
npx doomscroll-facts --count 3
npx doomscroll-facts --json --language en
```

The binary is also available as `doomscroll-facts` after install.

## Publish

This package is not published yet. Releases use npm trusted publishing (GitHub OIDC). After this repo is on `master`:

1. Create the `doomscroll-facts` package on npm by publishing once, or add a trusted publisher to an existing package. In the npm package settings, add a trusted publisher:
   - Organization or user: the npm account that should own the package
   - Repository: `Hum2a/infinite-scroll-facts`
   - Workflow: `release.yml`
2. Tag a GitHub Release (for example `v0.1.0`). `.github/workflows/release.yml` checks out the tag, builds, and runs:

```bash
npm publish --provenance --access public
```

from `packages/doomscroll-facts`. No `NODE_AUTH_TOKEN` is required.

Do not run `npm publish` locally for the first public release if you want provenance; let the workflow do it. For a brand-new package name, npm's trusted-publisher flow can create the package on the first publish from that workflow. If npm asks for an initial publish from a logged-in machine, the one-time command (still not required for later releases) is:

```bash
cd packages/doomscroll-facts
npm login
npm publish --access public
```

Then turn on the trusted publisher and use GitHub Releases after that.

## Development

```bash
cd packages/doomscroll-facts
npm install
npm test
npm run build
npm pack --dry-run
```

The DoomScroll React app at the repository root still fetches facts itself. It is unchanged so the existing Create React App build stays independent of this package's compile step.
