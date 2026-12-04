import type { Combatant } from '../../../types/pf2e';
import { getConditionValue,hasCondition,cannotAct,lowerFrightened,addOrUpdateCondition,removeCondition,tickConditionDurations } from './conditionState';
import { playerTurnActions } from '../../playerRules';

/** Choose the next primary actor and capture all rule inputs at the boundary. */
export function planTurnAdvance(combatants:Combatant[],turnIndex:number){
 if(!combatants.length)return undefined;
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

    const nextActor = combatants[nextIdx];
    if (!nextActor) return undefined;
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

    return {nextIdx,wrapped,nextActor,helpless,stunned,lostToStun,baseActions,playerPool,nextLinkedIds};
}

/** Apply captured turn boundaries, resets and expiration without React state or UI. */
export function applyTurnAdvance(prev:Combatant[],plan:NonNullable<ReturnType<typeof planTurnAdvance>>,endingUnitIds:ReadonlySet<string>,unsustainedIds:ReadonlySet<string>):Combatant[]{
 const {nextIdx,nextActor,helpless,stunned,lostToStun,baseActions,playerPool,nextLinkedIds}=plan;
      const mapped = prev.map((c, idx) => {
        let updated = c;

        // Expire unsustained summons
        if (unsustainedIds.has(c.id)) {
          updated = { ...updated, currentHp: 0, defeated: true, actionsRemaining: 0 };
        }

        // Frightened decreases by 1 at end of turn
        if (endingUnitIds.has(c.id)) {
          const fr = getConditionValue(updated, 'Frightened');
          if (fr > 0) {
            const nextCond = lowerFrightened(updated.conditions);
            updated = { ...updated, conditions: nextCond };
          }
        }

        // Start of nextActor's turn
        if (idx === nextIdx) {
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
            weaponAttemptsThisTurn: [],
            flourishUsed:false,
            finisherUsed:false,
            devisedRoll:null,devisedTargetId:undefined,devisedThisTurn:false,stratagemMode:undefined,
            lastStrikeHit:undefined,
            targetsAttackedThisTurn: [],
            // A prepared Aid that wasn't used lapses when your next turn starts.
            preparedAidForId: undefined,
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
            weaponAttemptsThisTurn: [],
            reactionAvailable: !cannotAct(updated),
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
      // Condition durations: count down those that end at the end of this turn, then those that end at the start of the next.
      const endTick = tickConditionDurations(mapped, [...endingUnitIds], 'end');
      const startTick = tickConditionDurations(endTick.combatants, [nextActor.id, ...nextLinkedIds], 'start');
      return startTick.combatants.map(c=>{
        if(c.side!=='pc')return c;
        if(endingUnitIds.has(c.id))c={...c,quickTemperAvailable:false};
        const before=prev.find(p=>p.id===c.id);
        const ended=hasCondition(before??c,'Raging')&&!hasCondition(c,'Raging');
        return {...c,tempHp:ended&&c.rageTempHp?0:c.tempHp,rageTempHp:ended?false:c.rageTempHp,rageTempCooldown:ended?10:endingUnitIds.has(c.id)?Math.max(0,(c.rageTempCooldown??0)-1):c.rageTempCooldown};
      });
}
