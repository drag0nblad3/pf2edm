import type {Combatant} from '../../../types/pf2e';
import {ownedFlyOnlySpeed} from '../integration/publishedMonsterSpeeds';
import {hasCondition} from './conditionState';
import {hasReviewedWispImmunity} from '../integration/wispSpellImmunity';

/** Binary ground contact. zFt is the terrain reference, not an altitude
 * slider. A fly-only reviewed creature is airborne; merely owning a fly Speed
 * is not enough to make other creatures airborne. */
export function isAirborne(actor:Combatant):boolean{
 return !hasCondition(actor,'Grounded')&&(hasCondition(actor,'Flying')||hasReviewedWispImmunity(actor)||ownedFlyOnlySpeed(actor)!==undefined);
}

/** A jump is airborne in transit, not at its landing. The caller supplies
 * mode='fly' only for a Fly movement action. */
export function contactsGroundDuringMove(actor:Combatant,mode:string):boolean{
 return mode!=='fly'&&mode!=='swim'&&!isAirborne(actor);
}
