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

import { getClassProgressionProfile } from '../src/lib/pf2eClassProgression';
import { secondImplementOptions } from '../src/lib/campaigns/secondImplementAdvancement';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import {
  IMPLEMENT_ADEPT_PARENT, adeptSources, amuletAdeptResistance, bellAdeptDurationRounds,
  chaliceAdeptAmounts, lanternAdeptActive, regaliaSkillBonus, ownsTomeAdept, weaponAdeptMissDamage,
} from '../src/lib/rules/integration/implementAdept';
import { IMPLEMENT_HAND_ID, thaumaturgeLanternLights } from '../src/lib/rules/integration/thaumaturge';
import {
  talismanEsotericaDailySpec, scrollEsotericaDailySpec, canUseOneMoreActivation,
  spendOneMoreActivation, thaumaturgeFamiliarAbilityCount, ownsKnowItAll,
} from '../src/lib/rules/integration/thaumaturgeFollowups';
import {
  HEAL_SOURCE, HARM_SOURCE, planVitalityRiders, applyVitalityRider,
  martyrHpTransfer, zealousRushStrideFt, divineRebuttalSaveBonus, canUseDivineRebuttal,
} from '../src/lib/rules/integration/vitalityRiders';
import {
  EMBLAZON_ARMAMENT, EMBLAZON_ENERGY, emblazonEnergyWeaponKey, emblazonEnergyShieldKey,
  emblazonedEnergyWeaponDamage, emblazonedEnergyShieldResistance,
} from '../src/lib/rules/integration/emblazonArmament';
import {
  ownsTracklessJourney, ownsSwiftTracker, ownsTerrainMaster, natureProwlerOffGuard,
  canUseSnapShot, cantYouSeePointOutDC, eerieEnvironsKeepsHidden, ownsEerieTraces,
} from '../src/lib/rules/integration/rangerTerrain';
import { hazardFinderSource, hazardFinderModifiers } from '../src/lib/rules/exploration/hazardDefenseFeats';
import { canUseAdditionalRecollection } from '../src/lib/rules/integration/monsterHunter';
import { saveImpulseDefinition } from '../src/lib/rules/integration/kineticistSaveImpulses';
import {
  KINETICIST_L8_FEAT_SPECS, consumePowerSpec, volcanicEscapeSpec, spikeSkinSpec,
  desertWindDamageBonus, steamKnightSpec, kindleInnerFlamesSpec, counterElementSpec,
  ashStriderDamage, flingingUpdraftDistanceFt, lightningRodSpec, moltenWireSpec,
  impenetrableFogRadiusFt, clearAsAirCondition, swimThroughEarthBurrowSpeed,
} from '../src/lib/rules/integration/classFeatsL4Kineticist';

// 5. Exact L1-8 class progression profiles for Thaumaturge, Kineticist, Cleric (Cloistered/Warpriest), and Ranger.
{
  const th = getClassProgressionProfile('Thaumaturge');
  assert.deepEqual(th.refBumpLevels, [3]);
  assert.deepEqual(th.willBumpLevels, [7, 13]);
  assert.deepEqual(th.perceptionBumpLevels, [9]);
  assert.deepEqual(th.weaponSpecLevels, [7, 15]);
  const kin = getClassProgressionProfile('Kineticist');
  assert.deepEqual(kin.willBumpLevels, [3]);
  assert.deepEqual(kin.fortBumpLevels, [7, 15]);
  assert.deepEqual(kin.classDcBumpLevels, [7, 15, 19]);
  assert.deepEqual(kin.weaponSpecLevels, [13]);
  const clCloist = getClassProgressionProfile('Cleric', 'Cloistered Cleric');
  assert.deepEqual(clCloist.spellBumpLevels, [7, 15, 19]);
  assert.deepEqual(clCloist.refBumpLevels, [11]);
  assert.deepEqual(clCloist.perceptionBumpLevels, [5]);
  const clWar = getClassProgressionProfile('Cleric', 'Warpriest');
  assert.deepEqual(clWar.spellBumpLevels, [11, 19]);
  assert.deepEqual(clWar.weaponBumpLevels, [7]);
  assert.equal(clWar.startProf.fort, 4);
}

// 6. Thaumaturge L5-8: all 9 Second Implement options, Implement Adept benefits, and L6-8 feats.
{
  const th4 = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Thaumaturge', 4), subclassName: 'Wand Implement (Fire)' });
  const opts = secondImplementOptions(th4);
  for (const label of ['Chalice', 'Amulet', 'Bell', 'Lantern', 'Mirror', 'Regalia', 'Tome']) {
    assert.ok(opts.includes(label), `Missing second implement option: ${label}`);
  }
  const mkAdept = (kind: keyof typeof adeptSources, label: string): Combatant => base({
    id: 'th8', className: 'Thaumaturge', level: 8, thaumaturgeImplement: kind, lanternLit: true,
    heldWeaponHands: kind === 'weapon' ? { w1: 1 } : { [IMPLEMENT_HAND_ID]: 1 },
    thaumaturgeImplementWeaponId: kind === 'weapon' ? 'w1' : undefined,
    weapons: kind === 'weapon' ? [{ id: 'w1', name: 'Shortsword', attackBonus: 16, damageDice: 2, damageDie: 6, damageBonus: 4, damageType: 'slashing', traits: ['agile'], isRanged: false, weaponCategory: 'martial', group: 'sword', propertyRunes: [], reachFt: 5, reload: 0 }] : [],
    feats: [
      { id: 'p', name: 'Implement Adept', category: 'Feature', level: 7, actions: 'passive', ruleStatus: 'resolved', publishedFeatSourceId: IMPLEMENT_ADEPT_PARENT, extra: label, summary: 'Implement Adept' },
      { id: 'c', name: `Adept Benefit (${label})`, category: 'Feature', level: 7, actions: 'passive', ruleStatus: 'resolved', publishedFeatSourceId: adeptSources[kind], summary: 'Adept Benefit' },
    ],
  });
  assert.equal(amuletAdeptResistance(mkAdept('amulet', 'Amulet')), 5);
  assert.equal(bellAdeptDurationRounds(mkAdept('bell', 'Bell')), 3);
  assert.deepEqual(chaliceAdeptAmounts(mkAdept('chalice', 'Chalice'), true), { sipTempHp: 16, drainHeal: 40 });
  const lanternActor = mkAdept('lantern', 'Lantern');
  assert.equal(lanternAdeptActive(lanternActor), true);
  assert.equal(thaumaturgeLanternLights([lanternActor])[0].brightRadiusFt, 30);
  assert.equal(regaliaSkillBonus(mkAdept('regalia', 'Regalia'), 6), 2);
  assert.equal(ownsTomeAdept(mkAdept('tome', 'Tome')), true);
  assert.equal(weaponAdeptMissDamage(mkAdept('weapon', 'Weapon')), 1);

  const thFeats = base({
    id: 'thf', className: 'Thaumaturge', level: 8,
    feats: [
      mkFeat('Talisman Esoterica', THAUMATURGE_FEAT_IDS.talismanEsoterica, 2),
      mkFeat('Elaborate Talisman Esoterica', THAUMATURGE_FEAT_IDS.elaborateTalismanEsoterica, 8),
      mkFeat('Scroll Thaumaturgy', THAUMATURGE_FEAT_IDS.scrollThaumaturgy, 1),
      mkFeat('Scroll Esoterica', THAUMATURGE_FEAT_IDS.scrollEsoterica, 6),
      mkFeat('One More Activation', THAUMATURGE_FEAT_IDS.oneMoreActivation, 6),
      mkFeat('Incredible Familiar', THAUMATURGE_FEAT_IDS.incredibleFamiliar, 8),
      mkFeat('Know-It-All', THAUMATURGE_FEAT_IDS.knowItAll, 8),
    ],
  });
  assert.deepEqual(talismanEsotericaDailySpec(thFeats), { count: 4, maxItemLevel: 4 });
  assert.deepEqual(scrollEsotericaDailySpec(thFeats), { ranks: [1, 2] });
  assert.equal(canUseOneMoreActivation(thFeats, 4), true);
  assert.equal(canUseOneMoreActivation(thFeats, 5), false);
  const spent = spendOneMoreActivation(thFeats, 4)!;
  assert.equal(canUseOneMoreActivation(spent, 4), false);
  assert.equal(thaumaturgeFamiliarAbilityCount(thFeats), 6);
  assert.equal(ownsKnowItAll(thFeats), true);
}

// 7. Cleric L6-8: Cremate Undead, Void Siphon, Emblazon Energy, Martyr, Zealous Rush, Divine Rebuttal.
{
  const cleric = base({
    id: 'cl8', className: 'Cleric', level: 8, currentHp: 80, maxHp: 80, speedFt: 25, reactionAvailable: true,
    shield: { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20, brokenThreshold: 10 },
    daily: { emblazonedItemId: emblazonEnergyWeaponKey({ id: 'w1' }, 'fire') },
    feats: [
      mkFeat('Emblazon Armament', EMBLAZON_ARMAMENT, 2),
      mkFeat('Emblazon Energy', EMBLAZON_ENERGY, 8),
      mkFeat('Cremate Undead', 'feats:nLTTph2tgwcQghVq', 8),
      mkFeat('Void Siphon', 'feats:SxxL4YROFOqvOo9n', 8),
      mkFeat('Martyr', 'feats:fFfRsvDavUsTBDF2', 8),
      mkFeat('Zealous Rush', 'feats:WRiJn6eLO76Gnuc3', 8),
      mkFeat('Divine Rebuttal', 'feats:iLFK11lcw5hViTBS', 6),
    ],
  });
  const undead = base({ id: 'u1', side: 'enemy', className: '', traits: ['undead'], x: 2, y: 1 });
  const living = base({ id: 'l1', side: 'enemy', className: '', traits: ['humanoid'], x: 2, y: 1 });
  const src = { id: 'test', kind: 'spell' as const, name: 'Test' };
  const cremateChanges = planVitalityRiders([cleric, undead], 'cl8', HEAL_SOURCE, 4, [{ id: 'd1', type: 'damage.after', transactionId: 't', actorId: 'cl8', actionId: HEAL_SOURCE, targetIds: ['u1'], data: { amount: 12 } }], undefined, 'c', src);
  assert.equal(cremateChanges.length, 1);
  const burnedState = applyVitalityRider([cleric, undead], cremateChanges[0]);
  assert.ok(burnedState[1].conditions.some((k) => k.name === 'Persistent Damage' && k.damageType === 'fire' && k.damageFormula === '4'));
  const voidChanges = planVitalityRiders([cleric, living], 'cl8', HARM_SOURCE, 4, [{ id: 's1', type: 'check.after', transactionId: 't', actorId: 'cl8', actionId: HARM_SOURCE, targetIds: ['l1'], data: { degree: 'criticalFailure' } }], undefined, 'v', src);
  assert.equal(voidChanges.length, 1);
  const drainedState = applyVitalityRider([cleric, living], voidChanges[0]);
  assert.ok(drainedState[1].conditions.some((k) => k.name === 'Drained' && k.value === 1));
  assert.deepEqual(emblazonedEnergyWeaponDamage(cleric, { id: 'w1' }), { formula: '1d4', damageType: 'fire' });
  const shieldCleric = { ...cleric, daily: { emblazonedItemId: emblazonEnergyShieldKey('Steel Shield', 'cold') } };
  assert.deepEqual(emblazonedEnergyShieldResistance(shieldCleric), { type: 'cold', value: 5 });
  assert.deepEqual(martyrHpTransfer(cleric, 4, 20), { selfLoss: 20, allyBonusHeal: 20 });
  assert.equal(zealousRushStrideFt(cleric, 1, 'divine', true), 10);
  assert.equal(zealousRushStrideFt(cleric, 2, 'divine', true), 25);
  assert.equal(canUseDivineRebuttal(cleric, undead), true);
  assert.equal(divineRebuttalSaveBonus('criticalSuccess'), 2);
}

// 8. Ranger L5-8: Trackless Journey, Swift Tracker, Terrain Master, Nature Prowler, Snap Shot, Can't You See?, Eerie Environs, Hazard Finder, Additional Recollection.
{
  const ranger = base({
    id: 'r8', className: 'Ranger', level: 8, huntedPreyId: 'e1', x: 1, y: 1,
    feats: [
      mkFeat('Swift Tracker', 'feats:c5ns35FLvvxjimuH', 6),
      mkFeat('Terrain Master', 'feats:VKNxblSUxYXQYlLr', 8),
      mkFeat('Nature Prowler', 'feats:p0ghAUQYzymGVpot', 6),
      mkFeat('Snap Shot', 'feats:0UdHPOv3DX8TY9yb', 6),
      mkFeat("Can't You See?", 'feats:9sl2t3jb5ZdQA3K4', 8),
      mkFeat('Eerie Environs', 'feats:po0WNUVwtaEBK8LH', 8),
      mkFeat('Eerie Traces', 'feats:BaKEnNbzbGlenmRv', 8),
      mkFeat('Hazard Finder', hazardFinderSource, 8),
      mkFeat('Additional Recollection', 'feats:nU0r77AZXMXIlti6', 6),
    ],
  });
  const adjFoe = { ...foe, x: 2, y: 1 };
  const bow = { id: 'bow', name: 'Shortbow', attackBonus: 16, damageDice: 2, damageDie: 6, damageBonus: 2, damageType: 'piercing', traits: [], isRanged: true, rangeFt: 60, weaponCategory: 'martial' as const, group: 'bow' as const, propertyRunes: [], reachFt: 5, reload: 0 };
  assert.equal(ownsTracklessJourney(ranger), true);
  assert.equal(ownsSwiftTracker(ranger), true);
  assert.equal(ownsTerrainMaster(ranger), true);
  assert.equal(natureProwlerOffGuard(ranger, adjFoe, true), true);
  assert.equal(canUseSnapShot(ranger, adjFoe, bow), true);
  assert.equal(cantYouSeePointOutDC(ranger), 14);
  assert.equal(eerieEnvironsKeepsHidden(ranger), true);
  assert.equal(ownsEerieTraces(ranger), true);
  assert.equal(hazardFinderModifiers(ranger)[0]?.value, 1);
  assert.equal(canUseAdditionalRecollection(ranger, 'e1', 'e2', 'success'), true);
}

// 9. Kineticist L6-8: Rising Hurricane + Elemental Overlap, and L6-8 impulse helpers.
{
  const kin8 = base({
    id: 'k8', className: 'Kineticist', level: 8, classDC: 26, speedFt: 30, kineticAuraActive: true,
    playerSubclass: 'Single Gate (Air)',
    feats: Object.values(KINETICIST_L8_FEAT_SPECS).map((s) => mkFeat(s.name, s.id, s.level)),
  });
  const hurricane = saveImpulseDefinition(kin8, { encounterId: 'enc', round: 1 }, { kind: 'rising-hurricane' });
  assert.ok(hurricane, 'Elemental Overlap should allow Single Gate (Air) Kineticist to use Rising Hurricane');
  assert.equal(hurricane!.damage[0].formula, '2d6');
  assert.deepEqual(consumePowerSpec(kin8, 'fire'), { resistance: 8, nextMetalBonus: 4 });
  assert.deepEqual(volcanicEscapeSpec(kin8), { formula: '1d6', damageType: 'fire', leapFt: 15 });
  assert.deepEqual(spikeSkinSpec(kin8), { resistance: 4, except: 'adamantine', retaliationPiercing: 2 });
  assert.equal(desertWindDamageBonus(kin8, true), 4);
  assert.deepEqual(steamKnightSpec(kin8), { speedStatusBonusFt: 10, formula: '2d6', damageType: 'fire', pushFt: 5 });
  assert.deepEqual(kindleInnerFlamesSpec(kin8), { statusBonus: 1, freeStepPerRound: true, postMoveFireDamage: 2 });
  assert.deepEqual(counterElementSpec(kin8), { counteractModifier: 16, counteractRank: 4 });
  assert.deepEqual(ashStriderDamage(kin8), { formula: '4d6', damageType: 'fire' });
  assert.equal(flingingUpdraftDistanceFt(kin8), 45);
  assert.deepEqual(lightningRodSpec(kin8, true), { extraFormula: '1d12', damageType: 'electricity', electricityPenalty: -2 });
  assert.deepEqual(moltenWireSpec(kin8), { initialFormula: '2d6', turnFireFormula: '2d4', escapeDc: 26, wireHp: 75 });
  assert.equal(impenetrableFogRadiusFt(kin8), 10);
  assert.equal(clearAsAirCondition(kin8, false), 'Invisible');
  assert.equal(clearAsAirCondition(kin8, true), 'Concealed');
  assert.equal(swimThroughEarthBurrowSpeed(kin8), 30);
}
console.log('Thaumaturge, Cleric, Ranger, and Kineticist L5-8 regressions passed.');
