import type {Combatant} from '../../../types/pf2e';
import type {RuleSnapshot} from '../core/transactions';
import type {RegenerationDamageAuthority} from './combatDamage';
import {reconcileMutagenWeapons} from './mutagenWeapons';
import {reconcileCombatMutation} from './combatMutationReconciliation';

export type CombatantSnapshot = RuleSnapshot<Combatant[]>;

export function initialCombatantSnapshot(state: Combatant[]): CombatantSnapshot {
  const projected=state.map(reconcileMutagenWeapons);
  return { revision: 0, state:projected.every((a,i)=>a===state[i])?state:projected, receipts: [] };
}

/** Board writes advance one revision; pending transactions forbid legacy writes. */
export function updateLegacyCombatants(snapshot: CombatantSnapshot, update: (state: Combatant[]) => Combatant[],regeneration?:RegenerationDamageAuthority): CombatantSnapshot {
  // Bound encounters forbid unjournaled callbacks, even before the first stamp.
  if (snapshot.pending||regeneration?.grants.length||snapshot.state.some(a=>a.regenerationState)) return snapshot;
  const updated = update(snapshot.state);
  if(updated===snapshot.state)return snapshot;
  const state=reconcileCombatMutation(snapshot.state,updated);
  return { ...snapshot, state, revision: snapshot.revision + 1 };
}
