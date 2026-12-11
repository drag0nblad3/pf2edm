import {isPrototypeConstruct,constructDebitAllowed,actsOnOwnerTurn} from './constructCompanion';
import {isConstructFirstAidChange,applyConstructFirstAidChange} from './constructFirstAid';
import {MINION_ACTION_GRANT,applyMinionCommandChange,AUTONOMOUS_CONSTRUCT} from './minionCommand';
import {EXPLODE} from './inventorInnovation';
import {explodeIssue} from './inventorExplode';
import {applyOverdriveChange,OVERDRIVE_EFFECT} from './inventorOverdriveAction';
import {applyCircleChange} from './animistCircle';
import {RADIAL_FOLLOWUP,isRadialFollowup,applyRadialFollowup} from './radialStrikeFollowup';
import {FIRST_ACTION_EXPIRY,applyFirstActionExpiry} from '../effects/firstActionCondition';
import {INTERCEPT_CHANGE,INTERCEPT_CLEAR,applyInterceptChange} from './guardianIntercept';
import {GUARDIAN_TAUNT,guardianTauntReady} from './guardianTaunt';
import {reconcileExhaustedHeldItems,reconcilePackedEquipment} from '../../combatCarriedItems';
import {reconcileCombatInventoryBulk} from '../../inventoryEncumbrance';
import {WEAPON_PARRY,reconcileWeaponParry} from '../traits/weaponParry';
import {applyWeaponParryChange} from './weaponParryAction';
import {assertRegenerationMutation} from './nativeRegenerationAuthority';
import {FORCED_STEP_EFFECT} from './bosunPike';
import {SOURCE_IMMUNITY_EFFECT,applySourceImmunity} from './combatSourceImmunity';
import {applySpecialMovementChange} from './specialMovementChecks';
import {applyLegacyMovementPlacement} from '../combat/legacyBoardMovement';
import {applyMovementEntryDamage} from './movementEntryConsequences';
import { applyMidTurnStunSettlement } from './combatTurnSettlement';
import { reconcileCombatTemporaryHp,reconcileFullHealthTemporaryHp } from './combatTemporaryHp';
import { CONDITION_TRANSITION, applyConditionTransition, applyTargetConditionTransition } from './conditionTransitions';
import {EQUIPMENT_MODE_EFFECT} from './equipmentModeDefinitions';
import {applyEquipmentModeChange} from './equipmentModeEffects';
import { applyExploitChange, applyWandChange, applyChaliceChange } from './thaumaturgeActions';
import { duelingParryWeapon, twinParryWeapons } from '../../playerRules';
import { STANCE_ENTER_EFFECT, applyStanceEnterChange } from './classStanceActions';
import { applyAncestryActionChange } from './ancestryActions';
import {isActionBoundDetection,actionBreaksBoundDetection,breakBoundDetection} from '../combat/stealthDetection';
import type {PreparedAction} from '../core/actionResolver';
import type {GroundGeometry} from './groundMovement';
import {nativeRegenerationIssue,regenerationBasicActionSupported} from './nativeRegenerationAuthority';
import {isFreeStrikeFollowup} from './strikeFollowupDefinitions';
import {STRIKE} from './atomicStrike';
import { diagonalSteps } from '../combat/gridGeometry';
import { applyEquipmentChange } from './equipmentActions';
import {applyDrifterReload} from './reloadingStrike';
import {applyExemplarSparkChange} from './exemplarSpark';
import { ACTIVATE_DEFENSES, clockworkDefenseRecipient, reconcileClockworkPlates } from './clockworkSoldier';
import { applyBosunCommandChange } from './bosunCommand';
import { applyPackSeekChange } from './packAnimalSeek';
import {applyEnemyEscapeChange} from './enemyEscape';
import {applyEnemyRetchChange} from './enemyRetch';
import type {StrikeGeometry as RetchGeometry} from './atomicStrike';
import {HELD_TARGET_DAMAGE} from './heldDamageDefinitions';
import {applyHeldTargetDamage} from './monsterConstrict';
import { MONSTER_GRAB, reconcileReviewedMonsterHolds } from './monsterGrab';
import {STRIKE_FOLLOWUP} from './strikeFollowupDefinitions';
import {applyStrikeFollowup} from './strikeFollowup';
import {REPAIR_ITEM,applyCombatRepairChange} from './combatRepair';
import {MEDICINE_TREATMENT,applyBattleMedicineChange} from './nativeBattleMedicine';
import {RECOVER_PENALTY,applyPenaltyRecoveryChange} from './compiledPenaltyInteract';
import {ORDINARY_ATHLETICS,applyOrdinaryAthleticsChange} from './ordinaryAthleticsActions';
import { WOLF_KNOCKDOWN } from './packAnimals';
import { TELEPORT_EFFECT, applyTeleportChange } from './astralBlink';
import { CRATE_TERRAIN_CHANGE } from './battlefieldObjects';
import { applyHeftCrateChange } from './dockhandHeftCrate';
import { GUARD_RELOAD, reviewedGuardCrossbow, guardBoltIssue } from './guardWeapons';
import {publishedReloadWeapon,publishedReloadIssue} from './publishedReloadStock';
import { DOCKHAND_DRAW_BOTTLE, reviewedCarriedThrow, carriedThrowStockIssue } from './dockhandBottle';
import {isPublishedPhysicalThrowId} from './physicalWeaponModes';
import { WEAPON_READY_EFFECT, applyWeaponReadyChange } from './weaponReadiness';
import { nativePrimitiveHealing } from './nativePrimitiveHealing';
import { ABILITY_SPEND_EFFECT, applyAbilitySpendChange } from './abilityResources';
import { DOCKHAND_SWIG, ownsSwig } from './dockhandSwig';
import { applyWispGoDarkChange, WISP_FEED, ownsFeed, hasReviewedWispGlow } from './wispAbilities';
import { afterWispMove } from './wispVisibility';
import type {RegenerationDamageAuthority} from './combatDamage';
import { applyStrikeChange } from './atomicStrike';
import {STRIKE_SPLASH,applyStrikeSplashChange} from './strikeSplashSettlement';
import {AUTHORED_NPC_STOCK,applyAuthoredNpcStockChange} from './npcAttackStock';
import { planCombatActionDebit } from './combatActionDebit';
import { canStandInFootprint } from '../../combatEngine';
import { updateCombatantsWithEnemyIntel } from '../../enemyIntel';
import { getPf2eDistanceFt3D } from '../../combatEngine';
import type { Combatant, GridTile } from '../../../types/pf2e';
import { hasCondition, isShieldBroken } from '../../combatEngine';
import type { RuleIssue, RuleSource, StateChange } from '../core/contracts';
import type { RuleSnapshot } from '../core/transactions';
import { combatActionRestrictions } from './combatConditionProjection';
import { reconcileReachBoundConditions } from '../combat/conditionState';
import {skillFreeActionAvailable} from '../combat/skillActionContributions';
import { registry, KIP_UP, kipUpSource, DEVOTED_GUARDIAN, devotedGuardianReady, RAISE_SHIELD, STAND, source, DUELING_PARRY, parrySource, TWIN_PARRY, twinParrySource, standSource } from './basicCombatRegistry';

// The synchronous pilot owns combatant state only. Legacy reaction windows,
// encounter geometry, and persistence remain outside this boundary.
export type CombatantSnapshot = RuleSnapshot<Combatant[]>;
const issue = (code: string, message: string): RuleIssue => ({ code, ruleId: RAISE_SHIELD, message, source });
export const actorFor = (state: readonly Combatant[], id: string) => state.find(c => c.id === id);

export function initialCombatantSnapshot(state: Combatant[]): CombatantSnapshot {
  return { revision: 0, state, receipts: [] };
}

/** All existing board combatant writes advance the same revision. Pending
 * resolver transactions may not be bypassed. No legacy action is authorized here. */
export function updateLegacyCombatants(snapshot: CombatantSnapshot, update: (state: Combatant[]) => Combatant[],regeneration?:RegenerationDamageAuthority): CombatantSnapshot {
  // Do not invoke an unjournaled callback at all in an independently bound
  // encounter, including before the first suppression or start stamp.
  if (snapshot.pending||regeneration?.grants.length||snapshot.state.some(a=>a.regenerationState)) return snapshot;
  const updated = update(snapshot.state);
  if(updated===snapshot.state)return snapshot;
  const state=reconcileCombatMutation(snapshot.state,updated);
  return { ...snapshot, state, revision: snapshot.revision + 1 };
}

export function payment(state: readonly Combatant[], actor: Combatant,actionId:string,cost=1) {
  const paid=planCombatActionDebit(state,actor.id,cost,0,actionId);
  const owner=paid&&actorFor(state,paid.ownerId);
  return paid&&owner?{ownerId:owner.id,regular:owner.actionsRemaining-paid.regularCost,tandem:paid.useTandem,quickened:paid.useQuickened}:null;
}
export function shieldIssues(state: readonly Combatant[], id: string): RuleIssue[] {
  const actor = actorFor(state, id);
  if (!actor) return [issue('missing-actor', 'Actor no longer exists')];
  if (combatActionRestrictions(actor,{id:'raise-shield',traits:[]}).length || hasCondition(actor, 'Confused') || hasCondition(actor, 'Fleeing'))
    return [issue('cannot-act', 'Actor cannot voluntarily Raise a Shield')];
  if (!actor.shield || actor.shieldHeld === false || isShieldBroken(actor.shield))
    return [issue('shield-unavailable', 'A held, unbroken shield is required')];
  if (hasCondition(actor, 'Shield Raised')) return [issue('already-raised', 'Shield is already raised')];
  return [];
}
/** Project legacy condition names for shared action restrictions. This is
 * read-only, not a second effect store or a full source-instance migration. */
export function standIssues(state: readonly Combatant[], id: string): RuleIssue[] {
  const actor = actorFor(state,id);
  const reject=(code:string,message:string):RuleIssue=>({code,ruleId:STAND,message,source:standSource});
  if(!actor)return [reject('missing-actor','Actor no longer exists')];
  if(hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))
    return [reject('cannot-act','Actor cannot voluntarily Stand')];
  const issues=combatActionRestrictions(actor,{id:'stand',traits:['move']})
    .map(r=>reject('condition:'+r.condition,r.reason));
  if(!hasCondition(actor,'Prone'))issues.push(reject('not-prone','Stand requires Prone'));
  if(!canStandInFootprint(actor,state))issues.push(reject('occupied-space','Cannot Stand while another creature occupies your space. Crawl or Shove first.'));
  return issues;
}
export function parryIssues(state:readonly Combatant[],id:string):RuleIssue[]{
 const actor=actorFor(state,id);
 const reject=(message:string):RuleIssue[]=>[{code:'dueling-parry-unavailable',ruleId:DUELING_PARRY,source:parrySource,message}];
 if(!actor||actor.side!=='pc'||actor.level<2||!actor.feats?.some(f=>f.name.trim().toLowerCase()==='dueling parry'&&f.level<=actor.level))return reject('Acquired Dueling Parry required');
 if(combatActionRestrictions(actor,{id:DUELING_PARRY,traits:[]}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return reject('Cannot voluntarily parry');
 if(!duelingParryWeapon(actor))return reject('Wield a single one-handed melee weapon and nothing else');
 if(hasCondition(actor,'Dueling Parry'))return reject('Already parrying');
 return [];
}
export function twinParryIssues(state:readonly Combatant[],id:string):RuleIssue[]{
 const actor=actorFor(state,id);
 const reject=(message:string):RuleIssue[]=>[{code:'twin-parry-unavailable',ruleId:TWIN_PARRY,source:twinParrySource,message}];
 if(!actor||actor.side!=='pc'||actor.level<4||!actor.feats?.some(f=>f.name.trim().toLowerCase()==='twin parry'&&f.level<=actor.level))return reject('Acquired Twin Parry required');
 if(combatActionRestrictions(actor,{id:TWIN_PARRY,traits:[]}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return reject('Cannot voluntarily parry');
 if(!twinParryWeapons(actor))return reject('Wield two melee weapons, one in each hand');
 if(hasCondition(actor,'Twin Parry'))return reject('Already parrying');
 return [];
}
export function conditionTransitionWeapon(actor:Combatant,actionId:string){
 return actionId===DUELING_PARRY?duelingParryWeapon(actor)?.id:undefined;
}
export function actionIssues(state:readonly Combatant[],actionId:string,id:string):RuleIssue[]{
  if(actionId===KIP_UP){
    const actor=actorFor(state,id);
    if(!actor||actor.side!=='pc'||!skillFreeActionAvailable(actor,actionId))return [{code:'skill-free-action-unavailable',ruleId:actionId,source:kipUpSource,message:'Owned Kip Up and master Acrobatics required'}];
    return standIssues(state,id);
  }
  return actionId===STAND?standIssues(state,id):actionId===RAISE_SHIELD?shieldIssues(state,id):actionId===DUELING_PARRY?parryIssues(state,id):actionId===TWIN_PARRY?twinParryIssues(state,id):[];
}
export function reconcileCombatMutation(state:readonly Combatant[],updated:Combatant[]):Combatant[]{
  return reconcileReachBoundConditions(reconcileClockworkPlates(reconcileReviewedMonsterHolds(state,updated))).map(reconcileCombatTemporaryHp).map(reconcileFullHealthTemporaryHp).map(reconcileExhaustedHeldItems).map(reconcilePackedEquipment).map(reconcileCombatInventoryBulk).map(reconcileWeaponParry);
}
export function mutate(state: Readonly<Combatant[]>, change: StateChange,regeneration?:RegenerationDamageAuthority,geometry?:RetchGeometry,tiles:Map<string,GridTile>|undefined=geometry?.tileMap): Combatant[] {
  const next=reconcileCombatMutation(state,mutateRaw(state,change,regeneration,geometry,tiles));
  assertRegenerationMutation(state,next,change,regeneration);
  return next;
}
/** Reviewed source eligibility is independent of the ledger policy. */
export function reviewedReadinessWeapon(actor:Combatant,id:string){
 if(id===DOCKHAND_DRAW_BOTTLE){const w=reviewedCarriedThrow(actor);return w&&!isPublishedPhysicalThrowId(w.id)?w:undefined;}
 return id===GUARD_RELOAD?reviewedGuardCrossbow(actor):publishedReloadWeapon(actor,id);
}
export function resourceSpendEligible(actor:Combatant,source:RuleSource):boolean{
 return source.id===DOCKHAND_SWIG?ownsSwig(actor):
   source.id===WISP_FEED&&ownsFeed(actor)&&hasReviewedWispGlow(actor);
}
// Reuse the compiler's native healing port, not a second dice/HP implementation.
export const reviewedOrdinaryHealing=nativePrimitiveHealing(id=>registry.action(id),
 (state,origin,recipient,source)=>origin===recipient&&source.id===WISP_FEED&&
   state.some(a=>a.id===origin&&resourceSpendEligible(a,source)));
function mutateRaw(state: Readonly<Combatant[]>, change: StateChange,regeneration?:RegenerationDamageAuthority,geometry?:RetchGeometry,tiles:Map<string,GridTile>|undefined=geometry?.tileMap): Combatant[] {
  if(isConstructFirstAidChange(change))return applyConstructFirstAidChange(state,change,geometry);
  if(change.type===MINION_ACTION_GRANT)return applyMinionCommandChange(state,change,geometry?.turnOwnerId);
  if(change.type===WEAPON_PARRY)return applyWeaponParryChange(state,change);
  if(change.type===SOURCE_IMMUNITY_EFFECT)return applySourceImmunity(state,change);
  if(change.type===reviewedOrdinaryHealing.contract.handler.type)return reviewedOrdinaryHealing.mutate([...state],change);
  if(change.type===ABILITY_SPEND_EFFECT)return applyAbilitySpendChange(state,change,id=>registry.action(id),resourceSpendEligible);
  if (!actorFor(state, change.entityId)) throw Error('Missing mutation entity');
  if(change.type===EQUIPMENT_MODE_EFFECT)return applyEquipmentModeChange(state,change,id=>registry.action(id));
  if(change.type==='combat.midturn-stun')return applyMidTurnStunSettlement(state,change);
  if(change.type===FIRST_ACTION_EXPIRY)return applyFirstActionExpiry(state,change);
  if(change.type==='pack.seek')return applyPackSeekChange(state,change);
  if(change.type==='enemy.escape')return applyEnemyEscapeChange(state,change);
  if(change.type==='enemy.retch')return applyEnemyRetchChange(state,change,geometry);
  if(change.type===HELD_TARGET_DAMAGE)return applyHeldTargetDamage(state,change,regeneration);
  if(change.type===STRIKE_FOLLOWUP)return applyStrikeFollowup(state,change,regeneration);
  if(change.type===MEDICINE_TREATMENT)return applyBattleMedicineChange(state,change,geometry);
  if(change.type===REPAIR_ITEM)return applyCombatRepairChange(state,change,geometry as import('./atomicStrike').StrikeGeometry|undefined);
  if(change.type===RECOVER_PENALTY)return applyPenaltyRecoveryChange(state,change,geometry);
  if(change.type===ORDINARY_ATHLETICS)return applyOrdinaryAthleticsChange(state,change,geometry as import('./atomicStrike').StrikeGeometry|undefined);
  if(change.type===RADIAL_FOLLOWUP)return applyRadialFollowup(state,change,geometry);
  if(change.type===TELEPORT_EFFECT)return applyTeleportChange(state,change);
  if(change.type==='wisp.dark')return applyWispGoDarkChange(state,change);
  if(change.type===CRATE_TERRAIN_CHANGE||change.type==='dockhand.crate-damage')return applyHeftCrateChange(state,change);
  if(change.type===WEAPON_READY_EFFECT)return applyWeaponReadyChange(state,change,id=>registry.action(id),reviewedReadinessWeapon,
    (actor,id,clock)=>id===GUARD_RELOAD?guardBoltIssue(actor,clock):id===DOCKHAND_DRAW_BOTTLE?carriedThrowStockIssue(actor,clock):publishedReloadIssue(actor,id,clock));
  if(change.type.startsWith('bosun.command-'))return applyBosunCommandChange(state,change);
  if(change.type.startsWith('thaumaturge.wand-'))return applyWandChange(state,change,regeneration);
  if(change.type==='thaumaturge.chalice')return applyChaliceChange(state,change);
  if(change.type==='thaumaturge.exploit')return applyExploitChange(state,change);
  if(change.type.startsWith('ancestry.'))return applyAncestryActionChange(state,change);
   if(change.type==='detection.break-action')return state.map(c=>c.id===change.entityId?{...c,conditions:breakBoundDetection(c.conditions,c.id)}:c);
  if(change.type===CONDITION_TRANSITION&&change.data.targetId!==undefined)
    return applyTargetConditionTransition(state,change,id=>registry.action(id),
      (s,id,origin,target)=>id===GUARDIAN_TAUNT?guardianTauntReady(actorFor(s,origin),actorFor(s,target),geometry?.tileMap):id===DEVOTED_GUARDIAN?devotedGuardianReady(actorFor(s,origin),actorFor(s,target)):
       id===ACTIVATE_DEFENSES&&clockworkDefenseRecipient(s,origin,target),
      (actor,binding)=>binding==='held-shield-protection'&&actor.shield?actor.shield.name.trim().toLowerCase()==='tower shield'?2:1:undefined);
  if(change.type===OVERDRIVE_EFFECT)return applyOverdriveChange(state,change,geometry);
  if(change.type==='class.primary-apparition')return applyCircleChange(state,change);
  if(change.type==='exemplar.spark')return applyExemplarSparkChange(state,change);
  if(change.type==='equipment.drifter-reload')return applyDrifterReload(state,change);
  if(change.type==='equipment.change'||change.type==='equipment.swap-flourish'||change.type==='equipment.cover'||change.type==='equipment.diversion'||change.type==='equipment.raconteur-demoralize')return applyEquipmentChange(state,change);
  if(change.type===STRIKE_SPLASH){if(!geometry)throw Error('Missing splash geometry');return applyStrikeSplashChange(state,change,geometry);}
  if(change.type===AUTHORED_NPC_STOCK){if(!geometry)throw Error('Missing authored stock geometry');return applyAuthoredNpcStockChange(state,change,geometry);}
  if(change.type.startsWith('strike.')||change.type===FORCED_STEP_EFFECT)return applyStrikeChange(state,change,regeneration,geometry?.encounter.id);
  if(change.type==='movement.entry-damage')return applyMovementEntryDamage(state,change,regeneration,tiles);
  if(change.type==='movement.reveal'||change.type==='movement.skill-result'||change.type==='movement.sneak'||change.type==='movement.landing-prone')return applySpecialMovementChange(state,change);
  if(change.type==='ground.move'){
    const actor=actorFor(state,change.entityId)!;
    const {x,y,zFt}=change.data;
    if(typeof x!=='number'||typeof y!=='number'||typeof zFt!=='number')throw Error('Invalid movement delta');
    const jumpDiagonals=change.data.diagonalTranslations;
    const moved=applyLegacyMovementPlacement([...state],actor,x,y,zFt,typeof jumpDiagonals==='number'?undefined:[actor.x+','+actor.y,x+','+y]).map(c=>c.id===actor.id?{...c,...(typeof jumpDiagonals==='number'?{diagonalStepsThisTurn:diagonalSteps(actor)+jumpDiagonals}:{}),conditions:afterWispMove(c,c.conditions)}:c);
    if(actor.side!=='enemy')return moved;
    const distance=getPf2eDistanceFt3D(Number(change.data.originX??actor.x),Number(change.data.originY??actor.y),Number(change.data.originZ??actor.zFt),x,y,zFt);
    return updateCombatantsWithEnemyIntel(moved,actor.id,intel=>({...intel,observedSpeedFt:Math.max(intel.observedSpeedFt??0,distance)}));
  }
  return state.map(c => {
    if (c.id !== change.entityId) return c;
    switch (change.type) {
      case 'actions.set': {
        const amount = change.data.remaining;
        if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0 || amount > c.actionsRemaining) throw Error('Invalid action debit');
        return { ...c, actionsRemaining: amount };
      }
      case 'action.spent': return { ...c, lastRaiseShieldAction:false,combatAssessmentOffer:undefined, tandemBonusAction: change.data.tandem === true ? false : c.tandemBonusAction, quickenedAction:change.data.quickened===true?false:c.quickenedAction, quickTemperAvailable: false, ...(c.side==='enemy'&&change.source.id!==WOLF_KNOCKDOWN&&change.source.id!==MONSTER_GRAB&&!isRadialFollowup(change.source.id)?{lastStrikeHit:undefined}:{}) };
      case STANCE_ENTER_EFFECT: return applyStanceEnterChange(c,change);
      case CONDITION_TRANSITION: {
        const actionId=change.data.actionId;
        if(typeof actionId!=='string'||(actionId===DOCKHAND_SWIG||actionId===WISP_FEED
          ?!resourceSpendEligible(c,change.source):actionIssues(state,actionId,c.id).length>0))
          throw Error('Condition transition owner unavailable');
        const next=applyConditionTransition(c,change,id=>registry.action(id),conditionTransitionWeapon);
        // Preserve the existing immediate-action eligibility for Devoted Guardian.
        return actionId===RAISE_SHIELD?{...next,lastRaiseShieldAction:true}:next;
      }
      default: throw Error('Unsupported pilot mutation ' + change.type);
    }
  });
}

export function validateBasicAction(state:Readonly<Combatant[]>,action:PreparedAction,geometry?:GroundGeometry):RuleIssue[]{
    const actor = actorFor(state, action.context.actorId);
    const errors = actionIssues(state, action.definition.id, action.context.actorId);
    if(actor&&isPrototypeConstruct(actor)&&(!actsOnOwnerTurn(actor,geometry?.strike?.turnOwnerId)||!constructDebitAllowed(state,actor,action.costs[0]?.amount??0,action.definition.id)))errors.push({code:'construct-action-restricted',ruleId:action.definition.id,message:'Construct must be commanded or spend its autonomous Stride/Strike allowance on its owner’s turn'});
    if(action.definition.id===EXPLODE){const issue=explodeIssue(state,action.context.actorId,action.context.targetIds,geometry?.strike);if(issue)errors.push({code:'explode-unavailable',ruleId:EXPLODE,message:issue});}
    const regen=geometry?.strike?.regeneration;
    const issue=nativeRegenerationIssue(state,geometry?.encounter.id,regen);
    if(issue||regen?.grants.length&&(!regenerationBasicActionSupported(action.definition)||action.context.actorId!==geometry?.strike?.turnOwnerId))errors.push({code:'regeneration-authority',ruleId:action.definition.id,message:issue??'Action has not been bound to regeneration settlement'});
    if(geometry?.strike?.legacyDynamicStrike&&action.definition.id!==STRIKE)errors.push({code:'dynamic-strike-only',ruleId:action.definition.id,source:action.definition.source,message:'Dynamic projection authority only admits ordinary Strike'});
    if(action.definition.id===KIP_UP&&(geometry?.strike?.turnOwnerId??geometry?.movementConsequences?.turnOwnerId)!==action.context.actorId)errors.push({code:'not-turn-owner',ruleId:KIP_UP,source:kipUpSource,message:'Kip Up requires your turn'});
    if (actor && action.definition.id!==KIP_UP && action.definition.id!==AUTONOMOUS_CONSTRUCT && action.definition.id!=='basic:release-grip' && !isFreeStrikeFollowup(action.definition.id) && !payment(state, actor,action.definition.id,action.costs[0]?.amount)) errors.push({code:'no-actions',ruleId:action.definition.id,source:action.definition.source,message:'Insufficient eligible actions'});
    return errors;
}
export function payBasicAction(state:Readonly<Combatant[]>,action:PreparedAction):readonly StateChange[]{
    if((action.definition.id===AUTONOMOUS_CONSTRUCT||action.definition.id==='basic:release-grip'||isFreeStrikeFollowup(action.definition.id))&&action.costs.length===0)return [];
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
