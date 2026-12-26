import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {classifyImportedFeat} from '../src/lib/compendium/characterRules';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {choosePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {replayRegenerationCheckpoint} from '../src/lib/rules/integration/regenerationCheckpointReplay';
import {hero,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const placed=instantiateCreature({compendiumId:'pathfinder-monster-core:4n0nhynklrs2iHUJ',id:'ancestry-scamp',spawnX:1,spawnY:1});
const encounter={...geometry.encounter,id:'native-ancestry-save',enemies:[placed],terrainTiles:[],pcSpawns:[],flagEffects:[]};
const origin={...initializeCombatants([],encounter,[]).find(a=>a.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
const g={...geometry.strike,encounter,turnOwnerId:origin.id,outcomeWindows:true,defensiveWindows:true};
const ground={...geometry,encounter,strike:g};
const recipient=(id:string,ancestry:string,heritage:string,feat?:string):Combatant=>({...hero,id:'comb-pc-'+id,sourceCharacterId:id,x:2,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:1,reactionAvailable:true,playerAncestry:ancestry,playerHeritage:heritage,
 feats:feat?[{...classifyImportedFeat(feat,'Ancestry',1),slot:'Level 1 Ancestry'}]:[]});
const rng=(n:number)=>({next:()=>n});
{
 const dwarf=recipient('native-dwarf','Dwarf','Ancient-Blooded Dwarf');
 const initial=initialCombatantSnapshot([origin,dwarf]);
 const request=choosePublishedMonsterSave(initial,origin.id,'ancestry-before-save',g);
 assert.ok(request);
 assert.equal(choosePublishedMonsterSave(initial,origin.id,'disabled-before-save',{...g,outcomeWindows:false}),undefined);
 const offered=routeNativeDamageRequest(initial,request,g,rng(.75));
 assert.ok(offered?.route.kind==='native'&&offered.route.result.status==='pending',JSON.stringify(offered));
 const first=offered.route.result.snapshot,p=pendingCombatPrompt(first)!;
 assert.deepEqual(first.state,initial.state);
 assert.equal(p.roll,undefined);
 assert.equal(p.choices[0].actionId,'reaction:ancestry-save:Call on Ancient Blood');
 const accepted=routeNativeDamageRequest(first,request,g,rng(.75),combatPromptDecision(p,p.choices[0].id));
 const declined=routeNativeDamageRequest(first,request,g,rng(.75),combatPromptDecision(p,null));
 assert.ok(accepted?.route.kind==='native'&&accepted.route.result.status==='pending',JSON.stringify(accepted));
 assert.ok(declined?.route.kind==='native'&&declined.route.result.status==='pending',JSON.stringify(declined));
 const a=accepted.route.result.snapshot,b=declined.route.result.snapshot;
 const ap=pendingCombatPrompt(a)!,bp=pendingCombatPrompt(b)!;
 assert.equal(ap.choices[0].actionId,'fortune:hero-point');
 assert.equal(ap.roll?.natural,16);assert.equal(ap.roll?.total,17);
 assert.equal(bp.roll?.total,16);
 const acceptedResult=routeNativeDamageRequest(a,request,g,rng(.75),combatPromptDecision(ap,null));
 const declinedResult=routeNativeDamageRequest(b,request,g,rng(.75),combatPromptDecision(bp,null));
 assert.ok(acceptedResult?.route.kind==='native'&&acceptedResult.route.result.status==='completed',JSON.stringify(acceptedResult));
 assert.ok(declinedResult?.route.kind==='native'&&declinedResult.route.result.status==='completed',JSON.stringify(declinedResult));
 const yes=acceptedResult.route.result.snapshot,no=declinedResult.route.result.snapshot;
 assert.equal(yes.state[1].reactionAvailable,false);assert.equal(no.state[1].reactionAvailable,true);
 assert.equal(yes.state[1].heroPoints,1);
 assert.equal(yes.state[1].currentHp,95);assert.equal(no.state[1].currentHp,90);
 assert.equal(yes.state[0].actionsRemaining,1);
 replayRegenerationCheckpoint(encounter.id,initial.state,[],{},yes,origin.id,1,ground);
}
for(const [ancestry,heritage,feat,expected] of [
 ['Halfling','Twilight Halfling','Halfling Luck','criticalFailure'],
 ['Catfolk','Clawed Catfolk',"Cat's Luck",'failure']
] as const){
 const ally=recipient('native-'+ancestry,ancestry,heritage,feat);
 const initial=initialCombatantSnapshot([origin,ally]);
 const request=choosePublishedMonsterSave(initial,origin.id,'ancestry-fortune:'+ancestry,g);
 assert.ok(request);
 const offered=routeNativeDamageRequest(initial,request,g,rng(.75));
 assert.ok(offered?.route.kind==='native'&&offered.route.result.status==='pending',JSON.stringify(offered));
 const pending=offered.route.result.snapshot,prompt=pendingCombatPrompt(pending)!;
 assert.deepEqual(prompt.choices.map(c=>c.actionId),['fortune:hero-point','fortune:ancestry-save:'+feat]);
 const response=combatPromptDecision(prompt,prompt.choices[1].id);
 const result=routeNativeDamageRequest(pending,request,g,rng(0),response);
 assert.ok(result?.route.kind==='native'&&result.route.result.status==='completed',JSON.stringify(result));
 const snapshot=result.route.result.snapshot;
 assert.equal(snapshot.state[1].heroPoints,1);
 assert.deepEqual(snapshot.state[1].daily?.ancestryUses,[feat]);
 assert.equal(snapshot.receipts[0].events.find(e=>e.type==='check.degree')?.data.degree,expected);
 assert.equal(snapshot.state[0].actionsRemaining,1);
 replayRegenerationCheckpoint(encounter.id,initial.state,[],{},snapshot,origin.id,1,ground);
 const next=initialCombatantSnapshot([{...snapshot.state[0],actionsRemaining:3},snapshot.state[1]]);
 const second=choosePublishedMonsterSave(next,origin.id,'ancestry-next:'+ancestry,{...g,round:5});
 assert.ok(second);
 const another=routeNativeDamageRequest(next,second,{...g,round:5},rng(.75));
 assert.ok(another?.route.kind==='native'&&another.route.result.status==='pending');
 assert.deepEqual(pendingCombatPrompt(another.route.result.snapshot)!.choices.map(c=>c.actionId),['fortune:hero-point']);
}
{
 const target:Combatant={...hero,x:2,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},conditions:[{name:'Monster Warden',vsId:origin.id},{name:'Monster Warden',vsId:'unrelated-monster'}]};
 const initial=initialCombatantSnapshot([origin,target]);
 const request=choosePublishedMonsterSave(initial,origin.id,'scoped-warden',g);
 assert.ok(request);
 const result=routeNativeDamageRequest(initial,request,g,rng(.75));
 assert.ok(result?.route.kind==='native'&&result.route.result.status==='completed',JSON.stringify(result));
 assert.equal(result.route.result.snapshot.state[1].currentHp,95);
 assert.deepEqual(result.route.result.snapshot.state[1].conditions.filter(c=>c.name==='Monster Warden').map(c=>c.vsId),['unrelated-monster']);
}
console.log('Native published saves: pre-roll ancestry reaction, exclusive daily luck vs Hero Point, scoped Warden, receipt replay passed.');

import {reduceFixedConditionDurations} from '../src/lib/rules/effects/fixedConditionDuration';
import {ancestryConditionDurationReductions} from '../src/lib/ancestryConditionDurations';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
import {reviewedAncestrySaveModifiers,reviewedAncestrySaveDegree} from '../src/lib/ancestrySaveRules';
import type {ConditionInstance} from '../src/types/pf2e';
{
 const elf=recipient('duration-elf','Elf','Other','Unwavering Mien');
 const dhampir=recipient('duration-dhampir','Human','Dhampir','Cel Rau');
 const changeling=recipient('duration-changeling','Human','Changeling','Dream May');
 const durationGrant:ConditionInstance={name:'Dazzled',durationRounds:3,expiresAt:'end',sourceId:origin.id};
 const reductions=ancestryConditionDurationReductions(elf);
 assert.equal(reductions.length,1);
 assert.equal(reduceFixedConditionDurations([durationGrant],['mental'],reductions)[0].durationRounds,2);
 assert.equal(reduceFixedConditionDurations([durationGrant],['visual'],reductions)[0],durationGrant);
 assert.equal(reduceFixedConditionDurations([durationGrant],undefined,reductions)[0],durationGrant);
 for(const grant of [{...durationGrant,durationRounds:1},{...durationGrant,durationRounds:undefined},{...durationGrant,expiresAtSeconds:60},{...durationGrant,expiresWhileCondition:'Slowed' as const},{...durationGrant,sustainSourceKind:'spell' as const}]){
  assert.equal(reduceFixedConditionDurations([grant],['mental'],reductions)[0],grant);
 }
 assert.equal(reduceFixedConditionDurations([durationGrant],['mental'],[...reductions,...reductions])[0].durationRounds,2);
 assert.equal(durationGrant.durationRounds,3);
 const settle=(target:Combatant,traits?:string[])=>settleSaveOutcome([origin,target],{packets:[],persistent:[],conditions:[durationGrant]},{
  originId:origin.id,targetId:target.id,applicationId:'duration-test',turnOwnerId:origin.id,fallbackDamageType:'mental',criticalDamage:false,magical:true,damageSource:{directEffectTraits:traits}
 },()=>1).state[1].conditions.find(c=>c.name==='Dazzled');
 assert.equal(settle(elf,['mental'])?.durationRounds,2);
 assert.equal(settle(elf,['visual'])?.durationRounds,3);
 assert.equal(settle(dhampir,['visual'])?.durationRounds,2);
 assert.equal(settle(dhampir)?.durationRounds,2);
 for(const wrong of [{...elf,feats:[]},{...elf,playerAncestry:'Human'},{...elf,masterCombatantId:'master'},{...elf,level:0}])
  assert.equal(ancestryConditionDurationReductions(wrong).length,0);
 assert.equal(reviewedAncestrySaveModifiers(dhampir,'reflex',['shadow'])[0]?.value,1);
 assert.deepEqual(reviewedAncestrySaveModifiers(dhampir,'reflex',['fire']),[]);
 assert.equal(reviewedAncestrySaveModifiers(changeling,'will',['sleep'])[0]?.value,2);
 assert.equal(reviewedAncestrySaveModifiers(changeling,'will',['dream'])[0]?.value,2);
 assert.deepEqual(reviewedAncestrySaveModifiers(changeling,'will',['mental']),[]);
}

{
 const elf=recipient('sleep-elf','Elf','Other','Unwavering Mien');
 for(const [original,expected] of [['criticalFailure','failure'],['failure','success'],['success','criticalSuccess'],['criticalSuccess','criticalSuccess']] as const){
  assert.equal(reviewedAncestrySaveDegree(elf,'will',original,['sleep'],()=>false),expected);
  assert.equal(reviewedAncestrySaveDegree(elf,'will',original,['mental'],()=>false,['unconscious']),original);
  assert.equal(reviewedAncestrySaveDegree({...elf,feats:[]},'will',original,['sleep'],()=>false),original);
  assert.equal(reviewedAncestrySaveDegree({...elf,playerAncestry:'Human'},'will',original,['sleep'],()=>false),original);
 }
}
// Leshy Superstition and Faultspawn's Find Fault answer the same window: +1 before the die is rolled.
for(const [ancestry,heritage,feat,action] of [['Leshy','Fruit Leshy','Leshy Superstition','Leshy Superstition'],['Human','Nephilim','Faultspawn','Find Fault']] as const){
 const leshy=recipient('native-leshy',ancestry,heritage,feat),initial=initialCombatantSnapshot([origin,leshy]),request=choosePublishedMonsterSave(initial,origin.id,'leshy-before-save',g)!;
 const offered=routeNativeDamageRequest(initial,request,g,rng(.75));
 assert.ok(offered?.route.kind==='native'&&offered.route.result.status==='pending',JSON.stringify(offered));
 const p=pendingCombatPrompt(offered.route.result.snapshot)!;
 assert.equal(p.choices[0].actionId,'reaction:ancestry-save:'+action);
 const used=routeNativeDamageRequest(offered.route.result.snapshot,request,g,rng(.75),combatPromptDecision(p,p.choices[0].id));
 assert.ok(used?.route.kind==='native'&&used.route.result.status==='pending');
 const roll=pendingCombatPrompt(used.route.result.snapshot)!;assert.equal(roll.roll?.total,17);
 const done=routeNativeDamageRequest(used.route.result.snapshot,request,g,rng(.75),combatPromptDecision(roll,null));
 assert.ok(done?.route.kind==='native'&&done.route.result.status==='completed');assert.equal(done.route.result.snapshot.state[1].reactionAvailable,false);
}
