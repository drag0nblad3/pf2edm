import { CombatVfxLayer } from './CombatVfxLayer';
import { CombatParticleCanvas } from './CombatParticleCanvas';
import { FACE_VIEWER } from '../lib/tabletopView';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

/**
 * Spell effects, hits and speech drawn over the tokens. This layer repeats the
 * board's camera in a 3D space of its own: sharing one with the raised tokens
 * left browsers sorting the effects behind them, or not painting them at all.
 */
export function CombatEffectsOverlay({context,richVfx}: {context:TacticalBoardViewContext;richVfx:boolean}) {
  const { encounter, tilePx, boardLayerRef, camera, vfxEvents, enemyBarks } = context;
  const displayedCombatants = context.combatantSnapshot.pending?.workingState ?? context.combatants;
  return (
    <div className="absolute inset-0 z-[6] overflow-hidden pointer-events-none" style={{perspective:camera.tiltDeg?camera.perspectivePx:undefined,perspectiveOrigin:'50% 50%'}}>
      <div className="absolute inset-0" style={{transformStyle:'preserve-3d',transformOrigin:'50% 50%',transform:camera.tiltDeg?`rotateX(${camera.tiltDeg}deg)`:undefined}}>
        <div
          ref={boardLayerRef}
          className={`absolute left-0 top-0 origin-top-left ${camera.tiltDeg?'tabletop-vfx':''}`}
          style={{width:encounter.gridWidth*tilePx,height:encounter.gridHeight*tilePx}}
        >
          {/* Painterly canvas particle, rune, lightning and slash layer */}
          <CombatParticleCanvas
            effects={vfxEvents}
            tilePx={tilePx}
            gridWidth={encounter.gridWidth}
            gridHeight={encounter.gridHeight}
            richVfx={richVfx}
          />
          {/* SVG Special Effects Layer */}
          <CombatVfxLayer
            effects={vfxEvents}
            tilePx={tilePx}
            gridWidth={encounter.gridWidth}
            gridHeight={encounter.gridHeight}
          />

          {/* Brief Shared-Language Hierarchical Enemy Combat Bark Speech Bubbles */}
          {enemyBarks.map((bark) => {
            const speaker = displayedCombatants.find((c) => c.id === bark.speakerId && !c.defeated);
            const bx = speaker ? speaker.x : bark.x;
            const by = speaker ? speaker.y : bark.y;
            return (
              <div
                key={bark.id}
                style={{
                  left: (bx + 0.5) * tilePx,
                  top: (by + 0.5) * tilePx,
                  // Above the speaker as the viewer sees it, whichever way the map is turned.
                  transform: `${FACE_VIEWER} translate(-50%, -100%) translateY(${-0.5 * tilePx - 14}px)`,
                  transformOrigin: '0 0',
                }}
                aria-live="polite"
                className="absolute z-[46] pointer-events-none"
              >
                <div className="relative max-w-[220px] min-w-[130px] rounded-lg bg-[#0F172A]/98 border border-white/15 px-2.5 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.65)] animate-enemy-bark">
                  <div className="text-[10px] font-medium tracking-wide text-[#94A3B8] leading-tight">
                    {bark.understoodByParty && bark.stance === 'advice'
                      ? `${bark.language}`
                      : `${bark.language} · ${bark.tone}`}
                  </div>
                  <div
                    className={`mt-0.5 text-[11px] leading-snug ${
                      bark.understoodByParty ? 'text-[#F1F5F9] font-medium' : 'text-[#CBD5E1] italic'
                    }`}
                  >
                    {bark.understoodByParty ? `“${bark.displayText}”` : bark.displayText}
                  </div>
                  <span
                    aria-hidden="true"
                    className="absolute left-1/2 -bottom-[5px] -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#0F172A]/95 border-r border-b border-white/15"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
