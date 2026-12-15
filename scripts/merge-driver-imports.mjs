#!/usr/bin/env node
// Git merge driver for TypeScript/JavaScript sources (see .gitattributes).
// Runs git's normal text merge, then resolves only the conflict hunks whose
// lines on both sides are single-line import/export-from statements: parallel
// PRs that each add imports at the end of the same import block. Named imports
// from the same module are combined; every other line is kept once. Any other
// conflict is left with its markers for a person to resolve, so the driver can
// only remove import-block conflicts, never hide a code conflict.
// Installed by `bun install` (package.json "prepare"). Without that config git
// ignores the attribute and merges as usual. Usage: %O %A %B %L
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';

const [base, ours, theirs, markerSize = '7'] = process.argv.slice(2);
let conflicts = 0;
try {
  execFileSync('git', ['merge-file', `--marker-size=${markerSize}`, '-L', 'ours', '-L', 'base', '-L', 'theirs', ours, base, theirs], {stdio: 'ignore'});
} catch (error) {
  conflicts = typeof error.status === 'number' ? error.status : -1;
}
if (conflicts < 0) process.exit(1);
if (conflicts === 0) process.exit(0);

const size = Number(markerSize);
const open = '<'.repeat(size) + ' ', mid = '='.repeat(size), close = '>'.repeat(size) + ' ';
const named = /^import\s+(type\s+)?\{([^}]*)\}\s*from\s*(['"][^'"]+['"])\s*;?\s*$/;
const importish = /^(import\s.*\sfrom\s*['"][^'"]+['"]|import\s*['"][^'"]+['"]|export\s*(type\s*)?(\*|\{[^}]*\})\s*from\s*['"][^'"]+['"])\s*;?\s*$/;

export function resolveImportHunk(oursLines, theirsLines) {
  const lines = [...oursLines, ...theirsLines];
  if (!lines.some(l => l.trim()) || !lines.every(l => !l.trim() || importish.test(l.trim()))) return undefined;
  const out = [], byModule = new Map();
  for (const line of lines) {
    if (!line.trim()) continue;
    const m = named.exec(line.trim());
    if (m) {
      const key = (m[1] ? 'type ' : '') + m[3];
      const specs = m[2].split(',').map(s => s.trim()).filter(Boolean);
      const seen = byModule.get(key);
      if (seen) { for (const s of specs) if (!seen.specs.includes(s)) seen.specs.push(s); continue; }
      const entry = {specs: [...specs], render: () => `import ${m[1] ?? ''}{ ${entry.specs.join(', ')} } from ${m[3]};`, original: line, originalSpecs: specs.join(',')};
      byModule.set(key, entry);
      out.push(entry);
    } else if (!out.includes(line)) out.push(line);
  }
  return out.map(e => typeof e === 'string' ? e : e.specs.join(',') === e.originalSpecs ? e.original : e.render());
}

function resolveFile(text) {
  const lines = text.split('\n'), out = [];
  let remaining = 0;
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].startsWith(open)) { out.push(lines[i]); continue; }
    const start = i, a = [], b = [];
    let j = i + 1;
    for (; j < lines.length && lines[j] !== mid; j++) a.push(lines[j]);
    for (j++; j < lines.length && !lines[j].startsWith(close); j++) b.push(lines[j]);
    const resolved = j < lines.length ? resolveImportHunk(a, b) : undefined;
    if (resolved) out.push(...resolved);
    else { out.push(...lines.slice(start, j + 1)); remaining++; }
    i = j;
  }
  return {text: out.join('\n'), remaining};
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const {text, remaining} = resolveFile(fs.readFileSync(ours, 'utf8'));
  fs.writeFileSync(ours, text);
  process.exit(remaining ? 1 : 0);
}
export {resolveFile};
