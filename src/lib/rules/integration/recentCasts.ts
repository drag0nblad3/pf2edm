import type {Combatant} from '../../../types/pf2e';
import {compiledLandings} from '../imports/compiledCreatureStrikes';
import {publishedRoot} from '../imports/creatureRevision';

/** Who "cast a spell since its last turn", for the creatures whose text asks.
 * Only they are written down, so nothing is recorded in any other fight.
 * Sustaining is no casting. */
const asks=(c:Combatant)=>!c.defeated&&compiledLandings.get(publishedRoot(c)??'')?.mode==='teleport';
export const castSince=(c:Combatant,askerId:string):boolean=>!!c.castSinceTurnOf?.includes(askerId);
export function noteCast(state:readonly Combatant[],casterId:string):Combatant[]{
 const askers=state.filter(c=>c.id!==casterId&&asks(c)).map(c=>c.id);
 return state.map(c=>c.id===casterId&&askers.some(id=>!castSince(c,id))?{...c,castSinceTurnOf:[...new Set([...c.castSinceTurnOf??[],...askers])].sort()}:c);
}
/** The turn of these creatures is over: for them it starts anew. */
export function forgetCasts(c:Combatant,ended:ReadonlySet<string>):Combatant{
 if(!c.castSinceTurnOf?.some(id=>ended.has(id)))return c;
 const {castSinceTurnOf,...rest}=c,left=castSinceTurnOf.filter(id=>!ended.has(id));
 return left.length?{...rest,castSinceTurnOf:left}:rest;
}
