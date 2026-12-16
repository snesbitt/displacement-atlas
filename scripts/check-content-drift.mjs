#!/usr/bin/env node
// Read-only. Every figure the About, Guide and Roadmap pages state is
// recomputed from data/ and must appear as written. Fix: change the page.
import { read, json, text, finish } from "./lib.mjs";
const u = json("data/unhcr.json"), s = json("data/sites.json"), ev = json("data/events.json").events, rt = json("data/routes.json").routes, irc = json("data/irc.json");
const sum = k => u.countries.reduce((a, c) => a + c[k], 0);
const m = v => (v / 1e6).toFixed(1) + " million";
const camps = new Set(s.sites.map(x => x[1])).size;
const firstYear = Math.min(...ev.map(e => e.year)), lastYear = Math.max(...ev.map(e => e.year));
const expect = {
  "about.html": [m(sum("h")) + " people were living outside", m(sum("d")) + " were displaced inside", m(sum("u")) + " Palestine refugees", `${ev.length} crises from ${firstYear} to ${lastYear}`, `${rt.length} irregular migration routes`, `formal settlements in ${camps} countries`, "100,000 people or more", "one dot stands for 50,000"],
  "roadmap.html": [`${s.sites.length.toLocaleString("en-US")} camp and IDP site locations`, `${irc.programs.length} country programs`, `${ev.length} EVENTS`, `${rt.length} MIGRATION ROUTES`, `covers ${camps} countries`, `Camps Beyond ${camps} Countries`, `from ${firstYear} to ${lastYear}`],
};
const p = [];
for (const [f, needs] of Object.entries(expect)) { const t = text(read(f)).toLowerCase(); for (const n of needs) if (!t.includes(n.toLowerCase())) p.push(`${f} should say "${n}" (recomputed from data/)`) }
const js = read("atlas.js");
if (!/const PER=50000;/.test(js)) p.push("atlas.js changed dots-per-person; update About");
if (!/const MINR=100000;/.test(js)) p.push("atlas.js changed the route floor; update About and Guide");
// cadence words match the real crons: the pages say the refresh and the
// checks run every Monday, with the refresh first
const cron = f => (/cron:\s*"([^"]+)"/.exec(read(`.github/workflows/${f}`)) || [])[1] || "";
const [rc, tc] = [cron("refresh-unhcr.yml"), cron("test.yml")];
if (rc.split(" ")[4] !== "1") p.push(`refresh-unhcr.yml runs on "${rc}", but About, Guide and Roadmap say every Monday. Change the cron or the pages.`);
if (tc.split(" ")[4] !== "1") p.push(`test.yml runs on "${tc}", but About and Guide say every Monday. Change the cron or the pages.`);
if (+rc.split(" ")[1] >= +tc.split(" ")[1]) p.push(`Guide says the refresh runs before the checks, but refresh-unhcr.yml (${rc}) is not earlier than test.yml (${tc}).`);
for (const f of ["about.html", "guide.html", "roadmap.html"]) if (!/every Monday/i.test(text(read(f)))) p.push(`${f} no longer says "every Monday"; check it against the workflow crons.`);
// in-page anchors resolve
for (const f of ["about.html", "guide.html", "roadmap.html", "index.html"]) for (const [, file, id] of read(f).matchAll(/href="([a-z-]*\.html)?#([\w-]+)"/g)) { const target = read(file || f); if (!new RegExp(`id="${id}"`).test(target)) p.push(`${f} links to ${file || ""}#${id}, which does not exist`) }
finish("Content drift check", p);
