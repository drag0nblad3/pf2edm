import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource,StateChange,RuleEvent} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord} from '../core/predicates';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {settleEnvironmentalStrike,environmentalStrikeTarget,validEnvironmentalStrike,type EnvironmentalStrikeProfile,type EnvironmentalStrikeAuthority} from './environmentalStrike';
type Strike=EnvironmentalStrikeProfile&{strikeId:string};
export interface NativeEnvironmentalStrikeReview {environmentalStrike:Strike}
type Authorize=(state:readonly Combatant[],origin:string,targetId:string,source:RuleSource,strikeId:string)=>EnvironmentalStrikeAuthority|undefined;
const type='primitive.native-environmental-strike';
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid environmental Strike evidence');return v;};
const exact=(v:unknown,keys:readonly string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
function policy(v:unknown):Strike|undefined{
 if(!isRecord(v)||!exact(v,['recipient','strikeId','bonus','formula','damageType',...(Object.hasOwn(v,'deadlyDie')?['deadlyDie']:[])])||v.recipient!=='recipient'||typeof v.strikeId!=='string'||!v.strikeId||typeof v.bonus!=='number'||typeof v.formula!=='string'||typeof v.damageType!=='string'||v.deadlyDie!==undefined&&typeof v.deadlyDie!=='number')return;
 const {recipient,...p}=v;
 const strike=p as unknown as Strike;
 return validEnvironmentalStrike(strike)?strike:undefined;
}
export function nativePrimitiveEnvironmentalStrike(lookup:(id:string)=>ActionDefinition|undefined,authorize:Authorize):{contract:PrimitiveNativeContract<Combatant[],NativeEnvironmentalStrikeReview>;mutate:MutationPort<Combatant[]>}{
 function authority(state:readonly Combatant[],action:ActionDefinition,origin:string,targetId:string,p:Strike){
  if(action.source.kind!=='hazard'||state.some(a=>a.id===origin)||!p.strikeId.startsWith(action.source.id+'/item:'))throw Error('Invalid environmental Strike owner');
  const a=authorize(state,origin,targetId,action.source,p.strikeId);
  if(!a||a.targetId!==targetId||!environmentalStrikeTarget(state,p,a))throw Error('Missing environmental Strike authority');
  return a;
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const p=policy(v.effect.data),ctx=v.action.context,instance=ctx.instance,action=lookup(v.action.definition.id);
  if(!p||!instance||instance.mode!=='ordinary'||!action||!equalJson(json(action),json(v.action.definition))||v.effect.scope!=='target'||!v.targetId||!ctx.targetIds.includes(v.targetId))throw Error('Unbound environmental Strike invocation');
  return {p,ctx,instance,a:authority(state,action,ctx.actorId,v.targetId,p),targetId:v.targetId};
 }
 function settle(state:readonly Combatant[],p:Strike,a:EnvironmentalStrikeAuthority,roll:DieRoller){
  const dice:{sides:number;value:number}[]=[];
  const r=settleEnvironmentalStrike(state,p,a,sides=>{const value=checkedDie(roll,sides);dice.push({sides,value});return value;});
  if(!r)throw Error('Environmental Strike settlement rejected');
  return {r,dice};
 }
 return {contract:{fanout:'independent',maxPlanOccurrences:1,handler:{type,targetScoped:true,outcomes:degrees,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'environmental-strike-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,rng){
   const {p,ctx,instance,a,targetId}=invoke(state,v),{r,dice}=settle(state,p,a,dieRollerFromRandom(rng));
   const event={transactionId:instance.rootId,actorId:ctx.actorId,actionId:instance.actionId,instance,targetIds:[targetId]};
   const events:RuleEvent[]=[{...event,id:v.occurrenceId+':check',type:'check.degree',data:{natural:r.check.natural,total:r.check.total,dc:r.check.dc,degree:r.check.degree}}];
   if(r.result)events.push({...event,id:v.occurrenceId+':damage',type:'damage.after',data:{amount:r.result.damage,hpLost:r.hpLost,damageType:p.damageType}});
   return {status:'continue',outcome:r.check.degree,trace:[],events,
    changes:[{id:v.occurrenceId+':strike',type,entityId:targetId,source:v.action.definition.source,data:{actionId:v.action.definition.id,effectId:v.effect.id,transactionId:instance.rootId,originId:ctx.actorId,dice:json(dice),degree:r.check.degree,amount:r.amount,hpLost:r.hpLost}}]};
  }
 },bind(op,review,a){
  const p=policy(op.data);
  return p&&a?.environmentalStrike&&review.action.source.kind==='hazard'&&p.strikeId.startsWith(review.sourceId+'/item:')&&equalJson(json(p),json(a.environmentalStrike))?{ok:true,data:op.data}:{ok:false,reason:'Independent printed environmental Strike review required'};
 }},mutate(state,change:StateChange){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','dice','degree','amount','hpLost'])||typeof d.actionId!=='string'||typeof d.effectId!=='string'||typeof d.transactionId!=='string'||typeof d.originId!=='string'||!Array.isArray(d.dice))throw Error('Invalid environmental Strike receipt');
  const action=lookup(d.actionId),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type),p=policy(effect?.data);
  if(!action||!effect||!p||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,change.entityId])+':strike')throw Error('Unbound environmental Strike receipt');
  const a=authority(state,action,d.originId,change.entityId,p),dice=d.dice;let i=0;
  const {r}=settle(state,p,a,sides=>{const die=dice[i++];if(!exact(die,['sides','value'])||die.sides!==sides||typeof die.value!=='number')throw Error('Invalid recorded Strike die');return die.value;});
  if(i!==dice.length||r.check.degree!==d.degree||r.amount!==d.amount||r.hpLost!==d.hpLost)throw Error('Environmental Strike receipt mismatch');
  return r.state;
 }};
}
