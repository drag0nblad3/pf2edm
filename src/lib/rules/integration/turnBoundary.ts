import {renewTerror} from './unrelentingTerror';
import {mountedTurnCost} from '../combat/mountedPair';
import {stalkPrey} from './rangerTerrain';
import {reconcileForgedWeapons} from './flashforge';
import {releasePutOff} from '../combat/suppressedRelease';
import {forgetCasts} from './recentCasts';
import {settleRottingRage} from './rage';
import {actFromReflection,mirrorSpace} from '../effects/mirrorSelf';
import {reconcileCreatedShield} from '../effects/createdArmor';
import {reconcileApproachGrants} from './approachCompulsionLifecycle';
import { renewPlantedBannerTempHp } from './classFeatsL4NonCoreMartial';
import {dropFromLedges,growStanceTerrain,hinderInStanceTerrain} from './auraStanceTerrain';
import { grantKineticAuraTurnStart, thermalNimbusTurnStartDamage } from './kineticistAuraJunctions';
import {applyCombatDamage} from './combatDamage';
import {expireRestrictedFocus} from './desperatePrayer';
import {turnStartTriggerConditions,TURN_START_TRIGGER} from './turnStartTriggers';
import {reconcileWaterbound} from './monsterWaterbound';
import {courageAuraReaches,despairAuraReaches} from '../combat/classFeatPassives';
import {antagonizeEndOfTurn} from './antagonize';
import {applyPyrophobiaTurnStart} from './monsterPyrophobia';
import {grantTurnReactions} from './extraReactions';
import {applyMonsterTurnStartTerrain} from './monsterTerrain';
import {advanceConstructBreakage} from './constructVitality';
import {grantGuardianTurnReaction} from './guardianReactionTime';
import {advanceLiveThralls} from './thrallLifecycle';
import {advanceCombatOwnedEffects} from './liveCompiledEffects';
import {advanceCombatTerrain} from './temporaryBattlefieldTerrain';
import {encounterRoundSeconds} from './encounterTime';
import {grantCombatTemporaryHp,grantRecurringConsumableTemporaryHp} from './combatTemporaryHp';
import {recoverLiveActorTurn,recoverLiveReaction,reduceLiveCondition,ownedConditionReduction} from '../combat/conditionState';
import {heldImplementBonus} from './thaumaturge';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {getTargetVisibilityState,checkCreatureLine} from '../combat/visibility';
import type {CombatEncounterData,MapLightSource,DarknessZone} from '../../../types/pf2e';
import { inexorableIronTempHp } from '../../earlyClassFeatures';
import {settlePainLinks,sharesPain} from './nativePrimitiveLinkedCondition';
import {projectCompiledRecurringHealing} from './compiledRecurringHealing';
import {projectConditionRecurringHealing} from './conditionRecurringHealing';
import {selectRecurringHealingGrants,settleSelectedRecurringHealing} from './combatHealing';
import {advanceSummonSustain} from './combatSustain';
import {advanceInactiveTurnDurations} from './combatTurnSettlement';
import {expireRestoreMind} from './psychicActions';
import {closePsychicWindow,reconcilePsychicUnconscious,startPsychicTurn} from './psychicPsyche';
import type { SizeGeometry } from '../combat/sizeEffects';
import type { Combatant, CombatLogEntry, ConditionName } from '../../../types/pf2e';
import { getConditionValue, hasCondition, cannotAct, removeCondition, tickConditionDurations } from '../../combatEngine';
import { ancestryFrightenedReduction } from '../../ancestryFeatEffects';
import { applyRageFatigue } from '../../playerRules';
import {expireHymnTurnGrants} from './bardHymn';
import { expireQuickAlchemy } from './alchemistActions';
import {passOutOfTime} from './timeShield';
import { forgetTrickedItems } from '../spellcasting/itemActivators';

export interface TurnBoundaryGeometry {
 sizeGeometry?:SizeGeometry;
 auraGeometry?:{encounter:CombatEncounterData;lightSources:MapLightSource[];darknessZones:DarknessZone[]};
 encounterStartSeconds?:number;
 encounterId?:string;
}
/** A player character who rides, or is ridden by, another spends an action staying together. */
const steadyPair=(state:readonly Combatant[],c:Combatant):Combatant=>({...c,actionsRemaining:Math.max(0,c.actionsRemaining-mountedTurnCost(state,c))});
/** Shared deterministic turn boundary. Select initiative only after all damage
 * and recovery have settled; no UI writes or random draws. */
export function settleTurnBoundary(combatants:Combatant[],turnOwnerId:string,round:number,endingUnitIds:ReadonlySet<string>,{sizeGeometry,auraGeometry,encounterStartSeconds,encounterId}:TurnBoundaryGeometry,beforeStart?:(state:Combatant[],nextId:string,skipped:readonly string[],nowSeconds?:number)=>Combatant[],startContacts?:(state:Combatant[],nextId:string,startIds:readonly string[],nowSeconds?:number)=>Combatant[]){
 combatants=reconcileApproachGrants(combatants,sizeGeometry?.tileMap);
 combatants=passOutOfTime(combatants,combatants.findIndex(c=>c.id===turnOwnerId),sizeGeometry);
 const turnIndex=combatants.findIndex(c=>c.id===turnOwnerId),turnOwner=combatants[turnIndex];
 if(!turnOwner||turnOwner.masterCombatantId)throw Error('Invalid turn owner');
 const terrainBoundary=(state:Combatant[],ids:readonly string[],phase:'start'|'end')=>{
  if(!state.some(a=>a.temporaryTerrain?.length))return state;
  if(!auraGeometry)throw Error('Missing temporary terrain battlefield');
  return advanceCombatTerrain(state,auraGeometry.encounter,ids.map(actorId=>({kind:'turn' as const,actorId,boundary:phase})));
 };
 // Thorns lost to a move grow again where their owner's turn ends.
 const regrown=(state:Combatant[])=>sizeGeometry?growStanceTerrain(state,turnOwner.id,sizeGeometry.encounter,sizeGeometry.tileMap):state;
 const logs:Omit<CombatLogEntry,'id'|'round'>[]=[];
 const pushLog=(entry:Omit<CombatLogEntry,'id'|'round'>)=>logs.push(entry);
    // Both a missed renewal and the declared maximum expire the summon.
    const unsustainedSummons = combatants.filter(c=>!c.defeated&&advanceSummonSustain(c,turnOwner.id).defeated);
    for (const sum of unsustainedSummons) {
      pushLog({
        actorName: sum.name,
        side: 'system',
        action: 'Summon Expired',
        detail: `${sum.name}'s sustained duration ended — it vanished back to its home plane.`,
      });
    }

    // Advance to next non-defeated PRIMARY combatant (Minions/Companions/Eidolons never get separate turns!)
    let nextIdx = -1;
    let wrapped = false;
    const skippedPrimaryIds:string[]=[];
    for (let step = 1; step <= combatants.length; step++) {
      const candidateIdx = (turnIndex + step) % combatants.length;
      if (candidateIdx <= turnIndex) wrapped = true;
      const cand = combatants[candidateIdx];
      if (!cand.defeated && !cand.masterCombatantId) {
        nextIdx = candidateIdx;
        break;
      }
      if(cand.defeated&&!cand.masterCombatantId)skippedPrimaryIds.push(cand.id);
    }

    const originalNext = combatants[nextIdx];
    if (!originalNext) {
      const expired=combatants.map(c=>advanceSummonSustain(c,turnOwner.id));
      return {state:terrainBoundary(tickConditionDurations(expired,[...endingUnitIds],'end',sizeGeometry).combatants,[...endingUnitIds],'end'),nextIdx:turnIndex,nextRound:round,logs};
    }
    const startIds=[originalNext.id,...combatants.filter(c=>c.masterCombatantId===originalNext.id).map(c=>c.id)];
    const nextActor = originalNext;
    const nextLinkedIds = combatants.filter((c) => c.masterCombatantId === nextActor.id).map((c) => c.id);

    const prev=combatants;
    const state=(()=>{
      const mapped = prev.map((c, idx) => {
        let updated = forgetCasts(c.compositionUsedThisTurn?{...c,compositionUsedThisTurn:false}:c,endingUnitIds);
        if(wrapped)updated=advanceConstructBreakage(updated,1);
        // Hex limit is per active creature's turn, not per witch's round.
        if(updated.hexCastThisTurn)updated={...updated,hexCastThisTurn:false};
        if(c.firstRoundActive===true&&wrapped)updated={...updated,firstRoundActive:false};
        if(c.firstTurnStarted===false&&(c.id===nextActor.id||c.masterCombatantId===nextActor.id))
          updated={...updated,firstTurnStarted:true};

        updated=advanceSummonSustain(updated,turnOwner.id);

        // Frightened decreases by 1 at end of turn
        if (endingUnitIds.has(c.id)) {
          updated=forgetTrickedItems(expireQuickAlchemy(updated,'end',round));
          updated=expireRestrictedFocus(updated);
          updated={...updated,diagonalStepsThisTurn:0,combatAssessmentOffer:undefined,lastRaiseShieldAction:false,mostRecentAction:undefined,castBeforeThisAction:undefined,lastActionStrike:undefined,strikeBeforeThisAction:undefined,damageSourceIdsSinceTurnEnd:[],...(updated.witnessedHarmBy?{witnessedHarmBy:undefined}:{}),witchPatronTriggerRound:undefined,witchPuppetWindow:false};
          const antagonized=antagonizeEndOfTurn(updated,prev);
          if(antagonized.conditions.length!==updated.conditions.length||antagonized.floor)updated={...updated,conditions:antagonized.conditions};
          const fr = getConditionValue(updated, 'Frightened');
          if (fr > 0) {
            const preservedFloor=updated.conditions.reduce((max,k)=>k.name==='Frightened'&&k.preserveIfDamagedOrigin&&k.preservedThisTurn?Math.max(max,k.value??0):max,0);
            const fearFloor=Math.max(antagonized.floor,preservedFloor,(hasCondition(updated,'Remorseless Lash')||hasCondition(updated,'Shattered Defenses')||hasCondition(updated,'Terrifying Croak')||sizeGeometry&&prev.some(owner=>despairAuraReaches(owner,updated,(a,b)=>!checkCreatureLine(a,b,sizeGeometry.tileMap).blocked)))?1:0);
            const reduction=Math.min(ownedConditionReduction(updated,'Frightened',ancestryFrightenedReduction(updated)),Math.max(0,fr-fearFloor));
            const reduced=reduction>0?reduceLiveCondition(updated.conditions,'Frightened',reduction):updated.conditions;
            const nextCond=reduced.map(k=>k.preservedThisTurn?{...k,preservedThisTurn:undefined}:k);
            updated = { ...updated, conditions: updated.purchasedMount&&!nextCond.some(k=>k.name==='Frightened')?
             nextCond.filter(k=>k.sourceId!=='mount:panic'):nextCond };
          }
        }

        // Start of nextActor's turn
        if (idx === nextIdx) {
          updated=renewTerror(updated);
          updated=expireQuickAlchemy(updated,'start',wrapped?round+1:round);
          const conds = [...removeCondition(removeCondition(updated.conditions, 'Shield Raised'), 'Sure Strike').filter(k=>k.name!==TURN_START_TRIGGER),...turnStartTriggerConditions(updated,wrapped?round+1:round,prev)];
          return {
            ...updated,
            actionsRemaining: 0,
            quickenedAction:false,
            reactionAvailable:false,
            attacksThisTurn: 0,
            aquaticCastThisTurn:false,
            diagonalStepsThisTurn:0,
            weaponAttemptsThisTurn: [],
            flourishUsed:false,
            compositionUsedThisTurn:false,
            finisherUsed:false,
            turnSourceUses:[],
            hexCastThisTurn:false,
            witchPuppetWindow:!!updated.focusSpells?.some(s=>s.name.replace(/[’']/g,'').toLowerCase()==='patrons puppet'),
            devisedRoll:null,devisedTargetId:undefined,stratagemTargetId:undefined,devisedThisTurn:false,stratagemMode:undefined,
            lastStrikeHit:undefined,
            targetsAttackedThisTurn: [],
            // A prepared Aid that wasn't used lapses when your next turn starts.
            preparedAidForId: undefined,
            preparedAidAssuranceSkill:undefined,
            escapeLockedThisTurn: false,
            actTogetherUsedThisTurn: false,
            tandemBonusAction: false,
            conditions: conds,
          };
        }

        // Start of turn reset for nextActor's linked Companions, Eidolon & Summons
        if (updated.masterCombatantId === nextActor.id && !updated.defeated) {
          return {
            ...updated,
            actionsRemaining: 0,
            attacksThisTurn: 0,
            diagonalStepsThisTurn:0,
            weaponAttemptsThisTurn: [],
            reactionAvailable: false,
            quickenedAction:false,
            preparedAidForId:undefined,
            preparedAidAssuranceSkill:undefined,
            valetThisTurn:undefined,
            preparedFamiliarAid:undefined,spentFamiliarAid:undefined,
            commandedThisTurn: false,
            matureFreeActionUsed: false,
            chargeStrides:false,galloping:false,commandOutcome:undefined,carriedDistanceFt:0,
            supportBenefitActive: false, screechTargetIds: undefined,
            sustainedThisTurn: false,
            tandemBonusAction: false,
            conditions: removeCondition(updated.conditions, 'Shield Raised'),
          };
        }

        return updated;
      });
      // The bearer already reduces their own frightened through the ordinary end-turn rule.
      const bearer=mapped.find(c=>c.id===turnOwner.id);
      const auraMapped=bearer&&auraGeometry&&sizeGeometry&&heldImplementBonus(bearer,'regalia')&&!bearer.defeated?mapped.map(c=>c.id!==bearer.id&&c.side===bearer.side&&!c.defeated&&!endingUnitIds.has(c.id)&&creatureDistanceFt(c,bearer)<=15&&!checkCreatureLine(c,bearer,sizeGeometry.tileMap).blocked&&!hasCondition(c,'Blinded')&&getTargetVisibilityState(c,bearer,auraGeometry.encounter,sizeGeometry.tileMap,auraGeometry.lightSources,auraGeometry.darknessZones).state!=='hidden'&&!c.immunities?.some(i=>['mental','emotion','visual'].includes(i.toLowerCase()))?{...c,conditions:reduceLiveCondition(c.conditions,'Frightened',1,c)}:c):mapped;
      // Condition durations: count down those that end at the end of this turn, then those that end at the start of the next.
      const courageMapped=bearer&&sizeGeometry?auraMapped.map(c=>courageAuraReaches(bearer,c,(a,b)=>!checkCreatureLine(a,b,sizeGeometry.tileMap).blocked)?{...c,conditions:reduceLiveCondition(c.conditions,'Frightened',1,c)}:c):auraMapped;
      const endTick = tickConditionDurations(courageMapped, [...endingUnitIds], 'end',sizeGeometry);
      const crossedState=skippedPrimaryIds.reduce((state,id)=>{
       const ids=[id,...state.filter(c=>c.masterCombatantId===id).map(c=>c.id)];
       return advanceLiveThralls(terrainBoundary(terrainBoundary(advanceInactiveTurnDurations(state,id,sizeGeometry),ids,'start'),ids,'end'),id,auraGeometry?.encounter.id??encounterId);
      },regrown(terrainBoundary(settleRottingRage(endTick.combatants,endingUnitIds),[...endingUnitIds],'end')));
      const now=wrapped?encounterRoundSeconds(encounterStartSeconds,round+1):undefined;
      // A palisade that ends with this turn lets go of whoever is on its ledges.
      const landedState=dropFromLedges(crossedState,auraGeometry?.encounter.id??encounterId??'',turnOwner.id,()=>1,(c,feet,damage)=>pushLog({actorName:c.name,side:c.side,action:'Falls',detail:'The ledge is gone: falls '+feet+' ft'+(damage?' and takes '+damage+' damage':'')+'.'}),encounterRoundSeconds(encounterStartSeconds,round));
      const timedState=now===undefined?landedState:landedState.map(c=>advanceCombatOwnedEffects(c,{kind:'time',nowSeconds:now}));
      // A recipient's start occurs after the previous owner's end and any
      // crossed inactive slots. Regeneration therefore sees the HP cap after
      // those expirations, but before its own start-duration expiration.
      const startClock={nowSeconds:encounterRoundSeconds(encounterStartSeconds,wrapped?round+1:round),encounterId:auraGeometry?.encounter.id??encounterId};
      const startInput=beforeStart?beforeStart(timedState,nextActor.id,skippedPrimaryIds,startClock.nowSeconds):timedState;
      // Legacy fast-healing conditions and compiled members are different
      // ownership stores for the same non-stacking mechanic.
      const beforeGrants=selectRecurringHealingGrants(startInput,startIds,[
        ...projectCompiledRecurringHealing(startInput,startIds,startClock),
        ...projectConditionRecurringHealing(startInput,startIds,'before-duration').map(g=>({...g,familyId:'fast-healing'})),
      ],startClock);
      const suffering=sharesPain(startInput,nextActor.id);
      if(suffering)beforeGrants.delete(nextActor.id);
      const startHealed=settleSelectedRecurringHealing(startInput,beforeGrants,undefined,startClock).map(c=>{
        if(c.id!==nextActor.id||c.defeated||c.currentHp<=0)return c;
        const pyro=c.conditions.find(k=>k.name==='Pyrophilic Recovery');
        if(!pyro||!pyro.value||pyro.value<=0)return c;
        return {...c,currentHp:Math.min(c.maxHp,c.currentHp+pyro.value),conditions:removeCondition(c.conditions,'Pyrophilic Recovery')};
      });
      const putOff=releasePutOff(startHealed,startIds,sizeGeometry);
      const startTick = tickConditionDurations(putOff.state, [nextActor.id, ...nextLinkedIds], 'start',sizeGeometry);
      const startState=terrainBoundary(startTick.combatants,[nextActor.id,...nextLinkedIds],'start').map(c=>advanceSummonSustain(c,nextActor.id,'start'));
      const afterExpiry=expireHymnTurnGrants(advanceLiveThralls(startState,nextActor.id,auraGeometry?.encounter.id??encounterId),startIds);
      const afterGrants=selectRecurringHealingGrants(afterExpiry,startIds,projectConditionRecurringHealing(afterExpiry,startIds,'after-duration').map(g=>({...g,familyId:'fast-healing'})),startClock);
      if(suffering)afterGrants.delete(nextActor.id);
      const healedState=settlePainLinks(settleSelectedRecurringHealing(afterExpiry,afterGrants,beforeGrants,startClock),nextActor.id);
      const contacts=startContacts?startContacts(healedState,nextActor.id,startIds,encounterRoundSeconds(encounterStartSeconds,wrapped?round+1:round)):healedState;
      let contactState=sizeGeometry?hinderInStanceTerrain(grantKineticAuraTurnStart(contacts,startIds,sizeGeometry.tileMap),startIds):contacts;
      if(sizeGeometry){
        for(const hit of thermalNimbusTurnStartDamage(contactState,startIds,sizeGeometry.tileMap)){
          contactState=applyCombatDamage(contactState,{targetId:hit.targetId,rawDamage:hit.amount,damageType:hit.damageType,isCrit:false,extra:{attackerId:hit.sourceId,auraTileMap:sizeGeometry.tileMap,damageSource:{directEffectTraits:[hit.damageType,'impulse','kineticist','stance']}}},nextActor.id,()=>1).state;
        }
      }
      // An effect put off a turn ago lands now, as if critically failed.
      for(const {targetId,originId,packets} of putOff.damage)contactState=applyCombatDamage(contactState,{targetId,rawDamage:packets.reduce((n,p)=>n+p.amount,0),damageType:packets[0].type,isCrit:true,extra:{attackerId:originId,packets:packets.map(p=>({...p}))}},nextActor.id,()=>1).state;
      for(const id of putOff.releasedIds){
        const holder=startHealed.find(c=>c.id===id)!,after=contactState.find(c=>c.id===id)!,had=new Set(holder.conditions.map(c=>c.name));
        const came=[...putOff.damage.filter(d=>d.targetId===id).flatMap(d=>d.packets.map(p=>p.amount+' '+p.type+' damage')),...after.conditions.filter(c=>!had.has(c.name)).map(c=>c.name+(c.value?' '+c.value:''))];
        pushLog({actorName:holder.name,side:holder.side,action:'Double Take',detail:came.length?'The effect takes hold after all: '+came.join(', ')+'.':'The effect no longer reaches '+holder.name+'.'});
      }
      if(sizeGeometry)contactState=renewPlantedBannerTempHp(contactState,startIds,sizeGeometry);
      const recoveredState=contactState.map(c=>c.id===nextActor.id||nextLinkedIds.includes(c.id)?grantRecurringConsumableTemporaryHp(c):c).map(c=>c.id===nextActor.id?(c.defeated?{...c,actionsRemaining:0,reactionAvailable:false}:grantTurnReactions(grantGuardianTurnReaction(steadyPair(contactState,recoverLiveActorTurn(applyPyrophobiaTurnStart(applyMonsterTurnStartTerrain(reconcileWaterbound(c,sizeGeometry?.tileMap),auraGeometry?.darknessZones??[]),contactState,encounterRoundSeconds(encounterStartSeconds,wrapped?round+1:round)))),auraGeometry?.encounter.id??encounterId),auraGeometry?.encounter.id??encounterId)):nextLinkedIds.includes(c.id)&&!c.defeated?{...c,reactionAvailable:!cannotAct(c)&&recoverLiveReaction(c)}:c);
      return expireRestoreMind(recoveredState.map(c=>{
        c=reconcileForgedWeapons(reconcileCreatedShield(c));
        // Whoever acts next deals with the nearer image, foe or friend.
        const image=c.id===nextActor.id?undefined:mirrorSpace(c);
        if(image&&creatureDistanceFt(nextActor,{...c,...image})<creatureDistanceFt(nextActor,c))c=actFromReflection(c);
        if(c.side!=='pc')return c.id===nextActor.id&&c.lastRideFt?{...c,lastRideFt:0}:c;
        if(endingUnitIds.has(c.id))c=closePsychicWindow({...c,chargeStrike:undefined});
        // Vaulting Gallop's leaps end with the turn.
        if(c.barrelsThroughIds&&endingUnitIds.has(c.masterCombatantId??c.id)){const {barrelsThroughIds:_,...landed}=c;c=landed;}
        c=reconcilePsychicUnconscious(c);
        if(c.id===nextActor.id)c=stalkPrey(c,recoveredState);
        if(c.id===nextActor.id)c=startPsychicTurn(c.lastRideFt?{...c,lastRideFt:0}:c);
        const before=prev.find(p=>p.id===c.id);
        const ended=hasCondition(before??c,'Raging')&&!hasCondition(c,'Raging');
        // Inexorable Iron: temporary HP at the start of each turn in Arcane Cascade.
        if(c.id===nextActor.id){const iron=inexorableIronTempHp(c);if(iron>c.tempHp)c=grantCombatTemporaryHp(c,iron,'arcane-cascade:'+c.id);}
        return {...c,superstitionHealCooldown:endingUnitIds.has(c.id)?Math.max(0,(c.superstitionHealCooldown??0)-1):c.superstitionHealCooldown,conditions:ended&&c.rageSecondWind?applyRageFatigue(c.conditions):c.conditions,rageSecondWind:ended?false:c.rageSecondWind,rageTempHp:ended?false:c.rageTempHp,rageTempCooldown:ended?10:endingUnitIds.has(c.id)?Math.max(0,(c.rageTempCooldown??0)-1):c.rageTempCooldown};
      }));
    })();
    // Regain actions: 3 (+1 quickened), minus stunned (which overrides slowed) or slowed.
    const acting=state.find(c=>c.id===nextActor.id)!;
    const helpless = acting.defeated||cannotAct(acting);

    if (!helpless) {
      const behaviour = (['Confused', 'Controlled', 'Fleeing', 'Fascinated'] as ConditionName[]).filter((n) =>
        hasCondition(acting, n)
      );
      if (behaviour.length > 0) {
        pushLog({
          actorName: acting.name,
          side: 'system',
          action: behaviour.join(', '),
          detail: behaviour
            .map((n) =>
              n === 'Confused'
                ? 'Confused: can\'t use reactions; it Strikes or harms the nearest creature, friend or foe (DC 11 flat check when damaged to end it).'
                : n === 'Controlled'
                ? 'Controlled: the controller decides its actions.'
                : n === 'Fleeing'
                ? 'Fleeing: it must spend its actions moving away from the source of fear.'
                : 'Fascinated: −2 status to Perception and skill checks; no concentrate actions unrelated to the fascination.'
            )
            .join(' '),
        });
      }
    }

    return {state,nextIdx:state.findIndex(c=>c.id===nextActor.id),nextRound:wrapped?round+1:round,logs};
}
