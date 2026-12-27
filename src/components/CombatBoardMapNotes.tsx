import {X} from 'lucide-react';
import {tileKey} from '../lib/combatEngine';
import type {BoardEffectArea} from '../lib/rules/integration/boardEffectPreview';
import {CombatFeedToast,CombatReplayBar} from './CombatFeedPanel';
import type {TurnReplay} from './useTurnReplay';
import type {CombatFeedback} from './useCombatFeedback';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

/** The only text that sits on the map: what was just tapped, and what just happened. Questions go in the dock below. */
export function CombatBoardMapNotes({context,effectAreas,feedback,replay,recapOpen,openRecap}: {replay:TurnReplay;context:TacticalBoardViewContext;effectAreas:readonly BoardEffectArea[];feedback:CombatFeedback;recapOpen:boolean;openRecap:()=>void}) {
  const {inspect,inspectedTile,setInspectedTile,inspectTileDetail,mapPresentation}=context;
  return (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              data-map-control
              className="absolute bottom-1 inset-x-1 z-45 flex flex-col items-center gap-1 pointer-events-none"
            >
              {/* Compact Inspected Tile Chip */}
              {mapPresentation.showSecondary && inspectedTile && (() => {
                const detail = inspectTileDetail(inspectedTile.x, inspectedTile.y);
                const areas=effectAreas.filter(a=>a.cells.includes(tileKey(inspectedTile.x,inspectedTile.y)));
                return (
                  <div className="pointer-events-auto w-full max-w-[440px] rounded-lg bg-[#11141B]/92 backdrop-blur-md border border-[#D4A24C]/50 px-2 py-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] shadow-lg">
                    <button
                      type="button"
                      onClick={() => inspect(detail)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span className="font-semibold text-[#E5B85C]">{detail.title}</span>{' '}
                      <span className="text-[#9CA3AF] font-mono">({inspectedTile.x},{inspectedTile.y})</span>{' '}
                      <span className="text-[#D1D5DB]">— {detail.sections[0]?.body.split('\n')[0]}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectedTile(null)}
                      className="p-1 rounded bg-white/5 hover:bg-white/10 text-[#9CA3AF] shrink-0 cursor-pointer"
                      title="Close"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    {!!areas.length&&<details className="basis-full text-[#C4B5FD]"><summary>Effects here ({areas.length})</summary><div className="max-h-20 overflow-auto space-y-1">{areas.map(a=><div key={a.id}>{a.label} · {a.radiusFt} ft{a.sourceName?' · '+a.sourceName:''}{a.duration?' · '+a.duration:''}</div>)}</div></details>}
                  </div>
                );
              })()}

              {replay.position?<CombatReplayBar context={context} replay={replay}/>:!recapOpen&&!context.mapChoice?.options.some(o=>o.square||o.targetId!==undefined)&&(!mapPresentation.aiming||feedback.latestRefused)&&<CombatFeedToast context={context} feedback={feedback} openRecap={openRecap}/>}
            </div>
  );
}
