import {checkDegreeFor} from '../combat/unhurriedCheck';
import {rollSkillDie,spendCheckMisfortune} from '../combat/attackMisfortune';
import { combatImmunityClock } from './combatSourceImmunity';
import { SQUAWK, SQUAWK_REACTION, settleSquawk } from './squawk';
import { ampedGuidanceBonus, ampedGuidanceCasters, guidedChoices, payAmpedGuidance } from './ampedGuidance';
import type { NumericModifier } from '../resolution/modifiers';
import {shareCreatureLanguage} from '../combat/creatureContextClassFeats';
/**
 * Universal native tactical combat actions shared by players and enemies
 * through the common RuleRegistry, EffectRegistry, and ActionResolver:
 * - basic:demoralize (delegates to combatDemoralize.ts)
 * - basic:feint (delegates to feintAttackEffects.ts)
 * - basic:take-cover (delegates to equipmentActionPlan.ts cover legality + Taking Cover)
 * - basic:hide (delegates to combatHide.ts)
 * - basic:aid (Prepare to Aid, consumed by preparedAid.ts + atomicStrike.ts)
 * - basic:recall-knowledge (secret check revealing defenses ONLY on success/crit)
 */
import type { Combatant, DegreeOfSuccess, SaveKey, SkillKey } from '../../../types/pf2e';
import type { ActionDefinition, ActionRequest, Json, RuleEvent, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import { equalJson, isJson } from '../core/predicates';
import type { StrikeGeometry } from './atomicStrike';
import { enemyUnlistedSkillBase } from '../combat/actorAttributes';
import { cannotAct, hasCondition, unseenStateFor } from '../combat/conditionState';
import { creatureDistanceFt, withinCreatureReach } from '../combat/gridGeometry';
import { meleeReachFt } from '../combat/sizeEffects';
import { resolveCombatSkillCheck } from '../combat/statistics';
import { checkCreatureLine } from '../combat/visibility';
import { combatActionRestrictions, tacticalSkillAction } from './combatConditionProjection';
import { settleCombatConditionGrants } from './combatConditionGrants';
import {
  ordinaryDemoralizeTarget,
} from './combatDemoralize';
import { encounterHideShelter, hideObservers, resolveCombatHide, nativeHideAvailable } from './combatHide';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import { combatReactionEligible } from './combatReactionDebit';
import { canTakeCoverForCrossbow } from './equipmentActionPlan';
import {
  planSocialCheck,
  readSocialChoice,
  settleSocialCheck,
  socialDegree,
  socialFortuneOptions,
  socialLabel,
  socialTotal,
  type SocialChoice,
  type SocialFortune,
  type SocialKind,
  type SocialPlan,
} from './nativeSocialChecks';
import { afterComposition, socialStyle, socialStyleIssue, styleLoses } from './socialStyles';
import { persistentNatural, selectAncestryLuckRoll } from '../../ancestryReactions';
import { AID_ASSURANCE_SKILLS } from './preparedAid';
import { assuranceResult } from '../exploration/medicineFeats';
import { effectiveCombatSkillRank } from './temporaryMutagenSkills';
import { combatEffectClock } from './reviewedAuraBoundary';
import { hasScopedEffect, refreshScopedEffect } from '../effects/sourceScopedEffects';
import { checkedDie, dieRollerFromRandom, evaluateCheckDegree } from '../resolution/checks';

export const ORDINARY_TACTICAL = 'tactical.ordinary-action';
export const DEMORALIZE = 'basic:demoralize';
export const FEINT = 'basic:feint';
export const TAKE_COVER = 'basic:take-cover';
export const HIDE = 'basic:hide';
export const PREPARE_AID = 'basic:aid';
export const RECALL_KNOWLEDGE = 'basic:recall-knowledge';
export const ONE_FOR_ALL = 'feat:one-for-all';
export const ENJOY_THE_SHOW = 'feat:enjoy-the-show';

export type OrdinaryTacticalKind =
  | 'demoralize'
  | 'feint'
  | 'enjoy-the-show'
  | 'take-cover'
  | 'hide'
  | 'aid'
  | 'recall-knowledge';

const RECALL_SCOPED_SOURCE = 'native:recall-knowledge';
const KNOWLEDGE_SKILLS: readonly SkillKey[] = ['arcana', 'nature', 'occultism', 'religion', 'society'];

export const ordinaryTacticalDefinitions: ActionDefinition[] = [
  {
    id: DEMORALIZE,
    source: { id: DEMORALIZE, kind: 'basic', name: 'Demoralize' },
    automation: 'automated',
    traits: { action: [{ id: 'concentrate' }, { id: 'emotion' }, { id: 'fear' }, { id: 'mental' }] },
    costs: [{ id: DEMORALIZE + ':cost', resource: 'actions', amount: 1 }],
    target: { kind: 'creature', min: 1, max: 1 },
    effects: [{ id: DEMORALIZE + ':effect', type: ORDINARY_TACTICAL, data: { kind: 'demoralize' } }],
  },
  {
    id: FEINT,
    source: { id: FEINT, kind: 'basic', name: 'Feint' },
    automation: 'automated',
    traits: { action: [{ id: 'mental' }] },
    costs: [{ id: FEINT + ':cost', resource: 'actions', amount: 1 }],
    target: { kind: 'creature', min: 1, max: 1 },
    effects: [{ id: FEINT + ':effect', type: ORDINARY_TACTICAL, data: { kind: 'feint' } }],
  },
  {
    id: TAKE_COVER,
    source: { id: TAKE_COVER, kind: 'basic', name: 'Take Cover' },
    automation: 'automated',
    traits: { action: [] },
    costs: [{ id: TAKE_COVER + ':cost', resource: 'actions', amount: 1 }],
    target: { kind: 'self', min: 0, max: 0 },
    effects: [{ id: TAKE_COVER + ':effect', type: ORDINARY_TACTICAL, data: { kind: 'take-cover' } }],
  },
  {
    id: PREPARE_AID,
    source: { id: PREPARE_AID, kind: 'basic', name: 'Aid' },
    automation: 'automated',
    traits: { action: [] },
    costs: [{ id: PREPARE_AID + ':cost', resource: 'actions', amount: 1 }],
    target: { kind: 'creature', min: 1, max: 1 },
    effects: [{ id: PREPARE_AID + ':effect', type: ORDINARY_TACTICAL, data: { kind: 'aid' } }],
  },
  {
    // Enjoy the Show (Player Core 2 swashbuckler L2): Perform at one creature
    // within 30 feet; Performance vs its Will DC, with bravado.
    id: ENJOY_THE_SHOW,
    source: { id: 'feats:Igt8Ml5YIdxueMlF', kind: 'feat', name: 'Enjoy the Show' },
    automation: 'automated',
    traits: { action: [{ id: 'auditory' }, { id: 'concentrate' }, { id: 'linguistic' }] },
    costs: [{ id: ENJOY_THE_SHOW + ':cost', resource: 'actions', amount: 1 }],
    target: { kind: 'creature', min: 1, max: 1 },
    effects: [{ id: ENJOY_THE_SHOW + ':effect', type: ORDINARY_TACTICAL, data: { kind: 'enjoy-the-show' } }],
  },
  {
    // One for All (Player Core 2 swashbuckler L1): designate an ally within
    // 30 feet; this counts as preparing to Aid it, and the Aid may use Diplomacy
    // with the bravado trait (preparedAid.ts).
    id: ONE_FOR_ALL,
    source: { id: 'feats:bCizH4ByTwbLcYA1', kind: 'feat', name: 'One for All' },
    automation: 'automated',
    traits: { action: [{ id: 'auditory' }, { id: 'concentrate' }, { id: 'emotion' }, { id: 'linguistic' }, { id: 'mental' }] },
    costs: [{ id: ONE_FOR_ALL + ':cost', resource: 'actions', amount: 1 }],
    target: { kind: 'creature', min: 1, max: 1 },
    effects: [{ id: ONE_FOR_ALL + ':effect', type: ORDINARY_TACTICAL, data: { kind: 'aid', oneForAll: true } }],
  },
  {
    id: RECALL_KNOWLEDGE,
    source: { id: RECALL_KNOWLEDGE, kind: 'basic', name: 'Recall Knowledge' },
    automation: 'automated',
    traits: { action: [{ id: 'concentrate' }, { id: 'secret' }] },
    costs: [{ id: RECALL_KNOWLEDGE + ':cost', resource: 'actions', amount: 1 }],
    target: { kind: 'creature', min: 1, max: 1 },
    effects: [{ id: RECALL_KNOWLEDGE + ':effect', type: ORDINARY_TACTICAL, data: { kind: 'recall-knowledge' } }],
  },
];

export const ordinaryTacticalIds = ordinaryTacticalDefinitions.map((d) => d.id);

const socialChoices = (choice?: SocialChoice) => (choice && Object.keys(choice).length ? { choices: { social: { ...choice } } } : {});
export function demoralizeRequest(id: string, actorId: string, targetId: string, choice?: SocialChoice): ActionRequest {
  return { id, actorId, actionId: DEMORALIZE, targetIds: [targetId], ...socialChoices(choice) };
}
export function feintRequest(id: string, actorId: string, targetId: string, choice?: SocialChoice): ActionRequest {
  return { id, actorId, actionId: FEINT, targetIds: [targetId], ...socialChoices(choice) };
}
export function takeCoverRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: TAKE_COVER, targetIds: [] };
}
export function hideRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: HIDE, targetIds: [] };
}
export function prepareAidRequest(id: string, actorId: string, allyId: string, assuranceSkill?: SkillKey): ActionRequest {
  return { id, actorId, actionId: PREPARE_AID, targetIds: [allyId], ...(assuranceSkill ? { choices: { aidAssurance: assuranceSkill } } : {}) };
}
export function oneForAllRequest(id: string, actorId: string, allyId: string): ActionRequest {
  return { id, actorId, actionId: ONE_FOR_ALL, targetIds: [allyId] };
}
export function enjoyTheShowRequest(id: string, actorId: string, targetId: string, assured = false): ActionRequest {
  return { id, actorId, actionId: ENJOY_THE_SHOW, targetIds: [targetId], ...(assured ? { choices: { social: { assured: true } } } : {}) };
}
const isSocial = (k: OrdinaryTacticalKind): k is SocialKind => k === 'demoralize' || k === 'feint' || k === 'enjoy-the-show';
export function ownsEnjoyTheShow(actor: Combatant): boolean {
  return actor.side === 'pc' && !actor.masterCombatantId && !!actor.feats?.some((f) => f.category === 'Class' && f.level <= actor.level && f.name.trim().toLowerCase() === 'enjoy the show');
}
/** A foe within 30 feet that can hear and understand you. */
export function ordinaryEnjoyTheShowAvailable(state: readonly Combatant[], actorId: string, targetId: string, g?: StrikeGeometry): boolean {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  if (!commonActorReady(actor, g) || !target || target.defeated || target.currentHp <= 0 || !ownsEnjoyTheShow(actor)) return false;
  if (!isOppositeSide(actor, target) || !Number.isFinite(target.saves?.will) || hasCondition(target, 'Deafened')) return false;
  if (combatActionRestrictions(actor, { id: ENJOY_THE_SHOW, traits: ['auditory', 'concentrate', 'linguistic'] }).length) return false;
  if (!shareCreatureLanguage(actor,target)) return false;
  return creatureDistanceFt(actor, target) <= 30 && !checkCreatureLine(actor, target, g!.tileMap, 30).blocked;
}
/** How far a feat lets this Feint or Demoralize reach; undefined is the ordinary range. */
const styleRangeFt = (actor: Combatant, choice?: SocialChoice) => (choice?.style === undefined ? undefined : socialStyle(choice.style)?.rangeFt(actor.weapons.find((w) => w.id === choice.weaponId)));
/** Whether the board may offer this Feint or Demoralize now. */
export function socialStyleAvailable(state: readonly Combatant[], actorId: string, targetId: string, choice: SocialChoice, g?: StrikeGeometry): string | undefined {
  const actor = state.find((c) => c.id === actorId), target = state.find((c) => c.id === targetId), style = socialStyle(choice.style ?? '');
  if (!actor || !target || !style || !g) return 'Choose an enemy';
  if (style.afterComposition && !afterComposition(actor)) return 'Your most recent action must be casting a composition';
  return socialStyleIssue(state, actor, target, style.kind, choice, g) ?? (socialAvailable(state, style.kind, actorId, targetId, g, choice) && planSocialCheck(state, actor, target, style.kind, choice, g) ? undefined : `You can't use ${style.name} on ${target.name} now`);
}
function socialAvailable(state: readonly Combatant[], kind: SocialKind, actorId: string, targetId: string, g: StrikeGeometry, choice?: SocialChoice): boolean {
  return kind === 'demoralize' ? ordinaryDemoralizeAvailable(state, actorId, targetId, g, choice) : kind === 'feint' ? ordinaryFeintAvailable(state, actorId, targetId, g, choice) : ordinaryEnjoyTheShowAvailable(state, actorId, targetId, g);
}
export function ownsOneForAll(actor: Combatant): boolean {
  return actor.side === 'pc' && !actor.masterCombatantId && !!actor.feats?.some((f) => f.category === 'Class' && f.level <= actor.level && f.name.trim().toLowerCase() === 'one for all');
}
/** Assurance Aid is limited to the skills the reaction already supports. */
function aidAssuranceChoice(actor: Combatant, raw: unknown): SkillKey | undefined | false {
  if (raw === undefined) return undefined;
  const skill = AID_ASSURANCE_SKILLS.find((k) => k === raw);
  if (!skill) return false;
  return assuranceResult(actor, skill, actor.level, effectiveCombatSkillRank(actor, skill) ?? 0) === undefined ? false : skill;
}
export function recallKnowledgeRequest(id: string, actorId: string, targetId: string): ActionRequest {
  return { id, actorId, actionId: RECALL_KNOWLEDGE, targetIds: [targetId] };
}

function isOppositeSide(a: Combatant, b: Combatant): boolean {
  return (a.side === 'enemy') !== (b.side === 'enemy');
}

function bestMeleeReachFt(actor: Combatant): number {
  const melee = actor.weapons.filter((w) => !w.isRanged);
  if (melee.length === 0) return meleeReachFt(actor);
  return Math.max(...melee.map((w) => meleeReachFt(actor, w)));
}

export function bestKnowledgeSkillForActor(actor: Combatant): { skill: SkillKey; modifier: number } | undefined {
  if (!actor.skills) return undefined;
  let best: { skill: SkillKey; modifier: number } | undefined;
  for (const skill of KNOWLEDGE_SKILLS) {
    const raw = actor.skills[skill];
    const hasSkill = Number.isFinite(raw) || enemyUnlistedSkillBase(actor, skill) !== undefined;
    if (!hasSkill) continue;
    const mod = resolveCombatSkillCheck(actor, skill, [], 'rolled-skill').total;
    if (!Number.isFinite(mod)) continue;
    if (!best || mod > best.modifier) best = { skill, modifier: mod };
  }
  return best;
}

export function hasRecalledKnowledgeOnTarget(actor: Combatant, targetId: string): boolean {
  return hasScopedEffect(actor.sourceScopedEffects ?? [], {
    ownerId: actor.id,
    targetId,
    sourceId: RECALL_SCOPED_SOURCE,
    option: 'attempted',
  });
}

function deriveRecallReveal(
  target: Combatant,
  degree: DegreeOfSuccess,
): {
  revealedWeakSave?: SaveKey;
  revealedDamageType?: string;
  revealedDamageResponse?: 'weak' | 'resisted' | 'immune';
} {
  if (degree !== 'success' && degree !== 'criticalSuccess') return {};
  const saves = ([
    { key: 'fortitude', val: target.saves.fortitude },
    { key: 'reflex', val: target.saves.reflex },
    { key: 'will', val: target.saves.will },
  ] satisfies { key: SaveKey; val: number }[]).sort((a, b) => a.val - b.val);
  const weakSave = saves[0]?.key;

  let dmgType: string | undefined;
  let dmgResponse: 'weak' | 'resisted' | 'immune' | undefined;
  const firstWeak = target.weaknesses?.[0];
  const firstImmune = target.immunities?.[0];
  const firstResist = target.resistances?.[0];
  if (firstWeak?.type) {
    dmgType = firstWeak.type.toLowerCase();
    dmgResponse = 'weak';
  } else if (firstImmune) {
    dmgType = firstImmune.toLowerCase();
    dmgResponse = 'immune';
  } else if (firstResist?.type) {
    dmgType = firstResist.type.toLowerCase();
    dmgResponse = 'resisted';
  }

  if (degree === 'criticalSuccess') {
    return {
      ...(weakSave ? { revealedWeakSave: weakSave } : {}),
      ...(dmgType && dmgResponse ? { revealedDamageType: dmgType, revealedDamageResponse: dmgResponse } : {}),
    };
  }
  // Standard success reveals one actionable fact (weakness/immunity if notable, else weakest save).
  if (dmgType && dmgResponse === 'weak') {
    return { revealedDamageType: dmgType, revealedDamageResponse: dmgResponse };
  }
  if (weakSave) return { revealedWeakSave: weakSave };
  if (dmgType && dmgResponse) {
    return { revealedDamageType: dmgType, revealedDamageResponse: dmgResponse };
  }
  return {};
}

function commonActorReady(actor: Combatant | undefined, g: StrikeGeometry | undefined): actor is Combatant {
  return Boolean(
    actor &&
      g &&
      !g.regeneration?.grants.length &&
      g.turnOwnerId === actor.id &&
      !actor.defeated &&
      actor.currentHp > 0 &&
      !cannotAct(actor) &&
      !hasCondition(actor, 'Confused') &&
      !hasCondition(actor, 'Fleeing'),
  );
}

export function ordinaryDemoralizeAvailable(
  state: readonly Combatant[],
  actorId: string,
  targetId: string,
  g?: StrikeGeometry,
  choice?: SocialChoice,
): boolean {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  if (!commonActorReady(actor, g) || !target) return false;
  return ordinaryDemoralizeTarget(actor, target, g!.tileMap, actor ? styleRangeFt(actor, choice) : undefined, styleLoses(actor, choice?.style));
}

export function ordinaryFeintAvailable(
  state: readonly Combatant[],
  actorId: string,
  targetId: string,
  g?: StrikeGeometry,
  choice?: SocialChoice,
): boolean {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  if (!commonActorReady(actor, g) || !target || target.defeated || target.currentHp <= 0) return false;
  if (!isOppositeSide(actor, target)||explicitEffectTraitImmunities(target,['mental'],'limited').length) return false;
  if (combatActionRestrictions(actor, tacticalSkillAction('feint')).length) return false;
  if (!Number.isFinite(actor.skills?.deception) && enemyUnlistedSkillBase(actor, 'deception') === undefined) return false;
  if (!Number.isFinite(target.perception)) return false;
  if (unseenStateFor(target, actor) === 'undetected') return false;
  const styled = styleRangeFt(actor, choice);
  if (styled !== undefined) return creatureDistanceFt(actor, target) <= styled && !checkCreatureLine(actor, target, g!.tileMap, styled).blocked;
  const reach = bestMeleeReachFt(actor);
  return withinCreatureReach(actor, target, reach) && !checkCreatureLine(actor, target, g!.tileMap, reach, true).blocked;
}

export function ordinaryTakeCoverAvailable(
  state: readonly Combatant[],
  actorId: string,
  g?: StrikeGeometry,
): boolean {
  const actor = state.find((c) => c.id === actorId);
  if (!commonActorReady(actor, g)) return false;
  if (hasCondition(actor, 'Taking Cover')) return false;
  if (combatActionRestrictions(actor, tacticalSkillAction('take_cover')).length) return false;
  return canTakeCoverForCrossbow(state, actor, { encounter: g!.encounter, tileMap: g!.tileMap });
}

export function ordinaryHideAvailable(
  state: readonly Combatant[],
  actorId: string,
  g?: StrikeGeometry,
): boolean {
  const actor = state.find((c) => c.id === actorId);
  if (!commonActorReady(actor, g)) return false;
  if (!Number.isFinite(actor.skills?.stealth) && enemyUnlistedSkillBase(actor, 'stealth') === undefined) return false;
  return nativeHideAvailable(state,actor,g!);
}

export function ordinaryPrepareAidAvailable(
  state: readonly Combatant[],
  actorId: string,
  allyId: string,
  g?: StrikeGeometry,
): boolean {
  const actor = state.find((c) => c.id === actorId);
  const ally = state.find((c) => c.id === allyId);
  if (!commonActorReady(actor, g) || !ally || ally.id === actor.id) return false;
  if (actor.side !== ally.side || ally.defeated || ally.currentHp <= 0) return false;
  if (actor.preparedAidForId || !combatReactionEligible(actor)) return false;
  if (combatActionRestrictions(actor, tacticalSkillAction('aid')).length) return false;
  return creatureDistanceFt(actor, ally) <= 30 && !checkCreatureLine(actor, ally, g!.tileMap, 30).blocked;
}

export function ordinaryRecallKnowledgeAvailable(
  state: readonly Combatant[],
  actorId: string,
  targetId: string,
  g?: StrikeGeometry,
): boolean {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  if (!commonActorReady(actor, g) || !target || target.defeated || target.currentHp <= 0) return false;
  if (!isOppositeSide(actor, target)) return false;
  if (hasCondition(actor, 'Raging') && !hasCondition(actor, 'Moment of Clarity')) return false;
  if (combatActionRestrictions(actor, { id: RECALL_KNOWLEDGE, traits: ['concentrate', 'secret'] }).length) return false;
  if (hasRecalledKnowledgeOnTarget(actor, target.id)) return false;
  if (unseenStateFor(target, actor) === 'undetected') return false;
  if (checkCreatureLine(actor, target, g!.tileMap).blocked) return false;
  return Boolean(bestKnowledgeSkillForActor(actor));
}

export function applyOrdinaryTacticalChange(
  state: readonly Combatant[],
  change: StateChange,
  g?: StrikeGeometry,
): Combatant[] {
  const data = change.data;
  const kind = data.kind as OrdinaryTacticalKind;
  const definition = ordinaryTacticalDefinitions.find((d) => d.effects[0].data.kind === kind && isJson(change.source) && isJson(d.source) && equalJson(d.source, change.source));
  if (
    !definition ||
    !g ||
    !isJson(change.source) ||
    !isJson(definition.source) ||
    !equalJson(change.source, definition.source)
  ) {
    throw Error('Invalid tactical action change');
  }
  const actor = state.find((c) => c.id === change.entityId);
  if (!actor) throw Error('Missing tactical action actor');

  switch (kind) {
    case 'demoralize':
    case 'enjoy-the-show':
    case 'feint': {
      const targetId = typeof data.targetId === 'string' ? data.targetId : undefined;
      const target = targetId ? state.find((c) => c.id === targetId) : undefined;
      const choice = readSocialChoice(data.choice);
      const natural = data.natural;
      const fortune = data.fortune;
      if (!target || !choice || (fortune !== undefined && !validFortune(fortune))) throw Error('Invalid ' + kind + ' receipt');
      const guide = data.guidedBy === undefined ? undefined : ampedGuidanceCasters(state, actor.id, g.tileMap).find((c) => c.id === data.guidedBy);
      if (data.guidedBy !== undefined && !guide) throw Error('Amped Guidance unavailable');
      const available = socialAvailable(state, kind, actor.id, target.id, g, choice);
      const recordedAid = data.aid as { aiderId?: unknown; natural?: unknown } | undefined;
      const plan = available ? planSocialCheck(state, actor, target, kind, choice, g, recordedAidDie(recordedAid?.natural), guide && ampedGuidanceBonus(guide)) : undefined;
      if (!plan || !sameAid(plan, data.aid)) throw Error(kind + ' eligibility changed');
      if (plan.fixed ? natural !== null : typeof natural !== 'number' || !Number.isInteger(natural) || natural < 1 || natural > 20) {
        throw Error('Invalid ' + kind + ' die');
      }
      const n = plan.fixed ? 10 : (natural as number);
      const degree = socialDegree(plan, n, fortune as SocialFortune | undefined);
      if (degree !== data.degree || plan.dc !== data.dc || socialTotal(plan, n) !== data.total) throw Error(kind + ' check evidence mismatch');
      if (fortune !== undefined && (plan.fixed || (fortune === 'hero-point' ? !(plan.actor.heroPoints > 0) : !(['failure', 'criticalFailure'] as const).some((d) => socialFortuneOptions(plan, d, combatImmunityClock(g), n - 1).includes(fortune as SocialFortune)) || (fortune === 'Elven Persistence' && persistentNatural(plan.actor, plan.skill, 'failure', { natural: n - 1, modifier: plan.modifier }) !== n)))) {
        throw Error('Fortune unavailable');
      }
      const seen = fortune === SQUAWK ? settleSquawk(state, actor.id, target.id, change.id + ':squawk', combatImmunityClock(g)) : state;
      const settled = settleSocialCheck(seen, plan, degree, change.id, fortune as SocialFortune | undefined, g.nowSeconds, g.turnOwnerId);
      return guide ? payAmpedGuidance(settled, guide.id, actor.id) : settled;
    }
    case 'take-cover': {
      if (!ordinaryTakeCoverAvailable(state, actor.id, g)) {
        throw Error('Take Cover eligibility changed');
      }
      return settleCombatConditionGrants(state, actor.id, [{ name: 'Taking Cover' }], {
        sourceId: actor.id,
        applicationId: change.id,
      });
    }
    case 'hide': {
      const natural = data.natural;
      if (typeof natural !== 'number' || !Number.isInteger(natural) || natural < 1 || natural > 20) {
        throw Error('Invalid Hide receipt');
      }
      if (!ordinaryHideAvailable(state, actor.id, g)) {
        throw Error('Hide eligibility changed');
      }
      const result = resolveCombatHide(
        state,
        actor,
        encounterHideShelter(state, actor, g),
        natural,
        undefined,
        combatEffectClock(state, g),
      );
      return state.map((c) => (c.id === actor.id ? { ...c, conditions: result.conditions } : c));
    }
    case 'aid': {
      const targetId = typeof data.targetId === 'string' ? data.targetId : undefined;
      if (!targetId || !ordinaryPrepareAidAvailable(state, actor.id, targetId, g)) {
        throw Error('Aid eligibility changed');
      }
      const oneForAll = data.oneForAll === true;
      const assured = oneForAll ? undefined : aidAssuranceChoice(actor, data.assuranceSkill);
      if (assured === false || (oneForAll && !ownsOneForAll(actor))) throw Error('Invalid Aid preparation');
      return state.map((c) =>
        c.id !== actor.id
          ? c
          : {
              ...c,
              preparedAidForId: targetId,
              preparedAidAssuranceSkill: assured,
              conditions: oneForAll
                ? [...c.conditions.filter((k) => k.name !== 'One for All'), { name: 'One for All', vsId: targetId, sourceId: c.id, expiresOnId: c.id, expiresAt: 'start', durationRounds: 1 }]
                : c.conditions,
            },
      );
    }
    case 'recall-knowledge': {
      const targetId = typeof data.targetId === 'string' ? data.targetId : undefined;
      const natural = data.natural;
      if (!targetId || typeof natural !== 'number' || !Number.isInteger(natural) || natural < 1 || natural > 20) {
        throw Error('Invalid Recall Knowledge receipt');
      }
      if (!ordinaryRecallKnowledgeAvailable(state, actor.id, targetId, g)) {
        throw Error('Recall Knowledge eligibility changed');
      }
      const target = state.find((c) => c.id === targetId)!;
      const best = bestKnowledgeSkillForActor(actor);
      if (!best) throw Error('Missing Recall Knowledge skill');
      const dc = 14 + Math.max(0, target.level);
      const degree = checkDegreeFor(actor, natural, natural + best.modifier, dc);
      if (degree !== data.degree || dc !== data.dc) {
        throw Error('Recall Knowledge replay mismatch');
      }
      return state.map((c) =>
        c.id === actor.id
          ? {
              ...spendCheckMisfortune(c),
              sourceScopedEffects: refreshScopedEffect(
                c.sourceScopedEffects ?? [],
                { ownerId: c.id, targetId, sourceId: RECALL_SCOPED_SOURCE, option: 'attempted' },
                { kind: 'turns', actorId: c.id, boundary: 'end', remaining: 10 },
              ),
            }
          : c,
      );
    }
  }
}

function validFortune(v: unknown): boolean {
  return v === 'hero-point' || v === SQUAWK || v === 'Elven Persistence' || v === 'Halfling Luck' || v === "Cat's Luck" || v === "Let's Try That Again" || v === 'Spiritual Guides';
}
function socialPlanFor(state: readonly Combatant[], c: EffectInvocation['action']['context'], kind: SocialKind, actor: Combatant, target: Combatant, g: StrikeGeometry, aidRoll?: () => number, lift?: NumericModifier) {
  const choice = readSocialChoice(c.facts['social.choice']);
  return choice ? planSocialCheck(state, actor, target, kind, choice, g, aidRoll, lift) : undefined;
}
/** Replays a recorded prepared Aid die; null means no die was rolled. */
export function recordedAidDie(n: unknown): () => number {
  return () => {
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 20) throw Error('Missing prepared Aid die');
    return n;
  };
}
const aidRecord = (plan: SocialPlan): Record<string, Json> => (plan.aid ? { aid: { aiderId: plan.aid.aiderId, natural: plan.aid.natural } } : {});
function sameAid(plan: SocialPlan, recorded: unknown): boolean {
  const r = recorded as { aiderId?: unknown } | undefined;
  return plan.aid ? r?.aiderId === plan.aid.aiderId : recorded === undefined;
}
function socialEvent(i: EffectInvocation, plan: SocialPlan, natural: number | null, suffix: string, window: string | undefined, fortune?: SocialFortune): RuleEvent {
  const c = i.action.context;
  const n = natural ?? 10;
  const degree = socialDegree(plan, n, fortune);
  return {
    id: i.occurrenceId + suffix,
    transactionId: c.instance!.rootId,
    actorId: plan.actor.id,
    actionId: c.actionId,
    targetIds: [plan.target.id],
    instance: c.instance,
    type: window ? 'check.after' : 'check.degree',
    data: {
      kind: window ? plan.kind + '-roll' : plan.kind,
      ...(window ? { window } : {}),
      skill: plan.skill,
      label: socialLabel(plan),
      natural,
      total: socialTotal(plan, n),
      dc: plan.dc,
      degree,
      ...(plan.kind === 'demoralize' ? { frightened: degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0 } : {}),
      ...(plan.choice.assured ? { assured: true } : {}),
      ...(plan.choice.overextend ? { overextend: true } : {}),
      ...(plan.aid ? { aidValue: plan.aid.value } : {}),
    },
  };
}
function socialResult(i: EffectInvocation, plan: SocialPlan, natural: number | null, fortune: SocialFortune | undefined, guidedBy?: string) {
  const n = natural ?? 10;
  const event = socialEvent(i, plan, natural, fortune ? ':reroll' : ':result', undefined, fortune);
  const source = i.action.definition.source;
  return {
    status: 'continue' as const,
    changes: [{
      id: i.occurrenceId + ':settle',
      type: ORDINARY_TACTICAL,
      entityId: plan.actor.id,
      source,
      data: {
        kind: plan.kind,
        targetId: plan.target.id,
        natural,
        total: socialTotal(plan, n),
        dc: plan.dc,
        degree: socialDegree(plan, n, fortune),
        choice: { ...plan.choice },
        ...(fortune ? { fortune } : {}),
        ...(guidedBy ? { guidedBy } : {}),
        ...aidRecord(plan),
      },
    }],
    events: [event],
    trace: [{ phase: 'effect' as const, ruleId: i.action.definition.id, outcome: 'applied' as const, detail: `${socialLabel(plan)} ${socialTotal(plan, n)} vs DC ${plan.dc} (${socialDegree(plan, n, fortune)})`, source }],
  };
}

export function createOrdinaryTacticalHandler(g: StrikeGeometry): EffectHandler<Combatant[]> {
  function read(state: readonly Combatant[], i: EffectInvocation, paid = true) {
    const c = i.action.context;
    const d = ordinaryTacticalDefinitions.find((def) => def.id === c.actionId);
    if (
      !d ||
      !isJson(d) ||
      !isJson(i.action.definition) ||
      !equalJson(d, i.action.definition) ||
      !isJson(i.effect) ||
      !isJson(d.effects[0]) ||
      !equalJson(i.effect, d.effects[0]) ||
      !c.instance
    ) {
      return undefined;
    }
    const kind = d.effects[0].data.kind as OrdinaryTacticalKind;
    const targetId = c.targetIds[0];
    const ok =
      kind === 'demoralize' || kind === 'feint' || kind === 'enjoy-the-show'
        ? Boolean(targetId && socialAvailable(state, kind, c.actorId, targetId, g, readSocialChoice(c.facts['social.choice'])))
          : kind === 'take-cover'
            ? ordinaryTakeCoverAvailable(state, c.actorId, g)
            : kind === 'hide'
              ? ordinaryHideAvailable(state, c.actorId, g)
              : kind === 'aid'
                ? Boolean(targetId && ordinaryPrepareAidAvailable(state, c.actorId, targetId, g))
                : Boolean(targetId && ordinaryRecallKnowledgeAvailable(state, c.actorId, targetId, g));
    if (!ok) return undefined;
    const actor = state.find((u) => u.id === c.actorId)!;
    const target = targetId ? state.find((u) => u.id === targetId) : undefined;
    if (isSocial(kind) && (!target || !socialPlanFor(state, c, kind, actor, target, g))) return undefined;
    if (isSocial(kind) && socialStyle(readSocialChoice(c.facts['social.choice'])?.style ?? '')?.afterComposition && !afterComposition(actor, paid)) return undefined;
    if (kind === 'aid' && (d.id === ONE_FOR_ALL ? !ownsOneForAll(actor) || c.facts['aid.assurance'] !== undefined : aidAssuranceChoice(actor, c.facts['aid.assurance']) === false)) return undefined;
    return { c, d, kind, actor, target };
  }

  /** The same check with an ally's amped Guidance added; the prepared Aid die is not rolled again. */
  function liftedBy(state: readonly Combatant[], i: EffectInvocation, plan: SocialPlan, casterId: string): SocialPlan {
    const caster = state.find((u) => u.id === casterId);
    const lifted = caster && socialPlanFor(state, i.action.context, plan.kind, plan.actor, plan.target, g, recordedAidDie(plan.aid?.natural), ampedGuidanceBonus(caster));
    if (!lifted) throw Error('Amped Guidance unavailable');
    return lifted;
  }
  const guidance = (state: readonly Combatant[], i: EffectInvocation, plan: SocialPlan, natural: number, fortune: SocialFortune | undefined) =>
    plan.fixed
      ? []
      : guidedChoices(state, plan.actor.id, g, i.occurrenceId + ':guidance', socialDegree(plan, natural, fortune), (bonus) => {
          const lifted = socialPlanFor(state, i.action.context, plan.kind, plan.actor, plan.target, g, recordedAidDie(plan.aid?.natural), bonus);
          return socialDegree(lifted ?? plan, natural, fortune);
        });
  /** A failed check may still be lifted by an ally's amped Guidance before it settles. */
  function conclude(state: readonly Combatant[], i: EffectInvocation, plan: SocialPlan, natural: number, fortune: SocialFortune | undefined) {
    const choices = guidance(state, i, plan, natural, fortune);
    if (!choices.length) return socialResult(i, plan, natural, fortune);
    return {
      status: 'pending' as const,
      windowId: i.occurrenceId + ':guidance',
      choices,
      continuation: { natural, guided: true, ...(fortune ? { fortune } : {}), ...aidRecord(plan) },
      changes: [],
      events: [socialEvent(i, plan, natural, ':guidance', 'amped-guidance', fortune)],
      trace: [],
    };
  }

  return {
    type: ORDINARY_TACTICAL,
    validate(state, i) {
      return read(state, i, false)
        ? []
        : [{ code: 'ordinary-tactical-unavailable', ruleId: i.effect.id, message: 'Tactical action or target unavailable' }];
    },
    resume(state, i, continuation, decision, random) {
      const plan0 = read(state, i);
      if (!plan0 || !isSocial(plan0.kind) || !plan0.target) throw Error('Unavailable tactical action');
      const saved = isJson(continuation) && typeof continuation === 'object' && !Array.isArray(continuation) ? (continuation as { natural?: unknown; aid?: { natural?: unknown }; guided?: unknown; fortune?: unknown }) : {};
      const plan = socialPlanFor(state, plan0.c, plan0.kind, plan0.actor, plan0.target, g, recordedAidDie(saved.aid?.natural));
      const first = saved.natural;
      if (!plan || !sameAid(plan, saved.aid) || plan.fixed || typeof first !== 'number' || !Number.isInteger(first) || first < 1 || first > 20) throw Error('Invalid fortune continuation');
      if (saved.guided === true) {
        const fortune = saved.fortune === undefined ? undefined : validFortune(saved.fortune) ? (saved.fortune as SocialFortune) : null;
        const choice = guidance(state, i, plan, first, fortune ?? undefined).find((o) => o.id === decision.choiceId);
        if (fortune === null || decision.windowId !== i.occurrenceId + ':guidance' || (decision.choiceId !== null && !choice)) throw Error('Stale amped Guidance decision');
        return choice ? socialResult(i, liftedBy(state, i, plan, choice.reactorId), first, fortune, choice.reactorId) : socialResult(i, plan, first, fortune);
      }
      const options = socialFortuneOptions(plan, socialDegree(plan, first), combatImmunityClock(g), first);
      const eventId = i.occurrenceId + ':check';
      const picked = decision.choiceId === null ? undefined : options.find((o) => JSON.stringify([eventId, plan.actor.id, o]) === decision.choiceId);
      if (decision.windowId !== i.occurrenceId + ':fortune' || (decision.choiceId !== null && !picked)) throw Error('Stale fortune decision');
      if (!picked || picked === SQUAWK) return conclude(state, i, plan, first, picked);
      if (picked === 'Elven Persistence') return socialResult(i, plan, persistentNatural(plan.actor, plan.skill, socialDegree(plan, first), { natural: first, modifier: plan.modifier })!, picked);
      const second = checkedDie(dieRollerFromRandom(random), 20);
      const natural = picked === 'hero-point' ? second : selectAncestryLuckRoll(picked, first, second, (n) => socialDegree(plan, n));
      return conclude(state, i, plan, natural, picked);
    },
    begin(state, i, random) {
      const plan = read(state, i);
      if (!plan) throw Error('Unavailable tactical action');
      const { c, d, kind, actor, target } = plan;
      const roll = dieRollerFromRandom(random);
      const source = d.source;

      if (isSocial(kind) && target) {
        const plan = socialPlanFor(state, c, kind, actor, target, g, () => checkedDie(roll, 20));
        if (!plan) throw Error('Unavailable ' + kind);
        if (plan.fixed) return socialResult(i, plan, null, undefined);
        const natural = rollSkillDie(actor, (sides) => checkedDie(roll, sides));
        const options = g.outcomeWindows ? socialFortuneOptions(plan, socialDegree(plan, natural), combatImmunityClock(g), natural) : [];
        if (!options.length) return conclude(state, i, plan, natural, undefined);
        const event = socialEvent(i, plan, natural, ':check', 'hero');
        return {
          status: 'pending',
          windowId: i.occurrenceId + ':fortune',
          choices: options.map((o) => ({
            id: JSON.stringify([event.id, actor.id, o]),
            eventId: event.id,
            reactorId: actor.id,
            actionId: o === 'hero-point' ? 'fortune:hero-point' : o === SQUAWK ? SQUAWK_REACTION : 'fortune:ancestry-skill:' + o,
          })),
          continuation: { natural, ...aidRecord(plan) },
          changes: [],
          events: [event],
          trace: [],
        };
      }

      if (kind === 'take-cover') {
        const event: RuleEvent = {
          id: i.occurrenceId + ':cover',
          transactionId: c.instance!.rootId,
          actorId: actor.id,
          actionId: d.id,
          targetIds: [],
          instance: c.instance,
          type: 'condition.apply',
          data: { kind: 'take-cover', condition: 'Taking Cover' },
        };
        return {
          status: 'continue',
          changes: [{ id: i.occurrenceId + ':settle', type: ORDINARY_TACTICAL, entityId: actor.id, source, data: { kind } }],
          events: [event],
          trace: [{ phase: 'effect', ruleId: d.id, outcome: 'applied', detail: 'Taking Cover (+2/+4 AC)', source }],
        };
      }

      if (kind === 'hide') {
        const natural = checkedDie(roll, 20);
        const result = resolveCombatHide(
          state,
          actor,
          encounterHideShelter(state, actor, g),
          natural,
          undefined,
          combatEffectClock(state, g),
        );
        const event: RuleEvent = {
          id: i.occurrenceId + ':hide',
          transactionId: c.instance!.rootId,
          actorId: actor.id,
          actionId: d.id,
          targetIds: [],
          instance: c.instance,
          type: 'check.after',
          data: { kind: 'hide', secret: true, hiddenFrom: result.hiddenFrom, observerCount: result.checks.length },
        };
        return {
          status: 'continue',
          changes: [{ id: i.occurrenceId + ':settle', type: ORDINARY_TACTICAL, entityId: actor.id, source, data: { kind, natural } }],
          events: [event],
          trace: [{ phase: 'effect', ruleId: d.id, outcome: 'applied', detail: `Hide (secret) hidden from ${result.hiddenFrom}/${result.checks.length} observers`, source }],
        };
      }

      if (kind === 'aid' && target) {
        const event: RuleEvent = {
          id: i.occurrenceId + ':aid',
          transactionId: c.instance!.rootId,
          actorId: actor.id,
          actionId: d.id,
          targetIds: [target.id],
          instance: c.instance,
          type: 'action.choice',
          data: { kind: 'prepare-aid', allyId: target.id, allyName: target.name },
        };
        return {
          status: 'continue',
          changes: [{ id: i.occurrenceId + ':settle', type: ORDINARY_TACTICAL, entityId: actor.id, source, data: { kind, targetId: target.id, ...(d.id === ONE_FOR_ALL ? { oneForAll: true } : {}), ...(typeof c.facts['aid.assurance'] === 'string' ? { assuranceSkill: c.facts['aid.assurance'] } : {}) } }],
          events: [event],
          trace: [{ phase: 'effect', ruleId: d.id, outcome: 'applied', detail: `Prepared to Aid ${target.name}`, source }],
        };
      }

      // recall-knowledge
      if (!target) throw Error('Missing Recall Knowledge target');
      const best = bestKnowledgeSkillForActor(actor)!;
      const natural = rollSkillDie(actor, (sides) => checkedDie(roll, sides));
      const dc = 14 + Math.max(0, target.level);
      const total = natural + best.modifier;
      const degree = checkDegreeFor(actor, natural, total, dc);
      const reveal = deriveRecallReveal(target, degree);
      const event: RuleEvent = {
        id: i.occurrenceId + ':recall',
        transactionId: c.instance!.rootId,
        actorId: actor.id,
        actionId: d.id,
        targetIds: [target.id],
        instance: c.instance,
        type: 'check.degree',
        data: {
          kind: 'recall-knowledge',
          skill: best.skill,
          secret: true,
          degree,
          dc,
          ...(reveal.revealedWeakSave ? { revealedWeakSave: reveal.revealedWeakSave } : {}),
          ...(reveal.revealedDamageType ? { revealedDamageType: reveal.revealedDamageType } : {}),
          ...(reveal.revealedDamageResponse ? { revealedDamageResponse: reveal.revealedDamageResponse } : {}),
        },
      };
      return {
        status: 'continue',
        changes: [{ id: i.occurrenceId + ':settle', type: ORDINARY_TACTICAL, entityId: actor.id, source, data: { kind, targetId: target.id, natural, dc, degree } }],
        events: [event],
        trace: [{ phase: 'effect', ruleId: d.id, outcome: 'applied', detail: `Recall Knowledge (${best.skill}) ${degree}`, source }],
      };
    },
  };
}
