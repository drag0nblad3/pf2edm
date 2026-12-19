import type { Combatant, DegreeOfSuccess } from '../../../types/pf2e';
import { isDniFeat } from '../../compendium/contentDni';
import { creatureDistanceFt } from '../combat/gridGeometry';
import { settleCombatConditionGrants } from './combatConditionGrants';
import { planCombatActionDebit, applyCombatActionDebit } from './combatActionDebit';
import { evaluateCheckDegree } from '../resolution/checks';
import type { ClassFeatSpec } from './classFeatsL4CoreFinish';

export const CORE_REST_FEAT_SPECS = {
  // Alchemist (7 remaining; Invigorating Elixir already landed in #1130)
  demolitionCharge: { id: 'feats:KCwXj3y7Nm4e3NbI', name: 'Demolition Charge', level: 2, classes: ['alchemist'] },
  fermentingLiquors: { id: 'feats:vEpM7qYZmBiwBiNT', name: 'Fermenting Liquors', level: 4, classes: ['alchemist'] },
  healingBomb: { id: 'feats:xXHwktc9SymSY8d6', name: 'Healing Bomb', level: 4, classes: ['alchemist'] },
  longshanksSlam: { id: 'feats:qhHSZ2vHsF3uwBCG', name: 'Longshanks Slam', level: 4, classes: ['alchemist'] },
  numbingSpiceExhalation: { id: 'feats:vsibRIwbWoG37tuC', name: 'Numbing Spice Exhalation', level: 4, classes: ['alchemist'] },
  tenaciousToxins: { id: 'feats:FdP21jbjHHGpHut1', name: 'Tenacious Toxins', level: 4, classes: ['alchemist'] },
  chemicalPurification: { id: 'feats:qFR5OddDBmhZe6nl', name: 'Chemical Purification', level: 4, classes: ['alchemist'] },
  // Barbarian (3 unique)
  oversizedThrow: { id: 'feats:tIE2umG4rQOxm8D8', name: 'Oversized Throw', level: 4, classes: ['barbarian'] },
  woundedRage: { id: 'feats:CLKlavik0540j5bl', name: 'Wounded Rage', level: 4, classes: ['barbarian'] },
  ghostWrangler: { id: 'feats:00OnDt8UEMwfoYWH', name: 'Ghost Wrangler', level: 4, classes: ['barbarian'] },
  // Bard (8 unique)
  bestialSnarling: { id: 'feats:nCmsylaV144Pr4TZ', name: 'Bestial Snarling', level: 2, classes: ['bard'] },
  doubleTake: { id: 'feats:Zgau1J17u6WOzNfV', name: 'Double Take', level: 2, classes: ['bard'] },
  combatReading: { id: 'feats:kqW6d3Dfk4nApd7y', name: 'Combat Reading', level: 4, classes: ['bard'] },
  inTune: { id: 'feats:6FCWkhOo9NqfLKqV', name: 'In Tune', level: 4, classes: ['bard'] },
  misdirectingComposition: { id: 'feats:0HoViOwAXOAb6uBy', name: 'Misdirecting Composition', level: 4, classes: ['bard'] },
  ritualResearcher: { id: 'feats:DUuCOQ9FiZf7vS5b', name: 'Ritual Researcher', level: 4, classes: ['bard'] },
  versatileSignature: { id: 'feats:toFhkS9QbObxg6cp', name: 'Versatile Signature', level: 4, classes: ['bard'] },
  zoophonicComposition: { id: 'feats:bVPsAMxvUsSPHC1D', name: 'Zoophonic Composition', level: 4, classes: ['bard'] },
  // Champion (6 unique; Cruelty handled in #1130 notes)
  oathOfTheAvenger: { id: 'feats:483yvMrNZFV3fiSo', name: 'Oath of the Avenger', level: 2, classes: ['champion'] },
  oathOfTheDefender: { id: 'feats:imBsp1Tg7KMut4Lf', name: 'Oath of the Defender', level: 2, classes: ['champion'] },
  oathOfTheSlayer: { id: 'feats:vUBMjoOiZiMzdc18', name: 'Oath of the Slayer', level: 2, classes: ['champion'] },
  vengefulOath: { id: 'feats:Fs9ZMHZNCBo7B5Zc', name: 'Vengeful Oath', level: 2, classes: ['champion'] },
  acclimatedMount: { id: 'feats:YINlDvUs1ptiIMHe', name: 'Acclimated Mount', level: 4, classes: ['champion'] },
  acceleratingTouch: { id: 'feats:aiHbS8FGNYAQBF62', name: 'Accelerating Touch', level: 4, classes: ['champion'] },
  // Cleric (6 unique; Directed Channel already landed in #1130)
  falseFaith: { id: 'feats:6thEFvU7aMPmLrly', name: 'False Faith', level: 1, classes: ['cleric'] },
  syncretism: { id: 'feats:yVC5pVZaWczYWGTa', name: 'Syncretism', level: 1, classes: ['cleric'] },
  divineInfusion: { id: 'feats:JcXzKwrdMkNszrJQ', name: 'Divine Infusion', level: 4, classes: ['cleric'] },
  expandedDomainInitiate: { id: 'feats:vQ4DNfpktmaqdgdM', name: 'Expanded Domain Initiate', level: 4, classes: ['cleric'] },
  restorativeStrike: { id: 'feats:xUlRLkWnfZ7reej6', name: 'Restorative Strike', level: 4, classes: ['cleric'] },
  sacredGround: { id: 'feats:cnTPUQS7zRiZMUdI', name: 'Sacred Ground', level: 4, classes: ['cleric'] },
  // Druid (7 unique)
  anthropomorphicShape: { id: 'feats:cxwDj2gZ7kJdP4hs', name: 'Anthropomorphic Shape', level: 4, classes: ['druid'] },
  crypticSpell: { id: 'feats:6oObLoUn3MjmwbaW', name: 'Cryptic Spell', level: 4, classes: ['druid'] },
  elementalSummons: { id: 'feats:011wnYpjIwCEzFtl', name: 'Elemental Summons', level: 4, classes: ['druid'] },
  formControl: { id: 'feats:RsluSLtSWq1vN8Hc', name: 'Form Control', level: 4, classes: ['druid'] },
  leshyFamiliarSecrets: { id: 'feats:baz18CdB13DVMHV9', name: 'Leshy Familiar Secrets', level: 4, classes: ['druid'] },
  snowdriftSpell: { id: 'feats:ds9dNclMMiDBKRtm', name: 'Snowdrift Spell', level: 4, classes: ['druid'] },
  shelteringCave: { id: 'feats:RzElsoBGTjKWjPgY', name: 'Sheltering Cave', level: 4, classes: ['druid'] },
  // Ranger (5 unique; Favored Prey already landed in #1130)
  relentlessStalker: { id: 'feats:e9NcDk6ds5YebGvb', name: 'Relentless Stalker', level: 2, classes: ['ranger'] },
  gallopingLaunch: { id: 'feats:asELpoofuVihcqJ1', name: 'Galloping Launch', level: 4, classes: ['ranger'] },
  naturalConduit: { id: 'feats:nLlbcEZ5w4bsgMye', name: 'Natural Conduit', level: 4, classes: ['ranger'] },
  wolfInSheepsClothing: { id: 'feats:Kxckxf4G9URXNc07', name: "Wolf in Sheep's Clothing", level: 4, classes: ['ranger'] },
  snareSpecialist: { id: 'feats:0haS0qXR9xTYKoTG', name: 'Snare Specialist', level: 4, classes: ['ranger'] },
  // Rogue (6 unique)
  minorMagic: { id: 'feats:FrlhErsjR6fEn6kX', name: 'Minor Magic', level: 2, classes: ['rogue'] },
  poisonWeapon: { id: 'feats:ALbosSUygdq4T1Yk', name: 'Poison Weapon', level: 4, classes: ['rogue'] },
  predictable: { id: 'feats:cErltcAC7OVnIyO1', name: 'Predictable!', level: 4, classes: ['rogue'] },
  scoundrelsSurprise: { id: 'feats:c1R8qAUsJmhVsq4B', name: "Scoundrel's Surprise", level: 4, classes: ['rogue'] },
  battleAssessment: { id: 'feats:B6jXVgfPuPWWLx2K', name: 'Battle Assessment', level: 4, classes: ['rogue'] },
  magicalTrickster: { id: 'feats:mxO7u59ms58q7zyj', name: 'Magical Trickster', level: 4, classes: ['rogue'] },
} as const satisfies Record<string, ClassFeatSpec>;

export type CoreRestFeatKey = keyof typeof CORE_REST_FEAT_SPECS;

export function ownsCoreRestFeat(actor: Partial<Combatant>, key: CoreRestFeatKey): boolean {
  const spec = CORE_REST_FEAT_SPECS[key];
  if (actor.side !== 'pc' || actor.masterCombatantId || isDniFeat(spec.name, spec.id)) return false;
  const cls = actor.className?.trim().toLowerCase() ?? '';
  if (!(spec.classes as readonly string[]).includes(cls)) return false;
  if (typeof actor.level !== 'number' || !Number.isSafeInteger(actor.level) || actor.level < spec.level) return false;
  return !!actor.feats?.some(
    (f) =>
      f.category === 'Class' &&
      f.level >= spec.level &&
      f.level <= actor.level! &&
      f.name.trim().toLowerCase() === spec.name.toLowerCase() &&
      (!f.publishedFeatSourceId || f.publishedFeatSourceId === spec.id),
  );
}

// --- Alchemist ---
/** @deprecated Tenacious Toxins extends poison maximum duration, not DC; use extendPoisonMaxDurationForTenaciousToxins in afflictions.ts. */
export function tenaciousToxinsDcBonus(actor: Combatant): number {
  return ownsCoreRestFeat(actor, 'tenaciousToxins') ? 2 : 0;
}

// --- Barbarian ---
export function ghostWranglerHasGhostTouch(actor: Combatant): boolean {
  return ownsCoreRestFeat(actor, 'ghostWrangler');
}

// --- Bard ---
export function ritualResearcherCircumstanceBonus(actor: Combatant): number {
  return ownsCoreRestFeat(actor, 'ritualResearcher') ? 2 : 0;
}

export function resolveBestialSnarling(
  state: readonly Combatant[],
  actorId: string,
  targetId: string,
  skillModifier: number,
  naturalRoll: number,
): { state: Combatant[]; degree: DegreeOfSuccess } | undefined {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  if (!actor || !target || target.defeated || creatureDistanceFt(actor, target) > 30 || !ownsCoreRestFeat(actor, 'bestialSnarling')) return undefined;
  const debit = planCombatActionDebit(state, actorId, 1);
  if (!debit) return undefined;
  const degree = evaluateCheckDegree(naturalRoll, naturalRoll + skillModifier, 10 + target.saves.will);
  let next = applyCombatActionDebit(state, debit);
  if (degree === 'criticalSuccess' || degree === 'success') {
    next = settleCombatConditionGrants(next, targetId, [{ name: 'Frightened', value: degree === 'criticalSuccess' ? 2 : 1 }], { sourceId: CORE_REST_FEAT_SPECS.bestialSnarling.id, applicationId: `bs:${actorId}:${targetId}` });
  }
  return { state: next, degree };
}

// --- Champion ---
export function acceleratingTouchSpeedBonusFt(actor: Combatant): number {
  return ownsCoreRestFeat(actor, 'acceleratingTouch') ? 10 : 0;
}

// --- Cleric ---
export function divineInfusionDamageBonus(actor: Combatant, spellRank: number): number {
  return ownsCoreRestFeat(actor, 'divineInfusion') && spellRank >= 1 ? spellRank : 0;
}

// --- Druid ---
export function leshyFamiliarExtraAbilities(actor: Combatant): number {
  return ownsCoreRestFeat(actor, 'leshyFamiliarSecrets') ? 1 : 0;
}

// --- Ranger ---
export function snareSpecialistDailySnares(actor: Combatant, craftingProfRank: number): number {
  if (!ownsCoreRestFeat(actor, 'snareSpecialist') || craftingProfRank < 4) return 0;
  return craftingProfRank >= 8 ? 6 : craftingProfRank >= 6 ? 5 : 4;
}

// --- Rogue ---
export function predictableCheckBonus(actor: Combatant, degree: DegreeOfSuccess): number {
  if (!ownsCoreRestFeat(actor, 'predictable')) return 0;
  return degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0;
}

export function magicalTricksterSneakAttackAllowed(actor: Combatant, targetOffGuard: boolean): boolean {
  return targetOffGuard && ownsCoreRestFeat(actor, 'magicalTrickster');
}
