import {satisfyActionObligations} from './nativePrimitiveActionObligation';
import type { Combatant, CombatLogEntry, GridTile } from '../../../types/pf2e';
import type { PlayerActionKind } from '../../playerRules';
import { getTileElevationFt, tileKey } from '../../combatEngine';
import { playSfx } from '../../sfx';
import type { ActionRequest } from '../core/contracts';
import { allowsLegacyGroundMovement, planGroundMovement, type GroundGeometry, type BoardMoveMode as ResolverMoveMode } from './groundMovement';
import { planSuddenCharge } from './suddenCharge';
import { planRunningReload,TOUCH_AND_GO } from './runningReload';
import {longJumpRequest} from './runUpJump';
import { runningReloadRequest,touchAndGoRequest } from './basicCombatActions';
import { movementSuppressesReactions, type LegacyTriggerPhase } from './legacyReactiveStrike';
import type { BoardMoveMode, ChargePreviewDraft } from './combatTargetingPreview';
import { applyLegacyMovementPlacement } from '../combat/legacyBoardMovement';
import {detectionFor,type StealthShelter} from '../combat/stealthDetection';
import {assuranceResult} from '../exploration/medicineFeats';

type CombatantUpdater = (update: (prev: Combatant[]) => Combatant[]) => void;
type PushLog = (entry: Omit<CombatLogEntry, 'id' | 'round'>) => void;
type SpendActions = (actorId: string, cost: number, addAttacks?: number, kind?: PlayerActionKind, preserveSpellshape?: boolean) => void;

interface BoardMovementContext {
  activeCombatant: Combatant | null | undefined;
  moveMode: BoardMoveMode;
  assuranceChoice?:{actorId:string;mode:'climb'|'tumble'|'quick_jump'|'sneak'}|null;
  canPay: (actor: Combatant, cost: number, kind?: PlayerActionKind) => boolean;
  pushLog: PushLog;
  setMoveMode: (mode: BoardMoveMode) => void;
  reachableCells: ReadonlyMap<string, { cost: number; passedEnemyId?: string; dropFt?: number; path?:readonly string[] }>;
  chargeDraft: ChargePreviewDraft | null;
  boardStrikeGeometry: () => GroundGeometry;
  storedCombatants: Combatant[];
  setChargeDraft: (draft: ChargePreviewDraft | null) => void;
  reloadMoveChoice: { actorId: string; weaponId: string; /** Set for Touch and Go. */ switchForm?: boolean } | null;
  dispatchBoardTransaction: (request: ActionRequest, geometry: GroundGeometry) => boolean;
  pilotSequence: { current: number };
  tileMap: Map<string, GridTile>;
  dispatchGroundMove: (actor: Combatant, mode: ResolverMoveMode, x: number, y: number, path?:readonly string[],assured?:boolean) => boolean;
  combatants: Combatant[];
  setCombatants: CombatantUpdater;
  spendActions: SpendActions;
  applyDamageToCombatant: (targetId: string, damage: number, damageType: string, isCrit?: boolean, sourceName?: string, extra?:{falling?:boolean}) => number;
  triggerUnitSlide: (ids: string[], fromX: number, fromY: number, toX: number, toY: number, side: Combatant['side']) => number;
  encounterLevel: number;
  triggerReactiveStrikes: (actor: Combatant, from: { x: number; y: number; zFt: number }, reason: string, phase: LegacyTriggerPhase) => void;
  /** Cover and concealment at a position against one observer (Sneak). */
  stealthShelterFrom?: (actor: Combatant, observer: Combatant) => StealthShelter;
}

/** Execute a selected movement destination, preserving resolver-first routing and legacy fallback. */
export function executeBoardMovement({ activeCombatant, moveMode, assuranceChoice, canPay, pushLog, setMoveMode, reachableCells, chargeDraft, boardStrikeGeometry, storedCombatants, setChargeDraft, reloadMoveChoice, dispatchBoardTransaction, pilotSequence, tileMap, dispatchGroundMove, combatants, setCombatants, spendActions, triggerUnitSlide, triggerReactiveStrikes }: BoardMovementContext, x: number, y: number): void {
    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    if(!canPay(activeCombatant,moveMode==='sudden_charge'||moveMode==='long_jump'?2:1,moveMode))return;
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
    let cellInfo = reachableCells.get(tileKey(x, y));
    if (!cellInfo) return;
    if(assuranceChoice){
      const skill=moveMode==='tumble'?'acrobatics':moveMode==='sneak'?'stealth':'athletics';
      if(assuranceChoice.actorId!==activeCombatant.id||assuranceChoice.mode!==moveMode||assuranceResult(activeCombatant,skill,activeCombatant.level,activeCombatant.skillRanks?.[skill]??0)===undefined){setMoveMode('none');return;}
      // A Tumble Assurance choice is a check, not an implicit free Stride.
      const passedEnemyId=cellInfo.passedEnemyId;
      if(moveMode==='tumble'&&!combatants.some(c=>c.id===passedEnemyId&&!c.defeated))return;
    }

    if(moveMode==='long_jump'){
      if(dispatchBoardTransaction(longJumpRequest('board:long-jump:'+(++pilotSequence.current),activeCombatant.id,x,y),boardStrikeGeometry()))setMoveMode('none');
      return;
    }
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
      const touch=reloadMoveChoice.switchForm!==undefined,name=touch?'Touch and Go':'Running Reload';
      const p=planRunningReload(storedCombatants,{...reloadMoveChoice,...(touch?{actionId:TOUCH_AND_GO}:{}),mode,x,y},geometry);
      if(!p.ok){pushLog({actorName:activeCombatant.name,side:'pc',action:name+' unavailable',detail:p.reason});return;}
      const request='board:running-reload:'+(++pilotSequence.current);
      if(dispatchBoardTransaction(touch?touchAndGoRequest(request,activeCombatant.id,reloadMoveChoice.weaponId,reloadMoveChoice.switchForm!,{x,y}):runningReloadRequest(request,activeCombatant.id,reloadMoveChoice.weaponId,mode,x,y),geometry))setMoveMode('none');
      return;
    }
    if(moveMode==='step'||moveMode==='stride'||moveMode==='crawl'||moveMode==='tumble'||moveMode==='climb'||moveMode==='sneak'||moveMode==='leap'||moveMode==='quick_jump'||moveMode==='fly'||moveMode==='swim'){
      if(dispatchGroundMove(activeCombatant,moveMode,x,y,cellInfo.path,!!assuranceChoice)){
        setMoveMode('none');return;
      }
    }
    // Native-only movement must never be re-executed as an ordinary move.
    if(!allowsLegacyGroundMovement(moveMode as ResolverMoveMode)){
      pushLog({actorName:activeCombatant.name,side:'pc',action:'Movement unavailable',detail:'This movement requires the native resolver.'});
      setMoveMode('none');return;
    }
    const legacyMode=moveMode as 'step'|'stride'|'crawl';
    // Only unsupported ordinary ground movement retains the transitional fallback.
    // Independently refuse a stale or incorrectly routed consequence-bearing path.
    const fallbackPlan=planGroundMovement(storedCombatants,activeCombatant.id,legacyMode,x,y,boardStrikeGeometry(),cellInfo.path,!!assuranceChoice);
    if(fallbackPlan.route!=='legacy'){
      pushLog({actorName:activeCombatant.name,side:'pc',action:'Movement unavailable',detail:'Native movement or adjudication required.'});
      setMoveMode('none');return;
    }
    const nextZ=getTileElevationFt(x,y,tileMap);

    spendActions(activeCombatant.id, 1,0,legacyMode);
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: legacyMode === 'step' ? 'Step' : legacyMode === 'crawl' ? 'Crawl' : 'Stride',
      detail: `Moved to (${x}, ${y}) at ${nextZ >= 0 ? `+${nextZ}` : nextZ} ft elevation (${cellInfo.cost} ft).`,
    });

    // Move token smoothly (and carry mounted rider simultaneously if moving a Mount!)
    const riderId = activeCombatant.mountedRiderId;
    const movingIds = riderId ? [activeCombatant.id, riderId] : [activeCombatant.id];
    triggerUnitSlide(movingIds, activeCombatant.x, activeCombatant.y, x, y, activeCombatant.side);
    setCombatants(prev => applyLegacyMovementPlacement(prev, activeCombatant, x, y, nextZ,cellInfo.path).map(c=>c.id===activeCombatant.id?satisfyActionObligations(c,legacyMode):c));

    // Ordinary non-Step movement reveals the actor. Sneak is resolver-owned.
    const foes=combatants.filter(c=>c.side!==activeCombatant.side&&!c.defeated);
    if(legacyMode!=='step'&&foes.some(f=>detectionFor(activeCombatant.conditions,f.id)!=='observed')){
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:c.conditions.filter(k=>k.name!=='Hidden'&&k.name!=='Undetected')}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:'Revealed',detail:'Moving openly gives away your position; you are observed.'});
    }
    playSfx('move');

    // Reactive Strike: leaving a square within reach during a move action (Step doesn't trigger).
    if (!movementSuppressesReactions(activeCombatant,legacyMode,cellInfo.cost)) {
      // Resolved as the creature leaves its square, so the Strike uses its starting position.
      triggerReactiveStrikes(activeCombatant, activeCombatant, 'movement','departure');
    }

    setMoveMode('none');
}
