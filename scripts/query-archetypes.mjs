// Archetype progress in docs/ARCHETYPE_PRIORITY.md order. Status comes from the app's own option marks, the DNI list and
// the findings in archetype-findings.json, so nothing generated is committed. Usage: docs/TOKEN_EFFICIENT_WORK.md.
import {contentProgress, json, key, numberedList, readFlags, summarize} from './content-progress.mjs';

const {flags, maxLevel, limit} = readFlags();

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

const dni = new Set(json('src/data/compendium/content-dni.json').entries.filter((e) => e.id.startsWith('feats:')).map((e) => key(e.name)));
const {record, row} = contentProgress({
  findingsPath: 'scripts/archetype-findings.json',
  items: new Map([...feats].map(([id, f]) => [id, {kind: 'feat', name: f.n, level: f.l, dni: dni.has(id)}])),
});
if (flags.set || flags.clear) {
  record(flags);
  process.exit(0);
}

const priority = numberedList('docs/ARCHETYPE_PRIORITY.md').map(({rank, name}) => ({rank, archetype: name}));
for (const {archetype} of priority) if (!byArchetype.has(key(`${archetype} Dedication`))) throw new Error(`Unknown archetype in the priority list: ${archetype}`);
const rows = (name) => byArchetype.get(key(`${name} Dedication`)).map(row).filter((r) => r.level <= maxLevel).sort((a, b) => a.level - b.level || (a.feat < b.feat ? -1 : 1));

if (flags.name) {
  const id = key(`${flags.name.replace(/ dedication$/i, '')} Dedication`);
  if (!byArchetype.has(id)) throw new Error(`No archetype named "${flags.name}"`);
  for (const r of rows(id.replace(/ dedication$/, ''))) console.log(JSON.stringify(r));
} else
  for (const {rank, archetype} of priority.slice(0, limit)) console.log(`${rank}. ${archetype}: ${summarize(rows(archetype))}`);
