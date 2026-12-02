import type { CharacterSheet, DailyResources, InventoryItem, ItemMagicUse } from '../types/pf2e';
import { lookupEquipment,lookupEquipmentByName,type EquipmentRecord } from './equipmentCompendium';
import { lookupCompendiumSpell } from './pf2eRulesCompendium';

export function magicRecord(item:InventoryItem){return item.compendiumId?lookupEquipment(item.compendiumId):lookupEquipmentByName(item.name);}
export function reusableEquipment(record:EquipmentRecord|undefined){
 const uses=record?.stats.uses as {autoDestroy?:boolean}|undefined;
 return !!record&&(record.t.includes('wand')||record.category==='wand'||uses?.autoDestroy===false);
}
export function investedTrait(item:InventoryItem){return magicRecord(item)?.t.includes('invested')??false;}
export function investmentLimit(pc:Pick<CharacterSheet,'feats'>){return pc.feats?.some(f=>f.name.toLowerCase()==='incredible investiture')?12:10;}
export function activeInvestment(daily:DailyResources|undefined,id:string){return daily?.investment?.activeIds.includes(id)??false;}
export function usableMagicItem(item:InventoryItem){return item.quantity===1&&item.location==='carried'&&!item.containerId&&!item.itemCondition&&!item.review;}
export function changeInvestment(pc:CharacterSheet,item:InventoryItem,invest:boolean):DailyResources|undefined{
 if(!investedTrait(item))return;
 const d=pc.daily??{}, state=d.investment??{spent:0,activeIds:[]};
 if(!invest)return {...d,investment:{...state,activeIds:state.activeIds.filter(id=>id!==item.id)}};
 if(!usableMagicItem(item))return;
 if(state.activeIds.includes(item.id))return d;
 if(state.spent>=investmentLimit(pc))return;
 return {...d,investment:{spent:state.spent+1,activeIds:[...state.activeIds,item.id]}};
}
export function reconcileInvestment(pc:CharacterSheet):DailyResources|undefined{
 if(!pc.daily?.investment)return pc.daily;
 const state=pc.daily.investment;
 return {...pc.daily,investment:{...state,activeIds:state.activeIds.filter(id=>pc.inventory?.some(i=>i.id===id&&usableMagicItem(i)&&investedTrait(i)))}};
}
export function wandRank(item:InventoryItem):number|undefined{
 const r=magicRecord(item);
 // Generic wands have exactly one bound spell; special wand effects stay manual.
 if(!r?.t.includes('wand'))return;
 const m=/^Magic Wand \((\d)(?:st|nd|rd|th)-Rank Spell\)$/i.exec(r.n);
 return m?Number(m[1]):undefined;
}
export function validWandSpell(item:InventoryItem,name:string){
 const rank=wandRank(item),s=lookupCompendiumSpell(name);
 return rank!==undefined&&s&&s.r>=1&&s.r<=rank&&!s.fo&&s.tr.length>0?s:undefined;
}
export function wandCaster(pc:Pick<CharacterSheet,'spellcasters'>,item:InventoryItem){
 const s=item.wandSpell&&validWandSpell(item,item.wandSpell);
 return s?pc.spellcasters?.find(c=>c.castingType!=='innate'&&s.tr.includes(c.tradition)):undefined;
}
export function itemMagicUse(daily:DailyResources|undefined,item:InventoryItem):ItemMagicUse{
 return daily?.itemUses?.[item.id]??item.storedMagicUse??{};
}
export function setMagicUse(daily:DailyResources|undefined,item:InventoryItem,use:ItemMagicUse):DailyResources{
 return {...daily,itemUses:{...daily?.itemUses,[item.id]:use}};
}
export function withoutMagicUse(daily:DailyResources|undefined,id:string):DailyResources|undefined{
 if(!daily)return;
 const uses={...daily.itemUses};delete uses[id];
 return {...daily,itemUses:uses,investment:daily.investment?{...daily.investment,activeIds:daily.investment.activeIds.filter(x=>x!==id)}:undefined};
}
export function recordWandCast(pc:CharacterSheet,item:InventoryItem,overcharge:boolean,flatRoll?:number){
 if(!usableMagicItem(item)||!wandRank(item)||!wandCaster(pc,item))return undefined;
 const use=itemMagicUse(pc.daily,item),casts=use.wandCasts??0;
 if(!overcharge&&casts>0)return;
 if(overcharge&&casts===0)return;
 if(overcharge&&use.overcharged)return {daily:setMagicUse(pc.daily,item,use),item:{...item,itemCondition:'destroyed' as const},message:'Repeated overcharge destroys the wand without casting.'};
 if(overcharge&&(!Number.isInteger(flatRoll)||flatRoll!<1||flatRoll!>20))return;
 const condition=overcharge?(flatRoll!>=10?'broken':'destroyed'):undefined;
 return {daily:setMagicUse(pc.daily,item,{...use,wandCasts:casts+1,overcharged:overcharge||use.overcharged}),item:{...item,itemCondition:condition as InventoryItem['itemCondition']},message:overcharge?'Spell cast manually; DC 10 flat check '+flatRoll+' — wand '+condition+'.':'Daily casting recorded. Resolve the spell manually.'};
}
/** Explicitly selected GM-adjudicated activation, not guessed from free-form rules. */
export function recordManualActivation(pc:CharacterSheet,item:InventoryItem,key:string,limit:number):DailyResources|undefined{
 if(!usableMagicItem(item)||!magicRecord(item)?.t.includes('magical')||magicRecord(item)?.t.includes('wand')||!key.trim()||key.length>100||!Number.isSafeInteger(limit)||limit<1||limit>10)return;
 if(investedTrait(item)&&!activeInvestment(pc.daily,item.id))return;
 const use=itemMagicUse(pc.daily,item),label=key.trim().toLowerCase(),count=use.activations?.[label]??0;
 const confirmedLimit=use.activationLimits?.[label]??limit;
 if(limit!==confirmedLimit||count>=confirmedLimit)return;
 return setMagicUse(pc.daily,item,{...use,activations:{...use.activations,[label]:count+1},activationLimits:{...use.activationLimits,[label]:confirmedLimit}});
}
export function resetMagicDay(d:DailyResources):DailyResources{
 return {...d,investment:{spent:0,activeIds:[]},itemUses:{}};
}
