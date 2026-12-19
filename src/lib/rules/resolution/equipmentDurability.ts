/** Temporary restoration of functionality is not HP restoration. All durable
 * equipment should share this lifecycle, whether damage comes from blocking,
 * corrosive effects or failed repair. */
export interface EquipmentDurability {
 currentHp:number;
 maxHp:number;
 brokenThreshold?:number;
 temporaryPatch?:true;
}
export const equipmentBroken=(item:EquipmentDurability)=>item.currentHp<=(item.brokenThreshold??Math.floor(item.maxHp/2));
export const equipmentPatched=(item:EquipmentDurability)=>item.temporaryPatch===true&&item.currentHp>0&&equipmentBroken(item);
export const equipmentUsable=(item:EquipmentDurability)=>!equipmentBroken(item)||equipmentPatched(item);
export const canPatchEquipment=(item:EquipmentDurability)=>item.currentHp>0&&equipmentBroken(item)&&!equipmentPatched(item);
export function patchEquipment<T extends EquipmentDurability>(item:T):T {
 if(!canPatchEquipment(item))throw Error('Equipment cannot be patched');
 return {...item,temporaryPatch:true};
}
export function settleEquipmentHp<T extends EquipmentDurability>(item:T,hp:number):T {
 const next={...item,currentHp:Math.max(0,Math.min(item.maxHp,hp))};
 if(next.currentHp<item.currentHp||!equipmentPatched(next))delete next.temporaryPatch;
 return next;
}
