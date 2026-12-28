import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,Json,RuleEvent,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {splashRecipients} from '../combat/splashTargets';
import {submergedWaterFootprint} from '../combat/waterMovement';
import {reconcileReachBoundConditions} from '../combat/conditionState';
import {weaponParrySplashImmune} from '../traits/weaponParry';
import {applyCombatDamage} from './combatDamage';

const type='primitive.native-splash';
export const NATIVE_SPLASH_CHANGE=type;
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid splash evidence');return v;};
export interface NativeSplashReview {readonly ordinarySplash:true}
type Splash={degree:'failure'|'success'|'criticalSuccess';amount:number;type:string;spares?:'origin'};
const policy=(v:unknown):Splash|undefined=>isRecord(v)&&exact(v,['degree','amount','type',...(Object.hasOwn(v,'spares')?['spares']:[])])&&['failure','success','criticalSuccess'].includes(String(v.degree))&&Number.isSafeInteger(v.amount)&&Number(v.amount)>0&&typeof v.type==='string'&&(v.spares===undefined||v.spares==='origin')?v as unknown as Splash:undefined;
/** Splash damage of a spell attack. The target of a hit takes its share with the
 * hit itself; a miss, though not a critical miss, still splashes everyone. */
export function nativePrimitiveSplash(lookup:(id:string)=>ActionDefinition|undefined,g:StrikeGeometry):{contract:PrimitiveNativeContract<Combatant[],NativeSplashReview>;mutate:MutationPort<Combatant[]>}{
 function recipients(state:readonly Combatant[],data:Splash,originId:string,targetId:string){
  const target=state.find(a=>a.id===targetId);
  if(!target||!state.some(a=>a.id===originId))throw Error('Invalid splash target');
  // The hit can have defeated its own target.
  return splashRecipients(state,{...target,defeated:false},data.degree,false,g.tileMap).map(a=>a.id)
   .filter(id=>(id!==targetId||data.degree==='failure'&&!target.defeated)&&(id!==originId||data.spares!=='origin')&&!weaponParrySplashImmune(state.find(a=>a.id===id)!));
 }
 function apply(state:readonly Combatant[],action:ActionDefinition,data:Splash,originId:string,id:string,roll:DieRoller){
  const traits=[...(action.traits.action??[]),...(action.traits.spell??[])].map(t=>t.id),victim=state.find(a=>a.id===id)!;
  return applyCombatDamage([...state],{targetId:id,rawDamage:data.amount,damageType:data.type,isCrit:false,extra:{nowSeconds:g.nowSeconds,aquaticResistance:submergedWaterFootprint(victim,g.tileMap),packets:[{amount:data.amount,type:data.type}],attackerId:originId,criticalAttack:false,magical:true,spell:true,damageSource:{magical:true,ghostTouch:false,splashDamage:true,directEffectTraits:[...new Set([...traits,'splash'])]}}},g.turnOwnerId,roll,g.regeneration);
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id),data=policy(v.effect.data);
  if(!data||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Invalid splash invocation');
  return {action,instance,data,originId:context.actorId,targetId:v.targetId};
 }
 return {contract:{maxPlanOccurrences:3,handler:{type,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-splash-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,random){
   const {action,instance,data,originId,targetId}=invoke(state,v),roll=dieRollerFromRandom(random),changes:StateChange[]=[],events:RuleEvent[]=[];
   let working=[...state];
   for(const id of recipients(state,data,originId,targetId)){
    if(working.find(a=>a.id===id)?.defeated)continue;
    const dice:number[]=[],result=apply(working,action,data,originId,id,sides=>{const n=checkedDie(roll,sides);dice.push(n);return n;});
    working=reconcileReachBoundConditions(result.state);
    const change:StateChange={id:v.occurrenceId+':splash:'+id,type,entityId:id,source:action.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,targetId,dice}};
    changes.push(change);
    events.push({id:change.id+':event',type:'damage.after',transactionId:instance.rootId,actorId:originId,actionId:instance.actionId,instance,targetIds:[id],data:{amount:result.damage,hpLost:result.hpDamage,splash:true,damageType:data.type}});
   }
   return {status:'continue',changes,events,trace:[]};
  }
 },bind(op,_review,authority){
  return authority?.ordinarySplash&&op.scope==='target'&&op.when&&policy(op.data)?{ok:true,data:op.data}:{ok:false,reason:'Splash requires one reviewed attack degree'};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','targetId','dice'])||![d.actionId,d.effectId,d.transactionId,d.originId,d.targetId].every(isNonemptyString)||!Array.isArray(d.dice))throw Error('Invalid splash receipt');
  const action=lookup(String(d.actionId)),effect:EffectDefinition|undefined=action?.effects.find(e=>e.id===d.effectId&&e.type===type),data=effect&&policy(effect.data);
  const victim=state.find(a=>a.id===change.entityId);
  if(!action||!data||!victim||victim.defeated||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,d.targetId])+':splash:'+victim.id)throw Error('Unbound splash receipt');
  // Splash recipients stand where they stood; only their Hit Points change between receipts.
  if(!recipients(state,data,String(d.originId),String(d.targetId)).includes(victim.id))throw Error('Invalid splash recipient');
  const tape=[...d.dice as number[]];
  const result=apply(state,action,data,String(d.originId),victim.id,sides=>checkedDie(()=>tape.shift()??0,sides));
  if(tape.length)throw Error('Unused splash dice');
  return reconcileReachBoundConditions(result.state);
 }};
}
