// Query content-dni.json and integrability-scan.json, or append a confirmed DNI record, without loading full JSON files.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {missingDniBackgrounds} from './dni-backgrounds.mjs';

const DNI_PATH = fileURLToPath(new URL('../src/data/compendium/content-dni.json', import.meta.url));
const SCAN_PATH = fileURLToPath(new URL('../src/data/compendium/integrability-scan.json', import.meta.url));
const ALLOWED = new Set([
  'id', 'name', 'root', 'reason', 'scan', 'limit', 'full',
  'add-entry', 'add-clause', 'dry-run', 'help',
]);

function usage() {
  console.log([
    'Usage:',
    '  node scripts/query-dni.mjs --id <exact-id> [--scan] [--full]',
    '  node scripts/query-dni.mjs --name <substr> [--root <id>] [--reason <substr>] [--scan] [--limit 25]',
    '  node scripts/query-dni.mjs --add-entry <json> [--dry-run]',
    '  node scripts/query-dni.mjs --add-clause <json> [--dry-run]',
  ].join('\n'));
}

const argv = process.argv.slice(2);
const flags = {};
for (let i = 0; i < argv.length; i++) {
  const raw = argv[i];
  if (!raw.startsWith('--')) throw new Error(`Unknown argument ${raw}`);
  const key = raw.slice(2);
  if (!ALLOWED.has(key)) throw new Error(`Unknown argument ${raw}`);
  if (key === 'scan' || key === 'full' || key === 'dry-run' || key === 'help') {
    flags[key] = true;
  } else {
    if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`Missing value for --${key}`);
    flags[key] = argv[++i];
  }
}

if (flags.help || argv.length === 0) {
  usage();
  process.exit(0);
}

const dni = JSON.parse(fs.readFileSync(DNI_PATH, 'utf8'));

if (flags['add-entry'] || flags['add-clause']) {
  const isClause = Boolean(flags['add-clause']);
  const record = JSON.parse(isClause ? flags['add-clause'] : flags['add-entry']);
  const required = isClause ? ['id', 'clause', 'status', 'reason', 'note'] : ['id', 'name', 'status', 'reason', 'note'];
  for (const field of required) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      throw new Error(`DNI ${isClause ? 'clauseExclusion' : 'entry'} requires non-empty string "${field}"`);
    }
  }
  if (record.status !== 'DNI') throw new Error('status must be "DNI"');

  const listKey = isClause ? 'clauseExclusions' : 'entries';
  const list = dni[listKey] ?? [];
  const dup = list.find(x => x.id === record.id && (!isClause || x.clause === record.clause));
  if (dup) throw new Error(`Duplicate ${listKey} record already exists for ${record.id}`);

  list.push(record);
  // The backgrounds that grant a DNI feat go with it.
  const backgrounds = !isClause && record.id.startsWith('feats:') ? missingDniBackgrounds(list) : [];
  list.push(...backgrounds);
  dni[listKey] = list;
  if (!flags['dry-run']) {
    fs.writeFileSync(DNI_PATH, JSON.stringify(dni, null, 2) + '\n', 'utf8');
  }
  console.log(JSON.stringify({action: 'added', bucket: listKey, dryRun: Boolean(flags['dry-run']), total: list.length, record, ...(backgrounds.length ? {backgrounds: backgrounds.map(b => b.name)} : {})}));
  process.exit(0);
}

if (!flags.id && !flags.name && !flags.root && !flags.reason) {
  throw new Error('Provide a filter (--id, --name, --root, --reason) or --add-entry / --add-clause');
}

const limit = Number(flags.limit ?? 25);
if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) throw new Error('Limit must be 1–500');

const qName = flags.name?.toLowerCase();
const qReason = flags.reason?.toLowerCase();

function matches(row) {
  if (flags.id && row.id !== flags.id) return false;
  if (flags.root && row.root !== flags.root) return false;
  if (qName && !`${row.name ?? ''} ${row.ability ?? ''}`.toLowerCase().includes(qName)) return false;
  if (qReason) {
    const reasonText = [row.reason, ...(row.codes ?? [])].filter(Boolean).join(' ').toLowerCase();
    if (!reasonText.includes(qReason)) return false;
  }
  return true;
}

let count = 0;
function emit(source, row) {
  if (count >= limit) return false;
  if (!matches(row)) return true;
  const out = flags.full ? {source, ...row} : {
    source,
    id: row.id,
    name: row.name,
    status: row.status,
    reason: row.reason ?? row.codes,
    clause: row.clause,
    note: row.note,
  };
  console.log(JSON.stringify(out));
  count++;
  return count < limit;
}

for (const row of dni.entries ?? []) if (!emit('dni:entry', row)) break;
if (count < limit) for (const row of dni.clauseExclusions ?? []) if (!emit('dni:clause', row)) break;
if (count < limit) for (const row of dni.rareAllowed ?? []) if (!emit('dni:rareAllowed', row)) break;

if (flags.scan && count < limit && fs.existsSync(SCAN_PATH)) {
  const scan = JSON.parse(fs.readFileSync(SCAN_PATH, 'utf8'));
  for (const row of scan.rows ?? []) if (!emit('integrability-scan', row)) break;
}
