import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadArchive } from '../scripts/foundry-content-automation.mjs';

// Validate the pinned bytes once per invocation. The four independent oracles
// only read these records and still support running as standalone scripts.
const root = fileURLToPath(new URL('../data/pf2e-source/', import.meta.url));
export const archive = loadArchive(root);
const packs = new Map<string, unknown[]>();
export function readPack<T>(name: string): T[] {
  if (!packs.has(name)) {
    const pack = archive.manifest.packs.find((p: {pack: string}) => p.pack === name);
    assert.ok(pack, name);
    packs.set(name, pack.source.files.flatMap(({file}: {file: string}) =>
      readFileSync(join(root, file), 'utf8').trim().split('\n').map(line => JSON.parse(line))));
  }
  return packs.get(name) as T[];
}

export function emitReport(filename: string, report: {summary: object}) {
  const output = process.argv[2] === '--out-dir' ? join(process.argv[3], filename) : process.argv[2];
  const json = JSON.stringify(report, null, 2);
  if (!output) return console.log(json);
  writeFileSync(output, json + '\n', {flag: 'wx'});
  console.log(filename, report.summary);
}
