import {ownsTumbleBehind,recordTumbleBehind} from './feintAttackEffects';
import type { Combatant, CombatLogEntry, GridTile } from '../../../types/pf2e';
import type { PlayerActionKind } from '../../playerRules';
import { guidanceBonus, consumeGuidance, stylishBonus, panacheAfterBravado } from '../../playerRules';
import { hasPanache, stylishCombatantBonus } from './dedicationCombatEffects';
import { occupiedSquareKeys, resolveCombatSkillCheck, getEffectiveSave, addOrUpdateCondition, getTileElevationFt, tileKey } from '../../combatEngine';
import { ancestryFallingDamage, heritageAthleticsDegree } from '../../ancestryHeritageRules';
import { rollD20, evaluateDegreeOfSuccess, getLevelDC, rollFormula, degreeLabel } from '../../pf2eRules';
import { playSfx } from '../../sfx';
import type { ActionRequest } from '../core/contracts';
import { planGroundMovement, type GroundGeometry, type GroundMoveMode } from './groundMovement';
import { planSuddenCharge } from './suddenCharge';
import { planRunningReload } from './runningReload';
import { runningReloadRequest } from './basicCombatActions';
import type { LegacyTriggerPhase } from './legacyReactiveStrike';
import type { BoardMoveMode, ChargePreviewDraft } from './combatTargetingPreview';
import { applyLegacyMovementPlacement } from '../combat/legacyBoardMovement';

type CombatantUpdater = (update: (prev: Combatant[]) => Combatant[]) => void;
type PushLog = (entry: Omit<CombatLogEntry, 'id' | 'round'>) => void;
type SpendActions = (actorId: string, cost: number, addAttacks?: number, kind?: PlayerActionKind, preserveSpellshape?: boolean) => void;

interface BoardMovementContext {
  activeCombatant: Combatant | null | undefined;
  moveMode: BoardMoveMode;
  canPay: (actor: Combatant, cost: number, kind?: PlayerActionKind) => boolean;
  pushLog: PushLog;
  setMoveMode: (mode: BoardMoveMode) => void;
  reachableCells: ReadonlyMap<string, { cost: number; passedEnemyId?: string; dropFt?: number; path?:readonly string[] }>;
  chargeDraft: ChargePreviewDraft | null;
  boardStrikeGeometry: () => GroundGeometry;
  storedCombatants: Combatant[];
  setChargeDraft: (draft: ChargePreviewDraft | null) => void;
  reloadMoveChoice: { actorId: string; weaponId: string } | null;
  dispatchBoardTransaction: (request: ActionRequest, geometry: GroundGeometry) => boolean;
  pilotSequence: { current: number };
  tileMap: Map<string, GridTile>;
  dispatchGroundMove: (actor: Combatant, mode: GroundMoveMode, x: number, y: number) => boolean;
  combatants: Combatant[];
  setCombatants: CombatantUpdater;
  spendActions: SpendActions;
  applyDamageToCombatant: (targetId: string, damage: number, damageType: string, isCrit?: boolean, sourceName?: string) => number;
  triggerUnitSlide: (ids: string[], fromX: number, fromY: number, toX: number, toY: number, side: Combatant['side']) => number;
  encounterLevel: number;
  triggerReactiveStrikes: (actor: Combatant, from: { x: number; y: number; zFt: number }, reason: string, phase: LegacyTriggerPhase) => void;
}

/** Execute a selected movement destination, preserving resolver-first routing and legacy fallback. */
export function executeBoardMovement({ activeCombatant, moveMode, canPay, pushLog, setMoveMode, reachableCells, chargeDraft, boardStrikeGeometry, storedCombatants, setChargeDraft, reloadMoveChoice, dispatchBoardTransaction, pilotSequence, tileMap, dispatchGroundMove, combatants, setCombatants, spendActions, applyDamageToCombatant, triggerUnitSlide, encounterLevel, triggerReactiveStrikes }: BoardMovementContext, x: number, y: number): void {
    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    if(!canPay(activeCombatant,moveMode==='sudden_charge'?2:1,moveMode==='stride'?'stride':'ordinary'))return;
    if (activeCombatant.mountedOnId) {
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Mounted',
        detail: 'Switch to your Mount to move together, or Dismount (1◆) first.',
      });
      setMoveMode('none');
      return;
    }
    const cellInfo = reachableCells.get(tileKey(x, y));
    if (!cellInfo) return;

    if(moveMode==='sudden_charge'){
      if(!chargeDraft||chargeDraft.actorId!==activeCombatant.id||chargeDraft.second){return;}
      const geometry=boardStrikeGeometry();
      if(!chargeDraft.first){
        const p=planGroundMovement(storedCombatants,activeCombatant.id,'stride',x,y,geometry);
        if(p.route!=='resolver'||p.path.length<2){pushLog({actorName:activeCombatant.name,side:'pc',action:'Sudden Charge unavailable',detail:p.route==='resolver'?'Choose a different square':p.reason});return;}
        setChargeDraft({...chargeDraft,first:{x,y}});
      }else{
        const p=planSuddenCharge(storedCombatants,{actorId:activeCombatant.id,first:chargeDraft.first,second:{x,y}},geometry);
        if(!p.ok){pushLog({actorName:activeCombatant.name,side:'pc',action:'Sudden Charge unavailable',detail:p.reason});return;}
        setChargeDraft({...chargeDraft,second:{x,y}});
      }
      return;
    }
    if(moveMode==='running_reload_stride'||moveMode==='running_reload_step'){
      if(!reloadMoveChoice||reloadMoveChoice.actorId!==activeCombatant.id){setMoveMode('none');return;}
      const mode=moveMode==='running_reload_stride'?'stride':'step';
      const geometry=boardStrikeGeometry();
      const p=planRunningReload(storedCombatants,{...reloadMoveChoice,mode,x,y},geometry);
      if(!p.ok){pushLog({actorName:activeCombatant.name,side:'pc',action:'Running Reload unavailable',detail:p.reason});return;}
      if(dispatchBoardTransaction(runningReloadRequest('board:running-reload:'+(++pilotSequence.current),activeCombatant.id,reloadMoveChoice.weaponId,mode,x,y),geometry))setMoveMode('none');
      return;
    }
    const nextZ = moveMode === 'fly' ? Math.max(getTileElevationFt(x, y, tileMap), activeCombatant.zFt) : getTileElevationFt(x, y, tileMap);

    if((moveMode==='step'||moveMode==='stride'||moveMode==='crawl')&&dispatchGroundMove(activeCombatant,moveMode,x,y)){
      setMoveMode('none');
      return;
    }

    // Tumble Through Acrobatics check
    if (moveMode === 'tumble' && cellInfo.passedEnemyId) {
      const foe = combatants.find((c) => c.id === cellInfo.passedEnemyId);
      if (foe) {
        const swash=activeCombatant.side==='pc'&&hasPanache(activeCombatant);
        const acro = resolveCombatSkillCheck(activeCombatant,'acrobatics',[{source:'guidance',type:'status',value:guidanceBonus(activeCombatant.conditions)},{source:'stylish',type:'circumstance',value:swash?stylishCombatantBonus(activeCombatant,stylishBonus):0}],'tumble-through').total;
        setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:consumeGuidance(c.conditions)}:c));
        const nat = rollD20();
        const refDC = 10 + getEffectiveSave(foe, 'reflex');
        const deg = evaluateDegreeOfSuccess(nat, nat + acro, refDC);
        spendActions(activeCombatant.id, 1);
        if(swash)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:panacheAfterBravado(c.conditions,deg,c.id)}:c));
        if (deg === 'failure' || deg === 'criticalFailure') {
          playSfx('miss');
          pushLog({
            actorName: activeCombatant.name,
            side: 'pc',
            action: 'Tumble Through',
            detail: `Acrobatics ${nat + acro} vs ${foe.name}’s Reflex DC ${refDC} failed — movement halted.`,
            degree: deg,
          });
          setMoveMode('none');
          return;
        }

        // Tumble Behind feat makes foe Off-Guard!
        const hasTumbleBehind = ownsTumbleBehind(activeCombatant);
        if (hasTumbleBehind) {
          setCombatants((prev) =>
            prev.map((c) =>
              c.id === activeCombatant.id ? recordTumbleBehind(c,foe.id,deg) : c
            )
          );
        }
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Tumble Through',
          detail: `Acrobatics ${nat + acro} vs DC ${refDC} succeeded past ${foe.name}${hasTumbleBehind ? ' (Tumble Behind → Off-Guard!)' : ''}!`,
          degree: deg,
        });
      }
    } else if (moveMode === 'climb') {
      const ath = resolveCombatSkillCheck(activeCombatant,'athletics',[{source:'guidance',type:'status',value:guidanceBonus(activeCombatant.conditions)}],'climb').total;
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:consumeGuidance(c.conditions)}:c));
      const nat = rollD20();
      const deg = heritageAthleticsDegree(activeCombatant,'climb',evaluateDegreeOfSuccess(nat, nat + ath, 15));
      spendActions(activeCombatant.id, 1);
      if (deg === 'failure' || deg === 'criticalFailure') {
        playSfx('miss');
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Climb',
          detail: `Athletics ${nat + ath} vs DC 15 failed to scale the ledge.`,
          degree: deg,
        });
        setMoveMode('none');
        return;
      }
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Climb',
        detail: `Scaled elevation to ${nextZ > 0 ? `+${nextZ}` : nextZ} ft (Athletics ${nat + ath} vs DC 15).`,
        degree: deg,
      });
    } else {
      const cost = 1;
      spendActions(activeCombatant.id, cost,0,moveMode==='stride'?'stride':'ordinary');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action:
          moveMode === 'step'
            ? 'Step'
            : moveMode === 'fly'
            ? 'Fly'
            : moveMode === 'crawl' ? 'Crawl' : 'Stride',
        detail: `Moved to (${x}, ${y}) at ${nextZ >= 0 ? `+${nextZ}` : nextZ} ft elevation (${cellInfo.cost} ft).`,
      });
    }

    // Apply Falling Damage if dropping >= 5 ft voluntarily without Flying
    if (cellInfo.dropFt && cellInfo.dropFt >= 5 && moveMode !== 'fly') {
      const fallDmg = ancestryFallingDamage(activeCombatant,cellInfo.dropFt);
      if (fallDmg > 0) {
        applyDamageToCombatant(activeCombatant.id, fallDmg, 'bludgeoning', false, 'Falling');
        setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Prone'})}:c));
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Drop',
          detail: `Dropped ${cellInfo.dropFt} ft and took ${fallDmg} falling damage.`,
        });
      }
    }

    // Move token smoothly (and carry mounted rider simultaneously if moving a Mount!)
    const movedActor: Combatant = { ...activeCombatant, x, y, zFt: nextZ };
    const riderId = activeCombatant.mountedRiderId;
    const movingIds = riderId ? [activeCombatant.id, riderId] : [activeCombatant.id];
    triggerUnitSlide(movingIds, activeCombatant.x, activeCombatant.y, x, y, activeCombatant.side);
    setCombatants(prev => applyLegacyMovementPlacement(prev, activeCombatant, x, y, nextZ,cellInfo.path));
    playSfx('move');

    // Check Arcane Sigil Hazard
    const destTile = occupiedSquareKeys({...activeCombatant,x,y}).map(k=>tileMap.get(k)).find(t=>t?.terrain==='hazard');
    if (destTile?.terrain === 'hazard') {
      const saveMod = getEffectiveSave(movedActor, 'reflex',{trap:destTile.hazardKind==='trap'});
      const nat = rollD20();
      const hazDc = destTile.hazardDC ?? getLevelDC(encounterLevel);
      const deg = evaluateDegreeOfSuccess(nat, nat + saveMod, hazDc);
      const dmg = rollFormula(destTile.hazardDamage ?? '1d8').total;
      const final = deg === 'criticalSuccess' ? 0 : deg === 'success' ? Math.floor(dmg / 2) : deg === 'criticalFailure' ? dmg * 2 : dmg;
      if (final > 0) applyDamageToCombatant(movedActor.id, final, 'force', deg === 'criticalFailure', destTile.label ?? 'Hazard');
      pushLog({
        actorName: movedActor.name,
        side: 'pc',
        action: destTile.label ?? 'Hazard Triggered',
        detail: `Reflex ${nat + saveMod} vs DC ${hazDc} → ${degreeLabel(deg)} (${final} damage).`,
        degree: deg,
      });
    }

    // Reactive Strike: leaving a square within reach during a move action (Step doesn't trigger).
    const mobility=moveMode==='stride'&&cellInfo.cost<=activeCombatant.speedFt/2&&activeCombatant.feats?.some(f=>f.name.toLowerCase()==='mobility');
    if (moveMode !== 'step'&&!mobility) {
      // Resolved as the creature leaves its square, so the Strike uses its starting position.
      triggerReactiveStrikes(activeCombatant, activeCombatant, 'movement','departure');
    }

    setMoveMode('none');
}
