import assert from 'node:assert/strict';
import type { Combatant, GridTile, ImportedFeat } from '../src/types/pf2e';
import { getEffectiveAC } from '../src/lib/rules/combat/armorClass';
import { resolveRolledEffectSave } from '../src/lib/rules/combat/statistics';
import { resolveCombatDamageMitigation } from '../src/lib/rules/integration/combatDamageMitigation';
import {
  GUARDIAN_FEAT_IDS,
  chooseCoveringStanceAlly,
} from '../src/lib/rules/integration/guardianFollowups';
import {
  MAGUS_FEAT_IDS,
  resolveSpellParry,
} from '../src/lib/rules/integration/magusFollowups';
import {
  THAUMATURGE_FEAT_IDS,
  grantEsotericWarden,
  recordBreachedDefense,
} from '../src/lib/rules/integration/thaumaturgeFollowups';

const mkFeat = (name: string, id: string, level: number): ImportedFeat => ({
  id,
  name,
  category: 'Class',
  level,
  publishedFeatSourceId: id,
  summary: '',
  ruleStatus: 'resolved',
});

const tileMap = new Map<string, GridTile>();
for (let x = 0; x < 6; x++) {
  for (let y = 0; y < 6; y++) tileMap.set(`${x},${y}`, { x, y, terrain: 'open', elevationFt: 0 });
}

const base = (o: Partial<Combatant>): Combatant =>
  ({
    id: 'pc',
    name: 'Hero',
    side: 'pc',
    className: 'Fighter',
    level: 4,
    x: 1,
    y: 1,
    zFt: 0,
    maxHp: 40,
    currentHp: 40,
    tempHp: 0,
    ac: 20,
    speedFt: 25,
    saves: { fortitude: 8, reflex: 8, will: 8 },
    perception: 8,
    freeHands: 1,
    actionsRemaining: 3,
    reactionAvailable: true,
    conditions: [],
    weapons: [],
    feats: [],
    traits: [],
    ...o,
  }) as Combatant;

const foe = base({ id: 'e1', name: 'Foe', side: 'enemy', className: '', x: 4, y: 1, resistances: [{ type: 'slashing', value: 5 }] });

// 1. Guardian Covering Stance grants lesser cover (+1 AC) to adjacent chosen ally through getEffectiveAC.
const guardian = base({ id: 'g1', className: 'Guardian', x: 1, y: 1, feats: [mkFeat('Covering Stance', GUARDIAN_FEAT_IDS.coveringStance, 2)] });
const ally = base({ id: 'a1', className: 'Wizard', x: 2, y: 1, ac: 18 });
const covBase = getEffectiveAC(ally, foe, [guardian, ally, foe], tileMap).ac;
const covering = { ...guardian, stanceState: { active: { id: GUARDIAN_FEAT_IDS.coveringStance, effectIds: [GUARDIAN_FEAT_IDS.coveringStance] } } };
const covState = chooseCoveringStanceAlly([covering, ally, foe], 'g1', 'a1')!;
const covAfter = getEffectiveAC(covState[1], foe, covState, tileMap).ac;
assert.equal(covAfter, covBase + 1);

// 2. Magus Spell Parry grants +1 circumstance AC through getEffectiveAC and +1 vs magical saves through resolveRolledEffectSave.
const magus = base({ id: 'm1', className: 'Magus', ac: 19, feats: [mkFeat('Spell Parry', MAGUS_FEAT_IDS.spellParry, 2)] });
const magBaseAc = getEffectiveAC(magus, foe, [magus, foe], tileMap).ac;
const magBaseSave = resolveRolledEffectSave(magus, 'reflex', 10, 20, ['fire'], [], [], { magical: true }).total;
const magParried = resolveSpellParry([magus, foe], 'm1')!;
assert.equal(getEffectiveAC(magParried[0], foe, magParried, tileMap).ac, magBaseAc + 1);
assert.equal(resolveRolledEffectSave(magParried[0], 'reflex', 10, 20, ['fire'], [], [], { magical: true }).total, magBaseSave + 1);
assert.equal(resolveRolledEffectSave(magParried[0], 'reflex', 10, 20, ['fire']).total, magBaseSave);

// 3. Thaumaturge Esoteric Warden grants +2 status AC & save vs exploited foe through getEffectiveAC & resolveRolledEffectSave.
const thaum = base({ id: 't1', className: 'Thaumaturge', ac: 19, feats: [mkFeat('Esoteric Warden', THAUMATURGE_FEAT_IDS.esotericWarden, 2), mkFeat('Breached Defenses', THAUMATURGE_FEAT_IDS.breachedDefenses, 4)] });
const tBaseAc = getEffectiveAC(thaum, foe, [thaum, foe], tileMap).ac;
const tBaseSave = resolveRolledEffectSave(thaum, 'will', 10, 20, [], [], [], { originId: 'e1' }).total;
const warded = grantEsotericWarden(thaum, foe, 'criticalSuccess');
assert.equal(getEffectiveAC(warded, foe, [warded, foe], tileMap).ac, tBaseAc + 2);
assert.equal(resolveRolledEffectSave(warded, 'will', 10, 20, [], [], [], { originId: 'e1' }).total, tBaseSave + 2);
// Non-matching attacker does NOT get the Esoteric Warden bonus.
assert.equal(getEffectiveAC(warded, { ...foe, id: 'e2' }, [warded, { ...foe, id: 'e2' }], tileMap).ac, tBaseAc);

// 4. Thaumaturge Breached Defenses bypasses recorded resistance through resolveCombatDamageMitigation.
const baseMit = resolveCombatDamageMitigation(
  [thaum, foe],
  foe,
  { targetId: 'e1', rawDamage: 10, damageType: 'slashing', isCrit: false, extra: { attackerId: 't1', strike: true, physicalAttack: true } },
);
assert.equal(baseMit.total, 5);
const breachedThaum = recordBreachedDefense(thaum, 'e1', 'slashing');
const breachedMit = resolveCombatDamageMitigation(
  [breachedThaum, foe],
  foe,
  { targetId: 'e1', rawDamage: 10, damageType: 'slashing', isCrit: false, extra: { attackerId: 't1', strike: true, physicalAttack: true } },
);
assert.equal(breachedMit.total, 10);

console.log('Priority class engine hooks passed (Covering Stance AC, Spell Parry AC+save, Esoteric Warden AC+save, Breached Defenses mitigation).');
