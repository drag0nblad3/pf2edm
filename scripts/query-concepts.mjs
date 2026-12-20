// Query or upsert entries in src/lib/rules/diagnostics/mechanicalConcepts.json without loading the full file into context.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const CONCEPTS_PATH = fileURLToPath(new URL('../src/lib/rules/diagnostics/mechanicalConcepts.json', import.meta.url));
const VALID_STAGES = new Set(['defined', 'implemented', 'integrated']);
const ALLOWED = new Set([
  'id', 'search', 'stage', 'path', 'symbol', 'limit', 'full', 'count',
  'upsert', 'test', 'evidence', 'dry-run', 'help',
]);

function usage() {
  console.log([
    'Usage:',
    '  node scripts/query-concepts.mjs --search <text> [--stage <stage>] [--path <substr>] [--limit 25] [--full]',
    '  node scripts/query-concepts.mjs --id <exact-id> [--full]',
    '  node scripts/query-concepts.mjs --count [--stage <stage>]',
    '  node scripts/query-concepts.mjs --upsert <json> [--dry-run]',
    '  node scripts/query-concepts.mjs --upsert --id <id> --stage <stage> --path <file> --symbol <sym> [--test <file>] [--evidence <text>] [--dry-run]',
  ].join('\n'));
}

const argv = process.argv.slice(2);
const flags = {evidence: []};
for (let i = 0; i < argv.length; i++) {
  const raw = argv[i];
  if (!raw.startsWith('--')) throw new Error(`Unknown argument ${raw}`);
  const key = raw.slice(2);
  if (!ALLOWED.has(key)) throw new Error(`Unknown argument ${raw}`);
  if (key === 'full' || key === 'count' || key === 'dry-run' || key === 'help') {
    flags[key] = true;
  } else if (key === 'upsert') {
    if (argv[i + 1] && !argv[i + 1].startsWith('--')) flags.upsert = argv[++i];
    else flags.upsert = true;
  } else if (key === 'evidence') {
    if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error('Missing value for --evidence');
    flags.evidence.push(argv[++i]);
  } else {
    if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`Missing value for --${key}`);
    flags[key] = argv[++i];
  }
}

if (flags.help || argv.length === 0) {
  usage();
  process.exit(0);
}

const concepts = JSON.parse(fs.readFileSync(CONCEPTS_PATH, 'utf8'));
if (!Array.isArray(concepts)) throw new Error('mechanicalConcepts.json must be a JSON array');

if (flags.upsert) {
  let entry;
  if (typeof flags.upsert === 'string') {
    entry = JSON.parse(flags.upsert);
  } else {
    if (!flags.id || !flags.stage || !flags.path || !flags.symbol) {
      throw new Error('Flag-based --upsert requires --id, --stage, --path, and --symbol');
    }
    entry = {
      id: flags.id,
      stage: flags.stage,
      implementation: {path: flags.path, symbol: flags.symbol},
    };
    if (flags.test) entry.testCandidate = flags.test;
    if (flags.evidence.length > 0) entry.integrationEvidence = flags.evidence;
  }

  if (!entry || typeof entry !== 'object') throw new Error('Upsert entry must be an object');
  if (typeof entry.id !== 'string' || !entry.id.trim()) throw new Error('Entry requires non-empty string "id"');
  if (!VALID_STAGES.has(entry.stage)) throw new Error(`Invalid stage "${entry.stage}" (expected defined|implemented|integrated)`);
  if (!entry.implementation || typeof entry.implementation.path !== 'string' || typeof entry.implementation.symbol !== 'string') {
    throw new Error('Entry requires implementation: { path, symbol }');
  }

  const idx = concepts.findIndex(c => c.id === entry.id);
  const action = idx >= 0 ? 'updated' : 'inserted';
  if (idx >= 0) concepts[idx] = {...concepts[idx], ...entry};
  else concepts.push(entry);

  if (!flags['dry-run']) {
    fs.writeFileSync(CONCEPTS_PATH, JSON.stringify(concepts, null, 2) + '\n', 'utf8');
  }
  console.log(JSON.stringify({action, dryRun: Boolean(flags['dry-run']), total: concepts.length, entry}));
  process.exit(0);
}

if (flags.count) {
  const byStage = {};
  let total = 0;
  for (const c of concepts) {
    if (flags.stage && c.stage !== flags.stage) continue;
    byStage[c.stage] = (byStage[c.stage] ?? 0) + 1;
    total++;
  }
  console.log(JSON.stringify({total, byStage}));
  process.exit(0);
}

if (!flags.id && !flags.search && !flags.stage && !flags.path && !flags.symbol) {
  throw new Error('Provide a filter (--id, --search, --stage, --path, --symbol), --count, or --upsert');
}

const limit = Number(flags.limit ?? 25);
if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) throw new Error('Limit must be 1–500');

const qSearch = flags.search?.toLowerCase();
const qPath = flags.path?.toLowerCase();
const qSymbol = flags.symbol?.toLowerCase();

let matched = 0;
for (const c of concepts) {
  if (flags.id && c.id !== flags.id) continue;
  if (flags.stage && c.stage !== flags.stage) continue;
  if (qPath && !(c.implementation?.path ?? '').toLowerCase().includes(qPath)) continue;
  if (qSymbol && !(c.implementation?.symbol ?? '').toLowerCase().includes(qSymbol)) continue;
  if (qSearch && !JSON.stringify(c).toLowerCase().includes(qSearch)) continue;

  const out = flags.full ? c : {
    id: c.id,
    stage: c.stage,
    path: c.implementation?.path,
    symbol: c.implementation?.symbol,
    test: c.testCandidate,
  };
  console.log(JSON.stringify(out));
  if (++matched >= limit) break;
}
