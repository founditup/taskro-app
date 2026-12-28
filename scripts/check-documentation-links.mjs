#!/usr/bin/env node
/** Check repository-local Markdown destinations without fetching external URLs. */
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
async function markdownFiles(directory) {
 const entries = await readdir(directory, { withFileTypes: true });
 const groups = await Promise.all(entries.map(async entry => {
  const file = path.join(directory, entry.name);
  if (entry.isDirectory()) return markdownFiles(file);
  return entry.isFile() && entry.name.endsWith('.md') ? [file] : [];
 }));
 return groups.flat();
}
const rootFiles = (await readdir(root)).filter(file => file.endsWith('.md')).map(file => path.join(root, file));
const files = [...rootFiles, ...await markdownFiles(path.join(root, 'docs')), ...await markdownFiles(path.join(root, '.github'))];
let checked = 0;
const failures = [];
for (const file of files) {
 const source = (await readFile(file, 'utf8')).replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, '');
 const destinations = [
  ...source.matchAll(/!?\[[^\]\n]*\]\((<[^>]+>|[^\s)]+)(?:\s+"[^"]*")?\)/g),
  ...source.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi),
 ];
 for (const match of destinations) {
  const destination = match[1].replace(/^<|>$/g, '');
  // Root-relative destinations are website routes, not repository file paths.
  if (/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(destination)) continue;
  const clean = destination.split(/[?#]/)[0];
  if (!clean) continue;
  checked++;
  let target;
  try { target = path.resolve(path.dirname(file), decodeURIComponent(clean)); }
  catch { failures.push(`${path.relative(root, file)}: invalid URL encoding`); continue; }
  const relative = path.relative(root, target);
  if (relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
   failures.push(`${path.relative(root, file)}: destination escapes repository: ${destination}`);
   continue;
  }
  try { await stat(target); }
  catch { failures.push(`${path.relative(root, file)}: missing destination: ${destination}`); }
 }
}
if (failures.length) {
 for (const failure of failures) console.error(failure);
 process.exitCode = 1;
} else {
 console.log(`Documentation links passed: ${checked} local destinations across ${files.length} Markdown files.`);
}
console.log('Scope: relative file destinations only; website routes, external URLs, fragment anchors, and narrative accuracy require separate review.');
