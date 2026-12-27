import {useMemo} from 'react';
import {projectThreatRange,type ThreatRange} from '../lib/rules/combat/threatRange';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

/** Where enemies could attack in melee, while a player plans a move and has the marking on. */
export function useThreatRange({activeCombatant,mapFocus,showThreat,storedCombatants,encounter,tileMap}:TacticalBoardViewContext):ThreatRange|undefined{
  const planner=activeCombatant?.side==='pc'&&mapFocus==='movement'&&showThreat?activeCombatant:undefined;
  return useMemo(()=>planner?projectThreatRange(planner,storedCombatants,encounter,tileMap):undefined,[planner,storedCombatants,encounter,tileMap]);
}
