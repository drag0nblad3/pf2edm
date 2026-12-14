import type {Combatant} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import {ownsActionSource} from '../exploration/authoredSkillActions';
import {roundCooldownReady,roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';
import {cannotAct} from '../combat/conditionState';
const source='class-features:g3mNzNphtVxyR9Xr';
const action='actions:jftNJjBNxp2cleoi';
/** One shared cooldown, using authoritative elapsed game time when available.
 * Standalone encounters use round spacing; a carried timestamp cannot be bypassed by dropping the clock. */
export function inspectionAvailable(actor:Combatant,clock:AbilityClock):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!cannotAct(actor)&&actor.className==='Investigator'&&actor.playerSubclass==='Empiricism'&&
  !isDniFeat('Expeditious Inspection',action)&&(ownsActionSource(actor,source)||ownsActionSource(actor,action))&&
  !roundUseIssue(actor,action,clock)&&roundCooldownReady(actor,action,clock.round,100)&&inspectionTimeReady(actor,clock);
}
function inspectionTimeReady(actor:Combatant,clock:AbilityClock):boolean{
 const ready=actor.daily?.actionReadyAt?.[action];
 if(clock.nowSeconds===undefined)return ready===undefined;
 return Number.isSafeInteger(clock.nowSeconds)&&clock.nowSeconds>=0&&Number.isSafeInteger(clock.nowSeconds+600)&&
  (ready===undefined||Number.isSafeInteger(ready)&&ready>=0&&clock.nowSeconds>=ready);
}
export function spendInspection(actor:Combatant,clock:AbilityClock):Combatant{
 if(!inspectionAvailable(actor,clock))throw Error('Expeditious Inspection unavailable');
 const spent=spendRoundUse(actor,action,clock);
 return clock.nowSeconds===undefined?spent:{...spent,daily:{...spent.daily,actionReadyAt:{...spent.daily?.actionReadyAt,[action]:clock.nowSeconds+600}}};
}
