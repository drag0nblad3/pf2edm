import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {footprintCells} from '../combat/gridGeometry';
import {boundSpellArea} from '../imports/compiledSpellAreas';
import {validLens} from '../combat/distortionLens';
import { contactDamage, adjacentTerrainCells, bindTemporaryTerrain, grantCombatTerrain, type TemporaryTerrainPolicy, validIgnites, validBarriers } from './temporaryBattlefieldTerrain';

export const NATIVE_TERRAIN_CHANGE='primitive.native-terrain';
export interface NativeTerrainReview {ordinaryTargetTerrain:true;ordinaryAreaTerrain?:true}
export type NativeTerrainArea=(state:readonly Combatant[])=>readonly {x:number;y:number}[]|undefined;
type Geometry={encounter:CombatEncounterData;tileMap:Map<string,GridTile>;turnOwnerId:string};
type Eligible=(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean;
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid terrain evidence');return v;};
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
/** Accept only bounded policies already consumed by the shared movement and
 * turn-boundary owners. A cast-area policy additionally requires independently
 * resolved battlefield cells and the original spell statistic if it has a save. */
const sustainedClock=(d:Record<string,unknown>)=>exact(d.duration,['sustained','value','unit'])&&d.duration.sustained===true&&d.duration.unit==='round'&&typeof d.duration.value==='number'&&Number.isSafeInteger(d.duration.value)&&d.duration.value>=1&&d.duration.value<=600&&
 d.anchor==='cast-area'&&d.difficult===false&&d.balance===undefined&&isRecord(d.damage)&&d.damage.trigger==='sustain'&&isRecord(d.damage.save);
/** The area of a spell whose entry says who meets it: that entry owns every rule of the contact. */
function contactPolicy(d:Record<string,unknown>):TemporaryTerrainPolicy|undefined{
 const c=d.contact,binding=isRecord(c)&&exact(c,['entry','rank',...(c.choice!==undefined?['choice']:[])])&&typeof c.entry==='string'&&typeof c.rank==='number'&&(c.choice===undefined||typeof c.choice==='string')?{entry:c.entry,rank:c.rank,...(c.choice!==undefined?{choice:c.choice}:{})}:undefined,area=binding&&boundSpellArea(binding);
 if(!area||!exact(d,['anchor','difficult','contact','duration',...(area.data.concealment?['concealment']:[]),...(area.data.dismissible?['dismissible']:[])])||d.anchor!=='cast-area'||d.difficult!==(area.data.difficult===true)||area.data.concealment&&d.concealment!==true||area.data.dismissible&&d.dismissible!==true||
  !equalJson(json(d.duration),{...(area.data.sustained?{sustained:true}:{}),value:area.data.rounds,unit:'round'}))return;
 return {anchor:'cast-area',difficult:d.difficult===true,...(area.data.concealment?{concealment:true as const}:{}),...(area.data.dismissible?{dismissible:true as const}:{}),contact:binding!,...(contactDamage(area)?{damage:contactDamage(area)}:{}),duration:{value:area.data.rounds,unit:'round'},...(area.data.sustained?{sustained:true as const}:{})};
}
/** A lens lasts while its caster Sustains it, unless its amp fixes it in place. */
function lensPolicy(d:Record<string,unknown>):TemporaryTerrainPolicy|undefined{
 if(!exact(d,['anchor','difficult','lens','duration'])||d.anchor!=='cast-area'||d.difficult!==false||!validLens(d.lens)||!equalJson(json(d.duration),{...(d.lens.fixed?{}:{sustained:true}),value:10,unit:'round'}))return;
 return {anchor:'cast-area',difficult:false,lens:d.lens,duration:{value:10,unit:'round'},...(d.lens.fixed?{}:{sustained:true as const})};
}
function policy(d:unknown):TemporaryTerrainPolicy|undefined{
 if(isRecord(d)&&d.lens!==undefined)return lensPolicy(d);
 if(isRecord(d)&&d.contact!==undefined)return contactPolicy(d);
 if(!isRecord(d)||!exact(d,['anchor','difficult','duration',...(d.damage!==undefined?['damage']:[]),...(d.balance!==undefined?['balance']:[]),...(d.concealment!==undefined?['concealment']:[]),...(d.dismissible!==undefined?['dismissible']:[]),...(d.ignites!==undefined?['ignites']:[]),...(d.barriers!==undefined?['barriers']:[])])||
  d.dismissible!==undefined&&(d.dismissible!==true||d.anchor!=='cast-area')||
  d.barriers!==undefined&&(!validBarriers(d.barriers)||d.anchor!=='cast-area'||d.difficult!==true||d.damage!==undefined||d.balance!==undefined||d.ignites!==undefined)||
  d.ignites!==undefined&&(!validIgnites(d.ignites)||d.anchor!=='cast-area'||d.difficult!==true||d.damage!==undefined||d.balance!==undefined)||
  d.concealment!==undefined&&(d.concealment!==true||d.anchor!=='cast-area'||d.balance!==undefined||sustainedClock(d))||
  !['target-space','target-and-adjacent','cast-area'].includes(String(d.anchor))||typeof d.difficult!=='boolean'||!d.difficult&&!d.damage&&!d.balance&&!d.concealment||
  d.balance!==undefined&&(!exact(d.balance,['statistic','alternativeSkill'])||d.balance.statistic!=='reflex'||d.balance.alternativeSkill!=='acrobatics'||d.anchor!=='cast-area')||
  !(exact(d.duration,['boundary','owner','turn'])&&['start','end'].includes(String(d.duration.boundary))&&['origin','recipient'].includes(String(d.duration.owner))&&d.duration.turn==='next'||
    exact(d.duration,['value','unit'])&&d.duration.unit==='round'&&typeof d.duration.value==='number'&&Number.isSafeInteger(d.duration.value)&&d.duration.value>=1&&d.duration.value<=600||
    sustainedClock(d)))return;
 if(d.damage!==undefined&&(!isRecord(d.damage)||!exact(d.damage,['formula','type','trigger',...(d.damage.save!==undefined?['save']:[])])||
  typeof d.damage.formula!=='string'||typeof d.damage.type!=='string'||!['start-turn','end-turn','enter-square','enter-area','enter-area-or-start-turn','sustain'].includes(String(d.damage.trigger))||
  (d.damage.trigger==='sustain')!==sustainedClock(d)||
  d.damage.save!==undefined&&(!exact(d.damage.save,['statistic','basic'])||!['fortitude','reflex','will'].includes(String(d.damage.save.statistic))||d.damage.save.basic!==true)))return;
 if(d.anchor==='target-space'&&(d.difficult||!isRecord(d.damage)||d.damage.trigger!=='end-turn'||d.damage.save!==undefined))return;
 if(d.anchor==='target-and-adjacent'&&(d.difficult||!isRecord(d.damage)||d.damage.trigger!=='enter-area-or-start-turn'||d.damage.save!==undefined||!('value' in (d.duration as object))))return;
 if(d.anchor==='cast-area'&&'owner' in (d.duration as object)&&(d.duration as {owner:unknown}).owner!=='origin')return;
 // A sustained area keeps the spell's round cap as its clock plus a Sustain window (terrainSustain.ts).
 if(sustainedClock(d)){const c=d.duration as {value:number;unit:'round'};return {...(d as unknown as TemporaryTerrainPolicy),duration:{value:c.value,unit:'round'},sustained:true};}
 return d as unknown as TemporaryTerrainPolicy;
}
export function nativePrimitiveTerrain(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,g:Geometry,areaCells?:NativeTerrainArea,castDC?:number,aim?:{x:number;y:number}):{contract:PrimitiveNativeContract<Combatant[],NativeTerrainReview>;mutate:MutationPort<Combatant[]>}{
 function grant(state:readonly Combatant[],action:ActionDefinition,effect:EffectDefinition,originId:string,recipientId:string,applicationId:string){
  const reviewed=policy(effect.data),target=state.find(a=>a.id===recipientId),area=reviewed?.anchor==='cast-area';
  if(!reviewed||!target||!state.some(a=>a.id===originId&&!a.defeated)|| (area?effect.scope!=='action'||recipientId!==originId:effect.scope!=='target'||!eligible(state,originId,recipientId,action.source)))throw Error('Unbound terrain placement');
  const cells=area?areaCells?.(state):reviewed.anchor==='target-and-adjacent'?adjacentTerrainCells(target,g.encounter,g.tileMap):footprintCells(target);
  if(!cells)throw Error('Missing authoritative terrain area');
  return bindTemporaryTerrain(reviewed,{id:applicationId,sourceId:action.source.id,...(reviewed.damage?.save||reviewed.balance||reviewed.contact?{saveDC:castDC,sourceTraits:[...new Set((action.traits.spell??[]).map(t=>t.id))]}:{}),...(area&&aim?{place:aim}:{})},g.encounter,g.tileMap,cells,
   {originId,recipientId,clock:{kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,phase:'during-turn',turnCapOnly:true}});
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id);
  const area=v.effect.scope==='action',targetId=area?context.actorId:v.targetId;
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||!targetId||
   (area?v.targetId!==undefined||action.target.kind!=='area':v.effect.scope!=='target'||!context.targetIds.includes(targetId)))throw Error('Unbound terrain invocation');
  const value=grant(state,action,v.effect,context.actorId,targetId,v.occurrenceId);
  grantCombatTerrain(state,g.encounter,value);
  return {instance,value,targetId,originId:context.actorId,area};
 }
 return {contract:{fanout:'independent',handler:{type:NATIVE_TERRAIN_CHANGE,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-terrain-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,value,targetId,originId,area}=invoke(state,v);
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':terrain',type:NATIVE_TERRAIN_CHANGE,entityId:targetId,source:v.action.definition.source,
    data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,grant:json(value),...(area?{anchor:'cast-area'}:{})}}]};
  }
 },bind(op,_review,authority){
  const p=policy(op.data);
  return p&&(p.anchor!=='cast-area'?authority.ordinaryTargetTerrain&&op.scope==='target':authority.ordinaryAreaTerrain&&op.scope==='action'&&!!areaCells&&(!p.damage?.save&&!p.balance&&!p.contact||Number.isSafeInteger(castDC)&&castDC!>0))?{ok:true,data:op.data}:{ok:false,reason:'Reviewed terrain policy and authoritative placement required'};
 }},mutate(state,change){
  const d=change.data;
  const area=d.anchor==='cast-area';
  if(change.type!==NATIVE_TERRAIN_CHANGE||!exact(d,['actionId','effectId','transactionId','originId','grant',...(area?['anchor']:[])])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString))throw Error('Invalid terrain receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===NATIVE_TERRAIN_CHANGE);
  const id=JSON.stringify(area?[d.transactionId,d.effectId]:[d.transactionId,d.effectId,change.entityId]);
  if(!action||!effect||(area?effect.scope!=='action'||change.entityId!==d.originId:effect.scope!=='target')||!equalJson(json(action.source),json(change.source))||change.id!==id+':terrain')throw Error('Unbound terrain receipt');
  const value=grant(state,action,effect,String(d.originId),change.entityId,id);
  if(!equalJson(json(value),json(d.grant)))throw Error('Terrain placement evidence mismatch');
  return grantCombatTerrain(state,g.encounter,value);
 }};
}
