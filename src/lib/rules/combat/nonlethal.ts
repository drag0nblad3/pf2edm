import type { WeaponAttack } from '../../../types/pf2e';
export function nativeNonlethal(weapon:Pick<WeaponAttack,'traits'>):boolean{return weapon.traits.some(t=>t.trim().toLowerCase()==='nonlethal');}
/** Reversing the weapon's normal lethality costs -2 circumstance. */
export function strikeLethality(weapon:Pick<WeaponAttack,'traits'>,requested?:boolean){
 const natural=nativeNonlethal(weapon),nonlethal=requested??natural;
 return {nonlethal,penalty:nonlethal===natural?0:-2};
}
