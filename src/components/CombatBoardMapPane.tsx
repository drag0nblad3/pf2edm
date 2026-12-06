import {CombatBoardEffectLayer} from './CombatBoardEffectLayer';
import {CombatBoardPlanningLayer} from './CombatBoardPlanningLayer';
import {useRef,useState, type PointerEvent} from 'react';
import {occupiesSquare,tileKey} from '../lib/combatEngine';

import type { TacticalBoardViewContext } from './TacticalCombatBoard';
import { CombatBoardTargetHud } from './CombatBoardTargetHud';
import { CombatBoardMapTools } from './CombatBoardMapTools';
import { CombatBoardMapOverlays } from './CombatBoardMapOverlays';
import { CombatBoardGridTiles } from './CombatBoardGridTiles';
import { CombatBoardTokensLayer } from './CombatBoardTokensLayer';

export function CombatBoardMapPane({context}: {context:TacticalBoardViewContext}) {
  const { encounter, viewportRef, tilePx, pan, onPointerDown, onPointerMove, onPointerUp, mapLayerMode } = context;
  const [showEffectAreas,setShowEffectAreas]=useState(true);
  const [showSight,setShowSight]=useState(false);
  const stageRef=useRef<HTMLDivElement|null>(null);
  const gesture=useRef<{pointerId:number;kind:'spell'|'movement';path:string[];moved:boolean}|null>(null);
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
    gesture.current={pointerId:e.pointerId,kind,path:actor?[tileKey(actor.x,actor.y)]:[],moved:false};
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
    if(g.kind==='spell'){if(context.mapFocus==='ability')context.selectAbilityAim(p.x,p.y);else context.selectSpellAim(p.x,p.y,false);return;}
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
      if(p&&g.kind==='spell'){if(context.mapFocus==='ability')context.selectAbilityAim(p.x,p.y);else context.selectSpellAim(p.x,p.y);}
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
            className="relative flex-1 min-h-0 rounded-xl overflow-hidden border border-white/15 bg-[#0D1017] select-none touch-none overscroll-contain cursor-grab active:cursor-grabbing"
          >
              {context.mapPresentation.showTarget&&<CombatBoardTargetHud context={context}/>}

              <CombatBoardMapTools context={context} showEffects={showEffectAreas} toggleEffects={()=>setShowEffectAreas(v=>!v)} showSight={showSight} toggleSight={()=>setShowSight(v=>!v)}/>

              <CombatBoardMapOverlays context={context}/>

            {/* Map Stage */}
            <div
              ref={stageRef}
              onPointerDownCapture={stageDown}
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

              {showEffectAreas&&<CombatBoardEffectLayer context={context}/>}
              <CombatBoardPlanningLayer context={context} showSight={showSight}/>
              <CombatBoardTokensLayer context={context}/>
            </div>
          </div>
        </div>
  </>);
}
