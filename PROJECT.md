# Displacement Atlas: Project Charter

**v2 · 2026-12-16.** Source of truth for scope, hard rules, the data model and
the QA checklist. When this file and CLAUDE.md disagree about scope, this file
wins. Read both before changing anything.

## What it is

An interactive globe of forced displacement at mid-2026, from public data.
Two views: World (all displacement) and IRC (where the International Rescue
Committee serves clients). A timeline and a Stories index cover the crises
behind the numbers from 2011 to 2026.

The fifth tool on The Agentic Portfolio hub (theagenticportfolio.org). Follows the portfolio conventions: static
HTML, CSS and one JS file, no build step, GitHub to Netlify, no accounts, no
analytics.

## Hard rules

1. Never push to `main` from a Claude session. Commit, then hand Susan the push command.
2. A job that writes is never a job that checks. `test.yml` only reads.
   `refresh-unhcr.yml` only writes, and only to a pull request. The weekly
   Claude review only reads and reports.
3. Never show an estimate as data. Never fill a gap with a plausible number.
   A dated figure past its `max_age_days` fails `npm test`.
4. Publish nothing partial. `build-unhcr.mjs` stops and writes nothing on any gap.
5. No automation deletes anything.
6. Change one thing at a time.
7. No accounts, no analytics, no third-party requests at runtime. Fonts, d3,
   topojson and images are served from this site.
8. No credentials anywhere. The site has none and needs none.

## Project-specific rules

- **Clients, not refugees, in the IRC view.** The IRC calls the people it
  serves clients. UNHCR counts are not IRC client numbers, and the IRC view
  says so. `check-copy.mjs` enforces both.
- **One UNHCR release at a time.** Never mix mid-year and end-year figures in
  one total. The release date shows on screen.
- **No close-up photos of displaced people.** Story images are satellite views,
  places, aircraft, micrographs, or crowds at public protests. Each carries its
  Commons credit and licence link.
- **No em dashes** in anything a reader sees (EDITORIAL_STYLE.md).

## Data model

| File | What | Written by |
|---|---|---|
| `data/unhcr.json` | Per-country totals (`h` hosted, `f` fled, `d` IDPs, `u` UNRWA, `s` stateless, `p` hosted at previous release), routes of 50,000+, yearly `trend` | `scripts/build-unhcr.mjs` |
| `data/sites.json` | Camp and IDP site points `[name, ISO3, type, lon, lat]` from UNHCR geoservices | by hand, read 2026-12-15 |
| `data/events.json` | Crises with date, sourced text, optional `as_of` + `max_age_days`, optional `image` | by hand |
| `data/routes.json` | IOM irregular migration routes, schematic lines | by hand |
| `data/irc.json` | IRC programs, 2027 Watchlist, US offices | by hand, read 2026-12-15 |
| `data/world-110m.json`, `world-50m.json`, `water.json` | Natural Earth outlines, lakes and rivers | from npm world-atlas and Natural Earth |

Text in `events.json` can hold `{fled:ISO}`, `{idp:ISO}`, `{hosted:ISO}` and
`{route:AAA>BBB}`, filled from `unhcr.json` at load.

## Design

Fonts: Newsreader and DM Sans, self-hosted (SIL OFL). This departs from the
house Lora because the atlas follows The Human Atlas's pairing, at Susan's
request on 2026-12-15. Icons: Lucide (ISC), inlined.

## Scheduled jobs

See CLAUDE.md, "What runs on a schedule". Adding or changing one means
updating that table, the About and Guide pages, and the cadence check in
`check-content-drift.mjs` in the same commit.

## QA checklist

- `npm test` passes.
- Both views load with no console errors. The IRC view never says "refugees"
  for IRC clients.
- After deploy: `npm run check:deploy -- --wait`, then `npm run smoke`.

## Changelog

- **v2 · 2026-12-16.** On GitHub and the portfolio hub. UNHCR refresh runs
  every Monday and opens a pull request only when a newer release exists.
  Weekly Claude review of hand-kept layers, report only. Cadence claims on
  the pages are now checked against the crons.
- **v1 · 2026-12-15.** First charter. Repo created from the artifact build.
