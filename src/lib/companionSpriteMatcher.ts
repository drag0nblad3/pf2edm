import {
  companionSpriteUri,
  type CompanionSpriteId,
} from '../data/companionSpriteMetadata';

export interface CompanionSpriteMatchInput {
  kind?: 'animal_companion' | 'eidolon' | 'familiar' | 'minion' | 'summon' | 'class_entity';
  subtype?: string;
  name?: string;
  size?: 'Tiny' | 'Small' | 'Medium' | 'Large' | 'Huge' | 'Gargantuan' | 'Object';
  isMature?: boolean;
  isMount?: boolean;
  constructPrototype?: {
    size?: 'Small' | 'Medium';
    secondary?: 'piercing' | 'slashing';
    modification?: string;
  };
  constructBreakthrough?: string;
  constructRevolution?: string;
  summonCategory?: 'animal' | 'elemental' | 'construct' | 'undead' | 'fey' | 'celestial' | 'fiend';
  spellRank?: number;
}

function matchConstructSprite(input: CompanionSpriteMatchInput, text: string): CompanionSpriteId {
  const mod = input.constructPrototype?.modification ?? '';
  const brk = input.constructBreakthrough ?? '';
  const rev = input.constructRevolution ?? '';
  const isLarge = input.size === 'Large' || mod === 'increased-size' || /\b(large|huge|juggernaut|colossus)\b/.test(text);
  const isSmall = input.size === 'Small' || input.constructPrototype?.size === 'Small';

  if (/\b(goblin|scrap|junk)\b/.test(text)) return 'inv_goblin_junkbot';
  if (/\b(turret|mortar|cannon)\b/.test(text) || brk === 'turret-configuration') return 'inv_mortar_turret';
  if (/\b(ballista|siege cart)\b/.test(text)) return 'inv_ballista_cart';
  if (/\b(ornithopter|winged|flying|bird|drone)\b/.test(text) || rev === 'flight-chassis') return 'inv_ornithopter_drone';
  if (/\b(drill|burrow|mole|digger)\b/.test(text)) return 'inv_drill_burrower';
  if (/\b(tesla|arc|coil|lightning|shock|spark)\b/.test(text) || brk === 'antimagic-construction' || rev === 'antimagic-construction') {
    return 'inv_tesla_automaton';
  }
  if (/\b(furnace|fire|flame|explode|pyre)\b/.test(text)) return 'inv_furnace_golem';
  if (/\b(steed|horse|mount|charger)\b/.test(text) || input.isMount) return 'inv_clockwork_steed';
  if (/\b(bull|bison|ram|quadruped)\b/.test(text)) return 'inv_siege_bull';
  if (/\b(saw|shredder|blade|cutter)\b/.test(text)) return 'inv_sawblade_shredder';
  if (/\b(spider|arachnid|climber|walker)\b/.test(text) || brk === 'climbing-limbs' || rev === 'climbing-limbs') {
    return 'inv_spider_walker';
  }
  if (/\b(overdrive|copper|unstable)\b/.test(text)) return 'inv_overdrive_core';
  if (/\b(shield|guardian|aegis|sentinel|bulwark|durable)\b/.test(text) || brk === 'durable-construction' || rev === 'durable-construction') {
    return 'inv_steam_guardian';
  }
  if (/\b(hound|dog|wolf|mastiff)\b/.test(text)) return 'inv_clockwork_hound';

  if (isLarge) {
    if (mod === 'accelerated-mobility') return 'inv_clockwork_steed';
    return 'inv_brass_juggernaut';
  }
  if (mod === 'projectile-launcher-b' || mod === 'projectile-launcher-p') return 'inv_mortar_turret';
  if (mod === 'wonder-gears' || mod === 'sensory-array') return isSmall ? 'inv_spider_walker' : 'inv_overdrive_core';
  if (mod === 'accelerated-mobility') return isSmall ? 'inv_clockwork_hound' : 'inv_sawblade_shredder';
  if (isSmall) return 'inv_clockwork_hound';
  return input.constructPrototype?.secondary === 'slashing' ? 'inv_sawblade_shredder' : 'inv_bipedal_striker';
}

function matchEidolonSprite(text: string): CompanionSpriteId {
  if (/\b(dragon|draconic|aurex|wyrm)\b/.test(text)) return 'eid_dragon';
  if (/\b(construct|aegis|clockwork|automaton|golem)\b/.test(text)) return 'eid_construct';
  if (/\b(fire|flame|inferno|ember)\b/.test(text)) return 'eid_fire_elemental';
  if (/\b(water|tide|wave|aquatic|sea)\b/.test(text)) return 'eid_water_spirit';
  if (/\b(elemental|crystal|storm|earth|air)\b/.test(text)) return 'eid_crystal_elemental';
  if (/\b(psychopomp|morrigna|nosoi|ushers?)\b/.test(text)) return 'eid_psychopomp';
  if (/\b(angel|seraph|seraphiel|celestial|archon)\b/.test(text)) return 'eid_angel';
  if (/\b(demon|abyss|fiend)\b/.test(text)) return 'eid_demon';
  if (/\b(devil|infernal|hell)\b/.test(text)) return 'eid_devil';
  if (/\b(fey|sylvan|nymph|sprite|dryad)\b/.test(text)) return 'eid_fey';
  if (/\b(plant|treant|vine|thorn|arboreal|leshy)\b/.test(text)) return 'eid_plant';
  if (/\b(anger|wrath|wraith|fury|rage)\b/.test(text)) return 'eid_anger_phantom';
  if (/\b(devotion|vesper|phantom|ghost|spirit)\b/.test(text)) return 'eid_devotion_phantom';
  if (/\b(undead|revenant|skeleton|zombie|vampire|ghoul)\b/.test(text)) return 'eid_undead';
  if (/\b(aberration|cosmic|tapestry|void|tentacle|elder)\b/.test(text)) return 'eid_aberration';
  if (/\b(beast|vael|primal|fang|claw)\b/.test(text)) return 'eid_beast';
  return 'eid_beast';
}

function matchFamiliarSprite(text: string): CompanionSpriteId {
  if (/\b(faerie dragon|fairy dragon)\b/.test(text)) return 'fam_faerie_dragon';
  if (/\b(pseudodragon|dragon|drake)\b/.test(text)) return 'fam_pseudodragon';
  if (/\b(leshy|leaf|gourd|fungus|vine)\b/.test(text)) return 'fam_leshy';
  if (/\b(imp|quasit|devil|fiend)\b/.test(text)) return 'fam_imp';
  if (/\b(homunculus|alchemical)\b/.test(text)) return 'fam_homunculus';
  if (/\b(skull|talking head|bone|skeleton|undead)\b/.test(text)) return 'fam_crawling_skull';
  if (/\b(cinder|rat|fire|flame|ember|mouse)\b/.test(text)) return 'fam_cinder_rat';
  if (/\b(slime|spellslime|ooze|jelly)\b/.test(text)) return 'fam_spellslime';
  if (/\b(moth|star|butterfly|spirit guide|patron|wisp)\b/.test(text)) return 'fam_star_moth';
  if (/\b(fox|daji|kitsune)\b/.test(text)) return 'fam_fox';
  if (/\b(owl|barn owl)\b/.test(text)) return 'fam_owl';
  if (/\b(cat|kitten|feline|salem)\b/.test(text)) return 'fam_black_cat';
  if (/\b(toad|frog|newt)\b/.test(text)) return 'fam_toad';
  if (/\b(bat|vampire)\b/.test(text)) return 'fam_bat';
  if (/\b(ferret|weasel|stoat|ermine|otter)\b/.test(text)) return 'fam_ferret';
  if (/\b(raven|crow|bird|corvid|pip)\b/.test(text)) return 'fam_raven';
  return 'fam_raven';
}

function matchAnimalCompanionSprite(input: CompanionSpriteMatchInput, text: string): CompanionSpriteId {
  const largeOrMature = input.size === 'Large' || input.size === 'Huge' || input.isMature === true;

  if (/\b(skeletal mount|undead horse|undead mount)\b/.test(text)) return 'undead_skeletal_mount';
  if (/\b(ghost hound|undead companion|bone hound|vampire)\b/.test(text)) return 'undead_ghost_hound';
  if (/\b(riding drake|drake|cinder|wyvern)\b/.test(text)) return 'comp_lg_riding_drake';
  if (/\b(griffon|griffin|hippogriff|roc)\b/.test(text)) return 'comp_lg_griffon';
  if (/\b(destrier|armored horse|barded|cavalier|champion steed)\b/.test(text)) return 'comp_lg_destrier';
  if (/\b(horse|gale|steed|pony|charger)\b/.test(text)) return input.isMature ? 'comp_lg_destrier' : 'comp_lg_warhorse';
  if (/\b(camel|dromedary)\b/.test(text)) return 'comp_lg_camel';
  if (/\b(elk|moose|great stag)\b/.test(text)) return 'comp_lg_elk';
  if (/\b(stag|deer|antelope|buck)\b/.test(text)) return largeOrMature || input.isMount ? 'comp_lg_elk' : 'comp_med_stag';
  if (/\b(triceratops)\b/.test(text)) return 'comp_lg_triceratops';
  if (/\b(tyrannosaur|allosaurus|t-rex|rex)\b/.test(text)) return 'comp_lg_tyrannosaur';
  if (/\b(ankylosaurus|stegosaurus)\b/.test(text)) return 'comp_lg_ankylosaurus';
  if (/\b(raptor|dromaeosaur|velociraptor|terror bird|deinonychus)\b/.test(text)) return 'comp_med_raptor';
  if (/\b(rhino|rhinoceros)\b/.test(text)) return 'comp_lg_rhino';
  if (/\b(mammoth|elephant|mastodon)\b/.test(text)) return 'comp_lg_mammoth';
  if (/\b(beetle|scarab|insect)\b/.test(text)) return 'comp_lg_beetle';
  if (/\b(ape|gorilla|orangutan|primate)\b/.test(text)) return 'comp_lg_ape';
  if (/\b(corgi|riding dog)\b/.test(text)) return 'comp_sm_corgi';
  if (/\b(dire wolf)\b/.test(text)) return 'comp_lg_dire_wolf';
  if (/\b(wolf|fang|canine|hound|dog|warg)\b/.test(text)) return largeOrMature ? 'comp_lg_dire_wolf' : 'comp_med_wolf';
  if (/\b(grizzly|polar bear|cave bear)\b/.test(text)) return 'comp_lg_grizzly';
  if (/\b(bear|koda|ursine)\b/.test(text)) return largeOrMature ? 'comp_lg_grizzly' : 'comp_med_bear';
  if (/\b(lion|tiger|smilodon)\b/.test(text)) return 'comp_lg_lion';
  if (/\b(cat|leopard|panther|cougar|jaguar|shadow|droogami|feline)\b/.test(text)) {
    return largeOrMature ? 'comp_lg_lion' : 'comp_med_snow_leopard';
  }
  if (/\b(badger|bramble|wolverine)\b/.test(text)) return 'comp_sm_badger';
  if (/\b(owl)\b/.test(text)) return 'comp_sm_owl';
  if (/\b(bird|falcon|hawk|eagle|talon|vulture)\b/.test(text)) return 'comp_sm_falcon';
  if (/\b(snake|viper|cobra|python|serpent)\b/.test(text)) return 'comp_sm_viper';
  if (/\b(boar|pig|hog|tusker)\b/.test(text)) return 'comp_sm_boar';
  if (/\b(hyena|jackal)\b/.test(text)) return 'comp_sm_hyena';
  if (/\b(frog|toad|amphibian)\b/.test(text)) return 'comp_sm_frog';
  if (/\b(scorpion|spider|arachnid)\b/.test(text)) return 'comp_med_scorpion';
  if (/\b(crocodile|alligator|caiman)\b/.test(text)) return 'comp_med_crocodile';
  if (/\b(ram|goat|ibex|sheep|caprine)\b/.test(text)) return 'comp_med_ram';

  if (input.isMount) return input.size === 'Small' ? 'comp_sm_corgi' : 'comp_lg_warhorse';
  return largeOrMature ? 'comp_lg_dire_wolf' : 'comp_med_wolf';
}

function matchSummonSprite(input: CompanionSpriteMatchInput, text: string): CompanionSpriteId {
  if (/\b(lantern archon|archon|angel|celestial)\b/.test(text) || input.summonCategory === 'celestial') {
    return 'summon_lantern_archon';
  }
  if (/\b(mephit|wildfire|ember|fire|elemental)\b/.test(text) || input.summonCategory === 'elemental') {
    return (input.spellRank ?? 1) >= 3 ? 'eid_fire_elemental' : 'summon_fire_mephit';
  }
  if (/\b(fiend|imp|demon|devil)\b/.test(text) || input.summonCategory === 'fiend') return 'summon_fire_mephit';
  if (/\b(zombie|corpse|ghoul)\b/.test(text)) return 'necro_corpse_thrall';
  if (/\b(skeletal|skeleton|undead|bone|thrall)\b/.test(text) || input.summonCategory === 'undead') {
    return 'necro_bone_thrall';
  }
  if (/\b(fey|dryad|sprite|nymph)\b/.test(text) || input.summonCategory === 'fey') {
    return (input.spellRank ?? 1) >= 3 ? 'eid_fey' : 'fam_faerie_dragon';
  }
  if (/\b(construct|clockwork|broom|automaton)\b/.test(text) || input.summonCategory === 'construct') {
    return (input.spellRank ?? 1) >= 3 ? 'inv_bipedal_striker' : 'inv_clockwork_hound';
  }
  if (input.summonCategory === 'animal') {
    return (input.spellRank ?? 1) >= 3 ? 'comp_lg_dire_wolf' : 'comp_med_wolf';
  }
  return matchAnimalCompanionSprite(input, text);
}

/** Deterministic sprite matcher covering all 96 companion, mount, construct, eidolon, familiar, summon & class entity cells. */
export function resolveCompanionSpriteId(input: CompanionSpriteMatchInput): CompanionSpriteId {
  const text = `${input.subtype ?? ''} ${input.name ?? ''}`.toLowerCase();

  if (input.constructPrototype || /\b(prototype construct|advanced construct|incredible construct|paragon construct)\b/.test(text)) {
    return matchConstructSprite(input, text);
  }
  if (input.kind === 'eidolon') return matchEidolonSprite(text);
  if (input.kind === 'familiar') return matchFamiliarSprite(text);
  if (input.kind === 'summon' || input.summonCategory) return matchSummonSprite(input, text);
  if (input.kind === 'class_entity') {
    if (/\b(fallen|tattered|broken|dying)\b/.test(text)) return 'cmd_banner_tattered';
    if (/\b(compass|blue|worn|pennant)\b/.test(text)) return 'cmd_banner_blue_compass';
    if (/\b(citadel|emerald|siege|guardian)\b/.test(text)) return 'cmd_banner_emerald_siege';
    if (/\b(banner|standard)\b/.test(text)) return 'cmd_banner_gold_crimson';
    if (/\b(tree|timber|sentinel)\b/.test(text)) return 'kin_protector_tree';
    if (/\b(mirror|reflection)\b/.test(text)) return 'thaum_mirror_reflection';
    if (/\b(apparition|vessel|animist)\b/.test(text)) return 'animist_vessel_apparition';
    if (/\b(echo|psychic|psyche)\b/.test(text)) return 'psychic_mind_echo';
    if (/\b(snare|trap)\b/.test(text)) return 'ranger_bear_trap_snare';
    if (/\b(keg|alchemist|smoke)\b/.test(text)) return 'alchemist_chemical_keg';
  }
  if (input.kind === 'minion') {
    if (/\b(zombie|corpse)\b/.test(text)) return 'necro_corpse_thrall';
    if (/\b(thrall|skeleton|skeletal|undead)\b/.test(text)) return 'necro_bone_thrall';
    if (/\b(construct|clockwork|automaton|bot|turret)\b/.test(text)) return matchConstructSprite(input, text);
  }
  return matchAnimalCompanionSprite(input, text);
}

export function resolveCompanionSpriteUri(input: CompanionSpriteMatchInput): string {
  return companionSpriteUri(resolveCompanionSpriteId(input));
}
