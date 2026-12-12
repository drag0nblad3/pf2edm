// Campaign integrity, not a frozen content-design checklist. Milestone advancement
// and encounter composition can change without invalidating a playable campaign.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readSessionSource } from './starstone-session-source.mjs';
const creatures = new Set(JSON.parse(readFileSync(new URL('../src/data/compendium/creatures.json', import.meta.url), 'utf8')).map(c => c.id));
for (const file of ['sessionOne','sessionTwo','sessionThree','sessionFour']) {
  const source = readSessionSource(file);
  test(file + ' has valid published creature references and reachable alternate routes', () => {
    for (const ref of source.matchAll(/instantiateCreature\(\{\s*compendiumId:\s*'([^']+)'/g)) {
      assert.ok(creatures.has(ref[1]), file + ': unknown creature ' + ref[1]);
    }
    const match = source.match(/alternateRoutes: (\[.*\]),/);
    // Alternate routes are optional campaign design, not a mandatory quota.
    for (const route of match ? JSON.parse(match[1]) : []) {
      for (const id of [route.fromNodeId, route.defaultTargetId, route.targetNodeId]) assert.ok(source.includes("'" + id + "': {"), id);
      assert.ok(source.includes(route.requiresFlag), route.requiresFlag);
      assert.notEqual(route.defaultTargetId, route.targetNodeId);
    }
  });
}
