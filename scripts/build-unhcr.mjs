#!/usr/bin/env node
// Rebuild data/unhcr.json from UNHCR's Refugee Data Finder tables, read from
// the datahub.io mirror on GitHub (the UNHCR API is not reachable from the
// build machine). This is the only script that writes UNHCR numbers.
//
// Usage:
//   node scripts/build-unhcr.mjs --year 2026 --period mid-year \
//     --prev-year 2025 --prev-period end-year \
//     --as-of 2026-06-30 --published 2026-11-17 [--dry-run]
//
// Publish nothing partial: if a file is missing, a period is absent, or the
// result is smaller than a sane floor, it exits non-zero and writes nothing.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const OUT = join(ROOT, "data", "unhcr.json");
const BASE = "https://raw.githubusercontent.com/datasets/refugees-by-country/main/data/";
const MIN_ROUTE = 50000;

const arg = (k, req = true) => {
  const i = process.argv.indexOf("--" + k);
  const v = i > -1 ? process.argv[i + 1] : undefined;
  if (req && !v) fail(`--${k} is required`);
  return v;
};
function fail(msg) { console.error("build-unhcr: " + msg + ". Nothing written."); process.exit(1); }

const year = arg("year"), period = arg("period"), prevYear = arg("prev-year"), prevPeriod = arg("prev-period");
const asOf = arg("as-of"), published = arg("published");
const dry = process.argv.includes("--dry-run");
for (const [k, v] of [["as-of", asOf], ["published", published]]) if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) fail(`--${k} must be YYYY-MM-DD`);

function parseCSV(text) {
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += ch; continue }
    if (ch === '"') q = true; else if (ch === ",") { row.push(cur); cur = "" } else if (ch === "\n") { row.push(cur); rows.push(row); row = []; cur = "" } else if (ch !== "\r") cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  const head = rows.shift();
  return rows.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
async function get(name) {
  const res = await fetch(BASE + name);
  if (!res.ok) fail(`${name}: HTTP ${res.status}`);
  const rows = parseCSV(await res.text());
  if (rows.length < 1000) fail(`${name}: only ${rows.length} rows`);
  return rows;
}
const n = x => { const v = Math.trunc(Number(x)); return Number.isFinite(v) ? v : 0 };
const abroad = r => n(r.refugees) + n(r.asylum_seekers) + n(r.other_in_need_of_protection);

const [asy, ori, pair] = await Promise.all([get("by-asylum.csv"), get("by-origin.csv"), get("asylum-origin.csv")]);
const isNow = r => r.year === year && r.period === period;
const isPrev = r => r.year === prevYear && r.period === prevPeriod;
if (!asy.some(isNow)) fail(`by-asylum.csv has no ${year} ${period} rows`);
if (!ori.some(isNow)) fail(`by-origin.csv has no ${year} ${period} rows`);
if (!pair.some(isNow)) fail(`asylum-origin.csv has no ${year} ${period} rows`);
if (!asy.some(isPrev)) fail(`by-asylum.csv has no ${prevYear} ${prevPeriod} rows`);

const NUM = JSON.parse(readFileSync(join(HERE, "iso-numeric.json"), "utf8"));
const C = new Map();
const g = (iso, name) => { if (!C.has(iso)) C.set(iso, { i: iso, n: name, id: NUM[iso] || "", h: 0, u: 0, d: 0, f: 0, s: 0, rr: 0, ri: 0, p: 0 }); return C.get(iso) };
for (const r of asy.filter(isNow)) {
  const c = g(r.country_of_asylum_iso, r.country_of_asylum);
  Object.assign(c, { h: abroad(r), u: n(r.unrwa_refugees), d: n(r.idps), s: n(r.stateless), rr: n(r.returned_refugees), ri: n(r.returned_idps) });
}
for (const r of ori.filter(isNow)) g(r.country_of_origin_iso, r.country_of_origin).f = abroad(r);
const prev = new Map(asy.filter(isPrev).map(r => [r.country_of_asylum_iso, abroad(r)]));
const routes = [];
for (const r of pair.filter(isNow)) {
  const o = r.country_of_origin_iso, a = r.country_of_asylum_iso;
  if (o === "UNK" || o === "STA" || o === a) continue;
  const v = abroad(r);
  if (v >= MIN_ROUTE) { routes.push([o, a, v]); g(o, r.country_of_origin); g(a, r.country_of_asylum) }
}
routes.sort((x, y) => y[2] - x[2]);
for (const c of C.values()) c.p = prev.get(c.i) || 0;

// yearly totals for the timeline's population line: every end-year from 2011,
// then the current release
const trendMap = new Map();
for (const r of asy) {
  const y = +r.year;
  if (y < 2011 || +y > +year) continue;
  if (r.period !== "end-year" && !isNow(r)) continue;
  if (y === +year && !isNow(r)) continue;
  const t = trendMap.get(y) || [y, r.period, 0, 0, 0];
  t[2] += abroad(r); t[3] += n(r.idps); t[4] += n(r.unrwa_refugees);
  trendMap.set(y, t);
}
const trend = [...trendMap.values()].sort((a, b) => a[0] - b[0]);
if (trend.length < 10) fail(`only ${trend.length} years for the trend line`);
const countries = [...C.values()];
const total = k => countries.reduce((s, c) => s + c[k], 0);
if (countries.length < 150) fail(`only ${countries.length} countries`);
if (routes.length < 50) fail(`only ${routes.length} routes of ${MIN_ROUTE}+`);
if (total("h") < 1e7 || total("d") < 1e7) fail("totals are implausibly small");

const label = (period === "mid-year" ? "mid-" : "end-") + year;
const old = JSON.parse(readFileSync(OUT, "utf8"));
const out = {
  ...old,
  period: label, as_of: asOf, published,
  previous: (prevPeriod === "mid-year" ? "mid-" : "end-") + prevYear,
  min_route: MIN_ROUTE,
  trend_fields: ["year", "period", "abroad", "idps", "unrwa"],
  trend,
  countries, routes,
};
console.log(`build-unhcr: ${label}, ${countries.length} countries, ${routes.length} routes, hosted ${total("h")}, IDPs ${total("d")}`);
if (dry) { console.log("build-unhcr: dry run, nothing written."); process.exit(0) }
writeFileSync(OUT, JSON.stringify(out));
console.log("build-unhcr: wrote data/unhcr.json. Update About and roadmap figures, then run npm test.");
