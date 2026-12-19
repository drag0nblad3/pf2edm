import type {Combatant} from '../../../types/pf2e';
import {ownsMonkFeat} from '../combat/monkFeatRules';

export const STUNNING_BLOWS='feats:8bMmGBO6gsMfWZk3';
export function stunningBlowsAvailable(a:Combatant):boolean{
 return ownsMonkFeat(a,'stunningBlows')&&Number.isSafeInteger(a.classDC)&&a.classDC!>0;
}
