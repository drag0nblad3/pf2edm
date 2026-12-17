import {projectBoardDisplayLights} from '../lib/rules/integration/boardVisualState';
import {buildBoardEffectAreas} from '../lib/rules/integration/boardEffectPreview';
import {readMapPreference,writeMapPreference,isBooleanPreference} from '../lib/battleMapPreferences';
import {CombatBoardEffectLayer} from './CombatBoardEffectLayer';
import {CombatBoardPlanningLayer} from './CombatBoardPlanningLayer';
import {useEffect,useMemo,useRef,useState, type PointerEvent} from 'react';
import {occupiesSquare,tileKey} from '../lib/combatEngine';

import type { TacticalBoardViewContext } from './TacticalCombatBoard';
import { CombatBoardTargetHud } from './CombatBoardTargetHud';
import { CombatBoardMapTools } from './CombatBoardMapTools';
import { CombatBoardMapOverlays } from './CombatBoardMapOverlays';
import { CombatBoardGridTiles } from './CombatBoardGridTiles';
import { CombatBoardTokensLayer } from './CombatBoardTokensLayer';
import { BattleMapSpriteBand, useBattleMapSpritePlacements } from './BattleMapSpriteLayer';
import { shouldTriggerImpactShake } from '../lib/vfx/combatParticleEngine';

export function CombatBoardMapPane({context}: {context:TacticalBoardViewContext}) {
  const { encounter, viewportRef, tilePx, pan, onPointerDown, onPointerMove, onPointerUp, mapLayerMode } = context;
  const visualActors=context.combatantSnapshot.pending?.workingState??context.storedCombatants;
  const visualLights=useMemo(()=>projectBoardDisplayLights(context.lightSources,visualActors),[context.lightSources,visualActors]);
  const areas=useMemo(()=>buildBoardEffectAreas(visualActors,encounter,context.tileMap,context.darknessZones,context.dmMode),[visualActors,encounter,context.tileMap,context.darknessZones,context.dmMode]);
  const [showEffectAreas,setShowEffectAreas]=useState(()=>readMapPreference('effects',true,isBooleanPreference));
  const [showSight,setShowSight]=useState(()=>readMapPreference('sight',false,isBooleanPreference));
  const [richVfx,setRichVfx]=useState(()=>readMapPreference('richVfx',true,isBooleanPreference));
  useEffect(()=>writeMapPreference('effects',showEffectAreas),[showEffectAreas]);
  useEffect(()=>writeMapPreference('sight',showSight),[showSight]);
  useEffect(()=>writeMapPreference('richVfx',richVfx),[richVfx]);
  const spriteBands=useBattleMapSpritePlacements(context,areas,showEffectAreas,visualActors,visualLights);
  const stageRef=useRef<HTMLDivElement|null>(null);
  const shakenVfxIds=useRef<Set<string>>(new Set());
  useEffect(()=>{
    const el=viewportRef.current;
    if(!el||typeof el.animate!=='function')return;
    const reduced=!richVfx||(typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const activeIds=new Set(context.vfxEvents.map(e=>e.id));
    for(const id of Array.from(shakenVfxIds.current)){if(!activeIds.has(id))shakenVfxIds.current.delete(id);}
    let strongest: { amplitudePx: number; durationMs: number } | null = null;
    for(const fx of context.vfxEvents){
      if(shakenVfxIds.current.has(fx.id))continue;
      shakenVfxIds.current.add(fx.id);
      const spec=shouldTriggerImpactShake(fx,reduced);
      if(spec&&(!strongest||spec.amplitudePx>strongest.amplitudePx))strongest=spec;
    }
    if(!strongest)return;
    const a=strongest.amplitudePx;
    const anim=el.animate(
      [
        { transform: 'translate3d(0,0,0)' },
        { transform: `translate3d(${a}px,${-a*0.65}px,0)` },
        { transform: `translate3d(${-a*0.85}px,${a*0.55}px,0)` },
        { transform: `translate3d(${a*0.45}px,${a*0.3}px,0)` },
        { transform: `translate3d(${-a*0.2}px,${-a*0.15}px,0)` },
        { transform: 'translate3d(0,0,0)' },
      ],
      { duration: strongest.durationMs, easing: 'ease-out' },
    );
    return ()=>anim.cancel();
  },[context.vfxEvents,richVfx,viewportRef]);
  const gesture=useRef<{pointerId:number;kind:'spell'|'movement';path:string[];moved:boolean;start:{x:number;y:number};targetId?:string}|null>(null);
  const pointers=useRef(new Set<number>());
  const point=(e:PointerEvent<HTMLDivElement>)=>{
    const rect=stageRef.current?.getBoundingClientRect();
    if(!rect)return null;
    const x=Math.floor((e.clientX-rect.left)/tilePx),y=Math.floor((e.clientY-rect.top)/tilePx);
    return x>=0&&y>=0&&x<encounter.gridWidth&&y<encounter.gridHeight?{x,y}:null;
  };
  const down=(e:PointerEvent<HTMLDivElement>)=>{
    pointers.current.add(e.pointerId);
    onPointerDown(e);
    if(pointers.current.size>1){gesture.current=null;return;}
    if(e.button!==0||e.shiftKey||!stageRef.current?.contains(e.target as Node))return;
    const p=point(e);if(!p)return;
    const actor=context.activeCombatant;
    const kind=(context.mapFocus==='spell'&&context.spellTargetingInfo.mode!=='fixed')||context.mapFocus==='ability'?'spell':
      context.mapFocus==='movement'&&context.canDrawMovement&&actor&&occupiesSquare(actor,p.x,p.y)?'movement':null;
    if(!kind)return;
    const token=e.target instanceof Element?e.target.closest<HTMLElement>('[data-combatant-id]'):null;
    gesture.current={pointerId:e.pointerId,kind,path:actor?[tileKey(actor.x,actor.y)]:[],moved:false,start:p,targetId:token?.dataset.combatantId};
    viewportRef.current?.setPointerCapture(e.pointerId);
  };
  const stageDown=(e:PointerEvent<HTMLDivElement>)=>{
    const p=point(e),actor=context.activeCombatant;
    if(e.button!==0||e.shiftKey||!p||!(context.mapFocus==='spell'&&context.spellTargetingInfo.mode!=='fixed'||context.mapFocus==='ability'||context.mapFocus==='movement'&&context.canDrawMovement&&actor&&occupiesSquare(actor,p.x,p.y)))return;
    // Intercept before token/tile long-press handlers start their timers.
    e.stopPropagation();down(e);
  };
  const move=(e:PointerEvent<HTMLDivElement>)=>{
    const g=gesture.current;
    if(!g||g.pointerId!==e.pointerId){onPointerMove(e);return;}
    const p=point(e);if(!p)return;
    if(g.kind==='spell'){if(p.x!==g.start.x||p.y!==g.start.y)g.moved=true;if(context.mapFocus==='ability')context.selectAbilityAim(p.x,p.y);else if(g.moved||!g.targetId)context.selectSpellAim(p.x,p.y,false);return;}
    const path=[...g.path];
    let [x,y]=path[path.length-1].split(',').map(Number);
    // Fill skipped pointer samples with adjacent grid steps. Crossing an earlier
    // square trims the route, allowing the player to backtrack and redraw.
    while(x!==p.x||y!==p.y){
      x+=Math.sign(p.x-x);y+=Math.sign(p.y-y);
      const key=tileKey(x,y),prior=path.indexOf(key);
      if(prior>=0)path.splice(prior+1);else path.push(key);
    }
    if(path.join(';')===g.path.join(';'))return;
    g.moved=true;g.path=path;context.previewDrawnMovement(path);
  };
  const up=(e:PointerEvent<HTMLDivElement>)=>{
    const g=gesture.current;
    if(g?.pointerId===e.pointerId){
      gesture.current=null;
      const p=point(e);
      if(p&&g.kind==='spell'){if(context.mapFocus==='ability')context.selectAbilityAim(p.x,p.y);else if(context.mapFocus==='spell'){if(!g.moved&&p.x===g.start.x&&p.y===g.start.y&&g.targetId&&context.spellTargetingInfo.mode!=='tile')context.selectSpellTargetId(g.targetId);else context.selectSpellAim(p.x,p.y);}}
      if(g.kind==='movement'&&!g.moved&&p)context.handleTileClick(p.x,p.y);
    }
    pointers.current.delete(e.pointerId);onPointerUp(e);
  };
  const cancel=(e:PointerEvent<HTMLDivElement>)=>{
    if(gesture.current?.pointerId===e.pointerId)gesture.current=null;
    pointers.current.delete(e.pointerId);onPointerUp(e);
  };
  return (<>
        <div className="combat-map-pane">
          <div
            ref={viewportRef}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
            onPointerLeave={cancel}
            className="relative flex-1 min-h-0 rounded-xl overflow-hidden border border-white/15 bg-[#0D1017] select-none touch-auto overscroll-contain cursor-grab active:cursor-grabbing"
          >
              {context.mapPresentation.showTarget&&<CombatBoardTargetHud context={context}/>}

              <CombatBoardMapTools context={context} showEffects={showEffectAreas} toggleEffects={()=>setShowEffectAreas(v=>!v)} showSight={showSight} toggleSight={()=>setShowSight(v=>!v)} richVfx={richVfx} toggleRichVfx={()=>setRichVfx(v=>!v)}/>

              <CombatBoardMapOverlays context={context} effectAreas={areas}/>

            {/* Map Stage */}
            <div
              ref={stageRef}
              onPointerDownCapture={stageDown}
              style={{
                width: encounter.gridWidth * tilePx,
                height: encounter.gridHeight * tilePx,
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0)`,
              }}
              className="relative will-change-transform touch-none"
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

              <BattleMapSpriteBand placements={spriteBands.underlay} tilePx={tilePx}/>
              {showEffectAreas&&<CombatBoardEffectLayer context={context} areas={areas} richVfx={richVfx}/>}
              <CombatBoardPlanningLayer context={context} showSight={showSight}/>
              <CombatBoardTokensLayer context={context} visualLights={visualLights} richVfx={richVfx}/>
              <BattleMapSpriteBand placements={spriteBands.overlay} tilePx={tilePx}/>
            </div>
          </div>
        </div>
  </>);
}
