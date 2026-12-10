import type {Combatant,SaveKey} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {checkedDie,dieRollerFromRandom} from '../resolution/checks';
import {resolveSpellSave,type ScopedSpellCheckAdjustments} from './spellChecks';
import type {NumericModifier} from '../resolution/modifiers';
import {explicitEffectTraitImmunities} from './creatureImmunity';

const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid save evidence');return v;};
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const stats=['fortitude','reflex','will'];
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
export interface NativeSaveReview{
 readonly castRank:number;
 /** Independent full spell profile and source review, not a UI option. */
 readonly normalSpellSave:true;
}
export interface NativeSaveAuthority{
 /** This callback represents the native action owner's preflight of
  * targeting, immunity, fortune, roll consumption, and reaction windows.
  * Only a normal single d20 with no additional transitions is admitted. */
 readonly ordinaryRollAuthorized:true;
 readonly dc:number;
 readonly adjustments?:ScopedSpellCheckAdjustments;
 readonly extra?:readonly NumericModifier[];
}
type Authorize=(state:readonly Combatant[],origin:Combatant,recipient:Combatant,source:RuleSource,statistic:SaveKey)=>NativeSaveAuthority|undefined;
const type='primitive.native-save';
const validDC=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;
function policy(v:unknown){
 if(!exact(v,['statistic','dc','rank','traits'])||!stats.includes(String(v.statistic))||!(v.dc===null||validDC(v.dc))||
  typeof v.rank!=='number'||!Number.isSafeInteger(v.rank)||v.rank<1||v.rank>10||!Array.isArray(v.traits)||!v.traits.every(isNonemptyString))return;
 return {statistic:v.statistic as SaveKey,dc:v.dc,spell:{rank:v.rank,traits:[...v.traits] as string[]}};
}
/** Produces native defender-oriented outcome events. The existing registry
 * owns dependent effect selection, target occurrence identity and replay.
 * No independent branch interpreter or extra save mutation. */
export function nativePrimitiveSave(lookup:(actionId:string)=>ActionDefinition|undefined,authorize:Authorize):PrimitiveNativeContract<Combatant[],NativeSaveReview>{
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const data=policy(v.effect.data),context=v.action.context,instance=context.instance;
  const registered=lookup(v.action.definition.id);
  const origin=state.find(a=>a.id===context.actorId),recipient=state.find(a=>a.id===v.targetId);
  if(!data||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(v.action.definition))||
   new Set(state.map(a=>a.id)).size!==state.length||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId)||
   !origin||!recipient||origin.defeated||recipient.defeated||!Number.isSafeInteger(recipient.saves?.[data.statistic])||
   !Number.isSafeInteger(origin.level)||!Number.isSafeInteger(recipient.level)||(!v.effect.when||!registered.effects.some(e=>e.type==='recipient.eligibility'))&&explicitEffectTraitImmunities(recipient,data.spell.traits).length)
   throw Error('Unbound or unsupported native save scope');
  const authority=authorize(state,origin,recipient,context.source,data.statistic);
  if(!authority||authority.ordinaryRollAuthorized!==true||!validDC(authority.dc)||data.dc!==null&&data.dc!==authority.dc)
   throw Error('Missing native save authority or conflicting DC');
  return {data,origin,recipient,instance,authority};
 }
 return {fanout:'independent',handler:{
  type,targetScoped:true,outcomes:degrees,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-save-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,rng){
   const {data,origin,recipient,instance,authority}=invoke(state,v);
   if(explicitEffectTraitImmunities(recipient,data.spell.traits).length)throw Error('Immune recipient reached native save');
   const natural=checkedDie(dieRollerFromRandom(rng),20);
   const result=resolveSpellSave(origin,recipient,data.spell,data.statistic,natural,authority.dc,authority.extra??[],authority.adjustments);
   if(!Number.isSafeInteger(result.rollTotal)||!degrees.includes(result.degree))throw Error('Unresolved native save');
   return {status:'continue',outcome:result.degree,changes:[],trace:[],events:[{
    id:v.occurrenceId+':check',type:'check.degree',transactionId:instance.rootId,actorId:origin.id,actionId:instance.actionId,instance,targetIds:[recipient.id],
    data:{subjectId:recipient.id,statistic:data.statistic,natural,dc:authority.dc,total:result.rollTotal,degree:result.degree}
   }]};
  }
 },bind(op,review,authority){
  const d=op.data;
  if(!authority||authority.normalSpellSave!==true||review.action.source.kind!=='spell'||!exact(d,['actor','statistic','basic','dc'])||
   d.actor!=='recipient'||typeof d.basic!=='boolean'||!stats.includes(String(d.statistic))||!isRecord(d.dc)||
   !(exact(d.dc,['kind'])&&d.dc.kind==='reviewed-dc'||exact(d.dc,['kind','value'])&&d.dc.kind==='literal'&&validDC(d.dc.value)))
   return {ok:false,reason:'Only independently reviewed ordinary spell saves supported'};
  const traits=review.action.traits.spell??[];
  if(traits.some(t=>t.parameter!==undefined))return {ok:false,reason:'Parameterized spell traits require native binding'};
  const data={statistic:d.statistic,dc:d.dc.kind==='literal'?d.dc.value as number:null,rank:authority.castRank,traits:traits.map(t=>t.id)};
  if(!policy(data))return {ok:false,reason:'Invalid spell save profile'};
  return {ok:true,data};
 }};
}
