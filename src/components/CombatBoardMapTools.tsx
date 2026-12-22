import {useEffect,useState} from 'react';
import {isEnemyPace,readMapPreference,writeMapPreference,type EnemyPace} from '../lib/battleMapPreferences';
import {Box,Timer,Swords,Eye,Layers,LocateFixed,Minus,Plus,Sparkles,Maximize,Wand2} from 'lucide-react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

/** Small visual footprint; zoom and detail controls expand only on demand. */
export function CombatBoardMapTools({context,showEffects,toggleEffects,showSight,toggleSight,showThreat,toggleThreat,richVfx=true,toggleRichVfx}:{
 context:TacticalBoardViewContext;showEffects:boolean;toggleEffects:()=>void;showSight:boolean;toggleSight:()=>void;showThreat:boolean;toggleThreat:()=>void;richVfx?:boolean;toggleRichVfx?:()=>void;
}){
 const {tilePx,centerCameraOn,applyZoomAtPoint,handleFitFullMat,mapLayerMode,activeCombatant,cycleMapLayerMode}=context;
 const [pace,setPace]=useState<EnemyPace>(()=>readMapPreference('enemyPace','normal',isEnemyPace));
 useEffect(()=>writeMapPreference('enemyPace',pace),[pace]);
 const keyClass='h-9 min-w-9 flex items-center justify-center rounded-md text-[#D1D5DB] hover:bg-white/10';
 const layerLabel=mapLayerMode==='art_rules'?'Art + rules':mapLayerMode==='rules_high'?'High rules':'Clean art';
 return <div data-map-control onPointerDown={e=>e.stopPropagation()} className="absolute top-1 right-1 z-40 flex items-start rounded-lg bg-[#11141B]/92 border border-white/15 shadow-lg">
   <button type="button" className={keyClass} title="Fit full map" aria-label="Fit full map" onClick={handleFitFullMat}><Maximize className="w-3.5 h-3.5"/></button>
   <button type="button" className={keyClass} title="Center on active creature" aria-label="Center on active creature" onClick={()=>{if(activeCombatant)centerCameraOn(activeCombatant.x,activeCombatant.y);}}><LocateFixed className="w-3.5 h-3.5 text-[#E5B85C]"/></button>
   <details className="relative">
     <summary aria-label="Map display options" title="Map display options" className={keyClass+' cursor-pointer list-none [&::-webkit-details-marker]:hidden'}><Layers className="w-3.5 h-3.5"/></summary>
     <div className="absolute right-0 top-full mt-1 w-[152px] p-1 rounded-md bg-[#11141B]/98 border border-white/15 shadow-xl text-[10px] space-y-0.5">
       <button type="button" onClick={cycleMapLayerMode} className="w-full min-h-9 rounded bg-white/5 px-2 text-left text-[#E5B85C]">View: {layerLabel}</button>
       <div className="flex items-center gap-1"><button type="button" className={keyClass+' flex-1 bg-white/5'} onClick={()=>applyZoomAtPoint(tilePx-6)} aria-label="Zoom out"><Minus className="w-3.5 h-3.5"/></button><span className="font-mono">{Math.round(tilePx)}</span><button type="button" className={keyClass+' flex-1 bg-white/5'} onClick={()=>applyZoomAtPoint(tilePx+6)} aria-label="Zoom in"><Plus className="w-3.5 h-3.5"/></button></div>
       <button type="button" aria-pressed={showEffects} onClick={toggleEffects} className={'w-full min-h-9 rounded px-2 flex items-center gap-2 '+(showEffects?'bg-violet-500/25 text-violet-200':'bg-white/5 text-white/60')}><Sparkles className="w-3 h-3"/>Effects {showEffects?'on':'off'}</button>
       {toggleRichVfx&&<button type="button" aria-pressed={richVfx} onClick={toggleRichVfx} className={'w-full min-h-9 rounded px-2 flex items-center gap-2 '+(richVfx?'bg-violet-500/25 text-violet-200':'bg-white/5 text-white/60')}><Wand2 className="w-3 h-3"/>Rich VFX {richVfx?'on':'off'}</button>}
       <button type="button" aria-pressed={context.tabletop} onClick={()=>context.setTabletop(v=>!v)} className={'w-full min-h-9 rounded px-2 flex items-center gap-2 '+(context.tabletop?'bg-amber-500/25 text-amber-200':'bg-white/5 text-white/60')}><Box className="w-3 h-3"/>Tabletop 3D {context.tabletop?'on':'off'}</button>
       <button type="button" aria-pressed={showSight} onClick={toggleSight} className={'w-full min-h-9 rounded px-2 flex items-center gap-2 '+(showSight?'bg-cyan-500/25 text-cyan-200':'bg-white/5 text-white/60')}><Eye className="w-3 h-3"/>Sight {showSight?'on':'off'}</button>
       <button type="button" aria-pressed={showThreat} title="While planning a move, mark where enemies could attack in melee" onClick={toggleThreat} className={'w-full min-h-9 rounded px-2 flex items-center gap-2 '+(showThreat?'bg-red-500/20 text-red-200':'bg-white/5 text-white/60')}><Swords className="w-3 h-3"/>Enemy reach {showThreat?'on':'off'}</button>
       <button type="button" title="How long enemy actions stay up before the next one" onClick={()=>setPace(p=>p==='quick'?'normal':p==='normal'?'slow':'quick')} className="w-full min-h-9 rounded px-2 flex items-center gap-2 bg-white/5 text-[#F3F4F6]"><Timer className="w-3 h-3"/>Enemy pace: {pace}</button>
     </div>
   </details>
 </div>;
}
