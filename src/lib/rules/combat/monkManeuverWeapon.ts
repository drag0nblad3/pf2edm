import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {activeClassStance} from '../../earlyClassFeatures';
import {isFlankedBy} from './defensiveGeometry';
/** Wolf jaw gains Trip only for the creature actually being flanked.
 * This projection is action-local: never mutate the sheet attack. */
export function monkManeuverWeapon(a:Combatant,w:WeaponAttack,target:Combatant,state:readonly Combatant[],action:string):WeaponAttack{
 if(action!=='trip'||activeClassStance(a)!=='Wolf Stance'||w.requiresStance!=='Wolf Stance'||w.isRanged||
   !w.traits.some(t=>t.trim().toLowerCase()==='unarmed')||w.traits.some(t=>t.trim().toLowerCase()==='trip')||
   !isFlankedBy(target,a,[...state]))return w;
 return {...w,traits:[...w.traits,'Trip']};
}
