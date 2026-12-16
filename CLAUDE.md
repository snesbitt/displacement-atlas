# Displacement Atlas: working notes

How it runs. PROJECT.md is the charter and wins on scope.

## Run it

`npm run serve`, then open http://localhost:8000. No install step.

## What runs on a schedule

| When (UTC) | What | Writes? |
|---|---|---|
| Mondays 17:00 | `refresh-unhcr.yml`: `scripts/next-unhcr-release.mjs` asks the mirror for a newer release; if there is one, `build-unhcr.mjs` rebuilds and a pull request opens | Only to an `auto/unhcr-*` branch |
| Mondays 18:00 | `test.yml`: `npm test`, then `check:deploy` and `smoke` against the live site | No |
| Sundays, Claude scheduled task "Displacement atlas weekly review" | Reads expiry dates in `data/`, looks up anything lapsing within 14 days at its named source, sends Susan the proposed figures | No. It never pushes |

`check-content-drift.mjs` fails if those crons stop matching "every Monday" on
About, Guide and Roadmap.

GitHub turns off scheduled workflows in a public repo after 60 days with no
commits. If the Monday runs stop, re-enable them from the Actions tab.

## Refresh UNHCR data by hand

UNHCR publishes mid-year figures each November and end-year figures each June.
The Monday job usually catches a release. To force one, run "Refresh UNHCR
data" from the Actions tab (empty inputs use the newest release in the
mirror), or locally:

```
node scripts/next-unhcr-release.mjs     # read-only, prints the arguments
node scripts/build-unhcr.mjs --year 2026 --period end-year --prev-year 2026 \
  --prev-period mid-year --as-of 2026-12-31 --published YYYY-MM-DD
```

Then update the figures on About and the Roadmap until `npm test` passes, and
replace the `published` date with UNHCR's own: the mirror does not carry it,
so a scheduled run writes the day it first saw the release.
The mirror is raw.githubusercontent.com/datasets/refugees-by-country. The
UNHCR API itself was not reachable from the build machine in December 2026.

## Deploy

Netlify project `displacement-atlas` (team susan-nesbitt), published root `.`.
The first deploy, 2026-12-16, was a direct upload. Pushes to main deploy only
once the Netlify project is linked to `snesbitt/displacement-atlas`. Until
then, check with `npm run check:deploy` after any merge: it fails when the
live site does not match the repo. Claude sessions commit; Susan pushes.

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
- **2026-12-16.** Repo on GitHub (`8874974`). Added to The Agentic Portfolio
  hub as its fifth tool. Refresh job moved from hand-run to every Monday, with
  a read-only release detector in front of it. Weekly Claude review of the
  hand-kept layers set up as a scheduled task. Roadmap phases 4 and 5 LIVE.
