import type {Combatant,SaveKey} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import {equalJson,isJson,isRecord} from '../core/predicates';
import {checkedDie,dieRollerFromRandom} from '../resolution/checks';
import {resolveRolledEffectSave} from '../combat/statistics';
import type {NumericModifier} from '../resolution/modifiers';
import {explicitEffectTraitImmunities} from './creatureImmunity';

const exact=(v:unknown,keys:readonly string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const positive=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid environmental save evidence');return v;};
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
const stats=['fortitude','reflex','will'];
export interface NativeEnvironmentalSaveReview {ordinaryEnvironmentalSave:true;damaging:boolean}
export interface EnvironmentalSaveAuthority {ordinaryRollAuthorized:true;dc:number;extra?:readonly NumericModifier[]}
type Authorize=(state:readonly Combatant[],originId:string,recipient:Combatant,source:RuleSource,statistic:SaveKey)=>EnvironmentalSaveAuthority|undefined;
function policy(v:unknown){
 if(!exact(v,['statistic','dc','traits','damaging'])||!stats.includes(String(v.statistic))||!positive(v.dc)||!Array.isArray(v.traits)||!v.traits.every(t=>typeof t==='string'&&!!t)||typeof v.damaging!=='boolean')return;
 return {statistic:v.statistic as SaveKey,dc:v.dc,traits:v.traits as string[],damaging:v.damaging};
}
/** Non-creature counterpart of native spell saves. The registered effect
 * runner owns branching, RNG and receipts; a trusted environmental owner
 * admits the placement, full target set and resolved response windows. */
export function nativePrimitiveEnvironmentalSave(lookup:(id:string)=>ActionDefinition|undefined,authorize:Authorize):PrimitiveNativeContract<Combatant[],NativeEnvironmentalSaveReview>{
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const d=policy(v.effect.data),ctx=v.action.context,instance=ctx.instance,registered=lookup(v.action.definition.id),recipient=state.find(a=>a.id===v.targetId);
  if(!d||!instance||instance.mode!=='ordinary'||!registered||registered.source.kind!=='hazard'||!equalJson(json(registered),json(v.action.definition))||
     state.some(a=>a.id===ctx.actorId)||new Set(state.map(a=>a.id)).size!==state.length||v.effect.scope!=='target'||!v.targetId||!ctx.targetIds.includes(v.targetId)||
     !recipient||recipient.defeated||!Number.isSafeInteger(recipient.saves?.[d.statistic])||explicitEffectTraitImmunities(recipient,d.traits).length)throw Error('Unbound environmental save');
  const a=authorize(state,ctx.actorId,recipient,registered.source,d.statistic);
  if(a?.ordinaryRollAuthorized!==true||a.dc!==d.dc)throw Error('Missing authoritative environmental save DC');
  return {d,a,recipient,instance,originId:ctx.actorId};
 }
 return {fanout:'independent',handler:{type:'primitive.native-environment-save',targetScoped:true,outcomes:degrees,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'environment-save-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,rng){
   const {d,a,recipient,instance,originId}=invoke(state,v);
   const natural=checkedDie(dieRollerFromRandom(rng),20);
   const result=resolveRolledEffectSave(recipient,d.statistic,natural,d.dc,d.traits,a.extra??[],undefined,{damaging:d.damaging});
   return {status:'continue',outcome:result.degree,changes:[],trace:[],events:[{id:v.occurrenceId+':check',type:'check.degree',transactionId:instance.rootId,actorId:originId,actionId:instance.actionId,instance,targetIds:[recipient.id],data:{subjectId:recipient.id,statistic:d.statistic,natural,dc:d.dc,total:result.rollTotal,degree:result.degree}}]};
  }
 },bind(op,review,authority){
  const d=op.data,traits=[...(review.action.traits.action??[]),...(review.action.traits.effect??[])];
  if(authority?.ordinaryEnvironmentalSave!==true||review.action.source.kind!=='hazard'||!exact(d,['actor','statistic','basic','dc'])||d.actor!=='recipient'||typeof d.basic!=='boolean'||!exact(d.dc,['kind','value'])||d.dc.kind!=='literal'||!positive(d.dc.value)||traits.some(t=>t.parameter!==undefined))
   return {ok:false,reason:'Reviewed fixed-DC environmental save required'};
  const data={statistic:d.statistic,dc:d.dc.value,traits:[...new Set(traits.map(t=>t.id))],damaging:authority.damaging};
  return policy(data)?{ok:true,data}:{ok:false,reason:'Invalid environmental save profile'};
 }};
}
