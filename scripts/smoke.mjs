#!/usr/bin/env node
// Read-only smoke test of the LIVE site. Checks the pipeline a visitor relies
// on: pages load, the data files parse and carry the release the repo holds,
// and internal files stay blocked. Run after a deploy: npm run smoke
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, json } from "./lib.mjs";
const cfg = JSON.parse(readFileSync(join(ROOT, "scripts", "deploy-fresh.config.json"), "utf8"));
const base = (process.env.SITE || cfg.baseUrl).replace(/\/+$/, "");
const p = [];
const hit = async (path) => { const r = await fetch(base + path + (path.includes("?") ? "&" : "?") + "smoke=" + Date.now()); return r };
for (const page of ["/", "/about.html", "/guide.html", "/roadmap.html"]) { const r = await hit(page); if (!r.ok) p.push(`${page} returned ${r.status}`) }
for (const f of ["unhcr", "events", "routes", "sites", "irc", "world-110m", "world-50m", "water"]) {
  const r = await hit(`/data/${f}.json`);
  if (!r.ok) { p.push(`/data/${f}.json returned ${r.status}`); continue }
  try { const d = await r.json(); if (f === "unhcr" && d.as_of !== json("data/unhcr.json").as_of) p.push(`live UNHCR data is ${d.as_of}, repo has ${json("data/unhcr.json").as_of}`) } catch { p.push(`/data/${f}.json is not valid JSON`) }
}
for (const f of ["/CLAUDE.md", "/PROJECT.md", "/README.md", "/package.json", "/scripts/lib.mjs", "/tests/", "/.github/workflows/test.yml"]) { const r = await hit(f); if (r.status !== 404) p.push(`${f} should be blocked but returned ${r.status}. Check the redirects in netlify.toml.`) }
if (p.length) { console.error(`Smoke test FAILED for ${base}:\n` + p.map(x => "  - " + x).join("\n")); process.exit(1) }
console.log(`Smoke test passed for ${base}.`);
