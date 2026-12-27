import type {SessionCompletionExtras,SessionGift} from '../../types/pf2e';
import {meetsFlagGate} from '../storyChoices';
import {rewardCashGp} from './sessionInventory';

type Loot=SessionCompletionExtras['lootFound'][number];
export interface FoundItem {name:string;gpValue:number;description:string;equipmentSourceId?:string}

/** Hand found items round the party in turn and count any coin among them.
 * Players can pass the items on afterwards. */
export function shareOutDrops(drops:readonly FoundItem[],idPrefix:string,partyIds:readonly string[]):{loot:Loot[];coinGp:number}{
 let coinGp=0;
 const loot=drops.map((drop,index)=>{
  const creditedGoldGp=rewardCashGp(drop);
  coinGp+=creditedGoldGp;
  return {id:`${idPrefix}-${index}`,...drop,creditedGoldGp,assignedToPcId:partyIds[index%Math.max(1,partyIds.length)]??''};
 });
 return {loot,coinGp};
}

/**
 * Gifts the party has just earned. Only flags set this session count, so a
 * replayed chapter does not pay out for old deeds, and the rows already in the
 * session's loot show what has been given.
 */
export function dueGifts(gifts:readonly SessionGift[]|undefined,state:{sessionId:string;nodeId:string;sessionFlags:readonly string[];earlierFlags:readonly string[];lootFound:readonly Pick<Loot,'id'>[];partyIds:readonly string[]}){
 const fresh=state.sessionFlags.filter(flag=>!state.earlierFlags.includes(flag));
 return (gifts??[]).flatMap(gift=>{
  const prefix=`gift-${state.sessionId}-${gift.id}`;
  if(gift.atNodeId&&gift.atNodeId!==state.nodeId||!meetsFlagGate(gift,fresh)||state.lootFound.some(row=>row.id.startsWith(prefix+'-')))return [];
  const items=gift.items.flatMap(({perHero,...item})=>perHero?Array.from({length:perHero},()=>state.partyIds.map(()=>item)).flat():[item]);
  // Items for every hero come first so each hero gets a full set.
  const ordered=[...items.filter(item=>gift.items.some(entry=>entry.perHero&&entry.name===item.name)),...items.filter(item=>!gift.items.some(entry=>entry.perHero&&entry.name===item.name))];
  return [{gift,...shareOutDrops(ordered,prefix,state.partyIds)}];
 });
}
