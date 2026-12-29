import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {metalAuraWeapon} from './kineticistAuraJunctions';
import {runicWeaponEligible,weaponPotency} from '../../playerRules';
import {weaponHeld,weaponReady} from '../../playerEquipmentRules';

import {projectHandwraps,isUnarmedWeapon} from './handwrapsRunes';
import {lookupWeaponPropertyRune,weaponPropertyRuneEntry,weaponAcceptsPropertyRune,normalizeWeaponPropertyRuneKey,handwrapsAcceptsPropertyRune} from './propertyRuneCatalog';
const keys=['recipient','potency','striking','durationRounds','expires','weaponId'];
const exact=(v:unknown,k:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid rune evidence');return v;};
/** The fundamental-rune tiers the shared Strike projection reads from a
 * 'Runic Weapon' marker (effectiveRunicWeapon: +1 striking, +2 greater
 * striking, +3 major striking, keyed by the equivalent spell rank). A tier
 * pair outside this table needs its own projection first. */
const tiers:Readonly<Record<string,number>>={'1:1':1,'2:2':6,'3:3':9};
export interface NativeWeaponRuneUpgradeReview {readonly ordinaryWeaponRuneUpgrade:true;readonly chosenWeaponId?:string}
type Eligible=(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean;
function runeInput(d:unknown):WeaponGrant|undefined{
 if(!exact(d,keys)||d.recipient!=='recipient'||!isNonemptyString(d.weaponId)||d.expires!=='origin-turn-start'||!Number.isSafeInteger(d.durationRounds)||Number(d.durationRounds)<=0)return;
 const tier=tiers[String(d.potency)+':'+String(d.striking)];
 return tier===undefined?undefined:{weaponId:d.weaponId,durationRounds:Number(d.durationRounds),mark:{name:'Runic Weapon',value:tier}};
}
const infusionKeys=['recipient','name','formula','damageType','durationRounds','expires','weaponId'];
function infusionInput(d:unknown):WeaponGrant|undefined{
 if(!isRecord(d))return;
 const {attackBonus,sanctified,nextStrike,...rest}=d;
 if(!exact(rest,infusionKeys)||rest.recipient!=='recipient'||!isNonemptyString(rest.weaponId)||!isNonemptyString(rest.name)||rest.expires!=='origin-turn-start'||!Number.isSafeInteger(rest.durationRounds)||Number(rest.durationRounds)<=0||
  !/^[1-9]d(4|6|8|10|12)$/.test(String(rest.formula))||!isNonemptyString(rest.damageType)||attackBonus!==undefined&&attackBonus!==1||sanctified!==undefined&&sanctified!==true||nextStrike!==undefined&&nextStrike!==true)return;
 return {weaponId:rest.weaponId,durationRounds:Number(rest.durationRounds),mark:{name:'Infused Weapon',weaponInfusion:{name:rest.name,formula:String(rest.formula),damageType:rest.damageType,...(attackBonus?{attackBonus:1}:{}),...(sanctified?{sanctified}:{}),...(nextStrike?{nextStrike}:{})}}};
}
const propertyKeys=['recipient','allowedRunes','durationRounds','expires','weaponId'];
type RuneChoice={weaponId:string;rune:string;suppress?:string;unarmed?:true};
const UNARMED='@unarmed';
function decodeRuneChoice(key:string):RuneChoice|undefined{
 try{
  const [weaponId,rune,suppress]=JSON.parse(key);
  if(!isNonemptyString(weaponId)||!isNonemptyString(rune)||suppress!==null&&!isNonemptyString(suppress)||key!==JSON.stringify([weaponId,rune,suppress]))return;
  return {weaponId,rune,...(suppress?{suppress}:{}),...(weaponId===UNARMED?{unarmed:true as const}:{})};
 }catch{return;}
}
export function propertyRuneGrantChoices(actor:Combatant,allowedRunes:readonly string[]){
 const projected=projectHandwraps(actor),unarmed=projected.weapons.filter(isUnarmedWeapon);
 const candidates=[...projected.weapons.filter(w=>!isUnarmedWeapon(w)&&weaponReady(actor,w)),...(unarmed.length?[{...unarmed[0],id:UNARMED,name:'Unarmed attacks'}]:[])];
 return candidates.flatMap(w=>allowedRunes.flatMap(rune=>{
  const spec=lookupWeaponPropertyRune(rune);
  if(!spec||(w.id===UNARMED?!handwrapsAcceptsPropertyRune(spec):!weaponAcceptsPropertyRune(w,spec)))return [];
  const existing=w.propertyRunes.map(r=>normalizeWeaponPropertyRuneKey(r.name)).filter((k):k is string=>!!k);
  if(existing.length!==w.propertyRunes.length)return [];
  const same=existing.find(k=>k===spec.key);
  const family=spec.family?existing.find(k=>lookupWeaponPropertyRune(k)?.family===spec.family):undefined;
  // Zero-potency weapons with no prior rune have nothing to suppress.
  const suppressions=same?[null]:family?[family]:existing.length&&existing.length>=Math.max(0,w.potency??0)?existing:[null];
  return suppressions.map(suppress=>({key:JSON.stringify([w.id,rune,suppress]),sourceLabel:w.name+' — '+spec.name+(suppress?' (suppress '+(lookupWeaponPropertyRune(suppress)?.name??suppress)+')':'')}));
 }));
}
function propertyRuneInput(d:unknown):WeaponGrant|undefined{
 if(!isRecord(d))return;
 const matches=(keys:string[])=>Object.keys(d).length===keys.length&&keys.every(k=>Object.hasOwn(d,k));
 const fixed=matches([...propertyKeys,'potencyFloor','metalTargetFormula']);
 if(!fixed&&!matches(propertyKeys)||d.recipient!=='recipient'||!isNonemptyString(d.weaponId)||!Array.isArray(d.allowedRunes)||!d.allowedRunes.every(isNonemptyString)||d.expires!=='origin-turn-start'||!Number.isSafeInteger(d.durationRounds)||Number(d.durationRounds)<=0)return;
 if(fixed){const rune=d.allowedRunes[0];if(d.allowedRunes.length!==1||!lookupWeaponPropertyRune(rune)||typeof d.potencyFloor!=='number'||![1,2,3].includes(d.potencyFloor)||typeof d.metalTargetFormula!=='string'||!/^1d(?:6|8|10|12)$/.test(d.metalTargetFormula))return;return {weaponId:d.weaponId,durationRounds:Number(d.durationRounds),mark:{name:'Item Effect',propertyRuneGrant:{rune,potencyFloor:d.potencyFloor,metalTargetFormula:d.metalTargetFormula}}};}
 const selected=decodeRuneChoice(d.weaponId);
 if(!selected||!d.allowedRunes.includes(selected.rune)||!lookupWeaponPropertyRune(selected.rune))return;
 return {weaponId:selected.weaponId,durationRounds:Number(d.durationRounds),mark:{name:'Item Effect',propertyRuneGrant:{rune:selected.rune,...(selected.suppress?{suppress:selected.suppress}:{}),...(selected.unarmed?{unarmed:true as const}:{})}},propertyChoice:d.weaponId,allowedRunes:d.allowedRunes};
}
/** A timed projection never alters etched runes or the underlying inventory. */
export function projectTemporaryPropertyRunes(actor:Combatant):Combatant{
 const markers=actor.conditions.filter(c=>c.name==='Item Effect'&&c.propertyRuneGrant&&(c.sourceId===actor.id||c.propertyRuneGrant.potencyFloor!==undefined)&&c.applicationId&&c.durationRounds!==undefined&&c.durationRounds>0);
 if(!markers.length)return actor;
 const weapons=actor.weapons.map(w=>markers.reduce((current,marker)=>{
  const g=marker.propertyRuneGrant!,spec=lookupWeaponPropertyRune(g.rune);
  if(!spec||(g.unarmed?!isUnarmedWeapon(w):marker.weaponId!==w.id||!weaponHeld(actor,w)))return current;
  if(g.unarmed?!handwrapsAcceptsPropertyRune(spec):!weaponAcceptsPropertyRune(w,spec))return current;
  if(g.potencyFloor!==undefined){
   if(!metalAuraWeapon(w))return current;const potency=Math.max(weaponPotency(current),g.potencyFloor),existing=current.propertyRunes.find(r=>normalizeWeaponPropertyRuneKey(r.name)===spec.key);
   if(!existing&&current.propertyRunes.length>=potency)return current;
   const enhanced={...(existing??weaponPropertyRuneEntry(spec)),metalTargetFormula:g.metalTargetFormula};
   return {...current,potency,attackBonus:current.attackBonus+potency-weaponPotency(current),propertyRunes:existing?current.propertyRunes.map(r=>r===existing?enhanced:r):[...current.propertyRunes,enhanced]};
  }
  const retained=current.propertyRunes.filter(r=>normalizeWeaponPropertyRuneKey(r.name)!==g.suppress);
  return retained.some(r=>normalizeWeaponPropertyRuneKey(r.name)===spec.key)?current:{...current,propertyRunes:[...retained,weaponPropertyRuneEntry(spec)]};
 },w));
 return {...actor,weapons};
}
/** Losing the chosen held weapon ends the effect, not merely hides it. */
export function reconcileTemporaryPropertyRunes(actor:Combatant):Combatant{
 const conditions=actor.conditions.filter(c=>(!c.propertyRuneGrant&&!c.weaponEndTurnDamage)||c.propertyRuneGrant?.unarmed||actor.weapons.some(w=>w.id===c.weaponId&&weaponHeld(actor,w)));
 return conditions.length===actor.conditions.length?actor:{...actor,conditions};
}
function endTurnInput(d:unknown):WeaponGrant|undefined{
 if(!exact(d,['recipient','weaponId','perHit','maximumHits','damageType','durationRounds','expires'])||d.recipient!=='recipient'||!isNonemptyString(d.weaponId)||typeof d.perHit!=='number'||!Number.isSafeInteger(d.perHit)||d.perHit<1||d.perHit>5||d.maximumHits!==4||d.damageType!=='sonic'||d.durationRounds!==10||d.expires!=='origin-turn-start')return;
 return {weaponId:d.weaponId,durationRounds:d.durationRounds,mark:{name:'Item Effect'},endTurn:{perHit:d.perHit,maximumHits:d.maximumHits,damageType:d.damageType}};
}
interface WeaponGrant {readonly weaponId:string;readonly durationRounds:number;readonly mark:Pick<ConditionInstance,'name'|'value'|'weaponInfusion'|'propertyRuneGrant'>;readonly propertyChoice?:string;readonly allowedRunes?:string[];readonly endTurn?:{perHit:number;maximumHits:number;damageType:'sonic'}}
type WeaponGrantKind='rune-upgrade'|'infusion'|'property'|'end-turn-damage';
const kinds:Readonly<Record<WeaponGrantKind,{readonly type:string;readonly input:(d:unknown)=>WeaponGrant|undefined}>>={
 'end-turn-damage':{type:'primitive.native-weapon-end-turn-damage',input:endTurnInput},
 'property':{type:'primitive.native-property-rune',input:propertyRuneInput},
 'rune-upgrade':{type:'primitive.native-weapon-rune-upgrade',input:runeInput},infusion:{type:'primitive.native-weapon-infusion',input:infusionInput}};
/** Temporary fundamental runes, or a spell's infusion, on one weapon wielded by the willing recipient.
 * Runes upgrade (never lower) its potency and striking for the duration; a new
 * application on the same weapon replaces the old one. */
export function nativePrimitiveWeaponRuneUpgrade(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,kind:WeaponGrantKind='rune-upgrade'):{contract:PrimitiveNativeContract<Combatant[],NativeWeaponRuneUpgradeReview>;mutate:MutationPort<Combatant[]>}{
 const {type,input}=kinds[kind];
 function settle(state:readonly Combatant[],action:ActionDefinition,data:unknown,originId:string,targetId:string){
  const i=input(data),origin=state.find(a=>a.id===originId),target=state.find(a=>a.id===targetId);
  if(!i||!origin||!target||new Set(state.map(a=>a.id)).size!==state.length||!eligible(state,originId,targetId,action.source))throw Error('Invalid rune recipient');
  if(origin.defeated||target.defeated||target.side!==origin.side)throw Error('Requires a willing living wielder');
  if(i.propertyChoice){
   if(originId!==targetId||!i.allowedRunes||!propertyRuneGrantChoices(origin,i.allowedRunes).some(c=>c.key===i.propertyChoice))throw Error('Invalid temporary property rune choice');
   return state.map(a=>a.id!==targetId?a:{...a,conditions:[...a.conditions.filter(c=>!(c.propertyRuneGrant&&c.applicationId===action.source.id)),{...i.mark,...(i.mark.propertyRuneGrant?.unarmed?{}:{weaponId:i.weaponId}),sourceId:originId,applicationId:action.source.id,durationRounds:i.durationRounds,expiresOnId:originId,expiresAt:'start' as const}]});
  }
  const weapon=target.weapons.find(w=>w.id===i.weaponId);
  if(!weapon||!runicWeaponEligible(weapon)||!weaponReady(target,weapon))throw Error('The chosen weapon is not wielded by the recipient');
  if(i.endTurn){const discharge=i.endTurn;return state.map(a=>a.id!==targetId?a:{...a,conditions:[...a.conditions.filter(c=>!(c.weaponEndTurnDamage?.sourceId===action.source.id&&c.weaponId===weapon.id)),{...i.mark,weaponId:weapon.id,sourceId:originId,applicationId:action.source.id,durationRounds:i.durationRounds,expiresOnId:originId,expiresAt:'start' as const,weaponEndTurnDamage:{...discharge,sourceId:action.source.id,label:action.source.name,excludedAttempts:(target.weaponAttemptsThisTurn??[]).map(h=>h.id)}}]});}
  const fixed=i.mark.propertyRuneGrant;
  if(fixed?.potencyFloor!==undefined){const projected=projectTemporaryPropertyRunes(target).weapons.find(w=>w.id===weapon.id)??weapon;
   if(!metalAuraWeapon(weapon)||!weaponAcceptsPropertyRune(weapon,lookupWeaponPropertyRune(fixed.rune)!)||!projected.propertyRunes.some(r=>normalizeWeaponPropertyRuneKey(r.name)===fixed.rune)&&projected.propertyRunes.length>=Math.max(weaponPotency(projected),fixed.potencyFloor))throw Error('Requires an explicitly metal weapon with capacity for the temporary rune');
   return state.map(a=>a.id!==targetId?a:{...a,conditions:[...a.conditions.filter(c=>!(c.propertyRuneGrant&&c.applicationId===action.source.id&&c.weaponId===weapon.id)),{...i.mark,weaponId:i.weaponId,sourceId:originId,applicationId:action.source.id,durationRounds:i.durationRounds,expiresOnId:originId,expiresAt:'start' as const}]});
  }
  const conditions=[...target.conditions.filter(k=>!(k.name===i.mark.name&&k.weaponId===i.weaponId&&k.weaponInfusion?.name===i.mark.weaponInfusion?.name)),{...i.mark,weaponId:i.weaponId,durationRounds:i.durationRounds,expiresOnId:originId,expiresAt:'start' as const}];
  return state.map(a=>a.id===targetId?{...a,conditions}:a);
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Invalid rune invocation');
  settle(state,action,v.effect.data,context.actorId,v.targetId);
  return {instance,originId:context.actorId,targetId:v.targetId};
 }
 return {contract:{maxPlanOccurrences:1,handler:{type,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-rune-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,originId,targetId}=invoke(state,v);
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':'+kind,type,entityId:targetId,source:v.action.definition.source,
    data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,targetId}}]};
  }
 },bind(op,_review,authority){
  const data=isRecord(op.data)?{...op.data,weaponId:authority?.chosenWeaponId}:op.data;
  if(!authority?.ordinaryWeaponRuneUpgrade||op.scope!=='target'||!input(data))return {ok:false,reason:'Rune upgrade requires a chosen wielded weapon'};
  return {ok:true,data:data as Readonly<Record<string,Json>>};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','targetId'])||![d.actionId,d.effectId,d.transactionId,d.originId,d.targetId].every(isNonemptyString)||change.entityId!==d.targetId)throw Error('Invalid rune receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,d.targetId])+':'+kind)throw Error('Unbound rune receipt');
  return settle(state,action,effect.data,String(d.originId),String(d.targetId));
 }};
}
