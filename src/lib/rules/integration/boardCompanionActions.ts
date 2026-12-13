import {minionCommandRequest} from './minionCommand';
import type {ActionRequest} from '../core/contracts';
import type {GroundGeometry} from './groundMovement';
import { creatureDistanceFt, nearestLegalAnchor, footprintWidth, creatureSizeRank } from '../combat/gridGeometry';
import type { Combatant, CombatEncounterData, CombatLogEntry, GridTile } from '../../../types/pf2e';
import type { PlayerActionKind } from '../../playerRules';
import { getTileElevationFt } from '../../combatEngine';
import { playSfx } from '../../sfx';
import {planSustainSummon} from './combatSustain';
import type { BoardMoveMode } from './combatTargetingPreview';

type CombatantUpdater = (update: (prev: Combatant[]) => Combatant[]) => void;
type PushLog = (entry: Omit<CombatLogEntry, 'id' | 'round'>) => void;
type SpendActions = (actorId: string, cost: number, addAttacks?: number, kind?: PlayerActionKind, preserveSpellshape?: boolean) => void;

interface BoardCompanionContext {
  turnOwner: Combatant | undefined;
  ownerActionsRemaining: number;
  linkedCompanions: Combatant[];
  activeCombatant: Combatant | null | undefined;
  encounter: CombatEncounterData;
  tileMap: Map<string, GridTile>;
  combatants: Combatant[];
  spendActions: SpendActions;
  setCombatants: CombatantUpdater;
  setControlledUnitId: (id: string | null) => void;
  setMoveMode: (mode: BoardMoveMode) => void;
  centerCameraOn: (x: number, y: number) => void;
  pushLog: PushLog;
  boardStrikeGeometry:()=>GroundGeometry;
  dispatchBoardTransaction:(request:ActionRequest,geometry:GroundGeometry)=>boolean;
  nextCommandId:()=>string;
}

/** Legacy companion control, tandem actions, support and mounting. */
export function createBoardCompanionActions({ turnOwner, ownerActionsRemaining, linkedCompanions, activeCombatant, encounter, tileMap, combatants, spendActions, setCombatants, setControlledUnitId, setMoveMode, centerCameraOn, pushLog, boardStrikeGeometry, dispatchBoardTransaction, nextCommandId }: BoardCompanionContext) {
  const handleCommandOrSustainMinion = (comp: Combatant,extended=false) => {
    if (!turnOwner || comp.commandedThisTurn||comp.matureFreeActionUsed||comp.defeated||comp.masterCombatantId!==turnOwner.id) return;
    const geometry=boardStrikeGeometry();
    if(extended&&(comp.isSummoned||!geometry.strike))return;
    if(!comp.isSummoned&&geometry.strike){
      if(!dispatchBoardTransaction(minionCommandRequest(nextCommandId(),turnOwner.id,comp.id,extended),geometry))return;
    }else if(comp.isSummoned){
      if(!planSustainSummon(combatants,turnOwner.id,turnOwner.id,comp.id))return;
      setCombatants(prev=>planSustainSummon(prev,turnOwner.id,turnOwner.id,comp.id)??prev);
    }else{
      if(ownerActionsRemaining<1)return;
      spendActions(turnOwner.id,1);
      setCombatants(prev=>prev.map(c=>c.id===comp.id?{...c,actionsRemaining:2,commandedThisTurn:true}:c));
    }
    setControlledUnitId(comp.id);
    setMoveMode('none');
    centerCameraOn(comp.x, comp.y);
    playSfx('click');
    pushLog({
      actorName: turnOwner.name,
      side: 'pc',
      action: comp.isSummoned ? `Sustain ${comp.name} (1◆)` : `Command ${comp.name} (${extended?2:1}◆)`,
      detail: `${comp.name} gained ${extended?3:2} Minion actions for this turn!`,
    });
  };

  const handleMatureFreeAction = (comp: Combatant) => {
    if (!turnOwner || !comp.isMature || comp.commandedThisTurn || comp.matureFreeActionUsed) return;
    setCombatants((prev) =>
      prev.map((c) =>
        c.id === comp.id
          ? { ...c, actionsRemaining: 1, matureFreeActionUsed: true }
          : c
      )
    );
    setControlledUnitId(comp.id);
    setMoveMode('none');
    centerCameraOn(comp.x, comp.y);
    playSfx('click');
    pushLog({
      actorName: turnOwner.name,
      side: 'pc',
      action: `Mature Companion (0◆)`,
      detail: `${comp.name} was not Commanded and takes 1 free action to Stride or Strike!`,
    });
  };

  const handleActTogether = () => {
    if (!turnOwner || turnOwner.actTogetherUsedThisTurn) return;
    const eidolon = linkedCompanions.find((c) => c.companionKind === 'eidolon');
    if (!eidolon) return;
    // Grant the +1 Tandem Bonus Action to whichever partner you are NOT currently focused on (default: Eidolon)
    const recipient = activeCombatant?.id === eidolon.id ? turnOwner : eidolon;
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id === turnOwner.id) {
          return {
            ...c,
            actTogetherUsedThisTurn: true,
            tandemBonusAction: recipient.id === turnOwner.id ? true : c.tandemBonusAction,
          };
        }
        if (c.id === eidolon.id) {
          return {
            ...c,
            tandemBonusAction: recipient.id === eidolon.id ? true : c.tandemBonusAction,
          };
        }
        return c;
      })
    );
    playSfx('heal');
    pushLog({
      actorName: turnOwner.name,
      side: 'pc',
      action: 'Act Together (1/rd)',
      detail: `Tandem bond activated! ${recipient.name} gains +1 bonus Tandem action (1◆) this turn.`,
    });
  };

  const handleCompanionSupport = (comp: Combatant) => {
    if (comp.companionKind !== 'animal_companion' || comp.actionsRemaining < 1 || comp.supportBenefitActive) return;
    spendActions(comp.id, 1);
    setCombatants((prev) =>
      prev.map((c) => (c.id === comp.id ? { ...c, supportBenefitActive: true } : c))
    );
    playSfx('heal');
    pushLog({
      actorName: comp.name,
      side: 'pc',
      action: 'Support Benefit (1◆)',
      detail: comp.supportBenefitText || 'Supporting master’s Strikes until start of next turn!',
    });
  };

  const handleToggleMount = (comp: Combatant) => {
    if (!turnOwner || !comp.isMount || ownerActionsRemaining < 1) return;
    if (turnOwner.mountedOnId === comp.id) {
      const dismountPos = nearestLegalAnchor({...turnOwner,x:comp.x,y:comp.y},encounter,tileMap,combatants,footprintWidth(comp)+footprintWidth(turnOwner),false);
      if(!dismountPos||creatureDistanceFt({...turnOwner,...dismountPos},comp)>5)return;
      const dz = getTileElevationFt(dismountPos.x, dismountPos.y, tileMap);
      spendActions(turnOwner.id, 1);
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === turnOwner.id
            ? { ...c, x: dismountPos.x, y: dismountPos.y, zFt: dz, mountedOnId: undefined }
            : c.id === comp.id
            ? { ...c, mountedRiderId: undefined }
            : c
        )
      );
      playSfx('move');
      pushLog({
        actorName: turnOwner.name,
        side: 'pc',
        action: 'Dismount (1◆)',
        detail: `Dismounted ${comp.name} into adjacent square (${dismountPos.x}, ${dismountPos.y}).`,
      });
      return;
    }

    if(creatureSizeRank(comp.size)<=creatureSizeRank(turnOwner.size))return;
    const dist = creatureDistanceFt(turnOwner,comp);
    if (dist > 5) {
      pushLog({
        actorName: turnOwner.name,
        side: 'pc',
        action: 'Mount',
        detail: `Must be adjacent (within 5 ft) to mount ${comp.name} (currently ${dist} ft away).`,
      });
      return;
    }
    spendActions(turnOwner.id, 1);
    setCombatants((prev) =>
      prev.map((c) =>
        c.id === turnOwner.id
          ? { ...c, x: comp.x, y: comp.y, zFt: comp.zFt, mountedOnId: comp.id }
          : c.id === comp.id
          ? { ...c, mountedRiderId: turnOwner.id }
          : c
      )
    );
    playSfx('move');
    pushLog({
      actorName: turnOwner.name,
      side: 'pc',
      action: 'Mount (1◆)',
      detail: `Mounted ${comp.name}! Rider and Mount now move together and share MAP per PF2e RAW.`,
    });
  };
  return { handleCommandOrSustainMinion, handleMatureFreeAction, handleActTogether, handleCompanionSupport, handleToggleMount };
}
