import type { ConditionInstance, WeaponAttack } from '../types/pf2e';

export function runicWeaponTier(rank: number): number {
  return rank >= 9 ? 3 : rank >= 6 ? 2 : 1;
}

export function isRunicWeaponTarget(weapon: WeaponAttack): boolean {
  return !weapon.traits.some(t => /unarmed/i.test(t));
}

export function runicWeaponBonus(weapon: WeaponAttack, conditions: ConditionInstance[]): { attack: number; dice: number } {
  const tier = Math.max(0, ...conditions.filter(c => c.name === 'Runic Weapon' && c.weaponId === weapon.id).map(c => c.value ?? 1));
  if (!tier || !isRunicWeaponTarget(weapon)) return { attack: 0, dice: weapon.damageDice };
  // Existing imported/builder weapons encode potency in the display label.
  const potency = Number(weapon.name.trim().match(/^\+([1-3])\b/)?.[1] ?? 0);
  return { attack: Math.max(0, tier - potency), dice: Math.max(weapon.damageDice, tier + 1) };
}

export function magicShieldHardness(rank: number): number {
  return 5 + 5 * Math.floor((Math.max(1, rank) - 1) / 2);
}

export function shieldBlockReduction(damage: number, hardness: number): number {
  return Math.max(0, damage - Math.max(0, hardness));
}
