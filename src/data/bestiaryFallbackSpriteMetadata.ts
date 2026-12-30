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
  | "bestiary-humanoids-casters-folk"
  // Expansion Pack 1 (12 transparent 4×2 sheets, 96 creatures)
  | 'bestiary-exp-fey-wilds'
  | 'bestiary-exp-plants-fungi'
  | 'bestiary-exp-oozes-slimes'
  | 'bestiary-exp-aquatic-depths'
  | 'bestiary-exp-dinosaurs-megafauna'
  | 'bestiary-exp-wild-animals'
  | 'bestiary-exp-drakes-remaster-dragons'
  | 'bestiary-exp-constructs-clockwork'
  | 'bestiary-exp-aberrations-eldritch'
  | 'bestiary-exp-celestials-monitors'
  | 'bestiary-exp-elementals-primordials'
  | 'bestiary-exp-giants-oni-fiends'
  // Expansion Pack 2 (12 transparent 4×2 sheets, 96 creatures)
  | 'bestiary-exp2-animals-predators'
  | 'bestiary-exp2-animals-megafauna'
  | 'bestiary-exp2-animals-reptiles-amphibians'
  | 'bestiary-exp2-animals-insects-arachnids'
  | 'bestiary-exp2-animals-marine-prehistoric'
  | 'bestiary-exp2-animals-swarms-pests'
  | 'bestiary-exp2-remaster-dragons'
  | 'bestiary-exp2-mythic-beasts'
  | 'bestiary-exp2-fey-folklore'
  | 'bestiary-exp2-fiends-demons-devils'
  | 'bestiary-exp2-celestials-agathions'
  | 'bestiary-exp2-giants-trolls-oni'
  // Titans 2×2 Pack (8 transparent 2×2 sheets, 32 creatures)
  | 'bestiary-titan-gargantuan-beasts'
  | 'bestiary-titan-gargantuan-horrors'
  | 'bestiary-titan-linnorms-dragons'
  | 'bestiary-titan-gargantuan-arthropods-constructs'
  | 'bestiary-titan-huge-elementals'
  | 'bestiary-titan-huge-giants-oni'
  | 'bestiary-titan-huge-dragons-beasts'
  | 'bestiary-titan-huge-constructs-plants'
  // Expansion Pack 3 (12 transparent 4×2 sheets, 96 creatures)
  | 'bestiary-exp3-humanoids-townsfolk'
  | 'bestiary-exp3-humanoids-scholars-mystics'
  | 'bestiary-exp3-humanoids-ancestry-warriors'
  | 'bestiary-exp3-humanoids-planar-folk'
  | 'bestiary-exp3-humanoids-specialists'
  | 'bestiary-exp3-spirits-kami-asuras'
  | 'bestiary-exp3-undead-horrors'
  | 'bestiary-exp3-constructs-golems'
  | 'bestiary-exp3-aberrations-weird'
  | 'bestiary-exp3-monitors-proteans'
  | 'bestiary-exp3-elementals-wild'
  | 'bestiary-exp3-fiends-beasts-exotic';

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
  | "hum_dwarven_runesmith"
  // Expansion Pack 1 (12 transparent 4×2 sheets, 96 creatures)
  | 'exp_naiad'
  | 'exp_pugwampi'
  | 'exp_brownie'
  | 'exp_nixie'
  | 'exp_satyr'
  | 'exp_pixie'
  | 'exp_unicorn'
  | 'exp_twigjack'
  | 'exp_leaf_leshy'
  | 'exp_fungus_leshy'
  | 'exp_awakened_tree'
  | 'exp_giant_flytrap'
  | 'exp_hound_topiary'
  | 'exp_myceloid'
  | 'exp_mi_go'
  | 'exp_wemmuth'
  | 'exp_giant_amoeba'
  | 'exp_slime_mold'
  | 'exp_gray_ooze'
  | 'exp_ochre_jelly'
  | 'exp_black_pudding'
  | 'exp_verdurous_ooze'
  | 'exp_globster'
  | 'exp_chromatic_ooze'
  | 'exp_water_orm'
  | 'exp_hippocampus'
  | 'exp_giant_crab'
  | 'exp_electric_eel'
  | 'exp_great_white_shark'
  | 'exp_giant_octopus'
  | 'exp_giant_jellyfish'
  | 'exp_dragon_turtle'
  | 'exp_tyrannosaurus'
  | 'exp_triceratops'
  | 'exp_stegosaurus'
  | 'exp_ankylosaurus'
  | 'exp_allosaurus'
  | 'exp_brontosaurus'
  | 'exp_spinosaurus'
  | 'exp_deinonychus'
  | 'exp_crocodile'
  | 'exp_python'
  | 'exp_giant_ant'
  | 'exp_camel'
  | 'exp_riding_horse'
  | 'exp_lion'
  | 'exp_elephant'
  | 'exp_rhinoceros'
  | 'exp_house_drake'
  | 'exp_tatzlwyrm'
  | 'exp_flame_drake'
  | 'exp_frost_drake'
  | 'exp_jungle_drake'
  | 'exp_desert_drake'
  | 'exp_horned_dragon'
  | 'exp_mirage_dragon'
  | 'exp_soulbound_doll'
  | 'exp_animated_statue'
  | 'exp_scarecrow'
  | 'exp_terra_cotta_soldier'
  | 'exp_clockwork_spy'
  | 'exp_animated_silverware_swarm'
  | 'exp_dig_widget'
  | 'exp_living_sun_spire'
  | 'exp_penanggalan'
  | 'exp_dziriak'
  | 'exp_grothlut'
  | 'exp_gug'
  | 'exp_gogiteth'
  | 'exp_irnakurse'
  | 'exp_nilith'
  | 'exp_ofalth'
  | 'exp_silvanshee'
  | 'exp_choral_angel'
  | 'exp_vulpinal'
  | 'exp_garuda'
  | 'exp_valkyrie'
  | 'exp_einherji'
  | 'exp_vanth'
  | 'exp_catrina'
  | 'exp_ember_fox'
  | 'exp_icicle_snake'
  | 'exp_living_boulder'
  | 'exp_spark_moth'
  | 'exp_cinder_rat'
  | 'exp_sod_hound'
  | 'exp_zephyr_hawk'
  | 'exp_living_wildfire'
  | 'exp_ice_troll'
  | 'exp_forest_troll'
  | 'exp_marsh_giant'
  | 'exp_mountain_oni'
  | 'exp_snow_oni'
  | 'exp_vermlek'
  | 'exp_zebub'
  | 'exp_vescavor_swarm'
  // Expansion Pack 2 (12 transparent 4×2 sheets, 96 creatures)
  | 'exp2_leopard'
  | 'exp2_tiger'
  | 'exp2_smilodon'
  | 'exp2_cave_bear'
  | 'exp2_gorilla'
  | 'exp2_hyaenodon'
  | 'exp2_riding_dog'
  | 'exp2_daeodon'
  | 'exp2_moose'
  | 'exp2_bison'
  | 'exp2_hippopotamus'
  | 'exp2_mammoth'
  | 'exp2_woolly_rhinoceros'
  | 'exp2_war_horse'
  | 'exp2_terror_bird'
  | 'exp2_giant_opossum'
  | 'exp2_giant_monitor_lizard'
  | 'exp2_giant_chameleon'
  | 'exp2_giant_frilled_lizard'
  | 'exp2_emperor_cobra'
  | 'exp2_giant_anaconda'
  | 'exp2_amphisbaena'
  | 'exp2_slurk'
  | 'exp2_megalania'
  | 'exp2_giant_mantis'
  | 'exp2_giant_stag_beetle'
  | 'exp2_giant_goliath_beetle'
  | 'exp2_giant_dragonfly'
  | 'exp2_giant_tarantula'
  | 'exp2_ogre_spider'
  | 'exp2_giant_mosquito'
  | 'exp2_giant_cockroach'
  | 'exp2_bottlenose_dolphin'
  | 'exp2_orca'
  | 'exp2_megalodon'
  | 'exp2_elasmosaurus'
  | 'exp2_tylosaurus'
  | 'exp2_pteranodon'
  | 'exp2_quetzalcoatlus'
  | 'exp2_con_rit'
  | 'exp2_trained_raven'
  | 'exp2_raven_swarm'
  | 'exp2_vampire_bat_swarm'
  | 'exp2_wasp_swarm'
  | 'exp2_centipede_swarm'
  | 'exp2_scorpion_swarm'
  | 'exp2_army_ant_swarm'
  | 'exp2_giant_leech'
  | 'exp2_omen_dragon'
  | 'exp2_whisper_dragon'
  | 'exp2_conspirator_dragon'
  | 'exp2_adamantine_dragon'
  | 'exp2_empyreal_dragon'
  | 'exp2_fortune_dragon'
  | 'exp2_diabolic_dragon'
  | 'exp2_cinder_dragon'
  | 'exp2_pegasus'
  | 'exp2_centaur_herbalist'
  | 'exp2_trollhound'
  | 'exp2_weretiger'
  | 'exp2_werebear'
  | 'exp2_kappa'
  | 'exp2_hodag'
  | 'exp2_catoblepas'
  | 'exp2_leprechaun'
  | 'exp2_jinkin'
  | 'exp2_vexgit'
  | 'exp2_domovoi'
  | 'exp2_nuckelavee'
  | 'exp2_biloko_reaver'
  | 'exp2_fuath'
  | 'exp2_fey_dragonet'
  | 'exp2_succubus'
  | 'exp2_hellbound_attorney'
  | 'exp2_evangelist'
  | 'exp2_shemhazian'
  | 'exp2_omox'
  | 'exp2_gylou'
  | 'exp2_cythnigot'
  | 'exp2_treerazer'
  | 'exp2_balisse'
  | 'exp2_kuribu'
  | 'exp2_gancanagh'
  | 'exp2_procyal'
  | 'exp2_tennin'
  | 'exp2_stone_lion'
  | 'exp2_draconal'
  | 'exp2_veranallia'
  | 'exp2_cave_giant'
  | 'exp2_ash_giant'
  | 'exp2_tomb_giant'
  | 'exp2_rune_giant'
  | 'exp2_cavern_troll'
  | 'exp2_two_headed_troll'
  | 'exp2_caldera_oni'
  | 'exp2_ogre_glutton'
  // Titans 2×2 Pack (8 transparent 2×2 sheets, 32 creatures)
  | 'titan_megaprimatus'
  | 'titan_tyrannosaurus_skeleton'
  | 'titan_grootslang'
  | 'titan_bandersnatch'
  | 'titan_cave_worm'
  | 'titan_magma_worm'
  | 'titan_mukradi'
  | 'titan_baomal'
  | 'titan_crag_linnorm'
  | 'titan_ice_linnorm'
  | 'titan_coral_dragon'
  | 'titan_phase_dragon'
  | 'titan_deadly_mantis'
  | 'titan_goliath_spider'
  | 'titan_duneshaker_solifugid'
  | 'titan_animated_trebuchet'
  | 'titan_elemental_avalanche'
  | 'titan_elemental_hurricane'
  | 'titan_elemental_inferno'
  | 'titan_icewyrm'
  | 'titan_great_cyclops'
  | 'titan_jotund_troll'
  | 'titan_island_oni'
  | 'titan_berberoka'
  | 'titan_sovereign_dragon'
  | 'titan_requiem_dragon'
  | 'titan_cataclysm_beetle'
  | 'titan_grisantian_lion'
  | 'titan_giant_animated_statue'
  | 'titan_paleohemoth'
  | 'titan_gold_defender'
  | 'titan_arboreal_archive'
  // Expansion Pack 3 (12 transparent 4×2 sheets, 96 creatures)
  | 'exp3_innkeeper'
  | 'exp3_apothecary'
  | 'exp3_physician'
  | 'exp3_merchant'
  | 'exp3_mayor'
  | 'exp3_judge'
  | 'exp3_gravedigger'
  | 'exp3_urchin'
  | 'exp3_harrow_reader'
  | 'exp3_librarian'
  | 'exp3_court_historian'
  | 'exp3_pilgrim_of_irori'
  | 'exp3_abbot_of_abadar'
  | 'exp3_acolyte_of_iomedae'
  | 'exp3_druid_initiate'
  | 'exp3_penitent_of_calistria'
  | 'exp3_kobold_warrior'
  | 'exp3_dwarf_warrior'
  | 'exp3_elf_ranger'
  | 'exp3_orc_veteran'
  | 'exp3_lizardfolk_defender'
  | 'exp3_boggard_scout'
  | 'exp3_kholo_pragmatist'
  | 'exp3_tripkee_scout'
  | 'exp3_fetchling_scout'
  | 'exp3_oread_guard'
  | 'exp3_undine_hydromancer'
  | 'exp3_sylph_sneak'
  | 'exp3_suli_dune_dancer'
  | 'exp3_naari_pyrochemist'
  | 'exp3_azarketi_crab_catcher'
  | 'exp3_deep_one_hybrid'
  | 'exp3_gunsmith'
  | 'exp3_combat_engineer'
  | 'exp3_grave_robber'
  | 'exp3_acrobat'
  | 'exp3_dancer'
  | 'exp3_bodyguard'
  | 'exp3_goblin_chef'
  | 'exp3_halfling_troublemaker'
  | 'exp3_shikigami'
  | 'exp3_kodama'
  | 'exp3_zuishin'
  | 'exp3_betobeto_san'
  | 'exp3_raktavarna'
  | 'exp3_shokasura'
  | 'exp3_harakasura'
  | 'exp3_raja_krodha'
  | 'exp3_ghost_commoner'
  | 'exp3_bog_mummy'
  | 'exp3_lovelorn'
  | 'exp3_drenchdead'
  | 'exp3_vrykolakas_ancient'
  | 'exp3_sparkeater'
  | 'exp3_sunburst_corpse'
  | 'exp3_reborn_sun_warrior'
  | 'exp3_wyrwood_sneak'
  | 'exp3_poppet_mage'
  | 'exp3_shieldbearer_construct'
  | 'exp3_bramble_champion_construct'
  | 'exp3_wood_golem'
  | 'exp3_divine_warden_of_pharasma'
  | 'exp3_swordkeeper'
  | 'exp3_charnel_creation'
  | 'exp3_contemplative'
  | 'exp3_spirit_naga'
  | 'exp3_blood_painter'
  | 'exp3_narrik'
  | 'exp3_sceaduinar'
  | 'exp3_rhu_chalik'
  | 'exp3_incutilis'
  | 'exp3_worm_prophet'
  | 'exp3_voidworm'
  | 'exp3_akizendri'
  | 'exp3_esobok'
  | 'exp3_azuretzi'
  | 'exp3_naunet'
  | 'exp3_shoki'
  | 'exp3_jann'
  | 'exp3_quatoid'
  | 'exp3_air_scamp'
  | 'exp3_water_scamp'
  | 'exp3_earthen_destrier'
  | 'exp3_living_thunderclap'
  | 'exp3_living_landslide'
  | 'exp3_living_whirlwind'
  | 'exp3_blizzardborn'
  | 'exp3_granite_glyptodont'
  | 'exp3_lacridaemon'
  | 'exp3_doru'
  | 'exp3_aghash'
  | 'exp3_vescavor_queen'
  | 'exp3_ahuizotl'
  | 'exp3_tikbalang'
  | 'exp3_mix_coatl'
  | 'exp3_cunning_fox';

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
  // Expansion Pack 1 (12 transparent 4×2 sheets, 96 creatures)
  'bestiary-exp-fey-wilds': {
    id: 'bestiary-exp-fey-wilds',
    assetPath: 'src/assets/images/bestiary_exp_fey_wilds.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion — Fey & Woodland Tricksters',
  },
  'bestiary-exp-plants-fungi': {
    id: 'bestiary-exp-plants-fungi',
    assetPath: 'src/assets/images/bestiary_exp_plants_fungi.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion — Plants, Leshys & Fungi',
  },
  'bestiary-exp-oozes-slimes': {
    id: 'bestiary-exp-oozes-slimes',
    assetPath: 'src/assets/images/bestiary_exp_oozes_slimes.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion — Oozes, Slimes & Jellies',
  },
  'bestiary-exp-aquatic-depths': {
    id: 'bestiary-exp-aquatic-depths',
    assetPath: 'src/assets/images/bestiary_exp_aquatic_depths.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion — Aquatic & Deep Sea',
  },
  'bestiary-exp-dinosaurs-megafauna': {
    id: 'bestiary-exp-dinosaurs-megafauna',
    assetPath: 'src/assets/images/bestiary_exp_dinosaurs_megafauna.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion — Dinosaurs & Prehistoric',
  },
  'bestiary-exp-wild-animals': {
    id: 'bestiary-exp-wild-animals',
    assetPath: 'src/assets/images/bestiary_exp_wild_animals.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion — Wild Beasts & Mounts',
  },
  'bestiary-exp-drakes-remaster-dragons': {
    id: 'bestiary-exp-drakes-remaster-dragons',
    assetPath: 'src/assets/images/bestiary_exp_drakes_remaster_dragons.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion — Drakes & Remaster Dragons',
  },
  'bestiary-exp-constructs-clockwork': {
    id: 'bestiary-exp-constructs-clockwork',
    assetPath: 'src/assets/images/bestiary_exp_constructs_clockwork.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion — Constructs & Clockwork',
  },
  'bestiary-exp-aberrations-eldritch': {
    id: 'bestiary-exp-aberrations-eldritch',
    assetPath: 'src/assets/images/bestiary_exp_aberrations_eldritch.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion — Aberrations & Darklands Horrors',
  },
  'bestiary-exp-celestials-monitors': {
    id: 'bestiary-exp-celestials-monitors',
    assetPath: 'src/assets/images/bestiary_exp_celestials_monitors.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion — Celestials & Monitors',
  },
  'bestiary-exp-elementals-primordials': {
    id: 'bestiary-exp-elementals-primordials',
    assetPath: 'src/assets/images/bestiary_exp_elementals_primordials.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion — Elementals & Primordial Kin',
  },
  'bestiary-exp-giants-oni-fiends': {
    id: 'bestiary-exp-giants-oni-fiends',
    assetPath: 'src/assets/images/bestiary_exp_giants_oni_fiends.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion — Giants, Oni & Lesser Fiends',
  },
  // Expansion Pack 2 (12 transparent 4×2 sheets, 96 creatures)
  'bestiary-exp2-animals-predators': {
    id: 'bestiary-exp2-animals-predators',
    assetPath: 'src/assets/images/bestiary_exp2_animals_predators.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 2 — Wild Predators & Big Cats',
  },
  'bestiary-exp2-animals-megafauna': {
    id: 'bestiary-exp2-animals-megafauna',
    assetPath: 'src/assets/images/bestiary_exp2_animals_megafauna.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 2 — Herds, Mounts & Megafauna',
  },
  'bestiary-exp2-animals-reptiles-amphibians': {
    id: 'bestiary-exp2-animals-reptiles-amphibians',
    assetPath: 'src/assets/images/bestiary_exp2_animals_reptiles_amphibians.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 2 — Reptiles, Serpents & Amphibians',
  },
  'bestiary-exp2-animals-insects-arachnids': {
    id: 'bestiary-exp2-animals-insects-arachnids',
    assetPath: 'src/assets/images/bestiary_exp2_animals_insects_arachnids.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 2 — Giant Insects & Arachnids',
  },
  'bestiary-exp2-animals-marine-prehistoric': {
    id: 'bestiary-exp2-animals-marine-prehistoric',
    assetPath: 'src/assets/images/bestiary_exp2_animals_marine_prehistoric.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 2 — Marine Beasts & Prehistoric Reptiles',
  },
  'bestiary-exp2-animals-swarms-pests': {
    id: 'bestiary-exp2-animals-swarms-pests',
    assetPath: 'src/assets/images/bestiary_exp2_animals_swarms_pests.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 2 — Swarms, Birds & Dungeon Critters',
  },
  'bestiary-exp2-remaster-dragons': {
    id: 'bestiary-exp2-remaster-dragons',
    assetPath: 'src/assets/images/bestiary_exp2_remaster_dragons.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 2 — Remaster Dragons',
  },
  'bestiary-exp2-mythic-beasts': {
    id: 'bestiary-exp2-mythic-beasts',
    assetPath: 'src/assets/images/bestiary_exp2_mythic_beasts.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 2 — Mythic Beasts & Cryptids',
  },
  'bestiary-exp2-fey-folklore': {
    id: 'bestiary-exp2-fey-folklore',
    assetPath: 'src/assets/images/bestiary_exp2_fey_folklore.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 2 — Fey Folklore & Gremlins',
  },
  'bestiary-exp2-fiends-demons-devils': {
    id: 'bestiary-exp2-fiends-demons-devils',
    assetPath: 'src/assets/images/bestiary_exp2_fiends_demons_devils.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 2 — Fiends, Demons & Devils',
  },
  'bestiary-exp2-celestials-agathions': {
    id: 'bestiary-exp2-celestials-agathions',
    assetPath: 'src/assets/images/bestiary_exp2_celestials_agathions.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 2 — Celestials, Angels & Guardians',
  },
  'bestiary-exp2-giants-trolls-oni': {
    id: 'bestiary-exp2-giants-trolls-oni',
    assetPath: 'src/assets/images/bestiary_exp2_giants_trolls_oni.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 2 — Giants, Trolls & Titans',
  },
  // Titans 2×2 Pack (8 transparent 2×2 sheets, 32 creatures)
  'bestiary-titan-gargantuan-beasts': {
    id: 'bestiary-titan-gargantuan-beasts',
    assetPath: 'src/assets/images/bestiary_titan_gargantuan_beasts.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Titans (2×2) — Gargantuan Colossi & Megafauna',
  },
  'bestiary-titan-gargantuan-horrors': {
    id: 'bestiary-titan-gargantuan-horrors',
    assetPath: 'src/assets/images/bestiary_titan_gargantuan_horrors.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Titans (2×2) — Gargantuan Worms & Apex Horrors',
  },
  'bestiary-titan-linnorms-dragons': {
    id: 'bestiary-titan-linnorms-dragons',
    assetPath: 'src/assets/images/bestiary_titan_linnorms_dragons.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Titans (2×2) — Gargantuan Linnorms & Ancient Dragons',
  },
  'bestiary-titan-gargantuan-arthropods-constructs': {
    id: 'bestiary-titan-gargantuan-arthropods-constructs',
    assetPath: 'src/assets/images/bestiary_titan_gargantuan_arthropods_constructs.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Titans (2×2) — Gargantuan Arthropods & Siege Constructs',
  },
  'bestiary-titan-huge-elementals': {
    id: 'bestiary-titan-huge-elementals',
    assetPath: 'src/assets/images/bestiary_titan_huge_elementals.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Titans (2×2) — Huge Elemental Cataclysms',
  },
  'bestiary-titan-huge-giants-oni': {
    id: 'bestiary-titan-huge-giants-oni',
    assetPath: 'src/assets/images/bestiary_titan_huge_giants_oni.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Titans (2×2) — Huge Giants, Trolls & Oni',
  },
  'bestiary-titan-huge-dragons-beasts': {
    id: 'bestiary-titan-huge-dragons-beasts',
    assetPath: 'src/assets/images/bestiary_titan_huge_dragons_beasts.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Titans (2×2) — Huge Dragons & Apex Beasts',
  },
  'bestiary-titan-huge-constructs-plants': {
    id: 'bestiary-titan-huge-constructs-plants',
    assetPath: 'src/assets/images/bestiary_titan_huge_constructs_plants.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Titans (2×2) — Huge Constructs & Living Flora',
  },
  // Expansion Pack 3 (12 transparent 4×2 sheets, 96 creatures)
  'bestiary-exp3-humanoids-townsfolk': {
    id: 'bestiary-exp3-humanoids-townsfolk',
    assetPath: 'src/assets/images/bestiary_exp3_humanoids_townsfolk.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 3 — Townsfolk, Artisans & Officials',
  },
  'bestiary-exp3-humanoids-scholars-mystics': {
    id: 'bestiary-exp3-humanoids-scholars-mystics',
    assetPath: 'src/assets/images/bestiary_exp3_humanoids_scholars_mystics.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 3 — Scholars, Clerics & Mystics',
  },
  'bestiary-exp3-humanoids-ancestry-warriors': {
    id: 'bestiary-exp3-humanoids-ancestry-warriors',
    assetPath: 'src/assets/images/bestiary_exp3_humanoids_ancestry_warriors.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 3 — Ancestry Warriors & Scouts',
  },
  'bestiary-exp3-humanoids-planar-folk': {
    id: 'bestiary-exp3-humanoids-planar-folk',
    assetPath: 'src/assets/images/bestiary_exp3_humanoids_planar_folk.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 3 — Planar Heritage & Rare Folk',
  },
  'bestiary-exp3-humanoids-specialists': {
    id: 'bestiary-exp3-humanoids-specialists',
    assetPath: 'src/assets/images/bestiary_exp3_humanoids_specialists.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 3 — Rogues, Specialists & Workers',
  },
  'bestiary-exp3-spirits-kami-asuras': {
    id: 'bestiary-exp3-spirits-kami-asuras',
    assetPath: 'src/assets/images/bestiary_exp3_spirits_kami_asuras.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 3 — Kami, Spirits & Asuras',
  },
  'bestiary-exp3-undead-horrors': {
    id: 'bestiary-exp3-undead-horrors',
    assetPath: 'src/assets/images/bestiary_exp3_undead_horrors.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 3 — Undead Horrors & Revenants',
  },
  'bestiary-exp3-constructs-golems': {
    id: 'bestiary-exp3-constructs-golems',
    assetPath: 'src/assets/images/bestiary_exp3_constructs_golems.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 3 — Constructs, Poppets & Golems',
  },
  'bestiary-exp3-aberrations-weird': {
    id: 'bestiary-exp3-aberrations-weird',
    assetPath: 'src/assets/images/bestiary_exp3_aberrations_weird.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 3 — Weird Aberrations & Horrors',
  },
  'bestiary-exp3-monitors-proteans': {
    id: 'bestiary-exp3-monitors-proteans',
    assetPath: 'src/assets/images/bestiary_exp3_monitors_proteans.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 3 — Proteans, Psychopomps & Planar Monitors',
  },
  'bestiary-exp3-elementals-wild': {
    id: 'bestiary-exp3-elementals-wild',
    assetPath: 'src/assets/images/bestiary_exp3_elementals_wild.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 3 — Wild Elementals & Scamps',
  },
  'bestiary-exp3-fiends-beasts-exotic': {
    id: 'bestiary-exp3-fiends-beasts-exotic',
    assetPath: 'src/assets/images/bestiary_exp3_fiends_beasts_exotic.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary Expansion 3 — Exotic Fiends & Folkloric Beasts',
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

  // Expansion Pack 1 (12 transparent 4×2 sheets, 96 creatures)
  exp_naiad: { id: 'exp_naiad', sheetId: 'bestiary-exp-fey-wilds', col: 0, row: 0, label: "Naiad" },
  exp_pugwampi: { id: 'exp_pugwampi', sheetId: 'bestiary-exp-fey-wilds', col: 1, row: 0, label: "Pugwampi" },
  exp_brownie: { id: 'exp_brownie', sheetId: 'bestiary-exp-fey-wilds', col: 2, row: 0, label: "Brownie" },
  exp_nixie: { id: 'exp_nixie', sheetId: 'bestiary-exp-fey-wilds', col: 3, row: 0, label: "Nixie" },
  exp_satyr: { id: 'exp_satyr', sheetId: 'bestiary-exp-fey-wilds', col: 0, row: 1, label: "Satyr" },
  exp_pixie: { id: 'exp_pixie', sheetId: 'bestiary-exp-fey-wilds', col: 1, row: 1, label: "Pixie" },
  exp_unicorn: { id: 'exp_unicorn', sheetId: 'bestiary-exp-fey-wilds', col: 2, row: 1, label: "Unicorn" },
  exp_twigjack: { id: 'exp_twigjack', sheetId: 'bestiary-exp-fey-wilds', col: 3, row: 1, label: "Twigjack" },
  exp_leaf_leshy: { id: 'exp_leaf_leshy', sheetId: 'bestiary-exp-plants-fungi', col: 0, row: 0, label: "Leaf Leshy" },
  exp_fungus_leshy: { id: 'exp_fungus_leshy', sheetId: 'bestiary-exp-plants-fungi', col: 1, row: 0, label: "Fungus Leshy" },
  exp_awakened_tree: { id: 'exp_awakened_tree', sheetId: 'bestiary-exp-plants-fungi', col: 2, row: 0, label: "Awakened Tree" },
  exp_giant_flytrap: { id: 'exp_giant_flytrap', sheetId: 'bestiary-exp-plants-fungi', col: 3, row: 0, label: "Giant Flytrap" },
  exp_hound_topiary: { id: 'exp_hound_topiary', sheetId: 'bestiary-exp-plants-fungi', col: 0, row: 1, label: "Hound Topiary" },
  exp_myceloid: { id: 'exp_myceloid', sheetId: 'bestiary-exp-plants-fungi', col: 1, row: 1, label: "Myceloid" },
  exp_mi_go: { id: 'exp_mi_go', sheetId: 'bestiary-exp-plants-fungi', col: 2, row: 1, label: "Mi-Go" },
  exp_wemmuth: { id: 'exp_wemmuth', sheetId: 'bestiary-exp-plants-fungi', col: 3, row: 1, label: "Wemmuth" },
  exp_giant_amoeba: { id: 'exp_giant_amoeba', sheetId: 'bestiary-exp-oozes-slimes', col: 0, row: 0, label: "Giant Amoeba" },
  exp_slime_mold: { id: 'exp_slime_mold', sheetId: 'bestiary-exp-oozes-slimes', col: 1, row: 0, label: "Slime Mold" },
  exp_gray_ooze: { id: 'exp_gray_ooze', sheetId: 'bestiary-exp-oozes-slimes', col: 2, row: 0, label: "Gray Ooze" },
  exp_ochre_jelly: { id: 'exp_ochre_jelly', sheetId: 'bestiary-exp-oozes-slimes', col: 3, row: 0, label: "Ochre Jelly" },
  exp_black_pudding: { id: 'exp_black_pudding', sheetId: 'bestiary-exp-oozes-slimes', col: 0, row: 1, label: "Black Pudding" },
  exp_verdurous_ooze: { id: 'exp_verdurous_ooze', sheetId: 'bestiary-exp-oozes-slimes', col: 1, row: 1, label: "Verdurous Ooze" },
  exp_globster: { id: 'exp_globster', sheetId: 'bestiary-exp-oozes-slimes', col: 2, row: 1, label: "Globster" },
  exp_chromatic_ooze: { id: 'exp_chromatic_ooze', sheetId: 'bestiary-exp-oozes-slimes', col: 3, row: 1, label: "Chromatic Ooze" },
  exp_water_orm: { id: 'exp_water_orm', sheetId: 'bestiary-exp-aquatic-depths', col: 0, row: 0, label: "Water Orm" },
  exp_hippocampus: { id: 'exp_hippocampus', sheetId: 'bestiary-exp-aquatic-depths', col: 1, row: 0, label: "Hippocampus" },
  exp_giant_crab: { id: 'exp_giant_crab', sheetId: 'bestiary-exp-aquatic-depths', col: 2, row: 0, label: "Giant Crab" },
  exp_electric_eel: { id: 'exp_electric_eel', sheetId: 'bestiary-exp-aquatic-depths', col: 3, row: 0, label: "Electric Eel" },
  exp_great_white_shark: { id: 'exp_great_white_shark', sheetId: 'bestiary-exp-aquatic-depths', col: 0, row: 1, label: "Great White Shark" },
  exp_giant_octopus: { id: 'exp_giant_octopus', sheetId: 'bestiary-exp-aquatic-depths', col: 1, row: 1, label: "Giant Octopus" },
  exp_giant_jellyfish: { id: 'exp_giant_jellyfish', sheetId: 'bestiary-exp-aquatic-depths', col: 2, row: 1, label: "Giant Jellyfish" },
  exp_dragon_turtle: { id: 'exp_dragon_turtle', sheetId: 'bestiary-exp-aquatic-depths', col: 3, row: 1, label: "Dragon Turtle" },
  exp_tyrannosaurus: { id: 'exp_tyrannosaurus', sheetId: 'bestiary-exp-dinosaurs-megafauna', col: 0, row: 0, label: "Tyrannosaurus" },
  exp_triceratops: { id: 'exp_triceratops', sheetId: 'bestiary-exp-dinosaurs-megafauna', col: 1, row: 0, label: "Triceratops" },
  exp_stegosaurus: { id: 'exp_stegosaurus', sheetId: 'bestiary-exp-dinosaurs-megafauna', col: 2, row: 0, label: "Stegosaurus" },
  exp_ankylosaurus: { id: 'exp_ankylosaurus', sheetId: 'bestiary-exp-dinosaurs-megafauna', col: 3, row: 0, label: "Ankylosaurus" },
  exp_allosaurus: { id: 'exp_allosaurus', sheetId: 'bestiary-exp-dinosaurs-megafauna', col: 0, row: 1, label: "Allosaurus" },
  exp_brontosaurus: { id: 'exp_brontosaurus', sheetId: 'bestiary-exp-dinosaurs-megafauna', col: 1, row: 1, label: "Brontosaurus" },
  exp_spinosaurus: { id: 'exp_spinosaurus', sheetId: 'bestiary-exp-dinosaurs-megafauna', col: 2, row: 1, label: "Spinosaurus" },
  exp_deinonychus: { id: 'exp_deinonychus', sheetId: 'bestiary-exp-dinosaurs-megafauna', col: 3, row: 1, label: "Deinonychus" },
  exp_crocodile: { id: 'exp_crocodile', sheetId: 'bestiary-exp-wild-animals', col: 0, row: 0, label: "Crocodile" },
  exp_python: { id: 'exp_python', sheetId: 'bestiary-exp-wild-animals', col: 1, row: 0, label: "Python" },
  exp_giant_ant: { id: 'exp_giant_ant', sheetId: 'bestiary-exp-wild-animals', col: 2, row: 0, label: "Giant Ant" },
  exp_camel: { id: 'exp_camel', sheetId: 'bestiary-exp-wild-animals', col: 3, row: 0, label: "Camel" },
  exp_riding_horse: { id: 'exp_riding_horse', sheetId: 'bestiary-exp-wild-animals', col: 0, row: 1, label: "Riding Horse" },
  exp_lion: { id: 'exp_lion', sheetId: 'bestiary-exp-wild-animals', col: 1, row: 1, label: "Lion" },
  exp_elephant: { id: 'exp_elephant', sheetId: 'bestiary-exp-wild-animals', col: 2, row: 1, label: "Elephant" },
  exp_rhinoceros: { id: 'exp_rhinoceros', sheetId: 'bestiary-exp-wild-animals', col: 3, row: 1, label: "Rhinoceros" },
  exp_house_drake: { id: 'exp_house_drake', sheetId: 'bestiary-exp-drakes-remaster-dragons', col: 0, row: 0, label: "House Drake" },
  exp_tatzlwyrm: { id: 'exp_tatzlwyrm', sheetId: 'bestiary-exp-drakes-remaster-dragons', col: 1, row: 0, label: "Tatzlwyrm" },
  exp_flame_drake: { id: 'exp_flame_drake', sheetId: 'bestiary-exp-drakes-remaster-dragons', col: 2, row: 0, label: "Flame Drake" },
  exp_frost_drake: { id: 'exp_frost_drake', sheetId: 'bestiary-exp-drakes-remaster-dragons', col: 3, row: 0, label: "Frost Drake" },
  exp_jungle_drake: { id: 'exp_jungle_drake', sheetId: 'bestiary-exp-drakes-remaster-dragons', col: 0, row: 1, label: "Jungle Drake" },
  exp_desert_drake: { id: 'exp_desert_drake', sheetId: 'bestiary-exp-drakes-remaster-dragons', col: 1, row: 1, label: "Desert Drake" },
  exp_horned_dragon: { id: 'exp_horned_dragon', sheetId: 'bestiary-exp-drakes-remaster-dragons', col: 2, row: 1, label: "Horned Dragon (Young)" },
  exp_mirage_dragon: { id: 'exp_mirage_dragon', sheetId: 'bestiary-exp-drakes-remaster-dragons', col: 3, row: 1, label: "Mirage Dragon (Young)" },
  exp_soulbound_doll: { id: 'exp_soulbound_doll', sheetId: 'bestiary-exp-constructs-clockwork', col: 0, row: 0, label: "Soulbound Doll" },
  exp_animated_statue: { id: 'exp_animated_statue', sheetId: 'bestiary-exp-constructs-clockwork', col: 1, row: 0, label: "Animated Statue" },
  exp_scarecrow: { id: 'exp_scarecrow', sheetId: 'bestiary-exp-constructs-clockwork', col: 2, row: 0, label: "Scarecrow" },
  exp_terra_cotta_soldier: { id: 'exp_terra_cotta_soldier', sheetId: 'bestiary-exp-constructs-clockwork', col: 3, row: 0, label: "Terra-Cotta Soldier" },
  exp_clockwork_spy: { id: 'exp_clockwork_spy', sheetId: 'bestiary-exp-constructs-clockwork', col: 0, row: 1, label: "Clockwork Spy" },
  exp_animated_silverware_swarm: { id: 'exp_animated_silverware_swarm', sheetId: 'bestiary-exp-constructs-clockwork', col: 1, row: 1, label: "Animated Silverware Swarm" },
  exp_dig_widget: { id: 'exp_dig_widget', sheetId: 'bestiary-exp-constructs-clockwork', col: 2, row: 1, label: "Dig-Widget" },
  exp_living_sun_spire: { id: 'exp_living_sun_spire', sheetId: 'bestiary-exp-constructs-clockwork', col: 3, row: 1, label: "Living Sun-Spire" },
  exp_penanggalan: { id: 'exp_penanggalan', sheetId: 'bestiary-exp-aberrations-eldritch', col: 0, row: 0, label: "Penanggalan" },
  exp_dziriak: { id: 'exp_dziriak', sheetId: 'bestiary-exp-aberrations-eldritch', col: 1, row: 0, label: "D'ziriak" },
  exp_grothlut: { id: 'exp_grothlut', sheetId: 'bestiary-exp-aberrations-eldritch', col: 2, row: 0, label: "Grothlut" },
  exp_gug: { id: 'exp_gug', sheetId: 'bestiary-exp-aberrations-eldritch', col: 3, row: 0, label: "Gug" },
  exp_gogiteth: { id: 'exp_gogiteth', sheetId: 'bestiary-exp-aberrations-eldritch', col: 0, row: 1, label: "Gogiteth" },
  exp_irnakurse: { id: 'exp_irnakurse', sheetId: 'bestiary-exp-aberrations-eldritch', col: 1, row: 1, label: "Irnakurse" },
  exp_nilith: { id: 'exp_nilith', sheetId: 'bestiary-exp-aberrations-eldritch', col: 2, row: 1, label: "Nilith" },
  exp_ofalth: { id: 'exp_ofalth', sheetId: 'bestiary-exp-aberrations-eldritch', col: 3, row: 1, label: "Ofalth" },
  exp_silvanshee: { id: 'exp_silvanshee', sheetId: 'bestiary-exp-celestials-monitors', col: 0, row: 0, label: "Silvanshee" },
  exp_choral_angel: { id: 'exp_choral_angel', sheetId: 'bestiary-exp-celestials-monitors', col: 1, row: 0, label: "Choral Angel" },
  exp_vulpinal: { id: 'exp_vulpinal', sheetId: 'bestiary-exp-celestials-monitors', col: 2, row: 0, label: "Vulpinal" },
  exp_garuda: { id: 'exp_garuda', sheetId: 'bestiary-exp-celestials-monitors', col: 3, row: 0, label: "Garuda" },
  exp_valkyrie: { id: 'exp_valkyrie', sheetId: 'bestiary-exp-celestials-monitors', col: 0, row: 1, label: "Valkyrie" },
  exp_einherji: { id: 'exp_einherji', sheetId: 'bestiary-exp-celestials-monitors', col: 1, row: 1, label: "Einherji" },
  exp_vanth: { id: 'exp_vanth', sheetId: 'bestiary-exp-celestials-monitors', col: 2, row: 1, label: "Vanth Psychopomp" },
  exp_catrina: { id: 'exp_catrina', sheetId: 'bestiary-exp-celestials-monitors', col: 3, row: 1, label: "Catrina Psychopomp" },
  exp_ember_fox: { id: 'exp_ember_fox', sheetId: 'bestiary-exp-elementals-primordials', col: 0, row: 0, label: "Ember Fox" },
  exp_icicle_snake: { id: 'exp_icicle_snake', sheetId: 'bestiary-exp-elementals-primordials', col: 1, row: 0, label: "Icicle Snake" },
  exp_living_boulder: { id: 'exp_living_boulder', sheetId: 'bestiary-exp-elementals-primordials', col: 2, row: 0, label: "Living Boulder" },
  exp_spark_moth: { id: 'exp_spark_moth', sheetId: 'bestiary-exp-elementals-primordials', col: 3, row: 0, label: "Spark Moth" },
  exp_cinder_rat: { id: 'exp_cinder_rat', sheetId: 'bestiary-exp-elementals-primordials', col: 0, row: 1, label: "Cinder Rat" },
  exp_sod_hound: { id: 'exp_sod_hound', sheetId: 'bestiary-exp-elementals-primordials', col: 1, row: 1, label: "Sod Hound" },
  exp_zephyr_hawk: { id: 'exp_zephyr_hawk', sheetId: 'bestiary-exp-elementals-primordials', col: 2, row: 1, label: "Zephyr Hawk" },
  exp_living_wildfire: { id: 'exp_living_wildfire', sheetId: 'bestiary-exp-elementals-primordials', col: 3, row: 1, label: "Living Wildfire" },
  exp_ice_troll: { id: 'exp_ice_troll', sheetId: 'bestiary-exp-giants-oni-fiends', col: 0, row: 0, label: "Ice Troll" },
  exp_forest_troll: { id: 'exp_forest_troll', sheetId: 'bestiary-exp-giants-oni-fiends', col: 1, row: 0, label: "Forest Troll" },
  exp_marsh_giant: { id: 'exp_marsh_giant', sheetId: 'bestiary-exp-giants-oni-fiends', col: 2, row: 0, label: "Marsh Giant" },
  exp_mountain_oni: { id: 'exp_mountain_oni', sheetId: 'bestiary-exp-giants-oni-fiends', col: 3, row: 0, label: "Mountain Oni" },
  exp_snow_oni: { id: 'exp_snow_oni', sheetId: 'bestiary-exp-giants-oni-fiends', col: 0, row: 1, label: "Snow Oni" },
  exp_vermlek: { id: 'exp_vermlek', sheetId: 'bestiary-exp-giants-oni-fiends', col: 1, row: 1, label: "Vermlek" },
  exp_zebub: { id: 'exp_zebub', sheetId: 'bestiary-exp-giants-oni-fiends', col: 2, row: 1, label: "Zebub" },
  exp_vescavor_swarm: { id: 'exp_vescavor_swarm', sheetId: 'bestiary-exp-giants-oni-fiends', col: 3, row: 1, label: "Vescavor Swarm" },

  // Expansion Pack 2 (12 transparent 4×2 sheets, 96 creatures)
  exp2_leopard: { id: 'exp2_leopard', sheetId: 'bestiary-exp2-animals-predators', col: 0, row: 0, label: "Leopard" },
  exp2_tiger: { id: 'exp2_tiger', sheetId: 'bestiary-exp2-animals-predators', col: 1, row: 0, label: "Tiger" },
  exp2_smilodon: { id: 'exp2_smilodon', sheetId: 'bestiary-exp2-animals-predators', col: 2, row: 0, label: "Smilodon" },
  exp2_cave_bear: { id: 'exp2_cave_bear', sheetId: 'bestiary-exp2-animals-predators', col: 3, row: 0, label: "Cave Bear" },
  exp2_gorilla: { id: 'exp2_gorilla', sheetId: 'bestiary-exp2-animals-predators', col: 0, row: 1, label: "Gorilla" },
  exp2_hyaenodon: { id: 'exp2_hyaenodon', sheetId: 'bestiary-exp2-animals-predators', col: 1, row: 1, label: "Hyaenodon" },
  exp2_riding_dog: { id: 'exp2_riding_dog', sheetId: 'bestiary-exp2-animals-predators', col: 2, row: 1, label: "Riding Dog" },
  exp2_daeodon: { id: 'exp2_daeodon', sheetId: 'bestiary-exp2-animals-predators', col: 3, row: 1, label: "Daeodon" },
  exp2_moose: { id: 'exp2_moose', sheetId: 'bestiary-exp2-animals-megafauna', col: 0, row: 0, label: "Moose" },
  exp2_bison: { id: 'exp2_bison', sheetId: 'bestiary-exp2-animals-megafauna', col: 1, row: 0, label: "Bison" },
  exp2_hippopotamus: { id: 'exp2_hippopotamus', sheetId: 'bestiary-exp2-animals-megafauna', col: 2, row: 0, label: "Hippopotamus" },
  exp2_mammoth: { id: 'exp2_mammoth', sheetId: 'bestiary-exp2-animals-megafauna', col: 3, row: 0, label: "Mammoth" },
  exp2_woolly_rhinoceros: { id: 'exp2_woolly_rhinoceros', sheetId: 'bestiary-exp2-animals-megafauna', col: 0, row: 1, label: "Woolly Rhinoceros" },
  exp2_war_horse: { id: 'exp2_war_horse', sheetId: 'bestiary-exp2-animals-megafauna', col: 1, row: 1, label: "War Horse" },
  exp2_terror_bird: { id: 'exp2_terror_bird', sheetId: 'bestiary-exp2-animals-megafauna', col: 2, row: 1, label: "Terror Bird" },
  exp2_giant_opossum: { id: 'exp2_giant_opossum', sheetId: 'bestiary-exp2-animals-megafauna', col: 3, row: 1, label: "Giant Opossum" },
  exp2_giant_monitor_lizard: { id: 'exp2_giant_monitor_lizard', sheetId: 'bestiary-exp2-animals-reptiles-amphibians', col: 0, row: 0, label: "Giant Monitor Lizard" },
  exp2_giant_chameleon: { id: 'exp2_giant_chameleon', sheetId: 'bestiary-exp2-animals-reptiles-amphibians', col: 1, row: 0, label: "Giant Chameleon" },
  exp2_giant_frilled_lizard: { id: 'exp2_giant_frilled_lizard', sheetId: 'bestiary-exp2-animals-reptiles-amphibians', col: 2, row: 0, label: "Giant Frilled Lizard" },
  exp2_emperor_cobra: { id: 'exp2_emperor_cobra', sheetId: 'bestiary-exp2-animals-reptiles-amphibians', col: 3, row: 0, label: "Emperor Cobra" },
  exp2_giant_anaconda: { id: 'exp2_giant_anaconda', sheetId: 'bestiary-exp2-animals-reptiles-amphibians', col: 0, row: 1, label: "Giant Anaconda" },
  exp2_amphisbaena: { id: 'exp2_amphisbaena', sheetId: 'bestiary-exp2-animals-reptiles-amphibians', col: 1, row: 1, label: "Amphisbaena" },
  exp2_slurk: { id: 'exp2_slurk', sheetId: 'bestiary-exp2-animals-reptiles-amphibians', col: 2, row: 1, label: "Slurk" },
  exp2_megalania: { id: 'exp2_megalania', sheetId: 'bestiary-exp2-animals-reptiles-amphibians', col: 3, row: 1, label: "Megalania" },
  exp2_giant_mantis: { id: 'exp2_giant_mantis', sheetId: 'bestiary-exp2-animals-insects-arachnids', col: 0, row: 0, label: "Giant Mantis" },
  exp2_giant_stag_beetle: { id: 'exp2_giant_stag_beetle', sheetId: 'bestiary-exp2-animals-insects-arachnids', col: 1, row: 0, label: "Giant Stag Beetle" },
  exp2_giant_goliath_beetle: { id: 'exp2_giant_goliath_beetle', sheetId: 'bestiary-exp2-animals-insects-arachnids', col: 2, row: 0, label: "Giant Goliath Beetle" },
  exp2_giant_dragonfly: { id: 'exp2_giant_dragonfly', sheetId: 'bestiary-exp2-animals-insects-arachnids', col: 3, row: 0, label: "Giant Dragonfly" },
  exp2_giant_tarantula: { id: 'exp2_giant_tarantula', sheetId: 'bestiary-exp2-animals-insects-arachnids', col: 0, row: 1, label: "Giant Tarantula" },
  exp2_ogre_spider: { id: 'exp2_ogre_spider', sheetId: 'bestiary-exp2-animals-insects-arachnids', col: 1, row: 1, label: "Ogre Spider" },
  exp2_giant_mosquito: { id: 'exp2_giant_mosquito', sheetId: 'bestiary-exp2-animals-insects-arachnids', col: 2, row: 1, label: "Giant Mosquito" },
  exp2_giant_cockroach: { id: 'exp2_giant_cockroach', sheetId: 'bestiary-exp2-animals-insects-arachnids', col: 3, row: 1, label: "Giant Cockroach" },
  exp2_bottlenose_dolphin: { id: 'exp2_bottlenose_dolphin', sheetId: 'bestiary-exp2-animals-marine-prehistoric', col: 0, row: 0, label: "Bottlenose Dolphin" },
  exp2_orca: { id: 'exp2_orca', sheetId: 'bestiary-exp2-animals-marine-prehistoric', col: 1, row: 0, label: "Orca" },
  exp2_megalodon: { id: 'exp2_megalodon', sheetId: 'bestiary-exp2-animals-marine-prehistoric', col: 2, row: 0, label: "Megalodon" },
  exp2_elasmosaurus: { id: 'exp2_elasmosaurus', sheetId: 'bestiary-exp2-animals-marine-prehistoric', col: 3, row: 0, label: "Elasmosaurus" },
  exp2_tylosaurus: { id: 'exp2_tylosaurus', sheetId: 'bestiary-exp2-animals-marine-prehistoric', col: 0, row: 1, label: "Tylosaurus" },
  exp2_pteranodon: { id: 'exp2_pteranodon', sheetId: 'bestiary-exp2-animals-marine-prehistoric', col: 1, row: 1, label: "Pteranodon" },
  exp2_quetzalcoatlus: { id: 'exp2_quetzalcoatlus', sheetId: 'bestiary-exp2-animals-marine-prehistoric', col: 2, row: 1, label: "Quetzalcoatlus" },
  exp2_con_rit: { id: 'exp2_con_rit', sheetId: 'bestiary-exp2-animals-marine-prehistoric', col: 3, row: 1, label: "Con Rit" },
  exp2_trained_raven: { id: 'exp2_trained_raven', sheetId: 'bestiary-exp2-animals-swarms-pests', col: 0, row: 0, label: "Trained Raven" },
  exp2_raven_swarm: { id: 'exp2_raven_swarm', sheetId: 'bestiary-exp2-animals-swarms-pests', col: 1, row: 0, label: "Raven Swarm" },
  exp2_vampire_bat_swarm: { id: 'exp2_vampire_bat_swarm', sheetId: 'bestiary-exp2-animals-swarms-pests', col: 2, row: 0, label: "Vampire Bat Swarm" },
  exp2_wasp_swarm: { id: 'exp2_wasp_swarm', sheetId: 'bestiary-exp2-animals-swarms-pests', col: 3, row: 0, label: "Wasp Swarm" },
  exp2_centipede_swarm: { id: 'exp2_centipede_swarm', sheetId: 'bestiary-exp2-animals-swarms-pests', col: 0, row: 1, label: "Centipede Swarm" },
  exp2_scorpion_swarm: { id: 'exp2_scorpion_swarm', sheetId: 'bestiary-exp2-animals-swarms-pests', col: 1, row: 1, label: "Scorpion Swarm" },
  exp2_army_ant_swarm: { id: 'exp2_army_ant_swarm', sheetId: 'bestiary-exp2-animals-swarms-pests', col: 2, row: 1, label: "Army Ant Swarm" },
  exp2_giant_leech: { id: 'exp2_giant_leech', sheetId: 'bestiary-exp2-animals-swarms-pests', col: 3, row: 1, label: "Giant Leech" },
  exp2_omen_dragon: { id: 'exp2_omen_dragon', sheetId: 'bestiary-exp2-remaster-dragons', col: 0, row: 0, label: "Omen Dragon" },
  exp2_whisper_dragon: { id: 'exp2_whisper_dragon', sheetId: 'bestiary-exp2-remaster-dragons', col: 1, row: 0, label: "Whisper Dragon" },
  exp2_conspirator_dragon: { id: 'exp2_conspirator_dragon', sheetId: 'bestiary-exp2-remaster-dragons', col: 2, row: 0, label: "Conspirator Dragon" },
  exp2_adamantine_dragon: { id: 'exp2_adamantine_dragon', sheetId: 'bestiary-exp2-remaster-dragons', col: 3, row: 0, label: "Adamantine Dragon" },
  exp2_empyreal_dragon: { id: 'exp2_empyreal_dragon', sheetId: 'bestiary-exp2-remaster-dragons', col: 0, row: 1, label: "Empyreal Dragon" },
  exp2_fortune_dragon: { id: 'exp2_fortune_dragon', sheetId: 'bestiary-exp2-remaster-dragons', col: 1, row: 1, label: "Fortune Dragon" },
  exp2_diabolic_dragon: { id: 'exp2_diabolic_dragon', sheetId: 'bestiary-exp2-remaster-dragons', col: 2, row: 1, label: "Diabolic Dragon" },
  exp2_cinder_dragon: { id: 'exp2_cinder_dragon', sheetId: 'bestiary-exp2-remaster-dragons', col: 3, row: 1, label: "Cinder Dragon" },
  exp2_pegasus: { id: 'exp2_pegasus', sheetId: 'bestiary-exp2-mythic-beasts', col: 0, row: 0, label: "Pegasus" },
  exp2_centaur_herbalist: { id: 'exp2_centaur_herbalist', sheetId: 'bestiary-exp2-mythic-beasts', col: 1, row: 0, label: "Centaur Herbalist" },
  exp2_trollhound: { id: 'exp2_trollhound', sheetId: 'bestiary-exp2-mythic-beasts', col: 2, row: 0, label: "Trollhound" },
  exp2_weretiger: { id: 'exp2_weretiger', sheetId: 'bestiary-exp2-mythic-beasts', col: 3, row: 0, label: "Weretiger" },
  exp2_werebear: { id: 'exp2_werebear', sheetId: 'bestiary-exp2-mythic-beasts', col: 0, row: 1, label: "Werebear" },
  exp2_kappa: { id: 'exp2_kappa', sheetId: 'bestiary-exp2-mythic-beasts', col: 1, row: 1, label: "Kappa" },
  exp2_hodag: { id: 'exp2_hodag', sheetId: 'bestiary-exp2-mythic-beasts', col: 2, row: 1, label: "Hodag" },
  exp2_catoblepas: { id: 'exp2_catoblepas', sheetId: 'bestiary-exp2-mythic-beasts', col: 3, row: 1, label: "Catoblepas" },
  exp2_leprechaun: { id: 'exp2_leprechaun', sheetId: 'bestiary-exp2-fey-folklore', col: 0, row: 0, label: "Leprechaun" },
  exp2_jinkin: { id: 'exp2_jinkin', sheetId: 'bestiary-exp2-fey-folklore', col: 1, row: 0, label: "Jinkin" },
  exp2_vexgit: { id: 'exp2_vexgit', sheetId: 'bestiary-exp2-fey-folklore', col: 2, row: 0, label: "Vexgit" },
  exp2_domovoi: { id: 'exp2_domovoi', sheetId: 'bestiary-exp2-fey-folklore', col: 3, row: 0, label: "Domovoi" },
  exp2_nuckelavee: { id: 'exp2_nuckelavee', sheetId: 'bestiary-exp2-fey-folklore', col: 0, row: 1, label: "Nuckelavee" },
  exp2_biloko_reaver: { id: 'exp2_biloko_reaver', sheetId: 'bestiary-exp2-fey-folklore', col: 1, row: 1, label: "Biloko Reaver" },
  exp2_fuath: { id: 'exp2_fuath', sheetId: 'bestiary-exp2-fey-folklore', col: 2, row: 1, label: "Fuath" },
  exp2_fey_dragonet: { id: 'exp2_fey_dragonet', sheetId: 'bestiary-exp2-fey-folklore', col: 3, row: 1, label: "Fey Dragonet" },
  exp2_succubus: { id: 'exp2_succubus', sheetId: 'bestiary-exp2-fiends-demons-devils', col: 0, row: 0, label: "Succubus" },
  exp2_hellbound_attorney: { id: 'exp2_hellbound_attorney', sheetId: 'bestiary-exp2-fiends-demons-devils', col: 1, row: 0, label: "Hellbound Attorney" },
  exp2_evangelist: { id: 'exp2_evangelist', sheetId: 'bestiary-exp2-fiends-demons-devils', col: 2, row: 0, label: "Evangelist" },
  exp2_shemhazian: { id: 'exp2_shemhazian', sheetId: 'bestiary-exp2-fiends-demons-devils', col: 3, row: 0, label: "Shemhazian" },
  exp2_omox: { id: 'exp2_omox', sheetId: 'bestiary-exp2-fiends-demons-devils', col: 0, row: 1, label: "Omox" },
  exp2_gylou: { id: 'exp2_gylou', sheetId: 'bestiary-exp2-fiends-demons-devils', col: 1, row: 1, label: "Gylou" },
  exp2_cythnigot: { id: 'exp2_cythnigot', sheetId: 'bestiary-exp2-fiends-demons-devils', col: 2, row: 1, label: "Cythnigot" },
  exp2_treerazer: { id: 'exp2_treerazer', sheetId: 'bestiary-exp2-fiends-demons-devils', col: 3, row: 1, label: "Treerazer" },
  exp2_balisse: { id: 'exp2_balisse', sheetId: 'bestiary-exp2-celestials-agathions', col: 0, row: 0, label: "Balisse" },
  exp2_kuribu: { id: 'exp2_kuribu', sheetId: 'bestiary-exp2-celestials-agathions', col: 1, row: 0, label: "Kuribu" },
  exp2_gancanagh: { id: 'exp2_gancanagh', sheetId: 'bestiary-exp2-celestials-agathions', col: 2, row: 0, label: "Gancanagh" },
  exp2_procyal: { id: 'exp2_procyal', sheetId: 'bestiary-exp2-celestials-agathions', col: 3, row: 0, label: "Procyal" },
  exp2_tennin: { id: 'exp2_tennin', sheetId: 'bestiary-exp2-celestials-agathions', col: 0, row: 1, label: "Tennin" },
  exp2_stone_lion: { id: 'exp2_stone_lion', sheetId: 'bestiary-exp2-celestials-agathions', col: 1, row: 1, label: "Stone Lion" },
  exp2_draconal: { id: 'exp2_draconal', sheetId: 'bestiary-exp2-celestials-agathions', col: 2, row: 1, label: "Draconal" },
  exp2_veranallia: { id: 'exp2_veranallia', sheetId: 'bestiary-exp2-celestials-agathions', col: 3, row: 1, label: "Veranallia" },
  exp2_cave_giant: { id: 'exp2_cave_giant', sheetId: 'bestiary-exp2-giants-trolls-oni', col: 0, row: 0, label: "Cave Giant" },
  exp2_ash_giant: { id: 'exp2_ash_giant', sheetId: 'bestiary-exp2-giants-trolls-oni', col: 1, row: 0, label: "Ash Giant" },
  exp2_tomb_giant: { id: 'exp2_tomb_giant', sheetId: 'bestiary-exp2-giants-trolls-oni', col: 2, row: 0, label: "Tomb Giant" },
  exp2_rune_giant: { id: 'exp2_rune_giant', sheetId: 'bestiary-exp2-giants-trolls-oni', col: 3, row: 0, label: "Rune Giant" },
  exp2_cavern_troll: { id: 'exp2_cavern_troll', sheetId: 'bestiary-exp2-giants-trolls-oni', col: 0, row: 1, label: "Cavern Troll" },
  exp2_two_headed_troll: { id: 'exp2_two_headed_troll', sheetId: 'bestiary-exp2-giants-trolls-oni', col: 1, row: 1, label: "Two-Headed Troll" },
  exp2_caldera_oni: { id: 'exp2_caldera_oni', sheetId: 'bestiary-exp2-giants-trolls-oni', col: 2, row: 1, label: "Caldera Oni" },
  exp2_ogre_glutton: { id: 'exp2_ogre_glutton', sheetId: 'bestiary-exp2-giants-trolls-oni', col: 3, row: 1, label: "Ogre Glutton" },

  // Titans 2×2 Pack (8 transparent 2×2 sheets, 32 creatures)
  titan_megaprimatus: { id: 'titan_megaprimatus', sheetId: 'bestiary-titan-gargantuan-beasts', col: 0, row: 0, label: "Megaprimatus" },
  titan_tyrannosaurus_skeleton: { id: 'titan_tyrannosaurus_skeleton', sheetId: 'bestiary-titan-gargantuan-beasts', col: 1, row: 0, label: "Tyrannosaurus Skeleton" },
  titan_grootslang: { id: 'titan_grootslang', sheetId: 'bestiary-titan-gargantuan-beasts', col: 0, row: 1, label: "Grootslang" },
  titan_bandersnatch: { id: 'titan_bandersnatch', sheetId: 'bestiary-titan-gargantuan-beasts', col: 1, row: 1, label: "Bandersnatch" },
  titan_cave_worm: { id: 'titan_cave_worm', sheetId: 'bestiary-titan-gargantuan-horrors', col: 0, row: 0, label: "Cave Worm" },
  titan_magma_worm: { id: 'titan_magma_worm', sheetId: 'bestiary-titan-gargantuan-horrors', col: 1, row: 0, label: "Magma Worm" },
  titan_mukradi: { id: 'titan_mukradi', sheetId: 'bestiary-titan-gargantuan-horrors', col: 0, row: 1, label: "Mukradi" },
  titan_baomal: { id: 'titan_baomal', sheetId: 'bestiary-titan-gargantuan-horrors', col: 1, row: 1, label: "Baomal" },
  titan_crag_linnorm: { id: 'titan_crag_linnorm', sheetId: 'bestiary-titan-linnorms-dragons', col: 0, row: 0, label: "Crag Linnorm" },
  titan_ice_linnorm: { id: 'titan_ice_linnorm', sheetId: 'bestiary-titan-linnorms-dragons', col: 1, row: 0, label: "Ice Linnorm" },
  titan_coral_dragon: { id: 'titan_coral_dragon', sheetId: 'bestiary-titan-linnorms-dragons', col: 0, row: 1, label: "Coral Dragon (Ancient)" },
  titan_phase_dragon: { id: 'titan_phase_dragon', sheetId: 'bestiary-titan-linnorms-dragons', col: 1, row: 1, label: "Phase Dragon (Ancient)" },
  titan_deadly_mantis: { id: 'titan_deadly_mantis', sheetId: 'bestiary-titan-gargantuan-arthropods-constructs', col: 0, row: 0, label: "Deadly Mantis" },
  titan_goliath_spider: { id: 'titan_goliath_spider', sheetId: 'bestiary-titan-gargantuan-arthropods-constructs', col: 1, row: 0, label: "Goliath Spider" },
  titan_duneshaker_solifugid: { id: 'titan_duneshaker_solifugid', sheetId: 'bestiary-titan-gargantuan-arthropods-constructs', col: 0, row: 1, label: "Duneshaker Solifugid" },
  titan_animated_trebuchet: { id: 'titan_animated_trebuchet', sheetId: 'bestiary-titan-gargantuan-arthropods-constructs', col: 1, row: 1, label: "Animated Trebuchet" },
  titan_elemental_avalanche: { id: 'titan_elemental_avalanche', sheetId: 'bestiary-titan-huge-elementals', col: 0, row: 0, label: "Elemental Avalanche" },
  titan_elemental_hurricane: { id: 'titan_elemental_hurricane', sheetId: 'bestiary-titan-huge-elementals', col: 1, row: 0, label: "Elemental Hurricane" },
  titan_elemental_inferno: { id: 'titan_elemental_inferno', sheetId: 'bestiary-titan-huge-elementals', col: 0, row: 1, label: "Elemental Inferno" },
  titan_icewyrm: { id: 'titan_icewyrm', sheetId: 'bestiary-titan-huge-elementals', col: 1, row: 1, label: "Icewyrm" },
  titan_great_cyclops: { id: 'titan_great_cyclops', sheetId: 'bestiary-titan-huge-giants-oni', col: 0, row: 0, label: "Great Cyclops" },
  titan_jotund_troll: { id: 'titan_jotund_troll', sheetId: 'bestiary-titan-huge-giants-oni', col: 1, row: 0, label: "Jotund Troll" },
  titan_island_oni: { id: 'titan_island_oni', sheetId: 'bestiary-titan-huge-giants-oni', col: 0, row: 1, label: "Island Oni" },
  titan_berberoka: { id: 'titan_berberoka', sheetId: 'bestiary-titan-huge-giants-oni', col: 1, row: 1, label: "Berberoka" },
  titan_sovereign_dragon: { id: 'titan_sovereign_dragon', sheetId: 'bestiary-titan-huge-dragons-beasts', col: 0, row: 0, label: "Sovereign Dragon (Adult)" },
  titan_requiem_dragon: { id: 'titan_requiem_dragon', sheetId: 'bestiary-titan-huge-dragons-beasts', col: 1, row: 0, label: "Requiem Dragon (Adult)" },
  titan_cataclysm_beetle: { id: 'titan_cataclysm_beetle', sheetId: 'bestiary-titan-huge-dragons-beasts', col: 0, row: 1, label: "Cataclysm Beetle" },
  titan_grisantian_lion: { id: 'titan_grisantian_lion', sheetId: 'bestiary-titan-huge-dragons-beasts', col: 1, row: 1, label: "Grisantian Lion" },
  titan_giant_animated_statue: { id: 'titan_giant_animated_statue', sheetId: 'bestiary-titan-huge-constructs-plants', col: 0, row: 0, label: "Giant Animated Statue" },
  titan_paleohemoth: { id: 'titan_paleohemoth', sheetId: 'bestiary-titan-huge-constructs-plants', col: 1, row: 0, label: "Paleohemoth" },
  titan_gold_defender: { id: 'titan_gold_defender', sheetId: 'bestiary-titan-huge-constructs-plants', col: 0, row: 1, label: "Gold Defender" },
  titan_arboreal_archive: { id: 'titan_arboreal_archive', sheetId: 'bestiary-titan-huge-constructs-plants', col: 1, row: 1, label: "Arboreal Archive" },

  // Expansion Pack 3 (12 transparent 4×2 sheets, 96 creatures)
  exp3_innkeeper: { id: 'exp3_innkeeper', sheetId: 'bestiary-exp3-humanoids-townsfolk', col: 0, row: 0, label: "Innkeeper" },
  exp3_apothecary: { id: 'exp3_apothecary', sheetId: 'bestiary-exp3-humanoids-townsfolk', col: 1, row: 0, label: "Apothecary" },
  exp3_physician: { id: 'exp3_physician', sheetId: 'bestiary-exp3-humanoids-townsfolk', col: 2, row: 0, label: "Physician" },
  exp3_merchant: { id: 'exp3_merchant', sheetId: 'bestiary-exp3-humanoids-townsfolk', col: 3, row: 0, label: "Merchant" },
  exp3_mayor: { id: 'exp3_mayor', sheetId: 'bestiary-exp3-humanoids-townsfolk', col: 0, row: 1, label: "Mayor" },
  exp3_judge: { id: 'exp3_judge', sheetId: 'bestiary-exp3-humanoids-townsfolk', col: 1, row: 1, label: "Judge" },
  exp3_gravedigger: { id: 'exp3_gravedigger', sheetId: 'bestiary-exp3-humanoids-townsfolk', col: 2, row: 1, label: "Gravedigger" },
  exp3_urchin: { id: 'exp3_urchin', sheetId: 'bestiary-exp3-humanoids-townsfolk', col: 3, row: 1, label: "Urchin" },
  exp3_harrow_reader: { id: 'exp3_harrow_reader', sheetId: 'bestiary-exp3-humanoids-scholars-mystics', col: 0, row: 0, label: "Harrow Reader" },
  exp3_librarian: { id: 'exp3_librarian', sheetId: 'bestiary-exp3-humanoids-scholars-mystics', col: 1, row: 0, label: "Librarian" },
  exp3_court_historian: { id: 'exp3_court_historian', sheetId: 'bestiary-exp3-humanoids-scholars-mystics', col: 2, row: 0, label: "Court Historian" },
  exp3_pilgrim_of_irori: { id: 'exp3_pilgrim_of_irori', sheetId: 'bestiary-exp3-humanoids-scholars-mystics', col: 3, row: 0, label: "Pilgrim of Irori" },
  exp3_abbot_of_abadar: { id: 'exp3_abbot_of_abadar', sheetId: 'bestiary-exp3-humanoids-scholars-mystics', col: 0, row: 1, label: "Abbot of Abadar" },
  exp3_acolyte_of_iomedae: { id: 'exp3_acolyte_of_iomedae', sheetId: 'bestiary-exp3-humanoids-scholars-mystics', col: 1, row: 1, label: "Acolyte of Iomedae" },
  exp3_druid_initiate: { id: 'exp3_druid_initiate', sheetId: 'bestiary-exp3-humanoids-scholars-mystics', col: 2, row: 1, label: "Druid Initiate" },
  exp3_penitent_of_calistria: { id: 'exp3_penitent_of_calistria', sheetId: 'bestiary-exp3-humanoids-scholars-mystics', col: 3, row: 1, label: "Penitent of Calistria" },
  exp3_kobold_warrior: { id: 'exp3_kobold_warrior', sheetId: 'bestiary-exp3-humanoids-ancestry-warriors', col: 0, row: 0, label: "Kobold Warrior" },
  exp3_dwarf_warrior: { id: 'exp3_dwarf_warrior', sheetId: 'bestiary-exp3-humanoids-ancestry-warriors', col: 1, row: 0, label: "Dwarf Warrior" },
  exp3_elf_ranger: { id: 'exp3_elf_ranger', sheetId: 'bestiary-exp3-humanoids-ancestry-warriors', col: 2, row: 0, label: "Elf Ranger" },
  exp3_orc_veteran: { id: 'exp3_orc_veteran', sheetId: 'bestiary-exp3-humanoids-ancestry-warriors', col: 3, row: 0, label: "Orc Veteran" },
  exp3_lizardfolk_defender: { id: 'exp3_lizardfolk_defender', sheetId: 'bestiary-exp3-humanoids-ancestry-warriors', col: 0, row: 1, label: "Lizardfolk Defender" },
  exp3_boggard_scout: { id: 'exp3_boggard_scout', sheetId: 'bestiary-exp3-humanoids-ancestry-warriors', col: 1, row: 1, label: "Boggard Scout" },
  exp3_kholo_pragmatist: { id: 'exp3_kholo_pragmatist', sheetId: 'bestiary-exp3-humanoids-ancestry-warriors', col: 2, row: 1, label: "Kholo Pragmatist" },
  exp3_tripkee_scout: { id: 'exp3_tripkee_scout', sheetId: 'bestiary-exp3-humanoids-ancestry-warriors', col: 3, row: 1, label: "Tripkee Scout" },
  exp3_fetchling_scout: { id: 'exp3_fetchling_scout', sheetId: 'bestiary-exp3-humanoids-planar-folk', col: 0, row: 0, label: "Fetchling Scout" },
  exp3_oread_guard: { id: 'exp3_oread_guard', sheetId: 'bestiary-exp3-humanoids-planar-folk', col: 1, row: 0, label: "Oread Guard" },
  exp3_undine_hydromancer: { id: 'exp3_undine_hydromancer', sheetId: 'bestiary-exp3-humanoids-planar-folk', col: 2, row: 0, label: "Undine Hydromancer" },
  exp3_sylph_sneak: { id: 'exp3_sylph_sneak', sheetId: 'bestiary-exp3-humanoids-planar-folk', col: 3, row: 0, label: "Sylph Sneak" },
  exp3_suli_dune_dancer: { id: 'exp3_suli_dune_dancer', sheetId: 'bestiary-exp3-humanoids-planar-folk', col: 0, row: 1, label: "Suli Dune Dancer" },
  exp3_naari_pyrochemist: { id: 'exp3_naari_pyrochemist', sheetId: 'bestiary-exp3-humanoids-planar-folk', col: 1, row: 1, label: "Naari Pyrochemist" },
  exp3_azarketi_crab_catcher: { id: 'exp3_azarketi_crab_catcher', sheetId: 'bestiary-exp3-humanoids-planar-folk', col: 2, row: 1, label: "Azarketi Crab Catcher" },
  exp3_deep_one_hybrid: { id: 'exp3_deep_one_hybrid', sheetId: 'bestiary-exp3-humanoids-planar-folk', col: 3, row: 1, label: "Deep One Hybrid" },
  exp3_gunsmith: { id: 'exp3_gunsmith', sheetId: 'bestiary-exp3-humanoids-specialists', col: 0, row: 0, label: "Gunsmith" },
  exp3_combat_engineer: { id: 'exp3_combat_engineer', sheetId: 'bestiary-exp3-humanoids-specialists', col: 1, row: 0, label: "Combat Engineer" },
  exp3_grave_robber: { id: 'exp3_grave_robber', sheetId: 'bestiary-exp3-humanoids-specialists', col: 2, row: 0, label: "Grave Robber" },
  exp3_acrobat: { id: 'exp3_acrobat', sheetId: 'bestiary-exp3-humanoids-specialists', col: 3, row: 0, label: "Acrobat" },
  exp3_dancer: { id: 'exp3_dancer', sheetId: 'bestiary-exp3-humanoids-specialists', col: 0, row: 1, label: "Dancer" },
  exp3_bodyguard: { id: 'exp3_bodyguard', sheetId: 'bestiary-exp3-humanoids-specialists', col: 1, row: 1, label: "Bodyguard" },
  exp3_goblin_chef: { id: 'exp3_goblin_chef', sheetId: 'bestiary-exp3-humanoids-specialists', col: 2, row: 1, label: "Goblin Chef" },
  exp3_halfling_troublemaker: { id: 'exp3_halfling_troublemaker', sheetId: 'bestiary-exp3-humanoids-specialists', col: 3, row: 1, label: "Halfling Troublemaker" },
  exp3_shikigami: { id: 'exp3_shikigami', sheetId: 'bestiary-exp3-spirits-kami-asuras', col: 0, row: 0, label: "Shikigami" },
  exp3_kodama: { id: 'exp3_kodama', sheetId: 'bestiary-exp3-spirits-kami-asuras', col: 1, row: 0, label: "Kodama" },
  exp3_zuishin: { id: 'exp3_zuishin', sheetId: 'bestiary-exp3-spirits-kami-asuras', col: 2, row: 0, label: "Zuishin" },
  exp3_betobeto_san: { id: 'exp3_betobeto_san', sheetId: 'bestiary-exp3-spirits-kami-asuras', col: 3, row: 0, label: "Betobeto-San" },
  exp3_raktavarna: { id: 'exp3_raktavarna', sheetId: 'bestiary-exp3-spirits-kami-asuras', col: 0, row: 1, label: "Raktavarna" },
  exp3_shokasura: { id: 'exp3_shokasura', sheetId: 'bestiary-exp3-spirits-kami-asuras', col: 1, row: 1, label: "Shokasura" },
  exp3_harakasura: { id: 'exp3_harakasura', sheetId: 'bestiary-exp3-spirits-kami-asuras', col: 2, row: 1, label: "Hārakasura" },
  exp3_raja_krodha: { id: 'exp3_raja_krodha', sheetId: 'bestiary-exp3-spirits-kami-asuras', col: 3, row: 1, label: "Raja-Krodha" },
  exp3_ghost_commoner: { id: 'exp3_ghost_commoner', sheetId: 'bestiary-exp3-undead-horrors', col: 0, row: 0, label: "Ghost Commoner" },
  exp3_bog_mummy: { id: 'exp3_bog_mummy', sheetId: 'bestiary-exp3-undead-horrors', col: 1, row: 0, label: "Bog Mummy" },
  exp3_lovelorn: { id: 'exp3_lovelorn', sheetId: 'bestiary-exp3-undead-horrors', col: 2, row: 0, label: "Lovelorn" },
  exp3_drenchdead: { id: 'exp3_drenchdead', sheetId: 'bestiary-exp3-undead-horrors', col: 3, row: 0, label: "Drenchdead" },
  exp3_vrykolakas_ancient: { id: 'exp3_vrykolakas_ancient', sheetId: 'bestiary-exp3-undead-horrors', col: 0, row: 1, label: "Vrykolakas Ancient" },
  exp3_sparkeater: { id: 'exp3_sparkeater', sheetId: 'bestiary-exp3-undead-horrors', col: 1, row: 1, label: "Sparkeater" },
  exp3_sunburst_corpse: { id: 'exp3_sunburst_corpse', sheetId: 'bestiary-exp3-undead-horrors', col: 2, row: 1, label: "Sunburst Corpse" },
  exp3_reborn_sun_warrior: { id: 'exp3_reborn_sun_warrior', sheetId: 'bestiary-exp3-undead-horrors', col: 3, row: 1, label: "Reborn Sun Warrior" },
  exp3_wyrwood_sneak: { id: 'exp3_wyrwood_sneak', sheetId: 'bestiary-exp3-constructs-golems', col: 0, row: 0, label: "Wyrwood Sneak" },
  exp3_poppet_mage: { id: 'exp3_poppet_mage', sheetId: 'bestiary-exp3-constructs-golems', col: 1, row: 0, label: "Poppet Mage" },
  exp3_shieldbearer_construct: { id: 'exp3_shieldbearer_construct', sheetId: 'bestiary-exp3-constructs-golems', col: 2, row: 0, label: "Shieldbearer Construct" },
  exp3_bramble_champion_construct: { id: 'exp3_bramble_champion_construct', sheetId: 'bestiary-exp3-constructs-golems', col: 3, row: 0, label: "Bramble Champion Construct" },
  exp3_wood_golem: { id: 'exp3_wood_golem', sheetId: 'bestiary-exp3-constructs-golems', col: 0, row: 1, label: "Wood Golem" },
  exp3_divine_warden_of_pharasma: { id: 'exp3_divine_warden_of_pharasma', sheetId: 'bestiary-exp3-constructs-golems', col: 1, row: 1, label: "Divine Warden of Pharasma" },
  exp3_swordkeeper: { id: 'exp3_swordkeeper', sheetId: 'bestiary-exp3-constructs-golems', col: 2, row: 1, label: "Swordkeeper" },
  exp3_charnel_creation: { id: 'exp3_charnel_creation', sheetId: 'bestiary-exp3-constructs-golems', col: 3, row: 1, label: "Charnel Creation" },
  exp3_contemplative: { id: 'exp3_contemplative', sheetId: 'bestiary-exp3-aberrations-weird', col: 0, row: 0, label: "Contemplative" },
  exp3_spirit_naga: { id: 'exp3_spirit_naga', sheetId: 'bestiary-exp3-aberrations-weird', col: 1, row: 0, label: "Spirit Naga" },
  exp3_blood_painter: { id: 'exp3_blood_painter', sheetId: 'bestiary-exp3-aberrations-weird', col: 2, row: 0, label: "Blood Painter" },
  exp3_narrik: { id: 'exp3_narrik', sheetId: 'bestiary-exp3-aberrations-weird', col: 3, row: 0, label: "Narrik" },
  exp3_sceaduinar: { id: 'exp3_sceaduinar', sheetId: 'bestiary-exp3-aberrations-weird', col: 0, row: 1, label: "Sceaduinar" },
  exp3_rhu_chalik: { id: 'exp3_rhu_chalik', sheetId: 'bestiary-exp3-aberrations-weird', col: 1, row: 1, label: "Rhu-Chalik" },
  exp3_incutilis: { id: 'exp3_incutilis', sheetId: 'bestiary-exp3-aberrations-weird', col: 2, row: 1, label: "Incutilis" },
  exp3_worm_prophet: { id: 'exp3_worm_prophet', sheetId: 'bestiary-exp3-aberrations-weird', col: 3, row: 1, label: "Worm Prophet" },
  exp3_voidworm: { id: 'exp3_voidworm', sheetId: 'bestiary-exp3-monitors-proteans', col: 0, row: 0, label: "Voidworm" },
  exp3_akizendri: { id: 'exp3_akizendri', sheetId: 'bestiary-exp3-monitors-proteans', col: 1, row: 0, label: "Akizendri" },
  exp3_esobok: { id: 'exp3_esobok', sheetId: 'bestiary-exp3-monitors-proteans', col: 2, row: 0, label: "Esobok" },
  exp3_azuretzi: { id: 'exp3_azuretzi', sheetId: 'bestiary-exp3-monitors-proteans', col: 3, row: 0, label: "Azuretzi" },
  exp3_naunet: { id: 'exp3_naunet', sheetId: 'bestiary-exp3-monitors-proteans', col: 0, row: 1, label: "Naunet" },
  exp3_shoki: { id: 'exp3_shoki', sheetId: 'bestiary-exp3-monitors-proteans', col: 1, row: 1, label: "Shoki" },
  exp3_jann: { id: 'exp3_jann', sheetId: 'bestiary-exp3-monitors-proteans', col: 2, row: 1, label: "Jann" },
  exp3_quatoid: { id: 'exp3_quatoid', sheetId: 'bestiary-exp3-monitors-proteans', col: 3, row: 1, label: "Quatoid" },
  exp3_air_scamp: { id: 'exp3_air_scamp', sheetId: 'bestiary-exp3-elementals-wild', col: 0, row: 0, label: "Air Scamp" },
  exp3_water_scamp: { id: 'exp3_water_scamp', sheetId: 'bestiary-exp3-elementals-wild', col: 1, row: 0, label: "Water Scamp" },
  exp3_earthen_destrier: { id: 'exp3_earthen_destrier', sheetId: 'bestiary-exp3-elementals-wild', col: 2, row: 0, label: "Earthen Destrier" },
  exp3_living_thunderclap: { id: 'exp3_living_thunderclap', sheetId: 'bestiary-exp3-elementals-wild', col: 3, row: 0, label: "Living Thunderclap" },
  exp3_living_landslide: { id: 'exp3_living_landslide', sheetId: 'bestiary-exp3-elementals-wild', col: 0, row: 1, label: "Living Landslide" },
  exp3_living_whirlwind: { id: 'exp3_living_whirlwind', sheetId: 'bestiary-exp3-elementals-wild', col: 1, row: 1, label: "Living Whirlwind" },
  exp3_blizzardborn: { id: 'exp3_blizzardborn', sheetId: 'bestiary-exp3-elementals-wild', col: 2, row: 1, label: "Blizzardborn" },
  exp3_granite_glyptodont: { id: 'exp3_granite_glyptodont', sheetId: 'bestiary-exp3-elementals-wild', col: 3, row: 1, label: "Granite Glyptodont" },
  exp3_lacridaemon: { id: 'exp3_lacridaemon', sheetId: 'bestiary-exp3-fiends-beasts-exotic', col: 0, row: 0, label: "Lacridaemon" },
  exp3_doru: { id: 'exp3_doru', sheetId: 'bestiary-exp3-fiends-beasts-exotic', col: 1, row: 0, label: "Doru" },
  exp3_aghash: { id: 'exp3_aghash', sheetId: 'bestiary-exp3-fiends-beasts-exotic', col: 2, row: 0, label: "Aghash" },
  exp3_vescavor_queen: { id: 'exp3_vescavor_queen', sheetId: 'bestiary-exp3-fiends-beasts-exotic', col: 3, row: 0, label: "Vescavor Queen" },
  exp3_ahuizotl: { id: 'exp3_ahuizotl', sheetId: 'bestiary-exp3-fiends-beasts-exotic', col: 0, row: 1, label: "Ahuizotl" },
  exp3_tikbalang: { id: 'exp3_tikbalang', sheetId: 'bestiary-exp3-fiends-beasts-exotic', col: 1, row: 1, label: "Tikbalang" },
  exp3_mix_coatl: { id: 'exp3_mix_coatl', sheetId: 'bestiary-exp3-fiends-beasts-exotic', col: 2, row: 1, label: "Mix Coatl" },
  exp3_cunning_fox: { id: 'exp3_cunning_fox', sheetId: 'bestiary-exp3-fiends-beasts-exotic', col: 3, row: 1, label: "Cunning Fox" },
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
