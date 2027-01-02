// What is and isn't done for each class: its features, subclasses and feats. Status comes from the app's own option marks,
// the DNI list and the findings in class-findings.json, so nothing generated is committed. Usage: docs/TOKEN_EFFICIENT_WORK.md.
import {byLevel, findings, generated, json, key, readFlags, STATUSES, tally} from './option-findings.mjs';

const {flags, maxLevel} = readFlags(['name', 'max-level', 'only', 'set', 'status', 'note', 'clear']);
const only = flags.only?.split(',');
if (only?.some((s) => !STATUSES.includes(s))) throw new Error(`--only takes ${STATUSES.join(', ')}`);

const tracker = findings('scripts/class-findings.json');
const edges = json('src/data/compendium/class-feature-edges.json').records;
const feats = Object.values(json('src/data/compendium/feats.json')).filter((f) => f.c === 'class');
/** A feat is known by its name. A feature or subclass is "Class: Name", because classes share names such as Reflex Expertise. */
const options = new Map();
const classes = Object.entries(generated('--classes'));
for (const [className, subclasses] of classes) {
  const trait = key(className), add = (group, kind, name, markName, level) => {
    const option = kind === 'feat' ? name : `${className}: ${name}`, id = key(option), old = options.get(id);
    if (old) old.classes.push(className);
    else options.set(id, {id, option, group, kind, markName, level, classes: [className]});
  };
  for (const e of edges) if (e.className === className) add('features', 'feature', e.name, e.sourceName, e.level);
  for (const name of subclasses) add('subclasses', 'subclass', name, name, 1);
  for (const f of feats) if (f.t.some((t) => key(t) === trait)) add('feats', 'feat', f.n, f.n, f.l);
}

if (flags.set || flags.clear) {
  const o = options.get(key(flags.set ?? flags.clear));
  if (!o) throw new Error(`No class feat "${flags.set ?? flags.clear}". Write a feature or subclass as "Druid: Wildsong"`);
  console.log(JSON.stringify({option: o.option, ...tracker.record(o.id, o.kind, o.markName, flags)}));
  process.exit(0);
}

const rows = (className, group) => [...options.values()].filter((o) => o.group === group && o.classes.includes(className) && o.level <= maxLevel)
  .map((o) => ({option: o.option, level: o.level, ...tracker.status(o.id, o.kind, o.markName)})).sort(byLevel('option'));
const wanted = classes.map(([name]) => name).filter((name) => !flags.name || key(name) === key(flags.name));
if (!wanted.length) throw new Error(`No class named "${flags.name}"`);
for (const name of wanted) {
  const groups = ['features', 'subclasses', 'feats'].map((group) => [group, rows(name, group)]).filter(([, list]) => list.length);
  if (flags.name || only) {
    for (const [, list] of groups) for (const r of list) if (!only || only.includes(r.status)) console.log(JSON.stringify(r));
  } else console.log(`${name}: ${groups.map(([group, list]) => `${group} ${tally(list)}`).join('; ')}`);
}
