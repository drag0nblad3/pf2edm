export type ExplorationAtmosphereId =
  | 'darklands_cavern'
  | 'dungeon_vault'
  | 'storm_coast'
  | 'arcane_sanctum'
  | 'tavern_hearth'
  | 'wilds_forest';

export type AmbientParticleKind = 'ember' | 'dust' | 'spore' | 'pollen' | 'rain' | 'starlight';

export interface ExplorationAtmospherePreset {
  readonly id: ExplorationAtmosphereId;
  readonly label: string;
  readonly particleKind: AmbientParticleKind;
  readonly particleCount: number;
  readonly primaryColor: string;
  readonly secondaryColor: string;
  readonly torchIntensity: number;
  readonly torchRadiusPct: number;
  readonly vignetteOpacity: number;
  readonly ambientTint: string;
}

const ATMOSPHERE_PRESETS: Record<ExplorationAtmosphereId, ExplorationAtmospherePreset> = {
  darklands_cavern: {
    id: 'darklands_cavern',
    label: 'Subterranean Spores & Lantern Glow',
    particleKind: 'spore',
    particleCount: 34,
    primaryColor: '#5EEAD4',
    secondaryColor: '#A78BFA',
    torchIntensity: 0.36,
    torchRadiusPct: 28,
    vignetteOpacity: 0.42,
    ambientTint: 'rgba(13, 22, 34, 0.22)',
  },
  dungeon_vault: {
    id: 'dungeon_vault',
    label: 'Torchlit Vault Dust',
    particleKind: 'dust',
    particleCount: 30,
    primaryColor: '#FDE68A',
    secondaryColor: '#CBD5E1',
    torchIntensity: 0.34,
    torchRadiusPct: 26,
    vignetteOpacity: 0.38,
    ambientTint: 'rgba(18, 16, 22, 0.18)',
  },
  storm_coast: {
    id: 'storm_coast',
    label: 'Coastal Mist & Rain',
    particleKind: 'rain',
    particleCount: 38,
    primaryColor: '#BAE6FD',
    secondaryColor: '#E2E8F0',
    torchIntensity: 0.2,
    torchRadiusPct: 22,
    vignetteOpacity: 0.3,
    ambientTint: 'rgba(15, 29, 44, 0.16)',
  },
  arcane_sanctum: {
    id: 'arcane_sanctum',
    label: 'Astral Motes & Starlight',
    particleKind: 'starlight',
    particleCount: 30,
    primaryColor: '#E5B85C',
    secondaryColor: '#C4B5FD',
    torchIntensity: 0.24,
    torchRadiusPct: 24,
    vignetteOpacity: 0.28,
    ambientTint: 'rgba(26, 18, 44, 0.14)',
  },
  tavern_hearth: {
    id: 'tavern_hearth',
    label: 'Hearth Embers & Warmth',
    particleKind: 'ember',
    particleCount: 28,
    primaryColor: '#FB923C',
    secondaryColor: '#FDE68A',
    torchIntensity: 0.24,
    torchRadiusPct: 24,
    vignetteOpacity: 0.26,
    ambientTint: 'rgba(34, 20, 12, 0.1)',
  },
  wilds_forest: {
    id: 'wilds_forest',
    label: 'Sunlit Pollen & Breeze',
    particleKind: 'pollen',
    particleCount: 28,
    primaryColor: '#FEF08A',
    secondaryColor: '#BBF7D0',
    torchIntensity: 0.14,
    torchRadiusPct: 20,
    vignetteOpacity: 0.2,
    ambientTint: 'rgba(24, 30, 18, 0.06)',
  },
};

/**
 * Deterministically infers a subtle painterly ambient weather and torchlight
 * preset from an exploration scene's title and location text.
 */
export function inferExplorationAtmosphere(
  sceneTitle?: string,
  location?: string,
): ExplorationAtmospherePreset {
  const text = `${sceneTitle ?? ''} ${location ?? ''}`.toLowerCase();

  if (/(darklands|nar-voth|sekamina|orv|cavern|chasm|trench|spore|slag|quarry|hollow sun|underdark|mine|fissure|deep)/.test(text)) {
    return ATMOSPHERE_PRESETS.darklands_cavern;
  }
  if (/(starstone|orrery|observatory|spire|archive|library|clockwork|leyline|prism|nexus|glass choir|pendulum|arcane|conjunction|academy)/.test(text)) {
    return ATMOSPHERE_PRESETS.arcane_sanctum;
  }
  if (/(crypt|catacomb|dungeon|ossuary|vault|tomb|sewer|cistern|cellar|labyrinth|cairn|ruin|keep|sanctum|chamber|beneath)/.test(text)) {
    return ATMOSPHERE_PRESETS.dungeon_vault;
  }
  if (/(harbor|dock|port|coast|sea|tide|reef|storm|ship|marsh|swamp|rain|mist|blackwater|river|waterfall|fjord)/.test(text)) {
    return ATMOSPHERE_PRESETS.storm_coast;
  }
  if (/(tavern|inn|lodge|guild|market|bazaar|district|court|hall|manor|forge|foundry|absalom|alkenstar|paddock|arena|plaza|quarter|street|city|town|grand lodge)/.test(text)) {
    return ATMOSPHERE_PRESETS.tavern_hearth;
  }
  return ATMOSPHERE_PRESETS.wilds_forest;
}

/**
 * Builds a gentle cartographer-style curved SVG quadratic Bezier path between
 * two map percentage coordinates (0..100).
 */
export function buildCurvedTravelPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.5) return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  const midX = (from.x + to.x) * 0.5;
  const midY = (from.y + to.y) * 0.5;
  const bend = Math.min(8, dist * 0.18);
  const nx = -dy / dist;
  const ny = dx / dist;
  const cx = Math.max(2, Math.min(98, midX + nx * bend));
  const cy = Math.max(2, Math.min(98, midY + ny * bend));
  return `M ${from.x.toFixed(2)} ${from.y.toFixed(2)} Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${to.x.toFixed(2)} ${to.y.toFixed(2)}`;
}
