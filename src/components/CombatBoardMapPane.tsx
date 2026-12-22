import {timberStrikeChoices} from '../lib/rules/integration/nativeTimberStrike';
import {timberTrees} from '../lib/rules/integration/timberSentinelStock';
import {projectBoardDisplayLights} from '../lib/rules/integration/boardVisualState';
import {buildBoardEffectAreas} from '../lib/rules/integration/boardEffectPreview';
import {readMapPreference,writeMapPreference,isBooleanPreference} from '../lib/battleMapPreferences';
import {CombatBoardEffectLayer} from './CombatBoardEffectLayer';
import {CombatBoardPlanningLayer} from './CombatBoardPlanningLayer';
import {useEffect,useMemo,useRef,useState, type PointerEvent} from 'react';
import {occupiesSquare,tileKey} from '../lib/combatEngine';
import {overTokenLiftPx,screenToPlane} from '../lib/tabletopView';

import type { TacticalBoardViewContext } from './TacticalCombatBoard';
import { CombatBoardTargetHud } from './CombatBoardTargetHud';
import { CombatBoardMapTools } from './CombatBoardMapTools';
import { CombatBoardMapOverlays } from './CombatBoardMapOverlays';
import { CombatBoardGridTiles } from './CombatBoardGridTiles';
import { CombatBoardTokensLayer } from './CombatBoardTokensLayer';
import { BattleMapSpriteBand, useBattleMapSpritePlacements } from './BattleMapSpriteLayer';
import { CombatEffectsOverlay } from './CombatEffectsOverlay';
import { CombatFeedbackLayer, ActingCreatureHud } from './CombatFeedbackLayer';
import { projectThreatRange } from '../lib/rules/combat/threatRange';
import { useTurnReplay } from './useTurnReplay';
import { useCombatFeedback } from './useCombatFeedback';
import { shouldTriggerImpactShake } from '../lib/vfx/combatParticleEngine';

export function CombatBoardMapPane({context}: {context:TacticalBoardViewContext}) {
  const { encounter, viewportRef, tilePx, pan, onPointerDown, onPointerMove, onPointerUp, mapLayerMode } = context;
  const visualActors=context.combatantSnapshot.pending?.workingState??context.storedCombatants;
  const visualLights=useMemo(()=>projectBoardDisplayLights(context.lightSources,visualActors),[context.lightSources,visualActors]);
  const areas=useMemo(()=>buildBoardEffectAreas(visualActors,encounter,context.tileMap,context.darknessZones,context.dmMode),[visualActors,encounter,context.tileMap,context.darknessZones,context.dmMode]);
  const [showEffectAreas,setShowEffectAreas]=useState(()=>readMapPreference('effects',true,isBooleanPreference));
  const [showSight,setShowSight]=useState(()=>readMapPreference('sight',false,isBooleanPreference));
  const [showThreat,setShowThreat]=useState(()=>readMapPreference('threat',true,isBooleanPreference));
  useEffect(()=>writeMapPreference('threat',showThreat),[showThreat]);
  const planner=context.activeCombatant?.side==='pc'&&context.mapFocus==='movement'&&showThreat?context.activeCombatant:undefined;
  const threat=useMemo(()=>planner?projectThreatRange(planner,context.storedCombatants,encounter,context.tileMap):undefined,[planner,context.storedCombatants,encounter,context.tileMap]);
  const [richVfx,setRichVfx]=useState(()=>readMapPreference('richVfx',true,isBooleanPreference));
  useEffect(()=>writeMapPreference('effects',showEffectAreas),[showEffectAreas]);
  useEffect(()=>writeMapPreference('sight',showSight),[showSight]);
  useEffect(()=>writeMapPreference('richVfx',richVfx),[richVfx]);
  const spriteBands=useBattleMapSpritePlacements(context,areas,showEffectAreas,visualActors,visualLights);
  const feedback=useCombatFeedback(context);
  const replay=useTurnReplay(context,feedback);
  const shown=replay.context??context;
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
    const vp=viewportRef.current;
    if(!vp)return null;
    // The sheet may be tilted: undo the projection, then remove the pan.
    const rect=vp.getBoundingClientRect();
    const plane=screenToPlane(e.clientX-rect.left-vp.clientLeft,e.clientY-rect.top-vp.clientTop,vp.clientWidth,vp.clientHeight,context.camera);
    const x=Math.floor((plane.x-pan.x)/tilePx),y=Math.floor((plane.y-pan.y)/tilePx);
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
              {replay.playing?replay.event?.actorId&&<ActingCreatureHud context={shown}/>:context.activeCombatant&&context.activeCombatant.side!=='pc'?<ActingCreatureHud context={context}/>:context.mapPresentation.showTarget&&<CombatBoardTargetHud context={context}/>}

              <CombatBoardMapTools context={context} showEffects={showEffectAreas} toggleEffects={()=>setShowEffectAreas(v=>!v)} showSight={showSight} toggleSight={()=>setShowSight(v=>!v)} showThreat={showThreat} toggleThreat={()=>setShowThreat(v=>!v)} richVfx={richVfx} toggleRichVfx={()=>setRichVfx(v=>!v)}/>

              <CombatBoardMapOverlays context={context} effectAreas={areas} feedback={feedback} threat={threat} replay={replay}/>

            {/* Camera: a sheet of paper lying on a table, tilted away from the viewer. */}
            <div className="absolute inset-0" style={{perspective:context.camera.tiltDeg?context.camera.perspectivePx:undefined,perspectiveOrigin:'50% 50%'}}>
            <div className="absolute inset-0" style={{transformStyle:'preserve-3d',transformOrigin:'50% 50%',transform:context.camera.tiltDeg?`rotateX(${context.camera.tiltDeg}deg)`:undefined}}>
            {context.camera.tiltDeg>0&&<div aria-hidden="true" className="absolute -inset-[60%] pointer-events-none battle-table-wood" style={{transform:'translateZ(-1px)',backgroundPosition:`${pan.x}px ${pan.y}px`}}/>}
            {/* Map Stage */}
            <div
              ref={stageRef}
              onPointerDownCapture={stageDown}
              style={{
                width: encounter.gridWidth * tilePx,
                height: encounter.gridHeight * tilePx,
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0)`,
                transformStyle: 'preserve-3d',
              }}
              className={`absolute left-0 top-0 will-change-transform touch-none ${context.camera.tiltDeg?'battle-paper':''}`}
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
              <CombatBoardPlanningLayer context={context} showSight={showSight} threat={threat}/>
              {timberTrees(visualActors).map(({tree,ordinary})=><button type="button" key={tree.id} disabled={ordinary||!context.activeCombatant||context.activeCombatant.id!==context.turnOwner?.id||context.checkpointBlocked||!!context.resolverPending||!!context.pendingReaction||!!context.pendingHeroReroll||!!context.pendingSpellCast} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();const actor=context.activeCombatant,g=context.boardStrikeGeometry().strike;if(!actor||!g)return;const choices=timberStrikeChoices(context.combatants,actor,g).filter(c=>c.treeId===tree.id);if(!choices.length)return;const picked=choices.length===1?'0':window.prompt(choices.map((c,i)=>i+': '+actor.weapons.find(w=>w.id===c.weaponId)?.name).join('\n')+'\nChoose weapon number','0');if(picked===null||!/^\d+$/.test(picked.trim()))return;const selected=choices[Number(picked)];if(selected&&window.confirm('Strike this protector tree with '+actor.weapons.find(w=>w.id===selected.weaponId)?.name+'? Use 1 action.'))context.tryNativeAbility(selected);}} title={ordinary?'Ordinary tree':'Protector tree: AC 10, '+tree.hp+'/'+tree.maxHp+' HP'} className="absolute rounded border border-green-700 bg-green-950/80 text-green-100 flex flex-col items-center justify-center z-20" style={{left:tree.x*tilePx+2,top:tree.y*tilePx+2,width:tilePx-4,height:tilePx-4,fontSize:Math.max(8,tilePx/5)}}><span>Tree</span>{!ordinary&&<span>{tree.hp}/{tree.maxHp}</span>}</button>)}
              {visualActors.flatMap(owner=>(owner.thralls??[]).map((t,i)=><div key={t.id} aria-label={owner.name+' thrall '+(i+1)} className="absolute pointer-events-none rounded-full border-2 border-violet-400 bg-violet-900/80 text-violet-100 flex items-center justify-center font-bold z-20" style={{left:t.x*tilePx+2,top:t.y*tilePx+2,width:tilePx-4,height:tilePx-4,fontSize:Math.max(10,tilePx/4)}}>T{i+1}</div>))}
              <CombatBoardTokensLayer context={shown} visualLights={visualLights} richVfx={richVfx}/>
              <div className="absolute inset-0 pointer-events-none" style={{transform:`translateZ(${overTokenLiftPx(tilePx)}px)`}}><BattleMapSpriteBand placements={spriteBands.overlay} tilePx={tilePx}/></div>
            </div>
            </div>
            </div>
            {context.camera.tiltDeg>0&&<div aria-hidden="true" className="absolute inset-0 z-[5] pointer-events-none battle-lamp"/>}
            <CombatEffectsOverlay context={shown} richVfx={richVfx}/>
            <CombatFeedbackLayer context={shown} feedback={replay.feedback??feedback}/>
            {/* While replaying, the map shows the past: a tap ends it instead of acting on it. */}
            {replay.playing&&<button type="button" aria-label="Stop replay" data-map-control onPointerDown={e=>e.stopPropagation()} onClick={replay.stop} className="absolute inset-0 z-[42] cursor-pointer bg-[#F5C563]/[0.04] ring-2 ring-inset ring-[#F5C563]/40"/>}
          </div>
        </div>
  </>);
}
