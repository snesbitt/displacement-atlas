#!/usr/bin/env node
// Read-only. Fails when a dated figure has passed its own expiry, so nothing
// past its date renders as current (portfolio hard rule 3).
//   - any event or route with as_of + max_age_days
//   - UNHCR data: fails 400 days after as_of, by which time a newer release is out
//   - IRC programs and Watchlist: fails 180 days after they were read
// Fix: refresh the source, update the figure and its as_of, or remove it.
import { json, finish } from "./lib.mjs";
const today = new Date(process.env.TODAY || new Date().toISOString().slice(0, 10));
const age = d => Math.floor((today - new Date(d)) / 864e5);
const problems = [];
const expire = (what, date, days) => { if (!date) return problems.push(`${what} has no date`); const a = age(date); if (a > days) problems.push(`${what} is ${a} days old (limit ${days}, dated ${date}). Refresh it or remove it.`) };
for (const e of json("data/events.json").events) if (e.max_age_days) expire(`event "${e.id}"`, e.as_of, e.max_age_days);
for (const r of json("data/routes.json").routes) if (r.max_age_days) expire(`route "${r.id}"`, r.as_of, r.max_age_days);
expire("UNHCR data (data/unhcr.json)", json("data/unhcr.json").as_of, 400);
expire("IRC programs (data/irc.json)", json("data/irc.json").read, 180);
expire("Watchlist key facts (data/irc.json)", (json("data/irc.json").watchlist_facts || {}).read, 180);
expire("Camp locations (data/sites.json)", json("data/sites.json").read, 400);
finish("Freshness check", problems);
