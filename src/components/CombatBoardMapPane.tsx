import {timberStrikeChoices} from '../lib/rules/integration/nativeTimberStrike';
import {mirrorSpace} from '../lib/rules/effects/mirrorSelf';
import {timberTrees} from '../lib/rules/integration/timberSentinelStock';
import {projectBoardDisplayLights} from '../lib/rules/integration/boardVisualState';
import {buildBoardEffectAreas} from '../lib/rules/integration/boardEffectPreview';
import {readMapPreference,writeMapPreference,isBooleanPreference} from '../lib/battleMapPreferences';
import {CombatBoardEffectLayer} from './CombatBoardEffectLayer';
import {CombatBoardPlanningLayer} from './CombatBoardPlanningLayer';
import {useCallback,useEffect,useMemo,useRef,useState, type PointerEvent} from 'react';
import {occupiesSquare,tileKey} from '../lib/combatEngine';
import {FACE_VIEWER,overTokenLiftPx} from '../lib/tabletopView';

import type { TacticalBoardViewContext } from './TacticalCombatBoard';
import { CombatBoardTargetHud } from './CombatBoardTargetHud';
import { CombatBoardMapBar, type MapPanel } from './CombatBoardMapBar';
import { CombatBoardMapNotes } from './CombatBoardMapNotes';
import { CombatBoardGridTiles } from './CombatBoardGridTiles';
import { CombatBoardTokensLayer } from './CombatBoardTokensLayer';
import { BattleMapSpriteBand,RaisedPieceBand, useBattleMapSpritePlacements } from './BattleMapSpriteLayer';
import { CombatEffectsOverlay } from './CombatEffectsOverlay';
import { CombatFeedbackLayer, ActingCreatureHud } from './CombatFeedbackLayer';
import { useThreatRange } from './useThreatRange';
import { useTurnReplay } from './useTurnReplay';
import { useCombatFeedback } from './useCombatFeedback';
import { shouldTriggerImpactShake } from '../lib/vfx/combatParticleEngine';

export function CombatBoardMapPane({context}: {context:TacticalBoardViewContext}) {
  const { encounter, viewportRef, tilePx, onPointerDown, onPointerMove, onPointerUp, mapLayerMode } = context;
  const visualActors=context.combatantSnapshot.pending?.workingState??context.storedCombatants;
  const visualLights=useMemo(()=>projectBoardDisplayLights(context.lightSources,visualActors),[context.lightSources,visualActors]);
  const areas=useMemo(()=>buildBoardEffectAreas(visualActors,encounter,context.tileMap,context.darknessZones,context.dmMode),[visualActors,encounter,context.tileMap,context.darknessZones,context.dmMode]);
  const [showEffectAreas,setShowEffectAreas]=useState(()=>readMapPreference('effects',true,isBooleanPreference));
  const [showSight,setShowSight]=useState(()=>readMapPreference('sight',false,isBooleanPreference));
  const [standing,setStanding]=useState(()=>readMapPreference('standing',false,isBooleanPreference));
  useEffect(()=>writeMapPreference('standing',standing),[standing]);
  const threat=useThreatRange(context);
  const [richVfx,setRichVfx]=useState(()=>readMapPreference('richVfx',true,isBooleanPreference));
  useEffect(()=>writeMapPreference('effects',showEffectAreas),[showEffectAreas]);
  useEffect(()=>writeMapPreference('sight',showSight),[showSight]);
  useEffect(()=>writeMapPreference('richVfx',richVfx),[richVfx]);
  const spriteBands=useBattleMapSpritePlacements(context,areas,showEffectAreas,visualActors,visualLights);
  const feedback=useCombatFeedback(context);
  const replay=useTurnReplay(context,feedback);
  const shown=replay.context??context;
  const [panel,setPanel]=useState<MapPanel|null>(null);
  const stageRef=useRef<HTMLDivElement|null>(null);
  const {boardLayerRef}=context;
  const stageLayerRef=useCallback((el:HTMLDivElement|null)=>{stageRef.current=el;return boardLayerRef(el);},[boardLayerRef]);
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
  const gesture=useRef<{pointerId:number;kind:'spell'|'movement';path:string[];last:string;moved:boolean;start:{x:number;y:number};targetId?:string}|null>(null);
  const pointers=useRef(new Set<number>());
  const point=(e:PointerEvent<HTMLDivElement>)=>context.squareAt(e.clientX,e.clientY);
  const pressedToken=(e:PointerEvent<HTMLDivElement>)=>e.target instanceof Element?e.target.closest<HTMLElement>('[data-combatant-id]')?.dataset.combatantId:undefined;
  /** A piece stands taller than its square, so a press on its art counts as a press on the creature. */
  const pressesActor=(e:PointerEvent<HTMLDivElement>,p:{x:number;y:number})=>{
    const actor=context.activeCombatant;
    return !!actor&&(occupiesSquare(actor,p.x,p.y)||pressedToken(e)===actor.id);
  };
  const down=(e:PointerEvent<HTMLDivElement>)=>{
    // Touching the map puts an open panel away; a new first finger means none are down.
    if(panel&&!(e.target instanceof Element&&e.target.closest('[data-map-control]')))setPanel(null);
    if(e.isPrimary)pointers.current.clear();
    pointers.current.add(e.pointerId);
    onPointerDown(e);
    if(pointers.current.size>1){gesture.current=null;return;}
    if(e.button!==0||e.shiftKey||!stageRef.current?.contains(e.target as Node))return;
    const p=point(e);if(!p)return;
    const actor=context.activeCombatant;
    const kind=(context.mapFocus==='spell'&&context.spellTargetingInfo.mode!=='fixed')||context.mapFocus==='ability'?'spell':
      context.mapFocus==='movement'&&context.canDrawMovement&&pressesActor(e,p)?'movement':null;
    if(!kind)return;
    gesture.current={pointerId:e.pointerId,kind,path:actor?[tileKey(actor.x,actor.y)]:[],last:tileKey(p.x,p.y),moved:false,start:p,targetId:pressedToken(e)};
    viewportRef.current?.setPointerCapture(e.pointerId);
  };
  const stageDown=(e:PointerEvent<HTMLDivElement>)=>{
    const p=point(e);
    if(e.button!==0||e.shiftKey||!p||!(context.mapFocus==='spell'&&context.spellTargetingInfo.mode!=='fixed'||context.mapFocus==='ability'||context.mapFocus==='movement'&&context.canDrawMovement&&pressesActor(e,p)))return;
    // Intercept before token/tile long-press handlers start their timers.
    e.stopPropagation();down(e);
  };
  const move=(e:PointerEvent<HTMLDivElement>)=>{
    const g=gesture.current;
    if(!g||g.pointerId!==e.pointerId){onPointerMove(e);return;}
    const p=point(e);if(!p)return;
    // Work out a new aim or route once per square, not on every twitch of the finger.
    const at=tileKey(p.x,p.y);if(at===g.last)return;
    g.last=at;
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
      // A tap on a creature's piece picks that creature, though its art stands over the square behind.
      const picked=!g.moved&&g.targetId&&context.areaAim?.pickable?.includes(g.targetId)?context.combatants.find(c=>c.id===g.targetId):undefined;
      if(p&&g.kind==='spell'){if(context.mapFocus==='ability')picked?context.selectAbilityAim(picked.x,picked.y,picked.id):context.selectAbilityAim(p.x,p.y);else if(context.mapFocus==='spell'){if(!g.moved&&p.x===g.start.x&&p.y===g.start.y&&g.targetId&&context.spellTargetingInfo.mode!=='tile')context.selectSpellTargetId(g.targetId);else context.selectSpellAim(p.x,p.y);}}
      if(g.kind==='movement'&&!g.moved&&context.activeCombatant)context.handleTileClick(context.activeCombatant.x,context.activeCombatant.y);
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
            data-map-surface
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
            onPointerLeave={cancel}
            className="relative flex-1 min-h-0 rounded-xl overflow-hidden border border-white/15 bg-[#0D1017] select-none overscroll-contain cursor-grab touch-none active:cursor-grabbing"
          >
              {replay.playing?replay.event?.actorId&&<ActingCreatureHud context={shown}/>:context.activeCombatant&&context.activeCombatant.side!=='pc'?<ActingCreatureHud context={context}/>:context.mapPresentation.showTarget&&<CombatBoardTargetHud context={context}/>}

              <CombatBoardMapNotes context={context} effectAreas={areas} feedback={feedback} replay={replay} recapOpen={panel==='recap'} openRecap={()=>setPanel('recap')}/>

            {/* Camera: a sheet of paper lying on a table, tilted away from the viewer. The tilted plane shares its depth
                with the paper, so it must not take presses, or taps on some squares land on it instead. */}
            <div className="absolute inset-0 pointer-events-none" style={{perspective:context.camera.tiltDeg?context.camera.perspectivePx:undefined,perspectiveOrigin:'50% 50%'}}>
            <div className="absolute inset-0" style={{transformStyle:'preserve-3d',transformOrigin:'50% 50%',transform:context.camera.tiltDeg?`rotateX(${context.camera.tiltDeg}deg)`:undefined}}>
            {context.camera.tiltDeg>0&&<div aria-hidden="true" ref={context.tableLayerRef} className="absolute will-change-transform pointer-events-none battle-table-wood" style={{inset:'calc(-60% - 900px) -60% -60% calc(-60% - 600px)'}}/>}
            {/* Map Stage */}
            <div
              ref={stageLayerRef}
              data-inspect-skip
              onPointerDownCapture={stageDown}
              style={{
                width: encounter.gridWidth * tilePx,
                height: encounter.gridHeight * tilePx,
                transformStyle: 'preserve-3d',
              }}
              className={`absolute left-0 top-0 origin-top-left will-change-transform pointer-events-auto touch-none ${context.camera.tiltDeg?'battle-paper':''}`}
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

              <BattleMapSpriteBand placements={spriteBands.underlay} tilePx={tilePx} tiltDeg={context.camera.tiltDeg}/>
              <RaisedPieceBand tiles={context.visibleTileMap} turn={context.mapTurn} gridWidth={encounter.gridWidth} gridHeight={encounter.gridHeight} tilePx={tilePx} tiltDeg={context.camera.tiltDeg}/>
              {showEffectAreas&&<CombatBoardEffectLayer context={context} areas={areas} richVfx={richVfx}/>}
              <CombatBoardPlanningLayer context={context} showSight={showSight} threat={threat}/>
              {timberTrees(visualActors).map(({tree,ordinary})=><button type="button" key={tree.id} disabled={ordinary||!context.activeCombatant||context.activeCombatant.id!==context.turnOwner?.id||context.checkpointBlocked||!!context.resolverPending||!!context.pendingReaction||!!context.pendingHeroReroll||!!context.pendingSpellCast||!!context.mapChoice} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();const actor=context.activeCombatant,g=context.boardStrikeGeometry().strike;if(!actor||!g)return;const choices=timberStrikeChoices(context.combatants,actor,g).filter(c=>c.treeId===tree.id);if(!choices.length)return;context.setBoardChoice({title:'Strike this tree (1◆)',options:choices.map(c=>({label:actor.weapons.find(w=>w.id===c.weaponId)?.name??'Strike'})),onPick:i=>{context.tryNativeAbility(choices[i]);}});}} title={ordinary?'Ordinary tree':(tree.strike?.name??'Protector tree')+': AC '+(tree.strike?.dc??10)+', '+tree.hp+'/'+tree.maxHp+' HP'} className="absolute rounded border border-green-700 bg-green-950/80 text-green-100 flex flex-col items-center justify-center z-20" style={{left:tree.x*tilePx+2,top:tree.y*tilePx+2,width:tilePx-4,height:tilePx-4,transform:FACE_VIEWER,fontSize:Math.max(8,tilePx/5)}}><span>Tree</span>{!ordinary&&<span>{tree.hp}/{tree.maxHp}</span>}</button>)}
              {visualActors.flatMap(owner=>{const at=mirrorSpace(owner);return at?[<div key={'mirror:'+owner.id} aria-label={owner.name+', mirror self'} title={owner.name+' (mirror self)'} className="absolute pointer-events-none rounded-full border-2 border-dashed border-sky-300 bg-sky-900/60 text-sky-100 flex items-center justify-center font-bold z-20" style={{left:at.x*tilePx+2,top:at.y*tilePx+2,width:tilePx-4,height:tilePx-4,transform:FACE_VIEWER,fontSize:Math.max(10,tilePx/3)}}>{owner.name.slice(0,1)}</div>]:[];})}
              {visualActors.flatMap(owner=>(owner.thralls??[]).map((t,i)=><div key={t.id} aria-label={owner.name+' thrall '+(i+1)} className="absolute pointer-events-none rounded-full border-2 border-violet-400 bg-violet-900/80 text-violet-100 flex items-center justify-center font-bold z-20" style={{left:t.x*tilePx+2,top:t.y*tilePx+2,width:tilePx-4,height:tilePx-4,transform:FACE_VIEWER,fontSize:Math.max(10,tilePx/4)}}>T{i+1}</div>))}
              <CombatBoardTokensLayer context={shown} visualLights={visualLights} richVfx={richVfx} standing={standing}/>
              <div className="absolute inset-0 pointer-events-none" style={{transform:`translateZ(${overTokenLiftPx(tilePx)}px)`}}><BattleMapSpriteBand placements={spriteBands.overlay} tilePx={tilePx} tiltDeg={context.camera.tiltDeg}/></div>
              {spriteBands.aloft.length>0&&<div className="absolute inset-0 pointer-events-none" style={{transform:`translateZ(${overTokenLiftPx(tilePx,true)}px)`}}><BattleMapSpriteBand placements={spriteBands.aloft} tilePx={tilePx} tiltDeg={context.camera.tiltDeg}/></div>}
            </div>
            </div>
            </div>
            {context.camera.tiltDeg>0&&<div aria-hidden="true" className="absolute inset-0 z-[5] pointer-events-none battle-lamp"/>}
            <CombatEffectsOverlay context={shown} richVfx={richVfx}/>
            <CombatFeedbackLayer context={shown} feedback={replay.feedback??feedback}/>
            {/* While replaying, the map shows the past: a tap ends it instead of acting on it. */}
            {replay.playing&&<button type="button" aria-label="Stop replay" data-map-control onPointerDown={e=>e.stopPropagation()} onClick={replay.stop} className="absolute inset-0 z-[42] cursor-pointer bg-[#F5C563]/[0.04] ring-2 ring-inset ring-[#F5C563]/40"/>}
          </div>
          <CombatBoardMapBar context={context} feedback={feedback} replay={replay} panel={panel} setPanel={setPanel} showEffects={showEffectAreas} toggleEffects={()=>setShowEffectAreas(v=>!v)} showSight={showSight} toggleSight={()=>setShowSight(v=>!v)} richVfx={richVfx} toggleRichVfx={()=>setRichVfx(v=>!v)} standing={standing} toggleStanding={()=>setStanding(v=>!v)}/>
        </div>
  </>);
}
