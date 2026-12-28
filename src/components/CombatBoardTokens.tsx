import {motionFrames,type RouteMotion} from '../lib/rules/integration/movementPresentation';
import {mapTokenDetail} from '../lib/rules/integration/battleMapPresentation';
import {isAirborne} from '../lib/rules/combat/groundContact';
import React, { memo, useMemo,useLayoutEffect,useRef } from 'react';
import type { Combatant } from '../types/pf2e';
import { hasCondition, footprintWidth } from '../lib/combatEngine';
import { formatEnemyHpStatus, formatEnemyAcLabel, getEnemyWoundStatus } from '../lib/enemyIntel';
import { getCharacterInitials, useTransparentTokenSrc, useWoodenTokenTextures } from '../lib/portraitRenderer';
import { Skull } from 'lucide-react';
import { tokenConditions, type TokenCondition } from './conditionGlyphs';
import { buildCombatantInspect, useInspect } from './InspectOverlay';
import { FACE_VIEWER, screenUp, type MapTurn, WOOD_STAIN_DISC_HUE, hoverLiftPx, tokenRimPx, tokenThicknessPx, standingHeightPx, woodStainFor, type WoodStain } from '../lib/tabletopView';
import type { TokenImpactCue } from '../lib/vfx/combatParticleEngine';

interface CombatAvatarThumbProps {
  src?: string;
  name: string;
  color: string;
  className?: string;
}

export const CombatAvatarThumb: React.FC<CombatAvatarThumbProps> = ({ src, name, color, className = 'w-5 h-5' }) => {
  const transparentSrc = useTransparentTokenSrc(src);
  if (transparentSrc) {
    return (
      <img
        src={transparentSrc}
        alt={name}
        draggable={false}
        referrerPolicy="no-referrer"
        className={`${className} rounded-full object-cover object-top bg-[#141824] shrink-0`}
      />
    );
  }
  return (
    <span
      style={{ backgroundColor: color }}
      className={`${className} rounded-full inline-flex items-center justify-center text-[9px] font-bold text-[#11141B] shrink-0 select-none`}
    >
      {getCharacterInitials(name)}
    </span>
  );
};

interface CombatantStandeeTokenProps {
  combatant: Combatant;
  tilePx: number;
  tinySlot?: number;
  isActive: boolean;
  isTarget: boolean;
  flanked: boolean;
  moveTransitionMs?: number;
  routeMotion?:RouteMotion;
  isSpellTargetable?: boolean;
  highRules?:boolean;
  tiltDeg?:number;
  /** Stand the piece on its edge, facing the player, instead of laying it on its square. */
  standing?:boolean;
  mapTurn?:MapTurn;
  /** Height of what stands on its square (a mound): its shadow and ring lie on top of that. */
  groundPx?:number;
  /** Height of the raised wall just in front of it, which its health bar has to clear. */
  frontPx?:number;
  spellTargetTone?: 'enemy' | 'ally';
  impactCue?: (TokenImpactCue & { id: string }) | null;
  isCasting?: boolean;
  richVfx?: boolean;
  onSelect: (combatant: Combatant, at: { clientX: number; clientY: number }) => void;
}

export const CombatantStandeeToken: React.FC<CombatantStandeeTokenProps> = memo(({
  combatant: c,
  tilePx,
  tinySlot=0,
  isActive,
  isTarget,
  flanked,
  moveTransitionMs,
  routeMotion,
  isSpellTargetable,
  highRules=false,
  tiltDeg=0,
  standing=false,
  mapTurn=0,
  groundPx=0,
  frontPx=0,
  spellTargetTone,
  impactCue,
  isCasting=false,
  richVfx=true,
  onSelect,
}) => {
  const transparentSrc = useTransparentTokenSrc(c.portraitUrl);
  const { longPressProps } = useInspect();
  const tokenLongPress = longPressProps(() => buildCombatantInspect(c, flanked));
  const hpPct =
    c.side === 'enemy'
      ? getEnemyWoundStatus(c).barPct
      : Math.round((c.currentHp / Math.max(1, c.maxHp)) * 100);
  const isMountedRider = Boolean(c.mountedOnId);
  const isCompanionUnit = Boolean(c.masterCombatantId);
  const isDying = hasCondition(c, 'Dying');
  const airborne=isAirborne(c);
  const conditions = useMemo(() => tokenConditions(c, flanked), [c, flanked]);
  const detail=mapTokenDetail(tilePx,isActive||isTarget,highRules);

  const tiny=c.size==='Tiny'&&!isMountedRider;
  const tokenW = isMountedRider ? Math.max(16, tilePx - 10) : tiny?tilePx*.46:tilePx * footprintWidth(c);
  const tokenH = tokenW;
  // Whoever is down lies down, and from straight overhead everyone does.
  const upright = standing && tiltDeg > 0 && !isDying && !hasCondition(c,'Prone') && !hasCondition(c,'Unconscious');
  const baked = useWoodenTokenTextures(transparentSrc, woodStainFor(c.side, isCompanionUnit));
  const cut = baked?.bounds ?? {left:.1,top:.1,right:.9,bottom:.9};
  // True height, unless a long body would then spill past its own squares.
  const face = Math.min(standingHeightPx(tiny ? 'Tiny' : c.size, tilePx) / (cut.bottom-cut.top), tokenW / (cut.right-cut.left));
  const bodyPx = face*(cut.bottom-cut.top);
  const thickness = tokenThicknessPx(tiny ? 'Tiny' : c.size, tilePx);
  // A flier floats just clear of the tallest raised wall, over a shadow on whatever is below it.
  const hover=airborne&&!isMountedRider?hoverLiftPx(tilePx):groundPx,top=hover+thickness;
  const leftPx = isMountedRider ? c.x * tilePx + 8 : c.x * tilePx+(tiny?(tinySlot%2)*tilePx*.5:0);
  const topPx = isMountedRider ? c.y * tilePx - 4 : c.y * tilePx+(tiny?Math.floor(tinySlot/2)*tilePx*.5:0);

  const roleTag =
    c.companionKind === 'eidolon'
      ? 'EID'
      : c.companionKind === 'animal_companion'
      ? c.mountedRiderId
        ? 'MNT'
        : 'CMP'
      : c.constructPrototype
      ? 'CST'
      : c.isSummoned
      ? 'SUM'
      : c.companionKind === 'familiar'
      ? 'FAM'
      : null;

  const tokenRef=useRef<HTMLButtonElement>(null);
  const playedMotion=useRef<string|undefined>(undefined);
  const playedImpact=useRef<string|undefined>(undefined);
  useLayoutEffect(()=>{
    const el=tokenRef.current,last=routeMotion?.points.at(-1);
    if(!el||!routeMotion||last?.x!==c.x||last?.y!==c.y||playedMotion.current===routeMotion.id)return;
    playedMotion.current=routeMotion.id;
    if(typeof el.animate!=='function'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const up=screenUp(mapTurn);
    const frames=motionFrames(routeMotion).map(p=>({translate:((p.x-c.x+up.x*p.lift)*tilePx)+'px '+((p.y-c.y+up.y*p.lift)*tilePx)+'px',offset:p.offset,easing:'linear'}));
    const animation=el.animate(frames,{duration:routeMotion.durationMs,easing:'ease-in-out'});
    return ()=>animation.cancel();
  },[routeMotion,c.x,c.y,tilePx]);
  useLayoutEffect(()=>{
    const el=tokenRef.current;
    if(!el||!impactCue||playedImpact.current===impactCue.id)return;
    playedImpact.current=impactCue.id;
    if(typeof el.animate!=='function'||!richVfx||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const anim=el.animate(
      [
        { transform: 'translate3d(0,0,0) scale(1)', opacity: 1, offset: 0 },
        { transform: `translate3d(${impactCue.dx}px,${impactCue.dy}px,0) scale(${impactCue.kind==='crit'?1.1:1.04})`, opacity: impactCue.kind==='heal'?0.92:0.86, offset: 0.28 },
        { transform: `translate3d(${-impactCue.dx * 0.25}px,${-impactCue.dy * 0.25}px,0) scale(0.99)`, opacity: 0.96, offset: 0.65 },
        { transform: 'translate3d(0,0,0) scale(1)', opacity: 1, offset: 1 },
      ],
      { duration: impactCue.kind==='crit'?210:165, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    );
    return ()=>anim.cancel();
  },[impactCue,richVfx]);
  const transitionStyle =
    !routeMotion && moveTransitionMs && moveTransitionMs > 0
      ? `left ${moveTransitionMs}ms cubic-bezier(0.22, 1, 0.36, 1), top ${moveTransitionMs}ms cubic-bezier(0.22, 1, 0.36, 1), transform 180ms ease`
      : 'transform 180ms ease';

  const tokenTitle =
    c.side === 'enemy'
      ? `${c.name} (${formatEnemyHpStatus(c)} · AC ${formatEnemyAcLabel(c)}) — Hold or right-click to inspect`
      : `${c.name} (HP ${c.currentHp}/${c.maxHp} · AC ${c.ac}) — Hold or right-click to inspect`;

  return (
    <button
      type="button"
      ref={tokenRef}
      data-combatant-id={c.id}
      title={tokenTitle+(airborne?' · Airborne':'')+(c.burrowDepthFt?' · Underground':'')}
      {...tokenLongPress}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(c, e);
      }}
      style={{
        left: leftPx,
        top: topPx,
        width: tokenW,
        height: tokenH,
        transition: transitionStyle,
        // A rider's piece stands on its mount's piece.
        transform: isMountedRider ? `translateZ(${tokenThicknessPx('Large', tilePx)}px)` : undefined,
        transformStyle: 'preserve-3d',
      }}
      className={`absolute overflow-visible bg-transparent ${
        isSpellTargetable ? 'z-35 cursor-crosshair' : isActive ? 'z-30 scale-[1.06]' : isTarget ? 'z-25' : isMountedRider || tiny ? 'z-20' : 'z-15'
      }`}
    >
      {/* The whole piece turns about the middle of its squares against the map, so its front is always the edge nearest the viewer. */}
      <span className="absolute inset-0" style={{transform:FACE_VIEWER,transformStyle:'preserve-3d'}}>
      <TokenBase tone={isSpellTargetable?(spellTargetTone==='ally'?'#5FD394':'#F5C563'):isCompanionUnit?'#60A5FA':c.side==='enemy'?'#F0716C':'#5FD394'} isActive={isActive} isTarget={isTarget} isCasting={isCasting} richVfx={richVfx} groundPx={groundPx} square={upright}/>
      {/* Thick wooden piece cut to the token's shape, with the art on top. */}
      {upright?<StandingPiece src={transparentSrc} name={c.name} color={c.tokenColor} stain={woodStainFor(c.side,isCompanionUnit)} face={face} cut={cut} tokenPx={tokenW} depth={Math.max(3,tilePx*.12)} lift={hover} groundPx={groundPx} glow={isActive||isTarget}/>:<WoodenTokenPiece
        src={transparentSrc}
        name={c.name}
        color={c.tokenColor}
        stain={woodStainFor(c.side, isCompanionUnit)}
        rim={tokenRimPx(tilePx)}
        thickness={thickness}
        lift={hover}
        shadowPx={groundPx}
        tiltDeg={tiltDeg}
        isActive={isActive}
        isTarget={isTarget}
        isDying={isDying}
      />}
      {/* Everything below sits on the top face of the piece. */}
      <span className="absolute inset-0 pointer-events-none" style={{transform:flatHover(tiltDeg,hover-groundPx)??`translateZ(${(upright?groundPx+1:top)+0.5}px)`,transformStyle:'preserve-3d'}}>
      {isSpellTargetable && (
        <span
          className={`absolute -inset-1.5 rounded-full border border-dashed pointer-events-none ${
            spellTargetTone === 'ally'
              ? 'border-[#62C38E]/80 bg-[#62C38E]/5'
              : 'border-[#F5C563]/80 bg-[#F5C563]/5'
          }`}
        />
      )}

      {c.burrowDepthFt&&<span title="Underground — no exterior space" className="absolute right-0 bottom-[14%] z-20 rounded-full bg-[#473725] border border-[#CBA273] px-1 text-[9px] font-bold text-white pointer-events-none">↓</span>}
      {airborne&&<span title="Airborne — not touching the ground" className="absolute right-0 bottom-[14%] z-20 rounded-full bg-[#102B3A] border border-[#67E8F9] px-1 text-[9px] font-bold text-[#CFFAFE] pointer-events-none">↑</span>}

      {roleTag && detail.showRole && (
        <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 text-[7px] font-mono bg-[#11141B]/95 text-[#E5B85C] border border-[#E5B85C]/60 px-1 rounded leading-tight pointer-events-none">
          {roleTag}
        </span>
      )}
      </span>
      <TokenPlate combatant={c} tilePx={tilePx} tokenPx={tokenW} hpPct={hpPct} lift={upright?hover+bodyPx+2:Math.max(top,frontPx)+1} overhead={upright} barLift={Math.max(groundPx+tilePx*.2,frontPx)+1} tiltDeg={tiltDeg} conditions={conditions} limit={isActive||isTarget||highRules?4:Math.max(2,Math.floor(tokenW/16))} showBar={!isMountedRider&&(hpPct<100||detail.showFullHealth)} companion={isCompanionUnit}/>
      </span>
    </button>
  );
});

/** From straight overhead height shows as a small shift up the map, off the shadow. */
const flatHover=(tiltDeg:number,px:number)=>tiltDeg===0&&px>0?`translateY(${(-px*.3).toFixed(1)}px)`:undefined;

/** Marks on the ground under a piece: its side, whose turn it is, and the chosen target. */
function TokenBase({tone,isActive,isTarget,isCasting,richVfx,groundPx,square=false}:{square?:boolean;tone:string;isActive:boolean;isTarget:boolean;isCasting:boolean;richVfx:boolean;groundPx:number}){
  const turn=isCasting?'#C4B5FD':'#FFD166';
  return <span aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{transform:`translateZ(${groundPx+.1}px)`}}>
    <span className={'absolute border-2 '+(square?'inset-[2%] rounded-[3px]':'inset-[1%] rounded-full')} style={{borderColor:tone,backgroundColor:tone+(square?'4D':'2E'),boxShadow:'0 0 0 1px rgba(11,14,20,.75), inset 0 0 0 1px rgba(11,14,20,.5)'}}/>
    {isActive&&<span className={'absolute border-[3px] '+(square?'-inset-[5%] rounded-[5px] ':'-inset-[14%] rounded-full ')+(richVfx?'token-turn-ring':'')} style={{borderColor:turn,boxShadow:`0 0 14px 3px ${turn}99, inset 0 0 12px ${turn}66`}}/>}
    {isTarget&&<svg viewBox="0 0 40 40" className="absolute -inset-[16%] w-[132%] h-[132%]" fill="none" strokeLinecap="round">
      {['#0B0E14','#FFFFFF'].map((stroke,i)=><path key={stroke} d="M3 12V3H12M28 3H37V12M37 28V37H28M12 37H3V28" stroke={stroke} strokeWidth={i?2.4:4.6}/>)}
    </svg>}
  </span>;
}

/** Health and conditions, stood upright so they stay readable on the tilted map. */
function TokenPlate({combatant:c,tilePx,tokenPx,hpPct,lift,tiltDeg,conditions,limit,showBar,companion,overhead=false,barLift=0}:{overhead?:boolean;/** Height of the health bar when it lies at the feet of a standing piece. */barLift?:number;
  combatant:Combatant;tilePx:number;tokenPx:number;hpPct:number;lift:number;tiltDeg:number;conditions:readonly TokenCondition[];limit:number;showBar:boolean;companion:boolean;
}){
  if(tilePx<20)return null;
  const shown=conditions.slice(0,conditions.length>limit?limit-1:limit),more=conditions.length-shown.length;
  const badge=Math.max(13,Math.min(18,tilePx*.4)),upright=`translateZ(${lift}px) rotateX(${-tiltDeg}deg)`;
  const color=companion?'#60A5FA':c.side==='enemy'?'#F0716C':hpPct<=35?'#F5B84B':'#5FD394';
  return <>
    {conditions.length>0&&<span className="absolute left-1/2 pointer-events-none z-20" style={{bottom:overhead?`${(1-STAND_LINE)*100}%`:'92%',transform:`translateX(-50%) ${upright}`,transformOrigin:'50% 100%'}}>
      <span className="flex items-center justify-center gap-[2px]">
        {shown.map(({key,name,value,helpful,Icon})=><span key={key} title={name+(value?' '+value:'')} className={'relative inline-flex items-center justify-center rounded-full border shadow-[0_1px_3px_rgba(0,0,0,.8)] '+(helpful?'bg-[#12382B] border-[#5FD394] text-[#BBF7D0]':name.startsWith('Dying')?'bg-[#7F1D1D] border-[#FCA5A5] text-white':'bg-[#3B1D4F] border-[#D8A8FF] text-[#F5E8FF]')} style={{width:badge,height:badge}}>
          <Icon strokeWidth={2.4} style={{width:badge*.62,height:badge*.62}}/>
          {value!==undefined&&value>0&&<span className="absolute -right-[3px] -bottom-[3px] min-w-[9px] rounded-full bg-[#0B0E14] px-[2px] text-center text-[8px] font-bold leading-[9px] text-white">{value}</span>}
        </span>)}
        {more>0&&<span className="rounded-full bg-[#0B0E14]/90 px-1 text-[9px] font-bold leading-[13px] text-white">+{more}</span>}
      </span>
    </span>}
    {showBar&&<span className="absolute left-1/2 pointer-events-none z-20 overflow-hidden rounded-full border border-[#0B0E14] bg-[#0B0E14]" style={{top:'96%',width:Math.max(24,tokenPx*.86),height:Math.max(5,Math.min(8,tilePx*.16)),transform:`translateX(-50%) ${overhead?`translateZ(${barLift}px) rotateX(${-tiltDeg}deg)`:upright}`,transformOrigin:'50% 0'}}>
      {/* The pale strip lingers for a moment to show how much was just lost. */}
      <span className="absolute inset-y-0 left-0 bg-[#FFF1C9] token-hp-trail" style={{width:hpPct+'%'}}/>
      <span className="absolute inset-y-0 left-0 token-hp" style={{width:hpPct+'%',backgroundColor:color}}/>
    </span>}
  </>;
}

/** How far down its squares a standing piece has its feet. */
const STAND_LINE=0.78;

/** A creature's piece stood on its edge across its squares, like a raised wall. */
const StandingPiece = memo(function StandingPiece({src,name,color,stain,face,cut,tokenPx,depth,lift,groundPx,glow}:{
  src?:string;name:string;color:string;stain:WoodStain;/** Side of the square picture. */face:number;cut:{left:number;top:number;right:number;bottom:number};tokenPx:number;depth:number;lift:number;groundPx:number;glow:boolean;
}){
  const baked=useWoodenTokenTextures(src,stain),slices=4;
  if(src&&!baked)return null;
  // Toward the front of its squares: from this camera the body then covers its own squares, not the row behind.
  const left=tokenPx/2-face*(cut.left+cut.right)/2,top=tokenPx*STAND_LINE-face*cut.bottom,box={left,top,width:face,height:face,transformOrigin:`50% ${cut.bottom*100}%`};
  const at=(y:number)=>`translateY(${y.toFixed(1)}px) translateZ(${lift.toFixed(1)}px) rotateX(-90deg)`;
  const fill='absolute inset-0 w-full h-full object-contain pointer-events-none select-none',disc=(l:number)=>`hsl(${WOOD_STAIN_DISC_HUE[stain]} 40% ${l}%)`;
  return <>
    {/* Shadow thrown back and to the right along the board. */}
    {baked&&<img src={baked.shadowUrl} alt="" aria-hidden="true" draggable={false} className="absolute max-w-none pointer-events-none" style={{...box,transform:`translateZ(${groundPx+.4}px) skewX(-24deg) scaleY(.42)`}}/>}
    {Array.from({length:slices},(_,i)=><span key={i} aria-hidden="true" className="absolute pointer-events-none" style={{...box,transform:at(-depth/2+depth*i/slices)}}>
      {baked?<img src={i===slices-1?baked.topUrl:baked.sideUrl} alt="" draggable={false} className={fill}/>:<span className="absolute inset-[10%] rounded-full" style={{backgroundColor:disc(22+i*4)}}/>}
    </span>)}
    <span className="absolute pointer-events-none" style={{...box,transform:at(depth/2+.3)}}>
      {src?<img src={src} alt={name} draggable={false} referrerPolicy="no-referrer" className="absolute inset-[8%] w-[84%] h-[84%] object-contain pointer-events-none select-none" style={glow?{filter:'drop-shadow(0 0 1.5px rgba(243,244,246,.9))'}:undefined}/>
        :<span style={{backgroundColor:color}} className="absolute inset-[14%] rounded-full flex items-center justify-center text-[10px] font-bold text-[#11141B]">{getCharacterInitials(name)}</span>}
      {/* The body takes taps too, not only the square under it. */}
      <span data-standing-body className="absolute pointer-events-auto" style={{left:`${(cut.left+(cut.right-cut.left)*.12)*100}%`,right:`${(1-cut.right+(cut.right-cut.left)*.12)*100}%`,top:`${cut.top*100}%`,bottom:`${(1-cut.bottom)*100}%`}}/>
    </span>
  </>;
});

/** Where a creature fell. Purely a marker: it does not occupy the square. */
export const FallenMarker = memo(function FallenMarker({combatant:c,tilePx,tiltDeg}:{combatant:Combatant;tilePx:number;tiltDeg:number}){
  const src=useTransparentTokenSrc(c.portraitUrl),w=tilePx*footprintWidth(c),mark=Math.max(14,Math.min(26,w*.42));
  return <span aria-label={c.name+' fell here'} role="img" className="absolute z-[12] pointer-events-none token-fallen" style={{left:c.x*tilePx,top:c.y*tilePx,width:w,height:w,transform:FACE_VIEWER,transformStyle:'preserve-3d'}}>
    {src&&<img src={src} alt="" draggable={false} referrerPolicy="no-referrer" className="absolute inset-[10%] w-[80%] h-[80%] object-contain" style={{filter:'grayscale(1) brightness(.55)',opacity:.55,transform:'translateZ(.4px) rotate(72deg)'}}/>}
    <span className="absolute left-1/2 top-1/2 flex items-center justify-center rounded-full border border-white/50 bg-[#0B0E14]/85 text-[#E5E7EB]" style={{width:mark,height:mark,transform:`translate(-50%,-50%) translateZ(2px) rotateX(${-tiltDeg}deg)`}}><Skull style={{width:mark*.62,height:mark*.62}}/></span>
  </span>;
});

/**
 * A wooden playing piece: pre-baked stained-wood silhouettes (or a disc when
 * the unit has no art) form the extruded wood; the art sits on the top face
 * inside the rim. In flat 2D camera mode (tiltDeg === 0), side slices and
 * contact shadow are omitted so only the top rim and art are composited.
 */
export const WoodenTokenPiece = memo(function WoodenTokenPiece({src,name,color,stain,thickness,lift=0,shadowPx=0,tiltDeg=36,isActive,isTarget,isDying}:{
  src?:string;name:string;color?:string;stain:WoodStain;rim?:number;thickness:number;/** Height of its underside. */lift?:number;/** Height of the surface its shadow falls on. */shadowPx?:number;tiltDeg?:number;isActive:boolean;isTarget:boolean;isDying:boolean;
}) {
  const baked = useWoodenTokenTextures(src, stain);
  const flat = tiltDeg === 0;
  const raised = flatHover(tiltDeg, lift - shadowPx), floats = lift > shadowPx;
  const layers = flat ? 0 : Math.max(2, Math.min(4, Math.round(thickness / 2.8)));
  const step = layers > 0 ? thickness / layers : 0;
  const fit = 'absolute inset-[8%] w-[84%] h-[84%] object-contain pointer-events-none select-none';
  const bakedFit = 'absolute inset-0 w-full h-full object-contain pointer-events-none select-none';
  const glow = isActive ? 'rgba(229,184,92,0.95)' : 'rgba(243,244,246,0.9)';
  const disc = (shade: number) => `hsl(${WOOD_STAIN_DISC_HUE[stain]} 40% ${Math.round(18 + 22 * shade)}%)`;

  const woodLayer = (z: number, isTop: boolean, shade: number, key: string|number) => {
    if (src) {
      if (!baked) return null;
      return (
        <img
          key={key}
          src={isTop ? baked.topUrl : baked.sideUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={bakedFit}
          style={flat ? raised ? {transform: raised} : undefined : {transform:`translateZ(${(lift+z).toFixed(2)}px)`}}
        />
      );
    }
    return (
      <span
        key={key}
        aria-hidden="true"
        className="absolute inset-[4%] rounded-full pointer-events-none"
        style={{transform: flat ? raised : `translateZ(${(lift+z).toFixed(2)}px)`, backgroundColor: disc(shade)}}
      />
    );
  };

  const sides = layers > 0
    ? Array.from({length: layers}, (_, i) => woodLayer(i * step, false, 0.36 + 0.16 * (i / Math.max(1, layers - 1)), i))
    : null;

  const shadow = flat ? 'translate(3%,5%) scale(.9)' : `${floats ? 'scale(.86)' : 'translate(6%,8%)'} translateZ(${shadowPx + 0.2}px)`;
  const topArtFilter = isDying
    ? 'grayscale(1)'
    : isActive || isTarget
    ? `drop-shadow(0 0 1.5px ${glow})`
    : undefined;

  return <>
    {/* Shadow on whatever is below: beside a standing piece (tilted tabletop only), straight under a floating one. */}
    {(!flat || floats) && (src
      ? baked && <img src={baked.shadowUrl} alt="" aria-hidden="true" draggable={false} className={bakedFit} style={{transform:shadow}}/>
      : <span aria-hidden="true" className="absolute inset-[4%] rounded-full pointer-events-none bg-black/45" style={{transform:shadow}}/>)}
    {sides}
    {/* Top face: the rim of stained wood around the art */}
    {woodLayer(thickness, true, 0.66, 'top')}
    <span className="absolute inset-0 pointer-events-none" style={{transform: flat ? raised : `translateZ(${lift + thickness + 0.3}px)`, opacity: isDying ? 0.6 : undefined}}>
      {src
        ? <img src={src} alt={name} draggable={false} referrerPolicy="no-referrer" className={fit}
            style={topArtFilter ? {filter: topArtFilter} : undefined}/>
        : <span style={{backgroundColor: color, boxShadow: isActive||isTarget?`0 0 6px ${glow}`:undefined, filter: isDying?'grayscale(1)':undefined}}
            className="absolute inset-[14%] rounded-full flex items-center justify-center text-[10px] font-bold text-[#11141B] pointer-events-none">
            {getCharacterInitials(name)}
          </span>}
    </span>
  </>;
});
