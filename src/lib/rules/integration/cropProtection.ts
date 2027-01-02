import type {Combatant} from '../../../types/pf2e';
import type {ReactionChoice,RuleEvent,StateChange,RandomSource} from '../core/contracts';
import {canOfferReaction,weaponReady} from '../../playerRules';
import {cannotAct,hasCondition,unseenStateFor} from '../combat/conditionState';
import {strikePilotIssues,type StrikeGeometry} from './atomicStrike';
import {combatReactionEligible} from './combatReactionDebit';
import {strikeAtOnce} from './manipulateReactionDriver';
import {ATTACK_AID_WINDOW} from './attackAid';
import {CROP_PROTECTION,inCrop,ownsTillerFeat} from './bellflowerCrop';

/** Crop Protection (Bellflower Tiller 4): a melee Strike against a foe in reach who attacks one of the crop, before its
 * own attack is rolled. A hit gives that member +1 AC against it. */
export const CROP_WARD='strike.crop-ward';
const reaction={id:CROP_PROTECTION,traits:['archetype']};
export function cropProtectionChoices(state:readonly Combatant[],e:RuleEvent,g:StrikeGeometry):ReactionChoice[]{
 const foe=state.find(c=>c.id===e.actorId),member=state.find(c=>c.id===e.targetIds[0]);
 if(e.data.window!==ATTACK_AID_WINDOW||!foe||!member||foe.side===member.side)return [];
 return state.filter(r=>inCrop(r,member)&&!r.defeated&&r.currentHp>0&&ownsTillerFeat(r,CROP_PROTECTION)&&canOfferReaction(r)&&!cannotAct(r)&&
   !hasCondition(r,'Confused')&&unseenStateFor(foe,r)!=='undetected'&&combatReactionEligible(r,reaction))
  .flatMap(r=>r.weapons.filter(w=>!w.isRanged&&weaponReady(r,w)&&!strikePilotIssues(state,r.id,foe.id,w.id,g,'reaction',0).length)
   .map(w=>({id:JSON.stringify([e.id,r.id,CROP_PROTECTION,w.id]),eventId:e.id,reactorId:r.id,actionId:CROP_PROTECTION})));
}
export function settleCropProtection(state:readonly Combatant[],choice:ReactionChoice,e:RuleEvent,g:StrikeGeometry,random:RandomSource):{status:'finished';changes:StateChange[];events:RuleEvent[];trace:readonly []}{
 if(!e.instance)throw Error('Missing attack instance');
 const weaponId=(JSON.parse(choice.id) as string[])[3],strike=strikeAtOnce(state,{attackerId:choice.reactorId,targetId:e.actorId,weaponId},{id:choice.id,rootId:e.instance.rootId},g,random);
 const hit=strike.changes.some(c=>c.type==='strike.check'&&(c.data.degree==='success'||c.data.degree==='criticalSuccess'));
 return {status:'finished',changes:[...strike.changes,...(hit?[{id:choice.id+':ward',type:CROP_WARD,entityId:e.targetIds[0],source:{id:CROP_PROTECTION,kind:'feat' as const,name:'Crop Protection'},data:{eventId:e.id}}]:[])],events:strike.events,trace:[]};
}
