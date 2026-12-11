import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {counteract,counteractRank} from '../effects/counteract';
import {evaluateCheckDegree,checkedDie,dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {actionDisruption} from '../effects/conditionChecks';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {battleMedicineToolkit,combatToolkitCheck} from './combatToolkits';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {hasCondition} from '../combat/conditionState';
import {ownsTreatCondition,ownsHolisticCare} from '../imports/archetypeRecovery';
import {guidanceBonus,consumeGuidance} from '../../playerRules';
import {settleCombatConditionList} from './combatConditionGrants';
import {settleLinkedVitality} from './dyingState';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import type {StrikeGeometry} from './atomicStrike';
import type {GroundGeometry} from './groundMovement';

export const TREAT_CONDITION='skill:treat-condition',CONDITION_TREATMENT='medicine.condition-treatment';
const source={id:'feats:rfnEcjxIFqwlJwJT',kind:'feat' as const,name:'Treat Condition'};
const traits=['healing','manipulate','skill'];
export const treatConditionDefinition:ActionDefinition={
 id:TREAT_CONDITION,source,automation:'automated',traits:{action:traits.map(id=>({id}))},
 costs:[{id:TREAT_CONDITION+':cost',resource:'actions',amount:2}],target:{kind:'creature',min:1,max:1},
 effects:[manipulateSequenceEffect(TREAT_CONDITION+':manipulate',['treat-condition']),{id:TREAT_CONDITION+':treat',type:CONDITION_TREATMENT,data:{}}]
};
const ordinary=new Set(['Clumsy','Enfeebled','Sickened']);
const holistic=new Set(['Frightened','Stupefied','Stunned']);
const key=(c:ConditionInstance)=>JSON.stringify([c.name,c.sourceId,c.applicationId]);
/** Source-bound condition selection. Untimed valued records are acceptable;
 * continuously renewed, affliction-owned and observer-scoped records are not.
 * Never synthesize an originating rank or DC from the current combatant. */
export function conditionTreatmentChoices(actor:Combatant,target:Combatant){
 if(!ownsTreatCondition(actor))return [];
 const extra=ownsHolisticCare(actor)&&(actor.skillRanks?.diplomacy??0)>=2;
 return target.conditions.flatMap(c=>{
  const origin=c.counteractTarget;
  if(!ordinary.has(c.name)&&!(extra&&holistic.has(c.name))||!origin||!c.sourceId||!c.applicationId||
    !Number.isSafeInteger(c.value)||c.value!<=0||c.affliction||c.afflictionGrant||c.vsId||
    c.sustainClock||c.expiresWithCondition||c.holdingReachFt!==undefined||c.endsOutsideSourceHandReach||
    (c.name==='Stunned'&&c.durationRounds!==undefined))return [];
  if(origin.kind!=='spell'&&origin.kind!=='nonspell'||!Number.isSafeInteger(origin.dc)||origin.dc<=0)return [];
  try{if(counteractRank(origin)>10)return [];}catch{return [];}
  const id=key(c);
  return target.conditions.filter(row=>key(row)===id).length===1?[{id,condition:c,dc:origin.dc}]:[];
 });
}
export function treatConditionRequest(id:string,actorId:string,targetId:string,conditionId:string):ActionRequest{
 return {id,actorId,actionId:TREAT_CONDITION,targetIds:[targetId],choices:{conditionId}};
}
function eligible(state:readonly Combatant[],actorId:string,targetId:string|undefined,conditionId:unknown,g?:StrikeGeometry){
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!g||g.turnOwnerId!==actorId||g.regeneration?.grants.length||!actor||!target||
   actor.side!=='pc'||target.side!=='pc'||actor.currentHp<=0||actor.defeated||target.defeated||
   actor.mountedOnId||actor.mountedRiderId||target.mountedOnId||target.mountedRiderId||
   hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||
   combatActionRestrictions(actor,{id:TREAT_CONDITION,traits}).length||
   actor.id!==target.id&&(!withinCreatureReach(actor,target,5)||checkCreatureLine(actor,target,g.tileMap,5,true).blocked)||
   (actor.skillRanks?.medicine??0)<2||typeof conditionId!=='string')return;
 const kit=battleMedicineToolkit(actor),selected=conditionTreatmentChoices(actor,target).find(c=>c.id===conditionId);
 if(!kit||!selected)return;
 return {actor,target,kit,selected};
}
type Eligible=NonNullable<ReturnType<typeof eligible>>;
function outcome(p:Eligible,natural:number){
 const total=checkedDie(()=>natural,20)+combatToolkitCheck(p.actor,'medicine',p.kit,[{source:'guidance',type:'status',value:guidanceBonus(p.actor.conditions)}]);
 const dc=p.selected.dc,degree=evaluateCheckDegree(natural,total,dc);
 const check=counteract(Math.ceil(p.actor.level/2),p.selected.condition.counteractTarget!,degree);
 const delta=degree==='criticalFailure'?1:!check.counteracted?0:degree==='criticalSuccess'?-2:degree==='success'?-1:0;
 return {total,degree,delta,remaining:Math.max(0,p.selected.condition.value!+delta)};
}
function fromInvocation(state:readonly Combatant[],i:EffectInvocation,g?:StrikeGeometry){
 const c=i.action.context;
 return i.action.definition.id===TREAT_CONDITION&&c.targetIds.length===1&&i.targetId===undefined?
   eligible(state,c.actorId,c.targetIds[0],c.facts['medicine.conditionId'],g):undefined;
}
export function nativeConditionTreatmentEligible(state:readonly Combatant[],i:EffectInvocation,g?:StrikeGeometry){return !!fromInvocation(state,i,g);}
export function createConditionTreatmentHandler(geometry?:GroundGeometry):EffectHandler<Combatant[]>{
 const g=geometry?.strike;
 return {type:CONDITION_TREATMENT,validate(state,i){return fromInvocation(state,i,g)?[]:[{code:'condition-treatment-unavailable',ruleId:i.effect.id,message:'Owned Treat Condition, toolkit and adjacent patient with a known treatable effect required'}];},
 begin(state,i,random){
  const p=fromInvocation(state,i,g),ctx=i.action.context;
  if(!p||!ctx.instance)return {status:'disrupted',changes:[],events:[],trace:[]};
  const roll=dieRollerFromRandom(random);
  const flat=actionDisruption(projectCombatConditions(p.actor),{id:TREAT_CONDITION,traits});
  if(flat&&!resolveFlatCheck(flat.dc,roll).success)return {status:'disrupted',changes:[],events:[],trace:[]};
  const natural=checkedDie(roll,20),result=outcome(p,natural);
  return {status:'continue',trace:[],events:[{id:i.occurrenceId+':check',type:'check.degree',transactionId:ctx.instance.rootId,actorId:p.actor.id,actionId:ctx.actionId,targetIds:[p.target.id],instance:ctx.instance,data:{kind:'condition-treatment',skill:'medicine',condition:p.selected.condition.name,natural,dc:p.selected.dc,...result}}],
   changes:[{id:i.occurrenceId,type:CONDITION_TREATMENT,entityId:p.target.id,source,data:{actorId:p.actor.id,conditionId:p.selected.id,natural,dc:p.selected.dc,...result}}]};
 }};
}
/** Receipt carries dice and exact selection, not authority to change unrelated
 * condition sources. Recompute the counteract result from current state. */
export function applyConditionTreatmentChange(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const d=change.data,p=typeof d.actorId==='string'?eligible(state,d.actorId,change.entityId,d.conditionId,g):undefined;
 if(change.type!==CONDITION_TREATMENT||JSON.stringify(change.source)!==JSON.stringify(source)||!p||typeof d.natural!=='number')throw Error('Unbound condition treatment');
 const result=outcome(p,d.natural);
 if(d.dc!==p.selected.dc||d.total!==result.total||d.degree!==result.degree||d.delta!==result.delta||d.remaining!==result.remaining)throw Error('Condition treatment replay mismatch');
 const next=state.map(c=>c.id===p.actor.id?{...c,conditions:consumeGuidance(c.conditions)}:c);
 if(!result.delta)return next;
 return settleLinkedVitality(next,p.target.id,(target,peer)=>settleCombatConditionList(target,target.conditions.flatMap(c=>
  key(c)!==p.selected.id?[c]:result.remaining?[{...c,value:result.remaining}]:[]),peer));
}
