import type {AttributeKey,WeaponGroup} from './core';
import type {ConditionInstance,ConditionName} from './combat';

export interface DamageComponent { formula: string; type: string; category?: string; /** The condition a creature has for as long as it takes this persistent damage, and the on-hit entry that says so. */ whilePersistent?: {name:'Clumsy'|'Enfeebled'|'Stupefied';value:number;entry:string} }
export interface PersistentDamageComponent extends DamageComponent { persistentMultiplier?: 0.5 | 2; /** It ignores the target's resistance to its own type. */ ignoresResistance?: true; /** Status Speed penalty while this persistent damage lasts. */ speedPenaltyFt?: number; /** Removing the embedded material by Interact lowers the ongoing recovery DC. */ recoveryInteract?:true; expiresWithCondition?:ConditionInstance['expiresWithCondition']; counteractTarget?:ConditionInstance['counteractTarget'] }
export interface DamagePacket { amount: number; type: string; precision?: number; /** Traits of this damage alone, such as holy. */ tags?:readonly string[]; defenseAlternative?:import('../../lib/rules/resolution/damage').ComponentDefenseAlternative }

/** Actual weapon attempts, not the shared multiple attack penalty counter. */
export interface TurnWeaponAttempt {
 id:string;
 turnId:string;
 weaponId:string;
 targetId:string;
 outcome:'criticalSuccess'|'success'|'failure'|'criticalFailure';
 /** Exact other melee weapon intensified by Twofold Tine at this attempt. */
 twofoldTineWeaponId?:string;
}
export interface WeaponAttack {
  /** Stable published equipment identity, independent of display name. */
  equipmentSourceId?: string;
  /** Explicit larger personal weapon selected by a native Giant Instinct build. */
  titanMaulerOversized?:true;
  /** Temporary Animal Instinct Strike; never a held piece of equipment. */
  bestialRageAttack?:true;
  /** An attack that exists only inside one action (Oversized Throw's boulder); never held or Struck with otherwise. */
  onlyForAction?:string;
  /** Explicitly closed source inventories; absent fields are unknown. */
  damageSourceInventory?: {materials?: string[]; propertyRunesKnown?: true};
  /** Explicit item level from the originating equipment record/export, not actor level. */
  sourceItemLevel?: number;
  /** Published additional strike damage and on-hit effect names. */
  damageComponents?: DamageComponent[];
  attackEffects?: string[];
  id: string;
  name: string;
  group: WeaponGroup;
  /** Explicit weapon proficiency category; absent on older or opaque imports. */
  weaponCategory?: 'simple'|'martial'|'advanced'|'unarmed';
  attackBonus: number;
  /** Potency rune item bonus, tracked separately from proficiency and ability. */
  potency?: number;
  /** Explicit striking rune tier, independent of inherent damage dice. */
  striking?: 0|1|2|3;
  attackAttribute?: AttributeKey;
  /** Part of a hazard's routine: no multiple attack penalty, and never the same creature twice in a turn. */
  hazardRoutine?: true;
  /** Required hands for holding and attacking (bows occupy one hand but need a second to fire). */
  handsRequired?:0|1|2;
  attackHands?:0|1|2;
  damageDice: number;
  damageDie: number;
  damageBonus: number;
  damageType: string;
  propertyRunes: Array<{ name: string; metalTargetFormula?: string; damageFormula?: string; damageType?: string; onCritCondition?: ConditionName; grantedBy?:'champion-blessing' }>;
  isRanged: boolean;
  rangeIncrementFt?: number;
  reachFt: number;
  reload: number; // 0, 1, or 2
  loaded?: boolean;
  /** Completed Interact steps of a multi-action reload; unloaded until finished. */
  reloadProgress?: number;
  /** Misfired: it cannot fire or be reloaded until an Interact clears it. */
  jammed?: true;
  /** Combination weapons: the form it is not in now (see combinationWeapons.ts). */
  otherForm?:Pick<WeaponAttack,'group'|'isRanged'|'rangeIncrementFt'|'reachFt'|'reload'|'damageDie'|'damageType'|'traits'|'attackAttribute'|'attackBonus'|'damageBonus'>;
  /** An alchemical bomb poured into the loaded shot (Alchemical Shot). */
  bombMix?: { name: string; damageType: string; dice: number };
  /** An injury poison applied to this weapon (or its ammunition): the poison's
   * equipment id and any additive mixed into it. Spent by the next Strike that
   * hits, or wasted on a critical failure. */
  appliedPoison?: { equipmentId: string; additive?: string; tenacious?: true };
  traits: string[];
  /** Stance attack (e.g. a monk's tiger claw): usable only while in this stance. */
  requiresStance?: string;
  /** The haft of this other weapon, usable in Haft Striker Stance. */
  haftOf?: string;
  requiresBeastkinHybrid?:boolean;
  /** Persistent damage dealt on a critical hit that deals damage (Tiger Stance bleed). */
  critPersistentDamage?: { formula: string; type: string };
}

export type ItemCarryState = 'held' | 'worn' | 'stowed' | 'dropped';

export type InventoryItemCategory =
  | 'weapon'
  | 'armor'
  | 'shield'
  | 'worn'
  | 'held'
  | 'consumable'
  | 'adventuring'
  | 'container'
  | 'other';

/** Structured PF2e inventory record tracking carry state, hands used, worn slot, bulk, and daily investment (attunement). */
export interface InventoryItemEntry {
  /** Physical weapon hosting one talisman dose or spellheart. Not an active effect. */
  affixedToWeaponId?:string;
  /** Inventory entry of the armor hosting one talisman dose or spellheart. */
  affixedToArmorId?:string;
  /** Physical attachment to a specifically owned companion; not a second item. */
  affixedToCompanionId?:string;
  id: string;
  name: string;
  quantity: number;
  category: InventoryItemCategory;
  carryState: ItemCarryState;
  /** Hands used while held (0 for unarmed/free, 1 for 1H, 2 for 2H). */
  hands?: 0 | 1 | 2;
  /** Body usage slot for worn items (e.g. "worn armor", "worn cloak", "worn eyewear", "worn"). */
  wornSlot?: string;
  /** Whether the character has invested (attuned) this magic item for the day (max 10/day). */
  invested?: boolean;
  /** Whether this item supports or requires PF2e daily investment (attunement). */
  investable?: boolean;
  /** Bulk per unit: 0 = negligible (-), 0.1 = Light (L), 1+ = Bulk. */
  bulk?: number;
  itemLevel?: number;
  priceGp?: number;
  traits?: string[];
  /** Pinned published equipment compendium ID, when resolved. */
  equipmentSourceId?: string;
  /** The form this exact item was made in, such as the energy a charm resists. */
  madeFor?: string;
  /** Matching runtime worn-item rule catalog ID, when applicable. */
  wornRuleSourceId?: string;
  /** Linked WeaponAttack ID on CharacterSheet.weapons, when this entry represents a weapon. */
  linkedWeaponId?: string;
  /** Exact container instance containing this stowed item. For a held linked
   * drink stack, one dose is in hand and the remainder is in this container. */
  containerId?:string;
  /** Physical Wayfinder instance containing this aeon stone. */
  aeonSocketId?:string;
  /** Explicit Bulk observation, rather than a legacy display fallback. */
  bulkVerified?:boolean;
  /** True when this entry represents CharacterSheet.shield. */
  linkedShield?: boolean;
  /** A second shield, not in use now, with its own Hit Points. */
  spareShield?: import('./characters').ShieldProfile;
  /** Fundamental and property runes etched on this specific armor instance; missing means unknown. */
  armorRunes?: {potency:0|1|2|3;resilient:0|1|2|3;property?:string[]};
  /** Weapon runes etched on a worn rune carrier such as Handwraps of Mighty Blows. */
  weaponRunes?: {potency:0|1|2|3;striking:0|1|2|3;property?:string[]};
  /** Linked ConsumableItem ID on CharacterSheet.consumables, when this entry represents a consumable. */
  linkedConsumableId?: string;
  notes?: string;
}

