// Keep graph and spawn integrity, not frozen authoring quotas or exact XP rewards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readSessionSource } from './starstone-session-source.mjs';

const creatures = new Map(JSON.parse(readFileSync(new URL('../src/data/compendium/creatures.json', import.meta.url), 'utf8')).map(c => [c.id, c]));
for (const file of ['sessionFive','sessionSix','sessionSeven']) {
  const source = readSessionSource(file);
  test(file + ': valid encounter sources and spawn coordinates', () => {
    const encounters = [...source.matchAll(/const RAW_(\w+)_ENCOUNTER: CombatEncounterData = \{[\s\S]*?\n};/g)];
    assert.ok(encounters.length, file + ': missing encounters');
    for (const [block, name] of encounters) {
      const width = Number(block.match(/gridWidth:\s*(\d+)/)?.[1]);
      const height = Number(block.match(/gridHeight:\s*(\d+)/)?.[1]);
      assert.ok(width > 0 && height > 0, name + ': invalid grid');
      for (const ref of block.matchAll(/instantiateCreature\(\{[\s\S]*?\}\)/g)) {
        const id = ref[0].match(/compendiumId:\s*'([^']+)'/)?.[1];
        assert.ok(creatures.has(id), name + ': unknown creature ' + id);
        const x = Number(ref[0].match(/spawnX:\s*(\d+)/)?.[1]);
        const y = Number(ref[0].match(/spawnY:\s*(\d+)/)?.[1]);
        assert.ok(x >= 0 && x < width && y >= 0 && y < height, name + ': invalid spawn');
      }
    }
  });
  test(file + ': node graph and alternate route references resolve', () => {
    const nodeKeys = new Set([...source.matchAll(/^\s{2,4}'(node-s[567]-[a-z0-9-]+)':\s*\{/gm)].map(m => m[1]));
    assert.ok(nodeKeys.size, file + ': missing nodes');
    for (const ref of source.matchAll(/(?:nextNodeId|returnNodeId|climaxNodeId|targetNodeId|fromNodeId|defaultTargetId):\s*'(node-s[567]-[a-z0-9-]+)'/g)) {
      assert.ok(nodeKeys.has(ref[1]), file + ': undefined node ' + ref[1]);
    }
    const altBlock = source.match(/alternateRoutes:\s*\[([\s\S]*?)\],\n\s*reflectionQuestions/);
    if (altBlock) for (const [,flag] of altBlock[1].matchAll(/requiresFlag:\s*'([^']+)'/g)) {
      assert.ok(source.split(flag).length > 2, file + ': unreferenced route flag ' + flag);
    }
  });
}
