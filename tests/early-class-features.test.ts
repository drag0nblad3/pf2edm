import {strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import {previousMovementEvidence,rushingGoatDamage} from '../src/lib/rules/integration/previousActionEvidence';
import {moveRequest,updateLegacyCombatants} from '../src/lib/rules/integration/basicCombatActions';
import {grantStumblingOpening,stumblingSwingOffGuard,consumeStumblingOpening,expireStumblingOpenings} from '../src/lib/rules/integration/stumblingStance';
import {resolveCombatSkillCheck,resolveCombatPerceptionDC,maneuverDefenseDC} from '../src/lib/rules/combat/statistics';
import {reconcileAquaticBreath,applyAquaticAirLoss,settleAquaticBreathTurn,FLOOD_BREATH_SOURCE} from '../src/lib/rules/integration/aquaticBreath';
import {aquaticAttackModifiers} from '../src/lib/rules/combat/waterMovement';
import {weaponReady} from '../src/lib/playerEquipmentRules';
import {extendBreathCapacity} from '../src/lib/rules/effects/breath';
/** Monk, Magus, Summoner and Kineticist levels 1–5: builder grants, stances and
 * Arcane Cascade combat hooks, cross-checked against the pinned Foundry archive. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Combatant, WeaponAttack, CombatEncounterData, GridTile } from '../src/types/pf2e';
import { initialCombatantSnapshot, previewBasicAction, dispatchCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import { classStanceRequest } from '../src/lib/rules/integration/classStanceActions';
import { buildCharacterSheetFromDraft, createRecommendedDraft, BUILDER_CLASSES } from '../src/lib/pf2eBuilderData';
import { classFeatSlots, subclassFeatGrants } from '../src/lib/classFeatSlots';
import { knownKineticElements } from '../src/lib/playerRules';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';
import {
  MONK_STANCES, MAGUS_HYBRID_STUDIES, KINETIC_GATES, MONK_FIRST_LEVEL_FEATS, classStanceState, stanceFortitudeBonus, stancePoisonResistance, activeClassStance, stanceStrikeProblem, stanceAcModifiers,
  stanceSpeedModifierFt, arcaneCascadeStrikeDamage, spellDamageResistance, inexorableIronTempHp, withSpellResistance,
  arcaneCascadeAmount, kineticGateElements, stanceAthleticsModifiers, stanceManeuverDefense, stanceClimbDegree, floodStanceRemaining, expireFloodStance, stanceFireResistance, stanceDeceptionModifiers, stanceFeintDefense,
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
const feats = new Map([...records('feats'), ...records('actions')]), features = records('class-features'), spells = records('spells');
const byName = (m: Map<string, any>, name: string) => [...m.values()].find(r => r.name === name);
for (const [name, def] of Object.entries(MONK_STANCES)) {
  const rec = feats.get(def.sourceId);
  assert.equal(rec?.name, name, `${name} archive id`);
  assert.ok(rec.system.traits.value.includes('stance'));
  const text: string = rec.system.description.value;
  if (!def.attack) continue;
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

// New stance attacks are built from normal feat ownership and use the shared entry action.
for(const name of ['Gorilla Stance','Reflective Ripple Stance','Flood Stance','Rain of Embers Stance','Stumbling Stance','Rushing Goat Stance','Twisting Petal Stance','Stoked Flame Stance'] as const){
  const sheet=build('Monk',1,{subclassName:name});
  assert.ok(sheet.weapons.some(w=>w.requiresStance===name),name+' attack acquisition');
  assert.ok(sheet.feats.some(f=>f.name===name&&f.category==='Class'&&f.combatActionKey==='class_stance'),name+' action acquisition');
  const feat=classifyImportedFeat(name,'Class',1);
  const actor:Combatant={...engineMonk,feats:[feat],skillRanks:{deception:2}};
  const entered=dispatchCombatAction(initialCombatantSnapshot([actor,target]),classStanceRequest('new-stance-'+name,'hero',name),0,engineGeometry,{next:()=>0.5});
  assert.ok(entered.route.route==='resolver'&&entered.route.result.status==='completed',name+' stance entry');
  assert.equal(entered.snapshot.state[0].actionsRemaining,2);
  assert.equal(activeClassStance(entered.snapshot.state[0]),name);
  const generated=sheet.weapons.find(w=>w.requiresStance===name)!;
  const armed={...entered.snapshot.state[0],weapons:[generated]};
  assert.equal(strikeWeaponTraitIssue(armed,generated,engineEncounter,true),undefined,name+' native Strike trait admission');
  if(name==='Flood Stance'||name==='Reflective Ripple Stance'){
    assert.equal(strikeWeaponTraitIssue({...armed,feats:[]},generated,engineEncounter,true),'Unsupported weapon trait');
    assert.equal(strikeWeaponTraitIssue(armed,{...generated,id:'unverified-water-weapon'},engineEncounter,true),'Unsupported weapon trait');
  }
}
const gorilla={...engineMonk,stanceState:classStanceState('Gorilla Stance')};
const ripple={...engineMonk,stanceState:classStanceState('Reflective Ripple Stance')};
assert.equal(stanceAthleticsModifiers(gorilla,'climb')[0]?.value,2);
assert.deepEqual(stanceAthleticsModifiers(gorilla,'trip'),[]);
assert.equal(stanceClimbDegree(gorilla,'success'),'criticalSuccess');
assert.equal(stanceClimbDegree(gorilla,'failure'),'failure');
assert.equal(stanceClimbDegree(engineMonk,'success'),'success');
for(const action of ['trip','disarm','swim'])assert.equal(stanceAthleticsModifiers(ripple,action)[0]?.value,1);
assert.deepEqual(stanceAthleticsModifiers(ripple,'grapple'),[]);
assert.deepEqual(stanceAthleticsModifiers(engineMonk,'trip'),[]);
for(const action of ['trip','disarm'])assert.equal(stanceManeuverDefense(ripple,'reflex',action)[0]?.value,2);
assert.deepEqual(stanceManeuverDefense(ripple,'reflex','shove'),[]);
assert.deepEqual(stanceManeuverDefense(ripple,'fortitude','trip'),[]);
assert.deepEqual(stanceManeuverDefense(engineMonk,'reflex','trip'),[]);

// Flood Stance: live breath clock and underwater-only attack benefits.
const river:WeaponAttack={...weapon,id:'flooded-river',name:'Flooded River',damageType:'bludgeoning',traits:['Unarmed','Trip','Water'],requiresStance:'Flood Stance'};
const flood:Combatant={...engineMonk,stanceState:classStanceState('Flood Stance'),stanceTurnSequence:0,
  feats:[classifyImportedFeat('Flood Stance','Class',1)],weapons:[river,weapon],aquaticBreathing:'air',
  playerAttributes:{str:2,dex:3,con:1,int:0,wis:1,cha:0},saves:{fortitude:6,reflex:6,will:4},skills:{}};
const water=new Map<string,GridTile>([['0,0',{x:0,y:0,terrain:'water'}]]);
assert.equal(weaponReady(flood,river),true);
assert.equal(weaponReady(engineMonk,river),false,'inactive stance attack cannot supply Trip');
assert.ok(stanceStrikeProblem(flood,weapon),'exclusive Flooded River Strikes');
assert.equal(floodStanceRemaining(flood),100);
assert.equal(floodStanceRemaining({...flood,stanceTurnSequence:99}),1);
assert.equal(activeClassStance(expireFloodStance({...flood,stanceTurnSequence:100})),undefined);
const underwater=reconcileAquaticBreath(flood,water);
assert.equal(underwater.aquaticBreath?.remaining,100);
assert.equal(reconcileAquaticBreath({...flood,stanceTurnSequence:60},water).aquaticBreath?.remaining,40);
assert.equal(applyAquaticAirLoss(underwater,water,'crit','critical-hit').aquaticBreath?.remaining,100);
assert.equal(applyAquaticAirLoss(underwater,water,'save','critical-damaging-save').aquaticBreath?.remaining,100);
assert.equal(settleAquaticBreathTurn({...underwater,attacksThisTurn:2},water,()=>10).actor.aquaticBreath?.remaining,99);
const spoken=applyAquaticAirLoss(underwater,water,'speech','speech');
assert.equal(activeClassStance(spoken),undefined);
assert.equal(spoken.aquaticBreath?.remaining,0);
assert.ok(spoken.conditions.some(c=>c.name==='Unconscious'));
assert.equal(activeClassStance(applyAquaticAirLoss(flood,tiles,'speech-dry','speech')),undefined);
assert.equal(aquaticAttackModifiers(flood,target,river,water).length,0);
assert.equal(aquaticAttackModifiers({...flood,stanceState:undefined},target,river,water)[0]?.value,-2);
assert.equal(aquaticAttackModifiers(flood,target,weapon,water)[0]?.value,-2);
const previous={...underwater.aquaticBreath!,remaining:12};
assert.equal(extendBreathCapacity(previous,flood.id,FLOOD_BREATH_SOURCE,100).remaining,12,'one extension per breath');
const attackHistory:Combatant={...flood,weaponAttemptsThisTurn:[{id:'prior-river',turnId:'flood-turn',weaponId:river.id,targetId:target.id,outcome:'success'}]};
const wetDamage=planStrikeDamage(attackHistory,target,river,[attackHistory,target],1,false,false,false,{tileMap:water,weaponHistoryTurnId:'flood-turn'},()=>4);
const dryDamage=planStrikeDamage(attackHistory,target,river,[attackHistory,target],1,false,false,false,{tileMap:tiles,weaponHistoryTurnId:'flood-turn'},()=>4);
assert.equal(wetDamage.baseDmg,dryDamage.baseDmg+1,'Forceful only while submerged');
assert.ok(!river.traits.includes('Forceful'),'conditional trait does not mutate sheet weapon');

// Rain of Embers uses the status AC stack and ordinary fire resistance.
const rain={...engineMonk,level:4,stanceState:classStanceState('Rain of Embers Stance')};
assert.equal(stanceFireResistance({...rain,level:1}),1);
assert.equal(stanceFireResistance(rain),2);
assert.equal(stanceFireResistance(engineMonk),0);
assert.equal(getEffectiveAC(rain,target,[rain,target],tiles).ac,getEffectiveAC(engineMonk,target,[engineMonk,target],tiles).ac+1);
assert.equal(getEffectiveAC({...rain,conditions:[{name:'Magic Hide'}]},target,[rain,target],tiles).ac,getEffectiveAC(rain,target,[rain,target],tiles).ac,'status AC does not stack');
const rainHit=applyCombatDamage([rain,target],{targetId:rain.id,rawDamage:5,damageType:'fire'},target.id,()=>4);
assert.equal(rainHit.state[0].currentHp,rain.currentHp-3);
const higherResistance=applyCombatDamage([{...rain,resistances:[{type:'fire',value:3}]},target],{targetId:rain.id,rawDamage:5,damageType:'fire'},target.id,()=>4);
assert.equal(higherResistance.state[0].currentHp,rain.currentHp-2,'resistance uses highest value');
// Stumbling Stance requires Deception and limits its bonus to Feint.
const stumbleFeat=classifyImportedFeat('Stumbling Stance','Class',1);
const untrained:Combatant={...engineMonk,feats:[stumbleFeat],skillRanks:{deception:0}};
const cannotStumble=previewBasicAction(initialCombatantSnapshot([untrained,target]),classStanceRequest('stumble-untrained','hero','Stumbling Stance'),engineGeometry);
assert.ok(cannotStumble.route==='resolver'&&!cannotStumble.result.allowed);
const swingWeapon:WeaponAttack={...weapon,id:'swing',requiresStance:'Stumbling Stance',damageType:'bludgeoning',traits:['Unarmed','Agile','Finesse','Backstabber']};
const stumble:Combatant={...engineMonk,feats:[stumbleFeat],skillRanks:{deception:2},skills:{deception:6},weapons:[swingWeapon,weapon],stanceState:classStanceState('Stumbling Stance'),stanceTurnSequence:3};
assert.equal(stanceDeceptionModifiers(stumble,'feint')[0]?.value,1);
assert.deepEqual(stanceDeceptionModifiers(stumble,'create-diversion'),[]);
assert.equal(resolveCombatSkillCheck(stumble,'deception',[],'rolled-skill','feint').total,resolveCombatSkillCheck({...stumble,stanceState:undefined},'deception',[],'rolled-skill','feint').total+1);
assert.equal(grantStumblingOpening(stumble,target,weapon,false),stumble);
assert.equal(grantStumblingOpening(stumble,target,{...weapon,isRanged:true},true),stumble);
const opening=grantStumblingOpening(stumble,target,weapon,true);
assert.equal(stumblingSwingOffGuard(opening,target.id,swingWeapon),true);
assert.equal(stumblingSwingOffGuard(opening,target.id,weapon),false);
assert.equal(stumblingSwingOffGuard(opening,'another-enemy',swingWeapon),false);
assert.equal(stumblingSwingOffGuard(expireStumblingOpenings(opening),target.id,swingWeapon),true);
assert.equal(stumblingSwingOffGuard({...opening,stanceTurnSequence:4},target.id,swingWeapon),true);
assert.equal(stumblingSwingOffGuard(expireStumblingOpenings({...opening,stanceTurnSequence:4}),target.id,swingWeapon),false);
assert.equal(stumblingSwingOffGuard(consumeStumblingOpening(opening,target.id,swingWeapon),target.id,swingWeapon),false);

// Rushing Goat uses only the immediately previous completed root movement.
const horn:WeaponAttack={...weapon,id:'ramming-horn',name:'Ramming Horn',group:'brawling',damageType:'bludgeoning',traits:['Forceful','Shove','Unarmed'],requiresStance:'Rushing Goat Stance'};
const goat:Combatant={...engineMonk,stanceState:classStanceState('Rushing Goat Stance'),feats:[classifyImportedFeat('Rushing Goat Stance','Class',1)],weapons:[horn],speedFt:25,heroPoints:0,saves:{fortitude:5,reflex:5,will:5},skills:{}};
const goatEnemy:Combatant={...target,x:2,speedFt:25,heroPoints:0,saves:{fortitude:5,reflex:5,will:5},skills:{}};
const goatInitial=initialCombatantSnapshot([goat,goatEnemy]);
const goatMove=dispatchCombatAction(goatInitial,moveRequest('goat-stride','hero','stride',1,0),0,engineGeometry,{next:()=>0.5});
assert.ok(goatMove.route.route==='resolver'&&goatMove.route.result.status==='completed','ordinary native Stride');
const moveEvidence=previousMovementEvidence(goatMove.snapshot);
assert.equal(moveEvidence?.actorId,goat.id);
assert.equal(moveEvidence?.actionId,'basic:stride');
assert.equal(previousMovementEvidence(updateLegacyCombatants(goatMove.snapshot,state=>state.map(a=>({...a})))),undefined,'legacy mutation invalidates evidence');
assert.equal(rushingGoatDamage(goat,horn,moveEvidence)[0]?.value,1);
assert.equal(rushingGoatDamage(goat,{...horn,damageDice:2},moveEvidence)[0]?.value,2);
assert.deepEqual(rushingGoatDamage(goat,weapon,moveEvidence),[]);
assert.deepEqual(rushingGoatDamage({...goat,stanceState:undefined},horn,moveEvidence),[]);
assert.deepEqual(rushingGoatDamage(goat,horn,{actorId:goatEnemy.id,actionId:'basic:stride',receiptId:'other'}),[]);
const charged=planStrikeDamage(goat,goatEnemy,horn,[goat,goatEnemy],1,false,false,false,{previousMovementEvidence:moveEvidence},()=>4);
const uncharged=planStrikeDamage(goat,goatEnemy,horn,[goat,goatEnemy],1,false,false,false,{},()=>4);
assert.equal(charged.baseDmg,uncharged.baseDmg+1);
const goatHistory={...goat,weaponAttemptsThisTurn:[{id:'previous',turnId:'goat-turn',weaponId:horn.id,targetId:goatEnemy.id,outcome:'success' as const}]};
assert.equal(planStrikeDamage(goatHistory,goatEnemy,horn,[goatHistory,goatEnemy],1,false,false,false,{previousMovementEvidence:moveEvidence,weaponHistoryTurnId:'goat-turn'},()=>4).baseDmg,uncharged.baseDmg+1,'Forceful and movement bonus do not stack');
const climber:Combatant={...goat,x:1,conditions:[{name:'Climbing'}],heldWeaponHands:{},freeHands:0};
assert.equal(validateStrike(climber,goatEnemy,horn,[climber,goatEnemy],tiles,1,true).allowed,true,'Ramming Horn needs no free hand while climbing');

// Twisting Petal: both checks and both defensive DCs are scoped to the action.
const petal:Combatant={...goat,stanceState:classStanceState('Twisting Petal Stance'),feats:[classifyImportedFeat('Twisting Petal Stance','Class',1)],skillRanks:{deception:2},skills:{athletics:6,deception:6},perception:5};
const noPetal:Combatant={...petal,stanceState:undefined};
assert.equal(resolveCombatSkillCheck(petal,'athletics',[],'rolled-skill','shove').total,resolveCombatSkillCheck(noPetal,'athletics',[],'rolled-skill','shove').total+1);
assert.equal(resolveCombatSkillCheck(petal,'athletics',[],'rolled-skill','trip').total,resolveCombatSkillCheck(noPetal,'athletics',[],'rolled-skill','trip').total);
assert.equal(resolveCombatSkillCheck(petal,'deception',[],'rolled-skill','feint').total,resolveCombatSkillCheck(noPetal,'deception',[],'rolled-skill','feint').total+1);
assert.equal(maneuverDefenseDC(petal,'fortitude','shove'),maneuverDefenseDC(noPetal,'fortitude','shove')+2);
assert.equal(maneuverDefenseDC(petal,'fortitude','reposition'),maneuverDefenseDC(noPetal,'fortitude','reposition'));
assert.equal(resolveCombatPerceptionDC(petal,target.id,stanceFeintDefense(petal)).dc,resolveCombatPerceptionDC(noPetal,target.id).dc+2);
assert.equal(resolveCombatPerceptionDC(petal,target.id).dc,resolveCombatPerceptionDC(noPetal,target.id).dc);
assert.deepEqual(stanceFeintDefense(noPetal),[]);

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
assert.equal(spellDamageResistance(magusC), 1);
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
import {getBasicCombatRegistry} from '../src/lib/rules/integration/basicCombatRegistry';
import {EVERSTAND_STANCE,POINT_BLANK_STANCE} from '../src/lib/rules/integration/fighterStances';
for(const d of [...classStanceDefinitions,getBasicCombatRegistry().action(EVERSTAND_STANCE)!,getBasicCombatRegistry().action(POINT_BLANK_STANCE)!]){
 assert.equal(d.effects.length,1);
 assert.equal(d.effects[0].type,STANCE_ENTER_EFFECT);
 assert.deepEqual(d.effects[0].data,{stanceId:d.id});
}
const tigerDefinition=classStanceDefinitions.find(d=>d.source.name==='Tiger Stance')!;
const pointBlankDefinition=getBasicCombatRegistry().action(POINT_BLANK_STANCE)!;
assert.throws(()=>applyStanceEnterChange(engineMonk,{id:'bad-stance',entityId:engineMonk.id,type:STANCE_ENTER_EFFECT,
 source:pointBlankDefinition.source,data:{stanceId:tigerDefinition.id}}));

import {runEarlyClassFeatGrantCases} from './early-class-feat-grants.cases';
runEarlyClassFeatGrantCases({base,magusC,weapon,target,engineEncounter,engineGeometry});
import {runMonkFollowupCases} from './monk-followup-feats.cases';
runMonkFollowupCases({base,target,weapon,engineEncounter});

import './early-class-kineticist-junctions.cases';
import './early-class-kinetic-gate.cases';
import './early-class-kineticist-impulses.cases';

import './level-six-class-feats.cases';
