import {hasLiveTimedProperty} from './liveCompiledEffects';
import {wornHealingAmplification} from './wornResistanceEquipment';
import {BLOOD_DRAIN_APPLICATION} from './heldDamageDefinitions';
import {ensureAquaticUnconscious} from './aquaticBreath';
import {reviewedRecoveryLock} from './reviewedMutagenLifecycle';
import {isPrototypeConstruct} from './constructCompanion';
import {durationActivity,type EffectDuration,type DurationClockContext} from '../effects/durations';
import {effectiveMaxHp,healHp} from '../effects/vitality';
import {reconcileFullHealthTemporaryHp} from './combatTemporaryHp';
import {healingVitalityConditions,combatVitality,sharedHpPartner,sharedEffectiveMaxHp,sharedCurrentHp} from './dyingState';
import type {Combatant} from '../../../types/pf2e';
import {oracleCurseHealingPenalty} from '../../oracleClass';
import {hasCondition} from '../../combatEngine';
import {notedHealing} from './divineHealing';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';

/** Recovery-only, acquisition-owned daily healing contributions. The shared
 * vitality transition pays only if the recipient actually regains HP. */
const recoveryHealingRules=[{source:'feats:gfMP2aMs3YGONVeB',level:7,bonus:'level',preserveWounded:true}] as const;
const recoveryHealing=(target:Combatant)=>hasCondition(target,'Dying')?recoveryHealingRules.filter(r=>
 ownsLowLevelSource(target,r.source,r.level,'General')&&!target.daily?.classFeatureDailyUses?.includes(r.source)):[];

/** Drained that never took hold: back to its earlier value, with the Hit Points it took. */
export const undoDrain=(drained:Combatant,back:Combatant,before:number,gained:number):Combatant=>drained.currentHp<=0?back:
 {...back,currentHp:Math.min(effectiveMaxHp(back.maxHp,before,back.level??1),drained.currentHp+gained*(drained.level??1))};
export interface CombatHealingOptions {magical?:boolean;regeneration?:boolean;preserveWoundedOnRecovery?:boolean;healingPolarity?:'vitality'|'void';nowSeconds?:number;/** A divine spell gives it. */divine?:boolean}
export interface CombatHealingTransition {
 state:Combatant[];
 restored:number;
 recoveredFromDying:boolean;
}
/** Native ordinary HP healing, AFTER the action has established eligibility
 * (including vitality/void traits), checked costs and settled any reactions.
 * No spell names, target selection, dice, or UI. Preserve the legacy board's
 * Drained cap and shared eidolon HP policy for positive healing. */
export function applyCombatHealing(state:Combatant[],targetId:string,amount:number,opts:CombatHealingOptions={}):CombatHealingTransition{
 if(!Number.isSafeInteger(amount)||amount<0)throw Error('Invalid healing amount');
 let target=state.find(c=>c.id===targetId);
 // Curse of Outpouring Life: magical healing to the oracle is reduced (status penalty).
 if(target&&opts.magical)amount=Math.max(0,amount-oracleCurseHealingPenalty(target));
 if(target&&opts.healingPolarity==='vitality'&&hasLiveTimedProperty(target,'vitality-healing-half',{nowSeconds:opts.nowSeconds}))amount=Math.floor(amount/2);
 if(!target||target.mergedFamiliar||target.defeated||target.immunities?.includes('healing')||isPrototypeConstruct(target)||amount===0)return {state,restored:0,recoveredFromDying:false};
 // Positive healing releases only the blood-drain application, before calculating the restored HP cap.
 if(target.conditions.some(c=>c.name==='Drained'&&c.applicationId===BLOOD_DRAIN_APPLICATION)){
  state=state.map(c=>c.id===targetId?{...c,conditions:c.conditions.filter(k=>k.name!=='Drained'||k.applicationId!==BLOOD_DRAIN_APPLICATION)}:c);
  target=state.find(c=>c.id===targetId)!;
 }
 const peer=sharedHpPartner(state,target);
 const sharedPartnerId=peer?.id;
 const cap=sharedEffectiveMaxHp(target,peer);
 const poolHp=sharedCurrentHp(target,peer);
 const contributions=recoveryHealing(target);
 const next=state.map(c=>{
   if((c.id!==targetId&&c.id!==sharedPartnerId)||c.defeated)return c;
   const before={...combatVitality(c),maxHp:cap,hp:poolHp,unrecoverableHp:Math.max(reviewedRecoveryLock(target.conditions),peer&&!peer.defeated?reviewedRecoveryLock(peer.conditions):0)};
   const preserve=opts.preserveWoundedOnRecovery||c.id===targetId&&contributions.some(r=>r.preserveWounded);
   const healed=healHp(before,amount,preserve,restored=>restored>0?
     wornHealingAmplification(target,restored)+Math.max(0,...contributions.map(r=>r.bonus==='level'?target.level:0)):0);
   const hp=healed.hp;
   const conditions=healingVitalityConditions(c.conditions,before,healed,preserve,opts.regeneration);
   const observed=reconcileFullHealthTemporaryHp({...c,conditions:hp>poolHp&&conditions.some(k=>k.endsWhenHealed)?conditions.filter(k=>!k.endsWhenHealed):conditions});
   const spent=c.id===targetId&&hp>poolHp&&contributions.length?{daily:{...c.daily,classFeatureDailyUses:[...c.daily?.classFeatureDailyUses??[],...contributions.map(r=>r.source)]}}:{};
   return ensureAquaticUnconscious(reconcileFullHealthTemporaryHp({...observed,currentHp:hp,...spent}));
 });
 const healed=next.find(c=>c.id===targetId)!;
 return {state:(opts.divine||opts.magical)&&healed.currentHp>target.currentHp?notedHealing(next,targetId,opts.nowSeconds,opts.divine===true):next,restored:Math.max(0,healed.currentHp-target.currentHp),recoveredFromDying:hasCondition(target,'Dying')&&!hasCondition(healed,'Dying')};
}

/** A reviewed recurring healing family supplies the exact eligible sources
 * from the boundary's input snapshot. Multiple copies of that family do
 * not stack. Different healing families remain separate; no inference from
 * spell names, arbitrary raw formulas or unreviewed regeneration rules. */
export interface RecurringHealingGrant {
 recipientId:string;
 sourceId:string;
 familyId:string;
 amount:number;
 /** Optional exact reviewed activation and lifetime; legacy callers already establish eligibility. */
 activation?:'active'|'inactive'|'unknown';
 duration?:EffectDuration;
 /** Suppression must be established by the owning damage/event adapter. */
 suppression?:'clear'|'suppressed'|'unknown';
}
/** Apply one strongest grant per reviewed family and actual linked HP pool.
 * The enclosing turn transition owns the boundary and replay; this helper
 * is pure and does not schedule, consume, or advance a duration itself. */
export function selectRecurringHealingGrants(state:readonly Combatant[],startingIds:readonly string[],grants:readonly RecurringHealingGrant[],clock?:DurationClockContext):Map<string,RecurringHealingGrant>{
 const starting=new Set(startingIds);
 if(new Set(state.map(c=>c.id)).size!==state.length)throw Error('Duplicate recurring healing actor');
 const selected=new Map<string,RecurringHealingGrant>();
 for(const grant of grants){
  if(!grant.recipientId||!grant.sourceId||!grant.familyId||!Number.isSafeInteger(grant.amount)||grant.amount<=0)throw Error('Invalid recurring healing grant');
  if(grant.activation!==undefined&&grant.activation!=='active')continue;
  if(grant.suppression!==undefined&&grant.suppression!=='clear')continue;
  if(grant.duration!==undefined&&durationActivity(grant.duration,clock)!==true)continue;
  if(!starting.has(grant.recipientId))continue;
  const actor=state.find(c=>c.id===grant.recipientId);
  if(!actor||actor.defeated)continue;
  const peer=sharedHpPartner(state,actor);
  const pool=peer&&!peer.defeated?[actor.id,peer.id].sort():[actor.id];
  const key=JSON.stringify([pool,grant.familyId]),previous=selected.get(key);
  const tie=JSON.stringify([grant.recipientId,grant.sourceId]);
  if(!previous||grant.amount>previous.amount||grant.amount===previous.amount&&tie<JSON.stringify([previous.recipientId,previous.sourceId]))selected.set(key,grant);
 }
 return selected;
}
/** The prior selection is transient boundary evidence, not saved HP or a
 * second lifetime store. A later phase may top up to a stronger grant but
 * cannot stack another grant of the same family on the same HP pool. */
export function settleSelectedRecurringHealing(state:Combatant[],selected:ReadonlyMap<string,RecurringHealingGrant>,prior?:ReadonlyMap<string,RecurringHealingGrant>,clock?:DurationClockContext):Combatant[]{
 let next=state;
 for(const [key,grant] of [...selected.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0)){
  const amount=Math.max(0,grant.amount-(prior?.get(key)?.amount??0));
  if(amount)next=applyCombatHealing(next,grant.recipientId,amount,{regeneration:grant.familyId==='regeneration',nowSeconds:clock?.nowSeconds}).state;
 }
 return next;
}
export function settleRecurringHealing(state:Combatant[],startingIds:readonly string[],grants:readonly RecurringHealingGrant[],clock?:DurationClockContext):Combatant[]{
 return settleSelectedRecurringHealing(state,selectRecurringHealingGrants(state,startingIds,grants,clock),undefined,clock);
}
