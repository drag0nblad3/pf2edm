import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActivatedStrikeDamage} from '../effects/compiledTalismans';
import type {NumericModifier} from '../resolution/modifiers';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {runicWeaponEligible} from '../../playerRules';
import {weaponReady} from '../../playerEquipmentRules';

const keys=['recipient','potency','striking','durationRounds','expires','weaponId'];
const exact=(v:unknown,k:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid rune evidence');return v;};
/** The fundamental-rune tiers the shared Strike projection reads from a
 * 'Runic Weapon' marker (effectiveRunicWeapon: +1 striking, +2 greater
 * striking, +3 major striking, keyed by the equivalent spell rank). A tier
 * pair outside this table needs its own projection first. */
const tiers:Readonly<Record<string,number>>={'1:1':1,'2:2':6,'3:3':9};
/** Extra damage and an attack bonus a spell lends one weapon. */
export interface WeaponInfusion {readonly name:string;readonly formula:string;readonly damageType:string;readonly attackBonus?:number;/** Its Strikes are sanctified. */readonly sanctified?:true;/** Over once one Strike is made with it. */readonly nextStrike?:true}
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
/** The infusions on this weapon now. */
export const weaponInfusions=(actor:Pick<Combatant,'conditions'>,weaponId:string):WeaponInfusion[]=>actor.conditions.flatMap(c=>c.name==='Infused Weapon'&&c.weaponId===weaponId&&c.weaponInfusion?[c.weaponInfusion]:[]);
export const weaponInfusionAttack=(actor:Pick<Combatant,'conditions'>,weaponId:string):NumericModifier[]=>weaponInfusions(actor,weaponId).flatMap(i=>i.attackBonus?[{source:i.name,type:'status' as const,value:i.attackBonus}]:[]);
export const weaponInfusionDamage=(actor:Pick<Combatant,'conditions'>,weaponId:string):ActivatedStrikeDamage[]=>weaponInfusions(actor,weaponId).map(i=>({category:'ordinary',formula:i.formula,damageType:i.damageType}));
/** The trait a sanctified infusion gives the Strikes of a holy or unholy wielder. */
export function infusedSanctification(actor:Pick<Combatant,'conditions'>&{readonly traits?:readonly string[]},weaponId:string):'holy'|'unholy'|undefined{
 if(!actor.conditions.some(c=>c.name==='Infused Weapon')||!weaponInfusions(actor,weaponId).some(i=>i.sanctified))return;
 const holy=actor.traits?.some(t=>t.toLowerCase()==='holy'),unholy=actor.traits?.some(t=>t.toLowerCase()==='unholy');
 return holy===unholy?undefined:holy?'holy':'unholy';
}
/** A Strike with the weapon uses up what lasts for one Strike. */
export const spendWeaponInfusions=<T extends ConditionInstance>(conditions:readonly T[],weaponId:string):T[]=>conditions.filter(c=>!(c.name==='Infused Weapon'&&c.weaponId===weaponId&&c.weaponInfusion?.nextStrike));
interface WeaponGrant {readonly weaponId:string;readonly durationRounds:number;readonly mark:Pick<ConditionInstance,'name'|'value'|'weaponInfusion'>}
type WeaponGrantKind='rune-upgrade'|'infusion';
const kinds:Readonly<Record<WeaponGrantKind,{readonly type:string;readonly input:(d:unknown)=>WeaponGrant|undefined}>>={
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
  const weapon=target.weapons.find(w=>w.id===i.weaponId);
  if(!weapon||!runicWeaponEligible(weapon)||!weaponReady(target,weapon))throw Error('The chosen weapon is not wielded by the recipient');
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
