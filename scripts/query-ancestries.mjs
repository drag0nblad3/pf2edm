// Ancestry and versatile heritage progress in docs/ANCESTRY_PRIORITY.md order, and the shared-rule batches of that file
// with live statuses. Findings: ancestry-findings.json. Usage: docs/TOKEN_EFFICIENT_WORK.md.
import fs from 'node:fs';
import {byLevel, file, findings, json, key, readFlags, tally} from './option-findings.mjs';

const LIST = 'docs/ANCESTRY_PRIORITY.md';
const {flags, maxLevel, limit} = readFlags(['name', 'batch', 'limit', 'max-level', 'set', 'status', 'note', 'clear']);

const archive = json('src/data/characterBuilder/ancestryArchive.json');
const slug = (name) => key(name).replaceAll(' ', '-');
const records = (...packs) => packs.flatMap((pack) => fs.readFileSync(file(`data/pf2e-source/${pack}.jsonl`), 'utf8').trim().split('\n').map((line) => JSON.parse(line)));
const packs = fs.readdirSync(file('data/pf2e-source')).filter((name) => /^(?:feats|heritages|ancestries)-\d+\.jsonl$/.test(name)).map((name) => name.replace('.jsonl', ''));
const ogl = new Set(records(...packs).filter((r) => r.license !== 'ORC').map((r) => key(r.name)));

/** The builder offers no rare feat unless it is allowed (src/lib/compendium/contentDni.ts). */
const allowed = new Set(json('src/data/compendium/content-dni.json').rareAllowed.filter((e) => e.id.startsWith('feats:')).map((e) => key(e.name)));

const roots = new Map([...archive.ancestries, ...archive.heritages.filter((h) => !h.ancestry)].map((r) => [key(r.name), r]));
const feats = new Map(Object.values(json('src/data/compendium/feats.json')).filter((f) => f.c === 'ancestry').map((f) => [key(f.n), f]));
/** The ancestries whose trait a feat has. A feat printed without one goes by the traits, or the feat, it asks for. */
const owners = (id, seen = []) => {
  const feat = feats.get(id);
  if (!feat || seen.includes(id)) return [];
  const traits = feat.t.map(slug), own = [...roots.keys()].filter((root) => traits.includes(slug(root)));
  if (own.length) return own;
  const asked = [...(feat.pre ?? '').matchAll(/([a-z-]+) trait/gi)].map((m) => slug(m[1]));
  const byTrait = [...roots].filter(([root, r]) => asked.includes(slug(root)) || r.traits?.some((t) => asked.includes(slug(t)))).map(([root]) => root);
  return byTrait.length ? byTrait : (feat.pre ?? '').split(/;|,| or /).flatMap((part) => owners(key(part), [...seen, id]));
};

const old = (id) => (ogl.has(id) ? {ogl: true} : {});
const items = new Map(), members = new Map([...roots.keys()].map((root) => [root, [root]])), unowned = [];
for (const a of archive.ancestries) items.set(key(a.name), {kind: 'ancestry', name: a.name, level: 1, ...(a.features.length ? {features: a.features.join(', ')} : {}), ...old(key(a.name))});
for (const h of archive.heritages) {
  items.set(key(h.name), {kind: 'heritage', name: h.name, level: 1, ...old(key(h.name))});
  if (h.ancestry) members.get(key(h.ancestry)).push(key(h.name));
}
for (const [id, f] of feats) {
  const unavailable = f.ra === 'rare' && !allowed.has(id), own = owners(id);
  items.set(id, {kind: 'feat', name: f.n, level: f.l, unavailable, ...old(id)});
  for (const root of own) members.get(root).push(id);
  if (!own.length && !unavailable) unowned.push(id);
}

const tracker = findings('scripts/ancestry-findings.json');
if (flags.set || flags.clear) {
  const id = key(flags.set ?? flags.clear), item = items.get(id);
  if (!item) throw new Error(`No ancestry, heritage or ancestry feat named "${flags.set ?? flags.clear}"`);
  console.log(JSON.stringify({[item.kind]: item.name, ...tracker.record(id, item.kind, item.name, flags)}));
  process.exit(0);
}
const row = (id) => {
  const {kind, name, level, unavailable, ...facts} = items.get(id);
  return {[kind]: name, level, ...facts, ...(unavailable ? {status: 'dni'} : tracker.status(id, kind, name))};
};

const list = fs.readFileSync(file(LIST), 'utf8');
const priority = [...list.matchAll(/^(\d+)\. (.+)$/gm)].map((m) => ({rank: Number(m[1]), name: m[2].trim()}));
for (const {name} of priority) if (!roots.has(key(name))) throw new Error(`Unknown ancestry or versatile heritage in the priority list: ${name}`);
for (const [root, {name}] of roots) if (priority.filter((p) => key(p.name) === root).length !== 1) throw new Error(`The priority list must name ${name} once`);
const batches = [...list.matchAll(/^### Batch (\d+): (.+)\n+(?:.+\n+)*?Entries: (.+)$/gm)].map((m) => ({number: Number(m[1]), title: m[2].trim(), ids: m[3].split(';').map(key)}));
const batched = batches.flatMap((b) => b.ids);
for (const id of batched) if (!items.has(id)) throw new Error(`A batch names something unknown: ${id}`);
for (const [i, id] of batched.entries()) if (batched.indexOf(id) !== i) throw new Error(`Two batches name ${id}`);

const rows = (ids) => ids.map(row).filter((r) => r.level <= maxLevel);
const KINDS = ['ancestry', 'heritage', 'feat'];
const sorted = (found) => KINDS.flatMap((kind) => found.filter((r) => r[kind]).sort(byLevel(kind)));
const count = (found) => {
  const old = found.filter((r) => r.status === 'missing' && r.ogl).length;
  return tally(found).replace(/\d+ missing/, (text) => (old ? `${text} (${old} OGL)` : text));
};

if (flags.name) {
  if (!roots.has(key(flags.name))) throw new Error(`No ancestry or versatile heritage named "${flags.name}"`);
  for (const r of sorted(rows(members.get(key(flags.name))))) console.log(JSON.stringify(r));
} else if (flags.batch === 'all') for (const b of batches) console.log(`Batch ${b.number}: ${b.title}: ${count(rows(b.ids))}`);
else if (flags.batch === 'none') for (const r of sorted(rows([...items.keys()].filter((id) => !batched.includes(id))).filter((r) => r.status === 'missing'))) console.log(JSON.stringify(r));
else if (flags.batch) {
  const found = batches.find((b) => b.number === Number(flags.batch));
  if (!found) throw new Error(`No batch ${flags.batch}`);
  for (const r of sorted(rows(found.ids))) console.log(JSON.stringify(r));
} else {
  for (const {rank, name} of priority.slice(0, limit)) console.log(`${rank}. ${name}: ${count(rows(members.get(key(name))))}`);
  if (unowned.length) console.log(`Any ancestry: ${count(rows(unowned))}`);
}
