import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {isReviewedAmountFormula,rollReviewedFormula} from './reviewedPrimitiveValues';
import {isLiving} from '../../spellEffects';
import {scopedEffectActivity,refreshScopedEffect} from '../effects/sourceScopedEffects';
import {checkedDie,dieRollerFromRandom} from '../resolution/checks';

const type='primitive.native-temporary-hp';
const exact=(v:unknown,keys:string[]):boolean=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid temporary HP evidence');return v;};
const amount=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
export interface NativeTemporaryHpReview {readonly ordinaryTemporaryHp:true}
type Eligible=(state:readonly Combatant[],originId:string,damageTargetId:string,source:RuleSource)=>boolean;
function policy(v:unknown){
 if(!isRecord(v)||!['origin','recipient'].includes(String(v.recipient))||v.rounds!==null&&(typeof v.rounds!=='number'||!Number.isSafeInteger(v.rounds)||v.rounds<1||v.rounds>4800))return;
 if((exact(v,['recipient','rounds','formula'])||exact(v,['recipient','rounds','formula','immunityRounds'])&&v.recipient==='recipient'&&typeof v.immunityRounds==='number'&&Number.isSafeInteger(v.immunityRounds)&&v.immunityRounds>=1&&v.immunityRounds<=4800)&&isReviewedAmountFormula(v.formula))return {recipient:v.recipient,rounds:v.rounds,formula:v.formula,multiplier:1,each:false,immunityRounds:typeof v.immunityRounds==='number'?v.immunityRounds:undefined};
 if(v.recipient==='origin'&&v.per==='living-target'&&exact(v,['recipient','rounds','formula','per'])&&isReviewedAmountFormula(v.formula))return {recipient:v.recipient,rounds:v.rounds,formula:v.formula,multiplier:1,each:true};
 const lethal=v.when==='recipient-at-0-hp',keys=['recipient','rounds',...(lethal?['when']:[])];
 if(v.recipient==='origin'&&(exact(v,keys)||exact(v,[...keys,'multiplier'])&&v.multiplier===.5))return {recipient:v.recipient,rounds:v.rounds,formula:undefined,multiplier:v.multiplier===.5?.5:1,each:false,...(lethal?{lethal}:{})};
}
/** Grant the origin a single pool from a target-scoped damage receipt.
 * The normal registry provides the prior value and outcome gate; no second
 * roll, damage calculation, or per-spell HP storage is introduced. */
export function nativePrimitiveTemporaryHp(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,instead?:(state:readonly Combatant[],originId:string)=>Combatant|undefined,clock?:{nowSeconds?:number;encounterId?:string}):{contract:PrimitiveNativeContract<Combatant[],NativeTemporaryHpReview>;mutate:MutationPort<Combatant[]>}{
 const scope=(actor:Combatant,source:RuleSource)=>({ownerId:actor.id,sourceId:source.id,targetId:actor.id,option:'temporary-hp-immunity'});
 const immune=(actor:Combatant,source:RuleSource)=>{const active=scopedEffectActivity(actor.sourceScopedEffects??[],scope(actor,source),clock);if(active===undefined)throw Error('Unknown temporary HP immunity');return active;};
 function owner(state:readonly Combatant[],action:ActionDefinition,effect:EffectDefinition,originId:string,targetId:string){
  const origin=state.find(a=>a.id===originId),target=state.find(a=>a.id===targetId),data=policy(effect.data);
  const producer=action.effects.find(e=>e.id===effect.read?.effectId);
  if(!origin||origin.defeated||!target||!data||new Set(state.map(a=>a.id)).size!==state.length||action.target.min!==1||action.target.max!==1||effect.scope!=='target'||!eligible(state,originId,targetId,action.source)||
   (data.formula!==undefined?!!effect.read||data.recipient==='recipient'&&target.defeated:originId===targetId||!producer||producer.scope!=='target'||!(producer.type==='primitive.native-damage'&&(['damage','hp-lost','capped-damage'].includes(effect.read?.output??'')||/^damage-[a-z]+$/.test(effect.read?.output??''))||producer.type==='primitive.native-condition'&&effect.read?.output==='total-hp-lost')))throw Error('Unbound temporary HP recipient or damage receipt');
  return data.recipient==='origin'?instead?.(state,originId)??origin:target;
 }
 /** The caster of an action that grants dice for each living creature it reaches. */
 function caster(state:readonly Combatant[],effect:EffectDefinition,originId:string,living:readonly string[]){
  const origin=state.find(a=>a.id===originId),data=policy(effect.data);
  if(!origin||!data?.each||effect.scope!=='action'||effect.read||new Set(state.map(a=>a.id)).size!==state.length||new Set(living).size!==living.length||!living.every(id=>state.some(a=>a.id===id&&isLiving(a))))throw Error('Unbound temporary HP recipient or living creatures');
  return instead?.(state,originId)??origin;
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action)))throw Error('Invalid temporary HP invocation');
  if(v.effect.scope==='action'){
   const living=context.targetIds.filter(id=>state.some(a=>a.id===id&&isLiving(a)));
   return {instance,originId:context.actorId,targetId:context.actorId,living,actor:caster(state,v.effect,context.actorId,living),data:policy(v.effect.data)!};
  }
  if(!v.targetId||context.targetIds.length!==1||context.targetIds[0]!==v.targetId)throw Error('Invalid temporary HP invocation');
  const actor=owner(state,action,v.effect,context.actorId,v.targetId);
  return {instance,originId:context.actorId,targetId:v.targetId,living:undefined,actor,data:policy(v.effect.data)!};
 }
 return {contract:{maxPlanOccurrences:1,handler:{type,targetScoped:true,numericInput:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-temporary-hp-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,random){
   const {instance,originId,targetId,living,actor,data}=invoke(state,v);
   const dice:{sides:number;value:number}[]=[];
   const roll=(formula:string)=>rollReviewedFormula(formula,sides=>{const value=checkedDie(dieRollerFromRandom(random),sides);dice.push({sides,value});return value;});
   // "If the creature is reduced to 0 Hit Points ... you gain": any other target gives nothing.
   const spared='lethal' in data&&data.lethal&&state.find(a=>a.id===targetId)!.currentHp>0;
   const immuneNow='immunityRounds' in data&&data.immunityRounds!==undefined&&immune(actor,v.action.definition.source);
   const raw=immuneNow?0:data.formula===undefined?spared?0:v.inputValue:living?living.reduce(sum=>sum+roll(data.formula!),0):roll(data.formula);
   if(!amount(raw))throw Error('Missing native temporary HP amount');
   const granted=Math.floor(raw*data.multiplier);
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':temporary-hp',type,entityId:actor.id,source:v.action.definition.source,
    data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,targetId,amount:granted,...(living?{living}:{}),...(data.formula!==undefined?{dice:json(dice)}:data.multiplier!==1?{raw}:{})}}]};
  }
 },bind(op,review,authority){
  const d=op.data;
  if(!isRecord(d))return {ok:false,reason:'Invalid temporary HP data'};
  if(authority?.ordinaryTemporaryHp&&op.scope==='action')return policy(d)?.each?{ok:true,data:d}:{ok:false,reason:'Invalid temporary HP for each living creature'};
  if(!authority?.ordinaryTemporaryHp||review.action.target.min!==1||review.action.target.max!==1||op.scope!=='target')return {ok:false,reason:'Temporary HP requires one reviewed recipient'};
  if(exact(d,['recipient','rounds','formula'])||exact(d,['recipient','rounds','formula','immunityRounds']))return policy(d)?{ok:true,data:d}:{ok:false,reason:'Invalid temporary HP formula'};
  if(!exact(d,['recipient','rounds','valueOutput','producerId',...(Object.hasOwn(d,'multiplier')?['multiplier']:[]),...(Object.hasOwn(d,'when')?['when']:[])])||!['damage','hp-lost','capped-damage','total-hp-lost'].includes(String(d.valueOutput))&&!/^damage-[a-z]+$/.test(String(d.valueOutput))||!isNonemptyString(d.producerId))return {ok:false,reason:'Expected exact numeric receipt'};
  const data={recipient:d.recipient,rounds:d.rounds,...(d.multiplier!==undefined?{multiplier:d.multiplier}:{}),...(d.when!==undefined?{when:d.when}:{})};
  return policy(data)?{ok:true,data}:{ok:false,reason:'Invalid temporary HP duration or recipient'};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!isRecord(d)||![d.actionId,d.effectId,d.transactionId,d.originId,d.targetId].every(isNonemptyString)||!amount(d.amount))throw Error('Invalid temporary HP receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  const each=effect?.scope==='action',id=JSON.stringify([d.transactionId,d.effectId,...(each?[]:[d.targetId])]);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==id+':temporary-hp')throw Error('Unbound temporary HP receipt');
  const living=each&&Array.isArray(d.living)?d.living.map(String):[];
  if(each&&(d.targetId!==d.originId||!Array.isArray(d.living)))throw Error('Invalid temporary HP recipients');
  const actor=each?caster(state,effect,String(d.originId),living):owner(state,action,effect,String(d.originId),String(d.targetId));
  const duration=policy(effect.data)!;
  if(change.entityId!==actor.id||!exact(d,['actionId','effectId','transactionId','originId','targetId','amount',...(each?['living']:[]),...(duration.formula!==undefined?['dice']:duration.multiplier!==1?['raw']:[])]))throw Error('Invalid temporary HP settlement identity');
  if('immunityRounds' in duration&&duration.immunityRounds!==undefined&&immune(actor,action.source)){if(d.amount!==0||!Array.isArray(d.dice)||d.dice.length)throw Error('Immune recipient cannot gain temporary HP');return [...state];}
  if(duration.formula!==undefined){
   if(!Array.isArray(d.dice))throw Error('Missing temporary HP dice');let i=0;
   const roll=()=>rollReviewedFormula(duration.formula!,sides=>{const entry=(d.dice as Json[])[i++];if(!isRecord(entry)||entry.sides!==sides||typeof entry.value!=='number')throw Error('Invalid temporary HP die');return checkedDie(()=>entry.value as number,sides);});
   const rolled=each?living.reduce(sum=>sum+roll(),0):roll();
   if(i!==d.dice.length||rolled!==d.amount)throw Error('Temporary HP roll mismatch');
  }else if(duration.multiplier!==1&&(!amount(d.raw)||Math.floor(d.raw*duration.multiplier)!==d.amount))throw Error('Temporary HP scaling mismatch');
  // Keep the larger existing pool; never stack grants or restore a displaced one.
  let next=grantCombatTemporaryHp(actor,d.amount,id,d.amount>actor.tempHp,undefined,undefined,duration.rounds===null?undefined:{kind:'turns',actorId:String(d.originId),boundary:'start',remaining:duration.rounds});
  if('immunityRounds' in duration&&duration.immunityRounds!==undefined)next={...next,sourceScopedEffects:refreshScopedEffect(next.sourceScopedEffects??[],scope(actor,action.source),Number.isSafeInteger(clock?.nowSeconds)&&clock!.nowSeconds!>=0?{kind:'elapsed',expiresAtSeconds:clock!.nowSeconds!+duration.immunityRounds*6}:{kind:'turns',actorId:actor.id,boundary:'start',remaining:duration.immunityRounds})};
  return state.map(a=>a.id===actor.id?next:a);
 }};
}
