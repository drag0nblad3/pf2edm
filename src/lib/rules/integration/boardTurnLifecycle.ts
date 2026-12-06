import {advanceCombatOwnedEffects} from './liveCompiledEffects';
import {encounterRoundSeconds} from './encounterTime';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {recoverLiveActorTurn,recoverLiveReaction,reduceLiveCondition} from '../combat/conditionState';
import {heldImplementBonus} from './thaumaturge';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {getTargetVisibilityState,checkCreatureLine} from '../combat/visibility';
import type {CombatEncounterData,MapLightSource,DarknessZone} from '../../../types/pf2e';
import { inexorableIronTempHp } from '../../earlyClassFeatures';
import {settleConditionRecurringHealing} from './conditionRecurringHealing';
import {advanceSummonSustain} from './combatSustain';
import {advanceInactiveTurnDurations} from './combatTurnSettlement';
import {expireRestoreMind} from './psychicActions';
import {closePsychicWindow,reconcilePsychicUnconscious,startPsychicTurn} from './psychicPsyche';
import type { SizeGeometry } from '../combat/sizeEffects';
import type { Combatant, CombatLogEntry, ConditionName, FloatingText } from '../../../types/pf2e';
import type { CombatResultBanner, CombatVfxEvent } from '../../../components/CombatVfxLayer';
import { vfxColorForDamageType } from '../../../components/CombatVfxLayer';
import { getConditionValue, hasCondition, cannotAct, removeCondition, tickConditionDurations } from '../../combatEngine';
import { ancestryFrightenedReduction } from '../../ancestryFeatEffects';
import { lowerFrightened, applyRageFatigue } from '../../playerRules';
import { heritageRecoveryCheckDC } from '../../ancestryHeritageRules';
import { rollDie, rollD20, evaluateDegreeOfSuccess, degreeLabel } from '../../pf2eRules';
import { planPersistentDamageBatch } from './persistentDamage';
import type {CombatDamageInput} from './combatDamage';
import {expireHymnTurnGrants} from './bardHymn';
import { expireQuickAlchemy } from './alchemistActions';
import { oracleCurseFireDamage } from '../../oracleClass';
import { settleDyingRecovery,settleHeroicRecovery } from './dyingState';
import { cellsForCombatant, countFormulaDice } from '../combat/attackVfx';

type CombatantUpdater = (update: (prev: Combatant[]) => Combatant[]) => void;
type PushLog = (entry: Omit<CombatLogEntry, 'id' | 'round'>) => void;
type SpawnFloat = (x: number, y: number, text: string, tone: FloatingText['tone']) => void;
type SpawnVfx = (fx: Omit<CombatVfxEvent, 'id'>, durationMs?: number) => void;
type ShowResultBanner = (banner: Omit<CombatResultBanner, 'id'>, durationMs?: number) => void;
interface BoardTurnContext {
  turnOwner: Combatant;
  combatants: Combatant[];
  sizeGeometry?:SizeGeometry;
  auraGeometry?:{encounter:CombatEncounterData;lightSources:MapLightSource[];darknessZones:DarknessZone[]};
  encounterStartSeconds?:number;
  turnIndex: number;
  /** Current round (Quick Alchemy potency windows). */
  round?: number;
  setRound: (update: (prev: number) => number) => void;
  setCombatants: CombatantUpdater;
  setTurnIndex: (index: number) => void;
  applyDamageToCombatant: (targetId: string, damage: number, damageType: string, isCrit?: boolean, sourceName?: string,extra?:Pick<NonNullable<CombatDamageInput['extra']>,'packets'|'persistentRecovery'>) => number;
  spawnVfx: SpawnVfx;
  spawnFloat: SpawnFloat;
  showResultBanner: ShowResultBanner;
  pushLog: PushLog;
}

/** End-of-turn processing and start-of-turn state reset. The board owns prompt and transaction guards. */
export function executeBoardTurnTransition({ turnOwner, combatants, sizeGeometry, auraGeometry, encounterStartSeconds, turnIndex, round = 1, setRound, setCombatants, setTurnIndex, applyDamageToCombatant, spawnVfx, spawnFloat, showResultBanner, pushLog }: BoardTurnContext): void {
    // End-of-turn Persistent Damage & Frightened -1 for turnOwner and linked units
    const endingUnits = [turnOwner, ...combatants.filter((c) => c.masterCombatantId === turnOwner.id && !c.defeated)];
    for (const unit of endingUnits) {
      const ticks=planPersistentDamageBatch(unit.conditions,rollDie);
      if(!ticks.length)continue;
      for (const tick of ticks) {
        const pdmg = tick.rawDamage;
        const pType = tick.type;
        const pCol = vfxColorForDamageType(pType);
        spawnVfx(
          {
            kind: 'persistent_tick',
            fromX: unit.x,
            fromY: unit.y,
            toX: unit.x,
            toY: unit.y,
            color: pCol.primary,
            secondaryColor: pCol.secondary,
            damageType: pType,
            affectedCells: cellsForCombatant(unit),
            animationMode: 'shrink',
            diceCount: Math.max(1, countFormulaDice(tick.formula)),
          },
          860
        );
        pushLog({actorName:unit.name,side:unit.side,action:'Persistent Damage',detail:`Rolled ${pdmg} raw ${pType} damage.`});
      }
      // All persistent types are one damage event; IWR still resolves by type.
      applyDamageToCombatant(unit.id,ticks.reduce((sum,t)=>sum+t.rawDamage,0),ticks[0].type,false,'Persistent Damage',{
        packets:ticks.map(t=>({type:t.type,amount:t.rawDamage})),
        persistentRecovery:ticks.map(t=>t.condition)
      });
    }

    // Curse of Engulfing Flames: fire damage equal to cursebound at the end of the oracle's turn.
    // It is persistent damage only Refocusing ends, so there is no recovery check.
    const curseFire = oracleCurseFireDamage(turnOwner);
    if (curseFire > 0 && !turnOwner.defeated) {
      applyDamageToCombatant(turnOwner.id, curseFire, 'fire', false, 'Curse of Engulfing Flames');
      pushLog({ actorName: turnOwner.name, side: turnOwner.side, action: 'Curse of Engulfing Flames', detail: `${curseFire} fire damage from the oracular curse (cursebound ${curseFire}).` });
    }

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
    const endingUnitIds = new Set(endingUnits.map((u) => u.id));

    // Advance to next non-defeated PRIMARY combatant (Minions/Companions/Eidolons never get separate turns!)
    let nextIdx = turnIndex;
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

    if (wrapped) setRound((r) => r + 1);

    const originalNext = combatants[nextIdx];
    if (!originalNext) return;
    const startIds=[originalNext.id,...combatants.filter(c=>c.masterCombatantId===originalNext.id).map(c=>c.id)];
    const nextActor = settleConditionRecurringHealing(combatants,startIds,'before-duration')[nextIdx];
    // Regain actions: 3 (+1 quickened), minus stunned (which overrides slowed) or slowed.
    const helpless = cannotAct(nextActor);
    const nextLinkedIds = combatants.filter((c) => c.masterCombatantId === nextActor.id).map((c) => c.id);

    if (!helpless) {
      const behaviour = (['Confused', 'Controlled', 'Fleeing', 'Fascinated'] as ConditionName[]).filter((n) =>
        hasCondition(nextActor, n)
      );
      if (behaviour.length > 0) {
        pushLog({
          actorName: nextActor.name,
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

    setCombatants((prev) => {
      const mapped = settleConditionRecurringHealing(prev,startIds,'before-duration').map((c, idx) => {
        let updated = c.compositionUsedThisTurn?{...c,compositionUsedThisTurn:false}:c;
        // Hex limit is per active creature's turn, not per witch's round.
        if(updated.hexCastThisTurn)updated={...updated,hexCastThisTurn:false};
        if(c.firstRoundActive===true&&wrapped)updated={...updated,firstRoundActive:false};
        if(c.firstTurnStarted===false&&(c.id===nextActor.id||c.masterCombatantId===nextActor.id))
          updated={...updated,firstTurnStarted:true};

        updated=advanceSummonSustain(updated,turnOwner.id);

        // Frightened decreases by 1 at end of turn
        if (endingUnitIds.has(c.id)) {
          updated=expireQuickAlchemy(updated,'end',round);
          updated={...updated,diagonalStepsThisTurn:0,combatAssessmentOffer:undefined,lastRaiseShieldAction:false,damageSourceIdsSinceTurnEnd:[],witchPatronTriggerRound:undefined,witchPuppetWindow:false};
          const fr = getConditionValue(updated, 'Frightened');
          if (fr > 0) {
            const nextCond=reduceLiveCondition(updated.conditions,'Frightened',ancestryFrightenedReduction(updated));
            updated = { ...updated, conditions: nextCond };
          }
        }

        // Start of nextActor's turn
        if (idx === nextIdx) {
          updated=expireQuickAlchemy(updated,'start',wrapped?round+1:round);
          const conds = removeCondition(removeCondition(updated.conditions, 'Shield Raised'), 'Sure Strike');
          return {
            ...updated,
            actionsRemaining: 0,
            quickenedAction:false,
            reactionAvailable:false,
            attacksThisTurn: 0,
            diagonalStepsThisTurn:0,
            weaponAttemptsThisTurn: [],
            flourishUsed:false,
            compositionUsedThisTurn:false,
            finisherUsed:false,
            hexCastThisTurn:false,
            witchPuppetWindow:!!updated.focusSpells?.some(s=>s.name.replace(/[’']/g,'').toLowerCase()==='patrons puppet'),
            devisedRoll:null,devisedTargetId:undefined,devisedThisTurn:false,stratagemMode:undefined,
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
            commandedThisTurn: false,
            matureFreeActionUsed: false,
            supportBenefitActive: false,
            sustainedThisTurn: false,
            tandemBonusAction: false,
            conditions: removeCondition(removeCondition(updated.conditions, 'Boosted'), 'Shield Raised'),
          };
        }

        return updated;
      });
      // The bearer already reduces their own frightened through the ordinary end-turn rule.
      const bearer=mapped.find(c=>c.id===turnOwner.id);
      const auraMapped=bearer&&auraGeometry&&sizeGeometry&&heldImplementBonus(bearer,'regalia')&&!bearer.defeated?mapped.map(c=>c.id!==bearer.id&&c.side===bearer.side&&!c.defeated&&!endingUnitIds.has(c.id)&&creatureDistanceFt(c,bearer)<=15&&!checkCreatureLine(c,bearer,sizeGeometry.tileMap).blocked&&!hasCondition(c,'Blinded')&&getTargetVisibilityState(c,bearer,auraGeometry.encounter,sizeGeometry.tileMap,auraGeometry.lightSources,auraGeometry.darknessZones).state!=='hidden'&&!c.immunities?.some(i=>['mental','emotion','visual'].includes(i.toLowerCase()))?{...c,conditions:lowerFrightened(c.conditions)}:c):mapped;
      // Condition durations: count down those that end at the end of this turn, then those that end at the start of the next.
      const endTick = tickConditionDurations(auraMapped, [...endingUnitIds], 'end',sizeGeometry);
      const crossedState=skippedPrimaryIds.reduce((state,id)=>advanceInactiveTurnDurations(state,id,sizeGeometry),endTick.combatants);
      const now=wrapped?encounterRoundSeconds(encounterStartSeconds,round+1):undefined;
      const timedState=now===undefined?crossedState:crossedState.map(c=>advanceCombatOwnedEffects(c,{kind:'time',nowSeconds:now}));
      const startTick = tickConditionDurations(timedState, [nextActor.id, ...nextLinkedIds], 'start',sizeGeometry);
      const startState=startTick.combatants.map(c=>advanceSummonSustain(c,nextActor.id,'start'));
      const healedState=settleConditionRecurringHealing(expireHymnTurnGrants(startState,[nextActor.id,...nextLinkedIds]),[nextActor.id,...nextLinkedIds],'after-duration');
      const recoveredState=healedState.map(c=>c.id===nextActor.id?recoverLiveActorTurn(c):nextLinkedIds.includes(c.id)&&!c.defeated?{...c,reactionAvailable:recoverLiveReaction(c)}:c);
      return expireRestoreMind(recoveredState.map(c=>{
        if(c.side!=='pc')return c;
        if(endingUnitIds.has(c.id))c=closePsychicWindow({...c,quickTemperAvailable:false});
        c=reconcilePsychicUnconscious(c);
        if(c.id===nextActor.id)c=startPsychicTurn(c);
        const before=prev.find(p=>p.id===c.id);
        const ended=hasCondition(before??c,'Raging')&&!hasCondition(c,'Raging');
        // Inexorable Iron: temporary HP at the start of each turn in Arcane Cascade.
        if(c.id===nextActor.id){const iron=inexorableIronTempHp(c);if(iron>c.tempHp)c=grantCombatTemporaryHp(c,iron,'arcane-cascade:'+c.id);}
        return {...c,superstitionHealCooldown:endingUnitIds.has(c.id)?Math.max(0,(c.superstitionHealCooldown??0)-1):c.superstitionHealCooldown,conditions:ended&&c.rageSecondWind?applyRageFatigue(c.conditions):c.conditions,rageSecondWind:ended?false:c.rageSecondWind,rageTempHp:ended?false:c.rageTempHp,rageTempCooldown:ended?10:endingUnitIds.has(c.id)?Math.max(0,(c.rageTempCooldown??0)-1):c.rageTempCooldown};
      }));
    });
    setTurnIndex(nextIdx);
}

interface BoardDyingContext {
  activeCombatant: Combatant | null | undefined;
  setCombatants: CombatantUpdater;
  pushLog: PushLog;
  handleEndTurn: () => void;
}

/** Recovery checks and Hero Point stabilization follow the existing turn pipeline. */
export function executeBoardDyingRecovery({ activeCombatant, setCombatants, pushLog, handleEndTurn }: BoardDyingContext, spendHeroPoint: boolean): void {
    if (!activeCombatant || !hasCondition(activeCombatant, 'Dying')) return;
    if (spendHeroPoint && settleHeroicRecovery(activeCombatant)) {
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?settleHeroicRecovery(c)??c:c));
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Heroic Recovery',
        detail: 'Spent remaining Hero Points to immediately stabilize (no Wounded increase)!',
      });
      handleEndTurn();
      return;
    }

    const dyingVal = getConditionValue(activeCombatant, 'Dying');
    const dc = heritageRecoveryCheckDC(activeCombatant,dyingVal,activeCombatant.feats?.some(f=>f.name.toLowerCase()==='toughness')??false);
    const nat = rollD20();
    const deg = evaluateDegreeOfSuccess(nat, nat, dc);
    const newDying=settleDyingRecovery(activeCombatant,deg).value;
    setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?settleDyingRecovery(c,deg).actor:c));
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: 'Recovery Check',
      detail: `Flat check ${nat} vs DC ${dc} → ${degreeLabel(deg)} (Dying ${newDying}).`,
      degree: deg,
    });
    handleEndTurn();
  }
