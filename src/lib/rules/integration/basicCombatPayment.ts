import {PACK_SEEK} from './unattendedItemIdentity';
import {isMagic} from './livingNexus';
import {magicNoticed} from './conditionResponses';
import {LANDING_POUNCE} from './landingStrike';
import {RELEASE_ITEM} from './unattendedItemIdentity';
import {RETRIEVE_ITEM} from './retrievalBelt';
import {BURROW} from './burrowMovement';
import {interiorLine} from '../effects/internalContainment';
import {CUT_FREE} from './internalContainmentActions';
import {compiledActionRestrictions} from './combatConditionProjection';
import {isTurnStartFreeAction} from './turnStartTriggers';
import {isDeclaredFreeAction} from './declaredFreeActions';
import {TWISTING_TREE_REGRIP,twistingTreeRegripOwner} from './magusTwistingTree';
import {wornUseActionIds,wornUseIssue,wornUsePayment} from './wornUses';
import {monkDefenseActionIds} from './monkDefenseActions';
import {ancestryDefenseActionIds,ASK_THE_BONES} from './ancestryActions';
import {QUICK_SHAPE} from './ancestryActionsBatch';
import {VALET,SURGE,TAKE,ADMINISTER,familiarFree} from './familiarItemIds';
import {familiarAidIds} from './familiarAidDefinitions';
import {TUNNEL_WALL} from './fighterStances';
import {tranceActions} from './spiritTrance';
import {repelSource} from './armedDefense';
import type {Combatant} from '../../../types/pf2e';
import type {PreparedAction} from '../core/actionResolver';
import type {GroundGeometry} from './groundMovement';
import type {RuleIssue,StateChange} from '../core/contracts';
import {actionIssues} from './basicCombatActionIssues';
import {isPrototypeConstruct,constructDebitAllowed,actsOnOwnerTurn} from './constructCompanion';
import {MEDIC,medicEligible,COMMAND_MINION,FAMILIAR_FOCUS,EXTRA_VIAL,RESTORATIVE_FAMILIAR,restorativeEligible,AUTONOMOUS_CONSTRUCT,INDEPENDENT_FAMILIAR} from './minionCommand';
import {EXPLODE} from './inventorInnovation';
import {explodeIssue,innovationLine,innovationLineIssue} from './inventorExplode';
import {nativeRegenerationIssue,regenerationBasicActionSupported} from './nativeRegenerationAuthority';
import {STRIKE} from './atomicStrike';
import {DEATH_BLAST} from './deathBlast';
import {KIP_UP,kipUpSource} from './basicCombatRegistry';
import {openingMoveProfile,openingMoveReady} from './gunslingerOpeningMove';
import {CONSUME_THRALL} from './dailyOwnedResources';
import {isFreeStrikeFollowup} from './strikeFollowupDefinitions';
import {skillFreeActionAvailable} from '../combat/skillActionContributions';
import {isActionBoundDetection,actionBreaksBoundDetection} from '../combat/stealthDetection';
import {planCombatActionDebit} from './combatActionDebit';
export const actorFor = (state: readonly Combatant[], id: string) => state.find(c => c.id === id);
export function payment(state: readonly Combatant[], actor: Combatant,actionId:string,cost=1,weaponId?:unknown) {
  const paid=planCombatActionDebit(state,actor.id,cost,0,actionId,typeof weaponId==='string'?weaponId:undefined);
  const owner=paid&&actorFor(state,paid.ownerId);
  return paid&&owner?{ownerId:owner.id,regular:owner.actionsRemaining-paid.regularCost,tandem:paid.useTandem,quickened:paid.useQuickened,warped:paid.warped,...(paid.gift?{gift:paid.gift}:{})}:null;
}
export function validateBasicAction(state:Readonly<Combatant[]>,action:PreparedAction,geometry?:GroundGeometry):RuleIssue[]{
    // The dead act no more; what their death does costs nothing and has its own checks.
    if(action.definition.id===DEATH_BLAST)return [];
    const actor = actorFor(state, action.context.actorId);
    const errors = actionIssues(state, action.definition.id, action.context.actorId);
    const id=action.definition.id;
    if(actor?.burrowDepthFt&&id!==BURROW&&id!==LANDING_POUNCE&&id!==PACK_SEEK)errors.push({code:'underground',ruleId:id,message:'Surface before taking other actions'});
    if(actor&&action.context.targetIds.some(t=>t!==actor.id&&actorFor(state,t)?.burrowDepthFt))errors.push({code:'underground-target',ruleId:id,message:'Target is underground'});
    if(actor&&id!==CUT_FREE&&action.context.targetIds.some(t=>{const target=actorFor(state,t);return target&&target.id!==actor.id&&interiorLine(actor,target)===false;}))errors.push({code:'interior-target',ruleId:id,message:'Target is in a separate physical interior'});
    if(actor)for(const restriction of compiledActionRestrictions(actor,{id,traits:[...(action.context.traits.action??[]),...(action.context.traits.spell??[])].map(t=>t.id),reaction:action.context.instance?.mode==='reaction'},geometry?.strike?.nowSeconds??geometry?.nowSeconds))errors.push({code:'compiled-action-restricted',ruleId:id,source:action.definition.source,message:restriction.reason});
    if(wornUseActionIds.includes(id)){const issue=wornUseIssue(state,action.context.actorId,action.context.targetIds[0],id,geometry?.strike);if(issue)errors.push({code:'worn-use-unavailable',ruleId:id,message:issue});}
    if((id===TUNNEL_WALL||id===repelSource.id||monkDefenseActionIds.includes(id)||ancestryDefenseActionIds.includes(id)||tranceActions.some(d=>d.id===id))&&geometry?.strike?.turnOwnerId!==action.context.actorId)
      errors.push({code:'wrong-turn',ruleId:id,message:'This action requires your turn'});
    // Only the linked owner can address a tucked-away minion for bookkeeping.
    if(actor?.mergedFamiliar&&(![...familiarAidIds,VALET,MEDIC,FAMILIAR_FOCUS,RESTORATIVE_FAMILIAR].includes(id)||
       action.context.targetIds.length!==1||action.context.targetIds[0]!==actor.masterCombatantId)||
       action.context.targetIds.some(t=>{
         const recipient=actorFor(state,t);
         return recipient?.mergedFamiliar&&(recipient.masterCombatantId!==actor?.id||![COMMAND_MINION,INDEPENDENT_FAMILIAR,EXTRA_VIAL,SURGE].includes(id));
       }))errors.push({code:'merged-familiar',ruleId:id,message:'Familiar is sharing its master’s space'});
    if(actor&&((id===TAKE||id===VALET&&!actor.valetThisTurn)&&actor.actionsRemaining!==2||actor.valetThisTurn&&id!==VALET))
      errors.push({code:'familiar-command',ruleId:id,message:'Choose Valet or Item Delivery at the start of the command.'});
    if(actor?.deliveringItem&&id!==ADMINISTER&&!['basic:stride','basic:step','basic:fly','basic:swim','basic:climb','basic:leap'].includes(id))
      errors.push({code:'delivery-active',ruleId:id,message:'Move or administer the carried dose.'});
    if(actor&&isPrototypeConstruct(actor)&&(!actsOnOwnerTurn(actor,geometry?.strike?.turnOwnerId)||!constructDebitAllowed(state,actor,action.costs[0]?.amount??0,action.definition.id)))errors.push({code:'construct-action-restricted',ruleId:action.definition.id,message:'Construct must be commanded or spend its autonomous Stride/Strike allowance on its owner’s turn'});
    if(id===MEDIC&&(!actor||action.context.targetIds[0]!==geometry?.strike?.turnOwnerId||!medicEligible(state,actor.id,action.context.targetIds[0])))
      errors.push({code:'medic-unavailable',ruleId:id,message:'Medic requires an acting familiar within reach of its wounded master'});
    if(action.definition.id===RESTORATIVE_FAMILIAR&&(!actor||actor.actionsRemaining<2||
       action.context.targetIds[0]!==geometry?.strike?.turnOwnerId||!restorativeEligible(state,actor.id,action.context.targetIds[0])))
      errors.push({code:'restorative-unavailable',ruleId:RESTORATIVE_FAMILIAR,message:'Requires two commanded actions in the wounded master’s space and an unused daily heal'});
    if(innovationLine(id)){
     const facts=action.context.facts,issue=innovationLineIssue(state,action.context.actorId,id,action.context.targetIds,{x:Number(facts.innovationAimX),y:Number(facts.innovationAimY)},geometry?.strike);
     if(issue)errors.push({code:'innovation-line-unavailable',ruleId:id,message:issue});
    }
    if(action.definition.id===EXPLODE){const issue=explodeIssue(state,action.context.actorId,action.context.targetIds,geometry?.strike);if(issue)errors.push({code:'explode-unavailable',ruleId:EXPLODE,message:issue});}
    const regen=geometry?.strike?.regeneration;
    const issue=nativeRegenerationIssue(state,geometry?.encounter.id,regen);
    if(issue||regen?.grants.length&&(!regenerationBasicActionSupported(action.definition)||action.context.actorId!==geometry?.strike?.turnOwnerId))errors.push({code:'regeneration-authority',ruleId:action.definition.id,message:issue??'Action has not been bound to regeneration settlement'});
    if(action.definition.id===KIP_UP&&(geometry?.strike?.turnOwnerId??geometry?.movementConsequences?.turnOwnerId)!==action.context.actorId)errors.push({code:'not-turn-owner',ruleId:KIP_UP,source:kipUpSource,message:'Kip Up requires your turn'});
    if(openingMoveProfile(action.definition.id)&&(!actor||!openingMoveReady(actor,action.definition.id,geometry?.strike)||action.context.facts['movement.route']!=='resolver'))errors.push({code:'opening-move-unavailable',ruleId:action.definition.id,message:'Requires legal first-action movement from your initiative deed'});
    if(id===TWISTING_TREE_REGRIP&&(!actor||!twistingTreeRegripOwner(actor)||action.costs.length!==0))errors.push({code:'twisting-tree-regrip-unavailable',ruleId:id,message:'Requires an owned free regrip in Arcane Cascade'});
    if (actor && !(id===TWISTING_TREE_REGRIP&&action.costs.length===0) && !familiarFree.includes(id) && !openingMoveProfile(action.definition.id)&&action.definition.id!==KIP_UP && action.definition.id!==AUTONOMOUS_CONSTRUCT && action.definition.id!==INDEPENDENT_FAMILIAR && action.definition.id!==CONSUME_THRALL && action.definition.id!==ASK_THE_BONES && action.definition.id!==QUICK_SHAPE && !isTurnStartFreeAction(action.definition.id) && !isDeclaredFreeAction(action.definition.id) && action.definition.id!=='basic:release-grip' && action.definition.id!==RELEASE_ITEM && action.definition.id!==RETRIEVE_ITEM && !isFreeStrikeFollowup(action.definition.id) && !payment(state,actor,action.definition.id,action.costs[0]?.amount,action.context.facts['strike.weaponId'])) errors.push({code:'no-actions',ruleId:action.definition.id,source:action.definition.source,message:'Insufficient eligible actions'});
    return errors;
}
export function payBasicAction(state:Readonly<Combatant[]>,action:PreparedAction,nowSeconds?:number):readonly StateChange[]{
    if(action.definition.id===DEATH_BLAST)return [];
    if((familiarFree.includes(action.definition.id)||openingMoveProfile(action.definition.id)||action.definition.id===AUTONOMOUS_CONSTRUCT||action.definition.id===INDEPENDENT_FAMILIAR||action.definition.id===CONSUME_THRALL||action.definition.id===ASK_THE_BONES||action.definition.id===QUICK_SHAPE||isTurnStartFreeAction(action.definition.id)||isDeclaredFreeAction(action.definition.id)||action.definition.id==='basic:release-grip'||action.definition.id===RELEASE_ITEM||action.definition.id===RETRIEVE_ITEM||isFreeStrikeFollowup(action.definition.id))&&action.costs.length===0)return [];
    const actor = actorFor(state, action.context.actorId);
    if(action.definition.id===TWISTING_TREE_REGRIP&&action.costs.length===0&&actor&&twistingTreeRegripOwner(actor))return [];
    if(action.definition.id===KIP_UP&&action.costs.length===0&&actor&&skillFreeActionAvailable(actor,KIP_UP)){
      const id=action.context.instance!.id,source=action.definition.source;
      return [{id:id+':spent',type:'action.spent',entityId:actor.id,source,data:{}},
        ...(actor.conditions.some(c=>isActionBoundDetection(c,actor.id))?[{id:id+':detection-break',type:'detection.break-action',entityId:actor.id,source,data:{}}]:[])];
    }
    const paid = actor && payment(state,actor,action.definition.id,action.costs[0]?.amount,action.context.facts['strike.weaponId']);
    if (!actor || !paid || action.costs.length !== 1 || !Number.isSafeInteger(action.costs[0].amount)||action.costs[0].amount<1 || action.costs[0].resource !== 'actions')
      throw Error('Invalid pilot cost');
    const id = action.context.instance!.id;
    const source = action.definition.source;
    return [
      { id: id + ':pool', type: 'actions.set', entityId: paid.ownerId, source, data: { remaining: paid.regular } },
      { id: id + ':spent', type: 'action.spent', entityId: actor.id, source, data: { ...(paid.warped?{warped:true}:{}),...(paid.gift?{gift:paid.gift}:{}),tandem: paid.tandem,quickened:paid.quickened,paid:paid.tandem||paid.quickened||paid.regular<actorFor(state,paid.ownerId)!.actionsRemaining } },
      ...(isMagic(action.definition.traits.action?.map(t=>t.id))&&magicNoticed(state,actor.id)?[{id:id+':magic',type:'magic.nearby',entityId:actor.id,source,data:{}}]:[]),
      ...(wornUseActionIds.includes(action.definition.id)?[wornUsePayment(actor,action.definition,id,nowSeconds)]:[]),
      ...(actionBreaksBoundDetection(action.definition.id,action.definition.effects.some(e=>e.type==='strike.resolve'))&&actor.conditions.some(c=>isActionBoundDetection(c,actor.id))?[{id:id+':detection-break',type:'detection.break-action',entityId:actor.id,source,data:{}}]:[]),
    ];
}
