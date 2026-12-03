import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const files = ['initialCampaign','sessionTwo','sessionThree','sessionFour'];
const creatures = new Map(JSON.parse(readFileSync(new URL('../src/data/compendium/creatures.json',import.meta.url),'utf8')).map(c=>[c.id,c]));
const costs = new Map([[-4,10],[-3,15],[-2,20],[-1,30],[0,40],[1,60],[2,80],[3,120],[4,160]]);
for (const [index, file] of files.entries()) {
  const source = readFileSync(new URL('../src/data/'+file+'.ts',import.meta.url),'utf8');
  const level = [2,2,3,4][index];
  test(file+' base encounter budgets', () => {
    for (const m of source.matchAll(/const RAW_(\w+)_ENCOUNTER:[\s\S]*?\n};/g)) {
      const xp = Number(m[0].match(/xpReward: (\d+)/)[1]);
      const levels = [...m[0].matchAll(/^\s{6}level: (-?\d+),/gm)].map(m=>Number(m[1]));
      for (const ref of m[0].matchAll(/instantiateCreature\(\{compendiumId:'([^']+)'[^}]*?\}\)/g)) {
        const c = creatures.get(ref[1]); assert.ok(c, ref[1]);
        levels.push(c.level + (ref[0].includes("template:'elite'") ? (c.level<=0?2:1) : 0));
      }
      assert.equal(xp, levels.reduce((total,l)=>total+costs.get(l-level),0), m[1]);
    }
  });
  test(file+' alternate routes are reachable and backed by a success flag', () => {
    const routes = JSON.parse(source.match(/alternateRoutes: (\[.*\]),/)[1]);
    for (const route of routes) {
      for (const id of [route.fromNodeId,route.defaultTargetId,route.targetNodeId]) assert.ok(source.includes("'"+id+"': {"),id);
      assert.ok(source.includes(route.requiresFlag),route.requiresFlag);
      assert.notEqual(route.defaultTargetId,route.targetNodeId);
    }
  });
  test(file+' explicit chapter advancement and leave', () => {
    assert.match(source,new RegExp('advancementXp: '+[500,500,1000,1000][index]));
    assert.match(source,new RegExp('downtimeDays: '+[4,7,3,12][index]));
  });
}

test('length trial: no campaign sparring, new encounter routes and temporary maps', () => {
 const sources=files.map(file=>readFileSync(new URL('../src/data/'+file+'.ts',import.meta.url),'utf8'));
 assert.doesNotMatch(sources[0], /'node-sparring-(conv|combat)':\s*\{/);
 assert.match(sources[0], /RAW_AZLANTI_SANCTUM_ENCOUNTER:[\s\S]*?xpReward: 100,/);
 for (const [s,id,map] of [[sources[2],'node-s3-bonded-yard','TEMP-act1-s3-bonded-yard.svg'],[sources[3],'node-s4-wolf-gully','TEMP-act1-s4-wolf-gully.svg']]) {
   assert.ok(s.includes("'"+id+"': {"));
   assert.ok(s.includes(map));
   assert.match(readFileSync(new URL('../src/assets/images/'+map,import.meta.url),'utf8'), /TEMPORARY tactical schematic/);
 }
});
