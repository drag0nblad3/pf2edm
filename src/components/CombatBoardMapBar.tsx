import {MAX_TILE_PX,MIN_TILE_PX} from './useTacticalCamera';
import {useEffect,useState,type ReactNode} from 'react';
import {isEnemyPace,readMapPreference,writeMapPreference,type EnemyPace} from '../lib/battleMapPreferences';
import {Box,Swords,Eye,Flag,History,Layers,LocateFixed,Maximize,Minus,Plus,RotateCw,Sparkles,Timer,Wand2} from 'lucide-react';
import {CombatBoardObjectives,objectivesSummary} from './CombatBoardObjectives';
import {CombatRecapPanel} from './CombatFeedPanel';
import type {CombatFeedback} from './useCombatFeedback';
import type {TurnReplay} from './useTurnReplay';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

export type MapPanel='recap'|'objectives'|'view';

const KEY='h-9 min-w-9 flex items-center justify-center rounded-md hover:bg-white/10 cursor-pointer disabled:opacity-40 disabled:cursor-default';
const ROW='w-full min-h-9 rounded px-2 flex items-center gap-2 cursor-pointer ';

/** The map's own buttons, in one row under it so none of them cover a square. Each panel opens upward, one at a time. */
export function CombatBoardMapBar({context,feedback,replay,panel,setPanel,showEffects,toggleEffects,showSight,toggleSight,richVfx,toggleRichVfx,standing,toggleStanding}:{
 context:TacticalBoardViewContext;feedback:CombatFeedback;replay:TurnReplay;panel:MapPanel|null;setPanel:(panel:MapPanel|null)=>void;
 showEffects:boolean;toggleEffects:()=>void;showSight:boolean;toggleSight:()=>void;richVfx:boolean;toggleRichVfx:()=>void;standing:boolean;toggleStanding:()=>void;
}){
 const {turnMap,centerCameraOn,handleFitFullMat,activeCombatant,battleOutcome,mapPresentation}=context;
 const [pace,setPace]=useState<EnemyPace>(()=>readMapPreference('enemyPace','normal',isEnemyPace));
 useEffect(()=>writeMapPreference('enemyPace',pace),[pace]);
 const goals=objectivesSummary(context);
 const canOpen={recap:feedback.events.length>0,objectives:goals.total>0&&battleOutcome==='active'&&mapPresentation.showSecondary,view:true};
 const open=panel&&canOpen[panel]?panel:null;
 // A panel shut by an aim or a prompt stays shut afterwards, and the recap closes when play moves on.
 useEffect(()=>{if(panel&&!open)setPanel(null);},[panel,open]);
 useEffect(()=>{if(!feedback.playerTurn&&panel==='recap')setPanel(null);},[feedback.playerTurn]);
 const toggle=(id:MapPanel)=>({'aria-expanded':open===id,onClick:()=>setPanel(open===id?null:id)});
 const lit=(id:MapPanel)=>open===id?' bg-white/10':'';
 return <div className="relative shrink-0 mt-1 flex items-center gap-1 rounded-lg bg-[#1A1F2B] border border-white/10 px-1">
   {open&&<div className={'absolute bottom-full mb-1 z-50 max-h-[min(50dvh,340px)] overflow-y-auto overscroll-contain rounded-lg border border-white/20 bg-[#11141B]/97 shadow-xl text-xs '+(open==='view'?'right-0 w-[190px] p-1 space-y-0.5':'left-0 w-full max-w-[460px]')}>
     {open==='recap'?<CombatRecapPanel context={context} feedback={feedback} onReplay={()=>{setPanel(null);replay.start();}}/>:open==='objectives'?<CombatBoardObjectives context={context}/>
       :<ViewOptions context={context} {...{showEffects,toggleEffects,showSight,toggleSight,richVfx,toggleRichVfx,standing,toggleStanding}} pace={pace} nextPace={()=>setPace(p=>p==='quick'?'normal':p==='normal'?'slow':'quick')}/>}
   </div>}
   <button type="button" title="Show recent actions" disabled={!canOpen.recap} {...toggle('recap')} className={KEY+' px-2 gap-1.5 text-xs text-[#D1D5DB]'+lit('recap')}><History className="w-3.5 h-3.5 text-[#F5C563]"/>Recap</button>
   {goals.total>0&&battleOutcome==='active'&&<button type="button" disabled={!canOpen.objectives} {...toggle('objectives')} className={KEY+' min-w-0 px-2 gap-1.5 text-xs text-[#E5B85C]'+lit('objectives')}>
     <Flag className="w-3.5 h-3.5 shrink-0"/>
     <span className="truncate">{goals.unheld?<strong className="text-[#FCA5A5]">{goals.unheld.title}: no success yet this round</strong>:<>Objectives {goals.done}/{goals.total}{goals.roundsLeft!==undefined&&' · '+goals.roundsLeft+' rounds left'}</>}</span>
   </button>}
   <div className="ml-auto flex items-center shrink-0 text-[#D1D5DB]">
     <button type="button" className={KEY} title="Turn map" aria-label="Turn map" onClick={()=>turnMap(1)}><RotateCw className="w-4 h-4"/></button>
     <button type="button" className={KEY} title="Fit full map" aria-label="Fit full map" onClick={handleFitFullMat}><Maximize className="w-4 h-4"/></button>
     <button type="button" className={KEY} title="Center on active creature" aria-label="Center on active creature" onClick={()=>{if(activeCombatant)centerCameraOn(activeCombatant.x,activeCombatant.y);}}><LocateFixed className="w-4 h-4 text-[#E5B85C]"/></button>
     <button type="button" className={KEY+lit('view')} title="Map display options" aria-label="Map display options" {...toggle('view')}><Layers className="w-4 h-4"/></button>
   </div>
 </div>;
}

function ViewOptions({context,showEffects,toggleEffects,showSight,toggleSight,richVfx,toggleRichVfx,standing,toggleStanding,pace,nextPace}:{
 context:TacticalBoardViewContext;showEffects:boolean;toggleEffects:()=>void;showSight:boolean;toggleSight:()=>void;richVfx:boolean;toggleRichVfx:()=>void;standing:boolean;toggleStanding:()=>void;pace:EnemyPace;nextPace:()=>void;
}){
 const {tilePx,zoomBy,mapLayerMode,cycleMapLayerMode,tabletop,setTabletop,showThreat,setShowThreat}=context;
 const layerLabel=mapLayerMode==='art_rules'?'Art + rules':mapLayerMode==='rules_high'?'High rules':'Clean art';
 const row=(on:boolean,flip:()=>void,icon:ReactNode,label:string,tone:string)=>
  <button type="button" aria-pressed={on} onClick={flip} className={ROW+(on?tone:'bg-white/5 text-white/60')}>{icon}{label} {on?'on':'off'}</button>;
 return <>
   <button type="button" onClick={cycleMapLayerMode} className={ROW+'bg-white/5 text-[#E5B85C]'}>View: {layerLabel}</button>
   <div className="flex items-center gap-1"><button type="button" className={KEY+' flex-1 bg-white/5 disabled:opacity-40'} disabled={tilePx<=MIN_TILE_PX} onClick={()=>zoomBy(-6)} aria-label="Zoom out"><Minus className="w-3.5 h-3.5"/></button><span className="font-mono">{Math.round(tilePx)}</span><button type="button" className={KEY+' flex-1 bg-white/5 disabled:opacity-40'} disabled={tilePx>=MAX_TILE_PX} onClick={()=>zoomBy(6)} aria-label="Zoom in"><Plus className="w-3.5 h-3.5"/></button></div>
   {row(showEffects,toggleEffects,<Sparkles className="w-3 h-3"/>,'Effects','bg-violet-500/25 text-violet-200')}
   {row(richVfx,toggleRichVfx,<Wand2 className="w-3 h-3"/>,'Rich VFX','bg-violet-500/25 text-violet-200')}
   {row(tabletop,()=>setTabletop(v=>!v),<Box className="w-3 h-3"/>,'Tabletop 3D','bg-amber-500/25 text-amber-200')}
   {tabletop&&row(standing,toggleStanding,<Box className="w-3 h-3"/>,'Standing creatures','bg-amber-500/25 text-amber-200')}
   {row(showSight,toggleSight,<Eye className="w-3 h-3"/>,'Sight','bg-cyan-500/25 text-cyan-200')}
   {row(showThreat,()=>setShowThreat(v=>!v),<Swords className="w-3 h-3"/>,'Enemy reach','bg-red-500/20 text-red-200')}
   <button type="button" title="How long enemy actions stay up before the next one" onClick={nextPace} className={ROW+'bg-white/5 text-[#F3F4F6]'}><Timer className="w-3 h-3"/>Enemy pace: {pace}</button>
 </>;
}
