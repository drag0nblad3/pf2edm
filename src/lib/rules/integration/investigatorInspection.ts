import {canParticipate} from '../../campaigns/challengeChecks';
import type {CharacterSheet,Combatant,ExplorationHotspot} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import {ownsActionSource} from '../exploration/authoredSkillActions';
import type {AbilityClock} from './abilityResources';
import {timedActionReady,spendTimedAction,absoluteActionReady,spendAbsoluteAction} from './timedActionCooldown';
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

/** Automatically use the free action for an already selected, ordinary
 * one-action authored check. Long examinations and other activities are
 * never shortened by treating them as a single Recall Knowledge roll. */
export function explorationInspectionAvailable(actor:CharacterSheet|undefined,check:ExplorationHotspot['checkAction'],minutes:number,now:number|undefined):boolean{
 if(!actor||!canParticipate(actor)||actor.className!=='Investigator'||actor.subclass!=='Empiricism'||isDniFeat('Expeditious Inspection',action)||!(ownsActionSource(actor,source)||ownsActionSource(actor,action)))return false;
 if(minutes!==0.1||!(check==='sense-motive'||check==='recall-knowledge-ancient-history'||check==='recall-knowledge-faith-tenets'||check==='recall-knowledge-oddity'||check==='recall-knowledge-local-rumor'))return false;
 return absoluteActionReady(actor.daily,action,now,600);
}
export function spendExplorationInspection(actor:CharacterSheet,check:ExplorationHotspot['checkAction'],minutes:number,now:number){
 if(!explorationInspectionAvailable(actor,check,minutes,now))throw Error('Expeditious Inspection unavailable');
 return spendAbsoluteAction(actor.daily,action,now,600);
}
