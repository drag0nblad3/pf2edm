export type CompanionSheetId =
  | 'companions_small_medium'
  | 'companions_large_mounts'
  | 'inventor_constructs'
  | 'summoner_eidolons'
  | 'familiars_specific'
  | 'class_tactical_entities'
  | 'summons_elementals_undead'
  | 'summons_planars_apparitions';

export type CompanionSpriteSize = 'Tiny' | 'Small' | 'Medium' | 'Large' | 'Object';

export type CompanionSpriteCategory =
  | 'animal_companion'
  | 'mount'
  | 'inventor_construct'
  | 'eidolon'
  | 'familiar'
  | 'commander_banner'
  | 'undead_minion'
  | 'class_manifestation'
  | 'tactical_gadget_summon';

export interface CompanionSheetMetadata {
  readonly id: CompanionSheetId;
  readonly label: string;
  readonly shortLabel: string;
  readonly cols: 4;
  readonly rows: 4;
  readonly blendMode: 'cutout';
  readonly sliceInsetPx: number;
  readonly bottomTrimRatio?: number;
}

export interface CompanionSpriteCell {
  readonly id: string;
  readonly sheetId: CompanionSheetId;
  readonly col: 0 | 1 | 2 | 3;
  readonly row: 0 | 1 | 2 | 3;
  readonly label: string;
  readonly size: CompanionSpriteSize;
  readonly category: CompanionSpriteCategory;
  readonly keywords: readonly string[];
}

export const COMPANION_SPRITE_URI_PREFIX = 'sprite://companion/';

/** Pure metadata: safe to import in rules projections, migrations, and Node/Bun tests without loading React or image assets. */
export const COMPANION_SHEET_METADATA: Readonly<Record<CompanionSheetId, CompanionSheetMetadata>> = {
  companions_small_medium: {
    id: 'companions_small_medium',
    label: 'Animal Companions — Small & Medium',
    shortLabel: 'Animals (S/M)',
    cols: 4,
    rows: 4,
    blendMode: 'cutout',
    sliceInsetPx: 2,
    bottomTrimRatio: 0.14,
  },
  companions_large_mounts: {
    id: 'companions_large_mounts',
    label: 'Animal Companions — Large Mounts & Prehistoric',
    shortLabel: 'Large & Mounts',
    cols: 4,
    rows: 4,
    blendMode: 'cutout',
    sliceInsetPx: 2,
  },
  inventor_constructs: {
    id: 'inventor_constructs',
    label: 'Inventor Construct Companions & Clockwork Gadgets',
    shortLabel: 'Constructs',
    cols: 4,
    rows: 4,
    blendMode: 'cutout',
    sliceInsetPx: 2,
  },
  summoner_eidolons: {
    id: 'summoner_eidolons',
    label: 'Summoner Eidolons — All PF2e Traditions',
    shortLabel: 'Eidolons',
    cols: 4,
    rows: 4,
    blendMode: 'cutout',
    sliceInsetPx: 6,
  },
  familiars_specific: {
    id: 'familiars_specific',
    label: 'Familiars & Specific Magical Familiars',
    shortLabel: 'Familiars',
    cols: 4,
    rows: 4,
    blendMode: 'cutout',
    sliceInsetPx: 6,
  },
  class_tactical_entities: {
    id: 'class_tactical_entities',
    label: "Commander's Banners & Class Battlefield Entities",
    shortLabel: 'Class & Undead',
    cols: 4,
    rows: 4,
    blendMode: 'cutout',
    sliceInsetPx: 2,
  },
  summons_elementals_undead: {
    id: 'summons_elementals_undead',
    label: 'Summons — Elementals & Undead Thralls',
    shortLabel: 'Elementals & Thralls',
    cols: 4,
    rows: 4,
    blendMode: 'cutout',
    sliceInsetPx: 2,
  },
  summons_planars_apparitions: {
    id: 'summons_planars_apparitions',
    label: 'Summons — Planars, Fey & Apparitions',
    shortLabel: 'Planars & Apparitions',
    cols: 4,
    rows: 4,
    blendMode: 'cutout',
    sliceInsetPx: 2,
  },
};

export const COMPANION_SHEET_ORDER: readonly CompanionSheetId[] = [
  'companions_small_medium',
  'companions_large_mounts',
  'inventor_constructs',
  'summoner_eidolons',
  'familiars_specific',
  'class_tactical_entities',
];

const c = (
  id: string,
  sheetId: CompanionSheetId,
  col: 0 | 1 | 2 | 3,
  row: 0 | 1 | 2 | 3,
  label: string,
  size: CompanionSpriteSize,
  category: CompanionSpriteCategory,
  keywords: readonly string[]
): CompanionSpriteCell => ({ id, sheetId, col, row, label, size, category, keywords });

export const COMPANION_SPRITE_LIST = [
  // Sheet 1: Animal Companions — Small & Medium (16)
  c('comp_sm_badger', 'companions_small_medium', 0, 0, 'Armored Badger', 'Small', 'animal_companion', ['badger', 'bramble']),
  c('comp_sm_falcon', 'companions_small_medium', 1, 0, 'Diving Falcon', 'Small', 'animal_companion', ['bird', 'falcon', 'hawk', 'talon', 'eagle', 'raven']),
  c('comp_sm_corgi', 'companions_small_medium', 2, 0, 'Riding Corgi', 'Small', 'mount', ['corgi', 'riding dog', 'small mount']),
  c('comp_sm_viper', 'companions_small_medium', 3, 0, 'Coiled Viper', 'Small', 'animal_companion', ['snake', 'viper', 'serpent']),
  c('comp_sm_owl', 'companions_small_medium', 0, 1, 'Horned Owl', 'Small', 'animal_companion', ['owl', 'bird', 'scout']),
  c('comp_sm_boar', 'companions_small_medium', 1, 1, 'Wild Boar', 'Small', 'animal_companion', ['boar', 'pig', 'tusker']),
  c('comp_sm_hyena', 'companions_small_medium', 2, 1, 'Spotted Hyena', 'Medium', 'animal_companion', ['hyena', 'jackal']),
  c('comp_sm_frog', 'companions_small_medium', 3, 1, 'Giant Tree Frog', 'Small', 'animal_companion', ['frog', 'toad', 'amphibian']),
  c('comp_med_wolf', 'companions_small_medium', 0, 2, 'Timber Wolf', 'Medium', 'animal_companion', ['wolf', 'fang', 'canine', 'hound']),
  c('comp_med_bear', 'companions_small_medium', 1, 2, 'Brown Bear', 'Medium', 'animal_companion', ['bear', 'koda']),
  c('comp_med_snow_leopard', 'companions_small_medium', 2, 2, 'Snow Leopard', 'Medium', 'animal_companion', ['cat', 'leopard', 'shadow', 'droogami', 'panther']),
  c('comp_med_stag', 'companions_small_medium', 3, 2, 'Forest Stag', 'Medium', 'animal_companion', ['stag', 'deer', 'antelope']),
  c('comp_med_raptor', 'companions_small_medium', 0, 3, 'Velociraptor', 'Medium', 'animal_companion', ['raptor', 'dromaeosaur', 'terror bird']),
  c('comp_med_scorpion', 'companions_small_medium', 1, 3, 'Desert Scorpion', 'Medium', 'animal_companion', ['scorpion', 'arachnid']),
  c('comp_med_crocodile', 'companions_small_medium', 2, 3, 'River Crocodile', 'Medium', 'animal_companion', ['crocodile', 'alligator', 'aquatic']),
  c('comp_med_ram', 'companions_small_medium', 3, 3, 'Mountain Ram', 'Medium', 'animal_companion', ['ram', 'goat', 'caprine']),

  // Sheet 2: Animal Companions — Large Mounts & Prehistoric (16)
  c('comp_lg_warhorse', 'companions_large_mounts', 0, 0, 'Chestnut Warhorse', 'Large', 'mount', ['horse', 'gale', 'steed', 'mount']),
  c('comp_lg_destrier', 'companions_large_mounts', 1, 0, 'Barded Destrier', 'Large', 'mount', ['destrier', 'armored horse', 'cavalier', 'champion steed']),
  c('comp_lg_camel', 'companions_large_mounts', 2, 0, 'Riding Camel', 'Large', 'mount', ['camel', 'desert mount']),
  c('comp_lg_elk', 'companions_large_mounts', 3, 0, 'Great Elk Mount', 'Large', 'mount', ['elk', 'great stag', 'mount']),
  c('comp_lg_dire_wolf', 'companions_large_mounts', 0, 1, 'Large Dire Wolf', 'Large', 'animal_companion', ['dire wolf', 'mature wolf', 'savage wolf']),
  c('comp_lg_grizzly', 'companions_large_mounts', 1, 1, 'Large Grizzly Bear', 'Large', 'animal_companion', ['grizzly', 'mature bear', 'large bear']),
  c('comp_lg_lion', 'companions_large_mounts', 2, 1, 'Great Lion', 'Large', 'animal_companion', ['lion', 'large cat', 'mature cat', 'tiger']),
  c('comp_lg_ape', 'companions_large_mounts', 3, 1, 'Silverback Ape', 'Large', 'animal_companion', ['ape', 'gorilla']),
  c('comp_lg_riding_drake', 'companions_large_mounts', 0, 2, 'Riding Drake', 'Large', 'mount', ['riding drake', 'cinder', 'drake mount', 'drake']),
  c('comp_lg_triceratops', 'companions_large_mounts', 1, 2, 'Triceratops', 'Large', 'animal_companion', ['triceratops', 'dinosaur']),
  c('comp_lg_tyrannosaur', 'companions_large_mounts', 2, 2, 'Tyrannosaur', 'Large', 'animal_companion', ['tyrannosaur', 'allosaurus', 'dinosaur']),
  c('comp_lg_ankylosaurus', 'companions_large_mounts', 3, 2, 'Ankylosaurus', 'Large', 'animal_companion', ['ankylosaurus', 'dinosaur']),
  c('comp_lg_rhino', 'companions_large_mounts', 0, 3, 'Armored Rhinoceros', 'Large', 'mount', ['rhinoceros', 'rhino']),
  c('comp_lg_mammoth', 'companions_large_mounts', 1, 3, 'Woolly Mammoth', 'Large', 'mount', ['mammoth', 'elephant']),
  c('comp_lg_beetle', 'companions_large_mounts', 2, 3, 'Giant Beetle Mount', 'Large', 'mount', ['beetle', 'giant beetle', 'insect mount']),
  c('comp_lg_griffon', 'companions_large_mounts', 3, 3, 'Winged Griffon', 'Large', 'mount', ['griffon', 'hippogriff', 'flying mount']),

  // Sheet 3: Inventor Construct Companions & Clockwork Gadgets (16)
  c('inv_clockwork_hound', 'inventor_constructs', 0, 0, 'Clockwork Hound', 'Small', 'inventor_construct', ['construct companion', 'hound', 'inventor']),
  c('inv_bipedal_striker', 'inventor_constructs', 1, 0, 'Bipedal Striker Automaton', 'Medium', 'inventor_construct', ['construct companion', 'bipedal', 'inventor']),
  c('inv_spider_walker', 'inventor_constructs', 2, 0, 'Spider-Walker Bot', 'Small', 'inventor_construct', ['construct companion', 'spider', 'walker']),
  c('inv_steam_guardian', 'inventor_constructs', 3, 0, 'Steam Shield Guardian', 'Medium', 'inventor_construct', ['construct companion', 'shield', 'guardian']),
  c('inv_brass_juggernaut', 'inventor_constructs', 0, 1, 'Brass Juggernaut Walker', 'Large', 'inventor_construct', ['large construct', 'juggernaut', 'inventor']),
  c('inv_siege_bull', 'inventor_constructs', 1, 1, 'Mechanical Siege Bull', 'Large', 'inventor_construct', ['large construct', 'bull', 'quadruped']),
  c('inv_clockwork_steed', 'inventor_constructs', 2, 1, 'Clockwork Mechanical Steed', 'Large', 'inventor_construct', ['construct mount', 'clockwork horse', 'inventor']),
  c('inv_sawblade_shredder', 'inventor_constructs', 3, 1, 'Sawblade Shredder', 'Medium', 'inventor_construct', ['sawblade', 'shredder', 'construct']),
  c('inv_furnace_golem', 'inventor_constructs', 0, 2, 'Furnace Core Construct', 'Large', 'inventor_construct', ['furnace', 'explode', 'fire construct']),
  c('inv_tesla_automaton', 'inventor_constructs', 1, 2, 'Tesla Arc-Coil Construct', 'Medium', 'inventor_construct', ['tesla', 'electric', 'arc construct']),
  c('inv_ornithopter_drone', 'inventor_constructs', 2, 2, 'Brass Ornithopter', 'Small', 'inventor_construct', ['ornithopter', 'flying construct', 'clockwork bird']),
  c('inv_drill_burrower', 'inventor_constructs', 3, 2, 'Twin-Drill Burrower', 'Medium', 'inventor_construct', ['drill', 'burrow', 'construct']),
  c('inv_mortar_turret', 'inventor_constructs', 0, 3, 'Brass Mortar Turret', 'Object', 'tactical_gadget_summon', ['mortar', 'turret', 'gadget']),
  c('inv_ballista_cart', 'inventor_constructs', 1, 3, 'Clockwork Ballista Cart', 'Large', 'tactical_gadget_summon', ['ballista', 'siege', 'gadget']),
  c('inv_overdrive_core', 'inventor_constructs', 2, 3, 'Overdrive Copper Construct', 'Medium', 'inventor_construct', ['overdrive', 'unstable', 'construct']),
  c('inv_goblin_junkbot', 'inventor_constructs', 3, 3, 'Scrap Goblin Junk-Bot', 'Small', 'inventor_construct', ['junk', 'scrap', 'goblin construct']),

  // Sheet 4: Summoner Eidolons — All PF2e Traditions (16)
  c('eid_dragon', 'summoner_eidolons', 0, 0, 'Dragon Eidolon', 'Medium', 'eidolon', ['dragon eidolon', 'aurex', 'arcane']),
  c('eid_construct', 'summoner_eidolons', 1, 0, 'Construct Eidolon', 'Medium', 'eidolon', ['construct eidolon', 'aegis-iv', 'arcane']),
  c('eid_fire_elemental', 'summoner_eidolons', 2, 0, 'Flame Elemental Eidolon', 'Medium', 'eidolon', ['elemental eidolon', 'fire', 'primal']),
  c('eid_crystal_elemental', 'summoner_eidolons', 3, 0, 'Crystal Storm Eidolon', 'Medium', 'eidolon', ['elemental eidolon', 'earth', 'air']),
  c('eid_angel', 'summoner_eidolons', 0, 1, 'Angel Eidolon', 'Medium', 'eidolon', ['angel eidolon', 'seraphiel', 'divine']),
  c('eid_psychopomp', 'summoner_eidolons', 1, 1, 'Psychopomp Eidolon', 'Medium', 'eidolon', ['psychopomp eidolon', 'divine', 'morrigna']),
  c('eid_demon', 'summoner_eidolons', 2, 1, 'Demon Eidolon', 'Medium', 'eidolon', ['demon eidolon', 'divine', 'fiend']),
  c('eid_devil', 'summoner_eidolons', 3, 1, 'Devil Eidolon', 'Medium', 'eidolon', ['devil eidolon', 'divine', 'infernal']),
  c('eid_beast', 'summoner_eidolons', 0, 2, 'Beast Eidolon', 'Medium', 'eidolon', ['beast eidolon', 'vael', 'primal']),
  c('eid_fey', 'summoner_eidolons', 1, 2, 'Fey Eidolon', 'Medium', 'eidolon', ['fey eidolon', 'primal', 'sylvan']),
  c('eid_plant', 'summoner_eidolons', 2, 2, 'Plant Eidolon', 'Medium', 'eidolon', ['plant eidolon', 'primal', 'treant']),
  c('eid_water_spirit', 'summoner_eidolons', 3, 2, 'Tide Primal Eidolon', 'Medium', 'eidolon', ['water eidolon', 'aquatic', 'primal']),
  c('eid_devotion_phantom', 'summoner_eidolons', 0, 3, 'Devotion Phantom Eidolon', 'Medium', 'eidolon', ['devotion phantom', 'vesper', 'occult']),
  c('eid_anger_phantom', 'summoner_eidolons', 1, 3, 'Anger Phantom Eidolon', 'Medium', 'eidolon', ['anger phantom', 'wraith', 'occult']),
  c('eid_undead', 'summoner_eidolons', 2, 3, 'Undead Eidolon', 'Medium', 'eidolon', ['undead eidolon', 'revenant', 'divine']),
  c('eid_aberration', 'summoner_eidolons', 3, 3, 'Cosmic Aberration Eidolon', 'Medium', 'eidolon', ['aberration', 'occult', 'dark tapestry']),

  // Sheet 5: Familiars & Specific Magical Familiars (16)
  c('fam_raven', 'familiars_specific', 0, 0, 'Raven Familiar', 'Tiny', 'familiar', ['raven', 'crow', 'familiar']),
  c('fam_fox', 'familiars_specific', 1, 0, 'Red Fox Familiar', 'Tiny', 'familiar', ['fox', 'daji', 'familiar']),
  c('fam_owl', 'familiars_specific', 2, 0, 'Barn Owl Familiar', 'Tiny', 'familiar', ['owl', 'familiar']),
  c('fam_black_cat', 'familiars_specific', 3, 0, 'Black Cat Familiar', 'Tiny', 'familiar', ['cat', 'witch familiar']),
  c('fam_toad', 'familiars_specific', 0, 1, 'Toad Familiar', 'Tiny', 'familiar', ['toad', 'frog', 'familiar']),
  c('fam_pseudodragon', 'familiars_specific', 1, 1, 'Pseudodragon Familiar', 'Tiny', 'familiar', ['pseudodragon', 'dragon', 'specific familiar']),
  c('fam_bat', 'familiars_specific', 2, 1, 'Bat Familiar', 'Tiny', 'familiar', ['bat', 'familiar']),
  c('fam_ferret', 'familiars_specific', 3, 1, 'White Ferret Familiar', 'Tiny', 'familiar', ['ferret', 'weasel', 'familiar']),
  c('fam_leshy', 'familiars_specific', 0, 2, 'Leaf Leshy Familiar', 'Tiny', 'familiar', ['leshy', 'leaf order', 'specific familiar']),
  c('fam_faerie_dragon', 'familiars_specific', 1, 2, 'Faerie Dragon Familiar', 'Tiny', 'familiar', ['faerie dragon', 'fey', 'specific familiar']),
  c('fam_imp', 'familiars_specific', 2, 2, 'Imp Familiar', 'Tiny', 'familiar', ['imp', 'quasit', 'specific familiar']),
  c('fam_homunculus', 'familiars_specific', 3, 2, 'Alchemical Homunculus', 'Tiny', 'familiar', ['homunculus', 'alchemical familiar']),
  c('fam_crawling_skull', 'familiars_specific', 0, 3, 'Rune Skull Familiar', 'Tiny', 'familiar', ['skull', 'talking head', 'occult familiar']),
  c('fam_cinder_rat', 'familiars_specific', 1, 3, 'Cinder Rat Familiar', 'Tiny', 'familiar', ['cinder rat', 'fire', 'specific familiar']),
  c('fam_spellslime', 'familiars_specific', 2, 3, 'Arcane Spellslime', 'Tiny', 'familiar', ['spellslime', 'ooze', 'specific familiar']),
  c('fam_star_moth', 'familiars_specific', 3, 3, 'Star-Moth Spirit', 'Tiny', 'familiar', ['moth', 'spirit guide', 'patron familiar']),

  // Sheet 6: Commander's Banners & Class Battlefield Entities (16)
  c('cmd_banner_gold_crimson', 'class_tactical_entities', 0, 0, "Commander's War Standard (Gold/Crimson)", 'Object', 'commander_banner', ['commander banner', 'standard', 'warfare']),
  c('cmd_banner_blue_compass', 'class_tactical_entities', 1, 0, "Commander's Compass Pennant (Blue/Silver)", 'Object', 'commander_banner', ['commander banner', 'pathfinder', 'pennant']),
  c('cmd_banner_emerald_siege', 'class_tactical_entities', 2, 0, "Commander's Citadel Banner (Emerald/Iron)", 'Object', 'commander_banner', ['commander banner', 'siege', 'guardian']),
  c('cmd_banner_tattered', 'class_tactical_entities', 3, 0, "Commander's Fallen / Battle-Worn Banner", 'Object', 'commander_banner', ['commander banner', 'fallen banner', 'damaged']),
  c('necro_bone_thrall', 'class_tactical_entities', 0, 1, 'Necromancer Bone Thrall', 'Medium', 'undead_minion', ['thrall', 'skeleton', 'necromancer']),
  c('necro_corpse_thrall', 'class_tactical_entities', 1, 1, 'Necromancer Corpse Thrall', 'Medium', 'undead_minion', ['thrall', 'zombie', 'necromancer']),
  c('undead_skeletal_mount', 'class_tactical_entities', 2, 1, 'Skeletal Mount Companion', 'Large', 'undead_minion', ['skeletal mount', 'undead horse', 'undead companion']),
  c('undead_ghost_hound', 'class_tactical_entities', 3, 1, 'Spectral Bone-Hound', 'Medium', 'undead_minion', ['undead companion', 'ghost hound', 'vampire']),
  c('kin_protector_tree', 'class_tactical_entities', 0, 2, 'Kineticist Protector Tree', 'Medium', 'class_manifestation', ['protector tree', 'timber sentinel', 'kineticist']),
  c('thaum_mirror_reflection', 'class_tactical_entities', 1, 2, 'Thaumaturge Mirror Reflection', 'Medium', 'class_manifestation', ['mirror implement', 'reflection', 'thaumaturge']),
  c('animist_vessel_apparition', 'class_tactical_entities', 2, 2, 'Animist Vessel Apparition', 'Medium', 'class_manifestation', ['apparition', 'animist', 'vessel']),
  c('psychic_mind_echo', 'class_tactical_entities', 3, 2, 'Psychic Resonant Echo', 'Medium', 'class_manifestation', ['psychic', 'echo', 'bard', 'occult']),
  c('ranger_bear_trap_snare', 'class_tactical_entities', 0, 3, 'Ranger Mechanical Snare', 'Object', 'tactical_gadget_summon', ['snare', 'bear trap', 'ranger']),
  c('alchemist_chemical_keg', 'class_tactical_entities', 1, 3, 'Alchemist Chemical Keg', 'Object', 'tactical_gadget_summon', ['alchemist', 'smoke', 'acid keg']),
  c('summon_lantern_archon', 'class_tactical_entities', 2, 3, 'Summoned Lantern Archon', 'Small', 'tactical_gadget_summon', ['summon celestial', 'lantern archon', 'divine']),
  c('summon_fire_mephit', 'class_tactical_entities', 3, 3, 'Summoned Fire Mephit', 'Small', 'tactical_gadget_summon', ['summon elemental', 'summon fiend', 'mephit']),
] as const satisfies readonly CompanionSpriteCell[];

export type CompanionSpriteId = (typeof COMPANION_SPRITE_LIST)[number]['id'];

export const COMPANION_SPRITES: Readonly<Record<CompanionSpriteId, CompanionSpriteCell>> = Object.fromEntries(
  COMPANION_SPRITE_LIST.map((cell) => [cell.id, cell])
) as Record<CompanionSpriteId, CompanionSpriteCell>;

export function isCompanionSpriteId(value: unknown): value is CompanionSpriteId {
  return typeof value === 'string' && Object.hasOwn(COMPANION_SPRITES, value);
}

export function companionSpriteUri(id: CompanionSpriteId): string {
  return `${COMPANION_SPRITE_URI_PREFIX}${id}`;
}

export function parseCompanionSpriteUri(url?: string): CompanionSpriteId | undefined {
  if (!url || !url.startsWith(COMPANION_SPRITE_URI_PREFIX)) return undefined;
  const raw = url.slice(COMPANION_SPRITE_URI_PREFIX.length);
  return isCompanionSpriteId(raw) ? raw : undefined;
}

export function isCompanionSpriteUri(url?: string): boolean {
  return parseCompanionSpriteUri(url) !== undefined;
}

export { resolveCompanionSpriteId, resolveCompanionSpriteUri, type CompanionSpriteMatchInput } from '../lib/companionSpriteMatcher';
