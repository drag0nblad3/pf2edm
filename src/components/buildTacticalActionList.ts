import { SAVE_AIDS } from '../lib/rules/integration/preparedAid';
import { ownsPublishedFeat } from '../lib/rules/imports/ownedRuleAdmission';
import { HAT_CONJURED, HAT_TRICK, heritageActions } from '../lib/rules/integration/ancestryActionIds';
import { hasActorHeritage } from '../lib/ancestryHeritageRules';
import {ALCHEMICAL_SHOT,RISKY_RELOAD} from '../lib/rules/combat/loadedShot';
import React from 'react';
import { Combatant, ImportedFeat } from '../types/pf2e';
import { CastOption, buildCastOptions } from '../lib/spellcasting';
import { ActionListQuery, matchesActionQuery } from '../lib/rulesFilter';
import { savePinnedActions } from './CombatActionFilter';
import { EXTRACT_ELEMENT } from '../lib/rules/integration/kineticistExtractElement';
import { TAUNT } from '../lib/rules/integration/guardianActions';
import { MOMENT_UNENDING, NO_SCAR, SHIFT_IMMANENCE } from '../lib/rules/integration/exemplarSpark';
import { MOVE_ACTIVITIES } from '../lib/rules/integration/moveActivities';
import { MANEUVER_FLURRY } from '../lib/rules/integration/maneuverFlurry';
/** Feats played from a control of their own. The feat list would offer them a second time, as a manual ruling that only spends actions. */
const OWN_CONTROL = new Set<string | undefined>([
  EXTRACT_ELEMENT, TAUNT, SHIFT_IMMANENCE, NO_SCAR, MOMENT_UNENDING, MANEUVER_FLURRY, ...MOVE_ACTIVITIES.map((row) => row.id),
  'feats:Gvx8Mdg5mxUtTD5g', // Weapon Infusion (Elemental Blast card)
  'feats:HXjDDIannDMNxMIz', // Wing Bounce
  'feats:4PvmSnyp3URIqJUM', // Parting Shot
  'feats:zgljg4gVI6i1Fpb5', // Paired Shots
  'feats:8uyo7y5zqRUT1kbt', // Recharging Flurry
  'feats:117d4Me9nAn1GMry', // Defensive Advance
  'feats:eoDDjIGAA67Z7rQt', // Underhanded Assault
  'feats:6CE1nVGxt192AUGk', // Scout's Charge
  'feats:E25gWBCsDm3DbJdO', // Brandishing Draw (Strike tab)
  'feats:meQJfsKVar9tm6c9', // Running Reload (Strike tab)
  RISKY_RELOAD, ALCHEMICAL_SHOT, // Strike tab
  'feats:nA1yG3NJFK6pFE0a', // Tap into Blood (Tactics tab)
  'feats:bCizH4ByTwbLcYA1', // One for All (Tactics tab)
  'feats:xlparPCGhkgjdhx2', 'feats:qmx8QwVepqI9FqiD', 'feats:RonS3ZJs4poFTckH', // Defend Summoner, Tandem Movement, Shrink Down (with the eidolon)
  'feats:Bj0GvPgyPiC2kDH1', 'feats:s97nKj9Uye1KXr7A', // Glider Form, Meld into Eidolon (with the eidolon)
]);
const SLY_DISARM = 'feats:C9QVzHuUznMfFQ7C';
/** Cards for actions that no feat stands for: a heritage's own, what a conjured hat can do, and the encouragement that readies a passive feat's Aid. */
export function grantedActionCards(actor: Combatant | undefined): ImportedFeat[] {
  if (!actor || actor.side !== 'pc') return [];
  const card = (id: string, name: string, actions: 1 | 2, traits: readonly string[], summary: string): ImportedFeat =>
    ({ id: 'granted:' + id, publishedFeatSourceId: id, name, category: 'Ancestry', level: 1, actions, traits: [...traits], summary, rulesText: summary, combatActionKey: 'custom_active', ruleStatus: 'automated' });
  const slyDisarm = actor.feats?.find((f) => f.publishedFeatSourceId === SLY_DISARM && ownsPublishedFeat(actor, SLY_DISARM, ['Class', 'Archetype']));
  return [
    // Its text reads as a passive, but it is another way to Disarm.
    ...(slyDisarm ? [card(SLY_DISARM, slyDisarm.name, 1, ['attack', 'rogue'], 'Disarm with Thievery instead of Athletics. On a success the target is off-guard against your next attack this turn.')] : []),
    ...Object.entries(SAVE_AIDS).filter(([id]) => ownsPublishedFeat(actor, id, ['Ancestry'])).map(([id, aid]) => card(id, actor.feats!.find((f) => f.publishedFeatSourceId === id)!.name, 1, [], `Encourage an ally. Until your next turn you can use your reaction to Aid their next ${aid.name} save.`)),
    ...heritageActions.filter((h) => hasActorHeritage(actor, h.ancestry, h.heritage)).map((h) => card(h.id, h.name, h.actions, h.traits, h.summary)),
    ...(actor.conditions.some((c) => c.name === HAT_CONJURED) ? [card(HAT_TRICK, 'Hat Trick', 2, ['illusion', 'magical', 'manipulate'], 'Tap your gamtu hat to turn invisible for 10 minutes, or until you use a hostile action. The hat is then gone.')] : []),
  ];
}
const isImpulse = (f: ImportedFeat) => f.combatActionKey === 'elemental_blast' || !!f.traits?.some((t) => t.toLowerCase() === 'impulse');
export const hasOwnControl = (feat: { publishedFeatSourceId?: string }) => OWN_CONTROL.has(feat.publishedFeatSourceId);
export function buildTacticalActionList(activeCombatant:Combatant|undefined,activeActionsRemaining:number,featQuery:ActionListQuery,spellQuery:ActionListQuery,pinnedActions:Record<string,string[]>,setPinnedActions:React.Dispatch<React.SetStateAction<Record<string,string[]>>>,castScene?:Combatant[]){
  const castOptions: CastOption[] = activeCombatant && activeCombatant.side === 'pc' ? buildCastOptions({...activeCombatant,castScene}) : [];
  const playable = [...(activeCombatant?.feats ?? []), ...grantedActionCards(activeCombatant)].filter(
    (f) => f.combatActionKey && !['reactive_strike', 'shield_block', 'nimble_dodge', 'champions_reaction'].includes(f.combatActionKey) && !hasOwnControl(f)
  );
  // Impulses are not spells in the rules, but they are picked and aimed beside them.
  const impulses = playable.filter(isImpulse), activeFeats = playable.filter((f) => !isImpulse(f));
  const pinKey = activeCombatant?.sourceCharacterId ?? activeCombatant?.name ?? '';
  const pinnedSet = new Set(pinnedActions[pinKey] ?? []);
  const togglePin = (name: string) => {
    setPinnedActions((prev) => {
      const list = prev[pinKey] ?? [];
      const next = { ...prev, [pinKey]: list.includes(name) ? list.filter((n) => n !== name) : [...list, name] };
      savePinnedActions(next);
      return next;
    });
  };
  const actionCostOf = (a: unknown) => (typeof a === 'number' ? a : a === 'reaction' || a === 'free' ? 0 : 2);
  const visible = (feats: ImportedFeat[], query: ActionListQuery) => feats
    .filter((f) =>
      matchesActionQuery(
        {
          name: f.name,
          actions: f.customRule?.actions ?? f.actions,
          text: `${f.summary} ${f.rulesText ?? ''}`,
          traits: f.traits,
          usable: activeActionsRemaining >= actionCostOf(f.customRule?.actions ?? f.actions),
        },
        query
      )
    )
    .sort((a, b) => Number(pinnedSet.has(`feat:${b.name}`)) - Number(pinnedSet.has(`feat:${a.name}`)));
  const visibleFeats = visible(activeFeats, featQuery), visibleImpulses = visible(impulses, spellQuery); // impulses are listed in the Spells tab
  const castRankKey = (o: CastOption) => (o.kind === 'cantrip' ? 0 : o.kind === 'focus' || (o.kind === 'repeat' && o.casterIndex === -1) ? -1 : o.defaultRank ?? o.spell.rank);
  const spellRanksPresent = Array.from(new Set(castOptions.map(castRankKey))).sort((a, b) => (a < 0 ? 99 : a) - (b < 0 ? 99 : b));
  const visibleCasts = castOptions
    .filter((o) =>
      matchesActionQuery(
        {
          name: o.spell.name,
          actions: o.spell.actions,
          text: o.spell.description,
          usable: o.usable && activeActionsRemaining >= (typeof o.spell.actions === 'number' ? o.spell.actions : 1),
          rank: castRankKey(o),
        },
        spellQuery
      )
    )
    .sort(
      (a, b) =>
        Number(pinnedSet.has(`spell:${b.spell.name}`)) - Number(pinnedSet.has(`spell:${a.spell.name}`)) ||
        Number(b.usable) - Number(a.usable) ||
        castRankKey(b) - castRankKey(a) ||
        a.spell.name.localeCompare(b.spell.name)
    );

  return {castOptions, activeFeats, impulses, visibleImpulses, pinnedSet, togglePin, visibleFeats, spellRanksPresent, visibleCasts};
}
