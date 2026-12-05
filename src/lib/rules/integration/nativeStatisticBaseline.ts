import type { Combatant } from '../../../types/pf2e';
import type { StatisticBaseline } from '../core/runtimeOwnership';
import { wornSkillModifiers, type WornSkillSelector } from '../imports/wornItemModifiers';
import { explicitRuneTier } from '../imports/equipmentProvenance';
import { wornSaveModifiers } from '../imports/wornSaveModifiers';

/** Only the existing native provenance-bearing paths may expose a baked
 * subtotal. Other static sheet statistics remain unknown. The original
 * native candidate IDs must be preserved when rebuilding current candidates.
 * A different imported ID is not evidence of disjoint ownership. */
export function wornSkillBaseline(actor:Pick<Combatant,'skills'|'perception'|'wornSkillState'>,
  selector:WornSkillSelector):StatisticBaseline{
  const total=selector==='perception'?actor.perception:actor.skills[selector];
  const state=actor.wornSkillState;
  if(!state||!Array.isArray(state.sourceIds)||new Set(state.sourceIds).size!==state.sourceIds.length||
    typeof total!=='number'||!Number.isSafeInteger(total))return {kind:'unknown'};
  const reconstructed=wornSkillModifiers(actor,selector);
  if(!reconstructed)return {kind:'unknown'};
  return {kind:'baked',total,candidates:reconstructed.candidates};
}
/** The native save provenance gate guarantees an explicitly rebuilt base
 * with resilient already included; situational worn modifiers are NOT in
 * that baked subtotal. The caller supplies the current complete candidates
 * from wornSaveModifiers and the other native providers. */
export function wornSaveBaseline(actor:Combatant,
  selector:keyof Combatant['saves']):StatisticBaseline{
  const state=actor.wornSaveState;
  const tier=explicitRuneTier(state?.resilient);
  const total=actor.saves[selector];
  if(!actor.wornSaveAcquisition||tier===undefined||!Array.isArray(state?.sourceIds)||
    new Set(state.sourceIds).size!==state.sourceIds.length||!Number.isSafeInteger(total))return {kind:'unknown'};
  const rebuilt=wornSaveModifiers(actor,selector);
  if(rebuilt.issues.length||rebuilt.included!==tier)return {kind:'unknown'};
  return {kind:'baked',total,candidates:tier?[{source:'armor:resilient',type:'item',value:tier}]:[]};
}
