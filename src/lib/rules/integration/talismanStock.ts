import type {ConsumableItem} from '../../../types/pf2e';
import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';

export const POTENCY_CRYSTAL_SOURCE='equipment:ZCsksGf6NPUKz2Uw';
/** Source data, not a legacy name-based bonus. */
export function potencyCrystalSource(source:EquipmentRecord|undefined):source is EquipmentRecord{
 return !!source&&source.id===POTENCY_CRYSTAL_SOURCE&&lookupEquipment(source.id)===source&&source.type==='consumable'&&
  source.license==='ORC'&&source.category==='talisman'&&source.usage==='affixed-to-weapon'&&source.l===1&&source.t.includes('talisman')&&
  (source.stats.uses as {max?:unknown}|undefined)?.max===1&&source.d.includes('Activate F (concentrate)')&&
  source.d.includes('affixed weapon, but you haven\'t rolled yet');
}
export function potencyCrystalStock(source:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 if(!potencyCrystalSource(source)||!id||!Number.isSafeInteger(quantity)||quantity<1)return;
 return {id,name:source.n,equipmentSourceId:source.id,category:'talisman',quantity,usedThisSession:0,itemLevel:source.l,priceGp:source.priceGp,
  traits:[...source.t],effectNote:'Affix to a weapon (10 minutes, repair toolkit). Optional free activation before its attack roll; +1 striking until end of turn. Choose Activate Potency Crystal in the ordinary Strike prompt.'};
}
export function potencyCrystalRequiresTrigger(item:Pick<ConsumableItem,'equipmentSourceId'|'name'|'category'>):boolean{
 return item.equipmentSourceId===POTENCY_CRYSTAL_SOURCE||!item.equipmentSourceId&&item.category==='talisman'&&/^Potency Crystal(?: \(Talisman\))?$/i.test(item.name.trim());
}
