import type {Combatant} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import {ownsActionSource} from '../exploration/authoredSkillActions';
import {roundCooldownReady,roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';
import {cannotAct} from '../combat/conditionState';
const source='class-features:g3mNzNphtVxyR9Xr';
const action='actions:jftNJjBNxp2cleoi';
/** One frequency ledger for either inspection mode. 100 six-second rounds
 * are ten minutes. Encounter-local only until a campaign time bridge exists. */
export function inspectionAvailable(actor:Combatant,clock:AbilityClock):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!cannotAct(actor)&&actor.className==='Investigator'&&actor.playerSubclass==='Empiricism'&&
  !isDniFeat('Expeditious Inspection',action)&&(ownsActionSource(actor,source)||ownsActionSource(actor,action))&&
  !roundUseIssue(actor,action,clock)&&roundCooldownReady(actor,action,clock.round,100);
}
export function spendInspection(actor:Combatant,clock:AbilityClock):Combatant{
 if(!inspectionAvailable(actor,clock))throw Error('Expeditious Inspection unavailable');
 return spendRoundUse(actor,action,clock);
}
