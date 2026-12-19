import type { Combatant, DailyResources } from '../../../types/pf2e';
import type { NumericModifier } from '../resolution/modifiers';
import { hasCondition } from '../combat/conditionState';
import {ownsMedicDedication} from '../imports/archetypeRecovery';
import {wornImpulseAttackBonus} from './wornResistanceEquipment';
import { marshalAuraRadiusFt, marshalStanceAuraCondition } from './marshalFollowups';

/**
 * Combat and recovery effects of archetype dedications that need live state:
 * the dedication Rage AC penalty, Medic healing, and the Marshal's aura.
 * Rules text: Foundry PF2e feats Barbarian Dedication (WVU0c8rgcpGSRqSi),
 * Medic Dedication (MJg24e9fJd7OASvF), Marshal Dedication (MYzRfNExDYp25rro).
 */

type FeatOwner = { feats?: ReadonlyArray<{ name: string }> };
const hasFeat = (c: FeatOwner, name: string) => (c.feats ?? []).some((f) => f.name.trim().toLowerCase() === name.toLowerCase());

/** Barbarian Dedication: "While raging, you take a –1 penalty to AC." Barbarians themselves don't. */
export function dedicationRageAcModifier(c: Pick<Combatant, 'conditions' | 'className' | 'feats'>): NumericModifier {
  const applies = hasCondition(c as Combatant, 'Raging') && c.className?.trim().toLowerCase() !== 'barbarian' && hasFeat(c, 'Barbarian Dedication');
  return { source: 'Rage (Barbarian Dedication)', type: 'untyped', value: applies ? -1 : 0 };
}

/** Medic Dedication: +5 HP at DC 20, +10 at DC 30, +15 at DC 40 on a successful Battle Medicine or Treat Wounds. */
export function medicHealingBonus(medic: Pick<Combatant,'feats'|'level'>, dc: number): number {
  if (!ownsMedicDedication(medic)) return 0;
  return dc >= 40 ? 15 : dc >= 30 ? 10 : dc >= 20 ? 5 : 0;
}

/** A trusted campaign time is available in authored encounters. Never
 * manufacture elapsed hours from the number of encounters played. */
const validMedicTime=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=Number.MAX_SAFE_INTEGER-3600;
export function medicImmunityOverrideAvailable(medic: Pick<Combatant, 'level' | 'feats' | 'daily' | 'skillRanks' | 'medicOverrideUsedThisEncounter'>,nowSeconds?:number): boolean {
  if (!ownsMedicDedication(medic)) return false;
  const spent=medic.medicOverrideUsedThisEncounter||medic.daily?.medicOverrideUsed||medic.daily?.medicOverrideReadyAtSeconds!==undefined;
  if(!spent)return true;
  if((medic.skillRanks?.medicine??0)<6)return false;
  const ready=medic.daily?.medicOverrideReadyAtSeconds;
  // Old saves or standalone encounters without trusted time cannot certify
  // that an hour passed; keep the use spent until daily preparations.
  return validMedicTime(nowSeconds)&&validMedicTime(ready)&&nowSeconds>=ready;
}
export function spendMedicImmunityOverride<T extends Pick<Combatant, 'daily' | 'medicOverrideUsedThisEncounter'>>(medic: T,nowSeconds?:number): T {
  const daily={...(medic.daily??{}),medicOverrideUsed:true} as DailyResources;
  if(validMedicTime(nowSeconds))daily.medicOverrideReadyAtSeconds=nowSeconds+3600;
  else delete daily.medicOverrideReadyAtSeconds;
  return {...medic,medicOverrideUsedThisEncounter:true,daily};
}

/** Marshal's aura: 15-foot emanation, +1 status bonus to saves against fear for you and allies. */
export const MARSHAL_AURA_RADIUS_FT = 15;
export function isMarshal(c: Pick<Combatant, 'side' | 'defeated' | 'feats'>): boolean {
  return c.side === 'pc' && !c.defeated && hasFeat(c, 'Marshal Dedication');
}

/** Derive the aura from current positions, like the Bless aura: never stored as a lasting buff. */
export function withMarshalAura(c: Combatant, all: readonly Combatant[], inAura: (source: Combatant, radiusFt: number) => boolean): Combatant {
  if (c.side !== 'pc' || c.defeated || hasCondition(c, 'Marshal Aura')) return c;
  const source = all.find((a) => isMarshal(a) && (a.id === c.id || inAura(a, marshalAuraRadiusFt(a))));
  if (!source) return c;
  const stanceAura = marshalStanceAuraCondition(source, source.id === c.id);
  const next = [...c.conditions, { name: 'Marshal Aura' as const, sourceId: source.id }];
  if (stanceAura) next.push(stanceAura);
  return { ...c, conditions: next };
}

// ---------------------------------------------------------------------------
// Class features gained through a dedication. Each check accepts the class
// itself or the ability granted by its dedication, so the same combat rules run.
// ---------------------------------------------------------------------------

type FeatureOwner = { className?: string; feats?: ReadonlyArray<{ name: string }> };
const isClass = (c: FeatureOwner, name: string) => c.className?.trim().toLowerCase() === name;

/** Surprise Attack (rogue class feature; Rogue Dedication grants it). */
export function hasSurpriseAttack(c: FeatureOwner): boolean {
  return isClass(c, 'rogue') || hasFeat(c, 'Surprise Attack');
}
/** Hunt Prey (ranger; Ranger and Bounty Hunter Dedications grant it). Hunter's edge stays ranger-only. */
export function hasHuntPrey(c: FeatureOwner): boolean {
  return isClass(c, 'ranger') || hasFeat(c, 'Hunt Prey');
}
/** Barbarian Dedication: you have an instinct but none of its abilities, so Rage adds the base +2 only. */
export function rageInstinctText(c: FeatureOwner & { playerSubclass?: string; playerSpecials?: readonly string[] }): string {
  return isClass(c, 'barbarian') ? [c.playerSubclass ?? '', ...(c.playerSpecials ?? [])].join(' ') : '';
}
/** Panache and Stylish Combatant (swashbuckler; Swashbuckler Dedication grants both). */
export function hasPanache(c: FeatureOwner): boolean {
  return isClass(c, 'swashbuckler') || hasFeat(c, 'Panache');
}
/** Stylish Combatant: +1 to bravado skill checks; the class's later increase isn't part of the dedication. */
export function stylishCombatantBonus(c: FeatureOwner & { level: number }, classBonus: (level: number) => number): number {
  if (isClass(c, 'swashbuckler')) return classBonus(c.level);
  return hasFeat(c, 'Stylish Combatant') ? 1 : 0;
}
/** Panache speed: Stylish Combatant gives +5 feet; Vivacious Speed (class only) raises it. */
export function panacheSpeed(c: FeatureOwner & { level: number }, classSpeed: (level: number) => number): number {
  return isClass(c, 'swashbuckler') ? classSpeed(c.level) : hasFeat(c, 'Stylish Combatant') ? 5 : 0;
}
/** Elemental Blast through Kineticist Dedication. */
export function hasDedicationBlast(c: FeatureOwner): boolean {
  return !isClass(c, 'kineticist') && hasFeat(c, 'Kineticist Dedication') && hasFeat(c, 'Elemental Blast');
}
/** Dedication blast: 1 die, +1 per Improved Elemental Blast (max 4). The class scales by level. */
export function elementalBlastDice(c: FeatureOwner & { level: number }, classDice: (level: number) => number): number {
  if (isClass(c, 'kineticist')) return classDice(c.level);
  const improved = (c.feats ?? []).filter((f) => f.name.trim().toLowerCase() === 'improved elemental blast').length;
  return Math.min(4, 1 + improved);
}
/** Dedication impulse attack: trained (level + 2) plus Constitution. The class uses its class DC. */
export function impulseAttackModifier(c: FeatureOwner & { level: number; classDC?: number; conMod?: number } & Partial<Pick<Combatant,'side'|'masterCombatantId'|'carriedItems'|'heldItemHands'>>): number | undefined {
  const base=isClass(c,'kineticist')?(c.classDC===undefined?undefined:c.classDC-10):hasDedicationBlast(c)?c.level+2+(c.conMod??0):undefined;
  return base===undefined?undefined:base+wornImpulseAttackBonus(c);
}
