import type {Combatant} from '../../../types/pf2e';
import type {RuleSource,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {compiledStrideStrikes} from '../imports/compiledCreatureStrikes';
import {bladeBrakeEligible} from './bladeBrake';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';

/** "If the Strike hits, the target is pushed 10 feet": no check, straight away
 * from the creature. The squares are worked out again from the live board, so a
 * receipt never names them, and a push nothing allows leaves the target there. */
export const STRIKE_HIT_PUSH='strike.hit-push';
export const hitPushChange=(id:string,actorId:string,targetId:string,feet:number,source:RuleSource,braked=false):StateChange=>
 ({id:id+':hit-push',type:STRIKE_HIT_PUSH,entityId:targetId,source,data:{actorId,feet,...(braked?{braked:true}:{})}});
/** Whether the target may anchor itself against this push. */
export function hitPushBrakeable(state:readonly Combatant[],actorId:string,targetId:string,feet:number,g:StrikeGeometry):boolean{
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
 return !!a&&!!t&&!t.defeated&&bladeBrakeEligible(state,a,t,g.tileMap)&&settleRadialForcedMovement(state,a.id,t.id,{direction:'away',feet},g.encounter,g.tileMap).status==='moved';
}
export function applyHitPush(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const a=state.find(c=>c.id===change.data.actorId),t=state.find(c=>c.id===change.entityId),feet=change.data.feet;
 if(!g||!a||!t||a.side!=='enemy'||a.lastStrikeHit?.targetId!==t.id||typeof feet!=='number'||feet!==compiledStrideStrikes.get(a.monsterSaveRoot?.parentId??'')?.pushFt)throw Error('Invalid push after a hit');
 const braked=change.data.braked===true;
 if(braked&&!hitPushBrakeable(state,a.id,t.id,feet,g))throw Error('Invalid Blade Brake after a hit');
 return t.defeated?[...state]:settleRadialForcedMovement(state,a.id,t.id,{direction:'away',feet},g.encounter,g.tileMap,braked?{bladeBrake:true}:undefined).state;
}
