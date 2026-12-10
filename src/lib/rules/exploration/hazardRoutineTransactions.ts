import {settleFirstActionConditions} from '../effects/firstActionCondition';
import type {Combatant,SceneHazardPlacement} from '../../../types/pf2e';
import type {ActionRequest,Json,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import {commitResolution,findReceipt,type RuleSnapshot} from '../core/transactions';
import {dieRollerFromRandom} from '../resolution/checks';
import {spendAction} from '../resolution/resources';
import {combatActionRestrictions} from '../integration/combatConditionProjection';
import {resolveCombatSkillCheck} from '../combat/statistics';
import type {HazardCheckActor} from './hazardChecks';
import {bindMovingHazard,activateMovingHazard,startMovingHazardTurn,settleMovingHazardAction,disableMovingHazard,type MovingHazardDefinition,type MovingHazardState} from './movingHazard';
import {bindEchoHazard,triggerEchoHazard,advanceEchoHazard,disableEchoHazard,type EchoHazardDefinition,type EchoHazardState} from './echoHazard';
import {bindFrozenHazard,triggerFrozenHazard,advanceFrozenHazard,settleFrozenCounteract,type FrozenHazardDefinition,type FrozenHazardState} from './frozenHazard';
import {preparePaidHazardDispel,resolvePaidHazardDispel} from './paidHazardDispel';
import {resolveHazardCheck} from './hazardChecks';
import {flatHazardBoardValid} from './hazardBoardGeometry';
import type {PublishedHazardBinding} from './hazardSaveEffects';
import {actorsOnHazardArea,hazardOriginFromCell,mapHazardEmanation,mapMovingHazardPath,type HazardBoard} from './hazardBoardGeometry';

export type RoutineDefinition={kind:'moving';value:MovingHazardDefinition}|{kind:'echo';value:EchoHazardDefinition}|{kind:'frozen';value:FrozenHazardDefinition};
export type ActiveRoutine={kind:'moving';value:MovingHazardState}|{kind:'echo';value:EchoHazardState}|{kind:'frozen';value:FrozenHazardState};
export function bindRoutineDefinition(p:SceneHazardPlacement,record:unknown,binding:PublishedHazardBinding):RoutineDefinition|undefined{
 const moving=bindMovingHazard(p,record,binding);if(moving)return {kind:'moving',value:moving};
 const echo=bindEchoHazard(p,record,binding);if(echo)return {kind:'echo',value:echo};
 const frozen=bindFrozenHazard(p,record,binding);if(frozen)return {kind:'frozen',value:frozen};
}
export interface RoutineEncounterState{
 combatants:Combatant[];
 routine?:ActiveRoutine;
 disabled:boolean;
}
export interface RoutineEncounterAuthority extends HazardBoard{
 /** Exact live initiative/time owners. Callers cannot choose these via
  * ActionRequest choices; a board adapter derives them from its state. */
 turnOwnerId:string;round:number;nowSeconds:number;
 triggerCell:string;triggerArea:readonly string[];
 /** Continuously occupied living IDs and dwell time from actual movement/
  * elapsed events. No inferred six-second dwell from a still picture. */
 dwell?:{actorIds:readonly string[];seconds:number};
 touchedBy?:string;
 /** A paid critical disable/counteract failure explicitly triggers the trap. */
 forcedTrigger?:true;
 /** The triggering movement event must have entered the authored area. */
 enteredActorId?:string;
 /** Range, line of effect, discovery and target-specific authorization. */
 counteractAccess?:(caster:Combatant,targetId:string)=>boolean;
 /** Skill admission must prove component reach, toolkit and available hands,
  * including critical-failure consequences. The check modifier and rank
  * below are taken from the live native actor, not user input. */
 disableAccess?:(actor:Combatant,stat:'thievery'|'religion')=>boolean;
 /** Optional native owned-toolkit projection from the source sheet. */
 disableModifier?:(actor:Combatant,stat:'thievery'|'religion',base:number)=>number;
}
/** No ad hoc state writes: every accepted turn, effect or paid disable
 * publishes a native receipt. The enclosing board/persistence owner must
 * compare-and-swap this whole envelope and dispatch its events. */
export function executeHazardRoutine(snapshot:RuleSnapshot<RoutineEncounterState>,d:RoutineDefinition,request:ActionRequest,expectedRevision:number,authority:RoutineEncounterAuthority,random:RandomSource){
 const prior=findReceipt(snapshot,request);
 if(prior)return {snapshot,receipt:prior};
 if(snapshot.revision!==expectedRevision||snapshot.pending||snapshot.state.disabled||!flatHazardBoardValid(authority,snapshot.state.combatants)||!request.id||request.choices?.placementId!==d.value.placementId)return;
 const source:RuleSource={id:d.value.sourceId,kind:'hazard',name:'Published hazard routine'};
 const action=request.actionId;
 const draws:number[]=[];
 const roll=dieRollerFromRandom({next:()=>{const n=random.next();draws.push(n);return n;}});
 let actors=structuredClone(snapshot.state.combatants),routine=snapshot.state.routine,disabled=false;
 if(routine&&(routine.kind!==d.kind||routine.value.placementId!==d.value.placementId))return;
 let outcomes:readonly {actorId:string;degree:string;amount?:number;hpLost?:number}[]=[];
 let check:{degree:string;actorId:string}|undefined,emitter:string|undefined;
 if(action==='hazard:trigger'){
  if(routine||request.actorId!==d.value.placementId||request.targetIds.length)return;
  const origin=hazardOriginFromCell(authority,authority.triggerCell);
  if(!origin)return;
  if(d.kind==='moving'){
   const entered=actorsOnHazardArea(authority,actors,authority.triggerArea);
   if(!authority.enteredActorId||!entered?.includes(authority.enteredActorId))return;
   const value=entered&&activateMovingHazard(d.value,request.id,entered,authority.triggerCell,true,roll);
   if(!value)return;
   routine={kind:'moving',value};
  }else if(d.kind==='echo'){
   const area=mapHazardEmanation(authority,actors,origin,d.value.radiusFt,true);
   if(!area||!authority.dwell)return;
   const result=triggerEchoHazard(d.value,actors,request.id,{...area,livingTriggerIds:authority.dwell.actorIds,continuousSeconds:authority.dwell.seconds},roll,authority.forcedTrigger===true);
   if(!result)return;
   actors=result.state;routine={kind:'echo',value:result.routine};outcomes=result.outcomes;
  }else{
   if(!authority.touchedBy||!actorsOnHazardArea(authority,actors,authority.triggerArea)?.includes(authority.touchedBy))return;
   const touched=actors.find(a=>a.id===authority.touchedBy);
   if(!touched)return;
   const area=mapHazardEmanation(authority,actors,touched,d.value.radiusFt,false);
   const result=area&&triggerFrozenHazard(d.value,actors,request.id,authority.nowSeconds,area,roll);
   if(!result)return;
   actors=result.state;routine={kind:'frozen',value:result.routine};outcomes=result.saves;
  }
 }else if(action==='hazard:turn'){
  if(!routine||request.actorId!==d.value.placementId||authority.turnOwnerId!==request.actorId||request.targetIds.length)return;
  if(d.kind==='moving'&&routine.kind==='moving'){
   const value=startMovingHazardTurn(d.value,routine.value,authority.round,authority.turnOwnerId);
   if(!value)return;routine={kind:'moving',value};
  }else if(d.kind==='echo'&&routine.kind==='echo'){
   const result=advanceEchoHazard(d.value,routine.value,actors,{ownerId:authority.turnOwnerId,round:authority.round},(id,radius)=>{
    const origin=actors.find(a=>a.id===id);
    return origin?mapHazardEmanation(authority,actors,origin,radius,true):undefined;
   },roll);
   if(!result)return;
   actors=result.state;routine={kind:'echo',value:result.routine};outcomes=result.outcomes;emitter=result.emitter;
  }else return;
 }else if(action==='hazard:move'){
  if(d.kind!=='moving'||routine?.kind!=='moving'||request.actorId!==d.value.placementId||authority.turnOwnerId!==request.actorId||
   authority.round!==routine.value.round||request.targetIds.length)return;
  const path=request.choices?.path;
  if(!Array.isArray(path)||!path.every(x=>typeof x==='string'))return;
  const map=mapMovingHazardPath(authority,actors,d.value,routine.value,path as string[]);
  const result=map&&settleMovingHazardAction(d.value,routine.value,actors,map,roll);
  if(!result)return;
  actors=result.state;routine={kind:'moving',value:result.routine};outcomes=result.outcomes;
 }else if(action==='hazard:elapsed'){
  if(d.kind!=='frozen'||routine?.kind!=='frozen'||request.actorId!==d.value.placementId||request.targetIds.length)return;
  const result=advanceFrozenHazard(d.value,routine.value,actors,authority.nowSeconds,roll);
  if(!result||!result.outcomes.length)return;
  actors=result.state;routine={kind:'frozen',value:result.routine};outcomes=result.outcomes;
 }else if(action==='hazard:disable'){
  const actor=actors.find(a=>a.id===request.actorId),stat=request.choices?.statistic;
  if(!actor||actor.defeated||actor.currentHp<=0||authority.turnOwnerId!==actor.id||request.targetIds.length!==1||request.targetIds[0]!==d.value.placementId||
    (stat!=='thievery'&&stat!=='religion')||!authority.disableAccess?.(actor,stat)||
    combatActionRestrictions(actor,{id:stat==='thievery'?'disable-a-device':'weaken-haunt',traits:stat==='thievery'?['manipulate']:['concentrate']}).length)return;
  const debit=spendAction({regular:actor.actionsRemaining,quickened:0,quickenedActions:[],reactionAvailable:actor.reactionAvailable},'hazard:disable',2);
  if(!debit.ok)return;
  const rank=actor.skillRanks?.[stat];
  if(rank!==0&&rank!==2&&rank!==4&&rank!==6&&rank!==8)return;
  const base=resolveCombatSkillCheck(actor,stat,[],'rolled-skill').total;
  const checkActor:HazardCheckActor={id:actor.id,currentHp:actor.currentHp,statistic:stat,rank,modifier:authority.disableModifier?.(actor,stat,base)??base};
  if(d.kind==='moving'&&routine?.kind==='moving'){
   const result=disableMovingHazard(d.value,routine.value,checkActor,true,roll);
   if(!result)return;routine={kind:'moving',value:result.state};disabled=result.disabled;check={actorId:actor.id,degree:result.check.degree};
  }else if(d.kind==='echo'&&(!routine||routine.kind==='echo')){
   const result=disableEchoHazard(d.value,routine?.value,checkActor,true,roll);
   if(!result)return;if(result.routine)routine={kind:'echo',value:result.routine};disabled=result.disabled;check={actorId:actor.id,degree:result.check.degree};
  }else if(d.kind==='frozen'&&!routine&&stat==='thievery'){
   const evidence=d.value.evidence.disable[0],result=resolveHazardCheck(evidence,checkActor,true,roll);
   if(!result)return;
   disabled=result.degree==='success'||result.degree==='criticalSuccess';check={actorId:actor.id,degree:result.degree};
  }else return;
  actors=actors.map(a=>a.id===actor.id?{...a,actionsRemaining:debit.pool.regular}:a);
 }else if(action==='hazard:counteract'){
  if(d.kind==='moving'||request.targetIds.length!==1)return;
  const targetId=request.targetIds[0],actor=actors.find(a=>a.id===request.actorId),key=request.choices?.optionKey,rank=request.choices?.rank;
  if(!actor||actor.defeated||actor.currentHp<=0||authority.turnOwnerId!==actor.id||typeof key!=='string'||typeof rank!=='number'||!authority.counteractAccess?.(actor,targetId))return;
  if(routine?(d.kind!=='frozen'||routine.kind!=='frozen'||!routine.value.targets.some(t=>t.actorId===targetId)):targetId!==d.value.placementId)return;
  const debit=spendAction({regular:actor.actionsRemaining,quickened:0,quickenedActions:[],reactionAvailable:actor.reactionAvailable},'cast-a-spell',2);
  const prepared=preparePaidHazardDispel(actor,key,rank);
  if(!debit.ok||!prepared)return;
  const result=resolvePaidHazardDispel(prepared,d.value.counteract,roll);
  actors=actors.map(a=>a.id===actor.id?{...a,actionsRemaining:debit.pool.regular,spellcasters:result.spellcasters}:a);
  check={actorId:actor.id,degree:result.check?.degree??'disrupted'};
  if(result.counteracted){
   if(d.kind==='frozen'&&routine?.kind==='frozen'){
    const settled=settleFrozenCounteract(d.value,routine.value,actors,targetId,rank,result.check!.degree);
    if(!settled?.counteracted)return;
    actors=settled.state;routine={kind:'frozen',value:settled.routine};
   }else disabled=true;
  }
 }else return;
 if(!routine&&!disabled&&!check)return;
 const base={transactionId:request.id,actorId:request.actorId,actionId:request.actionId};
 const events:RuleEvent[]=[],changes:StateChange[]=[];
 if(action==='hazard:disable'||action==='hazard:counteract')actors=settleFirstActionConditions(actors,{...base,id:request.id+':completed',type:check?.degree==='disrupted'?'action.disrupted':'action.completed',targetIds:request.targetIds,data:{}},2);
 for(const [i,o] of outcomes.entries()){
  events.push({...base,id:request.id+':save:'+i,type:'check.degree',targetIds:[o.actorId],data:{degree:o.degree,sourceId:source.id}});
  if(o.amount!==undefined)events.push({...base,id:request.id+':damage:'+i,type:'damage.after',targetIds:[o.actorId],data:{amount:o.amount,hpLost:o.hpLost??0}});
 }
 if(check)events.push({...base,id:request.id+':disable',type:check.degree==='disrupted'?'action.disrupted':'check.degree',targetIds:request.targetIds,data:{degree:check.degree,subjectId:check.actorId}});
 for(const actor of actors){
  const old=snapshot.state.combatants.find(a=>a.id===actor.id);
  if(old&&JSON.stringify(old)!==JSON.stringify(actor))changes.push({id:request.id+':actor:'+actor.id,type:'hazard.actor-settlement',entityId:actor.id,source,data:{hp:actor.currentHp,actions:actor.actionsRemaining,conditions:JSON.parse(JSON.stringify(actor.conditions)) as Json,...(actor.spellcasters?{spellcasters:JSON.parse(JSON.stringify(actor.spellcasters)) as Json}:{})}});
 }
 changes.push({id:request.id+':routine',type:'hazard.routine-settlement',entityId:d.value.placementId,source,data:{disabled,routine:JSON.parse(JSON.stringify(routine??null)) as Json}});
 events.push({...base,id:request.id+':completed',type:'action.completed',targetIds:outcomes.map(o=>o.actorId),data:{sourceId:source.id,disabled,...(emitter?{emitterId:emitter}:{})}});
 return commitResolution(snapshot,{combatants:actors,routine,disabled},request,{events,changes,trace:[]},'completed',[],draws);
}
