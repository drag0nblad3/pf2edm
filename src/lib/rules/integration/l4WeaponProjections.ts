import type { Combatant, WeaponAttack } from '../../../types/pf2e';
import { ownsReviewedClassFeat } from '../imports/reviewedClassFeatOwnership';
import { activeClassStance } from '../../earlyClassFeatures';
import { twistingTreeGrip } from './magusTwistingTree';
import { exclusiveScopedEffect } from '../effects/sourceScopedEffects';
import { GHOST_WRANGLER_SOURCE } from '../combat/classFeatPassives';
import { isDniFeat } from '../../compendium/contentDni';

/** Leaf-only weapon projection and Strike extra-dice helpers for L1–L4 class
 * feats, avoiding ESM circular imports with action/debit modules. */
export const PROUD_NAIL_ACTION = 'feats:YHeKwgJq1zkdcV0p';
export const GHOSTLY_RESONANCE_SOURCE = 'feats:SSIZw4J3SDluv6Eh';
export const PRAYER_TOUCHED_WEAPON_SOURCE = 'feats:2qR4QAgJVArv63Z2';
const TAUNT_SOURCE = 'actions:4DYFJ4TUsNkgFBDb';
const ARCANE_FISTS = { source: 'feats:L5nSP8CkHWSLp2vV', name: 'Arcane Fists', className: 'magus', level: 1 };
const STUDENT_OF_THE_STAFF = { source: 'feats:3R9l2t1ycN8iwmdU', name: 'Student of the Staff', className: 'magus', level: 4 };
const PROUD_NAIL = { source: 'feats:YHeKwgJq1zkdcV0p', name: 'Proud Nail', className: 'guardian', level: 4 };
const GHOSTLY_RESONANCE = { source: GHOSTLY_RESONANCE_SOURCE, name: 'Ghostly Resonance', className: 'runesmith', level: 4 };
const PRAYER_TOUCHED_CLERIC = { source: PRAYER_TOUCHED_WEAPON_SOURCE, name: 'Prayer-Touched Weapon', className: 'cleric', level: 4 };
const PRAYER_TOUCHED_ORACLE = { source: PRAYER_TOUCHED_WEAPON_SOURCE, name: 'Prayer-Touched Weapon', className: 'oracle', level: 4 };

const hasTrait = (traits: readonly string[], name: string) =>
  traits.some((t) => t.trim().toLowerCase() === name.toLowerCase());

/** Apply passive weapon-trait, die, and active scoped extra-damage upgrades for L1–L4 class feats. */
export function projectL4ClassWeapon(actor: Combatant, weapon: WeaponAttack): WeaponAttack {
  let out = weapon;
  const isUnarmed = hasTrait(out.traits, 'unarmed');
  const effects = actor.sourceScopedEffects ?? [];
  if (isUnarmed && ownsReviewedClassFeat(actor, ARCANE_FISTS, true)) {
    const isFist = out.name.trim().toLowerCase() === 'fist';
    const traits = hasTrait(out.traits, 'arcane') ? out.traits : [...out.traits, 'Arcane'];
    out = { ...out, traits, ...(isFist ? { damageDie: Math.max(6, out.damageDie) } : {}) };
  }
  if (
    ownsReviewedClassFeat(actor, STUDENT_OF_THE_STAFF, true) &&
    twistingTreeGrip(actor, out) &&
    activeClassStance(actor) === 'Arcane Cascade' &&
    !out.traits.some((t) => /^deadly\b/i.test(t.trim()))
  ) {
    out = { ...out, traits: [...out.traits, 'Deadly d6'] };
  }
  if (
    isUnarmed &&
    out.name.trim().toLowerCase() === 'fist' &&
    exclusiveScopedEffect(effects, actor.id, GHOST_WRANGLER_SOURCE) &&
    !hasTrait(out.traits, 'ghost touch')
  ) {
    out = { ...out, traits: [...out.traits, 'Ghost Touch'] };
  }
  const ghostMark = exclusiveScopedEffect(effects, actor.id, GHOSTLY_RESONANCE_SOURCE);
  if (
    ghostMark &&
    !hasTrait(out.traits, 'ghost touch') &&
    ownsReviewedClassFeat(actor, GHOSTLY_RESONANCE, true) &&
    (ghostMark.option === out.id || (isUnarmed && ghostMark.option === 'unarmed'))
  ) {
    out = { ...out, traits: [...out.traits, 'Ghost Touch'] };
  }
  const prayerMark = exclusiveScopedEffect(effects, actor.id, PRAYER_TOUCHED_WEAPON_SOURCE);
  if (
    prayerMark &&
    (prayerMark.option === 'vitality' || prayerMark.option === 'void') &&
    (prayerMark.targetId === actor.id || prayerMark.targetId === out.id) &&
    (ownsReviewedClassFeat(actor, PRAYER_TOUCHED_CLERIC, true) || ownsReviewedClassFeat(actor, PRAYER_TOUCHED_ORACLE, true))
  ) {
    out = { ...out, damageComponents: [...(out.damageComponents ?? []), { formula: '1d6', type: prayerMark.option }] };
  }
  return out;
}

/** Whether this taunted enemy is Off-Guard to the guardian for ignoring the Taunt. */
export function ignoredTaunt(actor: Combatant, target: Combatant): boolean {
  const mark = exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, TAUNT_SOURCE);
  if (mark?.targetId !== target.id || mark.duration.kind!=='turns' || mark.duration.actorId!==actor.id || mark.duration.boundary!=='start' || mark.duration.remaining!==1 || !['auditory','visual','both'].includes(mark.option)) return false;
  const violated=target.conditions.some(c=>{
    if(c.name!=='Off-Guard'||c.sourceId!==actor.id||!c.applicationId||c.expiresAt!=='start'||c.expiresOnId!==target.id)return false;
    try{const identity=JSON.parse(c.applicationId);return Array.isArray(identity)&&identity.length===3&&identity[0]===TAUNT_SOURCE&&identity[1]===actor.id&&typeof identity[2]==='string'&&identity[2].length>0;}catch{return false;}
  });
  return violated;
}

/** Proud Nail extra weapon damage dice (1 / 2 at L10+ / 3 at L18+) against a taunted Off-Guard target. */
export function proudNailStrikeExtraDice(actor: Combatant, target: Combatant, actionId: string): number {
  if (actionId !== PROUD_NAIL_ACTION || isDniFeat(PROUD_NAIL.name, PROUD_NAIL.source)) return 0;
  if (!ownsReviewedClassFeat(actor, PROUD_NAIL, true)) return 0;
  if (!ignoredTaunt(actor, target)) return 0;
  return actor.level >= 18 ? 3 : actor.level >= 10 ? 2 : 1;
}
