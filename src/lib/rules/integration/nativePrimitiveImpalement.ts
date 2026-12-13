import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {validEffectOutcomeGate,effectOutcomeTests} from '../core/definitionValidation';
import type {StrikeGeometry} from './atomicStrike';
import {footprintCells,getTileElevationFt} from '../combat/gridGeometry';
import {grantImpalement,STONE_LANCE_SOURCE} from './impalement';

export const NATIVE_IMPALEMENT_CHANGE='primitive.native-impalement';
export interface NativeImpalementReview {castRank:number;recoveryDC?:number}
type Eligible=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource)=>boolean;
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid impalement evidence');return v;};
const rankValid=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=3&&v<=10;
const dcValid=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const hit=(v:unknown):v is 'success'|'criticalSuccess'=>v==='success'||v==='criticalSuccess';
function policy(d:unknown){
 if(!exact(d,['recipient','degree','castRank','dc'])||d.recipient!=='recipient'||!hit(d.degree)||!rankValid(d.castRank)||!dcValid(d.dc))return;
 return {degree:d.degree,castRank:d.castRank,dc:d.dc};
}
/** Ground contact is determined by actual board footprint and elevation.
 * A Flying/Climbing marker alone is not a substitute for position. */
export function impalementGrounded(target:Combatant,g:Pick<StrikeGeometry,'tileMap'>):boolean{
 const cells=footprintCells(target);
 return cells.length>0&&Number.isFinite(target.zFt)&&cells.every(p=>getTileElevationFt(p.x,p.y,g.tileMap)===target.zFt);
}
export function nativePrimitiveImpalement(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,g:StrikeGeometry):{contract:PrimitiveNativeContract<Combatant[],NativeImpalementReview>;mutate:MutationPort<Combatant[]>}{
 function transition(state:readonly Combatant[],action:ActionDefinition,originId:string,targetId:string,applicationId:string,p:NonNullable<ReturnType<typeof policy>>){
  const recipient=state.find(a=>a.id===targetId),origin=state.find(a=>a.id===originId);
  if(action.source.id!==STONE_LANCE_SOURCE||action.source.kind!=='spell'||!origin||!recipient||originId===targetId||new Set(state.map(a=>a.id)).size!==state.length)throw Error('Unbound impalement recipient');
  const grounded=impalementGrounded(recipient,g);
  if(recipient.defeated)return {state:[...state],grounded,applied:false};
  if(!eligible(state,originId,targetId,action.source))throw Error('Ineligible impalement recipient');
  const next=grantImpalement(state,{sourceId:action.source.id,originId,recipientId:targetId,applicationId,...p,grounded});
  if(!next)throw Error('Invalid impalement grant');
  return {state:next,grounded,applied:next.find(a=>a.id===targetId)!.conditions.some(c=>c.name==='Impaled'&&c.applicationId===applicationId&&c.sourceId===originId)};
 }
 function invocation(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id),p=policy(v.effect.data);
  if(!p||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Unbound impalement invocation');
  return {instance,originId:context.actorId,targetId:v.targetId,result:transition(state,action,context.actorId,v.targetId,v.occurrenceId,p)};
 }
 return {contract:{fanout:'independent',maxPlanOccurrences:1,handler:{type:NATIVE_IMPALEMENT_CHANGE,targetScoped:true,
  validate(state,v){try{invocation(state,v);return [];}catch(e){return [{code:'primitive-impalement-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,originId,targetId,result}=invocation(state,v);
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':impale',type:NATIVE_IMPALEMENT_CHANGE,entityId:targetId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,grounded:result.grounded,applied:result.applied}}]};
  }
 },bind(op,review,authority){
  const d=op.data,when=op.when;
  if(review.sourceId!==STONE_LANCE_SOURCE||review.action.source.id!==STONE_LANCE_SOURCE||review.action.source.kind!=='spell'||op.scope!=='target'||!exact(d,['recipient','degree','grounding','duration'])||d.recipient!=='recipient'||!hit(d.degree)||d.grounding!=='board-at-hit'||!exact(d.duration,['value','unit'])||d.duration.value!==10||d.duration.unit!=='round'||!rankValid(authority.castRank)||!dcValid(authority.recoveryDC)||!validEffectOutcomeGate(when)||!effectOutcomeTests(when).some(t=>t.outcomes.length===1&&t.outcomes[0]===d.degree))return {ok:false,reason:'Requires reviewed Stone Lance hit, cast DC and board geometry'};
  return {ok:true,data:{recipient:'recipient',degree:d.degree,castRank:authority.castRank,dc:authority.recoveryDC}};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==NATIVE_IMPALEMENT_CHANGE||!exact(d,['actionId','effectId','transactionId','originId','grounded','applied'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||typeof d.grounded!=='boolean'||typeof d.applied!=='boolean')throw Error('Invalid impalement receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===NATIVE_IMPALEMENT_CHANGE),p=policy(effect?.data),applicationId=JSON.stringify([d.transactionId,d.effectId,change.entityId]);
  if(!action||!effect||!p||!equalJson(json(action.source),json(change.source))||change.id!==applicationId+':impale')throw Error('Unbound impalement receipt');
  const result=transition(state,action,String(d.originId),change.entityId,applicationId,p);
  if(result.grounded!==d.grounded||result.applied!==d.applied)throw Error('Impalement receipt mismatch');
  return result.state;
 }};
}
