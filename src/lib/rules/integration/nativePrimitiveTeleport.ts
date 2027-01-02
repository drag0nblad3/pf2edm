import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {canPlaceFootprint,footprintCells,getTileElevationFt,getPf2eDistanceFt3D,withinCreatureReach} from '../combat/gridGeometry';
import {checkLineAndCover,computeSquareLightLevel} from '../combat/visibility';
import {applyNonTraversalPlacement} from '../combat/legacyBoardMovement';
import {containedById} from '../effects/internalContainment';
import {clingingFollowers} from './clingingAttachment';
import {combatLightsForState} from './wispAbilities';
import type {StrikeGeometry} from './atomicStrike';

export const TELEPORT_CHANGE='primitive.native-teleport';
export type TeleportPoint={x:number;y:number};
export function teleportChoicePoint(value:unknown):TeleportPoint|undefined{
 if(typeof value!=='string'||!/^\d+,\d+$/.test(value))return;
 const [x,y]=value.split(',').map(Number);if(Number.isSafeInteger(x)&&Number.isSafeInteger(y)&&value===x+','+y)return {x,y};
}
const exact=(v:unknown,k:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid teleport evidence');return v;};
/** "If this would bring another creature with you ... the spell is lost": a rider, whoever clings to it, a familiar merged with it, or one inside it. */
export const bringsAnother=(actor:Combatant,state:readonly Combatant[])=>!!actor.mountedRiderId||clingingFollowers(actor,state).length>0||state.some(c=>c.masterCombatantId===actor.id&&!!c.mergedFamiliar||c.id!==actor.id&&containedById(c)===actor.id);
/** Same bounded tactical placement as other teleportation: no travel through
 * intervening squares, no blind landing. Being Grabbed doesn't hold back a teleport. */
function legalPoint(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry,rangeFt:number,p:TeleportPoint){
 if(actor.defeated||actor.currentHp<=0||actor.burrowDepthFt||containedById(actor)||actor.mountedOnId||actor.conditions.some(c=>['Blinded','Petrified','Restrained','Hidden','Undetected'].includes(c.name)))return;
 const {encounter,tileMap}=g,zFt=getTileElevationFt(p.x,p.y,tileMap);
 if(!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y)||p.x<0||p.y<0||p.x>=encounter.gridWidth||p.y>=encounter.gridHeight||p.x===actor.x&&p.y===actor.y||actor.zFt!==getTileElevationFt(actor.x,actor.y,tileMap)||getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,p.x,p.y,zFt)>rangeFt)return;
 const at={...actor,...p,zFt};
 if(!canPlaceFootprint(at,encounter,tileMap,state.filter(c=>c.id!==actor.id))||footprintCells(at).some(c=>getTileElevationFt(c.x,c.y,tileMap)!==zFt||tileMap.get(c.x+','+c.y)?.objectKind))return;
 if(checkLineAndCover(actor.x,actor.y,p.x,p.y,tileMap,true).blocked)return;
 if(computeSquareLightLevel(p.x,p.y,encounter,tileMap,combatLightsForState(g.lightSources,state),[...g.darknessZones])==='dark'&&actor.vision!=='darkvision')return;
 return {...p,zFt};
}
export function visibleTeleportSquares(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry,rangeFt:number):TeleportPoint[]{
 const radius=Math.floor(rangeFt/5),out:TeleportPoint[]=[];
 for(let y=Math.max(0,actor.y-radius);y<=Math.min(g.encounter.gridHeight-1,actor.y+radius);y++)for(let x=Math.max(0,actor.x-radius);x<=Math.min(g.encounter.gridWidth-1,actor.x+radius);x++)if(legalPoint(actor,state,g,rangeFt,{x,y}))out.push({x,y});
 return out;
}
const policy=(d:unknown)=>exact(d,['recipient','rangeFt','visibility','destination'])&&d.recipient==='recipient'&&d.visibility==='visible'&&typeof d.rangeFt==='number'&&Number.isSafeInteger(d.rangeFt)&&d.rangeFt>0&&d.rangeFt<=500&&teleportChoicePoint(d.destination)?{rangeFt:d.rangeFt,point:teleportChoicePoint(d.destination)!}:undefined;
export interface NativeTeleportReview {readonly ordinaryTeleport:true;readonly teleportDestination?:string}
type Eligible=(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean;
export function nativePrimitiveTeleport(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,g:StrikeGeometry):{contract:PrimitiveNativeContract<Combatant[],NativeTeleportReview>;mutate:MutationPort<Combatant[]>}{
 function settle(state:readonly Combatant[],action:ActionDefinition,data:unknown,originId:string,targetId:string){
  const actor=state.find(a=>a.id===originId),p=policy(data);
  if(!actor||originId!==targetId||!p||!eligible(state,originId,targetId,action.source))throw Error('Invalid teleport recipient');
  const point=legalPoint(actor,state,g,p.rangeFt,p.point);if(!point)throw Error('Illegal or unseen teleport destination');
  if(bringsAnother(actor,state))return [...state];
  // Whoever holds it lets go once it is out of reach.
  const reached=(id:string|undefined)=>{const holder=state.find(a=>a.id===id);return !!holder&&withinCreatureReach(holder,{...actor,...point},5);};
  return applyNonTraversalPlacement(state.map(a=>a.id!==actor.id?a:{...a,conditions:a.conditions.filter(k=>k.name!=='Grabbed'||k.holdingReachFt!==undefined||reached(k.sourceId))}),actor.id,point);
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,c=v.action.context,instance=c.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||v.targetId!==c.actorId||!c.targetIds.includes(v.targetId))throw Error('Invalid teleport invocation');
  settle(state,action,v.effect.data,c.actorId,v.targetId);return {instance,originId:c.actorId};
 }
 return {contract:{maxPlanOccurrences:1,handler:{type:TELEPORT_CHANGE,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-teleport-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){const {instance,originId}=invoke(state,v);return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':teleport',type:TELEPORT_CHANGE,entityId:originId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId}}]};}
 },bind(op,review,authority){
  const data=isRecord(op.data)?{...op.data,destination:authority?.teleportDestination}:undefined;
  if(!authority?.ordinaryTeleport||review.action.source.kind!=='spell'||op.scope!=='target'||!policy(data)||!isJson(data))return {ok:false,reason:'Teleport requires a visible destination'};
  return {ok:true,data:data as Readonly<Record<string,Json>>};
 }},mutate(state,change){
  const d=change.data;if(change.type!==TELEPORT_CHANGE||!exact(d,['actionId','effectId','transactionId','originId'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||change.entityId!==d.originId)throw Error('Invalid teleport receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===TELEPORT_CHANGE);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,d.originId])+':teleport')throw Error('Unbound teleport receipt');
  return settle(state,action,effect.data,String(d.originId),change.entityId);
 }};
}
