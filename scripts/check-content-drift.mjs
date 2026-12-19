#!/usr/bin/env node
// Read-only. Figures and dates in index.html follow data/ through
// scripts/sync-copy.mjs (run with --check by npm test). This adds the checks
// that script does not cover. Fix: change the page.
import { read, finish } from "./lib.mjs";
const p = [];
// in-page anchors resolve
for (const [, id] of read("index.html").matchAll(/href="#([\w-]+)"/g)) if (!new RegExp(`id="${id}"`).test(read("index.html"))) p.push(`index.html links to #${id}, which does not exist`);
// no page links to the removed About, Guide or Roadmap pages
for (const f of ["index.html", "atlas.js"]) for (const gone of ["about.html", "guide.html", "roadmap.html"]) if (read(f).includes(gone)) p.push(`${f} links to ${gone}, which was removed`);
finish("Content drift check", p);
