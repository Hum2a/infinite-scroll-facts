# Security policy

DoomScroll is a static React front end. It does not authenticate users, store data, or hold API keys. Facts are fetched in the browser from `https://uselessfacts.jsph.pl/random.json?language=en`.

## Supported versions

| Version | Supported |
| --- | --- |
| `master` | Yes |

There are no release tags. Security fixes land on `master`.

## Reporting a vulnerability

Open a [GitHub security advisory](https://github.com/Hum2a/infinite-scroll-facts/security/advisories/new) if your GitHub account can, or email the address published on Humza Butt’s GitHub profile. Please do not file a public issue for an unfixed vulnerability.

Include what you did, what you expected, and the browser and Node version. There is no bug-bounty programme. You should hear back within 14 days.

## Out of scope

Availability or content of the Useless Facts API, and issues that require the visitor to paste malicious content into their own browser console, are out of scope for this repository.
