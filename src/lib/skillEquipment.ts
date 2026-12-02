import type { CharacterSheet, InventoryItem, ProficiencyRank, ShieldProfile, DegreeOfSuccess } from '../types/pf2e';
import { lookupEquipment, lookupEquipmentByName } from './equipmentCompendium';
export type ToolkitFamily = 'medicine'|'repair'|'thievery';
export interface ToolkitAccess { family:ToolkitFamily; name:string; worn:boolean; itemBonus:0|1 }
const normalize=(s:string)=>s.toLowerCase().trim().replace(/[’‘]/g,"'").replace(/\s+/g,' ');
export function toolkitKind(name:string):Omit<ToolkitAccess,'worn'>|undefined{
 const n=normalize(name);
 const rules: Array<[ToolkitFamily,RegExp,RegExp]>=[
  ['medicine',/^healer's (?:toolkit|tools)(?: \(expanded\))?$|^expanded healer's (?:toolkit|tools)$/,/expanded/],
  ['repair',/^repair (?:toolkit|kit)(?: \(superb\))?$|^superb repair (?:toolkit|kit)$/,/superb/],
  ['thievery',/^thieves' (?:toolkit|tools)(?: \(infiltrator\))?$|^infiltrator thieves' (?:toolkit|tools)$/,/infiltrator/],
 ];
 for(const [family,pattern,quality] of rules)if(pattern.test(n))return {family,name,itemBonus:quality.test(n)?1:0};
}
export function itemToolkit(item:InventoryItem){
 const record=item.compendiumId?lookupEquipment(item.compendiumId):undefined;
 if(item.compendiumId&&!record)return;
 return toolkitKind(record?.n??item.name);
}
export function availableToolkits(pc:Pick<CharacterSheet,'inventory'|'equipment'>):ToolkitAccess[]{
 if(pc.inventory!==undefined)return pc.inventory.flatMap(item=>{
   const toolkit=itemToolkit(item);
   return toolkit&&item.location==='carried'&&!item.containerId&&!item.itemCondition&&item.quantity>0?[{...toolkit,worn:!!item.wornToolkit}]:[];
 });
 // Legacy equipment strings describe carried kits. Assume worn until migrated.
 return (pc.equipment??[]).flatMap(name=>{
   const toolkit=toolkitKind(name);
   return toolkit?[{...toolkit,worn:true}]:[];
 });
}
export function bestToolkit(kits:readonly ToolkitAccess[],family:ToolkitFamily,options:{wornOnly?:boolean;freeHands?:number}={}):ToolkitAccess|undefined{
 return kits.filter(k=>k.family===family&&(!options.wornOnly||k.worn)&&(options.freeHands===undefined||options.freeHands>=(k.worn?1:2)))
  .sort((a,b)=>b.itemBonus-a.itemBonus||Number(b.worn)-Number(a.worn))[0];
}
export function toolkitBonus(kit:ToolkitAccess,existingItemBonus=0){
 return Math.max(0,kit.itemBonus-Math.max(0,existingItemBonus));
}
export function shieldRepairLevel(shield:ShieldProfile):number|undefined{
 const id=shield.ownedItem?.compendiumId??shield.compendiumId;
 const record=id?lookupEquipment(id):lookupEquipmentByName(shield.name,'shield');
 if(!record||record.type!=='shield')return;
 return Math.max(record.l,shield.ownedItem?.minorReinforcingRune?4:0);
}
export function repairDelta(rank:ProficiencyRank,degree:DegreeOfSuccess,hardness:number,criticalFailureDamage=0){
 const steps=rank/2;
 if(degree==='criticalSuccess')return 10+10*steps;
 if(degree==='success')return 5+5*steps;
 if(degree==='criticalFailure')return -Math.max(0,criticalFailureDamage-hardness);
 return 0;
}
