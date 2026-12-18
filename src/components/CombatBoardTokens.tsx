import {motionFrames,type RouteMotion} from '../lib/rules/integration/movementPresentation';
import {mapTokenDetail} from '../lib/rules/integration/battleMapPresentation';
import {isAirborne} from '../lib/rules/combat/groundContact';
import React, { useMemo,useLayoutEffect,useRef } from 'react';
import type { Combatant } from '../types/pf2e';
import { hasCondition, footprintWidth } from '../lib/combatEngine';
import { formatEnemyHpStatus, formatEnemyAcLabel, getEnemyWoundStatus } from '../lib/enemyIntel';
import { getCharacterInitials, useTransparentTokenSrc } from '../lib/portraitRenderer';
import { getCombatantConditionSummary } from '../lib/conditionBadges';
import { PersistentDamageIcon, StatModifierIcon } from './CombatVfxLayer';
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
  const condSummary = useMemo(() => getCombatantConditionSummary(c, flanked), [c, flanked]);
  const detail=mapTokenDetail(tilePx,isActive||isTarget,highRules);
  const debuffs=condSummary.statBadges.filter(b=>b.polarity==='debuff');
  const debuffBadges=debuffs.slice(0,Math.max(0,detail.badgeLimit-Math.min(1,condSummary.persistentDamages.length)));
  const moreBadges=condSummary.persistentDamages.length+debuffs.length-Math.min(1,condSummary.persistentDamages.length)-debuffBadges.length;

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

  const baseRingColor = isSpellTargetable
    ? spellTargetTone === 'ally'
      ? '#62C38E'
      : '#F5C563'
    : isActive
    ? '#E5B85C'
    : isTarget
    ? '#F3F4F6'
    : isCompanionUnit
    ? '#60A5FA'
    : c.side === 'pc'
    ? '#62C38E'
    : '#E26A66';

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

      {/* Active Turn Painterly Compass Spotlight & Casting Channel Ring */}
      {isActive && richVfx && (
        <span
          aria-hidden="true"
          className="absolute -inset-2 rounded-full pointer-events-none vfx-active-spotlight"
          style={{
            background: isCasting
              ? 'radial-gradient(circle, rgba(167,139,250,0.32) 0%, rgba(229,184,92,0.16) 52%, rgba(0,0,0,0) 74%)'
              : 'radial-gradient(circle, rgba(229,184,92,0.28) 0%, rgba(212,162,76,0.12) 52%, rgba(0,0,0,0) 74%)',
          }}
        />
      )}
      {isActive && richVfx && (
        <span
          aria-hidden="true"
          className={`absolute -inset-1 rounded-full border border-dashed pointer-events-none vfx-compass-spin ${
            isCasting ? 'border-[#C4B5FD]/85' : 'border-[#E5B85C]/65'
          }`}
        />
      )}

      {c.burrowDepthFt&&<span title="Underground — no exterior space" className="absolute right-0 bottom-[14%] z-20 rounded-full bg-[#473725] border border-[#CBA273] px-1 text-[9px] font-bold text-white pointer-events-none">↓</span>}
      {airborne&&<span title="Airborne — not touching the ground" className="absolute right-0 bottom-[14%] z-20 rounded-full bg-[#102B3A] border border-[#67E8F9] px-1 text-[9px] font-bold text-[#CFFAFE] pointer-events-none">↑</span>}

      {/* Compact Stat Debuff & Persistent Damage Icon Strip Above Token */}
      {tilePx >= 24 && (condSummary.persistentDamages.length > 0 || debuffBadges.length > 0) && (
        <div className="absolute -top-4 left-1/2 -translate-x-1/2 flex items-center gap-0.5 whitespace-nowrap pointer-events-none z-20">
          {condSummary.persistentDamages.slice(0, 1).map((pd) => (
            <PersistentDamageIcon key={pd.id} item={pd} compact />
          ))}
          {debuffBadges.map((b) => (
            <StatModifierIcon key={b.id} item={b} compact />
          ))}
          {moreBadges>0&&detail.showOverflow&&<span className="rounded bg-black/85 px-0.5 text-[8px] text-white/85">+{moreBadges}</span>}
        </div>
      )}

      {/* Slim HP Bar Along Base */}
      {tilePx >= 22 && !isMountedRider && (hpPct<100||detail.showFullHealth) && (
        <div className="absolute -bottom-[2px] left-[10%] right-[10%] h-[4px] rounded-full bg-black/85 overflow-hidden border border-black/70 pointer-events-none">
          <div
            className={`h-full ${
              isCompanionUnit
                ? 'bg-[#60A5FA]'
                : c.side === 'pc'
                ? 'bg-[#62C38E]'
                : 'bg-[#E26A66]'
            }`}
            style={{ width: `${hpPct}%` }}
          />
        </div>
      )}

      {roleTag && detail.showRole && (
        <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 text-[7px] font-mono bg-[#11141B]/95 text-[#E5B85C] border border-[#E5B85C]/60 px-1 rounded leading-tight pointer-events-none">
          {roleTag}
        </span>
      )}
      </span>
    </button>
  );
};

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
            style={{filter:`${isActive||isTarget?`drop-shadow(0 0 2.5px ${glow}) `:''}${isDying?'grayscale(1)':''}`||undefined}}/>
        : <span style={{backgroundColor: color, boxShadow: isActive||isTarget?`0 0 6px ${glow}`:undefined, filter: isDying?'grayscale(1)':undefined}}
            className="absolute inset-[14%] rounded-full flex items-center justify-center text-[10px] font-bold text-[#11141B] pointer-events-none">
            {getCharacterInitials(name)}
          </span>}
    </span>
  </>;
}
