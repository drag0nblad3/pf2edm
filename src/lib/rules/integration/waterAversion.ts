import type {Combatant} from '../../../types/pf2e';
import {rollFormula} from '../../pf2eRules';
import {compiledWaterAversions} from '../imports/compiledCreatureStrikes';
import {publishedRoot} from '../imports/creatureRevision';
import type {DieRoller} from '../resolution/checks';

/** "Dousing a brimorak with water, either ordinary water or from a water effect,
 * … deals 3d6 mental damage." Reading taken: whatever damage a water effect
 * deals to it douses it, once each time, even when none of that gets through. */
export function doused(target:Combatant|undefined,traits:readonly string[]|undefined,dealt:number,roll:DieRoller):{amount:number;type:string}|undefined{
 const rule=target&&dealt>0&&!target.defeated&&traits?.some(t=>t.trim().toLowerCase()==='water')?compiledWaterAversions.get(publishedRoot(target)??''):undefined;
 if(!rule||target!.abilities?.filter(a=>a.name===rule.name&&a.type==='passive').length!==1)return;
 return {amount:rollFormula(rule.formula,roll).total,type:rule.type};
}
