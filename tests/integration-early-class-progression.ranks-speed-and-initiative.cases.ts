import assert from 'node:assert/strict';
import {classifyImportedFeat as scoutFeat} from '../src/lib/pf2eCompendium';
import {jumpLandSpeed} from '../src/lib/rules/combat/jumping';
import {createRecommendedDraft, buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {parsePathbuilderJson, sliceCharacterFromBlueprint} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CharacterSheet, CombatEncounterData} from '../src/types/pf2e';
import {buildTileMap} from '../src/lib/rules/combat/gridGeometry';
import {computeReachableCells,nativeClassLandSpeedBonus,movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import type {Combatant} from '../src/types/pf2e';
import {strikeDamageSource,mysticStrikeIsMagical} from '../src/lib/rules/integration/strikeDamageSource';
import {resolveReviewedMonsterDamage,monsterDamageRevision} from '../src/lib/rules/imports/monsterDamageDefenses';
import type {WeaponAttack} from '../src/types/pf2e';
import {isFlankedBy,isOffGuardAgainst,getEffectiveAC} from '../src/lib/rules/combat/statistics';
import {surpriseAttackApplies} from '../src/lib/rules/combat/statistics';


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
export const rank = (sheet: CharacterSheet, stat: Stat) => {
  if (stat === 'perception') return sheet.perception - sheet.attributes.wis - sheet.level;
  return sheet.saves[stat] - sheet.attributes[stat === 'fortitude' ? 'con' : stat === 'reflex' ? 'dex' : 'wis'] - sheet.level;
};
export const encounter: CombatEncounterData = {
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
export const speedEncounter={...encounter,gridWidth:24,gridHeight:4};
export const speedTiles=buildTileMap(speedEncounter.terrainTiles);
export function speedActor(className:string,level:number,armorId?:string){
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
export const monk=speedActor('Monk',3,'unarmored');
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
const monk2=speedActor('Monk',2,'unarmored');
const monk3=speedActor('Monk',3,'unarmored');
assert.equal(monk2.sheet.feats.some(f=>f.name==='Mystic Strikes'),false);
assert.equal(monk3.sheet.feats.some(f=>f.name==='Mystic Strikes'),true);
export const fist=monk3.actor.weapons.find(w=>w.traits.some(t=>t.toLowerCase()==='unarmed'));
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
// Mystic Strikes makes all of the Monk's unarmed attacks magical, ranged ones
// included (#1092).
assert.deepEqual(strikeDamageSource(monk3.actor,{...plain,isRanged:true}),{magical:true});
export const shadow={id:'shadow',side:'enemy' as const,sourceEnemyId:'shadow-placement',monsterSaveRoot:{parentId:'pathfinder-monster-core:VotlWUsFKdOrHWF6',actorId:'shadow',placementId:'shadow-placement',revision:monsterDamageRevision},weaknesses:[],resistances:[],immunities:[],hasPrecisionImmunity:false,voidHealing:false} as unknown as Combatant;
export const packets=[{type:'bludgeoning',amount:20}];
assert.equal(resolveReviewedMonsterDamage(shadow,packets,strikeDamageSource(monk2.actor,plain,{magicalLight:false}))?.total,10);
assert.equal(resolveReviewedMonsterDamage(shadow,packets,strikeDamageSource(monk3.actor,plain,{magicalLight:false}))?.total,15);
console.log('Mystic Strikes: acquisition, actual weapon scope and Shadow damage mitigation regressions passed.');

 
// Deny Advantage: per-attacker level comparison, not a global removal of
// Off-Guard or of the creature's ability to assist a higher-level flanker.
const rogue2=speedActor('Rogue',2),rogue3=speedActor('Rogue',3);
assert.equal(rogue2.sheet.feats.some(f=>f.name==='Deny Advantage'),false);
assert.equal(rogue3.sheet.feats.some(f=>f.name==='Deny Advantage'),true);
const defender:Combatant={...rogue3.actor,x:5,y:1,zFt:0,conditions:[]};
export const left:Combatant={...monk3.actor,id:'left',side:'enemy',x:4,y:1,zFt:0,conditions:[],level:3,weapons:[plain]};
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
assert.equal(rogue3.sheet.feats.find(f=>f.name==='Surprise Attack')?.publishedFeatSourceId,'class-features:w6rMqmGzhUahdnA7');
assert.equal(rogue3.actor.feats?.find(f=>f.name==='Surprise Attack')?.publishedFeatSourceId,'class-features:w6rMqmGzhUahdnA7');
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

// Solo Dancer does not depend on Performance being chosen for initiative,
// and its round-one benefit survives the later creature's first turn.
{
 const {sheet,actor}=speedActor('Fighter',4);
 const root=scoutFeat('Fan Dancer Dedication','Archetype',2);
 const solo={...scoutFeat('Solo Dancer','Skill',4),category:'Skill' as const,slot:'Skill Feat 4'};
 const dancer:Combatant={...actor,id:'dancer',x:1,y:1,level:4,initiative:18,initiativeStatistic:'perception',firstRoundActive:true,firstTurnStarted:true,conditions:[],feats:[root,solo],skillRanks:{performance:4}};
 const later:Combatant={...left,id:'later',x:5,y:1,initiative:17,firstRoundActive:true,firstTurnStarted:false,conditions:[]};
 const offGuard=(a:Combatant,t:Combatant,order:Combatant[]=[a,t])=>isOffGuardAgainst(t,a,order).offGuard;
 assert.equal(offGuard(dancer,later),true);
 assert.equal(offGuard(dancer,{...later,firstTurnStarted:true}),true);
 assert.equal(offGuard({...dancer,initiativeStatistic:'performance'},later),true);
 assert.equal(offGuard(dancer,{...later,initiative:19},[{...later,initiative:19},dancer]),false);
 assert.equal(offGuard(dancer,{...later,initiative:18},[{...later,initiative:18},dancer]),false);
 assert.equal(offGuard(dancer,{...later,initiative:18}),true);
 assert.equal(offGuard({...dancer,firstRoundActive:false},later),false);
 assert.equal(offGuard(dancer,{...later,firstRoundActive:false}),false);
 assert.equal(offGuard(dancer,later,[dancer]),false);
 for(const invalid of [{...dancer,level:3},{...dancer,skillRanks:{performance:2 as const}},{...dancer,feats:[solo]},{...dancer,feats:[root,solo,solo]},{...dancer,feats:[root,{...solo,publishedFeatSourceId:'feats:forged',sourceLink:undefined}]}])
  assert.equal(offGuard(invalid,later),false);
 const sheetWithSolo:CharacterSheet={...sheet,feats:[root,solo],skills:{...sheet.skills,performance:{...sheet.skills.performance,modifier:12,profRank:4}},explorationActivity:'Solo Dancer Initiative'};
 const roll=(pc:CharacterSheet)=>initializeCombatants([pc],speedEncounter,[]).find(c=>c.side==='pc')?.initiativeStatistic;
 assert.equal(roll(sheetWithSolo),'performance');
 assert.equal(roll({...sheetWithSolo,feats:[solo]}),'perception');
 assert.equal(roll({...sheetWithSolo,skills:{...sheetWithSolo.skills,performance:{...sheetWithSolo.skills.performance,profRank:2}}}),'perception');
}

{
 const {actor}=speedActor('Fighter',6);
 const root=scoutFeat('Scout Dedication','Archetype',2),speed=scoutFeat("Scout's Speed",'Archetype',6);
 const scout={...actor,feats:[root,speed]};
 const base=movementAllowanceFt(actor,[actor],'stride');
 assert.equal(movementAllowanceFt(scout,[scout],'stride'),base+10);
 assert.equal(jumpLandSpeed(scout),base+10);
 assert.equal(movementAllowanceFt(scout,[scout],'step'),5);
 const boosted:Combatant={...scout,conditions:[...scout.conditions,{name:'Bosun Command Speed'}]};
 assert.equal(movementAllowanceFt(boosted,[boosted],'stride'),base+10);
 for(const candidate of [{...scout,level:5},{...scout,nativeArchetypeSpeedBaseline:undefined},{...scout,feats:[speed]},{...scout,feats:[root,speed,speed]},{...scout,feats:[root,{...speed,publishedFeatSourceId:'feats:forged',sourceLink:undefined}]}])
  assert.equal(movementAllowanceFt(candidate,[candidate],'stride'),base);
}

import {encounterScoutFacts} from '../src/lib/rules/combat/encounterExplorationSetup';
{
 const guideFeat={...scoutFeat('Unwavering Guide','Ancestry',1),slot:'Ancestry Feat 1'};
 const guide:CharacterSheet={...scoutSheet,ancestry:'Yaksha',heritage:'Respite of Loam and Leaf',explorationActivity:'Scout',feats:[guideFeat]};
 const ally:CharacterSheet={...scoutSheet,id:'guide-ally'};
 const logs:Parameters<typeof encounterScoutFacts>[1]=[];
 const facts=encounterScoutFacts([guide,ally],logs);
 assert.equal(guideFeat.publishedFeatSourceId,'feats:lroRguweCwS6hosD');
 assert.equal(facts.partyScoutBonus(guide.id),2);
 assert.equal(facts.partyScoutBonus(ally.id),2);
 assert.ok(logs.some(l=>l.summary.includes('Unwavering Guide')));
 assert.equal(encounterScoutFacts([{...guide,feats:[]}],[]).partyScoutBonus(guide.id),1);
 assert.equal(encounterScoutFacts([{...guide,ancestry:'Human',heritage:'Versatile Human'}],[]).partyScoutBonus(guide.id),1);
 assert.equal(encounterScoutFacts([{...guide,explorationActivity:'Avoid Notice'}],[]).partyScoutBonus(guide.id),0);
 assert.equal(encounterScoutFacts([{...guide,feats:[{...guideFeat,slot:undefined}]}],[]).partyScoutBonus(guide.id),1);
 const scoutGeneral=scoutFeat('Incredible Scout','General',11);
 const expert={...scoutSheet,level:11,explorationActivity:'Scout' as const,feats:[scoutGeneral]};
 assert.equal(scoutGeneral.publishedFeatSourceId,'feats:aFoVHsuInMOkTZoQ');
 const enhanced=encounterScoutFacts([expert,ally],[]);
 assert.equal(enhanced.partyScoutBonus(expert.id),1);
 assert.equal(enhanced.partyScoutBonus(ally.id),2);
 assert.equal(encounterScoutFacts([{...expert,level:10},ally],[]).partyScoutBonus(ally.id),1);
 assert.equal(encounterScoutFacts([{...expert,explorationActivity:'Avoid Notice'},ally],[]).partyScoutBonus(ally.id),0);
}

import {applyAurochsOpeningInitiative} from '../src/lib/rules/combat/encounterExplorationSetup';
import {crawlDistance} from '../src/lib/rules/combat/reachability';
const crawlOwner:Combatant={...monk.actor,level:3,skillRanks:{acrobatics:4},feats:[{...scoutFeat('Nimble Crawl','Skill',2),publishedFeatSourceId:'feats:5I97q0FfAeXcUQhs'}]};
assert.equal(crawlDistance(crawlOwner,30),15);
assert.equal(crawlDistance({...crawlOwner,level:7,skillRanks:{acrobatics:6}},30),30);
assert.equal(crawlDistance({...crawlOwner,feats:[]},30),5);
const skitterOwner:Combatant={...crawlOwner,feats:[{...scoutFeat('Skitter','General',3),publishedFeatSourceId:'feats:wPHZhgKzNw4VcCFt'}]};
assert.equal(crawlDistance(skitterOwner,25),10);
const aurochsOwner:Combatant={...monk.actor,level:3,x:1,y:1,conditions:[],skillRanks:{diplomacy:2},feats:[{...scoutFeat('Aurochs-Headed','Skill',3),publishedFeatSourceId:'feats:nTHhkHfAItjrO9d9'}]};
const orcObserver:Combatant={...monk.actor,id:'orc-observer',side:'enemy',traits:['orc'],x:2,y:1,conditions:[],initiative:15};
const openingLogs:{actorName:string;summary:string;detail:string}[]=[];
const opening=(owner:Combatant,observer:Combatant)=>applyAurochsOpeningInitiative([owner,observer],speedEncounter,speedTiles,[],openingLogs)[1].initiative;
assert.equal(opening(aurochsOwner,orcObserver),14);
assert.equal(opening({...aurochsOwner,conditions:[{name:'Undetected',vsId:orcObserver.id}]},orcObserver),15);
assert.equal(opening(aurochsOwner,{...orcObserver,traits:['human']}),15);
assert.equal(opening(aurochsOwner,{...orcObserver,conditions:[{name:'Blinded'}]}),15);
assert.equal(opening({...aurochsOwner,feats:[]},orcObserver),15);

import {initializeEncounterWithExploration} from '../src/lib/rules/combat/encounterInitialization';
// Initiative uses the actual selected statistic and the ordinary condition
// stack; penalties are not added together or carried to unrelated attributes.
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
 const roll=(pc:CharacterSheet)=>initializeEncounterWithExploration([pc],encounter,[],'none',[],{next:()=>.45}).initiativeObservations[0];
 const ordinary={...sheet,explorationActivity:'Search' as const,persistentConditions:[]};
 const perception=roll(ordinary);
 const impaired=roll({...ordinary,persistentConditions:[{name:'Frightened',value:1},{name:'Sickened',value:2},{name:'Deafened'}]});
 assert.equal(impaired.total,perception.total-2);
 assert.equal(roll({...ordinary,persistentConditions:[{name:'Clumsy',value:2}]}).total,perception.total);
 const stealth={...ordinary,explorationActivity:'Avoid Notice' as const};
 assert.equal(roll(stealth).statistic,'stealth');
 assert.equal(roll({...stealth,persistentConditions:[{name:'Clumsy',value:2},{name:'Frightened',value:1}]}).total,roll(stealth).total-2);
 assert.equal(roll({...stealth,persistentConditions:[{name:'Deafened'}]}).total,roll(stealth).total);
}
