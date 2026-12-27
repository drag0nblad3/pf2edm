import {
  normalizeDamageType,
  resolveAttackVfxTier,
  type VfxDamageType,
} from '../rules/combat/attackVfx';
import type { CombatVfxEvent } from '../../components/CombatVfxLayer';

export type ElementalVfxTheme =
  | 'fire'
  | 'cold'
  | 'electricity'
  | 'acid'
  | 'poison'
  | 'sonic'
  | 'force'
  | 'mental'
  | 'vitality'
  | 'void'
  | 'spirit'
  | 'bleed'
  | 'slashing'
  | 'piercing'
  | 'bludgeoning'
  | 'heal'
  | 'buff'
  | 'debuff'
  | 'ward';

export interface ThemePalette {
  readonly core: string;
  readonly glow: string;
  readonly accent: string;
  readonly ember: string;
  readonly additive: boolean;
}

export interface ImpactShakeSpec {
  readonly amplitudePx: number;
  readonly durationMs: number;
}

export interface TokenImpactCue {
  readonly kind: 'hit' | 'crit' | 'heal';
  readonly dx: number;
  readonly dy: number;
}

export interface VfxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  delay: number;
  color: string;
  coreColor: string;
  shape: 'orb' | 'spark' | 'shard' | 'bubble' | 'mote' | 'tendril';
  drag: number;
  gravity: number;
  spin: number;
  angle: number;
  additive: boolean;
}

export interface VfxRuneRing {
  x: number;
  y: number;
  maxRadius: number;
  age: number;
  life: number;
  delay: number;
  color: string;
  accent: string;
  spokes: number;
  rotationSpeed: number;
  kind: 'cast' | 'shockwave' | 'sanctuary' | 'ward';
}

export interface VfxLightningArc {
  points: ReadonlyArray<{ x: number; y: number }>;
  branches: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>>;
  age: number;
  life: number;
  delay: number;
  color: string;
  coreColor: string;
  width: number;
}

export interface VfxSlashSmear {
  cx: number;
  cy: number;
  radius: number;
  startAngle: number;
  sweepAngle: number;
  age: number;
  life: number;
  delay: number;
  color: string;
  coreColor: string;
  thickness: number;
  isCrit: boolean;
}

export interface VfxLightShaft {
  x: number;
  y: number;
  width: number;
  height: number;
  age: number;
  life: number;
  delay: number;
  color: string;
}

export interface VfxChoreographySummary {
  readonly theme: ElementalVfxTheme;
  readonly tier: number;
  readonly particleCount: number;
  readonly hasCastRune: boolean;
  readonly hasLightning: boolean;
  readonly hasSlashSmear: boolean;
  readonly hasLightShafts: boolean;
  readonly shake: ImpactShakeSpec | null;
}

const THEME_PALETTES: Record<ElementalVfxTheme, ThemePalette> = {
  fire: { core: '#FFF7ED', glow: '#FB923C', accent: '#FACC15', ember: '#EF4444', additive: true },
  cold: { core: '#F0F9FF', glow: '#38BDF8', accent: '#BAE6FD', ember: '#7DD3FC', additive: true },
  electricity: { core: '#FEFCE8', glow: '#60A5FA', accent: '#FDE047', ember: '#93C5FD', additive: true },
  acid: { core: '#F7FEE7', glow: '#84CC16', accent: '#BEF264', ember: '#4D7C0F', additive: true },
  poison: { core: '#ECFDF5', glow: '#22C55E', accent: '#86EFAC', ember: '#15803D', additive: true },
  sonic: { core: '#F0FDFA', glow: '#2DD4BF', accent: '#99F6E4', ember: '#5EEAD4', additive: true },
  force: { core: '#F5F3FF', glow: '#A78BFA', accent: '#DDD6FE', ember: '#C4B5FD', additive: true },
  mental: { core: '#FDF4FF', glow: '#E879F9', accent: '#F5D0FE', ember: '#C026D3', additive: true },
  vitality: { core: '#FEFCE8', glow: '#FACC15', accent: '#FEF08A', ember: '#6EE7B7', additive: true },
  void: { core: '#F3E8FF', glow: '#9333EA', accent: '#C084FC', ember: '#581C87', additive: false },
  spirit: { core: '#FFFBEB', glow: '#F5C563', accent: '#FDE68A', ember: '#FBBF24', additive: true },
  bleed: { core: '#FEE2E2', glow: '#EF4444', accent: '#FCA5A5', ember: '#B91C1C', additive: false },
  slashing: { core: '#FFFBEB', glow: '#F5C563', accent: '#FEF3C7', ember: '#E2E8F0', additive: true },
  piercing: { core: '#F8FAFC', glow: '#CBD5E1', accent: '#E2E8F0', ember: '#F5C563', additive: true },
  bludgeoning: { core: '#FEF3C7', glow: '#E59A3E', accent: '#FDE68A', ember: '#D6C7B2', additive: true },
  heal: { core: '#ECFDF5', glow: '#34D399', accent: '#FDE68A', ember: '#6EE7B7', additive: true },
  buff: { core: '#FFFBEB', glow: '#E5B85C', accent: '#FEF08A', ember: '#F5C563', additive: true },
  debuff: { core: '#F5F3FF', glow: '#A855F7', accent: '#D8B4FE', ember: '#7E22CE', additive: false },
  ward: { core: '#EFF6FF', glow: '#60A5FA', accent: '#DBEAFE', ember: '#E5B85C', additive: true },
};

export function resolveVfxTheme(event: Pick<CombatVfxEvent, 'kind' | 'damageType'>): ElementalVfxTheme {
  if (event.kind === 'heal_aura') return 'heal';
  if (event.kind === 'buff_aura') return 'buff';
  if (event.kind === 'debuff_pulse') return 'debuff';
  if (event.kind === 'shield_ward') return 'ward';
  if (event.damageType) return normalizeDamageType(event.damageType) as VfxDamageType;
  if (event.kind === 'slash' || event.kind === 'crit_slash' || event.kind === 'miss_slash') return 'slashing';
  if (event.kind === 'arrow') return 'piercing';
  if (event.kind === 'shockwave') return 'bludgeoning';
  if (event.kind === 'persistent_tick') return 'fire';
  return 'force';
}

export function getThemePalette(theme: ElementalVfxTheme): ThemePalette {
  return THEME_PALETTES[theme];
}

/**
 * Balanced impact camera shake: fires strictly for critical hits, heavy
 * shockwaves, and Tier 4–5 high-dice spells (7+ dice). Never triggers on
 * routine hits, misses, or when reduced motion is enabled.
 */
export function shouldTriggerImpactShake(
  event: Pick<CombatVfxEvent, 'kind' | 'isCrit' | 'diceCount'>,
  reducedMotion = false,
): ImpactShakeSpec | null {
  if (reducedMotion) return null;
  if (
    event.kind === 'save_badge' ||
    event.kind === 'defense_badge' ||
    event.kind === 'move_trail' ||
    event.kind === 'miss_slash' ||
    event.kind === 'heal_aura' ||
    event.kind === 'buff_aura' ||
    event.kind === 'shield_ward'
  ) {
    return null;
  }
  const tier = resolveAttackVfxTier(event.diceCount);
  if (event.kind === 'crit_slash' || (event.isCrit && tier >= 4)) {
    return { amplitudePx: 4.5, durationMs: 220 };
  }
  if (event.isCrit) {
    return { amplitudePx: 3.4, durationMs: 190 };
  }
  if (event.kind === 'shockwave' || tier >= 5) {
    return { amplitudePx: 4.0, durationMs: 210 };
  }
  if (tier >= 4) {
    return { amplitudePx: 2.6, durationMs: 170 };
  }
  return null;
}

/**
 * Derives a short directional recoil & rim-flash cue for a target token from an
 * incoming combat VFX event without mutating combatant state.
 */
export function deriveTokenImpactCue(
  event: Pick<CombatVfxEvent, 'kind' | 'fromX' | 'fromY' | 'toX' | 'toY' | 'isCrit'>,
): TokenImpactCue | null {
  if (
    event.kind === 'save_badge' ||
    event.kind === 'defense_badge' ||
    event.kind === 'move_trail' ||
    event.kind === 'miss_slash'
  ) {
    return null;
  }
  if (event.kind === 'heal_aura' || event.kind === 'buff_aura' || event.kind === 'shield_ward') {
    return { kind: 'heal', dx: 0, dy: -3 };
  }
  const dx = event.toX - event.fromX;
  const dy = event.toY - event.fromY;
  const len = Math.hypot(dx, dy) || 1;
  const push = event.isCrit || event.kind === 'crit_slash' ? 6 : 4;
  return {
    kind: event.isCrit || event.kind === 'crit_slash' ? 'crit' : 'hit',
    dx: Math.round((dx / len) * push * 10) / 10,
    dy: Math.round((dy / len) * push * 10) / 10,
  };
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildJaggedPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  jitterPx: number,
  segments: number,
  rand: () => number,
): Array<{ x: number; y: number }> {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const taper = Math.sin(t * Math.PI);
    const offset = (rand() - 0.5) * 2 * jitterPx * taper;
    pts.push({
      x: x1 + dx * t + nx * offset,
      y: y1 + dy * t + ny * offset,
    });
  }
  pts.push({ x: x2, y: y2 });
  return pts;
}

function particleShapeForTheme(theme: ElementalVfxTheme): VfxParticle['shape'] {
  switch (theme) {
    case 'cold':
      return 'shard';
    case 'acid':
    case 'poison':
      return 'bubble';
    case 'electricity':
    case 'slashing':
    case 'piercing':
      return 'spark';
    case 'void':
    case 'mental':
    case 'debuff':
      return 'tendril';
    case 'heal':
    case 'vitality':
    case 'spirit':
    case 'buff':
    case 'ward':
      return 'mote';
    default:
      return 'orb';
  }
}

export class CombatParticleSimulation {
  particles: VfxParticle[] = [];
  rings: VfxRuneRing[] = [];
  arcs: VfxLightningArc[] = [];
  slashes: VfxSlashSmear[] = [];
  shafts: VfxLightShaft[] = [];

  get isActive(): boolean {
    return (
      this.particles.length > 0 ||
      this.rings.length > 0 ||
      this.arcs.length > 0 ||
      this.slashes.length > 0 ||
      this.shafts.length > 0
    );
  }

  clear(): void {
    this.particles = [];
    this.rings = [];
    this.arcs = [];
    this.slashes = [];
    this.shafts = [];
  }

  ingestEvent(
    event: CombatVfxEvent,
    tilePx: number,
    options?: { reducedMotion?: boolean; seed?: number },
  ): VfxChoreographySummary {
    const reduced = Boolean(options?.reducedMotion);
    const theme = resolveVfxTheme(event);
    const palette = getThemePalette(theme);
    const tier = resolveAttackVfxTier(event.diceCount);
    const shake = shouldTriggerImpactShake(event, reduced);

    if (
      event.kind === 'save_badge' ||
      event.kind === 'defense_badge' ||
      event.kind === 'move_trail'
    ) {
      return {
        theme,
        tier,
        particleCount: 0,
        hasCastRune: false,
        hasLightning: false,
        hasSlashSmear: false,
        hasLightShafts: false,
        shake: null,
      };
    }

    const hashSeed =
      options?.seed ??
      Array.from(event.id).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 1000003, 17);
    const rand = seededRand(hashSeed);

    const fromPx = { x: (event.fromX + 0.5) * tilePx, y: (event.fromY + 0.5) * tilePx };
    const toPx = { x: (event.toX + 0.5) * tilePx, y: (event.toY + 0.5) * tilePx };
    const densityScale = reduced ? 0.3 : 1;

    let spawnedParticles = 0;
    let hasCastRune = false;
    let hasLightning = false;
    let hasSlashSmear = false;
    let hasLightShafts = false;

    const isSpellish =
      event.kind === 'spell_bolt' ||
      event.kind === 'spell_burst' ||
      event.kind === 'spell_cone' ||
      event.kind === 'spell_line' ||
      event.kind === 'heal_aura' ||
      event.kind === 'buff_aura' ||
      event.kind === 'debuff_pulse' ||
      event.kind === 'shield_ward' ||
      (event.kind === 'damage_icons' &&
        !['slashing', 'piercing', 'bludgeoning', 'bleed'].includes(theme));

    // 1. Painterly caster rune ring beneath the spellcaster
    if (isSpellish) {
      hasCastRune = true;
      this.rings.push({
        x: fromPx.x,
        y: fromPx.y,
        maxRadius: tilePx * (0.68 + tier * 0.05),
        age: 0,
        life: reduced ? 0.45 : 0.68,
        delay: 0,
        color: palette.glow,
        accent: palette.accent,
        spokes: theme === 'vitality' || theme === 'spirit' || theme === 'heal' ? 8 : 6,
        rotationSpeed: reduced ? 0 : 1.35,
        kind: event.kind === 'shield_ward' ? 'ward' : 'cast',
      });
    }

    // 2. Martial slash / cleave / pierce smears
    const isMartialSlash =
      event.kind === 'slash' ||
      event.kind === 'crit_slash' ||
      event.kind === 'miss_slash' ||
      (event.kind === 'damage_icons' && (theme === 'slashing' || theme === 'bleed'));

    if (isMartialSlash) {
      hasSlashSmear = true;
      const aimAngle = Math.atan2(toPx.y - fromPx.y, toPx.x - fromPx.x);
      const crit = event.kind === 'crit_slash' || Boolean(event.isCrit);
      const sweep = crit ? Math.PI * 1.15 : Math.PI * 0.78;
      this.slashes.push({
        cx: toPx.x,
        cy: toPx.y,
        radius: tilePx * (crit ? 0.74 : 0.56),
        startAngle: aimAngle - sweep * 0.55,
        sweepAngle: sweep,
        age: 0,
        life: crit ? 0.48 : 0.36,
        delay: 0,
        color: event.kind === 'miss_slash' ? '#94A3B8' : palette.glow,
        coreColor: palette.core,
        thickness: Math.max(3, tilePx * (crit ? 0.16 : 0.11)),
        isCrit: crit,
      });
      if (crit) {
        this.slashes.push({
          cx: toPx.x,
          cy: toPx.y,
          radius: tilePx * 0.62,
          startAngle: aimAngle + sweep * 0.45,
          sweepAngle: -sweep * 0.85,
          age: 0,
          life: 0.44,
          delay: 0.05,
          color: palette.ember,
          coreColor: palette.core,
          thickness: Math.max(2.5, tilePx * 0.1),
          isCrit: true,
        });
      }
    }

    // 3. Procedural jagged lightning forks for electricity spells & bolts
    const targets =
      event.affectedCells && event.affectedCells.length > 0
        ? event.affectedCells.map((c) => ({
            x: (c.x + 0.5) * tilePx,
            y: (c.y + 0.5) * tilePx,
            delay: (c.delayMs ?? 0) / 1000,
          }))
        : [{ x: toPx.x, y: toPx.y, delay: 0 }];

    if (theme === 'electricity') {
      hasLightning = true;
      const arcTargets = targets.slice(0, 8);
      for (const tgt of arcTargets) {
        const dist = Math.hypot(tgt.x - fromPx.x, tgt.y - fromPx.y);
        const segs = Math.max(5, Math.min(14, Math.round(dist / (tilePx * 0.45))));
        const mainPts = buildJaggedPath(
          fromPx.x,
          fromPx.y,
          tgt.x,
          tgt.y,
          tilePx * 0.32,
          segs,
          rand,
        );
        const branches: Array<Array<{ x: number; y: number }>> = [];
        if (!reduced && mainPts.length >= 4) {
          const mid = mainPts[Math.floor(mainPts.length * 0.55)];
          const bAngle = Math.atan2(tgt.y - fromPx.y, tgt.x - fromPx.x) + (rand() > 0.5 ? 0.65 : -0.65);
          const bLen = tilePx * (0.6 + rand() * 0.45);
          branches.push(
            buildJaggedPath(
              mid.x,
              mid.y,
              mid.x + Math.cos(bAngle) * bLen,
              mid.y + Math.sin(bAngle) * bLen,
              tilePx * 0.15,
              4,
              rand,
            ),
          );
        }
        this.arcs.push({
          points: mainPts,
          branches,
          age: 0,
          life: 0.44,
          delay: tgt.delay * 0.5,
          color: palette.glow,
          coreColor: palette.core,
          width: Math.max(2, tilePx * (event.isCrit ? 0.08 : 0.055)),
        });
      }
    }

    // 4. Ascending light shafts for healing, vitality, spirit, and buffs
    if (
      event.kind === 'heal_aura' ||
      event.kind === 'buff_aura' ||
      theme === 'vitality' ||
      theme === 'spirit'
    ) {
      hasLightShafts = true;
      const shaftCount = reduced ? 2 : 4;
      for (const tgt of targets.slice(0, 6)) {
        for (let i = 0; i < shaftCount; i++) {
          this.shafts.push({
            x: tgt.x + (rand() - 0.5) * tilePx * 0.65,
            y: tgt.y + tilePx * 0.25,
            width: Math.max(3, tilePx * (0.09 + rand() * 0.08)),
            height: tilePx * (0.95 + rand() * 0.55),
            age: 0,
            life: 0.72 + rand() * 0.22,
            delay: tgt.delay + i * 0.05,
            color: i % 2 === 0 ? palette.glow : palette.accent,
          });
        }
      }
    }

    // 5. Expanding shockwaves & sanctuary rings on impacts / AoE
    if (
      event.kind === 'shockwave' ||
      event.kind === 'spell_burst' ||
      event.kind === 'heal_aura' ||
      event.kind === 'shield_ward' ||
      theme === 'sonic' ||
      theme === 'bludgeoning' ||
      event.isCrit ||
      tier >= 3
    ) {
      this.rings.push({
        x: toPx.x,
        y: toPx.y,
        maxRadius:
          event.kind === 'spell_burst' && event.radiusFt
            ? (event.radiusFt / 5) * tilePx * 0.92
            : tilePx * (0.75 + tier * 0.14 + (event.isCrit ? 0.22 : 0)),
        age: 0,
        life: reduced ? 0.45 : 0.62,
        delay: 0.02,
        color: palette.glow,
        accent: palette.accent,
        spokes: theme === 'sonic' ? 0 : 8,
        rotationSpeed: reduced ? 0 : -0.9,
        kind:
          event.kind === 'heal_aura'
            ? 'sanctuary'
            : event.kind === 'shield_ward'
            ? 'ward'
            : 'shockwave',
      });
    }

    // 6. Projectile travel trail (spell bolt, arrow, line)
    if (
      (event.kind === 'spell_bolt' || event.kind === 'arrow' || event.kind === 'spell_line') &&
      Math.hypot(toPx.x - fromPx.x, toPx.y - fromPx.y) > tilePx * 0.5
    ) {
      const trailSteps = Math.max(4, Math.round((12 + tier * 2) * densityScale));
      for (let i = 0; i < trailSteps; i++) {
        const t = i / trailSteps;
        const spread = (rand() - 0.5) * tilePx * 0.18;
        this.particles.push({
          x: fromPx.x + (toPx.x - fromPx.x) * t + spread,
          y: fromPx.y + (toPx.y - fromPx.y) * t + spread,
          vx: (rand() - 0.5) * tilePx * 0.45,
          vy: (rand() - 0.5) * tilePx * 0.45 - tilePx * 0.15,
          size: Math.max(2, tilePx * (0.065 + rand() * 0.05)),
          age: 0,
          life: 0.34 + rand() * 0.26,
          delay: t * 0.18,
          color: i % 2 === 0 ? palette.glow : palette.accent,
          coreColor: palette.core,
          shape: particleShapeForTheme(theme),
          drag: 0.92,
          gravity: theme === 'fire' ? -tilePx * 0.6 : 0,
          spin: (rand() - 0.5) * 4,
          angle: rand() * Math.PI * 2,
          additive: palette.additive,
        });
        spawnedParticles++;
      }
    }

    // 7. Painterly detonation bursts across affected cells (capped cleanly for 60fps)
    const maxBudget = Math.round((reduced ? 20 : 84) + (event.isCrit ? 22 : 0));
    const perCell = Math.max(
      2,
      Math.min(
        Math.round((10 + tier * 3 + (event.isCrit ? 6 : 0)) * densityScale),
        Math.floor(maxBudget / Math.max(1, targets.length)),
      ),
    );
    const shape = particleShapeForTheme(theme);

    for (const tgt of targets) {
      for (let i = 0; i < perCell; i++) {
        const angle = rand() * Math.PI * 2;
        const speed = tilePx * (0.55 + rand() * (1.35 + tier * 0.16));
        const upward =
          theme === 'fire' || theme === 'heal' || theme === 'vitality' || theme === 'spirit' || theme === 'buff';
        this.particles.push({
          x: tgt.x + (rand() - 0.5) * tilePx * 0.24,
          y: tgt.y + (rand() - 0.5) * tilePx * 0.24,
          vx: Math.cos(angle) * speed * (upward ? 0.65 : 1),
          vy: Math.sin(angle) * speed * (upward ? 0.65 : 1) + (upward ? -tilePx * 0.85 : 0),
          size: Math.max(2.2, tilePx * (0.065 + rand() * 0.085) * (event.isCrit ? 1.18 : 1)),
          age: 0,
          life: 0.42 + rand() * 0.42,
          delay: tgt.delay + rand() * 0.05,
          color: i % 3 === 0 ? palette.ember : i % 2 === 0 ? palette.glow : palette.accent,
          coreColor: palette.core,
          shape,
          drag: shape === 'bubble' ? 0.9 : 0.93,
          gravity:
            upward
              ? -tilePx * 0.55
              : theme === 'bleed' || theme === 'bludgeoning'
              ? tilePx * 1.1
              : 0,
          spin: (rand() - 0.5) * 6,
          angle: rand() * Math.PI * 2,
          additive: palette.additive,
        });
        spawnedParticles++;
      }
    }

    return {
      theme,
      tier,
      particleCount: spawnedParticles,
      hasCastRune,
      hasLightning,
      hasSlashSmear,
      hasLightShafts,
      shake,
    };
  }

  step(dtSec: number): void {
    const dt = Math.min(0.05, Math.max(0.001, dtSec));

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (p.delay > 0) {
        p.delay -= dt;
        continue;
      }
      p.age += dt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      const dragPow = Math.pow(p.drag, dt * 60);
      p.vx *= dragPow;
      p.vy = p.vy * dragPow + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      if (r.delay > 0) {
        r.delay -= dt;
        continue;
      }
      r.age += dt;
      if (r.age >= r.life) this.rings.splice(i, 1);
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i];
      if (a.delay > 0) {
        a.delay -= dt;
        continue;
      }
      a.age += dt;
      if (a.age >= a.life) this.arcs.splice(i, 1);
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      if (s.delay > 0) {
        s.delay -= dt;
        continue;
      }
      s.age += dt;
      if (s.age >= s.life) this.slashes.splice(i, 1);
    }

    for (let i = this.shafts.length - 1; i >= 0; i--) {
      const sh = this.shafts[i];
      if (sh.delay > 0) {
        sh.delay -= dt;
        continue;
      }
      sh.age += dt;
      if (sh.age >= sh.life) this.shafts.splice(i, 1);
    }
  }

  render(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    ctx.clearRect(0, 0, width, height);

    // 1. Light shafts (soft ascending healing/vitality radiance)
    if (this.shafts.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const sh of this.shafts) {
        if (sh.delay > 0) continue;
        const t = sh.age / sh.life;
        const alpha = Math.sin(t * Math.PI) * 0.42;
        if (alpha <= 0.01) continue;
        const yOffset = -t * sh.height * 0.28;
        const sprite = getShaftSprite(sh.color);
        ctx.globalAlpha = alpha;
        if (sprite) {
          ctx.drawImage(sprite, sh.x - sh.width * 0.5, sh.y - sh.height + yOffset, sh.width, sh.height);
        } else {
          const grad = ctx.createLinearGradient(sh.x, sh.y + yOffset, sh.x, sh.y - sh.height + yOffset);
          grad.addColorStop(0, 'rgba(255,255,255,0)');
          grad.addColorStop(0.35, sh.color);
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(sh.x - sh.width * 0.5, sh.y - sh.height + yOffset, sh.width, sh.height);
        }
      }
      ctx.restore();
    }

    // 2. Painterly caster rune rings & expanding shockwaves
    for (const r of this.rings) {
      if (r.delay > 0) continue;
      const t = r.age / r.life;
      const eased = 1 - Math.pow(1 - t, 3);
      const alpha = (1 - t) * (r.kind === 'cast' ? 0.85 : 0.72);
      if (alpha <= 0.01) continue;
      const radius = r.kind === 'cast' ? r.maxRadius * (0.45 + eased * 0.55) : r.maxRadius * (0.2 + eased * 0.8);

      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.age * r.rotationSpeed);
      ctx.globalCompositeOperation = 'lighter';

      // Soft painterly halo (cached radial sprite)
      const haloR = radius * 1.15;
      const haloSprite = getRingHaloSprite(r.color);
      ctx.globalAlpha = alpha * 0.3;
      if (haloSprite) {
        ctx.drawImage(haloSprite, -haloR, -haloR, haloR * 2, haloR * 2);
      } else {
        const halo = ctx.createRadialGradient(0, 0, radius * 0.4, 0, 0, haloR);
        halo.addColorStop(0, 'rgba(255,255,255,0)');
        halo.addColorStop(0.75, r.color);
        halo.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, haloR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer rune circle
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.kind === 'shockwave' ? Math.max(1.5, 4 * (1 - t)) : 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Inner arcane polygon & cardinal rune ticks for cast/ward/sanctuary rings
      if (r.spokes >= 4 && r.kind !== 'shockwave') {
        ctx.strokeStyle = r.accent;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        for (let i = 0; i <= r.spokes; i++) {
          const a = (i / r.spokes) * Math.PI * 2;
          const px = Math.cos(a) * radius * 0.76;
          const py = Math.sin(a) * radius * 0.76;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.beginPath();
        for (let i = 0; i < r.spokes; i++) {
          const a = (i / r.spokes) * Math.PI * 2;
          ctx.moveTo(Math.cos(a) * radius * 0.84, Math.sin(a) * radius * 0.84);
          ctx.lineTo(Math.cos(a) * radius * 1.08, Math.sin(a) * radius * 1.08);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Tapered martial slash & cleave smears
    if (this.slashes.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const s of this.slashes) {
        if (s.delay > 0) continue;
        const t = s.age / s.life;
        const progress = Math.min(1, t * 2.1);
        const fade = 1 - Math.pow(t, 1.5);
        if (fade <= 0.01) continue;

        const curEnd = s.startAngle + s.sweepAngle * progress;
        const trailStart = s.startAngle + s.sweepAngle * Math.max(0, t * 0.7);
        const ccw = s.sweepAngle < 0;

        // Outer glowing pigment wash
        ctx.globalAlpha = fade * 0.65;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.thickness * (1.25 - t * 0.45);
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, s.radius, trailStart, curEnd, ccw);
        ctx.stroke();

        // Razor bright inner blade glint
        ctx.globalAlpha = fade * 0.95;
        ctx.strokeStyle = s.coreColor;
        ctx.lineWidth = Math.max(1.5, s.thickness * 0.36);
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, s.radius * 1.02, trailStart, curEnd, ccw);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Jagged lightning arcs
    if (this.arcs.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      const strokePolyline = (pts: ReadonlyArray<{ x: number; y: number }>, widthPx: number, color: string, alpha: number) => {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = widthPx;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      };
      for (const a of this.arcs) {
        if (a.delay > 0 || a.points.length < 2) continue;
        const t = a.age / a.life;
        const flicker = t < 0.35 ? 1 : (1 - t) * (0.75 + Math.sin(t * 48) * 0.25);
        if (flicker <= 0.02) continue;

        strokePolyline(a.points, a.width * 3.1, a.color, flicker * 0.4);
        strokePolyline(a.points, a.width * 1.5, a.color, flicker * 0.85);
        strokePolyline(a.points, Math.max(1.2, a.width * 0.65), a.coreColor, flicker);
        for (const b of a.branches) {
          if (b.length < 2) continue;
          strokePolyline(b, Math.max(1.5, a.width * 1.2), a.color, flicker * 0.55);
          strokePolyline(b, Math.max(1, a.width * 0.45), a.coreColor, flicker * 0.85);
        }
      }
      ctx.restore();
    }

    // 5. Elemental particles (batched state, cached radial glow sprites, minimal save/restore)
    if (this.particles.length > 0) {
      ctx.save();
      let currentAdditive = false;
      ctx.globalCompositeOperation = 'source-over';
      for (const p of this.particles) {
        if (p.delay > 0) continue;
        const t = p.age / p.life;
        const alpha = t < 0.15 ? t / 0.15 : Math.pow(1 - (t - 0.15) / 0.85, 1.35);
        if (alpha <= 0.02) continue;
        const radius = p.size * (p.shape === 'bubble' ? 0.6 + t * 0.55 : 1 - t * 0.45);

        if (p.additive !== currentAdditive) {
          currentAdditive = p.additive;
          ctx.globalCompositeOperation = currentAdditive ? 'lighter' : 'source-over';
        }
        ctx.globalAlpha = alpha * 0.9;

        if (p.shape === 'orb' || p.shape === 'mote') {
          const r = radius * 1.5;
          const sprite = getOrbGlowSprite(p.coreColor, p.color);
          if (sprite) {
            ctx.drawImage(sprite, p.x - r, p.y - r, r * 2, r * 2);
          } else {
            const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
            grad.addColorStop(0, p.coreColor);
            grad.addColorStop(0.45, p.color);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.fill();
          }
          continue;
        }

        if (p.shape === 'bubble') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = p.coreColor;
          ctx.globalAlpha = alpha * 0.45;
          ctx.beginPath();
          ctx.arc(p.x - radius * 0.3, p.y - radius * 0.3, radius * 0.32, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        if (p.shape === 'shard') {
          // Crystalline 4-point frost diamond
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -radius * 1.45);
          ctx.lineTo(radius * 0.65, 0);
          ctx.lineTo(0, radius * 1.45);
          ctx.lineTo(-radius * 0.65, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = p.coreColor;
          ctx.beginPath();
          ctx.arc(0, 0, radius * 0.35, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'spark') {
          // Tapered glowing spark streak
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.4, radius * 0.48);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-radius * 1.4, 0);
          ctx.lineTo(radius * 1.4, 0);
          ctx.stroke();
          ctx.fillStyle = p.coreColor;
          ctx.beginPath();
          ctx.arc(radius * 0.5, 0, Math.max(1, radius * 0.34), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.5, radius * 0.55);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-radius * 1.2, 0);
          ctx.quadraticCurveTo(0, -radius * 0.9, radius * 1.2, 0);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }
}

const orbGlowCache = new Map<string, HTMLCanvasElement>();
const ringHaloCache = new Map<string, HTMLCanvasElement>();
const shaftSpriteCache = new Map<string, HTMLCanvasElement>();

function getOrbGlowSprite(coreColor: string, color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${coreColor}|${color}`;
  const cached = orbGlowCache.get(key);
  if (cached) return cached;
  const size = 32;
  const half = size / 2;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  if (!gctx) return null;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, coreColor);
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  if (orbGlowCache.size >= 64) orbGlowCache.clear();
  orbGlowCache.set(key, c);
  return c;
}

function getRingHaloSprite(color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = ringHaloCache.get(color);
  if (cached) return cached;
  const size = 64;
  const half = size / 2;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  if (!gctx) return null;
  const grad = gctx.createRadialGradient(half, half, half * (0.4 / 1.15), half, half, half);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.75, color);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  if (ringHaloCache.size >= 32) ringHaloCache.clear();
  ringHaloCache.set(color, c);
  return c;
}

function getShaftSprite(color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = shaftSpriteCache.get(color);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const gctx = c.getContext('2d');
  if (!gctx) return null;
  const grad = gctx.createLinearGradient(0, 64, 0, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.35, color);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 4, 64);
  if (shaftSpriteCache.size >= 32) shaftSpriteCache.clear();
  shaftSpriteCache.set(color, c);
  return c;
}
