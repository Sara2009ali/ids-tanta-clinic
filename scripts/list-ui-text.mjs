// Lists every English UI string written as tx("...") or msg("...") in src/.
// Each must have an Arabic entry in src/lib/i18n/ui-text-catalog.ts (or in
// the server-messages catalog); ui-text-catalog.test.ts enforces that.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(name) && !/\.test\./.test(name)) out.push(p);
  }
  return out;
}

export function listUiText(root = "src") {
  const found = new Map();
  for (const file of walk(root)) {
    const src = readFileSync(file, "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
    const add = (raw) => {
      const text = JSON.parse(`"${raw}"`);
      if (!found.has(text)) found.set(text, file);
    };
    for (const m of src.matchAll(/\b(?:tx|msg)\(\s*"((?:[^"\\]|\\.)*)"/g)) add(m[1]);
    // tx(cond ? "one" : "other", ...): both branches are UI text too.
    const str = '"((?:[^"\\\\]|\\\\.)*)"';
    const ternary = new RegExp(`\\btx\\(\\s*[^,"()]*(?:\\([^()]*\\)[^,"()]*)*\\?\\s*${str}\\s*:\\s*${str}`, "g");
    for (const m of src.matchAll(ternary)) {
      add(m[1]);
      add(m[2]);
    }
  }
  return found;
}

if (process.argv[1] && process.argv[1].endsWith("list-ui-text.mjs")) {
  for (const [text] of listUiText()) console.log(text);
}
