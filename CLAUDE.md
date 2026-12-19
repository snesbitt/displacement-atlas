# Displacement Atlas: working notes

How it runs. PROJECT.md is the charter and wins on scope.

## Run it

`npm run serve`, then open http://localhost:8000. No install step.

## The atlas updates itself

| When (UTC) | What | Writes? |
|---|---|---|
| Mondays 17:00 | `refresh-unhcr.yml`: `next-unhcr-release.mjs` asks the mirror for a newer release. If there is one: `build-unhcr.mjs` rebuilds `data/unhcr.json`, `sync-copy.mjs` rewrites every figure and date in `index.html`, `npm test` runs, and only if it passes the two files are committed to main | `data/unhcr.json` and `index.html`, on main |
| Mondays 18:00 | `test.yml`: `npm test`, then `check:deploy` and `smoke` against the live site | No |
| Sundays, Claude task "Displacement atlas weekly review" | Reads the hand-kept layers' expiry dates (Ebola, IRC, Watchlist), looks up current figures, reports to Susan | No |

Nothing in the page hard-codes the release. The card, timeline and year read
`data/unhcr.json` at runtime; static text in `index.html` sits in
`data-fig="..."` elements that `sync-copy.mjs` fills (`--check` in `npm test`
fails when they drift). Add a new figure the same way, never as a literal.

UNHCR publishes mid-year figures each November and end-year figures each June.
To force a refresh, run "Refresh UNHCR data" from the Actions tab, or locally:

```
node scripts/next-unhcr-release.mjs     # read-only, prints the arguments
node scripts/build-unhcr.mjs --year 2026 --period end-year --prev-year 2026 \
  --prev-period mid-year --as-of 2026-12-31 --published YYYY-MM-DD
node scripts/sync-copy.mjs && npm test
```

The mirror is raw.githubusercontent.com/datasets/refugees-by-country. It has
no publication date, so the page does not state one. The UNHCR API itself was
not reachable from the build machine in December 2026.

GitHub turns off scheduled workflows in a public repo after 60 days with no
commits. If the Monday runs stop, re-enable them from the Actions tab.

## Deploy

Netlify project `displacement-atlas`. Pushes to main publish only once the
Netlify project is linked to this repo; until then deploy by hand and confirm
with `npm run check:deploy`.

## Things that go stale

- `ebola26` in events.json expires 21 days after its `as_of`. Update the case
  counts from ECDC or WHO, or end the event's date.
- IRC programs and the Watchlist expire 180 days after `read`.
- The camp layer covers 27 countries. Adding more means querying the UNHCR
  geoservices layer country by country.

## Log

- **2026-12-15.** Built from the artifact. Three looks tried: dark data style,
  vintage parchment with ships, then the current modern globe. Susan's notes:
  about people not ships, not too dense, keep the timeline, globe dominates.
  Added the 1:50m map, Newsreader, Lucide icons, Stories, the population line,
  keys and help after she shared The Human Atlas's credits and help text.
- **2026-12-19.** Simplified toward The Human Atlas (wordmark, whole globe,
  shorter card, quiet camps, folding key). About, Guide and Roadmap pages
  removed at Susan's request; Sources is the one reference panel. The weekly
  refresh now updates the page itself and commits to main once tests pass.
