import type {Combatant,AttributeKey} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord} from '../core/predicates';
import {checkedDie,dieRollerFromRandom} from '../resolution/checks';
import {resolveSpellAttackRoll,type SpellAttackContext} from './spellChecks';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {consumeFeintAttackEffects,consumeOverextendingFeint} from './feintAttackEffects';
import {consumeMonsterHunterReward} from './monsterHunter';

const type='primitive.native-spell-attack';
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
const json=(x:unknown):Json=>{if(!isJson(x))throw Error('Invalid attack evidence');return x;};
const exact=(x:unknown,keys:string[]):x is Record<string,unknown>=>isRecord(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export interface NativeSpellAttackReview {ordinarySpellAttack:true;castRank:number}
export interface NativeSpellAttackAuthority {
 ordinaryRollAuthorized:true;attackBonus:number;attribute?:AttributeKey;ac:number;circumstanceBonus:number;context?:SpellAttackContext;
}
type Authorize=(state:readonly Combatant[],origin:Combatant,target:Combatant,source:RuleSource)=>NativeSpellAttackAuthority|undefined;
function policy(x:unknown){
 if(!exact(x,['rank','traits','rangeMode','reduceCircumstanceAC'])||typeof x.rank!=='number'||!Number.isSafeInteger(x.rank)||x.rank<1||x.rank>10||!Array.isArray(x.traits)||!x.traits.every(t=>typeof t==='string')||x.rangeMode!=='ranged'||typeof x.reduceCircumstanceAC!=='number'||!Number.isSafeInteger(x.reduceCircumstanceAC)||x.reduceCircumstanceAC<0||x.reduceCircumstanceAC>4)return;
 return {rank:x.rank,traits:x.traits as string[],reduceCircumstanceAC:x.reduceCircumstanceAC};
}
/** Native check leaf: no spell identities, damage, conditions, or branch
 * execution. EffectRegistry owns outcomes and all dependent leaves. */
export function nativePrimitiveSpellAttack(lookup:(id:string)=>ActionDefinition|undefined,authorize:Authorize):{contract:PrimitiveNativeContract<Combatant[],NativeSpellAttackReview>;mutate:MutationPort<Combatant[]>}{
 function scope(state:readonly Combatant[],action:ActionDefinition,originId:string,targetId:string){
  const origin=state.find(a=>a.id===originId),target=state.find(a=>a.id===targetId);
  if(!origin||!target||origin.defeated||target.defeated||origin.id===target.id||new Set(state.map(a=>a.id)).size!==state.length)throw Error('Invalid attack recipient');
  const authority=authorize(state,origin,target,action.source);
  if(!authority?.ordinaryRollAuthorized||![authority.attackBonus,authority.ac,authority.circumstanceBonus].every(Number.isSafeInteger)||authority.circumstanceBonus<0||!planCombatActionDebit(state,originId,0,1,'ordinary'))throw Error('Missing native attack authority');
  return {origin,target,authority};
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,instance=v.action.context.instance,registered=lookup(action.id),data=policy(v.effect.data);
  if(!instance||instance.mode!=='ordinary'||!data||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!v.action.context.targetIds.includes(v.targetId))throw Error('Unbound attack invocation');
  return {...scope(state,action,v.action.context.actorId,v.targetId),data,instance};
 }
 return {contract:{maxPlanOccurrences:1,handler:{type,targetScoped:true,outcomes:degrees,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-attack-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,random){
   const {origin,target,authority,data,instance}=invoke(state,v);
   const ac=authority.ac-Math.min(authority.circumstanceBonus,data.reduceCircumstanceAC);
   const natural=checkedDie(dieRollerFromRandom(random),20);
   const result=resolveSpellAttackRoll(origin,target,data,authority.attackBonus,natural,ac,{...authority.context,onOwnTurn:true,attribute:authority.attribute});
   const change:StateChange={id:v.occurrenceId+':attack',type,entityId:origin.id,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,targetId:target.id}};
   return {status:'continue',outcome:result.degree,changes:[change],trace:[],events:[{id:v.occurrenceId+':check',type:'check.after',transactionId:instance.rootId,actorId:origin.id,actionId:instance.actionId,instance,targetIds:[target.id],data:{kind:'attack',natural,total:result.rollTotal,dc:ac,degree:result.degree}}]};
  }
 },bind(op,review,authority){
  if(!authority.ordinarySpellAttack||review.action.source.kind!=='spell'||!exact(op.data,['rangeMode','reduceCircumstanceAC']))return {ok:false,reason:'Ordinary spell attack authority required'};
  const data={rank:authority.castRank,traits:(review.action.traits.spell??[]).map(t=>t.id),...op.data};
  return policy(data)?{ok:true,data}:{ok:false,reason:'Invalid attack parameters'};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','targetId'])||![d.actionId,d.effectId,d.transactionId,d.targetId].every(x=>typeof x==='string'&&x.length))throw Error('Invalid attack attempt receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  if(!action||!effect||!policy(effect.data)||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,d.targetId])+':attack')throw Error('Unbound attack receipt');
  scope(state,action,change.entityId,String(d.targetId));
  const debit=planCombatActionDebit(state,change.entityId,0,1,'ordinary');
  if(!debit)throw Error('Missing attack MAP debit');
  return applyCombatActionDebit(state,debit).map(a=>{
   if(a.id===change.entityId){const used=consumeFeintAttackEffects(a,String(d.targetId),false);return {...used,conditions:consumeMonsterHunterReward(used.conditions,'Monster Hunter',String(d.targetId))};}
   if(a.id===d.targetId){const used=consumeOverextendingFeint(a,change.entityId);return {...used,conditions:consumeMonsterHunterReward(used.conditions,'Monster Warden',change.entityId)};}
   return a;
  });
 }};
}
