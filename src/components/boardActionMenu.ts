import type { Dispatch, SetStateAction } from 'react';
import type { Combatant, CombatEncounterData, GridTile, MapLightSource, DarknessZone } from '../types/pf2e';
import { buildCastOptions, type CastOption } from '../lib/spellcasting';
import { matchesActionQuery, type ActionListQuery } from '../lib/rulesFilter';
import { savePinnedActions } from './CombatActionFilter';
import { computeSquareLightLevel, tileKey } from '../lib/combatEngine';
import { getLevelDC } from '../lib/pf2eRules';

export type MapLayerMode = 'art_rules' | 'rules_high' | 'clean_art';

interface BoardActionMenuContext {
  activeCombatant: Combatant | undefined | null;
  activeActionsRemaining: number;
  actionQuery: ActionListQuery;
  pinnedActions: Record<string, string[]>;
  setPinnedActions: Dispatch<SetStateAction<Record<string, string[]>>>;
  setMapLayerMode: Dispatch<SetStateAction<MapLayerMode>>;
  tileMap: Map<string, GridTile>;
  encounter: CombatEncounterData;
  lightSources: MapLightSource[];
  darknessZones: DarknessZone[];
  encounterLevel: number;
}

/** View-only action listings, map inspection text and pin/filter behavior. */
export function buildBoardActionMenu({ activeCombatant, activeActionsRemaining, actionQuery, pinnedActions, setPinnedActions, setMapLayerMode, tileMap, encounter, lightSources, darknessZones, encounterLevel }: BoardActionMenuContext) {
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

  const cycleMapLayerMode = () => {
    setMapLayerMode((prev) =>
      prev === 'art_rules' ? 'rules_high' : prev === 'rules_high' ? 'clean_art' : 'art_rules'
    );
  };

  const inspectTileDetail = (x: number, y: number) => {
    const tile = tileMap.get(tileKey(x, y));
    const terrain = tile?.terrain ?? 'open';
    const elev = tile?.elevationFt ?? 0;
    const light = computeSquareLightLevel(x, y, encounter, tileMap, lightSources, darknessZones);
    const rulesList: string[] = [];
    if (terrain === 'wall') {
      rulesList.push('Impassable obstacle — blocks movement and Line of Sight.');
      if (tile?.blocksLight !== false) rulesList.push('Blocks light sources and casts shadow.');
    } else if (terrain === 'water') {
      rulesList.push('Aquatic difficult terrain (10 ft per square; Swim or Wade).');
    } else if (terrain === 'cover') {
      rulesList.push('Low Cover (+2 circumstance bonus to AC against ranged/reach attacks).');
    } else if (terrain === 'difficult') {
      rulesList.push('Difficult Terrain (costs 10 ft of movement per square).');
    } else if (terrain === 'greater_difficult') {
      rulesList.push('Greater Difficult Terrain (costs 15 ft of movement per square).');
    } else if (terrain === 'hazard') {
      rulesList.push(`Hazard: Reflex DC ${tile?.hazardDC ?? getLevelDC(encounterLevel)} (${tile?.hazardDamage ?? '1d8'} damage).`);
    } else {
      rulesList.push('Open floor (5 ft movement per square).');
    }
    if (elev > 0) rulesList.push(`Elevated +${elev} ft (+2.5 ft counts as difficult step-up; +7.5 ft requires Climb).`);
    else if (elev < 0) rulesList.push(`Sunken ${elev} ft below baseline.`);
    return {
      title: tile?.label ?? (terrain === 'open' ? 'Open Floor' : terrain.replace('_', ' ')),
      subtitle: `Flip-Mat Square (${x}, ${y})`,
      badge: elev !== 0 ? `${elev > 0 ? '+' : ''}${elev} ft` : '0 ft',
      accent: terrain === 'hazard' ? ('red' as const) : ('gold' as const),
      stats: [
        { label: 'Terrain', value: terrain.replace('_', ' ') },
        { label: 'Elevation', value: `${elev >= 0 ? `+${elev}` : elev} ft` },
        { label: 'Light Level', value: light },
      ],
      sections: [{ heading: 'PF2e Tactical Rules', body: rulesList.join('\n') }],
    };
  };

  const movementActions: Array<{
    mode: 'stride' | 'step' | 'tumble' | 'climb' | 'fly';
    label: string;
    shortDesc: string;
    rules: string;
  }> = [
    {
      mode: 'stride',
      label: 'Stride',
      shortDesc: `${activeCombatant?.speedFt ?? 25} ft`,
      rules: `Move up to your Speed (${activeCombatant?.speedFt ?? 25} ft). Difficult terrain and +2.5 ft step-ups cost 10 ft per square. Triggers Reactive Strike if leaving a threatened square.`,
    },
    {
      mode: 'step',
      label: 'Step',
      shortDesc: '5 ft Safe',
      rules: 'Carefully move 5 feet into an open square without triggering reactions such as Reactive Strike. Cannot Step into difficult terrain.',
    },
    {
      mode: 'tumble',
      label: 'Tumble',
      shortDesc: 'Acrobatics',
      rules: 'Stride up to your Speed and attempt an Acrobatics check vs an enemy’s Reflex DC to move through their space. On a failure, movement ends and triggers reactions.',
    },
    {
      mode: 'climb',
      label: 'Climb',
      shortDesc: 'Scale +7.5ft',
      rules: 'Scale steep ledges or +7.5 ft elevation drops using Athletics.',
    },
    {
      mode: 'fly',
      label: 'Fly',
      shortDesc: 'Ignore floor',
      rules: 'Move through the air ignoring ground difficult terrain, hazards, and elevation step-ups.',
    },
  ];

  const tacticalSkillInfos: Record<
    'recall' | 'hide' | 'seek' | 'demoralize' | 'trip' | 'shove' | 'grapple' | 'disarm' | 'feint' | 'escape' | 'aid' | 'take_cover' | 'regrip',
    { title: string; subtitle: string; body: string }
  > = {
    recall: {
      title: 'Recall Knowledge (1◆)',
      subtitle: 'Secret Check · PFS Organized Play Rules',
      body: 'Choose a specific question (Lowest/Highest Save, Weaknesses, Resistances/Immunities, Special Abilities, Armor/AC, Attacks, or Speed/Senses) and roll a secret Knowledge or Lore check (-2 Unspecific / -5 Specific Lore). Critical Success answers 2 questions. Repeat checks escalate (+0 → +2 → +5 → +10); a failed PC cannot retry on the same foe.',
    },
    hide: {
      title: 'Hide (1◆)',
      subtitle: 'Secret Stealth vs Enemy Perception DC',
      body: 'Attempt to become Hidden while behind cover or concealed. Hidden targets require a DC 11 flat check to target and make foes Off-Guard against your next attack.',
    },
    seek: {
      title: 'Seek (1◆)',
      subtitle: 'Secret Perception Check',
      body: 'Scan the area for Hidden or Undetected foes, hazards, or concealed details.',
    },
    demoralize: {
      title: 'Demoralize (1◆)',
      subtitle: 'Intimidation vs Target Will DC (30 ft)',
      body: 'Success: Target becomes Frightened 1 (-1 status penalty to all checks & AC). Critical Success: Frightened 2. Target becomes temporarily immune to your Demoralize for 10 minutes.',
    },
    trip: {
      title: 'Trip (1◆)',
      subtitle: 'Athletics vs Target Reflex DC (Attack · MAP)',
      body: 'Success: Target falls Prone (-2 circ attacks, Off-Guard, must spend 1◆ to Stand). Crit Success: +1d6 bludgeoning. Crit Failure: You fall Prone!',
    },
    shove: {
      title: 'Shove (1◆)',
      subtitle: 'Athletics vs Target Fortitude DC (Attack · MAP)',
      body: 'Push a foe 5 ft away (10 ft on Crit Success), triggering hazards or ledge falls. Crit Failure: You fall Prone!',
    },
    grapple: {
      title: 'Grapple (1◆)',
      subtitle: 'Athletics vs Target Fortitude DC (Attack · MAP)',
      body: 'Success: Target is Grabbed (Off-Guard & Immobilized). Crit Success: Restrained. Crit Failure: You become Off-Guard!',
    },
    disarm: {
      title: 'Disarm (1◆)',
      subtitle: 'Athletics vs Target Reflex DC (Attack · MAP)',
      body: 'Remastered Disarm: Success inflicts Disarmed (-2 circ to weapon attacks until 1◆ Interact regrip, and +2 to further Disarms). Crit Success: Disarmed & Off-Guard. Crit Failure: You become Off-Guard!',
    },
    feint: {
      title: 'Feint (1◆)',
      subtitle: 'Deception vs Target Perception DC (Melee)',
      body: 'Success: Target is Off-Guard (-2 AC) against your next melee Strike. Crit Success: Off-Guard until end of next turn. Crit Failure: You become Off-Guard!',
    },
    escape: {
      title: 'Escape (1◆)',
      subtitle: 'Athletics or Acrobatics vs Grappler DC (Attack · MAP)',
      body: 'Break free of Grabbed, Restrained, or Immobilized. Crit Failure: You cannot attempt Escape again this turn.',
    },
    aid: {
      title: 'Aid Ally (1◆)',
      subtitle: 'Remastered DC 15 · Grants +1/+2/+3/+4 Circ',
      body: 'Roll against DC 15 to assist an ally’s next Strike or maneuver (+1 circumstance bonus on Success, +2/+3/+4 on Critical Success).',
    },
    take_cover: {
      title: 'Take Cover (1◆)',
      subtitle: 'Defensive Stance · +4 Circ AC',
      body: 'Press behind cover to gain Greater Cover (+4 circumstance bonus to AC) until you move or strike.',
    },
    regrip: {
      title: 'Interact · Regrip (1◆)',
      subtitle: 'Clears Disarmed (-2 Attack Penalty)',
      body: 'Adjust your grip on a loosened weapon to immediately remove the Disarmed condition.',
    },
  };
  return { castOptions, activeFeats, pinnedSet, togglePin, visibleFeats, spellRanksPresent, visibleCasts, cycleMapLayerMode, inspectTileDetail, movementActions, tacticalSkillInfos };
}
