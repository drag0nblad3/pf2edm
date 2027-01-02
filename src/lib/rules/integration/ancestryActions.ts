import {ownedFixedAncestrySource as fixedSongSource} from '../../ancestryAcquisition';
import {markToppled} from './conditionResponses';
import {spendCheckMisfortune} from '../combat/attackMisfortune';
import {applyCombatConditionGrants,settleCombatConditionGrants} from './combatConditionGrants';
import {planPreparedAid,settlePreparedAid} from './preparedAid';
import {consumeCriticalCooperation} from '../imports/archetypeGrants';
import {ALL_SKILLS} from '../../pf2eRules';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {MONSTER_SCAMPER,monsterScamperSource,ownsMonsterScamper} from './publishedScamper';
import {staticRegenerationAuthorityKey,nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {runSequentialActivity} from './sequentialActivity';
import {createActivity} from '../resolution/activities.mjs';
import { ownsPublishedFeat } from '../imports/ownedRuleAdmission';
import type { Combatant, CombatEncounterData, ConditionInstance, GridTile, WeaponAttack } from '../../../types/pf2e';
import { resolveRolledEffectSave, resolveCombatSkillCheck, resolveWillDefenseDC } from '../combat/statistics';
import type { ActionDefinition, ActionRequest, EventResolution, RuleEvent, Json, RandomSource, ReactionDecision, RuleIssue, RuleSource, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation, RegisteredEffectResolution } from '../core/effectRegistry';
import type { MutationPort } from '../core/transactions';
import { hasCondition, removeCondition, reduceLiveCondition, unseenStateFor } from '../combat/conditionState';
import { creatureDistanceFt, getTileElevationFt,isNear} from '../combat/gridGeometry';
import { computeReachableCells, type ReachableCell } from '../combat/reachability';
import { checkCreatureLine } from '../combat/visibility';
import { combatActionRestrictions } from './combatConditionProjection';
import { activityChildInvocation, movementChildFacts } from './activityChild';
import { planGroundMovement, type GroundGeometry, type GroundPlan } from './groundMovement';
import type { StrikeGeometry } from './atomicStrike';
import {GOBLIN_SONG_IMMUNITY,WARPED_REFLECTION_IMMUNITY,SUDDEN_TERROR_IMMUNITY,DANCE_OF_THE_MOUSEDEER_IMMUNITY,ownsSourceImmunity,sourceImmunityBlocks,sourceImmunityChange,combatImmunityClock} from './combatSourceImmunity';
import { settleSquawk } from './squawk';
import { consumeSkillGuidance } from '../../playerRules';
import { defenseEffect, createSkillDefenseHandler as createBoundSkillDefenseHandler, type SkillDefensePolicy, type DefenseBinding } from './skillDefenseEffects';
import {DISTURBING_KNOWLEDGE,disturbingKnowledgeBinding,BON_MOT,bonMotBinding,FASCINATING_PERFORMANCE,fascinatingPerformanceBinding,DIRTY_TRICK,dirtyTrickBinding,ownsDirtyTrick,NO_CAUSE_FOR_ALARM,noCauseForAlarmBinding} from './socialSkillActions';
import {CREATE_DIVERSION,createDiversionBinding,DISTRACTING_PERFORMANCE,distractingPerformanceBinding,siloCropBinding} from './createDiversion';
import { ownsAncestryFeat } from '../../ancestryFeatEffects';
import { ownedFixedAncestrySource } from '../../ancestryAcquisition';
import { matchesAncestryFeat } from '../../ancestryFeatSlots';
import { conditionTransition } from './conditionTransitionDefinitions';
import {GRASPING_REACH_MODE,equipmentModeAction} from './equipmentModeDefinitions';
import {abilitySpendEffect} from './abilityResources';
import {spendAncestryDailyUse,hasSpentAncestryDailyUse,isAncestryDailyUse} from '../../ancestryReactions';
import {actionEffectTargeting,explicitEffectTraitImmunities,explicitConditionImmunity} from './creatureImmunity';
import {basicSaveMultiplier,scaleDamage} from '../resolution/damage';
import {checkedDie,dieRollerFromRandom,evaluateCheckDegree} from '../resolution/checks';
import {applyCombatDamage,type RegenerationDamageAuthority} from './combatDamage';
import {bestKnowledgeSkillForActor} from './ordinaryTacticalActions';

export const GOBLIN_SONG = 'feat:goblin-song';
export const CATFOLK_DANCE = 'feat:catfolk-dance';
export const GRASPING_REACH = 'feat:grasping-reach';
export const SCAMPER = 'feat:scamper';
export const HYDRAULIC_DEFLECTION = 'feats:kqRFoXfErUFEndIs';
export const CEREMONY_OF_PROTECTION = 'feats:VSINzKESKAw2zA20';
export const WATCHFUL_GAZE = 'feats:KKUDZUbX3nDdME4K';
export const INVIGORATING_MELODY = 'feats:mKbj1ayP2JXyFBYX';
export const PLANE_STEPPING_DASH = 'feats:s6C5jtru8j0sONa6';
export const ELEMENTAL_ASSAULT = 'feats:OKSsFlHY5UKc4dKu';
export const HOWLING_ASPECT = 'feats:rb0GCneYEzBi2LGr';
export const WARPED_REFLECTION = 'feats:yaoekizcgPIlqVcC';
export const ONI_FORM = 'feats:iCNNMJeGvsIzza4A';
export const RADIANT_CIRCUITRY = 'feats:2XmdYW8OsAvjGDG3';
export const CRYSTAL_LUMINESCENCE = 'feats:TLuFqQwvnlJNeEsv';
export const EMIT_DEFENSIVE_ODOR = 'feats:dpwUwH1xX48ufXVy';
export const SUDDEN_TERROR = 'feats:tXn6fJO3Q2dAvCZC';
export const TERRIFYING_CROAK = 'feats:T8tNZANOWUZiXuzO';
export const PLAY_DEAD = 'feats:vzKvihYNModB7sJ7';
export const DECOMPOSE = 'feats:i5VCpYIZYQEWgY5S';
export const ASK_THE_BONES = 'feats:Om6WLsTsIt6Ku3JQ';
export const DANCE_OF_THE_MOUSEDEER = 'feats:1sojLNzisrsw0dhW';
export const ANCESTRY_LIGHT_TOGGLE = 'ancestry.light-toggle';

const goblinSongSource: RuleSource = { id: 'feats:QZb0Utg0WFPf2Qg0', kind: 'feat', name: 'Goblin Song' };
const catfolkDanceSource: RuleSource = { id: 'feats:Iqv8qj7ym63YjexN', kind: 'feat', name: 'Catfolk Dance' };
const scamperSource: RuleSource = { id: 'feats:xzpMQ2ZRn9zC23XG', kind: 'feat', name: 'Scamper' };
const ancestryDefenseRevision = '7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const ancestryDefenseSpecs = [
  {
    id: HYDRAULIC_DEFLECTION,
    feat: 'Hydraulic Deflection',
    trait: 'azarketi',
    condition: 'Hydraulic Deflection' as const,
    actionTraits: ['concentrate', 'primal', 'water'] as const,
  },
  {
    id: CEREMONY_OF_PROTECTION,
    feat: 'Ceremony of Protection',
    trait: 'conrasu',
    condition: 'Ceremony of Protection' as const,
    actionTraits: ['manipulate'] as const,
  },
  {
    id: WATCHFUL_GAZE,
    feat: 'Watchful Gaze',
    trait: 'goloma',
    condition: 'Watchful Gaze' as const,
    actionTraits: ['concentrate'] as const,
  },
] as const;
export const ancestryDefenseActionIds: readonly string[] = ancestryDefenseSpecs.map((s) => s.id);
export const ancestryDefenseDefinitions: ActionDefinition[] = ancestryDefenseSpecs.map((s) => ({
  id: s.id,
  source: { id: s.id, kind: 'feat', name: s.feat },
  automation: 'automated',
  traits: { action: s.actionTraits.map((id) => ({ id })) },
  costs: [{ id: s.id + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [conditionTransition(s.id + ':benefit', { operation: 'apply', name: s.condition, rounds: 1 })],
}));
export function hydraulicDeflectionRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: HYDRAULIC_DEFLECTION, targetIds: [] };
}
export function ceremonyOfProtectionRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: CEREMONY_OF_PROTECTION, targetIds: [] };
}
export function watchfulGazeRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: WATCHFUL_GAZE, targetIds: [] };
}
export function ancestryDefenseIssues(state: readonly Combatant[], actionId: string, actorId: string): RuleIssue[] {
  const spec = ancestryDefenseSpecs.find((s) => s.id === actionId);
  if (!spec) return [];
  const source: RuleSource = { id: spec.id, kind: 'feat', name: spec.feat };
  const reject = (message: string): RuleIssue[] => [{ code: 'ancestry-defense-unavailable', ruleId: actionId, source, message }];
  const actor = state.find((c) => c.id === actorId);
  if (
    !actor ||
    actor.side !== 'pc' ||
    actor.masterCombatantId ||
    !actor.sourceCharacterId ||
    actor.defeated ||
    actor.currentHp <= 0 ||
    !actor.playerAncestry ||
    !actor.playerHeritage ||
    !matchesAncestryFeat([spec.trait], actor.playerAncestry, actor.playerHeritage) ||
    !ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat: spec.feat, sourceId: spec.id }, ancestryDefenseRevision)
  ) {
    return reject(`Requires an eligible ${spec.feat} owner`);
  }
  if (
    hasCondition(actor, 'Confused') ||
    hasCondition(actor, 'Fleeing') ||
    combatActionRestrictions(actor, { id: actionId, traits: [...spec.actionTraits] }).length
  ) {
    return reject(`Actor cannot use ${spec.feat} right now`);
  }
  if (hasCondition(actor, spec.condition)) {
    return reject(`${spec.feat} is already active`);
  }
  return [];
}

/** One skill roll opposed by each selected defense DC. Conditions and
 * degree branches are trusted action data; source admission and immunity
 * remain adapters to the existing native ownership contracts. */
const songPolicy:SkillDefensePolicy={
  skill:'performance',defense:'will',shared:true,auditory:true,criticalFailureImmunity:true,
  grants:[{condition:{name:'Goblin Song',value:1,checkModifiers:[
    {kind:'check',selector:'perception',type:'status',value:-1},
    {kind:'check',selector:'save',attribute:'wis',type:'status',value:-1}]},
    successRounds:1,criticalSuccessRounds:10,changeSuffix:'apply',eventSuffix:'cond',reportDuration:true}],
};
const dancePolicy:SkillDefensePolicy={
  skill:'acrobatics',defense:'reflex',shared:false,auditory:false,criticalFailureImmunity:false,
  grants:[
    {condition:{name:'Catfolk Dance',value:2,checkModifiers:[{kind:'check',selector:'reflex',type:'circumstance',value:-2}]},
      successRounds:1,criticalSuccessRounds:1,changeSuffix:'dance',eventSuffix:'cond:dance'},
    {condition:{name:'Off-Guard'},criticalSuccessRounds:1,changeSuffix:'off-guard',eventSuffix:'cond:off-guard'},
  ],
};
export const goblinSongDefinition: ActionDefinition = {
  id: GOBLIN_SONG,
  source: goblinSongSource,
  automation: 'automated',
  traits: { action: [{ id: 'auditory' }, { id: 'concentrate' }] },
  costs: [{ id: GOBLIN_SONG + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 9, kind: 'creature' },
  effects: [defenseEffect(GOBLIN_SONG,songPolicy)],
};

export const catfolkDanceDefinition: ActionDefinition = {
  id: CATFOLK_DANCE,
  source: catfolkDanceSource,
  automation: 'automated',
  traits: { action: [] },
  costs: [{ id: CATFOLK_DANCE + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 1, kind: 'creature' },
  effects: [defenseEffect(CATFOLK_DANCE,dancePolicy)],
};

export const graspingReachDefinition=equipmentModeAction(GRASPING_REACH_MODE);

export const scamperDefinition: ActionDefinition = {
  id: SCAMPER,
  source: scamperSource,
  automation: 'automated',
  traits: { action: [{ id: 'move' }] },
  costs: [{ id: SCAMPER + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: SCAMPER + ':effect', type: SCAMPER, data: {} }],
};

export const monsterScamperDefinition:ActionDefinition={
 ...scamperDefinition,id:MONSTER_SCAMPER,source:monsterScamperSource,
 costs:[{id:MONSTER_SCAMPER+':action',resource:'actions',amount:1}],
 effects:[{id:MONSTER_SCAMPER+':effect',type:MONSTER_SCAMPER,data:{}}],
};
export function monsterScamperRequest(id:string,actorId:string,x:number,y:number):ActionRequest{
 return {id,actorId,actionId:MONSTER_SCAMPER,targetIds:[],choices:{x,y}};
}
const ownsScamper=(actor:Combatant,monster:boolean)=>monster?ownsMonsterScamper(actor):ownsAncestryFeat(actor,'kobold','Scamper');

export function goblinSongRequest(id: string, actorId: string, targetIds: readonly string[]): ActionRequest {
  return { id, actorId, actionId: GOBLIN_SONG, targetIds: [...targetIds] };
}
export function catfolkDanceRequest(id: string, actorId: string, targetId: string): ActionRequest {
  return { id, actorId, actionId: CATFOLK_DANCE, targetIds: [targetId] };
}
export function graspingReachRequest(id: string, actorId: string, weaponId: string): ActionRequest {
  return { id, actorId, actionId: GRASPING_REACH, targetIds: [], choices: { weaponId } };
}
export function scamperRequest(id: string, actorId: string, x: number, y: number): ActionRequest {
  return { id, actorId, actionId: SCAMPER, targetIds: [], choices: { x, y } };
}

const invigoratingMelodySource: RuleSource = { id: INVIGORATING_MELODY, kind: 'feat', name: 'Invigorating Melody' };
const planeSteppingDashSource: RuleSource = { id: PLANE_STEPPING_DASH, kind: 'feat', name: 'Plane-Stepping Dash' };

export const invigoratingMelodyDefinition: ActionDefinition = {
  id: INVIGORATING_MELODY,
  source: invigoratingMelodySource,
  automation: 'automated',
  traits: { action: [{ id: 'auditory' }, { id: 'aura' }, { id: 'concentrate' }, { id: 'emotion' }, { id: 'mental' }] },
  costs: [{ id: INVIGORATING_MELODY + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [
    abilitySpendEffect(INVIGORATING_MELODY + ':use', INVIGORATING_MELODY, { kind: 'scope', scope: 'encounter', limit: 1 }),
    { id: INVIGORATING_MELODY + ':effect', type: INVIGORATING_MELODY, data: {} },
  ],
};
export function invigoratingMelodyRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: INVIGORATING_MELODY, targetIds: [] };
}

export const planeSteppingDashDefinition: ActionDefinition = {
  id: PLANE_STEPPING_DASH,
  source: planeSteppingDashSource,
  automation: 'automated',
  traits: { action: [{ id: 'occult' }, { id: 'teleportation' }, { id: 'move' }] },
  costs: [{ id: PLANE_STEPPING_DASH + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: PLANE_STEPPING_DASH + ':effect', type: PLANE_STEPPING_DASH, data: {} }],
};
export function planeSteppingDashRequest(id: string, actorId: string, x: number, y: number): ActionRequest {
  return { id, actorId, actionId: PLANE_STEPPING_DASH, targetIds: [], choices: { x, y } };
}

export function ownsInvigoratingMelody(actor: Combatant): boolean {
  return actor.side === 'pc' && !actor.masterCombatantId && !actor.defeated && actor.currentHp > 0 &&
    (actor.skillRanks?.performance ?? 0) >= 2 && !!actor.playerAncestry && !!actor.playerHeritage &&
    matchesAncestryFeat(['faun'], actor.playerAncestry, actor.playerHeritage) &&
    !!ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat: 'Invigorating Melody', sourceId: INVIGORATING_MELODY }, ancestryDefenseRevision);
}

export function ownsPlaneSteppingDash(actor: Combatant): boolean {
  return actor.side === 'pc' && !actor.masterCombatantId && !actor.defeated && actor.currentHp > 0 &&
    !!actor.playerAncestry && !!actor.playerHeritage &&
    matchesAncestryFeat(['jotunborn'], actor.playerAncestry, actor.playerHeritage) &&
    !!ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat: 'Plane-Stepping Dash', sourceId: PLANE_STEPPING_DASH }, ancestryDefenseRevision);
}

export type ElementalAssaultElement = 'air' | 'earth' | 'fire' | 'water';
const elementalAssaultDamageType: Record<ElementalAssaultElement, 'electricity' | 'bludgeoning' | 'fire' | 'cold'> = {
  air: 'electricity',
  earth: 'bludgeoning',
  fire: 'fire',
  water: 'cold',
};

const elementalAssaultSource: RuleSource = { id: ELEMENTAL_ASSAULT, kind: 'feat', name: 'Elemental Assault' };
const howlingAspectSource: RuleSource = { id: HOWLING_ASPECT, kind: 'feat', name: 'Howling Aspect' };
const warpedReflectionSource: RuleSource = { id: WARPED_REFLECTION, kind: 'feat', name: 'Warped Reflection' };
const oniFormSource: RuleSource = { id: ONI_FORM, kind: 'feat', name: 'Oni Form' };

export const elementalAssaultDefinition: ActionDefinition = {
  id: ELEMENTAL_ASSAULT,
  source: elementalAssaultSource,
  automation: 'automated',
  traits: { action: [{ id: 'arcane' }, { id: 'concentrate' }] },
  costs: [{ id: ELEMENTAL_ASSAULT + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: ELEMENTAL_ASSAULT + ':effect', type: ELEMENTAL_ASSAULT, data: {} }],
};
export function elementalAssaultRequest(id: string, actorId: string, element: ElementalAssaultElement): ActionRequest {
  return { id, actorId, actionId: ELEMENTAL_ASSAULT, targetIds: [], choices: { element } };
}

export const howlingAspectDefinition: ActionDefinition = {
  id: HOWLING_ASPECT,
  source: howlingAspectSource,
  automation: 'automated',
  traits: { action: [{ id: 'morph' }, { id: 'primal' }] },
  costs: [{ id: HOWLING_ASPECT + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [
    abilitySpendEffect(HOWLING_ASPECT + ':use', HOWLING_ASPECT, { kind: 'scope', scope: 'encounter', limit: 1 }),
    { id: HOWLING_ASPECT + ':effect', type: HOWLING_ASPECT, data: {} },
  ],
};
export function howlingAspectRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: HOWLING_ASPECT, targetIds: [] };
}

export const warpedReflectionDefinition: ActionDefinition = {
  id: WARPED_REFLECTION,
  source: warpedReflectionSource,
  automation: 'automated',
  traits: { action: [{ id: 'concentrate' }, { id: 'emotion' }, { id: 'fear' }, { id: 'mental' }, { id: 'visual' }] },
  costs: [{ id: WARPED_REFLECTION + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 1, kind: 'creature' },
  effects: [
    abilitySpendEffect(WARPED_REFLECTION + ':use', WARPED_REFLECTION, { kind: 'scope', scope: 'encounter', limit: 1 }),
    { id: WARPED_REFLECTION + ':effect', type: WARPED_REFLECTION, data: {} },
  ],
};
export function warpedReflectionRequest(id: string, actorId: string, targetId: string): ActionRequest {
  return { id, actorId, actionId: WARPED_REFLECTION, targetIds: [targetId] };
}

export const oniFormDefinition: ActionDefinition = {
  id: ONI_FORM,
  source: oniFormSource,
  automation: 'automated',
  traits: { action: [{ id: 'concentrate' }, { id: 'polymorph' }, { id: 'primal' }] },
  costs: [{ id: ONI_FORM + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [
    abilitySpendEffect(ONI_FORM + ':use', ONI_FORM, { kind: 'scope', scope: 'encounter', limit: 1 }),
    { id: ONI_FORM + ':effect', type: ONI_FORM, data: {} },
  ],
};
export function oniFormRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: ONI_FORM, targetIds: [] };
}

export function ownsElementalAssault(actor: Combatant): boolean {
  return actor.side === 'pc' && !actor.masterCombatantId && !actor.defeated && actor.currentHp > 0 &&
    !!actor.playerAncestry && !!actor.playerHeritage &&
    matchesAncestryFeat(['suli'], actor.playerAncestry, actor.playerHeritage) &&
    !!ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat: 'Elemental Assault', sourceId: ELEMENTAL_ASSAULT }, ancestryDefenseRevision);
}

export function ownsHowlingAspect(actor: Combatant): boolean {
  return actor.side === 'pc' && !actor.masterCombatantId && !actor.defeated && actor.currentHp > 0 &&
    !!actor.playerAncestry && !!actor.playerHeritage &&
    matchesAncestryFeat(['yaksha'], actor.playerAncestry, actor.playerHeritage) &&
    !!ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat: 'Howling Aspect', sourceId: HOWLING_ASPECT }, ancestryDefenseRevision);
}

export function ownsWarpedReflection(actor: Combatant): boolean {
  return !actor.defeated && actor.currentHp > 0 && ownsSourceImmunity(actor, WARPED_REFLECTION_IMMUNITY);
}

export function ownsOniForm(actor: Combatant): boolean {
  return actor.side === 'pc' && !actor.masterCombatantId && !actor.defeated && actor.currentHp > 0 &&
    !!actor.playerAncestry && !!actor.playerHeritage &&
    matchesAncestryFeat(['hungerseed'], actor.playerAncestry, actor.playerHeritage) &&
    !!ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat: 'Oni Form', sourceId: ONI_FORM }, ancestryDefenseRevision);
}

const radiantCircuitrySource: RuleSource = { id: RADIANT_CIRCUITRY, kind: 'feat', name: 'Radiant Circuitry' };
const crystalLuminescenceSource: RuleSource = { id: CRYSTAL_LUMINESCENCE, kind: 'feat', name: 'Crystal Luminescence' };
const emitDefensiveOdorSource: RuleSource = { id: EMIT_DEFENSIVE_ODOR, kind: 'feat', name: 'Emit Defensive Odor' };
const suddenTerrorSource: RuleSource = { id: SUDDEN_TERROR, kind: 'feat', name: 'Sudden Terror' };
const terrifyingCroakSource: RuleSource = { id: TERRIFYING_CROAK, kind: 'feat', name: 'Terrifying Croak' };
const playDeadSource: RuleSource = { id: PLAY_DEAD, kind: 'feat', name: 'Play Dead' };
const decomposeSource: RuleSource = { id: DECOMPOSE, kind: 'feat', name: 'Decompose' };
const askTheBonesSource: RuleSource = { id: ASK_THE_BONES, kind: 'feat', name: 'Ask the Bones' };
const danceOfTheMousedeerSource: RuleSource = { id: DANCE_OF_THE_MOUSEDEER, kind: 'feat', name: 'Dance of the Mousedeer' };

export const radiantCircuitryDefinition: ActionDefinition = {
  id: RADIANT_CIRCUITRY,
  source: radiantCircuitrySource,
  automation: 'automated',
  traits: { action: [{ id: 'concentrate' }, { id: 'light' }] },
  costs: [{ id: RADIANT_CIRCUITRY + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: RADIANT_CIRCUITRY + ':effect', type: ANCESTRY_LIGHT_TOGGLE, data: { actionId: RADIANT_CIRCUITRY } }],
};
export function radiantCircuitryRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: RADIANT_CIRCUITRY, targetIds: [] };
}

export const crystalLuminescenceDefinition: ActionDefinition = {
  id: CRYSTAL_LUMINESCENCE,
  source: crystalLuminescenceSource,
  automation: 'automated',
  traits: { action: [{ id: 'concentrate' }, { id: 'light' }] },
  costs: [{ id: CRYSTAL_LUMINESCENCE + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: CRYSTAL_LUMINESCENCE + ':effect', type: ANCESTRY_LIGHT_TOGGLE, data: { actionId: CRYSTAL_LUMINESCENCE } }],
};
export function crystalLuminescenceRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: CRYSTAL_LUMINESCENCE, targetIds: [] };
}

export const emitDefensiveOdorDefinition: ActionDefinition = {
  id: EMIT_DEFENSIVE_ODOR,
  source: emitDefensiveOdorSource,
  automation: 'automated',
  traits: { action: [{ id: 'inhaled' }, { id: 'poison' }] },
  costs: [{ id: EMIT_DEFENSIVE_ODOR + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 1, kind: 'creature' },
  effects: [{ id: EMIT_DEFENSIVE_ODOR + ':effect', type: EMIT_DEFENSIVE_ODOR, data: {} }],
};
export function emitDefensiveOdorRequest(id: string, actorId: string, targetId: string): ActionRequest {
  return { id, actorId, actionId: EMIT_DEFENSIVE_ODOR, targetIds: [targetId] };
}

export const suddenTerrorDefinition: ActionDefinition = {
  id: SUDDEN_TERROR,
  source: suddenTerrorSource,
  automation: 'automated',
  traits: { action: [{ id: 'concentrate' }, { id: 'emotion' }, { id: 'fear' }, { id: 'mental' }, { id: 'visual' }] },
  costs: [{ id: SUDDEN_TERROR + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 1, kind: 'creature' },
  effects: [{ id: SUDDEN_TERROR + ':effect', type: SUDDEN_TERROR, data: {} }],
};
export function suddenTerrorRequest(id: string, actorId: string, targetId: string): ActionRequest {
  return { id, actorId, actionId: SUDDEN_TERROR, targetIds: [targetId] };
}

export const terrifyingCroakDefinition: ActionDefinition = {
  id: TERRIFYING_CROAK,
  source: terrifyingCroakSource,
  automation: 'automated',
  traits: { action: [{ id: 'auditory' }, { id: 'concentrate' }, { id: 'emotion' }, { id: 'fear' }, { id: 'mental' }] },
  costs: [{ id: TERRIFYING_CROAK + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 1, kind: 'creature' },
  effects: [{ id: TERRIFYING_CROAK + ':effect', type: TERRIFYING_CROAK, data: {} }],
};
export function terrifyingCroakRequest(id: string, actorId: string, targetId: string): ActionRequest {
  return { id, actorId, actionId: TERRIFYING_CROAK, targetIds: [targetId] };
}

export const playDeadDefinition: ActionDefinition = {
  id: PLAY_DEAD,
  source: playDeadSource,
  automation: 'automated',
  traits: { action: [] },
  costs: [{ id: PLAY_DEAD + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: PLAY_DEAD + ':effect', type: PLAY_DEAD, data: {} }],
};
export function playDeadRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: PLAY_DEAD, targetIds: [] };
}

export const decomposeDefinition: ActionDefinition = {
  id: DECOMPOSE,
  source: decomposeSource,
  automation: 'automated',
  traits: { action: [{ id: 'primal' }, { id: 'void' }] },
  costs: [{ id: DECOMPOSE + ':action', resource: 'actions', amount: 2 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: DECOMPOSE + ':effect', type: DECOMPOSE, data: {} }],
};
export function decomposeRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: DECOMPOSE, targetIds: [] };
}

export const askTheBonesDefinition: ActionDefinition = {
  id: ASK_THE_BONES,
  source: askTheBonesSource,
  automation: 'automated',
  traits: { action: [{ id: 'concentrate' }, { id: 'secret' }] },
  costs: [],
  target: { min: 1, max: 1, kind: 'creature' },
  effects: [{ id: ASK_THE_BONES + ':effect', type: ASK_THE_BONES, data: {} }],
};
export function askTheBonesRequest(id: string, actorId: string, targetId: string, knowledgeable = false): ActionRequest {
  return { id, actorId, actionId: ASK_THE_BONES, targetIds: [targetId], ...(knowledgeable ? { choices: { knowledgeable: true } } : {}) };
}

export const danceOfTheMousedeerDefinition: ActionDefinition = {
  id: DANCE_OF_THE_MOUSEDEER,
  source: danceOfTheMousedeerSource,
  automation: 'automated',
  traits: { action: [{ id: 'illusion' }, { id: 'occult' }, { id: 'shadow' }, { id: 'visual' }] },
  costs: [{ id: DANCE_OF_THE_MOUSEDEER + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 8, kind: 'creature' },
  effects: [{ id: DANCE_OF_THE_MOUSEDEER + ':effect', type: DANCE_OF_THE_MOUSEDEER, data: {} }],
};
export function danceOfTheMousedeerRequest(id: string, actorId: string, targetIds: readonly string[]): ActionRequest {
  return { id, actorId, actionId: DANCE_OF_THE_MOUSEDEER, targetIds: [...targetIds] };
}

export function ownsRadiantCircuitry(actor: Combatant): boolean {
  return actor.side === 'pc' && !actor.masterCombatantId && !actor.defeated && actor.currentHp > 0 &&
    !!actor.playerAncestry && !!actor.playerHeritage &&
    matchesAncestryFeat(['android'], actor.playerAncestry, actor.playerHeritage) &&
    !!ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat: 'Radiant Circuitry', sourceId: RADIANT_CIRCUITRY }, ancestryDefenseRevision);
}

export function ownsCrystalLuminescence(actor: Combatant): boolean {
  if (actor.side !== 'pc' || actor.masterCombatantId || actor.defeated || actor.currentHp <= 0 || !actor.playerAncestry || !actor.playerHeritage) return false;
  if (!matchesAncestryFeat(['kashrishi'], actor.playerAncestry, actor.playerHeritage)) return false;
  if (actor.playerHeritage.trim().toLowerCase().includes('trogloshi')) return true;
  return !!ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat: 'Crystal Luminescence', sourceId: CRYSTAL_LUMINESCENCE }, ancestryDefenseRevision);
}

export function ownsEmitDefensiveOdor(actor: Combatant): boolean {
  return actor.side === 'pc' && !actor.masterCombatantId && !actor.defeated && actor.currentHp > 0 &&
    !!actor.playerAncestry && !!actor.playerHeritage &&
    matchesAncestryFeat(['athamaru'], actor.playerAncestry, actor.playerHeritage) &&
    !!ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat: 'Emit Defensive Odor', sourceId: EMIT_DEFENSIVE_ODOR }, ancestryDefenseRevision);
}

export function ownsSuddenTerror(actor: Combatant): boolean {
  return !actor.defeated && actor.currentHp > 0 && ownsSourceImmunity(actor, SUDDEN_TERROR_IMMUNITY);
}

export function ownsTerrifyingCroak(actor: Combatant): boolean {
  return actor.side === 'pc' && !actor.masterCombatantId && !actor.defeated && actor.currentHp > 0 &&
    !!actor.playerAncestry && !!actor.playerHeritage &&
    matchesAncestryFeat(['tripkee'], actor.playerAncestry, actor.playerHeritage) &&
    !!ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat: 'Terrifying Croak', sourceId: TERRIFYING_CROAK }, ancestryDefenseRevision);
}

export function ownsPlayDead(actor: Combatant): boolean {
  return actor.side === 'pc' && !actor.masterCombatantId && !actor.defeated && actor.currentHp > 0 &&
    !!actor.playerAncestry && !!actor.playerHeritage &&
    matchesAncestryFeat(['skeleton'], actor.playerAncestry, actor.playerHeritage) &&
    !!ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat: 'Play Dead', sourceId: PLAY_DEAD }, ancestryDefenseRevision);
}

export function ownsDecompose(actor: Combatant): boolean {
  return actor.side === 'pc' && !actor.masterCombatantId && !actor.defeated && actor.currentHp > 0 &&
    !!actor.playerAncestry && !!actor.playerHeritage &&
    matchesAncestryFeat(['ardande'], actor.playerAncestry, actor.playerHeritage) &&
    !!ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat: 'Moldersoul', sourceId: DECOMPOSE }, ancestryDefenseRevision);
}

export function ownsAskTheBones(actor: Combatant): boolean {
  return actor.side === 'pc' && !actor.masterCombatantId && !actor.defeated && actor.currentHp > 0 &&
    !!actor.playerAncestry && !!actor.playerHeritage &&
    matchesAncestryFeat(['kholo'], actor.playerAncestry, actor.playerHeritage) &&
    !!ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat: 'Ask the Bones', sourceId: ASK_THE_BONES }, ancestryDefenseRevision);
}

export function ownsDanceOfTheMousedeer(actor: Combatant): boolean {
  return !actor.defeated && actor.currentHp > 0 && ownsSourceImmunity(actor, DANCE_OF_THE_MOUSEDEER_IMMUNITY);
}

export const ancestryActionIds = [
  GOBLIN_SONG,
  CATFOLK_DANCE,
  GRASPING_REACH,
  SCAMPER,
  INVIGORATING_MELODY,
  PLANE_STEPPING_DASH,
  ELEMENTAL_ASSAULT,
  HOWLING_ASPECT,
  WARPED_REFLECTION,
  ONI_FORM,
  RADIANT_CIRCUITRY,
  CRYSTAL_LUMINESCENCE,
  EMIT_DEFENSIVE_ODOR,
  SUDDEN_TERROR,
  TERRIFYING_CROAK,
  PLAY_DEAD,
  DECOMPOSE,
  ASK_THE_BONES,
  DANCE_OF_THE_MOUSEDEER,
] as const;

const find = (state: readonly Combatant[], id: string) => state.find((c) => c.id === id);
const isEnemyOf = (actor: Combatant, other: Combatant) => !other.defeated && (actor.side === 'enemy') !== (other.side === 'enemy');

export function songLimits(actor:Combatant){
 const loud=actor.side==='pc'&&!actor.masterCombatantId&&actor.level>=5&&
   (fixedSongSource(actor.feats??[],actor.level,{feat:'Loud Singer',sourceId:'feats:7AuOURsTkkjrRekp'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=5;
 return {limit:goblinSongMaxTargets(actor)+(loud?1:0),range:loud?60:30};
}
/** Player Core Goblin Song: 1 target (U/T), 2 (Expert), 4 (Master), 8 (Legendary). */
export function goblinSongMaxTargets(actor: Pick<Combatant, 'skillRanks'>): number {
  const rank = actor.skillRanks?.performance ?? 0;
  if (rank >= 8) return 8;
  if (rank >= 6) return 4;
  if (rank >= 4) return 2;
  return 1;
}

function goblinSongIssues(state: readonly Combatant[], actorId: string, targetIds: readonly string[], geometry: StrikeGeometry): string | undefined {
  const actor = find(state, actorId);
  if (!actor || geometry.turnOwnerId !== actor.id || !ownsSourceImmunity(actor,GOBLIN_SONG_IMMUNITY))
    return 'Goblin Song requires an eligible Goblin actor on their own turn';
  if (
    combatActionRestrictions(actor, { id: GOBLIN_SONG, traits: ['auditory', 'concentrate'] }).length ||
    hasCondition(actor, 'Confused') ||
    hasCondition(actor, 'Fleeing') ||
    (hasCondition(actor, 'Raging') && !hasCondition(actor, 'Moment of Clarity'))
  ) {
    return 'Actor cannot use Goblin Song right now';
  }
  const unique = [...new Set(targetIds)];
  const {limit,range} = songLimits(actor);
  if (!unique.length || unique.length !== targetIds.length || unique.length > limit)
    return `Goblin Song targets 1 to ${limit} distinct creature${limit === 1 ? '' : 's'}`;
  for (const tid of unique) {
    const target = find(state, tid);
    if (!target || target.id === actor.id || target.defeated) return 'Invalid Goblin Song target';
    if (!isNear(actor,target,range)) return 'Goblin Song target must be within '+range+' feet';
    if (checkCreatureLine(actor, target, geometry.tileMap).blocked) return 'Goblin Song requires clear line of effect';
    if (sourceImmunityBlocks(target,GOBLIN_SONG_IMMUNITY,actor.id,combatImmunityClock(geometry))) return `${target.name} is temporarily immune to your Goblin Song`;
  }
  return undefined;
}

function catfolkDanceIssues(state: readonly Combatant[], actorId: string, targetId: string | undefined, geometry: StrikeGeometry): string | undefined {
  const actor = find(state, actorId);
  const target = targetId ? find(state, targetId) : undefined;
  if (!actor || geometry.turnOwnerId !== actor.id || !ownsAncestryFeat(actor, 'catfolk', 'Catfolk Dance'))
    return 'Catfolk Dance requires an eligible Catfolk actor on their own turn';
  if (combatActionRestrictions(actor, { id: CATFOLK_DANCE, traits: [] }).length || hasCondition(actor, 'Confused') || hasCondition(actor, 'Fleeing'))
    return 'Actor cannot use Catfolk Dance right now';
  if (!target || target.id === actor.id || target.defeated) return 'Catfolk Dance requires a living adjacent target';
  if (creatureDistanceFt(actor, target) > 5 || checkCreatureLine(actor, target, geometry.tileMap).blocked)
    return 'Catfolk Dance target must be adjacent with clear line of effect';
  return undefined;
}

const defenseBindings=new Map<string,DefenseBinding>([
  [DISTURBING_KNOWLEDGE,disturbingKnowledgeBinding],
  [BON_MOT,bonMotBinding],
  [DIRTY_TRICK,dirtyTrickBinding],
  [NO_CAUSE_FOR_ALARM,noCauseForAlarmBinding],
  [CREATE_DIVERSION,createDiversionBinding],
  [DISTRACTING_PERFORMANCE,distractingPerformanceBinding],
  [siloCropBinding.definition.id,siloCropBinding],
  [FASCINATING_PERFORMANCE,fascinatingPerformanceBinding],
  [GOBLIN_SONG,{definition:goblinSongDefinition,
    admit:(state,c,g)=>goblinSongIssues(state,c.actorId,c.targetIds,g),
    onCriticalFailure:(id,actorId,targetId,g)=>sourceImmunityChange(id,goblinSongSource,actorId,targetId,combatImmunityClock(g))}],
  [CATFOLK_DANCE,{definition:catfolkDanceDefinition,
    admit:(state,c,g)=>c.targetIds.length===1?catfolkDanceIssues(state,c.actorId,c.targetIds[0],g):'One target required'}],
]);
export const createSkillDefenseHandler=(geometry:StrikeGeometry)=>createBoundSkillDefenseHandler(geometry,defenseBindings);

/** Reachable cells for Kobold Scamper (+5 ft status Speed, must start adjacent to an enemy and end non-adjacent to all enemies). */
export function scamperReachableCells(
  actor: Combatant,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  state: readonly Combatant[],
  monster=false,
): Map<string, ReachableCell> {
  const out = new Map<string, ReachableCell>();
  if (!ownsScamper(actor,monster)) return out;
  const enemies = state.filter((c) => isEnemyOf(actor, c));
  if (!enemies.some((e) => isNear(actor, e,5))) return out;
  const boosted: Combatant = applyCombatConditionGrants(actor,[{ name: 'Scamper', value: 5 }]);
  const cells = computeReachableCells(boosted, encounter, tileMap, [...state], 'stride');
  for (const [key, cell] of cells.entries()) {
    const [x, y] = key.split(',').map(Number);
    if (x === actor.x && y === actor.y) continue;
    const zFt = getTileElevationFt(x, y, tileMap);
    const dest = { ...actor, x, y, zFt };
    if (enemies.some((e) => isNear(dest, e,5))) continue;
    out.set(key, cell);
  }
  return out;
}

type ResolvedMove = Extract<GroundPlan, { route: 'resolver' }>;
export function planScamperMove(state: readonly Combatant[], actorId: string, x: number, y: number, geometry?: GroundGeometry,monster=false): { issue?: string; move?: ResolvedMove } {
  const actor = find(state, actorId);
  if (!actor || !geometry?.strike || geometry.strike.turnOwnerId !== actor.id || !ownsScamper(actor,monster))
    return { issue: 'Scamper requires an eligible Kobold actor on their own turn' };
  if (!Number.isInteger(x) || !Number.isInteger(y)) return { issue: 'Invalid Scamper destination' };
  const enemies = state.filter((c) => isEnemyOf(actor, c));
  if (!enemies.some((e) => isNear(actor, e,5))) return { issue: 'Scamper requires starting adjacent to an enemy' };
  const dest = { ...actor, x, y, zFt: getTileElevationFt(x, y, geometry.tileMap) };
  if (enemies.some((e) => isNear(dest, e,5))) return { issue: 'Scamper must end in a space not adjacent to any enemy' };
  const boostedState = state.map((c) => (c.id === actor.id ? applyCombatConditionGrants(c,[{ name: 'Scamper', value: 5 }]) : c));
  const plan = planGroundMovement(boostedState, actor.id, 'stride', x, y, geometry);
  if (plan.route !== 'resolver' || plan.path.length < 2) return { issue: plan.route === 'resolver' ? 'Scamper must move to another square' : plan.reason };
  return { move: plan };
}

type SavedScamper={kind:'scamper-v2';regenerationKey?:string;activity:ReturnType<typeof createActivity>;move:ResolvedMove;child?:{id:string;continuation:Json}};

export function createScamperHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,
 movement:EffectHandler<Combatant[]>,stride:ActionDefinition,monster=false):EffectHandler<Combatant[]>{
 const actionId=monster?MONSTER_SCAMPER:SCAMPER,source=monster?monsterScamperSource:scamperSource;
 const coords=(i:EffectInvocation)=>({x:Number(i.action.context.facts['scamper.x']??NaN),y:Number(i.action.context.facts['scamper.y']??NaN)});
 const plan={id:'scamper',mapTiming:'sequential' as const,steps:[{actionId:stride.id,binding:{intent:'move'}}]};
 const validate=(state:readonly Combatant[],i:EffectInvocation):RuleIssue[]=>{
  const {x,y}=coords(i),{issue}=planScamperMove(state,i.action.context.actorId,x,y,geometry,monster);
  return issue?[{code:'scamper-unavailable',ruleId:actionId,message:issue,source}]:[];
 };
 function run(state:readonly Combatant[],i:EffectInvocation,saved:SavedScamper,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,{x,y}=coords(i);
  if(!parent||saved.activity?.instanceId!==parent.id||JSON.stringify(saved.activity.plan)!==JSON.stringify(plan)||
    saved.move?.route!=='resolver'||saved.move.x!==x||saved.move.y!==y||saved.move.path.at(-1)!==x+','+y)
   throw Error('Invalid Scamper continuation');
  const child=(id:string)=>activityChildInvocation(parent,id,stride,movementChildFacts(saved.move));
  const marker=(phase:'start'|'end'):StateChange=>({id:i.occurrenceId+':scamper-'+phase,
   type:'ancestry.scamper-'+phase,entityId:parent.actorId,source,data:{}});
  return runSequentialActivity(state,saved,{
   mutate,
   initialize(){return {changes:[marker('start')]};},
   prepare(){return 'ready';},
   begin(working,_saved,_index,id,rng){return movement.begin(working,child(id),rng);},
   resume(working,_saved,_index,id,continuation,decision,rng){return movement.resume!(working,child(id),continuation,decision,rng);},
   finalize(){return {changes:[marker('end')]};}
  },random,response);
 }
 return {type:actionId,validate,begin(state,i,random){
  const parent=i.action.context.instance,{x,y}=coords(i),{issue,move}=planScamperMove(state,i.action.context.actorId,x,y,geometry,monster);
  if(issue||!move||!parent)throw Error(issue??'Scamper unavailable');
  return run(state,i,{kind:'scamper-v2',activity:createActivity(plan,parent.id),move,regenerationKey:staticRegenerationAuthorityKey(geometry?.strike?.regeneration)},random);
 },resume(state,i,value,decision,random){
  const saved=structuredClone(value) as unknown as SavedScamper;
  if(nativeRegenerationIssue(state,geometry?.encounter.id,geometry?.strike?.regeneration)||saved?.regenerationKey!==staticRegenerationAuthorityKey(geometry?.strike?.regeneration)||saved?.kind!=='scamper-v2')throw Error('Invalid Scamper continuation');
  return run(state,i,saved,random,decision);
 }};
}

export function createInvigoratingMelodyHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsInvigoratingMelody(actor))
      return 'Invigorating Melody requires an eligible Faun trained in Performance on their own turn';
    if (
      hasCondition(actor, 'Confused') ||
      hasCondition(actor, 'Fleeing') ||
      (hasCondition(actor, 'Raging') && !hasCondition(actor, 'Moment of Clarity')) ||
      combatActionRestrictions(actor, { id: INVIGORATING_MELODY, traits: ['auditory', 'aura', 'concentrate', 'emotion', 'mental'] }).length
    ) {
      return 'Actor cannot use Invigorating Melody right now';
    }
    return undefined;
  };
  return {
    type: INVIGORATING_MELODY,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId);
      return msg ? [{ code: 'invigorating-melody-unavailable', ruleId: INVIGORATING_MELODY, source: invigoratingMelodySource, message: msg }] : [];
    },
    begin(state, i): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId);
      if (msg || !geometry) throw Error(msg ?? 'Invigorating Melody unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const recipients = state.filter((c) => {
        if (c.defeated || c.currentHp <= 0 || (c.side === 'enemy') !== (actor.side === 'enemy')) return false;
        if (c.id !== actor.id && (creatureDistanceFt(actor, c) > 60 || checkCreatureLine(actor, c, geometry.tileMap).blocked)) return false;
        if (explicitEffectTraitImmunities(c, ['auditory', 'emotion', 'mental']).length) return false;
        if (c.immunities?.some((im) => ['auditory', 'emotion', 'mental'].includes(im.trim().toLowerCase()))) return false;
        return true;
      });
      const condition: ConditionInstance = {
        name: 'Invigorating Melody',
        value: 5,
        durationRounds: 2,
        expiresOnId: actor.id,
        expiresAt: 'end',
        sourceId: actor.id,
      };
      const changes: StateChange[] = recipients.map((r) => ({
        id: `${i.occurrenceId}:melody:${r.id}`,
        type: 'ancestry.condition',
        entityId: r.id,
        source: invigoratingMelodySource,
        data: { condition: JSON.parse(JSON.stringify(condition)) as Json },
      }));
      const events = recipients.map((r) => ({
        id: `${i.occurrenceId}:melody:${r.id}`,
        type: 'condition.apply' as const,
        transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
        actorId: actor.id,
        actionId: INVIGORATING_MELODY,
        targetIds: [r.id],
        data: { condition: 'Invigorating Melody', value: 5 },
      }));
      return { status: 'continue', changes, events, trace: [] };
    },
  };
}

export function planPlaneSteppingDashMove(state: readonly Combatant[], actorId: string, x: number, y: number, geometry?: GroundGeometry): { issue?: string; move?: ResolvedMove } {
  const actor = find(state, actorId);
  if (!actor || !geometry?.strike || geometry.strike.turnOwnerId !== actor.id || !ownsPlaneSteppingDash(actor))
    return { issue: 'Plane-Stepping Dash requires an eligible Jotunborn actor on their own turn' };
  if (actor.daily?.ancestryUses?.includes('Plane-Stepping Dash'))
    return { issue: 'Plane-Stepping Dash has already been used today' };
  if (!Number.isInteger(x) || !Number.isInteger(y)) return { issue: 'Invalid Plane-Stepping Dash destination' };
  if (hasCondition(actor, 'Confused') || hasCondition(actor, 'Fleeing'))
    return { issue: 'Actor cannot use Plane-Stepping Dash right now' };
  const plan = planGroundMovement(state, actor.id, 'stride', x, y, geometry, undefined, false, false, 5, true);
  if (plan.route !== 'resolver' || plan.path.length < 2)
    return { issue: plan.route === 'resolver' ? 'Plane-Stepping Dash must move to another square' : plan.reason };
  return { move: plan };
}

type SavedPlaneDash = { kind: 'plane-dash-v1'; regenerationKey?: string; activity: ReturnType<typeof createActivity>; move: ResolvedMove; child?: { id: string; continuation: Json } };

export function createPlaneSteppingDashHandler(
  geometry: GroundGeometry | undefined,
  mutate: MutationPort<Combatant[]>,
  movement: EffectHandler<Combatant[]>,
  stride: ActionDefinition,
): EffectHandler<Combatant[]> {
  const coords = (i: EffectInvocation) => ({ x: Number(i.action.context.facts['dash.x'] ?? NaN), y: Number(i.action.context.facts['dash.y'] ?? NaN) });
  const plan = { id: 'plane-stepping-dash', mapTiming: 'sequential' as const, steps: [{ actionId: stride.id, binding: { intent: 'move' } }] };
  const validate = (state: readonly Combatant[], i: EffectInvocation): RuleIssue[] => {
    const { x, y } = coords(i), { issue } = planPlaneSteppingDashMove(state, i.action.context.actorId, x, y, geometry);
    return issue ? [{ code: 'plane-stepping-dash-unavailable', ruleId: PLANE_STEPPING_DASH, message: issue, source: planeSteppingDashSource }] : [];
  };
  function run(state: readonly Combatant[], i: EffectInvocation, saved: SavedPlaneDash, random: RandomSource, response?: ReactionDecision): EventResolution {
    const parent = i.action.context.instance, { x, y } = coords(i);
    if (!parent || saved.activity?.instanceId !== parent.id || JSON.stringify(saved.activity.plan) !== JSON.stringify(plan) ||
      saved.move?.route !== 'resolver' || saved.move.x !== x || saved.move.y !== y || saved.move.path.at(-1) !== x + ',' + y)
      throw Error('Invalid Plane-Stepping Dash continuation');
    const child = (id: string) => activityChildInvocation(parent, id, stride, movementChildFacts(saved.move));
    const speedCondition: ConditionInstance = {
      name: 'Plane-Stepping Dash',
      value: 5,
      durationRounds: 1,
      expiresOnId: parent.actorId,
      expiresAt: 'start',
    };
    return runSequentialActivity(state, saved, {
      mutate,
      initialize() {
        return {
          changes: [{
            id: i.occurrenceId + ':dash-spend',
            type: 'ancestry.daily-use',
            entityId: parent.actorId,
            source: planeSteppingDashSource,
            data: { key: 'Plane-Stepping Dash' },
          }],
        };
      },
      prepare() { return 'ready'; },
      begin(working, _saved, _index, id, rng) { return movement.begin(working, child(id), rng); },
      resume(working, _saved, _index, id, continuation, decision, rng) { return movement.resume!(working, child(id), continuation, decision, rng); },
      finalize() {
        return {
          changes: [{
            id: i.occurrenceId + ':dash-speed',
            type: 'ancestry.condition',
            entityId: parent.actorId,
            source: planeSteppingDashSource,
            data: { condition: JSON.parse(JSON.stringify(speedCondition)) as Json },
          }],
        };
      },
    }, random, response);
  }
  return {
    type: PLANE_STEPPING_DASH,
    validate,
    begin(state, i, random): RegisteredEffectResolution {
      const parent = i.action.context.instance, { x, y } = coords(i), { issue, move } = planPlaneSteppingDashMove(state, i.action.context.actorId, x, y, geometry);
      if (issue || !move || !parent) throw Error(issue ?? 'Plane-Stepping Dash unavailable');
      return run(state, i, { kind: 'plane-dash-v1', activity: createActivity(plan, parent.id), move, regenerationKey: staticRegenerationAuthorityKey(geometry?.strike?.regeneration) }, random);
    },
    resume(state, i, value, decision, random) {
      const saved = structuredClone(value) as unknown as SavedPlaneDash;
      if (nativeRegenerationIssue(state, geometry?.encounter.id, geometry?.strike?.regeneration) || saved?.regenerationKey !== staticRegenerationAuthorityKey(geometry?.strike?.regeneration) || saved?.kind !== 'plane-dash-v1')
        throw Error('Invalid Plane-Stepping Dash continuation');
      return run(state, i, saved, random, decision);
    },
  };
}

export function createElementalAssaultHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const readElement = (i: EffectInvocation): ElementalAssaultElement | undefined => {
    const raw = i.action.context.facts['elementalAssault.element'];
    return raw === 'air' || raw === 'earth' || raw === 'fire' || raw === 'water' ? raw : undefined;
  };
  const issue = (state: readonly Combatant[], i: EffectInvocation): string | undefined => {
    const actor = find(state, i.action.context.actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsElementalAssault(actor))
      return 'Elemental Assault requires an eligible Suli actor on their own turn';
    if (actor.daily?.ancestryUses?.includes('Elemental Assault'))
      return 'Elemental Assault has already been used today';
    if (!readElement(i))
      return 'Elemental Assault requires choosing air, earth, fire, or water';
    if (
      hasCondition(actor, 'Confused') ||
      hasCondition(actor, 'Fleeing') ||
      (hasCondition(actor, 'Raging') && !hasCondition(actor, 'Moment of Clarity')) ||
      combatActionRestrictions(actor, { id: ELEMENTAL_ASSAULT, traits: ['arcane', 'concentrate'] }).length
    ) {
      return 'Actor cannot use Elemental Assault right now';
    }
    return undefined;
  };
  return {
    type: ELEMENTAL_ASSAULT,
    validate(state, i) {
      const msg = issue(state, i);
      return msg ? [{ code: 'elemental-assault-unavailable', ruleId: ELEMENTAL_ASSAULT, source: elementalAssaultSource, message: msg }] : [];
    },
    begin(state, i): RegisteredEffectResolution {
      const msg = issue(state, i);
      const element = readElement(i);
      if (msg || !element) throw Error(msg ?? 'Elemental Assault unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const damageType = elementalAssaultDamageType[element];
      const condition: ConditionInstance = {
        name: 'Elemental Assault',
        note: damageType,
        durationRounds: 2,
        expiresOnId: actor.id,
        expiresAt: 'end',
        sourceId: actor.id,
      };
      return {
        status: 'continue',
        changes: [
          {
            id: `${i.occurrenceId}:daily-use`,
            type: 'ancestry.daily-use',
            entityId: actor.id,
            source: elementalAssaultSource,
            data: { key: 'Elemental Assault' },
          },
          {
            id: `${i.occurrenceId}:condition`,
            type: 'ancestry.condition',
            entityId: actor.id,
            source: elementalAssaultSource,
            data: { condition: JSON.parse(JSON.stringify(condition)) as Json },
          },
        ],
        events: [{
          id: `${i.occurrenceId}:condition`,
          type: 'condition.apply',
          transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
          actorId: actor.id,
          actionId: ELEMENTAL_ASSAULT,
          targetIds: [actor.id],
          data: { condition: 'Elemental Assault', element, damageType },
        }],
        trace: [],
      };
    },
  };
}

export function createHowlingAspectHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsHowlingAspect(actor))
      return 'Howling Aspect requires an eligible Yaksha actor on their own turn';
    if (
      hasCondition(actor, 'Confused') ||
      hasCondition(actor, 'Fleeing') ||
      combatActionRestrictions(actor, { id: HOWLING_ASPECT, traits: ['morph', 'primal'] }).length
    ) {
      return 'Actor cannot use Howling Aspect right now';
    }
    return undefined;
  };
  return {
    type: HOWLING_ASPECT,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId);
      return msg ? [{ code: 'howling-aspect-unavailable', ruleId: HOWLING_ASPECT, source: howlingAspectSource, message: msg }] : [];
    },
    begin(state, i): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId);
      if (msg) throw Error(msg);
      const actor = find(state, i.action.context.actorId)!;
      const condition: ConditionInstance = {
        name: 'Howling Aspect',
        durationRounds: 10,
        expiresOnId: actor.id,
        expiresAt: 'end',
        sourceId: actor.id,
      };
      return {
        status: 'continue',
        changes: [
          {
            id: `${i.occurrenceId}:condition`,
            type: 'ancestry.condition',
            entityId: actor.id,
            source: howlingAspectSource,
            data: { condition: JSON.parse(JSON.stringify(condition)) as Json },
          },
          {
            id: `${i.occurrenceId}:attacks`,
            type: 'ancestry.howling-aspect',
            entityId: actor.id,
            source: howlingAspectSource,
            data: {},
          },
        ],
        events: [{
          id: `${i.occurrenceId}:condition`,
          type: 'condition.apply',
          transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
          actorId: actor.id,
          actionId: HOWLING_ASPECT,
          targetIds: [actor.id],
          data: { condition: 'Howling Aspect' },
        }],
        trace: [],
      };
    },
  };
}

export function createWarpedReflectionHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, targetIds: readonly string[]): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsWarpedReflection(actor))
      return 'Warped Reflection requires an eligible Reflection actor on their own turn';
    if (
      hasCondition(actor, 'Confused') ||
      hasCondition(actor, 'Fleeing') ||
      (hasCondition(actor, 'Raging') && !hasCondition(actor, 'Moment of Clarity')) ||
      combatActionRestrictions(actor, { id: WARPED_REFLECTION, traits: ['concentrate', 'emotion', 'fear', 'mental', 'visual'] }).length
    ) {
      return 'Actor cannot use Warped Reflection right now';
    }
    if (targetIds.length !== 1) return 'Warped Reflection requires exactly one target';
    const target = find(state, targetIds[0]);
    if (!target || target.id === actor.id || target.defeated || target.currentHp <= 0)
      return 'Invalid Warped Reflection target';
    if (!isNear(actor, target,30))
      return 'Warped Reflection target must be within 30 feet';
    if (checkCreatureLine(actor, target, geometry.tileMap).blocked)
      return 'Warped Reflection requires clear line of effect';
    if (sourceImmunityBlocks(target, WARPED_REFLECTION_IMMUNITY, actor.id, combatImmunityClock(geometry)))
      return `${target.name} is temporarily immune to your Warped Reflection`;
    return undefined;
  };
  return {
    type: WARPED_REFLECTION,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      return msg ? [{ code: 'warped-reflection-unavailable', ruleId: WARPED_REFLECTION, source: warpedReflectionSource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      if (msg || !geometry) throw Error(msg ?? 'Warped Reflection unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const target = find(state, i.action.context.targetIds[0])!;
      const spellDcs = (actor.spellcasters ?? []).map((s) => s.spellDC).filter((n) => Number.isFinite(n));
      const dc = Math.max(actor.classDC ?? (10 + actor.level + 2), ...spellDcs);
      const traits = ['concentrate', 'emotion', 'fear', 'mental', 'visual'];
      const immune = explicitEffectTraitImmunities(target, traits, actionEffectTargeting(i.action.definition)).length > 0 ||
        !!target.immunities?.some((im) => ['emotion', 'fear', 'mental', 'visual'].includes(im.trim().toLowerCase()));
      const changes: StateChange[] = [
        sourceImmunityChange(`${i.occurrenceId}:immune`, warpedReflectionSource, actor.id, target.id, combatImmunityClock(geometry)),
      ];
      const events: RuleEvent[] = [];
      if (!immune) {
        const natural = Math.floor(random.next() * 20) + 1;
        const save = resolveRolledEffectSave(target, 'will', natural, dc, traits, [], actor.traits, {
          effectClock: { nowSeconds: geometry.nowSeconds },
        });
        events.push({
          id: `${i.occurrenceId}:save`,
          type: 'check.after',
          transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
          actorId: target.id,
          actionId: WARPED_REFLECTION,
          targetIds: [target.id],
          data: { kind: 'save', statistic: 'will', natural, total: save.rollTotal, dc, degree: save.degree },
        });
        const frightenedValue = save.degree === 'criticalFailure' ? 2 : save.degree === 'failure' ? 1 : 0;
        if (frightenedValue > 0) {
          const frightened: ConditionInstance = { name: 'Frightened', value: frightenedValue, sourceId: actor.id };
          const stupefied: ConditionInstance = { name: 'Stupefied', value: 1, sourceId: actor.id, expiresWhileCondition: 'Frightened' };
          changes.push(
            {
              id: `${i.occurrenceId}:frightened`,
              type: 'ancestry.condition',
              entityId: target.id,
              source: warpedReflectionSource,
              data: { condition: JSON.parse(JSON.stringify(frightened)) as Json },
            },
            {
              id: `${i.occurrenceId}:stupefied`,
              type: 'ancestry.condition',
              entityId: target.id,
              source: warpedReflectionSource,
              data: { condition: JSON.parse(JSON.stringify(stupefied)) as Json },
            },
          );
          events.push({
            id: `${i.occurrenceId}:cond`,
            type: 'condition.apply',
            transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
            actorId: actor.id,
            actionId: WARPED_REFLECTION,
            targetIds: [target.id],
            data: { condition: 'Frightened', value: frightenedValue, stupefied: 1 },
          });
        }
      }
      return { status: 'continue', changes, events, trace: [] };
    },
  };
}

export function createOniFormHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsOniForm(actor))
      return 'Oni Form requires an eligible Hungerseed actor on their own turn';
    if (hasCondition(actor, 'Oni Form'))
      return 'Oni Form is already active';
    if (
      hasCondition(actor, 'Confused') ||
      hasCondition(actor, 'Fleeing') ||
      (hasCondition(actor, 'Raging') && !hasCondition(actor, 'Moment of Clarity')) ||
      combatActionRestrictions(actor, { id: ONI_FORM, traits: ['concentrate', 'polymorph', 'primal'] }).length
    ) {
      return 'Actor cannot use Oni Form right now';
    }
    return undefined;
  };
  return {
    type: ONI_FORM,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId);
      return msg ? [{ code: 'oni-form-unavailable', ruleId: ONI_FORM, source: oniFormSource, message: msg }] : [];
    },
    begin(state, i): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId);
      if (msg) throw Error(msg);
      const actor = find(state, i.action.context.actorId)!;
      const oniCond: ConditionInstance = {
        name: 'Oni Form',
        durationRounds: 100,
        expiresOnId: actor.id,
        expiresAt: 'end',
        sourceId: actor.id,
      };
      const clumsyCond: ConditionInstance = {
        name: 'Clumsy',
        value: 1,
        sourceId: ONI_FORM,
        expiresWhileCondition: 'Oni Form',
      };
      return {
        status: 'continue',
        changes: [
          {
            id: `${i.occurrenceId}:size`,
            type: 'ancestry.oni-form',
            entityId: actor.id,
            source: oniFormSource,
            data: {},
          },
          {
            id: `${i.occurrenceId}:oni`,
            type: 'ancestry.condition',
            entityId: actor.id,
            source: oniFormSource,
            data: { condition: JSON.parse(JSON.stringify(oniCond)) as Json },
          },
          {
            id: `${i.occurrenceId}:clumsy`,
            type: 'ancestry.condition',
            entityId: actor.id,
            source: oniFormSource,
            data: { condition: JSON.parse(JSON.stringify(clumsyCond)) as Json },
          },
        ],
        events: [{
          id: `${i.occurrenceId}:oni`,
          type: 'condition.apply',
          transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
          actorId: actor.id,
          actionId: ONI_FORM,
          targetIds: [actor.id],
          data: { condition: 'Oni Form', size: 'Large', clumsy: 1 },
        }],
        trace: [],
      };
    },
  };
}

export function createAncestryLightToggleHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const resolveAction = (actionId: string) =>
    actionId === CRYSTAL_LUMINESCENCE
      ? { id: CRYSTAL_LUMINESCENCE, source: crystalLuminescenceSource, owns: ownsCrystalLuminescence, name: 'Crystal Luminescence' }
      : { id: RADIANT_CIRCUITRY, source: radiantCircuitrySource, owns: ownsRadiantCircuitry, name: 'Radiant Circuitry' };
  const issue = (state: readonly Combatant[], actorId: string, actionId: string): string | undefined => {
    const spec = resolveAction(actionId);
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !spec.owns(actor))
      return `${spec.name} requires an eligible owner on their own turn`;
    if (
      hasCondition(actor, 'Confused') ||
      hasCondition(actor, 'Fleeing') ||
      (hasCondition(actor, 'Raging') && !hasCondition(actor, 'Moment of Clarity')) ||
      combatActionRestrictions(actor, { id: spec.id, traits: ['concentrate', 'light'] }).length
    ) {
      return `Actor cannot use ${spec.name} right now`;
    }
    return undefined;
  };
  return {
    type: ANCESTRY_LIGHT_TOGGLE,
    validate(state, i) {
      const actionId = String(i.effect.data.actionId ?? i.action.definition.id);
      const spec = resolveAction(actionId);
      const msg = issue(state, i.action.context.actorId, actionId);
      return msg ? [{ code: 'ancestry-light-unavailable', ruleId: spec.id, source: spec.source, message: msg }] : [];
    },
    begin(state, i): RegisteredEffectResolution {
      const actionId = String(i.effect.data.actionId ?? i.action.definition.id);
      const spec = resolveAction(actionId);
      const msg = issue(state, i.action.context.actorId, actionId);
      if (msg) throw Error(msg);
      const actor = find(state, i.action.context.actorId)!;
      const active = hasCondition(actor, 'Radiant Light');
      const trogloshiUpgraded =
        spec.id === CRYSTAL_LUMINESCENCE &&
        !!actor.playerHeritage?.trim().toLowerCase().includes('trogloshi') &&
        !!ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat: 'Crystal Luminescence', sourceId: CRYSTAL_LUMINESCENCE }, ancestryDefenseRevision);
      const radius = trogloshiUpgraded ? 40 : 20;
      const condition: ConditionInstance = { name: 'Radiant Light', value: radius, sourceId: actor.id };
      return {
        status: 'continue',
        changes: [
          active
            ? { id: `${i.occurrenceId}:off`, type: 'ancestry.remove-self-condition', entityId: actor.id, source: spec.source, data: { name: 'Radiant Light' } }
            : { id: `${i.occurrenceId}:on`, type: 'ancestry.condition', entityId: actor.id, source: spec.source, data: { condition: JSON.parse(JSON.stringify(condition)) as Json } },
        ],
        events: [{
          id: `${i.occurrenceId}:light`,
          type: active ? 'condition.remove' : 'condition.apply',
          transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
          actorId: actor.id,
          actionId: spec.id,
          targetIds: [actor.id],
          data: { condition: 'Radiant Light', active: !active, brightRadiusFt: radius, dimRadiusFt: radius * 2 },
        }],
        trace: [],
      };
    },
  };
}

export function createEmitDefensiveOdorHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, targetIds: readonly string[]): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsEmitDefensiveOdor(actor))
      return 'Emit Defensive Odor requires an eligible Athamaru actor on their own turn';
    if (hasSpentAncestryDailyUse(actor.daily, 'Emit Defensive Odor'))
      return 'Emit Defensive Odor has already been used today';
    if (
      hasCondition(actor, 'Confused') ||
      hasCondition(actor, 'Fleeing') ||
      combatActionRestrictions(actor, { id: EMIT_DEFENSIVE_ODOR, traits: ['inhaled', 'poison'] }).length
    ) {
      return 'Actor cannot use Emit Defensive Odor right now';
    }
    if (targetIds.length !== 1) return 'Emit Defensive Odor requires one adjacent target';
    const target = find(state, targetIds[0]);
    if (!target || target.id === actor.id || target.defeated || target.currentHp <= 0)
      return 'Invalid Emit Defensive Odor target';
    if (creatureDistanceFt(actor, target) > 5 || checkCreatureLine(actor, target, geometry.tileMap).blocked)
      return 'Emit Defensive Odor target must be adjacent with clear line of effect';
    return undefined;
  };
  return {
    type: EMIT_DEFENSIVE_ODOR,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      return msg ? [{ code: 'emit-defensive-odor-unavailable', ruleId: EMIT_DEFENSIVE_ODOR, source: emitDefensiveOdorSource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      if (msg || !geometry) throw Error(msg ?? 'Emit Defensive Odor unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const target = find(state, i.action.context.targetIds[0])!;
      const dice = Math.floor((actor.level + 1) / 2) + 1;
      const roll = dieRollerFromRandom(random);
      let rolled = 0;
      for (let n = 0; n < dice; n++) rolled += checkedDie(roll, 6);
      const dc = actor.classDC ?? (10 + actor.level + 2);
      const traits = ['inhaled', 'poison'];
      const immune = explicitEffectTraitImmunities(target, traits, actionEffectTargeting(i.action.definition)).length > 0 ||
        !!target.immunities?.some((im) => ['inhaled', 'poison'].includes(im.trim().toLowerCase()));
      const changes: StateChange[] = [
        { id: `${i.occurrenceId}:daily`, type: 'ancestry.daily-use', entityId: actor.id, source: emitDefensiveOdorSource, data: { key: 'Emit Defensive Odor' } },
      ];
      const events: RuleEvent[] = [];
      if (!immune) {
        const natural = checkedDie(roll, 20);
        const save = resolveRolledEffectSave(target, 'fortitude', natural, dc, traits, [], actor.traits, {
          effectClock: { nowSeconds: geometry.nowSeconds },
        });
        const amount = scaleDamage(rolled, basicSaveMultiplier(save.degree));
        events.push({
          id: `${i.occurrenceId}:save`,
          type: 'check.after',
          transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
          actorId: target.id,
          actionId: EMIT_DEFENSIVE_ODOR,
          targetIds: [target.id],
          data: { kind: 'save', statistic: 'fortitude', natural, total: save.rollTotal, dc, degree: save.degree, rolled, amount },
        });
        const failed = save.degree === 'failure' || save.degree === 'criticalFailure';
        const lasting: ConditionInstance[] = !failed ? [] : [
          ...(ownsPublishedFeat(actor, 'feats:UiN0XrglcEfYtsSl', ['Ancestry']) ? [{ name: 'Sickened' as const, value: save.degree === 'criticalFailure' ? 2 : 1, sourceId: actor.id, spellDC: dc }] : []), // Noxious Odor
          ...(ownsPublishedFeat(actor, 'feats:czFQyDI8Wur7F8bO', ['Ancestry']) ? [{ name: 'Persistent Damage' as const, damageType: 'poison', damageFormula: `${Math.max(1, Math.floor((actor.level - 1) / 4) - 1)}d6`, sourceId: actor.id }] : []), // Persistent Odor
        ];
        changes.push(...lasting.map((condition, n): StateChange => ({ id: `${i.occurrenceId}:lasting:${n}`, type: 'ancestry.condition', entityId: target.id, source: emitDefensiveOdorSource, data: { condition: JSON.parse(JSON.stringify(condition)) as Json } })));
        if (amount > 0) {
          changes.push({
            id: `${i.occurrenceId}:dmg`,
            type: 'ancestry.damage',
            entityId: target.id,
            source: emitDefensiveOdorSource,
            data: { attackerId: actor.id, amount, damageType: 'poison', isCrit: save.degree === 'criticalFailure', traits },
          });
        }
      }
      return { status: 'continue', changes, events, trace: [] };
    },
  };
}

export function createSuddenTerrorHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, targetIds: readonly string[]): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsSuddenTerror(actor))
      return 'Sudden Terror requires an eligible Poppet actor on their own turn';
    if (
      hasCondition(actor, 'Confused') ||
      hasCondition(actor, 'Fleeing') ||
      (hasCondition(actor, 'Raging') && !hasCondition(actor, 'Moment of Clarity')) ||
      combatActionRestrictions(actor, { id: SUDDEN_TERROR, traits: ['concentrate', 'emotion', 'fear', 'mental', 'visual'] }).length
    ) {
      return 'Actor cannot use Sudden Terror right now';
    }
    if (targetIds.length !== 1) return 'Sudden Terror requires exactly one target';
    const target = find(state, targetIds[0]);
    if (!target || target.id === actor.id || target.defeated || target.currentHp <= 0 || !isEnemyOf(actor, target))
      return 'Invalid Sudden Terror target';
    if (creatureDistanceFt(actor, target) > 30 || checkCreatureLine(actor, target, geometry.tileMap).blocked)
      return 'Sudden Terror target must be within 30 feet with clear line of effect';
    if (actor.demoralizedTargetIds?.includes(target.id))
      return `${target.name} is temporarily immune to your Demoralize`;
    if (sourceImmunityBlocks(target, SUDDEN_TERROR_IMMUNITY, actor.id, combatImmunityClock(geometry)))
      return `${target.name} is temporarily immune to your Sudden Terror`;
    return undefined;
  };
  return {
    type: SUDDEN_TERROR,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      return msg ? [{ code: 'sudden-terror-unavailable', ruleId: SUDDEN_TERROR, source: suddenTerrorSource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      if (msg || !geometry) throw Error(msg ?? 'Sudden Terror unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const target = find(state, i.action.context.targetIds[0])!;
      const traits = ['concentrate', 'emotion', 'fear', 'mental', 'visual'];
      const hidden = unseenStateFor(actor, target) === 'hidden' || hasCondition(actor, 'Hidden');
      const mod = resolveCombatSkillCheck(
        actor,
        'intimidation',
        hidden ? [{ source: 'Sudden Terror (Hidden)', type: 'circumstance', value: 2 }] : [],
        'rolled-skill',
      ).total;
      const dc = resolveWillDefenseDC(target, 'demoralize');
      const natural = checkedDie(dieRollerFromRandom(random), 20);
      const total = natural + mod;
      const degree = evaluateCheckDegree(natural, total, dc);
      const immune = explicitEffectTraitImmunities(target, traits, actionEffectTargeting(i.action.definition)).length > 0 ||
        !!target.immunities?.some((im) => ['emotion', 'fear', 'mental', 'visual'].includes(im.trim().toLowerCase())) ||
        hasCondition(target, 'Blinded');
      const frightenedValue = immune ? 0 : degree === 'criticalSuccess' ? 2 : degree === 'success' ? (hidden ? 2 : 1) : 0;
      const clock = combatImmunityClock(geometry);
      const witnesses = state.filter(
        (c) => c.id !== actor.id && !c.defeated && c.currentHp > 0 && !hasCondition(c, 'Blinded') &&
          (c.id === target.id || !checkCreatureLine(actor, c, geometry.tileMap).blocked),
      );
      const changes: StateChange[] = [
        ...witnesses.map((w) => sourceImmunityChange(`${i.occurrenceId}:immune:${w.id}`, suddenTerrorSource, actor.id, w.id, clock)),
        // It is still a Demoralize, so the target can't be Demoralized again.
        { id: `${i.occurrenceId}:demoralized`, type: 'ancestry.demoralize-record', entityId: actor.id, source: suddenTerrorSource, data: { targetId: target.id } },
      ];
      const events: RuleEvent[] = [{
        id: `${i.occurrenceId}:check`,
        type: 'check.degree',
        transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
        actorId: actor.id,
        actionId: SUDDEN_TERROR,
        targetIds: [target.id],
        data: { kind: 'demoralize', skill: 'intimidation', natural, total, dc, degree, hidden, frightened: frightenedValue },
      }];
      if (frightenedValue > 0 && !explicitConditionImmunity(target, { name: 'Frightened', value: frightenedValue })) {
        const cond: ConditionInstance = { name: 'Frightened', value: frightenedValue, sourceId: actor.id };
        changes.push({
          id: `${i.occurrenceId}:frightened`,
          type: 'ancestry.condition',
          entityId: target.id,
          source: suddenTerrorSource,
          data: { condition: JSON.parse(JSON.stringify(cond)) as Json },
        });
      }
      return { status: 'continue', changes, events, trace: [] };
    },
  };
}

export function createTerrifyingCroakHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, targetIds: readonly string[]): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsTerrifyingCroak(actor))
      return 'Terrifying Croak requires an eligible Tripkee actor on their own turn';
    if (
      hasCondition(actor, 'Confused') ||
      hasCondition(actor, 'Fleeing') ||
      (hasCondition(actor, 'Raging') && !hasCondition(actor, 'Moment of Clarity')) ||
      combatActionRestrictions(actor, { id: TERRIFYING_CROAK, traits: ['auditory', 'concentrate', 'emotion', 'fear', 'mental'] }).length
    ) {
      return 'Actor cannot use Terrifying Croak right now';
    }
    if (targetIds.length !== 1) return 'Terrifying Croak requires exactly one target';
    const target = find(state, targetIds[0]);
    if (!target || target.id === actor.id || target.defeated || target.currentHp <= 0 || !isEnemyOf(actor, target))
      return 'Invalid Terrifying Croak target';
    if (actor.demoralizedTargetIds?.includes(target.id))
      return `${target.name} is temporarily immune to your Demoralize`;
    if (creatureDistanceFt(actor, target) > 30 || checkCreatureLine(actor, target, geometry.tileMap).blocked)
      return 'Terrifying Croak target must be within 30 feet with clear line of effect';
    return undefined;
  };
  return {
    type: TERRIFYING_CROAK,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      return msg ? [{ code: 'terrifying-croak-unavailable', ruleId: TERRIFYING_CROAK, source: terrifyingCroakSource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      if (msg || !geometry) throw Error(msg ?? 'Terrifying Croak unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const target = find(state, i.action.context.targetIds[0])!;
      const traits = ['auditory', 'concentrate', 'emotion', 'fear', 'mental'];
      const mod = resolveCombatSkillCheck(actor, 'intimidation', [], 'rolled-skill').total;
      const dc = resolveWillDefenseDC(target, 'demoralize');
      const natural = checkedDie(dieRollerFromRandom(random), 20);
      const total = natural + mod;
      const degree = evaluateCheckDegree(natural, total, dc);
      const immune = explicitEffectTraitImmunities(target, traits, actionEffectTargeting(i.action.definition)).length > 0 ||
        !!target.immunities?.some((im) => ['auditory', 'emotion', 'fear', 'mental'].includes(im.trim().toLowerCase())) ||
        hasCondition(target, 'Deafened');
      const frightenedValue = immune ? 0 : degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0;
      const changes: StateChange[] = [
        { id: `${i.occurrenceId}:immune`, type: 'ancestry.demoralize-record', entityId: actor.id, source: terrifyingCroakSource, data: { targetId: target.id } },
      ];
      const events: RuleEvent[] = [{
        id: `${i.occurrenceId}:check`,
        type: 'check.degree',
        transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
        actorId: actor.id,
        actionId: TERRIFYING_CROAK,
        targetIds: [target.id],
        data: { kind: 'demoralize', skill: 'intimidation', natural, total, dc, degree, frightened: frightenedValue },
      }];
      if (frightenedValue > 0 && !explicitConditionImmunity(target, { name: 'Frightened', value: frightenedValue })) {
        const frightened: ConditionInstance = { name: 'Frightened', value: frightenedValue, sourceId: actor.id };
        const croakFloor: ConditionInstance = { name: 'Terrifying Croak', durationRounds: 1, expiresOnId: actor.id, expiresAt: 'start', sourceId: actor.id };
        changes.push(
          { id: `${i.occurrenceId}:frightened`, type: 'ancestry.condition', entityId: target.id, source: terrifyingCroakSource, data: { condition: JSON.parse(JSON.stringify(frightened)) as Json } },
          { id: `${i.occurrenceId}:floor`, type: 'ancestry.condition', entityId: target.id, source: terrifyingCroakSource, data: { condition: JSON.parse(JSON.stringify(croakFloor)) as Json } },
        );
      }
      return { status: 'continue', changes, events, trace: [] };
    },
  };
}

export function createPlayDeadHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsPlayDead(actor))
      return 'Play Dead requires an eligible Skeleton actor on their own turn';
    if (hasCondition(actor, 'Confused') || hasCondition(actor, 'Fleeing'))
      return 'Actor cannot use Play Dead right now';
    return undefined;
  };
  return {
    type: PLAY_DEAD,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId);
      return msg ? [{ code: 'play-dead-unavailable', ruleId: PLAY_DEAD, source: playDeadSource, message: msg }] : [];
    },
    begin(state, i): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId);
      if (msg) throw Error(msg);
      const actor = find(state, i.action.context.actorId)!;
      const deceptionDc = 10 + resolveCombatSkillCheck(actor, 'deception', [], 'rolled-skill').total;
      const prone: ConditionInstance = { name: 'Prone', sourceId: actor.id };
      const playingDead: ConditionInstance = { name: 'Playing Dead', value: deceptionDc, sourceId: actor.id };
      return {
        status: 'continue',
        changes: [
          { id: `${i.occurrenceId}:prone`, type: 'ancestry.condition', entityId: actor.id, source: playDeadSource, data: { condition: JSON.parse(JSON.stringify(prone)) as Json } },
          { id: `${i.occurrenceId}:dead`, type: 'ancestry.condition', entityId: actor.id, source: playDeadSource, data: { condition: JSON.parse(JSON.stringify(playingDead)) as Json } },
        ],
        events: [{
          id: `${i.occurrenceId}:dead`,
          type: 'condition.apply',
          transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
          actorId: actor.id,
          actionId: PLAY_DEAD,
          targetIds: [actor.id],
          data: { condition: 'Playing Dead', deceptionDc },
        }],
        trace: [],
      };
    },
  };
}

export function createDecomposeHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsDecompose(actor))
      return 'Decompose requires an eligible Ardande Moldersoul actor on their own turn';
    if (hasSpentAncestryDailyUse(actor.daily, 'Decompose'))
      return 'Decompose has already been used today';
    if (
      hasCondition(actor, 'Confused') ||
      hasCondition(actor, 'Fleeing') ||
      combatActionRestrictions(actor, { id: DECOMPOSE, traits: ['primal', 'void'] }).length
    ) {
      return 'Actor cannot use Decompose right now';
    }
    return undefined;
  };
  return {
    type: DECOMPOSE,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId);
      return msg ? [{ code: 'decompose-unavailable', ruleId: DECOMPOSE, source: decomposeSource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId);
      if (msg || !geometry) throw Error(msg ?? 'Decompose unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const roll = dieRollerFromRandom(random);
      const rolled = checkedDie(roll, 6);
      const spellDcs = (actor.spellcasters ?? []).map((s) => s.spellDC).filter((n) => Number.isFinite(n));
      const dc = Math.max(actor.classDC ?? (10 + actor.level + 2), ...spellDcs);
      const traits = ['primal', 'void'];
      const targets = state.filter(
        (c) => c.id !== actor.id && !c.defeated && c.currentHp > 0 &&
          isNear(actor, c,5) &&
          !checkCreatureLine(actor, c, geometry.tileMap).blocked &&
          !!c.traits?.some((t) => ['plant', 'wood'].includes(t.trim().toLowerCase())),
      );
      const changes: StateChange[] = [
        { id: `${i.occurrenceId}:daily`, type: 'ancestry.daily-use', entityId: actor.id, source: decomposeSource, data: { key: 'Decompose' } },
      ];
      const events: RuleEvent[] = [];
      for (const target of targets) {
        const immune = explicitEffectTraitImmunities(target, traits, actionEffectTargeting(i.action.definition)).length > 0 ||
          !!target.immunities?.some((im) => im.trim().toLowerCase() === 'void');
        if (immune) continue;
        const natural = checkedDie(roll, 20);
        const save = resolveRolledEffectSave(target, 'fortitude', natural, dc, traits, [], actor.traits, {
          effectClock: { nowSeconds: geometry.nowSeconds },
        });
        const amount = scaleDamage(rolled, basicSaveMultiplier(save.degree));
        events.push({
          id: `${i.occurrenceId}:save:${target.id}`,
          type: 'check.after',
          transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
          actorId: target.id,
          actionId: DECOMPOSE,
          targetIds: [target.id],
          data: { kind: 'save', statistic: 'fortitude', natural, total: save.rollTotal, dc, degree: save.degree, rolled, amount },
        });
        if (amount > 0) {
          changes.push({
            id: `${i.occurrenceId}:dmg:${target.id}`,
            type: 'ancestry.damage',
            entityId: target.id,
            source: decomposeSource,
            data: { attackerId: actor.id, amount, damageType: 'void', isCrit: save.degree === 'criticalFailure', traits },
          });
        }
      }
      return { status: 'continue', changes, events, trace: [] };
    },
  };
}

export function createAskTheBonesHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, targetIds: readonly string[]): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAskTheBones(actor))
      return 'Ask the Bones requires an eligible Kholo actor on their own turn';
    if (hasSpentAncestryDailyUse(actor.daily, 'Ask the Bones'))
      return 'Ask the Bones has already been used today';
    if (
      hasCondition(actor, 'Confused') ||
      hasCondition(actor, 'Fleeing') ||
      (hasCondition(actor, 'Raging') && !hasCondition(actor, 'Moment of Clarity')) ||
      combatActionRestrictions(actor, { id: ASK_THE_BONES, traits: ['concentrate', 'secret'] }).length
    ) {
      return 'Actor cannot use Ask the Bones right now';
    }
    if (targetIds.length !== 1) return 'Ask the Bones requires one target';
    const target = find(state, targetIds[0]);
    if (!target || target.id === actor.id || target.defeated) return 'Invalid Ask the Bones target';
    if (!bestKnowledgeSkillForActor(actor)) return 'Actor has no Recall Knowledge skill modifier';
    return undefined;
  };
  return {
    type: ASK_THE_BONES,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      return msg ? [{ code: 'ask-the-bones-unavailable', ruleId: ASK_THE_BONES, source: askTheBonesSource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      if (msg) throw Error(msg);
      const actor = find(state, i.action.context.actorId)!;
      const target = find(state, i.action.context.targetIds[0])!;
      const best = bestKnowledgeSkillForActor(actor)!;
      const bonus = i.action.context.facts['askTheBones.knowledgeable'] === true ? 1 : 0;
      const natural = checkedDie(dieRollerFromRandom(random), 20);
      const dc = 14 + Math.max(0, target.level);
      const total = natural + best.modifier + bonus;
      const degree = evaluateCheckDegree(natural, total, dc);
      return {
        status: 'continue',
        changes: [
          { id: `${i.occurrenceId}:daily`, type: 'ancestry.daily-use', entityId: actor.id, source: askTheBonesSource, data: { key: 'Ask the Bones' } },
        ],
        events: [{
          id: `${i.occurrenceId}:recall`,
          type: 'check.degree',
          transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
          actorId: actor.id,
          actionId: ASK_THE_BONES,
          targetIds: [target.id],
          data: { kind: 'recall-knowledge', skill: best.skill, secret: true, natural, total, dc, degree, bonus },
        }],
        trace: [],
      };
    },
  };
}

export function createDanceOfTheMousedeerHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, targetIds: readonly string[]): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsDanceOfTheMousedeer(actor))
      return 'Dance of the Mousedeer requires an eligible Wayang actor on their own turn';
    if (
      hasCondition(actor, 'Confused') ||
      hasCondition(actor, 'Fleeing') ||
      combatActionRestrictions(actor, { id: DANCE_OF_THE_MOUSEDEER, traits: ['illusion', 'occult', 'shadow', 'visual'] }).length
    ) {
      return 'Actor cannot use Dance of the Mousedeer right now';
    }
    const unique = [...new Set(targetIds)];
    const limit = goblinSongMaxTargets(actor);
    if (!unique.length || unique.length !== targetIds.length || unique.length > limit)
      return `Dance of the Mousedeer targets 1 to ${limit} distinct enem${limit === 1 ? 'y' : 'ies'}`;
    for (const tid of unique) {
      const target = find(state, tid);
      if (!target || target.id === actor.id || target.defeated || target.currentHp <= 0 || !isEnemyOf(actor, target))
        return 'Invalid Dance of the Mousedeer target';
      if (creatureDistanceFt(actor, target) > 30 || checkCreatureLine(actor, target, geometry.tileMap).blocked)
        return 'Dance of the Mousedeer target must be within 30 feet with clear line of effect';
      if (sourceImmunityBlocks(target, DANCE_OF_THE_MOUSEDEER_IMMUNITY, actor.id, combatImmunityClock(geometry)))
        return `${target.name} is temporarily immune to your Dance of the Mousedeer`;
    }
    return undefined;
  };
  return {
    type: DANCE_OF_THE_MOUSEDEER,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      return msg ? [{ code: 'dance-of-the-mousedeer-unavailable', ruleId: DANCE_OF_THE_MOUSEDEER, source: danceOfTheMousedeerSource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      if (msg || !geometry) throw Error(msg ?? 'Dance of the Mousedeer unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const mod = resolveCombatSkillCheck(actor, 'performance', [], 'rolled-skill').total;
      const natural = checkedDie(dieRollerFromRandom(random), 20);
      const total = natural + mod;
      const clock = combatImmunityClock(geometry);
      const traits = ['illusion', 'occult', 'shadow', 'visual'];
      const changes: StateChange[] = [];
      const events: RuleEvent[] = [];
      for (const tid of i.action.context.targetIds) {
        const target = find(state, tid)!;
        const dc = 10 + target.perception;
        const degree = evaluateCheckDegree(natural, total, dc);
        const immune = explicitEffectTraitImmunities(target, traits, actionEffectTargeting(i.action.definition)).length > 0 ||
          !!target.immunities?.some((im) => ['illusion', 'visual'].includes(im.trim().toLowerCase())) ||
          hasCondition(target, 'Blinded');
        events.push({
          id: `${i.occurrenceId}:check:${target.id}`,
          type: 'check.degree',
          transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
          actorId: actor.id,
          actionId: DANCE_OF_THE_MOUSEDEER,
          targetIds: [target.id],
          data: { kind: 'dance-of-the-mousedeer', skill: 'performance', natural, total, dc, degree },
        });
        if (!immune && (degree === 'success' || degree === 'criticalSuccess')) {
          const coverValue = degree === 'criticalSuccess' ? 4 : 2;
          const cond: ConditionInstance = {
            name: 'Dance of the Mousedeer',
            value: coverValue,
            vsId: target.id,
            durationRounds: 1,
            expiresOnId: actor.id,
            expiresAt: 'start',
            sourceId: actor.id,
          };
          changes.push({
            id: `${i.occurrenceId}:cover:${target.id}`,
            type: 'ancestry.condition',
            entityId: actor.id,
            source: danceOfTheMousedeerSource,
            data: { condition: JSON.parse(JSON.stringify(cond)) as Json },
          });
        } else if (degree === 'criticalFailure') {
          changes.push(sourceImmunityChange(`${i.occurrenceId}:immune:${target.id}`, danceOfTheMousedeerSource, actor.id, target.id, clock));
        }
      }
      return { status: 'continue', changes, events, trace: [] };
    },
  };
}

/** Shut off toggled ancestry light on Unconscious and end Dance of the Mousedeer / Playing Dead when broken. */
export function reconcileAncestryConditions(prev: readonly Combatant[], next: Combatant[]): Combatant[] {
  const before = new Map(prev.map((c) => [c.id, c]));
  return next.map((c) => {
    const old = before.get(c.id);
    let conds = c.conditions;
    const unconscious = hasCondition(c, 'Unconscious');
    const moved = !!old && (old.x !== c.x || old.y !== c.y || old.zFt !== c.zFt);
    const attacked = !!old && (c.attacksThisTurn ?? 0) > (old.attacksThisTurn ?? 0);
    if (unconscious && conds.some((k) => k.name === 'Radiant Light')) {
      conds = conds.filter((k) => k.name !== 'Radiant Light');
    }
    if ((unconscious || moved || attacked) && conds.some((k) => k.name === 'Dance of the Mousedeer')) {
      conds = conds.filter((k) => k.name !== 'Dance of the Mousedeer');
    }
    if ((moved || attacked) && conds.some((k) => k.name === 'Playing Dead')) {
      conds = conds.filter((k) => k.name !== 'Playing Dead');
    }
    return conds === c.conditions ? c : { ...c, conditions: conds };
  });
}

function howlingAspectWeapons(actor: Combatant): WeaponAttack[] {
  const existingUnarmed = actor.weapons.find((w) => w.weaponCategory === 'unarmed' || w.traits.some((t) => t.toLowerCase() === 'unarmed'));
  const strMod = actor.playerAttributes?.str ?? 0;
  const dexMod = actor.playerAttributes?.dex ?? 0;
  const baseAttack = existingUnarmed?.attackBonus ?? (actor.level + (actor.attackProfRank ?? 2) + Math.max(strMod, dexMod));
  const baseDamage = existingUnarmed?.damageBonus ?? strMod;
  const granted: WeaponAttack[] = [
    {
      id: 'howling-aspect-tusks',
      name: 'Tusks',
      group: 'brawling',
      weaponCategory: 'unarmed',
      attackBonus: baseAttack,
      damageDice: 1,
      damageDie: 6,
      damageBonus: baseDamage,
      damageType: 'piercing',
      propertyRunes: [],
      isRanged: false,
      reachFt: 5,
      reload: 0,
      handsRequired: 0,
      traits: ['finesse', 'unarmed'],
    },
    {
      id: 'howling-aspect-flame-hair',
      name: 'Flame-Hair',
      group: 'brawling',
      weaponCategory: 'unarmed',
      attackBonus: baseAttack,
      damageDice: 1,
      damageDie: 4,
      damageBonus: baseDamage,
      damageType: 'fire',
      propertyRunes: [],
      isRanged: false,
      reachFt: 5,
      reload: 0,
      handsRequired: 0,
      traits: ['agile', 'finesse', 'unarmed'],
    },
  ];
  const keep = actor.weapons.filter((w) => w.id !== 'howling-aspect-tusks' && w.id !== 'howling-aspect-flame-hair');
  return [...keep, ...granted];
}

export function applyAncestryActionChange(
  state: readonly Combatant[],
  change: StateChange,
  regeneration?: RegenerationDamageAuthority,
  geometry?: StrikeGeometry,
): Combatant[] {
  const d = change.data;
  if(change.type==='ancestry.skill-attack-map'){
    const actor=state.find(c=>c.id===change.entityId);
    if(!actor||!ownsDirtyTrick(actor)||change.source.id!==dirtyTrickBinding.definition.source.id||Object.keys(d).length)throw Error('Unbound skill attack MAP');
    const debit=planCombatActionDebit(state,actor.id,0,1,DIRTY_TRICK);
    if(!debit)throw Error('Invalid skill attack MAP owner');
    return applyCombatActionDebit(state,debit);
  }
  if (change.type === 'ancestry.squawk') {
    if (typeof d.targetId !== 'string' || typeof d.encounterId !== 'string') throw Error('Invalid Squawk! receipt');
    return settleSquawk(state, change.entityId, d.targetId, change.id, { encounterId: d.encounterId, ...(typeof d.nowSeconds === 'number' ? { nowSeconds: d.nowSeconds } : {}) });
  }
  if (change.type === 'ancestry.consume-guidance') {
    return state.map((c) => (c.id === change.entityId ? { ...c, conditions: consumeSkillGuidance(c.conditions) } : c));
  }
  if(change.type==='ancestry.prepared-skill-aid'||change.type==='ancestry.consume-cooperation'){
    const actor=state.find(c=>c.id===change.entityId),target=state.find(c=>c.id===d.targetId&&!c.defeated);
    const skill=ALL_SKILLS.find(s=>s.key===d.skill)?.key;
    if(!actor||!target||!skill||typeof d.action!=='string'||!d.action)throw Error('Invalid skill cooperation receipt');
    if(change.type==='ancestry.consume-cooperation')return state.map(c=>c.id===actor.id?{...c,conditions:consumeCriticalCooperation(c,target.id,d.action as string,skill)}:c);
    const helped=state.find(c=>c.id===d.helpedId);
    const natural=d.natural;
    if(!helped||target.id===helped.id||natural!==null&&(typeof natural!=='number'||!Number.isSafeInteger(natural)||natural<1||natural>20))throw Error('Invalid prepared skill Aid evidence');
    const plan=planPreparedAid(state,helped,()=>{if(typeof natural!=='number')throw Error('Missing Aid die');return natural;},skill);
    if(!plan||plan.aider.id!==actor.id||plan.natural!==natural||plan.degree!==d.degree)throw Error('Invalid prepared skill Aid source');
    const next=settlePreparedAid(state,helped.id,actor.id,skill,{task:{targetId:target.id,action:d.action},degree:plan.degree},plan.bravado?plan.degree:undefined);
    if(!next)throw Error('Prepared skill Aid unavailable');
    return next;
  }
  if(change.type==='ancestry.remove-self-condition'){
    if(typeof d.name!=='string'||d.targetId!==undefined&&typeof d.targetId!=='string')throw Error('Missing self condition identity');
    // Laid by another creature, and gone with the check it was rolled for.
    if(d.name==='Ill Omen')return state.map(c=>c.id===change.entityId?spendCheckMisfortune(c):c);
    return state.map(c=>c.id===change.entityId?{...c,conditions:c.conditions.filter(k=>!(k.name===d.name&&k.sourceId===c.id&&(d.targetId===undefined||k.vsId===d.targetId)))}:c);
  }
  if(change.type==='ancestry.skill-condition-reduction'){
    const binding=[...defenseBindings.values()].find(b=>b.definition.source.id===change.source.id);
    const policy=binding?.definition.effects[0]?.data as unknown as SkillDefensePolicy|undefined;
    const reduction=policy?.conditionReduction;
    if(!reduction||Object.keys(d).length!==2||d.name!==reduction.name||typeof d.amount!=='number'||![reduction.success,reduction.criticalSuccess].includes(d.amount)||!state.some(c=>c.id===change.entityId))throw Error('Unbound skill condition reduction');
    return state.map(c=>c.id===change.entityId?{...c,conditions:reduceLiveCondition(c.conditions,reduction.name,d.amount as number,c)}:c);
  }
  if (change.type === 'ancestry.condition') {
    const condition = d.condition as unknown as ConditionInstance;
    if (!condition?.name) throw Error('Missing ancestry condition');
    const given=settleCombatConditionGrants(state,change.entityId,[condition]);
    return typeof d.checkDC==='number'?markToppled(state,given,change.entityId,d.checkDC):given;
  }
  if (change.type === 'ancestry.demoralize-record') {
    if (typeof d.targetId !== 'string') throw Error('Missing demoralize target');
    return state.map((c) => (c.id === change.entityId ? { ...c, demoralizedTargetIds: [...new Set([...(c.demoralizedTargetIds ?? []), d.targetId as string])] } : c));
  }
  if (change.type === 'ancestry.damage') {
    const amount = d.amount;
    const damageType = d.damageType;
    if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 1 || typeof damageType !== 'string')
      throw Error('Invalid ancestry damage receipt');
    return applyCombatDamage(
      [...state],
      {
        targetId: change.entityId,
        rawDamage: amount,
        damageType,
        isCrit: d.isCrit === true,
        extra: {
          attackerId: typeof d.attackerId === 'string' ? d.attackerId : undefined,
          damageSource: {directEffectTraits: Array.isArray(d.traits) ? d.traits.filter((t): t is string => typeof t === 'string') : undefined},
        },
      },
      geometry?.turnOwnerId,
      () => 10,
      regeneration,
    ).state;
  }
  if (change.type === 'ancestry.howling-aspect') {
    return state.map((c) => (c.id === change.entityId ? { ...c, weapons: howlingAspectWeapons(c) } : c));
  }
  if (change.type === 'ancestry.oni-form') {
    return state.map((c) => (c.id === change.entityId ? { ...c, size: 'Large' } : c));
  }
  if (change.type === 'ancestry.scamper-start' || change.type === 'ancestry.scamper-end') {
    const actor=state.find(c=>c.id===change.entityId);
    if(change.source.id===monsterScamperSource.id&&(!actor||!ownsMonsterScamper(actor)))throw Error('Unbound monster Scamper mutation');
  }
  if (change.type === 'ancestry.scamper-start') {
    return settleCombatConditionGrants(state,change.entityId,[{name:'Scamper',value:5,durationRounds:1,expiresOnId:change.entityId,expiresAt:'end'}]);
  }
  if (change.type === 'ancestry.daily-use') {
    const key = d.key;
    if (!isAncestryDailyUse(key)) throw Error('Missing ancestry daily use key');
    return state.map((c) => (c.id === change.entityId ? { ...c, daily: spendAncestryDailyUse(c.daily, key) } : c));
  }
  if (change.type === 'ancestry.scamper-end') {
    return state.map((c) => (c.id === change.entityId ? { ...c, conditions: removeCondition(c.conditions, 'Scamper') } : c));
  }
  throw Error('Unknown ancestry action change ' + change.type);
}
