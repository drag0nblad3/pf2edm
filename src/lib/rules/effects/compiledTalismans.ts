import type {EffectDefinition,Predicate,RuleSource} from '../core/contracts';
import type {ConditionInstance,SkillKey} from '../../../types/pf2e';
import {matchesPredicate} from '../core/predicates';
import {targetTraitOption,triggerOptions as o} from '../core/triggerOptions.mjs';
import {itemEntries} from '../imports/compiledEntries';

/** Extra damage one accepted activation adds to its own hit. */
export interface ActivatedStrikeDamage {category:'precision'|'persistent'|'ordinary';damageType?:string;formula?:string;/** A trait this damage alone carries. */trait?:'holy';perWeaponDie?:number;perWeaponDieOnCritical?:number;requires?:'sneak-attack'}
export type PreciousMetal='adamantine'|'cold-iron'|'dawnsilver'|'silver';
const preciousMetals:readonly unknown[]=['adamantine','cold-iron','dawnsilver','silver'];
/** A talisman affixed to a weapon and activated for free around a Strike, or
 * as an action of its own. */
export interface AffixedActivation {source:RuleSource;event:'check.before'|'check.degree'|'action';predicate:Predicate|undefined;
 /** Runic Weapon rank that grants the published fundamental runes. */
 runeRank?:number;damage?:readonly ActivatedStrikeDamage[];
 /** Traits the weapon gains on this Strike and all others for a minute. */
 weaponTraits?:readonly string[];criticalSpecialization?:true;
 /** What the weapon gains for a minute against the creature that set it off. */
 ghostTouch?:{targetTrait:string};damageBonus?:number;
 /** An action: the weapon counts as the material its player selects. */
 material?:{options:readonly PreciousMetal[];maxWeaponLevel?:number};
 /** What using it costs the owner until the end of their next turn. */
 weakness?:{type:string;value:number}}
const runeRanks:Readonly<Record<number,number>>={1:1,2:6,3:9};
const RUNES='weapon.fundamental-runes',DAMAGE='strike.extra-damage',TRAITS='weapon.traits',SPECIALIZATION='strike.critical-specialization',WEAKNESS='self.weakness',RUNE='weapon.property-rune',BONUS='weapon.damage-bonus',MATERIAL='weapon.material';
/** Everything a talisman affixed to a weapon can do; one of these comes first. */
export const weaponTalismanEffects:readonly string[]=[RUNES,DAMAGE,TRAITS,SPECIALIZATION,RUNE,BONUS,MATERIAL];
function read(effects:readonly EffectDefinition[]):Omit<AffixedActivation,'source'|'event'|'predicate'>|undefined{
 const [first]=effects;
 if(first?.type===RUNES){
  const {potency,striking,until}=first.data,rank=runeRanks[Number(potency)];
  return effects.length===1&&rank&&potency===striking&&until==='end-of-turn'?{runeRank:rank}:undefined;
 }
 if(first?.type===TRAITS){
  const {traits,seconds}=first.data;
  return effects.length===1&&seconds===60&&JSON.stringify(traits)==='["forceful","sweep"]'?{weaponTraits:['forceful','sweep']}:undefined;
 }
 if(first?.type===RUNE){
  const {rune,against,trait,seconds}=first.data;
  return effects.length===1&&rune==='ghost-touch'&&against==='triggering-creature'&&typeof trait==='string'&&seconds===60?{ghostTouch:{targetTrait:trait}}:undefined;
 }
 if(first?.type===BONUS){
  const {bonus,value,against,seconds}=first.data;
  return effects.length===1&&bonus==='status'&&Number.isSafeInteger(value)&&Number(value)>0&&against==='triggering-creature'&&seconds===60?{damageBonus:Number(value)}:undefined;
 }
 if(first?.type===MATERIAL){
  const {options,maxWeaponLevel,seconds}=first.data;
  return effects.length===1&&seconds===60&&Array.isArray(options)&&options.length>1&&options.every(m=>preciousMetals.includes(m))&&(maxWeaponLevel===null||Number.isSafeInteger(maxWeaponLevel))?
   {material:{options:options as PreciousMetal[],...(maxWeaponLevel===null?{}:{maxWeaponLevel:Number(maxWeaponLevel)})}}:undefined;
 }
 if(first?.type===SPECIALIZATION)return effects.length===1?{criticalSpecialization:true}:undefined;
 const last=effects.at(-1);
 if(effects.length>1&&last?.type===WEAKNESS){
  const rest=read(effects.slice(0,-1)),{type,value,until}=last.data;
  return rest?.damage&&!rest.weakness&&type==='unholy'&&Number.isSafeInteger(value)&&Number(value)>0&&until==='end-of-next-turn'?{...rest,weakness:{type,value:Number(value)}}:undefined;
 }
 const damage=effects.map(e=>e.data as unknown as ActivatedStrikeDamage);
 const readable=(d:ActivatedStrikeDamage)=>(d.requires===undefined||d.requires==='sneak-attack')&&
  (d.category==='ordinary'?!!d.formula&&!!d.damageType&&d.perWeaponDie===undefined&&(d.trait===undefined||d.trait==='holy'):d.trait!==undefined?false:d.category==='precision'?!!d.formula&&d.perWeaponDie===undefined:d.category==='persistent'&&!!d.damageType&&(d.formula===undefined)!==(d.perWeaponDie===undefined));
 return effects.length&&effects.every(e=>e.type===DAMAGE)&&damage.every(readable)?{damage}:undefined;
}
const activations=new Map<string,AffixedActivation>(itemEntries.flatMap(entry=>{
 const [action]=entry.actions,[trigger]=entry.triggers;
 if(!action?.effects.some(e=>weaponTalismanEffects.includes(e.type)))return [];
 const effect=read(action.effects),event=trigger?.event;
 if(effect?.material){
  if(entry.triggers.length||action.costs.find(c=>c.resource==='actions')?.amount!==1)throw Error('Unsupported weapon talisman: '+entry.sourceId);
  return [[entry.sourceId,{source:action.source,event:'action' as const,predicate:undefined,...effect}] as const];
 }
 if(!effect||entry.triggers.length!==1||trigger.activation!=='free-action'||(effect.runeRank||effect.weaponTraits?event!=='check.before':event!=='check.degree'))throw Error('Unsupported weapon talisman: '+entry.sourceId);
 return [[entry.sourceId,{source:action.source,event:event as AffixedActivation['event'],predicate:trigger.predicate,...effect}] as const];
}));
export const affixedActivation=(sourceId:string|undefined):AffixedActivation|undefined=>sourceId===undefined?undefined:activations.get(sourceId);
/** Whether the published trigger holds: for its owner's own Strike with the
 * weapon, or for one Strike against its owner. */
export function affixedActivationTriggered(a:AffixedActivation,strike:{actorId:string;targetId:string;ownerId:string;event:string;degree?:string;offGuard?:boolean;targetTraits?:readonly string[]}):boolean{
 const hit=strike.degree==='success'||strike.degree==='criticalSuccess',own=strike.ownerId===strike.actorId;
 const options=[...(own?[o.self,o.affixedWeapon]:strike.ownerId===strike.targetId?[o.targetsSelf]:[]),o.attack,...(hit?[o.hit]:[]),...(strike.degree==='criticalSuccess'?[o.criticalHit]:[]),...(strike.offGuard?[o.offGuard]:[]),
  ...(strike.targetTraits??[]).map(t=>targetTraitOption(t.trim().toLowerCase()))];
 return a.event===strike.event&&matchesPredicate(a.predicate,{source:a.source,actionId:a.source.id,actorId:strike.actorId,targetIds:[strike.targetId],traits:{},options,facts:{}});
}
/** The price some talismans leave on their owner. The marker names its source;
 * the published value is always read from there. */
export const affixedTalismanWeaknesses=(conditions:readonly ConditionInstance[])=>conditions.flatMap(c=>{
 const weakness=c.name==='Consumable Effect'?affixedActivation(c.sourceId)?.weakness:undefined;
 return weakness&&c.value===weakness.value?[weakness]:[];
});
/** A talisman affixed to armor. `survive` answers a blow that would knock its
 * wearer out; `movement` is an action that grants a Speed for a minute. */
export interface ArmorTalisman {source:RuleSource;
 survive?:{predicate:Predicate|undefined;healing:string;enfeebled:number};
 movement?:{mode:'swim';landSpeedShare:number;rounds:number;trained:SkillKey}}
const SURVIVE='reaction.survive',MOVEMENT='talisman.movement';
const armorTalismans=new Map<string,ArmorTalisman>(itemEntries.flatMap((entry):[string,ArmorTalisman][]=>{
 const [action]=entry.actions,[effect]=action?.effects??[],[trigger]=entry.triggers;
 if(effect?.type!==SURVIVE&&effect?.type!==MOVEMENT)return [];
 const d=effect.data,refused=()=>Error('Unsupported armor talisman: '+entry.sourceId);
 if(action.effects.length!==1)throw refused();
 if(effect.type===SURVIVE){
  if(entry.triggers.length!==1||trigger.activation!=='free-action'||trigger.event!=='damage.before'||typeof d.healing!=='string'||!Number.isSafeInteger(d.enfeebled)||Number(d.enfeebled)<1)throw refused();
  return [[entry.sourceId,{source:action.source,survive:{predicate:trigger.predicate,healing:d.healing,enfeebled:Number(d.enfeebled)}}]];
 }
 if(entry.triggers.length||d.target!=='wearer'||d.mode!=='swim'||d.landSpeedShare!==0.5&&d.landSpeedShare!==1||d.seconds!==60||d.trained!=='athletics'||action.costs.find(c=>c.resource==='actions')?.amount!==1)throw refused();
 return [[entry.sourceId,{source:action.source,movement:{mode:d.mode,landSpeedShare:d.landSpeedShare,rounds:10,trained:d.trained}}]];
}));
export const armorTalisman=(sourceId:string|undefined):ArmorTalisman|undefined=>sourceId===undefined?undefined:armorTalismans.get(sourceId);
/** The share of land Speed an active talisman gives this way of moving. */
export const affixedMovementShares=(conditions:readonly ConditionInstance[]|undefined,mode:'climb'|'swim'):number[]=>(conditions??[]).flatMap(c=>{
 const movement=c.name==='Consumable Effect'?armorTalisman(c.sourceId)?.movement:undefined;
 return movement?.mode===mode?[movement.landSpeedShare]:[];
});
