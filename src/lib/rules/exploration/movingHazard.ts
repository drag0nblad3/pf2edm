import type {Combatant,SceneHazardPlacement} from '../../../types/pf2e';
import {bindPublishedHazard,resolveHazardSaveEffect,type PublishedHazardBinding,type BoundPublishedHazard,type HazardArea,type HazardSaveEffect} from './hazardSaveEffects';
import {resolveHazardCheck,type HazardCheckActor} from './hazardChecks';
import {checkedDie,type DieRoller} from '../resolution/checks';
import {spendAction,loseActions} from '../resolution/resources';
import {isNextOwnedRound} from '../combat/initiativeOrder';
import {settleCheckProgress,multiSuccessCheckProgress} from '../resolution/checkProgress';
import {compileEnvironmentalRoutine} from '../integration/environmentalRoutineCompilation';
export interface MovingHazardDefinition extends BoundPublishedHazard{
 actions:number;distancePerAction:number;disableSuccesses:number;triggerCount:number;effect:HazardSaveEffect;
}
export function bindMovingHazard(p:SceneHazardPlacement,record:unknown,b:PublishedHazardBinding):MovingHazardDefinition|undefined{
 const bound=bindPublishedHazard(p,record,b),r=b.routine;
 const move=r.match(/\((\d+) actions\).*traveling up to (\d+) feet with each action/),check=r.match(/@Check\[reflex\|dc:(\d+)\]/),damage=r.match(/@Damage\[\((\d+d\d+\+\d+)\)\[slashing\]\]/),bleed=r.match(/@Damage\[(\d+d\d+)\[bleed\]\]/);
 if(!bound||!b.complex||!move||!check||!damage||!bleed||!b.triggerDescription.includes('Three or more creatures enter')||
  !r.includes('fourth success disables it completely')||!r.includes("reduces the haunt's movement by 30 feet")||
  !r.includes('increases its wounded value by 1')||!bound.evidence.rawDisable.includes('four successes are required')||
  bound.evidence.disable.length!==2||Number(move[1])!==3||Number(move[2])!==30)return;
 const compiled=compileEnvironmentalRoutine({trigger:{mode:'enter',count:3},turn:{initiativeModifier:bound.initiative,actions:Number(move[1]),actionPolicy:'swept-area',distanceFt:Number(move[2])},disable:{required:4,criticalSuccess:2,budgetReduction:1}},bound.sourceId);
 const policy=compiled?.policy;
 if(!policy||policy.trigger.mode!=='enter'||policy.turn.actionPolicy!=='swept-area'||policy.disable.budgetReduction!==1)return;
 return {...bound,initiative:policy.turn.initiativeModifier,actions:policy.turn.actions,distancePerAction:policy.turn.distanceFt,disableSuccesses:policy.disable.required,triggerCount:policy.trigger.count,
  effect:{sourceId:b.sourceId,save:'reflex',dc:Number(check[1]),formula:damage[1],damageType:'slashing',traits:['haunt'],magical:true,
   rows:{criticalSuccess:{multiplier:0},success:{multiplier:.5},failure:{multiplier:1,persistent:{formula:bleed[1],type:'bleed'}},criticalFailure:{multiplier:2,persistent:{formula:bleed[1],type:'bleed'},increase:{name:'Wounded',amount:1}}}}};
}
export interface MovingHazardState{
 placementId:string;transactionId:string;initiative:number;successes:number;round:number;actionsRemaining:number;positionId:string;
}
export function activateMovingHazard(d:MovingHazardDefinition,tx:string,entered:readonly string[],positionId:string,authorized:boolean,roll:DieRoller):MovingHazardState|undefined{
 if(!tx||!positionId||!authorized||new Set(entered).size!==entered.length||entered.length<d.triggerCount)return;
 return {placementId:d.placementId,transactionId:tx,initiative:checkedDie(roll,20)+d.initiative,successes:0,round:0,actionsRemaining:0,positionId};
}
const matches=(d:MovingHazardDefinition,s:MovingHazardState)=>s.placementId===d.placementId&&!!s.transactionId&&Number.isSafeInteger(s.successes)&&s.successes>=0&&s.successes<=d.disableSuccesses;
export function startMovingHazardTurn(d:MovingHazardDefinition,s:MovingHazardState,round:number,ownerId:string){
 if(!matches(d,s)||!isNextOwnedRound(d.placementId,s.round,{turnOwnerId:ownerId,round})||s.actionsRemaining>0)return;
 return {...s,round,actionsRemaining:loseActions({regular:d.actions,quickened:0,quickenedActions:[],reactionAvailable:false},s.successes).regular};
}
export function disableMovingHazard(d:MovingHazardDefinition,s:MovingHazardState,actor:HazardCheckActor,authorized:boolean,roll:DieRoller){
 if(!matches(d,s)||s.successes>=d.disableSuccesses||!authorized)return;
 const evidence=d.evidence.disable.find(e=>e.statistic===actor.statistic);
 if(!evidence)return;
 const check=resolveHazardCheck(evidence,actor,true,roll);
 if(!check)return;
 const progress=settleCheckProgress({required:d.disableSuccesses,completed:s.successes},check.degree,multiSuccessCheckProgress);
 if(!progress)return;
 const successes=progress.completed;
 return {check,state:{...s,successes,actionsRemaining:Math.min(s.actionsRemaining,loseActions({regular:d.actions,quickened:0,quickenedActions:[],reactionAvailable:false},successes).regular)},disabled:progress.finished};
}
export interface MovingPath extends HazardArea{
 turnOwnerId:string;round:number;startPositionId:string;endPositionId:string;distanceFt:number;pathAndCollisionAuthorized:true;
}
export function settleMovingHazardAction(d:MovingHazardDefinition,s:MovingHazardState,actors:readonly Combatant[],path:MovingPath,roll:DieRoller){
 if(!matches(d,s)||s.successes>=d.disableSuccesses||path.turnOwnerId!==d.placementId||path.round!==s.round||path.startPositionId!==s.positionId||!path.endPositionId||
  path.pathAndCollisionAuthorized!==true||!Number.isFinite(path.distanceFt)||path.distanceFt<=0||path.distanceFt>d.distancePerAction)return;
 const debit=spendAction({regular:s.actionsRemaining,quickened:0,quickenedActions:[],reactionAvailable:false},'hazard:move',1);
 if(!debit.ok)return;
 const result=resolveHazardSaveEffect(d.effect,actors,path,s.transactionId+':'+s.round+':'+s.actionsRemaining,roll);
 return result?{...result,routine:{...s,actionsRemaining:debit.pool.regular,positionId:path.endPositionId}}:undefined;
}
