import {verifySaveDamageReaction} from './rules-atomic-strike.damage-protection.cases';
import { decodeEncounterCheckpoint } from '../src/lib/rules/integration/encounterCheckpoint';
import assert from 'node:assert/strict';
import type { Combatant } from '../src/types/pf2e';
import { initialCombatantSnapshot } from '../src/lib/rules/integration/basicCombatActions';
import type {CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
import {validateExplicitSaveOutcomes,resolveExplicitSaveOutcome} from '../src/lib/rules/integration/spellSaveOutcomes';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
import {composeSaveBatch,type SaveBatchPorts} from '../src/lib/rules/integration/saveOutcomeBatch';
import type {DegreeOfSuccess} from '../src/types/pf2e';
import {reviewedSaveAbilityIssue,reviewedSaveAbilityRequest,previewReviewedSaveAbility,executeReviewedSaveAbility,type ReviewedSaveAbility} from '../src/lib/rules/integration/reviewedSaveAbility';
import {abilityResourceIssue,spendAbilityResource,validateAbilityResourceState,type AbilityFrequency} from '../src/lib/rules/integration/abilityResources';
import {planRecipientEffects,replayRecipientEffects,recipientEffectCompositionIssue,type RecipientEffectStep} from '../src/lib/rules/integration/recipientEffectComposition';
import {liveCompiledModifiers,tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import { identity, checkpoint } from './rules-atomic-strike.core-reactions-checkpoints.cases';
import { spellGeometry, liveHero, liveEnemy } from './rules-atomic-strike.spell-transactions.cases';



const composedTable={
 criticalSuccess:{damageMultiplier:0,conditions:[]},
 success:{damageMultiplier:0.5,conditions:[]},
 failure:{damageMultiplier:1,conditions:[{name:'Frightened',value:1,durationRounds:1,expiresOn:'caster',expiresAt:'start'}]},
 criticalFailure:{damageMultiplier:2,conditions:[{name:'Frightened',value:2}]}
};
const compositionContext={originId:liveEnemy.id,targetId:liveHero.id};
const baseCompositionPackets=[{amount:3,type:'fire'}];
assert.equal(validateExplicitSaveOutcomes(composedTable),undefined);
assert.equal(resolveExplicitSaveOutcome(composedTable,'criticalSuccess',baseCompositionPackets,compositionContext).packets.length,0);
assert.equal(resolveExplicitSaveOutcome(composedTable,'success',baseCompositionPackets,compositionContext).packets[0].amount,1);
const composedOutcome=resolveExplicitSaveOutcome(composedTable,'failure',baseCompositionPackets,compositionContext);
assert.deepEqual(composedOutcome.conditions,[{name:'Frightened',value:1,durationRounds:1,expiresAt:'start',expiresOnId:liveEnemy.id}]);
assert.equal(resolveExplicitSaveOutcome(composedTable,'criticalFailure',baseCompositionPackets,compositionContext).packets[0].amount,6);
assert.equal(baseCompositionPackets[0].amount,3);
const rankTable={...composedTable,criticalFailure:{damageMultiplier:0,conditions:[{name:'Frightened',valuePerRank:1}]}};
assert.ok(validateExplicitSaveOutcomes(rankTable));
assert.ok(validateExplicitSaveOutcomes(rankTable,11));
assert.equal(resolveExplicitSaveOutcome(rankTable,'criticalFailure',[],{...compositionContext,rank:3}).conditions[0].value,3);
assert.throws(()=>resolveExplicitSaveOutcome(rankTable,'success',[],compositionContext));
assert.ok(validateExplicitSaveOutcomes({...composedTable,success:{damageMultiplier:0,conditions:[],unsupported:true}}));
const {criticalFailure:omittedOutcome,...incompleteTable}=composedTable;
assert.ok(validateExplicitSaveOutcomes(incompleteTable));
const settlementContext={...compositionContext,turnOwnerId:liveEnemy.id,fallbackDamageType:'fire',criticalDamage:false,magical:false};
const compositionInitial=[{...liveHero,currentHp:20,maxHp:20,conditions:[],tempHp:0},liveEnemy];
const compositionBefore=JSON.stringify(compositionInitial);
const composedResult=settleSaveOutcome(compositionInitial,composedOutcome,settlementContext,()=>{throw Error('No recovery die expected');});
assert.equal(composedResult.state.find(c=>c.id===liveHero.id)?.currentHp,17);
assert.ok(composedResult.state.find(c=>c.id===liveHero.id)?.conditions.some(c=>c.name==='Frightened'&&c.value===1));
assert.equal(JSON.stringify(compositionInitial),compositionBefore);
assert.throws(()=>settleSaveOutcome(compositionInitial,composedOutcome,{...settlementContext,targetId:'missing'},()=>1));
assert.throws(()=>settleSaveOutcome([...compositionInitial,compositionInitial[0]],composedOutcome,settlementContext,()=>1));
// Persistent damage keeps the same trusted application identity as ordinary
// outcome conditions. Stronger same-type damage owns the replacement.
{
 const payload={packets:[],conditions:[],persistent:[{formula:'1d4',type:'acid'}]};
 const apply=(state:Combatant[],applicationId:string,formula:string)=>settleSaveOutcome(state,{...payload,persistent:[{formula,type:'acid'}]},{...settlementContext,applicationId},()=>{throw Error('Persistent application must not roll');}).state;
 const find=(state:Combatant[])=>state.find(c=>c.id===liveHero.id)!.conditions.find(c=>c.name==='Persistent Damage'&&c.damageType==='acid');
 const first=apply(compositionInitial,'acid-first','1d4');
 assert.deepEqual(find(first),{name:'Persistent Damage',damageFormula:'1d4',damageType:'acid',sourceId:liveEnemy.id,applicationId:'acid-first'});
 const weaker=apply(first,'acid-weaker','1');
 assert.deepEqual(find(weaker),find(first));
 const stronger=apply(weaker,'acid-stronger','2d4');
 assert.equal(find(stronger)?.applicationId,'acid-stronger');
 assert.equal(find(stronger)?.sourceId,liveEnemy.id);
 assert.equal(find(stronger)?.damageFormula,'2d4');
 assert.deepEqual(find(JSON.parse(JSON.stringify(stronger))),find(stronger));
 const immunity=compositionInitial.map(a=>a.id===liveHero.id?{...a,immunities:['acid']}:a);
 assert.equal(find(apply(immunity,'acid-immune','1d4')),undefined);
 assert.equal(find(compositionInitial),undefined);
}
console.log('Shared save composition: non-spell origin, all degrees, rank gate, pure native settlement, persistent source ownership and identity rejection passed.');

const thirdSaveTarget={...compositionInitial[0],id:'third-save-target',name:'Third save target'};
const batchActors=[...compositionInitial,thirdSaveTarget];
const batchBefore=JSON.stringify(batchActors);
let sharedDamageRolls=0,saveChecks=0,settlementCalls=0;
const batchPorts:SaveBatchPorts<{degree:DegreeOfSuccess},string,{state:Combatant[]}>={
 check:(snapshot,origin,target,recipient,roll)=>{
   assert.equal(origin.id,liveEnemy.id);
   assert.equal(snapshot.find(a=>a.id===liveHero.id)?.currentHp,20);
   saveChecks++;
   assert.equal(roll(20),10);
   return {kind:'resolved',check:{degree:recipient.coverBonus===2?'success':'failure'}};
 },
 rollDamage:roll=>{sharedDamageRolls++;return [{type:'fire',amount:roll(6)}];},
 settle:(working,recipient,check,base,roll)=>{
   settlementCalls++;
   if(settlementCalls===2)assert.equal(working.find(a=>a.id===liveHero.id)?.currentHp,15);
   const outcome=resolveExplicitSaveOutcome(composedTable,check.degree,base,{originId:liveEnemy.id,targetId:recipient.id});
   // Mutation of a recipient-local copy must not change the next packet.
   base[0].amount=99;
   return settleSaveOutcome(working,outcome,{...settlementContext,targetId:recipient.id},roll);
 }
};
const batchPlan=[{id:liveHero.id,coverBonus:0},{id:thirdSaveTarget.id,coverBonus:2}];
const batchDice=[10,5,10];
const batchResult=composeSaveBatch(batchActors,liveEnemy.id,batchPlan,batchPorts,()=>batchDice.shift()!);
assert.equal(batchDice.length,0);
assert.equal(sharedDamageRolls,1);
assert.equal(saveChecks,2);
assert.equal(settlementCalls,2);
assert.equal(batchResult.state.find(a=>a.id===liveHero.id)?.currentHp,15);
assert.equal(batchResult.state.find(a=>a.id===thirdSaveTarget.id)?.currentHp,18);
assert.equal(batchResult.basePackets?.[0].amount,5);
assert.equal(batchResult.entries[0].kind==='resolved'&&batchResult.entries[0].basePackets[0].amount,5);
assert.equal(JSON.stringify(batchActors),batchBefore);
const skippedBatch=composeSaveBatch(batchActors,liveEnemy.id,batchPlan,{...batchPorts,check:()=>({kind:'skipped',detail:'immune'})},()=>{throw Error('All immune batch must not roll');});
assert.equal(skippedBatch.basePackets,undefined);
assert.equal(skippedBatch.entries.every(e=>e.kind==='skipped'),true);
assert.deepEqual(skippedBatch.state,batchActors);
assert.throws(()=>composeSaveBatch(batchActors,liveEnemy.id,[batchPlan[0],batchPlan[0]],batchPorts,()=>{throw Error('Invalid plan must not roll');}),/Invalid save batch recipients/);
assert.throws(()=>composeSaveBatch(batchActors,liveEnemy.id,[batchPlan[0],{id:'missing',coverBonus:0}],batchPorts,()=>{throw Error('Invalid plan must not roll');}),/Invalid save batch recipients/);
assert.throws(()=>composeSaveBatch(batchActors,liveEnemy.id,[{id:liveHero.id,coverBonus:1}],batchPorts,()=>{throw Error('Invalid plan must not roll');}),/Invalid save batch recipients/);
console.log('Shared save batch: one damage roll, pre-effect checks, sequential settlement, isolated packets, immune skips and preflight passed.');

const nativeSaveAbility={name:'Synthetic Breath',actions:2 as const,type:'manual' as const,description:'Synthetic mechanics fixture',traits:['fire'],saveType:'reflex' as const,dc:17};
const reviewedAbility:ReviewedSaveAbility={id:'fixture:monster:breath',source:{id:'fixture:monster:breath',kind:'creature',name:'Synthetic Breath',origin:'fixture archive'},revision:'fixture-rev',fingerprint:'fixture-fingerprint',creatureId:'fixture-monster',nativeAbility:nativeSaveAbility,review:'complete',frequency:'unlimited',actions:2,traits:['fire'],save:'reflex',dc:17,magical:false,target:{kind:'single-hostile',rangeFt:30},damage:[{formula:'1d6',type:'fire'}],outcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[{name:'Frightened',value:1}]},criticalFailure:{damageMultiplier:2,conditions:[{name:'Frightened',value:2}]}}};
const abilityOrigin={...liveEnemy,sourceEnemyId:'fixture-monster',abilities:[nativeSaveAbility],actionsRemaining:3};
const abilityRecipient={...compositionInitial[0],saves:{fortitude:3,reflex:3,will:3}};
const abilitySnapshot=initialCombatantSnapshot([abilityOrigin,abilityRecipient]);
const abilityGeometry={...spellGeometry,turnOwnerId:abilityOrigin.id};
const abilityRequest=reviewedSaveAbilityRequest('monster-save-1',abilityOrigin.id,reviewedAbility.id,{kind:'direct',targetId:abilityRecipient.id});
assert.equal(reviewedSaveAbilityIssue(reviewedAbility),undefined);
assert.ok(previewReviewedSaveAbility(abilitySnapshot,reviewedAbility,abilityRequest,abilityGeometry).allowed);
let abilityRolls=0;
const abilityResult=executeReviewedSaveAbility(abilitySnapshot,reviewedAbility,abilityRequest,0,abilityGeometry,{next:()=>{abilityRolls++;return .2;}});
assert.equal(abilityResult.status,'completed',JSON.stringify(abilityResult));
assert.equal(abilityRolls,2);
assert.equal(abilityResult.snapshot.state.find(a=>a.id===abilityOrigin.id)?.actionsRemaining,1);
assert.ok(abilityResult.snapshot.state.find(a=>a.id===abilityRecipient.id)!.currentHp<20);
assert.equal(abilitySnapshot.state[0].actionsRemaining,3);
assert.equal(abilitySnapshot.state[1].currentHp,20);
verifySaveDamageReaction(abilityOrigin,abilityRecipient,reviewedAbility,abilityRequest,abilityGeometry,abilityResult.snapshot.state[1].currentHp);
const abilityReplay=executeReviewedSaveAbility(abilityResult.snapshot,reviewedAbility,abilityRequest,0,abilityGeometry,{next:()=>{throw Error('Replay must not roll');}});
assert.equal(abilityReplay.status,'replayed');
for(const [candidate,snapshot] of [
 [reviewedAbility,initialCombatantSnapshot([{...abilityOrigin,sourceEnemyId:'other'},abilityRecipient])],
 [reviewedAbility,initialCombatantSnapshot([{...abilityOrigin,abilities:[nativeSaveAbility,nativeSaveAbility]},abilityRecipient])],
 [reviewedAbility,initialCombatantSnapshot([{...abilityOrigin,actionsRemaining:1},abilityRecipient])],
 [{...reviewedAbility,frequency:'once-per-round'} as unknown as ReviewedSaveAbility,abilitySnapshot],
 [{...reviewedAbility,traits:['attack']},abilitySnapshot]
] as [ReviewedSaveAbility,typeof abilitySnapshot][]){
 const rejectedAbility=executeReviewedSaveAbility(snapshot,candidate,abilityRequest,0,abilityGeometry,{next:()=>{throw Error('Rejected ability must not roll');}});
 assert.equal(rejectedAbility.status,'rejected');
 assert.equal(rejectedAbility.snapshot,snapshot);
}
const areaAbility:ReviewedSaveAbility={...reviewedAbility,target:{kind:'area',shape:'burst',rangeFt:30,sizeFt:10,includeOrigin:false}};
const areaRecipient={...abilityRecipient,id:'second-area-recipient',x:2,y:0};
const areaSnapshot=initialCombatantSnapshot([abilityOrigin,abilityRecipient,areaRecipient]);
const areaRequest=reviewedSaveAbilityRequest('monster-area-1',abilityOrigin.id,areaAbility.id,{kind:'area',aim:{x:1,y:0}});
let areaAbilityRolls=0;
const areaAbilityResult=executeReviewedSaveAbility(areaSnapshot,areaAbility,areaRequest,0,abilityGeometry,{next:()=>{areaAbilityRolls++;return .2;}});
assert.equal(areaAbilityResult.status,'completed',JSON.stringify(areaAbilityResult));
assert.equal(areaAbilityRolls,3);
assert.equal(areaAbilityResult.snapshot.state.find(a=>a.id===abilityOrigin.id)?.currentHp,20);
assert.equal(areaAbilityResult.snapshot.state.find(a=>a.id===abilityOrigin.id)?.actionsRemaining,1);
assert.ok(areaAbilityResult.snapshot.state.find(a=>a.id===areaRecipient.id)!.currentHp<20);
console.log('Reviewed nonspell ability: source binding, ordinary debit, native save, replay, fail-closed frequency and shared area damage passed.');

const roundFrequency:AbilityFrequency={kind:'scope',scope:'round',limit:1};
const encounterFrequency:AbilityFrequency={kind:'scope',scope:'encounter',limit:2};
const frequencyGeometry={...abilityGeometry,encounter:{...abilityGeometry.encounter,id:'frequency-fixture'},round:1,actorTurnIndex:5};
const roundAbility:ReviewedSaveAbility={...reviewedAbility,frequency:roundFrequency};
const freqRequest=reviewedSaveAbilityRequest('limited-1',abilityOrigin.id,roundAbility.id,{kind:'direct',targetId:abilityRecipient.id});
const freqResult=executeReviewedSaveAbility(abilitySnapshot,roundAbility,freqRequest,0,frequencyGeometry,{next:()=>.2});
assert.equal(freqResult.status,'completed');
const used=freqResult.snapshot.state.find(a=>a.id===abilityOrigin.id)!;
assert.equal(validateAbilityResourceState(used.abilityResources,used.id),undefined);
const replenished=initialCombatantSnapshot(freqResult.snapshot.state.map(a=>a.id===used.id?{...a,actionsRemaining:3}:a));
const freqRequest2={...freqRequest,id:'limited-2'};
assert.equal(previewReviewedSaveAbility(replenished,roundAbility,freqRequest2,frequencyGeometry).allowed,false);
assert.equal(previewReviewedSaveAbility(replenished,roundAbility,freqRequest2,{...frequencyGeometry,round:2}).allowed,true);
assert.equal(previewReviewedSaveAbility(replenished,reviewedAbility,freqRequest2,frequencyGeometry).allowed,false);
assert.equal(executeReviewedSaveAbility(freqResult.snapshot,roundAbility,freqRequest,0,frequencyGeometry,{next:()=>{throw Error('No repeat spend');}}).status,'replayed');
const resourceClock={encounterId:'frequency-fixture',round:1,actorTurnIndex:5};
const encounterLedger=spendAbilityResource(undefined,used.id,'encounter-ability',encounterFrequency,resourceClock);
const encounterLedger2=spendAbilityResource(encounterLedger,used.id,'encounter-ability',encounterFrequency,{...resourceClock,round:2});
assert.ok(abilityResourceIssue(encounterLedger2,used.id,'encounter-ability',encounterFrequency,{...resourceClock,round:3}));
const rechargeFrequency:AbilityFrequency={kind:'recharge',delay:{kind:'die',sides:4}};
const rechargeAbility:ReviewedSaveAbility={...reviewedAbility,frequency:rechargeFrequency};
assert.equal(previewReviewedSaveAbility(abilitySnapshot,rechargeAbility,freqRequest,{...frequencyGeometry,actorTurnIndex:undefined}).allowed,false);
let rechargeDice=0;
const rechargeResult=executeReviewedSaveAbility(abilitySnapshot,rechargeAbility,{...freqRequest,id:'recharge-1'},0,frequencyGeometry,{next:()=>{rechargeDice++;return .5;}});
assert.equal(rechargeResult.status,'completed');
assert.equal(rechargeDice,3);
const rechargeOrigin=rechargeResult.snapshot.state.find(a=>a.id===used.id)!;
assert.equal(rechargeOrigin.abilityResources?.entries[0].timers[0].readyTurn,8);
assert.ok(abilityResourceIssue(rechargeOrigin.abilityResources,used.id,rechargeAbility.id,rechargeFrequency,{...resourceClock,round:20,actorTurnIndex:7}));
assert.equal(abilityResourceIssue(rechargeOrigin.abilityResources,used.id,rechargeAbility.id,rechargeFrequency,{...resourceClock,round:20,actorTurnIndex:8}),undefined);
assert.ok(abilityResourceIssue(rechargeOrigin.abilityResources,used.id,rechargeAbility.id,rechargeFrequency,{...resourceClock,actorTurnIndex:4}));
const resourceCheckpoint={...checkpoint,snapshot:initialCombatantSnapshot(freqResult.snapshot.state),ownerId:used.id,presentedReceipts:0};
assert.deepEqual(decodeEncounterCheckpoint(JSON.stringify(resourceCheckpoint),identity).snapshot.state.find(a=>a.id===used.id)?.abilityResources,used.abilityResources);
const invalidResourceCheckpoint=JSON.parse(JSON.stringify(resourceCheckpoint));
invalidResourceCheckpoint.snapshot.state.find((a:Combatant)=>a.id===used.id).abilityResources.ownerId='forged-owner';
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(invalidResourceCheckpoint),identity));
console.log('Ability resources: round/encounter limits, actor-turn recharge, replay, policy binding and checkpoint validation passed.');

const fixedRecharge:AbilityFrequency={kind:'recharge',delay:{kind:'fixed',rounds:2}};
const fixedLedger=spendAbilityResource(undefined,used.id,'fixed-recharge',fixedRecharge,resourceClock,2);
assert.ok(abilityResourceIssue(fixedLedger,used.id,'fixed-recharge',fixedRecharge,{...resourceClock,actorTurnIndex:6}));
assert.equal(abilityResourceIssue(fixedLedger,used.id,'fixed-recharge',fixedRecharge,{...resourceClock,actorTurnIndex:7}),undefined);
assert.throws(()=>spendAbilityResource(undefined,used.id,'fixed-recharge',fixedRecharge,resourceClock,1));
const disruptNative={...nativeSaveAbility,traits:['fire','auditory']};
const disruptAbility:ReviewedSaveAbility={...roundAbility,traits:['fire','auditory'],nativeAbility:disruptNative};
const disruptState=initialCombatantSnapshot([{...abilityOrigin,abilities:[disruptNative],conditions:[{name:'Deafened'}]},abilityRecipient]);
const disruptionRequest={...freqRequest,id:'limited-disruption'};
const disruptedAbility=executeReviewedSaveAbility(disruptState,disruptAbility,disruptionRequest,0,frequencyGeometry,{next:()=>0});
assert.equal(disruptedAbility.status,'disrupted');
assert.equal(disruptedAbility.snapshot.state.find(a=>a.id===abilityOrigin.id)?.actionsRemaining,1);
assert.equal(disruptedAbility.snapshot.state.find(a=>a.id===abilityRecipient.id)?.currentHp,20);
assert.ok(abilityResourceIssue(disruptedAbility.snapshot.state.find(a=>a.id===abilityOrigin.id)?.abilityResources,abilityOrigin.id,disruptAbility.id,roundFrequency,resourceClock));
// Round-based recharge is not an actor-turn recharge. The actual round is
// authoritative even when initiative changes or the actor misses a turn.
const roundRecharge:AbilityFrequency={kind:'recharge',clock:'round',delay:{kind:'die',sides:4}};
const roundLedger=spendAbilityResource(undefined,used.id,'round-recharge',roundRecharge,{encounterId:'frequency-fixture',round:2},3)!;
assert.equal(roundLedger.entries[0].readyRound,5);
assert.equal(validateAbilityResourceState(roundLedger,used.id),undefined);
assert.ok(abilityResourceIssue(roundLedger,used.id,'round-recharge',roundRecharge,{...resourceClock,round:4,actorTurnIndex:99}));
assert.equal(abilityResourceIssue(roundLedger,used.id,'round-recharge',roundRecharge,{encounterId:'frequency-fixture',round:5}),undefined);
assert.ok(abilityResourceIssue(roundLedger,used.id,'round-recharge',rechargeFrequency,{...resourceClock,round:5}));
assert.ok(abilityResourceIssue(roundLedger,used.id,'round-recharge',roundRecharge,{...resourceClock,round:1}));
assert.ok(abilityResourceIssue(roundLedger,used.id,'round-recharge',roundRecharge,{encounterId:'foreign',round:5}));
assert.throws(()=>spendAbilityResource(undefined,used.id,'round-recharge',roundRecharge,resourceClock,5));
const malformedRoundLedger=structuredClone(roundLedger);
malformedRoundLedger.entries[0].readyRound=20;
assert.ok(validateAbilityResourceState(malformedRoundLedger,used.id));
const renewedRoundLedger=spendAbilityResource(roundLedger,used.id,'round-recharge',roundRecharge,{encounterId:'frequency-fixture',round:5},1)!;
assert.equal(renewedRoundLedger.entries[0].readyRound,6);
console.log('Fixed and round recharge validation and disrupted limited-use attempt passed.');

const sequenceContext={...compositionContext,transactionId:'mixed-composition',encounterId:'fixture-encounter',turnOwnerId:liveEnemy.id};
export const sequenceEffect:CompiledEffectDefinition={source:{id:'spell-effects:sequence-fixture',kind:'spell',name:'Synthetic sequence effect',origin:'fixture'},duration:{kind:'origin-start-or-elapsed',seconds:6,rounds:1},members:[{id:'spell-effects:sequence-fixture/rule:0',kind:'modifier',selectors:['will'],type:'status',value:-1,predicate:{all:[]},requiresEffectTraits:false}]};
const sequenceSteps:RecipientEffectStep[]=[
 {id:'damage-and-condition',kind:'save-outcome',table:composedTable,degree:'failure',basePackets:[{type:'fire',amount:5}],fallbackDamageType:'fire',magical:false},
 {id:'healing',kind:'heal',amount:2},
 {id:'effect',kind:'compiled-effect',definition:sequenceEffect}
];
const sequenceBefore=JSON.stringify(compositionInitial);
const sequenceResult=planRecipientEffects(compositionInitial,sequenceContext,sequenceSteps,()=>{throw Error('Unexpected die');});
const sequenceTarget=sequenceResult.state.find(a=>a.id===liveHero.id)!;
assert.equal(sequenceTarget.currentHp,17);
assert.ok(sequenceTarget.conditions.some(c=>c.name==='Frightened'));
assert.equal(liveCompiledModifiers(sequenceTarget,'will')[0].value,-1);
assert.deepEqual(sequenceResult.receipts.map(r=>r.kind),['save-outcome','heal','compiled-effect']);
assert.equal(JSON.stringify(compositionInitial),sequenceBefore);
assert.deepEqual(replayRecipientEffects(compositionInitial,sequenceContext,sequenceSteps,sequenceResult.dice).state,sequenceResult.state);
assert.equal(liveCompiledModifiers(tickLiveCompiledEffects(sequenceTarget,[liveEnemy.id],'start'),'will').length,0);
assert.ok(recipientEffectCompositionIssue(compositionInitial,sequenceContext,[...sequenceSteps,{id:'bad',kind:'heal',amount:1}]));
assert.ok(recipientEffectCompositionIssue(compositionInitial,sequenceContext,[...sequenceSteps,{id:'duplicate-effect',kind:'compiled-effect',definition:sequenceEffect}]));
assert.ok(recipientEffectCompositionIssue(compositionInitial,sequenceContext,[...sequenceSteps,{id:'broken',kind:'compiled-effect',definition:{...sequenceEffect,duration:{kind:'encounter'}}}]));
assert.ok(recipientEffectCompositionIssue(sequenceResult.state,sequenceContext,sequenceSteps));
assert.throws(()=>replayRecipientEffects(compositionInitial,sequenceContext,sequenceSteps,[{sides:20,value:1}]),/Unused composition/);
assert.throws(()=>planRecipientEffects(compositionInitial,sequenceContext,[...sequenceSteps,{id:'bad',kind:'heal',amount:-1}],()=>{throw Error('Invalid plan must not roll');}),/Invalid or duplicate healing/);
console.log('Reviewed recipient effect sequence: native damage/condition/healing/group settlement, replay, expiry and fail-closed preflight passed.');

import './rules-condition-floor.cases';
import './rules-daily-ability.cases';

import {withMentalEffectSave} from '../src/lib/rules/effects/effectSaveOrigin';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import type {ImportedFeat} from '../src/types/pf2e';
{
 const feature:ImportedFeat={id:'class-features:Wpdeh6EkcAKA60oH',publishedFeatSourceId:'class-features:Wpdeh6EkcAKA60oH',name:'Stubborn',category:'Feature',level:3,actions:'passive',ruleStatus:'resolved',summary:''};
 const gunslinger:Combatant={...liveHero,className:'Gunslinger',level:3,feats:[feature],conditions:[],saves:{fortitude:5,reflex:5,will:8},initiative:20};
 const foe={...liveEnemy,initiative:10,conditions:[]};
 const apply=(a:Combatant,degree:DegreeOfSuccess,save:'will'|'fortitude')=>settleSaveOutcome([a,foe],{
  packets:[],persistent:[],conditions:withMentalEffectSave([{name:'Controlled'},{name:'Clumsy',value:1}],20,save,['mental'])
 },{...settlementContext,originId:foe.id,targetId:a.id,applicationId:'stubborn-original',saveDegree:degree},()=>1).state;
 const g={turnOwnerId:foe.id,round:1,encounterId:spellGeometry.encounter.id,sizeGeometry:{encounter:spellGeometry.encounter,tileMap:spellGeometry.tileMap}};
 const boundary=(actors:Combatant[],random:number)=>executeEndTurn(initialCombatantSnapshot(actors),endTurnRequest('stubborn-boundary',foe.id),g,0,{next:()=>random}).snapshot;
 const failed=apply(gunslinger,'failure','will');
 assert.equal(failed[0].conditions.find(c=>c.name==='Controlled')?.effectSave?.retryAtNextStart,true);
 const success=boundary(failed,.95);
 assert.equal(success.receipts.at(-1)?.status,'completed');
 assert.equal(success.state[0].conditions.some(c=>c.name==='Controlled'),false);
 assert.ok(success.state[0].conditions.some(c=>c.name==='Clumsy'));
 assert.equal(success.receipts.at(-1)?.events.filter(e=>e.data.label==='Control recovery').length,1);
 const retryFailed=boundary(failed,.1);
 assert.ok(retryFailed.state[0].conditions.some(c=>c.name==='Controlled'));
 assert.equal(retryFailed.state[0].conditions.find(c=>c.name==='Controlled')?.effectSave?.retryAtNextStart,undefined);
 for(const rejected of [apply(gunslinger,'criticalFailure','will'),apply(gunslinger,'failure','fortitude'),apply({...gunslinger,feats:[]},'failure','will'),retryFailed.state]){
  assert.equal(rejected[0].conditions.find(c=>c.name==='Controlled')?.effectSave?.retryAtNextStart,undefined);
  const result=boundary(rejected,.95);
  assert.equal(result.receipts.at(-1)?.events.filter(e=>e.data.label==='Control recovery').length,0);
 }
}
