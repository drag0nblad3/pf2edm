import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const files = ['sessionOne','sessionTwo','sessionThree','sessionFour'];
// The authored session graph and its encounter definitions now live in separate
// files. Read both sources for the existing balance/route assertions.
function readSessionSource(file) {
  const root = '../src/data/campaigns/starstone/';
  return readFileSync(new URL(root+file+'Encounters.ts',import.meta.url),'utf8')+'\n'+
    readFileSync(new URL(root+file+'.ts',import.meta.url),'utf8');
}
const creatures = new Map(JSON.parse(readFileSync(new URL('../src/data/compendium/creatures.json',import.meta.url),'utf8')).map(c=>[c.id,c]));
const costs = new Map([[-4,10],[-3,15],[-2,20],[-1,30],[0,40],[1,60],[2,80],[3,120],[4,160]]);
for (const [index, file] of files.entries()) {
  const source = readSessionSource(file);
  const level = [2,2,3,4][index];
  test(file+' base encounter budgets, battle size variety, and XP floor', () => {
    const campaignBattleSizes = new Set();
    for (const m of source.matchAll(/const RAW_(\w+)_ENCOUNTER:[\s\S]*?\n};/g)) {
      const encName = m[1];
      const xp = Number(m[0].match(/xpReward: (\d+)/)[1]);
      const levels = [...m[0].matchAll(/^\s{6}level: (-?\d+),/gm)].map(m=>Number(m[1]));
      for (const ref of m[0].matchAll(/instantiateCreature\(\{compendiumId:'([^']+)'[^}]*?\}\)/g)) {
        const c = creatures.get(ref[1]); assert.ok(c, ref[1]);
        let eff = c.level;
        if (ref[0].includes("template:'elite'")) eff += c.level <= 0 ? 2 : 1;
        if (ref[0].includes("template:'weak'")) eff -= c.level <= 1 ? 2 : 1;
        levels.push(eff);
      }
      const severity = m[0].match(/severity:\s*'(Low|Moderate|Severe|Extreme)'/)?.[1];
      assert.equal(xp, levels.reduce((total,l)=>total+costs.get(l-level),0), encName);
      if (levels.length === 1) {
        assert.ok(xp <= 120 && severity !== 'Extreme', `${file}:${encName} solo boss must not exceed Severe (120 XP), got ${severity} (${xp} XP)`);
      }
      if (encName !== 'SPARRING_YARD') {
        campaignBattleSizes.add(levels.length);
        if (index > 0) {
          assert.ok(xp >= 70, `${file}:${encName} must be >= 70 XP after Session 1 (got ${xp})`);
        }
      }
    }
    assert.ok(campaignBattleSizes.size >= 3, `${file} must have >= 3 distinct battle sizes (got ${[...campaignBattleSizes].join(',')})`);
    assert.ok(campaignBattleSizes.has(1), `${file} should feature a solo mini-boss encounter (sizes: ${[...campaignBattleSizes].join(',')})`);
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
    assert.match(source,/restAvailability:\s*'short_only'/);
  });
}

test('Act I finale has a pre-climax Long Rest camp leading into a multi-foe Extreme (160 XP) encounter', () => {
  const s4 = readSessionSource('sessionFour');
  assert.match(s4, /RAW_STAKE_CLIMAX_ENCOUNTER:[\s\S]*?severity:\s*'Extreme',[\s\S]*?xpReward:\s*160,/);
  assert.match(s4, /'node-s4-pre-climax-camp':\s*\{[\s\S]*?restAvailability:\s*'full',[\s\S]*?recommendLongRest:\s*true,[\s\S]*?nextNodeId:\s*'node-s4-stake-climax',/);
  assert.match(s4, /'node-s4-watchfort-breach':\s*\{[\s\S]*?nextNodeId:\s*'node-s4-pre-climax-camp',/);
  assert.match(s4, /"requiresFlag":"s4_bastion_bypassed"[\s\S]*?"targetNodeId":"node-s4-pre-climax-camp"|"targetNodeId":"node-s4-pre-climax-camp"[\s\S]*?"requiresFlag":"s4_bastion_bypassed"/);
});

test('length trial: no campaign sparring, new encounter routes and painted maps', () => {
 const sources=files.map(file=>readSessionSource(file));
 assert.doesNotMatch(sources[0], /'node-sparring-(conv|combat)':\s*\{/);
 assert.match(sources[0], /RAW_AZLANTI_SANCTUM_ENCOUNTER:[\s\S]*?xpReward: 100,/);
 for (const [s,id,mapConst] of [[sources[2],'node-s3-bonded-yard','puddlesBondedYardMap'],[sources[3],'node-s4-wolf-gully','cairnlandsWolfGullyMap']]) {
   assert.ok(s.includes("'"+id+"': {"));
   assert.ok(s.includes(mapConst));
   assert.doesNotMatch(s, /TEMP-act1-/);
 }
 assert.doesNotMatch(sources[3], /s4-gully-.*guardMastiff/);
 assert.match(sources[3], /s4-gully-dire-1[\s\S]*?FULLBODY_TOKEN_ASSETS\.direWolf/);
});

test('Act I encounter sizes (6-7 and 8+ foes), conditional 60 XP hooks, S3 infiltration heist, objectives, and optional puzzles', () => {
  const sources = files.map((file) => readSessionSource(file));

  // Every Act I session has at least one secondary combat objective and one optional non-blocking puzzle
  for (const [idx, src] of sources.entries()) {
    assert.match(src, /objectives:\s*\[/, `${files[idx]} should include at least one secondary combat objective`);
    assert.match(src, /optionalPuzzle:\s*\{/, `${files[idx]} should include an optional non-blocking puzzle`);
  }

  // Session 2 has a 6-7 enemy fight with a conditional 60 XP reduction (90 -> 60 XP)
  const s2Alley = sources[1].match(/const RAW_LANTERN_ALLEY_AMBUSH_ENCOUNTER:[\s\S]*?\n\};/)?.[0] ?? '';
  const s2Foes = [...s2Alley.matchAll(/instantiateCreature\(/g)].length;
  assert.ok(s2Foes >= 6 && s2Foes <= 7, `S2 Lantern Alley should have 6-7 foes (got ${s2Foes})`);
  assert.ok((s2Alley.match(/spawnOnlyIfFlag:\s*false/g) ?? []).length === 2, 'S2 Lantern Alley should peel 2 foes (90 -> 60 XP) when witnesses warn the squad');

  // Session 3 uses the PF2e Timed Infiltration Heist instead of the hub+chase template and has a conditional 60 XP pier ambush
  assert.match(sources[2], /type:\s*'infiltration'/, 'Session 3 should use the timed infiltration heist subsystem');
  assert.doesNotMatch(sources[2], /type:\s*'chase'/, 'Session 3 should no longer repeat the hub+chase structure');
  const s3Pier = sources[2].match(/const RAW_PIER_AMBUSH_ENCOUNTER:[\s\S]*?\n\};/)?.[0] ?? '';
  assert.ok((s3Pier.match(/spawnOnlyIfFlag:\s*false/g) ?? []).length === 2, 'S3 Pier Ambush should peel 2 skiff hands (90 -> 60 XP) with watch warrant');

  // Session 4 has an 8+ enemy fight with a conditional 60 XP reduction (90 -> 60 XP)
  const s4Camp = sources[3].match(/const RAW_RAIDER_CAMP_ENCOUNTER:[\s\S]*?\n\};/)?.[0] ?? '';
  const s4Foes = [...s4Camp.matchAll(/instantiateCreature\(/g)].length;
  assert.ok(s4Foes >= 8, `S4 Raider Camp should have 8+ foes (got ${s4Foes})`);
  assert.ok((s4Camp.match(/spawnOnlyIfFlag:\s*false/g) ?? []).length === 3, 'S4 Raider Camp should peel 3 foes (90 -> 60 XP) with gully shortcuts');
});

