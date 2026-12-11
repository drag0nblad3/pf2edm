export type BattleMapSheetId =
  | 'traps_hazards'
  | 'terrain_patches'
  | 'barriers_props'
  | 'objectives_loot'
  | 'magic_vfx_emissive'
  | 'class_tactical_entities';

export type SpriteBlendMode = 'cutout' | 'screen' | 'multiply';
export type SpriteLayer = 'ground' | 'object' | 'emissive';

export interface BattleMapSheetDef {
  id: BattleMapSheetId;
  cols: 4;
  rows: 4;
  blendMode: SpriteBlendMode;
  defaultLayer: SpriteLayer;
  sliceInsetPx?: number;
}

export interface BattleMapSpriteRef {
  sheetId: BattleMapSheetId;
  col: 0 | 1 | 2 | 3;
  row: 0 | 1 | 2 | 3;
  layer?: SpriteLayer;
  blendMode?: SpriteBlendMode;
  rotatable?: boolean;
}

/** Pure metadata: safe to import in rules projections and tests without loading React or image assets. */
export const BATTLE_MAP_SHEET_METADATA: Record<BattleMapSheetId, BattleMapSheetDef> = {
  traps_hazards: {id:'traps_hazards',cols:4,rows:4,blendMode:'cutout',defaultLayer:'ground'},
  terrain_patches: {id:'terrain_patches',cols:4,rows:4,blendMode:'cutout',defaultLayer:'ground'},
  barriers_props: {id:'barriers_props',cols:4,rows:4,blendMode:'cutout',defaultLayer:'object'},
  objectives_loot: {id:'objectives_loot',cols:4,rows:4,blendMode:'cutout',defaultLayer:'object'},
  magic_vfx_emissive: {id:'magic_vfx_emissive',cols:4,rows:4,blendMode:'screen',defaultLayer:'emissive'},
  class_tactical_entities: {id:'class_tactical_entities',cols:4,rows:4,blendMode:'cutout',defaultLayer:'object',sliceInsetPx:2},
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

  // Sheet 6: Commander's Banners & Class Battlefield Entities
  cmd_banner_gold_crimson: { sheetId: 'class_tactical_entities', col: 0, row: 0 },
  cmd_banner_blue_compass: { sheetId: 'class_tactical_entities', col: 1, row: 0 },
  cmd_banner_emerald_siege: { sheetId: 'class_tactical_entities', col: 2, row: 0 },
  cmd_banner_tattered: { sheetId: 'class_tactical_entities', col: 3, row: 0 },
  necro_bone_thrall: { sheetId: 'class_tactical_entities', col: 0, row: 1 },
  necro_corpse_thrall: { sheetId: 'class_tactical_entities', col: 1, row: 1 },
  undead_skeletal_mount: { sheetId: 'class_tactical_entities', col: 2, row: 1 },
  undead_ghost_hound: { sheetId: 'class_tactical_entities', col: 3, row: 1 },
  kin_protector_tree: { sheetId: 'class_tactical_entities', col: 0, row: 2 },
  thaum_mirror_reflection: { sheetId: 'class_tactical_entities', col: 1, row: 2 },
  animist_vessel_apparition: { sheetId: 'class_tactical_entities', col: 2, row: 2 },
  psychic_mind_echo: { sheetId: 'class_tactical_entities', col: 3, row: 2 },
  ranger_bear_trap_snare: { sheetId: 'class_tactical_entities', col: 0, row: 3 },
  alchemist_chemical_keg: { sheetId: 'class_tactical_entities', col: 1, row: 3 },
  summon_lantern_archon: { sheetId: 'class_tactical_entities', col: 2, row: 3 },
  summon_fire_mephit: { sheetId: 'class_tactical_entities', col: 3, row: 3 },
} as const satisfies Record<string, BattleMapSpriteRef>;

export type BattleMapSpriteId = keyof typeof BATTLE_MAP_SPRITES;

export function isBattleMapSpriteId(value: unknown): value is BattleMapSpriteId {
  return typeof value==='string' && Object.hasOwn(BATTLE_MAP_SPRITES,value);
}
export function getSpriteBlendMode(spriteId: BattleMapSpriteId): SpriteBlendMode {
  const ref: BattleMapSpriteRef | undefined = isBattleMapSpriteId(spriteId) ? BATTLE_MAP_SPRITES[spriteId] : undefined;
  return ref ? ref.blendMode ?? BATTLE_MAP_SHEET_METADATA[ref.sheetId].blendMode : 'cutout';
}
export function getSpriteLayer(spriteId: BattleMapSpriteId): SpriteLayer {
  const ref: BattleMapSpriteRef | undefined = isBattleMapSpriteId(spriteId) ? BATTLE_MAP_SPRITES[spriteId] : undefined;
  return ref ? ref.layer ?? BATTLE_MAP_SHEET_METADATA[ref.sheetId].defaultLayer : 'object';
}
