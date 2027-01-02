import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const IR = 'src/data/compendium/ir-overrides.json';
const REVIEWS = 'scripts/primitive-spell-program-reviews.json';
const SPELL = 'spells:5gophZ4AOKW4VW27';
const read = file => fs.readFileSync(file, 'utf8');

/** The scripts find their data beside themselves, so a copied tree keeps the real registries untouched. */
function sandbox(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'content-registry-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  for (const file of [IR, REVIEWS, 'scripts/query-compendium.mjs', 'scripts/edit-content-registry.mjs']) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), {recursive: true});
    fs.copyFileSync(path.join(ROOT, file), path.join(dir, file));
  }
  const node = script => (...args) => spawnSync('node', [path.join(dir, 'scripts', script), ...args], {encoding: 'utf8'});
  return {ir: path.join(dir, IR), reviews: path.join(dir, REVIEWS), query: node('query-compendium.mjs'), edit: node('edit-content-registry.mjs')};
}
const rows = result => {
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
};

test('query-compendium reads the object maps of ir-overrides and still reads arrays', t => {
  const {query, ir} = sandbox(t);
  const ask = (...args) => rows(query('--catalog', 'ir-overrides', ...args));
  const id = 'actions:KAVf7AmRnbCAHrkT';
  const record = JSON.parse(read(ir)).entries[id];
  assert.deepEqual(ask('--id', id, '--full'), [{bucket: 'entries', id, ...record}]);
  assert.deepEqual(ask('--id', id).map(r => [r.bucket, r.id]), [['entries', id]]);
  assert.deepEqual(ask('--name', 'glossary.shieldblock').map(r => r.bucket), ['glossary']);
  assert.ok(ask('--text', record.flavor[0].slice(0, 30)).some(r => r.id === id));
  assert.equal(rows(query('--catalog', 'primitive-spell-program-reviews', '--id', SPELL)).length, 1);
  assert.ok(rows(query('--list')).some(r => r.catalog === 'ir-overrides' && r.exists));
});

test('ir-overrides: upsert and remove write sorted keys and keep every other record', t => {
  const {edit, ir} = sandbox(t);
  const before = JSON.parse(read(ir));
  const id = 'equipment:0000000000000000';
  const args = ['--registry', 'ir-overrides', '--section', 'entries', '--id', id];
  const set = value => rows(edit(...args, '--set', JSON.stringify(value)))[0];
  assert.deepEqual(set({flavor: ['One.']}), {registry: 'ir-overrides', id, section: 'entries', action: 'added', total: Object.keys(before.entries).length + 1, changed: true});
  assert.equal(set({unplayed: ['Two.']}).action, 'updated');
  assert.equal(set({unplayed: ['Two.']}).changed, false);

  const after = JSON.parse(read(ir));
  assert.deepEqual(after.entries, {...before.entries, [id]: {unplayed: ['Two.']}});
  assert.deepEqual(Object.keys(after.entries), Object.keys(after.entries).sort());
  assert.deepEqual(Object.keys(after), Object.keys(before));
  assert.equal(read(ir), JSON.stringify(after, null, 1) + '\n');

  assert.equal(rows(edit(...args, '--remove'))[0].action, 'removed');
  assert.deepEqual(JSON.parse(read(ir)), before);

  const key = 'PF2E.NPC.Abilities.Glossary.AAA';
  const glossary = ['--registry', 'ir-overrides', '--section', 'glossary', '--id', key];
  rows(edit(...glossary, '--set', '{"flavor":["Three."]}'));
  assert.equal(Object.keys(JSON.parse(read(ir)).glossary)[0], key);
  rows(edit(...glossary, '--remove'));
  assert.deepEqual(JSON.parse(read(ir)), before);
});

test('spell-reviews: remove drops one record and no other byte', t => {
  const {edit, reviews} = sandbox(t);
  const before = JSON.parse(read(reviews));
  const [summary] = rows(edit('--registry', 'spell-reviews', '--id', SPELL, '--remove'));
  assert.deepEqual(summary, {registry: 'spell-reviews', id: SPELL, action: 'removed', total: before.records.length - 1, changed: true});
  // Records stay in their published order, which the generated programs follow.
  assert.equal(read(reviews), JSON.stringify({...before, records: before.records.filter(r => r.sourceId !== SPELL)}, null, 2) + '\n');
});

test('edit-content-registry refuses bad input and writes nothing', t => {
  const {edit, ir, reviews} = sandbox(t);
  const before = [read(ir), read(reviews)];
  const entries = ['--registry', 'ir-overrides', '--section', 'entries'];
  const id = ['--id', 'equipment:0000000000000000'];
  const good = ['--set', '{"flavor":["One."]}'];
  for (const args of [
    [...entries, ...id, '--set', '{bad'],
    [...entries, ...id, '--set', '[]'],
    [...entries, ...id, '--set', '{}'],
    [...entries, ...good],
    [...entries, ...id],
    [...entries, ...id, ...good, '--remove'],
    [...entries, ...id, '--remove'],
    [...entries, '--id', '../../etc/passwd', ...good],
    [...entries, '--id', '__proto__', ...good],
    ['--registry', 'ir-overrides', '--section', '../entries', ...id, ...good],
    ['--registry', 'ir-overrides', ...id, ...good],
    ['--registry', '../ir-overrides', '--section', 'entries', ...id, ...good],
    ['--registry', 'spell-reviews', '--id', SPELL, ...good],
    ['--registry', 'spell-reviews', '--id', 'spells:missing', '--remove'],
  ]) {
    const result = edit(...args);
    assert.equal(result.status, 1, args.join(' '));
    assert.match(result.stderr, /\S/);
    assert.equal(result.stdout, '');
  }
  assert.deepEqual([read(ir), read(reviews)], before);
});

test('compile-entries --only previews entries and writes nothing', () => {
  const runtimeFile = path.join(ROOT, 'src/data/compendium/compiled-entries.json');
  const stamp = fs.statSync(runtimeFile).mtimeMs;
  const only = text => spawnSync('bun', ['scripts/compile-entries.ts', '--only', text], {cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26});
  const runtime = new Set(JSON.parse(read(runtimeFile)).map(e => e.sourceId));

  const [exact, ...others] = rows(only('equipment:02q8s6sSicMkhs1l'));
  assert.equal(others.length, 0);
  assert.equal(exact.runtime, true);
  assert.ok(exact.unresolvedClauses.length && exact.rules.length);

  const matches = rows(only('spells:5'));
  assert.ok(matches.length > 1);
  for (const e of matches) {
    assert.ok(e.sourceId.includes('spells:5') && Array.isArray(e.unresolvedClauses));
    assert.equal(e.runtime, runtime.has(e.sourceId), e.sourceId);
  }
  assert.ok(matches.some(e => e.runtime) && matches.some(e => !e.runtime));

  assert.notEqual(only('spells:no-such-entry').status, 0);
  assert.equal(fs.statSync(runtimeFile).mtimeMs, stamp);
});
