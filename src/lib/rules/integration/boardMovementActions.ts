import {contactsGroundDuringMove} from '../combat/groundContact';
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
import { planGroundMovement, type GroundGeometry, type BoardMoveMode as ResolverMoveMode } from './groundMovement';
import { planSuddenCharge } from './suddenCharge';
import { planRunningReload } from './runningReload';
import { runningReloadRequest } from './basicCombatActions';
import { movementSuppressesReactions, type LegacyTriggerPhase } from './legacyReactiveStrike';
import type { BoardMoveMode, ChargePreviewDraft } from './combatTargetingPreview';
import { applyLegacyMovementPlacement } from '../combat/legacyBoardMovement';
import {jumpCells,chooseJumpLanding,longJumpDistance,quickJumpAssurance} from '../combat/jumping';
import {coverStealthBonus,detectionFor,setDetectionFor,sheltered,sneakOutcome,type StealthShelter} from '../combat/stealthDetection';
import {assuranceResult,resolveSkillAssurance} from '../exploration/medicineFeats';

type CombatantUpdater = (update: (prev: Combatant[]) => Combatant[]) => void;
type PushLog = (entry: Omit<CombatLogEntry, 'id' | 'round'>) => void;
type SpendActions = (actorId: string, cost: number, addAttacks?: number, kind?: PlayerActionKind, preserveSpellshape?: boolean) => void;

interface BoardMovementContext {
  activeCombatant: Combatant | null | undefined;
  moveMode: BoardMoveMode;
  assuranceChoice?:{actorId:string;mode:'climb'|'tumble'|'quick_jump'}|null;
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
export function executeBoardMovement({ activeCombatant, moveMode, assuranceChoice, canPay, pushLog, setMoveMode, reachableCells, chargeDraft, boardStrikeGeometry, storedCombatants, setChargeDraft, reloadMoveChoice, dispatchBoardTransaction, pilotSequence, tileMap, dispatchGroundMove, combatants, setCombatants, spendActions, applyDamageToCombatant, triggerUnitSlide, encounterLevel, triggerReactiveStrikes , stealthShelterFrom }: BoardMovementContext, x: number, y: number): void {
    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    if(!canPay(activeCombatant,moveMode==='sudden_charge'?2:1,moveMode))return;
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
      const skill=moveMode==='tumble'?'acrobatics':'athletics';
      if(assuranceChoice.actorId!==activeCombatant.id||assuranceChoice.mode!==moveMode||assuranceResult(activeCombatant,skill,activeCombatant.level,activeCombatant.skillRanks?.[skill]??0)===undefined){setMoveMode('none');return;}
      // A Tumble Assurance choice is a check, not an implicit free Stride.
      const passedEnemyId=cellInfo.passedEnemyId;
      if(moveMode==='tumble'&&!combatants.some(c=>c.id===passedEnemyId&&!c.defeated))return;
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
      const p=planRunningReload(storedCombatants,{...reloadMoveChoice,mode,x,y},geometry);
      if(!p.ok){pushLog({actorName:activeCombatant.name,side:'pc',action:'Running Reload unavailable',detail:p.reason});return;}
      if(dispatchBoardTransaction(runningReloadRequest('board:running-reload:'+(++pilotSequence.current),activeCombatant.id,reloadMoveChoice.weaponId,mode,x,y),geometry))setMoveMode('none');
      return;
    }
    if(moveMode==='leap'||moveMode==='quick_jump'){
      // Revalidate geometry against live actors, not the highlighted preview.
      const cells=jumpCells(activeCombatant,moveMode,boardStrikeGeometry().encounter,tileMap,combatants,!!assuranceChoice);
      const requested=cells.get(tileKey(x,y));
      if(!requested){setMoveMode('none');return;}
      if(moveMode==='quick_jump'){
        const fixed=assuranceChoice?quickJumpAssurance(activeCombatant):undefined;
        if(assuranceChoice&&!fixed){setMoveMode('none');return;}
        const mod=fixed?0:resolveCombatSkillCheck(activeCombatant,'athletics',[{source:'guidance',type:'status',value:guidanceBonus(activeCombatant.conditions)}],'rolled-skill').total;
        const nat=fixed?undefined:rollD20();
        const total=fixed?fixed.total:(nat??0)+mod;
        const degree=fixed?fixed.degree:evaluateDegreeOfSuccess(nat!,total,15);
        if(!fixed)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:consumeGuidance(c.conditions)}:c));
        spendActions(activeCombatant.id,1);
        const landing=chooseJumpLanding(cells,requested,longJumpDistance(activeCombatant,total,degree));
        if(degree==='criticalFailure')setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Prone'})}:c));
        pushLog({actorName:activeCombatant.name,side:'pc',action:'Quick Jump · Long Jump',detail:`Athletics ${fixed?'Assurance ':''}${total} vs DC 15 → ${degreeLabel(degree)}; ${landing?landing.cell.cost:0} ft.`,degree});
        if(!landing){triggerReactiveStrikes(activeCombatant,activeCombatant,'jump','departure');setMoveMode('none');return;}
        [x,y]=landing.key.split(',').map(Number);cellInfo=landing.cell;
      }else cellInfo=requested;
    }
    const nextZ = getTileElevationFt(x,y,tileMap);
    const groundContact=contactsGroundDuringMove(activeCombatant,moveMode);

    if((moveMode==='step'||moveMode==='stride'||moveMode==='crawl'||moveMode==='tumble'||moveMode==='climb'||moveMode==='sneak')&&dispatchGroundMove(activeCombatant,moveMode,x,y,cellInfo.path,!!assuranceChoice)){
      setMoveMode('none');
      return;
    }

    // Tumble Through Acrobatics check
    if (moveMode === 'tumble' && cellInfo.passedEnemyId) {
      const foe = combatants.find((c) => c.id === cellInfo.passedEnemyId);
      if (foe) {
        const swash=activeCombatant.side==='pc'&&hasPanache(activeCombatant);
        const refDC = 10 + getEffectiveSave(foe, 'reflex');
        const fixed=assuranceChoice?resolveSkillAssurance(activeCombatant,'acrobatics',refDC):undefined;
        if(assuranceChoice&&!fixed)return;
        const acro = fixed?0:resolveCombatSkillCheck(activeCombatant,'acrobatics',[{source:'guidance',type:'status',value:guidanceBonus(activeCombatant.conditions)},{source:'stylish',type:'circumstance',value:swash?stylishCombatantBonus(activeCombatant,stylishBonus):0}],'tumble-through').total;
        if(!fixed)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:consumeGuidance(c.conditions)}:c));
        const nat = fixed?10:rollD20();
        const total=fixed?.total??nat+acro;
        const deg = fixed?.degree??evaluateDegreeOfSuccess(nat,total,refDC);
        const rollDetail=fixed?'Assurance '+total:String(total);
        spendActions(activeCombatant.id, 1);
        if(swash)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:panacheAfterBravado(c.conditions,deg,c.id)}:c));
        if (deg === 'failure' || deg === 'criticalFailure') {
          playSfx('miss');
          pushLog({
            actorName: activeCombatant.name,
            side: 'pc',
            action: 'Tumble Through',
            detail: `Acrobatics ${rollDetail} vs ${foe.name}’s Reflex DC ${refDC} failed — movement halted.`,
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
          detail: `Acrobatics ${rollDetail} vs DC ${refDC} succeeded past ${foe.name}${hasTumbleBehind ? ' (Tumble Behind → Off-Guard!)' : ''}!`,
          degree: deg,
        });
      }
    } else if (moveMode === 'climb') {
      const fixed=assuranceChoice?resolveSkillAssurance(activeCombatant,'athletics',15):undefined;
      if(assuranceChoice&&!fixed)return;
      const ath = fixed?0:resolveCombatSkillCheck(activeCombatant,'athletics',[{source:'guidance',type:'status',value:guidanceBonus(activeCombatant.conditions)}],'climb').total;
      if(!fixed)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:consumeGuidance(c.conditions)}:c));
      const nat = fixed?10:rollD20();
      const total=fixed?.total??nat+ath;
      const deg = heritageAthleticsDegree(activeCombatant,'climb',fixed?.degree??evaluateDegreeOfSuccess(nat,total,15));
      const rollDetail=fixed?'Assurance '+total:String(total);
      spendActions(activeCombatant.id, 1);
      if (deg === 'failure' || deg === 'criticalFailure') {
        playSfx('miss');
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Climb',
          detail: `Athletics ${rollDetail} vs DC 15 failed to scale the ledge.`,
          degree: deg,
        });
        setMoveMode('none');
        return;
      }
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Climb',
        detail: `Scaled elevation to ${nextZ > 0 ? `+${nextZ}` : nextZ} ft (Athletics ${rollDetail} vs DC 15).`,
        degree: deg,
      });
    } else if(moveMode!=='quick_jump') {
      const cost = 1;
      spendActions(activeCombatant.id, cost,0,moveMode);
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action:
          moveMode === 'leap'?'Leap':moveMode === 'step'
            ? 'Step'
            : moveMode === 'fly'
            ? 'Fly'
            : moveMode === 'crawl' ? 'Crawl' : moveMode === 'sneak' ? 'Sneak' : 'Stride',
        detail: `Moved to (${x}, ${y}) at ${nextZ >= 0 ? `+${nextZ}` : nextZ} ft elevation (${cellInfo.cost} ft).`,
      });
    }

    // Apply Falling Damage if dropping >= 5 ft voluntarily without Flying
    if (cellInfo.dropFt && cellInfo.dropFt >= 5 && groundContact) {
      const fallDmg = ancestryFallingDamage(activeCombatant,cellInfo.dropFt);
      if (fallDmg > 0) {
        applyDamageToCombatant(activeCombatant.id,fallDmg,'bludgeoning',false,'Falling',{falling:true});
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Drop',
          detail: `Dropped ${cellInfo.dropFt} ft with ${fallDmg} raw falling damage.`,
        });
      }
    }

    // Move token smoothly (and carry mounted rider simultaneously if moving a Mount!)
    const movedActor: Combatant = { ...activeCombatant, x, y, zFt: nextZ };
    const riderId = activeCombatant.mountedRiderId;
    const movingIds = riderId ? [activeCombatant.id, riderId] : [activeCombatant.id];
    triggerUnitSlide(movingIds, activeCombatant.x, activeCombatant.y, x, y, activeCombatant.side);
    setCombatants(prev => applyLegacyMovementPlacement(prev, activeCombatant, x, y, nextZ,cellInfo.path));

    // Stealth (Player Core): Sneak rolls Stealth against each creature you were
    // hidden from or undetected by; any other move except Step makes you observed.
    const foes=combatants.filter(c=>c.side!==activeCombatant.side&&!c.defeated);
    const unseenBy=foes.filter(f=>detectionFor(activeCombatant.conditions,f.id)!=='observed');
    if(moveMode==='sneak'&&unseenBy.length){
      const natural=rollD20(),stealth=activeCombatant.skills.stealth??0,rolls:string[]=[];
      let conditions=activeCombatant.conditions;
      for(const foe of unseenBy){
        const shelter=stealthShelterFrom?.(movedActor,foe)??{cover:0,concealed:false};
        const previous=detectionFor(conditions,foe.id);
        if(!sheltered(shelter)){conditions=setDetectionFor(conditions,foe.id,'observed',foes.map(f=>f.id));rolls.push(foe.name+': no cover or concealment (observed)');continue;}
        const modifier=stealth+coverStealthBonus(shelter),total=natural+modifier,dc=10+foe.perception;
        const degree=evaluateDegreeOfSuccess(natural,total,dc),next=sneakOutcome(previous,degree,true);
        conditions=setDetectionFor(conditions,foe.id,next,foes.map(f=>f.id));
        rolls.push(`${foe.name}: ${total} vs DC ${dc} → ${degreeLabel(degree)} (${next})`);
      }
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:'Sneak (Secret)',detail:'You move carefully, hoping to stay out of sight.',isSecret:true,gmDetail:rolls.join(' · ')});
    }else if(moveMode!=='step'&&moveMode!=='sneak'&&unseenBy.length){
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:c.conditions.filter(k=>k.name!=='Hidden'&&k.name!=='Undetected')}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:'Revealed',detail:'Moving openly gives away your position; you are observed.'});
    }
    playSfx('move');

    // Check Arcane Sigil Hazard
    const destTile = occupiedSquareKeys({...activeCombatant,x,y}).map(k=>tileMap.get(k)).find(t=>t?.terrain==='hazard');
    if (groundContact&&!boardStrikeGeometry().movementConsequences?.hazardsDisabled&&destTile?.terrain === 'hazard') {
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
    if (!movementSuppressesReactions(activeCombatant,moveMode,cellInfo.cost)) {
      // Resolved as the creature leaves its square, so the Strike uses its starting position.
      triggerReactiveStrikes(activeCombatant, activeCombatant, 'movement','departure');
    }

    setMoveMode('none');
}
