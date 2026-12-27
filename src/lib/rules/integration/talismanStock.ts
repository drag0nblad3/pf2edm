import type {ConsumableItem,WeaponAttack} from '../../../types/pf2e';
import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
import {affixedActivation,armorTalisman,type ActivatedStrikeDamage,type AffixedActivation} from '../effects/compiledTalismans';

export const POTENCY_CRYSTAL_SOURCE='equipment:ZCsksGf6NPUKz2Uw';
type FittedWeapon=Pick<WeaponAttack,'damageType'|'traits'|'group'|'weaponCategory'|'damageSourceInventory'>;
/** Which weapon each published usage accepts. Any other usage is refused. */
const usages:Readonly<Record<string,(w:FittedWeapon)=>boolean>>={
 'affixed-to-weapon':()=>true,
 'affixed-to-a-metal-weapon':w=>metalWeapon(w),
 'affixed-to-a-slashing-weapon':w=>w.damageType==='slashing'||w.traits.some(t=>/^versatile[- ]s$/i.test(t.trim())),
};
/** Swords, axes, knives and picks are published with metal blades or heads. A
 * weapon with a known material goes by that; any other group is refused. */
function metalWeapon(w:Pick<WeaponAttack,'group'|'weaponCategory'|'damageSourceInventory'>):boolean{
 const known=w.damageSourceInventory?.materials;
 return w.weaponCategory!=='unarmed'&&(known?.length?!known.includes('peachwood'):['axe','knife','pick','sword'].includes(w.group));
}
/** Where a talisman goes when its printed Usage line and its data disagree. */
const printedUsage:Readonly<Record<string,string>>={'equipment:Uzf9hqwec8fY2j4G':'affixed-to-weapon'};
const usageOf=(source:EquipmentRecord)=>printedUsage[source.id]??source.usage;
/** A talisman that is affixed to a weapon and played from its compiled entry. */
export function weaponTalismanSource(source:EquipmentRecord|undefined):source is EquipmentRecord{
 return !!source&&lookupEquipment(source.id)===source&&!!affixedActivation(source.id)&&source.type==='consumable'&&['ORC','OGL'].includes(source.license)&&
  source.t.includes('talisman')&&typeof usageOf(source)==='string'&&Object.hasOwn(usages,usageOf(source)!);
}
/** A talisman that is affixed to a suit of armor and played from its entry. */
export function armorTalismanSource(source:EquipmentRecord|undefined):boolean{
 return !!source&&lookupEquipment(source.id)===source&&!!armorTalisman(source.id)&&source.type==='consumable'&&['ORC','OGL'].includes(source.license)&&source.t.includes('talisman')&&source.usage==='affixed-to-armor';
}
/** Whether this physical item is attached to another object or creature. */
export const isAffixed=(item:{affixedToWeaponId?:string;affixedToArmorId?:string;affixedToCompanionId?:string})=>!!(item.affixedToWeaponId||item.affixedToArmorId||item.affixedToCompanionId);
export function talismanFits(sourceId:string|undefined,weapon:FittedWeapon):boolean{
 const source=sourceId===undefined?undefined:lookupEquipment(sourceId);
 return weaponTalismanSource(source)&&usages[usageOf(source)!](weapon);
}
/** What accepting the activation does, for the Strike prompt. */
export function talismanActivationLabel(sourceId:string):string|undefined{
 const a=affixedActivation(sourceId),worn=armorTalisman(sourceId);
 if(worn?.survive)return 'Activate '+worn.source.name+' — free, stay up with '+worn.survive.healing+' Hit Points, then Enfeebled '+worn.survive.enfeebled+' until the end of your next turn';
 if(worn?.movement)return 'Activate '+worn.source.name+' — swim Speed equal to '+(worn.movement.landSpeedShare===1?'':'half ')+'your land Speed for 1 minute';
 if(!a)return;
 const runes=a.runeRank&&({1:'+1 striking',6:'+2 greater striking',9:'+3 major striking'} as Record<number,string>)[a.runeRank];
 const kind=(d:ActivatedStrikeDamage)=>d.category==='precision'?'precision damage':d.category==='ordinary'?(d.trait?d.trait+' ':'')+d.damageType+' damage':'persistent '+d.damageType+' damage';
 const effect=runes?runes+' until end of turn':a.weaponTraits?a.weaponTraits.join(' and ')+' for 1 minute':
  a.ghostTouch?'ghost touch against this creature for 1 minute':a.damageBonus?'+'+a.damageBonus+' status damage against this creature with that weapon for 1 minute':a.material?'the weapon counts as '+a.material.options.map(m=>m.replace('-',' ')).join(' or ')+' for 1 minute':a.criticalSpecialization?'critical specialization effect':
  a.damage!.map(d=>(d.perWeaponDie?d.damageType+' persistent damage per weapon die':d.formula+' '+kind(d))+(d.requires?' with sneak attack':'')).join(', ')+(a.weakness?', then weakness '+a.weakness.value+' to '+a.weakness.type+' until the end of your next turn':'');
 return 'Activate '+a.source.name+' — '+(a.material?'':'free, ')+effect;
}
/** When an affixed weapon talisman can be used, for its owner's item list. */
const offered=(a:AffixedActivation)=>a.material?'Takes 1 action while you wield that weapon.':a.damageBonus?'Offered when a Strike critically hits you while you wield that weapon.':
 'Offered '+(a.event==='check.before'?'before the attack roll of':a.criticalSpecialization?'when you critically hit with':a.ghostTouch?'when you hit an incorporeal creature with':'when you hit with')+' a Strike with that weapon.';
export function affixedTalismanStock(source:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 const armor=armorTalismanSource(source);
 if(!source||!armor&&!weaponTalismanSource(source)||!id||!Number.isSafeInteger(quantity)||quantity<1)return;
 return {id,name:source.n,equipmentSourceId:source.id,category:'talisman',quantity,usedThisSession:0,itemLevel:source.l,priceGp:source.priceGp,traits:[...source.t],
  effectNote:armor?'Affix to armor (10 minutes, repair toolkit). '+(armorTalisman(source.id)!.survive?'Offered when a blow would knock you out. ':'Takes 1 action while you wear that armor. ')+talismanActivationLabel(source.id)+'.':'Affix to a weapon (10 minutes, repair toolkit). '+offered(affixedActivation(source.id)!)+' '+talismanActivationLabel(source.id)+'.'};
}
/** An affixed talisman is never used from the item list. Old campaign rewards
 * carry only the crystal's name; it blocks that route and grants nothing. */
export function activatesWhenAffixed(item:Pick<ConsumableItem,'equipmentSourceId'|'name'>):boolean{
 return item.equipmentSourceId===undefined?/^potency crystal(?: \(talisman\))?$/i.test(item.name.trim()):!!affixedActivation(item.equipmentSourceId)||!!armorTalisman(item.equipmentSourceId);
}
