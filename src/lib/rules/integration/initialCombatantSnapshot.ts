import type {Combatant} from '../../../types/pf2e';
import type {RuleSnapshot} from '../core/transactions';
import {reconcileMutagenWeapons} from './mutagenWeapons';
export type CombatantSnapshot = RuleSnapshot<Combatant[]>;
export function initialCombatantSnapshot(state: Combatant[]): CombatantSnapshot {
  const projected=state.map(reconcileMutagenWeapons);
  return { revision: 0, state:projected.every((a,i)=>a===state[i])?state:projected, receipts: [] };
}
