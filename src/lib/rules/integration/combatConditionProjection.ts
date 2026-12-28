import {PACK_SEEK} from './unattendedItemIdentity';
import {airImpulsePledged} from './kineticistJunctions';
import {L4_CLASS_FEAT_ACTION_SPECS} from './l4ClassFeatActionSpecs';
import {relinquishedActionIssue} from '../../animistPractices';
import {battleFormRestriction} from './battleFormState';
import {nimbleCrawlRank} from '../exploration/lowLevelSkillFeats';
import {compiledSoundSuppressed} from '../effects/compiledEffects';
import {activeDeadweight} from './deadweightMutagenRules';
import {isPrototypeConstruct,turretActive,TURRET_ACTION,turretEligible} from './constructCompanion';
import {timedConsumableCheckModifiers} from './timedConsumableEffects';
import {hasLiveTimedProperty} from './liveCompiledEffects';
import {oracleCurseConditions} from '../../oracleClass';
import {waterboundReactionBlocked} from './monsterWaterbound';
import {painFrenzyActive} from './krooth';
import {isMeldedSummoner} from '../combat/eidolonTether';
import type { Combatant } from '../../../types/pf2e';
import { conditionRestrictions, effectiveConditions, type ConditionAction, type ConditionEffect, type ConditionRestriction } from '../effects/conditions';

type ProjectedOwner = Pick<Combatant,'conditions'>&Partial<Pick<Combatant,'side'|'className'|'playerSubclass'|'playerSpecials'|'weapons'|'heldWeaponHands'|'constructPrototype'|'constructBreakthrough'|'sourceScopedEffects'|'compiledEffects'|'id'|'level'|'companionKind'|'masterCombatantId'|'isSummoned'|'feats'|'skillRanks'>>;
type ConditionOwner = ProjectedOwner&Pick<Combatant,'id'>;
type ActingOwner = ProjectedOwner&Pick<Combatant,'defeated'>&Partial<Pick<Combatant,'battleForm'|'currentHp'|'burrowDepthFt'|'sourceScopedEffects'|'id'>>;
/** An air impulse of two or more actions. Elemental Blast has its own way to move first. */
const isAirImpulse=(action:ConditionAction)=>action.traits.includes('impulse')&&action.traits.includes('air')&&(action.id.startsWith('kineticist:')||(L4_CLASS_FEAT_ACTION_SPECS.find(s=>s.id===action.id)?.cost??1)>1);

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
   ...(c.name==='Prone'&&actor.level!==undefined&&nimbleCrawlRank({...actor,level:actor.level})>=8?{proneWithoutOffGuard:true as const}:{}),
   ...(c.name==='Grabbed'&&c.attachment==='clinging-suckers'?{nonImmobilizingGrab:true as const}:{}),
   ...(c.name==='Clumsy'&&c.conditionValueMode==='additive'?{conditionValueMode:'additive' as const}:{}),
   ...(c.vsId===undefined?{}:{againstActorId:c.vsId}),
   ...(c.name==='Consumable Effect'?{checkModifiers:timedConsumableCheckModifiers(c)}:c.checkModifiers?{checkModifiers:c.checkModifiers}:{}),
   ...(c.allowedActionIds!==undefined?{allowedActionIds:c.compelledApproach?[...new Set([...c.allowedActionIds,'mount'])]:c.allowedActionIds}:{}),
 }));
 const deadweight=activeDeadweight(actor.conditions);
 if(deadweight)projected.push({id:'deadweight:encumbered',sourceId:deadweight.sourceId!,name:'encumbered',duration:{kind:'until-removed'}});
 // The source effect makes the recipient off-guard for its entire clock.
 // Do not create a second independently expiring Off-Guard condition.
 for(const [index,c] of actor.conditions.entries())if(c.name==='Dockhand Swig')projected.push({id:'legacy:'+index+':swig-off-guard',sourceId:'dockhand-swig',name:'off-guard',duration:{kind:'until-removed'}});
 // Titan Mauler's Clumsy 1 persists while the explicit oversized weapon is held,
 // even outside Rage; stowing it removes the projection, not other Clumsy sources.
 if(actor.side==='pc'&&actor.className?.toLowerCase()==='barbarian'&&/giant instinct/i.test([actor.playerSubclass,...(actor.playerSpecials??[])].join(' '))&&actor.weapons?.some(w=>w.titanMaulerOversized===true&&(actor.heldWeaponHands?.[w.id]??0)>0))
   projected.push({id:'titan-mauler:clumsy',sourceId:'titan-mauler',name:'clumsy',value:1,duration:{kind:'until-removed'}});
 if(turretActive(actor))projected.push({id:'construct:turret-immobilized',sourceId:'construct:turret',name:'immobilized',duration:{kind:'until-removed'}});
 // Oracular curse: Clumsy/Enfeebled/Stupefied equal to cursebound, projected so other sources stay separate.
 for(const k of oracleCurseConditions(actor as Combatant))projected.push({id:'oracle-curse:'+k.name,sourceId:'oracle-curse',name:k.name,value:k.value,duration:{kind:'until-removed'}});
 return projected;
}

/** The same inherited restrictions govern preview, execution, and resume.
 * Conditions with an observer-specific scope must not become global. */
export function compiledActionRestrictions(actor:ActingOwner,action:ConditionAction,nowSeconds?:number):ConditionRestriction[]{
 const form=battleFormRestriction(actor,action);if(form)return [{condition:'battle-form',reason:form}];
 const relinquished=action.reaction||action.id.trim().toLowerCase()==='reaction'?relinquishedActionIssue(actor,'reaction',action.traits):undefined;if(relinquished)return [{condition:'relinquished-control',reason:relinquished}];
 if((action.reaction||action.id.trim().toLowerCase()==='reaction')&&hasLiveTimedProperty(actor,'reactions-prohibited',{nowSeconds}))return [{condition:'timed-reaction-prohibition',reason:'Cannot use reactions during this effect'}];
 if(compiledSoundSuppressed(actor,{nowSeconds})&&action.traits.some(t=>['auditory','sonic'].includes(t.trim().toLowerCase())))return [{condition:'silence',reason:'Silence prohibits auditory actions and sonic attacks'}];
 return [];
}
export function combatActionRestrictions(actor:ActingOwner,action:ConditionAction,nowSeconds?:number):ConditionRestriction[]{
 if(actor.id&&isMeldedSummoner({id:actor.id,sourceScopedEffects:actor.sourceScopedEffects})&&action.id!=='actions:n5vwBnLSlIXL9ptp:dismiss'&&action.id!=='enemy-turn')return [{condition:'melded',reason:'While melded into your eidolon, you cannot act except to unmanifest your eidolon'}];
 if(actor.burrowDepthFt&&action.id!=='basic:burrow'&&action.id!=='enemy-turn'&&action.id!==PACK_SEEK)return [{condition:'underground',reason:'Surface before other actions'}];
 if(!action.reaction&&airImpulsePledged(actor)&&!isAirImpulse(action))return [{condition:'air-junction',reason:'You moved with the air junction: next comes an air impulse of two or more actions'}];
 if(action.traits?.some(t=>t.toLowerCase()==='teleportation')&&actor.conditions.some(c=>c.name==='Teleport Blocked'))return [{condition:'teleport-blocked',reason:'Teleportation effects cannot affect this creature'}];
 if(actor.conditions.some(c=>c.name==='Collapsed')&&!['basic:stand','stand','enemy-turn'].includes(action.id))return [{condition:'collapsed',reason:'Collapsed into bones: Stand to re-form first'}];
 if(actor.defeated||isPrototypeConstruct(actor)&&actor.currentHp===0)return [{condition:'defeated',reason:'Cannot act'}];
 if(isPrototypeConstruct(actor)&&action.traits?.some(t=>t.toLowerCase()==='manipulate')&&action.id!=='actions:naKVqd8POxcnGclz'&&!(action.id===TURRET_ACTION&&turretEligible(actor)))return [{condition:'construct-limbs',reason:'Prototype construct lacks manual dexterity'}];
 const compiled=compiledActionRestrictions(actor,action,nowSeconds);if(compiled.length)return compiled;
 if((action.reaction||action.id.trim().toLowerCase()==='reaction')&&actor.conditions.some(c=>c.name==='No Reactions'))return [{condition:'no-reactions',reason:'Cannot use reactions during this effect'}];
 if((action.reaction||action.id.trim().toLowerCase()==='reaction')&&painFrenzyActive(actor))return [{condition:'krooth-pain-frenzy',reason:'Cannot use reactions during Pain Frenzy'}];
 if((action.reaction||action.id.trim().toLowerCase()==='reaction')&&waterboundReactionBlocked(actor))return [{condition:'waterbound',reason:'Cannot use reactions while not touching water'}];
 return conditionRestrictions(projectCombatConditions(actor),action);
}

/** Authoritative condition option domain, not user-supplied toggle state.
 * Scope to the observer only when the consumer has an actual opponent. */
export function combatConditionOptions(actor:ConditionOwner,againstActorId?:string):string[]{
 return [...effectiveConditions(projectCombatConditions(actor),againstActorId)].sort().map(name=>'self:condition:'+name);
}

/** Traits of the board's basic skill-action choices. Aid is context-dependent. */
export type TacticalSkillKind='demoralize'|'trip'|'shove'|'reposition'|'grapple'|'disarm'|'feint'|'escape'|'aid'|'take_cover'|'regrip';
export function tacticalSkillAction(kind:TacticalSkillKind):ConditionAction{
 const traits:readonly string[]=kind==='demoralize'?['concentrate','auditory','emotion','fear','mental']:
   kind==='feint'?['mental']:
   kind==='regrip'?['manipulate']:
   ['trip','shove','reposition','grapple','disarm','escape'].includes(kind)?['attack']:[];
 return {id:kind==='take_cover'?'take-cover':kind,traits};
}
