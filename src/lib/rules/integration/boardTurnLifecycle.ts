import {heldImplementBonus} from './thaumaturge';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {getTargetVisibilityState,checkCreatureLine} from '../combat/visibility';
import type {CombatEncounterData,MapLightSource,DarknessZone} from '../../../types/pf2e';
import {expireChaliceTempHp} from './thaumaturgeActions';
import { inexorableIronTempHp } from '../../earlyClassFeatures';
import {applyLifeBoostAtTurnStart} from './witchHexEffects';
import {expireRestoreMind} from './psychicActions';
import {closePsychicWindow,reconcilePsychicUnconscious,startPsychicTurn} from './psychicPsyche';
import type { SizeGeometry } from '../combat/sizeEffects';
import type { Combatant, CombatLogEntry, ConditionName, FloatingText } from '../../../types/pf2e';
import type { CombatResultBanner, CombatVfxEvent } from '../../../components/CombatVfxLayer';
import { vfxColorForDamageType } from '../../../components/CombatVfxLayer';
import { getConditionValue, hasCondition, cannotAct, removeCondition, addOrUpdateCondition, tickConditionDurations } from '../../combatEngine';
import { ancestryFrightenedReduction } from '../../ancestryFeatEffects';
import { lowerFrightened, playerTurnActions, applyRageFatigue } from '../../playerRules';
import { heritageRecoveryCheckDC } from '../../ancestryHeritageRules';
import { rollDie, rollD20, evaluateDegreeOfSuccess, degreeLabel } from '../../pf2eRules';
import { planPersistentDamageTicks, removePersistentDamageType } from './persistentDamage';
import { startHymnTurn } from './bardHymn';
import { expireQuickAlchemy } from './alchemistActions';
import { oracleCurseFireDamage } from '../../oracleClass';
import { settleDyingRecovery } from './dyingState';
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
  turnIndex: number;
  /** Current round (Quick Alchemy potency windows). */
  round?: number;
  setRound: (update: (prev: number) => number) => void;
  setCombatants: CombatantUpdater;
  setTurnIndex: (index: number) => void;
  applyDamageToCombatant: (targetId: string, damage: number, damageType: string, isCrit?: boolean, sourceName?: string) => number;
  spawnVfx: SpawnVfx;
  spawnFloat: SpawnFloat;
  showResultBanner: ShowResultBanner;
  pushLog: PushLog;
}

/** End-of-turn processing and start-of-turn state reset. The board owns prompt and transaction guards. */
export function executeBoardTurnTransition({ turnOwner, combatants, sizeGeometry, auraGeometry, turnIndex, round = 1, setRound, setCombatants, setTurnIndex, applyDamageToCombatant, spawnVfx, spawnFloat, showResultBanner, pushLog }: BoardTurnContext): void {
    // End-of-turn Persistent Damage & Frightened -1 for turnOwner and linked units
    const endingUnits = [turnOwner, ...combatants.filter((c) => c.masterCombatantId === turnOwner.id && !c.defeated)];
    for (const unit of endingUnits) {
      for (const tick of planPersistentDamageTicks(unit.conditions,rollDie,unit)) {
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
        applyDamageToCombatant(unit.id, pdmg, pType, false, 'Persistent Damage');
        const flat = tick.recovery.natural;
        const recovered = tick.recovery.success;
        if (recovered) {
          setCombatants((prev) =>
            prev.map((c) =>
              c.id === unit.id ? { ...c, conditions: removePersistentDamageType(c.conditions,pType) } : c
            )
          );
          spawnFloat(unit.x, unit.y, 'RECOVERED!', 'heal');
        }
        showResultBanner({
          actorName: unit.name,
          actionName: `Persistent ${pType}`,
          headline: recovered ? `${unit.name} Shook Off Persistent ${pType}!` : `Persistent ${pType} Burned ${unit.name}`,
          highlightValue: `${pdmg} ${pType}`,
          detail: `Rolled ${pdmg} raw ${pType} damage · Recovery flat check ${flat} vs DC ${tick.recovery.dc} → ${recovered ? 'Stopped!' : 'Continues.'}`,
          tone: 'hit',
        });
        pushLog({
          actorName: unit.name,
          side: unit.side,
          action: 'Persistent Damage',
          detail: `Rolled ${pdmg} raw ${pType} damage. Recovery flat check ${flat} vs DC ${tick.recovery.dc} → ${recovered ? 'Stopped!' : 'Continues.'}`,
        });
      }
    }

    // Curse of Engulfing Flames: fire damage equal to cursebound at the end of the oracle's turn.
    // It is persistent damage only Refocusing ends, so there is no recovery check.
    const curseFire = oracleCurseFireDamage(turnOwner);
    if (curseFire > 0 && !turnOwner.defeated) {
      applyDamageToCombatant(turnOwner.id, curseFire, 'fire', false, 'Curse of Engulfing Flames');
      pushLog({ actorName: turnOwner.name, side: turnOwner.side, action: 'Curse of Engulfing Flames', detail: `${curseFire} fire damage from the oracular curse (cursebound ${curseFire}).` });
    }

    // Auto-dismiss any Summoned Minion that was NOT Sustained this turn!
    const unsustainedSummons = combatants.filter(
      (c) => c.masterCombatantId === turnOwner.id && c.isSummoned && !c.defeated && !c.sustainedThisTurn
    );
    for (const sum of unsustainedSummons) {
      pushLog({
        actorName: sum.name,
        side: 'system',
        action: 'Summon Expired',
        detail: `${turnOwner.name} did not Sustain ${sum.name} this turn — it vanished back to its home plane.`,
      });
    }
    const unsustainedIds = new Set(unsustainedSummons.map((s) => s.id));
    const endingUnitIds = new Set(endingUnits.map((u) => u.id));

    // Advance to next non-defeated PRIMARY combatant (Minions/Companions/Eidolons never get separate turns!)
    let nextIdx = turnIndex;
    let wrapped = false;
    for (let step = 1; step <= combatants.length; step++) {
      const candidateIdx = (turnIndex + step) % combatants.length;
      if (candidateIdx <= turnIndex) wrapped = true;
      const cand = combatants[candidateIdx];
      if (!cand.defeated && !cand.masterCombatantId) {
        nextIdx = candidateIdx;
        break;
      }
    }

    if (wrapped) setRound((r) => r + 1);

    const originalNext = combatants[nextIdx];
    if (!originalNext) return;
    const startIds=[originalNext.id,...combatants.filter(c=>c.masterCombatantId===originalNext.id).map(c=>c.id)];
    const nextActor = applyLifeBoostAtTurnStart(combatants,startIds)[nextIdx];
    // Regain actions: 3 (+1 quickened), minus stunned (which overrides slowed) or slowed.
    const slowed = getConditionValue(nextActor, 'Slowed');
    const stunned = getConditionValue(nextActor, 'Stunned');
    const quickened = hasCondition(nextActor, 'Quickened') ? 1 : 0;
    const regain = 3 + quickened;
    const helpless = cannotAct(nextActor);
    const lostToStun = Math.min(regain, stunned);
    const playerPool=playerTurnActions(stunned,slowed,!!quickened,helpless);
    const baseActions = nextActor.side==='pc'?playerPool.regular:helpless ? 0 : Math.max(0, regain - Math.max(lostToStun, stunned > 0 ? 0 : slowed));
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
      const mapped = applyLifeBoostAtTurnStart(prev,startIds).map((c, idx) => {
        let updated = c.compositionUsedThisTurn?{...c,compositionUsedThisTurn:false}:c;
        // Hex limit is per active creature's turn, not per witch's round.
        if(updated.hexCastThisTurn)updated={...updated,hexCastThisTurn:false};
        if(c.firstRoundActive===true&&wrapped)updated={...updated,firstRoundActive:false};
        if(c.firstTurnStarted===false&&(c.id===nextActor.id||c.masterCombatantId===nextActor.id))
          updated={...updated,firstTurnStarted:true};

        // Expire unsustained summons
        if (unsustainedIds.has(c.id)) {
          updated = { ...updated, currentHp: 0, defeated: true, actionsRemaining: 0 };
        }

        // Frightened decreases by 1 at end of turn
        if (endingUnitIds.has(c.id)) {
          updated=expireQuickAlchemy(updated,'end',round);
          updated={...updated,diagonalStepsThisTurn:0,combatAssessmentOffer:undefined,lastRaiseShieldAction:false,damageSourceIdsSinceTurnEnd:[],witchPatronTriggerRound:undefined,witchPuppetWindow:false};
          const fr = getConditionValue(updated, 'Frightened');
          if (fr > 0) {
            const remaining=Math.max(0,fr-ancestryFrightenedReduction(updated));
            const nextCond=remaining===0?removeCondition(updated.conditions,'Frightened'):addOrUpdateCondition(removeCondition(updated.conditions,'Frightened'),{name:'Frightened',value:remaining});
            updated = { ...updated, conditions: nextCond };
          }
        }

        // Start of nextActor's turn
        if (idx === nextIdx) {
          updated=expireQuickAlchemy(updated,'start',wrapped?round+1:round);
          let conds = removeCondition(removeCondition(updated.conditions, 'Shield Raised'), 'Sure Strike');
          if (stunned > 0) {
            const left = stunned - lostToStun;
            conds = left > 0 ? addOrUpdateCondition(removeCondition(conds, 'Stunned'), { name: 'Stunned', value: left }) : removeCondition(conds, 'Stunned');
          }
          return {
            ...updated,
            actionsRemaining: baseActions,
            quickenedAction:updated.side==='pc'&&playerPool.quickened,
            reactionAvailable: !updated.innateSlow && !helpless && !hasCondition(updated, 'Confused'),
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
            reactionAvailable: !cannotAct(updated),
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
      const startTick = tickConditionDurations(endTick.combatants, [nextActor.id, ...nextLinkedIds], 'start',sizeGeometry);
      return expireRestoreMind(startHymnTurn(startTick.combatants,[nextActor.id,...nextLinkedIds]).map(c=>{
        c=expireChaliceTempHp(c,endingUnitIds);
        if(c.side!=='pc')return c;
        if(endingUnitIds.has(c.id))c=closePsychicWindow({...c,quickTemperAvailable:false});
        c=reconcilePsychicUnconscious(c);
        if(c.id===nextActor.id)c=startPsychicTurn(c);
        const before=prev.find(p=>p.id===c.id);
        const ended=hasCondition(before??c,'Raging')&&!hasCondition(c,'Raging');
        // Inexorable Iron: temporary HP at the start of each turn in Arcane Cascade.
        if(c.id===nextActor.id){const iron=inexorableIronTempHp(c);if(iron>c.tempHp)c={...c,tempHp:iron};}
        const spiritEnded=hasCondition(before??c,'Familiar Restored Spirit')&&!hasCondition(c,'Familiar Restored Spirit');
        return {...c,superstitionHealCooldown:endingUnitIds.has(c.id)?Math.max(0,(c.superstitionHealCooldown??0)-1):c.superstitionHealCooldown,conditions:ended&&c.rageSecondWind?applyRageFatigue(c.conditions):c.conditions,rageSecondWind:ended?false:c.rageSecondWind,tempHp:ended&&c.rageTempHp||spiritEnded&&!c.rageTempHp?0:c.tempHp,rageTempHp:ended?false:c.rageTempHp,rageTempCooldown:ended?10:endingUnitIds.has(c.id)?Math.max(0,(c.rageTempCooldown??0)-1):c.rageTempCooldown};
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
    if (spendHeroPoint && activeCombatant.heroPoints > 0) {
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id
            ? {
                ...c,
                heroPoints: 0,
                currentHp: 0,
                conditions: removeCondition(c.conditions, 'Dying'),
              }
            : c
        )
      );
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
