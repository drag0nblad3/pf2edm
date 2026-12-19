import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeDamageContributions} from './strikeContributions';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {cannotAct} from '../combat/conditionState';
import {weaponReady} from '../../playerRules';

/** Bespell Strikes (PC1 oracle/sorcerer/wizard L4, feats:tWBK7Zbt80JlPryC; free, once per
 * turn). Requirement: your most recent action was to cast a non-cantrip
 * spell. Until the end of your turn one chosen weapon or unarmed attack deals
 * an extra 1d6 force damage; if the spell dealt a different damage type, the
 * Strike deals that type instead (your choice among the spell's types).
 * Not modeled: the gained tradition trait (no rule here reads it). */
export const BESPELL_STRIKES='feat:bespell-strikes';
export const BESPELL_STRIKES_CHANGE='feat.bespell-strikes';
const source={id:'feats:tWBK7Zbt80JlPryC',kind:'feat' as const,name:'Bespell Strikes'};
const CLASSES=['oracle','sorcerer','wizard'];
const owns=(a:Combatant)=>CLASSES.some(c=>acquiredClassFeat(a,c,'bespell strikes',4));
/** Damage types the player may pick: the spell's own types, or force. */
export function bespellDamageTypes(a:Combatant):string[]{
 const types=a.mostRecentAction?.damageTypes?.filter(t=>t!=='healing'&&t!=='vitality-heal')??[];
 return types.length?[...types]:['force'];
}
export function bespellIssue(a:Combatant|undefined,weaponId:unknown,damageType:unknown,turnOwnerId:string|undefined):string|undefined{
 if(!a||!owns(a))return 'Bespell Strikes requires the feat';
 if(turnOwnerId!==a.id||cannotAct(a))return 'Bespell Strikes is used on your own turn';
 if(a.turnSourceUses?.includes(source.id))return 'Bespell Strikes was already used this turn';
 const recent=a.mostRecentAction;
 if(recent?.kind!=='spell-cast'||recent.cantrip)return 'Your most recent action must be casting a non-cantrip spell';
 const w=a.weapons.find(x=>x.id===weaponId);
 if(!w||!weaponReady(a,w))return 'Choose a weapon you are wielding or an unarmed attack';
 if(typeof damageType!=='string'||!bespellDamageTypes(a).includes(damageType))return 'Choose one of the spell\'s damage types';
}
export const bespellStrikesDefinition:ActionDefinition={id:BESPELL_STRIKES,source,automation:'automated',traits:{action:[]},costs:[],
 target:{kind:'self',min:0,max:0},effects:[{id:BESPELL_STRIKES+':siphon',type:BESPELL_STRIKES_CHANGE,data:{}}]};
export function bespellStrikesRequest(id:string,actorId:string,weaponId:string,damageType:string):ActionRequest{
 return {id,actorId,actionId:BESPELL_STRIKES,targetIds:[],choices:{weaponId,damageType}};
}
export function createBespellStrikesHandler(turnOwnerId?:string):EffectHandler<Combatant[]>{
 const issue=(state:readonly Combatant[],i:EffectInvocation)=>{
  const f=i.action.context.facts;
  return i.action.definition.id!==BESPELL_STRIKES||i.action.context.instance?.mode!=='ordinary'?'Bespell Strikes unavailable':
   bespellIssue(state.find(a=>a.id===i.action.context.actorId),f['bespell.weaponId'],f['bespell.damageType'],turnOwnerId);
 };
 return {type:BESPELL_STRIKES_CHANGE,
  validate(state,i){const m=issue(state,i);return m?[{code:'bespell-strikes-unavailable',ruleId:BESPELL_STRIKES,message:m}]:[];},
  begin(state,i){
   const m=issue(state,i);if(m)throw Error(m);
   const f=i.action.context.facts;
   return {status:'continue',changes:[{id:i.occurrenceId,type:BESPELL_STRIKES_CHANGE,entityId:i.action.context.actorId,source,data:{weaponId:String(f['bespell.weaponId']),damageType:String(f['bespell.damageType'])}}],events:[],trace:[]};
  }};
}
export function applyBespellStrikes(state:readonly Combatant[],change:StateChange):Combatant[]{
 const a=state.find(c=>c.id===change.entityId),{weaponId,damageType}=change.data;
 if(!a||change.source.id!==source.id||typeof weaponId!=='string'||typeof damageType!=='string'||a.turnSourceUses?.includes(source.id)||!owns(a))throw Error('Invalid Bespell Strikes');
 const mark:ConditionInstance={name:'Bespelled Strikes',weaponId,damageType,sourceId:a.id,durationRounds:1,expiresAt:'end',expiresOnId:a.id};
 return state.map(c=>c.id!==a.id?c:{...c,turnSourceUses:[...c.turnSourceUses??[],source.id],conditions:[...c.conditions.filter(k=>k.name!=='Bespelled Strikes'),mark]});
}
/** The Strike's extra damage while the weapon is bespelled. */
export function bespellStrikeDamage(a:Combatant,w:WeaponAttack):StrikeDamageContributions|undefined{
 const mark=a.conditions.find(c=>c.name==='Bespelled Strikes'&&c.sourceId===a.id&&c.weaponId===w.id);
 return mark?.damageType?{extraSpellDamage:{formula:'1d6',type:mark.damageType,label:'Bespell Strikes'}}:undefined;
}
