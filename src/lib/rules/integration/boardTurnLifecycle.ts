import {settleTurnBoundary} from './turnBoundary';
import type {CombatEncounterData,MapLightSource,DarknessZone} from '../../../types/pf2e';
import type { SizeGeometry } from '../combat/sizeEffects';
import type { Combatant, CombatLogEntry, FloatingText } from '../../../types/pf2e';
import type { CombatResultBanner, CombatVfxEvent } from '../../../components/CombatVfxLayer';
import { vfxColorForDamageType } from '../../../components/CombatVfxLayer';
import { getConditionValue, hasCondition } from '../../combatEngine';
import { rollDie, rollD20, evaluateDegreeOfSuccess, degreeLabel } from '../../pf2eRules';
import { planPersistentDamageBatch,extinguishSubmergedFire } from './persistentDamage';
import {planEnvironmentalRestraintDamage} from './environmentalRestraint';
import type {CombatDamageInput} from './combatDamage';
import { oracleCurseFireDamage } from '../../oracleClass';
import { settleHeroicRecovery,ownedRecoveryCheckDC } from './dyingState';
import { recoveryRollText,rollDyingRecovery } from './chanceDeath';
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
      const immersed=extinguishSubmergedFire(unit,sizeGeometry?.tileMap);
      if(immersed!==unit)setCombatants(prev=>prev.map(a=>a.id===unit.id?extinguishSubmergedFire(a,sizeGeometry?.tileMap):a));
      const ticks=planPersistentDamageBatch(immersed.conditions,rollDie);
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

    for(const unit of endingUnits)for(const tick of planEnvironmentalRestraintDamage(unit,rollDie)){
      applyDamageToCombatant(unit.id,tick.amount,tick.type,false,'Environmental restraint');
      pushLog({actorName:unit.name,side:unit.side,action:'Environmental restraint',detail:'Rolled '+tick.amount+' '+tick.type+' damage.'});
    }

    // Curse of Engulfing Flames: fire damage equal to cursebound at the end of the oracle's turn.
    // It is persistent damage only Refocusing ends, so there is no recovery check.
    const curseFire = oracleCurseFireDamage(turnOwner);
    if (curseFire > 0 && !turnOwner.defeated) {
      applyDamageToCombatant(turnOwner.id, curseFire, 'fire', false, 'Curse of Engulfing Flames');
      pushLog({ actorName: turnOwner.name, side: turnOwner.side, action: 'Curse of Engulfing Flames', detail: `${curseFire} fire damage from the oracular curse (cursebound ${curseFire}).` });
    }

    const ids=new Set(endingUnits.map(u=>u.id));
    const geometry={sizeGeometry,auraGeometry,encounterStartSeconds};
    const boundary=settleTurnBoundary(combatants,turnOwner.id,round,ids,geometry);
    for(const log of boundary.logs)pushLog(log);
    if(boundary.nextRound!==round)setRound(()=>boundary.nextRound);
    setCombatants(prev=>settleTurnBoundary(prev,turnOwner.id,round,ids,geometry).state);
    setTurnIndex(boundary.nextIdx);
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
    const dc = ownedRecoveryCheckDC(activeCombatant,dyingVal);
    const recovery = rollDyingRecovery(activeCombatant, dc, rollDie), { natural: nat, degree: deg, value: newDying } = recovery;
    // Settle on the state the update sees, from the dice already rolled.
    const dice = [...(recovery.fatal === undefined ? [] : [recovery.fatal]), nat];
    setCombatants(prev=>prev.map(c=>{if(c.id!==activeCombatant.id)return c;const tape=[...dice];return rollDyingRecovery(c,dc,()=>tape.shift()??nat).actor;}));
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: 'Recovery Check',
      detail: `${recoveryRollText(recovery)}Flat check ${nat} vs DC ${dc} → ${degreeLabel(deg)} (Dying ${newDying}).`,
      degree: deg,
    });
    handleEndTurn();
  }
