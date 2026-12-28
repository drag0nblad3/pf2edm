import { mapWall } from '../lib/rules/integration/battlefieldObjectStrike';
import React, { memo, useMemo } from 'react';
import { isActiveMapObjective } from '../lib/battleMapSpriteResolver';
import { tileKey } from '../lib/combatEngine';
import { placedSnares, snareCells, snareInOpen } from '../lib/rules/integration/snares';
import { compiledSnare } from '../lib/rules/effects/compiledSnares';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

interface TileLook { terrain: string; elev: number; bgClass: string; style: React.CSSProperties; plateau: boolean }

/** How each square's terrain is drawn. Changes only with the terrain or the view, never with a tap. */
function terrainLooks(encounter: TacticalBoardViewContext['encounter'], tileMap: TacticalBoardViewContext['visibleTileMap'], mapLayerMode: TacticalBoardViewContext['mapLayerMode'], hazardsDisabled: boolean): TileLook[] {
  const highRules = mapLayerMode === 'rules_high';
  const cleanArt = mapLayerMode === 'clean_art';
  const looks: TileLook[] = [];
  for (let y = 0; y < encounter.gridHeight; y++) {
    for (let x = 0; x < encounter.gridWidth; x++) {
      const tile = tileMap.get(tileKey(x, y));
      const terrain = tile?.terrain ?? 'open';
      const elev = tile?.elevationFt ?? 0;

      const nTile = tileMap.get(tileKey(x, y - 1));
      const sTile = tileMap.get(tileKey(x, y + 1));
      const wTile = tileMap.get(tileKey(x - 1, y));
      const eTile = tileMap.get(tileKey(x + 1, y));
      const nElev = nTile?.elevationFt ?? 0;
      const sElev = sTile?.elevationFt ?? 0;
      const wElev = wTile?.elevationFt ?? 0;
      const eElev = eTile?.elevationFt ?? 0;
      const nTerrain = nTile?.terrain ?? 'open';
      const sTerrain = sTile?.terrain ?? 'open';
      const wTerrain = wTile?.terrain ?? 'open';
      const eTerrain = eTile?.terrain ?? 'open';

      let bgClass = 'bg-transparent';
      const extraStyle: React.CSSProperties = {};

      if (!cleanArt) {
        if (terrain === 'wall') {
          bgClass = highRules ? 'bg-[#1D2433]/82' : 'bg-[#0B0F1A]/18';
          if (highRules) {
            extraStyle.backgroundImage =
              'repeating-linear-gradient(135deg, rgba(148,163,184,0.22) 0px, rgba(148,163,184,0.22) 3px, transparent 3px, transparent 8px)';
          }
          // Cracks spread as a damaged wall loses Hit Points.
          const left = tile?.wallHp === undefined ? undefined : mapWall(tile);
          if (left) {
            const width = left.hp * 2 <= left.maxHp ? 2.5 : 1.5;
            extraStyle.backgroundImage = [[62, 30], [118, 55], [20, 74]].map(([turn, place]) =>
              `linear-gradient(${turn}deg, transparent ${place}%, rgba(8,10,16,0.85) ${place}%, rgba(8,10,16,0.85) calc(${place}% + ${width}px), transparent calc(${place}% + ${width}px))`).join(',');
          }
          const wallEdge = highRules ? '1.5px solid rgba(148,163,184,0.65)' : '1px solid rgba(203,213,225,0.28)';
          if (y > 0 && nTerrain !== 'wall') extraStyle.borderTop = wallEdge;
          if (y < encounter.gridHeight - 1 && sTerrain !== 'wall') extraStyle.borderBottom = wallEdge;
          if (x > 0 && wTerrain !== 'wall') extraStyle.borderLeft = wallEdge;
          if (x < encounter.gridWidth - 1 && eTerrain !== 'wall') extraStyle.borderRight = wallEdge;
        } else if (terrain === 'water') {
          bgClass = highRules ? 'bg-[#0E4A7A]/62' : 'bg-[#0C4A6E]/14';
          if (highRules) {
            extraStyle.backgroundImage =
              'repeating-linear-gradient(0deg, rgba(125,211,252,0.18) 0px, rgba(125,211,252,0.18) 1px, transparent 1px, transparent 6px)';
          }
          const shoreEdge = highRules ? '1.5px solid rgba(56,189,248,0.65)' : '1px solid rgba(125,211,252,0.32)';
          if (y > 0 && nTerrain !== 'water') extraStyle.borderTop = shoreEdge;
          if (y < encounter.gridHeight - 1 && sTerrain !== 'water') extraStyle.borderBottom = shoreEdge;
          if (x > 0 && wTerrain !== 'water') extraStyle.borderLeft = shoreEdge;
          if (x < encounter.gridWidth - 1 && eTerrain !== 'water') extraStyle.borderRight = shoreEdge;
        } else if (terrain === 'difficult' || terrain === 'greater_difficult') {
          bgClass = highRules ? 'bg-[#785121]/45' : 'bg-[#785121]/[0.09]';
          extraStyle.backgroundImage = highRules
            ? 'repeating-linear-gradient(45deg, rgba(245,197,99,0.22) 0px, rgba(245,197,99,0.22) 1.5px, transparent 1.5px, transparent 7px)'
            : 'radial-gradient(rgba(245,197,99,0.24) 0.8px, transparent 0.8px)';
          if (!highRules) {
            extraStyle.backgroundSize = '7px 7px';
          }
          const roughEdge = highRules ? '1.5px dashed rgba(245,197,99,0.6)' : '1px dashed rgba(245,197,99,0.32)';
          if (nTerrain !== 'difficult' && nTerrain !== 'greater_difficult') extraStyle.borderTop = roughEdge;
          if (sTerrain !== 'difficult' && sTerrain !== 'greater_difficult') extraStyle.borderBottom = roughEdge;
          if (wTerrain !== 'difficult' && wTerrain !== 'greater_difficult') extraStyle.borderLeft = roughEdge;
          if (eTerrain !== 'difficult' && eTerrain !== 'greater_difficult') extraStyle.borderRight = roughEdge;
        } else if (terrain === 'cover') {
          bgClass = highRules ? 'bg-[#3B4B6B]/62' : 'bg-[#1E293B]/18';
          const covEdge = highRules ? '1.5px solid rgba(252,211,77,0.65)' : '1px solid rgba(252,211,77,0.35)';
          if (nTerrain !== 'cover') extraStyle.borderTop = covEdge;
          if (sTerrain !== 'cover') extraStyle.borderBottom = covEdge;
          if (wTerrain !== 'cover') extraStyle.borderLeft = covEdge;
          if (eTerrain !== 'cover') extraStyle.borderRight = covEdge;
        } else if (terrain === 'hazard' && !hazardsDisabled) {
          bgClass = highRules
            ? 'bg-[#991B1B]/65 ring-1 ring-inset ring-red-400/80'
            : 'bg-[#991B1B]/30 ring-1 ring-inset ring-red-400/55';
        } else if (highRules && elev > 0) {
          if (elev >= 7.5) bgClass = 'bg-[#3C465C]/55';
          else if (elev >= 5) bgClass = 'bg-[#343C50]/45';
          else if (elev >= 2.5) bgClass = 'bg-[#282F40]/35';
        }

        if (elev > 0 && terrain !== 'wall') {
          const stepEdge = highRules
            ? '1.5px solid rgba(245,197,99,0.68)'
            : '1.5px solid rgba(245,197,99,0.38)';
          if (nElev < elev && nTerrain !== 'wall') extraStyle.borderTop = stepEdge;
          if (sElev < elev && sTerrain !== 'wall') extraStyle.borderBottom = stepEdge;
          if (wElev < elev && wTerrain !== 'wall') extraStyle.borderLeft = stepEdge;
          if (eElev < elev && eTerrain !== 'wall') extraStyle.borderRight = stepEdge;
        }
      }

      const isPlateauAnchor =
        elev !== 0 &&
        terrain !== 'wall' &&
        terrain !== 'water' &&
        (nElev !== elev || nTerrain === 'wall') &&
        (wElev !== elev || wTerrain === 'wall');
      looks.push({ terrain, elev, bgClass, style: extraStyle, plateau: isPlateauAnchor });
    }
  }
  return looks;
}

/** One square. A tap or a new aim redraws only the squares that change. */
const GridTile = memo(function GridTile({ square, className, style, light, waypoint, snare, objective, elevation, corner }: {
  square: string; className: string; style: React.CSSProperties; light?: string; waypoint: number; snare?: string; objective: boolean;
  elevation?: { text: string; className: string } | null; corner?: 'cover' | 'hazard';
}) {
  return (
    <div data-square={square} style={style} className={className}>
      {light === 'dim' && <div className="absolute inset-0 bg-[#070B14]/35 pointer-events-none" />}
      {light === 'dark' && <div className="absolute inset-0 bg-[#04060C]/70 pointer-events-none" />}
      {waypoint !== 0 && (
        <span className="absolute inset-0 z-[7] flex items-center justify-center pointer-events-none">
          <span className="rounded-full bg-[#0F1E18] border-2 border-[#62C38E] text-[#D1FAE5] w-5 h-5 flex items-center justify-center font-bold text-[11px] shadow-md [transform:rotate(var(--face,0deg))]">{waypoint}</span>
        </span>
      )}
      {snare && <span aria-label={snare} title={snare} className="absolute inset-1 z-[4] rounded-full border-2 border-dashed border-[#F5C563] bg-[#D4A24C]/20 pointer-events-none" />}
      {objective && <span className="absolute inset-0.5 z-[3] rounded-md border border-[#F5C563]/75 bg-[#D4A24C]/12 shadow-[inset_0_0_8px_rgba(245,197,99,0.28)] pointer-events-none" />}
      {elevation && <span className={`absolute top-0.5 left-0.5 text-[8px] font-mono leading-none [transform:rotate(var(--face,0deg))] pointer-events-none select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${elevation.className}`}>{elevation.text}</span>}
      {corner === 'cover' && <span className="absolute bottom-0.5 right-0.5 text-[7px] font-mono leading-none text-[#E5B85C]/75 [transform:rotate(var(--face,0deg))] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] pointer-events-none">+2</span>}
      {corner === 'hazard' && <span className="absolute bottom-0.5 right-0.5 px-0.5 rounded bg-[#991B1B]/90 [transform:rotate(var(--face,0deg))] text-[7px] font-mono leading-tight text-white pointer-events-none">!</span>}
    </div>
  );
}, (a, b) => a.className === b.className && a.style === b.style && a.light === b.light && a.waypoint === b.waypoint && a.snare === b.snare
  && a.objective === b.objective && a.corner === b.corner && a.elevation?.text === b.elevation?.text && a.elevation?.className === b.elevation?.className);

export function CombatBoardGridTiles({context}: {context:TacticalBoardViewContext}) {
  const { encounter, longPressProps, visibleTileMap:tileMap, moveMode, chargeDraft, completedObjectiveIds, hazardsDisabled, tilePx, mapLayerMode, inspectedTile, pendingSpellCast, activeCombatant, spellTargetingInfo, movementAim, movementPreview, drawnPath, abilityAimDraft, abilityAimPreview, abilityAimReady, boardAim, reachableCells, lightGrid, handleTileClick, inspectTileDetail } = context;
  const completedObjectives = useMemo(() => new Set(completedObjectiveIds), [completedObjectiveIds]);
  const activeObjectiveKeys = useMemo(() => {
    const keys = new Set<string>();
    if (!encounter.objectives) return keys;
    for (const o of encounter.objectives) {
      if (o.x !== undefined && o.y !== undefined && isActiveMapObjective(o, completedObjectives, context.round)) {
        keys.add(tileKey(o.x, o.y));
      }
    }
    return keys;
  }, [encounter.objectives, completedObjectives, context.round]);
  const pathList = context.mapPresentation.showMovement ? (drawnPath ?? movementPreview?.path) : undefined;
  const pathKeys = useMemo(() => (pathList && pathList.length > 0 ? new Set(pathList) : null), [pathList]);
  // The party sees its own snares; an enemy's would stay hidden.
  const snares = useMemo(() => new Map(placedSnares(context.combatants, encounter.id).filter(s => s.owner.side !== 'enemy' || snareInOpen(s.snare)).flatMap(s => { const rule = compiledSnare(s.snare.sourceId); return (rule ? snareCells(s.snare, rule) : [s.snare]).map(c => [tileKey(c.x, c.y), rule?.name ?? 'Snare'] as const); })), [context.combatants, encounter.id]);
  const looks = useMemo(() => terrainLooks(encounter, tileMap, mapLayerMode, hazardsDisabled), [encounter, tileMap, mapLayerMode, hazardsDisabled]);
  const highRules = mapLayerMode === 'rules_high';
  const cleanArt = mapLayerMode === 'clean_art';
  /** One set of handlers for the whole grid: the square under the press names itself. */
  const squareOf = (e: React.MouseEvent) => {
    const key = (e.target as Element).closest<HTMLElement>('[data-square]')?.dataset.square;
    if (!key) return null;
    const [x, y] = key.split(',').map(Number);
    return { x, y };
  };
  const hold = (e: React.MouseEvent) => {
    const at = squareOf(e);
    if (at) longPressProps(() => inspectTileDetail(at.x, at.y)).onContextMenu(e);
  };
  const baseTileBorder = cleanArt
    ? 'border-white/[0.03]'
    : highRules
    ? 'border-white/[0.14]'
    : 'border-white/[0.08]';
  return (
    <div
      className="absolute inset-0 grid"
      style={{
        gridTemplateColumns: `repeat(${encounter.gridWidth}, ${tilePx}px)`,
        gridTemplateRows: `repeat(${encounter.gridHeight}, ${tilePx}px)`,
      }}
      onPointerDown={hold}
      onContextMenu={hold}
      onClick={(e) => { const at = squareOf(e); if (at) handleTileClick(at.x, at.y); }}
    >
      {looks.map(({ terrain, elev, bgClass, style, plateau }, i) => {
        const x = i % encounter.gridWidth, y = Math.floor(i / encounter.gridWidth), k = tileKey(x, y);
        const reach = context.mapPresentation.showMovement?reachableCells.get(k):undefined;
        const isInspected = inspectedTile?.x === x && inspectedTile?.y === y;
        const showInspected = isInspected && context.mapPresentation.showSecondary;
        const chargeWaypoint=context.mapPresentation.showMovement&&moveMode==='sudden_charge'&&chargeDraft?.actorId===activeCombatant?.id
          ?chargeDraft?.second?.x===x&&chargeDraft.second.y===y?2:chargeDraft?.first?.x===x&&chargeDraft.first.y===y?1:0:0;
        const isSpellPreview = context.mapFocus==='spell'&&(spellTargetingInfo.previewCells.has(k)||(boardAim?.x===x&&boardAim?.y===y))||context.mapFocus==='ability'&&(!!abilityAimPreview?.area.cells.has(k)||!!abilityAimReady&&abilityAimDraft?.aim?.x===x&&abilityAimDraft.aim.y===y);
        const isPath = pathKeys ? pathKeys.has(k) : false;
        const invalidRoute=!!drawnPath&&!movementPreview;
        const isChoice=context.mapChoice?.squares.has(k),isChosen=context.mapChoice?.aim?.x===x&&context.mapChoice.aim.y===y;
        const isDestination=context.mapPresentation.showMovement&&movementAim?.x===x&&movementAim?.y===y;
        return (
          <GridTile
            key={k}
            square={k}
            style={style}
            className={`relative border ${baseTileBorder} ${isChoice ? '' : bgClass} ${
                          isChosen ? 'ring-2 ring-inset ring-[#F5C563] bg-[#F5C563]/60 z-[6] cursor-pointer' : isChoice ? 'ring-2 ring-inset ring-[#62C38E] bg-[#62C38E]/35 z-[6] cursor-pointer' : isSpellPreview
                            ? 'bg-[#F5C563]/18 cursor-crosshair z-[6]'
                            : isPath&&invalidRoute ? 'ring-2 ring-inset ring-red-400 bg-red-500/30 z-[6]' : isDestination ? 'ring-2 ring-inset ring-cyan-200 bg-cyan-500/60 z-[6]' : isPath ? 'bg-cyan-500/12 z-[6]' : reach
                            ? 'ring-1 ring-inset ring-[#62C38E]/25 bg-[#62C38E]/12 cursor-pointer'
                            : pendingSpellCast && spellTargetingInfo.mode === 'tile'
                            ? 'cursor-crosshair'
                            : ''
                        } ${showInspected ? 'ring-2 ring-inset ring-[#E5B85C] z-[5]' : ''}`}
            light={lightGrid.get(k)}
            waypoint={chargeWaypoint}
            snare={snares.get(k)}
            objective={activeObjectiveKeys.has(k)}
            elevation={!cleanArt && elev !== 0 && tilePx >= 20 && terrain !== 'wall' && (highRules && plateau || showInspected) ? {
              text: elev > 0 ? `+${elev}'` : `${elev}'`,
              className: isInspected ? 'px-0.5 rounded bg-[#11141B]/85 text-[#F5C563]' : 'text-[#F5C563]/90',
            } : null}
            corner={cleanArt || !highRules && !showInspected ? undefined
              : terrain === 'cover' && tilePx >= 24 ? 'cover'
              : terrain === 'hazard' && !hazardsDisabled && tilePx >= 22 ? 'hazard' : undefined}
          />
        );
      })}
    </div>
  );
}
