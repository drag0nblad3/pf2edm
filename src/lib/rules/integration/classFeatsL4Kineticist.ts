import type { Combatant } from '../../../types/pf2e';
import { isDniFeat } from '../../compendium/contentDni';
import type { StateChange } from '../core/contracts';
import { knownKineticElements } from '../../playerRules';
import { cannotAct } from '../combat/conditionState';
import { actionDisruption } from '../effects/conditionChecks';
import { counteract, type CounteractTarget } from '../effects/counteract';
import { freeForImpulses } from '../effects/createdArmor';
import { exclusiveScopedEffect, removeScopedSource, replaceExclusiveScopedEffect } from '../effects/sourceScopedEffects';
import { evaluateCheckDegree } from '../resolution/checks';
import { projectCombatConditions } from './combatConditionProjection';
import { combatReactionEligible, spendCombatReaction } from './combatReactionDebit';

export type KineticistElement = 'air' | 'earth' | 'fire' | 'metal' | 'water' | 'wood';

export interface KineticistFeatSpec {
  id: string;
  name: string;
  level: number;
  actions: '1' | '2' | '3' | 'r' | 'f' | 'p';
  elements: readonly KineticistElement[];
  impulse: boolean;
  overflow: boolean;
  stance: boolean;
}

export const KINETICIST_L4_FEAT_SPECS = {
  aerialBoomerang: { id: 'feats:jSSN8WF65RqNcZhF', name: 'Aerial Boomerang', level: 1, actions: '2', elements: ['air'], impulse: true, overflow: false, stance: false },
  airCushion: { id: 'feats:pIHXinKNQ13ugBGm', name: 'Air Cushion', level: 1, actions: 'r', elements: ['air'], impulse: true, overflow: false, stance: false },
  armorInEarth: { id: 'feats:plEZoAyPwjAOdY4e', name: 'Armor in Earth', level: 1, actions: '1', elements: ['earth'], impulse: true, overflow: false, stance: false },
  burningJet: { id: 'feats:vS3GSv6ndGmh8FXz', name: 'Burning Jet', level: 1, actions: '2', elements: ['fire'], impulse: true, overflow: false, stance: false },
  deflectingWave: { id: 'feats:ie64VAbWnOGg9uad', name: 'Deflecting Wave', level: 1, actions: 'r', elements: ['water'], impulse: true, overflow: false, stance: false },
  eternalTorch: { id: 'feats:MRT8BGiIiVYfVcXh', name: 'Eternal Torch', level: 1, actions: '1', elements: ['fire'], impulse: true, overflow: false, stance: false },
  extendedKinesis: { id: 'feats:D4jwLyzjEsTopn85', name: 'Extended Kinesis', level: 1, actions: 'p', elements: [], impulse: false, overflow: false, stance: false },
  flashforge: { id: 'feats:S3NFO9meH9b08oiN', name: 'Flashforge', level: 1, actions: '2', elements: ['metal'], impulse: true, overflow: false, stance: false },
  fourWinds: { id: 'feats:iySa8O4NaTdLPKQl', name: 'Four Winds', level: 1, actions: '2', elements: ['air'], impulse: true, overflow: false, stance: false },
  geologicAttunement: { id: 'feats:YRanyv890fLiyaOY', name: 'Geologic Attunement', level: 1, actions: '1', elements: ['earth'], impulse: true, overflow: false, stance: true },
  hardwoodArmor: { id: 'feats:cZa6br5C3Iyzqqi9', name: 'Hardwood Armor', level: 1, actions: '1', elements: ['wood'], impulse: true, overflow: false, stance: false },
  magneticPinions: { id: 'feats:IAo6UeLgWqG7KK1x', name: 'Magnetic Pinions', level: 1, actions: '3', elements: ['metal'], impulse: true, overflow: true, stance: false },
  metalCarapace: { id: 'feats:HbdOZ8YTtu8ykASc', name: 'Metal Carapace', level: 1, actions: '1', elements: ['metal'], impulse: true, overflow: false, stance: false },
  steppingStones: { id: 'feats:CB6UwS2g9ramyOEV', name: 'Stepping Stones', level: 1, actions: '2', elements: ['earth'], impulse: true, overflow: false, stance: false },
  weaponInfusion: { id: 'feats:Gvx8Mdg5mxUtTD5g', name: 'Weapon Infusion', level: 1, actions: 'f', elements: [], impulse: false, overflow: false, stance: false },
  kineticActivation: { id: 'feats:NV9H39kbkbjhAK6X', name: 'Kinetic Activation', level: 2, actions: 'p', elements: [], impulse: false, overflow: false, stance: false },
  airShroud: { id: 'feats:QV4NCyZQBCABykS1', name: 'Air Shroud', level: 4, actions: '1', elements: ['air'], impulse: true, overflow: false, stance: true },
  ambushBladderwort: { id: 'feats:BXrnQ8qKf09f3spc', name: 'Ambush Bladderwort', level: 4, actions: '3', elements: ['water', 'wood'], impulse: true, overflow: false, stance: false },
  bornToTheTrees: { id: 'feats:6dpBiQ9lhgrAQzCd', name: 'Born to the Trees', level: 4, actions: '2', elements: ['wood'], impulse: true, overflow: false, stance: false },
  calcifyingSand: { id: 'feats:kh0uz44otsdQlpIk', name: 'Calcifying Sand', level: 4, actions: 'r', elements: ['earth'], impulse: true, overflow: true, stance: false },
  commandElemental: { id: 'feats:7G773pjnePFgnYxw', name: 'Command Elemental', level: 4, actions: '2', elements: [], impulse: true, overflow: false, stance: false },
  lavaLeap: { id: 'feats:OFCeTaAX99YbXOu0', name: 'Lava Leap', level: 4, actions: '2', elements: ['earth', 'fire'], impulse: true, overflow: true, stance: false },
  lightningDash: { id: 'feats:8GG4h6DbpAEGGETG', name: 'Lightning Dash', level: 4, actions: '2', elements: ['air'], impulse: true, overflow: true, stance: false },
  livingBonfire: { id: 'feats:nvahDuuKRE0T8Sh9', name: 'Living Bonfire', level: 4, actions: '2', elements: ['fire', 'wood'], impulse: true, overflow: false, stance: false },
  magneticField: { id: 'feats:YJCAiNpFbX2MIc0G', name: 'Magnetic Field', level: 4, actions: '1', elements: ['metal'], impulse: true, overflow: false, stance: true },
  plateInTreasure: { id: 'feats:exrMKEHRyfINLJhV', name: 'Plate in Treasure', level: 4, actions: '1', elements: ['metal'], impulse: true, overflow: false, stance: false },
  rainOfRust: { id: 'feats:t3BPLh4rEInYGJJW', name: 'Rain of Rust', level: 4, actions: '3', elements: ['metal', 'water'], impulse: true, overflow: false, stance: false },
  ravelOfThorns: { id: 'feats:mHvkBdBN4gs6CH1g', name: 'Ravel of Thorns', level: 4, actions: '1', elements: ['wood'], impulse: true, overflow: false, stance: true },
  returnToTheSea: { id: 'feats:FgtUV7SKeq0nTivu', name: 'Return to the Sea', level: 4, actions: '2', elements: ['water'], impulse: true, overflow: false, stance: false },
  safeElements: { id: 'feats:ZBPRABDXeLVwxFC7', name: 'Safe Elements', level: 4, actions: 'p', elements: [], impulse: false, overflow: false, stance: false },
  thermalNimbus: { id: 'feats:XJCsa3UbQtsKcqve', name: 'Thermal Nimbus', level: 4, actions: '1', elements: ['fire'], impulse: true, overflow: false, stance: true },
  tumblingLumber: { id: 'feats:iSnstY2UywUdoBRZ', name: 'Tumbling Lumber', level: 4, actions: '2', elements: ['wood'], impulse: true, overflow: false, stance: false },
  whirlingGrindstone: { id: 'feats:EVgtfnOPDKpB0bAi', name: 'Whirling Grindstone', level: 4, actions: '2', elements: ['earth', 'metal'], impulse: true, overflow: false, stance: false },
  winterSleet: { id: 'feats:xn6EaAbQlAB5ZGe6', name: 'Winter Sleet', level: 4, actions: '1', elements: ['water'], impulse: true, overflow: false, stance: true },
} as const satisfies Record<string, KineticistFeatSpec>;

export type KineticistL4FeatKey = keyof typeof KINETICIST_L4_FEAT_SPECS;

export function ownsKineticistL4Feat(actor: Partial<Combatant>, key: KineticistL4FeatKey): boolean {
  const spec = KINETICIST_L4_FEAT_SPECS[key];
  if (actor.side !== 'pc' || actor.masterCombatantId || isDniFeat(spec.name, spec.id)) return false;
  if (actor.className?.trim().toLowerCase() !== 'kineticist') return false;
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

export const KINETICIST_L8_FEAT_SPECS = {
  ashStrider: { id: 'feats:zIDG7JvwJNxybwyh', name: 'Ash Strider', level: 6, actions: '2', elements: ['air', 'fire'], impulse: true, overflow: true, stance: false },
  clearAsAir: { id: 'feats:4DbkL74DuVbMcYuG', name: 'Clear as Air', level: 6, actions: '2', elements: ['air'], impulse: true, overflow: true, stance: false },
  consumePower: { id: 'feats:2pJhI6FL9hvXhXUZ', name: 'Consume Power', level: 6, actions: 'r', elements: ['metal'], impulse: true, overflow: false, stance: false },
  counterElement: { id: 'feats:6Jj9YWkGaNfzLheQ', name: 'Counter Element', level: 6, actions: 'r', elements: [], impulse: true, overflow: false, stance: false },
  desertWind: { id: 'feats:ti6rPcSBsCuyEHqy', name: 'Desert Wind', level: 6, actions: '1', elements: ['air', 'earth'], impulse: true, overflow: false, stance: true },
  flingingUpdraft: { id: 'feats:RKh9lvo0PdE2Yto4', name: 'Flinging Updraft', level: 6, actions: '2', elements: ['air'], impulse: true, overflow: false, stance: false },
  lightningRod: { id: 'feats:GabSQXUprub2eyUm', name: 'Lightning Rod', level: 6, actions: '3', elements: ['air', 'metal'], impulse: true, overflow: false, stance: false },
  moltenWire: { id: 'feats:pyaPfKPAN4H7hkLM', name: 'Molten Wire', level: 6, actions: '2', elements: ['fire', 'metal'], impulse: true, overflow: false, stance: false },
  risingHurricane: { id: 'feats:0B8nLDB8gOAxvpkK', name: 'Rising Hurricane', level: 6, actions: '3', elements: ['air', 'water'], impulse: true, overflow: true, stance: false },
  steamKnight: { id: 'feats:7PjBANpMMoBxTYq3', name: 'Steam Knight', level: 6, actions: '1', elements: ['fire', 'water'], impulse: true, overflow: false, stance: true },
  twoElementInfusion: { id: 'feats:5mx0lL5O0WCsGsNr', name: 'Two-Element Infusion', level: 6, actions: 'f', elements: [], impulse: false, overflow: false, stance: false },
  volcanicEscape: { id: 'feats:7zFdE4RHd9QJTWig', name: 'Volcanic Escape', level: 6, actions: 'r', elements: ['fire'], impulse: true, overflow: true, stance: false },
  elementalOverlap: { id: 'feats:mIL5Qw3mBgvNggZ0', name: 'Elemental Overlap', level: 8, actions: 'p', elements: [], impulse: false, overflow: false, stance: false },
  impenetrableFog: { id: 'feats:KdKkLGcUYOpI0deP', name: 'Impenetrable Fog', level: 8, actions: '3', elements: ['water'], impulse: true, overflow: true, stance: false },
  kindleInnerFlames: { id: 'feats:ySeT8hrMEPF9AsQu', name: 'Kindle Inner Flames', level: 8, actions: '1', elements: ['fire'], impulse: true, overflow: false, stance: true },
  spikeSkin: { id: 'feats:9p28s0zg4Vv4r5i2', name: 'Spike Skin', level: 8, actions: '2', elements: ['earth'], impulse: true, overflow: false, stance: false },
  swimThroughEarth: { id: 'feats:ZvCG3exhs9ZhhKPV', name: 'Swim Through Earth', level: 8, actions: '2', elements: ['earth'], impulse: true, overflow: false, stance: false },
} as const satisfies Record<string, KineticistFeatSpec>;

export type KineticistL8FeatKey = keyof typeof KINETICIST_L8_FEAT_SPECS;

export function ownsKineticistL8Feat(actor: Partial<Combatant>, key: KineticistL8FeatKey): boolean {
  const spec = KINETICIST_L8_FEAT_SPECS[key];
  if (actor.side !== 'pc' || actor.masterCombatantId || isDniFeat(spec.name, spec.id)) return false;
  if (actor.className?.trim().toLowerCase() !== 'kineticist') return false;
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

type ReactionImpulse = 'consumePower' | 'counterElement' | 'volcanicEscape';
const reactionOf = (key: ReactionImpulse) => {
  const { id, elements, overflow } = KINETICIST_L8_FEAT_SPECS[key];
  return { id: id as string, traits: ['impulse', 'kineticist', 'primal', ...elements, ...(overflow ? ['overflow'] : [])] };
};
/** Whether this kineticist could use an impulse that is a reaction now. */
export function reactionImpulseReady(actor: Combatant, key: ReactionImpulse): boolean {
  return ownsKineticistL8Feat(actor, key) && !!actor.kineticAuraActive && (actor.classDC ?? 0) > 0 && freeForImpulses(actor) && !actor.defeated && !cannotAct(actor) && combatReactionEligible(actor, reactionOf(key));
}
/** The flat check that something like being grabbed asks of it. */
const reactionWorks = (actor: Combatant, key: ReactionImpulse, natural: number) => {
  const flat = actionDisruption(projectCombatConditions(actor), reactionOf(key));
  return !flat || natural >= flat.dc;
};

// ---- Consume Power
export const CONSUME_POWER: string = KINETICIST_L8_FEAT_SPECS.consumePower.id;
export const CONSUMABLE_POWER: readonly string[] = ['acid', 'electricity', 'fire', 'sonic'];
/** Pays for the reaction and, unless it is lost, holds the energy until the end of the kineticist's next turn. */
export function consumePower(actor: Combatant, natural: number, turnOwnerId: string | undefined): { actor: Combatant; success: boolean } {
  const paid = spendCombatReaction(actor, reactionOf('consumePower'));
  if (!reactionWorks(actor, 'consumePower', natural)) return { actor: paid, success: false };
  return {
    success: true,
    actor: { ...paid, sourceScopedEffects: replaceExclusiveScopedEffect(paid.sourceScopedEffects ?? [], actor.id, CONSUME_POWER, {
      targetId: actor.id, option: String(Math.floor(actor.level / 2)), duration: { kind: 'turns', actorId: actor.id, boundary: 'end', remaining: turnOwnerId === actor.id ? 2 : 1 },
    }) },
  };
}
/** The status bonus the held energy gives a metal impulse's damage. */
export const consumedPower = (actor: Combatant, traits: readonly string[]): number =>
  traits.includes('metal') && traits.includes('impulse') ? Number(exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, CONSUME_POWER)?.option ?? 0) : 0;
export const releaseConsumedPower = (actor: Combatant, traits: readonly string[]): Combatant =>
  consumedPower(actor, traits) ? { ...actor, sourceScopedEffects: removeScopedSource(actor.sourceScopedEffects ?? [], actor.id, CONSUME_POWER) } : actor;

// ---- Counter Element
export const COUNTER_ELEMENT = 'reaction:counter-element';
const COUNTER_ELEMENT_FEAT: string = KINETICIST_L8_FEAT_SPECS.counterElement.id;
export const COUNTER_ELEMENT_CHANGE = 'strike.counter-element';
/** Whether an effect with these traits is one of this kineticist's single element. */
export function countersElement(actor: Combatant, traits: readonly string[]): boolean {
  const elements = knownKineticElements([actor.playerSubclass ?? '', ...(actor.playerSpecials ?? [])]);
  return elements.length === 1 && traits.includes(elements[0]) && reactionImpulseReady(actor, 'counterElement');
}
export function counterElement(actor: Combatant, target: CounteractTarget, flat: number, natural: number) {
  if (!reactionWorks(actor, 'counterElement', flat)) return { degree: 'criticalFailure' as const, total: natural, counteracted: false };
  const total = natural + actor.classDC! - 10, degree = evaluateCheckDegree(natural, total, target.dc);
  return { degree, total, counteracted: counteract(Math.ceil(actor.level / 2), target, degree).counteracted };
}
export const counterElementChange = (id: string, actorId: string): StateChange => ({ id, type: COUNTER_ELEMENT_CHANGE, entityId: actorId, source: { id: COUNTER_ELEMENT_FEAT, kind: 'feat', name: 'Counter Element' }, data: {} });
export function applyCounterElement(state: readonly Combatant[], change: StateChange): Combatant[] {
  const actor = state.find((c) => c.id === change.entityId);
  if (!actor || change.source.id !== COUNTER_ELEMENT_FEAT || !reactionImpulseReady(actor, 'counterElement')) throw Error('Invalid Counter Element receipt');
  return state.map((c) => (c.id === actor.id ? spendCombatReaction(c, reactionOf('counterElement')) : c));
}
