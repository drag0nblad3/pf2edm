import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Footprints,
  Gavel,
  Heart,
  Layers,
  LocateFixed,
  Minus,
  Plus,
  RotateCcw,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  Wind,
  X,
  Zap,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardMapTools({context,showEffects,toggleEffects,showSight,toggleSight}: {context:TacticalBoardViewContext;showEffects:boolean;toggleEffects:()=>void;showSight:boolean;toggleSight:()=>void}) {
  const { tilePx, centerCameraOn, applyZoomAtPoint, handleFitFullMat, onPointerDown, mapLayerMode, activeCombatant, cycleMapLayerMode } = context;
  return (<>
            {/* TOP-RIGHT FLOATING COMPACT MAP TOOLS (Center, Fit, Zoom +/-, Layer Cycle) */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-2 right-2 z-40 flex flex-col items-end gap-1 rounded-lg bg-[#11141B]/88 backdrop-blur-md border border-white/15 p-1 shadow-lg"
            >
              <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  cycleMapLayerMode();
                }}
                className="h-7 px-1.5 rounded bg-white/5 hover:bg-white/15 text-[10px] font-medium text-[#E5B85C] inline-flex items-center gap-1 cursor-pointer"
                title={`Map Overlay: ${mapLayerMode === 'art_rules' ? 'Art + Rules' : mapLayerMode === 'rules_high' ? 'High Rules' : 'Clean Art'} (tap to cycle)`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {mapLayerMode === 'art_rules' ? 'Art+Rules' : mapLayerMode === 'rules_high' ? 'Rules' : 'Art'}
                </span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  applyZoomAtPoint(tilePx - 6);
                }}
                className="w-7 h-7 rounded bg-white/5 hover:bg-white/15 text-[#D1D5DB] flex items-center justify-center cursor-pointer"
                title="Zoom out"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  applyZoomAtPoint(tilePx + 6);
                }}
                className="w-7 h-7 rounded bg-white/5 hover:bg-white/15 text-[#D1D5DB] flex items-center justify-center cursor-pointer"
                title="Zoom in"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleFitFullMat();
                }}
                className="h-7 px-1.5 rounded bg-white/5 hover:bg-white/15 text-[10px] font-semibold text-[#D1D5DB] cursor-pointer"
                title="Fit full 24×30 Flip-Mat"
              >
                Fit
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (activeCombatant) centerCameraOn(activeCombatant.x, activeCombatant.y);
                }}
                className="w-7 h-7 rounded bg-[#D4A24C]/20 hover:bg-[#D4A24C]/35 text-[#E5B85C] flex items-center justify-center cursor-pointer"
                title="Center on active turn"
              >
                <LocateFixed className="w-3.5 h-3.5" />
              </button>
              </div>
              <div className="flex gap-1">
                <button type="button" aria-pressed={showEffects} onClick={toggleEffects} title="Toggle persistent effect areas" className={'h-6 px-1.5 rounded flex items-center gap-1 text-[10px] '+(showEffects?'bg-violet-500/25 text-violet-200':'bg-white/5 text-white/50')}><Sparkles className="w-3 h-3"/> Effects</button>
                <button type="button" aria-pressed={showSight} onClick={toggleSight} title="Toggle target line of effect" className={'h-6 px-1.5 rounded flex items-center gap-1 text-[10px] '+(showSight?'bg-cyan-500/25 text-cyan-200':'bg-white/5 text-white/50')}><Eye className="w-3 h-3"/> Sight</button>
              </div>
            </div>
  </>);
}
