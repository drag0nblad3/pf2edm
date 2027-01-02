import {quickstrikeWeapons} from '../effects/compiledCoatings';
import {equipmentUsable} from '../resolution/equipmentDurability';
import {embeddedTooth,embeddedBleedLocked} from '../integration/embeddedInjury';
import {animalShieldReach} from '../integration/animalShield';
import {expireStumblingOpenings} from '../integration/stumblingStance';
import {expireFloodStance,outlastingSpellShield,spellShieldHolds} from '../../earlyClassFeatures';
import {reconcileTrance} from '../integration/spiritTrance';
import {activeDeadweight} from '../integration/deadweightMutagenRules';
import {isElapsedRecoveryLocked} from '../effects/elapsedRecoveryLock';
import {turretActive} from '../integration/constructCompanion';
import {isPrototypeConstruct} from '../integration/constructCompanion';
import {awaitsCommand,startCommandedTurn} from '../effects/commandedTurn';
import {advanceFirstActionCondition} from '../effects/firstActionCondition';
import {settleRestoredSpace} from './sizeEffects';
import {reconcileCombatTemporaryHp,advanceCombatTemporaryHp} from '../integration/combatTemporaryHp';
import {detectionFor} from './stealthDetection';
import {availableHands} from '../../playerRules';
import {reconcileGraspingReach} from '../../ancestryFeatEffects';
import {reconcileFighterStance} from '../integration/fighterStances';
import type { Combatant, ConditionInstance, ConditionName } from '../../../types/pf2e';
import { invisibleUnseenFor } from '../integration/wispVisibility';
import { mergePersistentCondition } from '../integration/persistentDamage';
import {reconcileConditionDependencies,isConditionFloor} from '../integration/conditionDependencies';
import { tickCombatOwnedEffects } from '../integration/liveCompiledEffects';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {effectiveCombatSkillRank} from '../integration/temporaryMutagenSkills';
import { combinedConditionValue,reduceCondition,type ConditionEffect } from '../effects/conditions';
import { recoverActions } from '../resolution/resources';
import { advanceDuration,advanceTurnSustainClock,conditionSustainClock,writeConditionSustainClock,hasConditionSustainClock } from '../effects/durations';
import { restoreExpiredSize, meleeReachFt, type SizeGeometry } from './sizeEffects';
import { creatureDistanceFt, withinCreatureReach,isNear} from './gridGeometry';

const EMOTION_CONDITIONS:ReadonlySet<ConditionName>=new Set(['Frightened','Fascinated','Raging']);
/** Whether Calm / Deeply Calmed suppresses emotion effects on this creature. */
export function emotionSuppressed(c:Pick<Combatant,'conditions'>):boolean{
  return c.conditions.some(cond=>cond.name==='Calmed'||cond.name==='Deeply Calmed');
}
export function hasCondition(c: Combatant, name: ConditionName): boolean {
  if(EMOTION_CONDITIONS.has(name)&&emotionSuppressed(c))return false;
  return name==='Encumbered'&&!!activeDeadweight(c.conditions)||name==='Immobilized'&&turretActive(c)||c.conditions.some(cond => cond.name===name || name==='Dazzled'&&cond.name==='Champion Revealing Light'&&(cond.value??1)>0);
}

/** How `observer` perceives `c`: Undetected/Hidden apply to everyone, or only to `vsId` when set (Avoid Notice). */
export function unseenStateFor(c: Combatant, observer: Combatant): 'undetected' | 'hidden' | null {
  const wisp=invisibleUnseenFor(c,observer);
  if(wisp)return wisp;
  const detection=detectionFor(c.conditions,observer.id);
  return detection==='observed'?null:detection;
}

export function getConditionValue(c: Combatant, name: ConditionName): number {
  if(EMOTION_CONDITIONS.has(name)&&emotionSuppressed(c))return 0;
  const matching=c.conditions.filter(cond=>cond.name===name);
  if(name==='Clumsy'&&matching.some(k=>k.conditionValueMode==='additive'))return combinedConditionValue(matching,hasCondition(c,'Encumbered')?1:0);
  return Math.max(name==='Encumbered'&&activeDeadweight(c.conditions)?1:0,...matching.map(cond=>cond.value??1));
}

/** A creature benefits from only one of the pair: the newer replaces the older. */
const DISPLACES: Partial<Record<ConditionInstance['name'], ConditionInstance['name']>> = { Boosted: 'Reinforced', Reinforced: 'Boosted' };
export function addOrUpdateCondition(
  conditions: ConditionInstance[],
  incoming: ConditionInstance,
  hasBravery = false
): ConditionInstance[] {
  if(incoming.name==='Persistent Damage')return mergePersistentCondition(conditions,incoming);
  let effectiveValue = incoming.value;
  // Existing Frightened applications without a value mean 1, consistent
  // with getConditionValue. Apply acquisition reduction before merging.
  if (incoming.name === 'Frightened' && hasBravery) {
    effectiveValue = Math.max(0, (effectiveValue ?? 1) - 1);
    if (effectiveValue === 0) return conditions;
  }

  // All declared sources occupy independent slots, regardless of content name.
  const sameSlot = (c: ConditionInstance) =>
    c.name === incoming.name &&
    (c.vsId ?? '') === (incoming.vsId ?? '') &&
    (incoming.name!=='Sickened'||(c.sourceId===incoming.sourceId&&c.spellDC===incoming.spellDC)) &&
    c.sourceId===incoming.sourceId &&
    c.applicationId===incoming.applicationId &&
    (incoming.name!=='Quickened'||(c.sourceId===incoming.sourceId&&JSON.stringify(c.extraActions)===JSON.stringify(incoming.extraActions))) &&
    (!!c.endsOutsideSourceHandReach===!!incoming.endsOutsideSourceHandReach) &&
    (!!c.fighterPressOffGuard===!!incoming.fighterPressOffGuard);

  const existing = conditions.find(sameSlot);
  // A weaker Sickened application must not replace the stronger application's recovery DC.
  // Different sources or recovery DCs occupy independent Sickened slots.
  if(incoming.name==='Sickened'&&existing&&typeof effectiveValue==='number'&&(existing.value??1)>effectiveValue)return conditions;
  if(effectiveValue===0)return conditions;
  const displaced = DISPLACES[incoming.name];
  const next = conditions.filter((c) => !sameSlot(c) && c.name !== displaced);
  if (existing && incoming.refreshValue!=='replace' && typeof existing.value === 'number' && typeof effectiveValue === 'number') {
    next.push({
      ...incoming,
      value: Math.max(existing.value, effectiveValue),
      // Refreshing a still-active condition is not a new case for Misery.
      ...(existing.miseryExtended?{miseryExtended:true}:{}),
    });
  } else {
    next.push({ ...incoming, value: effectiveValue });
  }
  return next;
}

/** Source-bound conditions expire permanently at the first movement that
 * breaks reach; keep unrelated applications of the same condition intact. */
export function conditionWithinSourceReach(owner:Combatant,condition:ConditionInstance,state:readonly Combatant[]):boolean{
 if(condition.name==='Animal Shield')return animalShieldReach(owner,condition,state);
 if(condition.name==='Devoted Guardian'){
   const source=state.find(c=>c.id===condition.sourceId),shield=source?.shield;
   return !!source&&!cannotAct(source)&&!owner.defeated&&source.shieldHeld===true&&!!shield&&equipmentUsable(shield)&&hasCondition(source,'Shield Raised')&&isNear(source,owner,5);
 }
 if(condition.staysWithin){
   const holder=state.find(c=>c.id===condition.sourceId);
   return !!holder&&holder.x===condition.staysWithin.x&&holder.y===condition.staysWithin.y;
 }
 if(condition.endsBeyondFt!==undefined){
   const origin=state.find(c=>c.id===condition.sourceId);
   return !!origin&&!origin.defeated&&!(condition.endsWithSourceAwareness&&(origin.currentHp<=0||origin.conditions.some(c=>c.name==='Unconscious')))&&creatureDistanceFt(origin,owner)<=condition.endsBeyondFt;
 }
 if(!condition.endsOutsideSourceHandReach&&condition.holdingReachFt===undefined)return true;
 const source=state.find(c=>c.id===condition.sourceId);
 return !!source&&!source.defeated&&(!(condition.combatGrabHold||condition.holdingReachFt!==undefined)||(!owner.defeated&&!cannotAct(source)))&&withinCreatureReach(source,owner,condition.holdingReachFt??meleeReachFt(source));
}
/** "But the effect persists for 3 rounds after leaving the aura." */
function outside(owner:Combatant,{endsBeyondFt:_,lingersRounds,...c}:ConditionInstance):ConditionInstance[]{
 return lingersRounds?[{...c,durationRounds:lingersRounds,expiresOnId:owner.id,expiresAt:'end'}]:[];
}
/** Whether a move action could take this creature here, past whoever locks it down. */
export function mayMoveTo(actor:Combatant,at:{x:number;y:number;zFt?:number},state:readonly Combatant[]):boolean{
 return actor.conditions.every(c=>{
  const holder=c.staysWithin&&state.find(s=>s.id===c.sourceId);
  return !holder||withinCreatureReach(holder,{...actor,...at},c.staysWithin!.reachFt);
 });
}
export function reconcileReachBoundConditions(state:Combatant[]):Combatant[]{
 let changed=false;
 const next=state.map(c=>{
   const conditions=reconcileConditionDependencies(c.conditions.flatMap(k=>conditionWithinSourceReach(c,k,state)?[k]:outside(c,k)));
   const base=conditions.length===c.conditions.length&&conditions.every((k,i)=>k===c.conditions[i])?c:{...c,conditions};
   const withReach=reconcileGraspingReach(base);
   const nextActor=reconcileCombatTemporaryHp(reconcileFighterStance(withReach));
   if(nextActor===c)return c;
   changed=true;return nextActor;
 });
 // Count surviving holds after reconciliation so expiration, Escape, forced
 // separation and defeat return the hand exactly once.
 const holds=new Map<string,number>();
 for(const target of next)for(const condition of target.conditions)
   if(condition.combatGrabHold&&condition.sourceId)holds.set(condition.sourceId,(holds.get(condition.sourceId)??0)+1);
 const hands=next.map(actor=>{
   const count=holds.get(actor.id)??0,previous=actor.combatGrabHands??0;
   if(count===previous)return actor;
   changed=true;
   const updated={...actor,combatGrabHands:count};
   return {...updated,freeHands:actor.heldWeaponHands?availableHands(updated):Math.max(0,Math.min(2,(actor.freeHands??2)+previous-count))};
 });
 return changed?hands:state;
}
export function removeCondition(conditions: ConditionInstance[], name: ConditionName): ConditionInstance[] {
  // Affliction-owned conditions end at their source lifecycle boundary.
  return reconcileConditionDependencies(conditions.filter((c) => c.name !== name || !!c.afflictionGrant || !!c.affliction || isElapsedRecoveryLocked(c)||isConditionFloor(c)||embeddedTooth(c)||embeddedBleedLocked(c)));
}

/** Remove a single declared grant without deleting another actor's contribution. */
export function removeLiveConditionSource(conditions:readonly ConditionInstance[], name:ConditionName, sourceId:string, applicationId?:string):ConditionInstance[]{
 return reconcileConditionDependencies(conditions.filter(c=>isElapsedRecoveryLocked(c)||isConditionFloor(c)||embeddedTooth(c)||embeddedBleedLocked(c)||!(c.name===name&&c.sourceId===sourceId&&(applicationId===undefined||c.applicationId===applicationId))));
}

/**
 * Counts down condition durations for the turn that is starting or ending.
 * A condition counts down on the turn of `expiresOnId` (default: its owner) at `expiresAt`
 * (default: end of turn), and is removed when it reaches 0.
 */
export function tickConditionDurations(
  combatants: Combatant[],
  turnOwnerIds: string[],
  phase: 'start' | 'end',
  sizeGeometry?:SizeGeometry
): { combatants: Combatant[]; expired: Array<{ combatantId: string; name: ConditionName }> } {
  const owners = new Set(turnOwnerIds);
  const expired: Array<{ combatantId: string; name: ConditionName }> = [];
  const next = combatants.map((c) => {
    let changed = false;
    const conds: ConditionInstance[] = [];
    for (const original of c.conditions) {
      let cond=original;
      if(cond.name==='Deft Cooperation'&&cond.cooperationTask?.waiting&&owners.has(c.id)&&phase==='start'){
        cond={...cond,cooperationTask:{...cond.cooperationTask,waiting:false}};
        changed=true;
      }
      if(owners.has(c.id)&&cond.firstActionWindow){
       const advanced=advanceFirstActionCondition(cond,phase);
       if(advanced!==cond)changed=true;
       if(!advanced){expired.push({combatantId:c.id,name:cond.name});continue;}
       cond=advanced;
      }
      // Sustained applications own both the short renewal window and the cap.
      // Do not also advance the ordinary duration or tick a second counter.
      if(hasConditionSustainClock(cond)){
        const clock=conditionSustainClock(cond);
        if(!clock){changed=true;expired.push({combatantId:c.id,name:cond.name});continue;}
        const remaining=owners.has(clock.ownerId)?advanceTurnSustainClock(clock,{kind:'turn',actorId:clock.ownerId,boundary:phase}):clock;
        if(!remaining){changed=true;expired.push({combatantId:c.id,name:cond.name});continue;}
        if(remaining!==clock){changed=true;cond=writeConditionSustainClock(cond,remaining);}
        conds.push(cond);
        continue;
      }
      // It ends with its holder's turn, unless they Cast a Spell during it.
      if(cond.castWound&&phase==='end'&&owners.has(c.id)){
        changed=true;
        if(!cond.castWound.cast){expired.push({combatantId:c.id,name:cond.name});continue;}
        const {cast:_cast,paidAt:_paidAt,...castWound}=cond.castWound;
        cond={...cond,castWound};
      }
      if(cond.spellShield&&!spellShieldHolds(c,cond.spellShield)){changed=true;expired.push({combatantId:c.id,name:cond.name});continue;}
      if (typeof cond.durationRounds !== 'number') {
        conds.push(cond);
        continue;
      }
      const clockId = cond.expiresOnId ?? c.id;
      const at = cond.expiresAt ?? 'end';
      if (!owners.has(clockId) || at !== phase) {
        conds.push(cond);
        continue;
      }
      changed = true;
      const remaining = advanceDuration({ kind: 'turns', actorId: clockId, boundary: at, remaining: cond.durationRounds },
        { kind: 'turn', actorId: clockId, boundary: phase });
      const outlasts=remaining?undefined:outlastingSpellShield(c,cond);
      if(outlasts)conds.push(outlasts);
      else if (!remaining) { expired.push({ combatantId: c.id, name: cond.name }); for(const waiting of cond.suppressed??[])conds.splice(0,conds.length,...addOrUpdateCondition(conds,waiting)); }
      else if (remaining.kind === 'turns') conds.push({ ...cond, durationRounds: remaining.remaining });
      else throw Error('Unexpected turn duration');
    }
    const suppressAura=c.hasChampionsReaction&&!c.championAuraSuppressed&&c.conditions.some(x=>x.name==='Unconscious');
    const retained=reconcileConditionDependencies(conds);
    for(const removed of conds.filter(k=>!retained.includes(k)))expired.push({combatantId:c.id,name:removed.name});
    const updated=changed||suppressAura||retained.length!==conds.length ? { ...c, conditions: retained, ...(suppressAura?{championAuraSuppressed:true}:{}) } : c;
    const nextActor=phase==='start'&&owners.has(c.id)&&updated.stanceState?{...updated,stanceTurnSequence:(updated.stanceTurnSequence??0)+1}:updated;
    const stanceTick=phase==='end'&&owners.has(c.id)?expireStumblingOpenings(nextActor):nextActor;
    const ticked=tickCombatOwnedEffects(expireFloodStance(stanceTick),turnOwnerIds,phase);
    return reconcileTrance(c,reconcileCombatTemporaryHp(advanceCombatTemporaryHp(ticked,owners,phase)));
  });
  const restored=[...next];
  for(let i=0;i<restored.length;i++)restored[i]=settleRestoredSpace(combatants[i],restoreExpiredSize(combatants[i],restored[i],restored,sizeGeometry),restored,sizeGeometry);
  return { combatants: reconcileReachBoundConditions(restored), expired:expired.filter(e=>!restored.find(c=>c.id===e.combatantId)?.conditions.some(c=>c.name===e.name&&c.sizeChange)) };
}

/** True when the creature can't act (for flanking, reactions and turns). */
/** A timed Stunned condition prohibits actions until its owning clock expires. */
export const hasDurationStun=(c:Pick<Combatant,'conditions'>)=>c.conditions.some(k=>k.name==='Stunned'&&k.value===undefined);
export function cannotAct(c: Combatant): boolean {
  return (
    isPrototypeConstruct(c)&&c.currentHp===0 ||
    c.defeated ||
    hasCondition(c, 'Dying') ||
    hasCondition(c, 'Unconscious') ||
    hasCondition(c, 'Paralyzed') ||
    hasCondition(c, 'Petrified')
  );
}

/** Project only the applications relevant to numeric reduction; preserve the
 * original live records and clocks when applying the shared result. */
export function ownedConditionReduction(actor:Combatant,name:ConditionName,amount:number):number{
 const source='feats:MSyU208twPGKU16W';
 return amount===1&&(name==='Frightened'||name==='Stupefied')&&(effectiveCombatSkillRank(actor,'occultism')??0)>=6&&
  (ownsLowLevelSource(actor,source,8,'Skill')||ownsLowLevelSource(actor,source,8,'General'))?2:amount;
}
export function reduceLiveCondition(conditions:readonly ConditionInstance[],name:ConditionName,amount:number,owner?:Combatant):ConditionInstance[]{
 if(owner)amount=ownedConditionReduction(owner,name,amount);
 const canonical=name.toLowerCase().replace(/\s+/g,'-');
 const effects:ConditionEffect[]=conditions.flatMap((c,i)=>c.name===name&&!isElapsedRecoveryLocked(c)&&!isConditionFloor(c)?[{id:String(i),name:canonical,sourceId:c.sourceId??'unattributed',value:c.value??1,duration:{kind:'until-removed' as const}}]:[]);
 const values=new Map(reduceCondition(effects,canonical,amount).map(e=>[e.id,e.value]));
 return reconcileConditionDependencies(conditions.flatMap((c,i)=>c.name!==name||isElapsedRecoveryLocked(c)||isConditionFloor(c)?[c]:values.has(String(i))?[{...c,value:values.get(String(i))}]:[]));
}
/** One action budget for every combatant. Permissions belong to each grant. */
export function recoverLiveTurnActions(conditions:readonly ConditionInstance[],helpless=false){
 const effects:ConditionEffect[]=conditions.flatMap((c,i)=>{
  if(c.name!=='Slowed'&&c.name!=='Stunned'&&c.name!=='Quickened')return [];
  return [{id:String(i),name:c.name.toLowerCase(),sourceId:c.sourceId??'unattributed',duration:{kind:'until-removed' as const},...(c.name==='Quickened'?{extraActions:c.extraActions}:{value:c.value})}];
 });
 const recovered=recoverActions(effects);
 return {regular:helpless?0:recovered.pool.regular,quickened:!helpless&&recovered.pool.quickened===1,lostToStun:recovered.lostToStun,conditions:conditions.flatMap((c,i)=>{
  if(c.name!=='Stunned')return [c];
  const remaining=recovered.effects.find(e=>e.id===String(i));
  return remaining?[{...c,value:remaining.value}]:[];
 })};
}

/** Read live grants at payment time so an expired source cannot authorize an action. */
export function liveQuickenedActions(conditions:readonly ConditionInstance[]):readonly string[]|null{
 const grants=conditions.filter(c=>c.name==='Quickened');
 return grants.some(c=>c.extraActions===null)?null:[...new Set(grants.flatMap(c=>c.extraActions??[]))];
}

/** Refresh the reaction pool from the post-expiration state. Linked units
 * do not inherit a primary actor's three-action budget. */
export function recoverLiveReaction(actor:Combatant):boolean{
 return !actor.innateSlow&&!actor.isSummoned&&(!!actor.purchasedMount||!['minion','familiar','animal_companion'].includes(actor.companionKind??''))&&!cannotAct(actor)&&!actor.conditions.some(c=>c.name==='Stunned'&&c.value===undefined)&&!hasCondition(actor,'Confused')&&!awaitsCommand(actor);
}

/** Called after end/start expiration, from the actual state being committed. */
export function recoverLiveActorTurn(actor:Combatant):Combatant{
 const helpless=cannotAct(actor);
 const own=recoverLiveTurnActions(actor.conditions,helpless);
 const result={...own,quickened:own.quickened||!helpless&&quickstrikeWeapons(actor).length>0};
 const recovered={...actor,...startCommandedTurn({...actor,conditions:result.conditions},result.regular,result.quickened)};
 return {...recovered,reactionAvailable:recoverLiveReaction(recovered)};
}
