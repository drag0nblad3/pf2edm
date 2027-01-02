import {normalizeCreatureSize} from '../src/lib/rules/combat/gridGeometry';
import {heritageAthleticsDegree} from './support/heritageChecks';
import assert from 'node:assert/strict';
import {makeSedacthyJaws} from '../src/lib/rules/integration/sedacthy';
import {DOCKHAND_BOTTLE_ID,makeDockhandBottle,ORC_JAVELIN_ID,makeOrcJavelin,SCAVENGER_ROOT,SCAVENGER_DAGGER_ID,makeScavengerDagger} from '../src/lib/rules/integration/dockhandBottle';
import {dockhandRootId} from '../src/lib/rules/integration/dockhandSwig';
import {publishedMonsterStrikeRider} from '../src/lib/monsterRules';
import {searchCreatures,instantiateCreature,creatureHandoff,lookupCreature} from '../src/lib/bestiary';
import {resolveCreatureReferences} from '../src/lib/bestiary';
import type {SessionNode} from '../src/types/pf2e';
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name==='Wolf')!;
assert.ok(wolf);
assert.equal(wolf.hp,24);assert.equal(wolf.ac,15);
assert.equal(lookupCreature(wolf.id)?.perception,7);
const ref={compendiumId:wolf.id,id:'wolf-1',spawnX:2,spawnY:3};
const enemy=instantiateCreature(ref);
assert.equal(enemy.maxHp,24);assert.equal(enemy.weapons[0].attackBonus,9);assert.equal(enemy.vision,'low-light');
assert.equal(instantiateCreature({...ref,template:'elite'}).maxHp,34);
assert.equal(instantiateCreature({...ref,template:'elite'}).weapons[0].attackBonus,11);
assert.throws(()=>instantiateCreature({...ref,compendiumId:'unknown'}));
assert.throws(()=>instantiateCreature({...ref,spawnX:1.5}));
const nodes={fight:{type:'combat',encounter:{enemies:[ref]}}} as unknown as Record<string,SessionNode>;
resolveCreatureReferences(nodes);
const node=nodes.fight;
assert.equal(node.type,'combat');
if(node.type==='combat')assert.equal(node.encounter.enemies[0].maxHp,24);
assert.ok(creatureHandoff(1,'wolf').some(l=>l.includes(wolf.id)));
assert.equal(enemy.abilities.length, wolf.abilities.length + wolf.spells.length);
for (const ability of wolf.abilities) assert.ok(enemy.abilities.some(a => a.name === ability.name && JSON.stringify(a.traits) === JSON.stringify(ability.traits)));
for (const c of searchCreatures({minLevel:-1,maxLevel:4}).filter(c=>c.strikes.length)) {
 const instantiated=instantiateCreature({compendiumId:c.id,id:'audit',spawnX:0,spawnY:0});
 assert.equal(instantiated.maxHp,c.hp); assert.equal(instantiated.ac,c.ac); assert.deepEqual(instantiated.saves,c.saves);
 // Only exact reviewed archive-only strikes may extend compact parity.
 const addedBottle=c.id===dockhandRootId&&!c.strikes.some(w=>w.id===DOCKHAND_BOTTLE_ID);
 const addedJavelin=c.id==='pathfinder-monster-core:YReM6QbqwUz3UTP7'&&!c.strikes.some(w=>w.id===ORC_JAVELIN_ID);
 const addedDagger=c.id===SCAVENGER_ROOT&&!c.strikes.some(w=>w.id===SCAVENGER_DAGGER_ID);
 const jaws=makeSedacthyJaws(c.id);const addedJaws=jaws&&!c.strikes.some(w=>w.id===jaws.id);
 assert.equal(instantiated.weapons.length,c.strikes.length+(addedBottle?1:0)+(addedJavelin?1:0)+(addedDagger?1:0)+(addedJaws?1:0));
 if(addedJaws)assert.deepEqual(instantiated.weapons[c.strikes.length],jaws);
 if(addedDagger)assert.deepEqual(instantiated.weapons[c.strikes.length],makeScavengerDagger());
 if(addedJavelin)assert.deepEqual(instantiated.weapons[c.strikes.length],makeOrcJavelin());
 if(addedBottle)assert.deepEqual(instantiated.weapons[c.strikes.length],makeDockhandBottle());
 for(let i=0;i<c.strikes.length;i++){assert.deepEqual(instantiated.weapons[i].damageComponents,c.strikes[i].damageComponents);assert.deepEqual(instantiated.weapons[i].attackEffects,c.strikes[i].attackEffects);}
 // A Strike that names a maneuver the abilities leave out adds that one action, and nothing else does.
 const added=instantiated.abilities.slice(c.abilities.length,instantiated.abilities.length-c.spells.length);
 for(const ability of added){
  assert.ok(c.strikes.some(w=>w.attackEffects.includes(ability.ruleSlug!)),c.name+' '+ability.name);
  assert.ok(!c.abilities.some(a=>a.name===ability.name));
 }
 assert.equal(new Set(added.map(a=>a.name)).size,added.length);
 assert.equal(instantiated.abilities.length,c.abilities.length+c.spells.length+added.length);
 for (const [i,ability] of c.abilities.entries()) assert.deepEqual(instantiated.abilities[i].traits,ability.traits);
 assert.deepEqual(instantiated.manualReview,c.notes.filter(n=>n!=='Large creature footprint requires adjudication.'));
 assert.equal(instantiated.size,normalizeCreatureSize(c.size));
}
// Source-text audit: verify every actual passive occurrence, including the
// one published ordinary-damage Sneak Attack and untyped markup on Pack Attack.
let packCount=0,sneakCount=0,ordinarySneakCount=0;
for(const c of searchCreatures()) for(const a of c.abilities){
 if(!['Pack Attack','Sneak Attack'].includes(a.name)||a.action!=='passive')continue;
 const rider=publishedMonsterStrikeRider({name:a.name,description:a.text,type:'passive',actions:'free'});
 assert.ok(rider,c.name+' '+a.name+' needs a reviewed adapter');
 if(a.name==='Pack Attack'){packCount++;assert.equal(rider.predicate,'pack');}
 else {sneakCount++;assert.equal(rider.predicate,'off-guard');if(rider.category==='ordinary')ordinarySneakCount++;}
 const first=a.text.split(/\.\s|\.$/)[0];
 assert.equal(rider.category,/precision damage/i.test(first)?'precision':'ordinary');
 assert.equal(rider.formula,first.match(/\b\d+d\d+\b/i)?.[0]);
}
assert.ok(packCount>=23&&sneakCount>=79&&ordinarySneakCount>=1);
console.log('Bestiary runtime tests passed');

import type { Combatant, CombatEncounterData } from '../src/types/pf2e';
import {expectedMonsterSaveRoots} from '../src/lib/rules/imports/monsterSaveModifiers';
import {ownedCheckModifiers} from '../src/lib/rules/imports/ownedCheckRules';
import {initializeCombatants,resolveEffectSave,getEffectiveSave,resolveRolledEffectSave} from '../src/lib/combatEngine';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import monsterSaveCatalog from '../src/data/compendium/runtime-monster-save-rules.json';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
const party=[buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Ownership regression'})];
const fight=(enemies:CombatEncounterData['enemies'])=>({id:'monster-source-ownership',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies}) as unknown as CombatEncounterData;
const spawn=(stat:CombatEncounterData['enemies'][number])=>initializeCombatants(party,fight([stat]),[]).find(c=>c.side==='enemy')!;
const foreign=spawn(enemy);
let checked=0;
// Every reviewed archived occurrence is reachable through actual compendium
// instantiation. Use a single source to isolate its predicate and selector.
for(const record of monsterSaveCatalog.records){
 const stat=instantiateCreature({compendiumId:record.parentId,id:'monster-save',spawnX:0,spawnY:0});
 const owned=stat.abilities.find(a=>a.publishedSaveSourceId===record.id);
 assert.ok(owned,record.id);
 const c={...spawn(stat),conditions:[],abilities:[owned]};
 assert.equal(c.monsterSaveRoot?.parentId,record.parentId);
 checked++;
 const traitOf=(s:string)=>s.replace(/^item:trait:/,'');
 const traits=(record.rule.predicate as (string|{or:string[]})[]).map(p=>traitOf(typeof p==='string'?p:p.or[0]));
 for(const save of ['fortitude','reflex','will'] as const){
  const applies=record.rule.selector==='saving-throw'||record.rule.selector===save;
  const expected=applies?record.rule.value:0;
  assert.equal(stackModifiers(ownedCheckModifiers(c,{kind:'save',statistic:save,effectTraits:traits})).total,expected,record.id+':'+save);
  assert.equal(resolveEffectSave(c,save,traits).total,stat.saves[save]+expected);
  assert.equal(getEffectiveSave(c,save),stat.saves[save]);
  assert.equal(resolveEffectSave(c,save,[]).total,stat.saves[save]);
  assert.equal(resolveEffectSave(c,save).total,stat.saves[save]);
  assert.equal(resolveEffectSave({...c,abilities:[owned,owned]},save,traits).total,stat.saves[save]);
  assert.equal(resolveEffectSave({...c,abilities:[{...owned,name:'Unverified ability'}]},save,traits).total,stat.saves[save]);
  assert.ok(!resolveRolledEffectSave({...foreign,abilities:[owned]},save,10,20,traits).trace.some(t=>t.modifier.source===record.id+'/rule:0'));
  assert.equal(resolveEffectSave({...c,monsterSaveRoot:undefined},save,traits).total,stat.saves[save]);
  assert.equal(resolveEffectSave({...c,monsterSaveRoot:{...c.monsterSaveRoot!,revision:'stale'}},save,traits).total,stat.saves[save]);
  assert.equal(resolveEffectSave({...foreign,monsterSaveRoot:c.monsterSaveRoot,abilities:[owned]},save,traits).total,foreign.saves[save]);
 }
}
const serpent=searchCreatures({query:'Zyss Serpentfolk'}).find(c=>c.name==='Zyss Serpentfolk')!;
const serpentStat=instantiateCreature({compendiumId:serpent.id,id:'serpent',spawnX:0,spawnY:0});
const defender={...spawn(serpentStat),conditions:[]};
assert.equal(resolveEffectSave(defender,'will',['mental']).total,serpentStat.saves.will+4);
assert.equal(resolveEffectSave(defender,'fortitude',['mental']).total,serpentStat.saves.fortitude);
assert.equal(resolveEffectSave(defender,'will',['mental'],[{source:'other status',type:'status',value:2},{source:'cover',type:'circumstance',value:2}]).total,serpentStat.saves.will+6);
// Its other passive, +1 status against magic.
assert.equal(resolveEffectSave(defender,'will',['magical']).total,serpentStat.saves.will+1);
assert.equal(resolveRolledEffectSave(defender,'will',10,serpentStat.saves.will+13,['mental']).degree,'success');

import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,loadEncounterCheckpoint,saveEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
assert.equal(checked,monsterSaveCatalog.records.length);
const enemyPair=[serpentStat,enemy];
const encounter=fight(enemyPair);
const state=initializeCombatants(party,encounter,[]);
const trusted=expectedMonsterSaveRoots(enemyPair);
const real=state.find(c=>c.sourceEnemyId===serpentStat.id)!;
const wolfActor=state.find(c=>c.sourceEnemyId===enemy.id)!;
const ability=real.abilities!.find(a=>a.publishedSaveSourceId)!;
assert.ok(ability&&real.monsterSaveRoot);
const identity='monster-ownership';
const checkpoint:EncounterCheckpoint={version:1,identity,snapshot:initialCombatantSnapshot(state),ownerId:real.id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
const raw=JSON.stringify(checkpoint);
const roundTrip=decodeEncounterCheckpoint(raw,identity,trusted);
assert.deepEqual(roundTrip,JSON.parse(raw));
assert.equal(resolveEffectSave(roundTrip.snapshot.state.find(c=>c.id===real.id)!,'will',['mental']).total,real.saves.will+4);
assert.throws(()=>decodeEncounterCheckpoint(raw,identity),/authoritative encounter/);
const replace=(id:string,change:Partial<Combatant>)=>({...checkpoint,snapshot:{...checkpoint.snapshot,state:state.map(c=>c.id===id?{...c,...change}:c)}});
const forgedRoot={...real.monsterSaveRoot!,actorId:wolfActor.id,placementId:wolfActor.sourceEnemyId!};
const forged=replace(wolfActor.id,{monsterSaveRoot:forgedRoot,abilities:[ability]});
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(forged),identity,trusted),/differs from encounter placement/);
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(replace(real.id,{monsterSaveRoot:{...real.monsterSaveRoot!,revision:'stale'}})),identity,trusted),/stale/);
const foreignRecord=monsterSaveCatalog.records.find(r=>r.parentId!==real.monsterSaveRoot!.parentId)!;
const foreignAbility=instantiateCreature({compendiumId:foreignRecord.parentId,id:'other',spawnX:2,spawnY:2}).abilities.find(a=>a.publishedSaveSourceId===foreignRecord.id)!;
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(replace(real.id,{abilities:[foreignAbility]})),identity,trusted),/Foreign/);
const legacy=replace(real.id,{monsterSaveRoot:undefined});
const restoredLegacy=decodeEncounterCheckpoint(JSON.stringify(legacy),identity,trusted);
assert.equal(resolveEffectSave(restoredLegacy.snapshot.state.find(c=>c.id===real.id)!,'will',['mental']).total,real.saves.will);
let saved:string|null=null;
const storage={getItem:()=>saved,setItem:(_key:string,value:string)=>{saved=value;},removeItem:()=>{saved=null;}};
saveEncounterCheckpoint(storage,'test',checkpoint,trusted);
assert.equal(loadEncounterCheckpoint(storage,'test',identity,trusted).status,'loaded');
assert.throws(()=>saveEncounterCheckpoint(storage,'test',forged,trusted));
assert.equal(saved,raw);
console.log('Monster save ownership: '+checked+' source occurrences, foreign parent, stale revision, trusted checkpoint and legacy fallback passed.');

const flagged={...serpentStat,conditionalFlag:'spawn-serpent',spawnOnlyIfFlag:true};
assert.equal(expectedMonsterSaveRoots([flagged],[]).size,0);
assert.equal(expectedMonsterSaveRoots([flagged],['spawn-serpent']).size,1);
assert.equal(expectedMonsterSaveRoots([{...flagged,spawnOnlyIfFlag:false}],['spawn-serpent']).size,0);
const absent=initializeCombatants(party,fight([flagged]),[]);
assert.ok(!absent.some(c=>c.side==='enemy'));
const present=initializeCombatants(party,fight([flagged]),['spawn-serpent']);
assert.equal(present.find(c=>c.side==='enemy')?.monsterSaveRoot?.parentId,real.monsterSaveRoot!.parentId);
// Pending working state is checked before transaction validation; deliberately
// incomplete pending payload isolates the ownership guard, not replay validity.
const withWorking=(workingState:Combatant[])=>({...checkpoint,snapshot:{...checkpoint.snapshot,pending:{workingState}}});
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(withWorking(forged.snapshot.state)),identity,trusted),/differs from encounter placement/);
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(withWorking(legacy.snapshot.state)),identity,trusted),/changed during pending transaction/);

import { ancestryHeritageResistances } from '../src/lib/ancestryHeritageRules';
const forge=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),ancestryName:'Dwarf',heritageName:'Forge Dwarf',selectedFeats:[]});
const forgeActor=initializeCombatants([forge],fight([]),[]).find(c=>c.side==='pc')!;
assert.deepEqual(forgeActor.resistances,[{type:'fire',value:1}]);
assert.deepEqual(ancestryHeritageResistances({ancestry:'Dwarf',heritage:'Forge Dwarf',level:10}),[{type:'fire',value:5}]);
assert.deepEqual(ancestryHeritageResistances({ancestry:'Elf',heritage:'Arctic Elf',level:1}),[{type:'cold',value:1}]);
assert.deepEqual(ancestryHeritageResistances({ancestry:'Human',heritage:'Forge Dwarf',level:3}),[]);
assert.deepEqual(ancestryHeritageResistances({ancestry:'Human',heritage:'Naari',level:3}),[{type:'fire',value:1}]);
assert.deepEqual(ancestryHeritageResistances({ancestry:'Kobold',heritage:'Elementheart Kobold',level:3}),[]);
assert.deepEqual(ancestryHeritageResistances({ancestry:'Azarketi',heritage:'Benthic Azarketi',level:1}),[]);
assert.deepEqual(ancestryHeritageResistances({ancestry:'Dwarf',heritage:'Forge Dwarf',level:NaN}),[]);

import {resolveDamagePackets} from '../src/lib/damagePackets';
assert.equal(resolveDamagePackets(forgeActor,[{amount:6,type:'fire'},{amount:4,type:'cold'}]).total,9);

const heritageActor=(ancestryName:string,heritageName:string)=>initializeCombatants([buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),ancestryName,heritageName,selectedFeats:[]})],fight([]),[]).find(c=>c.side==='pc')!;
const grave=heritageActor('Orc','Grave Orc');
assert.equal(resolveEffectSave(grave,'will',['death','void']).total,resolveEffectSave(grave,'will').total+1);
assert.equal(resolveEffectSave(grave,'will',['fire']).total,resolveEffectSave(grave,'will').total);
assert.equal(resolveEffectSave(grave,'will',['void'],[{source:'other',type:'circumstance',value:2}]).total,resolveEffectSave(grave,'will').total+2);
const rain=heritageActor('Orc','Rainfall Orc');
assert.equal(resolveEffectSave(rain,'fortitude',['disease']).total,resolveEffectSave(rain,'fortitude').total+1);
const scales=heritageActor('Kobold','Dragonscaled Kobold');
assert.equal(resolveEffectSave(scales,'will',['sleep']).total,resolveEffectSave(scales,'will').total+1);
const gutsy=heritageActor('Halfling','Gutsy Halfling');
const dc=resolveEffectSave(gutsy,'will',['emotion']).total+10;
assert.equal(resolveRolledEffectSave(gutsy,'will',10,dc,['emotion']).degree,'criticalSuccess');
assert.equal(resolveRolledEffectSave(gutsy,'will',10,dc,[]).degree,'success');
const deathWarden=heritageActor('Dwarf','Death Warden Dwarf');
const voidDC=resolveEffectSave(deathWarden,'fortitude',['void']).total+10;
assert.equal(resolveRolledEffectSave(deathWarden,'fortitude',10,voidDC,['void']).degree,'criticalSuccess');
assert.equal(resolveRolledEffectSave({...deathWarden,playerAncestry:'Human'},'fortitude',10,voidDC,['void']).degree,'success');

import {heritagePersistentRecoveryDC,heritageRecoveryCheckDC} from '../src/lib/ancestryHeritageRules';
import {planPersistentDamageTicks} from '../src/lib/rules/integration/persistentDamage';
const charhide=heritageActor('Goblin','Charhide Goblin');
const nineLives=heritageActor('Catfolk','Nine Lives Catfolk');
assert.equal(heritageRecoveryCheckDC(nineLives,3,false),10);
assert.equal(heritageRecoveryCheckDC(nineLives,3,true),9);
assert.equal(heritageRecoveryCheckDC(charhide,3,false),13);
const burns:import('../src/types/pf2e').ConditionInstance[]=[{name:'Persistent Damage',damageType:'fire',damageFormula:'1d4'},{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d4'}];
const charhideTicks=planPersistentDamageTicks(burns,sides=>sides===20?10:4,type=>heritagePersistentRecoveryDC(charhide,type));
assert.deepEqual(charhideTicks.map(t=>[t.type,t.recovery.dc,t.recovery.success]),[['fire',10,true],['bleed',15,false]]);
assert.equal(heritagePersistentRecoveryDC({...charhide,playerAncestry:'Human'},'fire'),15);

import {expectedAncestryAuthority} from '../src/lib/rules/integration/ancestryAuthority';
const nineSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Catfolk',heritageName:'Nine Lives Catfolk',selectedFeats:[]});
const nineState=initializeCombatants([nineSheet],fight([]),[]);
const nineOwner=nineState.find(c=>c.side==='pc')!;
const nineCheckpoint={...checkpoint,identity:'nine-lives',ownerId:nineOwner.id,snapshot:initialCombatantSnapshot(nineState)};
const nineRaw=JSON.stringify(nineCheckpoint),nineAuthority=expectedAncestryAuthority([nineSheet]);
const restoreNine=(raw:string)=>decodeEncounterCheckpoint(raw,'nine-lives',undefined,undefined,undefined,undefined,undefined,undefined,undefined,nineAuthority);
assert.equal(restoreNine(nineRaw).snapshot.state[0].heritageDiehard?.sourceId,nineOwner.heritageDiehard?.sourceId);
assert.throws(()=>decodeEncounterCheckpoint(nineRaw,'nine-lives'),/authoritative character acquisition/);
assert.throws(()=>restoreNine(JSON.stringify({...nineCheckpoint,snapshot:{...nineCheckpoint.snapshot,state:nineState.map(c=>({...c,heritageDiehard:undefined}))}})),/acquisition differs/);
assert.throws(()=>restoreNine(JSON.stringify({...nineCheckpoint,snapshot:{...nineCheckpoint.snapshot,state:nineState.map(c=>({...c,playerHeritage:'Clawed Catfolk'}))}})),/identity differs/);

import {ancestryFallingDamage} from '../src/lib/ancestryHeritageRules';
const leaf=heritageActor('Leshy','Leaf Leshy'),unbreakable=heritageActor('Goblin','Unbreakable Goblin');
assert.equal(ancestryFallingDamage(leaf,100),0);
assert.equal(ancestryFallingDamage(unbreakable,40),10);
assert.equal(ancestryFallingDamage(charhide,40),20);
assert.equal(ancestryFallingDamage({...unbreakable,hasCatFall:true,skillRanks:{acrobatics:2}},40),5);
assert.equal(ancestryFallingDamage({...leaf,playerAncestry:'Human'},40),20);

import {maneuverDefenseDC,resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {heritageForcedMovementDistance} from '../src/lib/ancestryHeritageRules';
const rock=heritageActor('Dwarf','Rock Dwarf'),root=heritageActor('Leshy','Root Leshy');
for(const actor of [rock,root]){
 assert.equal(maneuverDefenseDC(actor,'fortitude','shove'),12+getEffectiveSave(actor,'fortitude'));
 assert.equal(maneuverDefenseDC(actor,'reflex','trip'),12+getEffectiveSave(actor,'reflex'));
}
assert.equal(heritageForcedMovementDistance(rock,10),5);
assert.equal(heritageForcedMovementDistance(rock,5),5);
assert.equal(heritageForcedMovementDistance(root,10),10);
assert.equal(resolveCombatSkillCheck(rain,'athletics',[],'climb').total,resolveCombatSkillCheck(rain,'athletics').total+2);
assert.equal(resolveCombatSkillCheck(rain,'athletics',[{source:'other',type:'circumstance',value:3}],'climb').total,resolveCombatSkillCheck(rain,'athletics').total+3);

import {ancestryLuckOptions,selectAncestryLuckRoll,spendAncestryDailyUse} from '../src/lib/ancestryReactions';
import {refreshDailyResources} from '../src/lib/dailyResources';
const luckySheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Halfling',heritageName:'Gutsy Halfling',selectedFeats:['Halfling Luck']});
const luckyActor=initializeCombatants([luckySheet],fight([]),[]).find(c=>c.side==='pc')!;
assert.deepEqual(ancestryLuckOptions(luckyActor,{kind:'skill',skill:'athletics'},'failure'),['Halfling Luck']);
assert.deepEqual(ancestryLuckOptions(luckyActor,{kind:'save',save:'will'},'criticalFailure'),['Halfling Luck']);
assert.deepEqual(ancestryLuckOptions(luckyActor,{kind:'save',save:'will'},'failure',true),[]);
assert.deepEqual(ancestryLuckOptions(luckyActor,undefined,'failure'),[]);
const spentLuck=spendAncestryDailyUse(luckyActor.daily,'Halfling Luck');
assert.deepEqual(ancestryLuckOptions({...luckyActor,daily:spentLuck},{kind:'skill',skill:'athletics'},'failure'),[]);
assert.deepEqual(refreshDailyResources(luckySheet,spentLuck).ancestryUses,[]);
const catsSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Catfolk',heritageName:'Clawed Catfolk',selectedFeats:["Cat's Luck"]});
const catsActor=initializeCombatants([catsSheet],fight([]),[]).find(c=>c.side==='pc')!;
assert.deepEqual(ancestryLuckOptions(catsActor,{kind:'save',save:'reflex'},'failure'),["Cat's Luck"]);
assert.deepEqual(ancestryLuckOptions(catsActor,{kind:'save',save:'will'},'failure'),[]);
assert.deepEqual(ancestryLuckOptions({...catsActor,reactionAvailable:false},{kind:'save',save:'reflex'},'failure'),["Cat's Luck"]);
const testDegree=(n:number)=>n>=10?'success' as const:n>=2?'failure' as const:'criticalFailure' as const;
assert.equal(selectAncestryLuckRoll('Halfling Luck',8,1,testDegree),1);
assert.equal(selectAncestryLuckRoll("Cat's Luck",8,1,testDegree),8);
assert.equal(selectAncestryLuckRoll("Cat's Luck",8,12,testDegree),12);

import {ancestryFrightenedReduction,ancestrySpeedPenalties} from '../src/lib/ancestryFeatEffects';
const dwarfFeatActor=(name:string)=>initializeCombatants([buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Dwarf',heritageName:'Rock Dwarf',selectedFeats:[name]})],fight([]),[]).find(c=>c.side==='pc')!;
const doughty=dwarfFeatActor('Dwarven Doughtiness'),iron=dwarfFeatActor('Unburdened Iron');
assert.equal(ancestryFrightenedReduction(doughty),2);
assert.equal(ancestryFrightenedReduction(iron),1);
assert.equal(ancestrySpeedPenalties(iron,[10,10]),15);
assert.equal(ancestrySpeedPenalties(iron,[0,3]),0);
assert.equal(ancestrySpeedPenalties(iron,[0,0]),0);
assert.equal(ancestrySpeedPenalties({...iron,playerAncestry:'Human'},[10,10]),20);

for(const [ancestryName,heritageName] of [['Kobold','Caveclimber Kobold'],['Leshy','Vine Leshy']]){
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName,heritageName,selectedFeats:[]});
 const climber=initializeCombatants([sheet],fight([]),[]).find(c=>c.side==='pc')!;
 assert.equal(heritageAthleticsDegree(climber,'climb','success'),'criticalSuccess');
 for(const d of ['criticalFailure','failure','criticalSuccess'] as const)assert.equal(heritageAthleticsDegree(climber,'climb',d),d);
 for(const a of ['swim','trip','shove'])assert.equal(heritageAthleticsDegree(climber,a,'success'),'success');
 assert.equal(heritageAthleticsDegree({...climber,playerAncestry:'Human'},'climb','success'),'success');
 assert.equal(heritageAthleticsDegree({...climber,side:'enemy'},'climb','success'),'success');
}
console.log('Heritage climb degree and ownership regressions passed.');

import fs from 'node:fs';
import {
  BESTIARY_FALLBACK_SHEET_METADATA,
  BESTIARY_FALLBACK_SPRITES,
  BESTIARY_SPRITE_URI_PREFIX,
  ENEMY_SPRITE_ENTRIES,
  ENEMY_SPRITE_MAP,
  FULLBODY_TOKEN_ASSETS,
  NPC_GENERATED_PORTRAITS,
  auditEnemySprites,
  auditPlacedEnemySprites,
  lookupEnemySprite,
  parseBestiarySpriteUri,
  resolveGeneratedTokenUrl,
} from '../src/data/tokenAssets';
import { ART_HOLDING_TOKEN_WIRING_STAGED } from '../src/data/artHolding/tokenArtHolding';
import { EARLIER_ACT_HOLDING_TOKEN_WIRING } from '../src/data/artHolding/earlierActTokenArtHolding';
import {
  ASHES_SHEET_METADATA,
  ASHES_SPRITES,
  ASHES_SPRITE_URI_PREFIX,
  COMPENDIUM_TO_ASHES_TOKEN,
  isAshesSpriteId,
  resolveAshesCreatureSpriteUri,
} from '../src/data/campaigns/ashes-of-the-whispering-tyrant/artMetadata';

import {
  SHEET_URLS,
  finalizeBestiarySpriteDataUrl,
} from '../src/data/bestiaryFallbackSpriteAtlas';

assert.equal(ENEMY_SPRITE_ENTRIES.length, Object.keys(ENEMY_SPRITE_MAP).length);
assert.ok(ENEMY_SPRITE_ENTRIES.length >= 700);
// Every fallback, low-CR, expansion & titan sheet & cell must exist on disk, be wired in SHEET_URLS, and match unique grid coordinates.
assert.equal(Object.keys(BESTIARY_FALLBACK_SHEET_METADATA).length, 180);
assert.equal(Object.keys(SHEET_URLS).length, Object.keys(BESTIARY_FALLBACK_SHEET_METADATA).length);
assert.equal(Object.keys(BESTIARY_FALLBACK_SPRITES).length, 1292);
const transparentSheets = Object.values(BESTIARY_FALLBACK_SHEET_METADATA).filter(sheet => /^(bestiary-bosses-|bestiary-mid-cr-|bestiary-undead-|bestiary-humanoids-)/.test(sheet.id));
assert.equal(transparentSheets.length, 18);
const stapleSheetIds = new Set(transparentSheets.map(sheet => sheet.id));
for (const sheet of Object.values(BESTIARY_FALLBACK_SHEET_METADATA)) {
  assert.ok(sheet.assetPath.endsWith('.webp'), `Fallback sheet must be .webp: ${sheet.assetPath}`);
  assert.ok(fs.existsSync(sheet.assetPath), `Fallback sheet missing on disk: ${sheet.assetPath}`);
  assert.ok(Boolean(SHEET_URLS[sheet.id]), `Fallback sheet missing from SHEET_URLS: ${sheet.id}`);
}
for (const file of fs.readdirSync('src/assets/images', { recursive: true })) {
  assert.doesNotMatch(file.toString(), /(?:^|[\\/])(?:manifest\.json|README\.txt|bestiary_.*_snippet\.ts)$/);
}
const seenBestiaryCells = new Set<string>();
for (const cell of Object.values(BESTIARY_FALLBACK_SPRITES)) {
  const sheet = BESTIARY_FALLBACK_SHEET_METADATA[cell.sheetId];
  assert.ok(sheet, `Unknown fallback sheetId: ${cell.sheetId}`);
  assert.ok(Number.isInteger(cell.col) && cell.col >= 0 && cell.col < sheet.cols, `Out-of-bounds col for ${cell.id}`);
  assert.ok(Number.isInteger(cell.row) && cell.row >= 0 && cell.row < sheet.rows, `Out-of-bounds row for ${cell.id}`);
  assert.equal(parseBestiarySpriteUri(`${BESTIARY_SPRITE_URI_PREFIX}${cell.id}`), cell.id);
  const coordinate = `${cell.sheetId}:${cell.col}:${cell.row}`;
  assert.ok(!seenBestiaryCells.has(coordinate), `Duplicate cell: ${coordinate}`);
  seenBestiaryCells.add(coordinate);
}
assert.equal(seenBestiaryCells.size, 1292);
const newCells = Object.values(BESTIARY_FALLBACK_SPRITES).filter(cell => stapleSheetIds.has(cell.sheetId));
assert.equal(newCells.length, 144);
for (const sheet of transparentSheets) {
  assert.equal(sheet.alreadyTransparent, true);
  assert.equal(sheet.cols, 4);
  assert.equal(sheet.rows, 2);
  assert.equal(sheet.insetRatio, 0.012);
  assert.equal(newCells.filter(cell => cell.sheetId === sheet.id).length, 8);
  const bytes = fs.readFileSync(sheet.assetPath);
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
}
import {resolveBestiarySpriteUrl} from '../src/data/bestiaryFallbackSpriteAtlas';
import {resolveStapleTokenFallback} from '../src/data/tokenAssetFallback';
assert.equal(resolveStapleTokenFallback('winter wolf'), 'sprite://bestiary/mid_winter_wolf');
assert.equal(resolveStapleTokenFallback('purple worm'), 'sprite://bestiary/boss_purple_worm');
assert.equal(resolveStapleTokenFallback('skeletal champion'), 'sprite://bestiary/und_skeletal_champion');
assert.equal(resolveStapleTokenFallback('vampire bat swarm'), undefined);
for (const [name,sprite] of [['Minotaur','mid_minotaur'],['Wraith','und_wraith'],['Purple Worm','boss_purple_worm'],['Gorgon','mid_gorgon'],['Skeletal Archer','und_skeletal_archer']]) {
  assert.equal(resolveGeneratedTokenUrl({name}), `sprite://bestiary/${sprite}`);
}
assert.equal(lookupEnemySprite('pathfinder-monster-core:mX47c0W9rizbmMBM')?.url, 'sprite://bestiary/mid_basilisk');
// Canvas spy: new sheets crop every cell, but never create a second image or read pixels.
const savedGlobals = Object.getOwnPropertyDescriptors(globalThis);
let loads = 0, canvases = 0, reads = 0;
class TestImage {
  width = 1248; height = 832; onload?: () => void;
  set src(_url: string) { loads++; queueMicrotask(() => this.onload?.()); }
}
try {
  Object.defineProperties(globalThis, {
    window: {configurable:true,value:{}},
    Image: {configurable:true,value:TestImage},
    document: {configurable:true,value:{createElement: () => {
      canvases++;
      return {width:0,height:0,getContext:()=>({drawImage:()=>{},getImageData:()=>{reads++;return {data:new Uint8ClampedArray(1248*832*4)};}}),toDataURL:()=> 'data:image/png;base64,test'};
    }}},
  });
  for (const cell of newCells) assert.equal(await resolveBestiarySpriteUrl(cell.id), 'data:image/png;base64,test');
  assert.equal(loads, 18);
  assert.equal(canvases, 144);
  assert.equal(reads, 0);
  await resolveBestiarySpriteUrl('low_giant_bat');
  assert.equal(loads, 20, 'legacy sheet still loads a second image for backdrop cleanup');
  assert.equal(reads, 1);
} finally {
  for (const key of ['window','Image','document']) {
    if (savedGlobals[key]) Object.defineProperty(globalThis,key,savedGlobals[key]);
    else Reflect.deleteProperty(globalThis,key);
  }
}
// Sheets marked alreadyTransparent: true must bypass removeBackdropToTransparentPng.
{
  let backdropCalls = 0;
  const mockRemoveBackdrop = async (url: string) => {
    backdropCalls += 1;
    return `${url}#keyed`;
  };
  const transparentMeta = BESTIARY_FALLBACK_SHEET_METADATA['bestiary-exp-fey-wilds'];
  assert.equal(transparentMeta.alreadyTransparent, true);
  assert.equal(
    await finalizeBestiarySpriteDataUrl('data:image/png;base64,EXP', transparentMeta, mockRemoveBackdrop),
    'data:image/png;base64,EXP'
  );
  assert.equal(backdropCalls, 0);

  const titanMeta = BESTIARY_FALLBACK_SHEET_METADATA['bestiary-titan-gargantuan-beasts'];
  assert.equal(titanMeta.alreadyTransparent, true);
  assert.equal(titanMeta.cols, 2);
  assert.equal(titanMeta.rows, 2);
  assert.equal(
    await finalizeBestiarySpriteDataUrl('data:image/png;base64,TITAN', titanMeta, mockRemoveBackdrop),
    'data:image/png;base64,TITAN'
  );
  assert.equal(backdropCalls, 0);

  const legacyMeta = BESTIARY_FALLBACK_SHEET_METADATA['bestiary-fallback-humanoids'];
  assert.equal(legacyMeta.alreadyTransparent, undefined);
  assert.equal(
    await finalizeBestiarySpriteDataUrl('data:image/png;base64,LEGACY', legacyMeta, mockRemoveBackdrop),
    'data:image/png;base64,LEGACY#keyed'
  );
  assert.equal(backdropCalls, 1);
}
const allCatalogUrls: Record<string, string> = { ...FULLBODY_TOKEN_ASSETS, ...NPC_GENERATED_PORTRAITS };
const mappedCreatureIds = new Set<string>();
for (const entry of ENEMY_SPRITE_ENTRIES) {
  assert.ok(!mappedCreatureIds.has(entry.compendiumId), `Duplicate sprite mapping: ${entry.compendiumId}`);
  mappedCreatureIds.add(entry.compendiumId);
  const creature = lookupCreature(entry.compendiumId);
  assert.ok(creature, `Sprite map compendiumId missing from creatures.json: ${entry.compendiumId}`);
  assert.equal(creature.sprite?.assetPath, entry.assetPath);
  assert.equal(creature.sprite?.url, entry.url);
  if (entry.url.startsWith(ASHES_SPRITE_URI_PREFIX)) {
    const spriteId = entry.url.slice(ASHES_SPRITE_URI_PREFIX.length);
    assert.ok(isAshesSpriteId(spriteId), `Unknown Ashes sprite ID in ENEMY_SPRITE_MAP: ${spriteId}`);
    assert.equal(entry.assetKey, spriteId, `Sprite sheet assetKey mismatch for ${entry.compendiumId}`);
    const spriteCell = ASHES_SPRITES[spriteId];
    const sheetMeta = ASHES_SHEET_METADATA[spriteCell.sheetId];
    assert.ok(entry.sheetCell, `Missing sheetCell metadata for ${entry.compendiumId}`);
    assert.equal(entry.sheetCell.sheetId, spriteCell.sheetId, `sheetId mismatch for ${entry.compendiumId}`);
    assert.equal(entry.sheetCell.col, spriteCell.col, `col mismatch for ${entry.compendiumId}`);
    assert.equal(entry.sheetCell.row, spriteCell.row, `row mismatch for ${entry.compendiumId}`);
    assert.equal(entry.sheetCell.cols, sheetMeta.cols, `cols mismatch for ${entry.compendiumId}`);
    assert.equal(entry.sheetCell.rows, sheetMeta.rows, `rows mismatch for ${entry.compendiumId}`);
  } else if (entry.url.startsWith(BESTIARY_SPRITE_URI_PREFIX)) {
    const spriteId = parseBestiarySpriteUri(entry.url);
    assert.ok(spriteId, `Unknown bestiary fallback sprite URI in ENEMY_SPRITE_MAP: ${entry.url}`);
    assert.equal(entry.assetKey, spriteId, `Fallback sprite assetKey mismatch for ${entry.compendiumId}`);
    const spriteCell = BESTIARY_FALLBACK_SPRITES[spriteId];
    const sheetMeta = BESTIARY_FALLBACK_SHEET_METADATA[spriteCell.sheetId];
    assert.ok(entry.sheetCell, `Missing sheetCell metadata for ${entry.compendiumId}`);
    assert.equal(entry.sheetCell.sheetId, spriteCell.sheetId, `sheetId mismatch for ${entry.compendiumId}`);
    assert.equal(entry.sheetCell.col, spriteCell.col, `col mismatch for ${entry.compendiumId}`);
    assert.equal(entry.sheetCell.row, spriteCell.row, `row mismatch for ${entry.compendiumId}`);
    assert.equal(entry.sheetCell.cols, sheetMeta.cols, `cols mismatch for ${entry.compendiumId}`);
    assert.equal(entry.sheetCell.rows, sheetMeta.rows, `rows mismatch for ${entry.compendiumId}`);
  } else {
    assert.equal(entry.url, allCatalogUrls[entry.assetKey], `Sprite URL mismatch for ${entry.compendiumId}`);
  }
  assert.ok(fs.existsSync(entry.assetPath), `Sprite asset file missing on disk: ${entry.assetPath}`);
}
for (const holding of [...ART_HOLDING_TOKEN_WIRING_STAGED, ...EARLIER_ACT_HOLDING_TOKEN_WIRING]) {
  for (const cid of holding.compendiumIds) {
    assert.equal(lookupEnemySprite(cid)?.assetKey, holding.key, `Holding token ${holding.key} missing/mismatched for ${cid}`);
  }
}
// Every creature referenced in the undead campaign (Ashes of the Whispering Tyrant)
// must be mapped in both COMPENDIUM_TO_ASHES_TOKEN and global ENEMY_SPRITE_MAP.
const ashesDir = 'src/data/campaigns/ashes-of-the-whispering-tyrant';
const ashesCompendiumIds = new Set<string>();
for (const file of fs.readdirSync(ashesDir)) {
  if (!file.endsWith('.json') && !file.endsWith('.ts')) continue;
  const text = fs.readFileSync(`${ashesDir}/${file}`, 'utf8');
  for (const m of text.matchAll(/pathfinder-(?:monster-core(?:-2)?|npc-core):[A-Za-z0-9]+/g)) {
    ashesCompendiumIds.add(m[0]);
  }
}
assert.equal(ashesCompendiumIds.size, 92);
for (const cid of ashesCompendiumIds) {
  assert.ok(COMPENDIUM_TO_ASHES_TOKEN[cid], `Undead campaign creature missing from COMPENDIUM_TO_ASHES_TOKEN: ${cid}`);
  const globalSprite = lookupEnemySprite(cid);
  assert.ok(globalSprite, `Undead campaign creature missing from ENEMY_SPRITE_MAP: ${cid}`);
  assert.equal(lookupCreature(cid)?.sprite?.url, globalSprite.url);
}
// Newly generated undead sheet token resolves automatically via compendiumId everywhere.
const plagueZombieId = 'pathfinder-monster-core:aWiTcxAySoYjUP6T';
assert.equal(resolveAshesCreatureSpriteUri(plagueZombieId), 'sprite://ashes/token-plague-zombie');
assert.equal(lookupEnemySprite(plagueZombieId)?.url, 'sprite://ashes/token-plague-zombie');
assert.equal(
  instantiateCreature({ compendiumId: plagueZombieId, id: 'pz-1', spawnX: 1, spawnY: 1 }).portraitUrl,
  'sprite://ashes/token-plague-zombie'
);
assert.equal(
  resolveGeneratedTokenUrl({ compendiumId: plagueZombieId, id: 'pz-2', name: 'Rotting Husk', traits: ['undead'] }),
  'sprite://ashes/token-plague-zombie'
);
const wolfSprite = lookupEnemySprite(wolf.id);
assert.ok(wolfSprite);
assert.equal(enemy.portraitUrl, wolfSprite.url);
assert.equal(
  instantiateCreature({ ...ref, portraitUrl: 'custom-override.png' }).portraitUrl,
  'custom-override.png'
);
// Rethemed creatures with an unrelated display name still resolve via compendiumId first.
const skeletonId = 'pathfinder-monster-core:trchDxbDR2TiPMxT';
assert.equal(
  resolveGeneratedTokenUrl({ compendiumId: skeletonId, id: 'rethemed-1', name: 'Risen Watchman Cadaver', traits: ['undead'] }),
  lookupEnemySprite(skeletonId)?.url
);
assert.equal(
  spawn({ ...enemy, portraitUrl: undefined, name: 'Rethemed Pack Hunter' }).portraitUrl,
  wolfSprite.url
);
const allCreatures = searchCreatures();
const spriteAudit = auditEnemySprites(allCreatures, (c) =>
  resolveGeneratedTokenUrl({ id: c.id, name: c.name, traits: [...c.traits] })
);
assert.equal(spriteAudit.totalCreatures, allCreatures.length);
assert.equal(spriteAudit.mappedCount, ENEMY_SPRITE_ENTRIES.length);
assert.equal(spriteAudit.bespokeCount + spriteAudit.sharedCount, spriteAudit.mappedCount);
assert.equal(spriteAudit.unmappedCount, 0);
assert.equal(
  spriteAudit.mappedCount + spriteAudit.fallbackOnlyCount + spriteAudit.unmappedCount,
  spriteAudit.totalCreatures
);
// Iconic low-CR creatures resolve directly by compendiumId from the low-CR sheets.
assert.equal(
  lookupEnemySprite('pathfinder-monster-core:ybkelAOtSIA06fnj')?.url,
  `${BESTIARY_SPRITE_URI_PREFIX}low_animated_broom`
);
assert.equal(
  lookupEnemySprite('pathfinder-monster-core:Ky5eNRvN71O0tY9l')?.url,
  `${BESTIARY_SPRITE_URI_PREFIX}low_goblin_pyro`
);
assert.equal(
  lookupEnemySprite('pathfinder-monster-core:Rr1u6WvZEdPw1s6v')?.url,
  `${BESTIARY_SPRITE_URI_PREFIX}low_reefclaw`
);
assert.equal(
  lookupEnemySprite('pathfinder-monster-core:X2vz6CrMaHIso0ha')?.url,
  `${BESTIARY_SPRITE_URI_PREFIX}low_skeletal_horse`
);
assert.equal(
  lookupEnemySprite('pathfinder-monster-core:5KstOkXabrOlZaKR')?.url,
  `${BESTIARY_SPRITE_URI_PREFIX}low_nosoi`
);
assert.equal(
  lookupEnemySprite('pathfinder-monster-core:MrzlaE7k1PEsd3iQ')?.url,
  `${BESTIARY_SPRITE_URI_PREFIX}low_cockatrice`
);
assert.equal(
  lookupEnemySprite('pathfinder-monster-core:nMC9d7ORMz3cdaHa')?.url,
  `${BESTIARY_SPRITE_URI_PREFIX}low_river_drake`
);
assert.equal(
  lookupEnemySprite('pathfinder-monster-core:Twvzy1yRo6m6dM8D')?.url,
  `${BESTIARY_SPRITE_URI_PREFIX}low_ogre_warrior`
);
// Expansion Packs 1–3 & Titans 2x2 resolve directly as bespoke entries (including upgraded former shared rows).
assert.equal(lookupEnemySprite('pathfinder-monster-core:BoXCGLACP9vuIZkZ')?.url, `${BESTIARY_SPRITE_URI_PREFIX}exp_fungus_leshy`);
assert.equal(lookupEnemySprite('pathfinder-monster-core:BoXCGLACP9vuIZkZ')?.coverage, 'bespoke');
assert.equal(lookupEnemySprite('pathfinder-monster-core:JGwKk83oX4gTGlqe')?.url, `${BESTIARY_SPRITE_URI_PREFIX}exp2_tiger`);
assert.equal(lookupEnemySprite('pathfinder-monster-core:JGwKk83oX4gTGlqe')?.coverage, 'bespoke');
assert.equal(lookupEnemySprite('pathfinder-monster-core:MSm1im7lZA5i82rz')?.url, `${BESTIARY_SPRITE_URI_PREFIX}exp3_air_scamp`);
assert.equal(lookupEnemySprite('pathfinder-monster-core:MSm1im7lZA5i82rz')?.coverage, 'bespoke');
const titanEntry = lookupEnemySprite('pathfinder-monster-core:pyTr1VOPrPYH8UNg');
assert.ok(titanEntry, 'Megaprimatus titan entry missing');
assert.equal(titanEntry.url, `${BESTIARY_SPRITE_URI_PREFIX}titan_megaprimatus`);
assert.equal(titanEntry.coverage, 'bespoke');
assert.equal(titanEntry.sheetCell?.cols, 2);
assert.equal(titanEntry.sheetCell?.rows, 2);
// Giant vermin should route to insect/vermin sprites rather than giant/orc fallback.
assert.equal(
  resolveGeneratedTokenUrl({ id: 'giant-centipede', name: 'Giant Centipede', traits: ['animal'] }),
  `${BESTIARY_SPRITE_URI_PREFIX}fb_vermin_centipede`
);
assert.equal(
  resolveGeneratedTokenUrl({ id: 'giant-worker-bee', name: 'Giant Worker Bee', traits: ['animal'] }),
  `${BESTIARY_SPRITE_URI_PREFIX}fb_vermin_wasp`
);
const distinctFallbackUrls = new Set(spriteAudit.fallbackOnly.map((c) => c.fallbackUrl));
const bestiaryFallbackUrls = [...distinctFallbackUrls].filter((url) =>
  url.startsWith(BESTIARY_SPRITE_URI_PREFIX)
);
// Exercise fallback selection independently of how many creatures have dedicated art.
const catalogFallbacks = new Set(allCreatures.map(c =>
  resolveGeneratedTokenUrl({ id: c.id, name: c.name, traits: [...c.traits] })
).filter(url => url?.startsWith(BESTIARY_SPRITE_URI_PREFIX)));
assert.ok(
  catalogFallbacks.size >= 44,
  `Expected >= 44 fallback variety sprites exercised, got ${catalogFallbacks.size}`
);
const placedAudit = auditPlacedEnemySprites(
  [
    enemy,
    { ...enemy, id: 'override-wolf', portraitUrl: 'custom-boss.png' },
    { id: 'custom-unmapped', name: 'Unknown Entity', traits: [] },
  ],
  (e) => resolveGeneratedTokenUrl({ id: e.id, name: e.name, traits: [...e.traits] })
);
assert.deepEqual(
  placedAudit.map((row) => row.source),
  ['compendium-map', 'explicit-override', 'missing']
);
console.log(
  `Enemy sprite map passed: ${spriteAudit.mappedCount} mapped (${spriteAudit.bespokeCount} bespoke, ${spriteAudit.sharedCount} shared), ${spriteAudit.fallbackOnlyCount} fallback-only across ${distinctFallbackUrls.size} distinct sprites (${bestiaryFallbackUrls.length} from fallback sheets), ${spriteAudit.unmappedCount} unmapped.`
);
