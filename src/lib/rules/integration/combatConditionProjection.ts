import {painFrenzyActive} from './krooth';
import type { Combatant } from '../../../types/pf2e';
import { conditionRestrictions, effectiveConditions, type ConditionAction, type ConditionEffect, type ConditionRestriction, type EffectCheckModifier } from '../effects/conditions';

/** Compatibility data for older saves. New content should declare contributions
 * at application, not add names to the universal condition evaluator. */
const legacyEffectCheckModifiers: Readonly<Record<string, readonly EffectCheckModifier[]>> = {
 'Distracting Feint': [{kind:'check',selector:'perception',type:'circumstance',value:-2},{kind:'check',selector:'reflex',type:'circumstance',value:-2}],
 'Catfolk Dance': [{kind:'check',selector:'reflex',type:'circumstance',value:-2}],
 'Goblin Song': [{kind:'check',selector:'perception',type:'status',value:-1},{kind:'check',selector:'save',attribute:'wis',type:'status',value:-1}],
};
type ProjectedOwner = Pick<Combatant,'conditions'>&Partial<Pick<Combatant,'side'|'className'|'playerSubclass'|'playerSpecials'|'weapons'|'heldWeaponHands'>>;
type ConditionOwner = ProjectedOwner&Pick<Combatant,'id'>;
type ActingOwner = ProjectedOwner&Pick<Combatant,'defeated'>;

/** Read-only bridge: the legacy list remains the persistence owner. The
 * synthetic IDs are local to this projection, not durable effect identities.
 * Never use these projected durations to expire or mutate live conditions. */
export function projectCombatConditions(actor:ProjectedOwner):ConditionEffect[]{
 const conditions=actor.conditions.flatMap(c=>c.name==='Enlarged'&&c.sizeChange?[c,{...c,name:'Clumsy' as const,value:1}]:c.name==='Champion Revealing Light'&&(c.value??1)>0?[c,{...c,name:'Dazzled' as const}]:[c]);
 const projected:ConditionEffect[]=conditions.map((c,index)=>({
   id:'legacy:'+index,sourceId:c.sourceId??'legacy',
   name:c.name.trim().toLowerCase().replace(/\s+/g,'-'),
   duration:{kind:'until-removed'},
   ...(c.value===undefined?{}:{value:c.value}),
   ...(c.vsId===undefined?{}:{againstActorId:c.vsId}),
   ...(Object.prototype.hasOwnProperty.call(legacyEffectCheckModifiers,c.name)?{checkModifiers:legacyEffectCheckModifiers[c.name]}:{}),
 }));
 // The source effect makes the recipient off-guard for its entire clock.
 // Do not create a second independently expiring Off-Guard condition.
 for(const [index,c] of actor.conditions.entries())if(c.name==='Dockhand Swig')projected.push({id:'legacy:'+index+':swig-off-guard',sourceId:'dockhand-swig',name:'off-guard',duration:{kind:'until-removed'}});
 // Titan Mauler's Clumsy 1 persists while the explicit oversized weapon is held,
 // even outside Rage; stowing it removes the projection, not other Clumsy sources.
 if(actor.side==='pc'&&actor.className?.toLowerCase()==='barbarian'&&/giant instinct/i.test([actor.playerSubclass,...(actor.playerSpecials??[])].join(' '))&&actor.weapons?.some(w=>w.titanMaulerOversized===true&&(actor.heldWeaponHands?.[w.id]??0)>0))
   projected.push({id:'titan-mauler:clumsy',sourceId:'titan-mauler',name:'clumsy',value:1,duration:{kind:'until-removed'}});
 return projected;
}

/** The same inherited restrictions govern preview, execution, and resume.
 * Conditions with an observer-specific scope must not become global. */
export function combatActionRestrictions(actor:ActingOwner,action:ConditionAction):ConditionRestriction[]{
 if(actor.defeated)return [{condition:'defeated',reason:'Cannot act'}];
 if(action.id==='reaction'&&painFrenzyActive(actor))return [{condition:'krooth-pain-frenzy',reason:'Cannot use reactions during Pain Frenzy'}];
 return conditionRestrictions(projectCombatConditions(actor),action);
}

/** Authoritative condition option domain, not user-supplied toggle state.
 * Scope to the observer only when the consumer has an actual opponent. */
export function combatConditionOptions(actor:ConditionOwner,againstActorId?:string):string[]{
 return [...effectiveConditions(projectCombatConditions(actor),againstActorId)].sort().map(name=>'self:condition:'+name);
}
