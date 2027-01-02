import { settleActionStart } from './combatActionDebit';
import { checkDegreeFor, takeTime } from '../combat/unhurriedCheck';
import { ridingFeat } from './mountedCombat';
import { QUICK_HARVEST, inCrop, ownsTillerFeat } from './bellflowerCrop';
import { CHRONOSKIMMER_ID as CHRONOSKIMMER } from './initiativeFreeActions';
import { activeAnimal, ownsBeastmasterFeat } from './beastmasterFeats';
import { PACK_MOVEMENT, owePackMovement } from './sustainedGifts';
import {CUTTING_HEAVEN,cuttingHeavenChoices} from './handwrapsRunes';
import {shareOverdrive,OVERDRIVE_ALLY} from './inventorOverdrive';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import { attackMisfortune, spendAttackMisfortune } from '../combat/attackMisfortune';
import { TOME_ADEPT, ownsTomeAdept } from './implementAdept';
import { ZEALOUS_RUSH, zealousRushStrideFt } from './vitalityRiders';
import {grantTemporaryImmunity,temporaryImmunityActivity} from '../effects/temporaryImmunity';
import { COMMUNITY_KNOWLEDGE, INCREDIBLE_IMPROVISATION, NANITE_SURGE, surgeDetail, skillSurgeIssue, spendSkillSurge, type SkillSurgeId } from './skillSurge';
import { KEEP_UP_APPEARANCES, foolObservers } from './keptAppearances';
import { THEORETICAL_ACUMEN, spendAcumen } from './theoreticalAcumen';
import { consumeSkillGuidance } from '../../playerRules';
import { ASTRAL_TETHER, ASTRAL_TETHER_FT, tetherTo } from './astralTether';
import {heldBy} from './conditionDependencies';
import { justUnleashed } from './psychicPsyche';
import { DEFENSIVE_NEEDLES, DEFIANCE_UNTO_DEATH, DEMONBLOOD_FRENZY, SHAME_THE_SIN, grabber, lostWill, needleDamage, shameFormula, sinVulnerability } from './conditionResponses';
import { EVADE_DOOM, FORTIFIED_MIND, VIGOROUS_HEALTH, shrugOff, AVENGE_IN_GLORY, CARETAKERS_RESTORATION, CREATURE_COMFORTS, KEEP_THE_PARTY_GOING, LIFE_GIVING_MAGIC, MAIDENS_MENDING, POLYMORPHIC_ESCAPE, RAZZLE_DAZZLE, SAVOR_THE_HUNT, HASTY_CELEBRATION, INSCRIBED_BLAST, STRIX_VENGEANCE, FEED_ON_PAIN, MASK_OF_PAIN, PRIDE_IN_ARMS, VICTORIOUS_VIGOR, fedOn, maskDice, vigor, THOUSAND_YEAR_GRUDGE, VOMIT_STOMACH, celebrants, appearanceObservers, answerConditionResponse, brokenAt, castHp, partyGoingRecipients, savoredHp, takeConditionResponse } from './conditionResponses';
import { REASSURING_PRESENCE, applySourceImmunity, combatImmunityClock, sourceImmunityBlocks, sourceImmunityChange } from './combatSourceImmunity';
import { SAVE_AIDS, prepareSaveAid } from './preparedAid';
import { ABLATION_ENERGY } from './spellshapes';
import { canTellMonsterHunter } from './monsterHunter';
import { dealtDamageThisTurn } from '../combat/dealtDamage';
import { GHOST_WRANGLER_SOURCE, STRATEGIC_REPOSE, strategicReposeChosen } from '../combat/classFeatPassives';
import { RELINQUISH_CONTROL, ownsPracticeFeat } from '../../animistPractices';
import { DIABOLIC_CERTITUDE, consumeTurnStartTrigger, isDevil, turnStartTriggerOpen } from './turnStartTriggers';
import { RAGE, enterRage, rageIssue, rageOptions } from './rage';
import { HAFT_STRIKER_STANCE, hasStrikingHaft } from './haftStriker';
import { BORN_TO_THE_TREES } from './treeAdaptation';
import { RAVEL_OF_THORNS, WINTER_SLEET, growStanceTerrain } from './auraStanceTerrain';
import { finishImpulse, impulseActions, impulseIssue, runImpulse } from './impulseActions';
import { designateSafeElements, safeElementsLimit, safeFromAura } from './safeElements';
import type { Combatant, ConditionInstance, DegreeOfSuccess, SkillKey } from '../../../types/pf2e';
import type { ActionDefinition, ActionRequest, Json, RuleEvent, RuleIssue, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import { openActionDecision, resolveActionDecision, type ActionDecision, type ActionOption } from '../core/actionDecision';
import { dieRollerFromRandom, evaluateCheckDegree, resolveFlatCheck } from '../resolution/checks';
import { basicSaveMultiplier, scaleDamage } from '../resolution/damage';
import { levelBasedDC } from '../resolution/levelBasedDC';
import type { StrikeGeometry } from './atomicStrike';
import {
  getEffectiveSave,
  getEffectiveSkill,
  resolveCombatPerceptionCheck,
  resolveCombatPerceptionDC,
  resolveCombatSkillCheck,
  classOrSpellDC,resolveRolledEffectSave,
  resolveTargetedCombatSkillCheck,
} from '../combat/statistics';
import { footprintFits, occupiesSquare, canPlaceFootprint, creatureDistanceFt, creatureSizeRank, footprintsOverlap, getPf2eDistanceFt3D, getTileElevationFt, withinCreatureReach, isNear } from '../combat/gridGeometry';
import { encounterHideShelter, resolveCombatHide, applyAlarmingDisappearance } from './combatHide';
import { combatEffectClock } from './reviewedAuraBoundary';
import { MIRRORS_REFLECTION, actFromReflection, mirrorSettleSpace, mirrorSpace, reflectInto, MIRROR_ADEPT_ID, mirrorSelvesBeside, planMirrorShatter } from '../effects/mirrorSelf';
import { checkCreatureLine, getTargetVisibilityState } from '../combat/visibility';
import { cannotAct, getConditionValue, hasCondition, reduceLiveCondition, unseenStateFor } from '../combat/conditionState';
import { forcedMovementPermission, settleForcedMovementPath } from '../combat/legacyBoardMovement';
import { updateCombatantsWithEnemyIntel } from '../combat/enemyDeduction';
import { DIVERTING_VORTEX, exclusiveScopedEffect, hasScopedEffect, refreshScopedEffect, replaceExclusiveScopedEffect, removeScopedSource } from '../effects/sourceScopedEffects';
import type { EffectDuration } from '../effects/durations';
import { enterStance } from '../effects/stances';
import { BOUNCE_BOOST, bounceBoost } from '../combat/jumping';
import { combatReactionEligible, spendCombatReaction } from './combatReactionDebit';
import { acquiredClassFeat } from '../../playerClassFeatOwnership';
import { panacheAfterBravado } from '../../playerRules';
import { curseboundProblem, raiseCursebound } from '../../oracleClass';
import { combatActionRestrictions } from './combatConditionProjection';
import { explicitEffectTraitImmunities } from './creatureImmunity';
import { settleCombatConditionGrants, settleCombatConditionList } from './combatConditionGrants';
import { HELLBREAKERS_RESOLVE, grantCombatTemporaryHp } from './combatTemporaryHp';
import { applyCombatDamage } from './combatDamage';
import { settleOrdinaryStabilization } from './dyingState';
import { recordDivineDisharmony } from './feintAttackEffects';
import { HARSH_JUDGEMENT } from '../combat/creatureContextClassFeats';
import { mentalEffects } from './soothingVials';
import { anyOf, applyAssessmentFacts, assessmentFacts } from './strategicAssessment';
import { stepAlong } from './strikePressMovement';
import { equipImplement, implementHeld, isThaumaturge } from './thaumaturge';
import { validateSpellPoint } from './spellTargeting';
import { ACT_TOGETHER, DEFEND_SUMMONER, GLIDER_FORM, HAUNTING_VISAGE, MANIFEST_EIDOLON, MELD_INTO_EIDOLON, SHRINK_DISMISS, SHRINK_DOWN, SWARM_FORM, SWARMING_ASSAULT, TANDEM_MOVEMENT, UNMANIFEST_EIDOLON, actTogether, actTogetherModes, defendSummoner, eidolonOf, endShrink, gliderForm, hauntingVisage, isMeldedSummoner, manifestEidolon, meldIntoEidolon, shrinkDown, shrinkSizes, swarmingAssault, tandemMovement, toggleSwarmForm, unmanifest } from './eidolonActions';
import { GUARDIAN_FEAT_IDS, chooseCoveringStanceAlly, resolveArmoredCourage, resolveShieldingTaunt } from './guardianFollowups';
import { MAGUS_FEAT_IDS, resolveSpellParry } from './magusFollowups';
import { THAUMATURGE_FEAT_IDS, isDevotedToDeity } from './thaumaturgeFollowups';
import { callWizardlyTools } from './callWizardlyTools';
import { CORE_FINISH_FEAT_SPECS, ownsCoreFinishFeat } from './classFeatsL4CoreFinish';
import { CORE_REST_FEAT_SPECS, ownsCoreRestFeat } from './classFeatsL4CoreRest';
import {
  INSPIRING_MARSHAL_STANCE_ID,
  DREAD_MARSHAL_STANCE_ID,
  STRATEGIST_STANCE_ID,
  STEEL_YOURSELF_ID,
  SNAP_OUT_OF_IT_MARSHAL_ID,
  PUSH_BACK_THE_DEAD_ID,
  marshalAuraRadiusFt,
  DEVRIN_STANCE_ID,
  type MarshalStanceKey,
  resolveMarshalStance,
  resolveSteelYourself,
  resolveSnapOutOfItMarshal,
  resolvePushBackTheDead,
} from './marshalFollowups';
import { NONCORE_MARTIAL_FEAT_SPECS, ownsNonCoreMartialFeat, plantedBannerContains, plantedBannerCorner, plantBannerTempHp } from './classFeatsL4NonCoreMartial';
import { NONCORE_CASTER_FEAT_SPECS, ownsNonCoreCasterFeat } from './classFeatsL4NonCoreCasters';
import { applyCombatHealing } from './combatHealing';
import { applyLiveCompiledEffect } from './liveCompiledEffects';
import { removeCompiledEffect } from '../effects/compiledEffects';
import { membersOf, type TimedGrant } from '../../compendium/compiledSpells';
import { spendTimedAction, timedActionReady } from './timedActionCooldown';
import { roundUseIssue } from './abilityResources';
import { OVERFLOW_USE, airImpulsePledged } from './kineticistJunctions';
import { battleMedicineToolkit } from './combatToolkits';
import { DUELISTS_CHALLENGE } from './bespellStrikes';
import { ownsPublishedFeat } from '../imports/ownedRuleAdmission';
import { afflictionKind, reduceAfflictionStageCondition } from './afflictionConditions';
import { resolveSpellDC } from './spellChecks';
import { isLiving } from '../../spellEffects';
import { strikeRangeIncrement, weaponReady } from '../../playerRules';
import { CLOCKWORK_CELERITY, UNSTABLE_EFFECT } from './inventorInnovation';
import {wornArmorInnovationId} from './inventorArmorInnovation';
import {classFeatSwimEqualsLand} from '../combat/classFeatPassives';
import { MORTAL_VOW } from './bespellStrikes';
import { availableHands, equipWeapon, weaponHeld } from '../../playerEquipmentRules';
import { commanderBannerReady } from './commanderBanner';
import {commanderBannerAffects} from './commanderBannerAura';
import { GEOLOGIC_ATTUNEMENT, MAGNETIC_FIELD, THERMAL_NIMBUS_SOURCE, markThermalNimbus, polarityOf, setPolarity, type Polarity } from './kineticistAuraJunctions';
import { HARDWOOD_ARMOR, canCreateShield, createdArmor, endCreatedArmor, freeForImpulses, growArmor } from '../effects/createdArmor';
import { actorVerifiedArmorClassBasis } from './stagedEquipmentModifiers';
import { THOUSAND_VISIONS_SOURCE, thousandVisionsActive } from '../combat/classFeatPassives';
import { danceSeason, MASQUERADE_STANCE, masqueradeResistances, SEASON_TRAITS } from './masqueradeOfSeasons';
import { grantedMoveOptions, playGrantedMove } from './delegatedTacticMovement';
import { L4_CLASS_FEAT_EFFECT, L4_CLASS_FEAT_ACTION_SPECS, l4ActionFeatId, type L4ActionSpec } from './l4ClassFeatActionSpecs';

import { rollFormula } from '../../pf2eRules';
import { SKILL_FEAT_ACTIONS } from './skillFeatActions';
import { ANCESTRY_FEAT_ACTIONS, CHAMELEON, chameleonGrant, ownsChameleon } from './ancestryFeatActions';
import { TIMED_ANCESTRY_ACTIONS } from './ancestryTimedActions';
import { ANSWERING_ACTIONS } from './answeringActions';
import { RAGE_AND_STUDY_ACTIONS } from './martialFeatActions';
import { CASTER_FEAT_ACTIONS } from './casterFeatActions';
import { loneMeleeWeapon } from '../combat/levelSixClassFeats';
import { VESSEL_ACTIONS, otherShapes } from './vesselActions';
import { BILE_BURST, CHANGE_SHAPE } from './sustainedGifts';

export { L4_CLASS_FEAT_EFFECT, L4_CLASS_FEAT_ACTION_SPECS, type L4ActionSpec };

const COVER = 'feats:sMKUJQ29CYYoB7b0:cover';
const SPEC_BY_ID = new Map(L4_CLASS_FEAT_ACTION_SPECS.map((s) => [s.id, s]));

export const l4ClassFeatActionDefinitions: readonly ActionDefinition[] = L4_CLASS_FEAT_ACTION_SPECS.map((spec) => ({
  id: spec.id,
  source: { id: l4ActionFeatId(spec), kind: l4ActionFeatId(spec).startsWith('spells:') ? 'spell' as const : 'feat' as const, name: spec.name },
  automation: 'automated' as const,
  traits: { action: spec.traits.map((id) => ({ id })) },
  costs: spec.cost === 0 ? [] : [{ id: spec.id + ':cost', resource: 'actions' as const, amount: spec.cost ?? 1 }],
  target: spec.target === 'self' ? { kind: 'self' as const, min: 0, max: 0 } : { kind: 'creature' as const, min: 1, max: 1 },
  effects: [{ id: spec.id + ':effect', type: L4_CLASS_FEAT_EFFECT, data: {} }, ...(spec.traits.includes('unstable') ? [{ id: spec.id + ':unstable', type: UNSTABLE_EFFECT, data: {} }] : [])],
}));

export function l4ClassFeatRequest(
  id: string,
  actorId: string,
  actionId: string,
  targetIds: string[] = [],
  choices?: ActionRequest['choices'],
): ActionRequest {
  return { id, actorId, actionId, targetIds, ...(choices ? { choices } : {}) };
}

// ---------------------------------------------------------------- execution

/** One line of the action's result, shown in the combat log. */
interface ResultRow {
  readonly detail: string;
  readonly degree?: DegreeOfSuccess;
  readonly targetId?: string;
  readonly secret?: true;
}
/** Thrown when the action reaches a choice the player has not made yet. */
class ChoiceNeeded extends Error {
  constructor(readonly key: string, readonly options: readonly ActionOption<string>[]) {
    super('Choice needed: ' + key);
  }
}
class Unavailable extends Error {}

interface Run {
  readonly state: readonly Combatant[];
  readonly actor: Combatant;
  readonly spec: L4ActionSpec;
  readonly target?: Combatant;
  readonly g: StrikeGeometry;
  readonly roll: (sides: number) => number;
  /** Chosen before the action starts; always one of modeOptions(). */
  readonly mode?: string;
  /** The rank of the slot spell that was the actor's previous action. */
  readonly afterSlotRank?: number;
  /** Violent Unleash: the actor's previous action was Unleash Psyche. */
  readonly afterUnleash: boolean;
  /** The Strike that was the actor's previous action. */
  readonly lastStrike?: Combatant['lastActionStrike'];
  /** Paid for: what only the preflight can still see was checked there. */
  readonly started: boolean;
  /** A choice made after a roll. */
  ask(key: string, options: readonly ActionOption<string>[]): string;
  note(row: ResultRow): void;
}
type Execute = (r: Run) => Combatant[];
interface Behaviour {
  readonly run: Execute;
  /** Choices the player makes before paying, in the order offered. */
  readonly modes?: (r: Omit<Run, 'ask' | 'note' | 'roll' | 'mode'>) => readonly { key: string; label: string }[];
  /** What to say when there is nothing to choose. */
  readonly nothing?: string;
  /** The choice is a map square, checked by run(). */
  readonly freeMode?: true;
}

const need = (ok: unknown, reason: string): void => {
  if (!ok) throw new Unavailable(reason);
};
const targetOf = (r: Run): Combatant => {
  if (!r.target) throw new Unavailable('Choose a target');
  return r.target;
};
const patch = (state: readonly Combatant[], id: string, fn: (c: Combatant) => Combatant) => state.map((c) => (c.id === id ? fn(c) : c));
const turns = (actorId: string, boundary: 'start' | 'end', remaining: number): EffectDuration => ({ kind: 'turns', actorId, boundary, remaining });
const mark = (c: Combatant, sourceId: string, targetId: string, option: string, duration: EffectDuration): Combatant => ({
  ...c,
  sourceScopedEffects: refreshScopedEffect(c.sourceScopedEffects ?? [], { ownerId: c.id, targetId, sourceId, option }, duration),
});
const marked = (c: Combatant, sourceId: string, targetId: string, option: string) =>
  hasScopedEffect(c.sourceScopedEffects ?? [], { ownerId: c.id, targetId, sourceId, option });
/** The new state of a helper that explains why it refuses. */
const settled = (next: Combatant[] | string): Combatant[] => {
  if (typeof next === 'string') throw new Unavailable(next);
  return next;
};
/** Squares an ally could reach with the reaction this action gives them. */
const moveModes = (r: Pick<Run, 'state' | 'target' | 'g'>) =>
  r.target ? grantedMoveOptions(r.state, r.target.id, r.g).map((p) => ({ key: `${p.x},${p.y}`, label: `${p.x},${p.y}` })) : [];
const grantedMove = (r: Run, target: Combatant): Combatant[] => {
  const [x, y] = (r.mode ?? '').split(',').map(Number), next = playGrantedMove(r.state, target.id, x, y, r.g, 'stride', r.roll, r.spec.id);
  need(next, `${target.name} cannot safely go there`);
  r.note({ detail: `${target.name} Strides as a reaction`, targetId: target.id });
  next!.told.forEach(r.note);
  return next!.state;
};
/** Temporary immunity lasting `seconds` of game time, recorded on the feat's owner. */
const immunity = (r: Run, seconds: number): EffectDuration =>
  r.g.nowSeconds === undefined ? { kind: 'encounter', encounterId: r.g.encounter.id } : { kind: 'elapsed', expiresAtSeconds: r.g.nowSeconds + seconds };
const TEN_MINUTES = 600;
const CONNECT_THE_DOTS = 'feats:gwIgB6bMh0sruyX7';
/** Connect the Dots is spoken, so the ally has to hear and understand it. */
const dotsAlly = (actor: Combatant, c: Combatant) => c.id !== actor.id && !c.mergedFamiliar && canTellMonsterHunter(actor, c) && !marked(actor, CONNECT_THE_DOTS, c.id, 'immune');

/** The shared helpers of the older class modules charge the action themselves;
 * the resolver has already done so here, so the pool is restored after them. */
function alreadyPaid(r: Run, fn: (state: readonly Combatant[]) => Combatant[] | undefined): Combatant[] {
  const saved = r.actor.actionsRemaining;
  const settled = fn(patch(r.state, r.actor.id, (c) => ({ ...c, actionsRemaining: Math.max(1, saved) })));
  if (!settled) throw new Unavailable(r.spec.name + ' requirements not met');
  return patch(settled, r.actor.id, (c) => ({ ...c, actionsRemaining: saved }));
}
/** Seen within range and not hidden from the actor. */
function requireSight(r: Run, target: Combatant, rangeFt: number, needObserved = false) {
  need(target.side !== r.actor.side && !target.defeated, 'Choose an enemy');
  need(creatureDistanceFt(r.actor, target) <= rangeFt && !checkCreatureLine(r.actor, target, r.g.tileMap).blocked, 'The target is out of range or not in line of effect');
  const seen = getTargetVisibilityState(r.actor, target, r.g.encounter, r.g.tileMap, [...r.g.lightSources], [...r.g.darknessZones]).state;
  need(needObserved ? seen === 'observed' : seen !== 'hidden', needObserved ? 'The target is concealed or hidden from you' : 'You cannot see the target');
}
function rollSkill(r: Run, target: Combatant, skill: SkillKey, dc: number, kind: string, bonus = 0, secret?: true) {
  const natural = r.roll(20);
  const total = natural + resolveTargetedCombatSkillCheck(r.actor, skill, target, kind, bonus ? [{ source: r.spec.name, type: 'circumstance', value: bonus }] : []).total;
  const degree = checkDegreeFor(r.actor, natural, total, dc);
  r.note({ detail: `${skill[0].toUpperCase()}${skill.slice(1)} ${total} vs DC ${dc} (${target.name})`, degree, targetId: target.id, ...(secret ? { secret } : {}) });
  return { natural, total, degree };
}
const succeeded = (d: DegreeOfSuccess) => d === 'success' || d === 'criticalSuccess';
const skillModes = (skills: readonly SkillKey[]) => (r: { actor: Combatant }) =>
  skills.map((s) => ({ key: s, label: `${s[0].toUpperCase()}${s.slice(1)} (${getEffectiveSkill(r.actor, s) >= 0 ? '+' : ''}${getEffectiveSkill(r.actor, s)})` }));
/** The owner's answer to something that just happened: paid for unless declined. */
function respond(r: Run, trigger: string) {
  const taken = takeConditionResponse(r.actor, r.spec.id, r.mode !== 'skip', { encounterId: r.g.encounter.id, round: r.g.round ?? 1, ...(r.g.nowSeconds !== undefined ? { nowSeconds: r.g.nowSeconds } : {}) });
  need(taken, trigger);
  return taken!;
}
/** A DC 17 flat check against a condition the owner is just gaining. */
const resistCondition: Behaviour = {
  modes: () => [{ key: 'use', label: 'Attempt the flat check' }, { key: 'skip', label: 'Accept it' }],
  run(r) {
    const { actor, mark } = respond(r, `${r.spec.name} answers gaining the condition`);
    if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
    const flat = resolveFlatCheck(17, r.roll);
    r.note({ detail: `Flat check ${flat.natural} vs DC 17: ${flat.success ? 'it does not take hold' : 'it takes hold'}` });
    return patch(r.state, actor.id, () => (flat.success ? shrugOff(actor, mark) : actor));
  },
};
const useOrSkip = (use: string) => () => [{ key: 'use', label: use }, { key: 'skip', label: 'Do not use it' }];
/** Temporary Hit Points from the caster's own magic, until the end of their next turn. */
/** Temporary Hit Points equal to this creature's Constitution modifier until the end of its next turn. */
const vigorFor = (r: Run, state: readonly Combatant[], id: string, source: string): Combatant[] => patch(state, id, (c) => {
  r.note({ detail: `${vigor(c)} temporary Hit Points until the end of their next turn`, targetId: id });
  return grantCombatTemporaryHp(c, vigor(c), source, undefined, undefined, undefined, { kind: 'turns', actorId: id, boundary: 'end', remaining: r.g.turnOwnerId === id ? 2 : 1 });
});
const castMending: Behaviour = {
  modes: useOrSkip('Use the reaction'),
  run(r) {
    const { actor } = respond(r, `${r.spec.name} answers your own spell`);
    if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
    r.note({ detail: `${castHp(actor)} temporary Hit Points until the end of your next turn` });
    return patch(r.state, actor.id, () => grantCombatTemporaryHp(actor, castHp(actor), l4ActionFeatId(r.spec), undefined, undefined, undefined, { kind: 'turns', actorId: actor.id, boundary: 'end', remaining: r.g.turnOwnerId === actor.id ? 2 : 1 }));
  },
};
const surgeClock = (r: Run) => ({ encounterId: r.g.encounter.id, round: r.g.round ?? 1, ...(r.g.nowSeconds !== undefined ? { nowSeconds: r.g.nowSeconds } : {}) });
/** A bonus to the owner's next skill check this turn. */
const AGELESS_PATIENCE = 'feats:k8nWKHLYvAKMuwLd';
const skillSurge = (id: SkillSurgeId): Behaviour => ({
  run(r) {
    const issue = r.g.turnOwnerId !== r.actor.id ? `${r.spec.name} is used on your own turn here` : skillSurgeIssue(r.actor, id, surgeClock(r));
    need(!issue, issue ?? '');
    r.note({ detail: surgeDetail(id) });
    return patch(r.state, r.actor.id, (c) => spendSkillSurge(c, id, surgeClock(r)));
  },
});
// Read when called: jumping.ts may still be loading when this module runs.
const bounceAction = () => ({ id: BOUNCE_BOOST, traits: ['tripkee'], reaction: true as const });
/** Whether `ally` could answer the jump `jumper` is about to make. */
export const canBounceBoost = (ally: Combatant, jumper: Combatant) =>
  ally.id !== jumper.id && ally.side === jumper.side && !ally.defeated && ally.currentHp > 0 && isNear(ally, jumper,5) && !bounceBoost(jumper) &&
  ownsPublishedFeat(ally, BOUNCE_BOOST, ['Ancestry']) && combatReactionEligible(ally, bounceAction());
/** Stance entry through the shared stance slot, so only one stance is ever active. */
function enterFeatStance(r: Run, again = false): Combatant[] {
  const id = l4ActionFeatId(r.spec);
  const plan = enterStance(r.actor.stanceState ?? {}, id, [id], r.actor.stanceTurnSequence ?? 0, r.g.turnOwnerId === r.actor.id, again || r.actor.stanceState?.active?.id !== id);
  if (!plan.ok) throw new Unavailable(plan.reason);
  return patch(r.state, r.actor.id, (c) => ({ ...c, stanceState: plan.state }));
}
/** A stance impulse: the feat, an active aura and a free hand. */
function auraStance(r: Run): Combatant[] {
  owned(r);
  const issue = impulseIssue(r.actor, r.spec, r.g);
  need(!issue, issue ?? '');
  return enterFeatStance(r);
}
const guardianFeat = (r: Run, name: string, level: number) => need(acquiredClassFeat(r.actor, 'guardian', name, level), `${r.spec.name} is not acquired`);

// ---------------------------------------------------------------- behaviours

const RAY = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => ({ x, y }))).filter((v) => v.x || v.y);
const COMPASS: Record<string, string> = { '0,-1': 'north', '1,-1': 'northeast', '1,0': 'east', '1,1': 'southeast', '0,1': 'south', '-1,1': 'southwest', '-1,0': 'west', '-1,-1': 'northwest' };

/** Both dancers move the same way. Null when either cannot make the whole move. */
function danceTogether(r: Run, state: readonly Combatant[], v: { x: number; y: number }, squares: number): Combatant[] | null {
  const me = r.actor.id, foe = r.target!.id;
  let working = [...state];
  for (let step = 0; step < squares; step++) {
    const actor = working.find((c) => c.id === me)!, target = working.find((c) => c.id === foe)!;
    if (forcedMovementPermission(working, target).status !== 'allowed') return null;
    const moveFoe = (s: Combatant[]) => settleForcedMovementPath(s, foe, [{ x: target.x + v.x, y: target.y + v.y, zFt: target.zFt ?? 0, cost: 5 }], r.g.encounter, r.g.tileMap);
    // Whoever is in front moves first, so the square behind it is free.
    const foeLeads = (target.x - actor.x) * v.x + (target.y - actor.y) * v.y > 0;
    const first = foeLeads ? moveFoe(working) : stepAlong(working, me, [v], r.g);
    const both = first && (foeLeads ? stepAlong(first, me, [v], r.g) : moveFoe(first));
    const a = both?.find((c) => c.id === me), t = both?.find((c) => c.id === foe);
    if (!both || a!.x !== actor.x + v.x || a!.y !== actor.y + v.y || t!.x !== target.x + v.x || t!.y !== target.y + v.y) return null;
    working = both;
  }
  return working;
}
/** 5-foot burst centred on the top-left corner of the aimed square. */
const ARRAY = 'feats:3CPKbiweBRzXAJA9';
const ARRAY_ROUNDS = 10;
const snarlingIds = (r: Pick<Run, 'state' | 'actor'>): string[] => {
  const packs = [r.actor, ...r.state.filter((c) => !c.defeated && c.masterCombatantId === r.actor.id && c.traits?.some((t) => t.trim().toLowerCase() === 'animal'))];
  return r.state
    .filter((c) => c.side !== r.actor.side && !c.defeated && packs.some((p) => isNear(p, c,5)) && !marked(r.actor, CORE_REST_FEAT_SPECS.bestialSnarling.id, c.id, 'immune'))
    .map((c) => c.id);
};
const marshalAlly = (r: Run, res: { ok: true; ally: Combatant; detail: string } | { ok: false; reason: string }): Combatant[] => {
  if (!res.ok) throw new Unavailable(res.reason);
  r.note({ detail: res.detail, targetId: res.ally.id });
  return patch(r.state, res.ally.id, () => res.ally);
};
/** A secret check that tells the player what a foe is weak or strong against (Combat Reading, Battle Assessment). */
function assessFoe(r: Run, key: 'combatReading' | 'battleAssessment'): Combatant[] {
  const target = targetOf(r), { id, name } = CORE_REST_FEAT_SPECS[key];
  need(ownsCoreRestFeat(r.actor, key), `${name} is not acquired`);
  requireSight(r, target, Infinity, true);
  need(!marked(r.actor, id, target.id, 'immune'), `${target.name} is immune to your ${name} today`);
  const dc = 10 + Math.max(getEffectiveSkill(target, 'deception'), getEffectiveSkill(target, 'stealth'));
  let degree: DegreeOfSuccess;
  if (key === 'combatReading') degree = rollSkill(r, target, 'occultism', dc, 'combat-reading', 0, true).degree;
  else {
    const natural = r.roll(20), total = natural + resolveCombatPerceptionCheck(r.actor, { againstActorId: target.id, targetTraits: target.traits }).total;
    degree = evaluateCheckDegree(natural, total, dc);
    r.note({ detail: `Perception ${total} vs DC ${dc} (${target.name})`, degree, targetId: target.id, secret: true });
  }
  const state = patch(r.state, r.actor.id, (c) => mark(c, id, target.id, 'immune', { kind: 'daily-preparations', actorId: c.id }));
  const facts = assessmentFacts(target), learned: typeof facts = [];
  for (let n = degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0; n > 0 && facts.length; n--) learned.push(...facts.splice(anyOf(facts.length, r.roll), 1));
  return learned.length ? updateCombatantsWithEnemyIntel(state, target.id, (intel) => applyAssessmentFacts(intel, learned), (intel) => intel) : state;
}
/** You and the allies next to you, until the start of your next turn. */
function protectAdjacent(r: Run, condition: Omit<ConditionInstance, 'sourceId'>): Combatant[] {
  return r.state
    .filter((c) => c.id === r.actor.id || (c.side === r.actor.side && !c.defeated && isNear(r.actor, c,5)))
    .reduce<Combatant[]>((state, c) => settleCombatConditionGrants(patch(state, c.id, (x) => ({ ...x, conditions: x.conditions.filter((k) => k.name !== condition.name || k.sourceId !== r.actor.id) })), c.id,
      [{ ...condition, sourceId: r.actor.id, durationRounds: 1, expiresOnId: r.actor.id, expiresAt: 'start' }]), [...r.state]);
}
const lineBlocked = (r: Run) => checkCreatureLine(r.actor, targetOf(r), r.g.tileMap).blocked;
const willModes = (target: Combatant | undefined) =>
  target
    ? mentalEffects(target)
        .filter((e) => e.origin.save === 'will' && e.conditions.every((c) => c.durationRounds === undefined || c.durationRounds <= 10))
        .map((e) => ({ key: e.key, label: e.label }))
    : [];

/** Built on first use: the class modules it reads form import cycles with this one. */
let table: Readonly<Record<string, Behaviour>> | undefined;
const behaviourOf = (id: string): Behaviour | undefined => (table ??= behaviours())[id];
const behaviours = (): Readonly<Record<string, Behaviour>> => ({
  ...Object.fromEntries(Object.entries(VESSEL_ACTIONS).map(([id, action]): [string, Behaviour] => [id, {
    ...(id === BILE_BURST ? { freeMode: true as const } : id === CHANGE_SHAPE ? { modes: (r: { actor: Combatant }) => otherShapes(r.actor) } : {}),
    run(r) {
      const settled = action(r);
      if (typeof settled === 'string') throw new Unavailable(settled);
      return settled;
    },
  }])),
  ...Object.fromEntries(Object.entries(impulseActions()).map(([id, action]): [string, Behaviour] => [id, {
    ...(action.square ? { freeMode: true as const } : action.modes ? { modes: action.modes } : {}),
    run: (r) => settled(runImpulse(action, r)),
  }])),
  // Stances that change what the kinetic aura does.
  [GEOLOGIC_ATTUNEMENT]: { run: (r) => auraStance(r) },
  [MAGNETIC_FIELD]: {
    modes: () => [{ key: 'attract', label: 'Attract: hard to move away from you' }, { key: 'repel', label: 'Repel: hard to come closer' }],
    run: (r) => setPolarity(designateSafe(r, auraStance(r)), r.actor.id, r.mode as Polarity),
  },
  [MAGNETIC_FIELD + ':switch']: {
    run(r) {
      const now = polarityOf(r.actor);
      need(now, 'Magnetic Field is not active');
      need(r.actor.actionsRemaining >= 3, 'You can switch the polarity only at the start of your turn');
      return setPolarity([...r.state], r.actor.id, now === 'attract' ? 'repel' : 'attract');
    },
  },
  [WINTER_SLEET]: { run: (r) => growStanceTerrain(designateSafe(r, auraStance(r)), r.actor.id, r.g.encounter, r.g.tileMap) },
  // Cyclonic Ascent: 10 minutes of flight.
  'feats:u9ZuPuXj0xA4dHxr': {
    run(r) {
      owned(r);
      const issue = impulseIssue(r.actor, r.spec, r.g);
      need(!issue, issue ?? '');
      return timed(r, r.state, r.actor.id, [{ kind: 'speed', movement: 'fly', feet: Math.max(30, r.actor.speedFt) }], 100);
    },
  },
  ...Object.fromEntries(Object.entries({ ...SKILL_FEAT_ACTIONS, ...ANCESTRY_FEAT_ACTIONS, ...ANSWERING_ACTIONS, ...RAGE_AND_STUDY_ACTIONS, ...CASTER_FEAT_ACTIONS }).map(([id, action]): [string, Behaviour] => [id, {
    ...(action.modes ? { modes: action.modes, nothing: action.nothing } : {}),
    run(r) {
      const settled = action.run(r);
      if (typeof settled === 'string') throw new Unavailable(settled);
      return settled;
    },
  }])),
  ...Object.fromEntries(TIMED_ANCESTRY_ACTIONS.map((row): [string, Behaviour] => [row.id, {
    run(r) {
      owned(r, 'Ancestry');
      const spare = row.more ? r.actor.feats!.filter((f) => f.publishedFeatSourceId === row.more && f.category === 'Ancestry' && f.level <= r.actor.level).length : 0;
      const use = row.every && [r.spec.id, ...Array.from({ length: spare }, (_, n) => `${r.spec.id}:${n + 2}`)].find((key) => timedActionReady(r.actor, key, abilityClock(r), row.every!));
      if (row.every) need(use, `${r.spec.name} is not ready again yet`);
      const refused = row.refuse?.(r.actor, r.g);
      need(!refused, refused ?? '');
      r.note({ detail: row.text(r.actor) });
      const given = timed(r, r.state, r.actor.id, row.grants(r.actor), row.rounds(r.actor));
      return use ? patch(given, r.actor.id, (c) => spendTimedAction(c, use, abilityClock(r), row.every!)) : given;
    },
  }])),
  'feats:1p5ErCp33nGOzEsk': {
    run(r) {
      owned(r);
      need((r.actor.skillRanks?.athletics ?? 0) >= 2, 'Disarming Stance needs training in Athletics');
      need(loneMeleeWeapon(r.actor), 'Wield one one-handed melee weapon and nothing else');
      return enterFeatStance(r);
    },
  },
  ...Object.fromEntries(['feats:rByA8NDI6ZtNgBeT', 'feats:tRHjUCl0xqG97nok', 'feats:RsNvCSrCN7czHC0G'].map((id): [string, Behaviour] => [id, { run: (r) => (owned(r), enterFeatStance(r)) }])),
  [CHAMELEON.id]: {
    run(r) {
      need(ownsChameleon(r.actor), 'This needs the chameleon gnome heritage');
      r.note({ detail: '+2 circumstance bonus to Stealth checks while your surroundings stay as they are' });
      return timed(r, r.state, r.actor.id, [chameleonGrant], 600);
    },
  },
  [GUARDIAN_FEAT_IDS.coveringStance]: {
    run(r) {
      guardianFeat(r, 'covering stance', 2);
      return enterFeatStance(r);
    },
  },
  [COVER]: {
    run(r) {
      const next = chooseCoveringStanceAlly(r.state, r.actor.id, targetOf(r).id);
      need(next, 'Covering Stance protects one adjacent ally');
      r.note({ detail: `Covers ${targetOf(r).name} (lesser cover until the start of your next turn)`, targetId: targetOf(r).id });
      return next!;
    },
  },
  [GUARDIAN_FEAT_IDS.hamperingStance]: {
    run(r) {
      guardianFeat(r, 'hampering stance', 2);
      return enterFeatStance(r);
    },
  },
  [GUARDIAN_FEAT_IDS.shieldingTaunt]: { run: (r) => alreadyPaid(r, (s) => resolveShieldingTaunt(s, r.actor.id, targetOf(r).id, r.g.turnOwnerId ?? r.actor.id, r.g, r.roll, detail=>r.note({detail}))) },
  [GUARDIAN_FEAT_IDS.armoredCourage]: {
    run: (r) => alreadyPaid(r, (s) => resolveArmoredCourage(s, r.actor.id, { encounterId: r.g.encounter.id, round: r.g.round ?? 1, ...(r.g.nowSeconds === undefined ? {} : { nowSeconds: r.g.nowSeconds }) })),
  },
  [MAGUS_FEAT_IDS.spellParry]: { run: (r) => alreadyPaid(r, (s) => resolveSpellParry(s, r.actor.id)) },
  [MAGUS_FEAT_IDS.magusAnalysis]: {
    // The Recall Knowledge check itself opens from the offer, like Combat Assessment.
    run(r) {
      const target = targetOf(r);
      need(acquiredClassFeat(r.actor, 'magus', "magus's analysis", 1), "Magus's Analysis is not acquired");
      need(target.side !== r.actor.side, 'Choose an enemy');
      need(!marked(r.actor, MAGUS_FEAT_IDS.magusAnalysis, target.id, 'immune'), `${target.name} is immune to Magus's Analysis today`);
      const hit = r.actor.weaponAttemptsThisTurn?.some((a) => a.targetId === target.id && succeeded(a.outcome as DegreeOfSuccess));
      r.note({ detail: `Spellstrike recharged; Recall Knowledge about ${target.name}${hit ? ' with a +1 circumstance bonus' : ''}`, targetId: target.id });
      return patch(r.state, r.actor.id, (c) => ({
        ...mark(c, MAGUS_FEAT_IDS.magusAnalysis, target.id, 'immune', { kind: 'daily-preparations', actorId: c.id }),
        spellstrikeSpent: false,
        combatAssessmentOffer: { id: `magus-analysis:${target.id}:${r.g.round ?? 1}`, targetId: target.id, bonus: hit ? 1 : 0 },
      }));
    },
  },
  // Physical equipment penalty with the existing source-owned self-Interact recovery.
  'feats:SheifYobjKqyK3Fv': {
    modes: ({target}) => target ? [
      ...(target.wearingArmor===true||target.armorCheck&&target.wornArmorCategory!=='unarmored' ? [{key:'armor',label:'Worn armor'}] : []),
      ...target.weapons.filter(w=>!w.traits.some(t=>t.toLowerCase()==='unarmed')&&w.weaponCategory!=='unarmed'&&weaponHeld(target,w)).map(w=>({key:'weapon:'+w.id,label:w.name})),
    ] : [],
    run(r) {
      owned(r);
      const target=targetOf(r);
      need(target.side!==r.actor.side && availableHands(r.actor)>0, 'Requires an enemy and a free hand');
      need(withinCreatureReach(r.actor,target,5)&&!checkCreatureLine(r.actor,target,r.g.tileMap,5,true).blocked,'Choose held equipment within reach');
      const {degree}=rollSkill(r,target,'crafting',10+getEffectiveSave(target,'reflex'),'tamper');
      if(degree==='criticalFailure')return applyCombatDamage([...r.state],{targetId:r.actor.id,rawDamage:r.actor.level,damageType:'fire',isCrit:false},r.g.turnOwnerId,r.roll).state;
      if(!succeeded(degree))return [...r.state];
      const armor=r.mode==='armor',id=r.spec.id+':'+r.actor.id+':'+r.mode;
      const duration=degree==='criticalSuccess'?{}:{durationRounds:1,expiresOnId:r.actor.id,expiresAt:'start' as const};
      const marker:ConditionInstance={name:'Item Effect',sourceId:r.actor.id,applicationId:id,interactRecovery:'self',...duration,...(armor?
        {equipmentInterference:{kind:'armor',speed:-10},conditionSpeedPenaltyFt:-10,penalizesAllSpeeds:true}:
        {equipmentInterference:{kind:'weapon',attack:-2,damage:-2},weaponId:r.mode!.slice(7)})};
      const cleared=patch(r.state,target.id,c=>({...c,conditions:c.conditions.filter(k=>k.applicationId!==id&&k.applicationId!==id+':off-guard')}));
      return settleCombatConditionGrants(cleared,target.id,[marker,...(armor?[{name:'Off-Guard' as const,sourceId:r.actor.id,applicationId:id+':off-guard',expiresWithCondition:{name:'Item Effect' as const,sourceId:r.actor.id,applicationId:id}}]:[])]);
    },
  },
  // The armor innovation branch has a restricted, non-stacking Quickened action
  // for this turn. It is earned at the actual turn-start window.
  [CLOCKWORK_CELERITY]: {
    run(r) {
      owned(r);
      need(!!wornArmorInnovationId(r.actor) && !r.actor.daily?.unstableInnovationItemId, 'Requires a functioning worn armor innovation');
      need(turnStartTriggerOpen(r.actor, CLOCKWORK_CELERITY, r.g.turnOwnerId), 'Clockwork Celerity is only possible as your turn begins');
      const extraActions=['basic:step','basic:stride',...(classFeatSwimEqualsLand(r.actor)?['basic:swim']:[])];
      const next=patch(r.state,r.actor.id,c=>({...consumeTurnStartTrigger(c,CLOCKWORK_CELERITY),quickenedAction:true}));
      r.note({detail:'Quickened for this turn: '+extraActions.map(a=>a.slice(6)).join(', ')});
      return settleCombatConditionGrants(next,r.actor.id,[{name:'Quickened',extraActions,durationRounds:1,expiresAt:'end',expiresOnId:r.actor.id,sourceId:r.actor.id,applicationId:CLOCKWORK_CELERITY}]);
    },
  },
  [TOME_ADEPT]: {
    run(r) {
      const target = targetOf(r);
      need(ownsTomeAdept(r.actor) && turnStartTriggerOpen(r.actor, TOME_ADEPT, r.g.turnOwnerId), 'The tome gives this check only as your turn begins, while you hold it');
      requireSight(r, target, Infinity);
      r.note({ detail: `Recall Knowledge about ${target.name}`, targetId: target.id });
      return patch(r.state, r.actor.id, (c) => ({
        ...consumeTurnStartTrigger(c, TOME_ADEPT),
        combatAssessmentOffer: { id: `${TOME_ADEPT}:${target.id}:${r.g.round ?? 1}`, targetId: target.id, bonus: 0, grantedBy: 'Tome implement' },
      }));
    },
  },
  [DIABOLIC_CERTITUDE]: {
    run(r) {
      const target = targetOf(r);
      need(turnStartTriggerOpen(r.actor, DIABOLIC_CERTITUDE, r.g.turnOwnerId), 'Diabolic Certitude is only possible as your turn begins');
      need(isDevil(target), 'Choose a devil');
      requireSight(r, target, Infinity);
      r.note({ detail: `Recall Knowledge about ${target.name}`, targetId: target.id });
      return patch(r.state, r.actor.id, (c) => ({
        ...consumeTurnStartTrigger(c, DIABOLIC_CERTITUDE),
        combatAssessmentOffer: { id: `diabolic-certitude:${target.id}:${r.g.round ?? 1}`, targetId: target.id, bonus: 0, certain: true as const },
      }));
    },
  },
  [THAUMATURGE_FEAT_IDS.divineDisharmony]: {
    modes: skillModes(['deception', 'intimidation']),
    run(r) {
      const target = targetOf(r);
      need(acquiredClassFeat(r.actor, 'thaumaturge', 'divine disharmony', 1), 'Divine Disharmony is not acquired');
      requireSight(r, target, 60);
      const { degree } = rollSkill(r, target, r.mode as SkillKey, 10 + getEffectiveSave(target, 'will'), 'divine-disharmony', isDevotedToDeity(target) ? 2 : 0);
      return patch(r.state, r.actor.id, (c) => recordDivineDisharmony(c, target.id, degree));
    },
  },
  [THAUMATURGE_FEAT_IDS.rootToLife]: { run: (r) => rootToLife(r, false) },
  [THAUMATURGE_FEAT_IDS.rootToLife + ':blessing']: { run: (r) => rootToLife(r, true) },
  [THAUMATURGE_FEAT_IDS.callImplement]: {
    // An implement in play is always stowed or held by its owner, so it simply
    // appears in a free hand.
    run(r) {
      need(isThaumaturge(r.actor) && acquiredClassFeat(r.actor, 'thaumaturge', 'call implement', 2), 'Call Implement is not acquired');
      need(!implementHeld(r.actor), 'You already hold your implement');
      const hands = equipImplement(r.actor, true);
      need(hands, 'You need a free hand and an implement');
      return patch(r.state, r.actor.id, (c) => ({ ...c, ...hands! }));
    },
  },
  [CORE_FINISH_FEAT_SPECS.callWizardlyTools.id]: {
    run(r) {
      const called = callWizardlyTools(r.actor);
      need('hands' in called, 'issue' in called ? called.issue : '');
      const { hands, name } = called as Extract<typeof called, { hands: unknown }>;
      r.note({ detail: `${name} appears in their hand` });
      return patch(r.state, r.actor.id, (c) => ({ ...c, ...hands }));
    },
  },
  [ARRAY]: {
    freeMode: true,
    run(r) {
      need(ownsCoreFinishFeat(r.actor, 'spellProtectionArray'), 'Spell Protection Array is not acquired');
      const at = /^(\d+),(\d+)$/.exec(r.mode ?? '');
      need(at, 'Choose where the circle goes');
      const [x, y] = [Number(at![1]), Number(at![2])];
      need(validateSpellPoint(r.actor, { x, y }, 30, r.g.encounter, r.g.tileMap).ok, 'That spot is out of range or blocked');
      return patch(r.state, r.actor.id, (c) => ({
        ...c,
        sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, ARRAY, { targetId: c.id, option: `${x},${y},${r.g.round ?? 1}`, duration: turns(c.id, 'end', 2) }),
      }));
    },
  },
  [ARRAY + ':sustain']: {
    run(r) {
      const active = exclusiveScopedEffect(r.actor.sourceScopedEffects ?? [], r.actor.id, ARRAY);
      need(active && active.duration.kind === 'turns' && active.duration.remaining === 1, 'No circle to Sustain this turn');
      need((r.g.round ?? 1) < Number(active!.option.split(',')[2]) + ARRAY_ROUNDS, 'The circle has reached its maximum of 1 minute');
      return patch(r.state, r.actor.id, (c) => ({
        ...c,
        sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, ARRAY, { targetId: c.id, option: active!.option, duration: turns(c.id, 'end', 2) }),
      }));
    },
  },
  [ASTRAL_TETHER]: {
    run(r) {
      const target = targetOf(r), { actor } = r;
      need(ownsCoreFinishFeat(actor, 'astralTether'), 'Astral Tether is not acquired');
      need(target.id !== actor.id && target.side === actor.side, 'Choose a willing creature');
      need(creatureDistanceFt(actor, target) <= ASTRAL_TETHER_FT, 'Choose a creature within 60 feet');
      r.note({ detail: `${target.name} is tethered: a benefit from your amps can go to them instead`, targetId: target.id });
      return tetherTo(r.state, actor.id, target.id);
    },
  },
  [CORE_FINISH_FEAT_SPECS.violentUnleash.id]: {
    run(r) {
      need(ownsCoreFinishFeat(r.actor, 'violentUnleash'), 'Violent Unleash is not acquired');
      need(r.afterUnleash, 'Your previous action must be Unleash Psyche');
      const traits = ['force', 'mindshift', 'occult', 'psychic'];
      const caster = r.actor.spellcasters?.find((s) => /psychic/i.test(s.name)) ?? r.actor.spellcasters?.[0];
      const dc = Math.max(caster?.spellDC ?? 0, r.actor.classDC ?? 0);
      need(dc > 0, 'No spell DC');
      const dice = Math.ceil(r.actor.level / 2);
      let raw = 0;
      for (let i = 0; i < dice; i++) raw += r.roll(6);
      let next = [...r.state];
      for (const foe of r.state) {
        if (foe.id === r.actor.id || foe.defeated || creatureDistanceFt(r.actor, foe) > 20 || checkCreatureLine(r.actor, foe, r.g.tileMap).blocked) continue;
        const save = resolveRolledEffectSave(foe, 'reflex', r.roll(20), dc, traits, [], r.actor.traits, { damaging: true, magical: true, allCombatants: r.state });
        const amount = scaleDamage(raw, basicSaveMultiplier(save.degree, foe, 'reflex'));
        r.note({ detail: `${foe.name}: Reflex ${save.rollTotal} vs DC ${dc}, ${amount} force damage`, degree: save.degree, targetId: foe.id });
        if (amount > 0) next = applyCombatDamage(next, { targetId: foe.id, rawDamage: amount, damageType: 'force', isCrit: false }, r.g.turnOwnerId, r.roll).state;
      }
      return next;
    },
  },
  [CORE_FINISH_FEAT_SPECS.leadingDance.id]: {
    run(r) {
      const target = targetOf(r), { actor } = r;
      need(ownsCoreFinishFeat(actor, 'leadingDance'), 'Leading Dance is not acquired');
      need(target.side !== actor.side && isNear(actor, target,5), 'Choose an adjacent enemy');
      const { degree } = rollSkill(r, target, 'performance', 10 + getEffectiveSave(target, 'will'), 'leading-dance');
      const state = patch(r.state, actor.id, (c) => settleCombatConditionList(c, panacheAfterBravado(c.conditions, degree, c.id)));
      if (degree === 'criticalFailure') return settleCombatConditionGrants(state, actor.id, [{ name: 'Prone' }]);
      const options: ActionOption<string>[] = [];
      for (const v of RAY) {
        const name = COMPASS[v.x + ',' + v.y];
        // A failed dance moves only the swashbuckler; a successful one moves both.
        for (const squares of degree === 'criticalSuccess' ? [2, 1] : [1]) {
          const legal = degree === 'failure' ? stepAlong(state, actor.id, [v], r.g) : danceTogether(r, state, v, squares);
          if (legal) options.push({ key: `${name}:${squares}`, label: `${degree === 'failure' ? 'Move' : 'Both move'} ${squares * 5} feet ${name}`, value: `${v.x},${v.y},${squares}` });
        }
      }
      if (!options.length) return state;
      const picked = r.ask('direction', [...options, { key: 'stay', label: "Don't move", value: 'stay' }]);
      if (picked === 'stay') return state;
      const [x, y, squares] = picked.split(',').map(Number);
      return (degree === 'failure' ? stepAlong(state, actor.id, [{ x, y }], r.g) : danceTogether(r, state, { x, y }, squares)) ?? state;
    },
  },
  [CORE_REST_FEAT_SPECS.bestialSnarling.id]: {
    modes: skillModes(['nature', 'performance']),
    run(r) {
      need(ownsCoreRestFeat(r.actor, 'bestialSnarling'), 'Bestial Snarling is not acquired');
      const ids = snarlingIds(r), feat = CORE_REST_FEAT_SPECS.bestialSnarling.id;
      need(ids.length, 'No adjacent enemy that is not immune');
      const natural = r.roll(20);
      let next = [...r.state];
      for (const id of ids) {
        const foe = next.find((c) => c.id === id)!;
        const total = natural + resolveTargetedCombatSkillCheck(r.actor, r.mode as SkillKey, foe, 'bestial-snarling').total;
        const dc = 10 + getEffectiveSave(foe, 'will'), degree = evaluateCheckDegree(natural, total, dc);
        const immune = explicitEffectTraitImmunities(foe, r.spec.traits, 'area', r.actor).length > 0;
        r.note({ detail: `${total} vs DC ${dc} (${foe.name}${immune ? ', immune' : ''})`, degree, targetId: id });
        if (succeeded(degree) && !immune) {
          const animal = foe.traits?.some((t) => t.trim().toLowerCase() === 'animal');
          next = settleCombatConditionGrants(next, id, [{ name: 'Frightened', value: animal ? 2 : 1 }]);
        }
      }
      return patch(next, r.actor.id, (c) => ids.reduce((a, id) => mark(a, feat, id, 'immune', immunity(r, TEN_MINUTES)), c));
    },
  },
  [CORE_FINISH_FEAT_SPECS.scatterSwarm.id]: {
    modes: () => ['acid', 'cold', 'electricity', 'fire'].map((t) => ({ key: t, label: t[0].toUpperCase() + t.slice(1) })),
    run(r) {
      const swarm = targetOf(r);
      need(ownsCoreFinishFeat(r.actor, 'scatterSwarm'), 'Scatter Swarm is not acquired');
      need(swarm.side !== r.actor.side && swarm.traits?.some((t) => t.trim().toLowerCase() === 'swarm'), 'Choose a swarm');
      const near = r.state.some((f) => f.masterCombatantId === r.actor.id && !f.defeated && creatureDistanceFt(f, swarm) === 0);
      need(near, 'Your familiar must share the swarm’s space');
      const amount = Math.max(0, ...(swarm.weaknesses ?? []).filter((w) => /\barea\b/i.test(w.type)).map((w) => w.value));
      need(amount > 0, 'The swarm has no weakness to area damage');
      r.note({ detail: `${swarm.name} takes ${amount} ${r.mode} damage`, targetId: swarm.id });
      return applyCombatDamage([...r.state], { targetId: swarm.id, rawDamage: amount, damageType: r.mode!, isCrit: false }, r.g.turnOwnerId, r.roll).state;
    },
  },
  [CORE_REST_FEAT_SPECS.predictable.id]: {
    run(r) {
      const target = targetOf(r);
      need(ownsCoreRestFeat(r.actor, 'predictable'), 'Predictable! is not acquired');
      requireSight(r, target, Infinity);
      const dc = Math.max(10 + getEffectiveSkill(target, 'deception'), levelBasedDC(target.level) + 2);
      const natural = r.roll(20);
      const total = natural + resolveCombatPerceptionCheck(r.actor, { againstActorId: target.id, targetTraits: target.traits }).total;
      const degree = evaluateCheckDegree(natural, total, dc);
      r.note({ detail: `Perception ${total} vs DC ${dc} (${target.name})`, degree, targetId: target.id });
      const value = degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : degree === 'criticalFailure' ? -1 : 0;
      return patch(r.state, r.actor.id, (c) => {
        const others = c.conditions.filter((k) => !(k.name === 'Predictable!' && k.vsId === target.id));
        return settleCombatConditionList(c, value === 0 ? others : [
          ...others,
          { name: 'Predictable!', vsId: target.id, sourceId: c.id, durationRounds: 1, expiresAt: 'start', expiresOnId: c.id, nextSaveModifier: value, checkModifiers: [{ kind: 'dc', selector: 'ac', type: 'circumstance', value }] },
        ]);
      });
    },
  },
  [CORE_REST_FEAT_SPECS.combatReading.id]: { run: (r) => assessFoe(r, 'combatReading') },
  [CORE_REST_FEAT_SPECS.battleAssessment.id]: { run: (r) => assessFoe(r, 'battleAssessment') },
  [CORE_REST_FEAT_SPECS.fermentingLiquors.id]: {
    run(r) {
      const target = targetOf(r), id = CORE_REST_FEAT_SPECS.fermentingLiquors.id;
      need(ownsCoreRestFeat(r.actor, 'fermentingLiquors'), 'Fermenting Liquors is not acquired');
      need(r.actor.daily?.actionReadyAt?.[id] === undefined, 'Today’s liquor is already served');
      need(availableHands(r.actor) > 0, 'You need a free hand');
      need(isNear(r.actor, target,5), 'Choose an adjacent creature');
      const healed = applyCombatHealing([...r.state], target.id, 2 * r.actor.level, { nowSeconds: r.g.nowSeconds });
      r.note({ detail: `${target.name} recovers ${healed.restored} Hit Points`, targetId: target.id });
      return patch(healed.state, r.actor.id, (c) => ({ ...c, daily: { ...c.daily, actionReadyAt: { ...c.daily?.actionReadyAt, [id]: Number.MAX_SAFE_INTEGER } } }));
    },
  },
  [RELINQUISH_CONTROL]: {
    run(r) {
      need(ownsPracticeFeat(r.actor, 'relinquishControl'), 'Relinquish Control is not acquired');
      need(turnStartTriggerOpen(r.actor, RELINQUISH_CONTROL, r.g.turnOwnerId), 'Relinquish Control is only possible as your turn begins');
      r.note({ detail: 'Until the start of your next turn, your apparition guards your will and limits what you can do' });
      return patch(r.state, r.actor.id, (c) => ({ ...consumeTurnStartTrigger(c, RELINQUISH_CONTROL), sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, RELINQUISH_CONTROL, { targetId: c.id, option: 'active', duration: turns(c.id, 'start', 1) }) }));
    },
  },
  [NONCORE_CASTER_FEAT_SPECS.channelersStance.id]: {
    run(r) {
      need(ownsNonCoreCasterFeat(r.actor, 'channelersStance'), "Channeler's Stance is not acquired");
      return enterFeatStance(r);
    },
  },
  [NONCORE_CASTER_FEAT_SPECS.channeledProtection.id]: {
    run(r) {
      need(ownsNonCoreCasterFeat(r.actor, 'channeledProtection'), 'Channeled Protection is not acquired');
      need(r.actor.stanceState?.active?.id === NONCORE_CASTER_FEAT_SPECS.channelersStance.id, "You must be in Channeler's Stance");
      need(r.afterSlotRank !== undefined, 'Your last action must be casting a spell from your spell slots');
      return protectAdjacent(r, { name: 'Channeled Protection', checkModifiers: [{ kind: 'dc', selector: 'ac', type: 'status', value: r.afterSlotRank! >= 7 ? 2 : 1 }, { kind: 'check', selector: 'reflex', type: 'status', value: r.afterSlotRank! >= 7 ? 2 : 1 }] });
    },
  },
  [NONCORE_MARTIAL_FEAT_SPECS.bannerTwirl.id]: {
    run(r) {
      need(ownsNonCoreMartialFeat(r.actor, 'bannerTwirl'), 'Banner Twirl is not acquired');
      need(commanderBannerReady(r.actor, true), 'You need your banner in hand');
      return protectAdjacent(r, { name: 'Banner Twirl' });
    },
  },
  [MORTAL_VOW]: {
    run(r) {
      const target = targetOf(r);
      need(ownsNonCoreMartialFeat(r.actor, 'vowOfMortalDefiance'), 'Vow of Mortal Defiance is not acquired');
      requireSight(r, target, 60);
      need(target.traits?.some((t) => /^(holy|unholy)$/i.test(t.trim())), 'Choose a creature with the holy or unholy trait');
      need(!r.state.some((c) => !c.defeated && marked(r.actor, MORTAL_VOW, c.id, 'vow')), 'Your current vow still stands');
      return patch(r.state, r.actor.id, (c) => mark(c, MORTAL_VOW, target.id, 'vow', { kind: 'encounter', encounterId: r.g.encounter.id }));
    },
  },
  [CUTTING_HEAVEN]:{
    modes:({actor})=>cuttingHeavenChoices(actor).map(w=>({key:w.id,label:'Mirror handwrap runes onto '+w.name})),
    run(r){
      need(cuttingHeavenChoices(r.actor).some(w=>w.id===r.mode),'Choose a wielded qualifying melee weapon while wearing invested handwraps');
      return patch(r.state,r.actor.id,c=>({...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,CUTTING_HEAVEN,{targetId:c.id,option:r.mode!,duration:{kind:'until-removed'}})}));
    },
  },
  ['feats:HP1DKj4FLwtStzYq']:{
    freeMode:true,
    run(r){
      need(ownsPublishedFeat(r.actor,r.spec.id,['Archetype'])&&ownedArchetypeGrant(r.actor,'spiritWarrior')&&r.actor.level>=8,'Acquire Sheltering Pulse through Spirit Warrior');
      const at=/^(\d+),(\d+)$/.exec(r.mode??'');
      need(at,'Choose the center of the sheltering nexus');
      const x=Number(at![1]),y=Number(at![2]),spot={x,y,zFt:getTileElevationFt(x,y,r.g.tileMap),size:'Medium'};
      need(footprintFits(spot,r.g.encounter,r.g.tileMap)&&validateSpellPoint(r.actor,spot,15,r.g.encounter,r.g.tileMap).ok&&!r.state.some(c=>!c.defeated&&occupiesSquare(c,x,y)),'Choose an unoccupied square within 15 feet with line of effect');
      return patch(r.state,r.actor.id,c=>mark(c,r.spec.id,c.id,`${x},${y}`,turns(c.id,'start',3)));
    },
  },
  ['feats:ho5qkbgW4XxvkXuC']: {
    run(r) {
      need(ownsPublishedFeat(r.actor,r.spec.id,['Archetype'])&&ownedArchetypeGrant(r.actor,'spiritWarrior')&&r.actor.level>=6,'Acquire Spirit of the Blade through Spirit Warrior');
      return patch(r.state,r.actor.id,c=>({...c,conditions:[...c.conditions.filter(k=>!(k.name==='Infused Weapon'&&k.sourceId===r.spec.id)),{
        name:'Infused Weapon',sourceId:r.spec.id,weaponInfusion:{name:r.spec.name,formula:(c.level>=18?3:c.level>=10?2:1)+'d6',damageType:'spirit',nextStrike:true,weaponFilter:'melee-or-fist'},
        durationRounds:1,expiresOnId:c.id,expiresAt:'start'
      }]}));
    },
  },
  [OVERDRIVE_ALLY.source]:{
    run(r){
      const target=targetOf(r);
      need(creatureDistanceFt(r.actor,target)<=30&&!checkCreatureLine(r.actor,target,r.g.tileMap).blocked,'Choose an ally within 30 feet with line of effect');
      const shared=shareOverdrive(r.actor,target);
      need(shared,'Requires a successful active Overdrive and the acquired feat');
      return patch(r.state,r.actor.id,()=>shared!);
    },
  },
  [NONCORE_MARTIAL_FEAT_SPECS.oilFire.id]: {
    run(r) {
      const target = targetOf(r);
      need(ownsNonCoreMartialFeat(r.actor, 'oilFire'), 'Oil Fire is not acquired');
      const held = (k: Pick<ConditionInstance,'name'|'sourceId'|'escapeBound'>) => heldBy(k,r.actor.id);
      need(target.side !== r.actor.side && target.conditions.some(held), 'You must have the foe Grabbed');
      const dc = r.actor.classDC ?? 0;
      need(dc > 0, 'No class DC');
      const save = resolveRolledEffectSave(target, 'reflex', r.roll(20), dc, r.spec.traits, [], r.actor.traits, { damaging: true, allCombatants: r.state });
      const amount = save.degree === 'criticalFailure' ? r.actor.level : save.degree === 'failure' ? Math.floor(r.actor.level / 2) : save.degree === 'success' ? 1 : 0;
      r.note({ detail: `${target.name}: Reflex ${save.rollTotal} vs DC ${dc}${amount ? `, ${amount} persistent fire damage` : ''}${succeeded(save.degree) ? ', the grab ends' : ''}`, degree: save.degree, targetId: target.id });
      const freed = succeeded(save.degree) ? patch(r.state, target.id, (c) => ({ ...c, conditions: c.conditions.filter((k) => !held(k)) })) : [...r.state];
      return amount ? settleCombatConditionGrants(freed, target.id, [{ name: 'Persistent Damage', damageType: 'fire', damageFormula: String(amount), sourceId: r.actor.id }]) : freed;
    },
  },
  [NONCORE_MARTIAL_FEAT_SPECS.ostentatiousReload.id]: {
    run(r) {
      need(ownsNonCoreMartialFeat(r.actor, 'ostentatiousReload'), 'Ostentatious Reload is not acquired');
      const pistols = r.actor.weapons.filter((w) => w.group === 'firearm' && (w.attackHands ?? w.handsRequired ?? 1) === 1 && (r.actor.heldWeaponHands?.[w.id] ?? 0) > 0);
      need(pistols.length === 2, 'Wield two one-handed firearms');
      const empty = pistols.filter((w) => w.loaded === false && w.reload > 0 && !w.jammed);
      need(empty.length, 'Both firearms are loaded');
      const dc = levelBasedDC(r.actor.level) - 2, natural = r.roll(20), total = natural + getEffectiveSkill(r.actor, 'performance'), degree = evaluateCheckDegree(natural, total, dc);
      r.note({ detail: `Performance ${total} vs DC ${dc}`, degree });
      const choose = (key: string, list: typeof pistols, verb: string) => (list.length === 1 ? list[0].id : r.ask(key, list.map((w) => ({ key: w.id, label: `${verb} ${w.name}`, value: w.id }))));
      if (succeeded(degree)) {
        // An Interact to reload one weapon is one step; a weapon that needs more keeps the ordinary reload.
        const ids = degree === 'criticalSuccess' ? empty.map((w) => w.id) : [choose('reload', empty, 'Reload')];
        return patch(r.state, r.actor.id, (c) => ({ ...c, weapons: c.weapons.map((w) => (ids.includes(w.id) ? { ...w, loaded: true } : w)) }));
      }
      // Picking the gun up again is the ordinary Interact to take a weapon in hand.
      const dropped = degree === 'criticalFailure' ? pistols.map((w) => w.id) : [choose('drop', pistols, 'Drop')];
      r.note({ detail: `Drops ${pistols.filter((w) => dropped.includes(w.id)).map((w) => w.name).join(' and ')}` });
      return patch(r.state, r.actor.id, (c) => pistols.filter((w) => dropped.includes(w.id)).reduce((a, w) => ({ ...a, ...equipWeapon(a, w, false)! }), c));
    },
  },
  [RAGE]: {
    modes: (r) => (rageIssue(r.actor) ? [] : rageOptions(r.actor)),
    run(r) {
      const issue = rageIssue(r.actor);
      need(!issue, issue ?? '');
      const raged = enterRage(r.state, r.actor.id, r.mode, r.g.nowSeconds);
      r.note({ detail: raged.detail });
      return raged.state;
    },
  },
  [GHOST_WRANGLER_SOURCE]: {
    run(r) {
      need(acquiredClassFeat(r.actor, 'barbarian', 'ghost wrangler', 4), 'Ghost Wrangler is not acquired');
      need(hasCondition(r.actor, 'Raging'), 'You must be raging');
      r.note({ detail: 'Until the start of your next turn, your fists have ghost touch and your Strength-based checks work on incorporeal creatures' });
      return patch(r.state, r.actor.id, (c) => ({ ...c, sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, GHOST_WRANGLER_SOURCE, { targetId: c.id, option: 'fists', duration: turns(c.id, 'start', 1) }) }));
    },
  },
  [CREATURE_COMFORTS]: {
    modes: () => [{ key: 'use', label: 'Use the reaction' }, { key: 'skip', label: 'Do not use it' }],
    run(r) {
      const calmer = answerConditionResponse(r.actor, CREATURE_COMFORTS, r.mode === 'use');
      need(calmer, 'Creature Comforts answers becoming frightened while under a morph or polymorph effect');
      r.note({ detail: r.mode === 'skip' ? 'Reaction kept' : getConditionValue(calmer!, 'Frightened') ? `Frightened is now ${getConditionValue(calmer!, 'Frightened')}` : 'No longer frightened' });
      return patch(r.state, r.actor.id, () => calmer!);
    },
  },
  [SAVOR_THE_HUNT]: {
    modes: () => [{ key: 'use', label: 'Use the reaction' }, { key: 'skip', label: 'Do not use it' }],
    run(r) {
      const { actor } = respond(r, 'Savor the Hunt answers frightening a creature you can see');
      if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
      r.note({ detail: `${savoredHp(actor)} temporary Hit Points until your next turn` });
      return patch(r.state, actor.id, () => grantCombatTemporaryHp(actor, savoredHp(actor), SAVOR_THE_HUNT, undefined, undefined, actor.id));
    },
  },
  [RAZZLE_DAZZLE]: {
    modes: () => [{ key: 'use', label: 'Use it' }, { key: 'skip', label: 'Do not use it' }],
    run(r) {
      const { actor, mark: given } = respond(r, 'Razzle-Dazzle answers blinding or dazzling a creature');
      const state = patch(r.state, actor.id, () => actor);
      if (r.mode === 'skip') return state;
      const longer = (c: ConditionInstance) => c.name === given.option && c.sourceId === actor.id && c.durationRounds !== undefined;
      need(state.find((c) => c.id === given.targetId)?.conditions.some(longer), 'The condition has already ended');
      r.note({ detail: `${given.option} lasts 1 round longer`, targetId: given.targetId });
      return patch(state, given.targetId, (c) => ({ ...c, conditions: c.conditions.map((k) => (longer(k) ? { ...k, durationRounds: k.durationRounds! + 1 } : k)) }));
    },
  },
  [POLYMORPHIC_ESCAPE]: {
    modes: () => [{ key: 'use', label: 'Use the reaction' }, { key: 'skip', label: 'Do not use it' }],
    run(r) {
      const { actor, mark: gained } = respond(r, 'Polymorphic Escape answers becoming grabbed, immobilized, prone or restrained');
      if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
      const flat = resolveFlatCheck(16, r.roll);
      r.note({ detail: `Flat check ${flat.natural} vs DC 16: ${flat.success ? `no longer ${gained.option.toLowerCase().replace(/,/g, ' or ')}` : 'no escape'}` });
      if (!flat.success) return patch(r.state, actor.id, () => actor);
      const names = gained.option.split(',');
      const state = patch(r.state, actor.id, () => settleCombatConditionList(actor, actor.conditions.filter((c) => !names.includes(c.name))));
      const steps = hasCondition(state.find((c) => c.id === actor.id)!, 'Prone') ? [] : RAY.filter((v) => stepAlong(state, actor.id, [v], r.g));
      if (!steps.length) return state;
      const picked = r.ask('step', [...steps.map((v) => ({ key: COMPASS[`${v.x},${v.y}`], label: `Step ${COMPASS[`${v.x},${v.y}`]}`, value: `${v.x},${v.y}` })), { key: 'stay', label: "Don't move", value: 'stay' }]);
      const [x, y] = picked.split(',').map(Number);
      return picked === 'stay' ? state : stepAlong(state, actor.id, [{ x, y }], r.g) ?? state;
    },
  },
  [KEEP_THE_PARTY_GOING]: {
    modes: (r) => [...partyGoingRecipients(r.actor, r.state).map((c) => ({ key: c.id, label: c.id === r.actor.id ? 'Yourself' : c.name })), { key: 'skip', label: 'Do not use it' }],
    run(r) {
      const { actor } = respond(r, 'Keep the Party Going answers seeing an ally fall');
      const state = patch(r.state, actor.id, () => actor);
      if (r.mode === 'skip') return state;
      const dc = levelBasedDC(actor.level), natural = r.roll(20), total = natural + resolveCombatSkillCheck(actor, 'performance', [], 'rolled-skill').total;
      const degree = evaluateCheckDegree(natural, total, dc), amount = degree === 'criticalSuccess' ? 2 * actor.level : degree === 'success' ? actor.level : 0;
      r.note({ detail: `Performance ${total} vs DC ${dc}${amount ? `: ${amount} temporary Hit Points for 1 minute` : ''}`, degree, targetId: r.mode });
      return amount ? patch(state, r.mode!, (c) => grantCombatTemporaryHp(c, amount, KEEP_THE_PARTY_GOING, undefined, undefined, undefined, { kind: 'turns', actorId: actor.id, boundary: 'start', remaining: 10 })) : state;
    },
  },
  [AVENGE_IN_GLORY]: {
    modes: useOrSkip('Use the reaction'),
    run(r) {
      const { actor } = respond(r, 'Avenge in Glory answers an ally within 30 feet who starts dying');
      if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
      r.note({ detail: `${actor.level} temporary Hit Points for 1 minute; +1 to attack and damage rolls while they last` });
      return patch(r.state, actor.id, () => grantCombatTemporaryHp(actor, actor.level, AVENGE_IN_GLORY, undefined, undefined, undefined, { kind: 'turns', actorId: actor.id, boundary: 'start', remaining: 10 }));
    },
  },
  [REASSURING_PRESENCE]: {
    modes: useOrSkip('Use the reaction'),
    run(r) {
      const { actor, mark: given } = respond(r, 'Reassuring Presence answers an ally within 30 feet who becomes frightened');
      const state = patch(r.state, actor.id, () => actor);
      if (r.mode === 'skip') return state;
      const ally = state.find((c) => c.id === given.targetId), clock = combatImmunityClock(r.g);
      need(ally && hasCondition(ally, 'Frightened'), 'Your ally is no longer frightened');
      need(!sourceImmunityBlocks(ally!, REASSURING_PRESENCE, actor.id, clock), `${ally!.name} is immune to your Reassuring Presence for 1 hour`);
      r.note({ detail: `${ally!.name}'s frightened value is 1 lower`, targetId: ally!.id });
      return applySourceImmunity(patch(state, ally!.id, (c) => ({ ...c, conditions: reduceLiveCondition(c.conditions, 'Frightened', 1,c) })),
        sourceImmunityChange(`${actor.id}:reassured:${ally!.id}`, { id: REASSURING_PRESENCE, kind: 'feat', name: 'Reassuring Presence' }, actor.id, ally!.id, clock));
    },
  },
  [LIFE_GIVING_MAGIC]: castMending,
  [MAIDENS_MENDING]: castMending,
  [CARETAKERS_RESTORATION]: {
    modes: useOrSkip('Use it'),
    run(r) {
      const { actor } = respond(r, "Caretaker's Restoration answers your shield breaking");
      if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
      const hp = brokenAt(actor.shield!) + 1;
      r.note({ detail: `${actor.shield!.name} is back to ${hp} Hit Points` });
      return patch(r.state, actor.id, () => ({ ...actor, shield: { ...actor.shield!, currentHp: hp } }));
    },
  },
  [KEEP_UP_APPEARANCES]: {
    modes: useOrSkip('Use the reaction'),
    run(r) {
      const { actor } = respond(r, 'Keep up Appearances answers an emotion effect on you');
      if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
      const natural = r.roll(20), total = natural + resolveCombatSkillCheck(actor, 'deception', [], 'rolled-skill').total;
      const fooled = appearanceObservers(actor, r.state).filter((c) => ['success', 'criticalSuccess'].includes(evaluateCheckDegree(natural, total, resolveCombatPerceptionDC(c, actor.id, [], 'deception').dc)));
      r.note({ detail: `Deception ${total}: ${fooled.length ? fooled.map((c) => c.name).join(', ') + ' cannot use your fear' : 'nobody is fooled'}` });
      return patch(r.state, actor.id, () => foolObservers({ ...actor, conditions: consumeSkillGuidance(actor.conditions) }, fooled.map((c) => c.id)));
    },
  },
  [THEORETICAL_ACUMEN]: {
    modes: () => [{ key: 'any', label: 'For my next Seek, Feint or Demoralize, or to defend' }, { key: 'defense', label: 'Only to defend' }, { key: 'skip', label: 'Do not use it' }],
    run(r) {
      const { actor, mark: given } = respond(r, 'Theoretical Acumen answers identifying a creature');
      if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
      const value = Number(given.option);
      r.note({ detail: `+${value} stands in for one number against it before the end of your next turn`, targetId: given.targetId });
      return patch(r.state, actor.id, () => ({ ...actor, conditions: [...spendAcumen(actor.conditions), { name: 'Theoretical Acumen' as const, vsId: given.targetId, value, sourceId: actor.id, ...(r.mode === 'defense' ? { note: 'defense' } : {}), durationRounds: r.g.turnOwnerId === actor.id ? 2 : 1, expiresOnId: actor.id, expiresAt: 'end' as const }] }));
    },
  },
  [EVADE_DOOM]: resistCondition,
  [FORTIFIED_MIND]: resistCondition,
  [VIGOROUS_HEALTH]: resistCondition,
  [VOMIT_STOMACH]: {
    modes: useOrSkip('Use the reaction'),
    run(r) {
      const { actor } = respond(r, 'Vomit Stomach answers becoming sickened');
      if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
      const eased = { ...actor, conditions: reduceLiveCondition(actor.conditions, 'Sickened', 2) };
      r.note({ detail: `${getConditionValue(eased, 'Sickened') ? 'Sickened is now ' + getConditionValue(eased, 'Sickened') : 'No longer sickened'}; off-guard for 1 round` });
      return settleCombatConditionGrants(patch(r.state, actor.id, () => eased), actor.id, [{ name: 'Off-Guard', sourceId: actor.id, applicationId: VOMIT_STOMACH, durationRounds: 1, expiresOnId: actor.id, expiresAt: 'start' }]);
    },
  },
  [THOUSAND_YEAR_GRUDGE]: {
    modes: useOrSkip('Use the reaction'),
    run(r) {
      const { actor, mark: given } = respond(r, 'Thousand-Year Grudge answers your own Demoralize');
      const state = patch(r.state, actor.id, () => actor), foe = state.find((c) => c.id === given.targetId);
      if (r.mode === 'skip') return state;
      const fear = foe?.conditions.find((c) => c.name === 'Frightened' && c.sourceId === actor.id), value = foe ? getConditionValue(foe, 'Frightened') : 0;
      need(foe && fear && value > 0, 'The creature is no longer frightened');
      const calm = patch(state, foe!.id, (c) => settleCombatConditionList(c, c.conditions.filter((k) => k !== fear)));
      r.note({ detail: `${foe!.name} is sickened ${value} instead of frightened`, targetId: foe!.id });
      return settleCombatConditionGrants(calm, foe!.id, [{ name: 'Sickened', value, spellDC: 10 + getEffectiveSkill(actor, 'intimidation'), sourceId: actor.id, applicationId: THOUSAND_YEAR_GRUDGE }]);
    },
  },
  [SHAME_THE_SIN]: {
    modes: useOrSkip('Spend 1 action'),
    run(r) {
      const { actor, mark: given } = respond(r, 'Shame the Sin follows your own critical hit, and costs 1 action');
      if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
      const foe = r.state.find((c) => c.id === given.targetId);
      need(r.g.turnOwnerId === actor.id, 'Shame the Sin is used on your own turn');
      need(foe && !foe.defeated, 'The demon is gone');
      const own = sinVulnerability(foe!), formula = shameFormula(actor, foe!), amount = rollFormula(formula, r.roll).total;
      r.note({ detail: `${own ? own.name + ': ' : ''}${formula} mental damage: ${amount}`, targetId: foe!.id });
      const paid = patch(r.state, actor.id, () => ({ ...settleActionStart(actor, true, false, actor.actionsRemaining - 1), actionsRemaining: actor.actionsRemaining - 1 }));
      return applyCombatDamage(paid, { targetId: foe!.id, rawDamage: amount, damageType: 'mental', isCrit: false, extra: { attackerId: actor.id, damageSource: { magical: false } } }, actor.id, r.roll).state;
    },
  },
  [DEMONBLOOD_FRENZY]: {
    modes: useOrSkip('Use the reaction'),
    run(r) {
      const { actor } = respond(r, 'Demonblood Frenzy answers your own tusks Strike against a fiend');
      if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
      r.note({ detail: 'Quickened until the end of your next turn: a tusks Strike, Stride or Step' });
      return settleCombatConditionGrants(patch(r.state, actor.id, () => actor), actor.id, [{ name: 'Quickened', value: 1, extraActions: ['strike', 'stride', 'step'], durationRounds: r.g.turnOwnerId === actor.id ? 2 : 1, expiresOnId: actor.id, expiresAt: 'end', sourceId: actor.id, applicationId: DEMONBLOOD_FRENZY }]);
    },
  },
  [DEFENSIVE_NEEDLES]: {
    modes: useOrSkip('Thrash'),
    run(r) {
      const { actor } = respond(r, 'Defensive Needles answers being grabbed');
      const state = patch(r.state, actor.id, () => actor), foe = grabber(actor, state);
      if (r.mode === 'skip') return state;
      need(foe, 'Nothing is holding you');
      const amount = needleDamage(actor);
      r.note({ detail: `${amount} piercing damage`, targetId: foe!.id });
      return applyCombatDamage(state, { targetId: foe!.id, rawDamage: amount, damageType: 'piercing', isCrit: false, extra: { attackerId: actor.id, damageSource: { magical: false } } }, r.g.turnOwnerId ?? actor.id, r.roll).state;
    },
  },
  [DEFIANCE_UNTO_DEATH]: {
    modes: useOrSkip('Attempt the Will save'),
    run(r) {
      const { actor } = respond(r, 'Defiance Unto Death is only possible as your turn begins');
      const state = patch(r.state, actor.id, () => actor);
      if (r.mode === 'skip') return state;
      const held = lostWill(actor)!, origin = held.effectSave!;
      const save = resolveRolledEffectSave(actor, 'will', r.roll(20), origin.dc, origin.traits);
      const defied = succeeded(save.degree);
      r.note({ detail: `Will ${save.rollTotal} vs DC ${save.dc}: ${defied ? 'paralyzed until your next turn' : 'still ' + held.name.toLowerCase()}`, degree: save.degree });
      return defied ? settleCombatConditionGrants(state, actor.id, [{ name: 'Paralyzed', durationRounds: 1, expiresOnId: actor.id, expiresAt: 'start', sourceId: actor.id, applicationId: DEFIANCE_UNTO_DEATH }]) : state;
    },
  },
  [AGELESS_PATIENCE]: {
    run(r) {
      need(ownsPublishedFeat(r.actor, AGELESS_PATIENCE, ['Ancestry']), 'Ageless Patience is not acquired');
      need(r.g.turnOwnerId === r.actor.id, 'Take your time on your own turn');
      need(r.actor.actionsRemaining >= (r.started ? 1 : 2), 'This needs 2 actions: one more than the check itself');
      r.note({ detail: 'The next action, if it is a single action, gets +2 to its skill or Perception check, and a natural 1 is no worse than its total' });
      return patch(r.state, r.actor.id, (c) => takeTime(c, AGELESS_PATIENCE));
    },
  },
  [MASK_OF_PAIN]: {
    modes: useOrSkip('Use the reaction'),
    run(r) {
      const { actor, mark: given } = respond(r, 'Mask of Pain answers your own Demoralize');
      const state = patch(r.state, actor.id, () => actor), foe = state.find((c) => c.id === given.targetId);
      if (r.mode === 'skip') return state;
      need(foe && !foe.defeated, 'The creature is gone');
      const dice = maskDice(actor), amount = rollFormula(`${dice}d6`, r.roll).total;
      r.note({ detail: `${dice}d6 mental damage: ${amount}`, targetId: foe!.id });
      const marked = applySourceImmunity(state, sourceImmunityChange(`${actor.id}:mask-of-pain:${foe!.id}`, { id: MASK_OF_PAIN, kind: 'feat', name: 'Mask of Pain' }, actor.id, foe!.id, combatImmunityClock(r.g)));
      return applyCombatDamage(marked, { targetId: foe!.id, rawDamage: amount, damageType: 'mental', isCrit: false, extra: { attackerId: actor.id, damageSource: { magical: false } } }, r.g.turnOwnerId ?? actor.id, r.roll).state;
    },
  },
  [VICTORIOUS_VIGOR]: {
    modes: useOrSkip('Use the reaction'),
    run(r) {
      const { actor } = respond(r, 'Victorious Vigor answers bringing a foe to 0 Hit Points');
      if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
      return vigorFor(r, patch(r.state, actor.id, () => actor), actor.id, VICTORIOUS_VIGOR);
    },
  },
  [PRIDE_IN_ARMS]: {
    modes: useOrSkip('Use the reaction'),
    run(r) {
      const { actor, mark: given } = respond(r, 'Pride in Arms answers an ally within 30 feet bringing an enemy to 0 Hit Points');
      const state = patch(r.state, actor.id, () => actor);
      return r.mode === 'skip' ? state : vigorFor(r, state, given.targetId, PRIDE_IN_ARMS);
    },
  },
  [FEED_ON_PAIN]: {
    modes: useOrSkip('Use the reaction'),
    run(r) {
      const { actor, mark: given } = respond(r, 'Feed on Pain answers mental damage you deal');
      if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
      r.note({ detail: `${fedOn(given)} temporary Hit Points for 1 minute` });
      return patch(r.state, actor.id, () => grantCombatTemporaryHp(actor, fedOn(given), FEED_ON_PAIN, undefined, undefined, undefined, { kind: 'turns', actorId: actor.id, boundary: 'start', remaining: 10 }));
    },
  },
  [INSCRIBED_BLAST]: {
    modes: useOrSkip('Use the reaction'),
    run(r) {
      const { actor, mark: given } = respond(r, 'Inscribed Blast answers an adjacent creature that damaged you');
      const state = patch(r.state, actor.id, () => actor);
      if (r.mode === 'skip') return state;
      const amount = rollFormula(`${1 + Math.floor(actor.level / 5)}d4`, r.roll).total;
      r.note({ detail: `${amount} force damage`, targetId: given.targetId });
      return applyCombatDamage(state, { targetId: given.targetId, rawDamage: amount, damageType: 'force', isCrit: false, extra: { attackerId: actor.id, magical: true, damageSource: { magical: true } } }, r.g.turnOwnerId ?? actor.id, r.roll).state;
    },
  },
  [STRIX_VENGEANCE]: {
    modes: useOrSkip('Use the reaction'),
    run(r) {
      const { actor, mark: given } = respond(r, 'Strix Vengeance answers an enemy’s critical hit');
      if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
      r.note({ detail: 'Extra precision damage on Strikes against this enemy until the end of your next turn', targetId: given.targetId });
      return patch(r.state, actor.id, () => mark(actor, STRIX_VENGEANCE, given.targetId, 'vengeance', turns(actor.id, 'end', r.g.turnOwnerId === actor.id ? 2 : 1)));
    },
  },
  [HASTY_CELEBRATION]: {
    modes: useOrSkip('Use the reaction'),
    run(r) {
      const { actor } = respond(r, 'Hasty Celebration answers your own critical hit');
      const state = patch(r.state, actor.id, () => actor);
      if (r.mode === 'skip') return state;
      const allies = celebrants(actor, state), rounds = r.g.turnOwnerId === actor.id ? 2 : 1;
      r.note({ detail: `+2 to attack and damage rolls until the end of your next turn: ${allies.map((c) => c.name).join(', ')}` });
      const until = { durationRounds: rounds, expiresOnId: actor.id, expiresAt: 'end' as const, sourceId: actor.id, applicationId: HASTY_CELEBRATION };
      const cheered = allies.reduce<Combatant[]>((s, c) => settleCombatConditionGrants(s, c.id, [{ name: 'Hasty Celebration', value: 2, ...until }]), state);
      return settleCombatConditionGrants(cheered, actor.id, [{ name: 'Off-Guard', ...until }]);
    },
  },
  [NANITE_SURGE]: skillSurge(NANITE_SURGE),
  [COMMUNITY_KNOWLEDGE]: skillSurge(COMMUNITY_KNOWLEDGE),
  [INCREDIBLE_IMPROVISATION]: skillSurge(INCREDIBLE_IMPROVISATION),
  [BOUNCE_BOOST]: {
    run(r) {
      const target = targetOf(r);
      need(canBounceBoost(r.actor, target) && r.g.turnOwnerId === target.id, 'Bounce Boost needs an adjacent ally about to jump and your reaction');
      const rank = r.actor.skillRanks?.athletics ?? 0, bonus = Math.max(1, rank / 2);
      r.note({ detail: `+${bonus} to ${target.name}'s jump this turn, and 5 feet farther on a success`, targetId: target.id });
      return patch(patch(r.state, r.actor.id, (c) => spendCombatReaction(c, bounceAction())), target.id, (c) => ({ ...c, sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, BOUNCE_BOOST, { targetId: r.actor.id, option: String(bonus), duration: turns(c.id, 'end', 1) }) }));
    },
  },
  // Encourage an ally, ready to Aid one kind of save.
  ...Object.fromEntries((Object.keys(SAVE_AIDS) as (keyof typeof SAVE_AIDS)[]).map((id): [string, Behaviour] => [id, {
    run(r) {
      const target = targetOf(r);
      owned(r, 'Ancestry');
      need(target.id !== r.actor.id && !target.defeated, 'Choose an ally to encourage');
      r.note({ detail: `Encourages ${target.name}: ready to Aid their next ${SAVE_AIDS[id].name} save until the start of your next turn`, targetId: target.id });
      return patch(r.state, r.actor.id, (c) => prepareSaveAid(c, target.id, id));
    },
  }])),
  [DIVERTING_VORTEX]: {
    run(r) {
      owned(r);
      // Paying for the action clears the record, so the preflight is what checks it.
      need(r.started || r.actor.mostRecentAction && !r.actor.mostRecentAction.cantrip, 'Your most recent action must be to cast a spell that is not a cantrip');
      r.note({ detail: '+1 status bonus to AC against ranged weapon attacks and physical ranged unarmed attacks until the start of your next turn' });
      return patch(r.state, r.actor.id, (c) => mark(c, DIVERTING_VORTEX, c.id, 'vortex', turns(c.id, 'start', 1)));
    },
  },
  'feats:lG4dYrnkE42IgnGG': {
    modes: () => ABLATION_ENERGY.map((key) => ({ key, label: `Resistance to ${key}` })),
    run(r) {
      owned(r);
      // A free action leaves the record of the cast before it where it is.
      const cast = r.actor.mostRecentAction;
      need(!r.actor.turnSourceUses?.includes(r.spec.id), 'Energy Ward was already used this turn');
      need(cast && !cast.cantrip && cast.damageTypes?.some((t) => (ABLATION_ENERGY as readonly string[]).includes(t)) && dealtDamageThisTurn(r.actor), 'Your most recent action must be to cast a spell that is not a cantrip and dealt energy damage');
      const value = 4 + cast!.spellRank;
      r.note({ detail: `Resistance ${value} to ${r.mode} until the start of your next turn` });
      const spent = patch(r.state, r.actor.id, (c) => ({ ...c, mostRecentAction: undefined, turnSourceUses: [...(c.turnSourceUses ?? []), r.spec.id] }));
      return timed(r, spent, r.actor.id, [{ kind: 'damage-defense', defense: 'resistance', damageType: r.mode!, value }], 1);
    },
  },
  [CONNECT_THE_DOTS]: {
    modes: (r) => r.state.filter((c) => dotsAlly(r.actor, c)).map((c) => ({ key: c.id, label: `Help ${c.name}` })),
    nothing: 'No ally who can hear you is ready for Connect the Dots',
    run(r) {
      const target = targetOf(r), ally = r.state.find((c) => c.id === r.mode);
      owned(r);
      requireSight(r, target, Infinity);
      need(ally && dotsAlly(r.actor, ally), 'Choose an ally who can hear you');
      need(!hasCondition(r.actor, 'Blinded') && unseenStateFor(ally!, r.actor) === null && !(r.g.tileMap && checkCreatureLine(r.actor, ally!, r.g.tileMap).blocked), `You cannot see ${ally!.name}`);
      need(!marked(r.actor, CONNECT_THE_DOTS, target.id, 'immune'), `${target.name} is immune to Connect the Dots for now`);
      const dc = 10 + Math.max(getEffectiveSkill(target, 'deception'), getEffectiveSave(target, 'will'));
      const natural = r.roll(20), total = natural + resolveCombatPerceptionCheck(r.actor, { againstActorId: target.id, targetTraits: target.traits }).total;
      const degree = evaluateCheckDegree(natural, total, dc), bonus = r.actor.level >= 9 ? 2 : 1;
      r.note({ detail: `Perception ${total} vs DC ${dc} (${target.name})`, degree, targetId: target.id });
      let state: Combatant[] = patch(r.state, r.actor.id, (c) => [target.id, ally!.id].reduce((a, id) => mark(a, CONNECT_THE_DOTS, id, 'immune', immunity(r, TEN_MINUTES)), c));
      if (succeeded(degree)) {
        const all = degree === 'criticalSuccess';
        r.note({ detail: `${ally!.name} gains +${bonus} to ${all ? 'Strikes and skill checks' : 'the next Strike or skill check'} against ${target.name} until the start of your next turn`, targetId: ally!.id });
        state = settleCombatConditionGrants(state, ally!.id, [{ name: 'Connect the Dots', value: bonus, vsId: target.id, sourceId: r.actor.id, durationRounds: 1, expiresOnId: r.actor.id, expiresAt: 'start', ...(all ? {} : { nextCheckOnly: true as const }) }]);
      } else if (degree === 'criticalFailure') {
        state = settleCombatConditionGrants(state, r.actor.id, [{ name: 'Stupefied', value: 1, sourceId: r.actor.id, durationRounds: 2, expiresOnId: r.actor.id, expiresAt: 'end' }]);
      }
      return state;
    },
  },
  [STRATEGIC_REPOSE]: {
    modes: (r) => [strategicReposeChosen(r.actor) ? { key: 'precision', label: 'Strategic strike deals ordinary precision damage' } : { key: 'vitality', label: 'Strategic strike deals vitality damage' }],
    run(r) {
      need(acquiredClassFeat(r.actor, 'investigator', 'strategic repose', 4), 'Strategic Repose is not acquired');
      const vitality = r.mode === 'vitality';
      r.note({ detail: vitality ? 'Strategic strike deals vitality damage until you change it' : 'Strategic strike deals ordinary precision damage' });
      return patch(r.state, r.actor.id, (c) => ({ ...c, sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, STRATEGIC_REPOSE, vitality ? { targetId: c.id, option: 'vitality', duration: { kind: 'daily-preparations', actorId: c.id } } : undefined) }));
    },
  },
  [THOUSAND_VISIONS_SOURCE]: {
    run(r) {
      need(acquiredClassFeat(r.actor, 'oracle', 'thousand visions', 4), 'Thousand Visions is not acquired');
      need(!thousandVisionsActive(r.actor), 'The visions are already with you');
      const problem = curseboundProblem(r.actor);
      need(!problem, problem ?? '');
      return patch(r.state, r.actor.id, (c) => mark(raiseCursebound(c), THOUSAND_VISIONS_SOURCE, c.id, 'active', turns(c.id, 'start', 10)));
    },
  },
  [INSPIRING_MARSHAL_STANCE_ID]: { run: (r) => marshalStance(r, 'inspiring') },
  [DREAD_MARSHAL_STANCE_ID]: { run: (r) => marshalStance(r, 'dread') },
  'feats:ks47UekSCM8gek6M': {
    run(r) {
      need(ridingFeat(r.actor, 'Reckless Riding Lunge') && r.actor.mountedOnId, 'You must be riding your mount');
      const held = r.actor.weapons.filter((w) => !w.isRanged && w.weaponCategory !== 'unarmed' && weaponReady(r.actor, w));
      need(held.length, 'You must wield a melee weapon');
      need(!r.actor.conditions.some((c) => c.name === 'Altered Weapon' && c.applicationId === r.spec.id), 'You are already leaning out');
      r.note({ detail: 'Your melee weapons reach 5 feet farther until the end of your turn' });
      return settleCombatConditionGrants(r.state, r.actor.id, held.map((w) => ({ name: 'Altered Weapon' as const, weaponId: w.id, weaponChange: { reachBonusFt: 5 }, sourceId: r.actor.id, applicationId: r.spec.id, durationRounds: 1, expiresOnId: r.actor.id, expiresAt: 'end' as const })));
    },
  },
  [QUICK_HARVEST]: {
    run(r) {
      const target = targetOf(r);
      need(ownsTillerFeat(r.actor, QUICK_HARVEST) && r.actor.level >= 6, 'Quick Harvest is not acquired');
      need(!inCrop(r.actor, target), `${target.name} is already part of your crop`);
      need(creatureDistanceFt(r.actor, target) <= 30 && !checkCreatureLine(r.actor, target, r.g.tileMap).blocked, 'Choose an ally you can see within 30 feet');
      r.note({ detail: `${target.name} is part of your crop for 10 minutes`, targetId: target.id });
      return settleCombatConditionGrants(r.state, target.id, [{ name: 'Crop', durationRounds: 100, expiresOnId: r.actor.id, expiresAt: 'start', sourceId: r.actor.id, applicationId: QUICK_HARVEST }]);
    },
  },
  'feats:Ek1CoyGKxsozDsaD': { run: (r) => guideTimeline(r, 'fortune') },
  'feats:Ek1CoyGKxsozDsaD:foe': { run: (r) => guideTimeline(r, 'misfortune') },
  'feats:EoKgJXfNfHwsy2sk': {
    run(r) {
      chronoskimmer(r, 8);
      need(timedActionReady(r.actor, r.spec.id, abilityClock(r), 3600), 'You can call your duplicates once per hour');
      r.note({ detail: 'You flank every enemy within your reach until your next turn' });
      return spendOnce(r, settleCombatConditionGrants(r.state, r.actor.id, [{ name: 'Time Duplicates', durationRounds: 1, expiresOnId: r.actor.id, expiresAt: 'start', sourceId: r.actor.id, applicationId: r.spec.id }]), 3600);
    },
  },
  [PACK_MOVEMENT]: {
    run(r) {
      need(ownsBeastmasterFeat(r.actor, PACK_MOVEMENT) && r.actor.level >= 8, 'Pack Movement is not acquired');
      need(!r.actor.flourishUsed, 'Flourish already used this turn');
      const beast = activeAnimal(r.state, r.actor);
      need(beast && !cannotAct(beast) && beast.id !== r.actor.mountedOnId, 'Your companion must be able to move on its own');
      const shared = (['climb', 'fly', 'swim'] as const).filter((m) => [r.actor, beast!].every((c) => (c.alternateSpeeds?.[m] ?? 0) > 0));
      r.note({ detail: `${r.actor.name} and ${beast!.name} each move, then Strike a creature both can reach` });
      return r.state.map((c) => c.id === r.actor.id ? { ...owePackMovement(c, r.actor.id, shared), flourishUsed: true } : c.id === beast!.id ? owePackMovement(c, r.actor.id, shared) : c);
    },
  },
  [STRATEGIST_STANCE_ID]: { run: (r) => marshalStance(r, 'strategist') },
  [DEVRIN_STANCE_ID]: { run: (r) => marshalStance(r, 'devrin') },
  [STEEL_YOURSELF_ID]: { run: (r) => marshalAlly(r, resolveSteelYourself(r.actor, targetOf(r), lineBlocked(r))) },
  [SNAP_OUT_OF_IT_MARSHAL_ID]: {
    modes: (r) => willModes(r.target),
    run: (r) => marshalAlly(r, resolveSnapOutOfItMarshal(r.actor, targetOf(r), r.mode, r.roll, lineBlocked(r))),
  },
  [PUSH_BACK_THE_DEAD_ID]: { run: (r) => marshalAlly(r, resolvePushBackTheDead(r.actor, targetOf(r), lineBlocked(r))) },
  [NONCORE_MARTIAL_FEAT_SPECS.plantBanner.id]: {
    // The four corners of the commander's own square.
    modes: (r) => plantedBannerCorner(r.actor)?[{key:'retrieve',label:'Retrieve banner'}]:[[0, 0, 'northwest'], [1, 0, 'northeast'], [0, 1, 'southwest'], [1, 1, 'southeast']].map(([x, y, label]) => ({ key: `${r.actor.x + Number(x)},${r.actor.y + Number(y)}`, label: `Plant it in the ${label} corner` })),
    run(r) {
      need(ownsNonCoreMartialFeat(r.actor, 'plantBanner'), 'Plant Banner is not acquired');
      const id = NONCORE_MARTIAL_FEAT_SPECS.plantBanner.id;
      if(plantedBannerCorner(r.actor)){
        need(r.mode==='retrieve'&&plantedBannerContains(r.actor,r.actor,5,r.g),'You must be adjacent to the planted banner');
        return patch(r.state,r.actor.id,c=>({...c,sourceScopedEffects:removeScopedSource(c.sourceScopedEffects??[],c.id,id)}));
      }
      need(!r.actor.commanderBanner?.companionId&&commanderBannerReady(r.actor), 'You need your own unplanted banner');
      const planted = patch(r.state, r.actor.id, (c) => ({ ...c, sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, id, { targetId: c.id, option: r.mode!, duration: { kind: 'until-removed' } }) }));
      const owner = planted.find((c) => c.id === r.actor.id)!;
      return planted.map((c) => (c.id !== owner.id && c.side === owner.side && !c.defeated && plantedBannerContains(owner, c, 30, r.g) ? plantBannerTempHp(owner, c) : c));
    },
  },
  [NONCORE_MARTIAL_FEAT_SPECS.bannersInspiration.id]: {
    run(r) {
      const id = NONCORE_MARTIAL_FEAT_SPECS.bannersInspiration.id;
      need(ownsNonCoreMartialFeat(r.actor, 'bannersInspiration'), "Banner's Inspiration is not acquired");
      need(commanderBannerReady(r.actor, true, r.state), 'You need your banner in hand');
      need(!r.actor.flourishUsed, 'Flourish already used this turn');
      const binding={sourceId:id,scope:'all-casters' as const};
      const clock={encounterId:r.g.encounter.id,nowSeconds:r.g.nowSeconds};
      const immune=(c:Combatant)=>temporaryImmunityActivity(c.sourceScopedEffects??[],binding,c.id,r.actor.id,clock)!==false;
      const canRetry=Number.isSafeInteger(r.g.nowSeconds)&&r.g.nowSeconds!>=0;
      const allies = r.state.filter((c) => c.id !== r.actor.id && commanderBannerAffects(r.state,r.actor,c,r.g) && !immune(c) && !explicitEffectTraitImmunities(c, r.spec.traits, 'area', r.actor).length);
      need(allies.some((c) => getConditionValue(c, 'Frightened') > 0 || (canRetry&&mentalEffects(c).length)), 'No ally in your banner’s aura would benefit');
      let next = patch(r.state,r.actor.id,c=>({...c,flourishUsed:true}));
      for (const ally of allies) {
        next = patch(next, ally.id, (c) => (getConditionValue(c, 'Frightened') > 0 ? { ...c, conditions: reduceLiveCondition(c.conditions, 'Frightened', 1,c) } : c));
        const current = next.find((c) => c.id === ally.id)!;
        const effects = canRetry ? mentalEffects(current) : [];
        if (!effects.length) continue;
        const key = r.ask('save:' + ally.id, [
          ...effects.map((e, i) => ({ key: 'effect-' + i, label: `${ally.name}: new save against ${e.label}`, value: e.key, targetId: ally.id })),
          { key: 'none', label: `${ally.name}: no new save`, value: 'none', targetId: ally.id },
        ]);
        const effect = effects.find((e) => e.key === key);
        if (!effect) continue;
        const save = resolveRolledEffectSave(current, effect.origin.save, r.roll(20), effect.origin.dc, effect.origin.traits);
        r.note({ detail: `${ally.name}: ${effect.origin.save} ${save.rollTotal} vs DC ${effect.origin.dc}${succeeded(save.degree) ? ', the effect ends' : ''}`, degree: save.degree, targetId: ally.id });
        if (succeeded(save.degree)) next = patch(next, ally.id, (c) => settleCombatConditionList(c, c.conditions.filter((k) => !effect.conditions.includes(k))));
        next = patch(next, ally.id, c=>({...c,sourceScopedEffects:grantTemporaryImmunity(c.sourceScopedEffects??[],binding,c.id,r.actor.id,{kind:'elapsed',expiresAtSeconds:r.g.nowSeconds!+TEN_MINUTES},clock)}));
      }
      return next;
    },
  },
  [THERMAL_NIMBUS_SOURCE]: {
    modes: () => [{ key: 'fire', label: 'Fire' }, { key: 'cold', label: 'Cold' }],
    run(r) {
      need(acquiredClassFeat(r.actor, 'kineticist', 'thermal nimbus', 4), 'Thermal Nimbus is not acquired');
      need(r.actor.kineticAuraActive, 'Your kinetic aura must be active');
      return markThermalNimbus(designateSafe(r, enterFeatStance(r)), r.actor.id, r.mode as 'fire' | 'cold');
    },
  },
  [HAFT_STRIKER_STANCE]: {
    run(r) {
      owned(r);
      need(r.actor.weapons.some((w) => hasStrikingHaft(w) && r.actor.heldWeaponHands?.[w.id] === 2), 'You must wield a two-handed hammer, spear or polearm');
      return enterFeatStance(r);
    },
  },
  [BORN_TO_THE_TREES]: {
    run(r) {
      const target = targetOf(r);
      need(acquiredClassFeat(r.actor, 'kineticist', 'born to the trees', 4), 'Born to the Trees is not acquired');
      need(r.actor.kineticAuraActive && freeForImpulses(r.actor), 'You need an active kinetic aura and a free hand');
      need(target.side === r.actor.side && creatureDistanceFt(r.actor, target) <= 30 && !checkCreatureLine(r.actor, target, r.g.tileMap).blocked, 'Choose a willing creature within 30 feet');
      const other = r.state.find((c) => c.id !== target.id && c.compiledEffects?.groups.some((g) => g.sourceId === BORN_TO_THE_TREES && g.ownerId === r.actor.id));
      // Using it again ends what it left on someone else.
      const state = other ? patch(r.state, other.id, (c) => {
        const left = c.compiledEffects!.groups.filter((g) => g.sourceId === BORN_TO_THE_TREES && g.ownerId === r.actor.id).reduce((effects, g) => removeCompiledEffect(effects, g.id, g.ownerId).state, c.compiledEffects!);
        return { ...c, compiledEffects: left.groups.length ? left : undefined };
      }) : r.state;
      return timed(r, state, target.id, [{ kind: 'speed', movement: 'climb', feet: 'land-speed' }], 100);
    },
  },
  [RAVEL_OF_THORNS]: {
    run(r) {
      need(acquiredClassFeat(r.actor, 'kineticist', 'ravel of thorns', 4), 'Ravel of Thorns is not acquired');
      need(r.actor.kineticAuraActive, 'Your kinetic aura must be active');
      return growStanceTerrain(designateSafe(r, enterFeatStance(r)), r.actor.id, r.g.encounter, r.g.tileMap);
    },
  },
  'feats:sv3ywEHaab9oZ3Nj': {
    freeMode: true,
    modes: (r) => moveModes(r),
    run(r) {
      const target = targetOf(r), sung = r.started ? r.actor.castBeforeThisAction : r.actor.mostRecentAction;
      owned(r, 'Bard');
      need(sung?.spellName === 'Courageous Anthem', 'Use Courageous Advance right after you cast Courageous Anthem');
      need(target.conditions.some((c) => c.name === 'Courageous' && c.sourceId === r.actor.id), `${target.name} gains no bonus from your anthem`);
      return grantedMove(r, target);
    },
  },
  [ZEALOUS_RUSH]: {
    freeMode: true,
    run(r) {
      owned(r);
      const feet = zealousRushStrideFt(r.actor, r.actor.mostRecentAction);
      need(feet, 'Use Zealous Rush right after a divine spell that affects only you or your equipment');
      const [x, y] = (r.mode ?? '').split(',').map(Number), route = grantedMoveOptions(r.state, r.actor.id, r.g).find((p) => p.x === x && p.y === y);
      need(route && route.cost <= feet, Number.isFinite(feet) ? `Stride up to ${feet} feet` : 'You cannot safely Stride there');
      return grantedMove(r, r.actor);
    },
  },
  [MASQUERADE_STANCE]: {
    modes: () => SEASON_TRAITS.map((t) => ({ key: t, label: t[0].toUpperCase() + t.slice(1) })),
    run(r) {
      owned(r);
      return patch(enterFeatStance(r, !masqueradeResistances(r.actor).some((x) => x.type === r.mode)), r.actor.id, (c) => danceSeason(c, r.mode!));
    },
  },
  [MIRRORS_REFLECTION]: {
    freeMode: true,
    run(r) {
      need(isThaumaturge(r.actor) && r.actor.thaumaturgeImplement === 'mirror' && implementHeld(r.actor), 'You must be holding your mirror implement');
      const at = /^(\d+),(\d+)$/.exec(r.mode ?? '');
      need(at, 'Choose where your reflection appears');
      const [x, y] = [Number(at![1]), Number(at![2])], spot = { x, y, zFt: getTileElevationFt(x, y, r.g.tileMap) };
      need(!r.actor.mountedOnId && validateSpellPoint(r.actor, spot, 15, r.g.encounter, r.g.tileMap).ok && canPlaceFootprint({ ...r.actor, ...spot }, r.g.encounter, r.g.tileMap, r.state) && !footprintsOverlap(r.actor, { ...r.actor, ...spot }), 'Choose an unoccupied space you can see within 15 feet');
      r.note({ detail: 'You are in both spaces until the start of your next turn' });
      return patch(r.state, r.actor.id, (c) => reflectInto(c, spot));
    },
  },
  [MIRROR_ADEPT_ID]: {
    modes: () => [{ key: 'self', label: 'Shatter where you stand' }, { key: 'reflection', label: 'Shatter the reflection' }, { key: 'skip', label: 'Do not use it' }],
    run(r) {
      const { actor, mark } = respond(r, 'An enemy beside one of your two selves must have just damaged you');
      if (r.mode === 'skip') return patch(r.state, actor.id, () => actor);
      const foe = r.state.find((c) => c.id === mark.targetId), self = r.mode === 'self' ? 'self' as const : 'reflection' as const;
      need(foe && mirrorSelvesBeside(actor, foe).includes(self), 'That enemy is not beside this self');
      const plan = planMirrorShatter(patch(r.state, actor.id, () => actor), actor.id, self, Number(mark.option));
      if (!plan.ok) throw new Unavailable(plan.reason);
      let next = patch(r.state, actor.id, () => plan.updatedActor);
      for (const id of plan.targetIds) next = applyCombatDamage(next, { targetId: id, rawDamage: plan.damage, damageType: 'slashing', isCrit: false, extra: { attackerId: actor.id } }, r.g.turnOwnerId, r.roll).state;
      r.note({ detail: `The mirror self shatters: ${plan.damage} slashing damage to ${plan.targetIds.map((id) => r.state.find((c) => c.id === id)!.name).join(', ')}` });
      return next;
    },
  },
  [MIRRORS_REFLECTION + ':swap']: {
    run(r) {
      need(mirrorSpace(r.actor) || mirrorSettleSpace(r.actor), 'You have no reflection');
      const at = mirrorSpace(r.actor) ?? mirrorSettleSpace(r.actor)!;
      need(canPlaceFootprint({ ...r.actor, ...at }, r.g.encounter, r.g.tileMap, r.state), 'That space is taken');
      return patch(r.state, r.actor.id, (c) => actFromReflection(c));
    },
  },
  [ACT_TOGETHER]: { modes: (r) => actTogetherModes(r.state, r.actor), run: (r) => settled(actTogether(r.state, r.actor, r.mode)) },
  [MANIFEST_EIDOLON]: { freeMode: true, run: (r) => settled(manifestEidolon(r.state, r.actor, r.mode, r.g)) },
  [UNMANIFEST_EIDOLON]: {
    run(r) {
      const eidolon = r.actor.companionKind === 'eidolon' ? r.actor : eidolonOf(r.state, r.actor.id);
      need(eidolon && !eidolon.defeated, 'Your eidolon is not manifested');
      if (r.actor.companionKind === 'eidolon') {
        const summoner = r.state.find((c) => c.id === eidolon!.masterCombatantId);
        need(summoner && isMeldedSummoner(summoner), 'Only your summoner can unmanifest your eidolon unless melded');
      }
      return unmanifest(r.state, eidolon!.id);
    },
  },
  [DEFEND_SUMMONER]: { run: (r) => settled(defendSummoner(r.state, r.actor)) },
  [TANDEM_MOVEMENT]: { freeMode: true, run: (r) => settled(tandemMovement(r.state, r.actor, r.mode, r.g, r.roll, r.note)) },
  [SHRINK_DOWN]: { modes: (r) => shrinkSizes(r.actor,r.state.find(c=>c.id===r.actor.masterCombatantId)), run: (r) => settled(shrinkDown(r.state, r.actor, r.mode)) },
  [SHRINK_DISMISS]: { run: (r) => settled(endShrink(r.state, r.actor, r.g)) },
  [GLIDER_FORM]: { freeMode: true, run: (r) => settled(gliderForm(r.state, r.actor, r.mode, r.g)) },
  [MELD_INTO_EIDOLON]: { run: (r) => settled(meldIntoEidolon(r.state, r.actor, r.g)) },
  [SWARM_FORM]: { run: (r) => settled(toggleSwarmForm(r.state, r.actor, r.g)) },
  [HAUNTING_VISAGE]: { run: (r) => settled(hauntingVisage(r.state, r.actor, r.target?.id, r.roll, r.g)) },
  [SWARMING_ASSAULT]: {
    modes: () => [{ key: 'piercing', label: 'Piercing damage' }, { key: 'slashing', label: 'Slashing damage' }],
    run: (r) => settled(swarmingAssault(r.state, r.actor, r.mode, r.roll, r.g)),
  },
  [HARDWOOD_ARMOR]: {
    modes: (r) => [...(canCreateShield(r.actor, HARDWOOD_ARMOR) ? [{ key: 'shield', label: 'Armor and a wooden shield' }] : []), { key: 'armor', label: 'Armor only' }],
    run(r) {
      need(acquiredClassFeat(r.actor, 'kineticist', 'hardwood armor', 1), 'Hardwood Armor is not acquired');
      need(r.actor.kineticAuraActive, 'Your kinetic aura must be active');
      need(freeForImpulses(r.actor), 'Impulses need a free hand');
      need(!r.actor.battleForm && actorVerifiedArmorClassBasis(r.actor)?.unarmoredRank !== undefined, 'Your own armor statistics are not known here');
      need(r.mode !== 'shield' || canCreateShield(r.actor, HARDWOOD_ARMOR), 'The shield needs a free hand');
      r.note({ detail: `+3 item bonus to AC (Dexterity up to +2) for 10 minutes${r.mode === 'shield' ? ', and a wooden shield you can Raise and Shield Block with' : ''}` });
      return patch(r.state, r.actor.id, (c) => growArmor(c, HARDWOOD_ARMOR, r.mode === 'shield', r.g.nowSeconds));
    },
  },
  [HARDWOOD_ARMOR + ':dismiss']: {
    run(r) {
      need(createdArmor(r.actor)?.sourceId === HARDWOOD_ARMOR, 'Hardwood Armor is not active');
      return patch(r.state, r.actor.id, (c) => endCreatedArmor(c));
    },
  },
  [HELLBREAKERS_RESOLVE]: {
    run(r) {
      once(r, 3600);
      need(r.actor.level > r.actor.tempHp, 'You already have as many temporary Hit Points');
      const braced = patch(r.state, r.actor.id, (c) => grantCombatTemporaryHp(c, c.level, HELLBREAKERS_RESOLVE, true, undefined, undefined, { kind: 'turns', actorId: c.id, boundary: 'start', remaining: 10 }));
      r.note({ detail: `${r.actor.level} temporary Hit Points, and +1 to Will saves while they last` });
      return spendOnce(r, timed(r, braced, r.actor.id, [{ kind: 'modifier', selectors: ['will'], type: 'status', value: 1 }], 10), 3600);
    },
  },
  'feats:SVdYJW5JsOMhAYd0': {
    run(r) {
      once(r, 3600);
      const near = r.state.filter((c) => c.id === r.actor.id || (c.side === r.actor.side && !c.defeated && !c.mergedFamiliar && isNear(r.actor, c,30) && !explicitEffectTraitImmunities(c, r.spec.traits, 'area', r.actor).length));
      r.note({ detail: `+10 feet to all Speeds for 1 minute: ${near.map((c) => c.name).join(', ')}` });
      return spendOnce(r, near.reduce<Combatant[]>((state, c) => timed(r, state, c.id, [{ kind: 'modifier', selectors: ['all-speeds'], type: 'status', value: 10 }], 10), [...r.state]), 3600);
    },
  },
  'feats:tFoInIrUkGlWeNFF': {
    run(r) {
      once(r, 3600);
      const value = getConditionValue(r.actor, 'Frightened');
      need(value > 0, 'You are not frightened');
      const calmer = patch(r.state, r.actor.id, (c) => ({ ...c, conditions: reduceLiveCondition(c.conditions, 'Frightened', 1,c) }));
      const free = getConditionValue(calmer.find((c) => c.id === r.actor.id)!, 'Frightened') === 0;
      r.note({ detail: free ? 'No longer frightened; +1 to saves against fear for 1 minute' : `Frightened ${value - 1}` });
      return spendOnce(r, free ? timed(r, calmer, r.actor.id, [{ kind: 'modifier', selectors: ['fortitude', 'reflex', 'will'], type: 'circumstance', value: 1, traits: ['fear'] }], 10) : calmer, 3600);
    },
  },
  'feats:1RQLf09kpOO6ljmb': {
    run(r) {
      const target = targetOf(r);
      once(r, TEN_MINUTES);
      need(battleMedicineToolkit(r.actor), 'You need a healer’s toolkit you can reach');
      need(withinCreatureReach(r.actor, target, 5) && !lineBlocked(r), 'Choose an ally within reach');
      const shielded = (list: readonly { type: string }[] | undefined) => !!list?.some((x) => x.type.trim().toLowerCase() === 'electricity');
      need(!shielded(target.resistances) && !target.immunities?.some((x) => ['electricity', 'healing'].includes(x.trim().toLowerCase())), `${target.name} is immune`);
      need(!marked(r.actor, r.spec.id, target.id, 'immune'), `${target.name} is immune for a day`);
      const dice = 2 + Math.max(0, Math.floor((r.actor.level - 4) / 4));
      let amount = 0;
      for (let i = 0; i < dice; i++) amount += r.roll(4);
      r.note({ detail: `${target.name} gains ${amount} temporary Hit Points${target.tempHp >= amount ? `, but keeps the ${target.tempHp} it has` : ''}`, targetId: target.id });
      // Temporary Hit Points do not add up; the higher pool stays.
      const given = patch(r.state, target.id, (c) => grantCombatTemporaryHp(c, amount, r.spec.id, amount > c.tempHp, undefined, undefined, { kind: 'turns', actorId: r.actor.id, boundary: 'start', remaining: 10 }));
      return spendOnce(r, patch(given, r.actor.id, (c) => mark(c, r.spec.id, target.id, 'immune', immunity(r, 86400))), TEN_MINUTES);
    },
  },
  'feats:TMwqXqqggiblvEGZ': {
    modes: (r) => (r.target ? rallied(r.actor, r.target).map((k) => ({ key: k.name, label: `${k.name} ${k.value ?? 1}` })) : []),
    run(r) {
      const target = targetOf(r), kind = rallied(r.actor, target).find((k) => k.name === r.mode);
      owned(r, 'Skill');
      need(kind, `${target.name} has no condition you can ease`);
      need(creatureDistanceFt(r.actor, target) <= 30 && !lineBlocked(r), 'Choose an ally within 30 feet');
      need(!explicitEffectTraitImmunities(target, r.spec.traits, 'limited', r.actor).length, `${target.name} is immune`);
      need(!marked(r.actor, r.spec.id, target.id, 'immune'), `${target.name} cannot be helped again for an hour`);
      const cause = r.state.find((c) => c.id === kind!.sourceId), dc = kind!.spellDC ?? (cause ? levelBasedDC(Math.max(0, cause.level)) + 2 : undefined);
      need(dc, 'The effect behind this condition has no known DC');
      const { degree } = rollSkill(r, target, 'diplomacy', dc!, 'commitment-to-equality');
      const by = degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0;
      const eased = by ? patch(r.state, target.id, (c) => ({ ...c, conditions: reduceLiveCondition(c.conditions, kind!.name, by,c) }))
        : degree === 'criticalFailure' ? patch(r.state, target.id, (c) => settleCombatConditionList(c, c.conditions.map((k) => (k === kind ? { ...k, value: (k.value ?? 1) + 1 } : k)))) : [...r.state];
      return patch(eased, r.actor.id, (c) => mark(c, r.spec.id, target.id, 'immune', immunity(r, 3600)));
    },
  },
  [DUELISTS_CHALLENGE]: {
    run(r) {
      const target = targetOf(r), id = DUELISTS_CHALLENGE;
      owned(r);
      requireSight(r, target, Infinity);
      const current = r.actor.sourceScopedEffects?.find((e) => e.ownerId === r.actor.id && e.sourceId === id);
      const rival = current && r.state.find((c) => c.id === current.targetId);
      need(!rival || rival.defeated, rival?.id === target.id ? `${target.name} is already your dueling opponent` : `Your duel with ${rival?.name} is not over`);
      return patch(r.state, r.actor.id, (c) => ({ ...c, sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, id, { targetId: target.id, option: 'duel', duration: { kind: 'encounter', encounterId: r.g.encounter.id } }) }));
    },
  },
  [HARSH_JUDGEMENT]: {
    run(r) {
      const target = targetOf(r);
      owned(r);
      requireSight(r, target, Infinity);
      need(exclusiveScopedEffect(r.actor.sourceScopedEffects ?? [], r.actor.id, HARSH_JUDGEMENT)?.targetId !== target.id, `${target.name} is already your condemned foe`);
      r.note({ detail: `${target.name} is condemned: +2 to Demoralize or Seek it, -1 for anyone else`, targetId: target.id });
      return patch(r.state, r.actor.id, (c) => ({ ...c, sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, HARSH_JUDGEMENT, { targetId: target.id, option: 'condemned', duration: { kind: 'encounter', encounterId: r.g.encounter.id } }) }));
    },
  },
  [RECITATION]: {
    modes: (r) => skillModes(RECITED_SKILLS.filter((s) => r.actor.skills?.[s] !== undefined))(r),
    run(r) {
      once(r, 3600);
      return spendOnce(r, recite(r, r.mode as SkillKey, r.g.round ?? 1), 3600);
    },
  },
  [RECITATION + ':sustain']: {
    run(r) {
      need(ownsPublishedFeat(r.actor, RECITATION, ['Class', 'Archetype']), 'Inspiring Recitation is not acquired');
      const [skill, from] = exclusiveScopedEffect(r.actor.sourceScopedEffects ?? [], r.actor.id, RECITATION)?.option.split(',') ?? [], round = r.g.round ?? 1;
      need(skill, 'Nothing to Sustain');
      need(round > Number(from), 'Sustain it from your next turn on');
      need(round < Number(from) + 10, 'It has reached its maximum of 1 minute');
      return recite(r, skill as SkillKey, Number(from));
    },
  },
  'feats:p2McwseYbPZrL5G3': {
    run(r) {
      const target = targetOf(r);
      owned(r);
      need(target.side !== r.actor.side && creatureDistanceFt(r.actor, target) <= 30 && !lineBlocked(r), 'Choose a foe within 30 feet');
      need(!marked(r.actor, r.spec.id, target.id, 'immune'), `${target.name} is immune to your Fabricate Truth for now`);
      need(!explicitEffectTraitImmunities(target, r.spec.traits, 'limited', r.actor).length && !target.conditions.some((k) => k.name === 'Deafened'), `${target.name} is not affected by words`);
      const { degree } = rollSkill(r, target, 'deception', 10 + getEffectiveSave(target, 'will'), 'fabricate-truth');
      const state = succeeded(degree) ? settleCombatConditionGrants(r.state, target.id, [{ name: 'Stupefied', value: degree === 'criticalSuccess' ? 2 : 1, sourceId: r.actor.id, durationRounds: 1, expiresOnId: r.actor.id, expiresAt: 'start' }]) : [...r.state];
      return patch(state, r.actor.id, (c) => mark(c, r.spec.id, target.id, 'immune', immunity(r, TEN_MINUTES)));
    },
  },
  'feats:FbzbZc4LGUTcz9tA': {
    run(r) {
      const target = targetOf(r), distance = creatureDistanceFt(r.actor, target);
      owned(r);
      const guns = r.actor.weapons.filter((w) => w.isRanged && w.group === 'firearm' && w.loaded !== false && (w.attackHands ?? w.handsRequired ?? 1) === 1 && weaponReady(r.actor, w));
      need(guns.length, 'Wield a loaded one-handed firearm');
      requireSight(r, target, Infinity);
      need(guns.some((w) => distance <= (strikeRangeIncrement(r.actor, w) ?? 0)), 'The target is beyond your firearm’s first range increment');
      const { degree } = rollSkill(r, target, 'performance', 10 + getEffectiveSave(target, 'will'), 'gunpowder-gauntlet');
      return succeeded(degree) ? timed(r, r.state, target.id, [{ kind: 'modifier', selectors: ['attack-other-than-origin'], type: 'status', value: degree === 'criticalSuccess' ? -2 : -1 }], 1) : [...r.state];
    },
  },
  'feats:81QUajz7ztbVayKK': {
    run(r) {
      const target = targetOf(r);
      owned(r, 'Skill', 'General');
      need(!hasCondition(r.actor, 'Prone'), 'You are already prone');
      need(target.side !== r.actor.side && isNear(r.actor, target,30), 'Choose a foe within 30 feet');
      need(getTargetVisibilityState(target, r.actor, r.g.encounter, r.g.tileMap, [...r.g.lightSources], [...r.g.darknessZones]).state !== 'hidden', `${target.name} cannot see you`);
      need(!explicitEffectTraitImmunities(target, r.spec.traits, 'limited', r.actor).length, `${target.name} is immune`);
      const fallen = settleCombatConditionGrants(r.state, r.actor.id, [{ name: 'Prone' }]);
      const { degree } = rollSkill(r, target, 'deception', 10 + resolveCombatPerceptionCheck(target, { againstActorId: r.actor.id, targetTraits: r.actor.traits }).total, 'distracting-pratfall');
      if (degree === 'criticalFailure') return applyCombatDamage(fallen, { targetId: r.actor.id, rawDamage: r.roll(6), damageType: 'bludgeoning', isCrit: false }, r.g.turnOwnerId, r.roll).state;
      return succeeded(degree) ? settleCombatConditionGrants(fallen, target.id, [{ name: 'Distracting Pratfall', sourceId: r.actor.id, nextAttack: { offGuard: true, ...(degree === 'criticalSuccess' ? { lasting: true as const } : {}) }, durationRounds: 1, expiresOnId: r.actor.id, expiresAt: 'start' }]) : fallen;
    },
  },
  'feats:xUaEpnfd1FMGNG1z': {
    run(r) {
      once(r, TEN_MINUTES);
      const dc = Math.max(r.actor.classDC ?? 0, ...(r.actor.spellcasters ?? []).map((s) => resolveSpellDC(r.actor, s.spellDC, s.ability).total));
      need(dc > 0, 'No class DC or spell DC');
      const heard = r.state.filter((c) => c.id !== r.actor.id && !c.defeated && !c.mergedFamiliar && isLiving(c) && creatureDistanceFt(r.actor, c) <= 30 && !checkCreatureLine(r.actor, c, r.g.tileMap).blocked && !marked(r.actor, r.spec.id, c.id, 'immune'));
      need(heard.length, 'No living creature within 30 feet');
      let next = [...r.state];
      for (const c of heard) {
        if (explicitEffectTraitImmunities(c, r.spec.traits, 'area', r.actor).length || c.conditions.some((k) => k.name === 'Deafened')) { r.note({ detail: `${c.name} is not affected`, targetId: c.id }); continue; }
        const save = resolveRolledEffectSave(c, 'will', r.roll(20), dc, r.spec.traits, [], r.actor.traits, { magical: true, allCombatants: r.state });
        r.note({ detail: `${c.name}: Will ${save.rollTotal} vs DC ${dc}`, degree: save.degree, targetId: c.id });
        if (succeeded(save.degree)) next = patch(next, r.actor.id, (a) => mark(a, r.spec.id, c.id, 'immune', immunity(r, 60)));
        else next = settleCombatConditionGrants(next, c.id, [{ name: 'Frightened', value: save.degree === 'criticalFailure' ? 2 : 1, sourceId: r.actor.id }]);
      }
      return spendOnce(r, next, TEN_MINUTES);
    },
  },
  'feats:JoFHG7NjJ6iUNnAY': {
    run(r) {
      const target = targetOf(r);
      owned(r);
      const weapon = followUp(r, target);
      need(r.lastStrike?.offGuard, 'That Strike must have hit an off-guard creature');
      const damageFormula = `${weapon!.damageDice}d6`;
      r.note({ detail: `${target.name}: ${damageFormula} persistent force damage`, targetId: target.id });
      return settleCombatConditionGrants(r.state, target.id, [{ name: 'Persistent Damage', damageType: 'force', damageFormula, sourceId: r.actor.id }]);
    },
  },
  // Abscission Shards: a piece of the claw or talon stays in the wound.
  'feats:0SjxN3nCZ2tseH5j': {
    run(r) {
      const target = targetOf(r);
      owned(r);
      const weapon = followUp(r, target);
      need(['Frenzied Claw', 'Spinning Talon'].includes(weapon!.name), 'Your last action must be a successful frenzied claw or spinning talon Strike');
      const damageFormula = `${Math.max(1, Math.min(3, weapon!.damageDice - 1))}d6`;
      r.note({ detail: `${target.name}: ${damageFormula} persistent bleed damage`, targetId: target.id });
      return settleCombatConditionGrants(r.state, target.id, [{ name: 'Persistent Damage', damageType: 'bleed', damageFormula, sourceId: r.actor.id }]);
    },
  },
  // Stomp Ground: everyone beside the guardian, friends included.
  'feats:eSq9I2OPDfzhybkr': {
    run(r) {
      owned(r);
      const dc = r.actor.classDC ?? 0;
      need(dc > 0, 'No class DC');
      const near = r.state.filter((c) => c.id !== r.actor.id && !c.defeated && !c.mergedFamiliar && creatureDistanceFt(r.actor, c) <= 5 && !checkCreatureLine(r.actor, c, r.g.tileMap).blocked);
      need(near.length, 'No creature is next to you');
      let next = [...r.state];
      for (const c of near) {
        const save = resolveRolledEffectSave(c, 'reflex', r.roll(20), dc, r.spec.traits, [], r.actor.traits, { damaging: true, allCombatants: next });
        r.note({ detail: `${c.name}: Reflex ${save.rollTotal} vs DC ${dc}`, degree: save.degree, targetId: c.id });
        if (save.degree === 'success') next = settleCombatConditionGrants(next, c.id, [{ name: 'Off-Guard', sourceId: r.actor.id, applicationId: r.spec.id, durationRounds: 1, expiresAt: 'end', expiresOnId: r.actor.id }]);
        else if (save.degree !== 'criticalSuccess') next = settleCombatConditionGrants(next, c.id, [{ name: 'Prone' }]);
        if (save.degree === 'criticalFailure') next = applyCombatDamage(next, { targetId: c.id, rawDamage: r.roll(6), damageType: 'bludgeoning', isCrit: false }, r.g.turnOwnerId, r.roll).state;
      }
      return next;
    },
  },
  'feats:pKoW1X95LjmWn5Jq': {
    run(r) {
      const target = targetOf(r);
      owned(r);
      const weapon = followUp(r, target);
      need(!weapon!.isRanged, 'Your last action must be a melee Strike');
      need(target.conditions.some((k) => afflictionKind(k) === 'poison'), `${target.name} is not poisoned`);
      const dice = r.actor.level >= 18 ? 2 : 1;
      return [weapon!.damageType, 'poison'].reduce<Combatant[]>((state, damageType) => {
        let amount = 0;
        for (let i = 0; i < dice; i++) amount += r.roll(6);
        r.note({ detail: `${target.name}: ${amount} ${damageType} damage`, targetId: target.id });
        return applyCombatDamage(state, { targetId: target.id, rawDamage: amount, damageType, isCrit: false }, r.g.turnOwnerId, r.roll).state;
      }, [...r.state]);
    },
  },
  'feats:9gEVyUjYrDLUWieq': {
    run(r) {
      const target = targetOf(r);
      owned(r);
      need(!r.actor.flourishUsed, 'Flourish already used this turn');
      const slashes = (s: Run['lastStrike']) => { const w = r.actor.weapons.find((x) => x.id === s?.weaponId); return !!s?.hit && s.targetId === target.id && !!w && !w.isRanged && w.damageType.toLowerCase() === 'slashing'; };
      need(slashes(r.lastStrike) && (r.started || slashes(r.actor.strikeBeforeThisAction)), 'Hit this foe with two melee Strikes in a row that deal slashing damage');
      let amount = 0;
      for (let i = r.actor.level >= 16 ? 3 : r.actor.level >= 10 ? 2 : 1; i > 0; i--) amount += r.roll(6);
      r.note({ detail: `${target.name}: ${amount} slashing damage`, targetId: target.id });
      return patch(applyCombatDamage([...r.state], { targetId: target.id, rawDamage: amount, damageType: 'slashing', isCrit: false }, r.g.turnOwnerId, r.roll).state, r.actor.id, (c) => ({ ...c, flourishUsed: true }));
    },
  },
  'feats:obGGzuPcgO5Xiz6P': {
    modes: (r) => seared(r).map((c) => ({ key: c.id, label: `${c.id === r.actor.id ? 'Yourself' : c.name} (${c.currentHp}/${c.maxHp} HP)` })),
    run(r) {
      need(acquiredClassFeat(r.actor, 'inventor', 'searing restoration', 2), 'Searing Restoration is not acquired');
      const target = seared(r).find((c) => c.id === r.mode);
      need(target, 'Choose yourself or an adjacent living creature');
      let amount = 0;
      for (let i = Math.max(1, Math.ceil(r.actor.level / 2)); i > 0; i--) amount += r.roll(10);
      const healed = applyCombatHealing([...r.state], target!.id, amount, { nowSeconds: r.g.nowSeconds });
      r.note({ detail: `${target!.name} regains ${healed.restored} Hit Points`, targetId: target!.id });
      const bleed = healed.state.find((c) => c.id === target!.id)!.conditions.find((k) => k.name === 'Persistent Damage' && k.damageType === 'bleed');
      if (!bleed) return healed.state;
      const check = resolveFlatCheck(10, r.roll);
      r.note({ detail: `Flat check ${check.natural} vs DC 10 to stop the bleeding`, degree: check.success ? 'success' : 'failure', targetId: target!.id });
      return check.success ? patch(healed.state, target!.id, (c) => settleCombatConditionList(c, c.conditions.filter((k) => k !== bleed))) : healed.state;
    },
  },
  // Stretching Reach (L5 minotaur) and Jotun's Battle Stance (L5 jotunborn): `meleeReachFt` reads the stance.
  ...Object.fromEntries(['feats:1yXmi6vKae6J1A0L', 'feats:ein1K7P51cs3Qusw'].map((id): [string, Behaviour] => [id, {
    run(r) {
      owned(r, 'Ancestry');
      r.note({ detail: 'Two-handed melee weapons without reach gain a reach of 10 feet while in this stance' });
      return enterFeatStance(r);
    },
  }])),
  // Energized Font (L5 Gnome, 1/day): regain 1 Focus Point up to focusPointsMax.
  'feats:NBDwiz1NDioc2eMP': {
    run(r) {
      owned(r, 'Ancestry');
      need(timedActionReady(r.actor, r.spec.id, abilityClock(r), 86400), `${r.spec.name} is already used today`);
      const max = r.actor.focusPointsMax ?? 0, cur = r.actor.focusPointsCurrent ?? 0;
      need(max > 0, 'Focus pool required');
      need(cur < max, 'Focus Points are already full');
      r.note({ detail: `Regains 1 Focus Point (${cur + 1}/${max})` });
      return spendOnce(r, patch(r.state, r.actor.id, (c) => ({ ...c, focusPointsCurrent: Math.min(max, cur + 1) })), 86400);
    },
  },
  // Anchor (L5 Leshy, granted by Anchoring Roots feats:1miLVRtvsnZU6TTk): +2 circ (+4 root leshy) vs Reposition/Shove/Trip/forced movement/Prone until you move.
  'actions:xpsD4DsYHKXCB4ac': {
    run(r) {
      need(ownsPublishedFeat(r.actor, 'feats:1miLVRtvsnZU6TTk', ['Ancestry']), 'Anchoring Roots is not acquired');
      const groundZ = getTileElevationFt(r.actor.x, r.actor.y, r.g.tileMap);
      need(r.actor.zFt <= groundZ, 'Anchor requires standing on a solid surface');
      const bonus = /root leshy/i.test(r.actor.playerHeritage ?? '') ? 4 : 2;
      r.note({ detail: `Anchored (+${bonus} circumstance vs Reposition, Shove, Trip, forced movement, and Prone until moving)` });
      return settleCombatConditionGrants(r.state, r.actor.id, [{ name: 'Anchor', value: bonus, sourceId: r.actor.id, applicationId: r.spec.id }], { sourceId: r.actor.id, applicationId: r.spec.id });
    },
  },
  // Leshy Glide (L5 Leshy): glide 5 ft down and up to 25 ft forward through the air.
  'feats:ShH7Wl7xfJL07DZC': {
    freeMode: true,
    run(r) {
      owned(r, 'Ancestry');
      const hasPrereq = /leaf leshy/i.test(r.actor.playerHeritage ?? '') || (r.actor.feats ?? []).some((f) => f.name.trim().toLowerCase() === 'cat fall');
      need(hasPrereq, 'Leshy Glide requires Leaf Leshy heritage or Cat Fall');
      const groundZ = getTileElevationFt(r.actor.x, r.actor.y, r.g.tileMap);
      need(r.actor.zFt > groundZ, 'Leshy Glide requires being in the air');
      const m = /^(-?\d+),(-?\d+)$/.exec((r.mode ?? '').trim());
      need(m, 'Choose a square within 25 feet to glide to');
      const x = Number(m![1]), y = Number(m![2]);
      need(getPf2eDistanceFt3D(r.actor.x, r.actor.y, 0, x, y, 0) <= 25, 'Leshy Glide moves up to 25 feet forward');
      const landZ = getTileElevationFt(x, y, r.g.tileMap);
      const nextZ = Math.max(landZ, r.actor.zFt - 5);
      const dest = { ...r.actor, x, y, zFt: nextZ };
      need(!checkCreatureLine(r.actor, dest, r.g.tileMap, 30).blocked && canPlaceFootprint(dest, r.g.encounter, r.g.tileMap, r.state), 'Destination square is blocked');
      r.note({ detail: `Glides to (${x}, ${y}) at ${nextZ} ft elevation` });
      return patch(r.state, r.actor.id, (c) => ({
        ...c,
        x,
        y,
        zFt: nextZ,
        sourceScopedEffects: nextZ > landZ
          ? refreshScopedEffect(c.sourceScopedEffects ?? [], { ownerId: c.id, targetId: c.id, sourceId: r.spec.id, option: 'glided' }, { kind: 'turns', actorId: c.id, boundary: 'end', remaining: 1 })
          : (c.sourceScopedEffects ?? []).filter((e) => e.sourceId !== r.spec.id),
      }));
    },
  },
  // Briny Beverage (L5 Gnome, Kijimuna heritage, 1/day Interact): gain 20-ft imprecise wavesense in water for 1 minute.
  'feats:leVsltEM29FfKSr0': {
    run(r) {
      owned(r, 'Ancestry');
      need(/kijimuna/i.test(r.actor.playerHeritage ?? ''), 'Briny Beverage requires Kijimuna Gnome heritage');
      need(timedActionReady(r.actor, r.spec.id, abilityClock(r), 86400), `${r.spec.name} is already used today`);
      const nearWater = (() => {
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const tile = r.g.tileMap.get(`${r.actor.x + dx},${r.actor.y + dy}`);
            if (tile?.terrain === 'water') return true;
          }
        }
        return false;
      })();
      need(nearWater, 'Briny Beverage requires drinking from an adjacent or occupied water tile');
      r.note({ detail: 'Gains 20-foot imprecise wavesense in water for 1 minute' });
      return spendOnce(r, settleCombatConditionGrants(r.state, r.actor.id, [{ name: 'Briny Beverage', durationRounds: 10, expiresAt: 'start', expiresOnId: r.actor.id, sourceId: r.actor.id, applicationId: r.spec.id }], { sourceId: r.actor.id, applicationId: r.spec.id }), 86400);
    },
  },
  // Swamp Stealth (L5 Elf, uncommon ORC) & Forest Stealth (L5 Elf, common OGL): 1 action Take Cover + Hide.
  'feats:qz2gKNsHDMITpGPH': {
    run(r) {
      owned(r, 'Ancestry');
      need((r.actor.skillRanks?.stealth ?? 0) >= 4, 'Swamp Stealth requires expert proficiency in Stealth');
      const withCover = settleCombatConditionGrants(r.state, r.actor.id, [{ name: 'Taking Cover', sourceId: r.actor.id, applicationId: r.spec.id }], { sourceId: r.actor.id, applicationId: r.spec.id });
      const actor = withCover.find((c) => c.id === r.actor.id)!;
      const shelter = encounterHideShelter(withCover, actor, r.g, 'hide');
      const natural = r.roll(20);
      const res = resolveCombatHide(withCover, actor, shelter, natural, undefined, combatEffectClock(withCover, r.g));
      r.note({ detail: `Takes Cover and Hides (${res.hiddenFrom} observer${res.hiddenFrom === 1 ? '' : 's'} fooled)` });
      const next = patch(withCover, r.actor.id, (c) => ({ ...c, conditions: res.conditions }));
      return applyAlarmingDisappearance(next, actor, res.checks.filter((c) => c.degree === 'success' || c.degree === 'criticalSuccess').map((c) => c.observer.id), r.g.nowSeconds);
    },
  },
  'feats:zgriBCYR4TmBoDqO': {
    run(r) {
      owned(r, 'Ancestry');
      need((r.actor.skillRanks?.stealth ?? 0) >= 4, 'Forest Stealth requires expert proficiency in Stealth');
      const withCover = settleCombatConditionGrants(r.state, r.actor.id, [{ name: 'Taking Cover', sourceId: r.actor.id, applicationId: r.spec.id }], { sourceId: r.actor.id, applicationId: r.spec.id });
      const actor = withCover.find((c) => c.id === r.actor.id)!;
      const shelter = encounterHideShelter(withCover, actor, r.g, 'hide');
      const natural = r.roll(20);
      const res = resolveCombatHide(withCover, actor, shelter, natural, undefined, combatEffectClock(withCover, r.g));
      r.note({ detail: `Takes Cover and Hides (${res.hiddenFrom} observer${res.hiddenFrom === 1 ? '' : 's'} fooled)` });
      const next = patch(withCover, r.actor.id, (c) => ({ ...c, conditions: res.conditions }));
      return applyAlarmingDisappearance(next, actor, res.checks.filter((c) => c.degree === 'success' || c.degree === 'criticalSuccess').map((c) => c.observer.id), r.g.nowSeconds);
    },
  },
  // Eclectic Obsession (L5 Gnome, 1/day, prereq Gnome Obsession): temporarily trained in one chosen Lore skill for 10 minutes.
  'feats:0ihK3qYItmi8eVZs': {
    freeMode: true,
    run(r) {
      owned(r, 'Ancestry');
      need((r.actor.feats ?? []).some((f) => f.name.trim().toLowerCase() === 'gnome obsession'), 'Eclectic Obsession requires Gnome Obsession');
      need(timedActionReady(r.actor, r.spec.id, abilityClock(r), 86400), `${r.spec.name} is already used today`);
      const lore = (r.mode ?? 'General Lore').trim() || 'General Lore';
      r.note({ detail: `Temporarily trained in ${lore} for 10 minutes (or until critical failure)` });
      return spendOnce(r, settleCombatConditionGrants(r.state, r.actor.id, [{ name: 'Eclectic Obsession', note: lore, durationRounds: 100, expiresAt: 'start', expiresOnId: r.actor.id, sourceId: r.actor.id, applicationId: r.spec.id }], { sourceId: r.actor.id, applicationId: r.spec.id }), 86400);
    },
  },
  // Cadence Call (L6 Marshal, 1/min, flourish): allies in marshal's aura become Quickened (Stride only) until end of their next turn.
  'feats:a9zzu4kb7vstq0HQ': {
    run(r) {
      once(r, 60);
      need(!r.actor.flourishUsed, 'Flourish already used this turn');
      const radius = marshalAuraRadiusFt(r.actor);
      const allies = r.state.filter((c) => c.id !== r.actor.id && c.side === r.actor.side && !c.defeated && !c.mergedFamiliar && !hasCondition(c, 'Deafened') && creatureDistanceFt(r.actor, c) <= radius && !checkCreatureLine(r.actor, c, r.g.tileMap).blocked);
      need(allies.length > 0, "No allies in your marshal's aura");
      let next = spendOnce(r, patch(r.state, r.actor.id, (c) => ({ ...c, flourishUsed: true })), 60);
      for (const ally of allies) {
        next = settleCombatConditionGrants(next, ally.id, [{ name: 'Quickened', extraActions: ['basic:stride'], extraActionSlows: true, durationRounds: 1, expiresAt: 'end', expiresOnId: ally.id, sourceId: r.actor.id, applicationId: r.spec.id }]);
      }
      r.note({ detail: `${allies.map((a) => a.name).join(', ')} quickened (Stride only) until end of next turn` });
      return next;
    },
  },
  // Dash of Herbs (L6 Wood Kineticist, 2 actions): heal 1 living creature within 30 ft; choose malady or injuries (d10s); 10-min immunity.
  'feats:azyp4nQgAPDI6nKv': {
    modes: () => [
      { key: 'injuries', label: 'Injuries (d10s)' },
      { key: 'confused', label: 'Confused' },
      { key: 'sickened', label: 'Sickened' },
      { key: 'disease', label: 'Disease' },
      { key: 'poison', label: 'Poison' },
    ],
    run(r) {
      const target = targetOf(r);
      owned(r);
      need(r.actor.kineticAuraActive, 'Your kinetic aura must be active');
      need(freeForImpulses(r.actor), 'You need a free hand for impulses');
      need(isLiving(target), 'Target must be a living creature');
      need(creatureDistanceFt(r.actor, target) <= 30 && !checkCreatureLine(r.actor, target, r.g.tileMap).blocked, 'Target must be within 30 feet with line of effect');
      need(!marked(r.actor, r.spec.id, target.id, 'immune'), `${target.name} is temporarily immune to Dash of Herbs`);
      const dice = Math.floor((Math.max(6, r.actor.level) - 6) / 2) + 2;
      const dieSize = r.mode === 'injuries' ? 10 : 8;
      let amount = 4;
      for (let i = 0; i < dice; i++) amount += r.roll(dieSize);
      let next = applyCombatHealing([...r.state], target.id, amount, { nowSeconds: r.g.nowSeconds }).state;
      let detail = `Heals ${target.name} for ${amount} HP (${dice}d${dieSize}+4)`;
      const live = next.find((c) => c.id === target.id)!;
      if (r.mode === 'confused') {
        const cond = live.conditions.find((c) => c.name === 'Confused' && c.effectSave);
        if (cond?.effectSave) {
          const save = resolveRolledEffectSave(live, cond.effectSave.save, r.roll(20), cond.effectSave.dc, cond.effectSave.traits);
          detail += `; ${cond.effectSave.save} ${save.rollTotal} vs DC ${cond.effectSave.dc} (${save.degree})`;
          if (succeeded(save.degree)) next = patch(next, target.id, (c) => settleCombatConditionList(c, c.conditions.filter((k) => k !== cond)));
        }
      } else if (r.mode === 'sickened') {
        const cond = live.conditions.find((c) => c.name === 'Sickened' && (c.spellDC || c.effectSave));
        const dc = cond?.effectSave?.dc ?? cond?.spellDC;
        if (cond && dc) {
          const save = resolveRolledEffectSave(live, 'fortitude', r.roll(20), dc, cond.effectSave?.traits ?? []);
          detail += `; Fortitude ${save.rollTotal} vs DC ${dc} (${save.degree})`;
          if (succeeded(save.degree)) next = patch(next, target.id, (c) => ({ ...c, conditions: reduceLiveCondition(c.conditions, 'Sickened', save.degree === 'criticalSuccess' ? 2 : 1) }));
        }
      } else if (r.mode === 'disease' || r.mode === 'poison') {
        const cond = live.conditions.find((c) => afflictionKind(c) === r.mode && c.spellDC);
        if (cond?.spellDC) {
          const save = resolveRolledEffectSave(live, 'fortitude', r.roll(20), cond.spellDC, [r.mode]);
          detail += `; Fortitude ${save.rollTotal} vs DC ${cond.spellDC} (${save.degree})`;
          if (succeeded(save.degree)) next = patch(next, target.id, (c) => ({ ...c, conditions: reduceAfflictionStageCondition(c.conditions, target.id, cond.name, save.degree === 'criticalSuccess' ? 2 : 1) }));
        }
      }
      r.note({ detail, targetId: target.id });
      return patch(next, r.actor.id, (c) => mark(c, r.spec.id, target.id, 'immune', immunity(r, TEN_MINUTES)));
    },
  },
  // Whirling Throw (L6 Monk / Wrestler Dedication, 1 action, attack): Athletics vs Fort DC to throw Grabbed/Restrained foe.
  'feats:w0nSRBNwexM5Dh0D': {
    modes(r) {
      const target = r.target;
      if (!target) return [];
      const maxFt = Math.max(10, 10 + 5 * (r.actor.playerAttributes?.str ?? 0));
      const cells: { key: string; label: string }[] = [];
      for (let y = 0; y < r.g.encounter.gridHeight; y++) {
        for (let x = 0; x < r.g.encounter.gridWidth; x++) {
          if (x === target.x && y === target.y) continue;
          const dist = creatureDistanceFt(target, { ...target, x, y });
          if (dist <= 0 || dist > maxFt) continue;
          const dest = { ...target, x, y };
          if (!canPlaceFootprint(dest, r.g.encounter, r.g.tileMap, r.state.filter((c) => c.id !== target.id))) continue;
          if (checkCreatureLine(target, dest, r.g.tileMap).blocked) continue;
          cells.push({ key: `${x},${y}`, label: `Throw to (${x},${y}) — ${dist} ft` });
        }
      }
      return cells;
    },
    run(r) {
      const target = targetOf(r);
      owned(r);
      const held = target.conditions.some((c) => heldBy(c,r.actor.id));
      need(held, `${target.name} must be Grabbed or Restrained by you`);
      const [tx, ty] = (r.mode ?? '').split(',').map(Number);
      need(Number.isSafeInteger(tx) && Number.isSafeInteger(ty), 'Choose where to throw the creature');
      const maxFt = Math.max(10, 10 + 5 * (r.actor.playerAttributes?.str ?? 0));
      const distFt = creatureDistanceFt(target, { ...target, x: tx, y: ty });
      need(distFt > 0 && distFt <= maxFt, `Destination must be within ${maxFt} feet`);
      const dest = { ...target, x: tx, y: ty };
      need(canPlaceFootprint(dest, r.g.encounter, r.g.tileMap, r.state.filter((c) => c.id !== target.id)), 'Landing space is blocked');
      need(!checkCreatureLine(target, dest, r.g.tileMap).blocked, 'Throw path is blocked');
      const diff = creatureSizeRank(r.actor.size) - creatureSizeRank(target.size);
      const sizeMod = diff >= 2 ? 4 : diff === 1 ? 2 : diff === -1 ? -2 : diff <= -2 ? -4 : 0;
      const map = -5 * Math.min(2, r.actor.attacksThisTurn ?? 0);
      const extraMods = [
        ...(sizeMod ? [{ source: r.spec.id, type: 'circumstance' as const, value: sizeMod }] : []),
        ...(map ? [{ source: 'map', type: 'untyped' as const, value: map }] : []),
      ];
      const natural = r.roll(20);
      const total = natural + resolveTargetedCombatSkillCheck(r.actor, 'athletics', target, 'whirling-throw', extraMods).total;
      const dc = 10 + getEffectiveSave(target, 'fortitude');
      const degree = evaluateCheckDegree(natural, total, dc);
      let next = patch(r.state, r.actor.id, (c) => ({ ...c, attacksThisTurn: (c.attacksThisTurn ?? 0) + 1 }));
      const release = (c: Combatant) => settleCombatConditionList(c, c.conditions.filter((k) => !(heldBy(k,r.actor.id))));
      if (degree === 'criticalSuccess' || degree === 'success') {
        const dice = Math.floor(distFt / 10);
        const strMod = Math.max(0, r.actor.playerAttributes?.str ?? 0);
        let dmg = strMod;
        for (let i = 0; i < dice; i++) dmg += r.roll(6);
        next = patch(next, target.id, (c) => ({ ...release(c), x: tx, y: ty }));
        if (dmg > 0) next = applyCombatDamage(next, { targetId: target.id, rawDamage: dmg, damageType: 'bludgeoning', isCrit: false }, r.g.turnOwnerId, r.roll).state;
        if (degree === 'criticalSuccess') next = settleCombatConditionGrants(next, target.id, [{ name: 'Prone' }]);
        r.note({ detail: `Athletics ${total} vs Fortitude DC ${dc}: throws ${target.name} ${distFt} ft for ${dmg} bludgeoning${degree === 'criticalSuccess' ? ' and Prone' : ''}`, degree, targetId: target.id });
      } else if (degree === 'criticalFailure') {
        next = patch(next, target.id, release);
        r.note({ detail: `Athletics ${total} vs Fortitude DC ${dc}: throw fails and releases ${target.name}`, degree, targetId: target.id });
      } else {
        r.note({ detail: `Athletics ${total} vs Fortitude DC ${dc}: ${target.name} is not thrown`, degree, targetId: target.id });
      }
      return next;
    },
  },
  // Submission Hold (L8 Wrestler, 1 action): Athletics vs Fort DC on Grabbed/Restrained foe to Grapple + Enfeebled.
  'feats:ZXaDS4OJvsQYvhBZ': { run: (r) => grappleHoldRider(r, 'Enfeebled', 'submission-hold') },
  // Drifting Pollen (L8 Wood Kineticist stance, 1 action): creatures in 10-ft kinetic aura roll Fort save vs Class DC or become Sickened + Dazzled.
  'feats:7W5oubPLcxHJdcHX': {
    run(r) {
      owned(r);
      need(r.actor.kineticAuraActive, 'Your kinetic aura must be active');
      need(freeForImpulses(r.actor), 'You need a free hand for impulses');
      const dc = r.actor.classDC ?? 0;
      need(dc > 0, 'No class DC');
      let next = designateSafe(r, enterFeatStance(r));
      const owner = next.find((c) => c.id === r.actor.id)!;
      const inAura = next.filter((c) => c.id !== owner.id && !c.defeated && !c.mergedFamiliar && creatureDistanceFt(owner, c) <= 10 && !checkCreatureLine(owner, c, r.g.tileMap).blocked && !safeFromAura(owner, c.id));
      for (const creature of inAura) {
        if (creature.conditions.some((k) => k.name === 'Sickened' && k.applicationId === r.spec.id)) continue;
        if (explicitEffectTraitImmunities(creature, r.spec.traits, 'area', owner).length > 0) continue;
        const save = resolveRolledEffectSave(creature, 'fortitude', r.roll(20), dc, r.spec.traits, [], owner.traits, { allCombatants: next });
        const sick = save.degree === 'criticalFailure' ? 2 : save.degree === 'failure' ? 1 : 0;
        r.note({ detail: `${creature.name}: Fortitude ${save.rollTotal} vs DC ${dc}${sick ? ` (Sickened ${sick}, Dazzled)` : ''}`, degree: save.degree, targetId: creature.id });
        if (sick > 0) {
          next = settleCombatConditionGrants(next, creature.id, [
            { name: 'Sickened', value: sick, spellDC: dc, sourceId: owner.id, applicationId: r.spec.id },
            { name: 'Dazzled', sourceId: owner.id, applicationId: r.spec.id },
          ]);
        }
      }
      return next;
    },
  },
  // Sanguivolent Roots (L8 Wood Kineticist overflow, 3 actions): 15-ft burst within 120 ft; basic Fort vs piercing; living non-enemies heal half highest damage; void-healing enemies take that vitality damage; ends aura.
  'feats:pHBHQaqI77pYtaCU': {
    freeMode: true,
    run(r) {
      owned(r);
      need(r.actor.kineticAuraActive, 'Your kinetic aura must be active');
      need(freeForImpulses(r.actor), 'You need a free hand for impulses');
      const dc = r.actor.classDC ?? 0;
      need(dc > 0, 'No class DC');
      const at = /^(\d+),(\d+)$/.exec(r.mode ?? '');
      need(at, 'Choose the center of the 15-foot burst');
      const [x, y] = [Number(at![1]), Number(at![2])];
      const spot = { x, y, zFt: getTileElevationFt(x, y, r.g.tileMap) };
      need(validateSpellPoint(r.actor, spot, 120, r.g.encounter, r.g.tileMap).ok, 'Burst center must be within 120 feet with line of effect');
      const origin = { ...r.actor, x, y, zFt: spot.zFt, size: 'Medium' as const, spaceSquares: 1 };
      const inBurst = (c: Combatant) => !c.defeated && !c.mergedFamiliar && creatureDistanceFt(origin, c) <= 15 && !checkCreatureLine(origin, c, r.g.tileMap).blocked;
      const dice = Math.floor((Math.max(8, r.actor.level) - 8) / 2) + 3;
      let rolled = 0;
      for (let i = 0; i < dice; i++) rolled += r.roll(6);
      let next = [...r.state];
      let highest = 0;
      for (const foe of r.state.filter((c) => c.side !== r.actor.side && isLiving(c) && inBurst(c))) {
        const live = next.find((c) => c.id === foe.id)!;
        const save = resolveRolledEffectSave(live, 'fortitude', r.roll(20), dc, r.spec.traits, [], r.actor.traits, { damaging: true, allCombatants: next });
        const raw = scaleDamage(rolled, basicSaveMultiplier(save.degree));
        const beforeHp = live.currentHp;
        if (raw > 0) next = applyCombatDamage(next, { targetId: foe.id, rawDamage: raw, damageType: 'piercing', isCrit: false }, r.g.turnOwnerId, r.roll).state;
        const dealt = Math.max(0, beforeHp - next.find((c) => c.id === foe.id)!.currentHp);
        if (dealt > highest) highest = dealt;
        r.note({ detail: `${foe.name}: Fortitude ${save.rollTotal} vs DC ${dc} (${dealt} piercing)`, degree: save.degree, targetId: foe.id });
      }
      const share = Math.floor(highest / 2);
      if (share > 0) {
        for (const c of r.state.filter((x) => inBurst(x))) {
          if (c.side === r.actor.side && isLiving(c)) {
            const healed = applyCombatHealing(next, c.id, share, { nowSeconds: r.g.nowSeconds });
            next = healed.state;
            r.note({ detail: `${c.name} regains ${healed.restored} HP (vitality)`, targetId: c.id });
          } else if (c.side !== r.actor.side && (c.voidHealing || c.traits?.some((t) => t.trim().toLowerCase() === 'undead'))) {
            next = applyCombatDamage(next, { targetId: c.id, rawDamage: share, damageType: 'vitality', isCrit: false }, r.g.turnOwnerId, r.roll).state;
            r.note({ detail: `${c.name} takes ${share} vitality damage`, targetId: c.id });
          }
        }
      }
      return next;
    },
  },
  // Sanctify Armament (L8 Cleric, 1 action): touch weapon for 1 round to grant holy/unholy + 2d6 spirit vs opposed sanctification.
  'feats:xtXWw3cUnVB25XSV': {
    modes: (r) => (r.target ? r.target.weapons.filter((w) => w.weaponCategory !== 'unarmed' && weaponReady(r.target!, w)).map((w) => ({ key: w.id, label: w.name })) : []),
    run(r) {
      const target = targetOf(r);
      owned(r);
      const sanct = r.actor.traits?.find((t) => /^(holy|unholy)$/i.test(t.trim()))?.trim().toLowerCase();
      need(sanct === 'holy' || sanct === 'unholy', 'Sanctify Armament requires the holy or unholy trait');
      need(target.id === r.actor.id || (creatureDistanceFt(r.actor, target) <= 5 && !lineBlocked(r)), 'Choose yourself or an adjacent ally');
      const weapon = target.weapons.find((w) => w.id === r.mode && w.weaponCategory !== 'unarmed' && weaponReady(target, w));
      need(weapon, 'Choose a held weapon');
      // Any previous use of Sanctify Armament by this cleric expires.
      const cleared = r.state.map((c) => {
        const had = c.conditions.some((k) => k.name === 'Sanctify Armament' && k.sourceId === r.actor.id);
        return had ? settleCombatConditionList(c, c.conditions.filter((k) => !(k.name === 'Sanctify Armament' && k.sourceId === r.actor.id))) : c;
      });
      r.note({ detail: `${target.name}'s ${weapon!.name} gains ${sanct} and +2d6 spirit damage vs ${sanct === 'holy' ? 'unholy' : 'holy'} creatures for 1 round`, targetId: target.id });
      return settleCombatConditionGrants(cleared, target.id, [
        { name: 'Sanctify Armament', weaponId: weapon!.id, damageType: 'spirit', sourceId: r.actor.id, applicationId: sanct, durationRounds: 1, expiresAt: 'start', expiresOnId: r.actor.id },
      ]);
    },
  },
  // Spinebreaker (L10 Wrestler, 1 action): Athletics vs Fort DC on Grabbed/Restrained foe to Grapple + Clumsy.
  'feats:gxzTEt37M0z1WY1M': { run: (r) => grappleHoldRider(r, 'Clumsy', 'spinebreaker') },
  // Warden's Boon (L8 Ranger, 1 action): grant Hunt Prey + Hunter's Edge to an ally until end of their next turn.
  'feats:oHra9QanDFpAZ4hh': {
    run(r) {
      const target = targetOf(r);
      owned(r);
      const prey = r.actor.huntedPreyId ? r.state.find((c) => c.id === r.actor.huntedPreyId && !c.defeated) : undefined;
      need(prey, 'You must have an active hunted prey');
      need(target.id !== r.actor.id && !lineBlocked(r), 'Choose an ally in line of effect');
      r.note({ detail: `${target.name} gains Hunt Prey (${prey!.name})${r.actor.rangerEdge ? ` and ${r.actor.rangerEdge} edge` : ''} until end of next turn`, targetId: target.id });
      return patch(
        patch(r.state, target.id, (c) => ({ ...c, huntedPreyId: prey!.id, ...(r.actor.rangerEdge ? { rangerEdge: r.actor.rangerEdge } : {}) })),
        r.actor.id,
        (c) => mark(c, r.spec.id, target.id, 'boon', turns(target.id, 'end', 1)),
      );
    },
  },
  'feats:17jjQPpnBkHRkzPE': {
    run(r) {
      owned(r);
      const action = { id: r.spec.id, traits: [...r.spec.traits] }, held = attackMisfortune(r.actor);
      need(held, 'No misfortune hangs over your next roll');
      need(spendAttackMisfortune(r.actor) !== r.actor, `${held!.name} spoils more than one roll`);
      need(combatReactionEligible(r.actor, action), 'You need your reaction');
      r.note({ detail: `${held!.name} no longer affects your next roll` });
      return patch(r.state, r.actor.id, (c) => spendAttackMisfortune(spendCombatReaction(c, action)));
    },
  },
  // Cursed Effigy (L8 Thaumaturge, 1 action): after a physical Strike hits your Exploit Vulnerability target, it takes -2 status to saves.
  'feats:kPjBGlHMvBqFXNq2': {
    run(r) {
      const target = targetOf(r);
      owned(r);
      need(r.actor.exploitedVulnerability?.targetId === target.id, `${target.name} must be the target of your Exploit Vulnerability`);
      const weapon = followUp(r, target);
      need(weapon && ['bludgeoning', 'piercing', 'slashing'].includes(weapon.damageType.trim().toLowerCase()), 'The Strike must have dealt physical damage');
      r.note({ detail: `${target.name} takes a -2 status penalty to saving throws while Exploited`, targetId: target.id });
      return timed(r, r.state, target.id, [{ kind: 'modifier', selectors: ['fortitude', 'reflex', 'will'], type: 'status', value: -2 }], 10);
    },
  },
  // Share Weakness (L10 Thaumaturge, 1 action): share mortal weakness with an adjacent ally; reusing replaces previous recipient.
  'feats:a2VAaXMzlQqALJeH': {
    run(r) {
      const target = targetOf(r);
      owned(r);
      const exploit = r.actor.exploitedVulnerability;
      need(exploit?.mode === 'mortal', 'Share Weakness requires an active mortal weakness from Exploit Vulnerability');
      need(target.id !== r.actor.id && creatureDistanceFt(r.actor, target) <= 5 && !lineBlocked(r), 'Choose an adjacent ally');
      const prev = exclusiveScopedEffect(r.actor.sourceScopedEffects ?? [], r.actor.id, r.spec.id);
      let next = prev && prev.targetId !== target.id ? patch(r.state, prev.targetId, (c) => ({ ...c, exploitedVulnerability: undefined })) : [...r.state];
      next = patch(next, target.id, (c) => ({ ...c, exploitedVulnerability: { ...exploit! } }));
      next = patch(next, r.actor.id, (c) => ({ ...c, sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, r.spec.id, { targetId: target.id, option: 'shared', duration: { kind: 'encounter', encounterId: r.g.encounter.id } }) }));
      r.note({ detail: `${target.name} shares your mortal weakness (${exploit!.type} ${exploit!.amount})`, targetId: target.id });
      return next;
    },
  },
});

/** Shared Wrestler grapple-rider helper for Submission Hold (Enfeebled) and Spinebreaker (Clumsy). */
function grappleHoldRider(r: Run, condition: 'Enfeebled' | 'Clumsy', kind: string): Combatant[] {
  const target = targetOf(r);
  owned(r);
  const held = (k: Pick<ConditionInstance,'name'|'sourceId'|'escapeBound'>) => heldBy(k,r.actor.id);
  need(target.side !== r.actor.side && target.conditions.some(held), `${target.name} must be Grabbed or Restrained by you`);
  const map = -5 * Math.min(2, r.actor.attacksThisTurn ?? 0);
  const extraMods = map ? [{ source: 'map', type: 'untyped' as const, value: map }] : [];
  const natural = r.roll(20);
  const total = natural + resolveTargetedCombatSkillCheck(r.actor, 'athletics', target, kind, extraMods).total;
  const dc = 10 + getEffectiveSave(target, 'fortitude');
  const degree = evaluateCheckDegree(natural, total, dc);
  let next = patch(r.state, r.actor.id, (c) => ({ ...c, attacksThisTurn: (c.attacksThisTurn ?? 0) + 1 }));
  const stripHold = (c: Combatant) => settleCombatConditionList(c, c.conditions.filter((k) => !held(k)));
  if (degree === 'criticalSuccess') {
    next = patch(next, target.id, stripHold);
    next = settleCombatConditionGrants(next, target.id, [
      { name: 'Restrained', sourceId: r.actor.id, durationRounds: 1, expiresAt: 'end', expiresOnId: r.actor.id },
      { name: condition, value: 2, sourceId: r.actor.id, applicationId: r.spec.id, durationRounds: 1, expiresAt: 'end', expiresOnId: target.id },
      { name: condition, value: 1, sourceId: r.actor.id, applicationId: r.spec.id + ':min', durationRounds: 10, expiresAt: 'end', expiresOnId: target.id },
    ]);
    r.note({ detail: `Athletics ${total} vs Fortitude DC ${dc}: ${target.name} is Restrained and ${condition} 2 (${condition} 1 for 1 minute)`, degree, targetId: target.id });
  } else if (degree === 'success') {
    next = patch(next, target.id, stripHold);
    next = settleCombatConditionGrants(next, target.id, [
      { name: 'Grabbed', sourceId: r.actor.id, durationRounds: 1, expiresAt: 'end', expiresOnId: r.actor.id },
      { name: condition, value: 1, sourceId: r.actor.id, applicationId: r.spec.id, durationRounds: 1, expiresAt: 'end', expiresOnId: target.id },
    ]);
    r.note({ detail: `Athletics ${total} vs Fortitude DC ${dc}: ${target.name} is Grabbed and ${condition} 1`, degree, targetId: target.id });
  } else {
    next = patch(next, target.id, stripHold);
    r.note({ detail: `Athletics ${total} vs Fortitude DC ${dc}: hold on ${target.name} ends`, degree, targetId: target.id });
  }
  return next;
}

/** Ownership of a feat known only by its published id. */
const owned = (r: Run, ...categories: string[]) => need(ownsPublishedFeat(r.actor, r.spec.id, ['Class', 'Archetype', ...categories]), `${r.spec.name} is not acquired`);
const abilityClock = (r: Run) => ({ encounterId: r.g.encounter.id, round: r.g.round ?? 1, ...(r.g.nowSeconds === undefined ? {} : { nowSeconds: r.g.nowSeconds }) });
/** Ownership and "Frequency once per ..."; spendOnce() records the use. */
const once = (r: Run, seconds: number) => {
  owned(r);
  need(timedActionReady(r.actor, r.spec.id, abilityClock(r), seconds), `${r.spec.name} is not ready again yet`);
};
const spendOnce = (r: Run, state: readonly Combatant[], seconds: number) => patch(state, r.actor.id, (c) => spendTimedAction(c, r.spec.id, abilityClock(r), seconds));
/** A benefit or penalty for some rounds, through the shared timed-effect owner. */
function timed(r: Run, state: readonly Combatant[], recipientId: string, grants: readonly TimedGrant[], rounds: number): Combatant[] {
  const id = l4ActionFeatId(r.spec);
  // Using the action again replaces what it left on this creature.
  const cleared = patch(state, recipientId, (c) => {
    const old = c.compiledEffects?.groups.filter((g) => g.sourceId === id && g.ownerId === r.actor.id) ?? [];
    if (!old.length) return c;
    const left = old.reduce((effects, g) => removeCompiledEffect(effects, g.id, g.ownerId).state, c.compiledEffects!);
    return { ...c, compiledEffects: left.groups.length ? left : undefined };
  });
  return applyLiveCompiledEffect(cleared, { source: { id, kind: 'feat', name: r.spec.name, origin: 'feat' }, duration: { kind: 'origin-start-or-elapsed', seconds: rounds * 6, rounds }, members: grants.flatMap((g, i) => membersOf(id, g, i)) },
    { id: JSON.stringify([id, r.actor.id, recipientId, r.g.round ?? 1, r.actor.actionsRemaining]), originId: r.actor.id, recipientId, encounterId: r.g.encounter.id, turnOwnerId: r.g.turnOwnerId ?? r.actor.id, nowSeconds: r.g.nowSeconds, ...(grants.some((g) => g.kind === 'modifier' && g.value < 0) ? { independentPenalty: true } : {}) });
}
const RECITATION = 'feats:c2UuV5n5leFx9vlU';
const RECITED_SKILLS: readonly SkillKey[] = ['acrobatics', 'arcana', 'athletics', 'crafting', 'deception', 'diplomacy', 'intimidation', 'medicine', 'nature', 'occultism', 'performance', 'religion', 'society', 'stealth', 'survival', 'thievery'];
/** The bonus ends as your next turn begins; the mark lets you Sustain it during that turn. */
function recite(r: Run, skill: SkillKey, from: number): Combatant[] {
  const value = Math.max(1, Math.floor((r.actor.skillRanks?.performance ?? 0) / 2));
  r.note({ detail: `+${value} status bonus to ${skill[0].toUpperCase()}${skill.slice(1)} until the start of your next turn` });
  const marked = patch(r.state, r.actor.id, (c) => ({ ...c, sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, RECITATION, { targetId: c.id, option: `${skill},${from}`, duration: turns(c.id, 'end', 2) }) }));
  return timed(r, marked, r.actor.id, [{ kind: 'modifier', selectors: [skill], type: 'status', value }], 1);
}
/** Actions that read the Strike before them; their receipt keeps it. */
const FOLLOW_UPS: ReadonlySet<string> = new Set(['feats:JoFHG7NjJ6iUNnAY', 'feats:pKoW1X95LjmWn5Jq', 'feats:9gEVyUjYrDLUWieq', 'feats:kPjBGlHMvBqFXNq2', 'feats:0SjxN3nCZ2tseH5j']);
/** The weapon of your last action, when that was a Strike that hit this creature. */
function followUp(r: Run, target: Combatant) {
  need(r.lastStrike?.hit && r.lastStrike.targetId === target.id, 'Your last action must be a Strike that hit this creature');
  const weapon = r.actor.weapons.find((w) => w.id === r.lastStrike!.weaponId);
  need(weapon, 'The weapon of that Strike is gone');
  return weapon;
}
/** Conditions Commitment to Equality can ease at this Diplomacy rank. */
function rallied(actor: Combatant, target: Combatant): ConditionInstance[] {
  const rank = actor.skillRanks?.diplomacy ?? 0;
  const names = ['Frightened', 'Stupefied', ...(rank >= 6 ? ['Clumsy', 'Enfeebled'] : []), ...(rank >= 8 ? ['Stunned'] : [])];
  return target.conditions.filter((k) => names.includes(k.name) && (k.value ?? 0) > 0 && !k.affliction && !k.afflictionGrant && !(k.name === 'Stunned' && k.durationRounds !== undefined));
}
const seared = (r: { state: readonly Combatant[]; actor: Combatant }) => r.state.filter((c) => !c.defeated && !c.mergedFamiliar && isLiving(c) && c.side === r.actor.side && (c.id === r.actor.id || isNear(r.actor, c,5)));

function rootToLife(r: Run, blessing: boolean): Combatant[] {
  const target = targetOf(r);
  need(acquiredClassFeat(r.actor, 'thaumaturge', 'root to life', 1), 'Root to Life is not acquired');
  need(target.id !== r.actor.id && isNear(r.actor, target,5), 'Choose an adjacent creature');
  const stable = settleOrdinaryStabilization(target);
  need(stable, 'The target must be dying');
  let conditions = stable!.conditions;
  if (blessing)
    for (const bleeding of conditions.filter((c) => c.name === 'Persistent Damage')) {
      const check = resolveFlatCheck(10, r.roll);
      r.note({ detail: `Flat check ${check.natural} vs DC 10 to end ${bleeding.damageType ?? ''} persistent damage`.replace('  ', ' '), degree: check.success ? 'success' : 'failure', targetId: target.id });
      if (check.success) conditions = conditions.filter((c) => c !== bleeding);
    }
  r.note({ detail: `${target.name} is stable at 0 Hit Points`, targetId: target.id });
  return patch(r.state, target.id, () => settleCombatConditionList(stable!, conditions));
}
/** Safe Elements: with a stance that changes the aura, its owner names up to its Constitution modifier of creatures the aura does not harm. */
function designateSafe(r: Run, state: Combatant[]): Combatant[] {
  const most = safeElementsLimit(r.actor);
  if (!most) return state;
  const allies = r.state.filter((c) => c.id !== r.actor.id && c.side === r.actor.side && !c.defeated && !c.mergedFamiliar)
    .sort((a, b) => creatureDistanceFt(r.actor, a) - creatureDistanceFt(r.actor, b)).slice(0, most);
  if (!allies.length) return designateSafeElements(state, r.actor.id, []);
  const picked = r.ask('safe', [
    { key: 'allies', label: 'Your aura does not harm ' + allies.map((a) => a.name).join(', '), value: 'allies' },
    { key: 'none', label: 'Nobody is exempt', value: 'none' },
  ]);
  return designateSafeElements(state, r.actor.id, picked === 'allies' ? allies.map((a) => a.id) : []);
}
const chronoskimmer = (r: Run, level: number) => need(ownsPublishedFeat(r.actor, CHRONOSKIMMER, ['Archetype']) && ownsPublishedFeat(r.actor, l4ActionFeatId(r.spec), ['Archetype']) && r.actor.level >= level, `${r.spec.name} is not acquired`);
/** Guide the Timeline: once per day, one creature rolls its next attack or skill check within a round twice. */
function guideTimeline(r: Run, kind: 'fortune' | 'misfortune'): Combatant[] {
  const id = l4ActionFeatId(r.spec), target = targetOf(r);
  chronoskimmer(r, 6);
  need(timedActionReady(r.actor, id, abilityClock(r), 86400), 'Guide the Timeline is already used today');
  need(!checkCreatureLine(r.actor, target, r.g.tileMap).blocked, `No line of effect to ${target.name}`);
  const spent = patch(r.state, r.actor.id, (c) => spendTimedAction(c, id, abilityClock(r), 86400));
  if (kind === 'misfortune') {
    requireSight(r, target, Infinity);
    const natural = r.roll(20), save = resolveRolledEffectSave(target, 'will', natural, classOrSpellDC(r.actor), r.spec.traits, [], r.actor.traits, { allCombatants: r.state });
    r.note({ detail: `${target.name}: Will ${save.rollTotal} vs DC ${save.dc}`, degree: save.degree, targetId: target.id });
    if (succeeded(save.degree)) return spent;
  }
  r.note({ detail: `${target.name} rolls its next attack or skill check twice for the ${kind === 'fortune' ? 'better' : 'worse'} result`, targetId: target.id });
  return settleCombatConditionGrants(spent, target.id, [{ name: 'Guided Timeline', note: kind, durationRounds: 1, expiresOnId: r.actor.id, expiresAt: 'start', sourceId: r.actor.id, applicationId: id }]);
}
function marshalStance(r: Run, stance: MarshalStanceKey): Combatant[] {
  const lore = r.actor.lores?.find((l) => /^warfare(?: lore)?$/i.test(l.name.trim()) && (l.profRank ?? 0) >= 2);
  const res = resolveMarshalStance(r.actor, stance, r.g.turnOwnerId === r.actor.id, r.roll, stance === 'strategist' ? lore?.modifier : undefined);
  if (!res.ok) throw new Unavailable(res.reason);
  r.note({ detail: res.detail, degree: res.degree });
  return patch(r.state, r.actor.id, () => res.actor);
}

// ---------------------------------------------------------------- resolver ports

interface Inputs {
  readonly targetId?: string;
  readonly mode?: string;
  readonly afterUnleash: boolean;
  readonly started?: boolean;
  readonly lastStrike?: Run['lastStrike'];
  readonly afterSlotRank?: number;
  readonly answers: readonly string[];
}
function execute(state: readonly Combatant[], actorId: string, actionId: string, inputs: Inputs, g: StrikeGeometry | undefined, roll: (sides: number) => number): { state: Combatant[]; rows: ResultRow[] } {
  const spec = SPEC_BY_ID.get(actionId), behaviour = behaviourOf(actionId);
  const actor = state.find((c) => c.id === actorId);
  if (!spec || !behaviour || !actor || !g) throw new Unavailable('Action unavailable');
  need(!actor.defeated && !cannotAct(actor), 'You cannot act');
  const target = inputs.targetId === undefined ? undefined : state.find((c) => c.id === inputs.targetId);
  if (spec.target === 'creature') need(target && !target.defeated, 'Choose a target');
  if (spec.ally) need(target!.side === actor.side && (target!.id !== actor.id || spec.self), 'Choose an ally');
  const started = inputs.started === true;
  const base = { state, actor, spec, target, g, afterUnleash: inputs.afterUnleash, afterSlotRank: inputs.afterSlotRank, started, lastStrike: inputs.lastStrike ?? (started ? actor.strikeBeforeThisAction : actor.lastActionStrike) };
  if (behaviour.modes) {
    const options = behaviour.modes(base);
    need(options.length, behaviour.nothing ?? 'Nothing to choose for ' + spec.name);
    need(options.some((o) => o.key === inputs.mode), 'Choose an option for ' + spec.name);
  }
  const rows: ResultRow[] = [], answers = [...inputs.answers];
  if (spec.traits.includes('overflow')) need(!roundUseIssue(actor, OVERFLOW_USE, { encounterId: g.encounter.id, round: g.round ?? 1 }), 'You already used an overflow impulse this round');
  const run: Run = {
    ...base,
    roll,
    mode: inputs.mode,
    note: (row) => void rows.push(row),
    ask(key, options) {
      const value = answers.shift();
      if (value === undefined) throw new ChoiceNeeded(key, options);
      if (!options.some((o) => o.value === value)) throw Error('Invalid class feat choice');
      return value;
    },
  };
  const ran = behaviour.run(run);
  // The gate's junction and the end of the aura belong to every impulse alike.
  const next = spec.traits.includes('impulse') && !impulseActions()[actionId] ? finishImpulse(run, { state: ran }) : ran;
  if (answers.length) throw Error('Unused class feat choice');
  // An action that rolls nothing still tells the table it was used.
  if (!rows.length) rows.push({ detail: base.target && base.target.id !== base.actor.id ? `Used on ${base.target.name}.` : 'In effect.' });
  return { state: next, rows };
}

/** Choices to make before the action starts, such as a damage type or which skill to roll. */
export function l4ActionModes(state: readonly Combatant[], actorId: string, actionId: string, targetId: string | undefined, g: StrikeGeometry | undefined): readonly { key: string; label: string }[] {
  const spec = SPEC_BY_ID.get(actionId), actor = state.find((c) => c.id === actorId);
  return spec && actor && g ? behaviourOf(actionId)?.modes?.({ state, actor, spec, target: state.find((c) => c.id === targetId), g, afterUnleash: false, started: false }) ?? [] : [];
}
/** True when the player picks a map square for the action. */
export const l4ActionNeedsSquare = (actionId: string) => behaviourOf(actionId)?.freeMode === true;
export const slotRankLastAction = (actor: Combatant) => (actor.mostRecentAction?.fromSlot ? actor.mostRecentAction.spellRank : undefined);
/** Why the action cannot be used now, or undefined. Costs are checked by the resolver. */
export function l4ActionIssue(state: readonly Combatant[], actorId: string, actionId: string, targetId: string | undefined, mode: string | undefined, g: StrikeGeometry | undefined): string | undefined {
  const actor = state.find((c) => c.id === actorId), spec = SPEC_BY_ID.get(actionId);
  if (!actor || !spec) return 'Action unavailable';
  if (combatActionRestrictions(actor, { id: spec.id, traits: [...spec.traits] }).length) return `You can't use ${spec.name} now`;
  return probe(state, actorId, actionId, { targetId, mode, afterUnleash: justUnleashed(actor), afterSlotRank: slotRankLastAction(actor), answers: [] }, g);
}
/** An action used before the fight began: the same rules, with no turn to take it in and nothing to pay. */
export function l4StandingAction(state: readonly Combatant[], actorId: string, actionId: string, targetId: string | undefined, mode: string | undefined, g: StrikeGeometry): Combatant[] | string {
  const issue = l4ActionIssue(state, actorId, actionId, targetId, mode, g);
  return issue ?? execute(state, actorId, actionId, { targetId, mode, afterUnleash: false, answers: [] }, g, () => { throw Error('A standing effect rolls nothing'); }).state;
}
/** Creatures the action could target now, before any mode is chosen. */
export function l4ActionTargets(state: readonly Combatant[], actorId: string, actionId: string, g: StrikeGeometry | undefined): Combatant[] {
  return state.filter((c) => {
    const modes = l4ActionModes(state, actorId, actionId, c.id, g);
    return !l4ActionIssue(state, actorId, actionId, c.id, modes[0]?.key, g);
  });
}
function probe(state: readonly Combatant[], actorId: string, actionId: string, inputs: Inputs, g: StrikeGeometry | undefined): string | undefined {
  try {
    execute(state, actorId, actionId, inputs, g, () => 1);
    return undefined;
  } catch (e) {
    if (e instanceof ChoiceNeeded) return undefined;
    if (e instanceof Unavailable) return e.message;
    throw e;
  }
}

/** Allies a guardian in Covering Stance can choose at the end of the turn. */
export const coverableAllies = (state: readonly Combatant[], guardianId: string): Combatant[] => state.filter((c) => c.side === 'pc' && !!chooseCoveringStanceAlly(state, guardianId, c.id));
export const coverAllyRequest = (id: string, guardianId: string, allyId: string) => l4ClassFeatRequest(id, guardianId, COVER, [allyId]);

const strings = (v: unknown): string[] => (Array.isArray(v) && v.every((x) => typeof x === 'string') ? (v as string[]) : []);
const numbers = (v: unknown): number[] => (Array.isArray(v) ? (v as number[]) : []);
const text = (v: unknown) => (typeof v === 'string' ? v : undefined);
function replayRoll(tape: number[]) {
  return (sides: number) => {
    const v = tape.shift();
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > sides) throw Error('Invalid replayed class feat die');
    return v;
  };
}

export function applyL4ClassFeatChange(state: readonly Combatant[], change: StateChange, g: StrikeGeometry | undefined): Combatant[] {
  const { actionId, targetId, dice, mode, answers, afterSlotRank, lastStrike } = change.data;
  if (change.type !== L4_CLASS_FEAT_EFFECT || typeof actionId !== 'string' || !SPEC_BY_ID.has(actionId)) throw Error('Invalid class feat action receipt');
  const tape = [...numbers(dice)];
  const result = execute(state, change.entityId, actionId, { targetId: text(targetId), mode: text(mode), afterUnleash: true, started: true, ...(lastStrike ? { lastStrike: lastStrike as unknown as Run['lastStrike'] } : {}), afterSlotRank: typeof afterSlotRank === 'number' ? afterSlotRank : undefined, answers: strings(answers) }, g, replayRoll(tape));
  if (tape.length) throw Error('Unused class feat dice');
  return result.state;
}

interface Suspended {
  [key: string]: Json;
  dice: number[];
  answers: string[];
  inner: Json;
}
export function createL4ClassFeatHandler(g: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  /** "Your previous action" can only be read before this action is paid, so the
   * preflight checks it and the running effect relies on that. */
  const inputsOf = (state: readonly Combatant[], i: EffectInvocation, answers: readonly string[], started = true): Inputs => {
    const { facts, targetIds, actorId } = i.action.context, actor = state.find((c) => c.id === actorId), cast = started ? actor?.castBeforeThisAction : actor?.mostRecentAction;
    const lastStrike = started ? actor?.strikeBeforeThisAction : actor?.lastActionStrike;
    return { targetId: targetIds[0], started, ...(lastStrike ? { lastStrike } : {}), mode: text(facts['l4.mode']), afterUnleash: started || facts['l4.afterUnleash'] === true, ...(cast?.fromSlot ? { afterSlotRank: cast.spellRank } : {}), answers };
  };
  const decision = (i: EffectInvocation, choice: ChoiceNeeded, dice: readonly number[], answers: readonly string[]): ActionDecision<string> => {
    const instance = i.action.context.instance!;
    const event: RuleEvent = { id: `${i.occurrenceId}:choice:${answers.length}`, type: 'action.choice', transactionId: instance.rootId, actorId: instance.actorId, actionId: instance.actionId, targetIds: i.action.context.targetIds, instance, data: { key: choice.key, dice: [...dice] } };
    return { event, actorId: instance.actorId, purpose: 'class-feat:' + choice.key, options: choice.options };
  };
  const advance = (state: readonly Combatant[], i: EffectInvocation, dice: number[], answers: string[], random: Parameters<typeof dieRollerFromRandom>[0]) => {
    const ctx = i.action.context, spec = SPEC_BY_ID.get(ctx.actionId)!, inputs = inputsOf(state, i, answers);
    const taped = [...dice], live = dieRollerFromRandom(random), rolled = [...dice];
    const roll = (sides: number) => {
      const old = taped.shift();
      if (old !== undefined) return old;
      const v = live(sides);
      rolled.push(v);
      return v;
    };
    try {
      const { rows, state: after } = execute(state, ctx.actorId, spec.id, inputs, g, roll);
      const had = state.find((c) => c.id === ctx.actorId)?.temporaryTerrain ?? [], laid = after.find((c) => c.id === ctx.actorId)?.temporaryTerrain?.find((t) => !had.some((old) => old.id === t.id));
      const instance = ctx.instance!;
      return {
        status: 'continue' as const,
        changes: [
          {
            id: i.occurrenceId,
            type: L4_CLASS_FEAT_EFFECT,
            source: i.action.definition.source,
            entityId: ctx.actorId,
            data: { actionId: spec.id, ...(inputs.targetId ? { targetId: inputs.targetId } : {}), ...(inputs.mode ? { mode: inputs.mode } : {}), ...(answers.length ? { answers } : {}), ...(inputs.afterSlotRank === undefined ? {} : { afterSlotRank: inputs.afterSlotRank }), ...(inputs.lastStrike && FOLLOW_UPS.has(spec.id) ? { lastStrike: { ...inputs.lastStrike } } : {}), ...(laid ? { laidGround: JSON.parse(JSON.stringify(laid)) as Json } : {}), dice: rolled },
          },
        ],
        events: rows.map((row, n): RuleEvent => ({
          id: `${i.occurrenceId}:result:${n}`,
          type: 'check.after',
          transactionId: instance.rootId,
          actorId: ctx.actorId,
          actionId: spec.id,
          targetIds: row.targetId ? [row.targetId] : [],
          data: { kind: 'class-feat', label: spec.name, detail: row.detail, ...(row.degree ? { degree: row.degree } : {}), ...(row.secret ? { secret: true } : {}) },
        })),
        trace: [],
      };
    } catch (e) {
      if (!(e instanceof ChoiceNeeded)) throw e;
      const d = decision(i, e, rolled, answers), offer = openActionDecision(d);
      const continuation: Suspended = { dice: rolled, answers, inner: offer.continuation };
      return { ...offer, continuation, events: [d.event] };
    }
  };
  const validate = (state: readonly Combatant[], i: EffectInvocation): RuleIssue[] => {
    const ctx = i.action.context, spec = SPEC_BY_ID.get(ctx.actionId), source = i.action.definition.source;
    const fail = (message: string): RuleIssue[] => [{ code: 'l4-action-unavailable', ruleId: ctx.actionId, message, source }];
    if (!spec) return fail('Unknown class feat action');
    if (spec.target === 'creature' && ctx.targetIds.length !== 1) return fail('Requires one target');
    const actor = state.find((c) => c.id === ctx.actorId);
    if (actor && airImpulsePledged(actor)) {
      const pledge = combatActionRestrictions(actor, { id: spec.id, traits: [...spec.traits] }).find((r) => r.condition === 'air-junction');
      if (pledge) return fail(pledge.reason);
    }
    const issue = probe(state, ctx.actorId, spec.id, inputsOf(state, i, [], false), g);
    return issue ? fail(issue) : [];
  };
  return {
    type: L4_CLASS_FEAT_EFFECT,
    validate,
    begin(state, i, random) {
      return advance(state, i, [], [], random);
    },
    resume(state, i, saved, response, random) {
      const { dice, answers, inner } = saved as unknown as Suspended;
      const taped = numbers(dice), given = strings(answers);
      // Rebuild the offered options from the recorded dice, then read the answer.
      try {
        execute(state, i.action.context.actorId, i.action.context.actionId, inputsOf(state, i, given), g, replayRoll([...taped]));
      } catch (e) {
        if (!(e instanceof ChoiceNeeded)) throw e;
        const value = resolveActionDecision(decision(i, e, taped, given), inner, response);
        return advance(state, i, taped, [...given, value], random);
      }
      throw Error('No class feat choice is open');
    },
  };
}
