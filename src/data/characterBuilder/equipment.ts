import type { WeaponCatalogItem, ArmorCatalogItem, ShieldCatalogItem } from './types';

export const WEAPON_CATALOG: WeaponCatalogItem[] = [
  { id: 'longsword', category: 'martial', name: 'Longsword', group: 'sword', die: 8, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Versatile P'], hands: 1 },
  { id: 'greatsword', category: 'martial', name: 'Greatsword', group: 'sword', die: 12, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Versatile P'], hands: 2 },
  { id: 'rapier', category: 'martial', name: 'Rapier', group: 'sword', die: 6, damageType: 'piercing', isRanged: false, reachFt: 5, reload: 0, traits: ['Deadly d8', 'Disarm', 'Finesse'], hands: 1 },
  { id: 'scimitar', category: 'martial', name: 'Scimitar', group: 'sword', die: 6, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Forceful', 'Sweep'], hands: 1 },
  { id: 'shortsword', category: 'martial', name: 'Shortsword', group: 'sword', die: 6, damageType: 'piercing', isRanged: false, reachFt: 5, reload: 0, traits: ['Agile', 'Finesse', 'Versatile S'], hands: 1 },
  { id: 'halberd', category: 'martial', name: 'Halberd', group: 'polearm', die: 10, damageType: 'piercing', isRanged: false, reachFt: 10, reload: 0, traits: ['Reach', 'Versatile S'], hands: 2 },
  { id: 'battleaxe', category: 'martial', name: 'Battle Axe', group: 'axe', die: 8, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Sweep'], hands: 1 },
  { id: 'warhammer', category: 'martial', name: 'Warhammer', group: 'hammer', die: 8, damageType: 'bludgeoning', isRanged: false, reachFt: 5, reload: 0, traits: ['Shove'], hands: 1 },
  { id: 'dagger', category: 'simple', name: 'Dagger', group: 'knife', die: 4, damageType: 'piercing', isRanged: false, reachFt: 5, reload: 0, traits: ['Agile', 'Finesse', 'Thrown 10 ft', 'Versatile S'], hands: 1 },
  { id: 'mace', category: 'simple', name: 'Mace', group: 'club', die: 6, damageType: 'bludgeoning', isRanged: false, reachFt: 5, reload: 0, traits: ['Shove'], hands: 1 },
  { id: 'staff', category: 'simple', name: 'Staff', group: 'club', die: 4, damageType: 'bludgeoning', isRanged: false, reachFt: 5, reload: 0, traits: ['Monk', 'Two-Hand d8'], hands: 1 },
  { id: 'fist', category: 'unarmed', name: 'Unarmed Strike', group: 'brawling', die: 4, damageType: 'bludgeoning', isRanged: false, reachFt: 5, reload: 0, traits: ['Agile', 'Finesse', 'Unarmed'], hands: 1 },
  { id: 'shortbow', category: 'martial', name: 'Shortbow', group: 'bow', die: 6, damageType: 'piercing', isRanged: true, rangeIncrementFt: 60, reachFt: 5, reload: 0, traits: ['Deadly d10'], hands: 2 },
  { id: 'longbow', category: 'martial', name: 'Longbow', group: 'bow', die: 8, damageType: 'piercing', isRanged: true, rangeIncrementFt: 100, reachFt: 5, reload: 0, traits: ['Deadly d10', 'Volley 30 ft'], hands: 2 },
  { id: 'crossbow', category: 'simple', name: 'Crossbow', group: 'crossbow', die: 8, damageType: 'piercing', isRanged: true, rangeIncrementFt: 120, reachFt: 5, reload: 1, traits: ['Reload 1'], hands: 2 },
];

export const ARMOR_CATALOG: ArmorCatalogItem[] = [
  { id: 'unarmored', name: 'Unarmored', category: 'unarmored', acBonus: 0, dexCap: 10 },
  { id: 'explorers_clothing', name: "Explorer's Clothing", category: 'unarmored', acBonus: 0, dexCap: 5 },
  { id: 'leather', name: 'Leather Armor', category: 'light', acBonus: 1, dexCap: 4 },
  { id: 'studded_leather', name: 'Studded Leather', category: 'light', acBonus: 2, dexCap: 3 },
  { id: 'chain_shirt', name: 'Chain Shirt', category: 'light', acBonus: 2, dexCap: 3 },
  { id: 'hide', name: 'Hide Armor', category: 'medium', acBonus: 3, dexCap: 2 },
  { id: 'breastplate', name: 'Breastplate', category: 'medium', acBonus: 4, dexCap: 1 },
  { id: 'half_plate', name: 'Half Plate', category: 'heavy', acBonus: 5, dexCap: 1 },
  { id: 'full_plate', name: 'Full Plate', category: 'heavy', acBonus: 6, dexCap: 0 },
];

export const SHIELD_CATALOG: ShieldCatalogItem[] = [
  { id: 'none', name: 'No Shield', acBonus: 0, hardness: 0, maxHp: 0 },
  { id: 'buckler', name: 'Buckler', acBonus: 1, hardness: 3, maxHp: 6 },
  { id: 'wooden_shield', name: 'Wooden Shield', acBonus: 2, hardness: 3, maxHp: 12 },
  { id: 'steel_shield', name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20 },
  { id: 'tower_shield', name: 'Tower Shield', acBonus: 2, hardness: 5, maxHp: 20 },
];
