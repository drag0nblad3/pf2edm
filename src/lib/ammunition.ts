import type { CharacterSheet, InventoryItem, WeaponAttack } from '../types/pf2e';
import { lookupEquipment,lookupEquipmentByName } from './equipmentCompendium';
import { decodeConsumableUse } from './consumableLedger';
type Family=NonNullable<WeaponAttack['ammunition']>;
export function weaponAmmunition(name:string):Family|undefined{
 const n=name.toLowerCase();
 if(/\bcrossbow\b/.test(n))return 'bolts';
 if(/\b(?:shortbow|longbow|composite shortbow|composite longbow)\b/.test(n))return 'arrows';
 if(/\bsling\b/.test(n))return 'sling bullets';
}
export function ammunitionFamily(item:InventoryItem):Family|undefined{
 const r=item.compendiumId?lookupEquipment(item.compendiumId):lookupEquipmentByName(item.name);
 if(r?.type!=='ammo')return;
 const n=r.n.toLowerCase();
 if(n==='arrows'||n==='bolts'||n==='sling bullets')return n;
}
export function ammunitionStacks(pc:CharacterSheet){
 return (pc.inventory??[]).flatMap(item=>{
   const family=ammunitionFamily(item);
   return family&&item.location==='carried'&&item.quantity>0?[{id:item.id,name:item.name,quantity:item.quantity,family}]:[];
 });
}
export function deductAmmunition(items:InventoryItem[],events:readonly string[]){
 const counts=new Map<string,number>();
 for(const e of events){const use=decodeConsumableUse(e);if(use)counts.set(use.id,(counts.get(use.id)??0)+1);}
 return items.flatMap(item=>{
   if(!ammunitionFamily(item))return [item];
   const used=Math.min(item.quantity,counts.get(item.id)??0),quantity=item.quantity-used;
   if(!quantity)return [];
   return [{...item,quantity,gpValue:item.gpValue===undefined?undefined:Math.round(item.gpValue*quantity/item.quantity*100)/100}];
 });
}
