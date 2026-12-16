// Shared helpers for the read-only checks. Nothing here writes.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const read = f => readFileSync(join(ROOT, f), "utf8");
export const json = f => JSON.parse(read(f));
export const pages = () => readdirSync(ROOT).filter(f => f.endsWith(".html"));
export const text = html => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
export function finish(name, problems) {
  if (problems.length) { console.error(`${name} FAILED:\n` + problems.map(p => "  - " + p).join("\n")); process.exit(1) }
  console.log(`${name} passed.`);
}
