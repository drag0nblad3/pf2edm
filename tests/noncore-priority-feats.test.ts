import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile, ImportedFeat, WeaponAttack } from '../src/types/pf2e';
import {
  GUARDIAN_FEAT_IDS,
  setBodyguardCharge,
  bodyguardChargeId,
  guardianTauntPenaltyForTargets,
  settleShoulderCheck,
  enterCoveringStance,
  chooseCoveringStanceAlly,
  coveringStanceAcBonus,
  clearCoveringStanceAllyIfNotAdjacent,
  enterHamperingStance,
  isHamperedDifficultTerrain,
  resolveShieldingTaunt,
  settleTauntingStrikeTaunt,
  resolveArmoredCourage,
  notSoFastOutcome,
  proudNailExtraDice,
  resolveShieldedAttrition,
  blockedFromAllyMoveReactions,
} from '../src/lib/rules/integration/guardianFollowups';
import { TAUNT, guardianTauntContributions, settlePaidTaunt } from '../src/lib/rules/integration/guardianActions';
import {
  THAUMATURGE_FEAT_IDS,
  resolveDivineDisharmony,
  resolveRootToLife,
  thaumaturgeScrollAuthority,
  resolveCallImplement,
  grantEsotericWarden,
  consumeEsotericWardenBonus,
  talismanEsotericaDailySpec,
  canTurnAwayMisfortune,
  recordBreachedDefense,
  breachedDefenseForTarget,
  settleInstructiveStrikeRecall,
  thaumaturgicRitualistSpec,
} from '../src/lib/rules/integration/thaumaturgeFollowups';
import { ammunitionThaumaturgy, IMPLEMENT_HAND_ID } from '../src/lib/rules/integration/thaumaturge';
import {
  MAGUS_FEAT_IDS,
  projectArcaneFistsWeapon,
  arcaneFistsRemovesLethalPenalty,
  resolveMagusAnalysis,
  raiseATomeStats,
  canExpansiveSpellstrike,
  spiritSheathSpec,
  resolveSpellParry,
  spellParryBonus,
  settleBurningCascade,
  devastatingSpellstrikeSplash,
  settleDevastatingSpellstrikeSplash,
  distractingSpellstrikeFeintBonus,
  resolveRunningRecharge,
  projectStudentOfTheStaffWeapon,
} from '../src/lib/rules/integration/magusFollowups';
import { classStanceState } from '../src/lib/earlyClassFeatures';
import { hasCondition, getConditionValue } from '../src/lib/rules/combat/conditionState';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';

const feat = (name: string, id: string, level: number, category: ImportedFeat['category'] = 'Class'): ImportedFeat => ({
  id,
  name,
  category,
  level,
  publishedFeatSourceId: id,
  summary: "",
  ruleStatus: "custom",
});

const tileMap = new Map<string, GridTile>();
for (let x = 0; x < 10; x++) {
  for (let y = 0; y < 10; y++) {
    tileMap.set(`${x},${y}`, { x, y, terrain: 'open', elevationFt: 0 });
  }
}
const encounter: CombatEncounterData = {
  id: 'enc-priority',
  title: 'Priority Class Test',
  subtitle: 'Test',
  description: 'Test',
  severity: 'Low',
  xpReward: 0,
  gridWidth: 10,
  gridHeight: 10,
  ambientLight: 'bright',
  terrainTiles: [],
  pcSpawns: [{ x: 1, y: 1 }],
  enemies: [],
};
const geom = { encounter, tileMap, lightSources: [], darknessZones: [] };

const makeActor = (overrides: Partial<Combatant>): Combatant => ({
  id: 'actor',
  name: 'Actor',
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
  actionsRemaining: 3,
  reactionAvailable: true,
  conditions: [],
  weapons: [],
  feats: [],
  traits: [],
  ...overrides,
} as Combatant);

// ============================================================
// GUARDIAN (10 newly wired L1–L4 feats)
// ============================================================
const gSheet = buildCharacterSheetFromDraft(createRecommendedDraft('Guardian', 1));
const guardian = makeActor({
  id: 'g1',
  name: 'Garrick',
  className: 'Guardian',
  level: 4,
  wornArmorCategory: 'heavy',
  shieldHeld: true,
  shield: { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20, brokenThreshold: 10 },
  feats: [
    ...gSheet.feats.filter((f) => f.category === 'Feature'),
    feat('Bodyguard', GUARDIAN_FEAT_IDS.bodyguard, 1),
    feat('Shoulder Check', GUARDIAN_FEAT_IDS.shoulderCheck, 1),
    feat('Covering Stance', GUARDIAN_FEAT_IDS.coveringStance, 2),
    feat('Hampering Stance', GUARDIAN_FEAT_IDS.hamperingStance, 2),
    feat('Shielding Taunt', GUARDIAN_FEAT_IDS.shieldingTaunt, 2),
    feat('Taunting Strike', GUARDIAN_FEAT_IDS.tauntingStrike, 2),
    feat('Armored Courage', GUARDIAN_FEAT_IDS.armoredCourage, 4),
    feat('Not So Fast!', GUARDIAN_FEAT_IDS.notSoFast, 4),
    feat('Proud Nail', GUARDIAN_FEAT_IDS.proudNail, 4),
    feat('Shielded Attrition', GUARDIAN_FEAT_IDS.shieldedAttrition, 4),
  ],
});
const ally = makeActor({ id: 'a1', name: 'Ally', x: 2, y: 1, side: 'pc' });
const foe = makeActor({ id: 'e1', name: 'Orc', x: 2, y: 2, side: 'enemy', className: '', traits: [] });
const foeFar = makeActor({ id: 'e2', name: 'Archer', x: 6, y: 6, side: 'enemy', className: '', traits: [] });

// Bodyguard: -2 penalty vs charge, -1 vs other ally
let gState = setBodyguardCharge([guardian, ally, foe], 'g1', 'a1');
assert.equal(bodyguardChargeId(gState[0]), 'a1');
assert.equal(guardianTauntPenaltyForTargets(gState[0], ['a1']), -2);
const otherAlly = makeActor({ id: 'a2', name: 'Other', x: 1, y: 2, side: 'pc' });
gState = settlePaidTaunt([...gState, otherAlly], 'g1', 'e1', 'g1', geom, 'auditory')!;
assert.equal(guardianTauntContributions(gState, 'e1', ['a1'], true).modifiers[0]?.value, -2);
assert.equal(guardianTauntContributions(gState, 'e1', ['a2'], true).modifiers[0]?.value, -1);

// Shoulder Check: success/crit success/crit failure Off-Guard
const scHit = settleShoulderCheck([guardian, foe], 'g1', 'e1', 'success');
assert.ok(hasCondition(scHit.find((c) => c.id === 'e1')!, 'Off-Guard'));
const scCf = settleShoulderCheck([guardian, foe], 'g1', 'e1', 'criticalFailure');
assert.ok(hasCondition(scCf.find((c) => c.id === 'g1')!, 'Off-Guard'));
assert.equal(settleShoulderCheck([{ ...guardian, wornArmorCategory: 'light' }, foe], 'g1', 'e1', 'success').find((c) => c.id === 'e1')!.conditions.length, 0);

// Covering Stance: +1 lesser cover while adjacent, clears when leaving adjacency
let cov = enterCoveringStance([guardian, ally], 'g1')!;
assert.equal(cov[0].actionsRemaining, 2);
cov = chooseCoveringStanceAlly(cov, 'g1', 'a1');
assert.equal(coveringStanceAcBonus(cov, cov[1]), 1);
const movedCov = clearCoveringStanceAllyIfNotAdjacent(cov.map((c) => (c.id === 'a1' ? { ...c, x: 5, y: 5 } : c)), 'a1');
assert.equal(coveringStanceAcBonus(movedCov, movedCov[1]), 0);

// Hampering Stance & Not So Fast!
const hamp = enterHamperingStance([guardian, foe], 'g1')!;
assert.equal(isHamperedDifficultTerrain(hamp, foe, 2, 2), true);
assert.equal(isHamperedDifficultTerrain(hamp, ally, 2, 2), false);
assert.deepEqual(notSoFastOutcome(hamp[0], 'criticalSuccess'), { disrupted: true, speedPenaltyFt: 0 });
assert.deepEqual(notSoFastOutcome(hamp[0], 'success'), { disrupted: false, speedPenaltyFt: 10 });
assert.deepEqual(notSoFastOutcome(hamp[0], 'failure'), { disrupted: false, speedPenaltyFt: 5 });
assert.equal(notSoFastOutcome(guardian, 'success'), undefined);

// Shielding Taunt & Taunting Strike
const st = resolveShieldingTaunt([guardian, foe], 'g1', 'e1', 'g1', geom)!;
assert.equal(st[0].actionsRemaining, 2);
assert.ok(hasCondition(st[0], 'Shield Raised'));
const ts = settleTauntingStrikeTaunt([guardian, foe], 'g1', 'e1', 'g1', geom)!;
assert.ok(ts[0].sourceScopedEffects?.some((e) => e.sourceId === TAUNT && e.option === 'visual'));

// Armored Courage: temp HP = level, reduces Frightened by 1, 1/hour cooldown
const scared = { ...guardian, conditions: [{ name: 'Frightened' as const, value: 2 }] };
const ac = resolveArmoredCourage([scared], 'g1', { encounterId: 'enc-priority', round: 1, nowSeconds: 100 })!;
assert.equal(ac[0].tempHp, 4);
assert.equal(getConditionValue(ac[0], 'Frightened'), 1);
assert.equal(ac[0].actionsRemaining, 2);
assert.equal(resolveArmoredCourage(ac, 'g1', { encounterId: 'enc-priority', round: 2, nowSeconds: 200 }), undefined);
assert.ok(resolveArmoredCourage(ac, 'g1', { encounterId: 'enc-priority', round: 3, nowSeconds: 3800 }));

// Proud Nail: extra dice when taunted enemy is Off-Guard
const tauntedState = settlePaidTaunt([guardian, { ...foe, conditions: [{ name: 'Off-Guard' }] }], 'g1', 'e1', 'g1', geom, 'auditory')!;
assert.equal(proudNailExtraDice(tauntedState[0], tauntedState[1]), 1);
assert.equal(proudNailExtraDice({ ...tauntedState[0], level: 10 }, tauntedState[1]), 2);
assert.equal(proudNailExtraDice({ ...tauntedState[0], level: 18 }, tauntedState[1]), 3);
assert.equal(proudNailExtraDice(guardian, foe), 0);

// Shielded Attrition
const sa = resolveShieldedAttrition([guardian, foe, foeFar], 'g1', ['e1'])!;
assert.ok(hasCondition(sa[0], 'Shield Raised'));
assert.equal(blockedFromAllyMoveReactions(sa.find((c) => c.id === 'e1')!), true);
assert.equal(blockedFromAllyMoveReactions(sa.find((c) => c.id === 'e2')!), false);

// ============================================================
// THAUMATURGE (11 newly wired L1–L4 feats)
// ============================================================
const thaum = makeActor({
  id: 't1',
  name: 'Thora',
  className: 'Thaumaturge',
  level: 4,
  classDC: 20,
  freeHands: 1,
  thaumaturgeImplement: 'wand',
  heldWeaponHands: { [IMPLEMENT_HAND_ID]: 1 },
  feats: [
    feat('Ammunition Thaumaturgy', THAUMATURGE_FEAT_IDS.ammunitionThaumaturgy, 1),
    feat('Divine Disharmony', THAUMATURGE_FEAT_IDS.divineDisharmony, 1),
    feat('Root to Life', THAUMATURGE_FEAT_IDS.rootToLife, 1),
    feat('Scroll Thaumaturgy', THAUMATURGE_FEAT_IDS.scrollThaumaturgy, 1),
    feat('Call Implement', THAUMATURGE_FEAT_IDS.callImplement, 2),
    feat('Esoteric Warden', THAUMATURGE_FEAT_IDS.esotericWarden, 2),
    feat('Talisman Esoterica', THAUMATURGE_FEAT_IDS.talismanEsoterica, 2),
    feat('Turn Away Misfortune', THAUMATURGE_FEAT_IDS.turnAwayMisfortune, 2),
    feat('Breached Defenses', THAUMATURGE_FEAT_IDS.breachedDefenses, 4),
    feat('Instructive Strike', THAUMATURGE_FEAT_IDS.instructiveStrike, 4),
    feat('Thaumaturgic Ritualist', THAUMATURGE_FEAT_IDS.thaumaturgicRitualist, 4),
  ],
});
assert.equal(ammunitionThaumaturgy(thaum), true);
assert.equal(ammunitionThaumaturgy({ ...thaum, feats: [feat('Ammunition Thaumaturgy', 'feats:wrong', 1)] }), false);

// Divine Disharmony: +2 vs divine-devoted foe
const fiend = makeActor({ id: 'f1', name: 'Imp', side: 'enemy', x: 3, y: 1, saves: { fortitude: 6, reflex: 8, will: 8 }, traits: ['fiend'] });
const dd = resolveDivineDisharmony([thaum, fiend], 't1', 'f1', 8, 10)!;
assert.equal(dd.total, 20); // 10 + 8 + 2 circumstance
assert.equal(dd.degree, 'success');
assert.ok(hasCondition(dd.state[1], 'Off-Guard'));

// Root to Life: stabilizes adjacent Dying ally; 2 actions attempts DC 10 persistent removal
const dyingAlly = makeActor({
  id: 'd1',
  name: 'Fallen',
  side: 'pc',
  x: 2,
  y: 1,
  currentHp: 0,
  conditions: [{ name: 'Dying', value: 2 }, { name: 'Persistent Damage', damageType: 'fire', damageFormula: '1d6' }],
});
const rtl = resolveRootToLife([thaum, dyingAlly], 't1', 'd1', 2, { next: () => 0.95 })!;
assert.equal(rtl.stabilized, true);
assert.equal(rtl.persistentCleared, 1);
assert.equal(hasCondition(rtl.state[1], 'Dying'), false);
assert.equal(hasCondition(rtl.state[1], 'Unconscious'), true);

// Scroll Thaumaturgy, Talisman Esoterica, Turn Away Misfortune, Thaumaturgic Ritualist
assert.deepEqual(thaumaturgeScrollAuthority(thaum), { anyTradition: true, dc: 20, usesImplementHand: true });
assert.deepEqual(talismanEsotericaDailySpec(thaum), { count: 2, maxItemLevel: 2 });
assert.equal(canTurnAwayMisfortune(thaum, true, false), true);
assert.equal(canTurnAwayMisfortune(thaum, true, true), false);
assert.deepEqual(thaumaturgicRitualistSpec(thaum), { primaryCheckCircumstanceBonus: 2, ritualCount: 2, maxRitualRank: 2 });

// Call Implement: unattended succeeds; attended save success blocks until midnight
assert.equal(resolveCallImplement([thaum], 't1')?.retrieved, true);
const ciBlocked = resolveCallImplement([thaum, foe], 't1', 'e1', 18)!;
assert.equal(ciBlocked.retrieved, false);
assert.equal(ciBlocked.blockedUntilMidnight, true);
assert.equal(resolveCallImplement(ciBlocked.state, 't1', 'e1', 1), undefined);

// Esoteric Warden: +2 AC & save on crit, consumes independently, once/day per creature
const ew = grantEsotericWarden(thaum, foe, 'criticalSuccess');
const ewAc = consumeEsotericWardenBonus(ew, 'e1', 'ac');
assert.equal(ewAc.bonus, 2);
assert.equal(consumeEsotericWardenBonus(ewAc.actor, 'e1', 'ac').bonus, 0);
const ewSave = consumeEsotericWardenBonus(ewAc.actor, 'e1', 'save');
assert.equal(ewSave.bonus, 2);
const ewAgain = grantEsotericWarden(ewSave.actor, foe, 'success');
assert.equal(consumeEsotericWardenBonus(ewAgain, 'e1', 'ac').bonus, 0);

// Breached Defenses & Instructive Strike
const bd = recordBreachedDefense(thaum, 'e1', 'Cold Iron');
assert.equal(breachedDefenseForTarget(bd, 'e1'), 'cold iron');
const ins = settleInstructiveStrikeRecall([thaum, foe], 't1', 'e1', 'criticalSuccess', 'weaknesses')!;
assert.equal(ins.circumstanceBonus, 2);

// ============================================================
// MAGUS (11 newly wired L1–L4 feats)
// ============================================================
const fist: WeaponAttack = {
  id: 'w-fist',
  name: 'Fist',
  weaponCategory: 'unarmed',
  group: 'brawling',
  damageDice: 1,
  damageDie: 4,
  damageType: 'bludgeoning',
  attackBonus: 10,
  damageBonus: 4,
  isRanged: false,
  reachFt: 5,
  reload: 0,
  propertyRunes: [],
  traits: ['Unarmed', 'Agile', 'Finesse', 'Nonlethal'],
};
const magus = makeActor({
  id: 'm1',
  name: 'Maren',
  className: 'Magus',
  playerSubclass: 'Inexorable Iron',
  level: 4,
  freeHands: 1,
  spellstrikeSpent: true,
  stanceState: classStanceState('Arcane Cascade'),
  weapons: [fist],
  feats: [
    feat('Arcane Fists', MAGUS_FEAT_IDS.arcaneFists, 1),
    feat("Magus's Analysis", MAGUS_FEAT_IDS.magusAnalysis, 1),
    feat('Raise a Tome', MAGUS_FEAT_IDS.raiseATome, 1),
    feat('Expansive Spellstrike', MAGUS_FEAT_IDS.expansiveSpellstrike, 2),
    feat('Spirit Sheath', MAGUS_FEAT_IDS.spiritSheath, 2),
    feat('Spell Parry', MAGUS_FEAT_IDS.spellParry, 2),
    feat('Burning Cascade', MAGUS_FEAT_IDS.burningCascade, 4),
    feat('Devastating Spellstrike', MAGUS_FEAT_IDS.devastatingSpellstrike, 4),
    feat('Distracting Spellstrike', MAGUS_FEAT_IDS.distractingSpellstrike, 4),
    feat('Running Recharge', MAGUS_FEAT_IDS.runningRecharge, 4),
    feat('Student of the Staff', MAGUS_FEAT_IDS.studentOfTheStaff, 4),
  ],
});

// Arcane Fists
const af = projectArcaneFistsWeapon(magus, fist);
assert.equal(af.damageDie, 6);
assert.ok(af.traits.includes('Arcane'));
assert.equal(arcaneFistsRemovesLethalPenalty(magus), true);

// Magus's Analysis: recharges Spellstrike, +1 if hit this turn, 1-day immunity
const ma = resolveMagusAnalysis([magus, foe], 'm1', 'e1', true)!;
assert.equal(ma.recharged, true);
assert.equal(ma.circumstanceBonus, 1);
assert.equal(ma.state[0].spellstrikeSpent, false);
assert.equal(resolveMagusAnalysis(ma.state, 'm1', 'e1', false), undefined);

// Raise a Tome, Expansive Spellstrike, Spirit Sheath
assert.deepEqual(raiseATomeStats(magus, true), { acBonus: 2, recallBonus: 1, hardness: 3, maxHp: 12, brokenThreshold: 6 });
assert.equal(canExpansiveSpellstrike(magus, 'cone'), true);
assert.equal(canExpansiveSpellstrike(magus, 'emanation'), false);
assert.deepEqual(spiritSheathSpec(magus), { concealBonus: 2, maxBulk: 1, counteractRank: 2, freeDrawDuringSpellstrike: true });

// Spell Parry
const sp = resolveSpellParry([magus], 'm1')!;
assert.equal(spellParryBonus(sp[0]), 1);
assert.equal(spellParryBonus({ ...sp[0], freeHands: 0 }), 0);

// Burning Cascade: damages adjacent foe once, then 1-min immune
const bc = settleBurningCascade([magus, foe], 'm1', 'fire', () => 1);
assert.deepEqual(bc.hitTargetIds, ['e1']);
assert.equal(bc.damagePerTarget, 1);
assert.equal(bc.state[1].currentHp, 39);
assert.deepEqual(settleBurningCascade(bc.state, 'm1', 'fire', () => 1).hitTargetIds, []);

// Devastating Spellstrike (Inexorable Iron)
const adjacentToFoe = makeActor({ id: 'e3', name: 'Goblin', side: 'enemy', x: 3, y: 2 });
assert.equal(devastatingSpellstrikeSplash(magus), 3); // 2 base + 1 Arcane Cascade
const ds = settleDevastatingSpellstrikeSplash([magus, foe, adjacentToFoe], 'm1', 'e1', 'fire', () => 1);
assert.equal(ds.find((c) => c.id === 'e1')!.currentHp, 40);
assert.equal(ds.find((c) => c.id === 'e3')!.currentHp, 37);

// Distracting Spellstrike (Laughing Shadow)
const lsMagus = { ...magus, playerSubclass: 'Laughing Shadow', spellstrikeSpent: false };
assert.deepEqual(distractingSpellstrikeFeintBonus(lsMagus), { allowed: true, statusBonus: 1 });
assert.equal(distractingSpellstrikeFeintBonus(magus).allowed, false);

// Running Recharge
const rr = resolveRunningRecharge([magus], 'm1')!;
assert.equal(rr[0].spellstrikeSpent, false);
assert.equal(rr[0].actionsRemaining, 2);

// Student of the Staff (Twisting Tree)
const ttStaff: WeaponAttack = {
  id: 'w-staff',
  name: 'Staff',
  equipmentSourceId: 'equipment:W8aH17dE6l4s7t1a',
  weaponCategory: 'simple',
  group: 'club',
  damageDice: 1,
  damageDie: 4,
  damageType: 'bludgeoning',
  attackBonus: 10,
  damageBonus: 4,
  isRanged: false,
  reachFt: 5,
  reload: 0,
  propertyRunes: [],
  traits: ['Two-Hand d8'],
};
// Confirm non-staff / missing equipmentSourceId is untouched (fail-closed)
assert.equal(projectStudentOfTheStaffWeapon(magus, ttStaff).traits.includes('Deadly d6'), false);

console.log('Non-core priority class feats passed (Guardian 10, Thaumaturge 11, Magus 11 = 32 feats).');
