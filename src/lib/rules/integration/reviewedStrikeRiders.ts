import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {StateChange,ActionRequest,ResolutionOutput,RandomSource} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';

/** Explicit opt-in for complete post-Strike riders settled in the existing
 * root transaction lifecycle. No alternative damage or payment executor.
 * The owner proves source acquisition independently; ordinary Strike
 * validation still owns all unrelated traits and mechanics. */
export interface ReviewedStrikeRiderAuthority {
 supports(state:readonly Combatant[],actor:Combatant,weapon:WeaponAttack,target:Combatant):boolean;
 ownsChange(change:StateChange):boolean;
 apply(state:readonly Combatant[],change:StateChange):Combatant[];
 settle(state:readonly Combatant[],request:ActionRequest,history:Readonly<ResolutionOutput>,context:{snapshot:RuleSnapshot<Combatant[]>;random:RandomSource;status:'completed'|'disrupted'}):ResolutionOutput;
}
