#!/usr/bin/env node
// Read-only. Asks the UNHCR mirror whether it holds a release newer than the
// one in data/unhcr.json. Writes nothing to the repo.
//
// Prints one line of build-unhcr.mjs arguments when a newer release is there,
// and "none" when not. Under GitHub Actions it also sets the step outputs
// found, year, period, prev_year, prev_period, as_of and published.
//
// UNHCR's own publication date is not in the mirror. "published" is set to
// the day this script first saw the release, and the pull request asks a
// person to correct it before merging.
import { appendFileSync } from "node:fs";
import { json } from "./lib.mjs";

const URL = "https://raw.githubusercontent.com/datasets/refugees-by-country/main/data/by-asylum.csv";
const rank = (y, p) => +y * 2 + (p === "end-year" ? 1 : 0);
const label = (y, p) => (p === "mid-year" ? "mid-" : "end-") + y;

const cur = json("data/unhcr.json").period; // e.g. "mid-2026"
const m = /^(mid|end)-(\d{4})$/.exec(cur);
if (!m) { console.error(`next-unhcr-release: data/unhcr.json period "${cur}" is not mid-YYYY or end-YYYY`); process.exit(1) }
const curYear = m[2], curPeriod = m[1] + "-year";

const res = await fetch(URL);
if (!res.ok) { console.error(`next-unhcr-release: mirror returned HTTP ${res.status}. Nothing to compare.`); process.exit(1) }
const seen = new Set();
for (const line of (await res.text()).split("\n").slice(1)) {
  const [y, p] = line.split(",", 2);
  if (/^\d{4}$/.test(y) && (p === "mid-year" || p === "end-year")) seen.add(`${y},${p}`);
}
let best = null;
for (const k of seen) { const [y, p] = k.split(","); if (!best || rank(y, p) > rank(best[0], best[1])) best = [y, p] }
if (!best) { console.error("next-unhcr-release: the mirror lists no releases. Nothing to compare."); process.exit(1) }

const out = { found: "false" };
if (rank(best[0], best[1]) > rank(curYear, curPeriod)) {
  Object.assign(out, {
    found: "true", year: best[0], period: best[1], prev_year: curYear, prev_period: curPeriod,
    as_of: `${best[0]}-${best[1] === "mid-year" ? "06-30" : "12-31"}`,
    published: new Date().toISOString().slice(0, 10),
  });
  console.log(`next-unhcr-release: ${label(...best)} is in the mirror; the atlas shows ${cur}.`);
  console.log(`--year ${out.year} --period ${out.period} --prev-year ${out.prev_year} --prev-period ${out.prev_period} --as-of ${out.as_of} --published ${out.published}`);
} else {
  console.log(`next-unhcr-release: none. The newest release in the mirror is ${label(...best)}, which the atlas already shows.`);
}
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(out).map(([k, v]) => `${k}=${v}\n`).join(""));
