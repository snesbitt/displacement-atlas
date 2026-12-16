#!/usr/bin/env node
// Read-only voice checks on everything a reader sees.
//   - no em dashes (EDITORIAL_STYLE.md)
//   - the IRC view calls the people the IRC serves "clients", never "refugees",
//     and says UNHCR counts are not IRC client numbers
import { read, pages, finish } from "./lib.mjs";
const p = [];
const files = [...pages(), "atlas.js", "data/events.json", "data/routes.json", "data/irc.json"];
for (const f of files) { const t = read(f); const n = (t.match(/—/g) || []).length; if (n) p.push(`${f} has ${n} em dash${n > 1 ? "es" : ""}. Rewrite as two sentences or use a comma.`) }
const js = read("atlas.js");
const a = js.indexOf("if(view==='irc'){const ir"), b = js.indexOf("else{card.innerHTML", a);
if (a < 0 || b < 0) p.push("could not find the IRC summary in atlas.js; update check-copy.mjs");
else { const irc = js.slice(a, b); if (/refugee/i.test(irc)) p.push("the IRC summary says 'refugee'. The IRC calls the people it serves clients."); if (!/not IRC client numbers/.test(irc)) p.push("the IRC summary must say counts are not IRC client numbers") }
if (!/IRC serves clients here/.test(js)) p.push("country tooltips in the IRC view must say 'IRC serves clients here'");
// Watchlist key facts are the IRC report's global figures: shown inside the IRC summary, credited to the report
const kf = js.slice(js.indexOf("function keyFacts()"), js.indexOf("function summary()"));
if (a >= 0 && b >= 0 && !js.slice(a, b).includes("keyFacts()")) p.push("the IRC summary no longer shows the Watchlist key facts");
if (!/Global figures quoted from the/.test(kf)) p.push("the Watchlist key facts must say they are global figures quoted from the IRC report");
finish("Copy check", p);
