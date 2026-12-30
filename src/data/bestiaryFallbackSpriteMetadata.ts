/**
 * Pure TypeScript metadata registry for Bestiary Fallback Variety sprite sheets.
 * Kept free of image imports so Node/Bun tests, audits, and core type-checks can
 * import this module without Vite asset loaders.
 */

export const BESTIARY_SPRITE_URI_PREFIX = 'sprite://bestiary/' as const;

export type BestiaryFallbackSheetId =
  | 'bestiary-fallback-humanoids'
  | 'bestiary-fallback-fey-plants'
  | 'bestiary-fallback-giants-kin'
  | 'bestiary-fallback-dragons-beasts'
  | 'bestiary-fallback-planars-fiends'
  | 'bestiary-fallback-aberrations-constructs'
  | 'bestiary-low-cr-dungeon-pest'
  | 'bestiary-low-cr-wilderness'
  | 'bestiary-low-cr-creepy'
  | 'bestiary-low-cr-kin'
  | 'bestiary-low-cr-planars'
  | 'bestiary-low-cr-lvl3-bosses'
  | "bestiary-bosses-dragons-wyrms"
  | "bestiary-bosses-fiend-lords"
  | "bestiary-bosses-titans-colossi"
  | "bestiary-bosses-eldritch-planar"
  | "bestiary-bosses-undead-overlords"
  | "bestiary-bosses-mortal-villains"
  | "bestiary-mid-cr-dungeon-icons"
  | "bestiary-mid-cr-monstrous-beasts"
  | "bestiary-mid-cr-mythic-kin"
  | "bestiary-mid-cr-elementals-genies"
  | "bestiary-mid-cr-fiends-horrors"
  | "bestiary-mid-cr-constructs-raiders"
  | "bestiary-undead-skeletal-legion"
  | "bestiary-undead-incorporeal-horrors"
  | "bestiary-undead-lords-exotics"
  | "bestiary-humanoids-guards-mercs"
  | "bestiary-humanoids-rogues-pirates"
  | "bestiary-humanoids-casters-folk";

export type BestiaryFallbackSpriteId =
  // Sheet 1: Humanoids
  | 'fb_humanoid_noble'
  | 'fb_humanoid_cleric'
  | 'fb_humanoid_bandit'
  | 'fb_humanoid_archer'
  | 'fb_humanoid_knight'
  | 'fb_humanoid_mage'
  | 'fb_humanoid_artisan'
  | 'fb_humanoid_elf_bard'
  // Sheet 2: Fey & Plants
  | 'fb_fey_gremlin'
  | 'fb_fey_dryad'
  | 'fb_fey_redcap'
  | 'fb_fey_sprite'
  | 'fb_plant_leshy'
  | 'fb_plant_treant'
  | 'fb_plant_carnivore'
  | 'fb_plant_fungus'
  // Sheet 3: Giants & Monstrous Kin
  | 'fb_giant_hill'
  | 'fb_giant_frost'
  | 'fb_giant_troll'
  | 'fb_giant_cyclops'
  | 'fb_kin_hobgoblin'
  | 'fb_kin_lizardfolk'
  | 'fb_kin_boggard'
  | 'fb_kin_xulgath'
  // Sheet 4: Dragons, Giant Vermin & Beasts
  | 'fb_dragon_chromatic'
  | 'fb_dragon_wyvern'
  | 'fb_dragon_linnorm'
  | 'fb_dragon_faerie'
  | 'fb_vermin_centipede'
  | 'fb_vermin_beetle'
  | 'fb_vermin_wasp'
  | 'fb_beast_monstrous'
  // Sheet 5: Planars, Fiends & Special
  | 'fb_planar_angel'
  | 'fb_planar_azata'
  | 'fb_planar_psychopomp'
  | 'fb_planar_demon'
  | 'fb_planar_devil'
  | 'fb_planar_elemental_fire'
  | 'fb_planar_formian'
  | 'fb_planar_siktempora'
  // Sheet 6: Aberrations, Constructs, Oozes & Aquatics
  | 'fb_aberration_tentacle'
  | 'fb_aberration_floating'
  | 'fb_aberration_chitin'
  | 'fb_construct_golem'
  | 'fb_construct_animated'
  | 'fb_construct_poppet'
  | 'fb_ooze_gelatinous'
  | 'fb_aquatic_merfolk'
  // Sheet 7: Low-CR Dungeon Pests & Minions
  | 'low_animated_broom'
  | 'low_flash_beetle'
  | 'low_spider_swarm'
  | 'low_viper'
  | 'low_goblin_pyro'
  | 'low_goblin_dog'
  | 'low_kobold_mage'
  | 'low_tooth_fairy'
  // Sheet 8: Low-CR Wilderness Beasts & Critters
  | 'low_giant_frog'
  | 'low_giant_gecko'
  | 'low_boar'
  | 'low_hyena'
  | 'low_giant_bat'
  | 'low_velociraptor'
  | 'low_badger'
  | 'low_eagle'
  // Sheet 9: Low-CR Undead, Oozes & Dungeon Horrors
  | 'low_reefclaw'
  | 'low_goblin_snake'
  | 'low_sinspawn'
  | 'low_wererat'
  | 'low_draugr'
  | 'low_skeletal_horse'
  | 'low_severed_head'
  | 'low_gutter_ooze'
  // Sheet 10: Low-CR Monstrous Humanoids & Folk
  | 'low_bugbear'
  | 'low_duergar'
  | 'low_dero'
  | 'low_caligni'
  | 'low_serpentfolk'
  | 'low_tengu_sneak'
  | 'low_catfolk_pouncer'
  | 'low_deep_one'
  // Sheet 11: Low-CR Tiny Planars, Scamps, Constructs & Leshys
  | 'low_imp'
  | 'low_fire_scamp'
  | 'low_arbiter'
  | 'low_cassisian'
  | 'low_nosoi'
  | 'low_lyrakien'
  | 'low_homunculus'
  | 'low_gourd_leshy'
  // Sheet 12: Level 2–3 Iconic Monsters & Mini-Bosses
  | 'low_cockatrice'
  | 'low_chupacabra'
  | 'low_hippogriff'
  | 'low_ogre_warrior'
  | 'low_sea_hag'
  | 'low_river_drake'
  | 'low_giant_scorpion'
  | 'low_grizzly_bear'
  | "boss_ancient_red_dragon"
  | "boss_ancient_blue_dragon"
  | "boss_ancient_green_dragon"
  | "boss_ancient_white_dragon"
  | "boss_ancient_black_dragon"
  | "boss_ancient_gold_dragon"
  | "boss_ancient_silver_dragon"
  | "boss_void_cosmic_dragon"
  | "boss_balor"
  | "boss_marilith"
  | "boss_pit_fiend"
  | "boss_glabrezu"
  | "boss_nalfeshnee"
  | "boss_horned_devil"
  | "boss_ice_devil"
  | "boss_daemon_warlord"
  | "boss_purple_worm"
  | "boss_kaiju_behemoth"
  | "boss_behir"
  | "boss_colossal_roc"
  | "boss_storm_giant_king"
  | "boss_cloud_giant_noble"
  | "boss_iron_golem_juggernaut"
  | "boss_radiant_phoenix"
  | "boss_aboleth_sovereign"
  | "boss_neothelid"
  | "boss_shoggoth"
  | "boss_star_spawn_horror"
  | "boss_solar_archangel"
  | "boss_planetar_avenger"
  | "boss_inevitable_marut"
  | "boss_fey_eldest_monarch"
  | "boss_death_knight_warlord"
  | "boss_vampire_empress"
  | "boss_mummy_pharaoh"
  | "boss_nightwalker"
  | "boss_skull_lord"
  | "boss_dracolich"
  | "boss_banshee_queen"
  | "boss_flesh_colossus"
  | "boss_archmage_tyrant"
  | "boss_hellknight_paralictor"
  | "boss_syndicate_kingpin"
  | "boss_dread_pirate_admiral"
  | "boss_high_inquisitor"
  | "boss_archdruid_blightlord"
  | "boss_warlord_emperor"
  | "boss_clockwork_artificer"
  | "mid_minotaur"
  | "mid_mimic"
  | "mid_gargoyle"
  | "mid_rust_monster"
  | "mid_cloaker"
  | "mid_gibbering_mouther"
  | "mid_roper"
  | "mid_otyugh"
  | "mid_owlbear"
  | "mid_manticore"
  | "mid_basilisk"
  | "mid_griffon"
  | "mid_winter_wolf"
  | "mid_bulette"
  | "mid_hydra"
  | "mid_gorgon"
  | "mid_medusa"
  | "mid_harpy"
  | "mid_werewolf"
  | "mid_lamia"
  | "mid_ettin"
  | "mid_stone_giant"
  | "mid_fire_giant"
  | "mid_annis_hag"
  | "mid_earth_elemental"
  | "mid_air_elemental"
  | "mid_ice_elemental"
  | "mid_magma_elemental"
  | "mid_efreeti"
  | "mid_djinni"
  | "mid_marid"
  | "mid_shaitan"
  | "mid_hell_hound"
  | "mid_nightmare"
  | "mid_barghest"
  | "mid_shadow_fiend"
  | "mid_ankheg"
  | "mid_ettercap"
  | "mid_shadow_drake"
  | "mid_phase_spider"
  | "mid_flesh_golem"
  | "mid_clay_golem"
  | "mid_animated_armor"
  | "mid_shield_guardian"
  | "mid_orc_warchief"
  | "mid_hobgoblin_general"
  | "mid_cavern_elf_assassin"
  | "mid_dark_cult_leader"
  | "und_skeletal_archer"
  | "und_skeletal_champion"
  | "und_skeletal_mage"
  | "und_skeletal_hulk"
  | "und_barrow_wight"
  | "und_ghast"
  | "und_zombie_hound"
  | "und_zombie_ogre"
  | "und_wraith"
  | "und_banshee"
  | "und_allip"
  | "und_ghostly_mariner"
  | "und_bodak"
  | "und_mohrg"
  | "und_dullahan"
  | "und_attic_whisperer"
  | "und_vampire_count"
  | "und_vampire_spawn"
  | "und_jiang_shi"
  | "und_lich_archmage"
  | "und_demilich"
  | "und_mummy_guardian"
  | "und_undead_owlbear"
  | "und_ossuary_construct"
  | "hum_town_watch_guard"
  | "hum_watch_captain"
  | "hum_heavy_crossbowman"
  | "hum_mercenary_pikeman"
  | "hum_gladiator"
  | "hum_berserker_barbarian"
  | "hum_dwarven_shieldbreaker"
  | "hum_sellsword_duelist"
  | "hum_cutthroat_rogue"
  | "hum_highwayman_bandit"
  | "hum_pirate_captain"
  | "hum_pirate_deckhand"
  | "hum_bounty_hunter"
  | "hum_goblin_alchemist_bomber"
  | "hum_wilderness_ranger"
  | "hum_masked_poisoner"
  | "hum_battle_mage"
  | "hum_druid_herbalist"
  | "hum_warpriest_zealot"
  | "hum_witch_hexer"
  | "hum_merchant_prince"
  | "hum_grim_inquisitor"
  | "hum_gnome_tinker"
  | "hum_dwarven_runesmith";

export interface BestiaryFallbackSheetMeta {
  readonly id: BestiaryFallbackSheetId;
  readonly assetPath: string;
  readonly cols: number;
  readonly rows: number;
  readonly insetRatio: number;
  readonly bottomInsetRatio?: number;
  readonly alreadyTransparent?: boolean;
  readonly label: string;
}

export interface BestiaryFallbackSpriteCell {
  readonly id: BestiaryFallbackSpriteId;
  readonly sheetId: BestiaryFallbackSheetId;
  readonly col: number;
  readonly row: number;
  readonly label: string;
}

export const BESTIARY_FALLBACK_SHEET_METADATA: Readonly<
  Record<BestiaryFallbackSheetId, BestiaryFallbackSheetMeta>
> = {
  'bestiary-fallback-humanoids': {
    id: 'bestiary-fallback-humanoids',
    assetPath: 'src/assets/images/bestiary_fallback_humanoids_1798399286767.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    bottomInsetRatio: 0.082,
    label: 'Bestiary Fallback — Humanoids',
  },
  'bestiary-fallback-fey-plants': {
    id: 'bestiary-fallback-fey-plants',
    assetPath: 'src/assets/images/bestiary_fallback_fey_plants_1798399286413.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    label: 'Bestiary Fallback — Fey & Plants',
  },
  'bestiary-fallback-giants-kin': {
    id: 'bestiary-fallback-giants-kin',
    assetPath: 'src/assets/images/bestiary_fallback_giants_kin_1798399290403.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    label: 'Bestiary Fallback — Giants & Monstrous Kin',
  },
  'bestiary-fallback-dragons-beasts': {
    id: 'bestiary-fallback-dragons-beasts',
    assetPath: 'src/assets/images/bestiary_fallback_dragons_beasts_1798399291273.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.028,
    label: 'Bestiary Fallback — Dragons, Vermin & Beasts',
  },
  'bestiary-fallback-planars-fiends': {
    id: 'bestiary-fallback-planars-fiends',
    assetPath: 'src/assets/images/bestiary_fallback_planars_fiends_1798399292410.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    label: 'Bestiary Fallback — Planars & Fiends',
  },
  'bestiary-fallback-aberrations-constructs': {
    id: 'bestiary-fallback-aberrations-constructs',
    assetPath: 'src/assets/images/bestiary_fallback_aberrations_constructs_1798399293470.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    label: 'Bestiary Fallback — Aberrations, Constructs & Oozes',
  },
  'bestiary-low-cr-dungeon-pest': {
    id: 'bestiary-low-cr-dungeon-pest',
    assetPath: 'src/assets/images/bestiary_low_cr_dungeon_pest_1798409394274.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    label: 'Bestiary Low-CR — Dungeon Pests & Minions',
  },
  'bestiary-low-cr-wilderness': {
    id: 'bestiary-low-cr-wilderness',
    assetPath: 'src/assets/images/bestiary_low_cr_wilderness_1798409394402.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    label: 'Bestiary Low-CR — Wilderness Beasts',
  },
  'bestiary-low-cr-creepy': {
    id: 'bestiary-low-cr-creepy',
    assetPath: 'src/assets/images/bestiary_low_cr_creepy_1798409396393.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    label: 'Bestiary Low-CR — Undead, Oozes & Horrors',
  },
  'bestiary-low-cr-kin': {
    id: 'bestiary-low-cr-kin',
    assetPath: 'src/assets/images/bestiary_low_cr_kin_1798409398802.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    label: 'Bestiary Low-CR — Monstrous Humanoids & Folk',
  },
  'bestiary-low-cr-planars': {
    id: 'bestiary-low-cr-planars',
    assetPath: 'src/assets/images/bestiary_low_cr_planars_1798409399843.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    label: 'Bestiary Low-CR — Tiny Planars, Scamps & Leshys',
  },
  'bestiary-low-cr-lvl3-bosses': {
    id: 'bestiary-low-cr-lvl3-bosses',
    assetPath: 'src/assets/images/bestiary_low_cr_lvl3_bosses_1798409401999.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    label: 'Bestiary Low-CR — Level 2–3 Iconic Monsters',
  },
  "bestiary-bosses-dragons-wyrms": { id: "bestiary-bosses-dragons-wyrms", assetPath: "src/assets/images/bestiary_bosses_dragons_wyrms.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Bosses — True Dragons & Wyrms" },
  "bestiary-bosses-fiend-lords": { id: "bestiary-bosses-fiend-lords", assetPath: "src/assets/images/bestiary_bosses_fiend_lords.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Bosses — Demon Lords & Archdevils" },
  "bestiary-bosses-titans-colossi": { id: "bestiary-bosses-titans-colossi", assetPath: "src/assets/images/bestiary_bosses_titans_colossi.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Bosses — Colossal Beasts, Titans & Behemoths" },
  "bestiary-bosses-eldritch-planar": { id: "bestiary-bosses-eldritch-planar", assetPath: "src/assets/images/bestiary_bosses_eldritch_planar.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Bosses — Eldritch & Planar Sovereigns" },
  "bestiary-bosses-undead-overlords": { id: "bestiary-bosses-undead-overlords", assetPath: "src/assets/images/bestiary_bosses_undead_overlords.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Bosses — Mythic Undead Overlords" },
  "bestiary-bosses-mortal-villains": { id: "bestiary-bosses-mortal-villains", assetPath: "src/assets/images/bestiary_bosses_mortal_villains.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Bosses — Mortal Campaign Arc-Villains" },
  "bestiary-mid-cr-dungeon-icons": { id: "bestiary-mid-cr-dungeon-icons", assetPath: "src/assets/images/bestiary_mid_cr_dungeon_icons.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Mid-CR — Classic Dungeon Threats" },
  "bestiary-mid-cr-monstrous-beasts": { id: "bestiary-mid-cr-monstrous-beasts", assetPath: "src/assets/images/bestiary_mid_cr_monstrous_beasts.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Mid-CR — Iconic Monstrous Beasts" },
  "bestiary-mid-cr-mythic-kin": { id: "bestiary-mid-cr-mythic-kin", assetPath: "src/assets/images/bestiary_mid_cr_mythic_kin.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Mid-CR — Mythic Humanoids, Hags & Giants" },
  "bestiary-mid-cr-elementals-genies": { id: "bestiary-mid-cr-elementals-genies", assetPath: "src/assets/images/bestiary_mid_cr_elementals_genies.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Mid-CR — Elementals & Genies" },
  "bestiary-mid-cr-fiends-horrors": { id: "bestiary-mid-cr-fiends-horrors", assetPath: "src/assets/images/bestiary_mid_cr_fiends_horrors.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Mid-CR — Fiends & Subterranean Horrors" },
  "bestiary-mid-cr-constructs-raiders": { id: "bestiary-mid-cr-constructs-raiders", assetPath: "src/assets/images/bestiary_mid_cr_constructs_raiders.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Mid-CR — Constructs & Veteran Raiders" },
  "bestiary-undead-skeletal-legion": { id: "bestiary-undead-skeletal-legion", assetPath: "src/assets/images/bestiary_undead_skeletal_legion.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Undead — Skeletal & Barrow Legion" },
  "bestiary-undead-incorporeal-horrors": { id: "bestiary-undead-incorporeal-horrors", assetPath: "src/assets/images/bestiary_undead_incorporeal_horrors.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Undead — Spectral & Cursed Horrors" },
  "bestiary-undead-lords-exotics": { id: "bestiary-undead-lords-exotics", assetPath: "src/assets/images/bestiary_undead_lords_exotics.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Undead — Lords, Vampires & Exotics" },
  "bestiary-humanoids-guards-mercs": { id: "bestiary-humanoids-guards-mercs", assetPath: "src/assets/images/bestiary_humanoids_guards_mercs.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Humanoids — Guards, Mercenaries & Warriors" },
  "bestiary-humanoids-rogues-pirates": { id: "bestiary-humanoids-rogues-pirates", assetPath: "src/assets/images/bestiary_humanoids_rogues_pirates.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Humanoids — Rogues, Pirates & Outlaws" },
  "bestiary-humanoids-casters-folk": { id: "bestiary-humanoids-casters-folk", assetPath: "src/assets/images/bestiary_humanoids_casters_folk.webp", cols: 4, rows: 2, insetRatio: 0.012, alreadyTransparent: true, label: "Bestiary Humanoids — Casters, Priests & Folk" },
};

export const BESTIARY_FALLBACK_SPRITES: Readonly<
  Record<BestiaryFallbackSpriteId, BestiaryFallbackSpriteCell>
> = {
  // Sheet 1: Humanoids
  fb_humanoid_noble: { id: 'fb_humanoid_noble', sheetId: 'bestiary-fallback-humanoids', col: 0, row: 0, label: 'Aristocratic Noble' },
  fb_humanoid_cleric: { id: 'fb_humanoid_cleric', sheetId: 'bestiary-fallback-humanoids', col: 1, row: 0, label: 'Armored Cleric' },
  fb_humanoid_bandit: { id: 'fb_humanoid_bandit', sheetId: 'bestiary-fallback-humanoids', col: 2, row: 0, label: 'Hooded Highwayman' },
  fb_humanoid_archer: { id: 'fb_humanoid_archer', sheetId: 'bestiary-fallback-humanoids', col: 3, row: 0, label: 'Forest Ranger Archer' },
  fb_humanoid_knight: { id: 'fb_humanoid_knight', sheetId: 'bestiary-fallback-humanoids', col: 0, row: 1, label: 'Steel-Plated Knight' },
  fb_humanoid_mage: { id: 'fb_humanoid_mage', sheetId: 'bestiary-fallback-humanoids', col: 1, row: 1, label: 'Arcane Wizard' },
  fb_humanoid_artisan: { id: 'fb_humanoid_artisan', sheetId: 'bestiary-fallback-humanoids', col: 2, row: 1, label: 'Dwarven Blacksmith' },
  fb_humanoid_elf_bard: { id: 'fb_humanoid_elf_bard', sheetId: 'bestiary-fallback-humanoids', col: 3, row: 1, label: 'Elven Bard' },

  // Sheet 2: Fey & Plants
  fb_fey_gremlin: { id: 'fb_fey_gremlin', sheetId: 'bestiary-fallback-fey-plants', col: 0, row: 0, label: 'Winged Gremlin' },
  fb_fey_dryad: { id: 'fb_fey_dryad', sheetId: 'bestiary-fallback-fey-plants', col: 1, row: 0, label: 'Autumn Dryad' },
  fb_fey_redcap: { id: 'fb_fey_redcap', sheetId: 'bestiary-fallback-fey-plants', col: 2, row: 0, label: 'Sinister Redcap' },
  fb_fey_sprite: { id: 'fb_fey_sprite', sheetId: 'bestiary-fallback-fey-plants', col: 3, row: 0, label: 'Woodland Sprite' },
  fb_plant_leshy: { id: 'fb_plant_leshy', sheetId: 'bestiary-fallback-fey-plants', col: 0, row: 1, label: 'Leaf Leshy' },
  fb_plant_treant: { id: 'fb_plant_treant', sheetId: 'bestiary-fallback-fey-plants', col: 1, row: 1, label: 'Mossy Treant' },
  fb_plant_carnivore: { id: 'fb_plant_carnivore', sheetId: 'bestiary-fallback-fey-plants', col: 2, row: 1, label: 'Carnivorous Flytrap' },
  fb_plant_fungus: { id: 'fb_plant_fungus', sheetId: 'bestiary-fallback-fey-plants', col: 3, row: 1, label: 'Bioluminescent Fungus' },

  // Sheet 3: Giants & Monstrous Kin
  fb_giant_hill: { id: 'fb_giant_hill', sheetId: 'bestiary-fallback-giants-kin', col: 0, row: 0, label: 'Hill Giant' },
  fb_giant_frost: { id: 'fb_giant_frost', sheetId: 'bestiary-fallback-giants-kin', col: 1, row: 0, label: 'Frost Giant' },
  fb_giant_troll: { id: 'fb_giant_troll', sheetId: 'bestiary-fallback-giants-kin', col: 2, row: 0, label: 'Cavern Troll' },
  fb_giant_cyclops: { id: 'fb_giant_cyclops', sheetId: 'bestiary-fallback-giants-kin', col: 3, row: 0, label: 'Armored Cyclops' },
  fb_kin_hobgoblin: { id: 'fb_kin_hobgoblin', sheetId: 'bestiary-fallback-giants-kin', col: 0, row: 1, label: 'Hobgoblin Soldier' },
  fb_kin_lizardfolk: { id: 'fb_kin_lizardfolk', sheetId: 'bestiary-fallback-giants-kin', col: 1, row: 1, label: 'Lizardfolk Warrior' },
  fb_kin_boggard: { id: 'fb_kin_boggard', sheetId: 'bestiary-fallback-giants-kin', col: 2, row: 1, label: 'Boggard Warrior' },
  fb_kin_xulgath: { id: 'fb_kin_xulgath', sheetId: 'bestiary-fallback-giants-kin', col: 3, row: 1, label: 'Xulgath Hunter' },

  // Sheet 4: Dragons, Giant Vermin & Beasts
  fb_dragon_chromatic: { id: 'fb_dragon_chromatic', sheetId: 'bestiary-fallback-dragons-beasts', col: 0, row: 0, label: 'Chromatic Dragon' },
  fb_dragon_wyvern: { id: 'fb_dragon_wyvern', sheetId: 'bestiary-fallback-dragons-beasts', col: 1, row: 0, label: 'Bronze Wyvern' },
  fb_dragon_linnorm: { id: 'fb_dragon_linnorm', sheetId: 'bestiary-fallback-dragons-beasts', col: 2, row: 0, label: 'Emerald Linnorm' },
  fb_dragon_faerie: { id: 'fb_dragon_faerie', sheetId: 'bestiary-fallback-dragons-beasts', col: 3, row: 0, label: 'Faerie Dragon' },
  fb_vermin_centipede: { id: 'fb_vermin_centipede', sheetId: 'bestiary-fallback-dragons-beasts', col: 0, row: 1, label: 'Giant Centipede' },
  fb_vermin_beetle: { id: 'fb_vermin_beetle', sheetId: 'bestiary-fallback-dragons-beasts', col: 1, row: 1, label: 'Giant Stag Beetle' },
  fb_vermin_wasp: { id: 'fb_vermin_wasp', sheetId: 'bestiary-fallback-dragons-beasts', col: 2, row: 1, label: 'Giant Wasp' },
  fb_beast_monstrous: { id: 'fb_beast_monstrous', sheetId: 'bestiary-fallback-dragons-beasts', col: 3, row: 1, label: 'Monstrous Manticore' },

  // Sheet 5: Planars, Fiends & Special
  fb_planar_angel: { id: 'fb_planar_angel', sheetId: 'bestiary-fallback-planars-fiends', col: 0, row: 0, label: 'Golden Angel' },
  fb_planar_azata: { id: 'fb_planar_azata', sheetId: 'bestiary-fallback-planars-fiends', col: 1, row: 0, label: 'Starry Azata' },
  fb_planar_psychopomp: { id: 'fb_planar_psychopomp', sheetId: 'bestiary-fallback-planars-fiends', col: 2, row: 0, label: 'Psychopomp Reaper' },
  fb_planar_demon: { id: 'fb_planar_demon', sheetId: 'bestiary-fallback-planars-fiends', col: 3, row: 0, label: 'Abyssal Demon' },
  fb_planar_devil: { id: 'fb_planar_devil', sheetId: 'bestiary-fallback-planars-fiends', col: 0, row: 1, label: 'Infernal Devil' },
  fb_planar_elemental_fire: { id: 'fb_planar_elemental_fire', sheetId: 'bestiary-fallback-planars-fiends', col: 1, row: 1, label: 'Fire Elemental' },
  fb_planar_formian: { id: 'fb_planar_formian', sheetId: 'bestiary-fallback-planars-fiends', col: 2, row: 1, label: 'Formian Warrior' },
  fb_planar_siktempora: { id: 'fb_planar_siktempora', sheetId: 'bestiary-fallback-planars-fiends', col: 3, row: 1, label: 'Temporal Siktempora' },

  // Sheet 6: Aberrations, Constructs, Oozes & Aquatics
  fb_aberration_tentacle: { id: 'fb_aberration_tentacle', sheetId: 'bestiary-fallback-aberrations-constructs', col: 0, row: 0, label: 'Mind-Horror Aberration' },
  fb_aberration_floating: { id: 'fb_aberration_floating', sheetId: 'bestiary-fallback-aberrations-constructs', col: 1, row: 0, label: 'Multi-Eyed Aberration' },
  fb_aberration_chitin: { id: 'fb_aberration_chitin', sheetId: 'bestiary-fallback-aberrations-constructs', col: 2, row: 0, label: 'Chitinous Aberration' },
  fb_construct_golem: { id: 'fb_construct_golem', sheetId: 'bestiary-fallback-aberrations-constructs', col: 3, row: 0, label: 'Rune Stone Golem' },
  fb_construct_animated: { id: 'fb_construct_animated', sheetId: 'bestiary-fallback-aberrations-constructs', col: 0, row: 1, label: 'Animated Armor' },
  fb_construct_poppet: { id: 'fb_construct_poppet', sheetId: 'bestiary-fallback-aberrations-constructs', col: 1, row: 1, label: 'Marionette Poppet' },
  fb_ooze_gelatinous: { id: 'fb_ooze_gelatinous', sheetId: 'bestiary-fallback-aberrations-constructs', col: 2, row: 1, label: 'Gelatinous Cube' },
  fb_aquatic_merfolk: { id: 'fb_aquatic_merfolk', sheetId: 'bestiary-fallback-aberrations-constructs', col: 3, row: 1, label: 'Deep-Sea Merfolk' },

  // Sheet 7: Low-CR Dungeon Pests & Minions
  low_animated_broom: { id: 'low_animated_broom', sheetId: 'bestiary-low-cr-dungeon-pest', col: 0, row: 0, label: 'Animated Broom' },
  low_flash_beetle: { id: 'low_flash_beetle', sheetId: 'bestiary-low-cr-dungeon-pest', col: 1, row: 0, label: 'Flash Beetle' },
  low_spider_swarm: { id: 'low_spider_swarm', sheetId: 'bestiary-low-cr-dungeon-pest', col: 2, row: 0, label: 'Spider Swarm' },
  low_viper: { id: 'low_viper', sheetId: 'bestiary-low-cr-dungeon-pest', col: 3, row: 0, label: 'Venomous Viper' },
  low_goblin_pyro: { id: 'low_goblin_pyro', sheetId: 'bestiary-low-cr-dungeon-pest', col: 0, row: 1, label: 'Goblin Pyro' },
  low_goblin_dog: { id: 'low_goblin_dog', sheetId: 'bestiary-low-cr-dungeon-pest', col: 1, row: 1, label: 'Goblin Dog' },
  low_kobold_mage: { id: 'low_kobold_mage', sheetId: 'bestiary-low-cr-dungeon-pest', col: 2, row: 1, label: 'Kobold Cavern Mage' },
  low_tooth_fairy: { id: 'low_tooth_fairy', sheetId: 'bestiary-low-cr-dungeon-pest', col: 3, row: 1, label: 'Tooth Fairy' },

  // Sheet 8: Low-CR Wilderness Beasts & Critters
  low_giant_frog: { id: 'low_giant_frog', sheetId: 'bestiary-low-cr-wilderness', col: 0, row: 0, label: 'Giant Frog' },
  low_giant_gecko: { id: 'low_giant_gecko', sheetId: 'bestiary-low-cr-wilderness', col: 1, row: 0, label: 'Giant Gecko' },
  low_boar: { id: 'low_boar', sheetId: 'bestiary-low-cr-wilderness', col: 2, row: 0, label: 'Wild Boar' },
  low_hyena: { id: 'low_hyena', sheetId: 'bestiary-low-cr-wilderness', col: 3, row: 0, label: 'Savanna Hyena' },
  low_giant_bat: { id: 'low_giant_bat', sheetId: 'bestiary-low-cr-wilderness', col: 0, row: 1, label: 'Giant Bat' },
  low_velociraptor: { id: 'low_velociraptor', sheetId: 'bestiary-low-cr-wilderness', col: 1, row: 1, label: 'Velociraptor' },
  low_badger: { id: 'low_badger', sheetId: 'bestiary-low-cr-wilderness', col: 2, row: 1, label: 'Striped Badger' },
  low_eagle: { id: 'low_eagle', sheetId: 'bestiary-low-cr-wilderness', col: 3, row: 1, label: 'Golden Eagle' },

  // Sheet 9: Low-CR Undead, Oozes & Dungeon Horrors
  low_reefclaw: { id: 'low_reefclaw', sheetId: 'bestiary-low-cr-creepy', col: 0, row: 0, label: 'Reefclaw' },
  low_goblin_snake: { id: 'low_goblin_snake', sheetId: 'bestiary-low-cr-creepy', col: 1, row: 0, label: 'Goblin Snake' },
  low_sinspawn: { id: 'low_sinspawn', sheetId: 'bestiary-low-cr-creepy', col: 2, row: 0, label: 'Sinspawn' },
  low_wererat: { id: 'low_wererat', sheetId: 'bestiary-low-cr-creepy', col: 3, row: 0, label: 'Wererat' },
  low_draugr: { id: 'low_draugr', sheetId: 'bestiary-low-cr-creepy', col: 0, row: 1, label: 'Drowned Draugr' },
  low_skeletal_horse: { id: 'low_skeletal_horse', sheetId: 'bestiary-low-cr-creepy', col: 1, row: 1, label: 'Skeletal Horse' },
  low_severed_head: { id: 'low_severed_head', sheetId: 'bestiary-low-cr-creepy', col: 2, row: 1, label: 'Severed Head' },
  low_gutter_ooze: { id: 'low_gutter_ooze', sheetId: 'bestiary-low-cr-creepy', col: 3, row: 1, label: 'Gutter Ooze' },

  // Sheet 10: Low-CR Monstrous Humanoids & Folk
  low_bugbear: { id: 'low_bugbear', sheetId: 'bestiary-low-cr-kin', col: 0, row: 0, label: 'Bugbear Stalker' },
  low_duergar: { id: 'low_duergar', sheetId: 'bestiary-low-cr-kin', col: 1, row: 0, label: 'Hryngar Sharpshooter' },
  low_dero: { id: 'low_dero', sheetId: 'bestiary-low-cr-kin', col: 2, row: 0, label: 'Dero Stalker' },
  low_caligni: { id: 'low_caligni', sheetId: 'bestiary-low-cr-kin', col: 3, row: 0, label: 'Caligni Skulker' },
  low_serpentfolk: { id: 'low_serpentfolk', sheetId: 'bestiary-low-cr-kin', col: 0, row: 1, label: 'Serpentfolk Warrior' },
  low_tengu_sneak: { id: 'low_tengu_sneak', sheetId: 'bestiary-low-cr-kin', col: 1, row: 1, label: 'Tengu Sneak' },
  low_catfolk_pouncer: { id: 'low_catfolk_pouncer', sheetId: 'bestiary-low-cr-kin', col: 2, row: 1, label: 'Catfolk Pouncer' },
  low_deep_one: { id: 'low_deep_one', sheetId: 'bestiary-low-cr-kin', col: 3, row: 1, label: 'Deep One' },

  // Sheet 11: Low-CR Tiny Planars, Scamps, Constructs & Leshys
  low_imp: { id: 'low_imp', sheetId: 'bestiary-low-cr-planars', col: 0, row: 0, label: 'Imp' },
  low_fire_scamp: { id: 'low_fire_scamp', sheetId: 'bestiary-low-cr-planars', col: 1, row: 0, label: 'Fire Scamp' },
  low_arbiter: { id: 'low_arbiter', sheetId: 'bestiary-low-cr-planars', col: 2, row: 0, label: 'Arbiter Aeon' },
  low_cassisian: { id: 'low_cassisian', sheetId: 'bestiary-low-cr-planars', col: 3, row: 0, label: 'Cassisian Angel' },
  low_nosoi: { id: 'low_nosoi', sheetId: 'bestiary-low-cr-planars', col: 0, row: 1, label: 'Nosoi Psychopomp' },
  low_lyrakien: { id: 'low_lyrakien', sheetId: 'bestiary-low-cr-planars', col: 1, row: 1, label: 'Lyrakien Azata' },
  low_homunculus: { id: 'low_homunculus', sheetId: 'bestiary-low-cr-planars', col: 2, row: 1, label: 'Homunculus' },
  low_gourd_leshy: { id: 'low_gourd_leshy', sheetId: 'bestiary-low-cr-planars', col: 3, row: 1, label: 'Gourd Leshy' },

  // Sheet 12: Level 2–3 Iconic Monsters & Mini-Bosses
  low_cockatrice: { id: 'low_cockatrice', sheetId: 'bestiary-low-cr-lvl3-bosses', col: 0, row: 0, label: 'Cockatrice' },
  low_chupacabra: { id: 'low_chupacabra', sheetId: 'bestiary-low-cr-lvl3-bosses', col: 1, row: 0, label: 'Chupacabra' },
  low_hippogriff: { id: 'low_hippogriff', sheetId: 'bestiary-low-cr-lvl3-bosses', col: 2, row: 0, label: 'Hippogriff' },
  low_ogre_warrior: { id: 'low_ogre_warrior', sheetId: 'bestiary-low-cr-lvl3-bosses', col: 3, row: 0, label: 'Ogre Warrior' },
  low_sea_hag: { id: 'low_sea_hag', sheetId: 'bestiary-low-cr-lvl3-bosses', col: 0, row: 1, label: 'Sea Hag' },
  low_river_drake: { id: 'low_river_drake', sheetId: 'bestiary-low-cr-lvl3-bosses', col: 1, row: 1, label: 'River Drake' },
  low_giant_scorpion: { id: 'low_giant_scorpion', sheetId: 'bestiary-low-cr-lvl3-bosses', col: 2, row: 1, label: 'Giant Scorpion' },
  low_grizzly_bear: { id: 'low_grizzly_bear', sheetId: 'bestiary-low-cr-lvl3-bosses', col: 3, row: 1, label: 'Grizzly Bear' },
  boss_ancient_red_dragon: { id: "boss_ancient_red_dragon", sheetId: "bestiary-bosses-dragons-wyrms", col: 0, row: 0, label: "Ancient Red Dragon" },
  boss_ancient_blue_dragon: { id: "boss_ancient_blue_dragon", sheetId: "bestiary-bosses-dragons-wyrms", col: 1, row: 0, label: "Ancient Blue Dragon" },
  boss_ancient_green_dragon: { id: "boss_ancient_green_dragon", sheetId: "bestiary-bosses-dragons-wyrms", col: 2, row: 0, label: "Ancient Green Dragon" },
  boss_ancient_white_dragon: { id: "boss_ancient_white_dragon", sheetId: "bestiary-bosses-dragons-wyrms", col: 3, row: 0, label: "Ancient White Dragon" },
  boss_ancient_black_dragon: { id: "boss_ancient_black_dragon", sheetId: "bestiary-bosses-dragons-wyrms", col: 0, row: 1, label: "Ancient Black Dragon" },
  boss_ancient_gold_dragon: { id: "boss_ancient_gold_dragon", sheetId: "bestiary-bosses-dragons-wyrms", col: 1, row: 1, label: "Ancient Gold Dragon" },
  boss_ancient_silver_dragon: { id: "boss_ancient_silver_dragon", sheetId: "bestiary-bosses-dragons-wyrms", col: 2, row: 1, label: "Ancient Silver Dragon" },
  boss_void_cosmic_dragon: { id: "boss_void_cosmic_dragon", sheetId: "bestiary-bosses-dragons-wyrms", col: 3, row: 1, label: "Void Cosmic Dragon" },
  boss_balor: { id: "boss_balor", sheetId: "bestiary-bosses-fiend-lords", col: 0, row: 0, label: "Balor" },
  boss_marilith: { id: "boss_marilith", sheetId: "bestiary-bosses-fiend-lords", col: 1, row: 0, label: "Marilith" },
  boss_pit_fiend: { id: "boss_pit_fiend", sheetId: "bestiary-bosses-fiend-lords", col: 2, row: 0, label: "Pit Fiend" },
  boss_glabrezu: { id: "boss_glabrezu", sheetId: "bestiary-bosses-fiend-lords", col: 3, row: 0, label: "Glabrezu" },
  boss_nalfeshnee: { id: "boss_nalfeshnee", sheetId: "bestiary-bosses-fiend-lords", col: 0, row: 1, label: "Nalfeshnee" },
  boss_horned_devil: { id: "boss_horned_devil", sheetId: "bestiary-bosses-fiend-lords", col: 1, row: 1, label: "Horned Devil" },
  boss_ice_devil: { id: "boss_ice_devil", sheetId: "bestiary-bosses-fiend-lords", col: 2, row: 1, label: "Ice Devil" },
  boss_daemon_warlord: { id: "boss_daemon_warlord", sheetId: "bestiary-bosses-fiend-lords", col: 3, row: 1, label: "Daemon Warlord" },
  boss_purple_worm: { id: "boss_purple_worm", sheetId: "bestiary-bosses-titans-colossi", col: 0, row: 0, label: "Purple Worm" },
  boss_kaiju_behemoth: { id: "boss_kaiju_behemoth", sheetId: "bestiary-bosses-titans-colossi", col: 1, row: 0, label: "Apocalyptic Kaiju Behemoth" },
  boss_behir: { id: "boss_behir", sheetId: "bestiary-bosses-titans-colossi", col: 2, row: 0, label: "Behir" },
  boss_colossal_roc: { id: "boss_colossal_roc", sheetId: "bestiary-bosses-titans-colossi", col: 3, row: 0, label: "Colossal Roc" },
  boss_storm_giant_king: { id: "boss_storm_giant_king", sheetId: "bestiary-bosses-titans-colossi", col: 0, row: 1, label: "Storm Giant King" },
  boss_cloud_giant_noble: { id: "boss_cloud_giant_noble", sheetId: "bestiary-bosses-titans-colossi", col: 1, row: 1, label: "Cloud Giant Noble" },
  boss_iron_golem_juggernaut: { id: "boss_iron_golem_juggernaut", sheetId: "bestiary-bosses-titans-colossi", col: 2, row: 1, label: "Iron Golem Juggernaut" },
  boss_radiant_phoenix: { id: "boss_radiant_phoenix", sheetId: "bestiary-bosses-titans-colossi", col: 3, row: 1, label: "Radiant Phoenix" },
  boss_aboleth_sovereign: { id: "boss_aboleth_sovereign", sheetId: "bestiary-bosses-eldritch-planar", col: 0, row: 0, label: "Aboleth Sovereign" },
  boss_neothelid: { id: "boss_neothelid", sheetId: "bestiary-bosses-eldritch-planar", col: 1, row: 0, label: "Neothelid" },
  boss_shoggoth: { id: "boss_shoggoth", sheetId: "bestiary-bosses-eldritch-planar", col: 2, row: 0, label: "Shoggoth" },
  boss_star_spawn_horror: { id: "boss_star_spawn_horror", sheetId: "bestiary-bosses-eldritch-planar", col: 3, row: 0, label: "Star-Spawn Cosmic Horror" },
  boss_solar_archangel: { id: "boss_solar_archangel", sheetId: "bestiary-bosses-eldritch-planar", col: 0, row: 1, label: "Solar Archangel" },
  boss_planetar_avenger: { id: "boss_planetar_avenger", sheetId: "bestiary-bosses-eldritch-planar", col: 1, row: 1, label: "Planetar Avenger" },
  boss_inevitable_marut: { id: "boss_inevitable_marut", sheetId: "bestiary-bosses-eldritch-planar", col: 2, row: 1, label: "Inevitable Marut" },
  boss_fey_eldest_monarch: { id: "boss_fey_eldest_monarch", sheetId: "bestiary-bosses-eldritch-planar", col: 3, row: 1, label: "Fey Eldest Monarch" },
  boss_death_knight_warlord: { id: "boss_death_knight_warlord", sheetId: "bestiary-bosses-undead-overlords", col: 0, row: 0, label: "Death Knight Warlord" },
  boss_vampire_empress: { id: "boss_vampire_empress", sheetId: "bestiary-bosses-undead-overlords", col: 1, row: 0, label: "Vampire Empress" },
  boss_mummy_pharaoh: { id: "boss_mummy_pharaoh", sheetId: "bestiary-bosses-undead-overlords", col: 2, row: 0, label: "Mummy Pharaoh" },
  boss_nightwalker: { id: "boss_nightwalker", sheetId: "bestiary-bosses-undead-overlords", col: 3, row: 0, label: "Nightwalker" },
  boss_skull_lord: { id: "boss_skull_lord", sheetId: "bestiary-bosses-undead-overlords", col: 0, row: 1, label: "Skull Lord" },
  boss_dracolich: { id: "boss_dracolich", sheetId: "bestiary-bosses-undead-overlords", col: 1, row: 1, label: "Dracolich" },
  boss_banshee_queen: { id: "boss_banshee_queen", sheetId: "bestiary-bosses-undead-overlords", col: 2, row: 1, label: "Banshee Queen" },
  boss_flesh_colossus: { id: "boss_flesh_colossus", sheetId: "bestiary-bosses-undead-overlords", col: 3, row: 1, label: "Flesh Colossus" },
  boss_archmage_tyrant: { id: "boss_archmage_tyrant", sheetId: "bestiary-bosses-mortal-villains", col: 0, row: 0, label: "Archmage Tyrant" },
  boss_hellknight_paralictor: { id: "boss_hellknight_paralictor", sheetId: "bestiary-bosses-mortal-villains", col: 1, row: 0, label: "Hellknight Paralictor" },
  boss_syndicate_kingpin: { id: "boss_syndicate_kingpin", sheetId: "bestiary-bosses-mortal-villains", col: 2, row: 0, label: "Crime Syndicate Kingpin" },
  boss_dread_pirate_admiral: { id: "boss_dread_pirate_admiral", sheetId: "bestiary-bosses-mortal-villains", col: 3, row: 0, label: "Dread Pirate Admiral" },
  boss_high_inquisitor: { id: "boss_high_inquisitor", sheetId: "bestiary-bosses-mortal-villains", col: 0, row: 1, label: "High Inquisitor" },
  boss_archdruid_blightlord: { id: "boss_archdruid_blightlord", sheetId: "bestiary-bosses-mortal-villains", col: 1, row: 1, label: "Archdruid Blightlord" },
  boss_warlord_emperor: { id: "boss_warlord_emperor", sheetId: "bestiary-bosses-mortal-villains", col: 2, row: 1, label: "Warlord Emperor" },
  boss_clockwork_artificer: { id: "boss_clockwork_artificer", sheetId: "bestiary-bosses-mortal-villains", col: 3, row: 1, label: "Clockwork Artificer Mastermind" },
  mid_minotaur: { id: "mid_minotaur", sheetId: "bestiary-mid-cr-dungeon-icons", col: 0, row: 0, label: "Minotaur" },
  mid_mimic: { id: "mid_mimic", sheetId: "bestiary-mid-cr-dungeon-icons", col: 1, row: 0, label: "Mimic" },
  mid_gargoyle: { id: "mid_gargoyle", sheetId: "bestiary-mid-cr-dungeon-icons", col: 2, row: 0, label: "Gargoyle" },
  mid_rust_monster: { id: "mid_rust_monster", sheetId: "bestiary-mid-cr-dungeon-icons", col: 3, row: 0, label: "Rust Monster" },
  mid_cloaker: { id: "mid_cloaker", sheetId: "bestiary-mid-cr-dungeon-icons", col: 0, row: 1, label: "Cloaker" },
  mid_gibbering_mouther: { id: "mid_gibbering_mouther", sheetId: "bestiary-mid-cr-dungeon-icons", col: 1, row: 1, label: "Gibbering Mouther" },
  mid_roper: { id: "mid_roper", sheetId: "bestiary-mid-cr-dungeon-icons", col: 2, row: 1, label: "Roper" },
  mid_otyugh: { id: "mid_otyugh", sheetId: "bestiary-mid-cr-dungeon-icons", col: 3, row: 1, label: "Otyugh" },
  mid_owlbear: { id: "mid_owlbear", sheetId: "bestiary-mid-cr-monstrous-beasts", col: 0, row: 0, label: "Owlbear" },
  mid_manticore: { id: "mid_manticore", sheetId: "bestiary-mid-cr-monstrous-beasts", col: 1, row: 0, label: "Manticore" },
  mid_basilisk: { id: "mid_basilisk", sheetId: "bestiary-mid-cr-monstrous-beasts", col: 2, row: 0, label: "Basilisk" },
  mid_griffon: { id: "mid_griffon", sheetId: "bestiary-mid-cr-monstrous-beasts", col: 3, row: 0, label: "Griffon" },
  mid_winter_wolf: { id: "mid_winter_wolf", sheetId: "bestiary-mid-cr-monstrous-beasts", col: 0, row: 1, label: "Winter Wolf" },
  mid_bulette: { id: "mid_bulette", sheetId: "bestiary-mid-cr-monstrous-beasts", col: 1, row: 1, label: "Bulette" },
  mid_hydra: { id: "mid_hydra", sheetId: "bestiary-mid-cr-monstrous-beasts", col: 2, row: 1, label: "Hydra" },
  mid_gorgon: { id: "mid_gorgon", sheetId: "bestiary-mid-cr-monstrous-beasts", col: 3, row: 1, label: "Gorgon" },
  mid_medusa: { id: "mid_medusa", sheetId: "bestiary-mid-cr-mythic-kin", col: 0, row: 0, label: "Medusa" },
  mid_harpy: { id: "mid_harpy", sheetId: "bestiary-mid-cr-mythic-kin", col: 1, row: 0, label: "Harpy" },
  mid_werewolf: { id: "mid_werewolf", sheetId: "bestiary-mid-cr-mythic-kin", col: 2, row: 0, label: "Werewolf" },
  mid_lamia: { id: "mid_lamia", sheetId: "bestiary-mid-cr-mythic-kin", col: 3, row: 0, label: "Lamia" },
  mid_ettin: { id: "mid_ettin", sheetId: "bestiary-mid-cr-mythic-kin", col: 0, row: 1, label: "Ettin" },
  mid_stone_giant: { id: "mid_stone_giant", sheetId: "bestiary-mid-cr-mythic-kin", col: 1, row: 1, label: "Stone Giant" },
  mid_fire_giant: { id: "mid_fire_giant", sheetId: "bestiary-mid-cr-mythic-kin", col: 2, row: 1, label: "Fire Giant" },
  mid_annis_hag: { id: "mid_annis_hag", sheetId: "bestiary-mid-cr-mythic-kin", col: 3, row: 1, label: "Annis Hag" },
  mid_earth_elemental: { id: "mid_earth_elemental", sheetId: "bestiary-mid-cr-elementals-genies", col: 0, row: 0, label: "Earth Elemental" },
  mid_air_elemental: { id: "mid_air_elemental", sheetId: "bestiary-mid-cr-elementals-genies", col: 1, row: 0, label: "Air Elemental" },
  mid_ice_elemental: { id: "mid_ice_elemental", sheetId: "bestiary-mid-cr-elementals-genies", col: 2, row: 0, label: "Ice Elemental" },
  mid_magma_elemental: { id: "mid_magma_elemental", sheetId: "bestiary-mid-cr-elementals-genies", col: 3, row: 0, label: "Magma Elemental" },
  mid_efreeti: { id: "mid_efreeti", sheetId: "bestiary-mid-cr-elementals-genies", col: 0, row: 1, label: "Efreeti" },
  mid_djinni: { id: "mid_djinni", sheetId: "bestiary-mid-cr-elementals-genies", col: 1, row: 1, label: "Djinni" },
  mid_marid: { id: "mid_marid", sheetId: "bestiary-mid-cr-elementals-genies", col: 2, row: 1, label: "Marid" },
  mid_shaitan: { id: "mid_shaitan", sheetId: "bestiary-mid-cr-elementals-genies", col: 3, row: 1, label: "Shaitan" },
  mid_hell_hound: { id: "mid_hell_hound", sheetId: "bestiary-mid-cr-fiends-horrors", col: 0, row: 0, label: "Hell Hound" },
  mid_nightmare: { id: "mid_nightmare", sheetId: "bestiary-mid-cr-fiends-horrors", col: 1, row: 0, label: "Nightmare" },
  mid_barghest: { id: "mid_barghest", sheetId: "bestiary-mid-cr-fiends-horrors", col: 2, row: 0, label: "Barghest" },
  mid_shadow_fiend: { id: "mid_shadow_fiend", sheetId: "bestiary-mid-cr-fiends-horrors", col: 3, row: 0, label: "Shadow Fiend" },
  mid_ankheg: { id: "mid_ankheg", sheetId: "bestiary-mid-cr-fiends-horrors", col: 0, row: 1, label: "Ankheg" },
  mid_ettercap: { id: "mid_ettercap", sheetId: "bestiary-mid-cr-fiends-horrors", col: 1, row: 1, label: "Ettercap" },
  mid_shadow_drake: { id: "mid_shadow_drake", sheetId: "bestiary-mid-cr-fiends-horrors", col: 2, row: 1, label: "Shadow Drake" },
  mid_phase_spider: { id: "mid_phase_spider", sheetId: "bestiary-mid-cr-fiends-horrors", col: 3, row: 1, label: "Phase Spider" },
  mid_flesh_golem: { id: "mid_flesh_golem", sheetId: "bestiary-mid-cr-constructs-raiders", col: 0, row: 0, label: "Flesh Golem" },
  mid_clay_golem: { id: "mid_clay_golem", sheetId: "bestiary-mid-cr-constructs-raiders", col: 1, row: 0, label: "Clay Golem" },
  mid_animated_armor: { id: "mid_animated_armor", sheetId: "bestiary-mid-cr-constructs-raiders", col: 2, row: 0, label: "Animated Armor" },
  mid_shield_guardian: { id: "mid_shield_guardian", sheetId: "bestiary-mid-cr-constructs-raiders", col: 3, row: 0, label: "Shield Guardian" },
  mid_orc_warchief: { id: "mid_orc_warchief", sheetId: "bestiary-mid-cr-constructs-raiders", col: 0, row: 1, label: "Orc Warchief" },
  mid_hobgoblin_general: { id: "mid_hobgoblin_general", sheetId: "bestiary-mid-cr-constructs-raiders", col: 1, row: 1, label: "Hobgoblin General" },
  mid_cavern_elf_assassin: { id: "mid_cavern_elf_assassin", sheetId: "bestiary-mid-cr-constructs-raiders", col: 2, row: 1, label: "Cavern-Elf Assassin" },
  mid_dark_cult_leader: { id: "mid_dark_cult_leader", sheetId: "bestiary-mid-cr-constructs-raiders", col: 3, row: 1, label: "Dark Cult Leader" },
  und_skeletal_archer: { id: "und_skeletal_archer", sheetId: "bestiary-undead-skeletal-legion", col: 0, row: 0, label: "Skeletal Archer" },
  und_skeletal_champion: { id: "und_skeletal_champion", sheetId: "bestiary-undead-skeletal-legion", col: 1, row: 0, label: "Skeletal Champion" },
  und_skeletal_mage: { id: "und_skeletal_mage", sheetId: "bestiary-undead-skeletal-legion", col: 2, row: 0, label: "Skeletal Mage" },
  und_skeletal_hulk: { id: "und_skeletal_hulk", sheetId: "bestiary-undead-skeletal-legion", col: 3, row: 0, label: "Skeletal Hulk" },
  und_barrow_wight: { id: "und_barrow_wight", sheetId: "bestiary-undead-skeletal-legion", col: 0, row: 1, label: "Barrow Wight" },
  und_ghast: { id: "und_ghast", sheetId: "bestiary-undead-skeletal-legion", col: 1, row: 1, label: "Ghast" },
  und_zombie_hound: { id: "und_zombie_hound", sheetId: "bestiary-undead-skeletal-legion", col: 2, row: 1, label: "Zombie Hound" },
  und_zombie_ogre: { id: "und_zombie_ogre", sheetId: "bestiary-undead-skeletal-legion", col: 3, row: 1, label: "Zombie Ogre" },
  und_wraith: { id: "und_wraith", sheetId: "bestiary-undead-incorporeal-horrors", col: 0, row: 0, label: "Wraith" },
  und_banshee: { id: "und_banshee", sheetId: "bestiary-undead-incorporeal-horrors", col: 1, row: 0, label: "Banshee" },
  und_allip: { id: "und_allip", sheetId: "bestiary-undead-incorporeal-horrors", col: 2, row: 0, label: "Allip" },
  und_ghostly_mariner: { id: "und_ghostly_mariner", sheetId: "bestiary-undead-incorporeal-horrors", col: 3, row: 0, label: "Ghostly Mariner" },
  und_bodak: { id: "und_bodak", sheetId: "bestiary-undead-incorporeal-horrors", col: 0, row: 1, label: "Bodak" },
  und_mohrg: { id: "und_mohrg", sheetId: "bestiary-undead-incorporeal-horrors", col: 1, row: 1, label: "Mohrg" },
  und_dullahan: { id: "und_dullahan", sheetId: "bestiary-undead-incorporeal-horrors", col: 2, row: 1, label: "Dullahan" },
  und_attic_whisperer: { id: "und_attic_whisperer", sheetId: "bestiary-undead-incorporeal-horrors", col: 3, row: 1, label: "Attic Whisperer" },
  und_vampire_count: { id: "und_vampire_count", sheetId: "bestiary-undead-lords-exotics", col: 0, row: 0, label: "Vampire Count" },
  und_vampire_spawn: { id: "und_vampire_spawn", sheetId: "bestiary-undead-lords-exotics", col: 1, row: 0, label: "Vampire Spawn" },
  und_jiang_shi: { id: "und_jiang_shi", sheetId: "bestiary-undead-lords-exotics", col: 2, row: 0, label: "Jiang-Shi" },
  und_lich_archmage: { id: "und_lich_archmage", sheetId: "bestiary-undead-lords-exotics", col: 3, row: 0, label: "Lich Archmage" },
  und_demilich: { id: "und_demilich", sheetId: "bestiary-undead-lords-exotics", col: 0, row: 1, label: "Demilich" },
  und_mummy_guardian: { id: "und_mummy_guardian", sheetId: "bestiary-undead-lords-exotics", col: 1, row: 1, label: "Mummy Guardian" },
  und_undead_owlbear: { id: "und_undead_owlbear", sheetId: "bestiary-undead-lords-exotics", col: 2, row: 1, label: "Undead Owlbear" },
  und_ossuary_construct: { id: "und_ossuary_construct", sheetId: "bestiary-undead-lords-exotics", col: 3, row: 1, label: "Ossuary Bone Construct" },
  hum_town_watch_guard: { id: "hum_town_watch_guard", sheetId: "bestiary-humanoids-guards-mercs", col: 0, row: 0, label: "Town Watch Guard" },
  hum_watch_captain: { id: "hum_watch_captain", sheetId: "bestiary-humanoids-guards-mercs", col: 1, row: 0, label: "Watch Captain" },
  hum_heavy_crossbowman: { id: "hum_heavy_crossbowman", sheetId: "bestiary-humanoids-guards-mercs", col: 2, row: 0, label: "Heavy Crossbowman" },
  hum_mercenary_pikeman: { id: "hum_mercenary_pikeman", sheetId: "bestiary-humanoids-guards-mercs", col: 3, row: 0, label: "Mercenary Pikeman" },
  hum_gladiator: { id: "hum_gladiator", sheetId: "bestiary-humanoids-guards-mercs", col: 0, row: 1, label: "Gladiator" },
  hum_berserker_barbarian: { id: "hum_berserker_barbarian", sheetId: "bestiary-humanoids-guards-mercs", col: 1, row: 1, label: "Berserker Barbarian" },
  hum_dwarven_shieldbreaker: { id: "hum_dwarven_shieldbreaker", sheetId: "bestiary-humanoids-guards-mercs", col: 2, row: 1, label: "Dwarven Shieldbreaker" },
  hum_sellsword_duelist: { id: "hum_sellsword_duelist", sheetId: "bestiary-humanoids-guards-mercs", col: 3, row: 1, label: "Sellsword Duelist" },
  hum_cutthroat_rogue: { id: "hum_cutthroat_rogue", sheetId: "bestiary-humanoids-rogues-pirates", col: 0, row: 0, label: "Cutthroat Rogue" },
  hum_highwayman_bandit: { id: "hum_highwayman_bandit", sheetId: "bestiary-humanoids-rogues-pirates", col: 1, row: 0, label: "Highwayman Bandit" },
  hum_pirate_captain: { id: "hum_pirate_captain", sheetId: "bestiary-humanoids-rogues-pirates", col: 2, row: 0, label: "Pirate Captain" },
  hum_pirate_deckhand: { id: "hum_pirate_deckhand", sheetId: "bestiary-humanoids-rogues-pirates", col: 3, row: 0, label: "Pirate Deckhand" },
  hum_bounty_hunter: { id: "hum_bounty_hunter", sheetId: "bestiary-humanoids-rogues-pirates", col: 0, row: 1, label: "Bounty Hunter" },
  hum_goblin_alchemist_bomber: { id: "hum_goblin_alchemist_bomber", sheetId: "bestiary-humanoids-rogues-pirates", col: 1, row: 1, label: "Goblin Alchemist Bomber" },
  hum_wilderness_ranger: { id: "hum_wilderness_ranger", sheetId: "bestiary-humanoids-rogues-pirates", col: 2, row: 1, label: "Wilderness Ranger" },
  hum_masked_poisoner: { id: "hum_masked_poisoner", sheetId: "bestiary-humanoids-rogues-pirates", col: 3, row: 1, label: "Masked Poisoner" },
  hum_battle_mage: { id: "hum_battle_mage", sheetId: "bestiary-humanoids-casters-folk", col: 0, row: 0, label: "Battle Mage" },
  hum_druid_herbalist: { id: "hum_druid_herbalist", sheetId: "bestiary-humanoids-casters-folk", col: 1, row: 0, label: "Druid Herbalist" },
  hum_warpriest_zealot: { id: "hum_warpriest_zealot", sheetId: "bestiary-humanoids-casters-folk", col: 2, row: 0, label: "Warpriest Zealot" },
  hum_witch_hexer: { id: "hum_witch_hexer", sheetId: "bestiary-humanoids-casters-folk", col: 3, row: 0, label: "Witch Hexer" },
  hum_merchant_prince: { id: "hum_merchant_prince", sheetId: "bestiary-humanoids-casters-folk", col: 0, row: 1, label: "Merchant Prince" },
  hum_grim_inquisitor: { id: "hum_grim_inquisitor", sheetId: "bestiary-humanoids-casters-folk", col: 1, row: 1, label: "Grim Inquisitor" },
  hum_gnome_tinker: { id: "hum_gnome_tinker", sheetId: "bestiary-humanoids-casters-folk", col: 2, row: 1, label: "Gnome Tinker" },
  hum_dwarven_runesmith: { id: "hum_dwarven_runesmith", sheetId: "bestiary-humanoids-casters-folk", col: 3, row: 1, label: "Dwarven Runesmith" },
};

export function bestiarySpriteUri(id: BestiaryFallbackSpriteId): string {
  return `${BESTIARY_SPRITE_URI_PREFIX}${id}`;
}

export function isBestiarySpriteUri(src?: string | null): boolean {
  return Boolean(src && src.startsWith(BESTIARY_SPRITE_URI_PREFIX));
}

export function parseBestiarySpriteUri(src?: string | null): BestiaryFallbackSpriteId | null {
  if (!src || !src.startsWith(BESTIARY_SPRITE_URI_PREFIX)) return null;
  const id = src.slice(BESTIARY_SPRITE_URI_PREFIX.length) as BestiaryFallbackSpriteId;
  return id in BESTIARY_FALLBACK_SPRITES ? id : null;
}

/**
 * Deterministic FNV-1a hash picker so a creature's name/traits consistently
 * select the same visual variant across reloads without randomness.
 */
export function pickBestiaryVariant(seed: string, variants: readonly string[]): string {
  if (variants.length <= 1) return variants[0] ?? '';
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return variants[(hash >>> 0) % variants.length];
}
