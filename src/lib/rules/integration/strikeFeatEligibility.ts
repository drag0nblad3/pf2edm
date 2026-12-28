import type {Combatant} from '../../../types/pf2e';
import {maneuverSizeRank} from '../combat/athleticsManeuvers';

export const STRIKE='basic:strike';
/** Powerful Shove (PC1 fighter L4, feats:oIE88rIDEFNm83Mr): Aggressive Block
 * and Brutish Shove work on creatures up to two sizes larger. Returns how many
 * sizes larger than the actor such a shove may reach. The obstacle damage
 * clause is not modeled (no object collision stop in forced movement). */
export function shoveSizeAllowance(actor:Combatant):number{
 return actor.side==='pc'&&actor.feats?.some(f=>f.name.trim().toLowerCase()==='powerful shove'&&f.level<=actor.level)?2:0;
}
/** How a Strike moves the creature it hits. */
export type StrikeMove='shove'|'pull'|'reposition';
/** "Your size or smaller", with what the matching maneuver allows. */
export function withinManeuverSize(move:StrikeMove,actor:Combatant,target:Combatant):boolean{
 const action=move==='pull'?'reposition':move;
 return maneuverSizeRank(target,action)<=maneuverSizeRank(actor,action)+(move==='shove'?shoveSizeAllowance(actor):0);
}
