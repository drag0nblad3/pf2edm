import type { Combatant, DegreeOfSuccess, WeaponAttack } from '../types/pf2e';
import { availableHands, weaponHands } from './playerRules';

export function classFeatFlourish(key: string | undefined, traits: readonly string[] = []): boolean {
  return ['sudden_charge','hunted_shot','flurry_of_blows','vicious_swing','slam_down'].includes(key ?? '') ||
    traits.some(t => t.toLowerCase() === 'flourish');
}
export function damagingStrikeEffect(damage: number, immunities: readonly string[] = [], fear = false): boolean {
  return damage > 0 && (!fear || !immunities.some(t => ['fear','mental','emotion','frightened'].includes(t.toLowerCase())));
}
const sizes = ['tiny','small','medium','large','huge','gargantuan'];
/** Null indicates no legal follow-up Trip with the chosen weapon/free hand.
 * A two-handed weapon waives the free-hand requirement, not reach or size limits.
 */
export function slamDownTripTraits(actor: Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'freeHands'|'size'|'skillRanks'|'feats'>,
  weapon: WeaponAttack, targetSize: string | undefined, distance: number): string[] | null {
  if (weapon.isRanged || (actor.skillRanks?.athletics ?? 0) < 2) return null;
  const tripWeapon = weapon.traits.some(t => t.toLowerCase() === 'trip');
  if (distance > (tripWeapon ? weapon.reachFt : 5)) return null;
  if (!tripWeapon && weaponHands(weapon) !== 2 && availableHands(actor) < 1) return null;
  const a = sizes.indexOf((actor.size ?? 'medium').toLowerCase());
  const b = sizes.indexOf((targetSize ?? 'medium').toLowerCase());
  const titan = actor.feats?.some(f => f.name.toLowerCase() === 'titan wrestler');
  const limit = titan ? ((actor.skillRanks?.athletics ?? 0) >= 8 ? 3 : 2) : 1;
  if (a >= 0 && b >= 0 && b - a > limit) return null;
  return tripWeapon ? weapon.traits : [];
}
export function exactingMapIncrement(degree: DegreeOfSuccess): number { return degree === 'failure' ? 0 : 1; }
