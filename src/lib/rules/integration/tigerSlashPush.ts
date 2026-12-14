import type {Combatant} from '../../../types/pf2e';
import type {ActionInstance,StateChange,RuleEvent} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {TIGER_SLASH,TIGER_SLASH_PUSH,monkStrikeAvailable} from './monkStrikeActions';
import {levelForcedStepOptions,applyForcedMovementPlacement} from '../combat/legacyBoardMovement';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';

export const TIGER_PUSH='strike.tiger-push';
const source={id:TIGER_SLASH,kind:'feat',name:'Tiger Slash'} as const;
/** Shared forced placement; bounded to legal same-level open squares and
 * directly-away paths. Unavailable or ambiguous paths leave the target in place. */
export function tigerPushDestination(state:readonly Combatant[],a:Combatant,t:Combatant,weaponId:string,g:StrikeGeometry){
 const w=a.weapons.find(w=>w.id===weaponId);
 if(!w||!monkStrikeAvailable(a,w,TIGER_SLASH_PUSH)||t.defeated||a.side===t.side||a.zFt!==t.zFt||
  g.turnOwnerId!==a.id||g.regeneration?.grants.length||!withinCreatureReach(a,t,meleeReachFt(a,w))||
  t.conditions.some(c=>['Flying','Climbing'].includes(c.name)))return;
 const dx=t.x-a.x,dy=t.y-a.y;
 // Refuse ambiguous non-cardinal/non-diagonal rays rather than guessing.
 if((!dx&&!dy)||(dx&&dy&&Math.abs(dx)!==Math.abs(dy)))return;
 return levelForcedStepOptions(state,t,g.encounter,g.tileMap).find(p=>p.x===t.x+Math.sign(dx)&&p.y===t.y+Math.sign(dy));
}
export function applyTigerPush(state:readonly Combatant[],change:StateChange,g:StrikeGeometry):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===d.actorId),t=state.find(c=>c.id===change.entityId);
 if(!a||!t||change.type!==TIGER_PUSH||change.source.id!==TIGER_SLASH||typeof d.weaponId!=='string'||typeof d.instanceId!=='string'||
  change.id!==d.instanceId+':tiger-push'||t.x!==d.originX||t.y!==d.originY||t.zFt!==d.originZ||
  !a.weaponAttemptsThisTurn?.some(h=>h.id===d.instanceId+':strike.attempt'&&h.weaponId===d.weaponId&&h.targetId===t.id&&['success','criticalSuccess'].includes(h.outcome)))throw Error('Invalid Tiger Slash push receipt');
 const p=tigerPushDestination(state,a,t,d.weaponId,g);
 if(!p||p.x!==d.x||p.y!==d.y||p.zFt!==d.zFt)throw Error('Unbound Tiger Slash push');
 return applyForcedMovementPlacement(state,t.id,p);
}
export function settleTigerPush(state:readonly Combatant[],instance:ActionInstance,targetId:string,weaponId:string,g:StrikeGeometry){
 const a=state.find(c=>c.id===instance.actorId),t=state.find(c=>c.id===targetId);
 const p=instance.actionId===TIGER_SLASH_PUSH&&instance.mode==='ordinary'&&a&&t?tigerPushDestination(state,a,t,weaponId,g):undefined;
 if(!p||!a||!t)return {state:[...state],changes:[] as StateChange[],events:[] as RuleEvent[]};
 const change:StateChange={id:instance.id+':tiger-push',type:TIGER_PUSH,entityId:t.id,source,data:{actorId:a.id,instanceId:instance.id,weaponId,originX:t.x,originY:t.y,originZ:t.zFt,x:p.x,y:p.y,zFt:p.zFt}};
 return {state:applyTigerPush(state,change,g),changes:[change],events:[] as RuleEvent[]};
}
