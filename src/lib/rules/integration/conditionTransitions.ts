import type {Combatant,ConditionName} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,StateChange,RuleIssue} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {equalJson,isJson,isNonemptyString} from '../core/predicates';
import {addOrUpdateCondition} from '../combat/conditionState';
import {settleCombatConditionList} from './combatConditionGrants';

export const CONDITION_TRANSITION='condition.transition';
/** Registered self-marker transitions use the existing live condition list.
 * This is deliberately distinct from the reviewed compiler's canonical
 * condition operation: these include equipment and other native effect
 * markers that are not printed PF2e conditions. */
type Transition={operation:'apply';name:ConditionName;rounds:number;weapon?:'selected-melee'}|
 {operation:'remove';names:readonly ConditionName[]};
export function conditionTransition(id:string,policy:Transition):EffectDefinition{
 const data=JSON.parse(JSON.stringify(policy));
 return {id,type:CONDITION_TRANSITION,data};
}
type Lookup=(id:string)=>ActionDefinition|undefined;
type Admission=(state:readonly Combatant[],actionId:string,actorId:string)=>readonly RuleIssue[];
type WeaponBinding=(actor:Combatant,actionId:string)=>string|undefined;
function policyOf(effect:EffectDefinition){
 const d=effect.data;
 if(effect.scope==='target')throw Error('Only reviewed self-condition transitions supported');
 if(d.operation==='apply'&&isNonemptyString(d.name)&&typeof d.rounds==='number'&&Number.isSafeInteger(d.rounds)&&d.rounds>0&&d.rounds<=100&&
  (d.weapon===undefined||d.weapon==='selected-melee')&&Object.keys(d).length===(d.weapon===undefined?3:4))
  return {operation:'apply' as const,name:d.name as ConditionName,rounds:d.rounds,weapon:d.weapon};
 if(d.operation==='remove'&&Object.keys(d).length===2&&Array.isArray(d.names)&&d.names.length&&d.names.length<=16&&
  d.names.every(isNonemptyString)&&new Set(d.names).size===d.names.length)
  return {operation:'remove' as const,names:d.names as ConditionName[]};
 throw Error('Invalid registered condition transition');
}
function binding(lookup:Lookup,actionId:string,effectId:string){
 const action=lookup(actionId),effect=action?.effects.find(e=>e.id===effectId&&e.type===CONDITION_TRANSITION);
 if(!action||!effect||action.target.min!==0||action.target.max!==0||action.target.kind!=='self')
  throw Error('Unbound condition transition');
 return {action,effect,policy:policyOf(effect)};
}
function jsonEqual(a:unknown,b:unknown){return isJson(a)&&isJson(b)&&equalJson(a,b);}
export function createConditionTransitionHandler(lookup:Lookup,admit:Admission,weaponFor:WeaponBinding):EffectHandler<Combatant[]>{
 function check(state:readonly Combatant[],i:EffectInvocation){
  const {context,definition}=i.action,b=binding(lookup,definition.id,i.effect.id);
  const actor=state.find(c=>c.id===context.actorId);
  if(!actor||actor.defeated||!context.instance||context.instance.mode!=='ordinary'||i.targetId!==undefined||
   !jsonEqual(b.action,definition)||!jsonEqual(b.effect,i.effect))throw Error('Unbound condition actor or effect');
  const issues=admit(state,definition.id,actor.id);
  if(issues.length)throw Error(issues[0].message);
  const weaponId=b.policy.operation==='apply'&&b.policy.weapon?weaponFor(actor,definition.id):undefined;
  if(b.policy.operation==='apply'&&b.policy.weapon&&!weaponId)throw Error('Selected weapon unavailable');
  return {actor,definition,instance:context.instance,weaponId};
 }
 return {type:CONDITION_TRANSITION,validate(state,i){
  try{check(state,i);return [];}catch(e){return [{code:'condition-transition-unavailable',ruleId:i.effect.id,message:String(e)}];}
 },begin(state,i){
  const {actor,definition,instance,weaponId}=check(state,i);
  return {status:'continue',changes:[{id:i.occurrenceId,entityId:actor.id,type:CONDITION_TRANSITION,source:definition.source,
   data:{actionId:definition.id,effectId:i.effect.id,instanceId:instance.id,...(weaponId?{weaponId}:{})}}],events:[],trace:[]};
 }};
}
export function applyConditionTransition(actor:Combatant,change:StateChange,lookup:Lookup,weaponFor:WeaponBinding):Combatant{
 const d=change.data;
 if(change.type!==CONDITION_TRANSITION||change.entityId!==actor.id||actor.defeated||
  !isNonemptyString(d.actionId)||!isNonemptyString(d.effectId)||!isNonemptyString(d.instanceId)||
  change.id!==JSON.stringify([d.instanceId,d.effectId]))throw Error('Invalid condition transition receipt');
 const b=binding(lookup,d.actionId,d.effectId),p=b.policy;
 if(!jsonEqual(b.action.source,change.source))throw Error('Mismatched condition transition source');
 const weaponId=p.operation==='apply'&&p.weapon?weaponFor(actor,d.actionId):undefined;
 if(p.operation==='apply'&&p.weapon&&!weaponId||d.weaponId!==weaponId||Object.keys(d).length!==(weaponId?4:3))
  throw Error('Invalid condition transition weapon binding');
 const conditions=p.operation==='apply'?addOrUpdateCondition(actor.conditions,
  {name:p.name,durationRounds:p.rounds,expiresOnId:actor.id,expiresAt:'start',...(weaponId?{weaponId}:{})}):
  actor.conditions.filter(c=>!p.names.includes(c.name));
 return settleCombatConditionList(actor,conditions);
}
