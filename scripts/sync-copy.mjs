#!/usr/bin/env node
// Keeps every figure and date that index.html states in step with data/.
// Each one sits in an element marked data-fig="key"; this script recomputes
// the key from data/ and writes it in. The page title and the year slider's
// bounds follow the release too.
//
//   node scripts/sync-copy.mjs          rewrite index.html
//   node scripts/sync-copy.mjs --check  write nothing; fail if anything is stale
//
// The weekly refresh runs it after build-unhcr.mjs, so a new UNHCR release
// updates the page's words as well as its numbers.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, read, json, finish } from "./lib.mjs";

const u = json("data/unhcr.json"), s = json("data/sites.json");
const sum = k => u.countries.reduce((a, c) => a + (c[k] || 0), 0);
const mil = v => (v / 1e6).toFixed(1) + " million";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const longDate = iso => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${MONTHS[m - 1]} ${y}` };

const [half, yr] = u.period.split("-"); // "mid", "2026"
const year = +yr, mid = half === "mid";
const label = `${mid ? "Mid" : "End"}-${year}`; // "Mid-2026"
const report = mid
  ? `<a href="https://www.unhcr.org/mid-year-trends">Mid-Year Trends ${year}</a>`
  : `<a href="https://www.unhcr.org/global-trends">Global Trends ${year}</a>`;
const next = mid ? `Full-year ${year} figures are due mid-${year + 1}.` : `Mid-${year + 1} figures are due late ${year + 1}.`;
const first = u.trend[0];

export const FIGS = {
  edition: `${label} data`,
  period: u.period,
  asof: longDate(u.as_of),
  report,
  next,
  unrwa: mil(sum("u")),
  idps: mil(sum("d")),
  campcountries: String(new Set(s.sites.map(x => x[1])).size),
  trendspan: `${first[1] === "mid-year" ? "mid" : "end"}-${first[0]} to ${u.period}`,
  year: String(year),
  cap: `Data as of ${u.period}`,
};

const file = "index.html";
let html = read(file);
const before = html, seen = new Set();
html = html.replace(/(<(\w+)[^>]*\bdata-fig="([\w-]+)"[^>]*>)([\s\S]*?)(<\/\2>)/g, (all, open, tag, key, inner, close) => {
  if (!(key in FIGS)) return all;
  seen.add(key);
  return open + FIGS[key] + close;
});
html = html.replace(/<title>[^<]*<\/title>/, `<title>Displacement Atlas ${year}</title>`);
html = html.replace(/(<input id="yrin"[^>]*\bmax=")\d{4}(")/, `$1${year}$2`).replace(/(<input id="yrin"[^>]*\bvalue=")\d{4}(")/, `$1${year}$2`);

const p = [];
for (const k of Object.keys(FIGS)) if (!seen.has(k)) p.push(`${file} has no data-fig="${k}" element`);
if (process.argv.includes("--check")) {
  if (html !== before) p.push(`${file} states figures that no longer match data/. Run: node scripts/sync-copy.mjs`);
  finish("Copy sync check", p);
} else {
  if (html !== before) writeFileSync(join(ROOT, file), html);
  finish(`sync-copy: ${file} ${html === before ? "already matched" : "updated from"} data/`, p);
}
