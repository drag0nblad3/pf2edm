import type { Combatant } from '../../../types/pf2e';
import { conditionRestrictions, effectiveConditions, type ConditionAction, type ConditionEffect, type ConditionRestriction } from '../effects/conditions';

type ConditionOwner = Pick<Combatant,'id'|'conditions'>;
type ActingOwner = Pick<Combatant,'conditions'|'defeated'>;

/** Read-only bridge: the legacy list remains the persistence owner. The
 * synthetic IDs are local to this projection, not durable effect identities.
 * Never use these projected durations to expire or mutate live conditions. */
export function projectCombatConditions(actor:Pick<Combatant,'conditions'>):ConditionEffect[]{
 const conditions=actor.conditions.flatMap(c=>c.name==='Enlarged'&&c.sizeChange?[c,{...c,name:'Clumsy' as const,value:1}]:[c]);
 return conditions.map((c,index)=>({
   id:'legacy:'+index,sourceId:c.sourceId??'legacy',
   name:c.name.trim().toLowerCase().replace(/\s+/g,'-'),
   duration:{kind:'until-removed'},
   ...(c.value===undefined?{}:{value:c.value}),
   ...(c.vsId===undefined?{}:{againstActorId:c.vsId}),
 }));
}

/** The same inherited restrictions govern preview, execution, and resume.
 * Conditions with an observer-specific scope must not become global. */
export function combatActionRestrictions(actor:ActingOwner,action:ConditionAction):ConditionRestriction[]{
 if(actor.defeated)return [{condition:'defeated',reason:'Cannot act'}];
 return conditionRestrictions(projectCombatConditions(actor),action);
}

/** Authoritative condition option domain, not user-supplied toggle state.
 * Scope to the observer only when the consumer has an actual opponent. */
export function combatConditionOptions(actor:ConditionOwner,againstActorId?:string):string[]{
 return [...effectiveConditions(projectCombatConditions(actor),againstActorId)].sort().map(name=>'self:condition:'+name);
}
