import type {Combatant,ConditionName} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,StateChange,RuleIssue} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {equalJson,isJson,isNonemptyString} from '../core/predicates';
import {applyCombatConditionGrants,settleCombatConditionGrants,settleCombatConditionList} from './combatConditionGrants';

import {CONDITION_TRANSITION} from './conditionTransitionDefinitions';
import type {EffectCheckModifier} from '../effects/conditions';
export {CONDITION_TRANSITION} from './conditionTransitionDefinitions';

type Lookup=(id:string)=>ActionDefinition|undefined;
type Admission=(state:readonly Combatant[],actionId:string,actorId:string,targetId:string|undefined,phase:'preview'|'execute')=>readonly RuleIssue[];
type TargetAdmission=(state:readonly Combatant[],actionId:string,actorId:string,targetId:string)=>boolean;
type ValueBinding=(actor:Combatant,binding:string)=>number|undefined;
type WeaponBinding=(actor:Combatant,actionId:string)=>string|undefined;
const MOD_KEYS=['kind','selector','attribute','type','value','anyEffectTraits'];
function validCheckModifiers(v:unknown):boolean{
 return Array.isArray(v)&&v.length>0&&v.length<=8&&v.every(m=>!!m&&typeof m==='object'&&!Array.isArray(m)&&Object.keys(m).every(k=>MOD_KEYS.includes(k))&&
  ['check','dc','damage'].includes((m as {kind:string}).kind)&&typeof (m as {selector:unknown}).selector==='string'&&['status','circumstance','item'].includes((m as {type:string}).type)&&Number.isSafeInteger((m as {value:number}).value));
}
function policyOf(effect:EffectDefinition){
 const d=effect.data;
 if(effect.scope==='target')throw Error('Only reviewed self-condition transitions supported');
 if(d.operation==='apply'&&isNonemptyString(d.name)&&typeof d.rounds==='number'&&Number.isSafeInteger(d.rounds)&&d.rounds>0&&d.rounds<=100&&
  (d.weapon===undefined||d.weapon==='selected-melee')&&(d.checkModifiers===undefined||validCheckModifiers(d.checkModifiers))&&
  Object.keys(d).length===3+(d.weapon===undefined?0:1)+(d.checkModifiers===undefined?0:1))
  return {operation:'apply' as const,name:d.name as ConditionName,rounds:d.rounds,weapon:d.weapon,
   ...(d.checkModifiers===undefined?{}:{checkModifiers:d.checkModifiers as unknown as EffectCheckModifier[]})};
 if(d.operation==='remove'&&Object.keys(d).length===2&&Array.isArray(d.names)&&d.names.length&&d.names.length<=16&&
  d.names.every(isNonemptyString)&&new Set(d.names).size===d.names.length)
  return {operation:'remove' as const,names:d.names as ConditionName[]};
 if(d.operation==='grant-target'&&Object.keys(d).length===7&&isNonemptyString(d.name)&&
  typeof d.rounds==='number'&&Number.isSafeInteger(d.rounds)&&d.rounds>0&&d.rounds<=100&&
  (d.recipient==='selected'||d.recipient==='selected-or-origin'||d.recipient==='origin')&&(d.sourceTag==='origin'||d.sourceTag==='definition'||d.sourceTag==='selected')&&((d.recipient==='origin')===(d.sourceTag==='selected'))&&
  (d.exclusive==='replace'||d.exclusive==='reject')&&(d.value==='held-shield-protection'||typeof d.value==='number'&&Number.isSafeInteger(d.value)&&d.value>0))
  return {operation:'grant-target' as const,name:d.name as ConditionName,rounds:d.rounds,recipient:d.recipient,
   sourceTag:d.sourceTag,exclusive:d.exclusive,value:d.value};
 throw Error('Invalid registered condition transition');
}
function binding(lookup:Lookup,actionId:string,effectId:string){
 const action=lookup(actionId),effect=action?.effects.find(e=>e.id===effectId&&e.type===CONDITION_TRANSITION);
 if(!action||!effect)throw Error('Unbound condition transition');
 const policy=policyOf(effect);
 if(policy.operation==='grant-target'?(action.target.kind!=='creature'||action.target.max!==1||
  action.target.min!==(policy.recipient==='selected-or-origin'?0:1)):
  (action.target.min!==0||action.target.max!==0||action.target.kind!=='self'))throw Error('Mismatched condition target contract');
 return {action,effect,policy};
}
function jsonEqual(a:unknown,b:unknown){return isJson(a)&&isJson(b)&&equalJson(a,b);}
export function createConditionTransitionHandler(lookup:Lookup,admit:Admission,weaponFor:WeaponBinding):EffectHandler<Combatant[]>{
 function check(state:readonly Combatant[],i:EffectInvocation,phase:'preview'|'execute'){
  const {context,definition}=i.action,b=binding(lookup,definition.id,i.effect.id);
  const actor=state.find(c=>c.id===context.actorId);
  if(!actor||actor.defeated||!context.instance||context.instance.mode!=='ordinary'||i.targetId!==undefined||
   !jsonEqual(b.action,definition)||!jsonEqual(b.effect,i.effect))throw Error('Unbound condition actor or effect');
  const targetId=b.policy.operation==='grant-target'?(context.targetIds[0]??(b.policy.recipient==='selected-or-origin'?actor.id:undefined)):undefined;
  if(b.policy.operation==='grant-target'&&(!targetId||!state.some(c=>c.id===targetId&&!c.defeated)||context.targetIds.length>1))
   throw Error('Unbound condition target');
  const issues=admit(state,definition.id,actor.id,targetId,phase);
  if(issues.length)throw Error(issues[0].message);
  const weaponId=b.policy.operation==='apply'&&b.policy.weapon?weaponFor(actor,definition.id):undefined;
  if(b.policy.operation==='apply'&&b.policy.weapon&&!weaponId)throw Error('Selected weapon unavailable');
  return {actor,definition,instance:context.instance,weaponId,targetId};
 }
 return {type:CONDITION_TRANSITION,validate(state,i){
  try{check(state,i,'preview');return [];}catch(e){return [{code:'condition-transition-unavailable',ruleId:i.effect.id,message:String(e)}];}
 },begin(state,i){
  const {actor,definition,instance,weaponId,targetId}=check(state,i,'execute');
  return {status:'continue',changes:[{id:i.occurrenceId,entityId:actor.id,type:CONDITION_TRANSITION,source:definition.source,
   data:{actionId:definition.id,effectId:i.effect.id,instanceId:instance.id,...(weaponId?{weaponId}:{}),...(targetId?{targetId}:{})}}],events:[],trace:[]};
 }};
}
export function applyConditionTransition(actor:Combatant,change:StateChange,lookup:Lookup,weaponFor:WeaponBinding):Combatant{
 const d=change.data;
 if(change.type!==CONDITION_TRANSITION||change.entityId!==actor.id||actor.defeated||
  !isNonemptyString(d.actionId)||!isNonemptyString(d.effectId)||!isNonemptyString(d.instanceId)||
  change.id!==JSON.stringify([d.instanceId,d.effectId]))throw Error('Invalid condition transition receipt');
 const b=binding(lookup,d.actionId,d.effectId),p=b.policy;
 if(!jsonEqual(b.action.source,change.source)||p.operation==='grant-target')throw Error('Mismatched self-condition transition source');
 const weaponId=p.operation==='apply'&&p.weapon?weaponFor(actor,d.actionId):undefined;
 if(p.operation==='apply'&&p.weapon&&!weaponId||d.weaponId!==weaponId||Object.keys(d).length!==(weaponId?4:3))
  throw Error('Invalid condition transition weapon binding');
 if(p.operation==='apply')return applyCombatConditionGrants(actor,[{name:p.name,durationRounds:p.rounds,expiresOnId:actor.id,expiresAt:'start',...(weaponId?{weaponId}:{}),...(p.checkModifiers?{checkModifiers:p.checkModifiers}:{})}]);
 return settleCombatConditionList(actor,actor.conditions.filter(c=>!p.names.includes(c.name)));
}


/** Source-owned target marker grants use the same declared effect and receipt.
 * Replace/reject is explicit, scoped to source owner, not the recipient's name
 * or a global singleton. Native reach/expiry reconciliation remains unchanged. */
export function applyTargetConditionTransition(state:readonly Combatant[],change:StateChange,lookup:Lookup,
 admitted:TargetAdmission,valueFor:ValueBinding):Combatant[]{
 const d=change.data;
 if(change.type!==CONDITION_TRANSITION||Object.keys(d).length!==4||!isNonemptyString(d.actionId)||
  !isNonemptyString(d.effectId)||!isNonemptyString(d.instanceId)||!isNonemptyString(d.targetId)||
  change.id!==JSON.stringify([d.instanceId,d.effectId]))throw Error('Invalid target condition receipt');
 const b=binding(lookup,d.actionId,d.effectId),p=b.policy;
 const origin=state.find(c=>c.id===change.entityId),target=state.find(c=>c.id===d.targetId);
 if(p.operation!=='grant-target'||!jsonEqual(b.action.source,change.source)||!origin||origin.defeated||!target||target.defeated||
  !admitted(state,d.actionId,origin.id,target.id))throw Error('Unbound target condition transition');
 const sourceId=p.sourceTag==='selected'?target.id:p.sourceTag==='origin'?origin.id:b.action.source.id;
 const recipientId=p.recipient==='origin'?origin.id:target.id;
 const value=typeof p.value==='number'?p.value:valueFor(origin,p.value);
 if(typeof value!=='number'||!Number.isSafeInteger(value)||value<=0)throw Error('Invalid target condition value');
 const owned=(c:Combatant['conditions'][number])=>c.name===p.name&&(p.sourceTag==='selected'||c.sourceId===sourceId)&&c.expiresOnId===origin.id;
 if(p.exclusive==='reject'&&state.some(c=>c.conditions.some(owned)))throw Error('Source already grants an active condition');
 const cleared=state.map(c=>{
  const conditions=p.exclusive==='replace'?c.conditions.filter(k=>!owned(k)):c.conditions;
  return conditions.length===c.conditions.length?c:settleCombatConditionList(c,conditions);
 });
 return settleCombatConditionGrants(cleared,recipientId,[{name:p.name,value,sourceId,durationRounds:p.rounds,expiresOnId:origin.id,expiresAt:'start'}]);
}
