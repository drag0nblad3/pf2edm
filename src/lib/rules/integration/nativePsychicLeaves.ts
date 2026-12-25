import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,Json} from '../core/contracts';
import type {PrimitiveNativeContract,PrimitiveOperation} from '../core/primitiveNativeBinding';
import type {EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {equalJson,isJson,isNonemptyString,isRecord} from '../core/predicates';
import {FLANKING_ILLUSION,DISBELIEVES_FIGMENT,disbelieves} from '../combat/flankingIllusion';
import {creatureDistanceFt,footprintFits,footprintsOverlap,getTileElevationFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {magicUpon} from '../combat/magicPresence';
import {sendHeldItem} from './thoughtfulGift';
import {validateSpellPoint} from './spellTargeting';

/** What a psychic's Figment, Detect Magic and Message do that no other spell does. */
export const FLANKING_ILLUSION_LEAF='effect.flanking-illusion',MAGIC_SENSE_LEAF='effect.magic-sense',COMMUNICATE_LEAF='effect.communicate';
export const FLANKING_ILLUSION_CHANGE='primitive.native-flanking-illusion',MAGIC_SENSE_CHANGE='primitive.native-magic-sense',COMMUNICATE_CHANGE='primitive.native-communicate',SEND_ITEM_CHANGE='primitive.native-send-item';
type Native={contract:PrimitiveNativeContract<Combatant[],object>;mutate:MutationPort<Combatant[]>};
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid psychic effect');return v;};
/** Where the player puts the illusion, and whether it also tries to Create a Diversion. */
export type IllusionChoice={x:number;y:number;divert:boolean};
export function illusionChoice(v:unknown):IllusionChoice|undefined{
 return exact(v,['x','y','divert'])&&Number.isSafeInteger(v.x)&&Number.isSafeInteger(v.y)&&typeof v.divert==='boolean'?{x:Number(v.x),y:Number(v.y),divert:v.divert}:undefined;
}
export const placesIllusion=(steps:readonly unknown[]|undefined):boolean=>!!steps?.some(s=>isRecord(s)&&s.primitive===FLANKING_ILLUSION_LEAF);
const illusionSquareOk=(state:readonly Combatant[],caster:Combatant,p:{x:number;y:number},rangeFt:number,g:StrikeGeometry)=>{
 const body={...p,zFt:getTileElevationFt(p.x,p.y,g.tileMap),size:'Medium' as const};
 return footprintFits(body,g.encounter,g.tileMap)&&validateSpellPoint(caster,body,rangeFt,g.encounter,g.tileMap).ok&&!state.some(c=>!c.defeated&&footprintsOverlap(c,body));
};
/** Every unoccupied square in range, for the player to pick from. */
export function illusionSquares(state:readonly Combatant[],casterId:string,rangeFt:number,g:StrikeGeometry):{x:number;y:number}[]{
 const caster=state.find(c=>c.id===casterId),out:{x:number;y:number}[]=[];
 if(caster)for(let y=0;y<g.encounter.gridHeight;y++)for(let x=0;x<g.encounter.gridWidth;x++)if(illusionSquareOk(state,caster,{x,y},rangeFt,g))out.push({x,y});
 return out;
}
/** A creature the diversion fails against disbelieves this casting of the figment. */
export const disbeliefMark=(casterId:string,castId:string):ConditionInstance=>({name:DISBELIEVES_FIGMENT,sourceId:casterId,applicationId:castId,durationRounds:100,expiresOnId:casterId,expiresAt:'end'});
export const alreadyDisbelieves=(state:readonly Combatant[],targetId:string,castId:string):boolean=>{const t=state.find(c=>c.id===targetId);return !!t&&disbelieves(t,castId);};

function leaf(lookup:(id:string)=>ActionDefinition|undefined,type:string,scope:'action'|'target',valid:(d:unknown)=>boolean,check:(state:readonly Combatant[],v:EffectInvocation)=>void,data:(state:readonly Combatant[],v:EffectInvocation)=>Record<string,Json>|undefined,apply:(state:readonly Combatant[],casterId:string,recipientId:string,d:Record<string,unknown>,id:string)=>Combatant[]):Native{
 const receipt=(v:EffectInvocation)=>({actionId:v.action.context.instance!.actionId,effectId:v.effect.id,originId:v.action.context.actorId});
 return {contract:{maxPlanOccurrences:1,handler:{type,...(scope==='target'?{targetScoped:true as const}:{}),
  validate(state,v){try{
   const registered=lookup(v.action.definition.id);
   if(!registered||!equalJson(json(registered),json(v.action.definition))||!valid(v.effect.data)||!v.action.context.instance||(scope==='target')!==!!v.targetId)throw Error('Unbound psychic effect');
   check(state,v);return [];
  }catch(e){return [{code:'psychic-effect',ruleId:v.effect.id,message:e instanceof Error?e.message:String(e)}];}},
  begin(state,v){
   const extra=data(state,v),recipient=v.targetId??v.action.context.actorId;
   return {status:'continue',events:[],trace:[],changes:extra?[{id:v.occurrenceId+':psychic',type,entityId:recipient,source:v.action.definition.source,data:{...receipt(v),...extra}}]:[]};
  }
 },bind:(op:PrimitiveOperation,review)=>review.action.source.kind==='spell'&&op.scope===scope&&valid(op.data)?{ok:true,data:op.data}:{ok:false,reason:'Reviewed psychic effect required'}},mutate(state,change){
  const {actionId,effectId,originId,...rest}=change.data as Record<string,unknown>;
  const action=lookup(String(actionId));
  if(change.type!==type||![actionId,effectId,originId].every(isNonemptyString)||!action?.effects.some(e=>e.id===effectId&&e.type===type)||!equalJson(json(action.source),json(change.source)))throw Error('Unbound psychic effect receipt');
  return apply(state,String(originId),change.entityId,rest,change.id);
 }};
}
/** An illusion in one square flanks for a single melee attack before the caster's next turn. */
export const nativeFlankingIllusion=(lookup:(id:string)=>ActionDefinition|undefined,g:StrikeGeometry,rangeFt:number,chosen:IllusionChoice|undefined,castId:()=>string):Native=>leaf(lookup,FLANKING_ILLUSION_CHANGE,'action',d=>exact(d,[]),
 (state,v)=>{const caster=state.find(c=>c.id===v.action.context.actorId);if(!chosen||!caster||!illusionSquareOk(state,caster,chosen,rangeFt,g))throw Error('Choose an unoccupied square in range for the illusion');},
 ()=>({x:chosen!.x,y:chosen!.y,castId:castId()}),
 (state,casterId,_recipient,d,id)=>{
  if(!exact(d,['x','y','castId'])||!chosen||d.x!==chosen.x||d.y!==chosen.y||!isNonemptyString(d.castId))throw Error('Invalid illusion receipt');
  const mark:ConditionInstance={name:FLANKING_ILLUSION,sourceId:casterId,applicationId:id,durationRounds:1,expiresOnId:casterId,expiresAt:'start',flankingIllusion:{x:chosen.x,y:chosen.y,zFt:getTileElevationFt(chosen.x,chosen.y,g.tileMap),castId:d.castId}};
  return state.map(c=>c.id===casterId?{...c,conditions:[...c.conditions.filter(k=>k.flankingIllusion?.castId!==d.castId),mark]}:c);
 });
/** Every enemy and magical hazard in the pulse with magic about it; the amp also steels the caster against each one's magic. */
const senseValid=(d:unknown)=>exact(d,['radiusFt','saveBonus','rounds'])&&[d.radiusFt,d.rounds].every(n=>Number.isSafeInteger(n)&&Number(n)>0)&&[0,1,2].includes(Number(d.saveBonus));
export const nativeMagicSense=(lookup:(id:string)=>ActionDefinition|undefined,g:StrikeGeometry,instead?:(state:readonly Combatant[],casterId:string)=>Combatant|undefined):Native=>leaf(lookup,MAGIC_SENSE_CHANGE,'action',senseValid,()=>{},
 (state,v)=>{
  const caster=state.find(c=>c.id===v.action.context.actorId)!,d=v.effect.data;
  const found=state.flatMap(c=>{
   if(c.defeated||c.side===caster.side||creatureDistanceFt(caster,c)>Number(d.radiusFt)||checkCreatureLine(caster,c,g.tileMap).blocked)return [];
   const magic=magicUpon(c,g.nowSeconds);
   return magic.length?[{id:c.id,magic:magic as Json}]:[];
  });
  return {found:json(found),saveBonus:Number(d.saveBonus),rounds:Number(d.rounds)};
 },
 (state,casterId,_recipient,d,id)=>{
  if(!exact(d,['found','saveBonus','rounds'])||!Array.isArray(d.found)||!d.found.every(f=>isRecord(f)&&state.some(c=>c.id===f.id)))throw Error('Invalid magic sense receipt');
  if(!d.saveBonus)return [...state];
  const ids=d.found.map(f=>String((f as {id:unknown}).id)),value=Number(d.saveBonus);
  const marks=ids.map((vsId):ConditionInstance=>({name:'Detected Magic',sourceId:casterId,vsId,applicationId:id+':'+vsId,durationRounds:Number(d.rounds),expiresOnId:casterId,expiresAt:'start',
   note:'+'+value+' to saves against magic from '+(state.find(c=>c.id===vsId)!.name),
   checkModifiers:(['save','reflex'] as const).map(selector=>({kind:'check' as const,selector,type:'status' as const,value,only:'magical' as const}))}));
  const helped=instead?.(state,casterId)?.id??casterId;
  return state.map(c=>c.id===helped?{...c,conditions:[...c.conditions.filter(k=>!(k.name==='Detected Magic'&&ids.includes(k.vsId??''))),...marks]}:c);
 });
/** Words or thoughts reach the target: nothing on the board changes. */
export const nativeCommunicate=(lookup:(id:string)=>ActionDefinition|undefined):Native=>leaf(lookup,COMMUNICATE_CHANGE,'target',d=>exact(d,['recipient'])&&d.recipient==='recipient',()=>{},()=>({}),state=>[...state]);
/** The object the player chose leaves the caster's hand for the target's. */
export const nativeSendItem=(lookup:(id:string)=>ActionDefinition|undefined,itemId:string|undefined):Native=>leaf(lookup,SEND_ITEM_CHANGE,'target',d=>exact(d,['recipient','maxBulk'])&&d.recipient==='recipient'&&[.1,1].includes(Number(d.maxBulk)),
 (state,v)=>{sendHeldItem(state,v.action.context.actorId,v.targetId!,itemId??'',Number(v.effect.data.maxBulk));},
 (_state,v)=>({itemId:itemId!,maxBulk:Number(v.effect.data.maxBulk)}),
 (state,casterId,targetId,d)=>sendHeldItem(state,casterId,targetId,String(d.itemId),Number(d.maxBulk)));
