
import type { TacticalBoardViewContext } from './TacticalCombatBoard';
import { CombatBoardTargetHud } from './CombatBoardTargetHud';
import { CombatBoardMapTools } from './CombatBoardMapTools';
import { CombatBoardMapOverlays } from './CombatBoardMapOverlays';
import { CombatBoardGridTiles } from './CombatBoardGridTiles';
import { CombatBoardTokensLayer } from './CombatBoardTokensLayer';

export function CombatBoardMapPane({context}: {context:TacticalBoardViewContext}) {
  const { encounter, viewportRef, tilePx, pan, onPointerDown, onPointerMove, onPointerUp, mapLayerMode } = context;
  return (<>
        <div className="combat-map-pane">
          <div
            ref={viewportRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={onPointerUp}
            className="relative flex-1 min-h-0 rounded-xl overflow-hidden border border-white/15 bg-[#0D1017] select-none touch-none overscroll-contain cursor-grab active:cursor-grabbing"
          >
              <CombatBoardTargetHud context={context}/>

              <CombatBoardMapTools context={context}/>

              <CombatBoardMapOverlays context={context}/>

            {/* Map Stage */}
            <div
              style={{
                width: encounter.gridWidth * tilePx,
                height: encounter.gridHeight * tilePx,
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0)`,
              }}
              className="relative will-change-transform"
            >
              {encounter.backgroundMapUrl && (
                <img
                  src={encounter.backgroundMapUrl}
                  alt={encounter.title}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className={`absolute inset-0 w-full h-full object-fill pointer-events-none transition-opacity ${
                    mapLayerMode === 'clean_art'
                      ? 'opacity-100'
                      : mapLayerMode === 'rules_high'
                      ? 'opacity-40'
                      : 'opacity-90'
                  }`}
                />
              )}

              <CombatBoardGridTiles context={context}/>

              <CombatBoardTokensLayer context={context}/>
            </div>
          </div>
        </div>
  </>);
}
