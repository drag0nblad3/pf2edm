import {touchSpellReachBonus} from '../../ancestryCombatPassives';
import {expandedEmanation} from './spellshapes';
import {spellReachFt} from '../combat/distortionLens';
import {deliveryFamiliar,deliveryRoute} from './spellDelivery';
import {primitiveSpellRow} from './primitiveSpellProfile';
import {movementAllowanceFt} from '../combat/reachability';
import {visiblePlanningTarget} from './boardActionPlanning';
import { applyWidenSpell,spellshapeRange } from '../spellcasting/wizardSpellshape';
import type { Combatant, CombatEncounterData, GridTile, SpellEntry, MapLightSource, DarknessZone } from '../../../types/pf2e';
import { hasCondition } from '../combat/conditionState';
import { tileKey, getTileElevationFt, diagonalSteps, countPathDiagonals } from '../combat/gridGeometry';
import { getBurstCells } from '../combat/areaGeometry';
import { computeReachableCells, reviewedHorizontalFlightCells, type ReachableCell } from '../combat/reachability';
import {jumpCells} from '../combat/jumping';
import {runUpJumpCells} from './runUpJump';
import { computeSquareLightLevel } from '../combat/visibility';
import { vitalSpellMode } from '../../spellEffects';
import { picksRecipientWeapon } from '../../compendium/primitiveSpellDisplay';
import { runicWeaponEligible } from '../../playerRules';
import { validateSpellPoint, spellAreaShape, resolveSpellArea, spellAreaTargets } from './spellTargeting';

type Point = { x: number; y: number };
export type BoardMoveMode = 'none' | 'stride' | 'step' | 'crawl' | 'tumble' | 'climb' | 'fly' | 'sudden_charge' | 'running_reload_stride' | 'running_reload_step' | 'leap' | 'quick_jump' | 'long_jump' | 'swim' | 'sneak';
export interface ChargePreviewDraft { actorId: string; first?: Point; second?: Point }

interface MapContext {
  encounter: CombatEncounterData;
  tileMap: Map<string, GridTile>;
}
interface SpellPreviewContext extends MapContext {
  programChoice?:string;
  pendingSpellCast: { deliveryId?:string; spell: SpellEntry; actionCost: 1 | 2 | 3 } | null;
  activeCombatant: Combatant | null | undefined;
  combatants: Combatant[];
  reachSpellActive: boolean;
  widenSpellActive?:boolean;
  spellHoverTile: Point | null;
}

/** Read-only targeting projections; execution remains in the action resolver. */
export function buildSpellTargetingPreview({ programChoice,pendingSpellCast, activeCombatant, combatants, tileMap, encounter, reachSpellActive, widenSpellActive, spellHoverTile }: SpellPreviewContext) {
    if (!pendingSpellCast || !activeCombatant) {
      return {
        mode: 'none' as 'none' | 'enemy' | 'ally' | 'tile' | 'fixed',
        courier:undefined, effectiveRangeFt: 0,
        validTargets: [] as Combatant[],
        previewCells: new Set<string>(),
        previewTargetIds: [] as string[],
        previewEnemyCount: 0,
        previewAllyCount: 0,
        shapeLabel: '',
      };
    }
    const { actionCost } = pendingSpellCast;
    const spell=widenSpellActive?applyWidenSpell(expandedEmanation(activeCombatant,pendingSpellCast.spell)):pendingSpellCast.spell;
    const lower = spell.name.toLowerCase();
    const courier=!spell.itemActivation&&!reachSpellActive&&!widenSpellActive&&combatants.some(c=>!c.mergedFamiliar&&c.spellDelivery&&c.masterCombatantId===activeCombatant.id)
      ?deliveryFamiliar(combatants,activeCombatant,primitiveSpellRow(spell,activeCombatant,actionCost,programChoice)):undefined;
    const delivering=!!pendingSpellCast.deliveryId;
    const effectiveRangeFt=delivering&&courier?movementAllowanceFt(courier,combatants,'stride'):spellshapeRange(spell,actionCost,reachSpellActive,touchSpellReachBonus(activeCombatant));

    const isTileSpell =
      spell.targetType === 'aoeBurst' ||
      spell.targetType === 'aoeCone' ||
      spell.targetType === 'aoeLine' ||
      spell.lightEffect === 'darkness' ||
      Boolean(spell.summonSubtype);

    const isAllySpell =
      !isTileSpell &&
      (lower === 'heal' || Boolean(spell.healFormula) || spell.targetType === 'singleAlly');

    const fixed=spell.manualOnly||spell.targetType==='self'||spell.targetType==='emanation'||(['heal','harm'].includes(lower)&&actionCost===3)||(Boolean(spell.lightEffect)&&typeof spell.lightEffect==='object')||lower.includes('eidolon');
    const mode: 'enemy' | 'ally' | 'tile' | 'fixed' = fixed ? 'fixed' : isTileSpell ? 'tile' : isAllySpell ? 'ally' : 'enemy';

    const shapeLabel =
      spell.targetType === 'aoeCone'
        ? `${spell.areaRadiusFt ?? effectiveRangeFt}-ft Cone`
        : spell.targetType === 'aoeLine'
        ? `${effectiveRangeFt}-ft Line`
        : spell.targetType === 'aoeBurst'
        ? spell.areaSquare?'One square':`${spell.areaRadiusFt ?? 15}-ft Burst`
        : spell.targetType === 'emanation' && spell.areaRadiusFt
        ? `${spell.areaRadiusFt}-ft Emanation`
        : spell.targetType === 'self'
        ? 'Self'
        : '';

    const validTargets = combatants.filter((c) => {
      if (!visiblePlanningTarget(activeCombatant,c)||mode==='fixed') return false;
      if(lower==='guidance'&&hasCondition(c,'Guidance Immunity'))return false;
      if(lower==='heal animal'&&!(c.companionKind==='animal_companion'||c.traits?.includes('animal')))return false;
      if(picksRecipientWeapon(spell)&&!c.weapons.some(runicWeaponEligible))return false;
      if(['heal','harm','lay on hands'].includes(lower)) {
        if(vitalSpellMode(lower,c,c.side===activeCombatant.side)==='none')return false;
      } else {
        if (mode === 'ally' && !spell.anyCreature && (c.side==='enemy')!==(activeCombatant.side==='enemy')) return false;
        if ((mode === 'enemy' || mode === 'tile') && c.side !== 'enemy') return false;
      }
      if(delivering)return !!courier&&pendingSpellCast.deliveryId===courier.id&&!!deliveryRoute(combatants,activeCombatant,courier,c,encounter,tileMap);
      return validateSpellPoint(activeCombatant,c,spellReachFt(combatants,activeCombatant,c,spell,effectiveRangeFt),encounter,tileMap).ok;
    });

    const fixedArea=mode==='fixed'&&(spell.targetType==='emanation'||(['heal','harm'].includes(lower)&&actionCost===3))?resolveSpellArea({...spell,targetType:'emanation'},activeCombatant,undefined,spell.areaRadiusFt??(actionCost===3&&['heal','harm'].includes(lower)?30:effectiveRangeFt),encounter,tileMap):undefined;
    const previewArea=fixedArea??(mode==='tile'&&spellHoverTile&&spellAreaShape(spell)&&!spell.summonSubtype&&spell.lightEffect!=='darkness'
      ?resolveSpellArea(spell,activeCombatant,spellHoverTile,effectiveRangeFt,encounter,tileMap):undefined);
    const previewCells=previewArea?.cells??new Set<string>();
    if(mode==='fixed'&&!previewArea)previewCells.add(tileKey(activeCombatant.x,activeCombatant.y));
    if(mode==='tile'&&spellHoverTile&&!previewArea&&(spell.summonSubtype||spell.lightEffect==='darkness')&&
      validateSpellPoint(activeCombatant,spellHoverTile,effectiveRangeFt,encounter,tileMap).ok){
      if(spell.summonSubtype)previewCells.add(tileKey(spellHoverTile.x,spellHoverTile.y));
      else getBurstCells(spellHoverTile.x,spellHoverTile.y,spell.areaRadiusFt??15,encounter,tileMap).forEach(k=>previewCells.add(k));
    }
    const previewTargets=previewArea?spellAreaTargets(previewArea,combatants,activeCombatant.id).filter(c=>visiblePlanningTarget(activeCombatant,c)):[];
    const previewEnemyCount=previewTargets.filter(c=>(c.side==='enemy')!==(activeCombatant.side==='enemy')).length;
    const previewAllyCount=previewTargets.length-previewEnemyCount;

    return { courier,mode, effectiveRangeFt, validTargets, previewCells, previewTargetIds:previewTargets.map(c=>c.id), previewEnemyCount, previewAllyCount, shapeLabel };
}

/** First Stride is a projection only; both activity legs retain their own budgets. */
export function projectChargeFirstStride(actor:Combatant,first:Point,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,combatants:Combatant[],nowSeconds?:number){
 const cell=computeReachableCells(actor,encounter,tileMap,combatants,'stride',undefined,false,undefined,5,nowSeconds).get(tileKey(first.x,first.y));
 if(!cell)return;
 return {cell,actor:{...actor,...first,zFt:getTileElevationFt(first.x,first.y,tileMap),diagonalStepsThisTurn:diagonalSteps(actor)+countPathDiagonals(cell.path)}};
}

export function buildReachableMovementPreview({ activeCombatant, moveMode, encounter, tileMap, combatants, chargeDraft, quickJumpAssuranceActorId,nowSeconds }: MapContext & {
  activeCombatant: Combatant | null | undefined;
  moveMode: BoardMoveMode;
  combatants: Combatant[];
  chargeDraft: ChargePreviewDraft | null;
  quickJumpAssuranceActorId?: string;
  nowSeconds?:number;
}) {
    if (!activeCombatant || activeCombatant.side !== 'pc' || moveMode === 'none') {
      return new Map<string,ReachableCell>();
    }
    if(moveMode==='long_jump')return runUpJumpCells(activeCombatant,encounter,tileMap,combatants);
    if(moveMode==='leap'||moveMode==='quick_jump'){
      if(moveMode==='quick_jump'&&quickJumpAssuranceActorId&&quickJumpAssuranceActorId!==activeCombatant.id)return new Map<string,ReachableCell>();
      return jumpCells(activeCombatant,moveMode,encounter,tileMap,combatants,moveMode==='quick_jump'&&!!quickJumpAssuranceActorId,nowSeconds);
    }
    const mode = moveMode === 'sudden_charge'||moveMode==='running_reload_stride' ? 'stride' : moveMode==='running_reload_step'?'step':moveMode;
    if(moveMode==='sudden_charge'&&chargeDraft?.actorId===activeCombatant.id&&chargeDraft.first){
      if(chargeDraft.second)return new Map<string,ReachableCell>();
      const first=projectChargeFirstStride(activeCombatant,chargeDraft.first,encounter,tileMap,combatants,nowSeconds);
      if(!first)return new Map<string,ReachableCell>();
      const projected=first.actor;
      return computeReachableCells(projected,encounter,tileMap,combatants.map(c=>c.id===projected.id?projected:c),'stride',undefined,false,undefined,5,nowSeconds);
    }
    return mode==='fly'?reviewedHorizontalFlightCells(activeCombatant,encounter,tileMap,combatants,undefined,nowSeconds):computeReachableCells(activeCombatant, encounter, tileMap, combatants, mode,undefined,false,undefined,5,nowSeconds);
}

  // Precompute per-square light grid ONLY when lightSources / darknessZones / overrides exist
export function buildCombatLightGrid({ encounter, tileMap, lightSources, darknessZones }: MapContext & {
  lightSources: MapLightSource[];
  darknessZones: DarknessZone[];
}) {
    const map = new Map<string, 'bright' | 'dim' | 'dark'>();
    const hasLightVariation =
      encounter.ambientLight !== 'bright' ||
      lightSources.length > 0 ||
      darknessZones.length > 0 ||
      encounter.terrainTiles.some((t) => Boolean(t.lightOverride));
    if (!hasLightVariation) return map;

    for (let y = 0; y < encounter.gridHeight; y++) {
      for (let x = 0; x < encounter.gridWidth; x++) {
        const lvl = computeSquareLightLevel(x, y, encounter, tileMap, lightSources, darknessZones);
        if (lvl !== 'bright') {
          map.set(tileKey(x, y), lvl);
        }
      }
    }
    return map;
}
