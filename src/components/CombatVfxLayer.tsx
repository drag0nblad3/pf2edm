import React from 'react';
import {
  AlertTriangle,
  Crosshair,
  Droplets,
  Eye,
  Flame,
  Heart,
  Shield,
  ShieldAlert,
  Skull,
  Snowflake,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { DegreeOfSuccess } from '../types/pf2e';
import { PersistentDamageBadge, StatBadgeItem, modTypeLetter } from '../lib/conditionBadges';
import {
  AttackVfxCell,
  AttackVfxTier,
  DefenseOverlayItem,
  VfxDamageType,
  normalizeDamageType,
  resolveAttackVfxTier,
  saveDegreeOverlayMeta,
} from '../lib/rules/combat/attackVfx';
import { useInspect } from './InspectOverlay';

export type CombatVfxKind =
  | 'damage_icons'
  | 'save_badge'
  | 'defense_badge'
  | 'slash'
  | 'crit_slash'
  | 'miss_slash'
  | 'arrow'
  | 'spell_bolt'
  | 'spell_burst'
  | 'spell_cone'
  | 'spell_line'
  | 'heal_aura'
  | 'buff_aura'
  | 'debuff_pulse'
  | 'shield_ward'
  | 'shockwave'
  | 'persistent_tick'
  | 'move_trail';

export interface CombatVfxEvent {
  id: string;
  kind: CombatVfxKind;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  secondaryColor?: string;
  radiusFt?: number;
  label?: string;
  damageType?: string;
  affectedCells?: AttackVfxCell[];
  animationMode?: 'fade' | 'shrink';
  isCrit?: boolean;
  diceCount?: number;
  saveDegree?: DegreeOfSuccess;
  saveType?: 'fortitude' | 'reflex' | 'will';
  defenseItems?: DefenseOverlayItem[];
}

export interface CombatResultBanner {
  id: string;
  actorName: string;
  actionName: string;
  headline: string;
  highlightValue?: string;
  detail: string;
  tone: 'crit' | 'hit' | 'miss' | 'heal' | 'debuff' | 'buff' | 'info';
  degree?: DegreeOfSuccess;
}

const DAMAGE_TYPE_PALETTE: Record<VfxDamageType, { primary: string; secondary: string }> = {
  slashing: { primary: '#F5C563', secondary: '#FEF3C7' },
  piercing: { primary: '#CBD5E1', secondary: '#F8FAFC' },
  bludgeoning: { primary: '#E59A3E', secondary: '#FEF3C7' },
  fire: { primary: '#FB923C', secondary: '#FEF08A' },
  cold: { primary: '#38BDF8', secondary: '#E0F2FE' },
  electricity: { primary: '#60A5FA', secondary: '#FEF08A' },
  acid: { primary: '#84CC16', secondary: '#ECFCCB' },
  poison: { primary: '#22C55E', secondary: '#BBF7D0' },
  sonic: { primary: '#2DD4BF', secondary: '#CCFBF1' },
  force: { primary: '#A78BFA', secondary: '#EDE9FE' },
  mental: { primary: '#E879F9', secondary: '#FAE8FF' },
  vitality: { primary: '#FACC15', secondary: '#FEF9C3' },
  void: { primary: '#A855F7', secondary: '#F3E8FF' },
  spirit: { primary: '#F5C563', secondary: '#FFFBEB' },
  bleed: { primary: '#EF4444', secondary: '#FCA5A5' },
};

export function vfxColorForDamageType(damageType?: string): { primary: string; secondary: string } {
  return DAMAGE_TYPE_PALETTE[normalizeDamageType(damageType)];
}

const DamageTypeSvgGlyph: React.FC<{
  type: VfxDamageType;
  primary: string;
  secondary: string;
}> = ({ type, primary, secondary }) => {
  switch (type) {
    case 'slashing':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M -7 7 C -3 1, 2 -4, 8 -8 C 5 -2, 0 3, -5 8 Z"
            fill={secondary}
            stroke={primary}
            strokeWidth={1.35}
          />
          <path d="M -8 2 Q -1 -3 5 -8" fill="none" stroke={primary} strokeWidth={1.5} opacity={0.9} />
          <path d="M -2 8 Q 3 3 8 -2" fill="none" stroke={primary} strokeWidth={1.35} opacity={0.85} />
        </g>
      );
    case 'piercing':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <line x1={-7.5} y1={7.5} x2={3.5} y2={-3.5} stroke={primary} strokeWidth={2.2} />
          <polygon points="8.5,-8.5 1,-5.5 5.5,-1" fill={secondary} stroke={primary} strokeWidth={1.1} />
          <path d="M -8 4.5 L -4.5 4.5 L -4.5 8" fill="none" stroke={secondary} strokeWidth={1.4} />
        </g>
      );
    case 'bludgeoning':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <polygon
            points="0,-9 2.4,-3.2 8.5,-4.5 4.2,0.5 8.2,6.2 1.8,4 -1.5,9 -3.2,3 -8.8,3.8 -4.2,-1.2 -7.8,-6.5 -2,-3.6"
            fill={primary}
            stroke={secondary}
            strokeWidth={1.15}
          />
          <circle cx={0} cy={0} r={2.3} fill={secondary} />
        </g>
      );
    case 'fire':
      return (
        <g strokeLinejoin="round">
          <path
            d="M 0 -9.5 C 4 -5.2, 7.5 -1.6, 6.8 3.2 C 6.2 7, 3.2 9.2, 0 9.2 C -3.4 9.2, -6.5 6.8, -6.8 2.8 C -7.1 -0.6, -4.6 -3.2, -3.4 -4.8 C -3.4 -2.8, -2.2 -1.8, -1.6 -2.6 C -2.4 -5.4, -1.4 -7.8, 0 -9.5 Z"
            fill={primary}
            stroke={secondary}
            strokeWidth={1.1}
          />
          <path
            d="M 0 -2.4 C 2.3 0.2, 3.3 2.3, 2.7 4.7 C 2.2 6.5, 1.1 7.4, 0 7.4 C -1.3 7.4, -2.6 6.2, -2.7 4.4 C -2.8 2.2, -1.6 0.2, 0 -2.4 Z"
            fill={secondary}
          />
        </g>
      );
    case 'cold':
      return (
        <g stroke={secondary} strokeWidth={1.6} strokeLinecap="round">
          <line x1={0} y1={-8.5} x2={0} y2={8.5} stroke={primary} strokeWidth={2} />
          <line x1={-7.4} y1={-4.3} x2={7.4} y2={4.3} stroke={primary} strokeWidth={2} />
          <line x1={-7.4} y1={4.3} x2={7.4} y2={-4.3} stroke={primary} strokeWidth={2} />
          <path d="M -2.2 -6.2 L 0 -4.2 L 2.2 -6.2 M -2.2 6.2 L 0 4.2 L 2.2 6.2" fill="none" />
          <path d="M -6.2 -1.5 L -3.8 -2.2 L -4.4 -4.6 M 6.2 1.5 L 3.8 2.2 L 4.4 4.6" fill="none" />
          <path d="M 4.4 -4.6 L 3.8 -2.2 L 6.2 -1.5 M -4.4 4.6 L -3.8 2.2 L -6.2 1.5" fill="none" />
          <circle cx={0} cy={0} r={2} fill={secondary} stroke="none" />
        </g>
      );
    case 'electricity':
      return (
        <polygon
          points="1.8,-9.5 -6.5,0.8 -0.6,0.8 -2.8,9.5 6.8,-1.2 0.8,-1.2"
          fill={secondary}
          stroke={primary}
          strokeWidth={1.35}
          strokeLinejoin="round"
        />
      );
    case 'acid':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M 0 -9 C 3.8 -3.6, 6.6 0.4, 6.6 3.5 C 6.6 7, 3.7 9.2, 0 9.2 C -3.7 9.2, -6.6 7, -6.6 3.5 C -6.6 0.4, -3.8 -3.6, 0 -9 Z"
            fill={primary}
            stroke={secondary}
            strokeWidth={1.2}
          />
          <circle cx={-2.2} cy={3.4} r={1.6} fill={secondary} />
          <circle cx={2.3} cy={5.1} r={1.1} fill={secondary} />
          <circle cx={1.4} cy={1.4} r={0.9} fill={secondary} />
        </g>
      );
    case 'poison':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M 0 -8.5 C 4.8 -8.5, 7.6 -5, 7.6 -1 C 7.6 1.8, 6.1 4, 4.4 5 L 4.4 8 L -4.4 8 L -4.4 5 C -6.1 4, -7.6 1.8, -7.6 -1 C -7.6 -5, -4.8 -8.5, 0 -8.5 Z"
            fill={primary}
            stroke={secondary}
            strokeWidth={1.15}
          />
          <circle cx={-2.8} cy={-1} r={1.7} fill="#0B0F19" />
          <circle cx={2.8} cy={-1} r={1.7} fill="#0B0F19" />
          <line x1={-1.6} y1={5.2} x2={-1.6} y2={7.5} stroke="#0B0F19" strokeWidth={1.2} />
          <line x1={1.6} y1={5.2} x2={1.6} y2={7.5} stroke="#0B0F19" strokeWidth={1.2} />
        </g>
      );
    case 'sonic':
      return (
        <g fill="none" strokeLinecap="round">
          <circle cx={-6.5} cy={0} r={2.2} fill={secondary} stroke={primary} strokeWidth={1.1} />
          <path d="M -2.2 -3.6 A 4.8 4.8 0 0 1 -2.2 3.6" stroke={secondary} strokeWidth={1.9} />
          <path d="M 1.4 -6.1 A 8.4 8.4 0 0 1 1.4 6.1" stroke={primary} strokeWidth={2} />
          <path d="M 5.1 -8.4 A 11.8 11.8 0 0 1 5.1 8.4" stroke={secondary} strokeWidth={1.7} />
        </g>
      );
    case 'force':
      return (
        <g strokeLinejoin="round">
          <polygon
            points="0,-9.5 2.7,-2.7 9.5,0 2.7,2.7 0,9.5 -2.7,2.7 -9.5,0 -2.7,-2.7"
            fill={primary}
            stroke={secondary}
            strokeWidth={1.25}
          />
          <polygon points="0,-4.2 1.5,-1.5 4.2,0 1.5,1.5 0,4.2 -1.5,1.5 -4.2,0 -1.5,-1.5" fill={secondary} />
        </g>
      );
    case 'mental':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M -9 0 Q 0 -7.2 9 0 Q 0 7.2 -9 0 Z"
            fill={primary}
            fillOpacity={0.35}
            stroke={secondary}
            strokeWidth={1.7}
          />
          <circle cx={0} cy={0} r={3.1} fill={primary} stroke={secondary} strokeWidth={1.2} />
          <circle cx={0} cy={0} r={1.2} fill="#0B0F19" />
          <path d="M -5.5 -6.8 Q 0 -9.5 5.5 -6.8" fill="none" stroke={primary} strokeWidth={1.5} />
        </g>
      );
    case 'vitality':
      return (
        <g strokeLinecap="round">
          <circle cx={0} cy={0} r={4} fill={secondary} stroke={primary} strokeWidth={1.4} />
          <line x1={0} y1={-9.2} x2={0} y2={-5.8} stroke={secondary} strokeWidth={1.9} />
          <line x1={0} y1={5.8} x2={0} y2={9.2} stroke={secondary} strokeWidth={1.9} />
          <line x1={-9.2} y1={0} x2={-5.8} y2={0} stroke={secondary} strokeWidth={1.9} />
          <line x1={5.8} y1={0} x2={9.2} y2={0} stroke={secondary} strokeWidth={1.9} />
          <line x1={-6.4} y1={-6.4} x2={-4.3} y2={-4.3} stroke={primary} strokeWidth={1.6} />
          <line x1={6.4} y1={6.4} x2={4.3} y2={4.3} stroke={primary} strokeWidth={1.6} />
          <line x1={6.4} y1={-6.4} x2={4.3} y2={-4.3} stroke={primary} strokeWidth={1.6} />
          <line x1={-6.4} y1={6.4} x2={-4.3} y2={4.3} stroke={primary} strokeWidth={1.6} />
        </g>
      );
    case 'void':
      return (
        <g strokeLinejoin="round">
          <path
            d="M 4.5 -7.8 A 8.4 8.4 0 1 0 4.5 7.8 A 6.2 6.2 0 1 1 4.5 -7.8 Z"
            fill={primary}
            stroke={secondary}
            strokeWidth={1.25}
          />
          <circle cx={3.6} cy={0} r={1.8} fill={secondary} />
        </g>
      );
    case 'spirit':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx={0} cy={-5.6} rx={5.6} ry={2.1} fill="none" stroke={secondary} strokeWidth={1.6} />
          <polygon
            points="0,-2.6 2.2,1.2 7.2,2.2 2.2,4.2 0,9.2 -2.2,4.2 -7.2,2.2 -2.2,1.2"
            fill={primary}
            stroke={secondary}
            strokeWidth={1.15}
          />
        </g>
      );
    case 'bleed':
      return (
        <g strokeLinejoin="round">
          <path
            d="M -2.2 -8.8 C 1.2 -3.6, 3.4 0.2, 3.4 3.2 C 3.4 6.5, 0.9 8.8, -2.2 8.8 C -5.3 8.8, -7.8 6.5, -7.8 3.2 C -7.8 0.2, -5.6 -3.6, -2.2 -8.8 Z"
            fill={primary}
            stroke={secondary}
            strokeWidth={1.15}
          />
          <path
            d="M 5.4 -2.4 C 7.2 0.4, 8.4 2.4, 8.4 4.1 C 8.4 5.9, 7.1 7.2, 5.4 7.2 C 3.7 7.2, 2.4 5.9, 2.4 4.1 C 2.4 2.4, 3.6 0.4, 5.4 -2.4 Z"
            fill={primary}
            stroke={secondary}
            strokeWidth={1}
          />
        </g>
      );
  }
};

interface CombatVfxLayerProps {
  effects: CombatVfxEvent[];
  tilePx: number;
  gridWidth: number;
  gridHeight: number;
}

const DAMAGE_ICON_KINDS = new Set<CombatVfxKind>([
  'damage_icons',
  'slash',
  'crit_slash',
  'arrow',
  'spell_bolt',
  'spell_burst',
  'spell_cone',
  'spell_line',
  'persistent_tick',
]);

export const CombatVfxLayer: React.FC<CombatVfxLayerProps> = ({
  effects,
  tilePx,
  gridWidth,
  gridHeight,
}) => {
  if (effects.length === 0) return null;
  const width = gridWidth * tilePx;
  const height = gridHeight * tilePx;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="absolute inset-0 z-40 pointer-events-none overflow-visible"
    >
      <defs>
        <filter id="vfx-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {[...effects]
        .sort((a, b) => {
          const aOverlay = a.kind === 'save_badge' || a.kind === 'defense_badge' ? 1 : 0;
          const bOverlay = b.kind === 'save_badge' || b.kind === 'defense_badge' ? 1 : 0;
          return aOverlay - bOverlay;
        })
        .map((fx) => {
        const x1 = (fx.fromX + 0.5) * tilePx;
        const y1 = (fx.fromY + 0.5) * tilePx;
        const x2 = (fx.toX + 0.5) * tilePx;
        const y2 = (fx.toY + 0.5) * tilePx;
        const angleDeg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
        const distPx = Math.hypot(x2 - x1, y2 - y1);
        const rBase = Math.max(tilePx * 0.55, 16);

        if (fx.kind === 'save_badge' && fx.saveDegree) {
          const meta = saveDegreeOverlayMeta(fx.saveDegree);
          const savePrefix =
            fx.saveType === 'fortitude'
              ? 'FORT '
              : fx.saveType === 'reflex'
              ? 'REF '
              : fx.saveType === 'will'
              ? 'WILL '
              : '';
          const textLabel = `${savePrefix}${meta.shortLabel}`;
          const badgeScale = Math.max(0.78, Math.min(1.38, tilePx / 46));
          const pillW = Math.max(54, textLabel.length * 5.6 + 18);
          const pillH = 16;
          const anchorY = y2 - tilePx * 0.44;
          const delayMs = fx.affectedCells?.[0]?.delayMs ?? 0;
          const delayStyle =
            delayMs > 0 ? ({ animationDelay: `${delayMs}ms` } as React.CSSProperties) : undefined;
          return (
            <g key={fx.id} transform={`translate(${x2}, ${anchorY})`}>
              <g className="vfx-overlay-pop" style={delayStyle}>
                <g transform={`scale(${badgeScale})`}>
                  <rect
                    x={-pillW / 2}
                    y={-pillH / 2}
                    width={pillW}
                    height={pillH}
                    rx={4}
                    fill={meta.bg}
                    stroke={meta.color}
                    strokeWidth={1.5}
                  />
                  {/* Save degree glyph on left edge */}
                  <g transform={`translate(${-pillW / 2 + 8}, 0)`}>
                    {fx.saveDegree === 'criticalSuccess' && (
                      <path
                        d="M -3.5 0.3 L -1.2 2.7 L 3.8 -2.6 M -1.2 0.3 L 1.1 2.7 L 5.6 -2.2"
                        fill="none"
                        stroke={meta.color}
                        strokeWidth={1.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {fx.saveDegree === 'success' && (
                      <path
                        d="M -3 0.2 L -0.7 2.6 L 3.5 -2.5"
                        fill="none"
                        stroke={meta.color}
                        strokeWidth={1.65}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {fx.saveDegree === 'failure' && (
                      <path
                        d="M -2.6 -2.6 L 2.6 2.6 M 2.6 -2.6 L -2.6 2.6"
                        fill="none"
                        stroke={meta.color}
                        strokeWidth={1.65}
                        strokeLinecap="round"
                      />
                    )}
                    {fx.saveDegree === 'criticalFailure' && (
                      <g fill={meta.color}>
                        <rect x={-2.3} y={-4.2} width={1.6} height={5.2} rx={0.7} />
                        <circle cx={-1.5} cy={3} r={1} />
                        <rect x={0.9} y={-4.2} width={1.6} height={5.2} rx={0.7} />
                        <circle cx={1.7} cy={3} r={1} />
                      </g>
                    )}
                  </g>
                  <text
                    x={5}
                    y={0.8}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={meta.text}
                    fontSize={8.2}
                    fontWeight={800}
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    letterSpacing="0.04em"
                  >
                    {textLabel}
                  </text>
                </g>
              </g>
            </g>
          );
        }

        if (fx.kind === 'defense_badge' && fx.defenseItems && fx.defenseItems.length > 0) {
          const badgeScale = Math.max(0.78, Math.min(1.38, tilePx / 46));
          const anchorY = y2 + tilePx * 0.44;
          return (
            <g key={fx.id} transform={`translate(${x2}, ${anchorY})`}>
              <g className="vfx-overlay-pop">
                <g transform={`scale(${badgeScale})`}>
                  {fx.defenseItems.map((item, idx) => {
                    const rowY = idx * 18;
                    const style =
                      item.kind === 'weakness'
                        ? { stroke: '#FB923C', bg: 'rgba(54, 16, 10, 0.94)', text: '#FFEDD5' }
                        : item.kind === 'resistance'
                        ? { stroke: '#60A5FA', bg: 'rgba(10, 25, 48, 0.94)', text: '#DBEAFE' }
                        : { stroke: '#C084FC', bg: 'rgba(30, 16, 48, 0.94)', text: '#F3E8FF' };
                    const pillW = Math.max(54, item.label.length * 5.8 + 18);
                    const pillH = 16;
                    return (
                      <g key={`${fx.id}-def-${item.kind}-${idx}`} transform={`translate(0, ${rowY})`}>
                        <rect
                          x={-pillW / 2}
                          y={-pillH / 2}
                          width={pillW}
                          height={pillH}
                          rx={4}
                          fill={style.bg}
                          stroke={style.stroke}
                          strokeWidth={1.5}
                        />
                        <g transform={`translate(${-pillW / 2 + 8}, 0)`}>
                          {item.kind === 'weakness' && (
                            <path
                              d="M -3 2.2 L 0 -1.2 L 3 2.2 M -3 -0.8 L 0 -4.2 L 3 -0.8"
                              fill="none"
                              stroke={style.stroke}
                              strokeWidth={1.55}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}
                          {item.kind === 'resistance' && (
                            <path
                              d="M 0 -4.2 L 3.4 -2.4 L 3.4 0.8 C 3.4 2.7 1.8 4 0 4.6 C -1.8 4 -3.4 2.7 -3.4 0.8 L -3.4 -2.4 Z"
                              fill={style.stroke}
                              fillOpacity={0.28}
                              stroke={style.stroke}
                              strokeWidth={1.35}
                              strokeLinejoin="round"
                            />
                          )}
                          {item.kind === 'immunity' && (
                            <g stroke={style.stroke} strokeWidth={1.45} fill="none">
                              <circle cx={0} cy={0} r={3.6} />
                              <line x1={-2.5} y1={-2.5} x2={2.5} y2={2.5} />
                            </g>
                          )}
                        </g>
                        <text
                          x={5}
                          y={0.8}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill={style.text}
                          fontSize={8.2}
                          fontWeight={800}
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                          letterSpacing="0.04em"
                        >
                          {item.label}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </g>
            </g>
          );
        }

        const useDamageIcons =
          fx.kind === 'damage_icons' ||
          fx.kind === 'persistent_tick' ||
          (DAMAGE_ICON_KINDS.has(fx.kind) && (Boolean(fx.damageType) || Boolean(fx.affectedCells?.length)));

        if (useDamageIcons) {
          const normType = normalizeDamageType(fx.damageType);
          const palette = vfxColorForDamageType(normType);
          const primary = fx.damageType ? palette.primary : fx.color || palette.primary;
          const secondary = fx.damageType ? palette.secondary : fx.secondaryColor || palette.secondary;
          const mode: 'fade' | 'shrink' =
            fx.animationMode ?? (fx.kind === 'persistent_tick' ? 'shrink' : 'fade');
          const isCrit = fx.isCrit ?? fx.kind === 'crit_slash';
          const tier: AttackVfxTier = resolveAttackVfxTier(
            fx.diceCount ?? (isCrit ? 2 : 1)
          );
          const cells: AttackVfxCell[] =
            fx.affectedCells && fx.affectedCells.length > 0
              ? fx.affectedCells
              : [{ x: fx.toX, y: fx.toY, delayMs: 0 }];

          // 5-tier scale & flair progression:
          // T1 (1 die): compact | T2 (2-3): solid | T3 (4-6): large + flash + shock ring
          // T4 (7-11): full-square + flash + tight shake | T5 (12+): oversized + starburst + double rings + heavy shake
          const medallionFactor: Record<AttackVfxTier, number> = {
            1: 0.25,
            2: 0.34,
            3: 0.41,
            4: 0.47,
            5: 0.54,
          };
          const glyphFactor: Record<AttackVfxTier, number> = {
            1: 0.24,
            2: 0.33,
            3: 0.4,
            4: 0.46,
            5: 0.53,
          };
          const iconScale = Math.max(0.55, Math.min(2.6, (tilePx * glyphFactor[tier]) / 10));
          const medallionR = tilePx * medallionFactor[tier];
          const tilePad = tier >= 5 ? -tilePx * 0.03 : tier >= 4 ? tilePx * 0.01 : tilePx * 0.06;
          const animClass =
            mode === 'shrink'
              ? 'vfx-icon-pop-shrink'
              : tier >= 5
              ? 'vfx-icon-pop-fade-massive'
              : isCrit || tier >= 4
              ? 'vfx-icon-pop-fade-crit'
              : 'vfx-icon-pop-fade';
          const shakeClass =
            tier >= 5 ? 'vfx-icon-shake-heavy' : tier >= 4 ? 'vfx-icon-shake' : undefined;
          const borderStrokeWidth = tier >= 5 ? 3 : tier >= 4 ? 2.5 : isCrit ? 2.3 : tier >= 3 ? 2 : 1.5;

          return (
            <g key={fx.id} filter="url(#vfx-glow)">
              {cells.map((cell, idx) => {
                const cx = (cell.x + 0.5) * tilePx;
                const cy = (cell.y + 0.5) * tilePx;
                const spanPx = (cell.spanSquares ?? 1) * tilePx;
                const tileSize = Math.max(8, spanPx - tilePad * 2);
                const delayStyle =
                  cell.delayMs > 0 ? ({ animationDelay: `${cell.delayMs}ms` } as React.CSSProperties) : undefined;
                return (
                  <g key={`${fx.id}-${cell.x}-${cell.y}-${idx}`} transform={`translate(${cx}, ${cy})`}>
                    {mode === 'fade' && (
                      <rect
                        x={-tileSize / 2}
                        y={-tileSize / 2}
                        width={tileSize}
                        height={tileSize}
                        rx={Math.max(4, tilePx * (tier >= 4 ? 0.08 : 0.12))}
                        fill={primary}
                        stroke={tier >= 5 ? '#FFFFFF' : secondary}
                        strokeWidth={tier >= 5 ? 2.6 : isCrit || tier >= 4 ? 2 : 1.15}
                        className="vfx-tile-flash"
                        style={delayStyle}
                      />
                    )}
                    {tier >= 3 && (
                      <g className="vfx-impact-ring" style={delayStyle}>
                        <circle
                          cx={0}
                          cy={0}
                          r={medallionR * 1.05}
                          fill="none"
                          stroke={secondary}
                          strokeWidth={tier >= 5 ? 3 : tier >= 4 ? 2.4 : 2}
                        />
                      </g>
                    )}
                    {tier >= 5 && (
                      <g className="vfx-impact-ring-outer" style={delayStyle}>
                        <circle
                          cx={0}
                          cy={0}
                          r={medallionR * 1.14}
                          fill="none"
                          stroke="#F5C563"
                          strokeWidth={2.6}
                          strokeDasharray="6 3"
                        />
                      </g>
                    )}
                    <g className={shakeClass} style={shakeClass ? delayStyle : undefined}>
                      <g className={animClass} style={delayStyle}>
                        {tier >= 5 && (
                          <polygon
                            points={`0,${-medallionR * 1.48} ${medallionR * 0.24},${-medallionR * 0.36} ${medallionR * 1.48},0 ${medallionR * 0.24},${medallionR * 0.36} 0,${medallionR * 1.48} ${-medallionR * 0.24},${medallionR * 0.36} ${-medallionR * 1.48},0 ${-medallionR * 0.24},${-medallionR * 0.36}`}
                            fill="#FFFBEB"
                            fillOpacity={0.92}
                            stroke={primary}
                            strokeWidth={1.4}
                            className="vfx-impact-flash"
                            style={delayStyle}
                          />
                        )}
                        {isCrit && mode === 'fade' && (
                          <circle
                            cx={0}
                            cy={0}
                            r={medallionR * 1.2}
                            fill="none"
                            stroke="#F5C563"
                            strokeWidth={2.3}
                            strokeDasharray="4 2.5"
                            opacity={0.95}
                          />
                        )}
                        <circle
                          cx={0}
                          cy={0}
                          r={medallionR}
                          fill={tier >= 4 ? 'rgba(11, 15, 25, 0.86)' : 'rgba(11, 15, 25, 0.78)'}
                          stroke={isCrit || tier >= 5 ? '#F5C563' : primary}
                          strokeWidth={borderStrokeWidth}
                        />
                        <g transform={`scale(${iconScale})`}>
                          <DamageTypeSvgGlyph type={normType} primary={primary} secondary={secondary} />
                        </g>
                        {tier >= 3 && (
                          <circle
                            cx={0}
                            cy={0}
                            r={medallionR * (tier >= 5 ? 1.06 : 0.96)}
                            fill={tier >= 5 ? '#FFFFFF' : secondary}
                            fillOpacity={tier >= 5 ? 0.82 : tier >= 4 ? 0.65 : 0.5}
                            className="vfx-impact-flash"
                            style={delayStyle}
                          />
                        )}
                      </g>
                    </g>
                  </g>
                );
              })}
            </g>
          );
        }

        if (fx.kind === 'move_trail') {
          return (
            <g key={fx.id} className="vfx-fade-trail">
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={fx.color}
                strokeWidth={Math.max(2, tilePx * 0.09)}
                strokeDasharray={`${Math.max(4, tilePx * 0.18)} ${Math.max(3, tilePx * 0.14)}`}
                strokeLinecap="round"
                opacity={0.75}
              />
              <circle cx={x1} cy={y1} r={Math.max(3, tilePx * 0.11)} fill={fx.color} opacity={0.65} />
              <circle cx={x2} cy={y2} r={Math.max(4, tilePx * 0.16)} fill="none" stroke={fx.color} strokeWidth={2} opacity={0.85} />
            </g>
          );
        }

        if (fx.kind === 'slash' || fx.kind === 'crit_slash' || fx.kind === 'miss_slash') {
          const isCrit = fx.kind === 'crit_slash';
          const isMiss = fx.kind === 'miss_slash';
          const arcR = rBase * (isCrit ? 1.15 : 0.9);
          return (
            <g key={fx.id} transform={`translate(${x2}, ${y2}) rotate(${angleDeg})`} filter="url(#vfx-glow)">
              <path
                d={`M ${-arcR * 0.55} ${-arcR * 0.78} Q ${arcR * 0.75} 0 ${-arcR * 0.55} ${arcR * 0.78}`}
                fill="none"
                stroke={isMiss ? '#9CA3AF' : fx.color}
                strokeWidth={isCrit ? 5 : isMiss ? 2.5 : 3.5}
                strokeLinecap="round"
                className="vfx-slash-arc"
              />
              {isCrit && (
                <>
                  <path
                    d={`M ${-arcR * 0.7} ${arcR * 0.55} Q 0 ${-arcR * 0.65} ${arcR * 0.7} ${arcR * 0.55}`}
                    fill="none"
                    stroke={fx.secondaryColor ?? '#FFFFFF'}
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    className="vfx-slash-arc"
                  />
                  <circle
                    cx={0}
                    cy={0}
                    r={arcR * 0.95}
                    fill="none"
                    stroke={fx.color}
                    strokeWidth={3}
                    className="vfx-ring-expand"
                  />
                </>
              )}
            </g>
          );
        }

        if (fx.kind === 'arrow' || fx.kind === 'spell_bolt') {
          const isSpell = fx.kind === 'spell_bolt';
          const travelStyle = {
            ['--dx' as string]: `${x2 - x1}px`,
            ['--dy' as string]: `${y2 - y1}px`,
          } as React.CSSProperties;
          return (
            <g key={fx.id} filter="url(#vfx-glow)">
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={fx.color}
                strokeWidth={isSpell ? 4 : 2.2}
                strokeLinecap="round"
                strokeDasharray={distPx}
                className="vfx-beam-flash"
                opacity={0.75}
              />
              <g style={travelStyle} className="vfx-projectile-fly">
                <g transform={`translate(${x1}, ${y1}) rotate(${angleDeg})`}>
                  {isSpell ? (
                    <>
                      <ellipse cx={0} cy={0} rx={Math.max(8, tilePx * 0.34)} ry={Math.max(4, tilePx * 0.16)} fill={fx.color} />
                      <ellipse cx={2} cy={0} rx={Math.max(4, tilePx * 0.18)} ry={Math.max(2, tilePx * 0.09)} fill={fx.secondaryColor ?? '#FFFFFF'} />
                    </>
                  ) : (
                    <>
                      <line x1={-tilePx * 0.38} y1={0} x2={tilePx * 0.28} y2={0} stroke="#E5E7EB" strokeWidth={2.4} strokeLinecap="round" />
                      <polygon points={`${tilePx * 0.34},0 ${tilePx * 0.16},-4 ${tilePx * 0.16},4`} fill={fx.color} />
                    </>
                  )}
                </g>
              </g>
              <circle
                cx={x2}
                cy={y2}
                r={rBase * (isSpell ? 0.95 : 0.65)}
                fill="none"
                stroke={fx.color}
                strokeWidth={isSpell ? 3.5 : 2.5}
                className="vfx-impact-delayed"
              />
            </g>
          );
        }

        if (fx.kind === 'spell_burst' || fx.kind === 'shockwave') {
          const burstR = fx.radiusFt ? Math.max(tilePx * 0.9, (fx.radiusFt / 5) * tilePx) : rBase * 1.4;
          return (
            <g key={fx.id} transform={`translate(${x2}, ${y2})`} filter="url(#vfx-glow)">
              <circle cx={0} cy={0} r={burstR} fill={fx.color} fillOpacity={0.22} className="vfx-ring-expand" />
              <circle cx={0} cy={0} r={burstR} fill="none" stroke={fx.color} strokeWidth={4} className="vfx-ring-expand" />
              <circle
                cx={0}
                cy={0}
                r={burstR * 0.62}
                fill="none"
                stroke={fx.secondaryColor ?? '#FFFFFF'}
                strokeWidth={2.5}
                strokeDasharray="6 4"
                className="vfx-ring-expand"
              />
            </g>
          );
        }

        if (fx.kind === 'spell_cone') {
          const coneR = fx.radiusFt ? Math.max(tilePx * 1.4, (fx.radiusFt / 5) * tilePx) : rBase * 2.2;
          const aimRad = Math.atan2(y2 - y1, x2 - x1);
          const half = Math.PI / 4;
          const p1x = x1 + Math.cos(aimRad - half) * coneR;
          const p1y = y1 + Math.sin(aimRad - half) * coneR;
          const p2x = x1 + Math.cos(aimRad + half) * coneR;
          const p2y = y1 + Math.sin(aimRad + half) * coneR;
          const wedgePath = `M ${x1} ${y1} L ${p1x} ${p1y} A ${coneR} ${coneR} 0 0 1 ${p2x} ${p2y} Z`;
          return (
            <g key={fx.id} filter="url(#vfx-glow)" className="vfx-beam-flash">
              <path d={wedgePath} fill={fx.color} fillOpacity={0.28} stroke={fx.color} strokeWidth={3.5} />
              <path
                d={wedgePath}
                fill="none"
                stroke={fx.secondaryColor ?? '#FFFFFF'}
                strokeWidth={1.8}
                strokeDasharray="6 4"
              />
            </g>
          );
        }

        if (fx.kind === 'spell_line') {
          return (
            <g key={fx.id} filter="url(#vfx-glow)" className="vfx-beam-flash">
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={fx.color}
                strokeWidth={Math.max(8, tilePx * 0.32)}
                strokeLinecap="round"
                opacity={0.45}
              />
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={fx.secondaryColor ?? '#FFFFFF'}
                strokeWidth={Math.max(3, tilePx * 0.12)}
                strokeLinecap="round"
              />
            </g>
          );
        }

        if (fx.kind === 'heal_aura' || fx.kind === 'buff_aura') {
          const auraR = rBase * 0.92;
          return (
            <g key={fx.id} transform={`translate(${x2}, ${y2})`} filter="url(#vfx-glow)">
              <circle cx={0} cy={0} r={auraR} fill={fx.color} fillOpacity={0.2} className="vfx-ring-expand" />
              <circle cx={0} cy={0} r={auraR} fill="none" stroke={fx.color} strokeWidth={3} className="vfx-ring-expand" />
              {fx.kind === 'heal_aura' && (
                <g className="vfx-heal-rise">
                  <path
                    d="M -6 0 H 6 M 0 -6 V 6"
                    stroke="#A7F3D0"
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                </g>
              )}
            </g>
          );
        }

        if (fx.kind === 'shield_ward') {
          const sR = rBase * 0.85;
          return (
            <g key={fx.id} transform={`translate(${x2}, ${y2})`} filter="url(#vfx-glow)">
              <polygon
                points={`0,${-sR} ${sR * 0.85},${-sR * 0.45} ${sR * 0.85},${sR * 0.45} 0,${sR} ${-sR * 0.85},${sR * 0.45} ${-sR * 0.85},${-sR * 0.45}`}
                fill={fx.color}
                fillOpacity={0.24}
                stroke={fx.secondaryColor ?? '#FEF08A'}
                strokeWidth={3}
                className="vfx-ring-expand"
              />
            </g>
          );
        }

        // debuff_pulse
        return (
          <g key={fx.id} transform={`translate(${x2}, ${y2})`} filter="url(#vfx-glow)">
            <circle cx={0} cy={0} r={rBase * 0.9} fill={fx.color} fillOpacity={0.25} className="vfx-ring-expand" />
            <circle
              cx={0}
              cy={0}
              r={rBase * 1.05}
              fill="none"
              stroke={fx.color}
              strokeWidth={3}
              strokeDasharray="4 3"
              className="vfx-ring-expand"
            />
          </g>
        );
      })}
    </svg>
  );
};

/**
 * Crisp stat icon & penalty-type badge renderer (for Target Inspector, Active PC Header, and Tokens)
 */
export const StatModifierIcon: React.FC<{ item: StatBadgeItem; compact?: boolean }> = ({
  item,
  compact = false,
}) => {
  const iconCls = compact ? 'w-2.5 h-2.5 shrink-0' : 'w-3.5 h-3.5 shrink-0';
  const renderGlyph = () => {
    switch (item.stat) {
      case 'AC':
        return item.polarity === 'debuff' ? <ShieldAlert className={iconCls} /> : <Shield className={iconCls} />;
      case 'ATK':
      case 'DMG':
        return <Swords className={iconCls} />;
      case 'SAVE':
        return <AlertTriangle className={iconCls} />;
      case 'ALL':
        return <Skull className={iconCls} />;
      case 'VIS':
        return <Eye className={iconCls} />;
      case 'ACT':
        return <Zap className={iconCls} />;
      case 'HP':
        return <Heart className={iconCls} />;
    }
  };

  const toneCls =
    item.polarity === 'debuff'
      ? 'bg-[#E26A66]/20 border-[#E26A66]/55 text-[#FCA5A5]'
      : item.polarity === 'buff'
      ? 'bg-[#62C38E]/20 border-[#62C38E]/55 text-[#86EFAC]'
      : 'bg-[#D4A24C]/20 border-[#D4A24C]/55 text-[#FDE68A]';

  const typeLetter = modTypeLetter(item.modType);
  const { longPressProps } = useInspect();
  const lp = longPressProps(() => ({
    title: `${item.stat} ${item.deltaLabel}`,
    subtitle: item.modType
      ? `${item.modType.charAt(0).toUpperCase() + item.modType.slice(1)} ${item.polarity === 'debuff' ? 'Penalty' : 'Bonus'}`
      : `Condition ${item.polarity === 'debuff' ? 'Penalty' : 'Modifier'}`,
    accent: item.polarity === 'debuff' ? 'red' : item.polarity === 'buff' ? 'green' : 'gold',
    sections: [{ heading: 'PF2e Effect', body: item.tooltip }],
  }));

  if (compact) {
    return (
      <span
        {...lp}
        title={item.tooltip}
        className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded border text-[8px] font-mono font-bold leading-none shadow-sm ${toneCls}`}
      >
        {renderGlyph()}
        <span>{item.stat === 'ALL' ? item.deltaLabel : `${item.stat}${item.deltaLabel}`}</span>
        {typeLetter && <span className="opacity-80">[{typeLetter}]</span>}
      </span>
    );
  }

  return (
    <span
      {...lp}
      title={item.tooltip}
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] font-mono leading-tight cursor-help ${toneCls}`}
    >
      {renderGlyph()}
      <span className="font-semibold">
        {item.stat} {item.deltaLabel}
      </span>
      {item.modType && (
        <span className="text-[9px] uppercase tracking-wider opacity-85">
          {item.modType === 'status' ? 'Status' : item.modType === 'circumstance' ? 'Circ' : 'Item'}
        </span>
      )}
    </span>
  );
};

export const PersistentDamageIcon: React.FC<{ item: PersistentDamageBadge; compact?: boolean }> = ({
  item,
  compact = false,
}) => {
  const dt = item.damageType.toLowerCase();
  const iconCls = compact ? 'w-2.5 h-2.5 shrink-0' : 'w-3.5 h-3.5 shrink-0';
  const { longPressProps } = useInspect();
  const lp = longPressProps(() => ({
    title: `Persistent ${item.formula} ${item.damageType}`,
    subtitle: 'Ongoing Damage Condition',
    accent: 'red',
    sections: [
      { heading: 'PF2e Remastered Rule', body: item.tooltip },
      {
        heading: 'Recovery',
        body: 'At the end of each turn, the afflicted creature takes this damage, then rolls a DC 15 flat check (d20) to end it. Assisted recovery (2 actions) lowers the DC to 10.',
      },
    ],
  }));

  const glyph = dt.includes('fire') ? (
    <Flame className={iconCls} />
  ) : dt.includes('cold') ? (
    <Snowflake className={iconCls} />
  ) : dt.includes('electr') ? (
    <Zap className={iconCls} />
  ) : dt.includes('bleed') || dt.includes('acid') || dt.includes('poison') ? (
    <Droplets className={iconCls} />
  ) : (
    <Sparkles className={iconCls} />
  );

  if (compact) {
    return (
      <span
        {...lp}
        title={item.tooltip}
        className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded border text-[8px] font-mono font-bold leading-none shadow-sm animate-pulse ${item.borderClass} ${item.colorClass}`}
      >
        {glyph}
        <span>{item.formula}</span>
      </span>
    );
  }

  return (
    <span
      {...lp}
      title={item.tooltip}
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] font-mono font-semibold leading-tight cursor-help ${item.borderClass} ${item.colorClass}`}
    >
      {glyph}
      <span>
        Persistent {item.formula} {item.damageType}
      </span>
    </span>
  );
};

export const CombatResultOverlay: React.FC<{
  banner: CombatResultBanner | null;
  onDismiss?: () => void;
}> = ({ banner, onDismiss }) => {
  if (!banner) return null;

  const toneStyles: Record<CombatResultBanner['tone'], { border: string; accent: string; badge: string }> = {
    crit: {
      border: 'border-[#F5C563]/80 bg-[#17130C]/94 shadow-[0_4px_20px_rgba(245,197,99,0.25)]',
      accent: 'text-[#F5C563]',
      badge: 'bg-[#F5C563] text-[#11141B]',
    },
    hit: {
      border: 'border-[#E26A66]/75 bg-[#191113]/94 shadow-[0_4px_18px_rgba(226,106,102,0.2)]',
      accent: 'text-[#FF8581]',
      badge: 'bg-[#E26A66] text-[#11141B]',
    },
    miss: {
      border: 'border-white/25 bg-[#121622]/94 shadow-[0_4px_16px_rgba(0,0,0,0.45)]',
      accent: 'text-[#CBD5E1]',
      badge: 'bg-white/15 text-[#F3F4F6]',
    },
    heal: {
      border: 'border-[#62C38E]/75 bg-[#0E1A16]/94 shadow-[0_4px_18px_rgba(98,195,142,0.2)]',
      accent: 'text-[#6EE7B7]',
      badge: 'bg-[#62C38E] text-[#11141B]',
    },
    debuff: {
      border: 'border-[#C084FC]/70 bg-[#171122]/94 shadow-[0_4px_18px_rgba(192,132,252,0.2)]',
      accent: 'text-[#D8B4FE]',
      badge: 'bg-[#C084FC] text-[#11141B]',
    },
    buff: {
      border: 'border-[#60A5FA]/70 bg-[#101726]/94 shadow-[0_4px_18px_rgba(96,165,250,0.2)]',
      accent: 'text-[#93C5FD]',
      badge: 'bg-[#60A5FA] text-[#11141B]',
    },
    info: {
      border: 'border-[#D4A24C]/60 bg-[#121622]/94 shadow-[0_4px_16px_rgba(0,0,0,0.45)]',
      accent: 'text-[#E5B85C]',
      badge: 'bg-[#D4A24C] text-[#11141B]',
    },
  };

  const s = toneStyles[banner.tone];

  return (
    <div
      key={banner.id}
      onClick={(e) => {
        e.stopPropagation();
        onDismiss?.();
      }}
      title="Tap to dismiss"
      className="pointer-events-auto cursor-pointer vfx-banner-pop w-full max-w-[440px]"
    >
      <div className={`rounded-lg border px-3 py-1.5 backdrop-blur-md ${s.border}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className={`font-display text-xs sm:text-sm font-extrabold leading-tight truncate ${s.accent}`}>
                {banner.headline}
              </span>
              <span className="text-[10px] text-[#9CA3AF] truncate shrink-0">
                · {banner.actorName}
              </span>
            </div>
            <div className="text-[11px] text-[#E5E7EB] leading-snug truncate">
              {banner.detail}
            </div>
          </div>
          {banner.highlightValue && (
            <span className={`px-2 py-0.5 rounded font-mono font-extrabold text-xs sm:text-sm shrink-0 tabular-nums ${s.badge}`}>
              {banner.highlightValue}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export const SpellTargetPromptIcon = Crosshair;
