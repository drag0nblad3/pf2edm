import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import type {ActivatedStrikeDamage} from '../effects/compiledTalismans';
import type {NumericModifier} from '../resolution/modifiers';

/** Extra damage and an attack bonus a spell lends one weapon. */
export interface WeaponInfusion {readonly name:string;readonly formula:string;readonly damageType:string;readonly attackBonus?:number;/** Its Strikes are sanctified. */readonly sanctified?:true;/** Over once one Strike is made with it. */readonly nextStrike?:true;/** An actor-scoped infusion can wait for any eligible weapon rather than one item. */readonly weaponFilter?:'melee-or-fist'}
/** A scope is explicit: an absent item ID by itself is never a wildcard. */
function infusionMatches(c:ConditionInstance,weaponId:string,weapon?:WeaponAttack):boolean{
 if(c.name!=='Infused Weapon'||!c.weaponInfusion)return false;
 if(c.weaponInfusion.weaponFilter==='melee-or-fist')return !c.weaponId&&!!weapon&&!weapon.isRanged&&(!(weapon.weaponCategory==='unarmed'||weapon.traits.some(t=>t.toLowerCase()==='unarmed'))||weapon.name.toLowerCase()==='fist');
 return c.weaponId===weaponId;
}
type InfusionOwner=Pick<Combatant,'conditions'>&Partial<Pick<Combatant,'weapons'>>;
export const weaponInfusions=(actor:InfusionOwner,weaponId:string):WeaponInfusion[]=>actor.conditions.flatMap(c=>infusionMatches(c,weaponId,actor.weapons?.find(w=>w.id===weaponId))?[c.weaponInfusion!]:[]);
export const weaponInfusionAttack=(actor:InfusionOwner,weaponId:string):NumericModifier[]=>weaponInfusions(actor,weaponId).flatMap(i=>i.attackBonus?[{source:i.name,type:'status' as const,value:i.attackBonus}]:[]);
export const weaponInfusionDamage=(actor:InfusionOwner,weaponId:string):ActivatedStrikeDamage[]=>weaponInfusions(actor,weaponId).map(i=>({category:'ordinary',formula:i.formula,damageType:i.damageType}));
/** The trait a sanctified infusion gives the Strikes of a holy or unholy wielder. */
export function infusedSanctification(actor:InfusionOwner&{readonly traits?:readonly string[]},weaponId:string):'holy'|'unholy'|undefined{
 if(!actor.conditions.some(c=>c.name==='Infused Weapon')||!weaponInfusions(actor,weaponId).some(i=>i.sanctified))return;
 const holy=actor.traits?.some(t=>t.toLowerCase()==='holy'),unholy=actor.traits?.some(t=>t.toLowerCase()==='unholy');
 return holy===unholy?undefined:holy?'holy':'unholy';
}
/** A Strike with the weapon uses up what lasts for one Strike. */
export const spendWeaponInfusions=<T extends ConditionInstance>(conditions:readonly T[],weaponId:string,weapon?:WeaponAttack):T[]=>conditions.filter(c=>!(c.weaponInfusion?.nextStrike&&infusionMatches(c,weaponId,weapon)));
