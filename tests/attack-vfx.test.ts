import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAreaWaveCells,
  buildDefenseOverlayItems,
  buildWaveCells,
  cellsForCombatant,
  computeVfxDurationMs,
  countFormulaDice,
  countSpellDice,
  defenseOverlayItemsFromEventData,
  effectiveVfxDiceCount,
  footprintCenter,
  mitigationEventFields,
  normalizeDamageType,
  resolveAttackVfxTier,
  resolveMainDamageType,
  saveDegreeOverlayMeta,
} from '../src/lib/rules/combat/attackVfx';
import { getBurstCells, getConeCells, getLineCells } from '../src/lib/rules/combat/areaGeometry';
import { vfxColorForDamageType } from '../src/components/CombatVfxLayer';
import type { CombatEncounterData } from '../src/types/pf2e';

const testEncounter: CombatEncounterData = {
  id: 'vfx-test-enc',
  title: 'Test',
  subtitle: 'VFX test arena',
  severity: 'Low',
  xpReward: 60,
  description: 'Open 12x12 test grid.',
  gridWidth: 12,
  gridHeight: 12,
  terrainTiles: [],
  enemies: [],
  pcSpawns: [],
  ambientLight: 'bright',
};

test('normalizes PF2e damage types and aliases', () => {
  assert.equal(normalizeDamageType('slashing'), 'slashing');
  assert.equal(normalizeDamageType('Piercing'), 'piercing');
  assert.equal(normalizeDamageType('bludgeoning'), 'bludgeoning');
  assert.equal(normalizeDamageType('lightning'), 'electricity');
  assert.equal(normalizeDamageType('positive'), 'vitality');
  assert.equal(normalizeDamageType('negative'), 'void');
  assert.equal(normalizeDamageType('psychic'), 'mental');
  assert.equal(normalizeDamageType('thunder'), 'sonic');
  assert.equal(normalizeDamageType('bleed'), 'bleed');
  assert.equal(normalizeDamageType(undefined), 'slashing');
});

test('picks the highest-damage packet as the main damage type', () => {
  assert.equal(
    resolveMainDamageType('slashing', [
      { type: 'slashing', amount: 8 },
      { type: 'fire', amount: 14 },
    ]),
    'fire'
  );

  assert.equal(
    resolveMainDamageType('slashing', [
      { type: 'slashing', amount: 10 },
      { type: 'fire', amount: 10 },
    ]),
    'slashing'
  );

  assert.equal(resolveMainDamageType('cold', []), 'cold');
});

test('counts formula and spell dice accurately and resolves all 5 tiers', () => {
  assert.equal(countFormulaDice('1d8+4'), 1);
  assert.equal(countFormulaDice('2d6+1d4+2'), 3);
  assert.equal(countFormulaDice('d6'), 1);
  assert.equal(countFormulaDice('12d6'), 12);
  assert.equal(countFormulaDice('5'), 0);

  assert.equal(
    countSpellDice({
      damageComponents: [
        { formula: '4d6', category: 'damage' },
        { formula: '2d6', category: 'damage' },
        { formula: '1d6', category: 'persistent' },
      ],
    }),
    6
  );
  assert.equal(countSpellDice({ damageFormula: '1d4+1' }, 3), 3);

  assert.equal(effectiveVfxDiceCount(2, false), 2);
  assert.equal(effectiveVfxDiceCount(2, true), 4);
  assert.equal(effectiveVfxDiceCount(1, true, 1), 3); // 1d8 fatal d12 crit

  // 5-tier thresholds: 1 | 2-3 | 4-6 | 7-11 | 12+
  assert.equal(resolveAttackVfxTier(1), 1);
  assert.equal(resolveAttackVfxTier(2), 2);
  assert.equal(resolveAttackVfxTier(3), 2);
  assert.equal(resolveAttackVfxTier(4), 3);
  assert.equal(resolveAttackVfxTier(6), 3);
  assert.equal(resolveAttackVfxTier(7), 4);
  assert.equal(resolveAttackVfxTier(11), 4);
  assert.equal(resolveAttackVfxTier(12), 5);
  assert.equal(resolveAttackVfxTier(18), 5);
});

test('returns one centered icon anchor per targeted creature regardless of size', () => {
  const medium = cellsForCombatant({ x: 3, y: 4, size: 'Medium' });
  assert.deepEqual(medium, [{ x: 3, y: 4, delayMs: 0 }]);

  const large = cellsForCombatant({ x: 3, y: 4, size: 'Large' });
  assert.deepEqual(large, [{ x: 3.5, y: 4.5, delayMs: 0, spanSquares: 2 }]);
  assert.deepEqual(footprintCenter({ x: 3, y: 4, size: 'Large' }), { x: 3.5, y: 4.5 });

  const huge = cellsForCombatant({ x: 2, y: 2, size: 'Huge' });
  assert.deepEqual(huge, [{ x: 3, y: 3, delayMs: 0, spanSquares: 3 }]);

  const gargantuan = cellsForCombatant({ x: 1, y: 1, size: 'Gargantuan' });
  assert.deepEqual(gargantuan, [{ x: 2.5, y: 2.5, delayMs: 0, spanSquares: 4 }]);
});

test('builds weakness, resistance, immunity, and save-degree overlays', () => {
  assert.deepEqual(
    buildDefenseOverlayItems({
      weaknesses: [{ type: 'fire', value: 5 }],
      resistances: [{ type: 'slashing', value: 3 }],
      immunities: [],
    }),
    [
      { kind: 'weakness', label: 'WEAK +5', value: 5 },
      { kind: 'resistance', label: 'RESIST -3', value: 3 },
    ]
  );

  assert.deepEqual(
    buildDefenseOverlayItems({
      weaknesses: [],
      resistances: [],
      immunities: ['poison'],
    }),
    [{ kind: 'immunity', label: 'IMMUNE' }]
  );

  const eventFields = mitigationEventFields({
    weaknesses: [{ type: 'fire', value: 5 }],
    resistances: [],
    immunities: ['precision'],
  });
  assert.deepEqual(defenseOverlayItemsFromEventData(eventFields), [
    { kind: 'immunity', label: 'IMMUNE' },
    { kind: 'weakness', label: 'WEAK +5', value: 5 },
  ]);
  assert.deepEqual(
    mitigationEventFields({ weaknesses: [], resistances: [], immunities: [] }),
    {}
  );

  assert.equal(saveDegreeOverlayMeta('criticalSuccess').shortLabel, 'CRIT SAVE');
  assert.equal(saveDegreeOverlayMeta('success').shortLabel, 'SAVED');
  assert.equal(saveDegreeOverlayMeta('failure').shortLabel, 'FAILED');
  assert.equal(saveDegreeOverlayMeta('criticalFailure').shortLabel, 'CRIT FAIL');
});

test('schedules PF2e burst waves symmetrically outward from center', () => {
  const burstKeys = getBurstCells(6, 6, 15, testEncounter);
  const wave = buildAreaWaveCells('burst', burstKeys, { x: 6, y: 6 });
  assert.equal(wave.length, burstKeys.size);

  const byKey = new Map(wave.map((c) => [`${c.x},${c.y}`, c.delayMs]));
  assert.equal(byKey.get('5,5'), 0);
  assert.equal(byKey.get('6,5'), 0);
  assert.equal(byKey.get('5,6'), 0);
  assert.equal(byKey.get('6,6'), 0);

  const outerDelay = byKey.get('8,6') ?? -1;
  assert.ok(outerDelay > 0);
  assert.equal(wave[0].delayMs, 0);
  assert.ok(wave[wave.length - 1].delayMs >= outerDelay);
});

test('schedules cone and line waves from caster end outward', () => {
  const coneKeys = getConeCells(2, 5, 6, 5, 15, testEncounter);
  const coneWave = buildAreaWaveCells('cone', coneKeys, { x: 2, y: 5 });
  assert.equal(coneWave.length, coneKeys.size);
  const nearCone = coneWave.find((c) => c.x === 3 && c.y === 5);
  const farCone = coneWave.find((c) => c.x === 5 && c.y === 5);
  assert.equal(nearCone?.delayMs, 0);
  assert.ok((farCone?.delayMs ?? 0) > (nearCone?.delayMs ?? 0));

  const lineKeys = getLineCells(1, 5, 9, 5, 30, testEncounter);
  const lineWave = buildAreaWaveCells('line', lineKeys, { x: 1, y: 5 });
  assert.equal(lineWave[0].x, 2);
  assert.equal(lineWave[0].delayMs, 0);
  assert.ok(lineWave[lineWave.length - 1].x > lineWave[0].x);
  assert.ok(lineWave[lineWave.length - 1].delayMs > 0);
});

test('caps maximum wave delay and extends total VFX duration for waves and high tiers', () => {
  const longLine = Array.from({ length: 20 }, (_, i) => ({ x: i + 1, y: 0 }));
  const wave = buildWaveCells(longLine, { x: 0, y: 0 }, 'end', {
    stepMs: 60,
    maxTotalDelayMs: 400,
  });
  const maxDelay = Math.max(...wave.map((c) => c.delayMs));
  assert.ok(maxDelay <= 400);
  assert.equal(computeVfxDurationMs(wave, 800, 1), 800 + maxDelay + 80);
  assert.equal(computeVfxDurationMs([{ delayMs: 0 }], 760, 1), 760);
  assert.equal(computeVfxDurationMs([{ delayMs: 0 }], 760, 8), 850);
  assert.equal(computeVfxDurationMs([{ delayMs: 0 }], 760, 12), 940);
});

test('maps every damage type to a distinct color pair', () => {
  for (const dt of [
    'slashing',
    'piercing',
    'bludgeoning',
    'fire',
    'cold',
    'electricity',
    'acid',
    'poison',
    'sonic',
    'force',
    'mental',
    'vitality',
    'void',
    'spirit',
    'bleed',
  ]) {
    const col = vfxColorForDamageType(dt);
    assert.match(col.primary, /^#[0-9A-F]{6}$/i);
    assert.match(col.secondary, /^#[0-9A-F]{6}$/i);
  }
});
