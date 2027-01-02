import {untrainedIn} from './temporaryMutagenSkills';
import type {NumericModifier} from '../resolution/modifiers';
import {releaseContainment,type ContainmentGeometry} from './internalContainment';
import {resolveCombatSkillCheck} from '../combat/statistics';
import {targetScopedRollModifiers} from './combatConditionModifiers';
import {cooperationModifiers,consumeCriticalCooperation} from '../imports/archetypeGrants';
import {recallSubjectCheckModifiers,consumeRecallSubjectCheck} from './ancestryRecallRewards';
import {skillGuidanceBonus,consumeSkillGuidance} from '../../playerRules';
import {computeMAP} from '../../pf2eRules';
import {escapeMapPenalty} from '../exploration/lowLevelSkillFeats';
import {ancestrySickenedRecoveryBonus} from '../../ancestryCombatPassives';
import {ancestrySickenedRecoveryModifiers} from '../../ancestrySaveRules';
import {recoveryTreatmentModifiers} from './externalRemedyDefinitions';
import {markEscape,markHeldEscape} from './conditionResponses';
import {recordContortionistEscape} from './feintAttackEffects';
import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {cannotAct,hasCondition,resolveRolledEffectSave} from '../../combatEngine';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {reconcileCombatTemporaryHp} from './combatTemporaryHp';
import {isConditionFloor,reconcileConditionDependencies,validConditionRecoveryRiders} from './conditionDependencies';
import {impalementGrantValid,linkedImpalementParent,releaseImpalement} from './impalement';
import {sickenedRecovery,resolveRetch,resolveStand,resolveEscape} from '../effects/recovery';
import type {ConditionEffect} from '../effects/conditions';

/** Use the same pure recovery operation for the live action, retaining all
 * unrelated condition metadata. Taking Cover ends when the actor stands. */
export function settleStandConditions(conditions:readonly ConditionInstance[]):ConditionInstance[]{
 const projected:ConditionEffect[]=conditions.map((c,index)=>({id:String(index),sourceId:c.sourceId??'unattributed',name:c.name.toLowerCase().replace(/\s+/g,'-'),duration:{kind:'until-removed'}}));
 const remaining=new Set(resolveStand(projected,true).map(c=>c.id));
 return conditions.filter((c,index)=>remaining.has(String(index))&&c.name!=='Taking Cover');
}

export type SickenedRecoveryFloor = (state:readonly Combatant[], actorId:string)=>number;

/** Legacy persistence adapter. Index IDs are scoped to this synchronous plan only.
 * Never retain them across transactions or use them as durable effect identities. */
export function planRetch(state:readonly Combatant[],actorId:string,turnOwnerId:string,natural:number,
  recoveryFloor:SickenedRecoveryFloor=()=>0){
 const actor=state.find(c=>c.id===actorId);
 if(!actor||!(actorId===turnOwnerId||actor.masterCombatantId===turnOwnerId)||cannotAct(actor)||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||combatActionRestrictions(actor,{id:'retch',traits:[]}).length||!Number.isInteger(natural)||natural<1||natural>20)return null;
 const result=settleRetch(actor,natural,recoveryFloor(state,actorId));
 const debit=planCombatActionDebit(state,actorId,1,0,'basic:retch');
 if(!result||!debit)return null;
 const next=applyCombatActionDebit(state,debit).map(c=>c.id===actorId?reconcileCombatTemporaryHp({...c,conditions:result.conditions}):c);
 return {state:next,degree:result.degree,remaining:result.remaining,dc:result.dc};
}

/** "Can't reduce its sickened condition until it Escapes." */
const heldTogether=(c:ConditionInstance,all:readonly ConditionInstance[])=>c.lockedByHold===true&&all.some(h=>h!==c&&h.escapeBound===true&&h.sourceId===c.sourceId&&h.applicationId===c.applicationId);
/** Sickened that an affliction's stage, its bleeding or a hold keeps in place. */
const heldSickened=(c:ConditionInstance,all:readonly ConditionInstance[])=>c.name==='Sickened'&&(!!c.afflictionGrant||isConditionFloor(c)||heldTogether(c,all));
/** Pure Retch outcome; the action owner pays exactly once. */
export function settleRetch(actor:Combatant,natural:number,floor=0){
 if(!Number.isInteger(natural)||natural<1||natural>20)return null;
 const effects:ConditionEffect[]=actor.conditions.flatMap((c,index)=>c.name==='Sickened'&&!heldSickened(c,actor.conditions)?[{
   id:String(index),sourceId:c.sourceId??'legacy',name:'sickened',value:c.value??1,duration:{kind:'until-removed' as const},
   ...(Number.isSafeInteger(c.spellDC)&&c.spellDC!>0?{recoveryDC:c.spellDC}:{})
 }]:[]);
 const plan=sickenedRecovery(effects);
 if(plan.kind!=='save')return null;
 const value=Math.max(0,...effects.map(e=>e.value??0));
 if(!Number.isSafeInteger(floor)||floor<0)return null;
 const selected=actor.conditions[Number(plan.sourceId)];
 if(selected?.automaticRetch===true&&validConditionRecoveryRiders(selected)){
  const conditions=reconcileConditionDependencies(actor.conditions.filter((_,index)=>String(index)!==plan.sourceId));
  return {conditions,degree:'success' as const,remaining:Math.max(0,...conditions.filter(c=>c.name==='Sickened').map(c=>c.value??1)),dc:plan.dc};
 }
 // What an affliction keeps in place is as low as Retching can go.
 const held=Math.max(0,...actor.conditions.filter(c=>heldSickened(c,actor.conditions)).map(c=>c.value??1));
 if(value<=Math.max(floor,held))return null;
 const check=resolveRolledEffectSave(actor,'fortitude',natural,plan.dc,undefined,[...recoveryTreatmentModifiers(actor,'Sickened'),...ancestrySickenedRecoveryModifiers(actor)]);
 const recovered=resolveRetch(effects,plan.sourceId,check.degree,floor,ancestrySickenedRecoveryBonus(actor));
 const byIndex=new Map(recovered.map(e=>[e.id,e.value]));
 const remaining=Math.max(held,...recovered.map(e=>e.value??0));
 const conditions=actor.conditions.flatMap((k,index)=>{
   if(k.name!=='Sickened'||heldSickened(k,actor.conditions))return [k];
   const value=byIndex.get(String(index));
   return value?[{...k,value}]:[];
 });
 return {conditions:reconcileConditionDependencies(conditions),degree:check.degree,remaining,dc:plan.dc};
}

const sameEscapeHold=(a:ConditionInstance,b:ConditionInstance)=>a!==b&&a.escapeBound===true&&b.escapeBound===true&&a.sourceId===b.sourceId&&a.applicationId===b.applicationId;
/** A restraint is selected by its live source, never by proximity to another
 * creature. Unknown DCs require adjudication rather than an invented value. */
export function escapeChoices(actor:Pick<Combatant,'conditions'>,state:readonly Combatant[],
  sourceDC:(source:Combatant,target:Pick<Combatant,'conditions'>)=>number){
 return actor.conditions.flatMap((c,index)=>{
   if(c.name==='Impaled'){return impalementGrantValid(c)?[{condition:c,index,dc:c.spellDC!}]:[];}
   // One hold can both slow and immobilize: it is a single Escape.
   const rank=(k:ConditionInstance,i:number)=>(k.name==='Escape-bound Speed Penalty'?1000:0)+i;
   if(actor.conditions.some((o,i)=>sameEscapeHold(o,c)&&rank(o,i)<rank(c,index)))return [];
   if(c.escapeBound||c.name==='Escape-bound Speed Penalty')return validConditionRecoveryRiders(c)?[{condition:c,index,dc:c.spellDC!}]:[];
   if(!['Grabbed','Restrained','Immobilized'].includes(c.name)||linkedImpalementParent(c,actor.conditions))return [];
   const source=state.find(x=>x.id===c.sourceId&&(!x.defeated||!!c.internalContainment));
   const dc=c.spellDC??(source?sourceDC(source,actor):undefined);
   if(dc===undefined||!Number.isSafeInteger(dc)||dc<=0)return [];
   return [{condition:c,index,dc}];
 // Whoever holds it comes before what merely clings to it.
 }).sort((a,b)=>Number(a.condition.name==='Attached Larva')-Number(b.condition.name==='Attached Larva'));
}
/** Only a live creature's actual hold establishes a creature-specific Escape
 * task. Environmental restraints and unrelated spell DCs remain independent. */
function escapeCreature(condition:ConditionInstance,state:readonly Combatant[]){
 if(condition.environmentalRestraint||condition.name==='Impaled'||condition.spellDC&&!condition.combatGrabHold&&!condition.holdingReachFt)return;
 return state.find(c=>c.id===condition.sourceId&&!c.defeated);
}
export function escapeRolledStatistic(actor:Combatant,condition:ConditionInstance,state:readonly Combatant[],skill:'athletics'|'acrobatics',bonus:readonly NumericModifier[]=[]){
 const target=escapeCreature(condition,state);
 const extra=[{source:'guidance',type:'status' as const,value:skillGuidanceBonus(actor.conditions)},...bonus,
  ...(target?[...cooperationModifiers(actor,target.id,'escape',skill),...recallSubjectCheckModifiers(actor,target.id),...targetScopedRollModifiers(actor,'skill',target.id)]:[])];
 const map=escapeMapPenalty(actor,skill,actor.attacksThisTurn,computeMAP(actor.attacksThisTurn,[]));
 return {skill,map,total:resolveCombatSkillCheck(actor,skill,extra,'escape','escape',target?{traits:target.traits}:undefined).total+map};
}
const MAGICAL=new Set(['magical','arcane','divine','occult','primal']);
/** End every magical hold of this rank or lower without a check. A creature's
 * own magical ability has half its level, rounded up, as its rank. */
export function releaseMagicalHolds(actor:Combatant,state:readonly Combatant[],rank:number):Combatant{
 const rankOf=(c:ConditionInstance)=>{
  if(c.counteractTarget?.kind==='spell')return c.counteractTarget.rank;
  const level=c.effectTraits?.some(t=>MAGICAL.has(t))?c.counteractTarget?.level??state.find(a=>a.id===c.sourceId)?.level:undefined;
  return level===undefined?undefined:Math.ceil(level/2);
 };
 const held=()=>next.conditions.find(c=>!refused.has(c)&&['Immobilized','Grabbed','Restrained'].includes(c.name)&&(rankOf(c)??Infinity)<=rank),refused=new Set<ConditionInstance>();
 let next=actor;
 for(let c=held();c;c=held()){next=settleEscapeConditions(next,c,'success');if(next.conditions.includes(c))refused.add(c);}
 return next;
}
/** Settle roll-owned effects after the selected restraint's outcome. Fixed
 * proficiency checks never spend Guidance or a modifier-only task reward. */
export function settleEscapeRollRewards(actor:Combatant,condition:ConditionInstance,state:readonly Combatant[],skill:'athletics'|'acrobatics',assured:boolean):Combatant{
 if(assured)return actor;
 const target=escapeCreature(condition,state);
 const conditions=target?consumeCriticalCooperation({...actor,conditions:consumeRecallSubjectCheck(actor,target.id)},target.id,'escape',skill):actor.conditions;
 return {...actor,conditions:consumeSkillGuidance(conditions,untrainedIn(actor,skill))};
}
export function settleEscapeConditions(actor:Combatant,selected:ConditionInstance,degree:import('../effects/afflictions').SaveDegree,context?:{skill:string;creatureId?:string}):Combatant{
 const index=actor.conditions.indexOf(selected);
 // Replayed state can contain new object references: match a unique exact record.
 const matches=actor.conditions.flatMap((c,i)=>c===selected||JSON.stringify(c)===JSON.stringify(selected)?[i]:[]);
 const chosen=index>=0?index:matches.length===1?matches[0]:-1;
 if(chosen<0)return actor;
 const selectedGrant=actor.conditions[chosen];
 // Interior Escape requires board placement and associated release. The
 // state-level owner below handles its successes, not this condition-only helper.
 if(selectedGrant.internalContainment&&(degree==='success'||degree==='criticalSuccess'))return actor;
 if(selectedGrant.name==='Impaled')return releaseImpalement(actor,selectedGrant,degree);
 // A linked immobilization is not a second Escape choice.
 if(linkedImpalementParent(selectedGrant,actor.conditions))return actor;
 const effects:ConditionEffect[]=actor.conditions.map((c,i)=>({id:String(i),sourceId:c.sourceId??'unattributed',name:c.name.toLowerCase().replace(/\s+/g,'-'),duration:{kind:'until-removed'}}));
 const result=resolveEscape(effects,[String(chosen)],degree);
 const remaining=new Set(result.effects.map(c=>c.id));
 if(!remaining.has(String(chosen)))actor.conditions.forEach((c,i)=>{if(sameEscapeHold(c,selectedGrant))remaining.delete(String(i));});
 let next=reconcileCombatTemporaryHp({...actor,conditions:reconcileConditionDependencies(actor.conditions.filter((c,i)=>remaining.has(String(i)))),...(result.escapeLockedThisTurn?{escapeLockedThisTurn:true}:{})});
 const escapedCondition=actor.conditions[chosen];
 if(!remaining.has(String(chosen))&&context?.creatureId&&context.creatureId===escapedCondition.sourceId&&
    !escapedCondition.environmentalRestraint&&(!escapedCondition.spellDC||escapedCondition.combatGrabHold||escapedCondition.holdingReachFt))
  next=recordContortionistEscape(next,context.creatureId,degree,context.skill);
 // A short board-authorized suspension owns its release position. Do not
 // move on failure, remove another hold, or synthesize a fall from height.
 const escaped=actor.conditions[chosen],s=escaped.environmentalRestraint?.suspension;
 if(!remaining.has(String(chosen))&&s&&actor.x===s.x&&actor.y===s.y&&actor.zFt===s.heldZFt&&Number.isFinite(s.groundZFt)&&s.heldZFt-s.groundZFt>0&&s.heldZFt-s.groundZFt<5&&
    !next.conditions.some(c=>c.environmentalRestraint?.suspension||c.name==='Flying'||c.name==='Climbing'))return {...next,zFt:s.groundZFt};
 return next;
}


/** Escape's board-aware owner. Internal release must place the actor in
 * legal exterior space, restore breath, and drop any separate jaw grip. */
export function settleEscapeState(state:Combatant[],actorId:string,selected:ConditionInstance,degree:import('../effects/afflictions').SaveDegree,g:ContainmentGeometry,context?:{skill:string;creatureId?:string}):Combatant[]{
 const actor=state.find(c=>c.id===actorId);
 if(!actor)return state;
 if(selected.internalContainment&&(degree==='success'||degree==='criticalSuccess')){
  if(!actor.conditions.some(c=>JSON.stringify(c)===JSON.stringify(selected)))return state;
  const released=releaseContainment(state,actorId,g,'escape');
  return released?.map(c=>c.id===actorId?markEscape(c,context?.creatureId):c)??state;
 }
 const tried=state.map(c=>{
  if(c.id!==actorId)return c;
  const settled=settleEscapeConditions(c,selected,degree,context);
  return degree==='success'||degree==='criticalSuccess'?markEscape(settled,context?.creatureId):settled;
 });
 const held=['Grabbed','Restrained'].includes(selected.name);
 return held?markHeldEscape(tried,actorId,selected.sourceId,degree==='failure'||degree==='criticalFailure'):tried;
}
