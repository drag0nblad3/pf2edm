import type { WeaponAttack } from '../types/pf2e';
export type RuneTier = 0 | 1 | 2 | 3;
export function runeTier(value: unknown): RuneTier {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 3) return value as RuneTier;
  return 0;
}
export function namedRuneTier(value: unknown, kind: 'striking' | 'resilient'): RuneTier {
  if (typeof value === 'number') return runeTier(value);
  if (typeof value !== 'string') return 0;
  const s = value.toLowerCase();
  if (!s.includes(kind)) return 0;
  return s.includes('major') ? 3 : s.includes('greater') ? 2 : 1;
}
export function weaponPotency(weapon: WeaponAttack): RuneTier {
  return weapon.potencyRune === undefined ? runeTier(Number(weapon.name.match(/^\s*\+([1-3])\b/)?.[1])) : runeTier(weapon.potencyRune);
}
export function weaponStriking(weapon: WeaponAttack): RuneTier {
  // Extra dice in legacy sheets might have come from the old automatic progression.
  // Do not manufacture transferable runes from a damage total.
  return weapon.strikingRune === undefined ? namedRuneTier(weapon.name,'striking') : runeTier(weapon.strikingRune);
}
export function baseWeaponName(name: string): string {
  return name.trim().replace(/^\+[1-3]\s+/i,'').replace(/\b(?:(?:major|greater)\s+)?striking\s+/gi,'').trim().toLowerCase();
}
