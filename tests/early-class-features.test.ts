/** Monk, Magus, Summoner and Kineticist levels 1–5: builder grants, stances and
 * Arcane Cascade combat hooks, cross-checked against the pinned Foundry archive. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Combatant, WeaponAttack, CombatEncounterData } from '../src/types/pf2e';
import { initialCombatantSnapshot, previewBasicAction, dispatchCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import { classStanceRequest } from '../src/lib/rules/integration/classStanceActions';
import { buildCharacterSheetFromDraft, createRecommendedDraft, BUILDER_CLASSES } from '../src/lib/pf2eBuilderData';
import { classFeatSlots, subclassFeatGrants } from '../src/lib/classFeatSlots';
import { knownKineticElements } from '../src/lib/playerRules';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';
import {
  MONK_STANCES, MAGUS_HYBRID_STUDIES, KINETIC_GATES, MONK_FIRST_LEVEL_FEATS, classStanceState, stanceFortitudeBonus, stancePoisonResistance, activeClassStance, stanceStrikeProblem, stanceAcModifiers,
  stanceSpeedModifierFt, arcaneCascadeStrikeDamage, arcaneCascadeSpellResistance, inexorableIronTempHp, withSpellResistance,
  arcaneCascadeAmount, kineticGateElements,
} from '../src/lib/earlyClassFeatures';
import { validateStrike } from '../src/lib/rules/integration/strikeCheck';
import { planStrikeDamage } from '../src/lib/rules/integration/strikeDamage';
import { getEffectiveAC } from '../src/lib/combatEngine';
import { applyCombatDamage } from '../src/lib/rules/integration/combatDamage';
import { planCastResources } from '../src/lib/rules/integration/spellCastResources';
import { buildCastOptions } from '../src/lib/spellcasting';

// ---- Archive cross-checks (data/pf2e-source)
const records = (pack: string) => {
  const out = new Map<string, any>();
  for (const file of ['001', '002', '003', '004', '005', '006']) {
    let text: string;
    try { text = readFileSync(`data/pf2e-source/${pack}-${file}.jsonl`, 'utf8'); } catch { continue; }
    for (const line of text.split('\n')) if (line) { const r = JSON.parse(line); out.set(r.id, r); }
  }
  return out;
};
const feats = records('feats'), features = records('class-features'), spells = records('spells');
const byName = (m: Map<string, any>, name: string) => [...m.values()].find(r => r.name === name);
for (const [name, def] of Object.entries(MONK_STANCES)) {
  const rec = feats.get(def.sourceId);
  assert.equal(rec?.name, name, `${name} archive id`);
  assert.ok(rec.system.traits.value.includes('stance'));
  const text: string = rec.system.description.value;
  assert.match(text, new RegExp(`1d${def.attack.die}`), `${name} damage die`);
  assert.match(text.toLowerCase(), new RegExp(def.attack.damageType), `${name} damage type`);
  for (const trait of def.attack.traits) assert.match(text.toLowerCase(), new RegExp(trait.toLowerCase()), `${name} ${trait}`);
}
for (const name of MONK_FIRST_LEVEL_FEATS) {
  const rec = byName(feats, name);
  assert.equal(rec?.system.level.value, 1, name);
  assert.ok(rec.system.traits.value.includes('monk'), name);
}
for (const [name, study] of Object.entries(MAGUS_HYBRID_STUDIES)) {
  const rec = features.get(study.sourceId);
  assert.equal(rec?.name, name);
  assert.equal(rec.publication.title, 'Pathfinder Impossible Magic');
  assert.match(rec.system.description.value, new RegExp(`Item\\.${study.conflux}\\]`), `${name} conflux spell`);
  assert.ok(byName(spells, study.conflux)?.system.traits.value.includes('focus'), study.conflux);
}
assert.match(byName(features, 'Sparkling Targe').system.description.value, /Shield Block/);
assert.ok(byName(spells, 'Boost Eidolon').system.traits.value.includes('cantrip'));
assert.ok(byName(spells, 'Evolution Surge').system.traits.value.includes('focus'));
assert.match(byName(features, 'Link Spells').system.description.value, /Evolution Surge/);
assert.match(byName(features, 'Magus Spellcasting').system.description.value, /Intelligence modifier/);
assert.equal(arcaneCascadeAmount(1), 1); assert.equal(arcaneCascadeAmount(7), 2); assert.equal(arcaneCascadeAmount(15), 3);
assert.equal(KINETIC_GATES.length, 6 + 15);
for (const gate of KINETIC_GATES) assert.deepEqual(knownKineticElements([gate]).sort(), kineticGateElements(gate).map(e => e.toLowerCase()).sort(), gate);

// ---- Builder
const build = (cls: string, level: number, patch: Record<string, unknown> = {}) =>
  buildCharacterSheetFromDraft({ ...createRecommendedDraft(cls, level), ...patch });

const magus = build('Magus', 1);
const caster = magus.spellcasters[0];
assert.equal(caster.ability, 'int');
assert.equal(caster.spellDC, 10 + magus.attributes.int + 1 + 2);
assert.ok(magus.attributes.int >= 1, 'recommended magus boosts Intelligence');
assert.deepEqual(magus.focusSpells.map(s => s.name), ['Thunderous Strike']);
assert.equal(magus.focusPointsMax, 1);
assert.ok(magus.feats.some(f => f.name === 'Arcane Cascade' && f.combatActionKey === 'class_stance'));
const targe = build('Magus', 1, { subclassName: 'Sparkling Targe' });
assert.ok(targe.hasShieldBlock);
assert.deepEqual(targe.focusSpells.map(s => s.name), ['Shielding Strike']);

const monk = build('Monk', 1, { subclassName: 'Tiger Stance' });
assert.deepEqual(subclassFeatGrants('Monk', 'Tiger Stance'), ['Tiger Stance']);
assert.equal(classFeatSlots({ className: 'Monk', subclassName: 'Tiger Stance', ancestryName: 'Human', level: 1, selectedFeats: [] }).length, 0,
  'the stance is the monk\'s one 1st-level class feat');
const claw = monk.weapons.find(w => w.requiresStance === 'Tiger Stance')!;
const fist = monk.weapons.find(w => /unarmed|fist/i.test(w.name) && !w.requiresStance)!;
assert.equal(claw.damageDie, 8); assert.equal(claw.damageType, 'slashing'); assert.equal(claw.attackBonus, fist.attackBonus);
assert.deepEqual(claw.critPersistentDamage, { formula: '1d4', type: 'bleed' });
assert.ok(!claw.traits.includes('Nonlethal'), 'Powerful Fist: lethal without penalty');
assert.ok(monk.feats.some(f => f.name === 'Tiger Stance' && f.combatActionKey === 'class_stance'));
const mountainMonk = build('Monk', 5, { subclassName: 'Mountain Stance' });
const stone = mountainMonk.weapons.find(w => w.requiresStance === 'Mountain Stance')!;
assert.equal(stone.damageDice, 1, 'Level alone does not grant striking handwraps'); assert.equal(stone.attackAttribute, 'str');
assert.ok(mountainMonk.feats.some(f => f.name === 'Expert Strikes'));
assert.equal(build('Monk', 1, { subclassName: 'Monastic Weaponry' }).weapons.filter(w => w.requiresStance).length, 0);

const summoner = build('Summoner', 3);
assert.deepEqual(summoner.focusSpells.map(s => [s.name, s.isCantrip]), [['Evolution Surge', false], ['Boost Eidolon', true]]);
assert.ok(classFeatSlots({ className: 'Summoner', subclassName: 'Dragon Eidolon', ancestryName: 'Human', level: 1, selectedFeats: [] })
  .some(s => s.restriction === 'evolution'));
assert.equal(BUILDER_CLASSES.find(c => c.name === 'Summoner')?.subclassLabel, 'Eidolon');

const kin = build('Kineticist', 3, { subclassName: 'Dual Gate (Fire, Water)' });
assert.deepEqual(knownKineticElements([kin.subclass ?? '']).sort(), ['fire', 'water']);
assert.ok(kin.feats.some(f => f.name === 'Extract Element'));
assert.ok(classifyImportedFeat('Elemental Blast', 'Feature', 1).combatActionKey === 'elemental_blast');

// ---- Combat
const weapon = { id: 'sword', name: 'Longsword', attackBonus: 9, damageDice: 1, damageDie: 8, damageBonus: 3, damageType: 'slashing',
  isRanged: false, reachFt: 5, reload: 0, traits: [], propertyRunes: [] } as unknown as WeaponAttack;
const base = { id: 'hero', name: 'Hero', side: 'pc', x: 0, y: 0, zFt: 0, level: 1, actionsRemaining: 3, currentHp: 20, maxHp: 20, tempHp: 0,
  ac: 18, conditions: [], weapons: [weapon], attacksThisTurn: 0, sneakAttackDice: 0, reactionAvailable: true, defeated: false } as unknown as Combatant;
const target = { ...base, id: 'enemy', name: 'Enemy', side: 'enemy' as const, x: 1 };
const tiles = new Map();

// Stances go through the rules engine: 1 action, shared stance slot, one-round lockout.
const engineMonk = { ...base, className: 'Monk', level: 2, wearingArmor: false,
  feats: [{ id: 'f1', name: 'Tiger Stance', level: 1 }, { id: 'f2', name: 'Mountain Stance', level: 1 }] } as unknown as Combatant;
const engineEncounter = { gridWidth: 8, gridHeight: 8, ambientLight: 'bright' } as CombatEncounterData;
const engineGeometry = { encounter: engineEncounter, tileMap: tiles, strike: { encounter: engineEncounter, tileMap: tiles, lightSources: [], darknessZones: [], round: 1, turnOwnerId: 'hero' } };
const entered = dispatchCombatAction(initialCombatantSnapshot([engineMonk, target]), classStanceRequest('tiger-1', 'hero', 'Tiger Stance'), 0, engineGeometry, { next: () => 0.5 });
assert.ok(entered.route.route === 'resolver' && entered.route.result.status === 'completed', JSON.stringify(entered.route));
assert.equal(entered.snapshot.state[0].actionsRemaining, 2);
assert.equal(activeClassStance(entered.snapshot.state[0]), 'Tiger Stance');
const tooSoon = previewBasicAction(entered.snapshot, classStanceRequest('mountain-1', 'hero', 'Mountain Stance'), engineGeometry);
assert.ok(tooSoon.route === 'resolver' && !tooSoon.result.allowed, 'one-round stance lockout');
const notOwned = previewBasicAction(initialCombatantSnapshot([engineMonk, target]), classStanceRequest('crane-1', 'hero', 'Crane Stance'), engineGeometry);
assert.ok(notOwned.route === 'resolver' && !notOwned.result.allowed, 'stance must be acquired');
const armored = previewBasicAction(initialCombatantSnapshot([{ ...engineMonk, wearingArmor: true }, target]), classStanceRequest('tiger-2', 'hero', 'Tiger Stance'), engineGeometry);
assert.ok(armored.route === 'resolver' && !armored.result.allowed, 'monk stances need no armor');
const outOfTurn = previewBasicAction(initialCombatantSnapshot([engineMonk, target]), classStanceRequest('tiger-3', 'hero', 'Tiger Stance'), { ...engineGeometry, strike: { ...engineGeometry.strike, turnOwnerId: 'enemy' } });
assert.ok(outOfTurn.route === 'resolver' && !outOfTurn.result.allowed, 'stances need your encounter turn');

// Cobra Stance: +1 circumstance to Fortitude, poison resistance half level.
const cobra = { ...base, level: 4, stanceState: classStanceState('Cobra Stance') };
assert.equal(stanceFortitudeBonus(cobra), 1);
assert.equal(stancePoisonResistance(cobra), 2);
assert.equal(stanceFortitudeBonus(base), 0);

// Mountain Stance: only falling stone Strikes; AC swaps Dex for +4 item; −5 ft Speed.
const stoneW: WeaponAttack = { ...weapon, id: 'stone', requiresStance: 'Mountain Stance', traits: ['Forceful', 'Unarmed'] };
const fistW: WeaponAttack = { ...weapon, id: 'fist', traits: ['Agile', 'Finesse', 'Unarmed'] };
const monkC = { ...base, className: 'Monk', weapons: [fistW, stoneW], playerAttributes: { str: 2, dex: 3, con: 1, int: 0, wis: 1, cha: 0 } } as Combatant;
assert.equal(validateStrike(monkC, target, stoneW, [monkC, target], tiles, 1, true).allowed, false, 'stance attack needs the stance');
assert.equal(validateStrike(monkC, target, fistW, [monkC, target], tiles, 1, true).allowed, true);
const mountain = { ...monkC, stanceState: classStanceState('Mountain Stance') };
assert.equal(validateStrike(mountain, target, fistW, [mountain, target], tiles, 1, true).allowed, false);
assert.equal(validateStrike(mountain, target, stoneW, [mountain, target], tiles, 1, true).allowed, true);
assert.deepEqual(stanceAcModifiers(mountain), { item: 1, circumstance: 0 });
assert.equal(getEffectiveAC(mountain, target, [mountain, target], tiles).ac, 19);
assert.equal(stanceSpeedModifierFt(mountain), -5);
// An imported monk without a recorded stance attack keeps their own Strikes.
const imported = { ...mountain, weapons: [fistW] };
assert.equal(stanceStrikeProblem(imported, fistW), undefined);
// Crane Stance +1 circumstance AC.
const crane = { ...monkC, stanceState: classStanceState('Crane Stance') };
assert.equal(getEffectiveAC(crane, target, [crane, target], tiles).ac, 19);
// Tiger claw crit: 1d4 persistent bleed.
const clawW: WeaponAttack = { ...fistW, id: 'claw', requiresStance: 'Tiger Stance', critPersistentDamage: { formula: '1d4', type: 'bleed' } };
const tiger = { ...monkC, weapons: [clawW], stanceState: classStanceState('Tiger Stance') };
assert.deepEqual(planStrikeDamage(tiger, target, clawW, [tiger, target], 1, true, false, false, undefined, () => 4).persistentOnHit,
  [{ formula: '1d4', type: 'bleed', category: 'persistent' }]);
assert.equal(planStrikeDamage(tiger, target, clawW, [tiger, target], 1, false, false, false, undefined, () => 4).persistentOnHit.length, 0);

// Arcane Cascade: +1 force on melee Strikes (doubled on a crit), resistance 1 to spells.
const magusC = { ...base, className: 'Magus', playerSubclass: 'Inexorable Iron', stanceState: classStanceState('Arcane Cascade') } as Combatant;
const hit = planStrikeDamage(magusC, target, weapon, [magusC, target], 1, false, false, false, undefined, () => 4);
assert.deepEqual(hit.extraPackets, [{ amount: 1, type: 'force' }]);
assert.deepEqual(planStrikeDamage(magusC, target, weapon, [magusC, target], 1, true, false, false, undefined, () => 4).extraPackets, [{ amount: 2, type: 'force' }]);
assert.equal(planStrikeDamage({ ...magusC, stanceState: undefined }, target, weapon, [magusC, target], 1, false, false, false, undefined, () => 4).extraPackets.length, 0);
assert.equal(arcaneCascadeStrikeDamage(magusC, { ...weapon, isRanged: true }, false), undefined);
assert.equal(arcaneCascadeSpellResistance(magusC), 1);
assert.deepEqual(withSpellResistance([{ amount: 6, type: 'fire' }, { amount: 1, type: 'fire' }, { amount: 3, type: 'cold' }], 1),
  [{ amount: 5, type: 'fire' }, { amount: 1, type: 'fire' }, { amount: 2, type: 'cold' }]);
// Inexorable Iron: half level (min 1) temp HP with a two-handed melee grip.
assert.equal(inexorableIronTempHp({ ...magusC, level: 5, heldWeaponHands: { sword: 2 } }), 2);
assert.equal(inexorableIronTempHp({ ...magusC, heldWeaponHands: { sword: 2 } }), 1);
assert.equal(inexorableIronTempHp({ ...magusC, heldWeaponHands: { sword: 1 } }), 0);
// Laughing Shadow: Speed bonus and 3 extra damage vs off-guard with a free hand.
const shadow = { ...magusC, playerSubclass: 'Laughing Shadow', heldWeaponHands: { sword: 1 } };
assert.equal(stanceSpeedModifierFt(shadow), 10);
assert.equal(stanceSpeedModifierFt({ ...shadow, armored: true }), 5);
assert.equal(arcaneCascadeStrikeDamage(shadow, weapon, true)?.amount, 3);
assert.equal(arcaneCascadeStrikeDamage(shadow, weapon, false)?.amount, 1);
assert.equal(arcaneCascadeStrikeDamage({ ...shadow, shieldHeld: true }, weapon, true)?.amount, 1);

// Shared damage resolver: spell damage is reduced by Arcane Cascade; Strike damage is not.
const noRoll = () => { throw Error('unexpected roll'); };
const spellHit = applyCombatDamage([magusC, target], { targetId: magusC.id, rawDamage: 6, damageType: 'fire', extra: { spell: true, packets: [{ amount: 6, type: 'fire' }] } }, target.id, noRoll);
assert.equal(spellHit.state[0].currentHp, 15);
const swordHit = applyCombatDamage([magusC, target], { targetId: magusC.id, rawDamage: 6, damageType: 'slashing' }, target.id, noRoll);
assert.equal(swordHit.state[0].currentHp, 14);
// Shared cast resource plan: a conflux spell spends 1 Focus Point and recharges Spellstrike.
const spentMagus = { ...build('Magus', 1), id: 'magus', spellstrikeSpent: true, focusPointsCurrent: 1 } as any;
const conflux = buildCastOptions(spentMagus).find(o => o.spell.name === 'Thunderous Strike')!;
const castPlan = planCastResources(spentMagus, { actorId: 'magus', optionKey: conflux.key, rank: conflux.defaultRank ?? conflux.spell.rank });
assert.ok(castPlan.ok && castPlan.resources.spellstrikeSpent === false && castPlan.resources.focusPointsCurrent === 0);

console.log('Monk, Magus, Summoner and Kineticist level 1–5 regressions passed.');


// All stance definitions use one native primitive. Source and action IDs
// remain distinct; a mismatched receipt cannot enter another stance.
import {classStanceDefinitions,STANCE_ENTER_EFFECT,applyStanceEnterChange} from '../src/lib/rules/integration/classStanceActions';
import {registry as combatRegistry} from '../src/lib/rules/integration/basicCombatRegistry';
import {EVERSTAND_STANCE,POINT_BLANK_STANCE} from '../src/lib/rules/integration/fighterStances';
for(const d of [...classStanceDefinitions,combatRegistry.action(EVERSTAND_STANCE)!,combatRegistry.action(POINT_BLANK_STANCE)!]){
 assert.equal(d.effects.length,1);
 assert.equal(d.effects[0].type,STANCE_ENTER_EFFECT);
 assert.deepEqual(d.effects[0].data,{stanceId:d.id});
}
const tigerDefinition=classStanceDefinitions.find(d=>d.source.name==='Tiger Stance')!;
const pointBlankDefinition=combatRegistry.action(POINT_BLANK_STANCE)!;
assert.throws(()=>applyStanceEnterChange(engineMonk,{id:'bad-stance',entityId:engineMonk.id,type:STANCE_ENTER_EFFECT,
 source:pointBlankDefinition.source,data:{stanceId:tigerDefinition.id}}));

// Shared Familiar feat: normal builder acquisition grants a familiar even when
// the optional companion form is off, including ordinary level-2 caster slots.
import {familiarAbilityCountFor} from '../src/lib/restTracking';
for(const className of ['Magus','Sorcerer','Thaumaturge','Wizard']){
 const draft=createRecommendedDraft(className,2);
 const base={...draft,attachCompanion:false,selectedFeats:[]};
 const without=buildCharacterSheetFromDraft(base);
 assert.equal(without.companions?.some(c=>c.kind==='familiar'),false,className+' without grant');
 const withFeat=buildCharacterSheetFromDraft({...base,selectedFeats:['Familiar']});
 assert.ok(withFeat.feats.some(f=>f.publishedFeatSourceId==='feats:bcxIg7wi8ZAhvhOD'&&f.slot),className+' acquired exact source');
 assert.equal(withFeat.companions?.filter(c=>c.kind==='familiar').length,1,className+' familiar grant');
 assert.equal(familiarAbilityCountFor(withFeat),2);
 const improved=buildCharacterSheetFromDraft({...base,level:4,selectedFeats:['Familiar','Enhanced Familiar']});
 assert.equal(improved.companions?.filter(c=>c.kind==='familiar').length,1);
 assert.equal(familiarAbilityCountFor(improved),4);
}

// Exact feat-granted focus acquisitions use the ordinary native focus list.
// Test representative normal builder routes; individual spell effects are
// owned and verified separately by their spell runtime workstreams.
for(const name of ['Triple Time','Rallying Anthem']){
 const draft=createRecommendedDraft('Bard',4);
 const sheet=buildCharacterSheetFromDraft({...draft,selectedFeats:[name]});
 const option=buildCastOptions(sheet).find(o=>o.spell.name===name);
 assert.ok(option&&option.kind==='cantrip'&&option.remaining===Infinity,name);
 const without=buildCharacterSheetFromDraft({...draft,selectedFeats:[]});
 assert.equal(sheet.focusPointsMax,without.focusPointsMax);
}
const summonerFeatDraft=createRecommendedDraft('Summoner',4);
const summonerGrants=buildCharacterSheetFromDraft({...summonerFeatDraft,selectedFeats:['Reinforce Eidolon','Lifelink Surge']});
assert.ok(summonerGrants.focusSpells.some(s=>s.name==='Reinforce Eidolon'&&s.isCantrip));
assert.ok(summonerGrants.focusSpells.some(s=>s.name==='Lifelink Surge'&&!s.isCantrip));
assert.equal(summonerGrants.focusPointsMax,2);
const rangerFeatDraft=createRecommendedDraft('Ranger',4);
const rangerGrants=buildCharacterSheetFromDraft({...rangerFeatDraft,rangerWardenSpells:[],selectedFeats:['Animal Companion (Ranger)','Heal Companion','Magic Hide']});
assert.ok(rangerGrants.focusSpells.some(s=>s.name==='Heal Companion'));
assert.ok(rangerGrants.focusSpells.some(s=>s.name==='Magic Hide'));
assert.equal(rangerGrants.focusPointsMax,2);
const noCompanion=buildCharacterSheetFromDraft({...rangerFeatDraft,attachCompanion:false,rangerWardenSpells:[],selectedFeats:['Heal Companion','Magic Hide']});
assert.ok(!noCompanion.focusSpells.some(s=>['Heal Companion','Magic Hide'].includes(s.name)));

// Campaign-owned class passives accept old sheets without source stamps.
import {classFeatSaveModifiers,ignoresClassFeatTerrain,classFeatSwimSpeed,supernaturalSensesActive,shieldedStrideActive} from '../src/lib/rules/combat/classFeatPassives';
const passiveOwner=(className:string,name:string,level:number,extra:Partial<Combatant>={})=>({...magusC,className,level,side:'pc',masterCombatantId:undefined,feats:[{id:'campaign:'+name,name,level,category:'Class'}],conditions:[],...extra} as Combatant);
const resilient=passiveOwner('Cleric','Resilient Mind',2);
assert.equal(classFeatSaveModifiers(resilient,['mental'],['undead'])[0]?.value,2);
assert.equal(classFeatSaveModifiers(resilient,['mental'],['human'])[0]?.value,1);
assert.deepEqual(classFeatSaveModifiers(resilient,['fire'],['undead']),[]);
assert.equal(ignoresClassFeatTerrain(passiveOwner('Druid','Forest Passage',4),{terrain:'difficult',ancestryTerrainCause:'foliage'} as any),true);
assert.equal(ignoresClassFeatTerrain(passiveOwner('Druid','Shore Step',1),{terrain:'water',shallowWater:true} as any),true);
assert.equal(classFeatSwimSpeed(passiveOwner('Druid','Natural Swimmer',4)),15);
assert.equal(supernaturalSensesActive(passiveOwner('Barbarian','Supernatural Senses',4,{conditions:[{name:'Raging'}]})),true);
assert.equal(shieldedStrideActive(passiveOwner('Fighter','Shielded Stride',4,{shieldHeld:true,conditions:[{name:'Shield Raised'}]})),true);

// Conditional athlete speeds share the native movement budget and the
// ordinary jump check DC. The feat is inert without its live condition.
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {longJumpDC,horizontalLeapDistance} from '../src/lib/rules/combat/jumping';
const rageAthlete=passiveOwner('Barbarian','Raging Athlete',4,{speedFt:25,skillRanks:{athletics:4},conditions:[{name:'Raging'}]});
assert.equal(movementAllowanceFt(rageAthlete,[rageAthlete],'climb'),movementAllowanceFt(rageAthlete,[rageAthlete],'stride'));
assert.equal(movementAllowanceFt(rageAthlete,[rageAthlete],'swim'),movementAllowanceFt(rageAthlete,[rageAthlete],'stride'));
assert.equal(longJumpDC(rageAthlete),5);
assert.equal(horizontalLeapDistance(rageAthlete),15);
assert.equal(longJumpDC({...rageAthlete,conditions:[]}),15);
const flairAthlete=passiveOwner('Swashbuckler','Flamboyant Athlete',4,{speedFt:25,skillRanks:{athletics:4},conditions:[{name:'Panache'}]});
assert.equal(movementAllowanceFt(flairAthlete,[flairAthlete],'climb'),Math.floor(movementAllowanceFt(flairAthlete,[flairAthlete],'stride')/2));
assert.equal(longJumpDC(flairAthlete),5);
assert.equal(longJumpDC({...flairAthlete,skillRanks:{athletics:2}}),15);
assert.equal(classFeatSaveModifiers(passiveOwner('Bard','Well-Versed',1),['sonic'])[0]?.value,1);
assert.equal(classFeatSaveModifiers(passiveOwner('Druid','Fire Resistance',4),['fire'])[0]?.value,1);
assert.equal(classFeatSaveModifiers(passiveOwner('Alchemist','Poison Resistance',2),['poison'])[0]?.value,1);

// Resistance is resolved from the same acquired feat on a legacy campaign sheet.
import {inheritedResistance} from '../src/lib/rules/imports/inheritedResistance';
import {druidPoisonResistance} from '../src/lib/playerRules';
assert.equal(druidPoisonResistance(passiveOwner('Alchemist','Poison Resistance',4)),2);
assert.equal(druidPoisonResistance(passiveOwner('Druid','Poison Resistance',2)),1);
assert.equal(inheritedResistance(passiveOwner('Druid','Fire Resistance',4),'feats:qbH9ns3HMYBxIvEQ'),2);
assert.equal(inheritedResistance(passiveOwner('Psychic','Mental Buffer',3),'feats:UtRW3hYBTFG8HQLh'),1);
assert.equal(druidPoisonResistance(passiveOwner('Fighter','Poison Resistance',4)),0);

import {reconcileClassFeatFocusGrants} from '../src/lib/rules/spellcasting/classFeatFocusGrants';
import {reconcileClassFamiliarGrant,nativeEidolonEvolutionStats} from '../src/lib/pf2eCompanions';
const baseBardGrant=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',4),selectedFeats:[]});
const laterBardGrant={...baseBardGrant,feats:[...baseBardGrant.feats,{...classifyImportedFeat('Triple Time','Class',4),slot:'Class Feat 4'}]};
const laterBard=reconcileClassFeatFocusGrants(laterBardGrant);
assert.ok(buildCastOptions(laterBard).some(o=>o.spell.name==='Triple Time'&&o.kind==='cantrip'));
assert.equal(laterBard.focusPointsMax,baseBardGrant.focusPointsMax);
assert.deepEqual(reconcileClassFeatFocusGrants(laterBard),laterBard);
const baseMagusGrant=buildCharacterSheetFromDraft({...createRecommendedDraft('Magus',2),attachCompanion:false,selectedFeats:[]});
const laterMagus=reconcileClassFamiliarGrant({...baseMagusGrant,feats:[...baseMagusGrant.feats,{...classifyImportedFeat('Familiar','Class',2),slot:'Class Feat 2'}]});
assert.equal(laterMagus.companions?.filter(c=>c.kind==='familiar').length,1);
assert.deepEqual(reconcileClassFamiliarGrant(laterMagus),laterMagus);
const evolved=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',2),attachCompanion:true,companionKind:'eidolon',selectedFeats:['Expanded Senses','Alacritous Action']});
const eidolon=evolved.companions?.find(c=>c.kind==='eidolon');
assert.ok(eidolon);
assert.equal(nativeEidolonEvolutionStats(evolved,eidolon!).speedFt,eidolon!.speedFt+10);
assert.equal(nativeEidolonEvolutionStats(evolved,eidolon!).vision,'darkvision');
assert.equal(nativeEidolonEvolutionStats({...evolved,feats:[]},eidolon!).speedFt,eidolon!.speedFt);

// Existing Bard feat spell grants must also work when acquired in campaign
// advancement rather than only when rebuilding the whole character.
for(const [muse,name,isCantrip] of [
 ['Warrior Muse','Hymn of Healing',false],
 ['Enigma Muse',"Loremaster's Etude",false],
 ['Warrior Muse','Song of Strength',true],
 ['Maestro Muse','Uplifting Overture',true],
] as const){
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),subclassName:muse,selectedFeats:[]});
 const acquired={...base,feats:[...base.feats,{...classifyImportedFeat(name,'Class',2),slot:'Class Feat 2'}]};
 const result=reconcileClassFeatFocusGrants(acquired);
 assert.ok(result.focusSpells.some(s=>s.name===name&&Boolean(s.isCantrip)===isCantrip),name);
 assert.equal(result.focusPointsMax,Math.min(3,base.focusPointsMax+(isCantrip?0:1)));
 assert.equal(result.focusPointsCurrent,base.focusPointsCurrent);
 assert.deepEqual(reconcileClassFeatFocusGrants(result),result);
 if(name!=='Hymn of Healing'){
  const wrongMuse=reconcileClassFeatFocusGrants({...acquired,subclass:'Polymath Muse'});
  assert.ok(!wrongMuse.focusSpells.some(s=>s.name===name),name);
 }
}
const bardLingeringBase=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),subclassName:'Warrior Muse',selectedFeats:[]});
const bardLingeringFeat={...classifyImportedFeat('Lingering Composition','Class',1),slot:'Class Feat 1'};
const bardAdditionalMuseFeat={...classifyImportedFeat('Multifarious Muse','Class',2),slot:'Class Feat 2'};
const bardLingeringCandidate={...bardLingeringBase,feats:[...bardLingeringBase.feats,bardLingeringFeat,bardAdditionalMuseFeat],creationRecord:{...bardLingeringBase.creationRecord!,classChoices:{...bardLingeringBase.creationRecord?.classChoices,'Multifarious Muse':'Maestro Muse'}}};
assert.ok(reconcileClassFeatFocusGrants(bardLingeringCandidate).focusSpells.some(s=>s.name==='Lingering Composition'));
assert.ok(!reconcileClassFeatFocusGrants({...bardLingeringCandidate,feats:bardLingeringCandidate.feats.filter(f=>f.name!=='Multifarious Muse')}).focusSpells.some(s=>s.name==='Lingering Composition'));

// Published passive class feats feed existing typed modifiers and outcome
// settlement, rather than granting new actions or a parallel save executor.
import {applySaveFeatures as applyPassiveSaveFeatures} from '../src/lib/rules/combat/statistics';
import {persistentRecoveryDC as passiveRecoveryDC,settlePersistentRecovery as settlePassiveRecovery} from '../src/lib/rules/integration/persistentDamage';
import {planPreparedAid as planClassFeatAid} from '../src/lib/rules/integration/preparedAid';
const eyes=passiveOwner('Guardian','Shield Your Eyes',2,{shieldHeld:true,shield:{currentHp:20,maxHp:20,brokenThreshold:10} as Combatant['shield'],conditions:[{name:'Shield Raised'}]});
assert.equal(classFeatSaveModifiers(eyes,['visual'])[0]?.value,2);
assert.equal(applyPassiveSaveFeatures(eyes,'will','criticalFailure',{traits:['light']}),'failure');
assert.equal(applyPassiveSaveFeatures(eyes,'will','success',{traits:['light']}),'success');
assert.deepEqual(classFeatSaveModifiers({...eyes,conditions:[]},['visual']),[]);
assert.deepEqual(classFeatSaveModifiers({...eyes,shield:{...eyes.shield!,currentHp:10}},['visual']),[]);
const divine=passiveOwner('Champion','Divine Health',2,{conditions:[{name:'Persistent Damage',damageType:'poison',damageFormula:'1d6'}]});
assert.equal(classFeatSaveModifiers(divine,['disease'])[0]?.value,2);
assert.equal(applyPassiveSaveFeatures(divine,'fortitude','success',{traits:['poison']}),'criticalSuccess');
assert.equal(passiveRecoveryDC(divine,'poison'),13);
assert.equal(passiveRecoveryDC(divine,'fire'),15);
assert.equal(settlePassiveRecovery(divine,divine.conditions,()=>13).actor.conditions.length,0);
const helpedSquire={...base,id:'helped-squire',name:'Helped Squire'};
const aidingSquire=passiveOwner('Bard','Reliable Squire',2,{id:'aiding-squire',preparedAidForId:helpedSquire.id,skills:{athletics:3},skillRanks:{athletics:2}});
const ordinarySquire={...aidingSquire,feats:[]};
assert.equal(planClassFeatAid([aidingSquire,helpedSquire],helpedSquire,()=>10,'athletics')?.value,1);
assert.equal(planClassFeatAid([ordinarySquire,helpedSquire],helpedSquire,()=>10,'athletics')?.value,0);
assert.equal(planClassFeatAid([aidingSquire,helpedSquire],helpedSquire,()=>1,'athletics')?.degree,'failure');

// Guardian and Gunslinger can take the ordinary paid Parry action using
// a feat-granted trait. The original weapon trait determines the bonus.
import {wieldedParryWeapon,weaponParryAC,reconcileWeaponParry} from '../src/lib/rules/traits/weaponParry';
import {weaponParryRequest} from '../src/lib/rules/integration/weaponParryAction';
import {classFeatGroundDefense} from '../src/lib/rules/combat/classFeatPassives';
const classParryWeapon:WeaponAttack={...weapon,id:'two-handed-parry',handsRequired:2,traits:[]};
for(const [cls,feat,w] of [
 ['Guardian','Raise Haft',classParryWeapon],
 ['Gunslinger','Defensive Armaments',{...classParryWeapon,isRanged:true,group:'crossbow'}],
] as const){
 const actor=passiveOwner(cls,feat,2,{weapons:[w],heldWeaponHands:{[w.id]:2}});
 assert.ok(wieldedParryWeapon(actor,w.id));
 assert.equal(weaponParryAC(actor).length,0);
 const encounter={...engineEncounter,id:'class-feat-parry'};
 const g={...engineGeometry,encounter,strike:{...engineGeometry.strike,encounter}};
 const resolved=dispatchCombatAction(initialCombatantSnapshot([actor,target]),weaponParryRequest('class-parry:'+cls,actor.id,w.id),0,g,{next:()=>0.5});
 assert.ok(resolved.route.route==='resolver'&&resolved.route.result.status==='completed',cls);
 const defended=resolved.snapshot.state[0];
 assert.equal(defended.actionsRemaining,2);
 assert.equal(weaponParryAC(defended)[0]?.value,1);
 assert.equal(weaponParryAC({...defended,weapons:[{...w,traits:['parry']} ]})[0]?.value,2);
 assert.equal(weaponParryAC(reconcileWeaponParry({...defended,heldWeaponHands:{}})).length,0);
 assert.equal(wieldedParryWeapon({...actor,feats:[]},w.id),undefined);
}
const stone=passiveOwner('Druid','Steadying Stone',1,{playerSubclass:'Stone Order',saves:{fortitude:7,reflex:5,will:6}});
assert.equal(classFeatGroundDefense(stone,'trip')[0]?.value,2);
assert.deepEqual(classFeatGroundDefense(stone,'reposition'),[]);
assert.deepEqual(classFeatGroundDefense({...stone,conditions:[{name:'Flying'}]},'trip'),[]);
assert.equal(classFeatGroundDefense({...stone,playerAncestry:'Dwarf',playerHeritage:'Rock Dwarf'},'prone-save')[0]?.value,3);
