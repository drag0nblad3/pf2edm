// Upsert or remove one record of a large hand-reviewed registry without loading it into agent context.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const USAGE = [
  'Usage:',
  "  node scripts/edit-content-registry.mjs --registry ir-overrides --section entries|glossary --id <key> --set '<json>'",
  '  node scripts/edit-content-registry.mjs --registry ir-overrides --section entries|glossary --id <key> --remove',
  '  node scripts/edit-content-registry.mjs --registry spell-reviews --id <sourceId> --remove',
].join('\n');

const SOURCE_ID = /^[\w-]+:\w+(?:\/item:\w+)?$/;
const REGISTRIES = {
  'ir-overrides': {
    path: 'src/data/compendium/ir-overrides.json',
    indent: 1,
    sections: {entries: SOURCE_ID, glossary: /^PF2E(?:\.\w+)+$/},
  },
  'spell-reviews': {path: 'scripts/primitive-spell-program-reviews.json', indent: 2},
};
const BOOLEAN = new Set(['remove', 'help']);
const VALUED = new Set(['registry', 'section', 'id', 'set']);

const ascii = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function parseFlags(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i].startsWith('--') ? argv[i].slice(2) : '';
    if (key in flags) throw new Error(`Repeated argument --${key}`);
    if (BOOLEAN.has(key)) flags[key] = true;
    else if (VALUED.has(key)) {
      if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`Missing value for --${key}`);
      flags[key] = argv[++i];
    } else throw new Error(`Unknown argument ${argv[i]}`);
  }
  return flags;
}

function parseRecord(text) {
  let value;
  try {
    value = JSON.parse(text);
  } catch (error) {
    throw new Error(`--set is not valid JSON: ${error.message}`);
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) || !Object.keys(value).length) {
    throw new Error('--set must be a non-empty JSON object');
  }
  return value;
}

function editOverrides(data, flags, sections) {
  const {section, id} = flags;
  if (!section || !Object.hasOwn(sections, section)) throw new Error('Provide --section entries|glossary');
  if (!sections[section].test(id)) throw new Error(`Invalid ${section} id ${id}`);
  const rows = new Map(Object.entries(data[section]));
  const existed = rows.has(id);
  if (flags.remove) {
    if (!rows.delete(id)) throw new Error(`No ${section} record ${id}`);
  } else rows.set(id, parseRecord(flags.set));
  data[section] = Object.fromEntries([...rows].sort(([a], [b]) => ascii(a, b)));
  return {section, action: flags.remove ? 'removed' : existed ? 'updated' : 'added', total: rows.size};
}

function editSpellReviews(data, flags) {
  if (flags.section) throw new Error('--section applies only to ir-overrides');
  if (!flags.remove) throw new Error('spell-reviews supports only --remove');
  if (!SOURCE_ID.test(flags.id)) throw new Error(`Invalid source id ${flags.id}`);
  const kept = data.records.filter(r => r.sourceId !== flags.id);
  if (kept.length === data.records.length) throw new Error(`No spell review ${flags.id}`);
  data.records = kept;
  return {action: 'removed', total: kept.length};
}

function run(argv) {
  const flags = parseFlags(argv);
  if (flags.help || argv.length === 0) return USAGE;
  if (!flags.registry || !Object.hasOwn(REGISTRIES, flags.registry)) {
    throw new Error(`Provide --registry ${Object.keys(REGISTRIES).join('|')}`);
  }
  if (!flags.id) throw new Error('Provide --id');
  if ((flags.set === undefined) === !flags.remove) throw new Error('Provide exactly one of --set or --remove');
  const registry = REGISTRIES[flags.registry];
  const file = fileURLToPath(new URL(`../${registry.path}`, import.meta.url));
  const before = fs.readFileSync(file, 'utf8');
  const data = JSON.parse(before);
  const change = registry.sections ? editOverrides(data, flags, registry.sections) : editSpellReviews(data, flags);
  const after = JSON.stringify(data, null, registry.indent) + '\n';
  if (after !== before) fs.writeFileSync(file, after);
  return JSON.stringify({registry: flags.registry, id: flags.id, ...change, changed: after !== before});
}

try {
  console.log(run(process.argv.slice(2)));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
