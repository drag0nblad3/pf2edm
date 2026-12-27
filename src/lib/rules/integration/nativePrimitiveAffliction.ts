import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {spellAfflictionSource,spellExposure} from '../imports/compiledPoisons';
import {publishedAfflictionByItem} from '../imports/publishedAfflictions';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {lookupCreature} from '../../bestiary';
import {grantTemporaryImmunity,hasTemporaryImmunity} from '../effects/temporaryImmunity';
import {dieRollerFromRandom} from '../resolution/checks';
import {settleExposure} from './strikeAffliction';

export const NATIVE_AFFLICTION_CHANGE='primitive.native-affliction';
export interface NativeAfflictionReview {recoveryDC?:number}
type Eligible=(state:readonly Combatant[],originId:string,recipientId:string)=>boolean;
const results=['criticalFailure','failure','criticalSuccess'] as const;
type Result=typeof results[number];
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid affliction evidence');return v;};
interface Policy {readonly degree:Result;readonly dc:number;/** The spell, with the caster's choice when it settles what the affliction does. */readonly affliction:string}
function policy(d:unknown):Policy|undefined{
 return exact(d,['degree','dc','affliction'])&&isNonemptyString(d.affliction)&&results.includes(d.degree as Result)&&typeof d.dc==='number'&&Number.isSafeInteger(d.dc)&&d.dc>0?{degree:d.degree as Result,dc:d.dc,affliction:d.affliction}:undefined;
}
/** Whether the spell says this creature can't have its affliction: "creatures
 * that have the goblin trait and goblin dogs are immune". */
export function printedAfflictionImmunity(spellId:string|undefined,target:Combatant):boolean{
 const immune=spellId?spellExposure(spellId)?.immune:undefined;
 if(!immune)return false;
 const kind=target.monsterSaveRoot&&lookupCreature(target.monsterSaveRoot.parentId)?.name.toLowerCase();
 return immune.traits.some(t=>target.traits?.some(x=>x.toLowerCase()===t)||!!target.playerAncestry&&matchesAncestryFeat([t],target.playerAncestry,target.playerHeritage??''))||!!kind&&immune.creatures.includes(kind);
}
/** Leave a spell's affliction on whoever failed its save. That save is the
 * exposure's own, so its result picks the first stage, and the affliction
 * goes on in the same owner that keeps poisons and diseases. */
export function nativePrimitiveAffliction(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,nowSeconds:number|undefined):{contract:PrimitiveNativeContract<Combatant[],NativeAfflictionReview>;mutate:MutationPort<Combatant[]>}{
 function settle(state:readonly Combatant[],action:ActionDefinition,originId:string,targetId:string,id:string,p:Policy,roll:(sides:number)=>number){
  const origin=state.find(a=>a.id===originId),target=state.find(a=>a.id===targetId),printed=spellExposure(p.affliction),sourceItemId=spellAfflictionSource(p.affliction,p.dc),bound=publishedAfflictionByItem(sourceItemId);
  if(action.source.kind!=='spell'||p.affliction.split('/')[0]!==action.source.id||!printed||!bound||!origin||!target||new Set(state.map(a=>a.id)).size!==state.length)throw Error('Unbound spell affliction');
  if(typeof nowSeconds!=='number'||!Number.isSafeInteger(nowSeconds)||nowSeconds<0)throw Error('An affliction needs the game clock');
  const clock={nowSeconds},binding={sourceId:bound.review.definition.id,scope:'all-casters' as const},none={state:[...state],hits:[]};
  // The same spell's damage can have dropped it first.
  if(target.defeated)return none;
  if(!eligible(state,originId,targetId))throw Error('Ineligible affliction recipient');
  if(p.degree==='criticalSuccess'){
   if(!printed.immuneSeconds)throw Error('This spell grants no immunity');
   const sourceScopedEffects=grantTemporaryImmunity(target.sourceScopedEffects??[],binding,targetId,originId,{kind:'elapsed',expiresAtSeconds:nowSeconds+printed.immuneSeconds},clock);
   return {...none,state:state.map(a=>a.id===targetId?{...a,sourceScopedEffects}:a)};
  }
  if(hasTemporaryImmunity(target.sourceScopedEffects??[],binding,targetId,originId,clock))return none;
  return settleExposure(state,origin,target,sourceItemId,id,nowSeconds,p.degree,roll);
 }
 function invocation(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id),p=policy(v.effect.data);
  if(!p||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Unbound affliction invocation');
  return {instance,action,p,originId:context.actorId,targetId:v.targetId,run:(roll:(sides:number)=>number)=>settle(state,action,context.actorId,v.targetId!,v.occurrenceId,p,roll)};
 }
 return {contract:{fanout:'independent',maxPlanOccurrences:1,handler:{type:NATIVE_AFFLICTION_CHANGE,targetScoped:true,
  validate(state,v){try{invocation(state,v).run(()=>1);return [];}catch(e){return [{code:'primitive-affliction-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,random){
   const {instance,originId,targetId,p,run}=invocation(state,v),dice:number[]=[],die=dieRollerFromRandom(random);
   const result=run(sides=>{const n=die(sides);dice.push(n);return n;});
   return {status:'continue',trace:[],changes:[{id:v.occurrenceId+':affliction',type:NATIVE_AFFLICTION_CHANGE,entityId:targetId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,degree:p.degree,dice}}],
    events:result.hits.map((hit,i)=>({id:v.occurrenceId+':affliction:'+i,type:'damage.after' as const,transactionId:instance.rootId,actorId:originId,actionId:instance.actionId,instance,targetIds:[targetId],data:{damageType:'poison',...hit}}))};
  }
 },bind(op,review,authority){
  const d=op.data;
  if(review.action.source.kind!=='spell'||op.scope!=='target'||!exact(d,['recipient','affliction','degree'])||d.recipient!=='recipient'||typeof d.affliction!=='string'||d.affliction.split('/')[0]!==review.sourceId||!spellExposure(d.affliction))return {ok:false,reason:'Requires the spell\'s own affliction'};
  const data={degree:d.degree,dc:authority.recoveryDC,affliction:d.affliction};
  return policy(data)?{ok:true,data:json(data) as Record<string,Json>}:{ok:false,reason:'Requires a failed save and the cast DC'};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==NATIVE_AFFLICTION_CHANGE||!exact(d,['actionId','effectId','transactionId','originId','degree','dice'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||!Array.isArray(d.dice))throw Error('Invalid affliction receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===NATIVE_AFFLICTION_CHANGE),p=policy(effect?.data),id=JSON.stringify([d.transactionId,d.effectId,change.entityId]);
  if(!action||!effect||!p||p.degree!==d.degree||!equalJson(json(action.source),json(change.source))||change.id!==id+':affliction')throw Error('Unbound affliction receipt');
  const dice=[...d.dice];
  const result=settle(state,action,String(d.originId),change.entityId,id,p,sides=>{const n=dice.shift();if(typeof n!=='number'||!Number.isSafeInteger(n)||n<1||n>sides)throw Error('Invalid affliction die');return n;});
  if(dice.length)throw Error('Unexpected affliction dice');
  return result.state;
 }};
}
