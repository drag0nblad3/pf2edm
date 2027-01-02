// Archetype progress in docs/ARCHETYPE_PRIORITY.md order. Status comes from the app's own option marks, the DNI list and
// the findings in archetype-findings.json, so nothing generated is committed. Usage: docs/TOKEN_EFFICIENT_WORK.md.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const json = (path) => JSON.parse(fs.readFileSync(file(path), 'utf8'));
const FINDINGS = 'scripts/archetype-findings.json';
const STATUSES = ['done', 'partial', 'missing'];
const key = (name) => name.toLowerCase().replaceAll('’', "'").trim();

const flags = {};
for (let args = process.argv.slice(2); args.length; args = args.slice(2)) {
  const name = args[0].replace(/^--/, '');
  if (!['name', 'limit', 'max-level', 'set', 'status', 'note', 'clear'].includes(name)) throw new Error(`Unknown argument ${args[0]}`);
  if (!args[1] || args[1].startsWith('--')) throw new Error(`Missing value for --${name}`);
  flags[name] = args[1];
}
const maxLevel = Number(flags['max-level'] ?? 20), limit = Number(flags.limit ?? 1000);
if (!(maxLevel > 0) || !(limit > 0)) throw new Error('--max-level and --limit must be positive numbers');

/** Each feat belongs to the dedications its prerequisites name, or to the archetype of the first feat they name. */
const feats = new Map(Object.values(json('src/data/compendium/feats.json')).filter((f) => f.t.includes('archetype')).map((f) => [key(f.n), f]));
const owners = (id, seen = []) => {
  const feat = feats.get(id);
  if (!feat || seen.includes(id)) return [];
  if (feat.t.includes('dedication')) return [id];
  // A whole phrase comes first: "Sky and Heaven Stance" is one feat. "Dandy" alone means its dedication.
  const known = (text) => [key(text), `${key(text)} dedication`].find((n) => n !== id && feats.has(n));
  const named = (feat.pre ?? '').split(/;|,/).flatMap((part) => (known(part) ? [part] : part.split(/ or | and /))).map(known).filter(Boolean);
  const roots = named.filter((n) => feats.get(n).t.includes('dedication'));
  return roots.length ? roots : named.length ? owners(named[0], [...seen, id]) : [];
};
const byArchetype = new Map();
for (const id of feats.keys()) for (const root of owners(id)) byArchetype.set(root, [...(byArchetype.get(root) ?? []), id]);

const marks = new Map(Object.entries(JSON.parse(execFileSync('node', [file('scripts/option-support/generate.mjs')], {encoding: 'utf8', maxBuffer: 2 ** 26})).feat)
  .flatMap(([mark, names]) => names.map((name) => [key(name), mark])));
const mark = (id) => marks.get(id) ?? 'none';
const findings = json(FINDINGS);

if (flags.set || flags.clear) {
  const id = key(flags.set ?? flags.clear);
  if (!feats.has(id)) throw new Error(`No archetype feat named "${flags.set ?? flags.clear}"`);
  if (flags.clear) delete findings[id];
  else {
    if (!STATUSES.includes(flags.status)) throw new Error(`--status must be ${STATUSES.join(', ')}`);
    if (flags.status === 'partial' && !flags.note) throw new Error('--status partial needs a --note saying what is missing');
    findings[id] = {status: flags.status, mark: mark(id), ...(flags.note ? {note: flags.note} : {})};
  }
  const rows = Object.entries(findings).sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, row]) => `  ${JSON.stringify(name)}: ${JSON.stringify(row)}`);
  fs.writeFileSync(file(FINDINGS), rows.length ? `{\n${rows.join(',\n')}\n}\n` : '{}\n');
  console.log(JSON.stringify({feat: feats.get(id).n, ...(findings[id] ?? {cleared: true})}));
  process.exit(0);
}

const dni = new Set(json('src/data/compendium/content-dni.json').entries.filter((e) => e.id.startsWith('feats:')).map((e) => key(e.name)));
const reviews = new Map(json('scripts/player-automation-evidence.json').filter((r) => r.kind === 'feat').map((r) => [key(r.name), r]));
const row = (id) => {
  const {n: feat, l: level} = feats.get(id), found = findings[id], review = reviews.get(id);
  if (dni.has(id)) return {feat, level, status: 'dni'};
  if (found) return {feat, level, status: found.status, note: found.note, ...(found.mark === mark(id) ? {} : {recheck: true})};
  if (mark(id) === 'complete') return {feat, level, status: 'done'};
  if (mark(id) === 'none') return {feat, level, status: 'missing', note: review?.note};
  return review?.status === 'partial' ? {feat, level, status: 'partial', note: review.note} : {feat, level, status: 'unchecked'};
};
const priority = [...fs.readFileSync(file('docs/ARCHETYPE_PRIORITY.md'), 'utf8').matchAll(/^(\d+)\. (.+)$/gm)].map((m) => ({rank: Number(m[1]), archetype: m[2].trim()}));
for (const {archetype} of priority) if (!byArchetype.has(key(`${archetype} Dedication`))) throw new Error(`Unknown archetype in the priority list: ${archetype}`);
const rows = (name) => byArchetype.get(key(`${name} Dedication`)).map(row).filter((r) => r.level <= maxLevel).sort((a, b) => a.level - b.level || (a.feat < b.feat ? -1 : 1));

if (flags.name) {
  const id = key(`${flags.name.replace(/ dedication$/i, '')} Dedication`);
  if (!byArchetype.has(id)) throw new Error(`No archetype named "${flags.name}"`);
  for (const r of rows(id.replace(/ dedication$/, ''))) console.log(JSON.stringify(r));
} else
  for (const {rank, archetype} of priority.slice(0, limit)) {
    const list = rows(archetype), count = {};
    for (const r of list) count[r.status] = (count[r.status] ?? 0) + 1;
    const order = ['done', 'partial', 'unchecked', 'missing', 'dni'].filter((s) => count[s]).map((s) => `${count[s]} ${s}`);
    const recheck = list.filter((r) => r.recheck).length;
    console.log(`${rank}. ${archetype}: ${[...order, ...(recheck ? [`${recheck} to recheck`] : [])].join(', ')}`);
  }
