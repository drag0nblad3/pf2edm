import type {Combatant} from '../types/pf2e';
import {wearsAway} from '../lib/compendium/compiledSpells';
/** What is left of the spells that each hit wears down, to close a line about damage. */
export function wearingSpellWords(struck:Combatant):string{
 return (struck.compiledEffects?.groups??[]).flatMap(g=>{
  const name=struck.compiledEffects?.damageDefenses?.find(d=>d.groupId===g.id)?.source.name;
  if(!name||g.duration.kind!=='turns'||!wearsAway(g.sourceId))return [];
  const minutes=Math.ceil(g.duration.remaining/10);
  return [' '+name+' has '+minutes+(minutes===1?' minute':' minutes')+' left.'];
 }).join('');
}
