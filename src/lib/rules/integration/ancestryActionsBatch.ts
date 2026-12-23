import type { Combatant, ConditionInstance, GridTile, WeaponAttack } from '../../../types/pf2e';
import type { ActionDefinition, ActionRequest, EventResolution, RuleEvent, Json, RuleSource, StateChange } from '../core/contracts';
import type { EffectHandler, RegisteredEffectResolution } from '../core/effectRegistry';
import { hasCondition } from '../combat/conditionState';
import { creatureDistanceFt, getTileElevationFt } from '../combat/gridGeometry';
import { maneuverDefenseDC, resolveAthleticsDefenseDC, resolveCombatSkillCheck, resolveRolledEffectSave } from '../combat/statistics';
import { combatActionRestrictions } from './combatConditionProjection';
import { explicitEffectTraitImmunities } from './creatureImmunity';
import { PEARL_DRAGONET_BREATH_IMMUNITY, combatImmunityClock, sourceImmunityBlocks, sourceImmunityChange } from './combatSourceImmunity';
import { basicSaveMultiplier, scaleDamage } from '../resolution/damage';
import { checkedDie, dieRollerFromRandom, evaluateCheckDegree } from '../resolution/checks';
import { abilityResourceIssue, spendAbilityResource, type AbilityFrequency } from './abilityResources';
import { ownedFixedAncestrySource } from '../../ancestryAcquisition';
import { matchesAncestryFeat } from '../../ancestryFeatSlots';
import { hasSpentAncestryDailyUse, type AncestryDailyUse } from '../../ancestryReactions';
import { applyCombatDamage, type RegenerationDamageAuthority } from './combatDamage';
import { getEffectiveAC } from '../combat/armorClass';
import { effectiveCombatSkillRank } from './temporaryMutagenSkills';
import type { StrikeGeometry } from './atomicStrike';

const rev = '7d3884d3ef447afbb4434ec4d0802cceaa615ac7';

export const DRAGONET_BREATH = 'feats:RaqjaXp2miOq4Bis';
export const KOBOLD_BREATH = 'feats:PPUNMjRLQYnmwQvF';
export const PERFECT_DIVE = 'feats:MbvPuMVy2VhftJgd';
export const ONE_TOED_HOP = 'feats:fD3RSV9nIkJsW6lD';
export const PHANTOM_VISAGE = 'feats:RFzYrKP3eR3WG6hV';
export const MORTAL_SHAPE = 'feats:cf8F3SWvkxS8lH64';
export const CRITTER_SHAPE = 'feats:F6C25qZ9UNYPw7pj';
export const QUICK_SHAPE = 'feats:DmcJtpMBSh3R5MHI';
export const CRAWLING_FORM = 'feats:eQl4yt4oZp8U0Sfr';
export const DIG_QUICKLY = 'feats:PsLne80WUsD4IFa6';
export const INTERNAL_COMPARTMENT_STRIKE = 'feats:upMcjxPDgNOLuu7N';
export const BUSHWHACK = 'feats:3qBGxQSIC9ccJnKy';
export const CLANS_EDGE = 'feats:X7wFUWjYjYhzpejU';
export const INVENTIVE_OFFENSIVE = 'feats:SrSYEHqOLXWuj65e';
export const SCAMPERING_SABOTAGE = 'feats:RNnqhhMLPBFVeIyx';
export const SAOC_ASTROLOGY = 'feats:csoGdGuWasEw3boD';
export const LIGHTNING_TONGUE = 'feats:qzalwa2Ze3dIqIrA';
export const FRIENDLY_NUDGE = 'feats:8PmPjoqqbOzvUmO2';
export const ANCESTRAL_RECOLLECTION = 'feats:YFHZi0Yqv9IMBVfZ';

const src = (id: string, name: string): RuleSource => ({ id, kind: 'feat', name });
const dragonetBreathSource = src(DRAGONET_BREATH, 'Dragonet Breath');
const koboldBreathSource = src(KOBOLD_BREATH, 'Kobold Breath');
const perfectDiveSource = src(PERFECT_DIVE, 'Perfect Dive');
const oneToedHopSource = src(ONE_TOED_HOP, 'One-Toed Hop');
const phantomVisageSource = src(PHANTOM_VISAGE, 'Phantom Visage');
const mortalShapeSource = src(MORTAL_SHAPE, 'Mortal Shape');
const critterShapeSource = src(CRITTER_SHAPE, 'Critter Shape');
const quickShapeSource = src(QUICK_SHAPE, 'Quick Shape');
const crawlingFormSource = src(CRAWLING_FORM, 'Crawling Form');
const digQuicklySource = src(DIG_QUICKLY, 'Dig Quickly');
const internalCompartmentSource = src(INTERNAL_COMPARTMENT_STRIKE, 'Internal Compartment');
const bushwhackSource = src(BUSHWHACK, 'Bushwhack');
const clansEdgeSource = src(CLANS_EDGE, "Clan's Edge");
const inventiveOffensiveSource = src(INVENTIVE_OFFENSIVE, 'Inventive Offensive');
const scamperingSabotageSource = src(SCAMPERING_SABOTAGE, 'Scampering Sabotage');
const saocAstrologySource = src(SAOC_ASTROLOGY, 'Saoc Astrology');
const lightningTongueSource = src(LIGHTNING_TONGUE, 'Lightning Tongue');
const friendlyNudgeSource = src(FRIENDLY_NUDGE, 'Friendly Nudge');
const ancestralRecollectionSource = src(ANCESTRAL_RECOLLECTION, 'Inherit the Dreaming Heirloom');

export const dragonetBreathDefinition: ActionDefinition = {
  id: DRAGONET_BREATH,
  source: dragonetBreathSource,
  automation: 'automated',
  traits: { action: [] },
  costs: [{ id: DRAGONET_BREATH + ':action', resource: 'actions', amount: 2 }],
  target: { min: 0, max: 12, kind: 'creature' },
  effects: [{ id: DRAGONET_BREATH + ':effect', type: DRAGONET_BREATH, data: {} }],
};
export function dragonetBreathRequest(
  id: string,
  actorId: string,
  targetIds: readonly string[],
  opts?: { luckMode?: 'good' | 'bad'; underwater?: boolean },
): ActionRequest {
  return { id, actorId, actionId: DRAGONET_BREATH, targetIds: [...targetIds], ...(opts ? { choices: opts as Record<string, Json> } : {}) };
}

export const koboldBreathDefinition: ActionDefinition = {
  id: KOBOLD_BREATH,
  source: koboldBreathSource,
  automation: 'automated',
  traits: { action: [{ id: 'magical' }] },
  costs: [{ id: KOBOLD_BREATH + ':action', resource: 'actions', amount: 2 }],
  target: { min: 0, max: 12, kind: 'creature' },
  effects: [{ id: KOBOLD_BREATH + ':effect', type: KOBOLD_BREATH, data: {} }],
};
export function koboldBreathRequest(id: string, actorId: string, targetIds: readonly string[]): ActionRequest {
  return { id, actorId, actionId: KOBOLD_BREATH, targetIds: [...targetIds] };
}

export const perfectDiveDefinition: ActionDefinition = {
  id: PERFECT_DIVE,
  source: perfectDiveSource,
  automation: 'automated',
  traits: { action: [{ id: 'move' }] },
  costs: [{ id: PERFECT_DIVE + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: PERFECT_DIVE + ':effect', type: PERFECT_DIVE, data: {} }],
};
export function perfectDiveRequest(id: string, actorId: string, x: number, y: number): ActionRequest {
  return { id, actorId, actionId: PERFECT_DIVE, targetIds: [], choices: { x, y } };
}

export const oneToedHopDefinition: ActionDefinition = {
  id: ONE_TOED_HOP,
  source: oneToedHopSource,
  automation: 'automated',
  traits: { action: [] },
  costs: [{ id: ONE_TOED_HOP + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: ONE_TOED_HOP + ':effect', type: ONE_TOED_HOP, data: {} }],
};
export function oneToedHopRequest(id: string, actorId: string, x: number, y: number): ActionRequest {
  return { id, actorId, actionId: ONE_TOED_HOP, targetIds: [], choices: { x, y } };
}

export const phantomVisageDefinition: ActionDefinition = {
  id: PHANTOM_VISAGE,
  source: phantomVisageSource,
  automation: 'automated',
  traits: { action: [{ id: 'illusion' }, { id: 'occult' }, { id: 'visual' }] },
  costs: [{ id: PHANTOM_VISAGE + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: PHANTOM_VISAGE + ':effect', type: PHANTOM_VISAGE, data: {} }],
};
export function phantomVisageRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: PHANTOM_VISAGE, targetIds: [] };
}

export const mortalShapeDefinition: ActionDefinition = {
  id: MORTAL_SHAPE,
  source: mortalShapeSource,
  automation: 'automated',
  traits: { action: [{ id: 'concentrate' }, { id: 'polymorph' }, { id: 'primal' }] },
  costs: [{ id: MORTAL_SHAPE + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: MORTAL_SHAPE + ':effect', type: MORTAL_SHAPE, data: {} }],
};
export function mortalShapeRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: MORTAL_SHAPE, targetIds: [] };
}

export const critterShapeDefinition: ActionDefinition = {
  id: CRITTER_SHAPE,
  source: critterShapeSource,
  automation: 'automated',
  traits: { action: [{ id: 'concentrate' }, { id: 'polymorph' }, { id: 'primal' }] },
  costs: [{ id: CRITTER_SHAPE + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: CRITTER_SHAPE + ':effect', type: CRITTER_SHAPE, data: {} }],
};
export function critterShapeRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: CRITTER_SHAPE, targetIds: [] };
}

export const quickShapeDefinition: ActionDefinition = {
  id: QUICK_SHAPE,
  source: quickShapeSource,
  automation: 'automated',
  traits: { action: [] },
  costs: [],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: QUICK_SHAPE + ':effect', type: QUICK_SHAPE, data: {} }],
};
export function quickShapeRequest(id: string, actorId: string, form: 'hybrid' | 'critter' = 'hybrid'): ActionRequest {
  return { id, actorId, actionId: QUICK_SHAPE, targetIds: [], choices: { form } };
}

export const crawlingFormDefinition: ActionDefinition = {
  id: CRAWLING_FORM,
  source: crawlingFormSource,
  automation: 'automated',
  traits: { action: [{ id: 'concentrate' }, { id: 'polymorph' }, { id: 'primal' }] },
  costs: [{ id: CRAWLING_FORM + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: CRAWLING_FORM + ':effect', type: CRAWLING_FORM, data: {} }],
};
export function crawlingFormRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: CRAWLING_FORM, targetIds: [] };
}

export const digQuicklyDefinition: ActionDefinition = {
  id: DIG_QUICKLY,
  source: digQuicklySource,
  automation: 'automated',
  traits: { action: [{ id: 'manipulate' }] },
  costs: [{ id: DIG_QUICKLY + ':action', resource: 'actions', amount: 2 }],
  target: { min: 0, max: 12, kind: 'creature' },
  effects: [{ id: DIG_QUICKLY + ':effect', type: DIG_QUICKLY, data: {} }],
};
export function digQuicklyRequest(id: string, actorId: string, coneTargetIds: readonly string[] = []): ActionRequest {
  return { id, actorId, actionId: DIG_QUICKLY, targetIds: [...coneTargetIds] };
}

export const internalCompartmentStrikeDefinition: ActionDefinition = {
  id: INTERNAL_COMPARTMENT_STRIKE,
  source: internalCompartmentSource,
  automation: 'automated',
  traits: { action: [{ id: 'attack' }, { id: 'manipulate' }] },
  costs: [{ id: INTERNAL_COMPARTMENT_STRIKE + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 1, kind: 'creature' },
  effects: [{ id: INTERNAL_COMPARTMENT_STRIKE + ':effect', type: INTERNAL_COMPARTMENT_STRIKE, data: {} }],
};
export function internalCompartmentStrikeRequest(id: string, actorId: string, targetId: string, weaponId: string): ActionRequest {
  return { id, actorId, actionId: INTERNAL_COMPARTMENT_STRIKE, targetIds: [targetId], choices: { weaponId } };
}

export const bushwhackDefinition: ActionDefinition = {
  id: BUSHWHACK,
  source: bushwhackSource,
  automation: 'automated',
  traits: { action: [{ id: 'attack' }, { id: 'move' }] },
  costs: [{ id: BUSHWHACK + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 1, kind: 'creature' },
  effects: [{ id: BUSHWHACK + ':effect', type: BUSHWHACK, data: {} }],
};
export function bushwhackRequest(id: string, actorId: string, targetId: string, x: number, y: number): ActionRequest {
  return { id, actorId, actionId: BUSHWHACK, targetIds: [targetId], choices: { x, y } };
}

export const clansEdgeDefinition: ActionDefinition = {
  id: CLANS_EDGE,
  source: clansEdgeSource,
  automation: 'automated',
  traits: { action: [{ id: 'attack' }] },
  costs: [{ id: CLANS_EDGE + ':action', resource: 'actions', amount: 2 }],
  target: { min: 2, max: 2, kind: 'creature' },
  effects: [{ id: CLANS_EDGE + ':effect', type: CLANS_EDGE, data: {} }],
};
export function clansEdgeRequest(id: string, actorId: string, targetIds: readonly [string, string], weaponId?: string): ActionRequest {
  return { id, actorId, actionId: CLANS_EDGE, targetIds: [...targetIds], ...(weaponId ? { choices: { weaponId } } : {}) };
}

export const INVENTIVE_OFFENSIVE_TRAITS = ['deadly d6', 'disarm', 'nonlethal', 'shove', 'trip', 'versatile b', 'versatile p', 'versatile s'] as const;
export type InventiveOffensiveTrait = typeof INVENTIVE_OFFENSIVE_TRAITS[number];

export const inventiveOffensiveDefinition: ActionDefinition = {
  id: INVENTIVE_OFFENSIVE,
  source: inventiveOffensiveSource,
  automation: 'automated',
  traits: { action: [{ id: 'manipulate' }] },
  costs: [{ id: INVENTIVE_OFFENSIVE + ':action', resource: 'actions', amount: 3 }],
  exceptions: [{
    id: INVENTIVE_OFFENSIVE + ':expert-cost',
    source: inventiveOffensiveSource,
    domain: 'cost',
    targetRuleId: INVENTIVE_OFFENSIVE + ':action',
    priority: 1,
    predicate: { fact: 'batch.inventiveExpert', equals: true },
    operation: { type: 'replace', value: 2 },
  }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: INVENTIVE_OFFENSIVE + ':effect', type: INVENTIVE_OFFENSIVE, data: {} }],
};
export function inventiveOffensiveRequest(id: string, actorId: string, weaponId: string, traits: readonly InventiveOffensiveTrait[]): ActionRequest {
  return { id, actorId, actionId: INVENTIVE_OFFENSIVE, targetIds: [], choices: { weaponId, traits: [...traits] } };
}

export const scamperingSabotageDefinition: ActionDefinition = {
  id: SCAMPERING_SABOTAGE,
  source: scamperingSabotageSource,
  automation: 'automated',
  traits: { action: [{ id: 'move' }] },
  costs: [{ id: SCAMPERING_SABOTAGE + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: SCAMPERING_SABOTAGE + ':effect', type: SCAMPERING_SABOTAGE, data: {} }],
};
export function scamperingSabotageRequest(id: string, actorId: string, destX: number, destY: number, sabotageX: number, sabotageY: number): ActionRequest {
  return { id, actorId, actionId: SCAMPERING_SABOTAGE, targetIds: [], choices: { destX, destY, sabotageX, sabotageY } };
}

export const saocAstrologyDefinition: ActionDefinition = {
  id: SAOC_ASTROLOGY,
  source: saocAstrologySource,
  automation: 'automated',
  traits: { action: [{ id: 'concentrate' }] },
  costs: [{ id: SAOC_ASTROLOGY + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: SAOC_ASTROLOGY + ':effect', type: SAOC_ASTROLOGY, data: {} }],
};
export function saocAstrologyRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: SAOC_ASTROLOGY, targetIds: [] };
}

export const lightningTongueDefinition: ActionDefinition = {
  id: LIGHTNING_TONGUE,
  source: lightningTongueSource,
  automation: 'automated',
  traits: { action: [{ id: 'manipulate' }] },
  costs: [{ id: LIGHTNING_TONGUE + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: LIGHTNING_TONGUE + ':effect', type: LIGHTNING_TONGUE, data: {} }],
};
export function lightningTongueRequest(id: string, actorId: string, x: number, y: number, itemName: string): ActionRequest {
  return { id, actorId, actionId: LIGHTNING_TONGUE, targetIds: [], choices: { x, y, itemName } };
}

export const friendlyNudgeDefinition: ActionDefinition = {
  id: FRIENDLY_NUDGE,
  source: friendlyNudgeSource,
  automation: 'automated',
  traits: { action: [{ id: 'attack' }] },
  costs: [{ id: FRIENDLY_NUDGE + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 1, kind: 'creature' },
  effects: [{ id: FRIENDLY_NUDGE + ':effect', type: FRIENDLY_NUDGE, data: {} }],
};
export function friendlyNudgeRequest(id: string, actorId: string, allyId: string, destX: number, destY: number, willing = true): ActionRequest {
  return { id, actorId, actionId: FRIENDLY_NUDGE, targetIds: [allyId], choices: { destX, destY, willing } };
}

export const ancestralRecollectionDefinition: ActionDefinition = {
  id: ANCESTRAL_RECOLLECTION,
  source: ancestralRecollectionSource,
  automation: 'automated',
  traits: { action: [{ id: 'concentrate' }] },
  costs: [{ id: ANCESTRAL_RECOLLECTION + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 1, kind: 'creature' },
  effects: [{ id: ANCESTRAL_RECOLLECTION + ':effect', type: ANCESTRAL_RECOLLECTION, data: {} }],
};
export function ancestralRecollectionRequest(id: string, actorId: string, targetId: string, loreIndex: 0 | 1 = 0): ActionRequest {
  return { id, actorId, actionId: ANCESTRAL_RECOLLECTION, targetIds: [targetId], choices: { loreIndex } };
}

export const batchAncestryActionDefinitions: readonly ActionDefinition[] = [
  dragonetBreathDefinition,
  koboldBreathDefinition,
  perfectDiveDefinition,
  oneToedHopDefinition,
  phantomVisageDefinition,
  mortalShapeDefinition,
  critterShapeDefinition,
  quickShapeDefinition,
  crawlingFormDefinition,
  digQuicklyDefinition,
  internalCompartmentStrikeDefinition,
  bushwhackDefinition,
  clansEdgeDefinition,
  inventiveOffensiveDefinition,
  scamperingSabotageDefinition,
  saocAstrologyDefinition,
  lightningTongueDefinition,
  friendlyNudgeDefinition,
  ancestralRecollectionDefinition,
];

export const batchAncestryActionIds: readonly string[] = batchAncestryActionDefinitions.map((d) => d.id);

const find = (state: readonly Combatant[], id: string) => state.find((c) => c.id === id);
const isEnemyOf = (a: Combatant, b: Combatant) => (a.side === 'enemy') !== (b.side === 'enemy');
const higherDc = (actor: Combatant) => Math.max(actor.classDC ?? 10 + actor.level + 2, ...(actor.spellcasters ?? []).map((sc) => sc.spellDC));

function ownsAncestryBatchFeat(actor: Combatant, trait: string, feat: string, sourceId: string, heritageRequired?: string | readonly string[]): boolean {
  if (actor.side !== 'pc' || actor.masterCombatantId || actor.defeated || actor.currentHp <= 0 || !actor.playerAncestry || !actor.playerHeritage) return false;
  if (!matchesAncestryFeat([trait], actor.playerAncestry, actor.playerHeritage)) return false;
  if (heritageRequired) {
    const h = actor.playerHeritage.trim().toLowerCase();
    const list = typeof heritageRequired === 'string' ? [heritageRequired] : heritageRequired;
    if (!list.includes(h)) return false;
  }
  return !!ownedFixedAncestrySource(actor.feats ?? [], actor.level, { feat, sourceId }, rev);
}

const tileAt = (tileMap: Map<string, GridTile>, x: number, y: number) => tileMap.get(`${x},${y}`);
const tileDistFt = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by)) * 5;

function rollDice(roll: (sides: number) => number, count: number, sides: number): number {
  let total = 0;
  for (let i = 0; i < count; i++) total += checkedDie(roll, sides);
  return total;
}

function resolveSimpleStrike(
  actor: Combatant,
  target: Combatant,
  weapon: WeaponAttack,
  mapPenalty: number,
  state: readonly Combatant[],
  tileMap: Map<string, GridTile>,
  roll: (sides: number) => number,
) {
  const natural = checkedDie(roll, 20);
  const total = natural + weapon.attackBonus + mapPenalty;
  const ac = getEffectiveAC(target, actor, [...state], tileMap).ac;
  const degree = evaluateCheckDegree(natural, total, ac);
  let damage = 0;
  if (degree === 'success' || degree === 'criticalSuccess') {
    const base = Math.max(1, rollDice(roll, weapon.damageDice, weapon.damageDie) + weapon.damageBonus);
    damage = degree === 'criticalSuccess' ? base * 2 : base;
  }
  return { natural, total, ac, degree, damage };
}

const BREATH_RECHARGE_POLICY: AbilityFrequency = { kind: 'recharge', clock: 'round', delay: { kind: 'die', sides: 4 } };
const ONCE_PER_ROUND_POLICY: AbilityFrequency = { kind: 'scope', scope: 'round', limit: 1 };
const ONCE_PER_ENCOUNTER_POLICY: AbilityFrequency = { kind: 'scope', scope: 'encounter', limit: 1 };

export function createDragonetBreathHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, targetIds: readonly string[]): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAncestryBatchFeat(actor, 'dragonet', 'Dragonet Breath', DRAGONET_BREATH))
      return 'Dragonet Breath requires an eligible Dragonet on their own turn';
    if (hasCondition(actor, 'Confused') || hasCondition(actor, 'Fleeing')) return 'Actor cannot use Dragonet Breath right now';
    if (abilityResourceIssue(actor.abilityResources, actor.id, DRAGONET_BREATH, BREATH_RECHARGE_POLICY, { encounterId: geometry.encounter.id, round: geometry.round }))
      return 'Dragonet Breath is recharging';
    for (const tid of targetIds) {
      const t = find(state, tid);
      if (!t || t.id === actor.id || t.defeated || t.currentHp <= 0) return 'Invalid Dragonet Breath target';
      if (creatureDistanceFt(actor, t) > 30) return 'Dragonet Breath target is out of range';
    }
    return undefined;
  };
  return {
    type: DRAGONET_BREATH,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      return msg ? [{ code: 'dragonet-breath-unavailable', ruleId: DRAGONET_BREATH, source: dragonetBreathSource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      if (msg || !geometry) throw Error(msg ?? 'Dragonet Breath unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const roll = dieRollerFromRandom(random);
      const heritage = (actor.playerHeritage ?? '').trim().toLowerCase();
      const dc = higherDc(actor);
      const diceCount = Math.max(1, Math.ceil(actor.level / 2));
      const rechargeRounds = checkedDie(roll, 4);
      const changes: StateChange[] = [{
        id: `${i.occurrenceId}:cd`,
        type: 'ancestry.batch-resource',
        entityId: actor.id,
        source: dragonetBreathSource,
        data: { key: DRAGONET_BREATH, mode: 'recharge-d4', delay: rechargeRounds, encounterId: geometry.encounter.id, round: geometry.round },
      }];
      const events: RuleEvent[] = [];
      const clock = combatImmunityClock(geometry);

      if (heritage.includes('fey')) {
        const traits = ['arcane', 'poison'];
        for (const tid of i.action.context.targetIds) {
          const target = find(state, tid)!;
          if (creatureDistanceFt(actor, target) > 15 || explicitEffectTraitImmunities(target, traits).length > 0) continue;
          const natural = checkedDie(roll, 20);
          const save = resolveRolledEffectSave(target, 'fortitude', natural, dc, traits, [], actor.traits, { effectClock: { nowSeconds: geometry.nowSeconds } });
          events.push({ id: `${i.occurrenceId}:save:${tid}`, type: 'check.after', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: tid, actionId: DRAGONET_BREATH, targetIds: [tid], data: { kind: 'save', statistic: 'fortitude', natural, total: save.rollTotal, dc, degree: save.degree } });
          if (save.degree === 'failure' || save.degree === 'criticalFailure') {
            const cond: ConditionInstance = { name: 'Stupefied', value: 1, durationRounds: 1, expiresOnId: actor.id, expiresAt: 'start', sourceId: actor.id };
            changes.push({ id: `${i.occurrenceId}:stup:${tid}`, type: 'ancestry.condition', entityId: tid, source: dragonetBreathSource, data: { condition: JSON.parse(JSON.stringify(cond)) as Json } });
          }
        }
      } else if (heritage.includes('pearl')) {
        const mode = i.action.context.facts['dragonet.luckMode'] === 'bad' ? 'bad' : 'good';
        const traits = ['arcane', 'curse'];
        for (const tid of i.action.context.targetIds) {
          const target = find(state, tid)!;
          if (creatureDistanceFt(actor, target) > 15 || sourceImmunityBlocks(target, PEARL_DRAGONET_BREATH_IMMUNITY, actor.id, clock)) continue;
          if (mode === 'good') {
            const cond: ConditionInstance = { name: 'Dragonet Luck', value: 1, durationRounds: 1, expiresOnId: actor.id, expiresAt: 'start', sourceId: actor.id };
            changes.push({ id: `${i.occurrenceId}:luck:${tid}`, type: 'ancestry.condition', entityId: tid, source: dragonetBreathSource, data: { condition: JSON.parse(JSON.stringify(cond)) as Json } });
            changes.push(sourceImmunityChange(`${i.occurrenceId}:imm:${tid}`, dragonetBreathSource, actor.id, tid, clock));
          } else {
            const natural = checkedDie(roll, 20);
            const save = resolveRolledEffectSave(target, 'will', natural, dc, traits, [], actor.traits, { effectClock: { nowSeconds: geometry.nowSeconds } });
            events.push({ id: `${i.occurrenceId}:save:${tid}`, type: 'check.after', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: tid, actionId: DRAGONET_BREATH, targetIds: [tid], data: { kind: 'save', statistic: 'will', natural, total: save.rollTotal, dc, degree: save.degree } });
            if (save.degree === 'failure' || save.degree === 'criticalFailure') {
              const cond: ConditionInstance = { name: 'Dragonet Luck', value: -1, note: save.degree === 'criticalFailure' ? 'misfortune' : undefined, durationRounds: 1, expiresOnId: actor.id, expiresAt: 'start', sourceId: actor.id };
              changes.push({ id: `${i.occurrenceId}:luck:${tid}`, type: 'ancestry.condition', entityId: tid, source: dragonetBreathSource, data: { condition: JSON.parse(JSON.stringify(cond)) as Json } });
              changes.push(sourceImmunityChange(`${i.occurrenceId}:imm:${tid}`, dragonetBreathSource, actor.id, tid, clock));
            }
          }
        }
      } else {
        const isHouse = heritage.includes('house');
        const isTidepool = heritage.includes('tidepool');
        const underwater = isTidepool && i.action.context.facts['dragonet.underwater'] === true;
        const maxDist = isHouse ? 15 : isTidepool ? (underwater ? 20 : 15) : 30;
        const damageType = isHouse ? 'mental' : isTidepool ? 'fire' : 'acid';
        const saveKey: 'reflex' | 'will' = isHouse ? 'will' : 'reflex';
        const traits = isHouse ? ['arcane', 'mental', 'silver'] : isTidepool ? (underwater ? ['fire', 'water'] : ['fire']) : ['acid'];
        const rolled = rollDice(roll, diceCount, 4);
        for (const tid of i.action.context.targetIds) {
          const target = find(state, tid)!;
          if (creatureDistanceFt(actor, target) > maxDist || explicitEffectTraitImmunities(target, traits).length > 0) continue;
          const natural = checkedDie(roll, 20);
          const save = resolveRolledEffectSave(target, saveKey, natural, dc, traits, [], actor.traits, { effectClock: { nowSeconds: geometry.nowSeconds } });
          const amount = scaleDamage(rolled, basicSaveMultiplier(save.degree));
          events.push({ id: `${i.occurrenceId}:save:${tid}`, type: 'check.after', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: tid, actionId: DRAGONET_BREATH, targetIds: [tid], data: { kind: 'save', statistic: saveKey, natural, total: save.rollTotal, dc, degree: save.degree, rolled, amount, damageType, countsAsSilver: isHouse } });
          if (amount > 0) {
            changes.push({ id: `${i.occurrenceId}:dmg:${tid}`, type: 'ancestry.damage', entityId: tid, source: dragonetBreathSource, data: { attackerId: actor.id, amount, damageType, isCrit: save.degree === 'criticalFailure', traits } });
          }
        }
      }
      return { status: 'continue', changes, events, trace: [] };
    },
  };
}

export function createKoboldBreathHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, targetIds: readonly string[]): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAncestryBatchFeat(actor, 'kobold', 'Kobold Breath', KOBOLD_BREATH, 'dragonscaled kobold'))
      return 'Kobold Breath requires a Dragonscaled Kobold with Kobold Breath on their own turn';
    if (!actor.versatileChoices?.koboldBreathBenefactor) return 'Kobold Breath requires a chosen draconic benefactor breath profile';
    if (abilityResourceIssue(actor.abilityResources, actor.id, KOBOLD_BREATH, BREATH_RECHARGE_POLICY, { encounterId: geometry.encounter.id, round: geometry.round }))
      return 'Kobold Breath is recharging';
    const maxDist = actor.versatileChoices.koboldBreathBenefactor.shape === 'line' ? 30 : 15;
    for (const tid of targetIds) {
      const t = find(state, tid);
      if (!t || t.id === actor.id || t.defeated || t.currentHp <= 0 || creatureDistanceFt(actor, t) > maxDist) return 'Invalid Kobold Breath target';
    }
    return undefined;
  };
  return {
    type: KOBOLD_BREATH,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      return msg ? [{ code: 'kobold-breath-unavailable', ruleId: KOBOLD_BREATH, source: koboldBreathSource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds);
      if (msg || !geometry) throw Error(msg ?? 'Kobold Breath unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const spec = actor.versatileChoices!.koboldBreathBenefactor!;
      const roll = dieRollerFromRandom(random);
      const dc = higherDc(actor);
      const rolled = rollDice(roll, Math.max(1, Math.ceil(actor.level / 2)), 4);
      const rechargeRounds = checkedDie(roll, 4);
      const traits = ['kobold', 'magical', spec.tradition, spec.damageType];
      const changes: StateChange[] = [{
        id: `${i.occurrenceId}:cd`,
        type: 'ancestry.batch-resource',
        entityId: actor.id,
        source: koboldBreathSource,
        data: { key: KOBOLD_BREATH, mode: 'recharge-d4', delay: rechargeRounds, encounterId: geometry.encounter.id, round: geometry.round },
      }];
      const events: RuleEvent[] = [];
      for (const tid of i.action.context.targetIds) {
        const target = find(state, tid)!;
        if (explicitEffectTraitImmunities(target, traits).length > 0) continue;
        const natural = checkedDie(roll, 20);
        const save = resolveRolledEffectSave(target, spec.save, natural, dc, traits, [], actor.traits, { effectClock: { nowSeconds: geometry.nowSeconds } });
        const amount = scaleDamage(rolled, basicSaveMultiplier(save.degree));
        events.push({ id: `${i.occurrenceId}:save:${tid}`, type: 'check.after', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: tid, actionId: KOBOLD_BREATH, targetIds: [tid], data: { kind: 'save', statistic: spec.save, natural, total: save.rollTotal, dc, degree: save.degree, rolled, amount, damageType: spec.damageType } });
        if (amount > 0) {
          changes.push({ id: `${i.occurrenceId}:dmg:${tid}`, type: 'ancestry.damage', entityId: tid, source: koboldBreathSource, data: { attackerId: actor.id, amount, damageType: spec.damageType, isCrit: save.degree === 'criticalFailure', traits } });
        }
      }
      return { status: 'continue', changes, events, trace: [] };
    },
  };
}

export function createPerfectDiveHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, x: unknown, y: unknown): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAncestryBatchFeat(actor, 'azarketi', 'Perfect Dive', PERFECT_DIVE))
      return 'Perfect Dive requires an eligible Azarketi on their own turn';
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isSafeInteger(x) || !Number.isSafeInteger(y))
      return 'Perfect Dive requires a destination water square';
    const tile = tileAt(geometry.tileMap, x, y);
    if (!tile || tile.terrain !== 'water') return 'Perfect Dive destination must be water';
    if (state.some((c) => !c.defeated && c.id !== actor.id && c.x === x && c.y === y)) return 'Destination square is occupied';
    return undefined;
  };
  return {
    type: PERFECT_DIVE,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.facts['batch.x'], i.action.context.facts['batch.y']);
      return msg ? [{ code: 'perfect-dive-unavailable', ruleId: PERFECT_DIVE, source: perfectDiveSource, message: msg }] : [];
    },
    begin(state, i): RegisteredEffectResolution {
      const x = i.action.context.facts['batch.x'] as number;
      const y = i.action.context.facts['batch.y'] as number;
      const msg = issue(state, i.action.context.actorId, x, y);
      if (msg || !geometry) throw Error(msg ?? 'Perfect Dive unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const zFt = getTileElevationFt(x, y, geometry.tileMap);
      return {
        status: 'continue',
        changes: [{ id: `${i.occurrenceId}:move`, type: 'ancestry.batch-move', entityId: actor.id, source: perfectDiveSource, data: { x, y, zFt } }],
        events: [{ id: `${i.occurrenceId}:dive`, type: 'movement.completed', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: actor.id, actionId: PERFECT_DIVE, targetIds: [actor.id], data: { x, y, zFt, fallDamage: 0 } }],
        trace: [],
      };
    },
  };
}

export function createOneToedHopHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, x: unknown, y: unknown): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAncestryBatchFeat(actor, 'tengu', 'One-Toed Hop', ONE_TOED_HOP))
      return 'One-Toed Hop requires an eligible Tengu on their own turn';
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isSafeInteger(x) || !Number.isSafeInteger(y))
      return 'One-Toed Hop requires a destination square';
    if (tileDistFt(actor.x, actor.y, x, y) > 5) return 'One-Toed Hop vertical Leap is limited to 5 feet horizontally';
    const tile = tileAt(geometry.tileMap, x, y);
    if (!tile || tile.terrain === 'wall') return 'Destination square is blocked';
    if (state.some((c) => !c.defeated && c.id !== actor.id && c.x === x && c.y === y)) return 'Destination square is occupied';
    return undefined;
  };
  return {
    type: ONE_TOED_HOP,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.facts['batch.x'], i.action.context.facts['batch.y']);
      return msg ? [{ code: 'one-toed-hop-unavailable', ruleId: ONE_TOED_HOP, source: oneToedHopSource, message: msg }] : [];
    },
    begin(state, i): RegisteredEffectResolution {
      const x = i.action.context.facts['batch.x'] as number;
      const y = i.action.context.facts['batch.y'] as number;
      const msg = issue(state, i.action.context.actorId, x, y);
      if (msg || !geometry) throw Error(msg ?? 'One-Toed Hop unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const zFt = getTileElevationFt(x, y, geometry.tileMap);
      return {
        status: 'continue',
        changes: [{ id: `${i.occurrenceId}:move`, type: 'ancestry.batch-move', entityId: actor.id, source: oneToedHopSource, data: { x, y, zFt } }],
        events: [{ id: `${i.occurrenceId}:hop`, type: 'movement.completed', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: actor.id, actionId: ONE_TOED_HOP, targetIds: [actor.id], data: { x, y, zFt, triggersMoveReactions: false } }],
        trace: [],
      };
    },
  };
}

function createShapeToggleHandler(
  actionId: string,
  source: RuleSource,
  conditionName: 'Phantom Visage' | 'Mortal Shape' | 'Pest Form',
  checkOwner: (actor: Combatant) => boolean,
  opts: { geometry: StrikeGeometry | undefined; note?: string; cooldownSeconds?: number; durationSeconds?: number; pestForm?: boolean },
): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !opts.geometry || opts.geometry.turnOwnerId !== actor.id || !checkOwner(actor))
      return `${source.name} requires an eligible actor on their own turn`;
    if (hasCondition(actor, 'Confused') || hasCondition(actor, 'Fleeing')) return `Actor cannot use ${source.name} right now`;
    const active = actor.conditions.some((c) => c.name === conditionName && (!opts.note || c.note === opts.note));
    if (!active && actor.battleForm) return 'A battle form must end before another shape';
    if (!active && opts.cooldownSeconds) {
      if (abilityResourceIssue(actor.abilityResources, actor.id, actionId, ONCE_PER_ENCOUNTER_POLICY, { encounterId: opts.geometry.encounter.id, round: opts.geometry.round }))
        return `${source.name} is on cooldown`;
    }
    return undefined;
  };
  return {
    type: actionId,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId);
      return msg ? [{ code: 'shape-toggle-unavailable', ruleId: actionId, source, message: msg }] : [];
    },
    begin(state, i): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId);
      if (msg || !opts.geometry) throw Error(msg ?? `${source.name} unavailable`);
      const actor = find(state, i.action.context.actorId)!;
      const active = actor.conditions.some((c) => c.name === conditionName && (!opts.note || c.note === opts.note));
      if (active) {
        return {
          status: 'continue',
          changes: [{ id: `${i.occurrenceId}:off`, type: 'ancestry.batch-shape-off', entityId: actor.id, source, data: { conditionName, ...(opts.pestForm ? { restoreSize: true } : {}) } }],
          events: [{ id: `${i.occurrenceId}:off`, type: 'condition.remove', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: actor.id, actionId, targetIds: [actor.id], data: { condition: conditionName } }],
          trace: [],
        };
      }
      const cond: ConditionInstance = {
        name: conditionName,
        ...(opts.note ? { note: opts.note } : {}),
        ...(opts.durationSeconds ? { expiresAtSeconds: (opts.geometry.nowSeconds ?? 0) + opts.durationSeconds, persistsAcrossEncounters: true } : {}),
        sourceId: actor.id,
      };
      const changes: StateChange[] = [
        { id: `${i.occurrenceId}:on`, type: 'ancestry.condition', entityId: actor.id, source, data: { condition: JSON.parse(JSON.stringify(cond)) as Json } },
      ];
      if (opts.pestForm) {
        changes.push({ id: `${i.occurrenceId}:size`, type: 'ancestry.batch-size', entityId: actor.id, source, data: { size: 'Tiny' } });
      }
      if (opts.cooldownSeconds) {
        changes.push({ id: `${i.occurrenceId}:cd`, type: 'ancestry.batch-resource', entityId: actor.id, source, data: { key: actionId, mode: 'encounter', encounterId: opts.geometry.encounter.id, round: opts.geometry.round } });
      }
      return {
        status: 'continue',
        changes,
        events: [{ id: `${i.occurrenceId}:on`, type: 'condition.apply', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: actor.id, actionId, targetIds: [actor.id], data: { condition: conditionName } }],
        trace: [],
      };
    },
  };
}

export function createPhantomVisageHandler(geometry: StrikeGeometry | undefined) {
  return createShapeToggleHandler(PHANTOM_VISAGE, phantomVisageSource, 'Phantom Visage', (a) => ownsAncestryBatchFeat(a, 'goblin', 'Phantom Visage', PHANTOM_VISAGE, 'dokkaebi goblin'), { geometry });
}
export function createMortalShapeHandler(geometry: StrikeGeometry | undefined) {
  return createShapeToggleHandler(MORTAL_SHAPE, mortalShapeSource, 'Mortal Shape', (a) => ownsAncestryBatchFeat(a, 'nymph', 'Mortal Shape', MORTAL_SHAPE), { geometry });
}
export function createCritterShapeHandler(geometry: StrikeGeometry | undefined) {
  return createShapeToggleHandler(CRITTER_SHAPE, critterShapeSource, 'Pest Form', (a) => ownsAncestryBatchFeat(a, 'beastkin', 'Critter Shape', CRITTER_SHAPE), { geometry, note: 'critter-shape', cooldownSeconds: 3600, durationSeconds: 600, pestForm: true });
}
export function createCrawlingFormHandler(geometry: StrikeGeometry | undefined) {
  return createShapeToggleHandler(CRAWLING_FORM, crawlingFormSource, 'Pest Form', (a) => ownsAncestryBatchFeat(a, 'yaoguai', 'Crawling Form', CRAWLING_FORM, ['born of animal', 'born of celestial']), { geometry, note: 'crawling-form', pestForm: true });
}

export function createQuickShapeHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, form: unknown): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || !ownsAncestryBatchFeat(actor, 'beastkin', 'Quick Shape', QUICK_SHAPE))
      return 'Quick Shape requires an eligible Beastkin';
    if (actor.battleForm) return 'A battle form must end before another shape';
    if (form === 'critter' && !ownsAncestryBatchFeat(actor, 'beastkin', 'Critter Shape', CRITTER_SHAPE))
      return 'Quick Shape critter form requires Critter Shape';
    return undefined;
  };
  return {
    type: QUICK_SHAPE,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.facts['batch.form']);
      return msg ? [{ code: 'quick-shape-unavailable', ruleId: QUICK_SHAPE, source: quickShapeSource, message: msg }] : [];
    },
    begin(state, i): RegisteredEffectResolution {
      const form = i.action.context.facts['batch.form'] === 'critter' ? 'critter' : 'hybrid';
      const msg = issue(state, i.action.context.actorId, form);
      if (msg || !geometry) throw Error(msg ?? 'Quick Shape unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const changes: StateChange[] = [{ id: `${i.occurrenceId}:form`, type: 'ancestry.batch-beastkin-form', entityId: actor.id, source: quickShapeSource, data: { form: 'hybrid' } }];
      if (form === 'critter') {
        const cond: ConditionInstance = { name: 'Pest Form', note: 'critter-shape', expiresAtSeconds: (geometry.nowSeconds ?? 0) + 600, persistsAcrossEncounters: true, sourceId: actor.id };
        changes.push({ id: `${i.occurrenceId}:pest`, type: 'ancestry.condition', entityId: actor.id, source: quickShapeSource, data: { condition: JSON.parse(JSON.stringify(cond)) as Json } });
        changes.push({ id: `${i.occurrenceId}:size`, type: 'ancestry.batch-size', entityId: actor.id, source: quickShapeSource, data: { size: 'Tiny' } });
      }
      return {
        status: 'continue',
        changes,
        events: [{ id: `${i.occurrenceId}:qs`, type: 'condition.apply', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: actor.id, actionId: QUICK_SHAPE, targetIds: [actor.id], data: { form } }],
        trace: [],
      };
    },
  };
}

export function createDigQuicklyHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAncestryBatchFeat(actor, 'shoony', 'Dig Quickly', DIG_QUICKLY))
      return 'Dig Quickly requires an eligible Shoony on their own turn';
    const tile = tileAt(geometry.tileMap, actor.x, actor.y);
    const mat = tile?.floorMaterial ?? 'earth';
    if (mat === 'stone' || mat === 'wood' || mat === 'metal') return 'Dig Quickly requires dirt, sand, snow, or similar particulate ground';
    return undefined;
  };
  return {
    type: DIG_QUICKLY,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId);
      return msg ? [{ code: 'dig-quickly-unavailable', ruleId: DIG_QUICKLY, source: digQuicklySource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId);
      if (msg || !geometry) throw Error(msg ?? 'Dig Quickly unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const roll = dieRollerFromRandom(random);
      const changes: StateChange[] = [];
      const events: RuleEvent[] = [{
        id: `${i.occurrenceId}:pit`,
        type: 'terrain.update',
        transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
        actorId: actor.id,
        actionId: DIG_QUICKLY,
        targetIds: [actor.id],
        data: { x: actor.x, y: actor.y, terrain: 'difficult', extinguishedSmallFires: true },
      }];
      for (const tid of i.action.context.targetIds) {
        const target = find(state, tid);
        if (!target || target.defeated || creatureDistanceFt(actor, target) > 15) continue;
        const hasFire = target.conditions.some((c) => c.name === 'Persistent Damage' && (c.damageType ?? '').toLowerCase() === 'fire');
        if (!hasFire) continue;
        const natural = checkedDie(roll, 20);
        const cleared = natural >= 15;
        events.push({ id: `${i.occurrenceId}:flat:${tid}`, type: 'check.degree', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: tid, actionId: DIG_QUICKLY, targetIds: [tid], data: { kind: 'persistent-fire-recovery', natural, dc: 15, cleared } });
        if (cleared) {
          changes.push({ id: `${i.occurrenceId}:clear:${tid}`, type: 'ancestry.batch-clear-persistent', entityId: tid, source: digQuicklySource, data: { damageType: 'fire' } });
        }
      }
      return { status: 'continue', changes, events, trace: [] };
    },
  };
}

export function createInternalCompartmentStrikeHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, targetIds: readonly string[], weaponId: unknown): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAncestryBatchFeat(actor, 'android', 'Internal Compartment', INTERNAL_COMPARTMENT_STRIKE))
      return 'Internal Compartment Strike requires an eligible Android on their own turn';
    if (targetIds.length !== 1) return 'Requires one target';
    const target = find(state, targetIds[0]);
    if (!target || target.id === actor.id || target.defeated || target.currentHp <= 0) return 'Invalid target';
    const weapon = typeof weaponId === 'string' ? actor.weapons.find((w) => w.id === weaponId) : undefined;
    if (!weapon) return 'Stored weapon not found';
    if (!weapon.isRanged && creatureDistanceFt(actor, target) > (weapon.reachFt ?? 5)) return 'Target out of reach';
    return undefined;
  };
  return {
    type: INTERNAL_COMPARTMENT_STRIKE,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds, i.action.context.facts['batch.weaponId']);
      return msg ? [{ code: 'internal-compartment-unavailable', ruleId: INTERNAL_COMPARTMENT_STRIKE, source: internalCompartmentSource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const weaponId = i.action.context.facts['batch.weaponId'] as string;
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds, weaponId);
      if (msg || !geometry) throw Error(msg ?? 'Internal Compartment Strike unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const target = find(state, i.action.context.targetIds[0])!;
      const weapon = actor.weapons.find((w) => w.id === weaponId)!;
      const agile = weapon.traits.some((t) => t.toLowerCase() === 'agile');
      const mapPenalty = -Math.min(2, actor.attacksThisTurn ?? 0) * (agile ? 4 : 5);
      const strike = resolveSimpleStrike(actor, target, weapon, mapPenalty, state, geometry.tileMap, dieRollerFromRandom(random));
      const changes: StateChange[] = [
        { id: `${i.occurrenceId}:draw`, type: 'ancestry.batch-draw-weapon', entityId: actor.id, source: internalCompartmentSource, data: { weaponId } },
        { id: `${i.occurrenceId}:atk`, type: 'ancestry.batch-inc-attacks', entityId: actor.id, source: internalCompartmentSource, data: { count: 1 } },
      ];
      if (strike.damage > 0) {
        changes.push({ id: `${i.occurrenceId}:dmg`, type: 'ancestry.damage', entityId: target.id, source: internalCompartmentSource, data: { attackerId: actor.id, amount: strike.damage, damageType: weapon.damageType, isCrit: strike.degree === 'criticalSuccess', traits: weapon.traits } });
      }
      return {
        status: 'continue',
        changes,
        events: [{ id: `${i.occurrenceId}:strike`, type: 'check.degree', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: actor.id, actionId: INTERNAL_COMPARTMENT_STRIKE, targetIds: [target.id], data: { kind: 'strike', weaponId, ...strike } }],
        trace: [],
      };
    },
  };
}

export function createBushwhackHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, targetIds: readonly string[], x: unknown, y: unknown): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAncestryBatchFeat(actor, 'bugbear', 'Bushwhack', BUSHWHACK))
      return 'Bushwhack requires an eligible Bugbear on their own turn';
    if ((effectiveCombatSkillRank(actor, 'stealth') ?? 0) < 2) return 'Bushwhack requires trained Stealth';
    if (!hasCondition(actor, 'Undetected')) return 'Bushwhack requires being Undetected by the target';
    if (targetIds.length !== 1) return 'Bushwhack requires one target';
    const target = find(state, targetIds[0]);
    if (!target || target.id === actor.id || target.defeated || target.currentHp <= 0) return 'Invalid Bushwhack target';
    if (typeof x !== 'number' || typeof y !== 'number' || tileDistFt(actor.x, actor.y, x, y) > 10) return 'Bushwhack Stride is up to 10 feet';
    if (tileDistFt(x, y, target.x, target.y) > 5) return 'Bushwhack must end adjacent to the target';
    return undefined;
  };
  return {
    type: BUSHWHACK,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds, i.action.context.facts['batch.x'], i.action.context.facts['batch.y']);
      return msg ? [{ code: 'bushwhack-unavailable', ruleId: BUSHWHACK, source: bushwhackSource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const x = i.action.context.facts['batch.x'] as number;
      const y = i.action.context.facts['batch.y'] as number;
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds, x, y);
      if (msg || !geometry) throw Error(msg ?? 'Bushwhack unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const target = find(state, i.action.context.targetIds[0])!;
      const roll = dieRollerFromRandom(random);
      const natural = checkedDie(roll, 20);
      const mod = resolveCombatSkillCheck(actor, 'athletics', [], 'rolled-skill', 'grapple').total;
      const dc = resolveAthleticsDefenseDC(target, 'fortitude', 'grapple');
      const total = natural + mod;
      const degree = evaluateCheckDegree(natural, total, dc);
      const strMod = Math.max(0, actor.playerAttributes?.str ?? 0);
      const damage = degree === 'criticalSuccess' ? strMod * 2 : degree === 'success' ? strMod : 0;
      const changes: StateChange[] = [
        { id: `${i.occurrenceId}:move`, type: 'ancestry.batch-move', entityId: actor.id, source: bushwhackSource, data: { x, y, zFt: getTileElevationFt(x, y, geometry.tileMap) } },
        { id: `${i.occurrenceId}:atk`, type: 'ancestry.batch-inc-attacks', entityId: actor.id, source: bushwhackSource, data: { count: 1 } },
      ];
      if (degree === 'success' || degree === 'criticalSuccess') {
        const cond: ConditionInstance = { name: degree === 'criticalSuccess' ? 'Restrained' : 'Grabbed', durationRounds: 1, expiresOnId: actor.id, expiresAt: 'end', sourceId: actor.id };
        changes.push({ id: `${i.occurrenceId}:grab`, type: 'ancestry.condition', entityId: target.id, source: bushwhackSource, data: { condition: JSON.parse(JSON.stringify(cond)) as Json } });
        if (damage > 0) {
          changes.push({ id: `${i.occurrenceId}:dmg`, type: 'ancestry.damage', entityId: target.id, source: bushwhackSource, data: { attackerId: actor.id, amount: damage, damageType: 'bludgeoning', isCrit: degree === 'criticalSuccess', traits: ['bugbear'] } });
        }
      }
      return {
        status: 'continue',
        changes,
        events: [{ id: `${i.occurrenceId}:grapple`, type: 'check.degree', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: actor.id, actionId: BUSHWHACK, targetIds: [target.id], data: { kind: 'bushwhack', natural, total, dc, degree, damage } }],
        trace: [],
      };
    },
  };
}

export function createClansEdgeHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const findClanDagger = (actor: Combatant, weaponId?: unknown) =>
    actor.weapons.find((w) => (typeof weaponId === 'string' ? w.id === weaponId : true) && w.name.toLowerCase().includes('clan dagger'));
  const issue = (state: readonly Combatant[], actorId: string, targetIds: readonly string[], weaponId: unknown): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAncestryBatchFeat(actor, 'dwarf', "Clan's Edge", CLANS_EDGE))
      return "Clan's Edge requires an eligible Dwarf on their own turn";
    const dagger = findClanDagger(actor, weaponId);
    if (!dagger) return "Clan's Edge requires wielding a clan dagger";
    if (targetIds.length !== 2 || targetIds[0] === targetIds[1]) return "Clan's Edge requires two different targets";
    for (const tid of targetIds) {
      const t = find(state, tid);
      if (!t || t.id === actor.id || t.defeated || t.currentHp <= 0 || creatureDistanceFt(actor, t) > (dagger.reachFt ?? 5))
        return "Invalid Clan's Edge target";
    }
    return undefined;
  };
  return {
    type: CLANS_EDGE,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds, i.action.context.facts['batch.weaponId']);
      return msg ? [{ code: 'clans-edge-unavailable', ruleId: CLANS_EDGE, source: clansEdgeSource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const weaponId = i.action.context.facts['batch.weaponId'];
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds, weaponId);
      if (msg || !geometry) throw Error(msg ?? "Clan's Edge unavailable");
      const actor = find(state, i.action.context.actorId)!;
      const dagger = findClanDagger(actor, weaponId)!;
      const roll = dieRollerFromRandom(random);
      const agile = dagger.traits.some((t) => t.toLowerCase() === 'agile');
      const step = agile ? 4 : 5;
      const changes: StateChange[] = [];
      const events: RuleEvent[] = [];
      let attacks = actor.attacksThisTurn ?? 0;
      for (let idx = 0; idx < 2; idx++) {
        const target = find(state, i.action.context.targetIds[idx])!;
        const mapPenalty = -Math.min(2, attacks) * step;
        const strike = resolveSimpleStrike(actor, target, dagger, mapPenalty, state, geometry.tileMap, roll);
        attacks++;
        events.push({ id: `${i.occurrenceId}:strike:${idx}`, type: 'check.degree', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: actor.id, actionId: CLANS_EDGE, targetIds: [target.id], data: { kind: 'clans-edge-strike', ...strike } });
        if (strike.damage > 0) {
          changes.push({ id: `${i.occurrenceId}:dmg:${idx}`, type: 'ancestry.damage', entityId: target.id, source: clansEdgeSource, data: { attackerId: actor.id, amount: strike.damage, damageType: dagger.damageType, isCrit: strike.degree === 'criticalSuccess', traits: dagger.traits } });
        }
      }
      changes.push({ id: `${i.occurrenceId}:atk`, type: 'ancestry.batch-inc-attacks', entityId: actor.id, source: clansEdgeSource, data: { count: 2 } });
      const parry: ConditionInstance = { name: "Clan's Edge Parry", value: 1, durationRounds: 1, expiresOnId: actor.id, expiresAt: 'start', sourceId: actor.id };
      changes.push({ id: `${i.occurrenceId}:parry`, type: 'ancestry.condition', entityId: actor.id, source: clansEdgeSource, data: { condition: JSON.parse(JSON.stringify(parry)) as Json } });
      return { status: 'continue', changes, events, trace: [] };
    },
  };
}

export function createInventiveOffensiveHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, weaponId: unknown, traits: unknown): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAncestryBatchFeat(actor, 'gnome', 'Inventive Offensive', INVENTIVE_OFFENSIVE))
      return 'Inventive Offensive requires an eligible Gnome on their own turn';
    const rank = effectiveCombatSkillRank(actor, 'crafting') ?? 0;
    if (rank < 2) return 'Inventive Offensive requires trained Crafting';
    const weapon = typeof weaponId === 'string' ? actor.weapons.find((w) => w.id === weaponId && !w.isRanged) : undefined;
    if (!weapon) return 'Inventive Offensive requires a wielded melee weapon';
    const list = Array.isArray(traits) ? traits.filter((t): t is string => typeof t === 'string') : [];
    const maxTraits = rank >= 8 ? 2 : 1;
    if (!list.length || list.length > maxTraits || new Set(list).size !== list.length)
      return `Choose 1${maxTraits === 2 ? ' or 2' : ''} distinct Inventive Offensive trait(s)`;
    const existing = new Set(weapon.traits.map((t) => t.trim().toLowerCase()));
    if (list.some((t) => !(INVENTIVE_OFFENSIVE_TRAITS as readonly string[]).includes(t.toLowerCase()) || existing.has(t.toLowerCase())))
      return 'Invalid or duplicate Inventive Offensive weapon trait';
    return undefined;
  };
  return {
    type: INVENTIVE_OFFENSIVE,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.facts['batch.weaponId'], i.action.context.facts['batch.traits']);
      return msg ? [{ code: 'inventive-offensive-unavailable', ruleId: INVENTIVE_OFFENSIVE, source: inventiveOffensiveSource, message: msg }] : [];
    },
    begin(state, i): RegisteredEffectResolution {
      const weaponId = i.action.context.facts['batch.weaponId'] as string;
      const traits = i.action.context.facts['batch.traits'] as string[];
      const msg = issue(state, i.action.context.actorId, weaponId, traits);
      if (msg) throw Error(msg);
      const actor = find(state, i.action.context.actorId)!;
      const cond: ConditionInstance = { name: 'Inventive Offensive', vsId: weaponId, note: traits.join(','), sourceId: actor.id };
      const changes: StateChange[] = [
        { id: `${i.occurrenceId}:mod`, type: 'ancestry.batch-weapon-traits', entityId: actor.id, source: inventiveOffensiveSource, data: { weaponId, traits } },
        { id: `${i.occurrenceId}:cond`, type: 'ancestry.condition', entityId: actor.id, source: inventiveOffensiveSource, data: { condition: JSON.parse(JSON.stringify(cond)) as Json } },
      ];
      return {
        status: 'continue',
        changes,
        events: [{ id: `${i.occurrenceId}:io`, type: 'condition.apply', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: actor.id, actionId: INVENTIVE_OFFENSIVE, targetIds: [actor.id], data: { weaponId, traits } }],
        trace: [],
      };
    },
  };
}

export function createScamperingSabotageHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, destX: unknown, destY: unknown, sabX: unknown, sabY: unknown): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAncestryBatchFeat(actor, 'gremlin', 'Scampering Sabotage', SCAMPERING_SABOTAGE))
      return 'Scampering Sabotage requires an eligible Gremlin on their own turn';
    if (!state.some((c) => !c.defeated && c.currentHp > 0 && isEnemyOf(actor, c) && creatureDistanceFt(actor, c) <= 5))
      return 'Scampering Sabotage requires starting adjacent to an enemy';
    if (abilityResourceIssue(actor.abilityResources, actor.id, SCAMPERING_SABOTAGE, ONCE_PER_ROUND_POLICY, { encounterId: geometry.encounter.id, round: geometry.round }))
      return 'Scampering Sabotage is once per round';
    if (typeof destX !== 'number' || typeof destY !== 'number' || typeof sabX !== 'number' || typeof sabY !== 'number')
      return 'Scampering Sabotage requires destination and sabotaged square coordinates';
    if (tileDistFt(actor.x, actor.y, destX, destY) > actor.speedFt) return 'Destination exceeds Speed';
    if (state.some((c) => !c.defeated && c.currentHp > 0 && isEnemyOf(actor, c) && tileDistFt(destX, destY, c.x, c.y) <= 5))
      return 'Scampering Sabotage must end not adjacent to any enemy';
    if (state.some((c) => !c.defeated && c.id !== actor.id && ((c.x === destX && c.y === destY) || (c.x === sabX && c.y === sabY))))
      return 'Destination or sabotaged square is occupied';
    return undefined;
  };
  return {
    type: SCAMPERING_SABOTAGE,
    validate(state, i) {
      const f = i.action.context.facts;
      const msg = issue(state, i.action.context.actorId, f['batch.destX'], f['batch.destY'], f['batch.sabotageX'], f['batch.sabotageY']);
      return msg ? [{ code: 'scampering-sabotage-unavailable', ruleId: SCAMPERING_SABOTAGE, source: scamperingSabotageSource, message: msg }] : [];
    },
    begin(state, i): RegisteredEffectResolution {
      const f = i.action.context.facts;
      const destX = f['batch.destX'] as number, destY = f['batch.destY'] as number, sabX = f['batch.sabotageX'] as number, sabY = f['batch.sabotageY'] as number;
      const msg = issue(state, i.action.context.actorId, destX, destY, sabX, sabY);
      if (msg || !geometry) throw Error(msg ?? 'Scampering Sabotage unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const dice = Math.max(1, Math.ceil(actor.level / 3));
      const dc = higherDc(actor);
      return {
        status: 'continue',
        changes: [
          { id: `${i.occurrenceId}:move`, type: 'ancestry.batch-move', entityId: actor.id, source: scamperingSabotageSource, data: { x: destX, y: destY, zFt: getTileElevationFt(destX, destY, geometry.tileMap) } },
          { id: `${i.occurrenceId}:cd`, type: 'ancestry.batch-resource', entityId: actor.id, source: scamperingSabotageSource, data: { key: SCAMPERING_SABOTAGE, mode: 'round', encounterId: geometry.encounter.id, round: geometry.round } },
        ],
        events: [{
          id: `${i.occurrenceId}:sabotage`,
          type: 'terrain.update',
          transactionId: i.action.context.instance?.rootId ?? i.occurrenceId,
          actorId: actor.id,
          actionId: SCAMPERING_SABOTAGE,
          targetIds: [actor.id],
          data: { sabotageX: sabX, sabotageY: sabY, dc, damageFormula: `${dice}d6`, damageType: 'piercing', durationSeconds: 60 },
        }],
        trace: [],
      };
    },
  };
}

/** Resolve entering a square sabotaged by Scampering Sabotage (Reflex save vs DC or ceil(level/3)d6 piercing, double on crit fail). */
export function resolveScamperingSabotageTrigger(
  state: readonly Combatant[],
  saboteur: Combatant,
  victimId: string,
  random: { next(): number },
): { state: Combatant[]; degree: string; damage: number } {
  const victim = find(state, victimId);
  if (!victim || victim.defeated) return { state: [...state], degree: 'none', damage: 0 };
  const roll = dieRollerFromRandom(random);
  const dice = Math.max(1, Math.ceil(saboteur.level / 3));
  const rolled = rollDice(roll, dice, 6);
  const dc = higherDc(saboteur);
  const natural = checkedDie(roll, 20);
  const save = resolveRolledEffectSave(victim, 'reflex', natural, dc, ['gremlin'], [], saboteur.traits);
  const damage = save.degree === 'criticalFailure' ? rolled * 2 : save.degree === 'failure' ? rolled : 0;
  const next = damage > 0
    ? applyCombatDamage([...state], { targetId: victim.id, rawDamage: damage, damageType: 'piercing', isCrit: save.degree === 'criticalFailure', extra: { attackerId: saboteur.id } }, undefined, roll).state
    : [...state];
  return { state: next, degree: save.degree, damage };
}

export function createSaocAstrologyHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const nextDailyKey = (actor: Combatant): AncestryDailyUse | undefined => {
    for (const k of ['Saoc Astrology:1', 'Saoc Astrology:2', 'Saoc Astrology:3'] as const) {
      if (!hasSpentAncestryDailyUse(actor.daily, k)) return k;
    }
    return undefined;
  };
  const issue = (state: readonly Combatant[], actorId: string): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAncestryBatchFeat(actor, 'human', 'Saoc Astrology', SAOC_ASTROLOGY))
      return 'Saoc Astrology requires an eligible Human on their own turn';
    if (!nextDailyKey(actor)) return 'Saoc Astrology has been used 3 times today';
    if (combatActionRestrictions(actor, { id: SAOC_ASTROLOGY, traits: ['concentrate'] }).length)
      return 'Actor cannot use Saoc Astrology right now';
    return undefined;
  };
  return {
    type: SAOC_ASTROLOGY,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId);
      return msg ? [{ code: 'saoc-astrology-unavailable', ruleId: SAOC_ASTROLOGY, source: saocAstrologySource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const msg = issue(state, i.action.context.actorId);
      if (msg) throw Error(msg);
      const actor = find(state, i.action.context.actorId)!;
      const key = nextDailyKey(actor)!;
      const d8 = checkedDie(dieRollerFromRandom(random), 8);
      const bonus = d8 >= 6 ? 2 : d8 >= 3 ? 1 : d8 === 2 ? 0 : -1;
      const cond: ConditionInstance = { name: 'Saoc Astrology', value: bonus, durationRounds: 1, expiresOnId: actor.id, expiresAt: 'end', sourceId: actor.id };
      return {
        status: 'continue',
        changes: [
          { id: `${i.occurrenceId}:daily`, type: 'ancestry.daily-use', entityId: actor.id, source: saocAstrologySource, data: { key } },
          { id: `${i.occurrenceId}:cond`, type: 'ancestry.condition', entityId: actor.id, source: saocAstrologySource, data: { condition: JSON.parse(JSON.stringify(cond)) as Json } },
        ],
        events: [{ id: `${i.occurrenceId}:roll`, type: 'check.degree', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: actor.id, actionId: SAOC_ASTROLOGY, targetIds: [actor.id], data: { kind: 'saoc-astrology', d8, bonus } }],
        trace: [],
      };
    },
  };
}

export function createLightningTongueHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, x: unknown, y: unknown, itemName: unknown): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAncestryBatchFeat(actor, 'lizardfolk', 'Lightning Tongue', LIGHTNING_TONGUE))
      return 'Lightning Tongue requires an eligible Lizardfolk on their own turn';
    if (typeof x !== 'number' || typeof y !== 'number' || typeof itemName !== 'string' || !itemName.trim())
      return 'Lightning Tongue requires an unattended light-Bulk item location and name';
    if (tileDistFt(actor.x, actor.y, x, y) > 10) return 'Lightning Tongue range is 10 feet';
    return undefined;
  };
  return {
    type: LIGHTNING_TONGUE,
    validate(state, i) {
      const f = i.action.context.facts;
      const msg = issue(state, i.action.context.actorId, f['batch.x'], f['batch.y'], f['batch.itemName']);
      return msg ? [{ code: 'lightning-tongue-unavailable', ruleId: LIGHTNING_TONGUE, source: lightningTongueSource, message: msg }] : [];
    },
    begin(state, i): RegisteredEffectResolution {
      const f = i.action.context.facts;
      const x = f['batch.x'] as number, y = f['batch.y'] as number, itemName = f['batch.itemName'] as string;
      const msg = issue(state, i.action.context.actorId, x, y, itemName);
      if (msg) throw Error(msg);
      const actor = find(state, i.action.context.actorId)!;
      const held = (actor.freeHands ?? 0) > 0;
      return {
        status: 'continue',
        changes: [],
        events: [{ id: `${i.occurrenceId}:grab-item`, type: 'item.interact', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: actor.id, actionId: LIGHTNING_TONGUE, targetIds: [actor.id], data: { itemName, fromX: x, fromY: y, held, droppedInActorSpace: !held } }],
        trace: [],
      };
    },
  };
}

export function createFriendlyNudgeHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, targetIds: readonly string[], destX: unknown, destY: unknown): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAncestryBatchFeat(actor, 'minotaur', 'Friendly Nudge', FRIENDLY_NUDGE))
      return 'Friendly Nudge requires an eligible Minotaur on their own turn';
    if ((effectiveCombatSkillRank(actor, 'athletics') ?? 0) < 2) return 'Friendly Nudge requires trained Athletics';
    if (targetIds.length !== 1) return 'Friendly Nudge requires one ally target';
    const ally = find(state, targetIds[0]);
    if (!ally || ally.id === actor.id || ally.defeated || isEnemyOf(actor, ally) || creatureDistanceFt(actor, ally) > 5)
      return 'Friendly Nudge requires an adjacent ally';
    if (typeof destX !== 'number' || typeof destY !== 'number') return 'Friendly Nudge requires destination coordinates';
    if (tileDistFt(ally.x, ally.y, destX, destY) > 10) return 'Friendly Nudge destination exceeds Shove distance';
    if (state.some((c) => !c.defeated && c.id !== ally.id && c.x === destX && c.y === destY)) return 'Destination square is occupied';
    return undefined;
  };
  return {
    type: FRIENDLY_NUDGE,
    validate(state, i) {
      const f = i.action.context.facts;
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds, f['batch.destX'], f['batch.destY']);
      return msg ? [{ code: 'friendly-nudge-unavailable', ruleId: FRIENDLY_NUDGE, source: friendlyNudgeSource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const f = i.action.context.facts;
      const destX = f['batch.destX'] as number, destY = f['batch.destY'] as number;
      const willing = f['batch.willing'] !== false;
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds, destX, destY);
      if (msg || !geometry) throw Error(msg ?? 'Friendly Nudge unavailable');
      const actor = find(state, i.action.context.actorId)!;
      const ally = find(state, i.action.context.targetIds[0])!;
      const natural = checkedDie(dieRollerFromRandom(random), 20);
      const mod = resolveCombatSkillCheck(actor, 'athletics', [], 'rolled-skill', 'shove').total;
      const dc = maneuverDefenseDC(ally, 'fortitude', 'shove');
      const total = natural + mod;
      let degree = evaluateCheckDegree(natural, total, dc);
      if (willing) {
        degree = degree === 'criticalFailure' ? 'failure' : degree === 'failure' ? 'success' : 'criticalSuccess';
      }
      const moved = degree === 'success' || degree === 'criticalSuccess';
      const changes: StateChange[] = [{ id: `${i.occurrenceId}:atk`, type: 'ancestry.batch-inc-attacks', entityId: actor.id, source: friendlyNudgeSource, data: { count: 1 } }];
      if (moved) {
        const dist = tileDistFt(ally.x, ally.y, destX, destY);
        if (dist <= (degree === 'criticalSuccess' ? 10 : 5)) {
          changes.push({ id: `${i.occurrenceId}:shove`, type: 'ancestry.batch-move', entityId: ally.id, source: friendlyNudgeSource, data: { x: destX, y: destY, zFt: getTileElevationFt(destX, destY, geometry.tileMap) } });
        }
      }
      return {
        status: 'continue',
        changes,
        events: [{ id: `${i.occurrenceId}:nudge`, type: 'check.degree', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: actor.id, actionId: FRIENDLY_NUDGE, targetIds: [ally.id], data: { kind: 'friendly-nudge', natural, total, dc, degree, willing, moved } }],
        trace: [],
      };
    },
  };
}

export function createAncestralRecollectionHandler(geometry: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const issue = (state: readonly Combatant[], actorId: string, targetIds: readonly string[], loreIndex: unknown): string | undefined => {
    const actor = find(state, actorId);
    if (!actor || !geometry || geometry.turnOwnerId !== actor.id || !ownsAncestryBatchFeat(actor, 'wayang', 'Inherit the Dreaming Heirloom', ANCESTRAL_RECOLLECTION))
      return 'Ancestral Recollection requires an eligible Wayang with Inherit the Dreaming Heirloom';
    if (hasSpentAncestryDailyUse(actor.daily, 'Ancestral Recollection')) return 'Ancestral Recollection has already been used today';
    const lores = actor.versatileChoices?.dreamingHeirloomLores;
    const idx = loreIndex === 1 ? 1 : 0;
    if (!lores?.[idx]) return 'Ancestral Recollection requires chosen pusaka Lore skills';
    if (targetIds.length !== 1) return 'Requires one target';
    const target = find(state, targetIds[0]);
    if (!target || target.id === actor.id || target.defeated) return 'Invalid target';
    return undefined;
  };
  return {
    type: ANCESTRAL_RECOLLECTION,
    validate(state, i) {
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds, i.action.context.facts['batch.loreIndex']);
      return msg ? [{ code: 'ancestral-recollection-unavailable', ruleId: ANCESTRAL_RECOLLECTION, source: ancestralRecollectionSource, message: msg }] : [];
    },
    begin(state, i, random): RegisteredEffectResolution {
      const idx = i.action.context.facts['batch.loreIndex'] === 1 ? 1 : 0;
      const msg = issue(state, i.action.context.actorId, i.action.context.targetIds, idx);
      if (msg) throw Error(msg);
      const actor = find(state, i.action.context.actorId)!;
      const target = find(state, i.action.context.targetIds[0])!;
      const loreName = actor.versatileChoices!.dreamingHeirloomLores![idx];
      const intMod = actor.playerAttributes?.int ?? 0;
      const modifier = intMod + actor.level + 2;
      const natural = checkedDie(dieRollerFromRandom(random), 20);
      const total = natural + modifier;
      const dc = 14 + Math.max(0, target.level);
      const degree = evaluateCheckDegree(natural, total, dc);
      return {
        status: 'continue',
        changes: [{ id: `${i.occurrenceId}:daily`, type: 'ancestry.daily-use', entityId: actor.id, source: ancestralRecollectionSource, data: { key: 'Ancestral Recollection' } }],
        events: [{ id: `${i.occurrenceId}:recall`, type: 'check.degree', transactionId: i.action.context.instance?.rootId ?? i.occurrenceId, actorId: actor.id, actionId: ANCESTRAL_RECOLLECTION, targetIds: [target.id], data: { kind: 'ancestral-recollection', loreName, natural, total, dc, degree } }],
        trace: [],
      };
    },
  };
}

export function applyBatchAncestryActionChange(
  state: readonly Combatant[],
  change: StateChange,
  _regeneration?: RegenerationDamageAuthority,
  _geometry?: StrikeGeometry,
): Combatant[] {
  const d = change.data;
  if (change.type === 'ancestry.batch-move') {
    const x = d.x as number, y = d.y as number, zFt = (d.zFt as number | undefined) ?? 0;
    return state.map((c) => (c.id === change.entityId ? { ...c, x, y, zFt } : c));
  }
  if (change.type === 'ancestry.batch-resource') {
    const key = d.key as string;
    const encounterId = d.encounterId as string;
    const round = d.round as number;
    const mode = d.mode as string;
    const freq: AbilityFrequency = mode === 'recharge-d4'
      ? BREATH_RECHARGE_POLICY
      : mode === 'encounter'
        ? ONCE_PER_ENCOUNTER_POLICY
        : ONCE_PER_ROUND_POLICY;
    const delay = mode === 'recharge-d4' ? (d.delay as number) : undefined;
    return state.map((c) => (c.id === change.entityId ? { ...c, abilityResources: spendAbilityResource(c.abilityResources, c.id, key, freq, { encounterId, round }, delay) } : c));
  }
  if (change.type === 'ancestry.batch-size') {
    const size = d.size as Combatant['size'];
    return state.map((c) => (c.id === change.entityId ? { ...c, size } : c));
  }
  if (change.type === 'ancestry.batch-shape-off') {
    const name = d.conditionName as string;
    return state.map((c) => (c.id === change.entityId ? { ...c, conditions: c.conditions.filter((k) => k.name !== name), ...(d.restoreSize ? { size: 'Medium' as const } : {}) } : c));
  }
  if (change.type === 'ancestry.batch-beastkin-form') {
    return state.map((c) => (c.id === change.entityId ? { ...c, beastkinForm: d.form as Combatant['beastkinForm'] } : c));
  }
  if (change.type === 'ancestry.batch-clear-persistent') {
    const dt = (d.damageType as string).toLowerCase();
    return state.map((c) => (c.id === change.entityId ? { ...c, conditions: c.conditions.filter((k) => !(k.name === 'Persistent Damage' && (k.damageType ?? '').toLowerCase() === dt)) } : c));
  }
  if (change.type === 'ancestry.batch-draw-weapon') {
    const weaponId = d.weaponId as string;
    return state.map((c) => (c.id === change.entityId ? { ...c, heldWeaponHands: { ...(c.heldWeaponHands ?? {}), [weaponId]: 1 } } : c));
  }
  if (change.type === 'ancestry.batch-inc-attacks') {
    const count = (d.count as number) || 1;
    return state.map((c) => (c.id === change.entityId ? { ...c, attacksThisTurn: (c.attacksThisTurn ?? 0) + count } : c));
  }
  if (change.type === 'ancestry.batch-weapon-traits') {
    const weaponId = d.weaponId as string;
    const addTraits = (d.traits as string[]) ?? [];
    return state.map((c) => {
      if (c.id !== change.entityId) return c;
      const prev = c.conditions.find((k) => k.name === 'Inventive Offensive');
      const prevTraits = prev?.note ? prev.note.split(',') : [];
      const weapons = c.weapons.map((w) => {
        let t = w.traits;
        if (prev?.vsId === w.id && prevTraits.length) t = t.filter((x) => !prevTraits.includes(x));
        if (w.id === weaponId) t = [...new Set([...t, ...addTraits])];
        return t === w.traits ? w : { ...w, traits: t };
      });
      return { ...c, weapons, conditions: c.conditions.filter((k) => k.name !== 'Inventive Offensive') };
    });
  }
  throw Error('Unknown batch ancestry action change ' + change.type);
}

export function registerBatchAncestryEffectHandlers(
  register: (handler: EffectHandler<Combatant[]>) => void,
  geometry: StrikeGeometry | undefined,
): void {
  register(createDragonetBreathHandler(geometry));
  register(createKoboldBreathHandler(geometry));
  register(createPerfectDiveHandler(geometry));
  register(createOneToedHopHandler(geometry));
  register(createPhantomVisageHandler(geometry));
  register(createMortalShapeHandler(geometry));
  register(createCritterShapeHandler(geometry));
  register(createQuickShapeHandler(geometry));
  register(createCrawlingFormHandler(geometry));
  register(createDigQuicklyHandler(geometry));
  register(createInternalCompartmentStrikeHandler(geometry));
  register(createBushwhackHandler(geometry));
  register(createClansEdgeHandler(geometry));
  register(createInventiveOffensiveHandler(geometry));
  register(createScamperingSabotageHandler(geometry));
  register(createSaocAstrologyHandler(geometry));
  register(createLightningTongueHandler(geometry));
  register(createFriendlyNudgeHandler(geometry));
  register(createAncestralRecollectionHandler(geometry));
}
