// What every progress tracker (query-*.mjs) shares: the statuses, the command line and the files of findings.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

export const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
export const json = (path) => JSON.parse(fs.readFileSync(file(path), 'utf8'));
export const key = (name) => name.toLowerCase().replaceAll('’', "'").trim();
const FOUND = ['done', 'partial', 'missing'];
export const STATUSES = ['done', 'partial', 'unchecked', 'missing', 'dni'];

export function readFlags(allowed, topLevel = 20) {
  const flags = {};
  for (let args = process.argv.slice(2); args.length; args = args.slice(2)) {
    const name = args[0].replace(/^--/, '');
    if (!allowed.includes(name)) throw new Error(`Unknown argument ${args[0]}`);
    if (!args[1] || args[1].startsWith('--')) throw new Error(`Missing value for --${name}`);
    flags[name] = args[1];
  }
  const maxLevel = Number(flags['max-level'] ?? topLevel), limit = Number(flags.limit ?? 1000);
  if (!(maxLevel > 0) || !(limit > 0)) throw new Error('--max-level and --limit must be positive numbers');
  return {flags, maxLevel, limit};
}

/** `--set` and `--clear`: write one finding beside the mark it was made against, and say what is on record now. */
export function recordFinding(path, found, id, mark, flags, extra = {}) {
  if (flags.clear) delete found[id];
  else {
    if (!FOUND.includes(flags.status)) throw new Error(`--status must be ${FOUND.join(', ')}`);
    if (flags.status === 'partial' && !flags.note) throw new Error('--status partial needs a --note saying what is missing');
    found[id] = {status: flags.status, mark, ...extra, ...(flags.note ? {note: flags.note} : {})};
  }
  const rows = Object.entries(found).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, row]) => `  ${JSON.stringify(k)}: ${JSON.stringify(row)}`);
  fs.writeFileSync(file(path), rows.length ? `{\n${rows.join(',\n')}\n}\n` : '{}\n');
  return found[id] ?? {cleared: true};
}
/** "3 done, 2 missing, 1 to recheck" */
export function tally(rows) {
  const count = (status) => rows.filter((r) => r.status === status).length, recheck = rows.filter((r) => r.recheck).length;
  return [...STATUSES.filter(count).map((s) => `${count(s)} ${s}`), ...(recheck ? [`${recheck} to recheck`] : [])].join(', ');
}
export const byLevel = (field) => (a, b) => a.level - b.level || (a[field] < b[field] ? -1 : 1);
