# Displacement Atlas: working notes

How it runs. PROJECT.md is the charter and wins on scope.

## Run it

`npm run serve`, then open http://localhost:8000. No install step.

## Refresh UNHCR data

UNHCR publishes mid-year figures each November and end-year figures each June.
When one is out, run the "Refresh UNHCR data" workflow from the Actions tab, or
locally:

```
node scripts/build-unhcr.mjs --year 2026 --period end-year --prev-year 2026 \
  --prev-period mid-year --as-of 2026-12-31 --published YYYY-MM-DD
```

Then update the figures on About and the Roadmap until `npm test` passes.
The mirror is raw.githubusercontent.com/datasets/refugees-by-country. The
UNHCR API itself was not reachable from the build machine in December 2026.

## Things that go stale

- `ebola26` in events.json expires 21 days after its `as_of`. Update the case
  counts from ECDC or WHO, or end the event's date.
- IRC programs and the Watchlist expire 180 days after `read`. The Watchlist
  key facts (`watchlist_facts` in irc.json) have their own `read` and the same
  180 days. The next Watchlist comes out each December: replace the facts then.
- The camp layer covers 27 countries. Adding more means querying the UNHCR
  geoservices layer country by country.

## Log

- **2026-12-15.** Built from the artifact. Three looks tried: dark data style,
  vintage parchment with ships, then the current modern globe. Susan's notes:
  about people not ships, not too dense, keep the timeline, globe dominates.
  Added the 1:50m map, Newsreader, Lucide icons, Stories, the population line,
  keys and help after she shared The Human Atlas's credits and help text.
