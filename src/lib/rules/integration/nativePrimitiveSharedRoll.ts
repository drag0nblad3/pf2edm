import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {isReviewedAmountFormula,rollReviewedFormula} from './reviewedPrimitiveValues';

const type='primitive.shared-amount-roll';
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(x:unknown):Json=>{if(!isJson(x))throw Error('Invalid shared roll evidence');return x;};
export interface NativeSharedRollReview{readonly sharedAmountRoll:true}
type FormulaAuthority=(state:readonly Combatant[],originId:string,source:RuleSource,formula:string)=>string|undefined;
const policy=(v:unknown)=>exact(v,['formula'])&&isReviewedAmountFormula(v.formula)?v.formula:undefined;
/** One action-wide roll, no HP mutation. Recipients read the same numeric
 * receipt through EffectRegistry, and apply their own save and defenses.
 * Replay checks the exact action/effect identity and recorded die tape. */
export function nativePrimitiveSharedRoll(lookup:(id:string)=>ActionDefinition|undefined,authorize:FormulaAuthority):{contract:PrimitiveNativeContract<Combatant[],NativeSharedRollReview>;mutate:MutationPort<Combatant[]>}{
 function formulaFor(state:readonly Combatant[],action:ActionDefinition,origin:string,raw:unknown){
  const formula=policy(raw),actor=state.find(a=>a.id===origin);
  if(!formula||!actor||actor.defeated||new Set(state.map(a=>a.id)).size!==state.length)throw Error('Invalid shared roll scope');
  const resolved=authorize(state,origin,action.source,formula);
  if(!isReviewedAmountFormula(resolved))throw Error('Unbound shared roll authority');
  return resolved;
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,instance=v.action.context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||v.effect.scope==='target'||v.targetId!==undefined||!registered||!equalJson(json(registered),json(action)))throw Error('Unbound shared roll invocation');
  return {formula:formulaFor(state,action,v.action.context.actorId,v.effect.data),instance};
 }
 function roll(formula:string,die:DieRoller){
  const dice:{sides:number;value:number}[]=[];
  const amount=rollReviewedFormula(formula,sides=>{const value=checkedDie(die,sides);dice.push({sides,value});return value;});
  if(!Number.isSafeInteger(amount)||amount<0)throw Error('Invalid shared amount');
  return {amount,dice};
 }
 return {contract:{maxPlanOccurrences:1,handler:{type,numericOutputs:['rolled-amount'],
  readNumericOutputs(v,changes){
   const matches=changes.filter(c=>c.id===v.occurrenceId+':roll'&&c.type===type&&c.entityId===v.action.context.actorId&&c.source.id===v.action.definition.source.id);
   const d=matches[0]?.data;if(matches.length!==1||d?.effectId!==v.effect.id||typeof d.amount!=='number')throw Error('Missing shared roll receipt');
   return {'rolled-amount':d.amount};
  },
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'shared-roll-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,random){
   const {formula,instance}=invoke(state,v),r=roll(formula,dieRollerFromRandom(random));
   return {status:'continue',trace:[],events:[],changes:[{id:v.occurrenceId+':roll',type,entityId:v.action.context.actorId,source:v.action.definition.source,data:{actionId:v.action.definition.id,effectId:v.effect.id,transactionId:instance.rootId,amount:r.amount,dice:json(r.dice)}}]};
  }
 },bind(op,_review,authority){
  if(authority?.sharedAmountRoll!==true||op.scope!=='action'||!policy(op.data))return {ok:false,reason:'Missing source-approved shared amount roll'};
  return {ok:true,data:op.data};
 }},mutate(state,change:StateChange){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','amount','dice'])||![d.actionId,d.effectId,d.transactionId].every(isNonemptyString)||!Array.isArray(d.dice))throw Error('Invalid shared roll change');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId])+':roll')throw Error('Unbound shared roll identity');
  let i=0;const dice=d.dice;
  const result=roll(formulaFor(state,action,change.entityId,effect.data),sides=>{const die=dice[i++];if(!exact(die,['sides','value'])||die.sides!==sides||typeof die.value!=='number')throw Error('Invalid shared replay die');return die.value;});
  if(i!==dice.length||result.amount!==d.amount)throw Error('Shared roll evidence mismatch');
  return [...state];
 }};
}
