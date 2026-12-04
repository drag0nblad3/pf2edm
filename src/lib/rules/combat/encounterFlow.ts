import type { Combatant, CombatObjective, GridTile, CombatEncounterData } from '../../../types/pf2e';
import { getConditionValue, hasCondition, cannotAct, lowerFrightened, addOrUpdateCondition, removeCondition, tickConditionDurations } from './conditionState';
import { playerTurnActions } from '../../playerRules';
import { evaluateDegreeOfSuccess, getLevelDC, rollFormula } from '../../pf2eRules';
import type { DieRoller } from '../resolution/checks';
import { getEffectiveSkill, getEffectiveSave } from './statistics';
import { getPf2eDistanceFt3D,getTileElevationFt } from './gridGeometry';

// Turn Advance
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

// Objectives
export function planObjectiveAttempt(activeCombatant:Combatant|undefined,obj:CombatObjective,round:number,completedObjectiveIds:readonly string[],progress:number,roll:DieRoller){
    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    if (completedObjectiveIds.includes(obj.id)) return;
    if (obj.maxRound && round > obj.maxRound) return;
    const cost = obj.actions ?? 1;
    if (activeCombatant.actionsRemaining < cost) return;

    if (typeof obj.x === 'number' && typeof obj.y === 'number') {
      const dist = getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, obj.x, obj.y, 0);
      if (dist > (obj.rangeFt ?? 10)) return;
    }

    const skills = obj.skills && obj.skills.length > 0 ? obj.skills : (['thievery'] as const);
    let chosenSkill = skills[0];
    let bestMod = -99;
    for (const sk of skills) {
      const m = getEffectiveSkill(activeCombatant, sk);
      if (m > bestMod) {
        bestMod = m;
        chosenSkill = sk;
      }
    }
    const dc = obj.dc ?? 18;
    const nat = roll(20);
    const total = nat + bestMod;
    const deg = evaluateDegreeOfSuccess(nat, total, dc);
    const gain = deg === 'criticalSuccess' ? 2 : deg === 'success' ? 1 : 0;
    const req = obj.requiredSuccesses ?? (obj.kind === 'morale_surrender' ? 1 : 2);
    const nextProg = progress + gain;
    const nowComplete = gain > 0 && nextProg >= req;

    return {actorId:activeCombatant.id,cost,chosenSkill,dc,nat,total,deg,gain,req,nextProg,nowComplete};
}
export function applyObjectiveAttempt(prev:Combatant[],obj:CombatObjective,attempt:NonNullable<ReturnType<typeof planObjectiveAttempt>>){
 const {actorId,cost,nowComplete}=attempt;
 return       prev.map((c) => {
        let updated = c.id === actorId ? { ...c, actionsRemaining: Math.max(0, c.actionsRemaining - cost) } : c;
        if (nowComplete) {
          if (obj.tacticalReward === 'strip_enemy_resistance' && updated.side === 'enemy' && !updated.defeated) {
            updated = { ...updated, resistances: [] };
          } else if (obj.tacticalReward === 'enemies_frightened_1' && updated.side === 'enemy' && !updated.defeated) {
            updated = { ...updated, conditions: addOrUpdateCondition(updated.conditions, { name: 'Frightened', value: 1 }) };
          } else if (obj.tacticalReward === 'pc_blessed' && updated.side === 'pc' && !updated.defeated) {
            updated = { ...updated, conditions: addOrUpdateCondition(updated.conditions, { name: 'Blessed' }) };
          } else if (obj.tacticalReward === 'enemy_boss_off_guard' && updated.side === 'enemy' && !updated.defeated) {
            updated = { ...updated, conditions: addOrUpdateCondition(updated.conditions, { name: 'Off-Guard', durationRounds: 2 }) };
          }
        }
        return updated;
      });
}

/** One basic Reflex save for entering a hazard tile, whether voluntary or forced.
 * Roll raw damage even on a critical success to retain the existing dice order. */
export function resolveTileHazard(actor:Combatant,tile:GridTile|undefined,encounterLevel:number,roll:DieRoller){
 if(tile?.terrain!=='hazard')return undefined;
 const dc=tile.hazardDC??getLevelDC(encounterLevel);
 const nat=roll(20),total=nat+getEffectiveSave(actor,'reflex');
 const degree=evaluateDegreeOfSuccess(nat,total,dc);
 const raw=rollFormula(tile.hazardDamage??'1d8',roll).total;
 const damage=degree==='criticalSuccess'?0:degree==='success'?Math.floor(raw/2):degree==='criticalFailure'?raw*2:raw;
 return {dc,nat,total,degree,raw,damage,label:tile.label??'Hazard'};
}

import { findOpenTileNear } from './areaGeometry';

/** Only living linked units of a primary player character can be controlled. */
export function linkedTurnCompanions(owner:Combatant|undefined,actors:readonly Combatant[]):Combatant[]{
 return owner&&owner.side==='pc'&&!owner.masterCombatantId?actors.filter(c=>c.masterCombatantId===owner.id&&!c.defeated):[];
}

export function canCommandCompanion(owner:Combatant|undefined,comp:Combatant,ownerActions:number):boolean{
 return !!owner&&ownerActions>=1&&!comp.commandedThisTurn;
}
export function applyCommandCompanion(state:Combatant[],compId:string):Combatant[]{
 return state.map(c=>c.id===compId?{...c,actionsRemaining:2,commandedThisTurn:true,sustainedThisTurn:c.isSummoned?true:c.sustainedThisTurn}:c);
}

export function canUseMatureCompanion(owner:Combatant|undefined,comp:Combatant):boolean{
 return !!owner&&!!comp.isMature&&!comp.commandedThisTurn&&!comp.matureFreeActionUsed;
}
export function applyMatureCompanion(state:Combatant[],compId:string):Combatant[]{
 return state.map(c=>c.id===compId?{...c,actionsRemaining:1,matureFreeActionUsed:true}:c);
}

export function planActTogether(owner:Combatant|undefined,linked:readonly Combatant[],activeId:string|undefined){
 if(!owner||owner.actTogetherUsedThisTurn)return undefined;
 const eidolon=linked.find(c=>c.companionKind==='eidolon');
 if(!eidolon)return undefined;
 const recipient=activeId===eidolon.id?owner:eidolon;
 return {ownerId:owner.id,eidolonId:eidolon.id,recipient};
}
export function applyActTogether(state:Combatant[],plan:NonNullable<ReturnType<typeof planActTogether>>):Combatant[]{
 return state.map(c=>c.id===plan.ownerId?{...c,actTogetherUsedThisTurn:true,tandemBonusAction:c.id===plan.recipient.id?true:c.tandemBonusAction}:
  c.id===plan.eidolonId?{...c,tandemBonusAction:c.id===plan.recipient.id?true:c.tandemBonusAction}:c);
}
export function canSupportCompanion(comp:Combatant):boolean{
 return comp.companionKind==='animal_companion'&&comp.actionsRemaining>=1&&!comp.supportBenefitActive;
}
export function applyCompanionSupport(state:Combatant[],compId:string):Combatant[]{
 return state.map(c=>c.id===compId?{...c,supportBenefitActive:true}:c);
}

type MountPlan={kind:'mount'|'dismount';riderId:string;mountId:string;x:number;y:number;zFt:number}|{kind:'range';distance:number};
/** Keep the legacy adjacent-square search and rider/mount link semantics. */
export function planCompanionMount(owner:Combatant|undefined,comp:Combatant,ownerActions:number,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,actors:Combatant[]):MountPlan|undefined{
 if(!owner||!comp.isMount||ownerActions<1)return undefined;
 if(owner.mountedOnId===comp.id){
  const pos=findOpenTileNear(comp.x,comp.y,encounter,tileMap,actors);
  return {kind:'dismount',riderId:owner.id,mountId:comp.id,...pos,zFt:getTileElevationFt(pos.x,pos.y,tileMap)};
 }
 const distance=getPf2eDistanceFt3D(owner.x,owner.y,owner.zFt,comp.x,comp.y,comp.zFt);
 if(distance>5)return {kind:'range',distance};
 return {kind:'mount',riderId:owner.id,mountId:comp.id,x:comp.x,y:comp.y,zFt:comp.zFt};
}
export function applyCompanionMount(state:Combatant[],plan:Exclude<MountPlan,{kind:'range'}>):Combatant[]{
 const mounting=plan.kind==='mount';
 return state.map(c=>c.id===plan.riderId?{...c,x:plan.x,y:plan.y,zFt:plan.zFt,mountedOnId:mounting?plan.mountId:undefined}:
  c.id===plan.mountId?{...c,mountedRiderId:mounting?plan.riderId:undefined}:c);
}
