import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {chooseImprovedGrab,improvedGrabRequest} from './monsterGrab';
import {wolfKnockdownIssue} from './packAnimals';
import {chooseImprovedPush,improvedPushRequest} from './radialStrikeFollowup';
import {IMPROVED_KNOCKDOWN} from './strikeFollowupDefinitions';

/** The free maneuver a creature takes on the hit it just made. It comes before
 * the action budget and any other decision, because another action loses it. */
export type FreeFollowup={type:'improved-grab'|'improved-knockdown'|'improved-push';targetId:string};
export function chooseFreeStrikeFollowup(a:Combatant,state:readonly Combatant[],g:StrikeGeometry):FreeFollowup|undefined{
 const hit=a.lastStrikeHit?.targetId;
 if(!hit)return;
 const grab=chooseImprovedGrab(a,state,g);
 if(grab)return {type:'improved-grab',targetId:grab};
 if(!wolfKnockdownIssue(state,a.id,hit,g,true))return {type:'improved-knockdown',targetId:hit};
 const push=chooseImprovedPush(a,state,g);
 return push?{type:'improved-push',targetId:push}:undefined;
}
export function freeStrikeFollowupRequest(id:string,actorId:string,f:FreeFollowup):ActionRequest{
 return f.type==='improved-grab'?improvedGrabRequest(id,actorId,f.targetId):f.type==='improved-push'?improvedPushRequest(id,actorId,f.targetId):
  {id,actorId,actionId:IMPROVED_KNOCKDOWN,targetIds:[f.targetId]};
}
