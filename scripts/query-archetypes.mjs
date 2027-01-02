// Archetype progress in docs/ARCHETYPE_PRIORITY.md order. Status comes from the app's own option marks, the DNI list and
// the findings in archetype-findings.json, so nothing generated is committed. Usage: docs/TOKEN_EFFICIENT_WORK.md.
import fs from 'node:fs';
import {byLevel, file, findings, json, key, readFlags, tally} from './option-findings.mjs';

const {flags, maxLevel, limit} = readFlags(['name', 'limit', 'max-level', 'set', 'status', 'note', 'clear']);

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

const tracker = findings('scripts/archetype-findings.json');

if (flags.set || flags.clear) {
  const id = key(flags.set ?? flags.clear), feat = feats.get(id)?.n;
  if (!feat) throw new Error(`No archetype feat named "${flags.set ?? flags.clear}"`);
  console.log(JSON.stringify({feat, ...tracker.record(id, 'feat', feat, flags)}));
  process.exit(0);
}

const row = (id) => {
  const {n: feat, l: level} = feats.get(id);
  return {feat, level, ...tracker.status(id, 'feat', feat)};
};
const priority = [...fs.readFileSync(file('docs/ARCHETYPE_PRIORITY.md'), 'utf8').matchAll(/^(\d+)\. (.+)$/gm)].map((m) => ({rank: Number(m[1]), archetype: m[2].trim()}));
for (const {archetype} of priority) if (!byArchetype.has(key(`${archetype} Dedication`))) throw new Error(`Unknown archetype in the priority list: ${archetype}`);
const rows = (name) => byArchetype.get(key(`${name} Dedication`)).map(row).filter((r) => r.level <= maxLevel).sort(byLevel('feat'));

if (flags.name) {
  const id = key(`${flags.name.replace(/ dedication$/i, '')} Dedication`);
  if (!byArchetype.has(id)) throw new Error(`No archetype named "${flags.name}"`);
  for (const r of rows(id.replace(/ dedication$/, ''))) console.log(JSON.stringify(r));
} else
  for (const {rank, archetype} of priority.slice(0, limit)) console.log(`${rank}. ${archetype}: ${tally(rows(archetype))}`);
