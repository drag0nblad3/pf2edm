import type {Combatant} from '../../../types/pf2e';
import type {Json,RandomSource,ReactionDecision,RuleEvent,StateChange} from '../core/contracts';
import {effectOccurrenceKey,type EffectInvocation,type RegisteredEffectResolution} from '../core/effectRegistry';
import {equalJson,isJson,isRecord} from '../core/predicates';
import type {nativePrimitiveDamage} from './nativePrimitiveDamage';
import {INEVITABLE_RETURN,deathPlacementOwners,settleDeathPlacement,type DeathPlacementGeometry} from './ownedDeathReaction';

type Binding=ReturnType<typeof nativePrimitiveDamage>;
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid death response evidence');return v;};
const eventId=(v:EffectInvocation,ownerId:string)=>v.occurrenceId+':death:'+ownerId;
const choiceId=(id:string,ownerId:string)=>JSON.stringify([id,ownerId,INEVITABLE_RETURN]);
const nonlethal=(v:EffectInvocation)=>[...(v.action.definition.traits.spell??[]),...(v.action.definition.traits.action??[]),...(v.action.definition.traits.effect??[])].some(t=>t.id==='nonlethal');
/** Decorate the existing damage leaf; its original roll, packet, numeric
 * output and branch ownership stay intact. Replay the proposed receipt on
 * the frozen pre-effect state before accepting a death-triggered reaction. */
export function withPrimitiveDeathResponse(base:Binding,g:DeathPlacementGeometry):Binding{
 const handler=base.contract.handler;
 function damageChange(v:EffectInvocation,r:RegisteredEffectResolution){
  if(r.status!=='continue'||r.changes.length!==1||r.changes[0].id!==v.occurrenceId+':damage')throw Error('Unexpected native damage result');
  return r.changes[0];
 }
 function offer(state:readonly Combatant[],v:EffectInvocation,r:RegisteredEffectResolution,declined:readonly string[]=[],decision?:ReactionDecision):RegisteredEffectResolution{
  const change=damageChange(v,r),target=v.targetId!,instance=v.action.context.instance!;
  if(nonlethal(v)||Number(change.data.hpLost)<=0){if(decision)throw Error('No lethal damage response');return r;}
  const after=base.mutate(state,change);
  const owners=after.flatMap(a=>deathPlacementOwners(state,after,target,eventId(v,a.id),g).includes(a.id)?[a.id]:[]);
  if(new Set(declined).size!==declined.length||declined.some((id,i)=>id!==owners[i]))throw Error('Invalid declined death responses');
  let remaining=owners.slice(declined.length);
  if(decision){
   const owner=remaining[0],id=owner&&eventId(v,owner);
   if(!owner||decision.transactionId!==instance.rootId||decision.windowId!==id||decision.choiceId!==null&&decision.choiceId!==choiceId(id,owner))throw Error('Death response changed');
   if(decision.choiceId!==null)return {...r,changes:[{...change,data:{...change.data,deathPlacementOwnerId:owner}}]};
   declined=[...declined,owner];remaining=remaining.slice(1);
  }
  if(!remaining.length)return r;
  const owner=remaining[0],id=eventId(v,owner);
  const event:RuleEvent={id,type:'creature.defeated',transactionId:instance.rootId,actorId:instance.actorId,actionId:instance.actionId,instance,targetIds:[target],data:{window:'death-placement',death:true}};
  return {status:'pending',windowId:id,choices:[{id:choiceId(id,owner),eventId:id,reactorId:owner,actionId:INEVITABLE_RETURN}],continuation:json({change,declined}),events:[event],changes:[],trace:[]};
 }
 return {contract:{...base.contract,handler:{...handler,
  begin(state,v,random){const r=handler.begin(state,v,random);return r.status==='pending'?r:offer(state,v,r);},
  resume(state,v,saved,decision,random){
   if(isRecord(saved)&&saved.kind==='primitive-damage-v1'){const r=handler.resume!(state,v,saved,decision,random);return r.status==='pending'?r:offer(state,v,r);}
   if(!isRecord(saved)||!isRecord(saved.change)||!isRecord(saved.change.data)||!Array.isArray(saved.change.data.dice)||!Array.isArray(saved.declined)||!saved.declined.every(a=>typeof a==='string'))throw Error('Invalid native death continuation');
   const dice=saved.change.data.dice;let i=0;
   const rng:RandomSource={next(){const die=dice[i++];if(!isRecord(die)||typeof die.sides!=='number'||typeof die.value!=='number'||!Number.isSafeInteger(die.sides)||!Number.isSafeInteger(die.value)||die.value<1||die.value>die.sides)throw Error('Invalid damage replay die');return (die.value-.5)/die.sides;}};
   const decisions=saved.change.data.decisions;
   if(decisions!==undefined&&!Array.isArray(decisions))throw Error('Invalid native death continuation');
   let r=handler.begin(state,v,rng),k=0;
   while(r.status==='pending'){
    const d=decisions?.[k++];
    if(!isRecord(d)||typeof d.windowId!=='string'||d.windowId!==r.windowId||d.choiceId!==null&&typeof d.choiceId!=='string')throw Error('Death damage replay mismatch');
    r=handler.resume!(state,v,r.continuation,{id:'replay:'+r.windowId,transactionId:v.action.context.instance!.rootId,windowId:d.windowId,choiceId:d.choiceId},rng);
   }
   if(k!==(decisions?.length??0)||i!==dice.length||!equalJson(json(damageChange(v,r)),json(saved.change)))throw Error('Death damage replay mismatch');
   return offer(state,v,r,saved.declined,decision);
  }
 }},mutate(state,change:StateChange){
  const {deathPlacementOwnerId,...data}=change.data;
  if(deathPlacementOwnerId===undefined)return base.mutate(state,change);
  if(typeof deathPlacementOwnerId!=='string'||Number(data.hpLost)<=0||typeof data.transactionId!=='string'||typeof data.effectId!=='string')throw Error('Invalid death response receipt');
  const after=base.mutate(state,{...change,data});
  const occurrenceId=effectOccurrenceKey(data.transactionId,data.effectId,change.entityId,typeof data.targetOccurrence==='number'?data.targetOccurrence:undefined);
  return settleDeathPlacement(state,after,deathPlacementOwnerId,change.entityId,occurrenceId+':death:'+deathPlacementOwnerId,g);
 }};
}
