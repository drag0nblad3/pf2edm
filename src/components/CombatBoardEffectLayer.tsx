import { useMemo } from 'react';
import type { BoardEffectArea } from '../lib/rules/integration/boardEffectPreview';
import { mapAreaGeometry } from '../lib/rules/integration/mapOverlayGeometry';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

interface ZoneStyle {
  readonly stroke: string;
  readonly fill: string;
  readonly glow: string;
}

function resolveEffectZoneStyle(area: BoardEffectArea): ZoneStyle {
  const label = area.label.toLowerCase();
  if (/(fire|flame|burn|wall of fire|ember|magma|lava)/.test(label)) {
    return { stroke: '#FB923C', fill: '#F97316', glow: 'rgba(251, 146, 60, 0.28)' };
  }
  if (/(frost|cold|ice|sleet|chill|snow|blizzard)/.test(label)) {
    return { stroke: '#38BDF8', fill: '#0EA5E9', glow: 'rgba(56, 189, 248, 0.24)' };
  }
  if (/(lightn|shock|storm|thunder|spark|electric)/.test(label)) {
    return { stroke: '#60A5FA', fill: '#3B82F6', glow: 'rgba(96, 165, 250, 0.26)' };
  }
  if (/(acid|poison|venom|miasma|cloud|fog|mist|spore|grease|web)/.test(label)) {
    return { stroke: '#34D399', fill: '#10B981', glow: 'rgba(52, 211, 153, 0.22)' };
  }
  if (/(bless|sanctuary|light|consecrat|heal|courage|banner|inspire|hero|aura of life|protection|vital)/.test(label)) {
    return { stroke: '#E5B85C', fill: '#D4A24C', glow: 'rgba(229, 184, 92, 0.26)' };
  }
  if (/(darkness|shadow|void|bane|fear|dread|despair|necrot|curse|shroud)/.test(label)) {
    return { stroke: '#A855F7', fill: '#7E22CE', glow: 'rgba(168, 85, 247, 0.26)' };
  }
  if (area.kind === 'aura') {
    return { stroke: '#C4B5FD', fill: '#8B5CF6', glow: 'rgba(196, 181, 253, 0.22)' };
  }
  return { stroke: '#818CF8', fill: '#6366F1', glow: 'rgba(129, 140, 248, 0.22)' };
}

/** Use a single shared area projection for map rendering and inspection.
 * Precompute path geometry independent of zoom; no per-cell React elements. */
export function CombatBoardEffectLayer({
  context,
  areas,
  richVfx = true,
}: {
  context: TacticalBoardViewContext;
  areas: readonly BoardEffectArea[];
  richVfx?: boolean;
}) {
  const { encounter, tilePx } = context;
  const geometry = useMemo(
    () => areas.map((area) => ({ area, style: resolveEffectZoneStyle(area), ...mapAreaGeometry(area.cells) })),
    [areas],
  );

  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 z-[8] pointer-events-none"
      width={encounter.gridWidth * tilePx}
      height={encounter.gridHeight * tilePx}
    >
      <defs>
        {geometry.map(({ area, style }, idx) => (
          <radialGradient key={`grad-${area.id}-${idx}`} id={`zone-glow-${idx}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={style.fill} stopOpacity={richVfx ? 0.2 : 0.1} />
            <stop offset="70%" stopColor={style.fill} stopOpacity={richVfx ? 0.08 : 0.04} />
            <stop offset="100%" stopColor={style.fill} stopOpacity={0} />
          </radialGradient>
        ))}
      </defs>
      {geometry.map(({ area, style, boundary, fill }, idx) => {
        const focused =
          context.mapLayerMode === 'rules_high' ||
          (area.kind === 'aura' &&
            (area.id.startsWith((context.activeCombatant?.id ?? '') + ':') ||
              area.id.startsWith((context.selectedTarget?.id ?? '') + ':')));
        const detailed = focused && !context.mapPresentation.aiming;
        const radiusPx = Math.max(tilePx * 0.9, (area.radiusFt / 5) * tilePx);
        return (
          <g key={area.id}>
            {richVfx && !context.mapPresentation.aiming && (
              <circle
                cx={(area.origin.x + 0.5) * tilePx}
                cy={(area.origin.y + 0.5) * tilePx}
                r={radiusPx}
                fill={`url(#zone-glow-${idx})`}
                className="vfx-zone-breathe"
              />
            )}
            <g transform={'scale(' + tilePx + ')'}>
              {detailed && <path d={fill} fill={style.fill} opacity={richVfx ? '.11' : '.065'} />}
              <path
                d={boundary}
                vectorEffect="non-scaling-stroke"
                stroke={style.stroke}
                strokeWidth={detailed ? '1.85' : '1.4'}
                strokeDasharray="5 3.5"
                fill="none"
                className={richVfx ? 'vfx-zone-march' : undefined}
                opacity={context.mapPresentation.aiming ? 0.35 : focused ? 0.88 : 0.52}
              />
            </g>
            {detailed && context.mapLayerMode === 'rules_high' && tilePx >= 26 && (
              <text
                style={{transform:'rotate(var(--face,0deg))',transformBox:'fill-box',transformOrigin:'center'}}
                x={(area.origin.x + 0.5) * tilePx}
                y={Math.max(11, area.origin.y * tilePx - 4)}
                textAnchor="middle"
                fill={style.stroke}
                fontWeight="600"
                fontSize={Math.max(9, tilePx * 0.24)}
                stroke="#11141B"
                strokeWidth="3"
                paintOrder="stroke"
              >
                {area.label} {area.radiusFt} ft{area.duration ? ' · ' + area.duration : ''}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
