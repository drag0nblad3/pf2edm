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
import { useInspect } from './InspectOverlay';

export type CombatVfxKind =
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

export function vfxColorForDamageType(damageType?: string): { primary: string; secondary: string } {
  const dt = (damageType ?? '').toLowerCase();
  if (dt.includes('fire')) return { primary: '#FB923C', secondary: '#FDE047' };
  if (dt.includes('cold') || dt.includes('ice')) return { primary: '#38BDF8', secondary: '#E0F2FE' };
  if (dt.includes('electr') || dt.includes('lightning')) return { primary: '#60A5FA', secondary: '#FEF08A' };
  if (dt.includes('acid') || dt.includes('poison')) return { primary: '#84CC16', secondary: '#DCFCE7' };
  if (dt.includes('force') || dt.includes('arcane')) return { primary: '#A78BFA', secondary: '#EDE9FE' };
  if (dt.includes('spirit') || dt.includes('vitality') || dt.includes('radiant')) return { primary: '#F5C563', secondary: '#FEF9C3' };
  if (dt.includes('mental') || dt.includes('void')) return { primary: '#C084FC', secondary: '#F3E8FF' };
  if (dt.includes('bleed')) return { primary: '#F87171', secondary: '#FCA5A5' };
  return { primary: '#F5C563', secondary: '#FFFFFF' };
}

interface CombatVfxLayerProps {
  effects: CombatVfxEvent[];
  tilePx: number;
  gridWidth: number;
  gridHeight: number;
}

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

      {effects.map((fx) => {
        const x1 = (fx.fromX + 0.5) * tilePx;
        const y1 = (fx.fromY + 0.5) * tilePx;
        const x2 = (fx.toX + 0.5) * tilePx;
        const y2 = (fx.toY + 0.5) * tilePx;
        const angleDeg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
        const distPx = Math.hypot(x2 - x1, y2 - y1);
        const rBase = Math.max(tilePx * 0.55, 16);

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

        // debuff_pulse / persistent_tick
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
