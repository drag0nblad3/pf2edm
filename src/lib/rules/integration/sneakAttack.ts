import type {WeaponAttack} from '../../../types/pf2e';

/** Shared weapon predicate for Sneak Attack, Sly Striker, and Devise a
 * Stratagem. The pinned equipment archive distinguishes a ranged weapon
 * with bare "thrown" from a melee weapon with a distance-bearing thrown
 * trait (e.g. "thrown-20"). The latter still requires agile or finesse
 * in ranged mode. Do not infer categories from weapon names. */
export function sneakAttackWeaponEligible(weapon:WeaponAttack):boolean {
 const traits=weapon.traits.map(t=>t.trim().toLowerCase());
 const agileOrFinesse=traits.includes('agile')||traits.includes('finesse');
 const thrownMelee=traits.some(t=>/^thrown(?:-|\s+)\d+(?:\s*(?:ft\.?|feet))?$/.test(t));
 return agileOrFinesse||weapon.isRanged&&!thrownMelee;
}
