import type {Combatant} from '../../../types/pf2e';
import type {RandomSource,StateChange} from '../core/contracts';
import {collectActionGrants} from '../imports/actionGrants';
import {abilityResourceIssue,rollAbilityRecharge,spendAbilityResource,type AbilityClock} from './abilityResources';
import {dieRollerFromRandom} from '../resolution/checks';

/** The published grant, not the base activity, owns a recharge policy.
 * Unrestricted class or direct ownership continues to use the same activity
 * without creating a resource. Use the encounter's existing resource ledger. */
export const PAIRED_RECHARGE='strike.activity-recharge';
function binding(actor:Combatant,actionId:string){
 const grant=collectActionGrants(actor).find(g=>g.actionId===actionId);
 return grant?.recharge?{sourceId:grant.source.id,key:JSON.stringify([actionId,grant.source.id]),policy:grant.recharge}:undefined;
}
export function pairedRechargeIssue(actor:Combatant,actionId:string,clock:AbilityClock){
 const b=binding(actor,actionId);
 return b?abilityResourceIssue(actor.abilityResources,actor.id,b.key,b.policy,clock):undefined;
}
export function planPairedRecharge(actor:Combatant,actionId:string,clock:AbilityClock,random:RandomSource){
 const b=binding(actor,actionId);
 if(!b)return;
 const issue=abilityResourceIssue(actor.abilityResources,actor.id,b.key,b.policy,clock);
 if(issue)throw Error(issue);
 const delay=rollAbilityRecharge(b.policy,dieRollerFromRandom(random));
 if(delay===undefined)throw Error('Missing paired recharge delay');
 return {actionId,grantSourceId:b.sourceId,encounterId:clock.encounterId,round:clock.round,delay};
}
/** Deterministic mutation; a receipt cannot select its own resource policy. */
export function applyPairedRecharge(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,actor=state.find(c=>c.id===change.entityId);
 if(change.type!==PAIRED_RECHARGE||!actor||Object.keys(d).length!==5||typeof d.actionId!=='string'||
    change.source.id!==d.actionId||change.source.kind!=='feat'||typeof d.grantSourceId!=='string'||
    typeof d.encounterId!=='string'||typeof d.round!=='number'||typeof d.delay!=='number')
  throw Error('Invalid paired recharge receipt');
 const b=binding(actor,d.actionId);
 if(!b||b.sourceId!==d.grantSourceId)throw Error('Paired recharge grant unavailable');
 const abilityResources=spendAbilityResource(actor.abilityResources,actor.id,b.key,b.policy,{encounterId:d.encounterId,round:d.round},d.delay);
 return state.map(c=>c.id===actor.id?{...c,abilityResources}:c);
}
