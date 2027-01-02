// What is and isn't done for each class: its features, subclasses and feats. Status comes from the app's own option marks,
// the DNI list and the findings in class-findings.json, so nothing generated is committed. Usage: docs/TOKEN_EFFICIENT_WORK.md.
import {generated, json, key, runQuery} from './option-findings.mjs';

const edges = json('src/data/compendium/class-feature-edges.json').records;
const feats = Object.values(json('src/data/compendium/feats.json')).filter((f) => f.c === 'class');
/** A feat is known by its name. A feature or subclass is "Class: Name", because classes share names such as Reflex Expertise. */
runQuery({
  path: 'scripts/class-findings.json',
  hint: 'Write a feature or subclass as "Druid: Wildsong".',
  sections: Object.entries(generated('--classes')).map(([name, subclasses]) => [name, [
    ['features', edges.filter((e) => e.className === name).map((e) => ({option: `${name}: ${e.name}`, kind: 'feature', markName: e.sourceName, level: e.level}))],
    ['subclasses', subclasses.map((s) => ({option: `${name}: ${s}`, kind: 'subclass', markName: s, level: 1}))],
    ['feats', feats.filter((f) => f.t.some((t) => key(t) === key(name))).map((f) => ({option: f.n, kind: 'feat', markName: f.n, level: f.l}))],
  ]]),
});
