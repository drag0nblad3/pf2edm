import {deferredFirstActionCondition} from '../effects/firstActionCondition';
import type {Combatant,SceneHazardPlacement} from '../../../types/pf2e';
import {bindPublishedHazard,validHazardArea,type BoundPublishedHazard,type PublishedHazardBinding,type HazardArea} from './hazardSaveEffects';
import {resolveRolledEffectSave} from '../combat/statistics';
import {spellEffectImmunity} from '../integration/spellDisruption';
import {resolveSpellSave} from '../integration/spellChecks';
import {checkedDie,type DieRoller} from '../resolution/checks';
import {counteract} from '../effects/counteract';
import {settleCombatConditionGrants} from '../integration/combatConditionGrants';
import {selectNextElapsedBoundary} from '../effects/elapsedBoundaries';
import {advanceElapsedConditions} from '../integration/elapsedConditions';
export interface FrozenHazardDefinition extends BoundPublishedHazard{
 radiusFt:number;fortitudeDc:number;willDc:number;intervalSeconds:number;counteract:{rank:number;dc:number};
}
export function bindFrozenHazard(p:SceneHazardPlacement,record:unknown,b:PublishedHazardBinding):FrozenHazardDefinition|undefined{
 const bound=bindPublishedHazard(p,record,b),s=b.triggerDescription;
 if(!bound||b.complex||!s.includes('all creatures within 30 feet')||!s.includes('@Check[fortitude|dc:38] negates')||!s.includes('@Check[will|dc:36]')||
 !s.includes('except Recall Knowledge')||!s.includes('every minute of real time')||!s.includes('unlimited duration')||!b.disableClause.includes('(9th rank; counteract DC 36)'))return;
 return {...bound,radiusFt:30,fortitudeDc:38,willDc:36,intervalSeconds:60,counteract:{rank:9,dc:36}};
}
export interface FrozenHazardState{placementId:string;transactionId:string;targets:readonly {actorId:string;nextSaveSeconds:number}[]}
export type WarpOutcome={actorId:string;degree:'criticalSuccess'|'success'|'failure'|'criticalFailure'|'immune';confusion:'none'|'next-action'|'one-minute'|'permanent'};
const traits=['emotion','incapacitation','mental'];
/** The hazard explicitly requires each minute's save. Return independent
 * Warp Mind outcomes, not a condition that vanishes with the time lock. */
function warp(d:FrozenHazardDefinition,actor:Combatant,roll:DieRoller,nowSeconds:number):WarpOutcome{
 if(spellEffectImmunity(actor,{id:'spells:8kJbiBEjMWG4VUjs',publishedSpellSourceId:'spells:8kJbiBEjMWG4VUjs',traits,isSpellAttack:false}).length)return {actorId:actor.id,degree:'immune',confusion:'none'};
 const degree=resolveSpellSave({level:d.level},actor,{rank:7,isCantrip:false,isFocus:false,traits},'will',checkedDie(roll,20),d.willDc,[],{effectClock:{nowSeconds}}).degree;
 return {actorId:actor.id,degree,confusion:degree==='criticalSuccess'?'none':degree==='success'?'next-action':degree==='failure'?'one-minute':'permanent'};
}
/** Native action gates and ordinary timed/permanent condition grants are
 * owned by the exact hazard application. The one-action confusion outcome
 * is returned separately for the turn/action lifecycle owner. */
function applyWarpOutcomes(actors:readonly Combatant[],s:FrozenHazardState,outcomes:readonly WarpOutcome[],nowSeconds:number){
 let state=[...actors];
 for(const row of outcomes){
  if(row.confusion==='next-action')state=settleCombatConditionGrants(state,row.actorId,[{...deferredFirstActionCondition('Confused'),persistsAcrossEncounters:true}],{sourceId:'spells:8kJbiBEjMWG4VUjs',applicationId:s.transactionId+':warp:'+nowSeconds},false,nowSeconds);
  else if(row.confusion==='one-minute'||row.confusion==='permanent'){
   const grant={name:'Confused' as const,persistsAcrossEncounters:true as const,...(row.confusion==='one-minute'?{expiresAtSeconds:nowSeconds+60}:{})};
   state=settleCombatConditionGrants(state,row.actorId,[grant],{sourceId:'spells:8kJbiBEjMWG4VUjs',applicationId:s.transactionId+':warp:'+nowSeconds},false,nowSeconds);
  }
 }
 return state;
}
export function triggerFrozenHazard(d:FrozenHazardDefinition,actors:readonly Combatant[],tx:string,nowSeconds:number,area:HazardArea,roll:DieRoller){
 if(!tx||!Number.isSafeInteger(nowSeconds)||nowSeconds<0||!validHazardArea(actors,area))return;
 const targets:FrozenHazardState['targets'][number][]=[],outcomes:WarpOutcome[]=[],saves:{actorId:string;degree:string}[]=[];
 for(const row of area.recipients){
  const a=actors.find(c=>c.id===row.actorId)!,check=resolveRolledEffectSave(a,'fortitude',checkedDie(roll,20),d.fortitudeDc,['occult','magical','trap'],[],undefined,{magical:true,effectClock:{nowSeconds}});
  saves.push({actorId:a.id,degree:check.degree});
  if(check.degree==='success'||check.degree==='criticalSuccess')continue;
  targets.push({actorId:a.id,nextSaveSeconds:nowSeconds+d.intervalSeconds});outcomes.push(warp(d,a,roll,nowSeconds));
 }
 const routine={placementId:d.placementId,transactionId:tx,targets};
 let state=[...actors];
 for(const target of targets)state=settleCombatConditionGrants(state,target.actorId,[{name:'Action Restriction',allowedActionIds:['recall-knowledge']}],
  {sourceId:d.sourceId,applicationId:tx},false,nowSeconds);
 state=applyWarpOutcomes(state,routine,outcomes,nowSeconds);
 return {routine,saves,outcomes,state};
}
export function frozenActionAllowed(s:FrozenHazardState,actorId:string,actionId:string){
 return !s.targets.some(t=>t.actorId===actorId)||actionId==='recall-knowledge';
}
/** Process the earliest outstanding boundary using the shared elapsed
 * selector. Simultaneous recipients settle in their existing source order.
 * The transaction owner commits this boundary before selecting the next. */
export function advanceFrozenHazard(d:FrozenHazardDefinition,s:FrozenHazardState,actors:readonly Combatant[],nowSeconds:number,roll:DieRoller){
 if(s.placementId!==d.placementId||!s.transactionId||!Number.isSafeInteger(nowSeconds)||nowSeconds<0||
    !Number.isSafeInteger(d.intervalSeconds)||d.intervalSeconds<=0||new Set(s.targets.map(t=>t.actorId)).size!==s.targets.length||
    s.targets.some(t=>!t.actorId||!Number.isSafeInteger(t.nextSaveSeconds)||t.nextSaveSeconds<0||!Number.isSafeInteger(t.nextSaveSeconds+d.intervalSeconds)||!actors.some(a=>a.id===t.actorId)))return;
 const boundary=selectNextElapsedBoundary([],s.targets.map(t=>({id:t.actorId,dueAt:t.nextSaveSeconds})),nowSeconds,0);
 if(!boundary)return {routine:s,outcomes:[] as WarpOutcome[],state:[...actors]};
 const due=s.targets.filter(t=>t.nextSaveSeconds===boundary.dueAt);
 let state=actors.map(a=>({...a,conditions:advanceElapsedConditions(a.conditions,boundary.dueAt)}));
 const outcomes=due.map(t=>warp(d,state.find(a=>a.id===t.actorId)!,roll,boundary.dueAt));
 for(let i=0;i<due.length;i++)state=applyWarpOutcomes(state,s,[outcomes[i]],boundary.dueAt);
 return {routine:{...s,targets:s.targets.map(t=>due.includes(t)?{...t,nextSaveSeconds:t.nextSaveSeconds+d.intervalSeconds}:t)},outcomes,state};
}
export function counteractFrozenTarget(d:FrozenHazardDefinition,s:FrozenHazardState,actorId:string,rank:number,degree:Parameters<typeof counteract>[2]){
 if(s.placementId!==d.placementId||!s.targets.some(t=>t.actorId===actorId))return;
 const result=counteract(rank,{kind:'spell',...d.counteract},degree);
 return {...result,routine:result.counteracted?{...s,targets:s.targets.filter(t=>t.actorId!==actorId)}:s};
}

/** Counteracting the time flow removes only the exact recipient's action
 * restriction. Instantaneous Warp Mind effects are deliberately untouched. */
export function settleFrozenCounteract(d:FrozenHazardDefinition,s:FrozenHazardState,actors:readonly Combatant[],actorId:string,rank:number,degree:Parameters<typeof counteract>[2]){
 if(!actors.some(a=>a.id===actorId&&a.conditions.some(c=>c.name==='Action Restriction'&&c.sourceId===d.sourceId&&c.applicationId===s.transactionId)))return;
 const result=counteractFrozenTarget(d,s,actorId,rank,degree);
 if(!result)return;
 return {...result,state:actors.map(a=>a.id===actorId&&result.counteracted?{...a,conditions:a.conditions.filter(c=>!(c.name==='Action Restriction'&&c.sourceId===d.sourceId&&c.applicationId===s.transactionId))}:a)};
}
