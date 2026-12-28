import { memo, useMemo } from 'react';
import { useBattleMapSprite } from '../data/battleMapSpriteAtlas';
import {
  collectBattleMapSpritePlacements,
  type BattleMapSpritePlacement,
} from '../lib/battleMapSpriteResolver';
import type { BoardEffectArea } from '../lib/rules/integration/boardEffectPreview';
import { projectExpendedPhysicalCopies } from '../lib/rules/integration/physicalGroundInventory';
import type {Combatant,MapLightSource} from '../types/pf2e';
import {projectBoardClassEntitySprites,projectBoardSummonAnchors} from '../lib/rules/integration/boardVisualState';
import { occupiedSquareKeys } from '../lib/combatEngine';
import { spriteCellClipPath } from '../lib/rules/integration/mapOverlayGeometry';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';
import { WoodenTokenPiece } from './CombatBoardTokens';
import { spritePieceStain, tokenRimPx, tokenThicknessPx, wallPiecePx } from '../lib/tabletopView';

const BattleMapSpriteNode = memo(function BattleMapSpriteNode({
  placement,
  tilePx,
  tiltDeg = 36,
}: {
  placement: BattleMapSpritePlacement;
  tilePx: number;
  tiltDeg?: number;
}) {
  const { src, blendMode } = useBattleMapSprite(placement.spriteId);
  if (!src) return null;

  const spanCols = placement.spanCols ?? 1;
  const spanRows = placement.spanRows ?? 1;
  const width = spanCols * tilePx;
  const height = spanRows * tilePx;
  const left = (placement.x + (placement.offsetXRatio ?? 0)) * tilePx;
  const top = (placement.y + (placement.offsetYRatio ?? 0)) * tilePx;
  const scale = placement.scale ?? 0.92;
  const rotation = placement.rotationDeg ?? 0;
  // Clip broad spell surfaces to the same authoritative cells as the rules overlay.
  const clipPath = placement.clipCells ? spriteCellClipPath(placement.clipCells, left, top, tilePx) : undefined;

  const pieceStain = spritePieceStain(placement.key, placement.spriteId);
  if (pieceStain) {
    // A physical object on the table: a wooden piece standing on the paper.
    const size = Math.min(width, height) * scale;
    const wall = placement.wallHeightFt;
    const items = pieceStain === 'natural' && !wall;
    return (
      <div aria-hidden="true" className="absolute pointer-events-none select-none" title={placement.label}
        style={{ left: left + (width - size) / 2, top: top + (height - size) / 2, width: size, height: size, transformStyle: tiltDeg > 0 ? 'preserve-3d' : undefined,
          transform: wall && rotation ? `rotate(${rotation}deg)` : undefined }}>
        <WoodenTokenPiece src={src} name={placement.label ?? ''} stain={pieceStain} rim={tokenRimPx(tilePx) * (items ? 0.7 : 1)}
          thickness={wall ? wallPiecePx(wall, tilePx) : tokenThicknessPx('Medium', tilePx) * (items ? 0.45 : 1)} tiltDeg={tiltDeg} isActive={false} isTarget={false} isDying={false}/>
      </div>
    );
  }

  const blendClass =
    blendMode === 'screen'
      ? 'mix-blend-screen'
      : blendMode === 'multiply'
      ? 'mix-blend-multiply'
      : placement.layer === 'object'
      ? 'drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)]'
      : '';

  const zClass =
    placement.renderBand === 'overlay'
      ? 'z-[40]'
      : placement.layer === 'object'
      ? 'z-[5]'
      : 'z-[4]';

  return (
    <div
      aria-hidden="true"
      className={`absolute pointer-events-none select-none flex items-center justify-center ${zClass} ${blendClass}`}
      style={{
        left,
        top,
        width,
        height,
        opacity: placement.opacity ?? 1,
        clipPath,
      }}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain"
        style={{
          transform:
            rotation !== 0
              ? `scale(${scale}) rotate(${rotation}deg)`
              : `scale(${scale})`,
        }}
      />
    </div>
  );
});

export function useBattleMapSpritePlacements(
  context: TacticalBoardViewContext,
  areas: readonly BoardEffectArea[],
  showEffectAreas: boolean,
  visualActors: readonly Combatant[],
  positionedLights: readonly MapLightSource[]
): { underlay: BattleMapSpritePlacement[]; overlay: BattleMapSpritePlacement[] } {
  const {
    encounter,
    visibleTileMap,
    completedObjectiveIds,
    hazardsDisabled,
    mapLayerMode,
    combatantSnapshot,
    dmMode,
    round,
  } = context;

  const physicalGroundCopies = useMemo(() => {
    try {
      return projectExpendedPhysicalCopies(combatantSnapshot, encounter, round);
    } catch {
      return [];
    }
  }, [combatantSnapshot, encounter, round]);

  const occupiedTileKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const actor of visualActors) {
      if (actor.defeated) continue;
      for (const key of occupiedSquareKeys(actor)) keys.add(key);
    }
    return keys;
  }, [visualActors]);

  return useMemo(() => {
    const all = collectBattleMapSpritePlacements({
      encounter,
      visibleTiles: visibleTileMap.values(),
      lightSources: positionedLights,
      areas,
      showEffectAreas,
      completedObjectiveIds,
      round,
      hazardsDisabled,
      mapLayerMode,
      physicalGroundCopies,
      occupiedTileKeys,
      summonedUnits: projectBoardSummonAnchors(visualActors,dmMode),
      attachedClassEntities: projectBoardClassEntitySprites(visualActors,dmMode),
    });
    const underlay: BattleMapSpritePlacement[] = [];
    const overlay: BattleMapSpritePlacement[] = [];
    for (const item of all) {
      if (item.renderBand === 'overlay' && !spritePieceStain(item.key, item.spriteId)) overlay.push(item);
      else underlay.push(item);
    }
    return { underlay, overlay };
  }, [
    encounter,
    visibleTileMap,
    positionedLights,
    areas,
    showEffectAreas,
    completedObjectiveIds,
    round,
    hazardsDisabled,
    mapLayerMode,
    physicalGroundCopies,
    occupiedTileKeys,
    visualActors,
    dmMode,
  ]);
}

export const BattleMapSpriteBand = memo(function BattleMapSpriteBand({
  placements,
  tilePx,
  tiltDeg = 36,
}: {
  placements: readonly BattleMapSpritePlacement[];
  tilePx: number;
  tiltDeg?: number;
}) {
  if (placements.length === 0) return null;
  return (
    <div aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ transformStyle: tiltDeg > 0 ? 'preserve-3d' : undefined }}>
      {placements.map((placement) => (
        <BattleMapSpriteNode key={placement.key} placement={placement} tilePx={tilePx} tiltDeg={tiltDeg} />
      ))}
    </div>
  );
});
