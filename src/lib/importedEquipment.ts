import type { ConsumableItem, ShieldProfile } from '../types/pf2e';
import { lookupEquipmentByName } from './equipmentCompendium';
import { reusableEquipment } from './magicEquipment';

const potionFormulas: Record<string,string> = {
  'healing potion (minor)':'1d8','healing potion (lesser)':'2d8+5','healing potion (moderate)':'3d8+10',
  'healing potion (greater)':'6d8+20','healing potion (major)':'8d8+30',
};
export function importedConsumable(name:string,quantity:number,id:string):ConsumableItem|undefined {
  if(!Number.isSafeInteger(quantity)||quantity<1)return;
  const record=lookupEquipmentByName(name,'consumable');
  if(!record||reusableEquipment(record))return;
  const n=record.n.toLowerCase();
  const healFormula=potionFormulas[n];
  const category:ConsumableItem['category']=n.includes('potion')?'potion':n.includes('elixir')?'elixir':n.includes('scroll')?'scroll':record.t.includes('bomb')?'bomb':record.t.includes('talisman')?'talisman':'other';
  return {id,name,quantity,usedThisSession:0,category,compendiumId:record.id,
    priceGp:record.priceGp===undefined?undefined:record.priceGp/Math.max(1,record.pricePer),
    healFormula,manualOnly:!healFormula,
    effectNote:healFormula?'Drink to restore '+healFormula+' HP.':record.d||'Review published activation and effects with GM.'};
}
export function importedShield(name:string):ShieldProfile|undefined {
 const record=lookupEquipmentByName(name,'shield');
 if(!record)return;
 const {acBonus,hardness,hp}=record.stats;
 const maxHp=hp&&typeof hp==='object'&&'max' in hp?hp.max:undefined;
 if(typeof acBonus!=='number'||typeof hardness!=='number'||typeof maxHp!=='number'||![acBonus,hardness,maxHp].every(Number.isFinite)||maxHp<=0)return;
 return {name:record.n,compendiumId:record.id,acBonus,hardness,maxHp,currentHp:maxHp,brokenThreshold:Math.floor(maxHp/2)};
}
