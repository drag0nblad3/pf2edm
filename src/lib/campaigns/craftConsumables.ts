import type {ConsumableItem} from '../../types/pf2e';
import {equipmentUnitPrice,type EquipmentRecord} from '../equipmentCompendium';
import {isPlayerInjuryPoison} from '../rules/imports/playerInjuryPoisons';
import {publishedBombItem} from '../alchemistClass';
import {healingDoseEffect,preventiveDoseEffect} from '../rules/integration/timedConsumableEffects';

// Pinned common <=5 stock with existing owned drink or Strike execution.
// No scroll inscriptions, creation-choice mutagens, snares, or special
// ingredients are inferred. This is an admission table for downtime projects,
// not a second set of activation rules.
const elixirs=new Set([
 'equipment:hDLbR56Id2OtU318',
 'equipment:TZUskLT7yvP7N2co',
 'equipment:ktjFOp3U0wQD9t0Z',
 'equipment:UqinuuCWePTYGhVO',
 'equipment:9F3d43xMDCJNIkDo',
 'equipment:IQK9N2mEOyAj3iWU',
 'equipment:tyt6rFtv32MZ4DT9',
 'equipment:wbr6rkyaVYnDhdgV',
 'equipment:JPALWW3w4z8STAYV',
 'equipment:GS4YvQieBS11JNYR',
 'equipment:xE0EdDrf734l2fQH',
 'equipment:V35j3JEJMUbuJZNX',
 'equipment:5MKBwpE401uz4kNN',
 'equipment:bOPQDM54W8ZDoULY',
 'equipment:YwRAHWW8yUI07sy9',
 'equipment:zM9VX3QwM81DzDUA',
 'equipment:88pGCHV0uKMskTVO',
 'equipment:zA2UPGE9RYwlLPZJ',
 'equipment:6VCaHBbUBk4eBlPC',
 'equipment:VISk5uLPVIvNWovB',
 'equipment:qpzL9UnTi4cDhy6J',
 'equipment:qLwwxk1j04rgXSF9',
 'equipment:xY2MogTwH9Fd8UPG',
 'equipment:mj9i9GeQTADByNPZ',
 'equipment:n52BSbZsnx4Vmt2p',
 'equipment:XEYveTvLH1lJ4jeI',
 'equipment:lIExlUFBKvBue8hb',
 'equipment:Y8115p3cmQJBqk5d',
 'equipment:AqLxu3ir4UGzdOaz',
 'equipment:7D6ENmL3mRfUOMwf',
 'equipment:RM7WoJYfd2edlNZ8',
 'equipment:7Y2yOr4ltpP2tyuL',
 'equipment:GyO89RBVjAKFxsFm',
 'equipment:8g2U2PMC0lkPZEvq',
 'equipment:2Vd9v0TvEXdVyMTP',
 'equipment:5ftFTiKY0BMvhzL9',
]);
const bombs=new Set([
 'equipment:M1k5QQc1qQLxzyCK',
 'equipment:yd3kEK21YknZLlcT',
 'equipment:j8ajvNqyyQGBpBch',
 'equipment:AFR01HVd7DcZvkpP',
 'equipment:EpxmUtLpCkE8R6KJ',
 'equipment:SgtqZxt26BdjUmEB',
 'equipment:gWr4q4HiyGhETA8H',
]);
const potions=new Set([
 'equipment:2RuepCemJhrpKKao',
 'equipment:e0vSAQfxhHauiAoD',
]);
export const isCraftedPoison=(source:EquipmentRecord):boolean=>source.t.includes('alchemical')&&source.t.includes('poison')&&isPlayerInjuryPoison(source.id);
export function reviewedCraftConsumable(source:EquipmentRecord|undefined,id:string):ConsumableItem|undefined{
 if(!source||source.ra!=='common'||!['ORC','OGL'].includes(source.license)||source.l>5||
  source.pricePer!==1||!source.t.includes('consumable')||source.t.includes('infused'))return;
 const base={id,name:source.n,quantity:1,usedThisSession:0,equipmentSourceId:source.id,itemLevel:source.l,traits:source.t,priceGp:equipmentUnitPrice(source)};
 if(bombs.has(source.id)&&source.t.includes('alchemical')){
  const bomb=publishedBombItem(source);
  return bomb&&!bomb.riderManual?{...base,...bomb}:undefined;
 }
 if(source.type!=='consumable')return;
 const uses=(source.stats as {uses?:{max?:number}}).uses;
 if(uses?.max!==1)return;
 // Injury poisons whose affliction plays when a weapon delivers it.
 if(isCraftedPoison(source))return {...base,category:'other'};
 const healing=(source.stats as {damage?:{kind?:string;formula?:string}}).damage;
 if(potions.has(source.id)&&source.t.includes('magical')&&source.category==='potion'&&healing?.kind==='healing'&&healing.formula)
  return {...base,category:'potion',healFormula:healing.formula};
 if(!elixirs.has(source.id)||!source.t.includes('alchemical')||!source.t.includes('elixir'))return;
 const item:ConsumableItem={...base,category:'elixir',...(healing?.kind==='healing'&&healing.formula?{healFormula:healing.formula}:{})};
 return healingDoseEffect(item)||preventiveDoseEffect(item)?item:undefined;
}
