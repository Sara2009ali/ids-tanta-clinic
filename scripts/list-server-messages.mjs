// Lists every English server message that must have an Arabic entry in
// src/lib/i18n/server-messages-catalog.ts. Used by the catalog test.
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

const STR = /"((?:[^"\\]|\\.)*)"/g;

export function listServerMessages(root = "src") {
  const found = new Map();
  const add = (msg, file) => {
    if (!found.has(msg)) found.set(msg, file);
  };
  for (const file of walk(root)) {
    // Drop comments so quoted words in prose are not mistaken for messages.
    const src = readFileSync(file, "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
    for (const m of src.matchAll(/\btr\(\s*"((?:[^"\\]|\\.)*)"\s*\)/g)) add(m[1], file);
    const isSchema = /schema\.ts$/.test(file) || /[\\/]validation\.ts$/.test(file) || /[\\/]authz[\\/]session\.ts$/.test(file);
    if (isSchema) {
      for (const m of src.matchAll(STR)) {
        const s = m[1];
        // User-facing sentences: start with a capital letter and contain a space.
        if (/^[A-Z][a-z']/.test(s) && /\s/.test(s) && !/^(use |Africa\/)/.test(s)) add(s, file);
      }
    }
  }
  return found;
}

if (process.argv[1] && process.argv[1].endsWith("list-server-messages.mjs")) {
  for (const [msg] of listServerMessages()) console.log(msg);
}
