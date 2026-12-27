/** Rules text for names the app shows but carries no text for: conditions, actions, class features, ancestries,
 *  heritages, backgrounds, deities and traits. vite.config.ts serves it as `virtual:rules-glossary`; holding a name
 *  in the app opens it. Read from the pinned Foundry source, so nothing here is written by hand or committed.
 *  Usage: node scripts/rules-glossary.mjs [--summary] */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {actionCode, cleanText} from './foundry-compact-feat-projection.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACKS = {
  condition: ['conditions'],
  action: ['actions'],
  feature: ['class-features', 'ancestry-features'],
  class: ['classes'],
  ancestry: ['ancestries'],
  heritage: ['heritages'],
  background: ['backgrounds'],
  deity: ['deities'],
};

/** Each entry is [name, text, source book, traits, action cost, level]; trailing blanks are dropped. */
export function rulesGlossary() {
  const databases = path.join(root, 'src/data/compendium/source-databases');
  const {databases: index} = JSON.parse(fs.readFileSync(path.join(databases, 'index.json'), 'utf8'));
  const out = {};
  for (const [kind, packs] of Object.entries(PACKS)) {
    const best = new Map();
    for (const {file} of packs.flatMap((pack) => index[pack].files)) {
      for (const record of Object.values(JSON.parse(fs.readFileSync(path.join(databases, file), 'utf8')).records)) {
        const text = cleanText(record.system.description?.value);
        // A remastered printing wins over a legacy one of the same name.
        const rank = record.publication?.remaster ? 1 : 0, key = record.name.toLowerCase();
        if (!text || (best.get(key)?.rank ?? -1) >= rank) continue;
        const cost = record.system.actionType ? actionCode(record.system.actionType.value, record.system.actions?.value) : '';
        best.set(key, {rank, row: [record.name, text, record.publication?.title ?? '', record.system.traits?.value ?? [], cost === 'p' ? '' : cost,
          kind === 'feature' ? record.system.level?.value ?? 0 : 0]});
      }
    }
    out[kind] = [...best.values()].map(({row}) => row);
  }
  const words = JSON.parse(fs.readFileSync(path.join(root, 'data/pf2e-source/static-lang-en.json'), 'utf8')).PF2E;
  out.trait = Object.keys(words).filter((key) => key.startsWith('TraitDescription') && typeof words[key] === 'string').map((key) => {
    const id = key.slice('TraitDescription'.length);
    return [words['Trait' + id] ?? id.replace(/(?<=[a-z])(?=[A-Z])/g, '-'), cleanText(words[key]), ''];
  });
  for (const rows of Object.values(out)) for (const row of rows) while (row.length > 2 && (!row.at(-1) || row.at(-1).length === 0)) row.pop();
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = rulesGlossary();
  if (process.argv.includes('--summary')) console.table(Object.fromEntries(Object.entries(data).map(([kind, rows]) => [kind, rows.length])));
  else process.stdout.write(JSON.stringify(data));
}
