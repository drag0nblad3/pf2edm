import type { Combatant, DegreeOfSuccess } from '../../../types/pf2e';
import { isDniFeat } from '../../compendium/contentDni';
import { exclusiveScopedEffect, replaceExclusiveScopedEffect } from '../effects/sourceScopedEffects';
import { creatureDistanceFt } from '../combat/gridGeometry';
import { hasCondition } from '../combat/conditionState';
import { settleCombatConditionGrants } from './combatConditionGrants';
import { planCombatActionDebit, applyCombatActionDebit } from './combatActionDebit';
import { evaluateCheckDegree, type DieRoller } from '../resolution/checks';
import { resolveRolledEffectSave } from '../combat/statistics';
import { basicSaveMultiplier, scaleDamage } from '../resolution/damage';
import { applyCombatDamage } from './combatDamage';
import { buildTrueAnswer } from '../combat/recallAnswers';
import { updateCombatantsWithEnemyIntel } from '../combat/enemyDeduction';
import { RECALL_QUESTIONS } from '../combat/recallKnowledge';
import type { RecallQuestionKey } from '../../../types/pf2e';

export interface ClassFeatSpec {
  id: string;
  name: string;
  level: number;
  classes: readonly string[];
}

export const CORE_FINISH_FEAT_SPECS = {
  // Shared multi-class (15)
  barrelingCharge: { id: 'feats:to6s7QanfhHukW5r', name: 'Barreling Charge', level: 4, classes: ['barbarian', 'fighter'] },
  haftStrikerStance: { id: 'feats:pKNnFOuHBkJEvmS1', name: 'Haft Striker Stance', level: 4, classes: ['fighter', 'ranger', 'rogue'] },
  farabellusFlip: { id: 'feats:PH5b61x3iJSKP3Xi', name: 'Farabellus Flip', level: 4, classes: ['barbarian', 'fighter', 'ranger'] },
  inuredToAlchemy: { id: 'feats:gL7QZsSMldjwE6te', name: 'Inured to Alchemy', level: 4, classes: ['alchemist', 'barbarian', 'fighter'] },
  knockSense: { id: 'feats:gVXefUaMzg7S1vpm', name: 'Knock Sense', level: 4, classes: ['champion', 'fighter'] },
  splinterFaith: { id: 'feats:dGFQvkDRmyvvf4IQ', name: 'Splinter Faith', level: 1, classes: ['champion', 'cleric'] },
  prayerTouchedWeapon: { id: 'feats:2qR4QAgJVArv63Z2', name: 'Prayer-Touched Weapon', level: 4, classes: ['cleric', 'oracle'] },
  undyingConviction: { id: 'feats:xSYkYRKlSyLzPrH1', name: 'Undying Conviction', level: 4, classes: ['cleric', 'oracle', 'wizard'] },
  inspiringResilience: { id: 'feats:AbsqV1P8OAhChcRl', name: 'Inspiring Resilience', level: 4, classes: ['bard', 'champion'] },
  fanesFourberie: { id: 'feats:80CEAB05TP5ki9iW', name: "Fane's Fourberie", level: 2, classes: ['rogue', 'swashbuckler'] },
  // Investigator (5)
  knownWeaknesses: { id: 'feats:iWvpq3uDZcXvBJj8', name: 'Known Weaknesses', level: 1, classes: ['investigator'] },
  ongoingInvestigation: { id: 'feats:KWXoo738KuddWMOB', name: 'Ongoing Investigation', level: 4, classes: ['investigator'] },
  strategicAssessment: { id: 'feats:IvgLDtXmZwzbVJj1', name: 'Strategic Assessment', level: 4, classes: ['investigator'] },
  // Monk (5)
  waterfowlStance: { id: 'feats:6XL3usbKH9g5FaQo', name: 'Waterfowl Stance', level: 2, classes: ['monk'] },
  ancestralWeaponry: { id: 'feats:VQz5VypVRLCloapa', name: 'Ancestral Weaponry', level: 2, classes: ['monk'] },
  divertStreamflow: { id: 'feats:yFc0tN9HviAJnG1r', name: 'Divert Streamflow', level: 4, classes: ['monk'] },
  flyingKick: { id: 'feats:wB1ONG2uO7RnD1iC', name: 'Flying Kick', level: 4, classes: ['monk'] },
  peafowlStance: { id: 'feats:C3MgEkPNaIhTddbr', name: 'Peafowl Stance', level: 4, classes: ['monk'] },
  // Oracle (3 unique + Prayer-Touched Weapon + Undying Conviction)
  tranceOfCelerity: { id: 'feats:KANcYBVhzcpSat9s', name: 'Trance of Celerity', level: 1, classes: ['oracle'] },
  knowledgeOfShapes: { id: 'feats:zSWTX520paO6Zv1i', name: 'Knowledge of Shapes', level: 4, classes: ['oracle'] },
  thousandVisions: { id: 'feats:kYccIlNIDYFlJdSf', name: 'Thousand Visions', level: 4, classes: ['oracle'] },
  // Psychic (5)
  astralTether: { id: 'feats:sM3nmDi3PHWI64SH', name: 'Astral Tether', level: 4, classes: ['psychic'] },
  homingBeacon: { id: 'feats:MU9qS0QuBdcyLkza', name: 'Homing Beacon', level: 4, classes: ['psychic'] },
  thoughtformSummoning: { id: 'feats:pqVG9mRKcXg5Rsjc', name: 'Thoughtform Summoning', level: 4, classes: ['psychic'] },
  violentUnleash: { id: 'feats:N8mhYbr5xBI8jydb', name: 'Violent Unleash', level: 4, classes: ['psychic'] },
  // Witch (5)
  wortwitch: { id: 'feats:zY6y802bOouMYYFV', name: 'Wortwitch', level: 1, classes: ['witch'] },
  scatterSwarm: { id: 'feats:uWGpR5hfYS9znnxr', name: 'Scatter Swarm', level: 2, classes: ['witch'] },
  portentsOfTheHaruspex: { id: 'feats:tz0gvfTwcDq0yEfg', name: 'Portents of the Haruspex', level: 4, classes: ['witch'] },
  ritesOfConvocation: { id: 'feats:j01dM0ZAC7KzShx0', name: 'Rites of Convocation', level: 4, classes: ['witch'] },
  skillfulTresses: { id: 'feats:2pglnWX8q5p3XcqR', name: "Syu Tak-nwa's Skillful Tresses", level: 4, classes: ['witch'] },
  // Wizard (4 unique + Undying Conviction)
  elementalDefense: { id: 'feats:JWsX6ro1OTGDz4p3', name: 'Elemental Defense', level: 2, classes: ['wizard'] },
  callWizardlyTools: { id: 'feats:9j90iE61ZToFR8cu', name: 'Call Wizardly Tools', level: 4, classes: ['wizard'] },
  incriminatingSpell: { id: 'feats:pBm5vej9divuL6dG', name: 'Incriminating Spell', level: 4, classes: ['wizard'] },
  spellProtectionArray: { id: 'feats:3CPKbiweBRzXAJA9', name: 'Spell Protection Array', level: 4, classes: ['wizard'] },
  // Sorcerer (6)
  ancestralBloodMagic: { id: 'feats:avCmIwmwJH7d7gri', name: 'Ancestral Blood Magic', level: 1, classes: ['sorcerer'] },
  blessedBlood: { id: 'feats:82ATEfDMPkZDxV5H', name: 'Blessed Blood (Sorcerer)', level: 1, classes: ['sorcerer'] },
  divineEvolution: { id: 'feats:WHOCaVobY7N3UTtA', name: 'Divine Evolution', level: 4, classes: ['sorcerer'] },
  primalEvolution: { id: 'feats:K3TasgeZLJQ84qtZ', name: 'Primal Evolution', level: 4, classes: ['sorcerer'] },
  splitShot: { id: 'feats:DS0XlHfi3ztb3ET7', name: 'Split Shot', level: 4, classes: ['sorcerer'] },
  elaborateFlourish: { id: 'feats:pCVegyXxNibF4ulp', name: 'Elaborate Flourish', level: 4, classes: ['sorcerer'] },
  // Swashbuckler (4 unique + Fane's Fourberie + Devrin's Dazzling Diversion)
  swanDive: { id: 'feats:UwsQi1YLzU66Txy9', name: 'Swan Dive', level: 2, classes: ['swashbuckler'] },
  dastardlyDash: { id: 'feats:5My8JBXkQru8m2n1', name: 'Dastardly Dash', level: 4, classes: ['swashbuckler'] },
  impalingFinisher: { id: 'feats:Qfn7lmOeXfBtpG4O', name: 'Impaling Finisher', level: 4, classes: ['swashbuckler'] },
  leadingDance: { id: 'feats:ZHPSASbvbbshq1zG', name: 'Leading Dance', level: 4, classes: ['swashbuckler'] },
} as const satisfies Record<string, ClassFeatSpec>;

export type CoreFinishFeatKey = keyof typeof CORE_FINISH_FEAT_SPECS;

/** Shared ownership check: matches exact publishedFeatSourceId (or unlinked
 * unambiguous normalized name) across any legal class listed on the feat. */
export function ownsCoreFinishFeat(actor: Partial<Combatant>, key: CoreFinishFeatKey): boolean {
  const spec = CORE_FINISH_FEAT_SPECS[key];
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

// --- Shared multi-class mechanics ---
export function farabellusFlipAcBonus(actor: Combatant): number {
  return ownsCoreFinishFeat(actor, 'farabellusFlip') && actor.reactionAvailable ? 2 : 0;
}

export function prayerTouchedWeaponBonus(actor: Combatant, castNonCantripDivineLastAction: boolean): { dice: '1d6'; type: 'vitality' } | undefined {
  if (!castNonCantripDivineLastAction || !ownsCoreFinishFeat(actor, 'prayerTouchedWeapon')) return undefined;
  return { dice: '1d6', type: 'vitality' };
}

export function undyingConvictionStatusBonus(state: readonly Combatant[], undeadAlly: Combatant): number {
  return state.some(
    (c) => !c.defeated && c.side === undeadAlly.side && ownsCoreFinishFeat(c, 'undyingConviction') && creatureDistanceFt(c, undeadAlly) <= 30,
  )
    ? 2
    : 0;
}

export function inspiringResilienceBonus(state: readonly Combatant[], ally: Combatant, fromUndead: boolean): number {
  return state.some(
    (c) =>
      c.id !== ally.id &&
      !c.defeated &&
      c.side === ally.side &&
      c.reactionAvailable &&
      ownsCoreFinishFeat(c, 'inspiringResilience') &&
      creatureDistanceFt(c, ally) <= 30,
  )
    ? fromUndead
      ? 2
      : 1
    : 0;
}

// --- Monk ---
export function peafowlStanceFreeStepEligible(actor: Combatant, hitWithMonkSword: boolean): boolean {
  return hitWithMonkSword && ownsCoreFinishFeat(actor, 'peafowlStance');
}

// --- Oracle ---
export function tranceOfCeleritySpeedBonusFt(actor: Combatant, curseboundValue: number): number {
  if (!ownsCoreFinishFeat(actor, 'tranceOfCelerity')) return 0;
  return curseboundValue >= 4 ? 20 : curseboundValue === 3 ? 15 : curseboundValue === 2 ? 10 : 5;
}

// --- Wizard ---
// --- Sorcerer ---

// --- Witch: Portents of the Haruspex (Howl of the Wild, L4 reaction) ---
const PORTENTS_D12_TABLE = [
  'acid', 'bludgeoning', 'bludgeoning', 'cold', 'electricity', 'fire',
  'mental', 'piercing', 'piercing', 'poison', 'slashing', 'slashing',
] as const;
export type PortentsDamageType = typeof PORTENTS_D12_TABLE[number];

export function portentsDamageTypeForRoll(d12: number): PortentsDamageType | undefined {
  if (!Number.isInteger(d12) || d12 < 1 || d12 > 12) return undefined;
  return PORTENTS_D12_TABLE[d12 - 1];
}

export function portentsOfTheHaruspexEligible(
  state: readonly Combatant[],
  witchId: string,
  fallenCreatureId: string,
  bodyDestroyed = false,
): boolean {
  if (bodyDestroyed) return false;
  const witch = state.find((c) => c.id === witchId);
  const fallen = state.find((c) => c.id === fallenCreatureId);
  if (!witch || !fallen || witch.id === fallen.id || witch.defeated || !witch.reactionAvailable) return false;
  if (!ownsCoreFinishFeat(witch, 'portentsOfTheHaruspex')) return false;
  if (fallen.currentHp > 0) return false;
  return creatureDistanceFt(witch, fallen) <= 30;
}

export function planPortentsOfTheHaruspex(
  state: readonly Combatant[],
  witchId: string,
  fallenCreatureId: string,
  d12Roll: number,
  bodyDestroyed = false,
): { state: Combatant[]; damageType: PortentsDamageType; weakness: number } | null {
  const damageType = portentsDamageTypeForRoll(d12Roll);
  if (!damageType || !portentsOfTheHaruspexEligible(state, witchId, fallenCreatureId, bodyDestroyed)) return null;
  const witch = state.find((c) => c.id === witchId)!;
  const weakness = Math.max(1, witch.level);
  const next = state.map((c) => {
    if (c.id !== witchId) return c;
    const stripped = c.conditions.filter((k) => k.name !== 'Portents of the Haruspex');
    return {
      ...c,
      reactionAvailable: false,
      conditions: [
        ...stripped,
        {
          name: 'Portents of the Haruspex' as const,
          value: weakness,
          note: damageType,
          sourceId: witchId,
          durationRounds: 2,
          expiresOnId: witchId,
          expiresAt: 'end' as const,
        },
      ],
    };
  });
  return { state: next, damageType, weakness };
}

/** Consumes the witch's active Portents of the Haruspex prediction when the witch or an ally deals the predicted damage type to an enemy. */
export function consumePortentsOfTheHaruspexWeakness(
  state: readonly Combatant[],
  attackerId: string,
  targetId: string,
  damageType: string,
): { state: Combatant[]; weakness: number; witchId?: string } {
  const attacker = state.find((c) => c.id === attackerId);
  const target = state.find((c) => c.id === targetId);
  if (!attacker || !target || attacker.side === target.side) return { state: [...state], weakness: 0 };
  const norm = damageType.trim().toLowerCase();
  const provider = state.find(
    (c) =>
      !c.defeated &&
      c.side === attacker.side &&
      c.conditions.some((k) => k.name === 'Portents of the Haruspex' && k.note?.toLowerCase() === norm && (k.value ?? 0) > 0),
  );
  if (!provider) return { state: [...state], weakness: 0 };
  const cond = provider.conditions.find((k) => k.name === 'Portents of the Haruspex' && k.note?.toLowerCase() === norm)!;
  const weakness = cond.value ?? Math.max(1, provider.level);
  return {
    state: state.map((c) => (c.id === provider.id ? { ...c, conditions: c.conditions.filter((k) => k !== cond) } : c)),
    weakness,
    witchId: provider.id,
  };
}
