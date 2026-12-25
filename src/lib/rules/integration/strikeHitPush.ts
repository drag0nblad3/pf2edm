import type {Combatant} from '../../../types/pf2e';
import type {RuleSource,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {compiledStrideStrikes} from '../imports/compiledCreatureStrikes';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';

/** "If the Strike hits, the target is pushed 10 feet": no check, straight away
 * from the creature. The squares are worked out again from the live board, so a
 * receipt never names them, and a push nothing allows leaves the target there. */
export const STRIKE_HIT_PUSH='strike.hit-push';
export const hitPushChange=(id:string,actorId:string,targetId:string,feet:number,source:RuleSource):StateChange=>
 ({id:id+':hit-push',type:STRIKE_HIT_PUSH,entityId:targetId,source,data:{actorId,feet}});
export function applyHitPush(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const a=state.find(c=>c.id===change.data.actorId),t=state.find(c=>c.id===change.entityId),feet=change.data.feet;
 if(!g||!a||!t||a.side!=='enemy'||a.lastStrikeHit?.targetId!==t.id||typeof feet!=='number'||feet!==compiledStrideStrikes.get(a.monsterSaveRoot?.parentId??'')?.pushFt)throw Error('Invalid push after a hit');
 return t.defeated?[...state]:settleRadialForcedMovement(state,a.id,t.id,{direction:'away',feet},g.encounter,g.tileMap).state;
}
