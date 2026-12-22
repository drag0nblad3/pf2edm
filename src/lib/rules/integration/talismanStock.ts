import type {ConsumableItem,WeaponAttack} from '../../../types/pf2e';
import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
import {affixedActivation,type ActivatedStrikeDamage} from '../effects/compiledTalismans';

export const POTENCY_CRYSTAL_SOURCE='equipment:ZCsksGf6NPUKz2Uw';
/** Which weapon each published usage accepts. Any other usage is refused. */
const usages:Readonly<Record<string,(w:Pick<WeaponAttack,'damageType'|'traits'>)=>boolean>>={
 'affixed-to-weapon':()=>true,
 'affixed-to-a-slashing-weapon':w=>w.damageType==='slashing'||w.traits.some(t=>/^versatile[- ]s$/i.test(t.trim())),
};
/** A talisman that is affixed to a weapon and played from its compiled entry. */
export function weaponTalismanSource(source:EquipmentRecord|undefined):source is EquipmentRecord{
 return !!source&&lookupEquipment(source.id)===source&&!!affixedActivation(source.id)&&source.type==='consumable'&&source.license==='ORC'&&
  source.t.includes('talisman')&&typeof source.usage==='string'&&Object.hasOwn(usages,source.usage);
}
export function talismanFits(sourceId:string|undefined,weapon:Pick<WeaponAttack,'damageType'|'traits'>):boolean{
 const source=sourceId===undefined?undefined:lookupEquipment(sourceId);
 return weaponTalismanSource(source)&&usages[source.usage!](weapon);
}
/** What accepting the activation does, for the Strike prompt. */
export function talismanActivationLabel(sourceId:string):string|undefined{
 const a=affixedActivation(sourceId);
 if(!a)return;
 const runes=a.runeRank&&({1:'+1 striking',6:'+2 greater striking',9:'+3 major striking'} as Record<number,string>)[a.runeRank];
 const kind=(d:ActivatedStrikeDamage)=>d.category==='precision'?'precision damage':d.category==='ordinary'?(d.trait?d.trait+' ':'')+d.damageType+' damage':'persistent '+d.damageType+' damage';
 const effect=runes?runes+' until end of turn':a.weaponTraits?a.weaponTraits.join(' and ')+' for 1 minute':a.criticalSpecialization?'critical specialization effect':
  a.damage!.map(d=>(d.perWeaponDie?d.damageType+' persistent damage per weapon die':d.formula+' '+kind(d))+(d.requires?' with sneak attack':'')).join(', ')+(a.weakness?', then weakness '+a.weakness.value+' to '+a.weakness.type+' until the end of your next turn':'');
 return 'Activate '+a.source.name+' — free, '+effect;
}
export function weaponTalismanStock(source:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 if(!weaponTalismanSource(source)||!id||!Number.isSafeInteger(quantity)||quantity<1)return;
 return {id,name:source.n,equipmentSourceId:source.id,category:'talisman',quantity,usedThisSession:0,itemLevel:source.l,priceGp:source.priceGp,traits:[...source.t],
  effectNote:'Affix to a weapon (10 minutes, repair toolkit). Offered '+(affixedActivation(source.id)!.event==='check.before'?'before the attack roll of':affixedActivation(source.id)!.criticalSpecialization?'when you critically hit with':'when you hit with')+' a Strike with that weapon. '+talismanActivationLabel(source.id)+'.'};
}
/** An affixed talisman is never used from the item list. Old campaign rewards
 * carry only the crystal's name; it blocks that route and grants nothing. */
export function activatesFromWeapon(item:Pick<ConsumableItem,'equipmentSourceId'|'name'>):boolean{
 return item.equipmentSourceId===undefined?/^potency crystal(?: \(talisman\))?$/i.test(item.name.trim()):!!affixedActivation(item.equipmentSourceId);
}
