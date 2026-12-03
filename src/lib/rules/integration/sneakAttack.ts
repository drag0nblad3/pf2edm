import type {WeaponAttack} from '../../../types/pf2e';

/** Player Sneak Attack (and feats inheriting its weapon predicate).
 * A ranged thrown Strike still requires agile or finesse; other ranged
 * weapon Strikes qualify. This is not the monster ability predicate. */
export function sneakAttackWeaponEligible(weapon:WeaponAttack):boolean {
 const traits=weapon.traits.map(t=>t.trim().toLowerCase());
 const agileOrFinesse=traits.includes('agile')||traits.includes('finesse');
 const thrown=traits.some(t=>/^thrown(?: |-|$)/.test(t));
 return agileOrFinesse||weapon.isRanged&&!thrown;
}
