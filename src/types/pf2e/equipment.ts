import type { AttributeKey, WeaponGroup } from './core';
import type { ConditionName } from './combat';

export interface DamageComponent { formula: string; type: string; category?: string }
export interface DamagePacket { amount: number; type: string; precision?: number }

/** Actual weapon attempts, not the shared multiple attack penalty counter. */
export interface TurnWeaponAttempt {
 id:string;
 turnId:string;
 weaponId:string;
 targetId:string;
 outcome:'criticalSuccess'|'success'|'failure'|'criticalFailure';
}
export interface WeaponAttack {
  /** Stable published equipment identity, independent of display name. */
  equipmentSourceId?: string;
  /** Explicit larger personal weapon selected by a native Giant Instinct build. */
  titanMaulerOversized?:true;
  /** Temporary Animal Instinct Strike; never a held piece of equipment. */
  bestialRageAttack?:true;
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
  /** Required hands for holding and attacking (bows occupy one hand but need a second to fire). */
  handsRequired?:0|1|2;
  attackHands?:0|1|2;
  damageDice: number;
  damageDie: number;
  damageBonus: number;
  damageType: string;
  propertyRunes: Array<{ name: string; damageFormula?: string; damageType?: string; onCritCondition?: ConditionName }>;
  isRanged: boolean;
  rangeIncrementFt?: number;
  reachFt: number;
  reload: number; // 0, 1, or 2
  loaded?: boolean;
  traits: string[];
  /** Stance attack (e.g. a monk's tiger claw): usable only while in this stance. */
  requiresStance?: string;
  requiresBeastkinHybrid?:boolean;
  /** Persistent damage dealt on a critical hit that deals damage (Tiger Stance bleed). */
  critPersistentDamage?: { formula: string; type: string };
}
