import {opposingAuraTarget} from './reviewedOpposingAura';
import {projectBattlefieldTiles} from './battlefieldObjects';
import type {Combatant} from '../../../types/pf2e';
import type {GroundGeometry} from './groundMovement';
import type {ReviewedAuraEncounter} from './reviewedAuraTransactions';
import {ownedInnateAura} from './reviewedInnateAura';
import {reviewedPaidAuraApplication} from './reviewedAuraCast';
import {auraAnchor,reviewedAuraRadius} from './reviewedAuraMembership';
import {auraSaveCandidates} from './reviewedAuraSaveGate';
import {registerEffectGroup} from '../effects/effectGroups';
import {abilityResourceIssue} from './abilityResources';

/** Choose only useful native aura actions. Execution, costs, saves and
 * membership remain with the common paid cast/lifecycle transactions. */
export function chooseInnateAuraAction(actor:Combatant,value:ReviewedAuraEncounter,g:GroundGeometry){
 const clock=g.strike,owned=ownedInnateAura(actor,g.encounter);
 if(!clock||!owned||clock.turnOwnerId!==actor.id||clock.nowSeconds===undefined||clock.nowSeconds!==value.authority.nowSeconds)return;
 const {review,key,frequency}=owned;
 const existing=value.authority.applications.find(e=>e.application.originId===actor.id&&e.application.definition.reviewId===review.definition.reviewId);
 if(existing){
  const app=existing.application,exp=app.expansion,growth=app.definition.growth,radius=reviewedAuraRadius(app);
  if(actor.actionsRemaining<1||!exp||!growth||radius===undefined||radius>=growth.maximumRadiusFt||clock.round<=exp.castRound||clock.round===exp.lastRound)return;
  const expanded={...app,expansion:{...exp,count:exp.count+1,lastRound:clock.round}};
  if(auraSaveCandidates(value.snapshot.state,g.encounter,g.tileMap,value.authority.groups,expanded,clock.nowSeconds).length)return {kind:'sustain' as const,groupId:app.groupId};
  return;
 }
 if(actor.actionsRemaining<2||abilityResourceIssue(actor.abilityResources,actor.id,key,frequency,{encounterId:g.encounter.id,round:clock.round,nowSeconds:clock.nowSeconds}))return;
 const selection={actorId:actor.id,optionKey:key,rank:review.spell.rank,actionCost:2 as const};
 const tiles=projectBattlefieldTiles(g.encounter,value.snapshot.receipts,value.snapshot.state,g.tileMap);
 const opposing=review.counteractPolicy==='opposing-bless'&&value.authority.applications.find(e=>opposingAuraTarget(value,actor,e.application.groupId,review.definition.radiusFt,tiles));
 if(opposing)return {kind:'cast' as const,selection,review,counteractGroupId:opposing.application.groupId};
 const app=reviewedPaidAuraApplication({requestId:'ai:aura-preview:'+actor.id,selection,review,castRound:clock.round,castSeconds:clock.nowSeconds});
 const groups=registerEffectGroup(value.authority.groups,{id:app.groupId,ownerId:actor.id,sourceId:app.definition.occurrence.source.id,duration:{kind:'elapsed',expiresAtSeconds:clock.nowSeconds+review.durationSeconds},members:[auraAnchor(app)]});
 if(auraSaveCandidates(value.snapshot.state,g.encounter,g.tileMap,groups,app,clock.nowSeconds).length)return {kind:'cast' as const,selection,review};
}
