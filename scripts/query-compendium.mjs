// Query large runtime/review JSON catalogs in src/data/compendium/ and scripts/ without loading them into agent context.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../', import.meta.url));
const ALLOWED = new Set(['list', 'catalog', 'id', 'name', 'text', 'limit', 'full', 'help']);

const CATALOGS = {
  'runtime-spell-save-rules': 'src/data/compendium/runtime-spell-save-rules.json',
  'runtime-creature-action-rules': 'src/data/compendium/runtime-creature-action-rules.json',
  'compiled-entries': 'src/data/compendium/compiled-entries.json',
  'runtime-monster-maneuvers': 'src/data/compendium/runtime-monster-maneuvers.json',
  'runtime-monster-physical-modes': 'src/data/compendium/runtime-monster-physical-modes.json',
  'runtime-monster-save-rules': 'src/data/compendium/runtime-monster-save-rules.json',
  'runtime-check-feat-rules': 'src/data/compendium/runtime-check-feat-rules.json',
  'primitive-spell-program-reviews': 'scripts/primitive-spell-program-reviews.json',
  'primitive-feat-actions': 'src/data/compendium/primitive-feat-actions.json',
  'primitive-spell-actions': 'src/data/compendium/primitive-spell-actions.json',
  'owned-rule-inventory': 'src/data/compendium/owned-rule-inventory.json',
  'ir-overrides': 'src/data/compendium/ir-overrides.json',
};

function usage() {
  console.log([
    'Usage:',
    '  node scripts/query-compendium.mjs --list',
    '  node scripts/query-compendium.mjs --catalog <name|rel-path> [--id <id>] [--name <substr>] [--text <substr>] [--limit 25] [--full]',
  ].join('\n'));
}

const argv = process.argv.slice(2);
const flags = {};
for (let i = 0; i < argv.length; i++) {
  const raw = argv[i];
  if (!raw.startsWith('--')) throw new Error(`Unknown argument ${raw}`);
  const key = raw.slice(2);
  if (!ALLOWED.has(key)) throw new Error(`Unknown argument ${raw}`);
  if (key === 'list' || key === 'full' || key === 'help') flags[key] = true;
  else {
    if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`Missing value for --${key}`);
    flags[key] = argv[++i];
  }
}

if (flags.help || argv.length === 0) {
  usage();
  process.exit(0);
}

if (flags.list) {
  for (const [alias, rel] of Object.entries(CATALOGS)) {
    const abs = path.join(REPO_ROOT, rel);
    const exists = fs.existsSync(abs);
    const kb = exists ? Number((fs.statSync(abs).size / 1024).toFixed(1)) : 0;
    console.log(JSON.stringify({catalog: alias, path: rel, kb, exists}));
  }
  process.exit(0);
}

if (!flags.catalog) throw new Error('Provide --catalog <name|rel-path> or --list');
if (!flags.id && !flags.name && !flags.text) throw new Error('Provide at least one filter: --id, --name, or --text');

const limit = Number(flags.limit ?? 25);
if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) throw new Error('Limit must be 1–500');

const relPath = CATALOGS[flags.catalog] ?? flags.catalog;
const absPath = path.resolve(REPO_ROOT, relPath);
if (!absPath.startsWith(path.resolve(REPO_ROOT) + path.sep)) throw new Error('Catalog path must stay inside repository');

const data = JSON.parse(fs.readFileSync(absPath, 'utf8'));
const buckets = [];
if (Array.isArray(data)) buckets.push(['root', data]);
else if (data && typeof data === 'object') {
  for (const key of ['records', 'variantRecords', 'entries', 'rows', 'items', 'actions', 'glossary']) {
    const rows = data[key];
    if (Array.isArray(rows)) buckets.push([key, rows]);
    // An object map keeps its id only in the key, so --id, --name and --text all read the key too.
    else if (rows && typeof rows === 'object') buckets.push([key, Object.entries(rows).map(([id, rec]) => ({id, ...rec})), true]);
  }
}
if (buckets.length === 0) throw new Error(`No record bucket found in ${relPath}`);

const qName = flags.name?.toLowerCase();
const qText = flags.text?.toLowerCase();

function summarize(bucket, rec) {
  if (flags.full) return {bucket, ...rec};
  return {
    bucket,
    id: rec.id ?? rec.sourceId ?? rec.compendiumId ?? rec.spellId ?? rec.key,
    name: rec.name ?? rec.title ?? rec.ability ?? rec.spellName,
    type: rec.type ?? rec.kind ?? rec.family ?? rec.status,
    keys: Object.keys(rec),
  };
}

let count = 0;
for (const [bucket, rows, keyed] of buckets) {
  for (const rec of rows) {
    if (count >= limit) break;
    if (!rec || typeof rec !== 'object') continue;
    const recId = rec.id ?? rec.sourceId ?? rec.compendiumId ?? rec.spellId ?? rec.key;
    const recName = `${rec.name ?? ''} ${rec.title ?? ''} ${rec.ability ?? ''} ${rec.spellName ?? ''}${keyed ? ` ${rec.id}` : ''}`.toLowerCase();
    if (flags.id && recId !== flags.id) continue;
    if (qName && !recName.includes(qName)) continue;
    if (qText && !JSON.stringify(rec).toLowerCase().includes(qText)) continue;
    console.log(JSON.stringify(summarize(bucket, rec)));
    count++;
  }
}
