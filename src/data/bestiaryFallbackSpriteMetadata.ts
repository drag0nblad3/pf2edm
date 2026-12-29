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
  | 'bestiary-low-cr-lvl3-bosses';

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
  | 'low_grizzly_bear';

export interface BestiaryFallbackSheetMeta {
  readonly id: BestiaryFallbackSheetId;
  readonly assetPath: string;
  readonly cols: number;
  readonly rows: number;
  readonly insetRatio: number;
  readonly bottomInsetRatio?: number;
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
