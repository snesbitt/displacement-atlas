// Offline tests of things that broke or nearly broke while building the atlas.
import assert from "node:assert/strict";
import { read, json } from "../scripts/lib.mjs";
const js = read("atlas.js"), html = read("index.html");
// every element id the script looks up exists in the page
const ids = [...js.matchAll(/getElementById\('([\w-]+)'\)/g)].map(m => m[1]);
const made = new Set(["cx", "lgk", "sp", "sn", "splay", "sall", "pastr", "yrt"]); // created by the script itself
for (const id of new Set(ids)) if (!made.has(id)) assert.ok(html.includes(`id="${id}"`), `index.html has no #${id}, which atlas.js uses`);
// the page loads only files that are in the repo
for (const [, src] of html.matchAll(/(?:src|href)="(?!https?:|#|mailto:)([^"]+)"/g)) assert.ok(read(src) !== undefined, `${src} is missing`);
// every data file the script fetches exists and parses
for (const [, n] of js.matchAll(/'(world-110m|world-50m|water|unhcr|sites|events|routes|irc)'/g)) json(`data/${n}.json`);
// story images exist and carry a credit and a link to their licence page
for (const e of json("data/events.json").events) if (e.image) { read(e.image.src.replace(/^\.\//, "")); assert.ok(e.image.credit && /^https:\/\/commons\.wikimedia\.org\//.test(e.image.href), `${e.id} image needs a credit and a Commons link`) }
// no third-party requests at runtime (rule 7): no external script, style or font
assert.ok(!/<script[^>]+src="https?:/.test(html), "external script in index.html");
assert.ok(!/@import|url\(https?:/.test(read("atlas.css")), "external resource in atlas.css");
assert.ok(!/fetch\('https?:/.test(js), "atlas.js fetches another site");
console.log("Atlas tests passed.");
