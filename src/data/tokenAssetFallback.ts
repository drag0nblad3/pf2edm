import { bestiarySpriteUri, pickBestiaryVariant, type BestiaryFallbackSpriteId } from './bestiaryFallbackSpriteMetadata';
import tokenAspisAgentFullbody from '../assets/images/token_aspis_agent_fullbody_1796067570931.webp';
import tokenAspisArcanistFullbody from '../assets/images/token_aspis_arcanist_fullbody.webp';
import tokenDockBruiserFullbody from '../assets/images/token_dock_bruiser_fullbody.webp';
import tokenGiantRatFullbody from '../assets/images/token_giant_rat_1796210403461.webp';
import tokenAxiomiteHeraldFullbody from '../assets/images/token_axiomite_herald_1796261767498.webp';
import tokenBrinePredatorFullbody from '../assets/images/token_brine_predator_1796262939118.webp';
import tokenWastesMutantFullbody from '../assets/images/token_wastes_mutant_1796262941773.webp';
import tokenDireWolfFullbody from '../assets/images/token_dire_wolf_1796308506503.webp';
import tokenBrineSharkFullbody from '../assets/images/token_brine_shark_1796395073534.webp';
import tokenHalflingSmugglerFullbody from '../assets/images/token_halfling_smuggler_1796436634736.webp';
import tokenMistStalkerFullbody from '../assets/images/token_mist_stalker_1796436637681.webp';
import tokenDroogamiFullbody from '../assets/images/token_droogami_fullbody.webp';
import tokenHorseCompanionFullbody from '../assets/images/token_horse_companion_1796426846254.webp';
import tokenBirdCompanionFullbody from '../assets/images/token_bird_companion_1796429136402.webp';
import tokenBearCompanionFullbody from '../assets/images/token_bear_companion_1796429137920.webp';
import npcFreightClerkMarek from '../assets/images/npc_freight_clerk_marek_1796322955478.webp';
import npcDwarvenArtificer from '../assets/images/npc_dwarven_artificer_1796331120471.webp';

// Match whole creature names before generic species/role fallbacks. Ordered by specificity.
const STAPLE_SPRITE_KEYWORDS: readonly [RegExp, BestiaryFallbackSpriteId][] = [
  [/\b(?:dracolich)\b/i, 'boss_dracolich'],
  [/\b(?:banshee queen)\b/i, 'boss_banshee_queen'],
  [/\b(?:vampire (empress|queen|lord|master))\b/i, 'boss_vampire_empress'],
  [/\b(?:death knight|graveknight)\b/i, 'boss_death_knight_warlord'],
  [/\b(?:mummy pharaoh)\b/i, 'boss_mummy_pharaoh'],
  [/\b(?:flesh colossus)\b/i, 'boss_flesh_colossus'],
  [/\b(?:skull lord)\b/i, 'boss_skull_lord'],
  [/\b(?:nightwalker)\b/i, 'boss_nightwalker'],
  [/\b(?:demilich)\b/i, 'und_demilich'],
  [/\b(?:lich)\b/i, 'und_lich_archmage'],
  [/\b(?:vampire (?:spawn|servitor))\b/i, 'und_vampire_spawn'],
  [/\b(?:vampire(?! bat))\b/i, 'und_vampire_count'],
  [/\b(?:undead owlbear|skeletal owlbear|zombie owlbear)\b/i, 'und_undead_owlbear'],
  [/\b(?:zombie (hound|dog|wolf))\b/i, 'und_zombie_hound'],
  [/\b(?:zombie ogre)\b/i, 'und_zombie_ogre'],
  [/\b(?:skelet(?:al|on) archer)\b/i, 'und_skeletal_archer'],
  [/\b(?:skelet(?:al|on) (mage|wizard|sorcerer))\b/i, 'und_skeletal_mage'],
  [/\b(?:skelet(?:al|on) (champion|knight))\b/i, 'und_skeletal_champion'],
  [/\b(?:skelet(?:al|on) (?:hulk|giant|titan))\b/i, 'und_skeletal_hulk'],
  [/\b(?:ossuary|bone golem)\b/i, 'und_ossuary_construct'],
  [/\b(?:wight)\b/i, 'und_barrow_wight'],
  [/\b(?:ghast)\b/i, 'und_ghast'],
  [/\b(?:wraith)\b/i, 'und_wraith'],
  [/\b(?:banshee)\b/i, 'und_banshee'],
  [/\b(?:allip)\b/i, 'und_allip'],
  [/\b(?:ghostly mariner|ghost pirate)\b/i, 'und_ghostly_mariner'],
  [/\b(?:bodak)\b/i, 'und_bodak'],
  [/\b(?:mohrg)\b/i, 'und_mohrg'],
  [/\b(?:dullahan)\b/i, 'und_dullahan'],
  [/\b(?:attic whisperer)\b/i, 'und_attic_whisperer'],
  [/\b(?:jiang[ -]shi)\b/i, 'und_jiang_shi'],
  [/\b(?:mummy)\b/i, 'und_mummy_guardian'],
  [/\b(?:red dragon)\b/i, 'boss_ancient_red_dragon'],
  [/\b(?:blue dragon)\b/i, 'boss_ancient_blue_dragon'],
  [/\b(?:green dragon)\b/i, 'boss_ancient_green_dragon'],
  [/\b(?:white dragon)\b/i, 'boss_ancient_white_dragon'],
  [/\b(?:black dragon)\b/i, 'boss_ancient_black_dragon'],
  [/\b(?:gold dragon)\b/i, 'boss_ancient_gold_dragon'],
  [/\b(?:silver dragon)\b/i, 'boss_ancient_silver_dragon'],
  [/\b(?:void dragon|cosmic dragon|astral dragon|phase dragon)\b/i, 'boss_void_cosmic_dragon'],
  [/\b(?:balor)\b/i, 'boss_balor'],
  [/\b(?:marilith)\b/i, 'boss_marilith'],
  [/\b(?:pit fiend)\b/i, 'boss_pit_fiend'],
  [/\b(?:glabrezu)\b/i, 'boss_glabrezu'],
  [/\b(?:nalfeshnee)\b/i, 'boss_nalfeshnee'],
  [/\b(?:horned devil|cornugon)\b/i, 'boss_horned_devil'],
  [/\b(?:ice devil|gelugon)\b/i, 'boss_ice_devil'],
  [/\b(?:daemon warlord)\b/i, 'boss_daemon_warlord'],
  [/\b(?:purple worm)\b/i, 'boss_purple_worm'],
  [/\b(?:kaiju)\b/i, 'boss_kaiju_behemoth'],
  [/\b(?:behir)\b/i, 'boss_behir'],
  [/\b(?:roc)\b/i, 'boss_colossal_roc'],
  [/\b(?:storm giant)\b/i, 'boss_storm_giant_king'],
  [/\b(?:cloud giant)\b/i, 'boss_cloud_giant_noble'],
  [/\b(?:iron golem)\b/i, 'boss_iron_golem_juggernaut'],
  [/\b(?:phoenix)\b/i, 'boss_radiant_phoenix'],
  [/\b(?:aboleth|alghollthu master|veiled master)\b/i, 'boss_aboleth_sovereign'],
  [/\b(?:neothelid)\b/i, 'boss_neothelid'],
  [/\b(?:shoggoth)\b/i, 'boss_shoggoth'],
  [/\b(?:star[ -]spawn)\b/i, 'boss_star_spawn_horror'],
  [/\b(?:solar)\b/i, 'boss_solar_archangel'],
  [/\b(?:planetar)\b/i, 'boss_planetar_avenger'],
  [/\b(?:marut)\b/i, 'boss_inevitable_marut'],
  [/\b(?:fey eldest)\b/i, 'boss_fey_eldest_monarch'],
  [/\b(?:archmage)\b/i, 'boss_archmage_tyrant'],
  [/\b(?:hellknight paralictor)\b/i, 'boss_hellknight_paralictor'],
  [/\b(?:crime (boss|lord)|kingpin)\b/i, 'boss_syndicate_kingpin'],
  [/\b(?:pirate admiral)\b/i, 'boss_dread_pirate_admiral'],
  [/\b(?:high inquisitor)\b/i, 'boss_high_inquisitor'],
  [/\b(?:archdruid)\b/i, 'boss_archdruid_blightlord'],
  [/\b(?:warlord emperor)\b/i, 'boss_warlord_emperor'],
  [/\b(?:clockwork artificer)\b/i, 'boss_clockwork_artificer'],
  [/\b(?:orc (war ?chief|warlord))\b/i, 'mid_orc_warchief'],
  [/\b(?:hobgoblin general)\b/i, 'mid_hobgoblin_general'],
  [/\b(?:(?:cavern[ -]elf|drow) assassin)\b/i, 'mid_cavern_elf_assassin'],
  [/\b(?:cult leader)\b/i, 'mid_dark_cult_leader'],
  [/\b(?:earth elemental|elemental earth|elemental avalanche)\b/i, 'mid_earth_elemental'],
  [/\b(?:air elemental|elemental air|elemental hurricane)\b/i, 'mid_air_elemental'],
  [/\b(?:ice elemental|elemental ice)\b/i, 'mid_ice_elemental'],
  [/\b(?:magma elemental|elemental magma|elemental inferno)\b/i, 'mid_magma_elemental'],
  [/\b(?:efreeti?|ifrit genie)\b/i, 'mid_efreeti'],
  [/\b(?:djinni?|genie of air)\b/i, 'mid_djinni'],
  [/\b(?:marid)\b/i, 'mid_marid'],
  [/\b(?:shaitan)\b/i, 'mid_shaitan'],
  [/\b(?:flesh golem)\b/i, 'mid_flesh_golem'],
  [/\b(?:clay golem)\b/i, 'mid_clay_golem'],
  [/\b(?:animated (armor|armour))\b/i, 'mid_animated_armor'],
  [/\b(?:shield guardian)\b/i, 'mid_shield_guardian'],
  [/\b(?:minotaur)\b/i, 'mid_minotaur'],
  [/\b(?:mimic)\b/i, 'mid_mimic'],
  [/\b(?:gargoyle)\b/i, 'mid_gargoyle'],
  [/\b(?:rust monster)\b/i, 'mid_rust_monster'],
  [/\b(?:cloaker)\b/i, 'mid_cloaker'],
  [/\b(?:gibbering mouther)\b/i, 'mid_gibbering_mouther'],
  [/\b(?:roper)\b/i, 'mid_roper'],
  [/\b(?:otyugh)\b/i, 'mid_otyugh'],
  [/\b(?:owlbear)\b/i, 'mid_owlbear'],
  [/\b(?:manticore)\b/i, 'mid_manticore'],
  [/\b(?:basilisk)\b/i, 'mid_basilisk'],
  [/\b(?:griffon)\b/i, 'mid_griffon'],
  [/\b(?:winter wolf)\b/i, 'mid_winter_wolf'],
  [/\b(?:bulette)\b/i, 'mid_bulette'],
  [/\b(?:hydra)\b/i, 'mid_hydra'],
  [/\b(?:gorgon)\b/i, 'mid_gorgon'],
  [/\b(?:medusa)\b/i, 'mid_medusa'],
  [/\b(?:harpy)\b/i, 'mid_harpy'],
  [/\b(?:werewolf)\b/i, 'mid_werewolf'],
  [/\b(?:lamia)\b/i, 'mid_lamia'],
  [/\b(?:ettin)\b/i, 'mid_ettin'],
  [/\b(?:stone giant)\b/i, 'mid_stone_giant'],
  [/\b(?:fire giant)\b/i, 'mid_fire_giant'],
  [/\b(?:annis hag)\b/i, 'mid_annis_hag'],
  [/\b(?:hell hound)\b/i, 'mid_hell_hound'],
  [/\b(?:nightmare)\b/i, 'mid_nightmare'],
  [/\b(?:barghest)\b/i, 'mid_barghest'],
  [/\b(?:shadow fiend)\b/i, 'mid_shadow_fiend'],
  [/\b(?:ankheg)\b/i, 'mid_ankheg'],
  [/\b(?:ettercap)\b/i, 'mid_ettercap'],
  [/\b(?:shadow drake)\b/i, 'mid_shadow_drake'],
  [/\b(?:phase spider)\b/i, 'mid_phase_spider'],
  [/\b(?:(?:town |city )?watch captain|guard captain)\b/i, 'hum_watch_captain'],
  [/\b(?:crossbowman|crossbow guard)\b/i, 'hum_heavy_crossbowman'],
  [/\b(?:mercenary|pikeman)\b/i, 'hum_mercenary_pikeman'],
  [/\b(?:gladiator)\b/i, 'hum_gladiator'],
  [/\b(?:berserker|barbarian)\b/i, 'hum_berserker_barbarian'],
  [/\b(?:dwarven shieldbreaker)\b/i, 'hum_dwarven_shieldbreaker'],
  [/\b(?:sellsword|duelist)\b/i, 'hum_sellsword_duelist'],
  [/\b(?:pirate captain)\b/i, 'hum_pirate_captain'],
  [/\b(?:pirate|deckhand)\b/i, 'hum_pirate_deckhand'],
  [/\b(?:bounty hunter)\b/i, 'hum_bounty_hunter'],
  [/\b(?:goblin (alchemist|bomber))\b/i, 'hum_goblin_alchemist_bomber'],
  [/\b(?:poisoner)\b/i, 'hum_masked_poisoner'],
  [/\b(?:cutthroat|rogue)\b/i, 'hum_cutthroat_rogue'],
  [/\b(?:highwayman|bandit)\b/i, 'hum_highwayman_bandit'],
  [/\b(?:ranger)\b/i, 'hum_wilderness_ranger'],
  [/\b(?:battle ?mage|war mage|wizard|arcanist)\b/i, 'hum_battle_mage'],
  [/\b(?:druid|herbalist)\b/i, 'hum_druid_herbalist'],
  [/\b(?:warpriest|zealot)\b/i, 'hum_warpriest_zealot'],
  [/\b(?:witch|hexer)\b/i, 'hum_witch_hexer'],
  [/\b(?:merchant prince)\b/i, 'hum_merchant_prince'],
  [/\b(?:inquisitor)\b/i, 'hum_grim_inquisitor'],
  [/\b(?:gnome tinker)\b/i, 'hum_gnome_tinker'],
  [/\b(?:dwarven runesmith)\b/i, 'hum_dwarven_runesmith'],
  [/\b(?:town watch|city watch|guard|sentry)\b/i, 'hum_town_watch_guard'],
];

export function resolveStapleTokenFallback(hay: string, exact = false): string | undefined {
  const normalized = hay.replace(/[_-]/g, ' ');
  const sprite = STAPLE_SPRITE_KEYWORDS.find(([pattern]) => {
    const match = pattern.exec(normalized.trim());
    return match && (!exact || match[0] === normalized.trim());
  });
  return sprite ? bestiarySpriteUri(sprite[1]) : undefined;
}

export function resolveBroadTokenFallback(hay: string): string | undefined {
  const staple = resolveStapleTokenFallback(hay);
  if (staple) return staple;
  // Broad Bestiary & Summon Archetype Coverage (ensures every published creature resolves cleanly)
  if (hay.includes('fungus') || hay.includes('myceloid') || hay.includes('mi-go') || hay.includes('terotricus')) {
    return bestiarySpriteUri('fb_plant_fungus');
  }
  if (hay.includes('cockroach') || hay.includes('ant') || hay.includes('beetle') || hay.includes('termite')) {
    return bestiarySpriteUri('fb_vermin_beetle');
  }
  if (hay.includes('mosquito') || hay.includes('locust') || hay.includes('moth') || hay.includes('fly') || hay.includes('wasp') || hay.includes('bee')) {
    return bestiarySpriteUri('fb_vermin_wasp');
  }
  if (hay.includes('centipede') || hay.includes('worm')) {
    return bestiarySpriteUri('fb_vermin_centipede');
  }
  if (hay.includes('frog') || hay.includes('toad')) {
    return bestiarySpriteUri('low_giant_frog');
  }
  if (hay.includes('velociraptor') || hay.includes('deinonychus') || hay.includes('dinosaur') || hay.includes('compsognathus')) {
    return pickBestiaryVariant(hay, [bestiarySpriteUri('low_velociraptor'), tokenBrinePredatorFullbody]);
  }
  if (hay.includes('crocodile') || hay.includes('alligator') || hay.includes('turtle') || hay.includes('slurk') || hay.includes('ankhrav') || hay.includes('platecarpus') || hay.includes('gecko') || hay.includes('lizard')) {
    return pickBestiaryVariant(hay, [tokenBrinePredatorFullbody, bestiarySpriteUri('low_giant_gecko')]);
  }
  if (hay.includes('bat')) {
    return bestiarySpriteUri('low_giant_bat');
  }
  if (hay.includes('cockatrice')) {
    return bestiarySpriteUri('low_cockatrice');
  }
  if (hay.includes('hippogriff') || hay.includes('pegasus') || hay.includes('griffon')) {
    return bestiarySpriteUri('low_hippogriff');
  }
  if (hay.includes('eagle') || /\broc\b/.test(hay) || hay.includes('hawk') || hay.includes('falcon') || hay.includes('vulture') || hay.includes('crow') || hay.includes('raven') || hay.includes('harpy') || hay.includes('pteranodon')) {
    return pickBestiaryVariant(hay, [bestiarySpriteUri('low_eagle'), tokenBirdCompanionFullbody]);
  }
  if (hay.includes('leopard') || hay.includes('lion') || hay.includes('cat') || hay.includes('lynx') || hay.includes('cheetah') || hay.includes('jaguar') || hay.includes('sphinx')) {
    return tokenDroogamiFullbody;
  }
  if (hay.includes('dolphin') || hay.includes('whale') || hay.includes('orca') || hay.includes('octopus') || hay.includes('squid') || hay.includes('fish') || hay.includes('crab')) {
    return tokenBrineSharkFullbody;
  }
  if (hay.includes('camel') || hay.includes('moose') || hay.includes('elk') || hay.includes('deer') || hay.includes('stag') || hay.includes('bison') || hay.includes('ox') || hay.includes('mammoth') || hay.includes('elephant') || hay.includes('rhino') || hay.includes('centaur')) {
    return tokenHorseCompanionFullbody;
  }
  if (hay.includes('badger') || hay.includes('wolverine')) {
    return bestiarySpriteUri('low_badger');
  }
  if (hay.includes('bear') || hay.includes('gorilla') || hay.includes('ape') || hay.includes('baboon') || hay.includes('sloth')) {
    return pickBestiaryVariant(hay, [bestiarySpriteUri('low_grizzly_bear'), tokenBearCompanionFullbody]);
  }
  if (hay.includes('animal')) {
    return tokenDireWolfFullbody;
  }
  if (hay.includes('beast') || hay.includes('gargoyle') || hay.includes('basilisk') || hay.includes('hydra') || hay.includes('barghest') || hay.includes('chupacabra') || hay.includes('hodag') || hay.includes('carbuncle') || hay.includes('poracha')) {
    return pickBestiaryVariant(hay, [tokenWastesMutantFullbody, bestiarySpriteUri('fb_beast_monstrous')]);
  }
  if (hay.includes('formian')) {
    return bestiarySpriteUri('fb_planar_formian');
  }
  if (hay.includes('siktempora')) {
    return bestiarySpriteUri('fb_planar_siktempora');
  }
  if (hay.includes('psychopomp')) {
    return bestiarySpriteUri('fb_planar_psychopomp');
  }
  if (hay.includes('monitor') || hay.includes('protean') || hay.includes('kami') || hay.includes('astral') || hay.includes('shining child')) {
    return pickBestiaryVariant(hay, [
      tokenAxiomiteHeraldFullbody,
      bestiarySpriteUri('fb_planar_psychopomp'),
      bestiarySpriteUri('fb_planar_angel'),
      bestiarySpriteUri('fb_planar_azata'),
    ]);
  }
  if (hay.includes('shade') || hay.includes('spirit') || hay.includes('dream') || hay.includes('illusion') || hay.includes('incorporeal') || hay.includes('brainchild')) {
    return tokenMistStalkerFullbody;
  }
  if (hay.includes('puppet') || hay.includes('poppet')) {
    return bestiarySpriteUri('fb_construct_poppet');
  }
  if (hay.includes('halfling') || hay.includes('gnome') || hay.includes('tripkee')) {
    return tokenHalflingSmugglerFullbody;
  }
  if (hay.includes('dwarf') || hay.includes('duergar') || hay.includes('hryngar') || hay.includes('smith') || hay.includes('artisan') || hay.includes('craftsman') || hay.includes('miner')) {
    return pickBestiaryVariant(hay, [npcDwarvenArtificer, bestiarySpriteUri('fb_humanoid_artisan')]);
  }
  if (hay.includes('priest') || hay.includes('cleric') || hay.includes('acolyte') || hay.includes('inquisitor') || hay.includes('templar') || hay.includes('chaplain')) {
    return bestiarySpriteUri('fb_humanoid_cleric');
  }
  if (hay.includes('bard') || hay.includes('minstrel') || hay.includes('performer') || hay.includes('entertainer') || hay.includes('musician') || hay.includes('skald')) {
    return bestiarySpriteUri('fb_humanoid_elf_bard');
  }
  if (hay.includes('noble') || hay.includes('aristocrat') || hay.includes('lord') || hay.includes('lady') || hay.includes('baron') || hay.includes('count') || hay.includes('duke') || hay.includes('mayor') || hay.includes('magistrate') || hay.includes('courtier') || hay.includes('diplomat') || hay.includes('merchant')) {
    return bestiarySpriteUri('fb_humanoid_noble');
  }
  if (hay.includes('ranger') || hay.includes('hunter') || hay.includes('tracker') || hay.includes('scout') || hay.includes('bowman') || hay.includes('sniper') || hay.includes('woodsman')) {
    return bestiarySpriteUri('fb_humanoid_archer');
  }
  if (hay.includes('druid') || hay.includes('witch') || hay.includes('sorcerer') || hay.includes('oracle') || hay.includes('adept') || hay.includes('apprentice') || hay.includes('necromancer') || hay.includes('illusionist') || hay.includes('harrow') || hay.includes('scholar') || hay.includes('historian') || hay.includes('librarian') || hay.includes('philomath')) {
    return pickBestiaryVariant(hay, [bestiarySpriteUri('fb_humanoid_mage'), tokenAspisArcanistFullbody]);
  }
  if (hay.includes('guard') || hay.includes('soldier') || hay.includes('knight') || hay.includes('captain') || hay.includes('watch') || hay.includes('warrior') || hay.includes('champion') || hay.includes('paladin') || hay.includes('infantry') || hay.includes('phalanx') || hay.includes('battalion') || hay.includes('squadron') || hay.includes('troop') || hay.includes('bodyguard') || hay.includes('gladiator') || hay.includes('monk') || hay.includes('brawler') || hay.includes('combatant') || hay.includes('caligni') || hay.includes('urdefhan')) {
    return pickBestiaryVariant(hay, [bestiarySpriteUri('fb_humanoid_knight'), tokenAspisAgentFullbody]);
  }
  if (hay.includes('dockhand') || hay.includes('farmer') || hay.includes('fisher') || hay.includes('drover') || hay.includes('bosun') || hay.includes('mob')) {
    return pickBestiaryVariant(hay, [tokenDockBruiserFullbody, bestiarySpriteUri('fb_humanoid_artisan')]);
  }
  if (hay.includes('humanoid') || hay.includes('human') || hay.includes('elf') || hay.includes('aiuvarin')) {
    return pickBestiaryVariant(hay, [
      npcFreightClerkMarek,
      bestiarySpriteUri('fb_humanoid_noble'),
      bestiarySpriteUri('fb_humanoid_cleric'),
      bestiarySpriteUri('fb_humanoid_bandit'),
      bestiarySpriteUri('fb_humanoid_archer'),
      bestiarySpriteUri('fb_humanoid_knight'),
      bestiarySpriteUri('fb_humanoid_mage'),
      bestiarySpriteUri('fb_humanoid_artisan'),
      bestiarySpriteUri('fb_humanoid_elf_bard'),
    ]);
  }
  if (hay.includes('swarm')) {
    return pickBestiaryVariant(hay, [
      tokenGiantRatFullbody,
      bestiarySpriteUri('fb_vermin_wasp'),
      bestiarySpriteUri('fb_vermin_beetle'),
      bestiarySpriteUri('fb_vermin_centipede'),
    ]);
  }

  return undefined;
}

