import { decodeEncounterCheckpoint, saveEncounterCheckpoint, loadEncounterCheckpoint, encounterCheckpointIdentity, type EncounterCheckpoint } from '../src/lib/rules/integration/encounterCheckpoint';
import assert from 'node:assert/strict';
import type { Combatant, WeaponAttack, CombatEncounterData } from '../src/types/pf2e';
import { initialCombatantSnapshot, previewBasicAction, strikeRequest, dispatchCombatAction, resumeCombatAction, moveRequest, updateLegacyCombatants } from '../src/lib/rules/integration/basicCombatActions';
import {areaSaveSpellRequest,directSaveSpellRequest,previewDirectSaveSpell,executeDirectSaveSpell,resumeDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {buildCastOptions} from '../src/lib/spellcasting';
import {canRouteDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {applyLiveCompiledEffect,validateLiveCompiledEffects,liveCompiledEffectIssue} from '../src/lib/rules/integration/liveCompiledEffects';
import type {CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
import {getEffectiveAC,getEffectiveAttackBonus,resolveEffectSave,resolveEffectiveSave,resolveCombatSkillCheck,resolveCombatPerceptionCheck,resolveCombatPerceptionDC,tickConditionDurations} from '../src/lib/combatEngine';
import {reviewedAtomicDirectSaveSource} from '../src/lib/pf2eRulesCompendium';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {heightenSpell} from '../src/lib/spellcasting';
import {activateCompiledEffect,emptyCompiledEffects,settleCompiledEffectAction,advanceCompiledEffects} from '../src/lib/rules/effects/compiledEffects';
import {previewEffectLifecycleAction,executeEffectLifecycleAction,effectLifecycleRequest} from '../src/lib/rules/integration/atomicEffectAction';
import {validateCompiledActionState} from '../src/lib/rules/integration/liveCompiledEffects';
import {bindPostResolutionEvent,selectReviewedFollowUp,type ReviewedFollowUp} from '../src/lib/rules/integration/postResolutionEvents';
import type {ActionInstance,RuleEvent} from '../src/lib/rules/core/contracts';
import {planReviewedFollowUp,applyReviewedFollowUpChange,type ReviewedFollowUpDefinition,type FollowUpPorts} from '../src/lib/rules/integration/reviewedFollowUpSettlement';
import {applyChanges} from '../src/lib/rules/core/transactions';
import type {StampedRuntimeSource} from '../src/lib/rules/core/reviewedRollProjection';
import { request, attack, quick, debit, restored, child, identity, checkpoint } from './rules-atomic-strike.core-reactions-checkpoints.cases';
import { doubleEvents } from './rules-atomic-strike.outcome-and-paired-actions.cases';
import { directSpell, directCaster, spellHero, saveEnemy, spellGeometry, spellSelection, liveHero, liveEnemy } from './rules-atomic-strike.spell-transactions.cases';
import { sequenceEffect } from './rules-atomic-strike.save-batches-and-resources.cases';


const publishedDespair=resolveSpellEntry('Agonizing Despair',3,'occult',5);
assert.equal(publishedDespair.ruleStatus,'resolved');
assert.equal(reviewedAtomicDirectSaveSource(publishedDespair),'spells:nplNt08TvokZUxtR');
assert.equal(reviewedAtomicDirectSaveSource(heightenSpell(publishedDespair,5)),'spells:nplNt08TvokZUxtR');
assert.equal(reviewedAtomicDirectSaveSource({...publishedDespair,damageFormula:'1d4'}),undefined);
assert.equal(reviewedAtomicDirectSaveSource({...publishedDespair,sourceBook:'Other source'}),undefined);
assert.equal(reviewedAtomicDirectSaveSource({...publishedDespair,conditionApplied:{name:'Prone'}}),undefined);
assert.equal(reviewedAtomicDirectSaveSource({...publishedDespair,manualOnly:true}),undefined);
assert.equal(reviewedAtomicDirectSaveSource({...directSpell,ruleStatus:'resolved'}),undefined);
const publishedHero={...spellHero,level:5,spellcasters:[{...directCaster,tradition:'occult' as const,slotsMax:{3:1},slotsUsed:{},spells:[publishedDespair]}]};
const publishedTarget={...saveEnemy,currentHp:100,maxHp:100,conditions:[]};
const publishedInitial=initialCombatantSnapshot([publishedHero,publishedTarget]);
const publishedOption=buildCastOptions(publishedHero)[0];
const publishedSelection={actorId:publishedHero.id,optionKey:publishedOption.key,rank:3,actionCost:2 as const};
const publishedRequest=directSaveSpellRequest('published-despair',publishedSelection,publishedTarget.id);
assert.equal(canRouteDirectSaveSpell(publishedInitial,publishedRequest,spellGeometry,publishedOption.spell),true,JSON.stringify(previewDirectSaveSpell(publishedInitial,publishedRequest,spellGeometry)));
assert.equal(canRouteDirectSaveSpell(publishedInitial,publishedRequest,spellGeometry,{...publishedOption.spell,damageFormula:'1d4'}),false);
for(const [natural,degree,damage,frightened] of [[1,'criticalFailure',24,3],[10,'failure',12,2],[17,'success',6,1],[20,'criticalSuccess',0,0]] as const){
 let n=0;
 const result=executeDirectSaveSpell(publishedInitial,publishedRequest,0,spellGeometry,{next:()=>n++===0?(natural-.5)/20:2.5/6});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state.find(a=>a.id===publishedTarget.id)?.currentHp,100-damage);
 assert.equal(result.snapshot.state.find(a=>a.id===publishedTarget.id)?.conditions.find(c=>c.name==='Frightened')?.value??0,frightened);
 assert.equal(result.snapshot.state.find(a=>a.id===publishedHero.id)?.actionsRemaining,1);
 assert.equal(result.snapshot.state.find(a=>a.id===publishedHero.id)?.spellcasters?.[0].slotsUsed[3],1);
 assert.ok(result.snapshot.receipts[0].events.some(e=>e.type==='check.degree'&&e.data.degree===degree));
 assert.ok(result.snapshot.receipts[0].changes.some(c=>c.type==='spell.save-outcome'&&c.source.id==='spells:nplNt08TvokZUxtR'));
 const restored=decodeEncounterCheckpoint(JSON.stringify({...checkpoint,snapshot:result.snapshot,presentedReceipts:0,ownerId:publishedHero.id}),identity).snapshot;
 const replay=executeDirectSaveSpell(restored,publishedRequest,0,spellGeometry,{next:()=>{throw Error('Published replay must not roll');}});
 assert.equal(replay.status,'replayed');
}
const despairInterrupted=initialCombatantSnapshot([{...publishedHero,conditions:[{name:'Stupefied',value:2}]},publishedTarget]);
const despairDisrupted=executeDirectSaveSpell(despairInterrupted,publishedRequest,0,spellGeometry,{next:()=>0});
assert.equal(despairDisrupted.status,'disrupted');
assert.equal(despairDisrupted.snapshot.state[0].spellcasters?.[0].slotsUsed[3],1);
assert.equal(despairDisrupted.snapshot.state[1].currentHp,100);
const resolvedUnknown={...directSpell,ruleStatus:'resolved' as const};
const resolvedUnknownHero={...spellHero,spellcasters:[{...directCaster,spells:[resolvedUnknown]}]};
const resolvedUnknownState=initialCombatantSnapshot([resolvedUnknownHero,saveEnemy]);
const resolvedUnknownRequest=directSaveSpellRequest('resolved-unknown',{...spellSelection,optionKey:buildCastOptions(resolvedUnknownHero)[0].key},saveEnemy.id);
assert.equal(canRouteDirectSaveSpell(resolvedUnknownState,resolvedUnknownRequest,spellGeometry,resolvedUnknown),false);
assert.equal(executeDirectSaveSpell(resolvedUnknownState,resolvedUnknownRequest,0,spellGeometry,{next:()=>{throw Error('Rejected spell must not roll');}}).status,'rejected');
console.log('Published Agonizing Despair direct route: exact source, heightening, four outcomes, slot debit, checkpoint replay, disruption and fallback rejection passed.');

for(const [name,rank,archiveId,condition,tradition] of [
 ['Enfeeble',1,'spells:J7Y7tl0bbdz7TcCc','Enfeebled','arcane'],
 ['Enfeeble',2,'spells:J7Y7tl0bbdz7TcCc','Enfeebled','arcane'],
 ['Enfeeble',3,'spells:J7Y7tl0bbdz7TcCc','Enfeebled','arcane'],
 ['Stupefy',2,'spells:CQb8HtQ1BPeZmu9h','Stupefied','occult'],
 ['Stupefy',3,'spells:CQb8HtQ1BPeZmu9h','Stupefied','occult']
] as const){
 const spell=resolveSpellEntry(name,rank,tradition,5);
 assert.equal(reviewedAtomicDirectSaveSource(spell),archiveId,name+' '+rank);
 assert.equal(reviewedAtomicDirectSaveSource({...spell,saveOutcomes:{...spell.saveOutcomes!,success:{damageMultiplier:0,conditions:[]}}}),undefined);
 const caster={...spellHero,level:5,spellcasters:[{...directCaster,tradition,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const target={...publishedTarget};
 const initial=initialCombatantSnapshot([caster,target]);
 const selection={actorId:caster.id,optionKey:buildCastOptions(caster)[0].key,rank,actionCost:2 as const};
 const request=directSaveSpellRequest('published:'+name+':'+rank,selection,target.id);
 assert.ok(canRouteDirectSaveSpell(initial,request,spellGeometry,buildCastOptions(caster)[0].spell),JSON.stringify(previewDirectSaveSpell(initial,request,spellGeometry)));
 for(const [natural,value,rounds] of [[1,3,10],[10,2,10],[17,1,1],[20,0,0]] as const){
   let count=0;
   const result=executeDirectSaveSpell(initial,request,0,spellGeometry,{next:()=>{count++;return (natural-.5)/20;}});
   assert.equal(result.status,'completed',JSON.stringify(result));
   assert.equal(count,1);
   const victim=result.snapshot.state.find(a=>a.id===target.id)!;
   const status=victim.conditions.find(c=>c.name===condition);
   assert.equal(status?.value??0,value);
   assert.equal(status?.durationRounds??0,rounds);
   if(value){assert.equal(status?.expiresOnId,caster.id);assert.equal(status?.expiresAt,'start');}
   assert.equal(victim.currentHp,100);
   assert.equal(result.snapshot.state[0].actionsRemaining,1);
   assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1);
   const restored=decodeEncounterCheckpoint(JSON.stringify({...checkpoint,snapshot:result.snapshot,presentedReceipts:0,ownerId:caster.id}),identity).snapshot;
   assert.equal(executeDirectSaveSpell(restored,request,0,spellGeometry,{next:()=>{throw Error('Replay must not roll');}}).status,'replayed');
 }
 const heightened=heightenSpell(spell,4);
 assert.equal(reviewedAtomicDirectSaveSource(heightened),archiveId);
 assert.equal(reviewedAtomicDirectSaveSource({...heightened,rank:11}),undefined);
 assert.equal(reviewedAtomicDirectSaveSource({...heightened,saveOutcomes:{...heightened.saveOutcomes!,success:{damageMultiplier:0,conditions:[]}}}),undefined);
}
console.log('Published Enfeeble 1–3 and Stupefy 2–3 plus rank 4 admission: exact admission, all degrees, durations, debit and checkpoint replay passed.');

const sustainedDef:CompiledEffectDefinition={...sequenceEffect,duration:{kind:'sustained',maximumSeconds:60}};
const sustainActivation={id:'sustain-application',originId:liveHero.id,recipientId:liveHero.id,clock:{kind:'combat' as const,encounterId:'fixture',turnOwnerId:liveHero.id,phase:'during-turn' as const,nowSeconds:100}};
const sustainActive=activateCompiledEffect(emptyCompiledEffects(),sustainedDef,sustainActivation);
assert.throws(()=>activateCompiledEffect(emptyCompiledEffects(),sustainedDef,{...sustainActivation,clock:{...sustainActivation.clock,nowSeconds:undefined}}));
const sustainNext=advanceCompiledEffects(sustainActive,{kind:'turn',actorId:liveHero.id,boundary:'end'}).state;
const sustainActors=initialCombatantSnapshot([{...liveHero,compiledEffects:sustainNext,actionsRemaining:3},liveEnemy]);
assert.equal(validateCompiledActionState(sustainNext,liveHero.id,new Set([liveHero.id,liveEnemy.id])),undefined);
assert.ok(validateLiveCompiledEffects(sustainNext,liveHero.id,new Set([liveHero.id,liveEnemy.id])));
const liveSustained=applyLiveCompiledEffect([{...liveHero,actionsRemaining:3},liveEnemy],sustainedDef,{id:'live-sustain',originId:liveHero.id,recipientId:liveHero.id,encounterId:'fixture',turnOwnerId:liveHero.id});
assert.equal(validateLiveCompiledEffects(liveSustained[0].compiledEffects!,liveHero.id,new Set([liveHero.id,liveEnemy.id])),undefined);
assert.equal(liveSustained[0].compiledEffects?.groups[0].duration.kind,'sustained-turn');
export const liveSustainReady=tickConditionDurations(liveSustained,[liveHero.id],'end').combatants;
assert.equal(liveSustainReady[0].compiledEffects?.groups[0].duration.kind,'sustained-turn');
assert.equal(tickConditionDurations(liveSustainReady,[liveHero.id],'end').combatants[0].compiledEffects,undefined);
const sustainBinding={effectId:sustainActivation.id,ownerId:liveHero.id,recipientId:liveHero.id,sourceId:sustainedDef.source.id,dismissActors:[liveHero.id]};
const sustainRequest=effectLifecycleRequest('sustain-action',liveHero.id,'sustain',liveHero.id,sustainActivation.id);
const sustainClock={turnOwnerId:liveHero.id,nowSeconds:106};
assert.ok(previewEffectLifecycleAction(sustainActors,sustainRequest,sustainBinding,sustainClock).allowed);
const sustainResult=executeEffectLifecycleAction(sustainActors,sustainRequest,sustainBinding,sustainClock,0,{next:()=>{throw Error('Sustain must not roll');}});
assert.equal(sustainResult.status,'completed');
assert.equal(sustainResult.snapshot.state[0].actionsRemaining,2);
const quickSustainActors=initialCombatantSnapshot(sustainActors.state.map(c=>c.id===liveHero.id?{...c,actionsRemaining:0,quickenedAction:true,conditions:[...c.conditions,{name:'Quickened' as const,extraActions:['sustain']}]}:c));
const quickSustainResult=executeEffectLifecycleAction(quickSustainActors,{...sustainRequest,id:'quick-sustain'},sustainBinding,sustainClock,0,{next:()=>{throw Error('Sustain must not roll');}});
assert.equal(quickSustainResult.status,'completed');
assert.equal(quickSustainResult.snapshot.state[0].quickenedAction,false);
assert.equal(quickSustainResult.snapshot.state[0].actionsRemaining,0);
assert.deepEqual(sustainResult.snapshot.state[0].compiledEffects?.groups[0].duration,{kind:'sustained',actorId:liveHero.id,remaining:2,expiresAtSeconds:160});
assert.equal(executeEffectLifecycleAction(sustainResult.snapshot,sustainRequest,sustainBinding,sustainClock,0,{next:()=>{throw Error('Replay');}}).status,'replayed');
assert.equal(previewEffectLifecycleAction(sustainActors,sustainRequest,{...sustainBinding,sourceId:'foreign'},sustainClock).allowed,false);
assert.equal(previewEffectLifecycleAction(sustainActors,sustainRequest,sustainBinding,{...sustainClock,nowSeconds:160}).allowed,false);
const dismissRequest=effectLifecycleRequest('dismiss-action',liveHero.id,'dismiss',liveHero.id,sustainActivation.id);
const dismissResult=executeEffectLifecycleAction(sustainResult.snapshot,dismissRequest,sustainBinding,sustainClock,1,{next:()=>{throw Error('Dismiss must not roll');}});
assert.equal(dismissResult.status,'completed');
assert.equal(dismissResult.snapshot.state[0].actionsRemaining,1);
assert.equal(dismissResult.snapshot.state[0].compiledEffects,undefined);
const disruptedSustain=settleCompiledEffectAction(sustainNext,{effectId:sustainActivation.id,actorId:liveHero.id,action:'sustain',outcome:'disrupted',nowSeconds:106,duringOwnerTurn:true},sustainBinding);
assert.ok(disruptedSustain.ok);
if(disruptedSustain.ok){assert.equal(disruptedSustain.state.groups.length,0);assert.equal(disruptedSustain.state.modifiers.length,0);}
console.log('Headless compiled Sustain/Dismiss: explicit clock, native debit, exact source, replay, expiry and cleanup passed.');

const childAttackEvent=doubleEvents.find(e=>e.type==='check.after'&&e.data.kind==='attack')!;
assert.ok(childAttackEvent.instance);
const childAttackBinding={instance:childAttackEvent.instance!,recipientId:childAttackEvent.targetIds[0],kind:'attack-result' as const};
const childAttackScope=bindPostResolutionEvent(childAttackEvent,childAttackBinding);
assert.ok(childAttackScope&&childAttackScope.kind==='attack-result');
if(childAttackScope&&childAttackScope.kind==='attack-result'){
 const attackFollow:ReviewedFollowUp={sourceId:'fixture-feature',occurrenceId:'feature-acquisition',ownerId:childAttackScope.instance.actorId,ownerRole:'origin',actionId:childAttackScope.instance.actionId,allowedModes:['subordinate'],trigger:{kind:'attack-result',degrees:[childAttackScope.degree]}};
 const key=selectReviewedFollowUp(childAttackScope,attackFollow,new Set());
 assert.ok(key);
 assert.equal(selectReviewedFollowUp(childAttackScope,attackFollow,new Set([key!])),undefined);
 assert.equal(selectReviewedFollowUp(childAttackScope,{...attackFollow,ownerId:'foreign'},new Set()),undefined);
 assert.equal(selectReviewedFollowUp(childAttackScope,{...attackFollow,allowedModes:['ordinary']},new Set()),undefined);
 assert.notEqual(selectReviewedFollowUp(childAttackScope,{...attackFollow,occurrenceId:'other-acquisition'},new Set()),key);
}
assert.equal(bindPostResolutionEvent({...childAttackEvent,instance:undefined},childAttackBinding),undefined);
assert.equal(bindPostResolutionEvent({...childAttackEvent,targetIds:[...childAttackEvent.targetIds,'other']},childAttackBinding),undefined);
const eventCast=executeDirectSaveSpell(publishedInitial,publishedRequest,0,spellGeometry,{next:()=>.45});
assert.equal(eventCast.status,'completed');
const castSaveEvent=eventCast.snapshot.receipts[0].events.find(e=>e.type==='check.degree')!;
const castInstance:ActionInstance={id:publishedRequest.id,rootId:publishedRequest.id,actionId:publishedRequest.actionId,actorId:publishedRequest.actorId,mode:'ordinary'};
const castScope=bindPostResolutionEvent(castSaveEvent,{instance:castInstance,recipientId:publishedTarget.id,kind:'save-result'});
assert.ok(castScope&&castScope.kind==='save-result');
assert.equal(bindPostResolutionEvent(castSaveEvent,{instance:castInstance,recipientId:publishedTarget.id,kind:'attack-result'}),undefined);
const damageEvent:RuleEvent={id:'damage-fixture',transactionId:castInstance.rootId,actorId:castInstance.actorId,actionId:castInstance.actionId,type:'damage.after',targetIds:[publishedTarget.id],data:{amount:5,hpLost:0}};
const damageBinding={instance:castInstance,recipientId:publishedTarget.id,kind:'damage-result' as const,damageWitness:{beforeHp:10,afterHp:10}};
const damageScope=bindPostResolutionEvent(damageEvent,damageBinding);
assert.ok(damageScope&&damageScope.kind==='damage-result');
if(damageScope&&damageScope.kind==='damage-result'){
 const damageFollow:ReviewedFollowUp={sourceId:'fixture-damage',occurrenceId:'acquired-damage',ownerId:publishedTarget.id,ownerRole:'recipient',actionId:castInstance.actionId,allowedModes:['ordinary'],trigger:{kind:'damage-result',measure:'damage',minimum:1}};
 assert.ok(selectReviewedFollowUp(damageScope,damageFollow,new Set()));
 assert.equal(selectReviewedFollowUp(damageScope,{...damageFollow,trigger:{kind:'damage-result',measure:'hp-lost',minimum:1}},new Set()),undefined);
}
assert.equal(bindPostResolutionEvent(damageEvent,{...damageBinding,damageWitness:{beforeHp:10,afterHp:9}}),undefined);
assert.equal(bindPostResolutionEvent(damageEvent,{...damageBinding,damageWitness:undefined}),undefined);
console.log('Post-resolution binding: actual child attack and spell save events, scoped ownership, replay key and damage witness passed.');

const followSource={id:'feats:synthetic-follow-up',kind:'feat' as const,name:'Synthetic reviewed follow-up',origin:'fixture'};
const followStamp:StampedRuntimeSource={acquisition:{ownerId:castInstance.actorId,instanceId:'fixture-acquisition',documentId:followSource.id,kind:'intrinsic',activation:'active'},revision:'fixture-r1',fingerprint:'a'.repeat(64)};
const followReview:ReviewedFollowUpDefinition={occurrence:{source:followSource,revision:followStamp.revision,path:'fixture.rider'},fingerprint:followStamp.fingerprint,acquisitionId:followStamp.acquisition.instanceId,actionId:castInstance.actionId,trigger:{kind:'save-result',degrees:['failure','criticalFailure']},recipient:'owner',steps:[{id:'heal',kind:'heal',amount:3}],effectSourceIds:[],ownership:'disjoint'};
const followEvidence={event:castSaveEvent,binding:{instance:castInstance,recipientId:publishedTarget.id,kind:'save-result' as const},encounterId:'fixture',turnOwnerId:castInstance.actorId};
const followState=eventCast.snapshot.state.map(a=>a.id===castInstance.actorId?{...a,currentHp:10,maxHp:20,conditions:[]}:a);
const followBefore=JSON.stringify(followState);
const followPorts:FollowUpPorts={inventory:()=>({sources:[followStamp],issues:[]}),authorize:()=>true}; // synthetic independent review only
const noFollowRoll=()=>{throw Error('Literal healing does not roll');};
const followPlan=planReviewedFollowUp(followState,followReview,followEvidence,followPorts,[],noFollowRoll);
assert.ok(followPlan);
const followMutation=(state:readonly Combatant[],change:import('../src/lib/rules/core/contracts').StateChange)=>applyReviewedFollowUpChange(state,followReview,followEvidence,followPorts,change);
const afterFollow=applyChanges(followState,[followPlan!.change],followMutation,new Set());
assert.equal(afterFollow.find(a=>a.id===castInstance.actorId)?.currentHp,13);
assert.equal(JSON.stringify(followState),followBefore);
assert.equal(planReviewedFollowUp(followState,followReview,followEvidence,followPorts,[followPlan!.change],noFollowRoll),undefined);
assert.throws(()=>applyChanges(followState,[followPlan!.change,followPlan!.change],followMutation,new Set()),/Duplicate/);
assert.throws(()=>applyReviewedFollowUpChange(followState,followReview,followEvidence,followPorts,{...followPlan!.change,entityId:'foreign'}),/identity mismatch/);
for(const stamp of [{...followStamp,revision:'stale'},{...followStamp,fingerprint:'b'.repeat(64)},{...followStamp,acquisition:{...followStamp.acquisition,activation:'inactive' as const}}]){
 assert.throws(()=>planReviewedFollowUp(followState,followReview,followEvidence,{...followPorts,inventory:()=>({sources:[stamp],issues:[]})},[],noFollowRoll),/Inactive or stale/);
}
assert.throws(()=>planReviewedFollowUp(followState,followReview,followEvidence,{...followPorts,authorize:()=>false},[],noFollowRoll),/authorization/);
assert.throws(()=>planReviewedFollowUp(followState,followReview,followEvidence,{...followPorts,inventory:()=>({sources:[followStamp,followStamp],issues:[]})},[],noFollowRoll),/ambiguous/);
assert.equal(planReviewedFollowUp(followState,{...followReview,trigger:{kind:'save-result',degrees:['criticalSuccess']}},followEvidence,followPorts,[],noFollowRoll),undefined);
console.log('Reviewed follow-up settlement: actual save event, stamped acquisition, exact native state change, healing and duplicate rejection passed.');

import {encounterRoundSeconds,encounterTimeScope} from '../src/lib/rules/integration/encounterTime';
import {executeBoardTurnTransition} from '../src/lib/rules/integration/boardTurnLifecycle';
import {refreshScopedEffect} from '../src/lib/rules/effects/sourceScopedEffects';
{
 assert.equal(encounterRoundSeconds(100,1),100);
 assert.equal(encounterRoundSeconds(100,2),106);
 assert.equal(encounterRoundSeconds(undefined,2),undefined);
 assert.equal(encounterRoundSeconds(100,0),undefined);
 assert.notEqual(encounterTimeScope('fixture',100),encounterTimeScope('fixture',106));
 assert.equal(encounterTimeScope('fixture',undefined),'fixture');
 const scoped={ownerId:spellHero.id,sourceId:'fixture:elapsed',targetId:saveEnemy.id,option:'first'};
 const effects=refreshScopedEffect(refreshScopedEffect([],scoped,{kind:'elapsed',expiresAtSeconds:106}),{...scoped,option:'second'},{kind:'elapsed',expiresAtSeconds:112});
 for(const start of [100,undefined]){
  let actors:Combatant[]=[{...spellHero,sourceScopedEffects:effects},saveEnemy],turnIndex=0,round=1;
  const end=()=>executeBoardTurnTransition({turnOwner:actors[turnIndex],combatants:actors,encounterStartSeconds:start,turnIndex,round,
    setRound:update=>{round=update(round);},setCombatants:update=>{actors=update(actors);},setTurnIndex:index=>{turnIndex=index;},
    applyDamageToCombatant:()=>{throw Error('No damage expected');},spawnVfx:()=>{},spawnFloat:()=>{},showResultBanner:()=>{},pushLog:()=>{}});
  end();assert.equal(round,1);assert.equal(actors[0].sourceScopedEffects?.length,2);
  end();assert.equal(round,2);assert.equal(actors[0].sourceScopedEffects?.length,start===undefined?2:1);
  actors=JSON.parse(JSON.stringify(actors));
  end();end();assert.equal(round,3);assert.equal(actors[0].sourceScopedEffects?.length,start===undefined?2:0);
 }
 console.log('Native round boundary: one six-second elapsed event per wrap, exact expiry and unknown clock isolation.');
}

 // Actual admitted area spell: friendly-fire saves use the same native fortune
 // window, with only the recipient's Hero Point spent, not the caster's.
{
 const spell=resolveSpellEntry('Breathe Fire',1,'arcane',1);
 const caster:Combatant={...spellHero,x:1,y:1,heroPoints:1,spellcasters:[{...directCaster,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const ally:Combatant={...hero,id:'area-save-ally',x:2,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:1,reactionAvailable:false};
 const initial=initialCombatantSnapshot([caster,ally]);
 const selection={actorId:caster.id,optionKey:buildCastOptions(caster)[0].key,rank:1,actionCost:2 as const};
 const geom={...spellGeometry,outcomeWindows:true,defensiveWindows:true};
 const request=areaSaveSpellRequest('published-breathe-fire-fortune',selection,{x:2,y:1},initial.state,spell,geom);
 assert.ok(request);
 assert.deepEqual(request.targetIds,[ally.id]);
 assert.ok(previewDirectSaveSpell(initial,request,geom).allowed,JSON.stringify(previewDirectSaveSpell(initial,request,geom)));
 assert.equal(previewDirectSaveSpell(initial,request,{...geom,outcomeWindows:false}).allowed,false);
 const offered=executeDirectSaveSpell(initial,request,0,geom,{next:()=>.1});
 assert.equal(offered.status,'pending',JSON.stringify(offered));
 assert.deepEqual(offered.snapshot.state,initial.state);
 const prompt=pendingCombatPrompt(offered.snapshot)!;
 assert.equal(prompt.reactorId,ally.id);
 assert.equal(prompt.choices[0].actionId,'fortune:hero-point');
 const accept=combatPromptDecision(prompt,prompt.choices[0].id),keep=combatPromptDecision(prompt,null);
 const improved=resumeDirectSaveSpell(offered.snapshot,request,accept,geom,{next:()=>.99});
 const ordinary=resumeDirectSaveSpell(offered.snapshot,request,keep,geom,{next:()=>.1});
 assert.equal(improved.status,'completed',JSON.stringify(improved));
 assert.equal(ordinary.status,'completed',JSON.stringify(ordinary));
 assert.equal(improved.snapshot.state[0].actionsRemaining,1);
 assert.equal(improved.snapshot.state[0].heroPoints,1);
 assert.equal(improved.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
 assert.equal(improved.snapshot.state[1].heroPoints,0);
 assert.equal(improved.snapshot.state[1].currentHp,100);
 assert.equal(ordinary.snapshot.state[1].heroPoints,1);
 assert.ok(ordinary.snapshot.state[1].currentHp<100);
 assert.deepEqual(resumeDirectSaveSpell(improved.snapshot,request,accept,geom,{next:()=>{throw Error('No reroll on replay');}}).snapshot,improved.snapshot);
}
console.log('Admitted area spell recipient Hero Point choice, single spell payment and replay passed.');
