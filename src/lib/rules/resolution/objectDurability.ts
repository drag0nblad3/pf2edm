/** Shared object durability arithmetic. Call after source-specific damage
 * type defenses, critical/precision immunity and target legality have
 * been resolved. Hardness applies once to an entire damage occurrence. */
export interface ObjectDurability {hp:number;maxHp:number;hardness:number;brokenThreshold:number}
export function resolveObjectDamage(object:ObjectDurability,amount:number,options:{ignoreHardness?:boolean;postHardnessDamage?:number;hardnessReduction?:number}={}){
 const {hp,maxHp,hardness,brokenThreshold}=object;
 if(![hp,maxHp,hardness,brokenThreshold,amount,options.hardnessReduction??0,...(options.postHardnessDamage===undefined?[]:[options.postHardnessDamage])].every(n=>Number.isSafeInteger(n)&&n>=0)||
  hp>maxHp||brokenThreshold>maxHp||maxHp===0)throw new RangeError('Invalid object durability');
 const prevented=options.ignoreHardness?0:Math.min(amount,Math.max(0,hardness-(options.hardnessReduction??0)));
 const damage=options.postHardnessDamage??amount-prevented;
 const remainingHp=Math.max(0,hp-damage);
 return {prevented,damage,hpLost:hp-remainingHp,object:{...object,hp:remainingHp},broken:remainingHp<=brokenThreshold,destroyed:remainingHp===0};
}
