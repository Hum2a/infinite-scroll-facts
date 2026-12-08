# Contributing to DoomScroll

Thanks for helping improve this project. It is a small Create React App demo: one screen, no backend, and no required environment variables.

## Before you start

- Open an issue for larger changes so the direction is agreed first.
- Read the [Code of Conduct](CODE_OF_CONDUCT.md).

## Setup

```bash
git clone https://github.com/Hum2a/infinite-scroll-facts.git
cd infinite-scroll-facts
npm install
npm start
```

The dev server runs at http://localhost:3000. You need Node.js 18+ and npm.

## Pull requests

1. Branch from `master`.
2. Keep the change focused. Do not commit `node_modules`, `build/`, or `.env` files.
3. Match the existing style: functional React component, plain CSS, no new framework unless the issue asks for one.
4. Describe what changed and how you checked it (manual scroll, `npm test`, or `npm run build`).
5. `npm run eject` is irreversible. Do not eject in a pull request.

`src/App.test.js` still expects the Create React App starter text, so `npm test` fails on `master`. A pull request that updates that test to match the current UI is welcome.

## Reporting issues

Use the bug and feature templates in GitHub Issues. Include the Node version and what the browser console showed when a fact failed to load.
