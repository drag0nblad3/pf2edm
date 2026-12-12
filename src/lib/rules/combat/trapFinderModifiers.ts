import type {Combatant} from '../../../types/pf2e';
import {classFeatTrapDefense} from './classFeatPassives';

/** Shared exact-source ownership and scaling for explicit trap contexts. */
export function trapFinderModifiers(c:Combatant,isTrap:boolean|undefined){
 return classFeatTrapDefense(c,isTrap===true?['trap']:undefined,c.skillRanks?.thievery);
}
