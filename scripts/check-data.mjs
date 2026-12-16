#!/usr/bin/env node
// Read-only integrity check on data/. Two outcomes: good, or what is wrong.
import { json, finish } from "./lib.mjs";
const p = [];
const u = json("data/unhcr.json");
if (u.countries.length < 150) p.push(`unhcr.json has only ${u.countries.length} countries`);
for (const c of u.countries) for (const k of ["h", "u", "d", "f", "s", "p"]) if (!Number.isInteger(c[k]) || c[k] < 0) p.push(`${c.i}.${k} is not a whole number`);
const iso = new Set(u.countries.map(c => c.i));
for (const [o, a, v] of u.routes) { if (!iso.has(o) || !iso.has(a)) p.push(`route ${o}>${a} names an unknown country`); if (v < u.min_route) p.push(`route ${o}>${a} is below min_route`) }
const s = json("data/sites.json");
for (const x of s.sites) { const [n, c, t, lon, lat] = x; if (!n || Math.abs(lon) > 180 || Math.abs(lat) > 90 || ![54, 55, 38, 6, 7].some(() => true)) p.push(`site ${n} in ${c} is malformed`) }
const ev = json("data/events.json").events;
for (const e of ev) { for (const k of ["id", "type", "year", "date", "title", "text", "source", "country"]) if (!e[k]) p.push(`event ${e.id || "?"} has no ${k}`) ; if (!["conflict", "disease", "disaster", "exodus"].includes(e.type)) p.push(`event ${e.id} has unknown type ${e.type}`) }
const ids = ev.map(e => e.id); if (new Set(ids).size !== ids.length) p.push("event ids are not unique");
for (const r of json("data/routes.json").routes) { if (!r.source) p.push(`route ${r.id} has no source`); if (!(r.points || []).length) p.push(`route ${r.id} has no points`) }
const irc = json("data/irc.json");
for (const k of ["programs", "watchlist_2027", "us_offices"]) if (!Array.isArray(irc[k]) || !irc[k].length) p.push(`irc.json ${k} is empty`);
finish("Data integrity check", p);
