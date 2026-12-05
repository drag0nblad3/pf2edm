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
const plain:WeaponAttack={...fist,potency:0,striking:0,propertyRunes:[],damageSourceInventory:{materials:[],propertyRunesKnown:true}};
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
assert.equal(isOffGuardAgainst(defender,left,field).offGuard,false);
assert.equal(isOffGuardAgainst(defender,right,field).offGuard,true);
assert.equal(isOffGuardAgainst({...defender,level:2},left,field).offGuard,true);
assert.equal(getEffectiveAC(defender,left,field,speedTiles).isOffGuard,false);
assert.equal(getEffectiveAC(defender,right,field,speedTiles).isOffGuard,true);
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
