import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readSessionSource } from './starstone-session-source.mjs';

const creatures = new Map(
  JSON.parse(readFileSync(new URL('../src/data/compendium/creatures.json', import.meta.url), 'utf8')).map((c) => [c.id, c]),
);
const costs = new Map([
  [-4, 10],
  [-3, 15],
  [-2, 20],
  [-1, 30],
  [0, 40],
  [1, 60],
  [2, 80],
  [3, 120],
  [4, 160],
]);
const severityToXp = new Map([
  ['Low', 60],
  ['Moderate', 80],
  ['Severe', 120],
  ['Extreme', 160],
]);

const specs = [
  {
    file: 'sessionFive',
    level: 5,
    advancementXp: 1000,
    downtimeDays: 7,
    minEncounters: 5,
    minNodes: 12,
    wealthRangeGp: [1150, 1550],
  },
  {
    file: 'sessionSix',
    level: 6,
    advancementXp: 500,
    downtimeDays: 5,
    minEncounters: 3,
    minNodes: 10,
    wealthRangeGp: [880, 1150],
  },
  {
    file: 'sessionSeven',
    level: 6,
    advancementXp: 500,
    downtimeDays: 6,
    minEncounters: 3,
    minNodes: 11,
    wealthRangeGp: [880, 1150],
  },
];

const actTwoSoloEncounters = [];
for (const spec of specs) {
  const source = readSessionSource(spec.file);

  test(`${spec.file}: exact PF2e encounter XP budgets, >= 70 XP floor, >= 3 battle sizes, and valid compendium creatures`, () => {
    const encounters = [...source.matchAll(/const RAW_(\w+)_ENCOUNTER: CombatEncounterData = \{[\s\S]*?\n\};/g)];
    assert.ok(encounters.length >= spec.minEncounters, `${spec.file} expected >= ${spec.minEncounters} encounters`);

    const battleSizes = new Set();
    for (const m of encounters) {
      const name = m[1];
      const block = m[0];
      const xp = Number(block.match(/xpReward:\s*(\d+)/)[1]);
      const severity = block.match(/severity:\s*'(Low|Moderate|Severe|Extreme)'/)[1];
      assert.equal(xp, severityToXp.get(severity), `${spec.file}:${name} xpReward matches severity ${severity}`);
      assert.ok(xp >= 70, `${spec.file}:${name} must be >= 70 XP (got ${xp})`);

      const enemyLevels = [];
      for (const ref of block.matchAll(/instantiateCreature\(\{[\s\S]*?\}\)/g)) {
        const idMatch = ref[0].match(/compendiumId:\s*'([^']+)'/);
        assert.ok(idMatch, `${spec.file}:${name} missing compendiumId`);
        const creature = creatures.get(idMatch[1]);
        assert.ok(creature, `${spec.file}:${name} unknown compendiumId ${idMatch[1]}`);
        assert.ok((creature.strikes?.length ?? 0) > 0, `${spec.file}:${name} creature ${creature.name} has strikes`);
        let effectiveLevel = creature.level;
        if (/template:\s*'elite'/.test(ref[0])) effectiveLevel += creature.level <= 0 ? 2 : 1;
        if (/template:\s*'weak'/.test(ref[0])) effectiveLevel -= creature.level <= 1 ? 2 : 1;
        enemyLevels.push(effectiveLevel);

        const sx = Number(ref[0].match(/spawnX:\s*(\d+)/)[1]);
        const sy = Number(ref[0].match(/spawnY:\s*(\d+)/)[1]);
        assert.ok(sx >= 0 && sx < 24 && sy >= 0 && sy < 32, `${spec.file}:${name} spawn (${sx},${sy}) within 24x32 grid`);
      }

      battleSizes.add(enemyLevels.length);
      if (enemyLevels.length === 1) {
        assert.ok(
          xp <= 120 && severity !== 'Extreme',
          `${spec.file}:${name} solo boss must not exceed Severe (120 XP), got ${severity} (${xp} XP)`,
        );
        actTwoSoloEncounters.push(`${spec.file}:${name}`);
      }
      const computedXp = enemyLevels.reduce((sum, lvl) => {
        const delta = lvl - spec.level;
        assert.ok(costs.has(delta), `${spec.file}:${name} delta ${delta} in valid PF2e range`);
        return sum + costs.get(delta);
      }, 0);
      assert.equal(xp, computedXp, `${spec.file}:${name} XP budget exact match (${computedXp} vs ${xp})`);
    }

    assert.ok(
      battleSizes.size >= 3,
      `${spec.file} must have >= 3 distinct battle sizes (got ${[...battleSizes].sort((a, b) => a - b).join(',')})`,
    );
    assert.ok(battleSizes.has(5), `${spec.file} should include a 5-enemy encounter`);
  });

  test(`${spec.file}: explicit advancement XP, downtime leave, rest policies, alternate routes, and node graph`, () => {
    assert.match(source, new RegExp(`advancementXp:\\s*${spec.advancementXp}`));
    assert.match(source, new RegExp(`downtimeDays:\\s*${spec.downtimeDays}`));
    assert.match(source, /restAvailability:\s*'short_only'/);
    assert.match(source, /maxShortRests:\s*\d+/);

    const nodeKeys = new Set([...source.matchAll(/^\s{2,4}'(node-s[567]-[a-z0-9-]+)':\s*\{/gm)].map((m) => m[1]));
    assert.ok(nodeKeys.size >= spec.minNodes, `${spec.file} expected >= ${spec.minNodes} nodes, got ${nodeKeys.size}`);

    // Verify all nextNodeId / returnNodeId / climaxNodeId / targetNodeId point to defined nodes
    for (const ref of source.matchAll(/(?:nextNodeId|returnNodeId|climaxNodeId|targetNodeId|fromNodeId|defaultTargetId):\s*'(node-s[567]-[a-z0-9-]+)'/g)) {
      assert.ok(nodeKeys.has(ref[1]), `${spec.file} references undefined node ${ref[1]}`);
    }

    // Verify alternateRoutes flags exist elsewhere in the file
    const altBlock = source.match(/alternateRoutes:\s*\[([\s\S]*?)\],\n\s*reflectionQuestions/);
    assert.ok(altBlock, `${spec.file} has alternateRoutes`);
    for (const flagMatch of altBlock[1].matchAll(/requiresFlag:\s*'([^']+)'/g)) {
      const flag = flagMatch[1];
      const count = source.split(flag).length - 1;
      assert.ok(count >= 2, `${spec.file} alternateRoute flag ${flag} must be set somewhere in the session`);
    }
  });

  test(`${spec.file}: PF2e Table 10-9 wealth sanity, skill balance (no hard bans), objectives, and optional puzzle`, () => {
    // Tally loot drops across encounters + debrief stipend (4 PCs)
    let encounterLootGp = 0;
    for (const m of source.matchAll(/lootDrops:\s*\[([\s\S]*?)\]/g)) {
      for (const gp of m[1].matchAll(/gpValue:\s*(\d+)/g)) encounterLootGp += Number(gp[1]);
    }
    const goldPerPc = Number(source.match(/goldAwardPerPc:\s*(\d+)/)[1]);
    const totalBaseGp = encounterLootGp + goldPerPc * 4;
    assert.ok(
      totalBaseGp >= spec.wealthRangeGp[0] && totalBaseGp <= spec.wealthRangeGp[1],
      `${spec.file} total wealth ${totalBaseGp} gp should fall in [${spec.wealthRangeGp[0]}, ${spec.wealthRangeGp[1]}] gp`,
    );

    // Maritime/wilderness skills should still lead without imposing rigid 0-use bans on any skill.
    const skills = {};
    for (const m of source.matchAll(/skill:\s*'([^']+)'/g)) skills[m[1]] = (skills[m[1]] || 0) + 1;
    const freshSkills =
      (skills.performance || 0) +
      (skills.deception || 0) +
      (skills.acrobatics || 0) +
      (skills.religion || 0) +
      (skills.occultism || 0) +
      (skills.intimidation || 0) +
      (skills.stealth || 0) +
      (skills.nature || 0);
    assert.ok(freshSkills >= 12, `${spec.file} spotlights >= 12 maritime/wilderness skill checks (got ${freshSkills})`);
    assert.match(source, /objectives:\s*\[/, `${spec.file} includes at least one secondary combat objective`);
    assert.match(source, /optionalPuzzle:\s*\{/, `${spec.file} includes an optional non-blocking puzzle`);
    assert.match(source, /spawnOnlyIfFlag:\s*false/, `${spec.file} includes a conditional 60 XP encounter-thinning hook`);
  });
}

test('Act II (S5-S7) solo encounter pacing stays selective (1-2 solo fights)', () => {
  assert.ok(
    actTwoSoloEncounters.length >= 1 && actTwoSoloEncounters.length <= 2,
    `Act II (S5-S7) should have 1-2 solo encounters, got ${actTwoSoloEncounters.length}: ${actTwoSoloEncounters.join(', ')}`,
  );
});

test('Campaign-wide S1-S7 skill audit: no spikes above ceiling and all 16 standard skills appear every other session', () => {
  const STANDARD_SKILLS = [
    'acrobatics',
    'arcana',
    'athletics',
    'crafting',
    'deception',
    'diplomacy',
    'intimidation',
    'medicine',
    'nature',
    'occultism',
    'performance',
    'religion',
    'society',
    'stealth',
    'survival',
    'thievery',
  ];
  const sessionSpecs = [
    { name: 'S1', file: 'sessionOne', maxPeak: 7 },
    { name: 'S2', file: 'sessionTwo', maxPeak: 7 },
    { name: 'S3', file: 'sessionThree', maxPeak: 7 },
    { name: 'S4', file: 'sessionFour', maxPeak: 7 },
    { name: 'S5', file: 'sessionFive', maxPeak: 7 },
    { name: 'S6', file: 'sessionSix', maxPeak: 6 },
    { name: 'S7', file: 'sessionSeven', maxPeak: 6 },
  ];

  const countsBySession = sessionSpecs.map((spec) => {
    const src = readSessionSource(spec.file);
    // Count standard authored skill checks (hotspots, conversation options, influence, chase, infiltration, puzzle bypass)
    const counts = Object.fromEntries(STANDARD_SKILLS.map((s) => [s, 0]));
    for (const m of src.matchAll(/(?:skill|bypassSkill):\s*'([a-z]+)'/g)) {
      if (m[1] in counts) counts[m[1]] += 1;
    }
    const maxEntry = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    assert.ok(
      maxEntry[1] <= spec.maxPeak,
      `${spec.name} skill peak ${maxEntry[0]}=${maxEntry[1]} exceeds ceiling ${spec.maxPeak}`,
    );
    return { name: spec.name, counts };
  });

  for (let i = 0; i < countsBySession.length - 1; i++) {
    const a = countsBySession[i];
    const b = countsBySession[i + 1];
    const missing = STANDARD_SKILLS.filter((skill) => a.counts[skill] + b.counts[skill] === 0);
    assert.deepEqual(
      missing,
      [],
      `Every standard skill must appear at least once in consecutive pair (${a.name} + ${b.name}), missing: ${missing.join(', ')}`,
    );
  }
});

test('Act II Sessions 5, 6 & 7 are wired into roadmap, initialState, and SessionRunner', () => {
  const roadmap = readFileSync(new URL('../src/data/campaigns/starstone/roadmap.ts', import.meta.url), 'utf8');
  const initialState = readFileSync(new URL('../src/data/campaigns/starstone/initialState.ts', import.meta.url), 'utf8');
  const runner = readFileSync(new URL('../src/components/SessionRunner.tsx', import.meta.url), 'utf8');

  assert.ok(roadmap.includes("linkedSessionId: 'session-05-shadows-over-diobel'"));
  assert.ok(roadmap.includes("linkedSessionId: 'session-06-cartographers-reef'"));
  assert.ok(roadmap.includes("linkedSessionId: 'session-07-sunken-beacon'"));
  assert.ok(
    initialState.includes('INITIAL_SESSION_FIVE') &&
      initialState.includes('INITIAL_SESSION_SIX') &&
      initialState.includes('INITIAL_SESSION_SEVEN'),
  );
  assert.ok(
    runner.includes('xp-s5-chronicle-closed') &&
      runner.includes('xp-s6-chronicle-closed') &&
      runner.includes('xp-s7-chronicle-closed'),
  );
});


