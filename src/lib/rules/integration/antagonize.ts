/**
 * Antagonize (Player Core 2 swashbuckler L2, feats:Wx12NUjqTOjFrEoW): after a
 * successful Demoralize, the target's Frightened can't decrease below 1 at
 * the end of its turn until it uses a hostile action against you or can no
 * longer observe or sense you for at least 1 round.
 *
 * The lifetime is an 'Antagonized' marker on the frightened creature whose
 * sourceId is the swashbuckler. Hostility ends it through the shared hostile
 * action expiry; the end-of-turn floor and the sensing clock live here.
 * value 1 = sensed at its last end of turn, 2 = unsensed once.
 */
import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {unseenStateFor} from '../combat/conditionState';

export const ANTAGONIZED='Antagonized' as const;

export function ownsAntagonize(actor:Combatant):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.feats?.some(f=>f.category==='Class'&&f.level<=actor.level&&f.name.trim().toLowerCase()==='antagonize');
}

/** Called after a Demoralize applied Frightened. Refreshes the marker. */
export function applyAntagonize(state:readonly Combatant[],actorId:string,targetId:string):Combatant[]{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||!ownsAntagonize(actor)||actorId===targetId)return [...state];
 return state.map(c=>c.id!==targetId||!c.conditions.some(k=>k.name==='Frightened')?c:
  {...c,conditions:[...c.conditions.filter(k=>k.name!==ANTAGONIZED||k.sourceId!==actorId),{name:ANTAGONIZED,sourceId:actorId,value:1}]});
}

/** The holder ends the marker by a hostile action against its source. */
export function antagonizeEndsOnHostility(c:ConditionInstance,recipientId:string,actorId:string,targetIds:readonly string[]):boolean{
 return c.name===ANTAGONIZED&&recipientId===actorId&&typeof c.sourceId==='string'&&targetIds.includes(c.sourceId);
}

/** End of the holder's turn: advance the sensing clock and return the
 * Frightened floor (1 while any marker stands, else 0). */
export function antagonizeEndOfTurn(holder:Combatant,state:readonly Combatant[]):{conditions:ConditionInstance[];floor:number}{
 const frightened=holder.conditions.some(k=>k.name==='Frightened'&&(k.value??0)>0);
 let floor=0;
 const conditions=holder.conditions.flatMap(k=>{
  if(k.name!==ANTAGONIZED)return [k];
  const source=state.find(c=>c.id===k.sourceId);
  if(!frightened||!source||source.defeated)return [];
  const unsensed=unseenStateFor(source,holder)==='undetected';
  if(unsensed&&(k.value??1)>=2)return [];
  floor=1;
  return [{...k,value:unsensed?2:1}];
 });
 return {conditions,floor};
}
