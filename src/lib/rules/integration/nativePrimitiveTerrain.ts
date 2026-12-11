import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {footprintCells} from '../combat/gridGeometry';
import {bindTemporaryTerrain,grantCombatTerrain,type TemporaryTerrainPolicy} from './temporaryBattlefieldTerrain';

export const NATIVE_TERRAIN_CHANGE='primitive.native-terrain';
export interface NativeTerrainReview {ordinaryTargetTerrain:true}
type Geometry={encounter:CombatEncounterData;tileMap:Map<string,GridTile>;turnOwnerId:string};
type Eligible=(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean;
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid terrain evidence');return v;};
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
/** First live slice: fixed target-space end-turn damage without a save.
 * Do not admit entry triggers, difficult terrain, or area placement until
 * their native movement and selection authorities are connected. */
function policy(d:unknown):TemporaryTerrainPolicy|undefined{
 if(!exact(d,['anchor','difficult','duration','damage'])||d.anchor!=='target-space'||d.difficult!==false||
  !exact(d.damage,['formula','type','trigger'])||d.damage.trigger!=='end-turn'||typeof d.damage.formula!=='string'||typeof d.damage.type!=='string'||
  !(exact(d.duration,['boundary','owner','turn'])&&['start','end'].includes(String(d.duration.boundary))&&['origin','recipient'].includes(String(d.duration.owner))&&d.duration.turn==='next'||
    exact(d.duration,['value','unit'])&&d.duration.unit==='round'&&typeof d.duration.value==='number'&&Number.isSafeInteger(d.duration.value)&&d.duration.value>=1&&d.duration.value<=600))return;
 return d as unknown as TemporaryTerrainPolicy;
}
export function nativePrimitiveTerrain(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,g:Geometry):{contract:PrimitiveNativeContract<Combatant[],NativeTerrainReview>;mutate:MutationPort<Combatant[]>}{
 function grant(state:readonly Combatant[],action:ActionDefinition,effect:EffectDefinition,originId:string,recipientId:string,applicationId:string){
  const reviewed=policy(effect.data),target=state.find(a=>a.id===recipientId);
  if(!reviewed||!target||!eligible(state,originId,recipientId,action.source)||!state.some(a=>a.id===originId&&!a.defeated))throw Error('Unbound terrain placement');
  return bindTemporaryTerrain(reviewed,{id:applicationId,sourceId:action.source.id},g.encounter,g.tileMap,footprintCells(target),
   {originId,recipientId,clock:{kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,phase:'during-turn',turnCapOnly:true}});
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Unbound terrain invocation');
  const value=grant(state,action,v.effect,context.actorId,v.targetId,v.occurrenceId);
  grantCombatTerrain(state,g.encounter,value);
  return {instance,value,targetId:v.targetId,originId:context.actorId};
 }
 return {contract:{fanout:'independent',handler:{type:NATIVE_TERRAIN_CHANGE,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-terrain-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,value,targetId,originId}=invoke(state,v);
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':terrain',type:NATIVE_TERRAIN_CHANGE,entityId:targetId,source:v.action.definition.source,
    data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,grant:json(value)}}]};
  }
 },bind(op,_review,authority){
  return authority.ordinaryTargetTerrain&&op.scope==='target'&&policy(op.data)?{ok:true,data:op.data}:{ok:false,reason:'Only reviewed fixed target-space end-turn terrain supported'};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==NATIVE_TERRAIN_CHANGE||!exact(d,['actionId','effectId','transactionId','originId','grant'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString))throw Error('Invalid terrain receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===NATIVE_TERRAIN_CHANGE);
  const id=JSON.stringify([d.transactionId,d.effectId,change.entityId]);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==id+':terrain')throw Error('Unbound terrain receipt');
  const value=grant(state,action,effect,String(d.originId),change.entityId,id);
  if(!equalJson(json(value),json(d.grant)))throw Error('Terrain placement evidence mismatch');
  return grantCombatTerrain(state,g.encounter,value);
 }};
}
