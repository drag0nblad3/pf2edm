import React, { useMemo } from 'react';
import { isActiveMapObjective } from '../lib/battleMapSpriteResolver';
import { tileKey } from '../lib/combatEngine';
import { placedSnares, snareCells, snareInOpen } from '../lib/rules/integration/snares';
import { compiledSnare } from '../lib/rules/effects/compiledSnares';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardGridTiles({context}: {context:TacticalBoardViewContext}) {
  const { encounter, longPressProps, visibleTileMap:tileMap, moveMode, chargeDraft, completedObjectiveIds, hazardsDisabled, tilePx, mapLayerMode, inspectedTile, pendingSpellCast, setSpellHoverTile, activeCombatant, spellTargetingInfo, movementAim, movementPreview, drawnPath, abilityAimDraft, abilityAimPreview, abilityAimReady, boardAim, reachableCells, lightGrid, handleTileClick, inspectTileDetail } = context;
  const completedObjectives = useMemo(() => new Set(completedObjectiveIds), [completedObjectiveIds]);
  // The party sees its own snares; an enemy's would stay hidden.
  const snares = useMemo(() => new Map(placedSnares(context.combatants, encounter.id).filter(s => s.owner.side !== 'enemy' || snareInOpen(s.snare)).flatMap(s => { const rule = compiledSnare(s.snare.sourceId); return (rule ? snareCells(s.snare, rule) : [s.snare]).map(c => [tileKey(c.x, c.y), rule?.name ?? 'Snare'] as const); })), [context.combatants, encounter.id]);
  return (<>
              {/* Grid Tiles (24x30) with Functional Terrain Recognition & Long-Press Inspect */}
              <div
                className="absolute inset-0 grid"
                style={{
                  gridTemplateColumns: `repeat(${encounter.gridWidth}, ${tilePx}px)`,
                  gridTemplateRows: `repeat(${encounter.gridHeight}, ${tilePx}px)`,
                }}
              >
                {Array.from({ length: encounter.gridHeight }).map((_, y) =>
                  Array.from({ length: encounter.gridWidth }).map((__, x) => {
                    const k = tileKey(x, y);
                    const tile = tileMap.get(k);
                    const terrain = tile?.terrain ?? 'open';
                    const elev = tile?.elevationFt ?? 0;
                    const reach = context.mapPresentation.showMovement?reachableCells.get(k):undefined;
                    const sqLight = lightGrid.get(k);
                    const isInspected = inspectedTile?.x === x && inspectedTile?.y === y;
                    const highRules = mapLayerMode === 'rules_high';
                    const cleanArt = mapLayerMode === 'clean_art';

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

                    const chargeWaypoint=context.mapPresentation.showMovement&&moveMode==='sudden_charge'&&chargeDraft?.actorId===activeCombatant?.id
                      ?chargeDraft?.second?.x===x&&chargeDraft.second.y===y?2:chargeDraft?.first?.x===x&&chargeDraft.first.y===y?1:0:0;
                    const isSpellPreview = context.mapFocus==='spell'&&(spellTargetingInfo.previewCells.has(k)||(boardAim?.x===x&&boardAim?.y===y))||context.mapFocus==='ability'&&(!!abilityAimPreview?.area.cells.has(k)||!!abilityAimReady&&abilityAimDraft?.aim?.x===x&&abilityAimDraft.aim.y===y);
                    const isPath=context.mapPresentation.showMovement&&(drawnPath??movementPreview?.path)?.includes(k);
                    const invalidRoute=!!drawnPath&&!movementPreview;
                    const isDestination=context.mapPresentation.showMovement&&movementAim?.x===x&&movementAim?.y===y;
                    const tileLp = longPressProps(() => inspectTileDetail(x, y));

                    return (
                      <div
                        key={k}
                        {...tileLp}
                        onClick={() => handleTileClick(x, y)}
                        style={extraStyle}
                        className={`relative border ${
                          cleanArt
                            ? 'border-white/[0.03]'
                            : highRules
                            ? 'border-slate-950/[0.28] shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.12)]'
                            : 'border-slate-950/[0.18] shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.07)]'
                        } ${bgClass} ${
                          isSpellPreview
                            ? 'bg-[#F5C563]/18 cursor-crosshair z-[6]'
                            : isPath&&invalidRoute ? 'ring-2 ring-inset ring-red-400 bg-red-500/30 z-[6]' : isDestination ? 'ring-2 ring-inset ring-cyan-200 bg-cyan-500/60 z-[6]' : isPath ? 'bg-cyan-500/12 z-[6]' : reach
                            ? 'ring-1 ring-inset ring-[#62C38E]/25 bg-[#62C38E]/12 cursor-pointer'
                            : pendingSpellCast && spellTargetingInfo.mode === 'tile'
                            ? 'cursor-crosshair'
                            : ''
                        } ${isInspected&&context.mapPresentation.showSecondary ? 'ring-2 ring-inset ring-[#E5B85C] z-[5]' : ''}`}
                      >
                        {sqLight === 'dim' && (
                          <div className="absolute inset-0 bg-[#070B14]/35 pointer-events-none" />
                        )}
                        {sqLight === 'dark' && (
                          <div className="absolute inset-0 bg-[#04060C]/70 pointer-events-none" />
                        )}

                        {chargeWaypoint!==0&&<span className="absolute inset-0 z-[7] flex items-center justify-center pointer-events-none">
                          <span className="rounded-full bg-[#0F1E18] border-2 border-[#62C38E] text-[#D1FAE5] w-5 h-5 flex items-center justify-center font-bold text-[11px] shadow-md">{chargeWaypoint}</span>
                        </span>}
                        {snares.has(k)&&<span aria-label={snares.get(k)} title={snares.get(k)} className="absolute inset-1 z-[4] rounded-full border-2 border-dashed border-[#F5C563] bg-[#D4A24C]/20 pointer-events-none" />}
                        {encounter.objectives?.some(
                          (o) => isActiveMapObjective(o, completedObjectives, context.round) && o.x === x && o.y === y
                        ) && (
                          <span className="absolute inset-0.5 z-[3] rounded-md border border-[#F5C563]/75 bg-[#D4A24C]/12 shadow-[inset_0_0_8px_rgba(245,197,99,0.28)] pointer-events-none" />
                        )}
                        {!cleanArt &&
                          elev !== 0 &&
                          tilePx >= 20 &&
                          terrain !== 'wall' &&
                          (highRules&&isPlateauAnchor || isInspected&&context.mapPresentation.showSecondary) && (
                            <span
                              className={`absolute top-0.5 left-0.5 text-[8px] font-mono leading-none pointer-events-none select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                                isInspected
                                  ? 'px-0.5 rounded bg-[#11141B]/85 text-[#F5C563]'
                                  : highRules
                                  ? 'text-[#F5C563]/90'
                                  : 'text-[#F5C563]/65'
                              }`}
                            >
                              {elev > 0 ? `+${elev}'` : `${elev}'`}
                            </span>
                          )}

                        {!cleanArt &&
                          terrain === 'cover' &&
                          tilePx >= 24 &&
                          (highRules || isInspected&&context.mapPresentation.showSecondary) && (
                            <span className="absolute bottom-0.5 right-0.5 text-[7px] font-mono leading-none text-[#E5B85C]/75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] pointer-events-none">
                              +2
                            </span>
                          )}
                        {!cleanArt && !hazardsDisabled && terrain === 'hazard' && tilePx >= 22 && (highRules||isInspected&&context.mapPresentation.showSecondary) && (
                          <span className="absolute bottom-0.5 right-0.5 px-0.5 rounded bg-[#991B1B]/90 text-[7px] font-mono leading-tight text-white pointer-events-none">
                            !
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
  </>);
}
