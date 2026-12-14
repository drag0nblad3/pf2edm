import type {Combatant} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import {ownsActionSource} from '../exploration/authoredSkillActions';
import type {AbilityClock} from './abilityResources';
import {timedActionReady,spendTimedAction} from './timedActionCooldown';
import {cannotAct} from '../combat/conditionState';
const source='class-features:g3mNzNphtVxyR9Xr';
const action='actions:jftNJjBNxp2cleoi';
/** One shared cooldown, using authoritative elapsed game time when available.
 * Standalone encounters use round spacing; a carried timestamp cannot be bypassed by dropping the clock. */
export function inspectionAvailable(actor:Combatant,clock:AbilityClock):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!cannotAct(actor)&&actor.className==='Investigator'&&actor.playerSubclass==='Empiricism'&&
  !isDniFeat('Expeditious Inspection',action)&&(ownsActionSource(actor,source)||ownsActionSource(actor,action))&&
  timedActionReady(actor,action,clock,600);
}
export function spendInspection(actor:Combatant,clock:AbilityClock):Combatant{
 if(!inspectionAvailable(actor,clock))throw Error('Expeditious Inspection unavailable');
 return spendTimedAction(actor,action,clock,600);
}
