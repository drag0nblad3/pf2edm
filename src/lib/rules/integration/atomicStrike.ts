import {bindCombatRuntimeContext} from './combatRuntimeContext';
import {projectBeforeRollContributions} from '../core/beforeRollContributions';
import type {RuntimeContribution} from '../core/runtimeOwnership';
import type {RuntimeToggle} from '../core/runtimeRollOptions';
import {projectEphemeralModifiers,type EphemeralModifierOccurrence} from './ephemeralModifiers';
import {normalizeTraits} from '../traits/traitRegistry';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {consumeWhispersOfWeakness} from '../../oracleClass';
import {kroothTailRestricted,reviewedKroothTail,painFrenzyActive} from './krooth';
import { championHitTargetEligible } from '../progression/champion';
import {consumeFeintAttackEffects,consumeOverextendingFeint} from './feintAttackEffects';
import {phaseFamiliarCandidate} from './witchHexEffects';
import {isSedacthyJaws,reviewedSedacthyJaws,reviewedSedacthyTrident} from './sedacthy';
import {reviewedClockworkHalberd} from './clockworkSoldier';
import {meleeReachFt} from '../combat/sizeEffects';
import {GUARD_CROSSBOW_ID,reviewedGuardCrossbow,guardBoltIssue,spendGuardBolt,npcRangedThreat} from './guardWeapons';
import {DOCKHAND_BOTTLE_ID,ORC_JAVELIN_ID,SCAVENGER_DAGGER_ID,isReviewedThrownWeaponId,reviewedCarriedThrow,carriedThrowStockIssue,spendCarriedThrow} from './dockhandBottle';
import {strikeDamageSource,shadowStrikeLight} from './strikeDamageSource';
import {combatLightsForState,isReviewedWispShock} from './wispAbilities';
import {revealWispShock} from './wispVisibility';
import {reviewedGrabWeapon} from './monsterGrab';
import {reviewedWolfJaws} from './packAnimals';
import {reviewedBosunPike} from './bosunPike';
import {creatureSizeRank,getPf2eDistanceFt3D,creatureDistanceFt,withinCreatureReach,footprintsOverlap} from '../combat/gridGeometry';
import {occupiedSquareKeys} from '../combat/areaGeometry';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import {consumeMonsterHunterReward} from './monsterHunter';
import { recordWeaponAttempt, weaponTurnId, countsAsWeaponStrike } from './weaponHistory';
import { hasActionGrant } from '../imports/actionGrants';
import { scopedModifierValue } from '../imports/scopedModifiers';
import { criticalSpecializationSupported, planCriticalSpecialization } from './criticalSpecialization';
import type { Combatant, WeaponAttack, DamagePacket, DamageComponent, ConditionInstance, TurnWeaponAttempt } from '../../../types/pf2e';
import type { ActionInstance, RuleContext, Json, RuleEvent, RuleSource, StateChange, RandomSource } from '../core/contracts';
import { getEffectiveAC,getEffectiveAttackBonus,getTargetVisibilityState,hasCondition,cannotAct,removeCondition,addOrUpdateCondition,isShieldBroken } from '../../combatEngine';
import { availableHands,canOfferReaction,consumeGuidance,devisedForStrike,investigatorWeapon,stratagemAttributeDelta,spiritRageGhostTouch,rangerPreyActive } from '../../playerRules';
import { validateStrike,rollStrikeCheck,type StrikeCheckContributions } from './strikeCheck';
import { planStrikeDamage,type StrikeDamageOptions } from './strikeDamage';
import {planBoneArmor,type BoneArmorPlan} from './ruggedTravel';
import { applyCombatDamage } from './combatDamage';
import { mitigationEventFields } from '../combat/attackVfx';
import { groupDamage } from '../../damagePackets';
import { mergeBound,deduceBaseTargetFromRoll,updateCombatantsWithEnemyIntel } from '../../enemyIntel';
import { dieRollerFromRandom,resolveFlatCheck,evaluateCheckDegree,applyDegreeAdjustments,type DegreeAdjustment } from '../resolution/checks';
import {recallsTeachings} from './psychicActions';
import { planCombatActionDebit,applyCombatActionDebit } from './combatActionDebit';
import { explicitConditionImmunity,explicitEffectTraitImmunities } from './creatureImmunity';
import { reconcileReachBoundConditions } from '../combat/conditionState';
import { ownsAncestryFeat } from '../../ancestryFeatEffects';

export const STRIKE='basic:strike';
export const EXACTING_STRIKE='feat:exacting-strike';
export const VICIOUS_SWING='feat:vicious-swing';
export const INTIMIDATING_STRIKE='feat:intimidating-strike';
export const SNAGGING_STRIKE='feat:snagging-strike';
export const COMBAT_ASSESSMENT='feat:combat-assessment';
export function combatAssessmentAvailable(actor:Combatant,target:Combatant,weapon:WeaponAttack):boolean{
 return actor.side==='pc'&&actor.level>=1&&!actor.finisherUsed&&!actor.combatAssessmentOffer&&!target.combatAssessmentUsed&&!weapon.isRanged&&
  !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='combat assessment'&&f.level<=actor.level);
}
export const UNITED_ASSAULT='feat:united-assault';
export function unitedAssaultAvailable(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.level>=2&&!actor.flourishUsed&&!actor.finisherUsed&&!!actor.feats?.some(f=>f.name.trim().toLowerCase()==='united assault'&&f.level<=actor.level);
}
export const BRUTISH_SHOVE='feat:brutish-shove';
export const DRAGGING_STRIKE='feat:dragging-strike';
export function fighterManeuverStrikeAvailable(actor:Combatant,weapon:WeaponAttack|undefined,id:string):boolean{
 if(id!==BRUTISH_SHOVE&&id!==DRAGGING_STRIKE)return false;
 const name=id===BRUTISH_SHOVE?'brutish shove':'dragging strike';
 return actor.side==='pc'&&actor.level>=2&&actor.attacksThisTurn>0&&!actor.finisherUsed&&!!weapon&&!weapon.isRanged&&
  (id!==BRUTISH_SHOVE||actor.heldWeaponHands?.[weapon.id]===2)&&
  !!actor.feats?.some(f=>f.name.trim().toLowerCase()===name&&f.level<=actor.level);
}
export const COMBAT_GRAB='feat:combat-grab';
export function combatGrabAvailable(actor:Combatant,target:Combatant|undefined,weapon:WeaponAttack|undefined):boolean{
 return actor.side==='pc'&&actor.level>=2&&actor.attacksThisTurn>0&&!actor.finisherUsed&&!!weapon&&!weapon.isRanged&&
   (actor.heldWeaponHands!==undefined||actor.freeHands!==undefined)&&availableHands(actor)>=1&&!!target&&
   withinCreatureReach(actor,target,meleeReachFt(actor))&&
   !target.conditions.some(c=>c.name==='Grabbed'||c.name==='Restrained')&&
   !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='combat grab'&&f.level<=actor.level);
}
export const ASSISTING_SHOT='feat:assisting-shot';
export function assistingShotAvailable(actor:Combatant,weapon:WeaponAttack|undefined):boolean{
 return actor.side==='pc'&&actor.level>=2&&actor.attacksThisTurn>0&&!actor.finisherUsed&&!!weapon?.isRanged&&
   !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='assisting shot'&&f.level<=actor.level);
}
export const LUNGE_STRIKE='feat:lunge-strike';
export function lungeStrikeAvailable(actor:Combatant,weapon:WeaponAttack|undefined):boolean{
 return actor.side==='pc'&&actor.level>=2&&!actor.finisherUsed&&!!weapon&&!weapon.isRanged&& !weapon.traits.some(t=>t.toLowerCase()==='unarmed')&&
   !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='lunge'&&f.level<=actor.level);
}
// Player Core, feats:mWCiu9Hl1WxajSLa. The reach of the free hand,
// not a reach weapon's reach, determines eligibility and effect duration.
export function snaggingStrikeAvailable(actor:Combatant,target:Combatant|undefined):boolean{
 return actor.side==='pc'&&actor.level>=1&&!actor.finisherUsed&&(actor.freeHands??0)>=1&&!!target&&
   withinCreatureReach(actor,target,meleeReachFt(actor))&&
   !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='snagging strike'&&f.level<=actor.level);
}
// Player Core, feats:lkcM4V3VDAtjlR9P. Fear is a rider on damage,
// not a prerequisite that prevents the underlying physical Strike.
export function intimidatingStrikeAvailable(actor:Combatant,weapon:WeaponAttack|undefined):boolean{
 return actor.side==='pc'&&actor.level>=2&&!actor.finisherUsed&&!!weapon&&!weapon.isRanged&&
   !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='intimidating strike'&&f.level<=actor.level);
}
export function viciousSwingAvailable(actor:Combatant,weapon:WeaponAttack|undefined):boolean{
 return actor.side==='pc'&&actor.level>=1&&!actor.flourishUsed&&!actor.finisherUsed&&!!weapon&&!weapon.isRanged&&
   !!actor.feats?.some(f=>['vicious swing','power attack'].includes(f.name.trim().toLowerCase())&&f.level<=actor.level);
}
export const HUNTERS_AIM='feat:hunters-aim';
/** Player Core Hunter's Aim: a two-action concentrate activity containing
 * one ranged weapon Strike against the current prey. */
export function huntersAimAvailable(actor:Combatant,targetId:string,weapon:WeaponAttack|undefined):boolean{
 return actor.level>=2&&actor.className?.trim().toLowerCase()==='ranger'&&rangerPreyActive(actor,targetId)&&!actor.finisherUsed&&
  !!weapon?.isRanged&&!weapon.traits.some(t=>t.trim().toLowerCase()==='unarmed')&&
  !!actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase().replace(/’/g,"'")==="hunter's aim"&&f.level<=actor.level);
}
/** Exacting Strike, feats:8tS5NzytLmgbq5hF. Only a failed attack roll
 * (not a critical failure or failed targeting flat check) skips MAP. */
export function exactingStrikeAvailable(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.level>=1&&actor.attacksThisTurn>0&&!actor.finisherUsed&&
   !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='exacting strike'&&f.level<=actor.level);
}

export const strikeSource:RuleSource={id:STRIKE,kind:'basic',name:'Strike'};
export interface StrikeGeometry {
 encounter:Parameters<typeof getTargetVisibilityState>[2];
 tileMap:Parameters<typeof getTargetVisibilityState>[3];
 lightSources:Parameters<typeof getTargetVisibilityState>[4];
 darknessZones:Parameters<typeof getTargetVisibilityState>[5];
 round:number;turnOwnerId:string;
 /** Enable only when the caller supports pending defensive windows. */
 defensiveWindows?:boolean;
 outcomeWindows?:boolean;
}
/** Capability allowlist, not a second spelling parser. Restrict expansion to
 * traits already consumed by the native Strike path. Geometry traits retain
 * their existing narrower admission until their projections are reconciled. */
const strikeProfileTraits=new Set(['deadly','fatal','fatal-aim','two-hand','volley','versatile']);
export function supportedStrikeTraits(raw:readonly string[]):boolean{
 const set=normalizeTraits(raw,'weapon');
 if(set.conflicts.length)return false;
 return set.inputs.every(t=>strikeProfileTraits.has(t.id)?t.status==='recognized':
 /^(agile|finesse|unarmed|monk|nonlethal|forceful|sweep|backswing|backstabber|reach(?:[- ]\d+)?|range(?: increment)? \d+|thrown \d+|trip|shove|disarm|grapple)$/i.test(t.raw.trim()));
}
export type StrikeMode='ordinary'|'reaction'|'subordinate';
export const hasReactiveShield=(actor:Combatant)=>hasActionGrant(actor,'reaction:reactive-shield');
/** Explicit pilot capability gate. Unhandled choice windows, traits, and
 * critical specializations cannot silently disappear. This is not the
 * live-board ownership switch. */
export function strikePilotIssues(state:readonly Combatant[],actorId:string,targetId:string,weaponId:string,geometry:StrikeGeometry,mode:StrikeMode,cost:number,reactionPaid=false,actionId=STRIKE):string[]{
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId),w=a?.weapons.find(w=>w.id===weaponId);
 if(!a||!t||!w||a.id===t.id||t.defeated||(a.side==='enemy')===(t.side==='enemy'))return ['Invalid hostile target or weapon'];
 if(isReviewedThrownWeaponId(w.id)&&(mode!=='ordinary'||reviewedCarriedThrow(a)?.id!==w.id||reviewedCarriedThrow(a)?.loaded!==true||carriedThrowStockIssue(a,{encounterId:geometry.encounter.id,round:geometry.round},w.id)))return ['Held thrown weapon or carried stock unavailable'];
 if(w.id===GUARD_CROSSBOW_ID&&(mode!=='ordinary'||reviewedGuardCrossbow(a)?.loaded!==true||guardBoltIssue(a,{encounterId:geometry.encounter.id,round:geometry.round})))return ['Loaded Crossbow or carried bolt unavailable'];
 if(isSedacthyJaws(w.id)&&!reviewedSedacthyJaws(a,w))return ['Exact Sedacthy Jaws source unavailable'];
 if(actionId===LUNGE_STRIKE&&(mode!=='ordinary'||!lungeStrikeAvailable(a,w)||geometry.turnOwnerId!==a.id))return ['Lunge requires an acquired feat and a wielded melee weapon on own turn'];
 if(actionId===UNITED_ASSAULT&&(mode!=='ordinary'||!unitedAssaultAvailable(a)||geometry.turnOwnerId!==a.id))return ['United Assault requires acquired feat and unused Flourish on own turn'];
 if(actionId===COMBAT_ASSESSMENT&&(mode!=='ordinary'||!combatAssessmentAvailable(a,t,w)||geometry.turnOwnerId!==a.id))return ['Combat Assessment requires acquired feat, melee weapon, own turn and a target not yet assessed'];
 if((actionId===BRUTISH_SHOVE||actionId===DRAGGING_STRIKE)&&(mode!=='ordinary'||!fighterManeuverStrikeAvailable(a,w,actionId)||geometry.turnOwnerId!==a.id))return ['Requires acquired Press feat, prior attack and eligible melee weapon grip on own turn'];
 if(actionId===COMBAT_GRAB&&(mode!=='ordinary'||!combatGrabAvailable(a,t,w)||geometry.turnOwnerId!==a.id))return ['Combat Grab requires acquired Press feat, prior attack, melee weapon, free hand, target in hand reach and no existing hold'];
 if(actionId===ASSISTING_SHOT&&(mode!=='ordinary'||!assistingShotAvailable(a,w)||geometry.turnOwnerId!==a.id))return ['Assisting Shot requires an acquired Press feat, prior attack and ranged weapon on own turn'];
 const legality=validateStrike(a,t,w,state,geometry.tileMap,cost,mode==='ordinary'&&actionId===STRIKE,actionId===LUNGE_STRIKE?5:0);
 if(!legality.allowed)return [legality.reason];
 if(mode!=='reaction'&&geometry.turnOwnerId!==(a.companionKind==='eidolon'?a.masterCombatantId:a.id))return ['Not the acting turn'];
 if(mode==='reaction'&&(painFrenzyActive(a)||kroothTailRestricted(a)&&!reviewedKroothTail(a,w)))return ['Krooth reaction unavailable or not its exact Tail'];
 if(mode==='reaction'&&!combatReactionEligible(a,{id:'strike',traits:['attack']},reactionPaid))return ['Reaction unavailable'];
 if((w.attackEffects?.length&&!reviewedWolfJaws(a,w)&&!reviewedGrabWeapon(a,w))||!criticalSpecializationSupported(a,w,t,getEffectiveAC(t,a,[...state],geometry.tileMap,{ranged:w.isRanged}).isOffGuard))return ['On-hit or critical specialization not migrated'];
 if(w.isRanged&&(mode==='reaction'||((w.id===GUARD_CROSSBOW_ID||isReviewedThrownWeaponId(w.id))?npcRangedThreat(a,state,geometry.tileMap):state.some(c=>(c.side==='enemy')!==(a.side==='enemy')&&hasActionGrant(c,'reaction:reactive-strike')&&canOfferReaction(c)))))return ['Ranged reaction trigger not migrated'];
 if(!reviewedSedacthyTrident(a,w)&&!reviewedClockworkHalberd(a,w)&&!isReviewedWispShock(a,w)&&!(w.id===GUARD_CROSSBOW_ID&&reviewedGuardCrossbow(a))&&!supportedStrikeTraits(w.traits))return ['Unsupported weapon trait'];
 if(a.conditions.some(c=>['Confused','Fleeing','Hidden','Undetected'].includes(c.name)))return ['Forced action or hidden actor not migrated'];
 if(!geometry.outcomeWindows&&a.heroPoints>0&&a.side==='pc'&&devisedForStrike(a,t.id,w)===undefined&&!hasCondition(a,'Sure Strike'))return ['Hero Point decision window not migrated'];
 if(!geometry.outcomeWindows&&hasReactiveShield(t)&&canOfferReaction(t))return ['Reactive Shield window not migrated'];
 if(state.some(c=>(c.preparedAidForId===a.id||recallsTeachings(c,a))&&canOfferReaction(c)))return ['Aid window not migrated'];
 if(phaseFamiliarCandidate(state,t.id))return ['Phase Familiar reaction window not migrated'];
 if(t.side==='pc'&&canOfferReaction(t)&&(hasCondition(t,'Magic Shield')||(!geometry.defensiveWindows&&(hasActionGrant(t,'reaction:nimble-dodge')||hasActionGrant(t,'reaction:shield-block')||ownsAncestryFeat(t,'kobold','Cringe')))))return ['Defensive reaction window not migrated'];
 if(t.side==='pc'&&state.some(c=>c.side==='pc'&&championHitTargetEligible(c,t.id)&&canOfferReaction(c)))return ['Champion reaction window not migrated'];
 if(state.some(c=>c.masterCombatantId===a.id&&c.supportBenefitActive))return ['Companion support effects not migrated'];
 return [];
}
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
function event(instance:ActionInstance,phase:RuleEvent['type'],targetId:string,data:RuleEvent['data']):RuleEvent{
 return {id:instance.id+':'+phase,type:phase,transactionId:instance.rootId,actorId:instance.actorId,actionId:STRIKE,targetIds:[targetId],instance,data};
}
/** Apply deterministic deltas emitted by the planner. No live dice or UI
 * calls here. Damage reuses the same post-reaction state transition. */
export function applyStrikeChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 return reconcileReachBoundConditions(applyStrikeChangeUnchecked(state,change));
}
function applyStrikeChangeUnchecked(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data;
 if(change.type==='strike.debit'){
   const debit=planCombatActionDebit(state,change.entityId,Number(d.cost),Number(d.map),d.kind==='strike'?'strike':'ordinary');
   if(!debit)throw Error('Strike debit unavailable');
   return applyCombatActionDebit(state,debit);
 }
 if(change.type==='strike.ferocity-choice'){
   const actor=state.find(c=>c.id===change.entityId);
   if(!actor||actor.orcFerocityChoice===true)throw Error('Invalid Ferocity choice');
   return state.map(c=>c.id===actor.id?{...c,orcFerocityChoice:true}:c);
 }
 if(change.type==='strike.cringe-choice'){
   const actor=state.find(c=>c.id===change.entityId);
   const attackerId=typeof d.attackerId==='string'?d.attackerId:undefined;
   const penalty=Number(d.penalty);
   if(!actor||!attackerId||!Number.isSafeInteger(penalty)||penalty<1||actor.cringeImmuneByActorId?.includes(attackerId))throw Error('Invalid Cringe choice');
   return state.map(c=>c.id===actor.id?{...c,cringePenaltyAmount:penalty,cringeImmuneByActorId:[...(c.cringeImmuneByActorId??[]),attackerId]}:c);
 }
 if(change.type==='strike.cringe-clear'){
   const actor=state.find(c=>c.id===change.entityId);
   if(!actor)throw Error('Missing Cringe actor');
   return state.map(c=>c.id===actor.id?{...c,cringePenaltyAmount:undefined}:c);
 }
 if(change.type==='strike.reaction'){
   const a=state.find(c=>c.id===change.entityId);
   if(!a)throw Error('Reaction unavailable');
   return state.map(c=>c.id===a.id?spendCombatReaction(c,{id:'strike',traits:['attack']}):c);
 }
 if(change.type==='strike.flourish'){
   const a=state.find(c=>c.id===change.entityId);
   if(!a||a.flourishUsed)throw Error('Flourish already used');
   return state.map(c=>c.id===a.id?{...c,flourishUsed:true}:c);
 }
 if(change.type==='strike.hero'){
   const actor=state.find(c=>c.id===change.entityId);
   if(!actor||actor.side!=='pc'||actor.heroPoints<1)throw Error('Hero Point unavailable');
   return state.map(c=>c.id===actor.id?{...c,heroPoints:c.heroPoints-1}:c);
 }
 if(change.type==='strike.raiseShield'){
   const actor=state.find(c=>c.id===change.entityId);
   if(!actor?.shield||actor.shieldHeld===false||isShieldBroken(actor.shield)||hasCondition(actor,'Shield Raised'))throw Error('Shield unavailable');
   return state.map(c=>c.id===actor.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Shield Raised',durationRounds:1,expiresOnId:c.id,expiresAt:'start'})}:c);
 }
 if(change.type==='strike.guard-bolt'){
   const actor=state.find(c=>c.id===change.entityId);
   if(!actor||typeof d.encounterId!=='string'||typeof d.round!=='number')throw Error('Invalid Guard bolt expenditure');
   const next=spendGuardBolt(actor,{encounterId:d.encounterId,round:d.round});
   return state.map(c=>c.id===actor.id?next:c);
 }
 if(change.type==='strike.bottle-throw'||change.type==='strike.javelin-throw'||change.type==='strike.dagger-throw'){
    const actor=state.find(c=>c.id===change.entityId);
    if(!actor||typeof d.encounterId!=='string'||typeof d.round!=='number')throw Error('Invalid Bottle throw');
    const next=spendCarriedThrow(actor,{encounterId:d.encounterId,round:d.round},change.type==='strike.dagger-throw'?SCAVENGER_DAGGER_ID:change.type==='strike.javelin-throw'?ORC_JAVELIN_ID:DOCKHAND_BOTTLE_ID);
    return state.map(c=>c.id===actor.id?next:c);
  }
  if(change.type==='strike.consume'){
   return state.map(c=>c.id===change.entityId?{...consumeFeintAttackEffects(c,String(d.targetId),d.ranged===false),
     conditions:consumeWhispersOfWeakness((c.weapons.some(w=>w.id===d.weaponId&&isReviewedWispShock(c,w))?revealWispShock(c,removeCondition(removeCondition(c.conditions,'Sure Strike'),'Aided').filter(k=>k.name!=='Hidden'&&k.name!=='Undetected')):removeCondition(removeCondition(c.conditions,'Sure Strike'),'Aided').filter(k=>k.name!=='Hidden'&&k.name!=='Undetected')),String(d.targetId)),
     lastWeaponStrikeRound:typeof d.weaponStrikeRound==='number'?d.weaponStrikeRound:c.lastWeaponStrikeRound,
     devisedRoll:d.devised===true?null:c.devisedRoll,devisedTargetId:d.devised===true?undefined:c.devisedTargetId,aidBonus:undefined,
     weapons:d.reload===true?c.weapons.map(w=>w.id===d.weaponId?{...w,loaded:false}:w):c.weapons,
   }:c);
 }
 if(change.type==='strike.attempt'){
   const actor=state.find(c=>c.id===change.entityId);
   const outcome=d.outcome;
   if(!actor||typeof d.turnId!=='string'||typeof d.weaponId!=='string'||typeof d.targetId!=='string'||(outcome!=='success'&&outcome!=='criticalSuccess'&&outcome!=='failure'&&outcome!=='criticalFailure'))throw Error('Invalid weapon attempt');
   const entry:TurnWeaponAttempt={id:change.id,turnId:d.turnId,weaponId:d.weaponId,targetId:d.targetId,outcome};
   return state.map(c=>c.id===actor.id?{...c,weaponAttemptsThisTurn:recordWeaponAttempt(c,entry)}:c);
 }
 if(change.type==='strike.check'){
   let next=state.map(c=>{
     if(c.id===change.entityId)return {...c,conditions:consumeMonsterHunterReward(removeCondition(c.side==='pc'?consumeGuidance(c.conditions):c.conditions,'Taking Cover'),'Monster Hunter',String(d.targetId)),
       targetsAttackedThisTurn:d.ordinary===true?[...new Set([...(c.targetsAttackedThisTurn??[]),String(d.targetId)])]:c.targetsAttackedThisTurn,
       ...(c.side==='enemy'&&d.ordinary===true?{lastStrikeHit:d.hit===true?{targetId:String(d.targetId),weaponId:String(d.weaponId)}:undefined}:{})};
     if(c.id===d.targetId){const next=consumeOverextendingFeint(c,change.entityId);const conditions=d.ranged===true?next.conditions:next.conditions.filter(k=>!(k.consumeOnAttack&&k.vsId===change.entityId));return {...next,conditions:consumeMonsterHunterReward(conditions,'Monster Warden',change.entityId)};}
     return c;
   });
   const attacker=next.find(c=>c.id===change.entityId),target=next.find(c=>c.id===d.targetId);
   if(attacker?.side==='enemy')next=updateCombatantsWithEnemyIntel(next,attacker.id,intel=>({...intel,observedWeapons:[...new Set([...intel.observedWeapons,String(d.weaponName)])]}));
   if(target?.side==='enemy'){
     const incoming=deduceBaseTargetFromRoll(Number(d.nat),Number(d.total),d.degree as Parameters<typeof deduceBaseTargetFromRoll>[2],Number(d.ac)-target.ac);
     next=updateCombatantsWithEnemyIntel(next,target.id,intel=>({...intel,baseAc:mergeBound(intel.baseAc,incoming)}));
   }
   return next;
 }
 if(change.type==='strike.shield'){
   const t=state.find(c=>c.id===change.entityId),hp=Number(d.hp);
   if(!t?.shield||!Number.isSafeInteger(hp)||hp<0||hp>t.shield.currentHp)throw Error('Invalid shield delta');
   return state.map(c=>c.id===t.id?{...c,shield:{...t.shield!,currentHp:hp}}:c);
 }
 if(change.type==='strike.assessment'){
    const target=state.find(c=>c.id===d.targetId),actor=state.find(c=>c.id===change.entityId);
    if(!actor||!target||target.combatAssessmentUsed||actor.combatAssessmentOffer||![-1,0,2].includes(Number(d.bonus)))throw Error('Invalid Combat Assessment occurrence');
    return state.map(c=>c.id===target.id?{...c,combatAssessmentUsed:true}:c.id===actor.id&&Number(d.bonus)>=0?{...c,combatAssessmentOffer:{id:change.id,targetId:target.id,bonus:Number(d.bonus)}}:c);
  }
  if(change.type==='strike.assisting-shot-consume'){
    return state.map(c=>c.id===change.entityId?{...c,conditions:c.conditions.filter(k=>k.name!=='Assisting Shot'||k.sourceId===d.actorId)}:c);
  }
  if(change.type==='strike.condition'){
   const condition=d.condition as unknown as ConditionInstance;
   if(!condition?.name)throw Error('Missing critical condition');
   return state.map(c=>c.id===change.entityId?{...c,conditions:addOrUpdateCondition(c.conditions,condition,c.hasBravery)}:c);
 }
 if(change.type==='strike.pike-shift'){
   const actor=state.find(c=>c.id===d.actorId),target=state.find(c=>c.id===change.entityId);
   const weapon=actor&&reviewedBosunPike(actor);
   if(!actor||!weapon||!target||target.defeated||target.x!==d.originX||target.y!==d.originY||target.zFt!==d.originZ||typeof d.x!=='number'||typeof d.y!=='number'||typeof d.zFt!=='number'||!Number.isSafeInteger(d.x)||!Number.isSafeInteger(d.y)||d.zFt!==target.zFt||getPf2eDistanceFt3D(target.x,target.y,target.zFt,d.x,d.y,d.zFt)!==5||!withinCreatureReach(actor,{...target,x:d.x,y:d.y,zFt:d.zFt},meleeReachFt(actor,weapon))||state.some(c=>c.id!==target.id&&!c.defeated&&footprintsOverlap(c,{...target,x:Number(d.x),y:Number(d.y)})))throw Error('Invalid pike reposition delta');
   return state.map(c=>c.id===target.id?{...c,x:Number(d.x),y:Number(d.y),zFt:Number(d.zFt),conditions:removeCondition(c.conditions,'Taking Cover')}:c);
 }
 if(change.type==='strike.hunter')return state.map(c=>c.id===change.entityId?{...c,hunterHitRound:Number(d.round),hunterHits:Number(d.hits)}:c);
 if(change.type==='strike.damage'){
   const tape=[...(d.recoveryDice as readonly number[])];
   const result=applyCombatDamage([...state],{targetId:change.entityId,rawDamage:Number(d.amount),damageType:String(d.damageType),isCrit:d.critical===true,
     extra:{packets:d.packets as unknown as DamagePacket[],persistent:d.persistent as unknown as DamageComponent[],attackerId:String(d.attackerId),physicalAttack:true,strike:true,criticalAttack:d.criticalAttack===true,nonlethal:d.nonlethal===true,orcFerocity:d.orcFerocity===true,...(d.boneArmor===undefined?{}:{boneArmor:d.boneArmor as unknown as BoneArmorPlan}),...(d.damageSource===undefined?{}:{damageSource:d.damageSource as unknown as DamageSourceContext}),...(typeof d.blockHardness==='number'?{blockHardness:d.blockHardness}:{})}},
     String(d.turnOwnerId),sides=>{const n=tape.shift();if(n===undefined||n<1||n>sides)throw Error('Invalid recovery die');return n;});
   if(tape.length)throw Error('Unused recovery die');
   return result.state;
 }
 throw Error('Unknown Strike change '+change.type);
}
/** Trusted effect execution after ordinary action cost was paid; a reaction
 * uses the identical calculation, with its own debit and no MAP. */
export interface PendingStrikeDamage { targetId:string; damageType:string; packets:DamagePacket[]; persistent:DamageComponent[]; critical:boolean; attackerId:string; turnOwnerId:string; blockHardness?:number; criticalAttack?:boolean; nonlethal?:boolean; orcFerocity?:boolean; damageSource?:DamageSourceContext; boneArmor?:BoneArmorPlan }
export function finishStrikeDamage(state:readonly Combatant[],instance:ActionInstance,plan:PendingStrikeDamage,random:RandomSource){
 const amount=plan.packets.reduce((n,p)=>n+p.amount,0),recoveryDice:number[]=[];
 const roll=dieRollerFromRandom(random);
 const input={targetId:plan.targetId,rawDamage:amount,damageType:plan.damageType,isCrit:plan.critical,extra:{packets:plan.packets,persistent:plan.persistent,attackerId:plan.attackerId,physicalAttack:true,strike:true,criticalAttack:plan.criticalAttack??plan.critical,blockHardness:plan.blockHardness,nonlethal:plan.nonlethal,orcFerocity:plan.orcFerocity,damageSource:plan.damageSource,boneArmor:plan.boneArmor}};
 const preview=applyCombatDamage([...state],input,plan.turnOwnerId,sides=>{const n=roll(sides);recoveryDice.push(n);return n;});
 const change:StateChange={id:instance.id+':strike.damage',type:'strike.damage',entityId:plan.targetId,source:strikeSource,data:{amount,damageType:plan.damageType,critical:plan.critical,criticalAttack:plan.criticalAttack??plan.critical,packets:json(plan.packets),persistent:json(plan.persistent),attackerId:plan.attackerId,turnOwnerId:plan.turnOwnerId,recoveryDice,...(plan.boneArmor===undefined?{}:{boneArmor:json(plan.boneArmor)}),...(plan.nonlethal===true?{nonlethal:true}:{}),...(plan.orcFerocity===true?{orcFerocity:true}:{}),...(plan.damageSource===undefined?{}:{damageSource:json(plan.damageSource)}),...(plan.blockHardness===undefined?{}:{blockHardness:plan.blockHardness})}};
 const before=state.find(c=>c.id===plan.targetId)?.currentHp??0,after=preview.state.find(c=>c.id===plan.targetId)?.currentHp??0;
 const events=[event(instance,'damage.after',plan.targetId,{amount:preview.damage,hpLost:Math.max(0,before-after),...mitigationEventFields(preview.mitigation)})];
 for(const h of preview.boneArmor?.hits??[]){
   const react=(phase:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({...event(instance,phase,h.targetId,data),id:instance.id+':bone-armor:'+phase+':'+h.targetId,actorId:plan.targetId,actionId:'creature:bone-armor'});
   events.push(react('check.degree',{degree:h.degree,saveType:'reflex'}),react('damage.after',{amount:h.amount,hpLost:h.hpLost}));
 }
 const defender=preview.state.find(c=>c.id===plan.targetId);
 if(instance.actionId===INTIMIDATING_STRIKE&&preview.damage>0&&defender&&!defender.defeated){
   const condition:ConditionInstance={name:'Frightened',value:plan.critical?2:1};
   if(!explicitEffectTraitImmunities(defender,['fear','emotion','mental']).length&&!defender.immunities?.some(i=>i.trim().toLowerCase()==='emotion')&&!explicitConditionImmunity(defender,condition)){
     const rider:StateChange={id:instance.id+':intimidating-strike:fear',type:'strike.condition',entityId:plan.targetId,source:{id:'feats:lkcM4V3VDAtjlR9P',kind:'feat',name:'Intimidating Strike'},data:{condition:json(condition)}};
     const settled=applyStrikeChange(preview.state,rider);
     events.push({...event(instance,'condition.apply',plan.targetId,{condition:'Frightened',value:condition.value??1}),id:rider.id,actionId:INTIMIDATING_STRIKE});
     return {changes:[change,rider],events,state:settled,trace:[]};
   }
 }
 return {changes:[change],events,state:preview.state,trace:[]};
}
/** Only already-authorized, serializable damage directives cross the check window. */
export type StrikeDamageContributions=Pick<StrikeDamageOptions,'diceOverrides'|'riderAlterations'>;
export function snapshotStrikeDamageContributions(input?:StrikeDamageContributions):StrikeDamageContributions|undefined{
 if(!input)return;
 return {diceOverrides:input.diceOverrides?.map(d=>({...d})),riderAlterations:input.riderAlterations?.map(d=>({...d}))};
}
/** Complete reviewed acquisition census, supplied by the trusted transaction owner. */
export interface StrikeBeforeRollInput {
 rows:readonly RuntimeContribution[];
 completeOutputs:readonly string[];
 toggles:readonly RuntimeToggle[];
}
export function projectStrikeBeforeRoll(state:readonly Combatant[],instance:ActionInstance,targetId:string,weaponId:string,geometry:Pick<StrikeGeometry,'turnOwnerId'|'round'>,input:StrikeBeforeRollInput){
 const bound=bindCombatRuntimeContext(state,{
  action:{actorId:instance.actorId,targetIds:[targetId],source:{...strikeSource,id:instance.actionId},actionId:instance.actionId,instance},
  roll:{id:instance.id+':attack:'+targetId,kind:'attack',selector:'attack',subjectId:instance.actorId,opposingId:targetId},
  weaponId,turn:{ownerId:geometry.turnOwnerId,round:geometry.round},
 });
 if(!bound.ok)throw Error('Cannot bind Strike before-roll context: '+bound.reason);
 const result=projectBeforeRollContributions(bound.scope,input.rows,input.completeOutputs,input.toggles);
 if(result.projection.issues.length)throw Error(result.projection.issues.map(i=>i.code+': '+i.message).join('; '));
 return result.projection.candidates;
}
export interface PendingStrikeCheck {
 attacker:Combatant;target:Combatant;weaponId:string;map:number;bonus:number;ac:number;natural:number;useInt:boolean;offGuard:boolean;dodge:boolean;fortune:boolean;heroPoints:number;
 /** Serializable action-local degree directives, reused after AC changes or rerolls. */
 degreeAdjustments?:readonly DegreeAdjustment[];
 damageContributions?:StrikeDamageContributions;
}
export function resolvePilotStrike(state:readonly Combatant[],instance:ActionInstance,targetId:string,weaponId:string,geometry:StrikeGeometry,random:RandomSource,options:{dodge?:boolean;deferDamage?:boolean;reactionPaid?:boolean;deferCheck?:boolean;mapOverride?:number;attackBonusMod?:number;deferMap?:boolean;activityOffGuard?:boolean;beforeRoll?:StrikeBeforeRollInput;checkContributions?:StrikeCheckContributions;damageContributions?:StrikeDamageContributions;ephemeral?:{context:RuleContext;occurrences:readonly EphemeralModifierOccurrence[]};defensiveEphemeral?:{context:RuleContext;occurrences:readonly EphemeralModifierOccurrence[]}}={}){

 const mode=instance.mode;
 const damageContributions=snapshotStrikeDamageContributions(options.damageContributions);
 if(mode==='subordinate'&&(instance.parentId===undefined||options.mapOverride===undefined))throw Error('Subordinate Strike requires an authorized activity plan');
 const issues=strikePilotIssues(state,instance.actorId,targetId,weaponId,geometry,mode,0,!!options.reactionPaid,instance.actionId);
 if(issues.length)throw Error(issues.join('; '));
 const attacker=state.find(c=>c.id===instance.actorId)!,target=state.find(c=>c.id===targetId)!,weapon=attacker.weapons.find(w=>w.id===weaponId)!;
 const compiledCandidates=options.beforeRoll?projectStrikeBeforeRoll(state,instance,targetId,weaponId,geometry,options.beforeRoll):[];
 const exacting=instance.actionId===EXACTING_STRIKE,aim=instance.actionId===HUNTERS_AIM;
 if(aim&&(mode!=='ordinary'||!huntersAimAvailable(attacker,targetId,weapon)))throw Error('Hunter\'s Aim requires the feat, current prey and a ranged weapon');
 if(exacting&&(mode!=='ordinary'||!exactingStrikeAvailable(attacker)||geometry.turnOwnerId!==attacker.id))throw Error('Exacting Strike requires an acquired Press feat and prior attack');
 const vicious=instance.actionId===VICIOUS_SWING;
 if(instance.actionId===SNAGGING_STRIKE&&(mode!=='ordinary'||!snaggingStrikeAvailable(attacker,target)||geometry.turnOwnerId!==attacker.id))throw Error('Snagging Strike requires an acquired feat, free hand and target within hand reach');
 if(instance.actionId===INTIMIDATING_STRIKE&&(mode!=='ordinary'||!intimidatingStrikeAvailable(attacker,weapon)||geometry.turnOwnerId!==attacker.id))throw Error('Intimidating Strike requires an acquired feat and melee Strike on own turn');
 if(vicious&&(mode!=='ordinary'||!viciousSwingAvailable(attacker,weapon)||geometry.turnOwnerId!==attacker.id))throw Error('Vicious Swing requires an acquired feat, melee Strike and unused Flourish');
 const roll=dieRollerFromRandom(random);
 const changes:StateChange[]=[],events:RuleEvent[]=[];
 let working=[...state];
 const append=(type:string,entityId:string,data:StateChange['data'])=>{
   const change={id:instance.id+':'+type,type,entityId,source:strikeSource,data};
   working=applyStrikeChange(working,change);changes.push(change);
 };
 if(mode==='reaction'){if(!options.reactionPaid)append('strike.reaction',attacker.id,{});}
 else if(!options.deferMap&&!exacting)append('strike.debit',attacker.id,{cost:0,map:vicious?2:1,kind:'strike'});
 if(vicious||instance.actionId===UNITED_ASSAULT)append('strike.flourish',attacker.id,{});
 if(weaponId===GUARD_CROSSBOW_ID)append('strike.guard-bolt',attacker.id,{encounterId:geometry.encounter.id,round:geometry.round});
 if(isReviewedThrownWeaponId(weaponId))append(weaponId===SCAVENGER_DAGGER_ID?'strike.dagger-throw':weaponId===ORC_JAVELIN_ID?'strike.javelin-throw':'strike.bottle-throw',attacker.id,{encounterId:geometry.encounter.id,round:geometry.round});
 append('strike.consume',attacker.id,{devised:devisedForStrike(attacker,targetId,weapon)!==undefined,weaponId,reload:weapon.reload>0,targetId,ranged:weapon.isRanged,...(countsAsWeaponStrike(weapon)?{weaponStrikeRound:geometry.round}:{})});
 const historyTurn=weaponTurnId(attacker,geometry.turnOwnerId,geometry.round);
 const ephemeral=options.ephemeral;
 const ephemeralContext=ephemeral?.context;
 if(ephemeralContext&&(ephemeralContext.instance?.id!==instance.id||ephemeralContext.instance.rootId!==instance.rootId||
  ephemeralContext.actorId!==attacker.id||ephemeralContext.actionId!==instance.actionId||
  ephemeralContext.roll?.kind!=='attack'||ephemeralContext.roll.selector!=='attack'||
  ephemeralContext.roll.subjectId!==attacker.id||ephemeralContext.roll.opposingId!==targetId))
  throw Error('Ephemeral Strike context does not match current roll');
 const projected=ephemeral?projectEphemeralModifiers(ephemeral.context,ephemeral.occurrences):{modifiers:[],appliedIds:[]};
 const defense=options.defensiveEphemeral;
 const dc=defense?.context;
 if(dc&&(dc.instance?.id!==instance.id||dc.instance.rootId!==instance.rootId||
  dc.actorId!==attacker.id||dc.actionId!==instance.actionId||
  dc.roll?.kind!=='attack'||dc.roll.selector!=='ac'||
  dc.roll.subjectId!==targetId||dc.roll.opposingId!==attacker.id||
  !dc.targetIds.includes(targetId)))throw Error('Ephemeral AC context does not match current Strike');
 const defensiveProjected=defense?projectEphemeralModifiers(defense.context,defense.occurrences):{modifiers:[],appliedIds:[]};
 const sure=hasCondition(attacker,'Sure Strike');
 const vis=getTargetVisibilityState(attacker,target,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.lightSources,state),geometry.darknessZones,weapon.isRanged);
 if(vis.flatCheckDC>0&&!sure&&!(aim&&vis.state==='concealed')){
   const flat=resolveFlatCheck(vis.flatCheckDC,roll);
   if(!flat.success){
      if(instance.actionId===COMBAT_ASSESSMENT)append('strike.assessment',attacker.id,{targetId,bonus:-1});
     if(exacting)append('strike.debit',attacker.id,{cost:0,map:1,kind:'ordinary'});
     if(historyTurn)append('strike.attempt',attacker.id,{turnId:historyTurn,weaponId,targetId,outcome:'failure'});
     events.push(event(instance,'check.after',targetId,{kind:'flat',natural:flat.natural,dc:flat.dc,success:false}));
     return {status:'continue' as const,changes,events,trace:[],state:working};
   }
 }
 const map=mode==='reaction'?0:options.mapOverride??attacker.attacksThisTurn;
 const useInt=attacker.className?.toLowerCase()==='investigator'&&!!attacker.playerAttributes&&attacker.stratagemUseInt!==false&&devisedForStrike(attacker,targetId,weapon)!==undefined&&investigatorWeapon(weapon,attacker);
 const assistance=target.conditions.filter(c=>c.name==='Assisting Shot'&&!!c.sourceId&&c.sourceId!==attacker.id);
  const bonus=getEffectiveAttackBonus(attacker,weapon,target,map,{ignoreCircumstancePenalties:sure,includeGuidance:true,weaponHistoryTurnId:historyTurn,...(useInt?{baseStatistic:{sourceId:'devise-a-stratagem',total:weapon.attackBonus+stratagemAttributeDelta(attacker,weapon),attribute:'int' as const}}:{}),modifierAdjustments:options.checkContributions?.modifierAdjustments,extraModifiers:[...compiledCandidates,...projected.modifiers,...(options.checkContributions?.modifiers??[]),{source:'Activity attack modifier',type:'untyped',value:options.attackBonusMod??0},{source:"Hunter's Aim",type:'circumstance',value:aim?2:0},...assistance.map(c=>({source:'Assisting Shot',type:'circumstance' as const,value:c.value===2?2:1}))]}).bonus;
 const acInfo=getEffectiveAC(target,attacker,[...state],geometry.tileMap,{ranged:weapon.isRanged,ignoreLesserCover:aim,activityOffGuard:mode==='subordinate'&&options.activityOffGuard===true,extraCircumstanceAC:options.dodge?scopedModifierValue(target,'nimble-dodge'):0,extraModifiers:defensiveProjected.modifiers});
 const ac=acInfo.ac;
 events.push(event(instance,'check.before',targetId,{kind:'attack',weaponId,map,bonus,ac,ephemeralModifierIds:json(projected.appliedIds),defensiveEphemeralModifierIds:json(defensiveProjected.appliedIds)}));
 const {fortune,misfortune,substitution,degreeAdjustments}=options.checkContributions??{};
 const check=rollStrikeCheck(attacker,targetId,weapon,bonus,ac,roll,{fortune,misfortune,substitution,degreeAdjustments});
  if(assistance.length)append('strike.assisting-shot-consume',targetId,{actorId:attacker.id});
 const plan:PendingStrikeCheck={attacker,target,weaponId,map,bonus,ac,natural:check.nat,useInt,offGuard:acInfo.isOffGuard,dodge:!!options.dodge,fortune:check.mode!=='normal'||check.fortuneCancelled,heroPoints:attacker.heroPoints,degreeAdjustments:degreeAdjustments?.map(d=>({...d})),damageContributions};
 if(options.deferCheck)return {status:'continue' as const,changes,events,trace:[],state:working,checkPlan:plan};
 const finished=finishStrikeCheck(working,instance,plan,geometry,random,!!options.deferDamage);
 return {...finished,changes:[...changes,...finished.changes],events:[...events,...finished.events]};
}

/** Re-evaluate against the final AC (or a replacement natural roll) without
 * reselecting or re-consuming the action's scoped contributions. */
export function settlePendingStrikeRoll(plan:Pick<PendingStrikeCheck,'natural'|'bonus'|'ac'|'degreeAdjustments'>){
 const total=plan.natural+plan.bonus;
 const rawDegree=evaluateCheckDegree(plan.natural,total,plan.ac);
 return {nat:plan.natural,total,rawDegree,...applyDegreeAdjustments(rawDegree,plan.degreeAdjustments)};
}

/** Settlement uses the saved pre-consumption attacker/target inputs, so an
 * outcome window never pays again, repeats fortune, or loses a damage rider. */
export function finishStrikeCheck(state:readonly Combatant[],instance:ActionInstance,plan:PendingStrikeCheck,geometry:StrikeGeometry,random:RandomSource,deferDamage=true){
 const {attacker,target,weaponId,map,useInt,ac}=plan,targetId=target.id;
 const weapon=attacker.weapons.find(w=>w.id===weaponId);
 if(!weapon)throw Error('Missing saved Strike weapon');
 const roll=dieRollerFromRandom(random),changes:StateChange[]=[],events:RuleEvent[]=[];
 let working=[...state];
 const append=(type:string,entityId:string,data:StateChange['data'])=>{
   const change={id:instance.id+':'+type,type,entityId,source:strikeSource,data};
   working=applyStrikeChange(working,change);changes.push(change);
 };
 const check=settlePendingStrikeRoll(plan);
 const mode=instance.mode==='reaction'?'reaction':'ordinary';
 const hit=check.degree==='success'||check.degree==='criticalSuccess';
  if(instance.actionId===COMBAT_ASSESSMENT)append('strike.assessment',attacker.id,{targetId,bonus:hit?(check.degree==='criticalSuccess'?2:0):-1});
 if(instance.actionId===EXACTING_STRIKE&&check.degree!=='failure')append('strike.debit',attacker.id,{cost:0,map:1,kind:'ordinary'});
 const historyTurn=weaponTurnId(attacker,geometry.turnOwnerId,geometry.round);
 if(historyTurn)append('strike.attempt',attacker.id,{turnId:historyTurn,weaponId,targetId,outcome:check.degree});
 append('strike.check',attacker.id,{targetId,weaponId,weaponName:weapon.name,nat:check.nat,total:check.total,degree:check.degree,ac,hit,ranged:weapon.isRanged,ordinary:mode!=='reaction'});
 events.push(event(instance,'check.after',targetId,{kind:'attack',weaponId,natural:check.nat,total:check.total,dc:ac,degree:check.degree}));
 // Failure effects are not contingent on target size; successful effects
  // require a target no larger than the attacker. Never apply on crit failure.
  if((instance.actionId===BRUTISH_SHOVE||instance.actionId===DRAGGING_STRIKE)&&
     (check.degree==='failure'||(hit&&creatureSizeRank(target.size)<=creatureSizeRank(attacker.size)))){
    const condition:ConditionInstance={name:'Off-Guard',sourceId:attacker.id,fighterPressOffGuard:true,durationRounds:1,expiresOnId:attacker.id,expiresAt:'end'};
    if(!explicitConditionImmunity(target,condition)){
      const rider:StateChange={id:instance.id+':press-off-guard',type:'strike.condition',entityId:targetId,source:{id:instance.actionId,kind:'feat',name:instance.actionId===BRUTISH_SHOVE?'Brutish Shove':'Dragging Strike'},data:{condition:json(condition)}};
      working=applyStrikeChange(working,rider);changes.push(rider);
      events.push({...event(instance,'condition.apply',targetId,{condition:condition.name}),id:rider.id,actionId:instance.actionId});
    }
    // Optional movement deliberately remains adjudicated; do not silently
    // shove/pull a creature or charge another action for the optional rider.
  }
  if(hit){
   const critical=check.degree==='criticalSuccess';
   const damage=planStrikeDamage(attacker,target,weapon,state,geometry.round,critical,plan.offGuard,useInt,{...plan.damageContributions,mapOverride:map,weaponHistoryTurnId:historyTurn,tileMap:geometry.tileMap,unitedAssault:instance.actionId===UNITED_ASSAULT,...(instance.actionId===VICIOUS_SWING?{extraDice:attacker.level>=18?3:attacker.level>=10?2:1}:{})},roll);
   if(damage.hunterUpdate)append('strike.hunter',attacker.id,{round:damage.hunterUpdate.hunterHitRound,hits:damage.hunterUpdate.hunterHits});
   const specialization=critical?planCriticalSpecialization(attacker,target,weapon,roll,plan.offGuard):undefined;
   if(specialization?.save){
     const save=specialization.save;
     events.push({...event(instance,'check.after',attacker.id,{kind:'save',saveType:save.type,natural:save.natural,total:save.total,dc:save.dc,degree:save.degree}),id:instance.id+':crit-spec:save',actorId:target.id,actionId:'critical-specialization'});
   }
   for(const [index,condition] of (specialization?.conditions??[]).entries()){
     const delta:StateChange={id:instance.id+':crit-spec:condition:'+index,type:'strike.condition',entityId:targetId,source:strikeSource,data:{condition:json(condition)}};
     working=applyStrikeChange(working,delta);changes.push(delta);
     events.push({...event(instance,'condition.apply',targetId,{condition:condition.name}),id:instance.id+':crit-spec:condition:'+index,actionId:'critical-specialization'});
   }
   if(instance.actionId===COMBAT_GRAB){
      const condition:ConditionInstance={name:'Grabbed',sourceId:attacker.id,combatGrabHold:true,endsOutsideSourceHandReach:true,durationRounds:2,expiresOnId:attacker.id,expiresAt:'end'};
      if(!explicitConditionImmunity(target,condition)){
        const rider:StateChange={id:instance.id+':combat-grab',type:'strike.condition',entityId:targetId,source:{id:COMBAT_GRAB,kind:'feat',name:'Combat Grab'},data:{condition:json(condition)}};
        working=applyStrikeChange(working,rider);changes.push(rider);
        events.push({...event(instance,'condition.apply',targetId,{condition:condition.name}),id:rider.id,actionId:COMBAT_GRAB});
      }
    }
    if(instance.actionId===ASSISTING_SHOT){
      const condition:ConditionInstance={name:'Assisting Shot',value:critical?2:1,sourceId:attacker.id,durationRounds:1,expiresOnId:attacker.id,expiresAt:'start'};
      const rider:StateChange={id:instance.id+':assisting-shot',type:'strike.condition',entityId:targetId,source:{id:ASSISTING_SHOT,kind:'feat',name:'Assisting Shot'},data:{condition:json(condition)}};
      working=applyStrikeChange(working,rider);changes.push(rider);
      events.push({...event(instance,'condition.apply',targetId,{condition:condition.name,value:condition.value??1}),id:rider.id,actionId:ASSISTING_SHOT});
    }
    if(instance.actionId===SNAGGING_STRIKE){
     const condition:ConditionInstance={name:'Off-Guard',sourceId:attacker.id,endsOutsideSourceHandReach:true,durationRounds:1,expiresOnId:attacker.id,expiresAt:'start'};
     if(!explicitConditionImmunity(target,condition)){
       const rider:StateChange={id:instance.id+':snagging-strike:off-guard',type:'strike.condition',entityId:targetId,source:{id:'feats:mWCiu9Hl1WxajSLa',kind:'feat',name:'Snagging Strike'},data:{condition:json(condition)}};
       working=applyStrikeChange(working,rider);changes.push(rider);
       events.push({...event(instance,'condition.apply',targetId,{condition:condition.name}),id:rider.id,actionId:SNAGGING_STRIKE});
     }
   }
   const primary=Math.max(1,damage.baseDmg+damage.runeBonus+(specialization?.extraDamage??0));
   const packets=groupDamage([{amount:primary,type:weapon.damageType,precision:Math.min(primary,damage.precisionDmg)},...damage.extraPackets]);
   const amount=packets.reduce((n,p)=>n+p.amount,0);
   const damagePlan:PendingStrikeDamage={targetId,damageType:weapon.damageType,packets,persistent:[...damage.persistentOnHit,...(specialization?.persistent??[])],critical,attackerId:attacker.id,turnOwnerId:geometry.turnOwnerId,boneArmor:packets.some(p=>p.type==='bludgeoning')?planBoneArmor(target,working,geometry.tileMap):undefined,nonlethal:weapon.traits.some(t=>t.toLowerCase()==='nonlethal')&&damage.extraPackets.length===0&&damage.runeBonus===0&&damage.persistentOnHit.length===0&&!(specialization?.persistent?.length),damageSource:strikeDamageSource(attacker,weapon,{targetId:target.id,mixed:(damage.extraPackets.length>0&&!(damage.extraPackets.length===1&&damage.extraPackets[0].type==='spirit'&&spiritRageGhostTouch(attacker,weapon)))||damage.runeBonus>0||damage.supportConditionsToApply.length>0,magicalLight:shadowStrikeLight(attacker,target,state,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.lightSources,state),geometry.darknessZones)})};
   events.push(event(instance,'damage.before',targetId,{amount,packets:json(packets),critical,weaponDiceOverrideIds:json(damage.weaponDiceOverrideIds),damageAlterationTrace:json(damage.damageAlterationTrace??[])}));
   if(deferDamage)return {status:'continue' as const,changes,events,trace:[],state:working,damagePlan};
   const finished=finishStrikeDamage(working,instance,damagePlan,random);
   changes.push(...finished.changes);events.push(...finished.events);working=finished.state;
 }
 return {status:'continue' as const,changes,events,trace:[],state:working};
}
