import assert from 'node:assert/strict';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {resolveEffectSave} from '../src/lib/rules/combat/statistics';
import {planPersistentDamageTicks} from '../src/lib/rules/integration/persistentDamage';
import { resolveSpellEntry } from '../src/lib/pf2eCompendium';
import { resolveCastVariant, availableCastCosts } from '../src/lib/rules/integration/spellCastVariants';
import { resolveSpellSaveOutcome, validateSpellSaveOutcomes } from '../src/lib/rules/integration/spellSaveOutcomes';
import {createRecommendedDraft, buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {parsePathbuilderJson, sliceCharacterFromBlueprint} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CharacterSheet, CombatEncounterData} from '../src/types/pf2e';

type Stat = 'fortitude' | 'reflex' | 'will' | 'perception';
// Boundary regressions for the focused correction; the separate Agent D
// archive-backed audit is the independent minimum-rank oracle.
const cases: Array<[string, Stat, number]> = [
  ['Cleric','perception',5], ['Bard','reflex',3],
  ['Druid','fortitude',3], ['Druid','perception',3],
  ['Sorcerer','fortitude',5], ['Summoner','perception',3],
  ['Magus','reflex',5], ['Swashbuckler','fortitude',3],
  ['Thaumaturge','reflex',3], ['Witch','fortitude',5],
  ['Kineticist','will',3],
];
const rank = (sheet: CharacterSheet, stat: Stat) => {
  if (stat === 'perception') return sheet.perception - sheet.attributes.wis - sheet.level;
  return sheet.saves[stat] - sheet.attributes[stat === 'fortitude' ? 'con' : stat === 'reflex' ? 'dex' : 'wis'] - sheet.level;
};
const encounter: CombatEncounterData = {
  id:'early-rank-regression', title:'Rank regression', subtitle:'Fixture', description:'Rank boundary',
  severity:'Low', xpReward:0, gridWidth:12, gridHeight:12, ambientLight:'bright',
  terrainTiles:[], pcSpawns:[{x:1,y:1}], enemies:[],
};
for (const [className, stat, gate] of cases) {
  const raw = {
    name: className + ' rank fixture', class: className, level: 6, ancestry:'Human',
    abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},
    proficiencies:{fortitude:4,reflex:4,will:4,perception:4},
  };
  const imported = parsePathbuilderJson({build:raw});
  for (const level of [1,2,3,4,5]) {
    const expected = level >= gate ? 4 : 2;
    const draft = createRecommendedDraft(className,level);
    const sheet = buildCharacterSheetFromDraft({...draft,selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
    assert.equal(rank(sheet,stat),expected,className+' builder '+stat+' L'+level);
    const actor = initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc');
    assert.ok(actor);
    assert.equal(stat==='perception'?actor.perception:actor.saves[stat],stat==='perception'?sheet.perception:sheet.saves[stat]);
    const restored = JSON.parse(JSON.stringify(imported)) as CharacterSheet;
    const sliced = sliceCharacterFromBlueprint(restored,level);
    assert.equal(rank(sliced,stat),expected,className+' reslice '+stat+' L'+level);
  }
  const capped = parsePathbuilderJson({build:{...raw,proficiencies:{...raw.proficiencies,[stat]:2}}},undefined,undefined,{targetLevel:5});
  assert.equal(rank(capped,stat),2,className+' explicit imported cap '+stat);
  const opaque = parsePathbuilderJson({build:{...raw,proficiencies:{...raw.proficiencies,[stat]:6}}});
  assert.equal(rank(opaque,stat),6,className+' unsliced imported rank retained '+stat);
}
console.log('11 reviewed rank edges: builder, encounter, serialized import/reslice and provenance boundaries passed.');

 
// Native level-three land-Speed features: actual builder -> encounter -> path search.
// No extra status bonus on an opaque imported baseline, another class, or an armored Monk.
import {buildTileMap} from '../src/lib/rules/combat/gridGeometry';
import {computeReachableCells,nativeClassLandSpeedBonus} from '../src/lib/rules/combat/reachability';
import type {Combatant} from '../src/types/pf2e';
const speedEncounter={...encounter,gridWidth:24,gridHeight:4};
const speedTiles=buildTileMap(speedEncounter.terrainTiles);
function speedActor(className:string,level:number,armorId?:string){
 const draft=createRecommendedDraft(className,level);
 const sheet=buildCharacterSheetFromDraft({...draft,...(armorId?{armorId}:{}),selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
 const actor=initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc');
 assert.ok(actor);
 return {sheet,actor};
}
function reaches(actor:Combatant,extra:number){
 const cells=computeReachableCells(actor,speedEncounter,speedTiles,[actor],'stride');
 const x=actor.x+(actor.speedFt+extra)/5;
 assert.equal(cells.get(x+','+actor.y)?.cost,actor.speedFt+extra);
 assert.equal(cells.has((x+1)+','+actor.y),false);
}
for(const level of [1,2,3]){
 const monk=speedActor('Monk',level,'explorers_clothing');
 assert.equal(monk.sheet.feats.some(f=>f.name==='Incredible Movement'),level>=3);
 assert.equal(nativeClassLandSpeedBonus(monk.actor),level>=3?10:0);
 reaches(monk.actor,level>=3?10:0);
 const barbarian=speedActor('Barbarian',level);
 assert.equal(barbarian.sheet.feats.some(f=>f.name==='Furious Footfalls'),level>=3);
 // Initiative can apply Quick-Tempered automatically; explicitly test both states.
 const calm={...barbarian.actor,conditions:barbarian.actor.conditions.filter(c=>c.name!=='Raging')};
 const raging:Combatant={...calm,conditions:[...calm.conditions,{name:'Raging',value:1}]};
 reaches(calm,level>=3?5:0);
 reaches(raging,level>=3?10:0);
 reaches({...calm,conditions:[...calm.conditions,{name:'Bosun Command Speed',value:1}]},10);
}
const armored=speedActor('Monk',3,'leather');
reaches(armored.actor,0);
const monk=speedActor('Monk',3,'unarmored');
reaches({...monk.actor,nativeClassLandSpeed:undefined},0);
reaches({...monk.actor,className:'Rogue'},0);
reaches(JSON.parse(JSON.stringify(monk.actor)),10);
const opaque=initializeCombatants([{...monk.sheet,source:'pathbuilder'}],speedEncounter,[]).find(c=>c.side==='pc');
assert.ok(opaque);
reaches(opaque,0);
// Vivacious Speed upgrades Stylish Combatant and grants half even without Panache.
for(const level of [1,2,3,7,11,15,19]){
 const {actor}=speedActor('Swashbuckler',level);
 const calm={...actor,conditions:actor.conditions.filter(c=>c.name!=='Panache')};
 const panache:Combatant={...calm,conditions:[...calm.conditions,{name:'Panache'}]};
 const full=level<3?5:10+5*Math.floor((level-3)/4);
 const half=level<3?0:5*Math.floor(full/10);
 assert.equal(nativeClassLandSpeedBonus(calm),half);
 assert.equal(nativeClassLandSpeedBonus(panache),level<3?0:full);
 if(level<=3){
  reaches(calm,half);
  reaches(panache,full);
  reaches({...calm,conditions:[...calm.conditions,{name:'Bosun Command Speed',value:1}]},10);
  reaches({...calm,nativeClassLandSpeed:undefined},0);
  reaches({...calm,className:'Rogue'},0);
  reaches(JSON.parse(JSON.stringify(calm)),half);
 }
}
const swashSheet=speedActor('Swashbuckler',3).sheet;
const opaqueSwash=initializeCombatants([{...swashSheet,source:'pathbuilder'}],speedEncounter,[]).find(c=>c.side==='pc');
assert.ok(opaqueSwash);
reaches({...opaqueSwash,conditions:opaqueSwash.conditions.filter(c=>c.name!=='Panache')},0);
console.log('Level 3 native class land-Speed acquisition, movement and status stacking regressions passed.');

 
// Mystic Strikes: actual acquired class level and selected weapon facts;
// no potency or striking rune is fabricated by the class feature.
import {strikeDamageSource,mysticStrikeIsMagical} from '../src/lib/rules/integration/strikeDamageSource';
import {resolveReviewedMonsterDamage,monsterDamageRevision} from '../src/lib/rules/imports/monsterDamageDefenses';
import type {WeaponAttack} from '../src/types/pf2e';
const monk2=speedActor('Monk',2,'unarmored');
const monk3=speedActor('Monk',3,'unarmored');
assert.equal(monk2.sheet.feats.some(f=>f.name==='Mystic Strikes'),false);
assert.equal(monk3.sheet.feats.some(f=>f.name==='Mystic Strikes'),true);
const fist=monk3.actor.weapons.find(w=>w.traits.some(t=>t.toLowerCase()==='unarmed'));
assert.ok(fist);
const plain:WeaponAttack={...fist,potency:0,striking:0,propertyRunes:[],damageSourceInventory:{materials:[],propertyRunesKnown:true as const}};
assert.equal(strikeDamageSource(monk2.actor,plain,{magicalLight:false})?.magical,false);
assert.equal(strikeDamageSource(monk3.actor,plain,{magicalLight:false})?.magical,true);
assert.equal(strikeDamageSource({...monk3.actor,className:'Fighter'},plain,{magicalLight:false})?.magical,false);
assert.equal(strikeDamageSource(monk3.actor,{...plain,traits:['agile','finesse'],group:'brawling'},{magicalLight:false})?.magical,false);
const monkWeapon={...plain,traits:['monk'],group:'sword' as const};
assert.equal(mysticStrikeIsMagical(monk3.actor,monkWeapon),false);
const monastic={...monk3.actor,feats:[...(monk3.actor.feats??[]),{id:'monastic-test',name:'Monastic Weaponry',category:'Class' as const,level:1,actions:'passive' as const,summary:'fixture',ruleStatus:'custom' as const}]};
assert.equal(mysticStrikeIsMagical(monastic,monkWeapon),true);
assert.equal(strikeDamageSource(monk3.actor,plain,{mixed:true}),undefined);
assert.equal(strikeDamageSource(monk3.actor,{...plain,isRanged:true}),undefined);
const shadow={id:'shadow',side:'enemy' as const,sourceEnemyId:'shadow-placement',monsterSaveRoot:{parentId:'pathfinder-monster-core:VotlWUsFKdOrHWF6',actorId:'shadow',placementId:'shadow-placement',revision:monsterDamageRevision},weaknesses:[],resistances:[],immunities:[],hasPrecisionImmunity:false,voidHealing:false} as unknown as Combatant;
const packets=[{type:'bludgeoning',amount:20}];
assert.equal(resolveReviewedMonsterDamage(shadow,packets,strikeDamageSource(monk2.actor,plain,{magicalLight:false}))?.total,10);
assert.equal(resolveReviewedMonsterDamage(shadow,packets,strikeDamageSource(monk3.actor,plain,{magicalLight:false}))?.total,15);
console.log('Mystic Strikes: acquisition, actual weapon scope and Shadow damage mitigation regressions passed.');

 
// Deny Advantage: per-attacker level comparison, not a global removal of
// Off-Guard or of the creature's ability to assist a higher-level flanker.
import {isFlankedBy,isOffGuardAgainst,getEffectiveAC} from '../src/lib/rules/combat/statistics';
const rogue2=speedActor('Rogue',2),rogue3=speedActor('Rogue',3);
assert.equal(rogue2.sheet.feats.some(f=>f.name==='Deny Advantage'),false);
assert.equal(rogue3.sheet.feats.some(f=>f.name==='Deny Advantage'),true);
const defender:Combatant={...rogue3.actor,x:5,y:1,zFt:0,conditions:[]};
const left:Combatant={...monk3.actor,id:'left',side:'enemy',x:4,y:1,zFt:0,conditions:[],level:3,weapons:[plain]};
const right:Combatant={...left,id:'right',x:6,level:4};
const field=[defender,left,right];
assert.equal(isFlankedBy(defender,left,field),true);
assert.equal(isOffGuardAgainst(defender,left,field,true).offGuard,false);
assert.equal(isOffGuardAgainst(defender,right,field,true).offGuard,true);
assert.equal(isOffGuardAgainst({...defender,level:2},left,field,true).offGuard,true);
assert.equal(getEffectiveAC(defender,left,field,speedTiles,{ranged:false}).isOffGuard,false);
assert.equal(getEffectiveAC(defender,right,field,speedTiles,{ranged:false}).isOffGuard,true);
assert.equal(getEffectiveAC(defender,right,field,speedTiles,{ranged:true}).isOffGuard,false,'flanking makes a creature off-guard only to melee attacks');
for(const name of ['Hidden','Undetected'] as const){
 const hidden:Combatant={...left,x:3,conditions:[{name,vsId:defender.id}]};
 assert.equal(isOffGuardAgainst(defender,hidden,[defender,hidden]).offGuard,false);
 assert.equal(isOffGuardAgainst(defender,{...hidden,level:4},[defender,hidden]).offGuard,true);
 assert.equal(isOffGuardAgainst({...defender,level:2},hidden,[defender,hidden]).offGuard,true);
 assert.equal(isOffGuardAgainst({...defender,conditions:[{name:'Prone'}]},hidden,[defender,hidden]).offGuard,true);
}
assert.equal(isOffGuardAgainst({...defender,conditions:[{name:'Off-Guard',vsId:left.id}]},left,field).offGuard,true);
console.log('Deny Advantage: level, geometry, hidden attackers and independent condition regressions passed.');

 
// Surprise Attack: actual initiative statistic, persisted first-round window,
// per-target turn state and Deny Advantage. No inference from numeric order.
import {surpriseAttackApplies} from '../src/lib/rules/combat/statistics';
const sneaky:Combatant={...rogue3.actor,id:'sneaky',x:1,y:1,conditions:[],initiativeStatistic:'stealth',firstRoundActive:true,firstTurnStarted:true};
const surprised:Combatant={...left,x:5,y:1,firstRoundActive:true,firstTurnStarted:false,conditions:[]};
assert.equal(surpriseAttackApplies(sneaky,surprised),true);
assert.equal(isOffGuardAgainst(surprised,sneaky,[sneaky,surprised]).offGuard,true);
assert.equal(surpriseAttackApplies({...sneaky,initiativeStatistic:'deception'},surprised),true);
assert.equal(surpriseAttackApplies({...sneaky,initiativeStatistic:'perception'},surprised),false);
assert.equal(surpriseAttackApplies({...sneaky,firstRoundActive:false},surprised),false);
assert.equal(surpriseAttackApplies(sneaky,{...surprised,firstTurnStarted:true}),false);
assert.equal(surpriseAttackApplies(sneaky,{...surprised,firstTurnStarted:undefined}),false);
assert.equal(isOffGuardAgainst({...defender,firstRoundActive:true,firstTurnStarted:false},sneaky,[sneaky,defender]).offGuard,false);
assert.equal(isOffGuardAgainst({...defender,level:2,firstRoundActive:true,firstTurnStarted:false},sneaky,[sneaky,defender]).offGuard,true);
const scoutSheet={...rogue3.sheet,explorationActivity:'Avoid Notice' as const};
const scout=initializeCombatants([scoutSheet],speedEncounter,[]).find(c=>c.side==='pc');
assert.ok(scout);
assert.equal(scout.initiativeStatistic,'stealth');
assert.equal(scout.firstRoundActive,true);
assert.equal(scout.firstTurnStarted,true);
assert.equal(JSON.parse(JSON.stringify(scout)).initiativeStatistic,'stealth');
console.log('Surprise Attack: initiative provenance, first-turn window and Deny Advantage interaction regressions passed.');

 
// Keen Recollection: exact untrained skill rank and base; actual creature
// Recall Knowledge option includes the replacement proficiency.
import {getRecallSkillOptions,keenRecollectionBonus} from '../src/lib/rules/combat/recallKnowledge';
import {getEffectiveSkill} from '../src/lib/rules/combat/statistics';
const investigator2=speedActor('Investigator',2),investigator3=speedActor('Investigator',3);
assert.equal(investigator2.sheet.feats.some(f=>f.name==='Keen Recollection'),false);
assert.equal(investigator3.sheet.feats.some(f=>f.name==='Keen Recollection'),true);
const subject:Combatant={...left,name:'Recall fixture',subtitle:'Creature',recallKnowledgeSkills:['arcana']};
const scholar:Combatant={...investigator3.actor,conditions:[],skills:{...investigator3.actor.skills,arcana:2},skillRanks:{...investigator3.actor.skillRanks,arcana:0},playerAttributes:{...investigator3.sheet.attributes,int:2}};
const recallArcana=(c:Combatant)=>getRecallSkillOptions(c,subject).find(o=>o.id==='skill:arcana')?.modifier;
assert.equal(keenRecollectionBonus(scholar,'arcana'),3);
assert.equal(recallArcana(scholar),5);
assert.equal(getEffectiveSkill(scholar,'arcana'),2);
assert.equal(recallArcana({...scholar,level:2}),2);
assert.equal(recallArcana({...scholar,className:'Rogue'}),2);
assert.equal(recallArcana({...scholar,skillRanks:{arcana:2}}),2);
assert.equal(recallArcana({...scholar,skillRanks:undefined}),2);
assert.equal(recallArcana({...scholar,skills:{arcana:5}}),5);
console.log('Keen Recollection: native acquisition and scoped untrained Recall Knowledge regressions passed.');
import {recordMastermindIdentification,mastermindOffGuard} from '../src/lib/playerRules';
const mind:Combatant={...scholar,className:'Rogue',playerSubclass:'Mastermind',firstRoundActive:false};
const mindTarget={...subject,id:'mastermind-target',conditions:[],firstRoundActive:false};
const mark=recordMastermindIdentification(mind,mindTarget.id,'success');
assert.equal(mastermindOffGuard(mark,mindTarget.id),true);
assert.equal(isOffGuardAgainst(mindTarget,mark,[mindTarget,mark]).offGuard,true);
assert.equal(mastermindOffGuard(mark,'another-target'),false);
assert.equal(mastermindOffGuard({...mark,playerSubclass:'Thief'},mindTarget.id),false);
assert.equal(recordMastermindIdentification(mind,mindTarget.id,'failure'),mind);
assert.equal(recordMastermindIdentification(mind,mindTarget.id,'criticalFailure'),mind);
assert.equal(recordMastermindIdentification(mind,mindTarget.id,undefined),mind);
assert.equal(mastermindOffGuard(tickConditionDurations([mark],[mind.id],'end').combatants[0],mindTarget.id),true);
assert.equal(mastermindOffGuard(tickConditionDurations([mark],[mind.id],'start').combatants[0],mindTarget.id),false);
let critMind=recordMastermindIdentification(mind,mindTarget.id,'criticalSuccess');
critMind=recordMastermindIdentification(critMind,mindTarget.id,'success');
critMind=JSON.parse(JSON.stringify(critMind));
for(let i=0;i<10;i++){
 assert.equal(mastermindOffGuard(critMind,mindTarget.id),true);
 critMind=tickConditionDurations([critMind],[mind.id],'start').combatants[0];
}
assert.equal(mastermindOffGuard(critMind,mindTarget.id),false);
console.log('Mastermind identification: scoped off-guard, duration and negative outcomes passed.');
import {outwitSkillBonus} from '../src/lib/playerRules';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
const outwit:Combatant={...scholar,id:'outwit-ranger',className:'Ranger',rangerEdge:'outwit',huntedPreyId:mindTarget.id,ac:18,conditions:[]};
assert.equal(outwitSkillBonus(outwit,mindTarget.id,'deception'),2);
assert.equal(outwitSkillBonus(outwit,mindTarget.id,'intimidation'),2);
assert.equal(outwitSkillBonus(outwit,mindTarget.id,'stealth'),2);
assert.equal(outwitSkillBonus(outwit,mindTarget.id,'athletics'),0);
assert.equal(outwitSkillBonus(outwit,'other','deception'),0);
assert.equal(outwitSkillBonus({...outwit,className:'Rogue'},mindTarget.id,'deception'),0);
assert.equal(getEffectiveAC(outwit,mindTarget,[outwit,mindTarget],speedTiles).circumstanceBonus,1);
assert.equal(getEffectiveAC(outwit,{...mindTarget,id:'other'},[outwit,mindTarget],speedTiles).modifierTrace.some(t=>t.applied&&t.modifier.source==='Outwit'),false);
assert.equal(getEffectiveAC(outwit,mindTarget,[outwit,mindTarget],speedTiles,{extraCircumstanceAC:2}).circumstanceBonus,2);
assert.equal(getRecallSkillOptions(outwit,mindTarget).find(o=>o.id==='skill:arcana')?.modifier,4);
assert.equal(getRecallSkillOptions(outwit,{...mindTarget,id:'other'}).find(o=>o.id==='skill:arcana')?.modifier,2);
assert.equal(resolveCombatSkillCheck(outwit,'arcana',[{source:'Outwit',type:'circumstance',value:2},{source:'Aid',type:'circumstance',value:3}]).total,5);
console.log('Outwit: prey-specific AC, skill and Recall Knowledge typed stacking passed.');

 
// Powerful Fist: correct native and synthesized import dice; explicit
// imported weapon records retain their own damage data.
import {getClassFistDie} from '../src/lib/pf2eClassProgression';
assert.equal(getClassFistDie('Monk'),6);
assert.equal(getClassFistDie('Fighter'),4);
for(const level of [1,2,3]){
 const draft=createRecommendedDraft('Monk',level);
 const monk=buildCharacterSheetFromDraft({...draft,primaryWeaponId:'fist',secondaryWeaponId:'',attachCompanion:false});
 assert.ok(monk.feats.some(f=>f.name==='Powerful Fist'&&f.level===1));
 assert.equal(monk.weapons[0].damageDie,6);
 const ordinary=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',level),primaryWeaponId:'fist',secondaryWeaponId:'',attachCompanion:false});
 assert.equal(ordinary.weapons[0].damageDie,4);
 assert.ok(ordinary.weapons[0].traits.includes('Nonlethal'));
 for(const [cls,die] of [['Monk',6],['Fighter',4]] as const){
   const sheet=parsePathbuilderJson({build:{name:cls+' fist fixture',class:cls,level,ancestry:'Human',abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},proficiencies:{unarmed:2},weapons:[]}});
   assert.equal(sheet.weapons.find(w=>w.id==='wpn-fist')?.damageDie,die);
 }
}
console.log('Powerful Fist: class-specific baseline weapon die and native/import regressions passed.');

 
// Raging Intimidation: acquired class feat, trained grant and live action
// legality. Training is not required for the rage trait itself.
import {canDemoralizeWhileRaging,demoralizeHasIntimidatingGlare,ragingIntimidationGrantsGlare} from '../src/lib/playerRules';
const rageDraft=createRecommendedDraft('Barbarian',1);
const rageSheet=buildCharacterSheetFromDraft({...rageDraft,selectedFeats:['Raging Intimidation'],trainedSkills:['intimidation'],freeArchetypeFeats:[],attachCompanion:false});
assert.ok(rageSheet.feats.some(f=>f.name==='Raging Intimidation'));
assert.ok(rageSheet.feats.some(f=>f.name==='Intimidating Glare'));
const rageActor=initializeCombatants([rageSheet],speedEncounter,[]).find(c=>c.side==='pc');
assert.ok(rageActor);
const angry:Combatant={...rageActor,conditions:[{name:'Raging'}]};
assert.equal(canDemoralizeWhileRaging(angry),true);
assert.equal(ragingIntimidationGrantsGlare(angry),true);
assert.equal(demoralizeHasIntimidatingGlare(angry),true);
const noGlare={...angry,feats:angry.feats?.filter(f=>f.name!=='Intimidating Glare'),skillRanks:{...angry.skillRanks,intimidation:0 as const}};
assert.equal(canDemoralizeWhileRaging(noGlare),true);
assert.equal(demoralizeHasIntimidatingGlare(noGlare),false);
const noFeat={...angry,feats:[]};
assert.equal(canDemoralizeWhileRaging(noFeat),false);
assert.equal(canDemoralizeWhileRaging({...noFeat,conditions:[]}),true);
assert.equal(canDemoralizeWhileRaging({...angry,className:'Fighter'}),false);
console.log('Raging Intimidation: conditional Intimidating Glare and Demoralize eligibility regressions passed.');

 
// Monastic Weaponry: generic Flurry requirement only. Source-backed Staff
// trait is preserved in the native weapon catalog; other martial access and
// rank changes are not claimed by this scoped activity binding.
import {monkFlurryWeaponEligible} from '../src/lib/playerRules';
const staffMonk=buildCharacterSheetFromDraft({...createRecommendedDraft('Monk',1),selectedFeats:['Monastic Weaponry'],primaryWeaponId:'staff',secondaryWeaponId:'',attachCompanion:false});
const staffActor=initializeCombatants([staffMonk],speedEncounter,[]).find(c=>c.side==='pc');
assert.ok(staffActor);
const staff=staffActor.weapons[0];
assert.ok(staff.traits.some(t=>t.toLowerCase()==='monk'));
assert.equal(monkFlurryWeaponEligible(staffActor,staff),true);
assert.equal(monkFlurryWeaponEligible({...staffActor,feats:staffActor.feats?.filter(f=>f.name!=='Monastic Weaponry')},staff),false);
assert.equal(monkFlurryWeaponEligible(staffActor,{...staff,isRanged:true}),false);
assert.equal(monkFlurryWeaponEligible(staffActor,{...staff,traits:['finesse']}),false);
assert.equal(monkFlurryWeaponEligible(staffActor,{...staff,traits:['Unarmed']}),true);
assert.equal(monkFlurryWeaponEligible({...staffActor,className:'Fighter'},staff),false);
console.log('Monastic Weaponry: acquired feat and generic Flurry weapon eligibility regressions passed.');

// Dueling Parry: transactional activation, typed AC and hand loss.
import {duelingParryWeapon,duelingParryBonus} from '../src/lib/playerRules';
import {duelingParryRequest,initialCombatantSnapshot,executeBasicAction,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {applyEquipmentChange} from '../src/lib/rules/integration/equipmentActions';
const parrySheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',2),selectedFeats:['Dueling Parry'],primaryWeaponId:'rapier',secondaryWeaponId:'',shieldId:'none',attachCompanion:false});
const parrier=initializeCombatants([parrySheet],speedEncounter,[]).find(c=>c.side==='pc');
assert.ok(parrier);
assert.ok(duelingParryWeapon(parrier));
const parryStart=initialCombatantSnapshot([parrier]);
const parryReq=duelingParryRequest('test-parry',parrier.id);
const parried=executeBasicAction(parryStart,parryReq,0).state[0];
assert.equal(parried.actionsRemaining,parrier.actionsRemaining-1);
assert.equal(duelingParryBonus(parried),2);
assert.equal(getEffectiveAC(parried,null,[parried],speedTiles,{extraCircumstanceAC:2}).ac,getEffectiveAC(parrier,null,[parrier],speedTiles).ac+2);
assert.equal(duelingParryBonus(tickConditionDurations([parried],[parrier.id],'start').combatants[0]),0);
const stowed=applyEquipmentChange([parried],{id:'stow',type:'equipment.change',entityId:parrier.id,source:{id:'test',kind:'basic',name:'test'},data:{actionId:'basic:stow',kind:'weapon',weaponId:parrier.weapons[0].id}})[0];
assert.equal(duelingParryBonus(stowed),0);
assert.equal(stowed.conditions.some(c=>c.name==='Dueling Parry'),false);
for(const patch of [{shieldHeld:true},{heldWeaponHands:undefined},{feats:[]},{level:1}]){
 const p=previewBasicAction(initialCombatantSnapshot([{...parrier,...patch}]),parryReq);
 assert.ok(p.route==='resolver'&&!p.result.allowed);
}
console.log('Dueling Parry: activation, typed AC stacking, expiry and equipment invalidation regressions passed.');

// Sorcerous Potency: actual slot provenance, rank, single-type damage,
// degree scaling and non-duplication across packet components.
import {sorcerousPotency,addSorcerousPotency,scaleBasicPackets,scaleSpellAttackPackets} from '../src/lib/spellEffects';
const sorcerer=speedActor('Sorcerer',3);
assert.ok(sorcerer.sheet.feats.some(f=>f.name==='Sorcerous Potency'&&f.level===1));
assert.equal(sorcerousPotency(sorcerer.actor,'spontaneous',2),2);
assert.equal(sorcerousPotency(sorcerer.actor,'prepared',1),1);
for(const kind of ['cantrip','focus','innate','staff',undefined])assert.equal(sorcerousPotency(sorcerer.actor,kind,2),0);
assert.equal(sorcerousPotency({...sorcerer.actor,className:'Wizard'},'prepared',2),0);
const fire=[{type:'fire',amount:5},{type:'fire',amount:3}];
const empowered=addSorcerousPotency(fire,2);
assert.equal(empowered.reduce((n,p)=>n+p.amount,0),10);
assert.equal(fire.reduce((n,p)=>n+p.amount,0),8);
assert.equal(scaleSpellAttackPackets(empowered,'criticalSuccess').reduce((n,p)=>n+p.amount,0),20);
assert.deepEqual(scaleBasicPackets([{type:'fire',amount:10}],'success'),[{type:'fire',amount:5}]);
assert.deepEqual(addSorcerousPotency([{type:'fire',amount:5},{type:'cold',amount:3}],2),[{type:'fire',amount:5},{type:'cold',amount:3}]);
assert.deepEqual(addSorcerousPotency([{type:'fire',amount:3,precision:3}],2),[{type:'fire',amount:3,precision:3}]);
console.log('Sorcerous Potency: slot provenance, rank, initial damage and degree scaling regressions passed.');

// Cantrip Expansion: both native prepared and spontaneous profiles retain
// actual selected cantrips, not fabricated spell entries or a UI-only count.
import {cantripExpansionBonus,cantripLimit,buildCastOptions} from '../src/lib/spellcasting';
import {SPELL_POOL_BY_TRADITION} from '../src/lib/pf2eBuilderData';
for(const cls of ['Wizard','Sorcerer']){
 const draft=createRecommendedDraft(cls,2);
 const choices=SPELL_POOL_BY_TRADITION.arcane.cantrips.slice(0,7);
 // Choose the arcane Sorcerer bloodline when present; Wizard is always arcane.
 const sheet=buildCharacterSheetFromDraft({...draft,selectedFeats:['Cantrip Expansion'],selectedCantrips:choices,attachCompanion:false});
 assert.equal(cantripExpansionBonus(sheet),2);
 assert.equal(cantripLimit(sheet),7);
 assert.equal(buildCastOptions(sheet).filter(o=>o.kind==='cantrip').length,7);
 const ordinary=buildCharacterSheetFromDraft({...draft,selectedFeats:[],selectedCantrips:choices,attachCompanion:false});
 assert.equal(buildCastOptions(ordinary).filter(o=>o.kind==='cantrip').length,5);
 assert.equal(cantripExpansionBonus({...sheet,level:1}),0);
}
console.log('Cantrip Expansion: acquired feat capacity and prepared/spontaneous cast option regressions passed.');

// Thaumaturge L1–3: native acquisition and actual resolver check -> saved
// choice -> weapon damage plan -> single post-critical weakness settlement.
import {implementsEmpowerment,implementHeld,IMPLEMENT_HAND_ID,chooseExploit,strikeExploit,esotericLore} from '../src/lib/rules/integration/thaumaturge';
import {exploitRequest} from '../src/lib/rules/integration/thaumaturgeActions';
import {dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
for(const level of [1,2,3]){
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Thaumaturge',level),subclassName:'Amulet Implement',primaryWeaponId:'longsword',secondaryWeaponId:'',shieldId:'none',selectedFeats:[],attachCompanion:false});
 const actor=initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc')!;
 assert.ok(actor);
 assert.deepEqual(sheet.lores.find(l=>l.name==='Esoteric Lore'),esotericLore(level,sheet.attributes.cha));
 assert.equal(sheet.lores.find(l=>l.name==='Esoteric Lore')?.profRank,level>=3?4:2);
 assert.ok(sheet.feats.some(f=>f.name==='Dubious Knowledge'));
 assert.ok(implementHeld(actor));
 const weapon=actor.weapons.find(w=>w.id==='wpn-b-longsword')!;
 assert.ok(weapon);
 assert.equal(implementsEmpowerment(actor,weapon),2*weapon.damageDice);
 assert.equal(implementsEmpowerment({...actor,shieldHeld:true},weapon),0);
 assert.equal(implementsEmpowerment({...actor,className:'Fighter'},weapon),0);
 assert.equal(implementsEmpowerment({...actor,heldWeaponHands:{[weapon.id]:1}},weapon),0);
 assert.equal(implementsEmpowerment(actor,{...weapon,damageDice:2}),4);
 const enemy:Combatant={...actor,id:'thaum-target',name:'Fixture enemy',side:'enemy',className:undefined,sourceCharacterId:undefined,sourceEnemyId:'fixture-1',x:actor.x+1,conditions:[],reactionAvailable:false,weaknesses:[{type:'fire',value:5}],resistances:[],immunities:[],currentHp:100,maxHp:100};
 const ready:Combatant={...actor,actionsRemaining:3,conditions:[],reactionAvailable:true};
 const geometry={encounter:speedEncounter,tileMap:speedTiles,strike:{encounter:speedEncounter,tileMap:speedTiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:ready.id}};
 const req=exploitRequest('exploit-'+level,ready.id,enemy.id);
 const initial=initialCombatantSnapshot([ready,enemy]);
 const result=dispatchCombatAction(initial,req,0,geometry,{next:()=>0.99});
 assert.equal(result.route.route,'resolver');
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 const pending=result.snapshot.state[0];
 assert.equal(pending.exploitRound,1);
 assert.ok(pending.exploitPending?.choices.some(c=>c.mode==='mortal'&&c.amount===5));
 const stored=JSON.parse(JSON.stringify(pending)) as Combatant;
 const mortal=chooseExploit(stored,{mode:'mortal',type:'fire'});
 const personal=chooseExploit(stored,{mode:'personal',type:'personal antithesis'});
 assert.equal(chooseExploit(stored,{mode:'mortal',type:'cold'}),stored);
 assert.equal(strikeExploit(mortal,enemy,true)?.amount,5);
 assert.equal(strikeExploit(personal,enemy,true)?.amount,2+Math.floor(level/2));
 assert.equal(strikeExploit(mortal,enemy,false),undefined);
 const other={...enemy,id:'same-type'};
 assert.equal(strikeExploit(mortal,other,true)?.amount,5);
 assert.equal(strikeExploit(personal,other,true),undefined);
 assert.equal(strikeExploit(mortal,{...other,sourceEnemyId:'other-type'},true),undefined);
 const plainWeapon={...weapon,potency:0 as const,striking:0 as const,propertyRunes:[],damageSourceInventory:{materials:[],propertyRunesKnown:true as const}};
 assert.equal(strikeDamageSource(mortal,plainWeapon,{targetId:enemy.id,magicalLight:false})?.magical,true);
 assert.equal(strikeDamageSource(mortal,plainWeapon,{targetId:'unrelated',magicalLight:false})?.magical,false);
 const hit=planStrikeDamage(personal,enemy,weapon,[personal,enemy],1,false,false,false,undefined,()=>1);
 const noImplement=planStrikeDamage({...personal,heldWeaponHands:{[weapon.id]:1}},enemy,weapon,[personal,enemy],1,false,false,false,undefined,()=>1);
 assert.equal(hit.baseDmg-noImplement.baseDmg,2*weapon.damageDice);
 const crit=planStrikeDamage(personal,enemy,weapon,[personal,enemy],1,true,false,false,undefined,()=>1);
 const critStowed=planStrikeDamage({...personal,heldWeaponHands:{[weapon.id]:1}},enemy,weapon,[personal,enemy],1,true,false,false,undefined,()=>1);
 assert.equal(crit.baseDmg-critStowed.baseDmg,4*weapon.damageDice);
 assert.equal(resolveDamagePackets(enemy,[{type:'slashing',amount:10}],strikeExploit(mortal,enemy,true)).total,15);
 assert.equal(resolveDamagePackets(enemy,[{type:'slashing',amount:10},{type:'fire',amount:2}],strikeExploit(mortal,enemy,true)).total,17);
 const damage=applyCombatDamage([personal,enemy],{targetId:enemy.id,rawDamage:20,damageType:'slashing',isCrit:true,extra:{attackerId:personal.id,physicalAttack:true}},personal.id,()=>1);
 assert.equal(damage.damage,20+2+Math.floor(level/2));
 const repeat=previewBasicAction(result.snapshot,{...req,id:'again'},geometry);
 assert.ok(repeat.route==='resolver'&&!repeat.result.allowed);
 const stowedActor={...ready,heldWeaponHands:{[weapon.id]:1}};
 assert.ok(!implementHeld(stowedActor));
 const denied=previewBasicAction(initialCombatantSnapshot([stowedActor,enemy]),req,geometry);
 assert.ok(denied.route==='resolver'&&!denied.result.allowed);
 const failure=dispatchCombatAction(initial,req,0,geometry,{next:()=>0});
 assert.equal(failure.snapshot.state[0].exploitRound,1);
 assert.equal(failure.snapshot.state[0].exploitedVulnerability,undefined);
 assert.ok(failure.snapshot.state[0].conditions.some(c=>c.name==='Off-Guard'));
}
console.log('Thaumaturge: implement ownership, native Exploit Vulnerability receipt, saved choice, scoped damage and progression fixtures passed.');

import {wandDamageDice,wandBoostAvailable,diverseLoreQualified,exploitChoices} from '../src/lib/rules/integration/thaumaturge';
import {flingMagicRequest,chooseDiverseLore} from '../src/lib/rules/integration/thaumaturgeActions';
const wandSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Thaumaturge',3),subclassName:'Wand Implement (Fire)',primaryWeaponId:'longsword',secondaryWeaponId:'',shieldId:'none',selectedFeats:['Diverse Lore'],attachCompanion:false});
const wandActor:Combatant={...initializeCombatants([wandSheet],speedEncounter,[]).find(c=>c.side==='pc')!,actionsRemaining:3,conditions:[]};
assert.equal(wandActor.thaumaturgeImplement,'wand');
assert.equal(wandActor.thaumaturgeWandType,'fire');
assert.equal(wandDamageDice(1),3);
assert.equal(wandDamageDice(2),3);
assert.equal(wandDamageDice(3),4);
assert.ok(wandBoostAvailable(wandActor,1));
const wandEnemy:Combatant={...wandActor,id:'wand-target',name:'Wand target',side:'enemy',sourceCharacterId:undefined,sourceEnemyId:'wand-test',className:undefined,conditions:[],reactionAvailable:false,x:wandActor.x+1,maxHp:100,currentHp:100,weaknesses:[],resistances:[],immunities:[],saves:{fortitude:0,reflex:-20,will:0},recallKnowledgeDC:10};
const wandGeometry={encounter:speedEncounter,tileMap:speedTiles,strike:{encounter:speedEncounter,tileMap:speedTiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:wandActor.id}};
const wandInitial=initialCombatantSnapshot([wandActor,wandEnemy]);
const boosted=dispatchCombatAction(wandInitial,flingMagicRequest('boosted',wandActor.id,wandEnemy.id,true),0,wandGeometry,{next:()=>0.5});
assert.equal(boosted.route.route,'resolver');
assert.equal(boosted.snapshot.state[0].actionsRemaining,1);
assert.equal(boosted.snapshot.state[0].wandBoostReadyRound,3);
assert.equal(boosted.snapshot.state[0].attacksThisTurn,wandActor.attacksThisTurn);
// Constant .5 rolls give four d6 results of 4 and a critical failure save.
assert.equal(boosted.snapshot.state[1].currentHp,68);
const cooling={...boosted.snapshot.state[0],actionsRemaining:3};
const coolingSnapshot=initialCombatantSnapshot([cooling,wandEnemy]);
assert.equal(wandBoostAvailable(cooling,1),false);
assert.equal(wandBoostAvailable(cooling,2),false);
assert.equal(wandBoostAvailable(cooling,3),true);
const unavailable=previewBasicAction(coolingSnapshot,flingMagicRequest('too-soon',wandActor.id,wandEnemy.id,true),wandGeometry);
assert.ok(unavailable.route==='resolver'&&!unavailable.result.allowed);
const ordinary=dispatchCombatAction(coolingSnapshot,flingMagicRequest('ordinary',wandActor.id,wandEnemy.id,false),0,wandGeometry,{next:()=>0.5});
assert.equal(ordinary.snapshot.state[0].actionsRemaining,1);
assert.equal(ordinary.snapshot.state[0].wandBoostReadyRound,3);
assert.equal(ordinary.snapshot.state[1].currentHp,76);
assert.ok(wandSheet.feats.some(f=>f.name==='Diverse Lore'));
assert.equal(diverseLoreQualified(wandActor,'success',20,19),true);
assert.equal(diverseLoreQualified(wandActor,'failure',20,19),false);
assert.equal(diverseLoreQualified(wandActor,'success',18,19),false);
const recalled=dispatchCombatAction(wandInitial,exploitRequest('diverse',wandActor.id,wandEnemy.id),0,wandGeometry,{next:()=>0.99});
assert.ok(recalled.snapshot.state[0].diverseLorePending);
const diverseLoreChosen=chooseDiverseLore(recalled.snapshot.state,wandActor.id,'lowest_save');
assert.equal(diverseLoreChosen[0].diverseLorePending,undefined);
assert.equal(diverseLoreChosen[1].intel?.knownLowestSave,'reflex');
assert.equal(diverseLoreChosen[1].intel?.recalledFacts.length,1);
assert.equal(chooseDiverseLore(diverseLoreChosen,wandActor.id,'highest_save')[1].intel?.recalledFacts.length,1);
const tiedWeaknesses=[{type:'fire',value:5},{type:'cold',value:5}];
assert.equal(exploitChoices(1,'success',tiedWeaknesses).length,2);
assert.equal(exploitChoices(1,'criticalSuccess',tiedWeaknesses).length,3);
console.log('Wand and Diverse Lore: native activity, recharge, ordinary casts and one free information choice regressions passed.');

import {canReloadWeapon} from '../src/lib/playerRules';
const reloadWeapon:WeaponAttack={...wandActor.weapons[0],id:'hand-crossbow',name:'Hand Crossbow',isRanged:true,group:'crossbow',handsRequired:1,attackHands:1,reload:1,loaded:false};
const ammunitionFeat={id:'ammo-thaum',name:'Ammunition Thaumaturgy',category:'Class' as const,level:1,actions:'passive' as const,summary:'fixture',ruleStatus:'custom' as const};
const reloader:Combatant={...wandActor,weapons:[reloadWeapon],heldWeaponHands:{[reloadWeapon.id]:1,[IMPLEMENT_HAND_ID]:1},freeHands:0,feats:[ammunitionFeat]};
assert.equal(canReloadWeapon(reloader,reloadWeapon),true);
assert.equal(canReloadWeapon({...reloader,feats:[]},reloadWeapon),false);
assert.equal(canReloadWeapon({...reloader,className:'Fighter'},reloadWeapon),false);
const magicalSource={magical:true,ghostTouch:false,materials:[]};
assert.equal(resolveDamagePackets(shadow,[{type:'slashing',amount:20}],{mode:'personal',type:'personal antithesis',amount:3},magicalSource).total,18);
assert.equal(resolveDamagePackets(shadow,[{type:'slashing',amount:20}],undefined,magicalSource).total,15);

import {drinkChaliceRequest,chaliceCanDrain,expireChaliceTempHp} from '../src/lib/rules/integration/thaumaturgeActions';
for(const level of [1,2,3]){
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Thaumaturge',level),subclassName:'Chalice Implement',primaryWeaponId:'longsword',secondaryWeaponId:'',shieldId:'none',selectedFeats:[],attachCompanion:false});
 const actor:Combatant={...initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc')!,actionsRemaining:3,conditions:[],tempHp:0,maxHp:50,currentHp:10};
 assert.equal(actor.thaumaturgeImplement,'chalice');
 const ally:Combatant={...actor,id:'chalice-ally',name:'Chalice ally',className:'Fighter',x:actor.x+1,voidHealing:true};
 const geometry={encounter:speedEncounter,tileMap:speedTiles,strike:{encounter:speedEncounter,tileMap:speedTiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id}};
 const initial=initialCombatantSnapshot([actor,ally]);
 const sip=dispatchCombatAction(initial,drinkChaliceRequest('sip-'+level,actor.id,ally.id,'sip'),0,geometry,{next:()=>0.5});
 assert.equal(sip.route.route,'resolver');
 assert.equal(sip.snapshot.state[0].actionsRemaining,2);
 assert.equal(sip.snapshot.state[1].tempHp,3);
 assert.equal(sip.snapshot.state[1].currentHp,10);
 const repeat=previewBasicAction(sip.snapshot,drinkChaliceRequest('repeat-sip',actor.id,ally.id,'sip'),geometry);
 assert.ok(repeat.route==='resolver'&&!repeat.result.allowed);
 const afterAlly=expireChaliceTempHp(sip.snapshot.state[1],new Set([ally.id]));
 assert.equal(afterAlly.tempHp,3);
 const afterFirstEnd=expireChaliceTempHp(afterAlly,new Set([actor.id]));
 assert.equal(afterFirstEnd.tempHp,3);
 assert.equal(expireChaliceTempHp(afterFirstEnd,new Set([actor.id])).tempHp,0);
 const drain=dispatchCombatAction(initial,drinkChaliceRequest('drain-'+level,actor.id,ally.id,'drain'),0,geometry,{next:()=>0.5});
 assert.equal(drain.snapshot.state[1].currentHp,10+3*level);
 assert.equal(drain.snapshot.state[0].chaliceDrained,true);
 const spent=drain.snapshot.state[0];
 assert.equal(chaliceCanDrain(spent,100),false);
 assert.equal(chaliceCanDrain(spent,101),true);
 const nextGeometry={...geometry,strike:{...geometry.strike,round:2}};
 const second=dispatchCombatAction(initialCombatantSnapshot([{...spent,actionsRemaining:3},ally]),drinkChaliceRequest('sip-drained',actor.id,actor.id,'sip'),0,nextGeometry,{next:()=>0.5});
 assert.equal(second.snapshot.state[0].tempHp,3);
 assert.equal(chaliceCanDrain(second.snapshot.state[0],101),false);
 assert.equal(chaliceCanDrain(second.snapshot.state[0],102),true);
 const stowed=previewBasicAction(initialCombatantSnapshot([{...actor,heldWeaponHands:{}},ally]),drinkChaliceRequest('stowed',actor.id,ally.id,'sip'),geometry);
 assert.ok(stowed.route==='resolver'&&!stowed.result.allowed);
 const sick=previewBasicAction(initialCombatantSnapshot([actor,{...ally,conditions:[{name:'Sickened',value:1}]}]),drinkChaliceRequest('sick',actor.id,ally.id,'drain'),geometry);
 assert.ok(sick.route==='resolver'&&!sick.result.allowed);
}
console.log('Chalice: remastered sip, drain, void healing, source-clock expiry, frequency, and refill fixtures passed.');

import {thaumaturgeLanternLights,lanternActive} from '../src/lib/rules/integration/thaumaturge';
const lanternActor:Combatant={...wandActor,thaumaturgeImplement:'lantern',lanternLit:true};
assert.equal(lanternActive(lanternActor),true);
assert.equal(thaumaturgeLanternLights([lanternActor])[0].brightRadiusFt,20);
assert.equal(thaumaturgeLanternLights([lanternActor])[0].dimRadiusFt,40);
assert.equal(thaumaturgeLanternLights([{...lanternActor,heldWeaponHands:{}}]).length,0);
assert.equal(thaumaturgeLanternLights([{...lanternActor,lanternLit:false}]).length,0);
assert.equal(thaumaturgeLanternLights([{...lanternActor,defeated:true}]).length,0);
assert.equal(thaumaturgeLanternLights([{...lanternActor,x:9}])[0].x,9);

// Druid initial order acquisition: source-backed options, no extra class slot,
// fixed companion ownership and separate Voice of Nature selection.
for(const [sub,skill,feat,spells,kind] of [
 ['Animal Order','athletics','Animal Companion',['Heal Animal'],'animal_companion'],
 ['Leaf Order','diplomacy','Leshy Familiar',['Cornucopia'],'familiar'],
 ['Storm Order','acrobatics','Storm Born',['Tempest Surge'],undefined],
 ['Untamed Order','intimidation','Untamed Form',['Untamed Shift','Untamed Form'],undefined],
 ['Flame Order','acrobatics','Fire Lung',['Wildfire'],undefined],
 ['Stone Order','crafting','Steadying Stone',['Crushing Ground'],undefined],
 ['Wave Order','medicine','Shore Step',['Rising Surf'],undefined],
] as const) for(const level of [1,2,3]){
 const d=createRecommendedDraft('Druid',level);
 const pc=buildCharacterSheetFromDraft({...d,subclassName:sub,selectedFeats:[],trainedSkills:[],attachCompanion:false,companionKind:'eidolon',companionMature:true,druidVoiceOfNature:'Plant Empathy'});
 assert.ok(pc.skills[skill].profRank>=2,sub+' skill');
 assert.equal(pc.feats.filter(f=>f.name===feat&&f.slot==='Subclass grant').length,1);
 assert.ok(pc.feats.some(f=>f.name==='Plant Empathy'&&f.slot==='Voice of Nature grant'));
 assert.ok(pc.languages.includes('Wildsong'));
 assert.deepEqual(pc.focusSpells.map(s=>s.name),[...spells]);
 assert.ok(pc.focusSpells.every(s=>s.isFocus&&s.rank===Math.ceil(level/2)));
 assert.equal(pc.focusPointsMax,spells.length);
 assert.equal(pc.focusPointsCurrent,spells.length);
 assert.equal(pc.companions?.length??0,kind?1:0);
 if(kind){assert.equal(pc.companions?.[0].kind,kind);assert.ok(!pc.companions?.[0].isMature);}
 assert.equal(pc.spellcasters[0].slotsMax[1],level===1?2:3);
 assert.equal(pc.spellcasters[0].slotsMax[2]??0,level===3?2:0);
}

// Order spells: exact low-rank formulas, save degrees and action variants.
for(const level of [1,2,3]){
 const rank=Math.ceil(level/2);
 const tempest=resolveSpellEntry('Tempest Surge',1,'focus',level,true);
 assert.equal(tempest.damageFormula,rank+'d12');
 assert.equal(tempest.saveType,'reflex');
 assert.equal(validateSpellSaveOutcomes(tempest,level),undefined);
 for(const [degree,amount,clumsy] of [['criticalSuccess',0,false],['success',6,false],['failure',12,true],['criticalFailure',24,true]] as const){
   const result=resolveSpellSaveOutcome(tempest,degree,[{amount:12,type:'electricity'}],{casterId:'druid',targetId:'foe',casterLevel:level});
   assert.equal(result.packets.reduce((n,p)=>n+p.amount,0),amount);
   assert.equal(result.conditions.length,clumsy?1:0);
   if(clumsy){assert.equal(result.conditions[0].name,'Clumsy');assert.equal(result.conditions[0].value,2);assert.equal(result.conditions[0].expiresOnId,'druid');}
 }
 const heal=resolveSpellEntry('Heal Animal',1,'focus',level,true);
 assert.deepEqual(availableCastCosts(heal,level),[1,2]);
 const touch=resolveCastVariant(heal,1,level),ranged=resolveCastVariant(heal,2,level);
 assert.ok(touch.ok&&ranged.ok);
 assert.equal(touch.spell.rangeFt,5);assert.equal(touch.spell.healFormula,rank+'d8');
 assert.equal(ranged.spell.rangeFt,30);assert.equal(ranged.spell.healFormula,rank+'d8+'+rank*8);
 assert.equal(resolveCastVariant(heal,3,level).ok,false);
 for(const n of ['Cornucopia','Untamed Shift','Untamed Form','Wildfire','Crushing Ground','Rising Surf']){
   const manual=resolveSpellEntry(n,1,'focus',level,true);
   assert.equal(manual.manualOnly,true,n);
   assert.equal(manual.damageFormula,undefined,n);
   assert.equal(manual.healFormula,undefined,n);
 }
}

// Order Explorer uses a real level-2 slot and never grants another order's
// skill or initial focus spell. The Untamed Form feat itself is the exception.
for(const [initial,other,granted,focus,kind] of [
 ['Storm Order','Animal Order','Animal Companion',['Tempest Surge'],'animal_companion'],
 ['Animal Order','Leaf Order','Leshy Familiar',['Heal Animal'],'familiar'],
 ['Leaf Order','Animal Order','Animal Companion',['Cornucopia'],'animal_companion'],
 ['Wave Order','Untamed Order','Untamed Form',['Rising Surf','Untamed Form'],undefined],
 ['Untamed Order','Storm Order','Storm Born',['Untamed Shift','Untamed Form'],undefined],
] as const) for(const level of [2,3]){
 const d=createRecommendedDraft('Druid',level);
 const base={...d,subclassName:initial,selectedFeats:[],trainedSkills:[],attachCompanion:false};
 const original=buildCharacterSheetFromDraft(base);
 const pc=buildCharacterSheetFromDraft({...base,selectedFeats:['Order Explorer'],druidExploredOrder:other});
 assert.ok(pc.feats.some(f=>f.name==='Order Explorer'&&f.slot==='Class Feat 2'));
 assert.ok(pc.feats.some(f=>f.name===granted&&f.slot==='Order Explorer grant'&&f.level===2));
 assert.ok(pc.specials.includes(other));
 assert.deepEqual(pc.skills,original.skills);
 assert.deepEqual(pc.focusSpells.map(s=>s.name),[...focus]);
 assert.equal(pc.focusPointsMax,focus.length);
 if(kind)assert.ok(pc.companions?.some(c=>c.kind===kind));
 assert.equal(pc.companions?.length??0,(original.companions?.length??0)+(kind?1:0));
 const invalid=buildCharacterSheetFromDraft({...base,selectedFeats:['Order Explorer'],druidExploredOrder:initial});
 assert.ok(!invalid.feats.some(f=>f.name==='Order Explorer'));
 const forged=buildCharacterSheetFromDraft({...base,selectedFeats:[granted],druidExploredOrder:other});
 assert.ok(!forged.feats.some(f=>f.name===granted));
 const stale=buildCharacterSheetFromDraft({...base,druidExploredOrder:other});
 assert.deepEqual(stale.focusSpells.map(s=>s.name),original.focusSpells.map(s=>s.name));
}
{
 const d=createRecommendedDraft('Druid',1);
 const pc=buildCharacterSheetFromDraft({...d,subclassName:'Storm Order',selectedFeats:['Order Explorer'],druidExploredOrder:'Animal Order'});
 assert.ok(!pc.feats.some(f=>f.name==='Order Explorer'||f.name==='Animal Companion'));
 assert.equal(pc.companions?.length??0,0);
}

// Poison Resistance: level-scaled resistance competes rather than stacks,
// and its status save bonus requires an explicit poison effect trait.
for(const level of [2,3]){
 const d=createRecommendedDraft('Druid',level);
 const pc=buildCharacterSheetFromDraft({...d,subclassName:'Storm Order',selectedFeats:['Poison Resistance']});
 const actor=initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!;
 assert.ok(actor.feats?.some(f=>f.name==='Poison Resistance'));
 assert.equal(resolveDamagePackets(actor,[{type:'poison',amount:7}]).total,6);
 assert.equal(resolveDamagePackets({...actor,resistances:[{type:'poison',value:3}]},[{type:'poison',amount:7}]).total,4);
 assert.equal(resolveDamagePackets(actor,[{type:'fire',amount:7}]).total,7);
 assert.equal(resolveEffectSave(actor,'fortitude',['poison']).total,resolveEffectSave(actor,'fortitude',[]).total+1);
 assert.equal(resolveEffectSave(actor,'fortitude',['poison'],[{source:'other',type:'status',value:2}]).total,resolveEffectSave(actor,'fortitude',[]).total+2);
 assert.equal(resolveDamagePackets({...actor,feats:[]},[{type:'poison',amount:7}]).total,7);
}
// Flame Order: only persistent fire uses the reduced DC, including a
// properly acquired secondary-order feat; generic recovery is unchanged.
for(const [subclassName,selectedFeats,druidExploredOrder,expected] of [
 ['Flame Order',[],undefined,10],['Storm Order',['Order Explorer'],'Flame Order',10],['Storm Order',[],undefined,15],
] as const){
 const d=createRecommendedDraft('Druid',2);
 const pc=buildCharacterSheetFromDraft({...d,subclassName,selectedFeats:[...selectedFeats],druidExploredOrder});
 const actor=initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!;
 const ticks=planPersistentDamageTicks([{name:'Persistent Damage',damageFormula:'1',damageType:'fire'},{name:'Persistent Damage',damageFormula:'1',damageType:'bleed'}],()=>12,actor);
 assert.equal(ticks[0].recovery.dc,expected);assert.equal(ticks[0].recovery.success,expected===10);
 assert.equal(ticks[1].recovery.dc,15);assert.equal(ticks[1].recovery.success,false);
}

// Bloodline grants occupy a real repertoire entry, not an additional slot.
import { SORCERER_BLOODLINES, sorcererBloodline, sorcererGiftChoiceLimit } from '../src/lib/rules/spellcasting/sorcererAcquisition';
assert.equal(sorcererBloodline('Wizard','Imperial Bloodline'),undefined);
assert.equal(sorcererBloodline('Sorcerer','Elemental (Primal)'),undefined);
assert.equal(sorcererBloodline('Sorcerer','Imperial Bloodline')?.gifts[1],'Force Barrage');
for(const b of SORCERER_BLOODLINES) for(const level of [1,2,3]){
 const draft=createRecommendedDraft('Sorcerer',level);
 const pool=SPELL_POOL_BY_TRADITION[b.tradition];
 const sheet=buildCharacterSheetFromDraft({...draft,subclassName:b.label,selectedFeats:[],trainedSkills:[],
  selectedCantrips:[b.gifts[0],...pool.cantrips],selectedRank1Spells:[b.gifts[1],...pool.rank1],selectedRank2Spells:[b.gifts[2],...pool.rank2]});
 const sc=sheet.spellcasters[0];
 assert.equal(sc.tradition,b.tradition);
 assert.deepEqual(sc.slotsMax,level===1?{1:3}:level===2?{1:4}:{1:4,2:3});
 for(const skill of b.skills) assert.equal(sheet.skills[skill].profRank,2);
 for(const rank of [0,1,2]){
  const entries=sc.spells.filter(sp=>sp.rank===rank);
  if(rank>Math.ceil(level/2)){assert.equal(entries.length,0);continue;}
  assert.equal(entries.length,sorcererGiftChoiceLimit(level,rank)+1);
  assert.equal(entries.filter(sp=>sp.name.toLowerCase()===b.gifts[rank].toLowerCase()).length,1);
 }
 assert.equal(sheet.focusPointsMax,1);
 assert.equal(sheet.focusPointsCurrent,1);
 assert.equal(sheet.focusSpells.length,1);
 assert.equal(sheet.focusSpells[0].name.toLowerCase(),b.focus.toLowerCase());
 assert.equal(buildCastOptions(sheet).filter(o=>o.kind==='focus').length,1);
}
console.log('Sorcerer bloodline acquisition: explicit variants, grants, capacity and focus resources passed.');

// Signature choices are rank-specific, explicit, and tied to actual known spells.
const signatureDraft = {...createRecommendedDraft('Sorcerer',3),subclassName:'Imperial (Arcane)',selectedFeats:[],
 selectedRank1Spells:['Fear','Grease','Breathe Fire'],selectedRank2Spells:['Darkness','Acid Grip'],
 sorcererSignatureChoices:{1:'Force Barrage',2:'Darkness',3:'Fireball'}};
const signatureSheet = buildCharacterSheetFromDraft(signatureDraft);
assert.deepEqual(signatureSheet.spellcasters[0].signatureSpells,['Force Barrage','Darkness']);
const signatureOption = buildCastOptions(signatureSheet).find(o=>o.spell.name==='Force Barrage');
assert.deepEqual(signatureOption?.ranks.map(r=>r.rank),[1,2]);
assert.equal(signatureOption?.isSignature,true);
assert.deepEqual(buildCastOptions(signatureSheet).find(o=>o.spell.name==='Fear')?.ranks.map(r=>r.rank),[1]);
assert.equal(buildCharacterSheetFromDraft({...signatureDraft,level:2}).spellcasters[0].signatureSpells,undefined);
assert.deepEqual(buildCharacterSheetFromDraft({...signatureDraft,sorcererSignatureChoices:{1:'Darkness',2:'Fear'}}).spellcasters[0].signatureSpells,[]);
console.log('Sorcerer signature selection: rank, ownership, level gate, and higher-rank cast options passed.');

// Campaign advancement grants the bloodline spell rather than unrelated
// automatic repertoire choices; the player's elective choices stay pending.
import { applyPf2eLevelUp } from '../src/lib/campaigns/characterAdvancement';
import { createSeoni } from '../src/data/characterBuilder/iconics/roster/seoni';
const lowSorcerer=buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',1),subclassName:'Imperial (Arcane)',selectedFeats:[],selectedRank1Spells:['Fear','Grease']});
lowSorcerer.spellcasters[0].slotsUsed[1]=1;
const midSorcerer=applyPf2eLevelUp(lowSorcerer);
assert.equal(midSorcerer.level,2);
assert.equal(midSorcerer.spellcasters[0].slotsMax[1],4);
assert.equal(midSorcerer.spellcasters[0].slotsUsed[1],1);
assert.equal(midSorcerer.spellcasters[0].spells.filter(s=>s.rank===1).length,3);
const nextSorcerer=applyPf2eLevelUp(midSorcerer);
assert.equal(nextSorcerer.level,3);
assert.deepEqual(nextSorcerer.spellcasters[0].slotsMax,{1:4,2:3});
assert.equal(nextSorcerer.spellcasters[0].spells.filter(s=>s.rank===2).length,1);
assert.equal(nextSorcerer.spellcasters[0].spells.find(s=>s.rank===2)?.name,'Dispel Magic');
assert.ok(nextSorcerer.feats.some(f=>f.name==='Signature Spells'&&f.level===3));
assert.equal(nextSorcerer.spellcasters[0].slotsUsed[1],1);
assert.equal(nextSorcerer.focusSpells[0].rank,2);
const seoniSheet=createSeoni('2026-12-04T00:00:00Z');
assert.equal(seoniSheet.spellcasters[0].spells.filter(s=>s.rank===0).length,7);
assert.equal(seoniSheet.spellcasters[0].spells.filter(s=>s.rank===1).length,4);
const nextSeoni=applyPf2eLevelUp(seoniSheet);
assert.equal(nextSeoni.spellcasters[0].spells.filter(s=>s.rank===2).length,3);
assert.ok(nextSeoni.spellcasters[0].spells.some(s=>s.rank===2&&s.name==='Dispel Magic'));
console.log('Sorcerer progression: mandatory gift, retained expenditure, elective capacity and iconic repertoire passed.');

// Real cast options and resource planning for the six explicit elemental influences.
import { planCastExecution as planElementalToss } from '../src/lib/rules/integration/spellCastResources';
for(const [element,type] of [['Air','slashing'],['Earth','bludgeoning'],['Fire','fire'],['Metal','piercing'],['Water','bludgeoning'],['Wood','bludgeoning']]){
 for(const level of [1,3]){
  const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',level),subclassName:`Elemental — ${element} (Primal)`,selectedFeats:[]});
  const option=buildCastOptions(sheet).find(o=>o.kind==='focus')!;
  assert.equal(option.spell.name,'Elemental Toss');
  assert.equal(option.spell.actions,1);
  assert.equal(option.spell.damageType,type);
  assert.equal(option.spell.damageFormula,`${Math.ceil(level/2)}d8`);
  assert.equal(option.spell.isSpellAttack,true);
  assert.equal(option.spell.manualOnly,false);
  const plan=planElementalToss(sheet,{actorId:sheet.id,optionKey:option.key,rank:Math.ceil(level/2),actionCost:1});
  assert.ok(plan.ok);
  if(plan.ok){assert.equal(plan.resources.focusPointsCurrent,0);assert.equal(plan.resources.spellcasters,undefined);}
  assert.equal(planElementalToss({...sheet,focusPointsCurrent:0},{actorId:sheet.id,optionKey:option.key,rank:Math.ceil(level/2),actionCost:1}).ok,false);
  assert.equal(buildCastOptions({...sheet,subclass:'Elemental (Primal)'}).find(o=>o.kind==='focus')?.spell.manualOnly,true);
 }
}
console.log('Elemental Toss: six influences, rank scaling, resource debit and unknown influence passed.');

import {bloodMagicChoices,bloodMagicEligible,settleBloodMagicModifier} from '../src/lib/rules/integration/sorcererBloodMagic';
import {liveCompiledModifiers,tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
const bloodSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',3),subclassName:'Aberrant (Occult)',selectedFeats:[]});
const bloodOrigin=initializeCombatants([bloodSheet],speedEncounter,[]).find(c=>c.side==='pc')!;
const bloodTarget={...bloodOrigin,id:'blood-magic-target',side:'enemy' as const,compiledEffects:undefined};
const bloodSpell=bloodOrigin.spellcasters![0].spells.find(s=>s.name==='Phantom Pain')!;
const bloodCast={spell:bloodSpell,castKind:'spontaneous' as const,casterIndex:0};
const bloodClock={encounterId:'blood-magic-encounter',turnOwnerId:bloodOrigin.id,applicationId:'blood-magic-cast-1'};
assert.equal(bloodMagicEligible(bloodOrigin,bloodCast),true);
assert.equal(bloodMagicEligible(bloodOrigin,{...bloodCast,castKind:'staff'}),false);
assert.equal(bloodMagicEligible(bloodOrigin,{...bloodCast,spell:{...bloodSpell,isCantrip:true}}),false);
assert.equal(bloodMagicChoices(bloodOrigin,bloodCast).length,2);
const settleBlood=(degree:'success'|'failure',id='aberrant-target',completed=true)=>settleBloodMagicModifier([bloodOrigin,bloodTarget],bloodOrigin.id,bloodTarget.id,bloodCast,id,{kind:'save',degree,completed},bloodClock);
assert.equal(liveCompiledModifiers(settleBlood('success')[1],'will').length,0);
assert.equal(liveCompiledModifiers(settleBlood('failure')[1],'will')[0]?.value,-1);
assert.equal(liveCompiledModifiers(settleBlood('failure','aberrant-target',false)[1],'will').length,0);
assert.equal(liveCompiledModifiers(settleBlood('success','aberrant-self')[0],'will')[0]?.value,2);
assert.equal(liveCompiledModifiers(settleBlood('failure','imperial-ac')[0],'ac').length,0);
const affected=settleBlood('failure')[1];
assert.equal(liveCompiledModifiers(tickLiveCompiledEffects(affected,[bloodTarget.id],'start'),'will').length,1);
assert.equal(liveCompiledModifiers(tickLiveCompiledEffects(affected,[bloodOrigin.id],'start'),'will').length,0);
console.log('Blood Magic: authoritative spell kind, explicit choice, save outcome, disruption and origin expiry passed.');

 // Scoundrel Feint is source and target scoped, only for melee attacks, and
 // expires at the owner's next end turn (not the target's or an ally's).
 import {recordScoundrelFeint} from '../src/lib/playerRules';
 const scoundrel:Combatant={...mind,id:'scoundrel',playerSubclass:'Scoundrel',sourceScopedEffects:[]};
 const feintTarget:Combatant={...mindTarget,x:7,y:7};
 const feintAlly:Combatant={...scoundrel,id:'feint-ally',playerSubclass:'Thief'};
 const feintSuccess=recordScoundrelFeint(scoundrel,feintTarget.id,'success');
 const feintAC=(owner:Combatant,attacker:Combatant,ranged:boolean,t:Combatant=feintTarget)=>getEffectiveAC(t,attacker,[t,owner,feintAlly],speedTiles,{ranged}).isOffGuard;
 assert.equal(feintAC(feintSuccess,feintSuccess,false),true);
 assert.equal(feintAC(feintSuccess,feintSuccess,true),false);
 assert.equal(feintAC(feintSuccess,feintAlly,false),false);
 assert.equal(feintAC(feintSuccess,feintSuccess,false,{...feintTarget,id:'different'}),false);
 assert.equal(recordScoundrelFeint(scoundrel,feintTarget.id,'failure'),scoundrel);
 assert.equal(recordScoundrelFeint(feintAlly,feintTarget.id,'success'),feintAlly);
 let feintCrit=recordScoundrelFeint(scoundrel,feintTarget.id,'criticalSuccess');
 feintCrit=recordScoundrelFeint(feintCrit,feintTarget.id,'success');
 feintCrit=JSON.parse(JSON.stringify(feintCrit));
 assert.equal(feintAC(feintCrit,feintAlly,false),true);
 assert.equal(feintAC(feintCrit,feintAlly,true),false);
 feintCrit=tickConditionDurations([feintCrit],[feintAlly.id],'end').combatants[0];
 assert.equal(feintAC(feintCrit,feintAlly,false),true);
 feintCrit=tickConditionDurations([feintCrit],[scoundrel.id],'end').combatants[0];
 assert.equal(feintAC(feintCrit,feintAlly,false),true);
 feintCrit=tickConditionDurations([feintCrit],[scoundrel.id],'end').combatants[0];
 assert.equal(feintAC(feintCrit,feintAlly,false),false);
 console.log('Scoundrel Feint: melee-only, independent source/target clocks and critical ally coverage passed.');

 // Regression using actual native builder racket labels and combat initialization.
 import {rogueSneakAttackWeaponEligible} from '../src/lib/rules/integration/sneakAttack';
 for(const level of [1,2,3]){
  const nativeRogue=(racket:string,armorId='breastplate')=>{
   const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Rogue',level),subclassName:racket,primaryWeaponId:'scimitar',armorId,selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
   const actor=initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc');
   assert.ok(actor);return {sheet,actor};
  };
  const nativeRuffian=nativeRogue('Ruffian Racket'),nativeThief=nativeRogue('Thief Racket');
  const scimitar=nativeRuffian.actor.weapons[0];
  assert.equal(scimitar.weaponCategory,'martial');
  assert.equal(rogueSneakAttackWeaponEligible(nativeRuffian.actor,scimitar,6),true);
  assert.equal(rogueSneakAttackWeaponEligible(nativeThief.actor,scimitar,6),false);
  assert.equal(nativeRuffian.sheet.ac-nativeThief.sheet.ac,level+2);
  assert.equal(nativeRogue('Ruffian Racket','full_plate').sheet.ac,nativeRogue('Thief Racket','full_plate').sheet.ac);
  const nativeMind=nativeRogue('Mastermind Racket').actor;
  assert.equal(mastermindOffGuard(recordMastermindIdentification(nativeMind,feintTarget.id,'success'),feintTarget.id),true);
  const nativeScoundrel=nativeRogue('Scoundrel Racket').actor;
  assert.notEqual(recordScoundrelFeint(nativeScoundrel,feintTarget.id,'success'),nativeScoundrel);
 }
 console.log('Native Rogue racket labels, category projection, medium armor and scoped feature activation passed.');

 // Native Rogue skill grants and explicit increase history (not arbitrary
 // expert ranks from the generic class-auto-skill shortcut).
 import {builderLockedSkills,builderFreeSkillBudget,rogueKeyAbilities} from '../src/lib/pf2eBuilderData';
 const rogueDraft={...createRecommendedDraft('Rogue',3),trainedSkills:[] as import('../src/types/pf2e').SkillKey[],rogueSkillIncreases:[] as import('../src/types/pf2e').SkillKey[],selectedFeats:[]};
 for(const [racket,grants] of [['Thief Racket',['thievery']],['Ruffian Racket',['intimidation']],['Scoundrel Racket',['deception','diplomacy']],['Mastermind Racket',['society','religion']]] as const){
  const draft={...rogueDraft,subclassName:racket,rogueMastermindSkill:'religion' as const};
  const sheet=buildCharacterSheetFromDraft(draft);
  assert.equal(sheet.skills.stealth.profRank,2);
  for(const skill of grants)assert.equal(sheet.skills[skill].profRank,2);
  assert.ok(grants.every(skill=>builderLockedSkills(draft).has(skill)));
 }
 const chosen={...rogueDraft,subclassName:'Thief Racket',rogueSkillIncreases:['stealth','stealth'] as const};
 const oneUpgrade=buildCharacterSheetFromDraft({...chosen,rogueSkillIncreases:[...chosen.rogueSkillIncreases]});
 assert.equal(oneUpgrade.skills.stealth.profRank,4);
 assert.equal(oneUpgrade.skills.thievery.profRank,2);
 const twoUpgrades=buildCharacterSheetFromDraft({...chosen,rogueSkillIncreases:['stealth','thievery']});
 assert.equal(twoUpgrades.skills.stealth.profRank,4);
 assert.equal(twoUpgrades.skills.thievery.profRank,4);
 const untrainedUpgrade=buildCharacterSheetFromDraft({...rogueDraft,subclassName:'Thief Racket',rogueSkillIncreases:['occultism','occultism']});
 assert.equal(untrainedUpgrade.skills.occultism.profRank,4);
 assert.deepEqual(rogueKeyAbilities('Thief Racket'),['dex']);
 assert.deepEqual(rogueKeyAbilities('Ruffian Racket'),['dex','str']);
 assert.deepEqual(rogueKeyAbilities('Scoundrel Racket'),['dex','cha']);
 assert.deepEqual(rogueKeyAbilities('Mastermind Racket'),['dex','int']);
 assert.equal(buildCharacterSheetFromDraft({...rogueDraft,keyAbility:'str',subclassName:'Thief Racket'}).keyAbility,'dex');
 assert.equal(builderFreeSkillBudget(rogueDraft,0)-builderFreeSkillBudget(rogueDraft,-1),1);
 console.log('Native Rogue key ability, racket skill training and explicit skill increases passed.');

import {applyDistractingFeint} from '../src/lib/playerRules';
import {resolveCombatPerceptionCheck,resolveCombatPerceptionDC,resolveEffectiveSave} from '../src/lib/rules/combat/statistics';
{
 const feat={id:'distracting-feint',name:'Distracting Feint',level:2,category:'Class' as const,summary:'',ruleStatus:'resolved' as const};
 const owner:Combatant={...mind,level:2,playerSubclass:'Scoundrel',feats:[feat]};
 const target:Combatant={...mindTarget,conditions:[]};
 const affected=applyDistractingFeint(owner,target,'success');
 const perception=(c:Combatant)=>resolveCombatPerceptionCheck(c,{}).total;
 const reflex=(c:Combatant)=>resolveEffectiveSave(c,'reflex').total;
 assert.equal(perception(affected),perception(target)-2);
 assert.equal(reflex(affected),reflex(target)-2);
 assert.equal(resolveCombatPerceptionDC(affected).dc,resolveCombatPerceptionDC(target).dc);
 assert.equal(resolveEffectiveSave(affected,'will').total,resolveEffectiveSave(target,'will').total);
 assert.equal(resolveEffectiveSave(affected,'reflex',[{source:'test',type:'circumstance',value:-3}]).total,reflex(target)-3);
 assert.equal(applyDistractingFeint(owner,target,'failure'),target);
 assert.equal(applyDistractingFeint({...owner,level:1},target,'success'),target);
 assert.equal(applyDistractingFeint({...owner,feats:[]},target,'success'),target);
 assert.equal(applyDistractingFeint({...owner,playerSubclass:'Thief'},target,'success'),target);
 const other={...owner,id:'second-scoundrel'};
 let overlap=applyDistractingFeint(other,affected,'criticalSuccess');
 assert.equal(reflex(overlap),reflex(target)-2);
 for(let i=0;i<2;i++)overlap=tickConditionDurations([overlap],[owner.id],'end').combatants[0];
 assert.equal(reflex(overlap),reflex(target)-2);
 for(let i=0;i<2;i++)overlap=tickConditionDurations([overlap],[other.id],'end').combatants[0];
 assert.equal(reflex(overlap),reflex(target));
 console.log('Distracting Feint: typed penalties, ownership, expiry, overlap and unaffected DCs passed.');
}

import {scoundrelCanStepAfterFeint} from '../src/lib/playerRules';
import {scoundrelStepOptions,settleScoundrelStep} from '../src/lib/rules/integration/groundMovement';
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Rogue',2),subclassName:'Scoundrel Racket',primaryWeaponId:'rapier',secondaryWeaponId:'',shieldId:'none',attachCompanion:false});
 const native=initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc')!;
 const actor:Combatant={...native,x:3,y:1,actionsRemaining:0,attacksThisTurn:2,quickenedAction:true,conditions:[{name:'Taking Cover'}]};
 const geometry={encounter:speedEncounter,tileMap:speedTiles,strike:{turnOwnerId:actor.id} as import('../src/lib/rules/integration/atomicStrike').StrikeGeometry};
 assert.equal(scoundrelCanStepAfterFeint(actor),true);
 const choices=scoundrelStepOptions([actor],actor.id,geometry);
 assert.ok(choices.length>0);
 const east=choices.find(p=>p.x===4&&p.y===1)!;assert.ok(east);
 assert.ok(east.suppressReactions);
 const moved=settleScoundrelStep([actor],actor.id,east.x,east.y,geometry)[0];
 assert.equal(moved.x,4);assert.equal(moved.actionsRemaining,0);assert.equal(moved.attacksThisTurn,2);assert.equal(moved.quickenedAction,true);
 assert.equal(moved.conditions.some(c=>c.name==='Taking Cover'),false);
 assert.equal(scoundrelStepOptions([{...actor,heldWeaponHands:{}}],actor.id,geometry).length,0);
 assert.equal(scoundrelStepOptions([{...actor,playerSubclass:'Thief'}],actor.id,geometry).length,0);
 assert.equal(scoundrelStepOptions([{...actor,conditions:[{name:'Immobilized'}]}],actor.id,geometry).length,0);
 assert.equal(scoundrelStepOptions([actor],actor.id,{...geometry,strike:{...geometry.strike,turnOwnerId:'other'}}).length,0);
 const hazard=new Map(speedTiles);hazard.set('4,1',{x:4,y:1,terrain:'hazard'});
 assert.equal(scoundrelStepOptions([actor],actor.id,{...geometry,tileMap:hazard}).some(p=>p.x===4&&p.y===1),false);
 console.log('Scoundrel free Step: held weapon, own turn, no resource debit, restrictions and supported destinations.');
}

import {recordBasicFeint,recordTumbleBehind,feintAttackOffGuard,consumeFeintAttackEffects} from '../src/lib/rules/integration/feintAttackEffects';
{
 const rogue:Combatant={...scoundrel,id:'feint-test',playerSubclass:'Thief',sourceScopedEffects:[],feats:[{id:'tumble-behind',name:'Tumble Behind',category:'Class',level:1,summary:'',ruleStatus:'resolved'}]};
 const foe={...feintTarget,id:'feint-foe'};
 const ally={...rogue,id:'ally'};
 const basic=recordBasicFeint(rogue,foe.id,'success');
 assert.equal(feintAttackOffGuard(foe,basic,true),true);
 assert.equal(feintAttackOffGuard(foe,basic,false),false);
 assert.equal(feintAttackOffGuard(foe,ally,true),false);
 assert.equal(feintAttackOffGuard(foe,consumeFeintAttackEffects(basic,'other',true),true),true);
 assert.equal(feintAttackOffGuard(foe,consumeFeintAttackEffects(basic,foe.id,false),true),true);
 assert.equal(feintAttackOffGuard(foe,consumeFeintAttackEffects(basic,foe.id,true),true),false);
 const crit=recordBasicFeint(basic,foe.id,'criticalSuccess');
 assert.equal(feintAttackOffGuard(foe,consumeFeintAttackEffects(crit,foe.id,true),true),true);
 const fail=recordBasicFeint(rogue,foe.id,'criticalFailure');
 assert.equal(feintAttackOffGuard(fail,foe,true),true);
 assert.equal(feintAttackOffGuard(fail,foe,false),false);
 const tumble=recordTumbleBehind(basic,foe.id,'success');
 assert.equal(feintAttackOffGuard(foe,tumble,false),true);
 assert.equal(feintAttackOffGuard(foe,consumeFeintAttackEffects(tumble,foe.id,false),true),true);
 assert.equal(feintAttackOffGuard(foe,consumeFeintAttackEffects(tumble,'other',false),false),false);
 assert.equal(feintAttackOffGuard(foe,recordTumbleBehind({...rogue,feats:[]},foe.id,'success'),false),false);
 assert.equal(feintAttackOffGuard(foe,recordTumbleBehind(rogue,foe.id,'failure'),false),false);
 assert.equal(feintAttackOffGuard(foe,tickConditionDurations([tumble],[rogue.id],'end').combatants[0],true),false);
 console.log('Feint and Tumble Behind: distinct clocks, exact owner and target, melee versus ranged, independent consumption.');
}

import {ownsOverextendingFeint,recordOverextendingFeint,overextendingFeintPenalty,consumeOverextendingFeint} from '../src/lib/rules/integration/feintAttackEffects';
{
 const owner:Combatant={...scoundrel,id:'overextend',skillRanks:{...scoundrel.skillRanks,deception:2},sourceScopedEffects:[],feats:[{id:'overextend',name:'Overextending Feint',category:'Class',level:1,summary:'',ruleStatus:'resolved'}]};
 const foe={...feintTarget,id:'overextended-foe'};
 assert.equal(ownsOverextendingFeint(owner),true);
 let marked=recordOverextendingFeint(owner,foe.id,'success');
 assert.equal(overextendingFeintPenalty(foe,marked),-2);
 assert.equal(overextendingFeintPenalty({...foe,id:'other'},marked),0);
 assert.equal(overextendingFeintPenalty(foe,consumeOverextendingFeint(marked,'other')),-2);
 assert.equal(overextendingFeintPenalty(foe,consumeOverextendingFeint(marked,foe.id)),0);
 marked=recordOverextendingFeint(marked,foe.id,'criticalSuccess');
 assert.equal(overextendingFeintPenalty(foe,consumeOverextendingFeint(marked,foe.id)),-2);
 assert.equal(overextendingFeintPenalty(foe,tickConditionDurations([marked],[owner.id],'end').combatants[0]),-2);
 assert.equal(overextendingFeintPenalty(foe,tickConditionDurations([marked],[foe.id],'end').combatants[0]),0);
 assert.equal(overextendingFeintPenalty(foe,recordOverextendingFeint({...owner,skillRanks:{...owner.skillRanks,deception:0}},foe.id,'success')),0);
 assert.equal(feintAttackOffGuard(foe,marked,true),false);
 console.log('Overextending Feint: alternate outcome, scoped typed attack penalty, opponent clock, consumption and ownership.');
}


// Trap Finder must not leak into generic saves, passive DCs, initiative or hazards.
{
 const feat={id:'trap-finder',name:'Trap Finder',level:1,category:'Class' as const,summary:'',ruleStatus:'resolved' as const};
 const base:Combatant={...mind,conditions:[],feats:[]};
 const finder:Combatant={...base,feats:[feat]};
 assert.equal(resolveCombatPerceptionCheck(finder,{findingTrap:true}).total,resolveCombatPerceptionCheck(base,{}).total+1);
 assert.equal(resolveCombatPerceptionCheck(finder,{findingTrap:true,initiative:true}).total,resolveCombatPerceptionCheck(base,{initiative:true}).total);
 assert.equal(resolveCombatPerceptionCheck(finder,{}).total,resolveCombatPerceptionCheck(base,{}).total);
 assert.equal(resolveCombatPerceptionDC(finder).dc,resolveCombatPerceptionDC(base).dc);
 assert.equal(resolveEffectiveSave(finder,'reflex',[],['trap']).total,resolveEffectiveSave(base,'reflex').total+1);
 assert.equal(resolveEffectiveSave(finder,'reflex',[],['environmental']).total,resolveEffectiveSave(base,'reflex').total);
 assert.equal(resolveEffectiveSave(finder,'reflex',[{source:'cover',type:'circumstance',value:2}],['trap']).total,resolveEffectiveSave(base,'reflex').total+2);
 assert.equal(resolveEffectiveSave({...finder,level:0},'reflex',[],['trap']).total,resolveEffectiveSave({...base,level:0},'reflex').total);
 console.log('Trap Finder: contextual checks, trap saves, stacking and ownership passed.');
}
