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
  everstandStrike: { id: 'feats:3y459uK2qfWtS9q4', name: 'Everstand Strike', level: 4, classes: ['champion', 'fighter'] },
  brutalCrush: { id: 'feats:OIrBqz2nIdyu5NKR', name: 'Brutal Crush', level: 4, classes: ['barbarian', 'druid'] },
  creatureComforts: { id: 'feats:E6fkmjX6b8Nz5B0y', name: 'Creature Comforts', level: 4, classes: ['barbarian', 'druid'] },
  ripAndTear: { id: 'feats:EDZ1MwbNM9EcdTsh', name: 'Rip and Tear', level: 4, classes: ['barbarian', 'druid'] },
  splinterFaith: { id: 'feats:dGFQvkDRmyvvf4IQ', name: 'Splinter Faith', level: 1, classes: ['champion', 'cleric'] },
  prayerTouchedWeapon: { id: 'feats:2qR4QAgJVArv63Z2', name: 'Prayer-Touched Weapon', level: 4, classes: ['cleric', 'oracle'] },
  undyingConviction: { id: 'feats:xSYkYRKlSyLzPrH1', name: 'Undying Conviction', level: 4, classes: ['cleric', 'oracle', 'wizard'] },
  inspiringResilience: { id: 'feats:AbsqV1P8OAhChcRl', name: 'Inspiring Resilience', level: 4, classes: ['bard', 'champion'] },
  fanesFourberie: { id: 'feats:80CEAB05TP5ki9iW', name: "Fane's Fourberie", level: 2, classes: ['rogue', 'swashbuckler'] },
  devrinsDazzlingDiversion: { id: 'feats:woQhda2ZoO1GMYNz', name: "Devrin's Dazzling Diversion", level: 4, classes: ['rogue', 'swashbuckler'] },
  // Investigator (5)
  knownWeaknesses: { id: 'feats:iWvpq3uDZcXvBJj8', name: 'Known Weaknesses', level: 1, classes: ['investigator'] },
  personalizedPoisoning: { id: 'feats:ppKEt8flkNJM7n0r', name: 'Personalized Poisoning', level: 2, classes: ['investigator'] },
  ongoingInvestigation: { id: 'feats:KWXoo738KuddWMOB', name: 'Ongoing Investigation', level: 4, classes: ['investigator'] },
  strategicAssessment: { id: 'feats:IvgLDtXmZwzbVJj1', name: 'Strategic Assessment', level: 4, classes: ['investigator'] },
  strategicRepose: { id: 'feats:3geVePXUZELDVQZG', name: 'Strategic Repose', level: 4, classes: ['investigator'] },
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
  psiStrikes: { id: 'feats:uisI6b7Ua5zSHDwj', name: 'Psi Strikes', level: 4, classes: ['psychic'] },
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

export function inuredToAlchemyStageReduction(actor: Combatant, degree: DegreeOfSuccess, virulent: boolean): number {
  if (!ownsCoreFinishFeat(actor, 'inuredToAlchemy')) return 0;
  if (degree === 'criticalSuccess') return virulent ? 2 : 3;
  if (degree === 'success') return virulent ? 1 : 2;
  return 0;
}

export function settleKnockSenseHit(state: readonly Combatant[], actorId: string, allyId: string): Combatant[] {
  const actor = state.find((c) => c.id === actorId);
  const ally = state.find((c) => c.id === allyId);
  if (!actor || !ally || ally.side !== actor.side || !hasCondition(ally, 'Confused') || !ownsCoreFinishFeat(actor, 'knockSense')) return [...state];
  return state.map((c) => (c.id === allyId ? { ...c, conditions: c.conditions.filter((cond) => cond.name !== 'Confused') } : c));
}

export function brutalCrushStupefiedValue(actor: Combatant, degree: DegreeOfSuccess): number {
  if (!ownsCoreFinishFeat(actor, 'brutalCrush')) return 0;
  return degree === 'criticalSuccess' ? 3 : degree === 'success' ? 2 : 0;
}

export function ripAndTearBleedFormula(actor: Combatant): '1d6' | '2d6' | undefined {
  if (!ownsCoreFinishFeat(actor, 'ripAndTear')) return undefined;
  return actor.level >= 12 ? '2d6' : '1d6';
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

// --- Investigator ---
export function settleStrategicAssessment(
  state: readonly Combatant[],
  actorId: string,
  targetId: string,
  question: RecallQuestionKey,
): Combatant[] {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  const spec = RECALL_QUESTIONS.find((q) => q.key === question);
  if (!actor || !target || !spec || !ownsCoreFinishFeat(actor, 'strategicAssessment')) return [...state];
  const answer = buildTrueAnswer(target, question, false);
  return updateCombatantsWithEnemyIntel([...state], targetId, (intel) => ({
    ...answer.applyIntel(intel),
    recalledFacts: [
      ...intel.recalledFacts,
      { id: `strategic-assessment:${actorId}:${targetId}:${question}`, question, questionLabel: spec.label, askedByName: actor.name, skillUsed: 'Strategic Assessment', text: answer.text },
    ],
    rkAskedQuestions: [...new Set([...intel.rkAskedQuestions, question])],
  }));
}

export function strategicReposeDamageType(actor: Combatant, chooseVitality: boolean): 'vitality' | undefined {
  return chooseVitality && ownsCoreFinishFeat(actor, 'strategicRepose') ? 'vitality' : undefined;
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

// --- Psychic ---
export function psiStrikesExtraDamage(actor: Combatant, castOrUnleashedLastAction: boolean): { dice: '1d6'; type: 'force' } | undefined {
  if (!castOrUnleashedLastAction || !ownsCoreFinishFeat(actor, 'psiStrikes')) return undefined;
  return { dice: '1d6', type: 'force' };
}

export function resolveViolentUnleash(
  state: readonly Combatant[],
  psychicId: string,
  unleashedLastAction: boolean,
  roll: DieRoller,
): { state: Combatant[]; hitTargetIds: string[]; damageDice: number } | undefined {
  const actor = state.find((c) => c.id === psychicId);
  if (!actor || !unleashedLastAction || !ownsCoreFinishFeat(actor, 'violentUnleash')) return undefined;
  const debit = planCombatActionDebit(state, psychicId, 1);
  if (!debit) return undefined;
  const damageDice = Math.ceil(actor.level / 2);
  let next = applyCombatActionDebit(state, debit);
  const hitTargetIds: string[] = [];
  const dc = actor.spellcasters?.[0]?.spellDC ?? actor.classDC ?? 10 + actor.level;
  for (const foe of state) {
    if (foe.id === psychicId || foe.defeated || creatureDistanceFt(actor, foe) > 20) continue;
    const raw = Array.from({ length: damageDice }, () => roll(6)).reduce((a, b) => a + b, 0);
    const save = resolveRolledEffectSave(foe, 'reflex', roll(20), dc, ['force', 'mindshift', 'occult', 'psychic']);
    const amount = scaleDamage(raw, basicSaveMultiplier(save.degree, foe, 'reflex'));
    if (amount > 0) next = applyCombatDamage(next, { targetId: foe.id, rawDamage: amount, damageType: 'force', isCrit: false }, psychicId, roll).state;
    hitTargetIds.push(foe.id);
  }
  return { state: next, hitTargetIds, damageDice };
}

// --- Witch ---
export function resolveScatterSwarm(
  state: readonly Combatant[],
  witchId: string,
  swarmId: string,
  familiarSharesSpace: boolean,
  roll: DieRoller,
): Combatant[] | undefined {
  const witch = state.find((c) => c.id === witchId);
  const swarm = state.find((c) => c.id === swarmId);
  if (!witch || !swarm || !familiarSharesSpace || !ownsCoreFinishFeat(witch, 'scatterSwarm')) return undefined;
  const debit = planCombatActionDebit(state, witchId, 1);
  if (!debit) return undefined;
  const areaWeakness = swarm.weaknesses?.find((w) => w.type.toLowerCase().includes('area'))?.value ?? 0;
  let next = applyCombatActionDebit(state, debit);
  if (areaWeakness > 0) {
    next = applyCombatDamage(next, { targetId: swarmId, rawDamage: areaWeakness, damageType: 'force', isCrit: false }, witchId, roll).state;
  }
  return next;
}

// --- Wizard ---
export function elementalDefenseResistance(actor: Combatant, spellRank: number, hasElementTrait: boolean): number {
  if (!hasElementTrait || spellRank < 1 || !ownsCoreFinishFeat(actor, 'elementalDefense')) return 0;
  return spellRank * 2;
}

export function spellProtectionArrayBonus(state: readonly Combatant[], target: Combatant): number {
  return state.some((c) => {
    const mark = exclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, CORE_FINISH_FEAT_SPECS.spellProtectionArray.id);
    return !!mark && (mark.targetId === target.id || creatureDistanceFt(c, target) <= 5);
  })
    ? 1
    : 0;
}

export function placeSpellProtectionArray(state: readonly Combatant[], wizardId: string, centerTargetId: string): Combatant[] | undefined {
  const wizard = state.find((c) => c.id === wizardId);
  if (!wizard || !ownsCoreFinishFeat(wizard, 'spellProtectionArray')) return undefined;
  const debit = planCombatActionDebit(state, wizardId, 1);
  if (!debit) return undefined;
  return applyCombatActionDebit(state, debit).map((c) =>
    c.id === wizardId
      ? {
          ...c,
          sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, CORE_FINISH_FEAT_SPECS.spellProtectionArray.id, {
            targetId: centerTargetId,
            option: 'active',
            duration: { kind: 'turns', actorId: c.id, boundary: 'end', remaining: 1 },
          }),
        }
      : c,
  );
}

// --- Sorcerer ---
export function evolutionExtraSlotRank(actor: Combatant, feat: 'divineEvolution' | 'primalEvolution'): number | undefined {
  if (!ownsCoreFinishFeat(actor, feat)) return undefined;
  return Math.min(10, Math.ceil(actor.level / 2));
}

// --- Swashbuckler ---
export function resolveLeadingDance(
  state: readonly Combatant[],
  actorId: string,
  targetId: string,
  performanceModifier: number,
  naturalRoll: number,
): { state: Combatant[]; degree: DegreeOfSuccess; forcedMoveFt: number } | undefined {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  if (!actor || !target || target.defeated || creatureDistanceFt(actor, target) > 5 || !ownsCoreFinishFeat(actor, 'leadingDance')) return undefined;
  const debit = planCombatActionDebit(state, actorId, 1);
  if (!debit) return undefined;
  const total = naturalRoll + performanceModifier;
  const dc = 10 + target.saves.will;
  const degree = evaluateCheckDegree(naturalRoll, total, dc);
  let next = applyCombatActionDebit(state, debit);
  if (degree === 'criticalFailure') {
    next = settleCombatConditionGrants(next, actorId, [{ name: 'Prone' }], { sourceId: CORE_FINISH_FEAT_SPECS.leadingDance.id, applicationId: `ld:${actorId}` });
  }
  const forcedMoveFt = degree === 'criticalSuccess' ? 10 : degree === 'success' ? 5 : 0;
  return { state: next, degree, forcedMoveFt };
}
