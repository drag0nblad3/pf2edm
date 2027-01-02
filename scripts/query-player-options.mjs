// What is and isn't done for the player content that the class, archetype and spell trackers do not cover: ancestries, general,
// skill and mythic feats, backgrounds, equipment, companions, familiars, tactics and choices inside a class. Status comes from
// the app's own option marks, the DNI list and player-option-findings.json. Usage: docs/TOKEN_EFFICIENT_WORK.md.
import {publishedBackgroundGrants} from './dni-backgrounds.mjs';
import {generated, json, key, runQuery} from './option-findings.mjs';

const marks = generated(), marked = (kind) => Object.values(marks[kind]).flat();
const classes = generated('--classes'), classNames = new Set(Object.keys(classes).map(key));
const feats = Object.values(json('src/data/compendium/feats.json'));
const feat = (f) => ({option: f.n, kind: 'feat', markName: f.n, level: f.l});
const named = (label, kind, names) => [...new Set(names)].map((name) => ({option: `${label}: ${name}`, kind, markName: name, level: 1}));
const featsOf = (test) => feats.filter((f) => !f.t.includes('archetype') && test(f)).map(feat);

const items = new Map();
// Two printings share a name; the newer rules come first.
for (const e of json('src/data/compendium/equipment.json').sort((a, b) => Number(b.rm) - Number(a.rm))) if (!items.has(key(e.n))) items.set(key(e.n), e);
const TYPES = {weapon: 'Weapons', armor: 'Armor', shield: 'Shields', ammo: 'Ammunition', consumable: 'Consumables', equipment: 'Worn and held items', backpack: 'Containers', kit: 'Kits', treasure: 'Treasure', book: 'Books'};
const byType = new Map();
for (const e of items.values()) byType.set(e.type, [...(byType.get(e.type) ?? []), {option: `Item: ${e.n}`, kind: 'item', markName: e.n, level: e.l}]);

// Choices inside a class that are neither one of its features nor a subclass, such as an implement or an apparition.
const known = new Set(json('src/data/compendium/class-feature-edges.json').records.map((e) => key(e.sourceName)));
const base = (name) => key(name).replace(/^bloodline: | \(.*\)$/g, '').replace(/ (?:racket|edge|order|muse|cause|instinct|mystery|eidolon|phantom|implement|gate|methodology|hunter's edge)$/, '').replace(/ phantom$/, '');
const subclasses = new Set(Object.values(classes).flat().map(base));
const choices = marked('feature').filter((name) => !known.has(name) && !subclasses.has(base(name)));
const backgrounds = new Set(marked('background'));

runQuery({
  path: 'scripts/player-option-findings.json',
  hint: 'Write anything but a feat with its kind, as in "Item: Longsword" or "Background: Acolyte".',
  sections: [
    ['Ancestries', [
      ['ancestries', named('Ancestry', 'ancestry', marked('ancestry'))],
      ['heritages', named('Heritage', 'heritage', marked('heritage'))],
      ['feats', featsOf((f) => f.c === 'ancestry')],
    ]],
    ['General feats', [['', featsOf((f) => f.c === 'general')]]],
    ['Skill feats', [['', featsOf((f) => f.c === 'skill')]]],
    ['Mythic feats', [['', featsOf((f) => ['class', 'classfeature'].includes(f.c) && !f.t.some((t) => classNames.has(key(t))))]]],
    ['Backgrounds', [['', named('Background', 'background', publishedBackgroundGrants().map((b) => b.name)).map((o) => (backgrounds.has(key(o.markName)) ? o : {...o, note: 'the builder does not offer it'}))]]],
    ...[...byType].map(([type, options]) => [TYPES[type] ?? type, [['', options]]]),
    ['Animal companions', [['', named('Companion', 'companion', marked('companion').filter((name) => !/eidolon|phantom/.test(name)))]]],
    ['Familiar abilities', [['', named('Familiar', 'familiar', marked('familiar'))]]],
    ['Commander tactics', [['', named('Tactic', 'tactic', marked('tactic'))]]],
    ['Choices inside a class', [['', named('Choice', 'feature', choices)]]],
  ],
});
