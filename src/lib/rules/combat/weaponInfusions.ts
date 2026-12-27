import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActivatedStrikeDamage} from '../effects/compiledTalismans';
import type {NumericModifier} from '../resolution/modifiers';

/** Extra damage and an attack bonus a spell lends one weapon. */
export interface WeaponInfusion {readonly name:string;readonly formula:string;readonly damageType:string;readonly attackBonus?:number;/** Its Strikes are sanctified. */readonly sanctified?:true;/** Over once one Strike is made with it. */readonly nextStrike?:true}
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
