import { LEDGE_FT } from '../lib/rules/combat/gridGeometry';
import { memo, useMemo } from 'react';
import { useBattleMapSprite } from '../data/battleMapSpriteAtlas';
import {
  collectBattleMapSpritePlacements,
  raisedPieces,
  turnRaisedPiece,
  type BattleMapSpritePlacement,
} from '../lib/battleMapSpriteResolver';
import type { BoardEffectArea } from '../lib/rules/integration/boardEffectPreview';
import { projectExpendedPhysicalCopies } from '../lib/rules/integration/physicalGroundInventory';
import type {Combatant,GridTile,MapLightSource} from '../types/pf2e';
import {projectBoardClassEntitySprites,projectBoardSummonAnchors} from '../lib/rules/integration/boardVisualState';
import { occupiedSquareKeys, tileKey } from '../lib/combatEngine';
import { isAirborne } from '../lib/rules/combat/groundContact';
import { JAGGED_BERMS, SCRAP_BARRICADE } from '../lib/rules/integration/auraStanceTerrain';
import { spriteCellClipPath } from '../lib/rules/integration/mapOverlayGeometry';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';
import { WoodenTokenPiece } from './CombatBoardTokens';
import { FACE_VIEWER, turnPoint, type MapTurn, spritePieceStain, tokenRimPx, tokenThicknessPx, wallDepthPx, wallPiecePx } from '../lib/tabletopView';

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
    const items = pieceStain === 'natural';
    return (
      <div aria-hidden="true" className="absolute pointer-events-none select-none" title={placement.label}
        style={{ left: left + (width - size) / 2, top: top + (height - size) / 2, width: size, height: size, transform: FACE_VIEWER, transformStyle: tiltDeg > 0 ? 'preserve-3d' : undefined }}>
        <WoodenTokenPiece src={src} name={placement.label ?? ''} stain={pieceStain} rim={tokenRimPx(tilePx) * (items ? 0.7 : 1)}
          thickness={tokenThicknessPx('Medium', tilePx) * (items ? 0.45 : 1)} tiltDeg={tiltDeg} isActive={false} isTarget={false} isDying={false}/>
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
): { underlay: BattleMapSpritePlacement[]; overlay: BattleMapSpritePlacement[]; aloft: BattleMapSpritePlacement[] } {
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
    // What is drawn over a flier goes up with it.
    const aloft: BattleMapSpritePlacement[] = [];
    const flown = new Set(visualActors.filter(a => !a.defeated && isAirborne(a)).flatMap(occupiedSquareKeys));
    for (const item of all) {
      if (item.renderBand === 'overlay' && !spritePieceStain(item.key, item.spriteId)) (flown.has(tileKey(item.x, item.y)) ? aloft : overlay).push(item);
      else underlay.push(item);
    }
    return { underlay, overlay, aloft };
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

/** Silhouettes cut into the wood, so each wall reads from its shape: pointed pickets, or ragged plates. Fractions of one square. */
const pickets = [0, 1, 2, 3, 4].flatMap(i => [[i / 5, 0.3], [(i + 0.5) / 5, 0], [(i + 1) / 5, 0.3]] as const);
const plates = [[0, 0.32], [0.2, 0.32], [0.2, 0.04], [0.46, 0.1], [0.46, 0.42], [0.62, 0.42], [0.62, 0], [0.86, 0.06], [0.86, 0.26], [1, 0.26]] as const;
const outline = (shape: readonly (readonly [number, number])[], squares: number) =>
  `polygon(${Array.from({ length: squares }, (_, n) => shape.map(([x, y]) => `${((n + x) / squares * 100).toFixed(2)}% ${(y * 100).toFixed(0)}%`)).flat().join(',')},100% 100%,0 100%)`;

/** A ledge along one long side of a wall. */
const ledgeBox = (east: boolean, near: boolean, width: number, height: number, deep: number) => east
  ? { left: 0, width, height: deep, top: near ? height : -deep }
  : { top: 0, height, width: deep, left: near ? width : -deep };

/** A board stood on its edge along the line between squares, or a low block of earth. Plain boxes: no images and no filters. */
const RaisedPieceNode = memo(function RaisedPieceNode({ x, y, lies, squares, sourceId, heightFt, label, ledge, tilePx, tiltDeg }: {
  x: number; y: number; lies: 'east' | 'south' | 'square'; squares: number; sourceId: string; heightFt: number; label: string; ledge?: 'near' | 'far'; tilePx: number; tiltDeg: number;
}) {
  const scrap = sourceId === SCRAP_BARRICADE, mound = sourceId === JAGGED_BERMS, flat = tiltDeg === 0;
  const depth = mound ? tilePx * 0.88 : wallDepthPx(tilePx), tall = wallPiecePx(heightFt, tilePx), run = mound ? depth : squares * tilePx - Math.max(1, tilePx * 0.03);
  const east = lies !== 'south', width = east ? run : depth, height = east ? depth : run;
  const left = mound ? (x + 0.06) * tilePx : x * tilePx + (east ? (squares * tilePx - run) / 2 : -depth / 2), top = mound ? (y + 0.06) * tilePx : y * tilePx + (east ? -depth / 2 : (squares * tilePx - run) / 2);
  const wood = (light: number) => mound ? `hsl(28 34% ${light - 6}%)` : scrap ? `hsl(24 16% ${light}%)` : `hsl(32 46% ${light}%)`;
  // Seen from above, the cut shows as gaps between the tops.
  const teeth = scrap ? [[0.2, 0.46], [0.62, 0.86]] : [0, 1, 2, 3, 4].map(i => [(i + 0.28) / 5, (i + 0.72) / 5]);
  const tips = `linear-gradient(${east ? 90 : 180}deg,${teeth.flatMap(([a, b]) => [`transparent ${a * 100}%`, `${wood(58)} ${a * 100}%`, `${wood(58)} ${b * 100}%`, `transparent ${b * 100}%`]).join(',')})`;
  const tiled = { backgroundImage: tips, backgroundSize: east ? `${100 / squares}% 100%` : `100% ${100 / squares}%` };
  const box = 'absolute inset-0 pointer-events-none', body = mound ? tall : tall * 0.7;
  // From the front it is a board on edge: a face with the cut along its top, and a darker one behind for its depth.
  const upright = !flat && east && !mound;
  const levels = flat ? [] : mound ? [0, 0.5] : east ? [] : [0, 0.25, 0.5, 0.75];
  return (
    <div aria-hidden="true" title={label} className="absolute pointer-events-none select-none" style={{ left, top, width, height, transformStyle: flat ? undefined : 'preserve-3d' }}>
      <span className={`${box} bg-black/40`} style={{ borderRadius: mound ? '18%' : 2, transform: flat ? 'translate(2px,2px)' : `translate(${tilePx * 0.05}px,${tilePx * 0.07}px) translateZ(.2px)` }}/>
      {levels.map((z, i) => <span key={z} className={box} style={{ borderRadius: mound ? '18%' : 1, backgroundColor: wood(22 + 4 * i), transform: `translateZ(${(body * z + 0.3).toFixed(1)}px)` }}/>)}
      {!upright && <span className={box} style={{ borderRadius: mound ? '18%' : 1, backgroundColor: wood(mound ? 44 : 40), transform: flat ? undefined : `translateZ(${body.toFixed(1)}px)` }}/>}
      {!mound && !upright && <span className={box} style={{ ...tiled, transform: flat ? undefined : `translateZ(${tall.toFixed(1)}px)` }}/>}
      {!flat && !mound && !east && <span className={box} style={{ ...tiled, opacity: 0.85, transform: `translateZ(${(tall * 0.86).toFixed(1)}px)` }}/>}
      {upright && [depth, 0].map(back => <span key={back} className="absolute left-0 pointer-events-none" style={{ bottom: back, width, height: tall, transformOrigin: 'bottom', transform: 'rotateX(-90deg)',
        clipPath: outline(scrap ? plates : pickets, squares),
        backgroundImage: back ? undefined : `repeating-linear-gradient(90deg,transparent 0 ${(tilePx / 5 - 1).toFixed(1)}px,rgba(0,0,0,.4) 0 ${(tilePx / 5).toFixed(1)}px),linear-gradient(${wood(60)},${wood(30)})`,
        backgroundColor: back ? wood(20) : undefined }}/>)}
      {ledge && <span className="absolute pointer-events-none" style={{ ...ledgeBox(east, ledge === 'near', width, height, tilePx * 0.32),
        backgroundImage: `repeating-linear-gradient(${east ? 90 : 180}deg,transparent 0 ${(tilePx / 3 - 1).toFixed(1)}px,rgba(0,0,0,.45) 0 ${(tilePx / 3).toFixed(1)}px)`, backgroundColor: wood(48), boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.45)',
        transform: flat ? undefined : `translateZ(${wallPiecePx(LEDGE_FT, tilePx).toFixed(1)}px)` }}/>}
      {ledge === 'near' && upright && <span className="absolute pointer-events-none" style={{ left: tilePx * 0.36, bottom: -tilePx * 0.32, width: tilePx * 0.28, height: wallPiecePx(LEDGE_FT, tilePx), transformOrigin: 'bottom', transform: 'rotateX(-90deg)',
        border: `solid ${wood(24)}`, borderWidth: '0 2px', backgroundImage: `repeating-linear-gradient(transparent 0 ${(tilePx * 0.1).toFixed(1)}px,${wood(24)} 0 ${(tilePx * 0.14).toFixed(1)}px)` }}/>}
    </div>
  );
});

/** Every raised wall and mound in sight. */
export const RaisedPieceBand = memo(function RaisedPieceBand({ tiles, tilePx, tiltDeg = 36, turn = 0, gridWidth, gridHeight }: { tiles: ReadonlyMap<string, GridTile>; tilePx: number; tiltDeg?: number; turn?: MapTurn; gridWidth: number; gridHeight: number }) {
  // Laid out as the viewer sees them, so the walls across the view are the ones that show their face, whichever way the map is turned.
  const pieces = useMemo(() => raisedPieces(tiles.values()).map(piece => turnRaisedPiece(piece, gridWidth, gridHeight, turn)), [tiles, turn, gridWidth, gridHeight]);
  const corner = turnPoint(0, 0, gridWidth, gridHeight, turn);
  if (!pieces.length) return null;
  return (
    <div aria-hidden="true" className="absolute left-0 top-0 pointer-events-none" style={{ transformOrigin: '0 0', transform: turn ? `rotate(${-90 * turn}deg) translate(${-corner.x * tilePx}px, ${-corner.y * tilePx}px)` : undefined, transformStyle: tiltDeg > 0 ? 'preserve-3d' : undefined }}>
      {pieces.map(({ key, ...piece }) => <RaisedPieceNode key={key} {...piece} tilePx={tilePx} tiltDeg={tiltDeg}/>)}
    </div>
  );
});
