import React from 'react';
import { Combatant } from '../types/pf2e';
import { CastOption, buildCastOptions } from '../lib/spellcasting';
import { ActionListQuery, matchesActionQuery } from '../lib/rulesFilter';
import { savePinnedActions } from './CombatActionFilter';
export function buildTacticalActionList(activeCombatant:Combatant|undefined,activeActionsRemaining:number,actionQuery:ActionListQuery,pinnedActions:Record<string,string[]>,setPinnedActions:React.Dispatch<React.SetStateAction<Record<string,string[]>>>){
  const castOptions: CastOption[] = activeCombatant && activeCombatant.side === 'pc' ? buildCastOptions(activeCombatant) : [];
  const activeFeats = (activeCombatant?.feats ?? []).filter(
    (f) => f.combatActionKey && !['reactive_strike', 'shield_block', 'nimble_dodge', 'champions_reaction'].includes(f.combatActionKey)
  );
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
  const visibleFeats = activeFeats
    .filter((f) =>
      matchesActionQuery(
        {
          name: f.name,
          actions: f.customRule?.actions ?? f.actions,
          text: `${f.summary} ${f.rulesText ?? ''}`,
          traits: f.traits,
          usable: activeActionsRemaining >= actionCostOf(f.customRule?.actions ?? f.actions),
        },
        actionQuery
      )
    )
    .sort((a, b) => Number(pinnedSet.has(`feat:${b.name}`)) - Number(pinnedSet.has(`feat:${a.name}`)));
  const castRankKey = (o: CastOption) => (o.kind === 'cantrip' ? 0 : o.kind === 'focus' ? -1 : o.defaultRank ?? o.spell.rank);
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
        actionQuery
      )
    )
    .sort(
      (a, b) =>
        Number(pinnedSet.has(`spell:${b.spell.name}`)) - Number(pinnedSet.has(`spell:${a.spell.name}`)) ||
        Number(b.usable) - Number(a.usable) ||
        castRankKey(b) - castRankKey(a) ||
        a.spell.name.localeCompare(b.spell.name)
    );

  return {castOptions, activeFeats, pinnedSet, togglePin, visibleFeats, spellRanksPresent, visibleCasts};
}
