// What query-archetypes.mjs and query-ancestries.mjs share: statuses from the app's own option marks, the evidence ledger
// and hand-recorded findings. Nothing generated is committed. Usage: docs/TOKEN_EFFICIENT_WORK.md.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const STATUSES = ['done', 'partial', 'missing'];
export const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
export const json = (path) => JSON.parse(fs.readFileSync(file(path), 'utf8'));
export const key = (name) => name.toLowerCase().replaceAll('’', "'").trim();
/** The "1. Name" lines of a priority list. */
export const numberedList = (path) => [...fs.readFileSync(file(path), 'utf8').matchAll(/^(\d+)\. (.+)$/gm)].map((m) => ({rank: Number(m[1]), name: m[2].trim()}));

export function readFlags(extra = []) {
  const flags = {};
  for (let args = process.argv.slice(2); args.length; args = args.slice(2)) {
    const name = args[0].replace(/^--/, '');
    if (!['name', 'limit', 'max-level', 'set', 'status', 'note', 'clear', ...extra].includes(name)) throw new Error(`Unknown argument ${args[0]}`);
    if (!args[1] || args[1].startsWith('--')) throw new Error(`Missing value for --${name}`);
    flags[name] = args[1];
  }
  const maxLevel = Number(flags['max-level'] ?? 20), limit = Number(flags.limit ?? 1000);
  if (!(maxLevel > 0) || !(limit > 0)) throw new Error('--max-level and --limit must be positive numbers');
  return {flags, maxLevel, limit};
}

/** `items`: id (the name's key) → {kind, name, level, dni, ...extra facts to print}. `kind` is an option-support kind. */
export function contentProgress({findingsPath, items}) {
  const marks = new Map(Object.entries(JSON.parse(execFileSync('node', [file('scripts/option-support/generate.mjs')], {encoding: 'utf8', maxBuffer: 2 ** 26})))
    .flatMap(([kind, lists]) => Object.entries(lists).flatMap(([mark, names]) => names.map((name) => [`${kind}|${key(name)}`, mark]))));
  const mark = (id) => marks.get(`${items.get(id).kind}|${id}`) ?? 'none';
  const findings = json(findingsPath);
  const reviews = new Map(json('scripts/player-automation-evidence.json').filter((r) => r.kind === 'feat').map((r) => [key(r.name), r]));

  const record = (flags) => {
    const id = key(flags.set ?? flags.clear);
    if (!items.has(id)) throw new Error(`Nothing tracked here is named "${flags.set ?? flags.clear}"`);
    if (flags.clear) delete findings[id];
    else {
      if (!STATUSES.includes(flags.status)) throw new Error(`--status must be ${STATUSES.join(', ')}`);
      if (flags.status === 'partial' && !flags.note) throw new Error('--status partial needs a --note saying what is missing');
      findings[id] = {status: flags.status, mark: mark(id), ...(flags.note ? {note: flags.note} : {})};
    }
    const rows = Object.entries(findings).sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, row]) => `  ${JSON.stringify(name)}: ${JSON.stringify(row)}`);
    fs.writeFileSync(file(findingsPath), rows.length ? `{\n${rows.join(',\n')}\n}\n` : '{}\n');
    console.log(JSON.stringify({[items.get(id).kind]: items.get(id).name, ...(findings[id] ?? {cleared: true})}));
  };

  const row = (id) => {
    const {kind, name, level, dni, ...facts} = items.get(id), found = findings[id], review = kind === 'feat' ? reviews.get(id) : undefined;
    const base = {[kind]: name, level, ...facts};
    if (dni) return {...base, status: 'dni'};
    if (found) return {...base, status: found.status, note: found.note, ...(found.mark === mark(id) ? {} : {recheck: true})};
    if (mark(id) === 'complete') return {...base, status: 'done'};
    if (mark(id) === 'none') return {...base, status: 'missing', note: review?.note};
    return review?.status === 'partial' ? {...base, status: 'partial', note: review.note} : {...base, status: 'unchecked'};
  };
  return {record, row};
}

/** "3 done, 2 missing", with what `detail` adds to a status. */
export function summarize(list, detail = () => '') {
  const order = ['done', 'partial', 'unchecked', 'missing', 'dni'].map((status) => [status, list.filter((r) => r.status === status)]).filter(([, rows]) => rows.length);
  const recheck = list.filter((r) => r.recheck).length;
  return [...order.map(([status, rows]) => `${rows.length} ${status}${detail(status, rows)}`), ...(recheck ? [`${recheck} to recheck`] : [])].join(', ');
}
