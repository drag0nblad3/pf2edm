import type {Combatant,SceneHazardPlacement} from '../../../types/pf2e';
import {bindPublishedHazard,resolveHazardSaveEffect,type BoundPublishedHazard,type PublishedHazardBinding,type HazardArea,type HazardSaveEffect} from './hazardSaveEffects';
import {resolveHazardCheck,type HazardCheckActor} from './hazardChecks';
import {checkedDie,type DieRoller} from '../resolution/checks';
import {counteract} from '../effects/counteract';
import {settleCheckProgress,multiSuccessCheckProgress} from '../resolution/checkProgress';
import {settleOutcomeTargets,selectOutcomeTarget,validOutcomeTargetHistory} from '../resolution/outcomeTargets';
import {isNextOwnedRound} from '../combat/initiativeOrder';
import {compileEnvironmentalRoutine} from '../integration/environmentalRoutineCompilation';
export const echoResetSeconds=24*60*60;
export interface EchoHazardDefinition extends BoundPublishedHazard{
 radiusFt:number;triggerCount:number;triggerSeconds:number;disableSuccesses:number;resetSeconds:number;counteract:{rank:number;dc:number};effect:HazardSaveEffect;
}
/** Legacy CRB p382: Wail of the Banshee. Success is full damage, not half.
 * The hazard explicitly stacks drained; do not substitute a remaster spell. */
export function bindEchoHazard(p:SceneHazardPlacement,record:unknown,b:PublishedHazardBinding):EchoHazardDefinition|undefined{
 const bound=bindPublishedHazard(p,record,b);
 if(!bound||!b.complex||!b.triggerDescription.includes('Three or more living creatures remain within 100 feet')||!b.triggerDescription.includes('6 seconds or longer')||
  !b.triggerDescription.includes('(DC 40)')||!b.routine.includes('one random creature that failed its save')||
  !b.routine.includes("increases the targets' drained condition values")||!b.routine.includes('critically succeeds')||!b.reset.includes('24 hours')||bound.evidence.disable.length!==2)return;
 const compiled=compileEnvironmentalRoutine({trigger:{mode:'dwell',count:3,radiusFt:100,seconds:6,eligible:'living'},turn:{initiativeModifier:bound.initiative,actions:1,actionPolicy:'prior-outcome-emitter'},disable:{required:3,criticalSuccess:2,budgetReduction:0}},bound.sourceId);
 const policy=compiled?.policy;
 if(!policy||policy.trigger.mode!=='dwell'||policy.turn.actionPolicy!=='prior-outcome-emitter'||policy.disable.budgetReduction!==0)return;
 return {...bound,initiative:policy.turn.initiativeModifier,radiusFt:policy.trigger.radiusFt,triggerCount:policy.trigger.count,triggerSeconds:policy.trigger.seconds,disableSuccesses:policy.disable.required,resetSeconds:echoResetSeconds,counteract:{rank:9,dc:38},
  effect:{sourceId:b.sourceId,save:'fortitude',dc:40,formula:'8d10',damageType:'void',traits:['auditory','death','negative','void','arcane'],magical:true,
   rows:{criticalSuccess:{multiplier:0},success:{multiplier:1},failure:{multiplier:1,increase:{name:'Drained',amount:'1d4'}},criticalFailure:{multiplier:2,increase:{name:'Drained',amount:4}}}}};
}
export interface EchoHazardState{
 placementId:string;transactionId:string;initiative:number;round:number;failedLast:readonly string[];neverEmit:readonly string[];successes:number;ended:boolean;
}
function update(d:EchoHazardDefinition,s:EchoHazardState,outcomes:readonly {actorId:string;degree:string}[]){
 const history=settleOutcomeTargets({lastEligible:s.failedLast,excluded:s.neverEmit},outcomes,{eligible:['failure','criticalFailure'],exclude:['criticalSuccess']});
 if(!history)return;
 return {...s,neverEmit:history.excluded,failedLast:history.lastEligible,ended:!history.lastEligible.length||s.successes>=d.disableSuccesses};
}
export function triggerEchoHazard(d:EchoHazardDefinition,actors:readonly Combatant[],tx:string,area:HazardArea&{livingTriggerIds:readonly string[];continuousSeconds:number},roll:DieRoller,forced=false){
 if(!tx||new Set(area.livingTriggerIds).size!==area.livingTriggerIds.length||(!forced&&(area.livingTriggerIds.length<d.triggerCount||area.continuousSeconds<d.triggerSeconds))||area.livingTriggerIds.some(id=>!area.recipients.some(r=>r.actorId===id)))return;
 const result=resolveHazardSaveEffect(d.effect,actors,area,tx+':trigger',roll);
 if(!result)return;
 const s:EchoHazardState={placementId:d.placementId,transactionId:tx,initiative:checkedDie(roll,20)+d.initiative,round:0,failedLast:[],neverEmit:[],successes:0,ended:false};
 const routine=update(d,s,result.outcomes);
 return routine?{...result,routine}:undefined;
}
/** Emitters may be dead or unable to speak. Geometry owner recalculates the
 * emanation from the chosen creature, even far from the original hazard. */
export function advanceEchoHazard(d:EchoHazardDefinition,s:EchoHazardState,actors:readonly Combatant[],turn:{ownerId:string;round:number},areaFromEmitter:(id:string,radius:number)=>HazardArea|undefined,roll:DieRoller){
 if(s.placementId!==d.placementId||!s.transactionId||s.ended||!isNextOwnedRound(d.placementId,s.round,{turnOwnerId:turn.ownerId,round:turn.round}))return;
 const history={lastEligible:s.failedLast,excluded:s.neverEmit};
 if(!validOutcomeTargetHistory(history)||[...history.lastEligible,...history.excluded].some(id=>!actors.some(a=>a.id===id)))return;
 const emitter=selectOutcomeTarget(history,roll);
 if(!emitter)return;
 const area=areaFromEmitter(emitter,d.radiusFt);
 if(!area)return;
 const result=resolveHazardSaveEffect(d.effect,actors,area,s.transactionId+':'+turn.round,roll);
 const routine=result&&update(d,{...s,round:turn.round},result.outcomes);
 return result&&routine?{...result,emitter,routine}:undefined;
}
export function disableEchoHazard(d:EchoHazardDefinition,s:EchoHazardState|undefined,actor:HazardCheckActor,authorized:boolean,roll:DieRoller){
 if(!authorized||s&&(s.placementId!==d.placementId||s.ended||!Number.isSafeInteger(s.successes)||s.successes<0||s.successes>=d.disableSuccesses))return;
 const check=resolveHazardCheck(d.evidence.disable[s?1:0],actor,true,roll);
 if(!check)return;
 const progress=settleCheckProgress({required:s?d.disableSuccesses:1,completed:s?.successes??0},check.degree,multiSuccessCheckProgress);
 if(!progress)return;
 return {check,disabled:progress.finished,routine:s?{...s,successes:progress.completed,ended:progress.finished}:undefined};
}
export function counteractDormantEcho(d:EchoHazardDefinition,rank:number,degree:Parameters<typeof counteract>[2]){
 return counteract(rank,{kind:'spell',...d.counteract},degree);
}
