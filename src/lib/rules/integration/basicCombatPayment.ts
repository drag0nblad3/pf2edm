import {CONSUME_THRALL} from './dailyOwnedResources';
import type {Combatant} from '../../../types/pf2e';
import type {PreparedAction} from '../core/actionResolver';
import type {StateChange} from '../core/contracts';
import {planCombatActionDebit} from './combatActionDebit';
import {openingMoveProfile} from './gunslingerOpeningMove';
import {AUTONOMOUS_CONSTRUCT} from './minionCommand';
import {isFreeStrikeFollowup} from './strikeFollowupDefinitions';
import {KIP_UP} from './basicCombatRegistry';
import {skillFreeActionAvailable} from '../combat/skillActionContributions';
import {isActionBoundDetection,actionBreaksBoundDetection} from '../combat/stealthDetection';
export const actorFor = (state: readonly Combatant[], id: string) => state.find(c => c.id === id);
export function payment(state: readonly Combatant[], actor: Combatant,actionId:string,cost=1) {
  const paid=planCombatActionDebit(state,actor.id,cost,0,actionId);
  const owner=paid&&actorFor(state,paid.ownerId);
  return paid&&owner?{ownerId:owner.id,regular:owner.actionsRemaining-paid.regularCost,tandem:paid.useTandem,quickened:paid.useQuickened}:null;
}
export function payBasicAction(state:Readonly<Combatant[]>,action:PreparedAction):readonly StateChange[]{
    if((openingMoveProfile(action.definition.id)||action.definition.id===AUTONOMOUS_CONSTRUCT||action.definition.id===CONSUME_THRALL||action.definition.id==='basic:release-grip'||isFreeStrikeFollowup(action.definition.id))&&action.costs.length===0)return [];
    const actor = actorFor(state, action.context.actorId);
    if(action.definition.id===KIP_UP&&action.costs.length===0&&actor&&skillFreeActionAvailable(actor,KIP_UP)){
      const id=action.context.instance!.id,source=action.definition.source;
      return [{id:id+':spent',type:'action.spent',entityId:actor.id,source,data:{}},
        ...(actor.conditions.some(c=>isActionBoundDetection(c,actor.id))?[{id:id+':detection-break',type:'detection.break-action',entityId:actor.id,source,data:{}}]:[])];
    }
    const paid = actor && payment(state, actor,action.definition.id,action.costs[0]?.amount);
    if (!actor || !paid || action.costs.length !== 1 || !Number.isSafeInteger(action.costs[0].amount)||action.costs[0].amount<1 || action.costs[0].resource !== 'actions')
      throw Error('Invalid pilot cost');
    const id = action.context.instance!.id;
    const source = action.definition.source;
    return [
      { id: id + ':pool', type: 'actions.set', entityId: paid.ownerId, source, data: { remaining: paid.regular } },
      { id: id + ':spent', type: 'action.spent', entityId: actor.id, source, data: { tandem: paid.tandem,quickened:paid.quickened } },
      ...(actionBreaksBoundDetection(action.definition.id,action.definition.effects.some(e=>e.type==='strike.resolve'))&&actor.conditions.some(c=>isActionBoundDetection(c,actor.id))?[{id:id+':detection-break',type:'detection.break-action',entityId:actor.id,source,data:{}}]:[]),
    ];
}
