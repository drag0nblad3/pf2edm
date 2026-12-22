import {motionFrames,type RouteMotion} from '../lib/rules/integration/movementPresentation';
import {mapTokenDetail} from '../lib/rules/integration/battleMapPresentation';
import {isAirborne} from '../lib/rules/combat/groundContact';
import React, { useMemo,useLayoutEffect,useRef } from 'react';
import type { Combatant } from '../types/pf2e';
import { hasCondition, footprintWidth } from '../lib/combatEngine';
import { formatEnemyHpStatus, formatEnemyAcLabel, getEnemyWoundStatus } from '../lib/enemyIntel';
import { getCharacterInitials, useTransparentTokenSrc } from '../lib/portraitRenderer';
import { Skull } from 'lucide-react';
import { tokenConditions, type TokenCondition } from './conditionGlyphs';
import { buildCombatantInspect, useInspect } from './InspectOverlay';
import { WOOD_STAIN_DISC_HUE, WOOD_STAIN_HUE, tokenRimPx, tokenThicknessPx, woodStainFor, type WoodStain } from '../lib/tabletopView';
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
  spellTargetTone?: 'enemy' | 'ally';
  impactCue?: (TokenImpactCue & { id: string }) | null;
  isCasting?: boolean;
  richVfx?: boolean;
  onSelect: () => void;
  onInspect?: () => void;
}

export const CombatantStandeeToken: React.FC<CombatantStandeeTokenProps> = ({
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
  spellTargetTone,
  impactCue,
  isCasting=false,
  richVfx=true,
  onSelect,
  onInspect,
}) => {
  const transparentSrc = useTransparentTokenSrc(c.portraitUrl);
  const { longPressProps } = useInspect();
  const tokenLongPress = longPressProps(() => (onInspect ? null : buildCombatantInspect(c, flanked)));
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
  const thickness = tokenThicknessPx(tiny ? 'Tiny' : c.size, tilePx);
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
    const frames=motionFrames(routeMotion).map(p=>({translate:((p.x-c.x)*tilePx)+'px '+((p.y-c.y-p.lift)*tilePx)+'px',offset:p.offset,easing:'linear'}));
    const animation=el.animate(frames,{duration:routeMotion.durationMs,easing:'ease-in-out'});
    return ()=>animation.cancel();
  },[routeMotion,c.x,c.y,tilePx]);
  useLayoutEffect(()=>{
    const el=tokenRef.current;
    if(!el||!impactCue||playedImpact.current===impactCue.id)return;
    playedImpact.current=impactCue.id;
    if(typeof el.animate!=='function'||!richVfx||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const flashFilter=
      impactCue.kind==='heal'
        ?'brightness(1.38) drop-shadow(0 0 8px rgba(52,211,153,0.95))'
        :impactCue.kind==='crit'
        ?'brightness(1.7) drop-shadow(0 0 10px rgba(245,197,99,0.95))'
        :'brightness(1.5) drop-shadow(0 0 8px rgba(248,113,113,0.9))';
    const anim=el.animate(
      [
        { transform: 'translate3d(0,0,0) scale(1)', filter: 'none', offset: 0 },
        { transform: `translate3d(${impactCue.dx}px,${impactCue.dy}px,0) scale(${impactCue.kind==='crit'?1.09:1.03})`, filter: flashFilter, offset: 0.28 },
        { transform: `translate3d(${-impactCue.dx * 0.25}px,${-impactCue.dy * 0.25}px,0) scale(0.99)`, filter: 'brightness(1.12)', offset: 0.65 },
        { transform: 'translate3d(0,0,0) scale(1)', filter: 'none', offset: 1 },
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
      onPointerDown={(e) => {
        tokenLongPress.onPointerDown(e);
      }}
      onPointerMove={tokenLongPress.onPointerMove}
      onPointerUp={tokenLongPress.onPointerUp}
      onPointerCancel={tokenLongPress.onPointerCancel}
      onPointerLeave={tokenLongPress.onPointerLeave}
      onContextMenu={(e) => {
        if (onInspect) {
          e.preventDefault();
          e.stopPropagation();
          onInspect();
        } else {
          tokenLongPress.onContextMenu(e);
        }
      }}
      onClickCapture={tokenLongPress.onClickCapture}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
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
      <TokenBase tone={isSpellTargetable?(spellTargetTone==='ally'?'#5FD394':'#F5C563'):isCompanionUnit?'#60A5FA':c.side==='enemy'?'#F0716C':'#5FD394'} isActive={isActive} isTarget={isTarget} isCasting={isCasting} richVfx={richVfx}/>
      {/* Thick wooden piece cut to the token's shape, with the art on top. */}
      <WoodenTokenPiece
        src={transparentSrc}
        name={c.name}
        color={c.tokenColor}
        stain={woodStainFor(c.side, isCompanionUnit)}
        rim={tokenRimPx(tilePx)}
        thickness={thickness}
        isActive={isActive}
        isTarget={isTarget}
        isDying={isDying}
      />
      {/* Everything below sits on the top face of the piece. */}
      <span className="absolute inset-0 pointer-events-none" style={{transform:`translateZ(${thickness+0.5}px)`,transformStyle:'preserve-3d'}}>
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
      <TokenPlate combatant={c} tilePx={tilePx} tokenPx={tokenW} hpPct={hpPct} lift={thickness+1} tiltDeg={tiltDeg} conditions={conditions} limit={isActive||isTarget||highRules?4:Math.max(2,Math.floor(tokenW/16))} showBar={!isMountedRider&&(hpPct<100||detail.showFullHealth)} companion={isCompanionUnit}/>
    </button>
  );
};

/** Marks on the ground under a piece: its side, whose turn it is, and the chosen target. */
function TokenBase({tone,isActive,isTarget,isCasting,richVfx}:{tone:string;isActive:boolean;isTarget:boolean;isCasting:boolean;richVfx:boolean}){
  const turn=isCasting?'#C4B5FD':'#FFD166';
  return <span aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{transform:'translateZ(.1px)'}}>
    <span className="absolute inset-[1%] rounded-full border-2" style={{borderColor:tone,backgroundColor:tone+'2E',boxShadow:'0 0 0 1px rgba(11,14,20,.75), inset 0 0 0 1px rgba(11,14,20,.5)'}}/>
    {isActive&&<span className={'absolute -inset-[14%] rounded-full border-[3px] '+(richVfx?'token-turn-ring':'')} style={{borderColor:turn,boxShadow:`0 0 14px 3px ${turn}99, inset 0 0 12px ${turn}66`}}/>}
    {isTarget&&<svg viewBox="0 0 40 40" className="absolute -inset-[16%] w-[132%] h-[132%]" fill="none" strokeLinecap="round">
      {['#0B0E14','#FFFFFF'].map((stroke,i)=><path key={stroke} d="M3 12V3H12M28 3H37V12M37 28V37H28M12 37H3V28" stroke={stroke} strokeWidth={i?2.4:4.6}/>)}
    </svg>}
  </span>;
}

/** Health and conditions, stood upright so they stay readable on the tilted map. */
function TokenPlate({combatant:c,tilePx,tokenPx,hpPct,lift,tiltDeg,conditions,limit,showBar,companion}:{
  combatant:Combatant;tilePx:number;tokenPx:number;hpPct:number;lift:number;tiltDeg:number;conditions:readonly TokenCondition[];limit:number;showBar:boolean;companion:boolean;
}){
  if(tilePx<20)return null;
  const shown=conditions.slice(0,conditions.length>limit?limit-1:limit),more=conditions.length-shown.length;
  const badge=Math.max(13,Math.min(18,tilePx*.4)),upright=`translateZ(${lift}px) rotateX(${-tiltDeg}deg)`;
  const color=companion?'#60A5FA':c.side==='enemy'?'#F0716C':hpPct<=35?'#F5B84B':'#5FD394';
  return <>
    {conditions.length>0&&<span className="absolute left-1/2 bottom-[92%] pointer-events-none z-20" style={{transform:`translateX(-50%) ${upright}`,transformOrigin:'50% 100%'}}>
      <span className="flex items-center justify-center gap-[2px]">
        {shown.map(({key,name,value,helpful,Icon})=><span key={key} title={name+(value?' '+value:'')} className={'relative inline-flex items-center justify-center rounded-full border shadow-[0_1px_3px_rgba(0,0,0,.8)] '+(helpful?'bg-[#12382B] border-[#5FD394] text-[#BBF7D0]':name.startsWith('Dying')?'bg-[#7F1D1D] border-[#FCA5A5] text-white':'bg-[#3B1D4F] border-[#D8A8FF] text-[#F5E8FF]')} style={{width:badge,height:badge}}>
          <Icon strokeWidth={2.4} style={{width:badge*.62,height:badge*.62}}/>
          {value!==undefined&&value>0&&<span className="absolute -right-[3px] -bottom-[3px] min-w-[9px] rounded-full bg-[#0B0E14] px-[2px] text-center text-[8px] font-bold leading-[9px] text-white">{value}</span>}
        </span>)}
        {more>0&&<span className="rounded-full bg-[#0B0E14]/90 px-1 text-[9px] font-bold leading-[13px] text-white">+{more}</span>}
      </span>
    </span>}
    {showBar&&<span className="absolute left-1/2 top-[96%] pointer-events-none z-20 overflow-hidden rounded-full border border-[#0B0E14] bg-[#0B0E14]" style={{width:Math.max(24,tokenPx*.86),height:Math.max(5,Math.min(8,tilePx*.16)),transform:`translateX(-50%) ${upright}`,transformOrigin:'50% 0'}}>
      {/* The pale strip lingers for a moment to show how much was just lost. */}
      <span className="absolute inset-y-0 left-0 bg-[#FFF1C9] token-hp-trail" style={{width:hpPct+'%'}}/>
      <span className="absolute inset-y-0 left-0 token-hp" style={{width:hpPct+'%',backgroundColor:color}}/>
    </span>}
  </>;
}

/** Where a creature fell. Purely a marker: it does not occupy the square. */
export function FallenMarker({combatant:c,tilePx,tiltDeg}:{combatant:Combatant;tilePx:number;tiltDeg:number}){
  const src=useTransparentTokenSrc(c.portraitUrl),w=tilePx*footprintWidth(c),mark=Math.max(14,Math.min(26,w*.42));
  return <span aria-label={c.name+' fell here'} role="img" className="absolute z-[12] pointer-events-none token-fallen" style={{left:c.x*tilePx,top:c.y*tilePx,width:w,height:w,transformStyle:'preserve-3d'}}>
    {src&&<img src={src} alt="" draggable={false} referrerPolicy="no-referrer" className="absolute inset-[10%] w-[80%] h-[80%] object-contain" style={{filter:'grayscale(1) brightness(.55)',opacity:.55,transform:'translateZ(.4px) rotate(72deg)'}}/>}
    <span className="absolute left-1/2 top-1/2 flex items-center justify-center rounded-full border border-white/50 bg-[#0B0E14]/85 text-[#E5E7EB]" style={{width:mark,height:mark,transform:`translate(-50%,-50%) translateZ(2px) rotateX(${-tiltDeg}deg)`}}><Skull style={{width:mark*.62,height:mark*.62}}/></span>
  </span>;
}

const dilate = (rim: number) => {
  // Grow the black silhouette by `rim` px in steps small enough to leave no gaps.
  const h = (rim / 2).toFixed(2);
  const pass = `drop-shadow(${h}px 0 0 #000) drop-shadow(-${h}px 0 0 #000) drop-shadow(0 ${h}px 0 #000) drop-shadow(0 -${h}px 0 #000)`;
  return pass + ' ' + pass;
};
/** Silhouette → stained wood: black, grown into a rim, then tinted brown and stained. */
const WOOD_FILTER = (shade: number, stain: WoodStain, rim: number) =>
  `brightness(0) ${dilate(rim)} invert(0.42) sepia(1) saturate(${stain === 'enemy' ? 4 : 1.9}) hue-rotate(${WOOD_STAIN_HUE[stain] - 6}deg) brightness(${(shade * (stain === 'enemy' ? 0.95 : 1.2)).toFixed(2)})`;

/**
 * A wooden playing piece: stacked silhouettes of the art (or a disc when the
 * unit has no art), grown by a rim and stained by side, form the wood; the art
 * sits on the top face inside the rim. Needs a preserve-3d parent; with no
 * perspective it reads as a flat token.
 */
export function WoodenTokenPiece({src,name,color,stain,rim,thickness,isActive,isTarget,isDying}:{
  src?:string;name:string;color?:string;stain:WoodStain;rim:number;thickness:number;isActive:boolean;isTarget:boolean;isDying:boolean;
}) {
  const layers = Math.max(3, Math.min(10, Math.round(thickness / 1.5)));
  const step = thickness / layers;
  const fit = 'absolute inset-[8%] w-[84%] h-[84%] object-contain pointer-events-none select-none';
  const glow = isActive ? 'rgba(229,184,92,0.95)' : 'rgba(243,244,246,0.9)';
  const disc = (shade: number) => `hsl(${WOOD_STAIN_DISC_HUE[stain]} 40% ${Math.round(18 + 22 * shade)}%)`;
  const wood = (z: number, shade: number, key: string|number) => src
    ? <img key={key} src={src} alt="" aria-hidden="true" draggable={false} referrerPolicy="no-referrer" className={fit} style={{transform:`translateZ(${z.toFixed(2)}px)`, filter: WOOD_FILTER(shade, stain, rim)}}/>
    : <span key={key} aria-hidden="true" className="absolute inset-[4%] rounded-full pointer-events-none" style={{transform:`translateZ(${z.toFixed(2)}px)`, backgroundColor: disc(shade)}}/>;
  const sides = Array.from({length: layers}, (_, i) => wood(i * step, 0.36 + 0.16 * (i / Math.max(1, layers - 1)), i));
  return <>
    {/* Contact shadow on the paper */}
    {src
      ? <img src={src} alt="" aria-hidden="true" draggable={false} referrerPolicy="no-referrer" className={fit} style={{transform:'translate(6%,8%) translateZ(0.2px)',filter:`brightness(0) ${dilate(rim)} blur(2px)`,opacity:0.5}}/>
      : <span aria-hidden="true" className="absolute inset-[4%] rounded-full pointer-events-none bg-black/50 blur-[2px]" style={{transform:'translate(6%,8%) translateZ(0.2px)'}}/>}
    {sides}
    {/* Top face: the rim of stained wood around the art */}
    {wood(thickness, 0.66, 'top')}
    <span className="absolute inset-0 pointer-events-none" style={{transform:`translateZ(${thickness + 0.3}px)`, opacity: isDying ? 0.6 : undefined}}>
      {src
        ? <img src={src} alt={name} draggable={false} referrerPolicy="no-referrer" className={fit}
            style={{filter:`drop-shadow(0 0 .7px #0B0E14) drop-shadow(0 0 .7px #0B0E14) ${isActive||isTarget?`drop-shadow(0 0 1.5px ${glow}) `:''}${isDying?'grayscale(1)':'contrast(1.08) saturate(1.12)'}`}}/>
        : <span style={{backgroundColor: color, boxShadow: isActive||isTarget?`0 0 6px ${glow}`:undefined, filter: isDying?'grayscale(1)':undefined}}
            className="absolute inset-[14%] rounded-full flex items-center justify-center text-[10px] font-bold text-[#11141B] pointer-events-none">
            {getCharacterInitials(name)}
          </span>}
    </span>
  </>;
}
