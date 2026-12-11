import type {CharacterSheet,ConsumableItem} from '../types/pf2e';
import {lookupEquipment,equipmentUnitPrice} from './equipmentCompendium';
import {TORCH_SOURCE} from './rules/integration/illumination';

/** Fuel is equipment in Foundry's archive, but individual units are exhausted
 * by burning. Use the expedition's existing exact consumable ledger. */
export function torchStock(id:string,quantity:number):ConsumableItem{
 const source=lookupEquipment(TORCH_SOURCE);
 if(!source||source.n!=='Torch'||source.type!=='equipment'||!Number.isSafeInteger(quantity)||quantity<=0)throw Error('Invalid torch stock');
 return {id,name:source.n,equipmentSourceId:source.id,quantity,usedThisSession:0,category:'other',priceGp:equipmentUnitPrice(source),itemLevel:source.l};
}
export function authoredTorchStock(pc:CharacterSheet):CharacterSheet{
 if(pc.inventory||pc.consumables.some(c=>c.equipmentSourceId===TORCH_SOURCE)||pc.equipmentSourceIds?.Torch!==TORCH_SOURCE)return pc;
 const labels=pc.equipment.filter(n=>/^Torch(?:\s*\(×\d+\))?$/.test(n));
 if(labels.length!==1)return pc;
 const qty=Number(labels[0].match(/×(\d+)/)?.[1]??1);
 if(!Number.isSafeInteger(qty)||qty<1)return pc;
 return {...pc,consumables:[...pc.consumables,torchStock(pc.id+':torch-stock',qty)]};
}
