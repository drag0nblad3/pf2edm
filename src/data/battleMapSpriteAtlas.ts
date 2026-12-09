import { useEffect, useState } from 'react';
import sheetTrapsHazards from '../assets/images/sprite_traps_hazards_1796815769181.jpg';
import sheetTerrainPatches from '../assets/images/sprite_terrain_patches_1796815772754.jpg';
import sheetBarriersProps from '../assets/images/sprite_barriers_props_1796815775225.jpg';
import sheetObjectivesLoot from '../assets/images/sprite_objectives_loot_1796815777594.jpg';
import sheetMagicVfx from '../assets/images/sprite_magic_vfx_1796815779059.jpg';
import { removeBackdropToTransparentPng } from '../lib/portraitRenderer';

export type BattleMapSheetId =
  | 'traps_hazards'
  | 'terrain_patches'
  | 'barriers_props'
  | 'objectives_loot'
  | 'magic_vfx_emissive';

export type SpriteBlendMode = 'cutout' | 'screen' | 'multiply';
export type SpriteLayer = 'ground' | 'object' | 'emissive';

export interface BattleMapSheetDef {
  id: BattleMapSheetId;
  src: string;
  cols: 4;
  rows: 4;
  blendMode: SpriteBlendMode;
  defaultLayer: SpriteLayer;
}

export interface BattleMapSpriteRef {
  sheetId: BattleMapSheetId;
  col: 0 | 1 | 2 | 3;
  row: 0 | 1 | 2 | 3;
  layer?: SpriteLayer;
  blendMode?: SpriteBlendMode;
  rotatable?: boolean;
}

export const BATTLE_MAP_SPRITE_SHEETS: Record<BattleMapSheetId, BattleMapSheetDef> = {
  traps_hazards: {
    id: 'traps_hazards',
    src: sheetTrapsHazards,
    cols: 4,
    rows: 4,
    blendMode: 'cutout',
    defaultLayer: 'ground',
  },
  terrain_patches: {
    id: 'terrain_patches',
    src: sheetTerrainPatches,
    cols: 4,
    rows: 4,
    blendMode: 'cutout',
    defaultLayer: 'ground',
  },
  barriers_props: {
    id: 'barriers_props',
    src: sheetBarriersProps,
    cols: 4,
    rows: 4,
    blendMode: 'cutout',
    defaultLayer: 'object',
  },
  objectives_loot: {
    id: 'objectives_loot',
    src: sheetObjectivesLoot,
    cols: 4,
    rows: 4,
    blendMode: 'cutout',
    defaultLayer: 'object',
  },
  magic_vfx_emissive: {
    id: 'magic_vfx_emissive',
    src: sheetMagicVfx,
    cols: 4,
    rows: 4,
    blendMode: 'screen',
    defaultLayer: 'emissive',
  },
};

export const BATTLE_MAP_SPRITES = {
  // Sheet 1: Traps & Mechanical Hazards
  trap_snare_jaws: { sheetId: 'traps_hazards', col: 0, row: 0 },
  trap_caltrops_spikes: { sheetId: 'traps_hazards', col: 1, row: 0 },
  trap_pit_concealed: { sheetId: 'traps_hazards', col: 2, row: 0 },
  trap_pit_open: { sheetId: 'traps_hazards', col: 3, row: 0 },
  trap_scythe_blades: { sheetId: 'traps_hazards', col: 0, row: 1 },
  trap_dart_turret: { sheetId: 'traps_hazards', col: 1, row: 1, rotatable: true },
  trap_deadfall_block: { sheetId: 'traps_hazards', col: 2, row: 1 },
  trap_pressure_plate: { sheetId: 'traps_hazards', col: 3, row: 1 },
  trap_tripwire_rig: { sheetId: 'traps_hazards', col: 0, row: 2, rotatable: true },
  trap_arcane_glyph: { sheetId: 'traps_hazards', col: 1, row: 2 },
  trap_haunt_anchor: { sheetId: 'traps_hazards', col: 2, row: 2 },
  trap_gas_vent: { sheetId: 'traps_hazards', col: 3, row: 2 },
  trap_electric_conduit: { sheetId: 'traps_hazards', col: 0, row: 3 },
  trap_flytrap_maw: { sheetId: 'traps_hazards', col: 1, row: 3 },
  trap_chest_lock: { sheetId: 'traps_hazards', col: 2, row: 3 },
  trap_disarmed_marker: { sheetId: 'traps_hazards', col: 3, row: 3 },

  // Sheet 2: Environmental Hazards, Ground Decals & Spell Surfaces
  patch_crate_debris: { sheetId: 'terrain_patches', col: 0, row: 0 },
  patch_stone_rubble: { sheetId: 'terrain_patches', col: 1, row: 0 },
  patch_grease_slick: { sheetId: 'terrain_patches', col: 2, row: 0 },
  patch_webbing: { sheetId: 'terrain_patches', col: 3, row: 0 },
  patch_entangling_vines: { sheetId: 'terrain_patches', col: 0, row: 1 },
  patch_green_slime: { sheetId: 'terrain_patches', col: 1, row: 1 },
  patch_acid_pool: { sheetId: 'terrain_patches', col: 2, row: 1 },
  patch_poison_mold: { sheetId: 'terrain_patches', col: 3, row: 1 },
  patch_lava_embers: { sheetId: 'terrain_patches', col: 0, row: 2 },
  patch_quicksand_mud: { sheetId: 'terrain_patches', col: 1, row: 2 },
  patch_flood_whirlpool: { sheetId: 'terrain_patches', col: 2, row: 2 },
  patch_frost_ice: { sheetId: 'terrain_patches', col: 3, row: 2 },
  patch_crystal_shards: { sheetId: 'terrain_patches', col: 0, row: 3 },
  patch_planar_rift: { sheetId: 'terrain_patches', col: 1, row: 3 },
  patch_darkness_void: { sheetId: 'terrain_patches', col: 2, row: 3, blendMode: 'multiply', layer: 'emissive' },
  patch_fallen_remains: { sheetId: 'terrain_patches', col: 3, row: 3 },

  // Sheet 3: Barriers, Modular Temporary Walls, Cover & Light Fixtures
  prop_crate_liftable: { sheetId: 'barriers_props', col: 0, row: 0 },
  prop_barrels_cover: { sheetId: 'barriers_props', col: 1, row: 0 },
  prop_timber_barricade: { sheetId: 'barriers_props', col: 2, row: 0, rotatable: true },
  prop_steel_baffle: { sheetId: 'barriers_props', col: 3, row: 0, rotatable: true },
  prop_stone_pillar: { sheetId: 'barriers_props', col: 0, row: 1 },
  prop_boulder_slag: { sheetId: 'barriers_props', col: 1, row: 1 },
  prop_door_closed: { sheetId: 'barriers_props', col: 2, row: 1, rotatable: true },
  prop_door_broken: { sheetId: 'barriers_props', col: 3, row: 1, rotatable: true },
  prop_portcullis_gate: { sheetId: 'barriers_props', col: 0, row: 2, rotatable: true },
  wall_stone_segment: { sheetId: 'barriers_props', col: 1, row: 2, rotatable: true },
  wall_thorns_segment: { sheetId: 'barriers_props', col: 2, row: 2, rotatable: true },
  wall_ice_segment: { sheetId: 'barriers_props', col: 3, row: 2, rotatable: true },
  light_brazier_lit: { sheetId: 'barriers_props', col: 0, row: 3 },
  light_campfire: { sheetId: 'barriers_props', col: 1, row: 3 },
  light_lantern: { sheetId: 'barriers_props', col: 2, row: 3 },
  light_torch: { sheetId: 'barriers_props', col: 3, row: 3 },

  // Sheet 4: Dropped Loot Categories, Tactical Objectives & Puzzle Mechanisms
  loot_bag: { sheetId: 'objectives_loot', col: 0, row: 0 },
  loot_weapon: { sheetId: 'objectives_loot', col: 1, row: 0 },
  loot_shield: { sheetId: 'objectives_loot', col: 2, row: 0 },
  loot_consumable: { sheetId: 'objectives_loot', col: 3, row: 0 },
  loot_relic: { sheetId: 'objectives_loot', col: 0, row: 1 },
  obj_beacon_marker: { sheetId: 'objectives_loot', col: 1, row: 1 },
  obj_banner_blue: { sheetId: 'objectives_loot', col: 2, row: 1 },
  obj_banner_red: { sheetId: 'objectives_loot', col: 3, row: 1 },
  obj_banner_neutral: { sheetId: 'objectives_loot', col: 0, row: 2 },
  obj_siege_target: { sheetId: 'objectives_loot', col: 1, row: 2 },
  obj_escort_cart: { sheetId: 'objectives_loot', col: 2, row: 2, rotatable: true },
  obj_checkpoint_arch: { sheetId: 'objectives_loot', col: 3, row: 2 },
  mech_arcane_prism: { sheetId: 'objectives_loot', col: 0, row: 3 },
  mech_valve_wheel: { sheetId: 'objectives_loot', col: 1, row: 3 },
  mech_lever_switch: { sheetId: 'objectives_loot', col: 2, row: 3 },
  mech_altar_bell: { sheetId: 'objectives_loot', col: 3, row: 3 },

  // Sheet 5: Emissive Magic VFX, Spell Orbs, Energy Walls, Clouds & Aura Sigils (screen blend)
  vfx_light_orb: { sheetId: 'magic_vfx_emissive', col: 0, row: 0 },
  vfx_floating_flame: { sheetId: 'magic_vfx_emissive', col: 1, row: 0 },
  vfx_spiritual_weapon: { sheetId: 'magic_vfx_emissive', col: 2, row: 0 },
  vfx_timber_sentinel: { sheetId: 'magic_vfx_emissive', col: 3, row: 0 },
  wall_fire_segment: { sheetId: 'magic_vfx_emissive', col: 0, row: 1, rotatable: true },
  wall_force_segment: { sheetId: 'magic_vfx_emissive', col: 1, row: 1, rotatable: true },
  wall_wind_segment: { sheetId: 'magic_vfx_emissive', col: 2, row: 1, rotatable: true },
  vfx_starstone_conduit: { sheetId: 'magic_vfx_emissive', col: 3, row: 1 },
  cloud_obscuring_mist: { sheetId: 'magic_vfx_emissive', col: 0, row: 2 },
  cloud_toxic_miasma: { sheetId: 'magic_vfx_emissive', col: 1, row: 2 },
  cloud_alchemical_smoke: { sheetId: 'magic_vfx_emissive', col: 2, row: 2 },
  vfx_faerie_glitter: { sheetId: 'magic_vfx_emissive', col: 3, row: 2 },
  aura_bless_sigil: { sheetId: 'magic_vfx_emissive', col: 0, row: 3 },
  aura_bane_sigil: { sheetId: 'magic_vfx_emissive', col: 1, row: 3 },
  aura_ward_sigil: { sheetId: 'magic_vfx_emissive', col: 2, row: 3 },
  aura_summon_circle: { sheetId: 'magic_vfx_emissive', col: 3, row: 3 },
} as const satisfies Record<string, BattleMapSpriteRef>;

export type BattleMapSpriteId = keyof typeof BATTLE_MAP_SPRITES;

const sheetImageCache = new Map<BattleMapSheetId, Promise<HTMLImageElement | null>>();
const slicedSpriteCache = new Map<BattleMapSpriteId, string>();
const slicedInflight = new Map<BattleMapSpriteId, Promise<string | undefined>>();

function loadSheetImage(sheetId: BattleMapSheetId): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const existing = sheetImageCache.get(sheetId);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = BATTLE_MAP_SPRITE_SHEETS[sheetId].src;
  });
  sheetImageCache.set(sheetId, p);
  return p;
}

export function getSpriteBlendMode(spriteId: BattleMapSpriteId): SpriteBlendMode {
  const ref: BattleMapSpriteRef = BATTLE_MAP_SPRITES[spriteId];
  return ref.blendMode ?? BATTLE_MAP_SPRITE_SHEETS[ref.sheetId].blendMode;
}

export function getSpriteLayer(spriteId: BattleMapSpriteId): SpriteLayer {
  const ref: BattleMapSpriteRef = BATTLE_MAP_SPRITES[spriteId];
  return ref.layer ?? BATTLE_MAP_SPRITE_SHEETS[ref.sheetId].defaultLayer;
}

/**
 * Slices a single cell from its 4x4 sprite sheet on an offscreen canvas and caches the result.
 * Opaque white-backdrop cells run through the existing BFS cutout; screen/multiply cells stay intact.
 */
export async function resolveBattleMapSpriteUrl(
  spriteId: BattleMapSpriteId,
  cellOutputPx = 256
): Promise<string | undefined> {
  if (typeof window === 'undefined') return undefined;
  const cached = slicedSpriteCache.get(spriteId);
  if (cached) return cached;
  const inflight = slicedInflight.get(spriteId);
  if (inflight) return inflight;

  const task = (async () => {
    const ref: BattleMapSpriteRef = BATTLE_MAP_SPRITES[spriteId];
    const sheet = BATTLE_MAP_SPRITE_SHEETS[ref.sheetId];
    const img = await loadSheetImage(ref.sheetId);
    if (!img) return undefined;

    const cellW = img.width / sheet.cols;
    const cellH = img.height / sheet.rows;
    const canvas = document.createElement('canvas');
    canvas.width = cellOutputPx;
    canvas.height = cellOutputPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    ctx.drawImage(img, ref.col * cellW, ref.row * cellH, cellW, cellH, 0, 0, cellOutputPx, cellOutputPx);
    const rawDataUrl = canvas.toDataURL('image/png');
    const mode = getSpriteBlendMode(spriteId);
    const finalUrl =
      mode === 'cutout'
        ? await removeBackdropToTransparentPng(rawDataUrl, { maxDimension: cellOutputPx })
        : rawDataUrl;

    slicedSpriteCache.set(spriteId, finalUrl);
    return finalUrl;
  })().catch(() => undefined).finally(() => {
    slicedInflight.delete(spriteId);
  });

  slicedInflight.set(spriteId, task);
  return task;
}

/** React hook returning the sliced (and alpha-cutout when applicable) URL + CSS blend mode for a battle-map sprite. */
export function useBattleMapSprite(spriteId?: BattleMapSpriteId): {
  src: string | undefined;
  blendMode: SpriteBlendMode;
  layer: SpriteLayer;
} {
  const blendMode: SpriteBlendMode = spriteId ? getSpriteBlendMode(spriteId) : 'cutout';
  const layer: SpriteLayer = spriteId ? getSpriteLayer(spriteId) : 'object';
  const [loaded, setLoaded] = useState<{ id: BattleMapSpriteId; url: string | undefined }>();
  const src = spriteId ? slicedSpriteCache.get(spriteId) ?? (loaded?.id === spriteId ? loaded.url : undefined) : undefined;

  useEffect(() => {
    if (!spriteId) {
      setLoaded(undefined);
      return;
    }
    const cached = slicedSpriteCache.get(spriteId);
    if (cached) {
      setLoaded({ id: spriteId, url: cached });
      return;
    }
    let alive = true;
    resolveBattleMapSpriteUrl(spriteId).then((url) => {
      if (alive) setLoaded({ id: spriteId, url });
    });
    return () => {
      alive = false;
    };
  }, [spriteId]);

  return { src, blendMode, layer };
}
