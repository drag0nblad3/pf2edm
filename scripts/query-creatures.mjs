// What is and isn't done for creatures, enemies and NPCs: each published stat block in the game and each foe a campaign
// writes for itself. Status comes from playing every Strike, ability and spell in the engine (creature-support/probe.ts), the
// DNI list and the findings in creature-findings.json, so nothing generated is committed. Usage: docs/TOKEN_EFFICIENT_WORK.md.
import fs from 'node:fs';
import {creatures, inspect} from './creature-support/generate.mjs';
import {STATUSES, byLevel, file, json, key, readFlags, recordFinding, tally} from './tracker-core.mjs';

const PATH = 'scripts/creature-findings.json', found = json(PATH);
const {flags, maxLevel, limit} = readFlags(['name', 'shared', 'max-level', 'limit', 'only', 'set', 'status', 'note', 'clear'], 30);
const only = flags.only?.split(',');
if (only?.some((s) => !STATUSES.includes(s))) throw new Error(`--only takes ${STATUSES.join(', ')}`);

const groups = new Map();
for (const c of creatures) for (const group of new Set([...c.campaigns, c.book])) groups.set(group, [...(groups.get(group) ?? []), c]);
const campaigns = new Set(creatures.flatMap((c) => c.campaigns));
const groupNames = [...groups.keys()].sort((a, b) => campaigns.has(b) - campaigns.has(a) || groups.get(b).length - groups.get(a).length);
const called = (name) => creatures.filter((c) => [c.name, ...(c.names ?? [])].some((n) => key(n) === key(name)));
/** Two creatures can share a name, so a finding says which one it means by its source. */
const label = (c) => (called(c.name).length > 1 ? `${c.name} (${c.book})` : c.name);
const byName = (name) => creatures.filter((c) => key(label(c)) === key(name)).concat(called(name)).filter((c, i, list) => list.indexOf(c) === i);

/** A finding about one creature outranks the probe. One about a shared ability speaks only where the probe had no answer. */
function judge(creature, part) {
  const own = found[key(`${label(creature)}: ${part.name}`)], shared = part.kind === 'strike' ? undefined : found[key(part.name)];
  if (part.status === 'dni') return part;
  if (own) return {...part, status: own.status, note: own.note, ...(own.mark === part.status ? {} : {recheck: true})};
  if (shared && shared.kind === part.kind && ['missing', 'unchecked'].includes(part.status)) return {...part, status: shared.status, note: shared.note, ...(shared.mark === part.status ? {} : {recheck: true})};
  return part;
}
const standing = (parts) => {
  const left = parts.filter((p) => p.status !== 'dni').map((p) => p.status);
  if (!parts.length || left.length && left.every((s) => s === 'missing')) return 'missing';
  return left.every((s) => s === 'done') ? 'done' : left.some((s) => s === 'partial' || s === 'missing') ? 'partial' : 'unchecked';
};
/** Every creature in the list with its judged parts. */
async function load(list) {
  const answers = await inspect(list.map((c) => c.id));
  return list.filter((c) => c.level <= maxLevel).map((c) => {
    const parts = answers.get(c.id).parts.map((p) => judge(c, p));
    return {...c, label: label(c), parts, status: standing(parts)};
  });
}
function print(lines) {
  for (const line of lines.slice(0, limit)) console.log(typeof line === 'string' ? line : JSON.stringify(line));
  if (lines.length > limit) console.log(`${lines.length - limit} more (--limit)`);
}
/** One creature, however many stat blocks it has: "Adamantine Dragon (Young, Spellcaster)", "Weak Xurgimoth" and "Aspis Guard (3-4)" drop what sets the stat block apart. */
const kind = (name) => key(name).replace(/\s*\([^)]*\)/g, '').replace(/^(?:elite|weak) /, '');
const kinds = (rows) => new Set(rows.map((r) => kind(r.name)));
/** The rest of the source is adventures, one-shots and Pathfinder Society scenarios. */
const RULEBOOKS = /^(?:pathfinder-(?:bestiary|monster-core|npc-core|dark-archive)|npc-gallery|howl-of-the-wild|rage-of-elements|book-of-the-dead|battlecry|war-of-immortals|lost-omens|feybound)/;
/** Published stat blocks the game does not hold, by name, from the pinned source. */
function absent() {
  const held = new Set(creatures.map((c) => c.id)), names = [];
  for (const name of fs.readdirSync(file('data/pf2e-source')).filter((n) => n.endsWith('.jsonl') && !/^(?:feats|spells|equipment|backgrounds|actions|class|iconics|paizo)/.test(n)))
    for (const line of fs.readFileSync(file(`data/pf2e-source/${name}`), 'utf8').split('\n')) {
      if (!line.includes('"type":"npc"') || !line.includes('"parentId":null')) continue;
      const record = JSON.parse(line);
      if (record.type === 'npc' && !held.has(record.id)) names.push({name: record.name, unique: record.system?.traits?.rarity === 'unique', pack: name.replace(/-\d+\.jsonl$/, '')});
    }
  return names;
}

const target = flags.set ?? flags.clear;
if (target) {
  // "Grab" is every creature's Grab. "Pixie: Sprinkle Pixie Dust" is one creature's.
  const owner = creatures.find((c) => key(target).startsWith(key(label(c)) + ': ')), shared = !owner;
  const loaded = [...(await inspect((owner ? [owner] : creatures).map((c) => c.id))).values()];
  const name = owner ? target.slice(label(owner).length + 2) : target;
  const matches = loaded.flatMap(({parts}) => parts.filter((p) => key(p.name) === key(name) && (owner || p.kind !== 'strike')));
  if (!matches.length) throw new Error(`No creature has "${target}". Write one creature's as "Pixie: Sprinkle Pixie Dust", and one that many share as "Trample".`);
  if (shared && flags.set && matches.length > 1 && !matches.every((p) => p.kind === 'spell' || p.glossary && p.glossary === matches[0].glossary))
    throw new Error(`${matches.length} creatures have a "${matches[0].name}" and the texts differ, so record each as "Creature: ${matches[0].name}"`);
  const open = matches.filter((p) => ['missing', 'unchecked'].includes(p.status)), mark = (shared && open[0] ? open[0] : matches[0]).status;
  const id = key(owner ? `${label(owner)}: ${name}` : name);
  const row = recordFinding(PATH, found, id, mark, flags, shared ? {kind: matches[0].kind} : {});
  console.log(JSON.stringify({option: owner ? `${label(owner)}: ${matches[0].name}` : matches[0].name, ...(shared ? {creatures: matches.length} : {}), ...row}));
} else if (flags.shared) {
  // What to build next: everything still to do, by how many creatures wait for it and how many it would finish alone.
  const all = key(flags.shared) === 'all', group = groupNames.find((g) => key(g) === key(flags.shared));
  if (!all && !group) throw new Error(`--shared takes "all" or one of: ${groupNames.join(', ')}`);
  const work = new Map();
  for (const c of await load(all ? creatures : groups.get(group))) {
    const open = new Map(c.parts.filter((p) => !['done', 'dni'].includes(p.status) && (!only || only.includes(p.status))).map((p) => [p.status === 'partial' ? p.note : `${p.kind}: ${p.name.replace(/ \((?:At Will|Constant)[^)]*\)$/, '')}`, p]));
    for (const [what, p] of open) {
      const row = work.get(what) ?? work.set(what, {what, status: p.status, creatures: 0, finishes: 0, example: `${c.label}: ${p.name}`}).get(what);
      row.creatures++;
      if (open.size === 1) row.finishes++;
    }
  }
  print([...work.values()].sort((a, b) => b.creatures - a.creatures || b.finishes - a.finishes || (a.what < b.what ? -1 : 1)));
} else if (flags.name && !groupNames.some((g) => key(g) === key(flags.name))) {
  const matches = byName(flags.name);
  if (!matches.length) {
    const near = creatures.filter((c) => key(c.name).includes(key(flags.name))).slice(0, 12).map(label), source = absent().find((r) => key(r.name) === key(flags.name));
    throw new Error(source ? `"${source.name}" is published in ${source.pack}, but the game does not have it` : near.length ? `No creature is called "${flags.name}". Did you mean: ${near.join(', ')}` : `No creature, campaign or book is called "${flags.name}". The campaigns and books are: ${groupNames.join(', ')}`);
  }
  const answers = await inspect(matches.map((c) => c.id), true), lines = [];
  for (const c of matches) {
    const {parts, turns} = answers.get(c.id), judged = parts.map((p) => judge(c, p));
    lines.push({creature: label(c), level: c.level, source: c.book, ...(c.campaigns.length ? {campaigns: c.campaigns} : {}), ...(c.names ? {alsoCalled: c.names} : {}), status: standing(judged), turns: turns.length ? turns.join('; ') : 'plays its turns'});
    for (const {name, kind, status, note, recheck} of judged) if (!only || only.includes(status)) lines.push({[kind]: name, status, note, recheck});
  }
  print(lines);
} else if (flags.name) {
  const list = await load(groups.get(groupNames.find((g) => key(g) === key(flags.name))));
  print(list.sort(byLevel('label')).filter((c) => !only || only.includes(c.status)).map((c) => ({creature: c.label, level: c.level, status: c.status, parts: tally(c.parts)})));
} else {
  const loaded = new Map((await load(creatures)).map((c) => [c.id, c]));
  const lines = groupNames.map((name) => {
    const list = groups.get(name).flatMap((c) => loaded.get(c.id) ?? []);
    return list.length && `${name}: ${list.length} stat block${list.length === 1 ? '' : 's'}: ${tally(list)}; parts: ${tally(list.flatMap((c) => c.parts))}`;
  }).filter(Boolean);
  const held = kinds(creatures), missing = absent(), fresh = missing.filter((r) => !held.has(kind(r.name)) && !r.unique);
  const books = kinds(fresh.filter((r) => RULEBOOKS.test(r.pack))), adventures = [...kinds(fresh.filter((r) => !RULEBOOKS.test(r.pack)))].filter((name) => !books.has(name));
  print([...lines, `All: ${loaded.size} stat blocks: ${tally([...loaded.values()])}`, `Different creatures in the game: ${held.size}`,
    `Not in the game: ${books.size} more creatures from rulebooks (some are older versions of ones it has under a new name), and ${adventures.length} found only in adventures and Society scenarios`,
    `Left out of that count: ${missing.length - fresh.length} stat blocks of one-of-a-kind characters or of creatures the game already has`]);
}
