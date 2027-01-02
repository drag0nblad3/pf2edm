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
  | 'bestiary-exp3-fiends-beasts-exotic'
  | 'bestiary-exp4-swarms-pests'
  | 'bestiary-exp4-wild-critters'
  | 'bestiary-exp4-prehistoric-mounts'
  | 'bestiary-exp4-fey-courts'
  | 'bestiary-exp4-fey-folklore'
  | 'bestiary-exp4-elementals-spirits'
  | 'bestiary-exp4-primordials-genies'
  | 'bestiary-exp4-plants-oozes'
  | 'bestiary-exp4-fiends-lower'
  | 'bestiary-exp4-celestials-monitors'
  | 'bestiary-exp4-aberrations-beasts'
  | 'bestiary-exp4-mythic-monsters'
  | 'bestiary-exp5-goblinoids-raiders'
  | 'bestiary-exp5-aquatic-swamp-folk'
  | 'bestiary-exp5-ancestry-champions'
  | 'bestiary-exp5-planar-underdark-folk'
  | 'bestiary-exp5-npc-townsfolk'
  | 'bestiary-exp5-npc-scholars-sages'
  | 'bestiary-exp5-npc-nobles-officials'
  | 'bestiary-exp5-npc-soldiers-knights'
  | 'bestiary-exp5-npc-wilderness-mariners'
  | 'bestiary-exp5-npc-entertainers-crafts'
  | 'bestiary-exp5-npc-clergy-healers'
  | 'bestiary-exp5-npc-adventurers-rogues'
  | 'bestiary-exp6-hags-covens'
  | 'bestiary-exp6-underdark-folk'
  | 'bestiary-exp6-serpents-raiders'
  | 'bestiary-exp6-exotic-kin'
  | 'bestiary-exp6-planar-kin'
  | 'bestiary-exp6-mythic-folk'
  | 'bestiary-exp6-critters-swarms'
  | 'bestiary-exp6-swarms-beasts'
  | 'bestiary-exp6-fiends-higher'
  | 'bestiary-exp6-celestials-shadow'
  | 'bestiary-exp6-aberrations-weird'
  | 'bestiary-exp6-young-dragons'
  | 'bestiary-exp8-classic-critters'
  | 'bestiary-exp8-classic-underdark'
  | 'bestiary-exp8-classic-giants'
  | 'bestiary-exp8-classic-monsters'
  | 'bestiary-exp8-soulriders-spawns'
  | 'bestiary-exp8-soulbound-dolls'
  | 'bestiary-exp8-shades-elemental'
  | 'bestiary-exp8-shades-outer'
  | 'bestiary-exp8-npc-streets'
  | 'bestiary-exp8-npc-intrigue'
  | 'bestiary-exp8-npc-rogues'
  | 'bestiary-exp8-npc-champions'
  | 'bestiary-exp9-sot-kindled1'
  | 'bestiary-exp9-sot-kindled2'
  | 'bestiary-exp9-sot-songwind1'
  | 'bestiary-exp9-sot-songwind2'
  | 'bestiary-exp9-sot-hurricane1'
  | 'bestiary-exp9-sot-hurricane2'
  | 'bestiary-exp9-sot-templecity'
  | 'bestiary-exp9-sot-redstar1'
  | 'bestiary-exp9-sot-redstar2'
  | 'bestiary-exp9-sot-shadows1'
  | 'bestiary-exp9-sot-shadows2'
  | 'bestiary-exp9-sot-and-npcs'
  | 'bestiary-final-shades-dolls'
  | 'bestiary-final-npc-underworld'
  | 'bestiary-final-npc-mystics'
  | 'bestiary-final-young-spellcasters1'
  | 'bestiary-final-young-adult-spellcasters'
  | 'bestiary-final-adult-spellcasters1'
  | 'bestiary-final-adult-spellcasters2'
  | 'bestiary-final-adult-spellcasters3'
  | 'bestiary-final-ancient-spellcasters1'
  | 'bestiary-final-ancient-bikkhasura'
  | 'bestiary-titan4-epic-beasts'
  | 'bestiary-titan4-sot-colossi1'
  | 'bestiary-titan4-sot-colossi2'
  | 'bestiary-titan4-sot-apocalypse'
  | 'bestiary-titan4-sot-finale'
  | 'bestiary-titan4-dragons-sovereign'
  | 'bestiary-titan4-ancient-spellcasters1'
  | 'bestiary-titan4-ancient-spellcasters2'
  | 'bestiary-exp7-npc-civic'
  | 'bestiary-exp7-npc-trades'
  | 'bestiary-exp7-npc-watch'
  | 'bestiary-exp7-npc-wilds'
  | 'bestiary-exp7-npc-specialists'
  | 'bestiary-exp7-npc-adventurers'
  | 'bestiary-exp7-npc-high-tier'
  | 'bestiary-exp7-npc-mystics-champions'
  | 'bestiary-exp7-sot-early'
  | 'bestiary-exp7-sot-mwangi'
  | 'bestiary-exp7-sot-temple'
  | 'bestiary-exp7-sot-high'
  | 'bestiary-titan2-troops-civic'
  | 'bestiary-titan2-troops-warband'
  | 'bestiary-titan2-troops-cavalry-rogues'
  | 'bestiary-titan2-troops-mystic-undead'
  | 'bestiary-titan2-ancient-dragons'
  | 'bestiary-titan2-dark-dragons'
  | 'bestiary-titan2-mythic-titans'
  | 'bestiary-titan2-colossi-behemoths'
  | 'bestiary-titan3-troops-final'
  | 'bestiary-titan3-troops-sot'
  | 'bestiary-titan3-huge-dinosaurs-beasts'
  | 'bestiary-titan3-huge-monsters'
  | 'bestiary-titan3-huge-giants-topiary'
  | 'bestiary-titan3-adult-dragons'
  | 'bestiary-titan3-adult-dragons2'
  | 'bestiary-titan3-epic-colossi';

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
  | 'exp3_cunning_fox'
  | 'exp4_silverfish_swarm'
  | 'exp4_amoeba_swarm'
  | 'exp4_cockroach_swarm'
  | 'exp4_rat_snake_swarm'
  | 'exp4_compsognathus_swarm'
  | 'exp4_fen_mosquito_swarm'
  | 'exp4_tooth_fairy_swarm'
  | 'exp4_viper_swarm'
  | 'exp4_compsognathus'
  | 'exp4_giant_centipede'
  | 'exp4_giant_badger'
  | 'exp4_giant_viper'
  | 'exp4_giant_wasp'
  | 'exp4_ankhrav'
  | 'exp4_pachycephalosaurus'
  | 'exp4_gigantopithecus'
  | 'exp4_riding_pony'
  | 'exp4_war_pony'
  | 'exp4_veteran_war_horse'
  | 'exp4_riding_frog'
  | 'exp4_platecarpus'
  | 'exp4_alce'
  | 'exp4_terror_shrike'
  | 'exp4_giant_eagle'
  | 'exp4_sprite'
  | 'exp4_sprigjack'
  | 'exp4_grimple'
  | 'exp4_dryad'
  | 'exp4_redcap'
  | 'exp4_lampad'
  | 'exp4_naiad_queen'
  | 'exp4_dryad_queen'
  | 'exp4_dvorovoi'
  | 'exp4_ovinnik'
  | 'exp4_haniver'
  | 'exp4_hesperid'
  | 'exp4_larabay'
  | 'exp4_gimmerling'
  | 'exp4_millindemalion'
  | 'exp4_marrmora'
  | 'exp4_fire_wisp'
  | 'exp4_water_wisp'
  | 'exp4_munsahir'
  | 'exp4_filth_fire'
  | 'exp4_mist_stalker'
  | 'exp4_jaathoom'
  | 'exp4_sand_sentry'
  | 'exp4_smoke_creeper'
  | 'exp4_jabali'
  | 'exp4_phade'
  | 'exp4_faydhaan'
  | 'exp4_stone_mauler'
  | 'exp4_anguished_flame'
  | 'exp4_firewyrm'
  | 'exp4_ambush_copse'
  | 'exp4_terra_carver'
  | 'exp4_root_leshy_groundskeeper'
  | 'exp4_tumbleweed_leshy_courier'
  | 'exp4_gourd_leshy_witch'
  | 'exp4_tiger_topiary'
  | 'exp4_drainberry_bush'
  | 'exp4_tomb_jelly'
  | 'exp4_slithering_pit'
  | 'exp4_green_man'
  | 'exp4_ort'
  | 'exp4_augur'
  | 'exp4_ostovite'
  | 'exp4_pusk'
  | 'exp4_ostiarius'
  | 'exp4_vloriak'
  | 'exp4_wihsaak'
  | 'exp4_levaloch'
  | 'exp4_zoaem'
  | 'exp4_stone_lion_cub'
  | 'exp4_qarna'
  | 'exp4_gnokesh'
  | 'exp4_yamah'
  | 'exp4_aesra'
  | 'exp4_kanya'
  | 'exp4_rekhep'
  | 'exp4_carbuncle'
  | 'exp4_pipefox'
  | 'exp4_winged_chupacabra'
  | 'exp4_poracha'
  | 'exp4_ether_spider'
  | 'exp4_grodair'
  | 'exp4_divoynik'
  | 'exp4_larval_ofalth'
  | 'exp4_quetz_coatl'
  | 'exp4_xiuh_coatl'
  | 'exp4_feathered_bear'
  | 'exp4_cauthooj'
  | 'exp4_hadrinnex'
  | 'exp4_jah_tohl'
  | 'exp4_noxious_needler'
  | 'exp4_clay_effigy'
  | 'exp5_goblin_commando'
  | 'exp5_goblin_war_chanter'
  | 'exp5_hobgoblin_soldier'
  | 'exp5_orc_commander'
  | 'exp5_kholo_hunter'
  | 'exp5_kholo_bonekeeper'
  | 'exp5_xulgath_warrior'
  | 'exp5_xulgath_leader'
  | 'exp5_lizardfolk_scout'
  | 'exp5_lizardfolk_stargazer'
  | 'exp5_merfolk_warrior'
  | 'exp5_merfolk_wavecaller'
  | 'exp5_boggard_warrior'
  | 'exp5_boggard_swampseer'
  | 'exp5_athamaru_hunter'
  | 'exp5_nagaji_soldier'
  | 'exp5_gnome_bard'
  | 'exp5_umbral_gnome_scout'
  | 'exp5_tanuki_village_hero'
  | 'exp5_vanara_disciple'
  | 'exp5_kitsune_trickster'
  | 'exp5_strix_kinmate'
  | 'exp5_wayang_whisperblade'
  | 'exp5_vishkanya_infiltrator'
  | 'exp5_grioth_scout'
  | 'exp5_morlock_tinkerer'
  | 'exp5_munavri_spellblade'
  | 'exp5_urdefhan_warrior'
  | 'exp5_changeling_exile'
  | 'exp5_dragonblood_occultist'
  | 'exp5_ganzi_martial_artist'
  | 'exp5_aphorite_sharpshooter'
  | 'exp5_commoner'
  | 'exp5_farmer'
  | 'exp5_fisher'
  | 'exp5_miner'
  | 'exp5_dwarf_smith'
  | 'exp5_halfling_head_chef'
  | 'exp5_servant'
  | 'exp5_messenger'
  | 'exp5_apprentice'
  | 'exp5_teacher'
  | 'exp5_astronomer'
  | 'exp5_natural_scientist'
  | 'exp5_chronicler'
  | 'exp5_avuncular_professor'
  | 'exp5_sage'
  | 'exp5_globetrotting_scholar'
  | 'exp5_barrister'
  | 'exp5_tax_collector'
  | 'exp5_envoy'
  | 'exp5_prime_minister'
  | 'exp5_noble'
  | 'exp5_advisor'
  | 'exp5_veteran_noble'
  | 'exp5_inspector'
  | 'exp5_infantry_soldier'
  | 'exp5_musketeer'
  | 'exp5_artillerist'
  | 'exp5_standard_bearer'
  | 'exp5_equestrian_constable'
  | 'exp5_knight'
  | 'exp5_drill_sergeant'
  | 'exp5_dwarf_general'
  | 'exp5_forager'
  | 'exp5_rigger'
  | 'exp5_navigator'
  | 'exp5_diver'
  | 'exp5_harbormaster'
  | 'exp5_tracker'
  | 'exp5_guide'
  | 'exp5_mountaineer'
  | 'exp5_street_musician'
  | 'exp5_juggler'
  | 'exp5_troubadour'
  | 'exp5_traveling_actor'
  | 'exp5_toymaker'
  | 'exp5_puppeteer'
  | 'exp5_tengu_bladesmith'
  | 'exp5_court_jester'
  | 'exp5_surgeon'
  | 'exp5_plague_doctor'
  | 'exp5_spirit_priest'
  | 'exp5_priest_of_sarenrae'
  | 'exp5_champion_of_shelyn'
  | 'exp5_high_priest_of_pharasma'
  | 'exp5_traveling_priest_of_desna'
  | 'exp5_deific_champion_of_iomedae'
  | 'exp5_burglar'
  | 'exp5_spy'
  | 'exp5_master_of_disguise'
  | 'exp5_mage_for_hire'
  | 'exp5_monster_hunter'
  | 'exp5_tomb_raider'
  | 'exp5_martial_student'
  | 'exp5_black_belt'
  | 'exp6_sweet_hag'
  | 'exp6_storm_hag'
  | 'exp6_iron_hag'
  | 'exp6_winter_hag'
  | 'exp6_cuckoo_hag'
  | 'exp6_moon_hag'
  | 'exp6_jorogumo'
  | 'exp6_grendel'
  | 'exp6_hryngar_bombardier'
  | 'exp6_hryngar_taskmaster'
  | 'exp6_caligni_skulker'
  | 'exp6_caligni_hunter'
  | 'exp6_caligni_vanguard'
  | 'exp6_caligni_caller'
  | 'exp6_umbral_gnome_warrior'
  | 'exp6_umbral_gnome_rockwarden'
  | 'exp6_aapoph_serpentfolk'
  | 'exp6_aapoph_granitescale'
  | 'exp6_coil_spy'
  | 'exp6_xulgath_skulker'
  | 'exp6_hobgoblin_archer'
  | 'exp6_kholo_sergeant'
  | 'exp6_dero_magister'
  | 'exp6_ratfolk_grenadier'
  | 'exp6_poppet_attendant'
  | 'exp6_samsaran_anchorite'
  | 'exp6_aiuvarin_elementalist'
  | 'exp6_dhampir_wizard'
  | 'exp6_dromaar_mountaineer'
  | 'exp6_jotunborn_sage'
  | 'exp6_duskwalker_ghost_hunter'
  | 'exp6_dwarf_stonecaster'
  | 'exp6_pitborn_adept'
  | 'exp6_sedacthy_marauder'
  | 'exp6_tripkee_rain_caller'
  | 'exp6_lawbringer_warpriest'
  | 'exp6_sabosan'
  | 'exp6_yeti'
  | 'exp6_maftet_guardian'
  | 'exp6_witchwyrd'
  | 'exp6_jyoti'
  | 'exp6_strix_aerialist'
  | 'exp6_adlet'
  | 'exp6_calikang'
  | 'exp6_sumbreiva'
  | 'exp6_aigamuxa'
  | 'exp6_beetle_carapace'
  | 'exp6_nemhaith'
  | 'exp6_trilobite'
  | 'exp6_dream_spider'
  | 'exp6_giant_maggot'
  | 'exp6_sea_snake'
  | 'exp6_spear_frog'
  | 'exp6_giant_fly'
  | 'exp6_giant_dragonfly_nymph'
  | 'exp6_trilobite_swarm'
  | 'exp6_brood_leech_swarm'
  | 'exp6_hermit_crab_swarm'
  | 'exp6_fire_jellyfish_swarm'
  | 'exp6_sportlebore_swarm'
  | 'exp6_karina'
  | 'exp6_witchwarg'
  | 'exp6_smaranava'
  | 'exp6_vicharamuni'
  | 'exp6_esipil'
  | 'exp6_pairaka'
  | 'exp6_kithangian'
  | 'exp6_pakalchi'
  | 'exp6_gongorinan'
  | 'exp6_ferrugon'
  | 'exp6_ayngavhaul'
  | 'exp6_sepid'
  | 'exp6_raelis'
  | 'exp6_sramana'
  | 'exp6_zhuraita'
  | 'exp6_ninkonda'
  | 'exp6_shae'
  | 'exp6_owb'
  | 'exp6_brainchild'
  | 'exp6_sakugami'
  | 'exp6_soulbound_homunculus'
  | 'exp6_gobmob_snake'
  | 'exp6_zecui'
  | 'exp6_dezullon'
  | 'exp6_ozthoom'
  | 'exp6_leydroth'
  | 'exp6_kongamato'
  | 'exp6_wyvern'
  | 'exp6_resurrection_dragon_young'
  | 'exp6_despair_dragon_young'
  | 'exp6_phase_dragon_young'
  | 'exp6_rune_dragon_young'
  | 'exp6_requiem_dragon_young'
  | 'exp6_omen_dragon_adult'
  | 'exp6_whisper_dragon_adult'
  | 'exp6_conspirator_dragon_adult'
  | 'exp8_eagle'
  | 'exp8_giant_gecko'
  | 'exp8_gourd_leshy'
  | 'exp8_goblin_pyro'
  | 'exp8_hippogriff'
  | 'exp8_vexgit'
  | 'exp8_wererat'
  | 'exp8_tengu_sneak'
  | 'exp8_hryngar_sharpshooter'
  | 'exp8_caligni_dancer'
  | 'exp8_deep_one'
  | 'exp8_dero_stalker'
  | 'exp8_zyss_serpentfolk'
  | 'exp8_grioth_cultist'
  | 'exp8_urdefhan_tormentor'
  | 'exp8_asanbosam'
  | 'exp8_cyclops'
  | 'exp8_living_waterfall'
  | 'exp8_lamia'
  | 'exp8_lamia_matriarch'
  | 'exp8_manticore_quill_tail'
  | 'exp8_ogre_boss'
  | 'exp8_frost_giant'
  | 'exp8_fire_giant'
  | 'exp8_troll_warleader'
  | 'exp8_morrigna'
  | 'exp8_popobawa'
  | 'exp8_urglid'
  | 'exp8_ozthoom_shadow_double'
  | 'exp8_roiling_incant_evocation'
  | 'exp8_gluttonyspawn'
  | 'exp8_greedspawn'
  | 'exp8_soulrider_celestial'
  | 'exp8_soulrider_fiend'
  | 'exp8_soulrider_monitor'
  | 'exp8_spawning_soulrider_celestial'
  | 'exp8_spawning_soulrider_fiend'
  | 'exp8_spawning_soulrider_monitor'
  | 'exp8_pridespawn'
  | 'exp8_slothspawn'
  | 'exp8_soulbound_doll_calm'
  | 'exp8_soulbound_doll_careful'
  | 'exp8_soulbound_doll_gentle'
  | 'exp8_soulbound_doll_impish'
  | 'exp8_soulbound_doll_jolly'
  | 'exp8_soulbound_doll_kind'
  | 'exp8_soulbound_doll_rash'
  | 'exp8_soulbound_doll_timid'
  | 'exp8_shade_plane_of_fire'
  | 'exp8_shade_plane_of_water'
  | 'exp8_shade_plane_of_air'
  | 'exp8_shade_plane_of_earth'
  | 'exp8_shade_plane_of_metal'
  | 'exp8_shade_plane_of_wood'
  | 'exp8_shade_astral_plane'
  | 'exp8_shade_ethereal_plane'
  | 'exp8_shade_heaven'
  | 'exp8_shade_elysium'
  | 'exp8_shade_nirvana'
  | 'exp8_shade_axis'
  | 'exp8_shade_boneyard'
  | 'exp8_shade_maelstrom'
  | 'exp8_shade_dreamlands'
  | 'exp8_shade_universe'
  | 'exp8_beggar'
  | 'exp8_dockhand'
  | 'exp8_guard'
  | 'exp8_toady'
  | 'exp8_puppet'
  | 'exp8_tunnel_viper'
  | 'exp8_vermin_catcher'
  | 'exp8_trained_bat'
  | 'exp8_conspiracist'
  | 'exp8_bleachling_survivor'
  | 'exp8_coven_aspirant'
  | 'exp8_charlatan'
  | 'exp8_gambling_companion'
  | 'exp8_propagandist'
  | 'exp8_runaway_blueblood'
  | 'exp8_swarm_voice'
  | 'exp8_poacher'
  | 'exp8_ruffian'
  | 'exp8_saboteur'
  | 'exp8_demolitionist'
  | 'exp8_enigmatic_conspirant'
  | 'exp8_jinx_eater'
  | 'exp8_mastermind'
  | 'exp8_fence'
  | 'exp8_demonbane_warrior'
  | 'exp8_unsanctioned_sheriff'
  | 'exp8_reckless_scientist'
  | 'exp8_experienced_hound'
  | 'exp8_dynamo'
  | 'exp8_lucky_courser'
  | 'exp8_wealthy_vigilante'
  | 'exp8_flamboyant_thief'
  | 'exp9_giant_silverfish'
  | 'exp9_pugwampi_sot'
  | 'exp9_scrit'
  | 'exp9_spellskein'
  | 'exp9_spellskein_consecrate'
  | 'exp9_spellskein_control_weather'
  | 'exp9_spellskein_heroes_feast'
  | 'exp9_gnagrif'
  | 'exp9_giant_tsetse_fly'
  | 'exp9_shieldbearer_construct'
  | 'exp9_bramble_champion_construct'
  | 'exp9_giant_goliath_beetle'
  | 'exp9_kurshkin'
  | 'exp9_takulu_ot'
  | 'exp9_urbel'
  | 'exp9_stone_ghost'
  | 'exp9_kiru'
  | 'exp9_yorulu'
  | 'exp9_mashkudu_the_bully'
  | 'exp9_kolbo'
  | 'exp9_kreekoss'
  | 'exp9_loakan'
  | 'exp9_mpeshi'
  | 'exp9_mutated_sewer_ooze'
  | 'exp9_great_grodair'
  | 'exp9_reth'
  | 'exp9_fire_pot_ubanu'
  | 'exp9_froglegs'
  | 'exp9_nairu'
  | 'exp9_salathiss'
  | 'exp9_terwa_prodigy'
  | 'exp9_terwa_star_reader'
  | 'exp9_karumzek'
  | 'exp9_abendego_brute'
  | 'exp9_onyiji'
  | 'exp9_terwa_chosen'
  | 'exp9_cyclops_bully'
  | 'exp9_grouloop'
  | 'exp9_thiarvo_the_quick'
  | 'exp9_abendego_jailer'
  | 'exp9_ixame'
  | 'exp9_norgorberite_spy'
  | 'exp9_abendego_priest'
  | 'exp9_bharlen_sajor'
  | 'exp9_halbrux_far_sight'
  | 'exp9_karumzek_swarm'
  | 'exp9_yonsuu'
  | 'exp9_ssumzili'
  | 'exp9_ajbal_kimon'
  | 'exp9_biloko_reaver'
  | 'exp9_jackal_guard'
  | 'exp9_gambulami'
  | 'exp9_grave_karina'
  | 'exp9_reborn_sun_warrior'
  | 'exp9_drenchdead'
  | 'exp9_baaupa_mdoudu'
  | 'exp9_contemplative'
  | 'exp9_spawn_of_taon'
  | 'exp9_crimson_acolyte'
  | 'exp9_iobane_magus'
  | 'exp9_ancient_rivener'
  | 'exp9_sparkeater'
  | 'exp9_nkiruka'
  | 'exp9_sunburst_corpse'
  | 'exp9_mpondo'
  | 'exp9_taon'
  | 'exp9_tollvych'
  | 'exp9_cookie'
  | 'exp9_dajermube'
  | 'exp9_formian_mageslayer'
  | 'exp9_skartitch_chip_tooth'
  | 'exp9_worknesh'
  | 'exp9_dwandek'
  | 'exp9_shobhad_sniper'
  | 'exp9_crawling_slurry'
  | 'exp9_thorn_guardian'
  | 'exp9_wereant_disciple'
  | 'exp9_alapolo'
  | 'exp9_wereant_poisoner'
  | 'exp9_chromatic_ooze'
  | 'exp9_shianshi_waymaker'
  | 'exp9_unshadowed_anchor_root'
  | 'exp9_unshadowed_haibram'
  | 'exp9_unshadowed_mariama'
  | 'exp9_unshadowed_okoro'
  | 'exp9_king_of_biting_ants'
  | 'exp9_unshadowed_koride'
  | 'exp9_wereant_sentinel'
  | 'exp9_tatterthread'
  | 'exp9_aspect_of_immortality'
  | 'exp9_humanitarian_hermit'
  | 'exp9_beast_eidolon'
  | 'exp9_exiled_revolutionary'
  | 'exp9_infernal_registrar'
  | 'exp9_orc_veteran_master'
  | 'exp9_high_roller'
  | 'final_shade_abaddon'
  | 'final_shade_creations_forge'
  | 'final_shade_dead_vault'
  | 'final_shade_hell'
  | 'final_shade_netherworld'
  | 'final_shade_outer_rifts'
  | 'final_soulbound_doll_cruel'
  | 'final_soulbound_doll_sassy'
  | 'final_prisoner'
  | 'final_arms_dealer'
  | 'final_drunkard'
  | 'final_loan_shark'
  | 'final_fiend_caller'
  | 'final_jailer'
  | 'final_gang_leader'
  | 'final_accuser_agent'
  | 'final_bone_mother'
  | 'final_demonologist'
  | 'final_tripkee_fiend_keeper'
  | 'final_skin_shifter'
  | 'final_mage_killer'
  | 'final_warmonger'
  | 'final_hero_hunter'
  | 'final_deific_vessel_of_urgathoa'
  | 'final_omen_dragon_young_spellcaster'
  | 'final_whisper_dragon_young_spellcaster'
  | 'final_conspirator_dragon_young_spellcaster'
  | 'final_coral_dragon_young_spellcaster'
  | 'final_horned_dragon_young_spellcaster'
  | 'final_resurrection_dragon_young_spellcaster'
  | 'final_despair_dragon_young_spellcaster'
  | 'final_cinder_dragon_young_spellcaster'
  | 'final_empyreal_dragon_young_spellcaster'
  | 'final_fortune_dragon_young_spellcaster'
  | 'final_rune_dragon_young_spellcaster'
  | 'final_diabolic_dragon_young_spellcaster'
  | 'final_omen_dragon_adult_spellcaster'
  | 'final_whisper_dragon_adult_spellcaster'
  | 'final_conspirator_dragon_adult_spellcaster'
  | 'final_resurrection_dragon_adult_spellcaster'
  | 'final_coral_dragon_adult_spellcaster'
  | 'final_horned_dragon_adult_spellcaster'
  | 'final_adamantine_dragon_adult_spellcaster'
  | 'final_despair_dragon_adult_spellcaster'
  | 'final_mirage_dragon_adult_spellcaster'
  | 'final_cinder_dragon_adult_spellcaster'
  | 'final_empyreal_dragon_adult_spellcaster'
  | 'final_fortune_dragon_adult_spellcaster'
  | 'final_rune_dragon_adult_spellcaster'
  | 'final_diabolic_dragon_adult_spellcaster'
  | 'final_requiem_dragon_adult_spellcaster'
  | 'final_requiem_dragon_young_spellcaster'
  | 'final_omen_dragon_ancient_spellcaster'
  | 'final_whisper_dragon_ancient_spellcaster'
  | 'final_conspirator_dragon_ancient_spellcaster'
  | 'final_resurrection_dragon_ancient_spellcaster'
  | 'final_despair_dragon_ancient_spellcaster'
  | 'final_mirage_dragon_ancient_spellcaster'
  | 'final_bikkhasura'
  | 'final_skittering_slayer'
  | 'titan4_phoenix'
  | 'titan4_grootslang'
  | 'titan4_gbahali'
  | 'titan4_garadasura'
  | 'titan4_living_sun_spire'
  | 'titan4_gold_defender'
  | 'titan4_screaming_sulfur'
  | 'titan4_kilia_mwibo'
  | 'titan4_avatar_of_walkena'
  | 'titan4_red_commander_ant'
  | 'titan4_red_queen'
  | 'titan4_hivebound_arboreal'
  | 'titan4_apocalypse_ant_swarm'
  | 'titan4_cataclysm_beetle'
  | 'titan4_gluttonworm'
  | 'titan4_aspect_of_hunger'
  | 'titan4_taapundo'
  | 'titan4_aspect_of_insects'
  | 'titan4_slana'
  | 'titan4_deluded_mob'
  | 'titan4_sovereign_dragon_adult'
  | 'titan4_diabolic_dragon_adult'
  | 'titan4_despair_dragon_adult'
  | 'titan4_augnagar'
  | 'titan4_adamantine_dragon_ancient_spellcaster'
  | 'titan4_empyreal_dragon_ancient_spellcaster'
  | 'titan4_fortune_dragon_ancient_spellcaster'
  | 'titan4_horned_dragon_ancient_spellcaster'
  | 'titan4_diabolic_dragon_ancient_spellcaster'
  | 'titan4_cinder_dragon_ancient_spellcaster'
  | 'titan4_rune_dragon_ancient_spellcaster'
  | 'titan4_coral_dragon_ancient_spellcaster'
  | 'exp7_adept'
  | 'exp7_gnome_philomath'
  | 'exp7_obsessive_researcher'
  | 'exp7_aiuvarin_translator'
  | 'exp7_drover'
  | 'exp7_political_upstart'
  | 'exp7_torchbearer'
  | 'exp7_local_herbalist'
  | 'exp7_mechanic'
  | 'exp7_orc_agriculturist'
  | 'exp7_construction_worker'
  | 'exp7_driver'
  | 'exp7_smith'
  | 'exp7_tonic_merchant'
  | 'exp7_forlorn_artist'
  | 'exp7_mime'
  | 'exp7_archer_sentry'
  | 'exp7_watch_officer'
  | 'exp7_palace_guard'
  | 'exp7_tidewater_guard'
  | 'exp7_captain_of_the_guard'
  | 'exp7_warden'
  | 'exp7_gendarme'
  | 'exp7_elven_court_guard'
  | 'exp7_tripkee_scout'
  | 'exp7_tripkee_camoufleur'
  | 'exp7_kobold_trapper'
  | 'exp7_kobold_egg_guardian'
  | 'exp7_kobold_earth_diver'
  | 'exp7_goblin_scavenger'
  | 'exp7_big_boss_goblin'
  | 'exp7_orc_gamekeeper'
  | 'exp7_gnome_daredevil'
  | 'exp7_gnome_conservationist'
  | 'exp7_catfolk_name_collector'
  | 'exp7_halfling_yarnspinner'
  | 'exp7_iruxi_masked_mummer'
  | 'exp7_dromaar_lorekeeper'
  | 'exp7_hobgoblin_spellbreaker'
  | 'exp7_hobgoblin_vanguard'
  | 'exp7_beast_tamer'
  | 'exp7_bounty_hunter'
  | 'exp7_pack_leader'
  | 'exp7_castaway'
  | 'exp7_subaquatic_marauder'
  | 'exp7_ocean_nomad'
  | 'exp7_gamekeeper'
  | 'exp7_mountain_guardian'
  | 'exp7_tournament_combatant'
  | 'exp7_dedicated_druid'
  | 'exp7_departmental_chair'
  | 'exp7_therapeutic_healer'
  | 'exp7_mixed_martial_artist'
  | 'exp7_woolly_wrangler'
  | 'exp7_tree_singer'
  | 'exp7_peerless_healer'
  | 'exp7_prophet'
  | 'exp7_sibyl'
  | 'exp7_exuberant_apprentice'
  | 'exp7_razzle_dazzler'
  | 'exp7_rocketeer'
  | 'exp7_gunwitch'
  | 'exp7_god_caller'
  | 'exp7_juggernaut'
  | 'exp7_binji'
  | 'exp7_khefak_scuttler'
  | 'exp7_giant_worker_bee'
  | 'exp7_giant_mining_bee'
  | 'exp7_sicklehand_construct'
  | 'exp7_anadi_seeker'
  | 'exp7_anadi_lurker'
  | 'exp7_anadi_fateweaver'
  | 'exp7_formian_worker'
  | 'exp7_ikeshti_brood_minder'
  | 'exp7_thasteron_khefak'
  | 'exp7_umbo'
  | 'exp7_damibwa'
  | 'exp7_grippli_skirmisher'
  | 'exp7_grippli_jinxer'
  | 'exp7_i_iko_dragon'
  | 'exp7_serpentfolk_granitescale'
  | 'exp7_serpentfolk_venom_caller'
  | 'exp7_boggard_hunter'
  | 'exp7_golgopo'
  | 'exp7_old_thrasher'
  | 'exp7_bog_mummy_amalgamation'
  | 'exp7_reborn_sun_hunter'
  | 'exp7_reborn_sun_mage'
  | 'exp7_contemplative_meditant'
  | 'exp7_contemplative_mentor'
  | 'exp7_red_guard_ant'
  | 'exp7_alate_ant'
  | 'exp7_formian_queen'
  | 'exp7_shobhad_enforcer'
  | 'exp7_lignified_adamantine_golem'
  | 'exp7_ravager_of_tindalos'
  | 'titan2_conscript_squad'
  | 'titan2_city_guard_squadron'
  | 'titan2_line_infantry'
  | 'titan2_arrester_squadron'
  | 'titan2_goblin_get_gang'
  | 'titan2_hobgoblin_battalion'
  | 'titan2_orc_skullcrushers'
  | 'titan2_dwarf_battalion'
  | 'titan2_heavy_cavalry'
  | 'titan2_hellknight_cavalry_brigade'
  | 'titan2_bandit_gang'
  | 'titan2_mercenary_band'
  | 'titan2_watchmage_squadron'
  | 'titan2_shambler_troop'
  | 'titan2_ghostly_mob'
  | 'titan2_corn_leshy_throng'
  | 'titan2_horned_dragon_ancient'
  | 'titan2_adamantine_dragon_ancient'
  | 'titan2_empyreal_dragon_ancient'
  | 'titan2_fortune_dragon_ancient'
  | 'titan2_despair_dragon_ancient'
  | 'titan2_rune_dragon_ancient'
  | 'titan2_diabolic_dragon_ancient'
  | 'titan2_requiem_dragon_ancient'
  | 'titan2_elysian_titan'
  | 'titan2_thanatotic_titan'
  | 'titan2_hekatonkheires_titan'
  | 'titan2_tarn_linnorm'
  | 'titan2_tor_linnorm'
  | 'titan2_terotricus'
  | 'titan2_dibrasgorth'
  | 'titan2_volnagur'
  | 'titan3_bill_band'
  | 'titan3_velociraptor_pack'
  | 'titan3_woodland_scouts'
  | 'titan3_sun_warrior_brigade'
  | 'titan3_gold_defender_garrison'
  | 'titan3_soul_swarm'
  | 'titan3_clockwork_clock_tower'
  | 'titan3_ironclad_annihilator_beetle'
  | 'titan3_hadrosaurid'
  | 'titan3_iguanodon'
  | 'titan3_ankhrav_hive_mother'
  | 'titan3_giant_hippocampus'
  | 'titan3_praskith'
  | 'titan3_doldrums_heap'
  | 'titan3_khravgodon'
  | 'titan3_mobogo'
  | 'titan3_hippopotamus_topiary'
  | 'titan3_argorth'
  | 'titan3_quai_dau_to'
  | 'titan3_grikkitog'
  | 'titan3_coral_dragon_adult'
  | 'titan3_horned_dragon_adult'
  | 'titan3_adamantine_dragon_adult'
  | 'titan3_mirage_dragon_adult'
  | 'titan3_empyreal_dragon_adult'
  | 'titan3_fortune_dragon_adult'
  | 'titan3_whisper_dragon_ancient'
  | 'titan3_resurrection_dragon_ancient'
  | 'titan3_giylea'
  | 'titan3_lerritan'
  | 'titan3_sorvuth_ka'
  | 'titan3_dimari_diji';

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
  'bestiary-exp4-swarms-pests': {
    id: 'bestiary-exp4-swarms-pests',
    assetPath: 'src/assets/images/bestiary_exp4_swarms_pests.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP4 — Swarms Pests',
  },
  'bestiary-exp4-wild-critters': {
    id: 'bestiary-exp4-wild-critters',
    assetPath: 'src/assets/images/bestiary_exp4_wild_critters.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP4 — Wild Critters',
  },
  'bestiary-exp4-prehistoric-mounts': {
    id: 'bestiary-exp4-prehistoric-mounts',
    assetPath: 'src/assets/images/bestiary_exp4_prehistoric_mounts.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP4 — Prehistoric Mounts',
  },
  'bestiary-exp4-fey-courts': {
    id: 'bestiary-exp4-fey-courts',
    assetPath: 'src/assets/images/bestiary_exp4_fey_courts.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP4 — Fey Courts',
  },
  'bestiary-exp4-fey-folklore': {
    id: 'bestiary-exp4-fey-folklore',
    assetPath: 'src/assets/images/bestiary_exp4_fey_folklore.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP4 — Fey Folklore',
  },
  'bestiary-exp4-elementals-spirits': {
    id: 'bestiary-exp4-elementals-spirits',
    assetPath: 'src/assets/images/bestiary_exp4_elementals_spirits.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP4 — Elementals Spirits',
  },
  'bestiary-exp4-primordials-genies': {
    id: 'bestiary-exp4-primordials-genies',
    assetPath: 'src/assets/images/bestiary_exp4_primordials_genies.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP4 — Primordials Genies',
  },
  'bestiary-exp4-plants-oozes': {
    id: 'bestiary-exp4-plants-oozes',
    assetPath: 'src/assets/images/bestiary_exp4_plants_oozes.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP4 — Plants Oozes',
  },
  'bestiary-exp4-fiends-lower': {
    id: 'bestiary-exp4-fiends-lower',
    assetPath: 'src/assets/images/bestiary_exp4_fiends_lower.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP4 — Fiends Lower',
  },
  'bestiary-exp4-celestials-monitors': {
    id: 'bestiary-exp4-celestials-monitors',
    assetPath: 'src/assets/images/bestiary_exp4_celestials_monitors.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP4 — Celestials Monitors',
  },
  'bestiary-exp4-aberrations-beasts': {
    id: 'bestiary-exp4-aberrations-beasts',
    assetPath: 'src/assets/images/bestiary_exp4_aberrations_beasts.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP4 — Aberrations Beasts',
  },
  'bestiary-exp4-mythic-monsters': {
    id: 'bestiary-exp4-mythic-monsters',
    assetPath: 'src/assets/images/bestiary_exp4_mythic_monsters.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP4 — Mythic Monsters',
  },
  'bestiary-exp5-goblinoids-raiders': {
    id: 'bestiary-exp5-goblinoids-raiders',
    assetPath: 'src/assets/images/bestiary_exp5_goblinoids_raiders.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP5 — Goblinoids Raiders',
  },
  'bestiary-exp5-aquatic-swamp-folk': {
    id: 'bestiary-exp5-aquatic-swamp-folk',
    assetPath: 'src/assets/images/bestiary_exp5_aquatic_swamp_folk.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP5 — Aquatic Swamp Folk',
  },
  'bestiary-exp5-ancestry-champions': {
    id: 'bestiary-exp5-ancestry-champions',
    assetPath: 'src/assets/images/bestiary_exp5_ancestry_champions.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP5 — Ancestry Champions',
  },
  'bestiary-exp5-planar-underdark-folk': {
    id: 'bestiary-exp5-planar-underdark-folk',
    assetPath: 'src/assets/images/bestiary_exp5_planar_underdark_folk.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP5 — Planar Underdark Folk',
  },
  'bestiary-exp5-npc-townsfolk': {
    id: 'bestiary-exp5-npc-townsfolk',
    assetPath: 'src/assets/images/bestiary_exp5_npc_townsfolk.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP5 — Npc Townsfolk',
  },
  'bestiary-exp5-npc-scholars-sages': {
    id: 'bestiary-exp5-npc-scholars-sages',
    assetPath: 'src/assets/images/bestiary_exp5_npc_scholars_sages.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP5 — Npc Scholars Sages',
  },
  'bestiary-exp5-npc-nobles-officials': {
    id: 'bestiary-exp5-npc-nobles-officials',
    assetPath: 'src/assets/images/bestiary_exp5_npc_nobles_officials.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP5 — Npc Nobles Officials',
  },
  'bestiary-exp5-npc-soldiers-knights': {
    id: 'bestiary-exp5-npc-soldiers-knights',
    assetPath: 'src/assets/images/bestiary_exp5_npc_soldiers_knights.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP5 — Npc Soldiers Knights',
  },
  'bestiary-exp5-npc-wilderness-mariners': {
    id: 'bestiary-exp5-npc-wilderness-mariners',
    assetPath: 'src/assets/images/bestiary_exp5_npc_wilderness_mariners.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP5 — Npc Wilderness Mariners',
  },
  'bestiary-exp5-npc-entertainers-crafts': {
    id: 'bestiary-exp5-npc-entertainers-crafts',
    assetPath: 'src/assets/images/bestiary_exp5_npc_entertainers_crafts.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP5 — Npc Entertainers Crafts',
  },
  'bestiary-exp5-npc-clergy-healers': {
    id: 'bestiary-exp5-npc-clergy-healers',
    assetPath: 'src/assets/images/bestiary_exp5_npc_clergy_healers.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP5 — Npc Clergy Healers',
  },
  'bestiary-exp5-npc-adventurers-rogues': {
    id: 'bestiary-exp5-npc-adventurers-rogues',
    assetPath: 'src/assets/images/bestiary_exp5_npc_adventurers_rogues.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP5 — Npc Adventurers Rogues',
  },
  'bestiary-exp6-hags-covens': {
    id: 'bestiary-exp6-hags-covens',
    assetPath: 'src/assets/images/bestiary_exp6_hags_covens.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP6 — Hags Covens',
  },
  'bestiary-exp6-underdark-folk': {
    id: 'bestiary-exp6-underdark-folk',
    assetPath: 'src/assets/images/bestiary_exp6_underdark_folk.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP6 — Underdark Folk',
  },
  'bestiary-exp6-serpents-raiders': {
    id: 'bestiary-exp6-serpents-raiders',
    assetPath: 'src/assets/images/bestiary_exp6_serpents_raiders.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP6 — Serpents Raiders',
  },
  'bestiary-exp6-exotic-kin': {
    id: 'bestiary-exp6-exotic-kin',
    assetPath: 'src/assets/images/bestiary_exp6_exotic_kin.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP6 — Exotic Kin',
  },
  'bestiary-exp6-planar-kin': {
    id: 'bestiary-exp6-planar-kin',
    assetPath: 'src/assets/images/bestiary_exp6_planar_kin.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP6 — Planar Kin',
  },
  'bestiary-exp6-mythic-folk': {
    id: 'bestiary-exp6-mythic-folk',
    assetPath: 'src/assets/images/bestiary_exp6_mythic_folk.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP6 — Mythic Folk',
  },
  'bestiary-exp6-critters-swarms': {
    id: 'bestiary-exp6-critters-swarms',
    assetPath: 'src/assets/images/bestiary_exp6_critters_swarms.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP6 — Critters Swarms',
  },
  'bestiary-exp6-swarms-beasts': {
    id: 'bestiary-exp6-swarms-beasts',
    assetPath: 'src/assets/images/bestiary_exp6_swarms_beasts.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP6 — Swarms Beasts',
  },
  'bestiary-exp6-fiends-higher': {
    id: 'bestiary-exp6-fiends-higher',
    assetPath: 'src/assets/images/bestiary_exp6_fiends_higher.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP6 — Fiends Higher',
  },
  'bestiary-exp6-celestials-shadow': {
    id: 'bestiary-exp6-celestials-shadow',
    assetPath: 'src/assets/images/bestiary_exp6_celestials_shadow.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP6 — Celestials Shadow',
  },
  'bestiary-exp6-aberrations-weird': {
    id: 'bestiary-exp6-aberrations-weird',
    assetPath: 'src/assets/images/bestiary_exp6_aberrations_weird.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP6 — Aberrations Weird',
  },
  'bestiary-exp6-young-dragons': {
    id: 'bestiary-exp6-young-dragons',
    assetPath: 'src/assets/images/bestiary_exp6_young_dragons.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP6 — Young Dragons',
  },
  'bestiary-exp8-classic-critters': {
    id: 'bestiary-exp8-classic-critters',
    assetPath: 'src/assets/images/bestiary_exp8_classic_critters.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP8 — Classic Critters',
  },
  'bestiary-exp8-classic-underdark': {
    id: 'bestiary-exp8-classic-underdark',
    assetPath: 'src/assets/images/bestiary_exp8_classic_underdark.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP8 — Classic Underdark',
  },
  'bestiary-exp8-classic-giants': {
    id: 'bestiary-exp8-classic-giants',
    assetPath: 'src/assets/images/bestiary_exp8_classic_giants.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP8 — Classic Giants',
  },
  'bestiary-exp8-classic-monsters': {
    id: 'bestiary-exp8-classic-monsters',
    assetPath: 'src/assets/images/bestiary_exp8_classic_monsters.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP8 — Classic Monsters',
  },
  'bestiary-exp8-soulriders-spawns': {
    id: 'bestiary-exp8-soulriders-spawns',
    assetPath: 'src/assets/images/bestiary_exp8_soulriders_spawns.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP8 — Soulriders Spawns',
  },
  'bestiary-exp8-soulbound-dolls': {
    id: 'bestiary-exp8-soulbound-dolls',
    assetPath: 'src/assets/images/bestiary_exp8_soulbound_dolls.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP8 — Soulbound Dolls',
  },
  'bestiary-exp8-shades-elemental': {
    id: 'bestiary-exp8-shades-elemental',
    assetPath: 'src/assets/images/bestiary_exp8_shades_elemental.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP8 — Shades Elemental',
  },
  'bestiary-exp8-shades-outer': {
    id: 'bestiary-exp8-shades-outer',
    assetPath: 'src/assets/images/bestiary_exp8_shades_outer.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP8 — Shades Outer',
  },
  'bestiary-exp8-npc-streets': {
    id: 'bestiary-exp8-npc-streets',
    assetPath: 'src/assets/images/bestiary_exp8_npc_streets.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP8 — Npc Streets',
  },
  'bestiary-exp8-npc-intrigue': {
    id: 'bestiary-exp8-npc-intrigue',
    assetPath: 'src/assets/images/bestiary_exp8_npc_intrigue.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP8 — Npc Intrigue',
  },
  'bestiary-exp8-npc-rogues': {
    id: 'bestiary-exp8-npc-rogues',
    assetPath: 'src/assets/images/bestiary_exp8_npc_rogues.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP8 — Npc Rogues',
  },
  'bestiary-exp8-npc-champions': {
    id: 'bestiary-exp8-npc-champions',
    assetPath: 'src/assets/images/bestiary_exp8_npc_champions.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP8 — Npc Champions',
  },
  'bestiary-exp9-sot-kindled1': {
    id: 'bestiary-exp9-sot-kindled1',
    assetPath: 'src/assets/images/bestiary_exp9_sot_kindled1.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP9 — Sot Kindled1',
  },
  'bestiary-exp9-sot-kindled2': {
    id: 'bestiary-exp9-sot-kindled2',
    assetPath: 'src/assets/images/bestiary_exp9_sot_kindled2.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP9 — Sot Kindled2',
  },
  'bestiary-exp9-sot-songwind1': {
    id: 'bestiary-exp9-sot-songwind1',
    assetPath: 'src/assets/images/bestiary_exp9_sot_songwind1.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP9 — Sot Songwind1',
  },
  'bestiary-exp9-sot-songwind2': {
    id: 'bestiary-exp9-sot-songwind2',
    assetPath: 'src/assets/images/bestiary_exp9_sot_songwind2.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP9 — Sot Songwind2',
  },
  'bestiary-exp9-sot-hurricane1': {
    id: 'bestiary-exp9-sot-hurricane1',
    assetPath: 'src/assets/images/bestiary_exp9_sot_hurricane1.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP9 — Sot Hurricane1',
  },
  'bestiary-exp9-sot-hurricane2': {
    id: 'bestiary-exp9-sot-hurricane2',
    assetPath: 'src/assets/images/bestiary_exp9_sot_hurricane2.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP9 — Sot Hurricane2',
  },
  'bestiary-exp9-sot-templecity': {
    id: 'bestiary-exp9-sot-templecity',
    assetPath: 'src/assets/images/bestiary_exp9_sot_templecity.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP9 — Sot Templecity',
  },
  'bestiary-exp9-sot-redstar1': {
    id: 'bestiary-exp9-sot-redstar1',
    assetPath: 'src/assets/images/bestiary_exp9_sot_redstar1.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP9 — Sot Redstar1',
  },
  'bestiary-exp9-sot-redstar2': {
    id: 'bestiary-exp9-sot-redstar2',
    assetPath: 'src/assets/images/bestiary_exp9_sot_redstar2.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP9 — Sot Redstar2',
  },
  'bestiary-exp9-sot-shadows1': {
    id: 'bestiary-exp9-sot-shadows1',
    assetPath: 'src/assets/images/bestiary_exp9_sot_shadows1.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP9 — Sot Shadows1',
  },
  'bestiary-exp9-sot-shadows2': {
    id: 'bestiary-exp9-sot-shadows2',
    assetPath: 'src/assets/images/bestiary_exp9_sot_shadows2.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP9 — Sot Shadows2',
  },
  'bestiary-exp9-sot-and-npcs': {
    id: 'bestiary-exp9-sot-and-npcs',
    assetPath: 'src/assets/images/bestiary_exp9_sot_and_npcs.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP9 — Sot And Npcs',
  },
  'bestiary-final-shades-dolls': {
    id: 'bestiary-final-shades-dolls',
    assetPath: 'src/assets/images/bestiary_final_shades_dolls.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary FINAL — Shades Dolls',
  },
  'bestiary-final-npc-underworld': {
    id: 'bestiary-final-npc-underworld',
    assetPath: 'src/assets/images/bestiary_final_npc_underworld.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary FINAL — Npc Underworld',
  },
  'bestiary-final-npc-mystics': {
    id: 'bestiary-final-npc-mystics',
    assetPath: 'src/assets/images/bestiary_final_npc_mystics.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary FINAL — Npc Mystics',
  },
  'bestiary-final-young-spellcasters1': {
    id: 'bestiary-final-young-spellcasters1',
    assetPath: 'src/assets/images/bestiary_final_young_spellcasters1.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary FINAL — Young Spellcasters1',
  },
  'bestiary-final-young-adult-spellcasters': {
    id: 'bestiary-final-young-adult-spellcasters',
    assetPath: 'src/assets/images/bestiary_final_young_adult_spellcasters.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary FINAL — Young Adult Spellcasters',
  },
  'bestiary-final-adult-spellcasters1': {
    id: 'bestiary-final-adult-spellcasters1',
    assetPath: 'src/assets/images/bestiary_final_adult_spellcasters1.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary FINAL — Adult Spellcasters1',
  },
  'bestiary-final-adult-spellcasters2': {
    id: 'bestiary-final-adult-spellcasters2',
    assetPath: 'src/assets/images/bestiary_final_adult_spellcasters2.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary FINAL — Adult Spellcasters2',
  },
  'bestiary-final-adult-spellcasters3': {
    id: 'bestiary-final-adult-spellcasters3',
    assetPath: 'src/assets/images/bestiary_final_adult_spellcasters3.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary FINAL — Adult Spellcasters3',
  },
  'bestiary-final-ancient-spellcasters1': {
    id: 'bestiary-final-ancient-spellcasters1',
    assetPath: 'src/assets/images/bestiary_final_ancient_spellcasters1.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary FINAL — Ancient Spellcasters1',
  },
  'bestiary-final-ancient-bikkhasura': {
    id: 'bestiary-final-ancient-bikkhasura',
    assetPath: 'src/assets/images/bestiary_final_ancient_bikkhasura.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary FINAL — Ancient Bikkhasura',
  },
  'bestiary-titan4-epic-beasts': {
    id: 'bestiary-titan4-epic-beasts',
    assetPath: 'src/assets/images/bestiary_titan4_epic_beasts.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN4 — Epic Beasts',
  },
  'bestiary-titan4-sot-colossi1': {
    id: 'bestiary-titan4-sot-colossi1',
    assetPath: 'src/assets/images/bestiary_titan4_sot_colossi1.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN4 — Sot Colossi1',
  },
  'bestiary-titan4-sot-colossi2': {
    id: 'bestiary-titan4-sot-colossi2',
    assetPath: 'src/assets/images/bestiary_titan4_sot_colossi2.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN4 — Sot Colossi2',
  },
  'bestiary-titan4-sot-apocalypse': {
    id: 'bestiary-titan4-sot-apocalypse',
    assetPath: 'src/assets/images/bestiary_titan4_sot_apocalypse.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN4 — Sot Apocalypse',
  },
  'bestiary-titan4-sot-finale': {
    id: 'bestiary-titan4-sot-finale',
    assetPath: 'src/assets/images/bestiary_titan4_sot_finale.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN4 — Sot Finale',
  },
  'bestiary-titan4-dragons-sovereign': {
    id: 'bestiary-titan4-dragons-sovereign',
    assetPath: 'src/assets/images/bestiary_titan4_dragons_sovereign.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN4 — Dragons Sovereign',
  },
  'bestiary-titan4-ancient-spellcasters1': {
    id: 'bestiary-titan4-ancient-spellcasters1',
    assetPath: 'src/assets/images/bestiary_titan4_ancient_spellcasters1.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN4 — Ancient Spellcasters1',
  },
  'bestiary-titan4-ancient-spellcasters2': {
    id: 'bestiary-titan4-ancient-spellcasters2',
    assetPath: 'src/assets/images/bestiary_titan4_ancient_spellcasters2.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN4 — Ancient Spellcasters2',
  },
  'bestiary-exp7-npc-civic': {
    id: 'bestiary-exp7-npc-civic',
    assetPath: 'src/assets/images/bestiary_exp7_npc_civic.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP7 — Npc Civic',
  },
  'bestiary-exp7-npc-trades': {
    id: 'bestiary-exp7-npc-trades',
    assetPath: 'src/assets/images/bestiary_exp7_npc_trades.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP7 — Npc Trades',
  },
  'bestiary-exp7-npc-watch': {
    id: 'bestiary-exp7-npc-watch',
    assetPath: 'src/assets/images/bestiary_exp7_npc_watch.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP7 — Npc Watch',
  },
  'bestiary-exp7-npc-wilds': {
    id: 'bestiary-exp7-npc-wilds',
    assetPath: 'src/assets/images/bestiary_exp7_npc_wilds.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP7 — Npc Wilds',
  },
  'bestiary-exp7-npc-specialists': {
    id: 'bestiary-exp7-npc-specialists',
    assetPath: 'src/assets/images/bestiary_exp7_npc_specialists.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP7 — Npc Specialists',
  },
  'bestiary-exp7-npc-adventurers': {
    id: 'bestiary-exp7-npc-adventurers',
    assetPath: 'src/assets/images/bestiary_exp7_npc_adventurers.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP7 — Npc Adventurers',
  },
  'bestiary-exp7-npc-high-tier': {
    id: 'bestiary-exp7-npc-high-tier',
    assetPath: 'src/assets/images/bestiary_exp7_npc_high_tier.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP7 — Npc High Tier',
  },
  'bestiary-exp7-npc-mystics-champions': {
    id: 'bestiary-exp7-npc-mystics-champions',
    assetPath: 'src/assets/images/bestiary_exp7_npc_mystics_champions.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP7 — Npc Mystics Champions',
  },
  'bestiary-exp7-sot-early': {
    id: 'bestiary-exp7-sot-early',
    assetPath: 'src/assets/images/bestiary_exp7_sot_early.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP7 — Sot Early',
  },
  'bestiary-exp7-sot-mwangi': {
    id: 'bestiary-exp7-sot-mwangi',
    assetPath: 'src/assets/images/bestiary_exp7_sot_mwangi.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP7 — Sot Mwangi',
  },
  'bestiary-exp7-sot-temple': {
    id: 'bestiary-exp7-sot-temple',
    assetPath: 'src/assets/images/bestiary_exp7_sot_temple.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP7 — Sot Temple',
  },
  'bestiary-exp7-sot-high': {
    id: 'bestiary-exp7-sot-high',
    assetPath: 'src/assets/images/bestiary_exp7_sot_high.webp',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary EXP7 — Sot High',
  },
  'bestiary-titan2-troops-civic': {
    id: 'bestiary-titan2-troops-civic',
    assetPath: 'src/assets/images/bestiary_titan2_troops_civic.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN2 — Troops Civic',
  },
  'bestiary-titan2-troops-warband': {
    id: 'bestiary-titan2-troops-warband',
    assetPath: 'src/assets/images/bestiary_titan2_troops_warband.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN2 — Troops Warband',
  },
  'bestiary-titan2-troops-cavalry-rogues': {
    id: 'bestiary-titan2-troops-cavalry-rogues',
    assetPath: 'src/assets/images/bestiary_titan2_troops_cavalry_rogues.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN2 — Troops Cavalry Rogues',
  },
  'bestiary-titan2-troops-mystic-undead': {
    id: 'bestiary-titan2-troops-mystic-undead',
    assetPath: 'src/assets/images/bestiary_titan2_troops_mystic_undead.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN2 — Troops Mystic Undead',
  },
  'bestiary-titan2-ancient-dragons': {
    id: 'bestiary-titan2-ancient-dragons',
    assetPath: 'src/assets/images/bestiary_titan2_ancient_dragons.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN2 — Ancient Dragons',
  },
  'bestiary-titan2-dark-dragons': {
    id: 'bestiary-titan2-dark-dragons',
    assetPath: 'src/assets/images/bestiary_titan2_dark_dragons.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN2 — Dark Dragons',
  },
  'bestiary-titan2-mythic-titans': {
    id: 'bestiary-titan2-mythic-titans',
    assetPath: 'src/assets/images/bestiary_titan2_mythic_titans.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN2 — Mythic Titans',
  },
  'bestiary-titan2-colossi-behemoths': {
    id: 'bestiary-titan2-colossi-behemoths',
    assetPath: 'src/assets/images/bestiary_titan2_colossi_behemoths.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN2 — Colossi Behemoths',
  },
  'bestiary-titan3-troops-final': {
    id: 'bestiary-titan3-troops-final',
    assetPath: 'src/assets/images/bestiary_titan3_troops_final.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN3 — Troops Final',
  },
  'bestiary-titan3-troops-sot': {
    id: 'bestiary-titan3-troops-sot',
    assetPath: 'src/assets/images/bestiary_titan3_troops_sot.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN3 — Troops Sot',
  },
  'bestiary-titan3-huge-dinosaurs-beasts': {
    id: 'bestiary-titan3-huge-dinosaurs-beasts',
    assetPath: 'src/assets/images/bestiary_titan3_huge_dinosaurs_beasts.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN3 — Huge Dinosaurs Beasts',
  },
  'bestiary-titan3-huge-monsters': {
    id: 'bestiary-titan3-huge-monsters',
    assetPath: 'src/assets/images/bestiary_titan3_huge_monsters.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN3 — Huge Monsters',
  },
  'bestiary-titan3-huge-giants-topiary': {
    id: 'bestiary-titan3-huge-giants-topiary',
    assetPath: 'src/assets/images/bestiary_titan3_huge_giants_topiary.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN3 — Huge Giants Topiary',
  },
  'bestiary-titan3-adult-dragons': {
    id: 'bestiary-titan3-adult-dragons',
    assetPath: 'src/assets/images/bestiary_titan3_adult_dragons.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN3 — Adult Dragons',
  },
  'bestiary-titan3-adult-dragons2': {
    id: 'bestiary-titan3-adult-dragons2',
    assetPath: 'src/assets/images/bestiary_titan3_adult_dragons2.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN3 — Adult Dragons2',
  },
  'bestiary-titan3-epic-colossi': {
    id: 'bestiary-titan3-epic-colossi',
    assetPath: 'src/assets/images/bestiary_titan3_epic_colossi.webp',
    cols: 2,
    rows: 2,
    insetRatio: 0.012,
    alreadyTransparent: true,
    label: 'Bestiary TITAN3 — Epic Colossi',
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
  // bestiary-exp4-swarms-pests
  exp4_silverfish_swarm: { id: 'exp4_silverfish_swarm', sheetId: 'bestiary-exp4-swarms-pests', col: 0, row: 0, label: 'Silverfish Swarm' },
  exp4_amoeba_swarm: { id: 'exp4_amoeba_swarm', sheetId: 'bestiary-exp4-swarms-pests', col: 1, row: 0, label: 'Amoeba Swarm' },
  exp4_cockroach_swarm: { id: 'exp4_cockroach_swarm', sheetId: 'bestiary-exp4-swarms-pests', col: 2, row: 0, label: 'Cockroach Swarm' },
  exp4_rat_snake_swarm: { id: 'exp4_rat_snake_swarm', sheetId: 'bestiary-exp4-swarms-pests', col: 3, row: 0, label: 'Rat Snake Swarm' },
  exp4_compsognathus_swarm: { id: 'exp4_compsognathus_swarm', sheetId: 'bestiary-exp4-swarms-pests', col: 0, row: 1, label: 'Compsognathus Swarm' },
  exp4_fen_mosquito_swarm: { id: 'exp4_fen_mosquito_swarm', sheetId: 'bestiary-exp4-swarms-pests', col: 1, row: 1, label: 'Fen Mosquito Swarm' },
  exp4_tooth_fairy_swarm: { id: 'exp4_tooth_fairy_swarm', sheetId: 'bestiary-exp4-swarms-pests', col: 2, row: 1, label: 'Tooth Fairy Swarm' },
  exp4_viper_swarm: { id: 'exp4_viper_swarm', sheetId: 'bestiary-exp4-swarms-pests', col: 3, row: 1, label: 'Viper Swarm' },
  // bestiary-exp4-wild-critters
  exp4_compsognathus: { id: 'exp4_compsognathus', sheetId: 'bestiary-exp4-wild-critters', col: 0, row: 0, label: 'Compsognathus' },
  exp4_giant_centipede: { id: 'exp4_giant_centipede', sheetId: 'bestiary-exp4-wild-critters', col: 1, row: 0, label: 'Giant Centipede' },
  exp4_giant_badger: { id: 'exp4_giant_badger', sheetId: 'bestiary-exp4-wild-critters', col: 2, row: 0, label: 'Giant Badger' },
  exp4_giant_viper: { id: 'exp4_giant_viper', sheetId: 'bestiary-exp4-wild-critters', col: 3, row: 0, label: 'Giant Viper' },
  exp4_giant_wasp: { id: 'exp4_giant_wasp', sheetId: 'bestiary-exp4-wild-critters', col: 0, row: 1, label: 'Giant Wasp' },
  exp4_ankhrav: { id: 'exp4_ankhrav', sheetId: 'bestiary-exp4-wild-critters', col: 1, row: 1, label: 'Ankhrav' },
  exp4_pachycephalosaurus: { id: 'exp4_pachycephalosaurus', sheetId: 'bestiary-exp4-wild-critters', col: 2, row: 1, label: 'Pachycephalosaurus' },
  exp4_gigantopithecus: { id: 'exp4_gigantopithecus', sheetId: 'bestiary-exp4-wild-critters', col: 3, row: 1, label: 'Gigantopithecus' },
  // bestiary-exp4-prehistoric-mounts
  exp4_riding_pony: { id: 'exp4_riding_pony', sheetId: 'bestiary-exp4-prehistoric-mounts', col: 0, row: 0, label: 'Riding Pony' },
  exp4_war_pony: { id: 'exp4_war_pony', sheetId: 'bestiary-exp4-prehistoric-mounts', col: 1, row: 0, label: 'War Pony' },
  exp4_veteran_war_horse: { id: 'exp4_veteran_war_horse', sheetId: 'bestiary-exp4-prehistoric-mounts', col: 2, row: 0, label: 'Veteran War Horse' },
  exp4_riding_frog: { id: 'exp4_riding_frog', sheetId: 'bestiary-exp4-prehistoric-mounts', col: 3, row: 0, label: 'Riding Frog' },
  exp4_platecarpus: { id: 'exp4_platecarpus', sheetId: 'bestiary-exp4-prehistoric-mounts', col: 0, row: 1, label: 'Platecarpus' },
  exp4_alce: { id: 'exp4_alce', sheetId: 'bestiary-exp4-prehistoric-mounts', col: 1, row: 1, label: 'Alce' },
  exp4_terror_shrike: { id: 'exp4_terror_shrike', sheetId: 'bestiary-exp4-prehistoric-mounts', col: 2, row: 1, label: 'Terror Shrike' },
  exp4_giant_eagle: { id: 'exp4_giant_eagle', sheetId: 'bestiary-exp4-prehistoric-mounts', col: 3, row: 1, label: 'Giant Eagle' },
  // bestiary-exp4-fey-courts
  exp4_sprite: { id: 'exp4_sprite', sheetId: 'bestiary-exp4-fey-courts', col: 0, row: 0, label: 'Sprite' },
  exp4_sprigjack: { id: 'exp4_sprigjack', sheetId: 'bestiary-exp4-fey-courts', col: 1, row: 0, label: 'Sprigjack' },
  exp4_grimple: { id: 'exp4_grimple', sheetId: 'bestiary-exp4-fey-courts', col: 2, row: 0, label: 'Grimple' },
  exp4_dryad: { id: 'exp4_dryad', sheetId: 'bestiary-exp4-fey-courts', col: 3, row: 0, label: 'Dryad' },
  exp4_redcap: { id: 'exp4_redcap', sheetId: 'bestiary-exp4-fey-courts', col: 0, row: 1, label: 'Redcap' },
  exp4_lampad: { id: 'exp4_lampad', sheetId: 'bestiary-exp4-fey-courts', col: 1, row: 1, label: 'Lampad' },
  exp4_naiad_queen: { id: 'exp4_naiad_queen', sheetId: 'bestiary-exp4-fey-courts', col: 2, row: 1, label: 'Naiad Queen' },
  exp4_dryad_queen: { id: 'exp4_dryad_queen', sheetId: 'bestiary-exp4-fey-courts', col: 3, row: 1, label: 'Dryad Queen' },
  // bestiary-exp4-fey-folklore
  exp4_dvorovoi: { id: 'exp4_dvorovoi', sheetId: 'bestiary-exp4-fey-folklore', col: 0, row: 0, label: 'Dvorovoi' },
  exp4_ovinnik: { id: 'exp4_ovinnik', sheetId: 'bestiary-exp4-fey-folklore', col: 1, row: 0, label: 'Ovinnik' },
  exp4_haniver: { id: 'exp4_haniver', sheetId: 'bestiary-exp4-fey-folklore', col: 2, row: 0, label: 'Haniver' },
  exp4_hesperid: { id: 'exp4_hesperid', sheetId: 'bestiary-exp4-fey-folklore', col: 3, row: 0, label: 'Hesperid' },
  exp4_larabay: { id: 'exp4_larabay', sheetId: 'bestiary-exp4-fey-folklore', col: 0, row: 1, label: 'Larabay' },
  exp4_gimmerling: { id: 'exp4_gimmerling', sheetId: 'bestiary-exp4-fey-folklore', col: 1, row: 1, label: 'Gimmerling' },
  exp4_millindemalion: { id: 'exp4_millindemalion', sheetId: 'bestiary-exp4-fey-folklore', col: 2, row: 1, label: 'Millindemalion' },
  exp4_marrmora: { id: 'exp4_marrmora', sheetId: 'bestiary-exp4-fey-folklore', col: 3, row: 1, label: 'Marrmora' },
  // bestiary-exp4-elementals-spirits
  exp4_fire_wisp: { id: 'exp4_fire_wisp', sheetId: 'bestiary-exp4-elementals-spirits', col: 0, row: 0, label: 'Fire Wisp' },
  exp4_water_wisp: { id: 'exp4_water_wisp', sheetId: 'bestiary-exp4-elementals-spirits', col: 1, row: 0, label: 'Water Wisp' },
  exp4_munsahir: { id: 'exp4_munsahir', sheetId: 'bestiary-exp4-elementals-spirits', col: 2, row: 0, label: 'Munsahir' },
  exp4_filth_fire: { id: 'exp4_filth_fire', sheetId: 'bestiary-exp4-elementals-spirits', col: 3, row: 0, label: 'Filth Fire' },
  exp4_mist_stalker: { id: 'exp4_mist_stalker', sheetId: 'bestiary-exp4-elementals-spirits', col: 0, row: 1, label: 'Mist Stalker' },
  exp4_jaathoom: { id: 'exp4_jaathoom', sheetId: 'bestiary-exp4-elementals-spirits', col: 1, row: 1, label: 'Jaathoom' },
  exp4_sand_sentry: { id: 'exp4_sand_sentry', sheetId: 'bestiary-exp4-elementals-spirits', col: 2, row: 1, label: 'Sand Sentry' },
  exp4_smoke_creeper: { id: 'exp4_smoke_creeper', sheetId: 'bestiary-exp4-elementals-spirits', col: 3, row: 1, label: 'Smoke Creeper' },
  // bestiary-exp4-primordials-genies
  exp4_jabali: { id: 'exp4_jabali', sheetId: 'bestiary-exp4-primordials-genies', col: 0, row: 0, label: 'Jabali' },
  exp4_phade: { id: 'exp4_phade', sheetId: 'bestiary-exp4-primordials-genies', col: 1, row: 0, label: 'Phade' },
  exp4_faydhaan: { id: 'exp4_faydhaan', sheetId: 'bestiary-exp4-primordials-genies', col: 2, row: 0, label: 'Faydhaan' },
  exp4_stone_mauler: { id: 'exp4_stone_mauler', sheetId: 'bestiary-exp4-primordials-genies', col: 3, row: 0, label: 'Stone Mauler' },
  exp4_anguished_flame: { id: 'exp4_anguished_flame', sheetId: 'bestiary-exp4-primordials-genies', col: 0, row: 1, label: 'Anguished Flame' },
  exp4_firewyrm: { id: 'exp4_firewyrm', sheetId: 'bestiary-exp4-primordials-genies', col: 1, row: 1, label: 'Firewyrm' },
  exp4_ambush_copse: { id: 'exp4_ambush_copse', sheetId: 'bestiary-exp4-primordials-genies', col: 2, row: 1, label: 'Ambush Copse' },
  exp4_terra_carver: { id: 'exp4_terra_carver', sheetId: 'bestiary-exp4-primordials-genies', col: 3, row: 1, label: 'Terra Carver' },
  // bestiary-exp4-plants-oozes
  exp4_root_leshy_groundskeeper: { id: 'exp4_root_leshy_groundskeeper', sheetId: 'bestiary-exp4-plants-oozes', col: 0, row: 0, label: 'Root Leshy Groundskeeper' },
  exp4_tumbleweed_leshy_courier: { id: 'exp4_tumbleweed_leshy_courier', sheetId: 'bestiary-exp4-plants-oozes', col: 1, row: 0, label: 'Tumbleweed Leshy Courier' },
  exp4_gourd_leshy_witch: { id: 'exp4_gourd_leshy_witch', sheetId: 'bestiary-exp4-plants-oozes', col: 2, row: 0, label: 'Gourd Leshy Witch' },
  exp4_tiger_topiary: { id: 'exp4_tiger_topiary', sheetId: 'bestiary-exp4-plants-oozes', col: 3, row: 0, label: 'Tiger Topiary' },
  exp4_drainberry_bush: { id: 'exp4_drainberry_bush', sheetId: 'bestiary-exp4-plants-oozes', col: 0, row: 1, label: 'Drainberry Bush' },
  exp4_tomb_jelly: { id: 'exp4_tomb_jelly', sheetId: 'bestiary-exp4-plants-oozes', col: 1, row: 1, label: 'Tomb Jelly' },
  exp4_slithering_pit: { id: 'exp4_slithering_pit', sheetId: 'bestiary-exp4-plants-oozes', col: 2, row: 1, label: 'Slithering Pit' },
  exp4_green_man: { id: 'exp4_green_man', sheetId: 'bestiary-exp4-plants-oozes', col: 3, row: 1, label: 'Green Man' },
  // bestiary-exp4-fiends-lower
  exp4_ort: { id: 'exp4_ort', sheetId: 'bestiary-exp4-fiends-lower', col: 0, row: 0, label: 'Ort' },
  exp4_augur: { id: 'exp4_augur', sheetId: 'bestiary-exp4-fiends-lower', col: 1, row: 0, label: 'Augur' },
  exp4_ostovite: { id: 'exp4_ostovite', sheetId: 'bestiary-exp4-fiends-lower', col: 2, row: 0, label: 'Ostovite' },
  exp4_pusk: { id: 'exp4_pusk', sheetId: 'bestiary-exp4-fiends-lower', col: 3, row: 0, label: 'Pusk' },
  exp4_ostiarius: { id: 'exp4_ostiarius', sheetId: 'bestiary-exp4-fiends-lower', col: 0, row: 1, label: 'Ostiarius' },
  exp4_vloriak: { id: 'exp4_vloriak', sheetId: 'bestiary-exp4-fiends-lower', col: 1, row: 1, label: 'Vloriak' },
  exp4_wihsaak: { id: 'exp4_wihsaak', sheetId: 'bestiary-exp4-fiends-lower', col: 2, row: 1, label: 'Wihsaak' },
  exp4_levaloch: { id: 'exp4_levaloch', sheetId: 'bestiary-exp4-fiends-lower', col: 3, row: 1, label: 'Levaloch' },
  // bestiary-exp4-celestials-monitors
  exp4_zoaem: { id: 'exp4_zoaem', sheetId: 'bestiary-exp4-celestials-monitors', col: 0, row: 0, label: 'Zoaem' },
  exp4_stone_lion_cub: { id: 'exp4_stone_lion_cub', sheetId: 'bestiary-exp4-celestials-monitors', col: 1, row: 0, label: 'Stone Lion Cub' },
  exp4_qarna: { id: 'exp4_qarna', sheetId: 'bestiary-exp4-celestials-monitors', col: 2, row: 0, label: 'Qarna' },
  exp4_gnokesh: { id: 'exp4_gnokesh', sheetId: 'bestiary-exp4-celestials-monitors', col: 3, row: 0, label: 'Gnokesh' },
  exp4_yamah: { id: 'exp4_yamah', sheetId: 'bestiary-exp4-celestials-monitors', col: 0, row: 1, label: 'Yamah' },
  exp4_aesra: { id: 'exp4_aesra', sheetId: 'bestiary-exp4-celestials-monitors', col: 1, row: 1, label: 'Aesra' },
  exp4_kanya: { id: 'exp4_kanya', sheetId: 'bestiary-exp4-celestials-monitors', col: 2, row: 1, label: 'Kanya' },
  exp4_rekhep: { id: 'exp4_rekhep', sheetId: 'bestiary-exp4-celestials-monitors', col: 3, row: 1, label: 'Rekhep' },
  // bestiary-exp4-aberrations-beasts
  exp4_carbuncle: { id: 'exp4_carbuncle', sheetId: 'bestiary-exp4-aberrations-beasts', col: 0, row: 0, label: 'Carbuncle' },
  exp4_pipefox: { id: 'exp4_pipefox', sheetId: 'bestiary-exp4-aberrations-beasts', col: 1, row: 0, label: 'Pipefox' },
  exp4_winged_chupacabra: { id: 'exp4_winged_chupacabra', sheetId: 'bestiary-exp4-aberrations-beasts', col: 2, row: 0, label: 'Winged Chupacabra' },
  exp4_poracha: { id: 'exp4_poracha', sheetId: 'bestiary-exp4-aberrations-beasts', col: 3, row: 0, label: 'Poracha' },
  exp4_ether_spider: { id: 'exp4_ether_spider', sheetId: 'bestiary-exp4-aberrations-beasts', col: 0, row: 1, label: 'Ether Spider' },
  exp4_grodair: { id: 'exp4_grodair', sheetId: 'bestiary-exp4-aberrations-beasts', col: 1, row: 1, label: 'Grodair' },
  exp4_divoynik: { id: 'exp4_divoynik', sheetId: 'bestiary-exp4-aberrations-beasts', col: 2, row: 1, label: 'Divoynik' },
  exp4_larval_ofalth: { id: 'exp4_larval_ofalth', sheetId: 'bestiary-exp4-aberrations-beasts', col: 3, row: 1, label: 'Larval Ofalth' },
  // bestiary-exp4-mythic-monsters
  exp4_quetz_coatl: { id: 'exp4_quetz_coatl', sheetId: 'bestiary-exp4-mythic-monsters', col: 0, row: 0, label: 'Quetz Coatl' },
  exp4_xiuh_coatl: { id: 'exp4_xiuh_coatl', sheetId: 'bestiary-exp4-mythic-monsters', col: 1, row: 0, label: 'Xiuh Coatl' },
  exp4_feathered_bear: { id: 'exp4_feathered_bear', sheetId: 'bestiary-exp4-mythic-monsters', col: 2, row: 0, label: 'Feathered Bear' },
  exp4_cauthooj: { id: 'exp4_cauthooj', sheetId: 'bestiary-exp4-mythic-monsters', col: 3, row: 0, label: 'Cauthooj' },
  exp4_hadrinnex: { id: 'exp4_hadrinnex', sheetId: 'bestiary-exp4-mythic-monsters', col: 0, row: 1, label: 'Hadrinnex' },
  exp4_jah_tohl: { id: 'exp4_jah_tohl', sheetId: 'bestiary-exp4-mythic-monsters', col: 1, row: 1, label: 'Jah-Tohl' },
  exp4_noxious_needler: { id: 'exp4_noxious_needler', sheetId: 'bestiary-exp4-mythic-monsters', col: 2, row: 1, label: 'Noxious Needler' },
  exp4_clay_effigy: { id: 'exp4_clay_effigy', sheetId: 'bestiary-exp4-mythic-monsters', col: 3, row: 1, label: 'Clay Effigy' },
  // bestiary-exp5-goblinoids-raiders
  exp5_goblin_commando: { id: 'exp5_goblin_commando', sheetId: 'bestiary-exp5-goblinoids-raiders', col: 0, row: 0, label: 'Goblin Commando' },
  exp5_goblin_war_chanter: { id: 'exp5_goblin_war_chanter', sheetId: 'bestiary-exp5-goblinoids-raiders', col: 1, row: 0, label: 'Goblin War Chanter' },
  exp5_hobgoblin_soldier: { id: 'exp5_hobgoblin_soldier', sheetId: 'bestiary-exp5-goblinoids-raiders', col: 2, row: 0, label: 'Hobgoblin Soldier' },
  exp5_orc_commander: { id: 'exp5_orc_commander', sheetId: 'bestiary-exp5-goblinoids-raiders', col: 3, row: 0, label: 'Orc Commander' },
  exp5_kholo_hunter: { id: 'exp5_kholo_hunter', sheetId: 'bestiary-exp5-goblinoids-raiders', col: 0, row: 1, label: 'Kholo Hunter' },
  exp5_kholo_bonekeeper: { id: 'exp5_kholo_bonekeeper', sheetId: 'bestiary-exp5-goblinoids-raiders', col: 1, row: 1, label: 'Kholo Bonekeeper' },
  exp5_xulgath_warrior: { id: 'exp5_xulgath_warrior', sheetId: 'bestiary-exp5-goblinoids-raiders', col: 2, row: 1, label: 'Xulgath Warrior' },
  exp5_xulgath_leader: { id: 'exp5_xulgath_leader', sheetId: 'bestiary-exp5-goblinoids-raiders', col: 3, row: 1, label: 'Xulgath Leader' },
  // bestiary-exp5-aquatic-swamp-folk
  exp5_lizardfolk_scout: { id: 'exp5_lizardfolk_scout', sheetId: 'bestiary-exp5-aquatic-swamp-folk', col: 0, row: 0, label: 'Lizardfolk Scout' },
  exp5_lizardfolk_stargazer: { id: 'exp5_lizardfolk_stargazer', sheetId: 'bestiary-exp5-aquatic-swamp-folk', col: 1, row: 0, label: 'Lizardfolk Stargazer' },
  exp5_merfolk_warrior: { id: 'exp5_merfolk_warrior', sheetId: 'bestiary-exp5-aquatic-swamp-folk', col: 2, row: 0, label: 'Merfolk Warrior' },
  exp5_merfolk_wavecaller: { id: 'exp5_merfolk_wavecaller', sheetId: 'bestiary-exp5-aquatic-swamp-folk', col: 3, row: 0, label: 'Merfolk Wavecaller' },
  exp5_boggard_warrior: { id: 'exp5_boggard_warrior', sheetId: 'bestiary-exp5-aquatic-swamp-folk', col: 0, row: 1, label: 'Boggard Warrior' },
  exp5_boggard_swampseer: { id: 'exp5_boggard_swampseer', sheetId: 'bestiary-exp5-aquatic-swamp-folk', col: 1, row: 1, label: 'Boggard Swampseer' },
  exp5_athamaru_hunter: { id: 'exp5_athamaru_hunter', sheetId: 'bestiary-exp5-aquatic-swamp-folk', col: 2, row: 1, label: 'Athamaru Hunter' },
  exp5_nagaji_soldier: { id: 'exp5_nagaji_soldier', sheetId: 'bestiary-exp5-aquatic-swamp-folk', col: 3, row: 1, label: 'Nagaji Soldier' },
  // bestiary-exp5-ancestry-champions
  exp5_gnome_bard: { id: 'exp5_gnome_bard', sheetId: 'bestiary-exp5-ancestry-champions', col: 0, row: 0, label: 'Gnome Bard' },
  exp5_umbral_gnome_scout: { id: 'exp5_umbral_gnome_scout', sheetId: 'bestiary-exp5-ancestry-champions', col: 1, row: 0, label: 'Umbral Gnome Scout' },
  exp5_tanuki_village_hero: { id: 'exp5_tanuki_village_hero', sheetId: 'bestiary-exp5-ancestry-champions', col: 2, row: 0, label: 'Tanuki Village Hero' },
  exp5_vanara_disciple: { id: 'exp5_vanara_disciple', sheetId: 'bestiary-exp5-ancestry-champions', col: 3, row: 0, label: 'Vanara Disciple' },
  exp5_kitsune_trickster: { id: 'exp5_kitsune_trickster', sheetId: 'bestiary-exp5-ancestry-champions', col: 0, row: 1, label: 'Kitsune Trickster' },
  exp5_strix_kinmate: { id: 'exp5_strix_kinmate', sheetId: 'bestiary-exp5-ancestry-champions', col: 1, row: 1, label: 'Strix Kinmate' },
  exp5_wayang_whisperblade: { id: 'exp5_wayang_whisperblade', sheetId: 'bestiary-exp5-ancestry-champions', col: 2, row: 1, label: 'Wayang Whisperblade' },
  exp5_vishkanya_infiltrator: { id: 'exp5_vishkanya_infiltrator', sheetId: 'bestiary-exp5-ancestry-champions', col: 3, row: 1, label: 'Vishkanya Infiltrator' },
  // bestiary-exp5-planar-underdark-folk
  exp5_grioth_scout: { id: 'exp5_grioth_scout', sheetId: 'bestiary-exp5-planar-underdark-folk', col: 0, row: 0, label: 'Grioth Scout' },
  exp5_morlock_tinkerer: { id: 'exp5_morlock_tinkerer', sheetId: 'bestiary-exp5-planar-underdark-folk', col: 1, row: 0, label: 'Morlock Tinkerer' },
  exp5_munavri_spellblade: { id: 'exp5_munavri_spellblade', sheetId: 'bestiary-exp5-planar-underdark-folk', col: 2, row: 0, label: 'Munavri Spellblade' },
  exp5_urdefhan_warrior: { id: 'exp5_urdefhan_warrior', sheetId: 'bestiary-exp5-planar-underdark-folk', col: 3, row: 0, label: 'Urdefhan Warrior' },
  exp5_changeling_exile: { id: 'exp5_changeling_exile', sheetId: 'bestiary-exp5-planar-underdark-folk', col: 0, row: 1, label: 'Changeling Exile' },
  exp5_dragonblood_occultist: { id: 'exp5_dragonblood_occultist', sheetId: 'bestiary-exp5-planar-underdark-folk', col: 1, row: 1, label: 'Dragonblood Occultist' },
  exp5_ganzi_martial_artist: { id: 'exp5_ganzi_martial_artist', sheetId: 'bestiary-exp5-planar-underdark-folk', col: 2, row: 1, label: 'Ganzi Martial Artist' },
  exp5_aphorite_sharpshooter: { id: 'exp5_aphorite_sharpshooter', sheetId: 'bestiary-exp5-planar-underdark-folk', col: 3, row: 1, label: 'Aphorite Sharpshooter' },
  // bestiary-exp5-npc-townsfolk
  exp5_commoner: { id: 'exp5_commoner', sheetId: 'bestiary-exp5-npc-townsfolk', col: 0, row: 0, label: 'Commoner' },
  exp5_farmer: { id: 'exp5_farmer', sheetId: 'bestiary-exp5-npc-townsfolk', col: 1, row: 0, label: 'Farmer' },
  exp5_fisher: { id: 'exp5_fisher', sheetId: 'bestiary-exp5-npc-townsfolk', col: 2, row: 0, label: 'Fisher' },
  exp5_miner: { id: 'exp5_miner', sheetId: 'bestiary-exp5-npc-townsfolk', col: 3, row: 0, label: 'Miner' },
  exp5_dwarf_smith: { id: 'exp5_dwarf_smith', sheetId: 'bestiary-exp5-npc-townsfolk', col: 0, row: 1, label: 'Dwarf Smith' },
  exp5_halfling_head_chef: { id: 'exp5_halfling_head_chef', sheetId: 'bestiary-exp5-npc-townsfolk', col: 1, row: 1, label: 'Halfling Head Chef' },
  exp5_servant: { id: 'exp5_servant', sheetId: 'bestiary-exp5-npc-townsfolk', col: 2, row: 1, label: 'Servant' },
  exp5_messenger: { id: 'exp5_messenger', sheetId: 'bestiary-exp5-npc-townsfolk', col: 3, row: 1, label: 'Messenger' },
  // bestiary-exp5-npc-scholars-sages
  exp5_apprentice: { id: 'exp5_apprentice', sheetId: 'bestiary-exp5-npc-scholars-sages', col: 0, row: 0, label: 'Apprentice' },
  exp5_teacher: { id: 'exp5_teacher', sheetId: 'bestiary-exp5-npc-scholars-sages', col: 1, row: 0, label: 'Teacher' },
  exp5_astronomer: { id: 'exp5_astronomer', sheetId: 'bestiary-exp5-npc-scholars-sages', col: 2, row: 0, label: 'Astronomer' },
  exp5_natural_scientist: { id: 'exp5_natural_scientist', sheetId: 'bestiary-exp5-npc-scholars-sages', col: 3, row: 0, label: 'Natural Scientist' },
  exp5_chronicler: { id: 'exp5_chronicler', sheetId: 'bestiary-exp5-npc-scholars-sages', col: 0, row: 1, label: 'Chronicler' },
  exp5_avuncular_professor: { id: 'exp5_avuncular_professor', sheetId: 'bestiary-exp5-npc-scholars-sages', col: 1, row: 1, label: 'Avuncular Professor' },
  exp5_sage: { id: 'exp5_sage', sheetId: 'bestiary-exp5-npc-scholars-sages', col: 2, row: 1, label: 'Sage' },
  exp5_globetrotting_scholar: { id: 'exp5_globetrotting_scholar', sheetId: 'bestiary-exp5-npc-scholars-sages', col: 3, row: 1, label: 'Globetrotting Scholar' },
  // bestiary-exp5-npc-nobles-officials
  exp5_barrister: { id: 'exp5_barrister', sheetId: 'bestiary-exp5-npc-nobles-officials', col: 0, row: 0, label: 'Barrister' },
  exp5_tax_collector: { id: 'exp5_tax_collector', sheetId: 'bestiary-exp5-npc-nobles-officials', col: 1, row: 0, label: 'Tax Collector' },
  exp5_envoy: { id: 'exp5_envoy', sheetId: 'bestiary-exp5-npc-nobles-officials', col: 2, row: 0, label: 'Envoy' },
  exp5_prime_minister: { id: 'exp5_prime_minister', sheetId: 'bestiary-exp5-npc-nobles-officials', col: 3, row: 0, label: 'Prime Minister' },
  exp5_noble: { id: 'exp5_noble', sheetId: 'bestiary-exp5-npc-nobles-officials', col: 0, row: 1, label: 'Noble' },
  exp5_advisor: { id: 'exp5_advisor', sheetId: 'bestiary-exp5-npc-nobles-officials', col: 1, row: 1, label: 'Advisor' },
  exp5_veteran_noble: { id: 'exp5_veteran_noble', sheetId: 'bestiary-exp5-npc-nobles-officials', col: 2, row: 1, label: 'Veteran Noble' },
  exp5_inspector: { id: 'exp5_inspector', sheetId: 'bestiary-exp5-npc-nobles-officials', col: 3, row: 1, label: 'Inspector' },
  // bestiary-exp5-npc-soldiers-knights
  exp5_infantry_soldier: { id: 'exp5_infantry_soldier', sheetId: 'bestiary-exp5-npc-soldiers-knights', col: 0, row: 0, label: 'Infantry Soldier' },
  exp5_musketeer: { id: 'exp5_musketeer', sheetId: 'bestiary-exp5-npc-soldiers-knights', col: 1, row: 0, label: 'Musketeer' },
  exp5_artillerist: { id: 'exp5_artillerist', sheetId: 'bestiary-exp5-npc-soldiers-knights', col: 2, row: 0, label: 'Artillerist' },
  exp5_standard_bearer: { id: 'exp5_standard_bearer', sheetId: 'bestiary-exp5-npc-soldiers-knights', col: 3, row: 0, label: 'Standard Bearer' },
  exp5_equestrian_constable: { id: 'exp5_equestrian_constable', sheetId: 'bestiary-exp5-npc-soldiers-knights', col: 0, row: 1, label: 'Equestrian Constable' },
  exp5_knight: { id: 'exp5_knight', sheetId: 'bestiary-exp5-npc-soldiers-knights', col: 1, row: 1, label: 'Knight' },
  exp5_drill_sergeant: { id: 'exp5_drill_sergeant', sheetId: 'bestiary-exp5-npc-soldiers-knights', col: 2, row: 1, label: 'Drill Sergeant' },
  exp5_dwarf_general: { id: 'exp5_dwarf_general', sheetId: 'bestiary-exp5-npc-soldiers-knights', col: 3, row: 1, label: 'Dwarf General' },
  // bestiary-exp5-npc-wilderness-mariners
  exp5_forager: { id: 'exp5_forager', sheetId: 'bestiary-exp5-npc-wilderness-mariners', col: 0, row: 0, label: 'Forager' },
  exp5_rigger: { id: 'exp5_rigger', sheetId: 'bestiary-exp5-npc-wilderness-mariners', col: 1, row: 0, label: 'Rigger' },
  exp5_navigator: { id: 'exp5_navigator', sheetId: 'bestiary-exp5-npc-wilderness-mariners', col: 2, row: 0, label: 'Navigator' },
  exp5_diver: { id: 'exp5_diver', sheetId: 'bestiary-exp5-npc-wilderness-mariners', col: 3, row: 0, label: 'Diver' },
  exp5_harbormaster: { id: 'exp5_harbormaster', sheetId: 'bestiary-exp5-npc-wilderness-mariners', col: 0, row: 1, label: 'Harbormaster' },
  exp5_tracker: { id: 'exp5_tracker', sheetId: 'bestiary-exp5-npc-wilderness-mariners', col: 1, row: 1, label: 'Tracker' },
  exp5_guide: { id: 'exp5_guide', sheetId: 'bestiary-exp5-npc-wilderness-mariners', col: 2, row: 1, label: 'Guide' },
  exp5_mountaineer: { id: 'exp5_mountaineer', sheetId: 'bestiary-exp5-npc-wilderness-mariners', col: 3, row: 1, label: 'Mountaineer' },
  // bestiary-exp5-npc-entertainers-crafts
  exp5_street_musician: { id: 'exp5_street_musician', sheetId: 'bestiary-exp5-npc-entertainers-crafts', col: 0, row: 0, label: 'Street Musician' },
  exp5_juggler: { id: 'exp5_juggler', sheetId: 'bestiary-exp5-npc-entertainers-crafts', col: 1, row: 0, label: 'Juggler' },
  exp5_troubadour: { id: 'exp5_troubadour', sheetId: 'bestiary-exp5-npc-entertainers-crafts', col: 2, row: 0, label: 'Troubadour' },
  exp5_traveling_actor: { id: 'exp5_traveling_actor', sheetId: 'bestiary-exp5-npc-entertainers-crafts', col: 3, row: 0, label: 'Traveling Actor' },
  exp5_toymaker: { id: 'exp5_toymaker', sheetId: 'bestiary-exp5-npc-entertainers-crafts', col: 0, row: 1, label: 'Toymaker' },
  exp5_puppeteer: { id: 'exp5_puppeteer', sheetId: 'bestiary-exp5-npc-entertainers-crafts', col: 1, row: 1, label: 'Puppeteer' },
  exp5_tengu_bladesmith: { id: 'exp5_tengu_bladesmith', sheetId: 'bestiary-exp5-npc-entertainers-crafts', col: 2, row: 1, label: 'Tengu Bladesmith' },
  exp5_court_jester: { id: 'exp5_court_jester', sheetId: 'bestiary-exp5-npc-entertainers-crafts', col: 3, row: 1, label: 'Court Jester' },
  // bestiary-exp5-npc-clergy-healers
  exp5_surgeon: { id: 'exp5_surgeon', sheetId: 'bestiary-exp5-npc-clergy-healers', col: 0, row: 0, label: 'Surgeon' },
  exp5_plague_doctor: { id: 'exp5_plague_doctor', sheetId: 'bestiary-exp5-npc-clergy-healers', col: 1, row: 0, label: 'Plague Doctor' },
  exp5_spirit_priest: { id: 'exp5_spirit_priest', sheetId: 'bestiary-exp5-npc-clergy-healers', col: 2, row: 0, label: 'Spirit Priest' },
  exp5_priest_of_sarenrae: { id: 'exp5_priest_of_sarenrae', sheetId: 'bestiary-exp5-npc-clergy-healers', col: 3, row: 0, label: 'Priest of Sarenrae' },
  exp5_champion_of_shelyn: { id: 'exp5_champion_of_shelyn', sheetId: 'bestiary-exp5-npc-clergy-healers', col: 0, row: 1, label: 'Champion of Shelyn' },
  exp5_high_priest_of_pharasma: { id: 'exp5_high_priest_of_pharasma', sheetId: 'bestiary-exp5-npc-clergy-healers', col: 1, row: 1, label: 'High Priest of Pharasma' },
  exp5_traveling_priest_of_desna: { id: 'exp5_traveling_priest_of_desna', sheetId: 'bestiary-exp5-npc-clergy-healers', col: 2, row: 1, label: 'Traveling Priest of Desna' },
  exp5_deific_champion_of_iomedae: { id: 'exp5_deific_champion_of_iomedae', sheetId: 'bestiary-exp5-npc-clergy-healers', col: 3, row: 1, label: 'Deific Champion of Iomedae' },
  // bestiary-exp5-npc-adventurers-rogues
  exp5_burglar: { id: 'exp5_burglar', sheetId: 'bestiary-exp5-npc-adventurers-rogues', col: 0, row: 0, label: 'Burglar' },
  exp5_spy: { id: 'exp5_spy', sheetId: 'bestiary-exp5-npc-adventurers-rogues', col: 1, row: 0, label: 'Spy' },
  exp5_master_of_disguise: { id: 'exp5_master_of_disguise', sheetId: 'bestiary-exp5-npc-adventurers-rogues', col: 2, row: 0, label: 'Master of Disguise' },
  exp5_mage_for_hire: { id: 'exp5_mage_for_hire', sheetId: 'bestiary-exp5-npc-adventurers-rogues', col: 3, row: 0, label: 'Mage for Hire' },
  exp5_monster_hunter: { id: 'exp5_monster_hunter', sheetId: 'bestiary-exp5-npc-adventurers-rogues', col: 0, row: 1, label: 'Monster Hunter' },
  exp5_tomb_raider: { id: 'exp5_tomb_raider', sheetId: 'bestiary-exp5-npc-adventurers-rogues', col: 1, row: 1, label: 'Tomb Raider' },
  exp5_martial_student: { id: 'exp5_martial_student', sheetId: 'bestiary-exp5-npc-adventurers-rogues', col: 2, row: 1, label: 'Martial Student' },
  exp5_black_belt: { id: 'exp5_black_belt', sheetId: 'bestiary-exp5-npc-adventurers-rogues', col: 3, row: 1, label: 'Black Belt' },
  // bestiary-exp6-hags-covens
  exp6_sweet_hag: { id: 'exp6_sweet_hag', sheetId: 'bestiary-exp6-hags-covens', col: 0, row: 0, label: 'Sweet Hag' },
  exp6_storm_hag: { id: 'exp6_storm_hag', sheetId: 'bestiary-exp6-hags-covens', col: 1, row: 0, label: 'Storm Hag' },
  exp6_iron_hag: { id: 'exp6_iron_hag', sheetId: 'bestiary-exp6-hags-covens', col: 2, row: 0, label: 'Iron Hag' },
  exp6_winter_hag: { id: 'exp6_winter_hag', sheetId: 'bestiary-exp6-hags-covens', col: 3, row: 0, label: 'Winter Hag' },
  exp6_cuckoo_hag: { id: 'exp6_cuckoo_hag', sheetId: 'bestiary-exp6-hags-covens', col: 0, row: 1, label: 'Cuckoo Hag' },
  exp6_moon_hag: { id: 'exp6_moon_hag', sheetId: 'bestiary-exp6-hags-covens', col: 1, row: 1, label: 'Moon Hag' },
  exp6_jorogumo: { id: 'exp6_jorogumo', sheetId: 'bestiary-exp6-hags-covens', col: 2, row: 1, label: 'Jorogumo' },
  exp6_grendel: { id: 'exp6_grendel', sheetId: 'bestiary-exp6-hags-covens', col: 3, row: 1, label: 'Grendel' },
  // bestiary-exp6-underdark-folk
  exp6_hryngar_bombardier: { id: 'exp6_hryngar_bombardier', sheetId: 'bestiary-exp6-underdark-folk', col: 0, row: 0, label: 'Hryngar Bombardier' },
  exp6_hryngar_taskmaster: { id: 'exp6_hryngar_taskmaster', sheetId: 'bestiary-exp6-underdark-folk', col: 1, row: 0, label: 'Hryngar Taskmaster' },
  exp6_caligni_skulker: { id: 'exp6_caligni_skulker', sheetId: 'bestiary-exp6-underdark-folk', col: 2, row: 0, label: 'Caligni Skulker' },
  exp6_caligni_hunter: { id: 'exp6_caligni_hunter', sheetId: 'bestiary-exp6-underdark-folk', col: 3, row: 0, label: 'Caligni Hunter' },
  exp6_caligni_vanguard: { id: 'exp6_caligni_vanguard', sheetId: 'bestiary-exp6-underdark-folk', col: 0, row: 1, label: 'Caligni Vanguard' },
  exp6_caligni_caller: { id: 'exp6_caligni_caller', sheetId: 'bestiary-exp6-underdark-folk', col: 1, row: 1, label: 'Caligni Caller' },
  exp6_umbral_gnome_warrior: { id: 'exp6_umbral_gnome_warrior', sheetId: 'bestiary-exp6-underdark-folk', col: 2, row: 1, label: 'Umbral Gnome Warrior' },
  exp6_umbral_gnome_rockwarden: { id: 'exp6_umbral_gnome_rockwarden', sheetId: 'bestiary-exp6-underdark-folk', col: 3, row: 1, label: 'Umbral Gnome Rockwarden' },
  // bestiary-exp6-serpents-raiders
  exp6_aapoph_serpentfolk: { id: 'exp6_aapoph_serpentfolk', sheetId: 'bestiary-exp6-serpents-raiders', col: 0, row: 0, label: 'Aapoph Serpentfolk' },
  exp6_aapoph_granitescale: { id: 'exp6_aapoph_granitescale', sheetId: 'bestiary-exp6-serpents-raiders', col: 1, row: 0, label: 'Aapoph Granitescale' },
  exp6_coil_spy: { id: 'exp6_coil_spy', sheetId: 'bestiary-exp6-serpents-raiders', col: 2, row: 0, label: 'Coil Spy' },
  exp6_xulgath_skulker: { id: 'exp6_xulgath_skulker', sheetId: 'bestiary-exp6-serpents-raiders', col: 3, row: 0, label: 'Xulgath Skulker' },
  exp6_hobgoblin_archer: { id: 'exp6_hobgoblin_archer', sheetId: 'bestiary-exp6-serpents-raiders', col: 0, row: 1, label: 'Hobgoblin Archer' },
  exp6_kholo_sergeant: { id: 'exp6_kholo_sergeant', sheetId: 'bestiary-exp6-serpents-raiders', col: 1, row: 1, label: 'Kholo Sergeant' },
  exp6_dero_magister: { id: 'exp6_dero_magister', sheetId: 'bestiary-exp6-serpents-raiders', col: 2, row: 1, label: 'Dero Magister' },
  exp6_ratfolk_grenadier: { id: 'exp6_ratfolk_grenadier', sheetId: 'bestiary-exp6-serpents-raiders', col: 3, row: 1, label: 'Ratfolk Grenadier' },
  // bestiary-exp6-exotic-kin
  exp6_poppet_attendant: { id: 'exp6_poppet_attendant', sheetId: 'bestiary-exp6-exotic-kin', col: 0, row: 0, label: 'Poppet Attendant' },
  exp6_samsaran_anchorite: { id: 'exp6_samsaran_anchorite', sheetId: 'bestiary-exp6-exotic-kin', col: 1, row: 0, label: 'Samsaran Anchorite' },
  exp6_aiuvarin_elementalist: { id: 'exp6_aiuvarin_elementalist', sheetId: 'bestiary-exp6-exotic-kin', col: 2, row: 0, label: 'Aiuvarin Elementalist' },
  exp6_dhampir_wizard: { id: 'exp6_dhampir_wizard', sheetId: 'bestiary-exp6-exotic-kin', col: 3, row: 0, label: 'Dhampir Wizard' },
  exp6_dromaar_mountaineer: { id: 'exp6_dromaar_mountaineer', sheetId: 'bestiary-exp6-exotic-kin', col: 0, row: 1, label: 'Dromaar Mountaineer' },
  exp6_jotunborn_sage: { id: 'exp6_jotunborn_sage', sheetId: 'bestiary-exp6-exotic-kin', col: 1, row: 1, label: 'Jotunborn Sage' },
  exp6_duskwalker_ghost_hunter: { id: 'exp6_duskwalker_ghost_hunter', sheetId: 'bestiary-exp6-exotic-kin', col: 2, row: 1, label: 'Duskwalker Ghost Hunter' },
  exp6_dwarf_stonecaster: { id: 'exp6_dwarf_stonecaster', sheetId: 'bestiary-exp6-exotic-kin', col: 3, row: 1, label: 'Dwarf Stonecaster' },
  // bestiary-exp6-planar-kin
  exp6_pitborn_adept: { id: 'exp6_pitborn_adept', sheetId: 'bestiary-exp6-planar-kin', col: 0, row: 0, label: 'Pitborn Adept' },
  exp6_sedacthy_marauder: { id: 'exp6_sedacthy_marauder', sheetId: 'bestiary-exp6-planar-kin', col: 1, row: 0, label: 'Sedacthy Marauder' },
  exp6_tripkee_rain_caller: { id: 'exp6_tripkee_rain_caller', sheetId: 'bestiary-exp6-planar-kin', col: 2, row: 0, label: 'Tripkee Rain-Caller' },
  exp6_lawbringer_warpriest: { id: 'exp6_lawbringer_warpriest', sheetId: 'bestiary-exp6-planar-kin', col: 3, row: 0, label: 'Lawbringer Warpriest' },
  exp6_sabosan: { id: 'exp6_sabosan', sheetId: 'bestiary-exp6-planar-kin', col: 0, row: 1, label: 'Sabosan' },
  exp6_yeti: { id: 'exp6_yeti', sheetId: 'bestiary-exp6-planar-kin', col: 1, row: 1, label: 'Yeti' },
  exp6_maftet_guardian: { id: 'exp6_maftet_guardian', sheetId: 'bestiary-exp6-planar-kin', col: 2, row: 1, label: 'Maftet Guardian' },
  exp6_witchwyrd: { id: 'exp6_witchwyrd', sheetId: 'bestiary-exp6-planar-kin', col: 3, row: 1, label: 'Witchwyrd' },
  // bestiary-exp6-mythic-folk
  exp6_jyoti: { id: 'exp6_jyoti', sheetId: 'bestiary-exp6-mythic-folk', col: 0, row: 0, label: 'Jyoti' },
  exp6_strix_aerialist: { id: 'exp6_strix_aerialist', sheetId: 'bestiary-exp6-mythic-folk', col: 1, row: 0, label: 'Strix Aerialist' },
  exp6_adlet: { id: 'exp6_adlet', sheetId: 'bestiary-exp6-mythic-folk', col: 2, row: 0, label: 'Adlet' },
  exp6_calikang: { id: 'exp6_calikang', sheetId: 'bestiary-exp6-mythic-folk', col: 3, row: 0, label: 'Calikang' },
  exp6_sumbreiva: { id: 'exp6_sumbreiva', sheetId: 'bestiary-exp6-mythic-folk', col: 0, row: 1, label: 'Sumbreiva' },
  exp6_aigamuxa: { id: 'exp6_aigamuxa', sheetId: 'bestiary-exp6-mythic-folk', col: 1, row: 1, label: 'Aigamuxa' },
  exp6_beetle_carapace: { id: 'exp6_beetle_carapace', sheetId: 'bestiary-exp6-mythic-folk', col: 2, row: 1, label: 'Beetle Carapace' },
  exp6_nemhaith: { id: 'exp6_nemhaith', sheetId: 'bestiary-exp6-mythic-folk', col: 3, row: 1, label: 'Nemhaith' },
  // bestiary-exp6-critters-swarms
  exp6_trilobite: { id: 'exp6_trilobite', sheetId: 'bestiary-exp6-critters-swarms', col: 0, row: 0, label: 'Trilobite' },
  exp6_dream_spider: { id: 'exp6_dream_spider', sheetId: 'bestiary-exp6-critters-swarms', col: 1, row: 0, label: 'Dream Spider' },
  exp6_giant_maggot: { id: 'exp6_giant_maggot', sheetId: 'bestiary-exp6-critters-swarms', col: 2, row: 0, label: 'Giant Maggot' },
  exp6_sea_snake: { id: 'exp6_sea_snake', sheetId: 'bestiary-exp6-critters-swarms', col: 3, row: 0, label: 'Sea Snake' },
  exp6_spear_frog: { id: 'exp6_spear_frog', sheetId: 'bestiary-exp6-critters-swarms', col: 0, row: 1, label: 'Spear Frog' },
  exp6_giant_fly: { id: 'exp6_giant_fly', sheetId: 'bestiary-exp6-critters-swarms', col: 1, row: 1, label: 'Giant Fly' },
  exp6_giant_dragonfly_nymph: { id: 'exp6_giant_dragonfly_nymph', sheetId: 'bestiary-exp6-critters-swarms', col: 2, row: 1, label: 'Giant Dragonfly Nymph' },
  exp6_trilobite_swarm: { id: 'exp6_trilobite_swarm', sheetId: 'bestiary-exp6-critters-swarms', col: 3, row: 1, label: 'Trilobite Swarm' },
  // bestiary-exp6-swarms-beasts
  exp6_brood_leech_swarm: { id: 'exp6_brood_leech_swarm', sheetId: 'bestiary-exp6-swarms-beasts', col: 0, row: 0, label: 'Brood Leech Swarm' },
  exp6_hermit_crab_swarm: { id: 'exp6_hermit_crab_swarm', sheetId: 'bestiary-exp6-swarms-beasts', col: 1, row: 0, label: 'Hermit Crab Swarm' },
  exp6_fire_jellyfish_swarm: { id: 'exp6_fire_jellyfish_swarm', sheetId: 'bestiary-exp6-swarms-beasts', col: 2, row: 0, label: 'Fire Jellyfish Swarm' },
  exp6_sportlebore_swarm: { id: 'exp6_sportlebore_swarm', sheetId: 'bestiary-exp6-swarms-beasts', col: 3, row: 0, label: 'Sportlebore Swarm' },
  exp6_karina: { id: 'exp6_karina', sheetId: 'bestiary-exp6-swarms-beasts', col: 0, row: 1, label: 'Karina' },
  exp6_witchwarg: { id: 'exp6_witchwarg', sheetId: 'bestiary-exp6-swarms-beasts', col: 1, row: 1, label: 'Witchwarg' },
  exp6_smaranava: { id: 'exp6_smaranava', sheetId: 'bestiary-exp6-swarms-beasts', col: 2, row: 1, label: 'Smaranava' },
  exp6_vicharamuni: { id: 'exp6_vicharamuni', sheetId: 'bestiary-exp6-swarms-beasts', col: 3, row: 1, label: 'Vicharamuni' },
  // bestiary-exp6-fiends-higher
  exp6_esipil: { id: 'exp6_esipil', sheetId: 'bestiary-exp6-fiends-higher', col: 0, row: 0, label: 'Esipil' },
  exp6_pairaka: { id: 'exp6_pairaka', sheetId: 'bestiary-exp6-fiends-higher', col: 1, row: 0, label: 'Pairaka' },
  exp6_kithangian: { id: 'exp6_kithangian', sheetId: 'bestiary-exp6-fiends-higher', col: 2, row: 0, label: 'Kithangian' },
  exp6_pakalchi: { id: 'exp6_pakalchi', sheetId: 'bestiary-exp6-fiends-higher', col: 3, row: 0, label: 'Pakalchi' },
  exp6_gongorinan: { id: 'exp6_gongorinan', sheetId: 'bestiary-exp6-fiends-higher', col: 0, row: 1, label: 'Gongorinan' },
  exp6_ferrugon: { id: 'exp6_ferrugon', sheetId: 'bestiary-exp6-fiends-higher', col: 1, row: 1, label: 'Ferrugon' },
  exp6_ayngavhaul: { id: 'exp6_ayngavhaul', sheetId: 'bestiary-exp6-fiends-higher', col: 2, row: 1, label: 'Ayngavhaul' },
  exp6_sepid: { id: 'exp6_sepid', sheetId: 'bestiary-exp6-fiends-higher', col: 3, row: 1, label: 'Sepid' },
  // bestiary-exp6-celestials-shadow
  exp6_raelis: { id: 'exp6_raelis', sheetId: 'bestiary-exp6-celestials-shadow', col: 0, row: 0, label: 'Raelis' },
  exp6_sramana: { id: 'exp6_sramana', sheetId: 'bestiary-exp6-celestials-shadow', col: 1, row: 0, label: 'Sramana' },
  exp6_zhuraita: { id: 'exp6_zhuraita', sheetId: 'bestiary-exp6-celestials-shadow', col: 2, row: 0, label: 'Zhuraita' },
  exp6_ninkonda: { id: 'exp6_ninkonda', sheetId: 'bestiary-exp6-celestials-shadow', col: 3, row: 0, label: 'Ninkonda' },
  exp6_shae: { id: 'exp6_shae', sheetId: 'bestiary-exp6-celestials-shadow', col: 0, row: 1, label: 'Shae' },
  exp6_owb: { id: 'exp6_owb', sheetId: 'bestiary-exp6-celestials-shadow', col: 1, row: 1, label: 'Owb' },
  exp6_brainchild: { id: 'exp6_brainchild', sheetId: 'bestiary-exp6-celestials-shadow', col: 2, row: 1, label: 'Brainchild' },
  exp6_sakugami: { id: 'exp6_sakugami', sheetId: 'bestiary-exp6-celestials-shadow', col: 3, row: 1, label: 'Sakugami' },
  // bestiary-exp6-aberrations-weird
  exp6_soulbound_homunculus: { id: 'exp6_soulbound_homunculus', sheetId: 'bestiary-exp6-aberrations-weird', col: 0, row: 0, label: 'Soulbound Homunculus' },
  exp6_gobmob_snake: { id: 'exp6_gobmob_snake', sheetId: 'bestiary-exp6-aberrations-weird', col: 1, row: 0, label: 'Gobmob Snake' },
  exp6_zecui: { id: 'exp6_zecui', sheetId: 'bestiary-exp6-aberrations-weird', col: 2, row: 0, label: 'Zecui' },
  exp6_dezullon: { id: 'exp6_dezullon', sheetId: 'bestiary-exp6-aberrations-weird', col: 3, row: 0, label: 'Dezullon' },
  exp6_ozthoom: { id: 'exp6_ozthoom', sheetId: 'bestiary-exp6-aberrations-weird', col: 0, row: 1, label: 'Ozthoom' },
  exp6_leydroth: { id: 'exp6_leydroth', sheetId: 'bestiary-exp6-aberrations-weird', col: 1, row: 1, label: 'Leydroth' },
  exp6_kongamato: { id: 'exp6_kongamato', sheetId: 'bestiary-exp6-aberrations-weird', col: 2, row: 1, label: 'Kongamato' },
  exp6_wyvern: { id: 'exp6_wyvern', sheetId: 'bestiary-exp6-aberrations-weird', col: 3, row: 1, label: 'Wyvern' },
  // bestiary-exp6-young-dragons
  exp6_resurrection_dragon_young: { id: 'exp6_resurrection_dragon_young', sheetId: 'bestiary-exp6-young-dragons', col: 0, row: 0, label: 'Resurrection Dragon (Young)' },
  exp6_despair_dragon_young: { id: 'exp6_despair_dragon_young', sheetId: 'bestiary-exp6-young-dragons', col: 1, row: 0, label: 'Despair Dragon (Young)' },
  exp6_phase_dragon_young: { id: 'exp6_phase_dragon_young', sheetId: 'bestiary-exp6-young-dragons', col: 2, row: 0, label: 'Phase Dragon (Young)' },
  exp6_rune_dragon_young: { id: 'exp6_rune_dragon_young', sheetId: 'bestiary-exp6-young-dragons', col: 3, row: 0, label: 'Rune Dragon (Young)' },
  exp6_requiem_dragon_young: { id: 'exp6_requiem_dragon_young', sheetId: 'bestiary-exp6-young-dragons', col: 0, row: 1, label: 'Requiem Dragon (Young)' },
  exp6_omen_dragon_adult: { id: 'exp6_omen_dragon_adult', sheetId: 'bestiary-exp6-young-dragons', col: 1, row: 1, label: 'Omen Dragon (Adult)' },
  exp6_whisper_dragon_adult: { id: 'exp6_whisper_dragon_adult', sheetId: 'bestiary-exp6-young-dragons', col: 2, row: 1, label: 'Whisper Dragon (Adult)' },
  exp6_conspirator_dragon_adult: { id: 'exp6_conspirator_dragon_adult', sheetId: 'bestiary-exp6-young-dragons', col: 3, row: 1, label: 'Conspirator Dragon (Adult)' },
  // bestiary-exp8-classic-critters
  exp8_eagle: { id: 'exp8_eagle', sheetId: 'bestiary-exp8-classic-critters', col: 0, row: 0, label: 'Eagle' },
  exp8_giant_gecko: { id: 'exp8_giant_gecko', sheetId: 'bestiary-exp8-classic-critters', col: 1, row: 0, label: 'Giant Gecko' },
  exp8_gourd_leshy: { id: 'exp8_gourd_leshy', sheetId: 'bestiary-exp8-classic-critters', col: 2, row: 0, label: 'Gourd Leshy' },
  exp8_goblin_pyro: { id: 'exp8_goblin_pyro', sheetId: 'bestiary-exp8-classic-critters', col: 3, row: 0, label: 'Goblin Pyro' },
  exp8_hippogriff: { id: 'exp8_hippogriff', sheetId: 'bestiary-exp8-classic-critters', col: 0, row: 1, label: 'Hippogriff' },
  exp8_vexgit: { id: 'exp8_vexgit', sheetId: 'bestiary-exp8-classic-critters', col: 1, row: 1, label: 'Vexgit' },
  exp8_wererat: { id: 'exp8_wererat', sheetId: 'bestiary-exp8-classic-critters', col: 2, row: 1, label: 'Wererat' },
  exp8_tengu_sneak: { id: 'exp8_tengu_sneak', sheetId: 'bestiary-exp8-classic-critters', col: 3, row: 1, label: 'Tengu Sneak' },
  // bestiary-exp8-classic-underdark
  exp8_hryngar_sharpshooter: { id: 'exp8_hryngar_sharpshooter', sheetId: 'bestiary-exp8-classic-underdark', col: 0, row: 0, label: 'Hryngar Sharpshooter' },
  exp8_caligni_dancer: { id: 'exp8_caligni_dancer', sheetId: 'bestiary-exp8-classic-underdark', col: 1, row: 0, label: 'Caligni Dancer' },
  exp8_deep_one: { id: 'exp8_deep_one', sheetId: 'bestiary-exp8-classic-underdark', col: 2, row: 0, label: 'Deep One' },
  exp8_dero_stalker: { id: 'exp8_dero_stalker', sheetId: 'bestiary-exp8-classic-underdark', col: 3, row: 0, label: 'Dero Stalker' },
  exp8_zyss_serpentfolk: { id: 'exp8_zyss_serpentfolk', sheetId: 'bestiary-exp8-classic-underdark', col: 0, row: 1, label: 'Zyss Serpentfolk' },
  exp8_grioth_cultist: { id: 'exp8_grioth_cultist', sheetId: 'bestiary-exp8-classic-underdark', col: 1, row: 1, label: 'Grioth Cultist' },
  exp8_urdefhan_tormentor: { id: 'exp8_urdefhan_tormentor', sheetId: 'bestiary-exp8-classic-underdark', col: 2, row: 1, label: 'Urdefhan Tormentor' },
  exp8_asanbosam: { id: 'exp8_asanbosam', sheetId: 'bestiary-exp8-classic-underdark', col: 3, row: 1, label: 'Asanbosam' },
  // bestiary-exp8-classic-giants
  exp8_cyclops: { id: 'exp8_cyclops', sheetId: 'bestiary-exp8-classic-giants', col: 0, row: 0, label: 'Cyclops' },
  exp8_living_waterfall: { id: 'exp8_living_waterfall', sheetId: 'bestiary-exp8-classic-giants', col: 1, row: 0, label: 'Living Waterfall' },
  exp8_lamia: { id: 'exp8_lamia', sheetId: 'bestiary-exp8-classic-giants', col: 2, row: 0, label: 'Lamia' },
  exp8_lamia_matriarch: { id: 'exp8_lamia_matriarch', sheetId: 'bestiary-exp8-classic-giants', col: 3, row: 0, label: 'Lamia Matriarch' },
  exp8_manticore_quill_tail: { id: 'exp8_manticore_quill_tail', sheetId: 'bestiary-exp8-classic-giants', col: 0, row: 1, label: 'Manticore (Quill Tail)' },
  exp8_ogre_boss: { id: 'exp8_ogre_boss', sheetId: 'bestiary-exp8-classic-giants', col: 1, row: 1, label: 'Ogre Boss' },
  exp8_frost_giant: { id: 'exp8_frost_giant', sheetId: 'bestiary-exp8-classic-giants', col: 2, row: 1, label: 'Frost Giant' },
  exp8_fire_giant: { id: 'exp8_fire_giant', sheetId: 'bestiary-exp8-classic-giants', col: 3, row: 1, label: 'Fire Giant' },
  // bestiary-exp8-classic-monsters
  exp8_troll_warleader: { id: 'exp8_troll_warleader', sheetId: 'bestiary-exp8-classic-monsters', col: 0, row: 0, label: 'Troll Warleader' },
  exp8_morrigna: { id: 'exp8_morrigna', sheetId: 'bestiary-exp8-classic-monsters', col: 1, row: 0, label: 'Morrigna' },
  exp8_popobawa: { id: 'exp8_popobawa', sheetId: 'bestiary-exp8-classic-monsters', col: 2, row: 0, label: 'Popobawa' },
  exp8_urglid: { id: 'exp8_urglid', sheetId: 'bestiary-exp8-classic-monsters', col: 3, row: 0, label: 'Urglid' },
  exp8_ozthoom_shadow_double: { id: 'exp8_ozthoom_shadow_double', sheetId: 'bestiary-exp8-classic-monsters', col: 0, row: 1, label: 'Ozthoom Shadow Double' },
  exp8_roiling_incant_evocation: { id: 'exp8_roiling_incant_evocation', sheetId: 'bestiary-exp8-classic-monsters', col: 1, row: 1, label: 'Roiling Incant (Evocation)' },
  exp8_gluttonyspawn: { id: 'exp8_gluttonyspawn', sheetId: 'bestiary-exp8-classic-monsters', col: 2, row: 1, label: 'Gluttonyspawn' },
  exp8_greedspawn: { id: 'exp8_greedspawn', sheetId: 'bestiary-exp8-classic-monsters', col: 3, row: 1, label: 'Greedspawn' },
  // bestiary-exp8-soulriders-spawns
  exp8_soulrider_celestial: { id: 'exp8_soulrider_celestial', sheetId: 'bestiary-exp8-soulriders-spawns', col: 0, row: 0, label: 'Soulrider (Celestial)' },
  exp8_soulrider_fiend: { id: 'exp8_soulrider_fiend', sheetId: 'bestiary-exp8-soulriders-spawns', col: 1, row: 0, label: 'Soulrider (Fiend)' },
  exp8_soulrider_monitor: { id: 'exp8_soulrider_monitor', sheetId: 'bestiary-exp8-soulriders-spawns', col: 2, row: 0, label: 'Soulrider (Monitor)' },
  exp8_spawning_soulrider_celestial: { id: 'exp8_spawning_soulrider_celestial', sheetId: 'bestiary-exp8-soulriders-spawns', col: 3, row: 0, label: 'Spawning Soulrider (Celestial)' },
  exp8_spawning_soulrider_fiend: { id: 'exp8_spawning_soulrider_fiend', sheetId: 'bestiary-exp8-soulriders-spawns', col: 0, row: 1, label: 'Spawning Soulrider (Fiend)' },
  exp8_spawning_soulrider_monitor: { id: 'exp8_spawning_soulrider_monitor', sheetId: 'bestiary-exp8-soulriders-spawns', col: 1, row: 1, label: 'Spawning Soulrider (Monitor)' },
  exp8_pridespawn: { id: 'exp8_pridespawn', sheetId: 'bestiary-exp8-soulriders-spawns', col: 2, row: 1, label: 'Pridespawn' },
  exp8_slothspawn: { id: 'exp8_slothspawn', sheetId: 'bestiary-exp8-soulriders-spawns', col: 3, row: 1, label: 'Slothspawn' },
  // bestiary-exp8-soulbound-dolls
  exp8_soulbound_doll_calm: { id: 'exp8_soulbound_doll_calm', sheetId: 'bestiary-exp8-soulbound-dolls', col: 0, row: 0, label: 'Soulbound Doll (Calm)' },
  exp8_soulbound_doll_careful: { id: 'exp8_soulbound_doll_careful', sheetId: 'bestiary-exp8-soulbound-dolls', col: 1, row: 0, label: 'Soulbound Doll (Careful)' },
  exp8_soulbound_doll_gentle: { id: 'exp8_soulbound_doll_gentle', sheetId: 'bestiary-exp8-soulbound-dolls', col: 2, row: 0, label: 'Soulbound Doll (Gentle)' },
  exp8_soulbound_doll_impish: { id: 'exp8_soulbound_doll_impish', sheetId: 'bestiary-exp8-soulbound-dolls', col: 3, row: 0, label: 'Soulbound Doll (Impish)' },
  exp8_soulbound_doll_jolly: { id: 'exp8_soulbound_doll_jolly', sheetId: 'bestiary-exp8-soulbound-dolls', col: 0, row: 1, label: 'Soulbound Doll (Jolly)' },
  exp8_soulbound_doll_kind: { id: 'exp8_soulbound_doll_kind', sheetId: 'bestiary-exp8-soulbound-dolls', col: 1, row: 1, label: 'Soulbound Doll (Kind)' },
  exp8_soulbound_doll_rash: { id: 'exp8_soulbound_doll_rash', sheetId: 'bestiary-exp8-soulbound-dolls', col: 2, row: 1, label: 'Soulbound Doll (Rash)' },
  exp8_soulbound_doll_timid: { id: 'exp8_soulbound_doll_timid', sheetId: 'bestiary-exp8-soulbound-dolls', col: 3, row: 1, label: 'Soulbound Doll (Timid)' },
  // bestiary-exp8-shades-elemental
  exp8_shade_plane_of_fire: { id: 'exp8_shade_plane_of_fire', sheetId: 'bestiary-exp8-shades-elemental', col: 0, row: 0, label: 'Shade (Plane of Fire)' },
  exp8_shade_plane_of_water: { id: 'exp8_shade_plane_of_water', sheetId: 'bestiary-exp8-shades-elemental', col: 1, row: 0, label: 'Shade (Plane of Water)' },
  exp8_shade_plane_of_air: { id: 'exp8_shade_plane_of_air', sheetId: 'bestiary-exp8-shades-elemental', col: 2, row: 0, label: 'Shade (Plane of Air)' },
  exp8_shade_plane_of_earth: { id: 'exp8_shade_plane_of_earth', sheetId: 'bestiary-exp8-shades-elemental', col: 3, row: 0, label: 'Shade (Plane of Earth)' },
  exp8_shade_plane_of_metal: { id: 'exp8_shade_plane_of_metal', sheetId: 'bestiary-exp8-shades-elemental', col: 0, row: 1, label: 'Shade (Plane of Metal)' },
  exp8_shade_plane_of_wood: { id: 'exp8_shade_plane_of_wood', sheetId: 'bestiary-exp8-shades-elemental', col: 1, row: 1, label: 'Shade (Plane of Wood)' },
  exp8_shade_astral_plane: { id: 'exp8_shade_astral_plane', sheetId: 'bestiary-exp8-shades-elemental', col: 2, row: 1, label: 'Shade (Astral Plane)' },
  exp8_shade_ethereal_plane: { id: 'exp8_shade_ethereal_plane', sheetId: 'bestiary-exp8-shades-elemental', col: 3, row: 1, label: 'Shade (Ethereal Plane)' },
  // bestiary-exp8-shades-outer
  exp8_shade_heaven: { id: 'exp8_shade_heaven', sheetId: 'bestiary-exp8-shades-outer', col: 0, row: 0, label: 'Shade (Heaven)' },
  exp8_shade_elysium: { id: 'exp8_shade_elysium', sheetId: 'bestiary-exp8-shades-outer', col: 1, row: 0, label: 'Shade (Elysium)' },
  exp8_shade_nirvana: { id: 'exp8_shade_nirvana', sheetId: 'bestiary-exp8-shades-outer', col: 2, row: 0, label: 'Shade (Nirvana)' },
  exp8_shade_axis: { id: 'exp8_shade_axis', sheetId: 'bestiary-exp8-shades-outer', col: 3, row: 0, label: 'Shade (Axis)' },
  exp8_shade_boneyard: { id: 'exp8_shade_boneyard', sheetId: 'bestiary-exp8-shades-outer', col: 0, row: 1, label: 'Shade (Boneyard)' },
  exp8_shade_maelstrom: { id: 'exp8_shade_maelstrom', sheetId: 'bestiary-exp8-shades-outer', col: 1, row: 1, label: 'Shade (Maelstrom)' },
  exp8_shade_dreamlands: { id: 'exp8_shade_dreamlands', sheetId: 'bestiary-exp8-shades-outer', col: 2, row: 1, label: 'Shade (Dreamlands)' },
  exp8_shade_universe: { id: 'exp8_shade_universe', sheetId: 'bestiary-exp8-shades-outer', col: 3, row: 1, label: 'Shade (Universe)' },
  // bestiary-exp8-npc-streets
  exp8_beggar: { id: 'exp8_beggar', sheetId: 'bestiary-exp8-npc-streets', col: 0, row: 0, label: 'Beggar' },
  exp8_dockhand: { id: 'exp8_dockhand', sheetId: 'bestiary-exp8-npc-streets', col: 1, row: 0, label: 'Dockhand' },
  exp8_guard: { id: 'exp8_guard', sheetId: 'bestiary-exp8-npc-streets', col: 2, row: 0, label: 'Guard' },
  exp8_toady: { id: 'exp8_toady', sheetId: 'bestiary-exp8-npc-streets', col: 3, row: 0, label: 'Toady' },
  exp8_puppet: { id: 'exp8_puppet', sheetId: 'bestiary-exp8-npc-streets', col: 0, row: 1, label: 'Puppet' },
  exp8_tunnel_viper: { id: 'exp8_tunnel_viper', sheetId: 'bestiary-exp8-npc-streets', col: 1, row: 1, label: 'Tunnel Viper' },
  exp8_vermin_catcher: { id: 'exp8_vermin_catcher', sheetId: 'bestiary-exp8-npc-streets', col: 2, row: 1, label: 'Vermin Catcher' },
  exp8_trained_bat: { id: 'exp8_trained_bat', sheetId: 'bestiary-exp8-npc-streets', col: 3, row: 1, label: 'Trained Bat' },
  // bestiary-exp8-npc-intrigue
  exp8_conspiracist: { id: 'exp8_conspiracist', sheetId: 'bestiary-exp8-npc-intrigue', col: 0, row: 0, label: 'Conspiracist' },
  exp8_bleachling_survivor: { id: 'exp8_bleachling_survivor', sheetId: 'bestiary-exp8-npc-intrigue', col: 1, row: 0, label: 'Bleachling Survivor' },
  exp8_coven_aspirant: { id: 'exp8_coven_aspirant', sheetId: 'bestiary-exp8-npc-intrigue', col: 2, row: 0, label: 'Coven Aspirant' },
  exp8_charlatan: { id: 'exp8_charlatan', sheetId: 'bestiary-exp8-npc-intrigue', col: 3, row: 0, label: 'Charlatan' },
  exp8_gambling_companion: { id: 'exp8_gambling_companion', sheetId: 'bestiary-exp8-npc-intrigue', col: 0, row: 1, label: 'Gambling Companion' },
  exp8_propagandist: { id: 'exp8_propagandist', sheetId: 'bestiary-exp8-npc-intrigue', col: 1, row: 1, label: 'Propagandist' },
  exp8_runaway_blueblood: { id: 'exp8_runaway_blueblood', sheetId: 'bestiary-exp8-npc-intrigue', col: 2, row: 1, label: 'Runaway Blueblood' },
  exp8_swarm_voice: { id: 'exp8_swarm_voice', sheetId: 'bestiary-exp8-npc-intrigue', col: 3, row: 1, label: 'Swarm Voice' },
  // bestiary-exp8-npc-rogues
  exp8_poacher: { id: 'exp8_poacher', sheetId: 'bestiary-exp8-npc-rogues', col: 0, row: 0, label: 'Poacher' },
  exp8_ruffian: { id: 'exp8_ruffian', sheetId: 'bestiary-exp8-npc-rogues', col: 1, row: 0, label: 'Ruffian' },
  exp8_saboteur: { id: 'exp8_saboteur', sheetId: 'bestiary-exp8-npc-rogues', col: 2, row: 0, label: 'Saboteur' },
  exp8_demolitionist: { id: 'exp8_demolitionist', sheetId: 'bestiary-exp8-npc-rogues', col: 3, row: 0, label: 'Demolitionist' },
  exp8_enigmatic_conspirant: { id: 'exp8_enigmatic_conspirant', sheetId: 'bestiary-exp8-npc-rogues', col: 0, row: 1, label: 'Enigmatic Conspirant' },
  exp8_jinx_eater: { id: 'exp8_jinx_eater', sheetId: 'bestiary-exp8-npc-rogues', col: 1, row: 1, label: 'Jinx Eater' },
  exp8_mastermind: { id: 'exp8_mastermind', sheetId: 'bestiary-exp8-npc-rogues', col: 2, row: 1, label: 'Mastermind' },
  exp8_fence: { id: 'exp8_fence', sheetId: 'bestiary-exp8-npc-rogues', col: 3, row: 1, label: 'Fence' },
  // bestiary-exp8-npc-champions
  exp8_demonbane_warrior: { id: 'exp8_demonbane_warrior', sheetId: 'bestiary-exp8-npc-champions', col: 0, row: 0, label: 'Demonbane Warrior' },
  exp8_unsanctioned_sheriff: { id: 'exp8_unsanctioned_sheriff', sheetId: 'bestiary-exp8-npc-champions', col: 1, row: 0, label: 'Unsanctioned Sheriff' },
  exp8_reckless_scientist: { id: 'exp8_reckless_scientist', sheetId: 'bestiary-exp8-npc-champions', col: 2, row: 0, label: 'Reckless Scientist' },
  exp8_experienced_hound: { id: 'exp8_experienced_hound', sheetId: 'bestiary-exp8-npc-champions', col: 3, row: 0, label: 'Experienced Hound' },
  exp8_dynamo: { id: 'exp8_dynamo', sheetId: 'bestiary-exp8-npc-champions', col: 0, row: 1, label: 'Dynamo' },
  exp8_lucky_courser: { id: 'exp8_lucky_courser', sheetId: 'bestiary-exp8-npc-champions', col: 1, row: 1, label: 'Lucky Courser' },
  exp8_wealthy_vigilante: { id: 'exp8_wealthy_vigilante', sheetId: 'bestiary-exp8-npc-champions', col: 2, row: 1, label: 'Wealthy Vigilante' },
  exp8_flamboyant_thief: { id: 'exp8_flamboyant_thief', sheetId: 'bestiary-exp8-npc-champions', col: 3, row: 1, label: 'Flamboyant Thief' },
  // bestiary-exp9-sot-kindled1
  exp9_giant_silverfish: { id: 'exp9_giant_silverfish', sheetId: 'bestiary-exp9-sot-kindled1', col: 0, row: 0, label: 'Giant Silverfish' },
  exp9_pugwampi_sot: { id: 'exp9_pugwampi_sot', sheetId: 'bestiary-exp9-sot-kindled1', col: 1, row: 0, label: 'Pugwampi (SoT)' },
  exp9_scrit: { id: 'exp9_scrit', sheetId: 'bestiary-exp9-sot-kindled1', col: 2, row: 0, label: 'Scrit' },
  exp9_spellskein: { id: 'exp9_spellskein', sheetId: 'bestiary-exp9-sot-kindled1', col: 3, row: 0, label: 'Spellskein' },
  exp9_spellskein_consecrate: { id: 'exp9_spellskein_consecrate', sheetId: 'bestiary-exp9-sot-kindled1', col: 0, row: 1, label: 'Spellskein (Consecrate)' },
  exp9_spellskein_control_weather: { id: 'exp9_spellskein_control_weather', sheetId: 'bestiary-exp9-sot-kindled1', col: 1, row: 1, label: 'Spellskein (Control Weather)' },
  exp9_spellskein_heroes_feast: { id: 'exp9_spellskein_heroes_feast', sheetId: 'bestiary-exp9-sot-kindled1', col: 2, row: 1, label: 'Spellskein (Heroes\' Feast)' },
  exp9_gnagrif: { id: 'exp9_gnagrif', sheetId: 'bestiary-exp9-sot-kindled1', col: 3, row: 1, label: 'Gnagrif' },
  // bestiary-exp9-sot-kindled2
  exp9_giant_tsetse_fly: { id: 'exp9_giant_tsetse_fly', sheetId: 'bestiary-exp9-sot-kindled2', col: 0, row: 0, label: 'Giant Tsetse Fly' },
  exp9_shieldbearer_construct: { id: 'exp9_shieldbearer_construct', sheetId: 'bestiary-exp9-sot-kindled2', col: 1, row: 0, label: 'Shieldbearer Construct' },
  exp9_bramble_champion_construct: { id: 'exp9_bramble_champion_construct', sheetId: 'bestiary-exp9-sot-kindled2', col: 2, row: 0, label: 'Bramble Champion Construct' },
  exp9_giant_goliath_beetle: { id: 'exp9_giant_goliath_beetle', sheetId: 'bestiary-exp9-sot-kindled2', col: 3, row: 0, label: 'Giant Goliath Beetle' },
  exp9_kurshkin: { id: 'exp9_kurshkin', sheetId: 'bestiary-exp9-sot-kindled2', col: 0, row: 1, label: 'Kurshkin' },
  exp9_takulu_ot: { id: 'exp9_takulu_ot', sheetId: 'bestiary-exp9-sot-kindled2', col: 1, row: 1, label: 'Takulu Ot' },
  exp9_urbel: { id: 'exp9_urbel', sheetId: 'bestiary-exp9-sot-kindled2', col: 2, row: 1, label: 'Urbel' },
  exp9_stone_ghost: { id: 'exp9_stone_ghost', sheetId: 'bestiary-exp9-sot-kindled2', col: 3, row: 1, label: 'Stone Ghost' },
  // bestiary-exp9-sot-songwind1
  exp9_kiru: { id: 'exp9_kiru', sheetId: 'bestiary-exp9-sot-songwind1', col: 0, row: 0, label: 'Kiru' },
  exp9_yorulu: { id: 'exp9_yorulu', sheetId: 'bestiary-exp9-sot-songwind1', col: 1, row: 0, label: 'Yorulu' },
  exp9_mashkudu_the_bully: { id: 'exp9_mashkudu_the_bully', sheetId: 'bestiary-exp9-sot-songwind1', col: 2, row: 0, label: 'Mashkudu The Bully' },
  exp9_kolbo: { id: 'exp9_kolbo', sheetId: 'bestiary-exp9-sot-songwind1', col: 3, row: 0, label: 'Kolbo' },
  exp9_kreekoss: { id: 'exp9_kreekoss', sheetId: 'bestiary-exp9-sot-songwind1', col: 0, row: 1, label: 'Kreekoss' },
  exp9_loakan: { id: 'exp9_loakan', sheetId: 'bestiary-exp9-sot-songwind1', col: 1, row: 1, label: 'Loakan' },
  exp9_mpeshi: { id: 'exp9_mpeshi', sheetId: 'bestiary-exp9-sot-songwind1', col: 2, row: 1, label: 'Mpeshi' },
  exp9_mutated_sewer_ooze: { id: 'exp9_mutated_sewer_ooze', sheetId: 'bestiary-exp9-sot-songwind1', col: 3, row: 1, label: 'Mutated Sewer Ooze' },
  // bestiary-exp9-sot-songwind2
  exp9_great_grodair: { id: 'exp9_great_grodair', sheetId: 'bestiary-exp9-sot-songwind2', col: 0, row: 0, label: 'Great Grodair' },
  exp9_reth: { id: 'exp9_reth', sheetId: 'bestiary-exp9-sot-songwind2', col: 1, row: 0, label: 'Reth' },
  exp9_fire_pot_ubanu: { id: 'exp9_fire_pot_ubanu', sheetId: 'bestiary-exp9-sot-songwind2', col: 2, row: 0, label: 'Fire-pot Ubanu' },
  exp9_froglegs: { id: 'exp9_froglegs', sheetId: 'bestiary-exp9-sot-songwind2', col: 3, row: 0, label: 'Froglegs' },
  exp9_nairu: { id: 'exp9_nairu', sheetId: 'bestiary-exp9-sot-songwind2', col: 0, row: 1, label: 'Nairu' },
  exp9_salathiss: { id: 'exp9_salathiss', sheetId: 'bestiary-exp9-sot-songwind2', col: 1, row: 1, label: 'Salathiss' },
  exp9_terwa_prodigy: { id: 'exp9_terwa_prodigy', sheetId: 'bestiary-exp9-sot-songwind2', col: 2, row: 1, label: 'Terwa Prodigy' },
  exp9_terwa_star_reader: { id: 'exp9_terwa_star_reader', sheetId: 'bestiary-exp9-sot-songwind2', col: 3, row: 1, label: 'Terwa Star Reader' },
  // bestiary-exp9-sot-hurricane1
  exp9_karumzek: { id: 'exp9_karumzek', sheetId: 'bestiary-exp9-sot-hurricane1', col: 0, row: 0, label: 'Karumzek' },
  exp9_abendego_brute: { id: 'exp9_abendego_brute', sheetId: 'bestiary-exp9-sot-hurricane1', col: 1, row: 0, label: 'Abendego Brute' },
  exp9_onyiji: { id: 'exp9_onyiji', sheetId: 'bestiary-exp9-sot-hurricane1', col: 2, row: 0, label: 'Onyiji' },
  exp9_terwa_chosen: { id: 'exp9_terwa_chosen', sheetId: 'bestiary-exp9-sot-hurricane1', col: 3, row: 0, label: 'Terwa Chosen' },
  exp9_cyclops_bully: { id: 'exp9_cyclops_bully', sheetId: 'bestiary-exp9-sot-hurricane1', col: 0, row: 1, label: 'Cyclops Bully' },
  exp9_grouloop: { id: 'exp9_grouloop', sheetId: 'bestiary-exp9-sot-hurricane1', col: 1, row: 1, label: 'Grouloop' },
  exp9_thiarvo_the_quick: { id: 'exp9_thiarvo_the_quick', sheetId: 'bestiary-exp9-sot-hurricane1', col: 2, row: 1, label: 'Thiarvo the Quick' },
  exp9_abendego_jailer: { id: 'exp9_abendego_jailer', sheetId: 'bestiary-exp9-sot-hurricane1', col: 3, row: 1, label: 'Abendego Jailer' },
  // bestiary-exp9-sot-hurricane2
  exp9_ixame: { id: 'exp9_ixame', sheetId: 'bestiary-exp9-sot-hurricane2', col: 0, row: 0, label: 'Ixamè' },
  exp9_norgorberite_spy: { id: 'exp9_norgorberite_spy', sheetId: 'bestiary-exp9-sot-hurricane2', col: 1, row: 0, label: 'Norgorberite Spy' },
  exp9_abendego_priest: { id: 'exp9_abendego_priest', sheetId: 'bestiary-exp9-sot-hurricane2', col: 2, row: 0, label: 'Abendego Priest' },
  exp9_bharlen_sajor: { id: 'exp9_bharlen_sajor', sheetId: 'bestiary-exp9-sot-hurricane2', col: 3, row: 0, label: 'Bharlen Sajor' },
  exp9_halbrux_far_sight: { id: 'exp9_halbrux_far_sight', sheetId: 'bestiary-exp9-sot-hurricane2', col: 0, row: 1, label: 'Halbrux Far-sight' },
  exp9_karumzek_swarm: { id: 'exp9_karumzek_swarm', sheetId: 'bestiary-exp9-sot-hurricane2', col: 1, row: 1, label: 'Karumzek Swarm' },
  exp9_yonsuu: { id: 'exp9_yonsuu', sheetId: 'bestiary-exp9-sot-hurricane2', col: 2, row: 1, label: 'Yonsuu' },
  exp9_ssumzili: { id: 'exp9_ssumzili', sheetId: 'bestiary-exp9-sot-hurricane2', col: 3, row: 1, label: 'Ssumzili' },
  // bestiary-exp9-sot-templecity
  exp9_ajbal_kimon: { id: 'exp9_ajbal_kimon', sheetId: 'bestiary-exp9-sot-templecity', col: 0, row: 0, label: 'Ajbal Kimon' },
  exp9_biloko_reaver: { id: 'exp9_biloko_reaver', sheetId: 'bestiary-exp9-sot-templecity', col: 1, row: 0, label: 'Biloko Reaver' },
  exp9_jackal_guard: { id: 'exp9_jackal_guard', sheetId: 'bestiary-exp9-sot-templecity', col: 2, row: 0, label: 'Jackal Guard' },
  exp9_gambulami: { id: 'exp9_gambulami', sheetId: 'bestiary-exp9-sot-templecity', col: 3, row: 0, label: 'Gambulami' },
  exp9_grave_karina: { id: 'exp9_grave_karina', sheetId: 'bestiary-exp9-sot-templecity', col: 0, row: 1, label: 'Grave Karina' },
  exp9_reborn_sun_warrior: { id: 'exp9_reborn_sun_warrior', sheetId: 'bestiary-exp9-sot-templecity', col: 1, row: 1, label: 'Reborn Sun Warrior' },
  exp9_drenchdead: { id: 'exp9_drenchdead', sheetId: 'bestiary-exp9-sot-templecity', col: 2, row: 1, label: 'Drenchdead' },
  exp9_baaupa_mdoudu: { id: 'exp9_baaupa_mdoudu', sheetId: 'bestiary-exp9-sot-templecity', col: 3, row: 1, label: 'Ba\'aupa Mdoudu' },
  // bestiary-exp9-sot-redstar1
  exp9_contemplative: { id: 'exp9_contemplative', sheetId: 'bestiary-exp9-sot-redstar1', col: 0, row: 0, label: 'Contemplative' },
  exp9_spawn_of_taon: { id: 'exp9_spawn_of_taon', sheetId: 'bestiary-exp9-sot-redstar1', col: 1, row: 0, label: 'Spawn of Taon' },
  exp9_crimson_acolyte: { id: 'exp9_crimson_acolyte', sheetId: 'bestiary-exp9-sot-redstar1', col: 2, row: 0, label: 'Crimson Acolyte' },
  exp9_iobane_magus: { id: 'exp9_iobane_magus', sheetId: 'bestiary-exp9-sot-redstar1', col: 3, row: 0, label: 'Iobane Magus' },
  exp9_ancient_rivener: { id: 'exp9_ancient_rivener', sheetId: 'bestiary-exp9-sot-redstar1', col: 0, row: 1, label: 'Ancient Rivener' },
  exp9_sparkeater: { id: 'exp9_sparkeater', sheetId: 'bestiary-exp9-sot-redstar1', col: 1, row: 1, label: 'Sparkeater' },
  exp9_nkiruka: { id: 'exp9_nkiruka', sheetId: 'bestiary-exp9-sot-redstar1', col: 2, row: 1, label: 'Nkiruka' },
  exp9_sunburst_corpse: { id: 'exp9_sunburst_corpse', sheetId: 'bestiary-exp9-sot-redstar1', col: 3, row: 1, label: 'Sunburst Corpse' },
  // bestiary-exp9-sot-redstar2
  exp9_mpondo: { id: 'exp9_mpondo', sheetId: 'bestiary-exp9-sot-redstar2', col: 0, row: 0, label: 'Mpondo' },
  exp9_taon: { id: 'exp9_taon', sheetId: 'bestiary-exp9-sot-redstar2', col: 1, row: 0, label: 'Taon' },
  exp9_tollvych: { id: 'exp9_tollvych', sheetId: 'bestiary-exp9-sot-redstar2', col: 2, row: 0, label: 'Tollvych' },
  exp9_cookie: { id: 'exp9_cookie', sheetId: 'bestiary-exp9-sot-redstar2', col: 3, row: 0, label: 'Cookie' },
  exp9_dajermube: { id: 'exp9_dajermube', sheetId: 'bestiary-exp9-sot-redstar2', col: 0, row: 1, label: 'Dajermube' },
  exp9_formian_mageslayer: { id: 'exp9_formian_mageslayer', sheetId: 'bestiary-exp9-sot-redstar2', col: 1, row: 1, label: 'Formian Mageslayer' },
  exp9_skartitch_chip_tooth: { id: 'exp9_skartitch_chip_tooth', sheetId: 'bestiary-exp9-sot-redstar2', col: 2, row: 1, label: 'Skartitch Chip-Tooth' },
  exp9_worknesh: { id: 'exp9_worknesh', sheetId: 'bestiary-exp9-sot-redstar2', col: 3, row: 1, label: 'Worknesh' },
  // bestiary-exp9-sot-shadows1
  exp9_dwandek: { id: 'exp9_dwandek', sheetId: 'bestiary-exp9-sot-shadows1', col: 0, row: 0, label: 'Dwandek' },
  exp9_shobhad_sniper: { id: 'exp9_shobhad_sniper', sheetId: 'bestiary-exp9-sot-shadows1', col: 1, row: 0, label: 'Shobhad Sniper' },
  exp9_crawling_slurry: { id: 'exp9_crawling_slurry', sheetId: 'bestiary-exp9-sot-shadows1', col: 2, row: 0, label: 'Crawling Slurry' },
  exp9_thorn_guardian: { id: 'exp9_thorn_guardian', sheetId: 'bestiary-exp9-sot-shadows1', col: 3, row: 0, label: 'Thorn Guardian' },
  exp9_wereant_disciple: { id: 'exp9_wereant_disciple', sheetId: 'bestiary-exp9-sot-shadows1', col: 0, row: 1, label: 'Wereant Disciple' },
  exp9_alapolo: { id: 'exp9_alapolo', sheetId: 'bestiary-exp9-sot-shadows1', col: 1, row: 1, label: 'Alapolo' },
  exp9_wereant_poisoner: { id: 'exp9_wereant_poisoner', sheetId: 'bestiary-exp9-sot-shadows1', col: 2, row: 1, label: 'Wereant Poisoner' },
  exp9_chromatic_ooze: { id: 'exp9_chromatic_ooze', sheetId: 'bestiary-exp9-sot-shadows1', col: 3, row: 1, label: 'Chromatic Ooze' },
  // bestiary-exp9-sot-shadows2
  exp9_shianshi_waymaker: { id: 'exp9_shianshi_waymaker', sheetId: 'bestiary-exp9-sot-shadows2', col: 0, row: 0, label: 'Shianshi Waymaker' },
  exp9_unshadowed_anchor_root: { id: 'exp9_unshadowed_anchor_root', sheetId: 'bestiary-exp9-sot-shadows2', col: 1, row: 0, label: 'Unshadowed Anchor Root' },
  exp9_unshadowed_haibram: { id: 'exp9_unshadowed_haibram', sheetId: 'bestiary-exp9-sot-shadows2', col: 2, row: 0, label: 'Unshadowed Haibram' },
  exp9_unshadowed_mariama: { id: 'exp9_unshadowed_mariama', sheetId: 'bestiary-exp9-sot-shadows2', col: 3, row: 0, label: 'Unshadowed Mariama' },
  exp9_unshadowed_okoro: { id: 'exp9_unshadowed_okoro', sheetId: 'bestiary-exp9-sot-shadows2', col: 0, row: 1, label: 'Unshadowed Okoro' },
  exp9_king_of_biting_ants: { id: 'exp9_king_of_biting_ants', sheetId: 'bestiary-exp9-sot-shadows2', col: 1, row: 1, label: 'King of Biting Ants' },
  exp9_unshadowed_koride: { id: 'exp9_unshadowed_koride', sheetId: 'bestiary-exp9-sot-shadows2', col: 2, row: 1, label: 'Unshadowed Koride' },
  exp9_wereant_sentinel: { id: 'exp9_wereant_sentinel', sheetId: 'bestiary-exp9-sot-shadows2', col: 3, row: 1, label: 'Wereant Sentinel' },
  // bestiary-exp9-sot-and-npcs
  exp9_tatterthread: { id: 'exp9_tatterthread', sheetId: 'bestiary-exp9-sot-and-npcs', col: 0, row: 0, label: 'Tatterthread' },
  exp9_aspect_of_immortality: { id: 'exp9_aspect_of_immortality', sheetId: 'bestiary-exp9-sot-and-npcs', col: 1, row: 0, label: 'Aspect of Immortality' },
  exp9_humanitarian_hermit: { id: 'exp9_humanitarian_hermit', sheetId: 'bestiary-exp9-sot-and-npcs', col: 2, row: 0, label: 'Humanitarian Hermit' },
  exp9_beast_eidolon: { id: 'exp9_beast_eidolon', sheetId: 'bestiary-exp9-sot-and-npcs', col: 3, row: 0, label: 'Beast Eidolon' },
  exp9_exiled_revolutionary: { id: 'exp9_exiled_revolutionary', sheetId: 'bestiary-exp9-sot-and-npcs', col: 0, row: 1, label: 'Exiled Revolutionary' },
  exp9_infernal_registrar: { id: 'exp9_infernal_registrar', sheetId: 'bestiary-exp9-sot-and-npcs', col: 1, row: 1, label: 'Infernal Registrar' },
  exp9_orc_veteran_master: { id: 'exp9_orc_veteran_master', sheetId: 'bestiary-exp9-sot-and-npcs', col: 2, row: 1, label: 'Orc Veteran Master' },
  exp9_high_roller: { id: 'exp9_high_roller', sheetId: 'bestiary-exp9-sot-and-npcs', col: 3, row: 1, label: 'High Roller' },
  // bestiary-final-shades-dolls
  final_shade_abaddon: { id: 'final_shade_abaddon', sheetId: 'bestiary-final-shades-dolls', col: 0, row: 0, label: 'Shade (Abaddon)' },
  final_shade_creations_forge: { id: 'final_shade_creations_forge', sheetId: 'bestiary-final-shades-dolls', col: 1, row: 0, label: 'Shade (Creation\'s Forge)' },
  final_shade_dead_vault: { id: 'final_shade_dead_vault', sheetId: 'bestiary-final-shades-dolls', col: 2, row: 0, label: 'Shade (Dead Vault)' },
  final_shade_hell: { id: 'final_shade_hell', sheetId: 'bestiary-final-shades-dolls', col: 3, row: 0, label: 'Shade (Hell)' },
  final_shade_netherworld: { id: 'final_shade_netherworld', sheetId: 'bestiary-final-shades-dolls', col: 0, row: 1, label: 'Shade (Netherworld)' },
  final_shade_outer_rifts: { id: 'final_shade_outer_rifts', sheetId: 'bestiary-final-shades-dolls', col: 1, row: 1, label: 'Shade (Outer Rifts)' },
  final_soulbound_doll_cruel: { id: 'final_soulbound_doll_cruel', sheetId: 'bestiary-final-shades-dolls', col: 2, row: 1, label: 'Soulbound Doll (Cruel)' },
  final_soulbound_doll_sassy: { id: 'final_soulbound_doll_sassy', sheetId: 'bestiary-final-shades-dolls', col: 3, row: 1, label: 'Soulbound Doll (Sassy)' },
  // bestiary-final-npc-underworld
  final_prisoner: { id: 'final_prisoner', sheetId: 'bestiary-final-npc-underworld', col: 0, row: 0, label: 'Prisoner' },
  final_arms_dealer: { id: 'final_arms_dealer', sheetId: 'bestiary-final-npc-underworld', col: 1, row: 0, label: 'Arms Dealer' },
  final_drunkard: { id: 'final_drunkard', sheetId: 'bestiary-final-npc-underworld', col: 2, row: 0, label: 'Drunkard' },
  final_loan_shark: { id: 'final_loan_shark', sheetId: 'bestiary-final-npc-underworld', col: 3, row: 0, label: 'Loan Shark' },
  final_fiend_caller: { id: 'final_fiend_caller', sheetId: 'bestiary-final-npc-underworld', col: 0, row: 1, label: 'Fiend Caller' },
  final_jailer: { id: 'final_jailer', sheetId: 'bestiary-final-npc-underworld', col: 1, row: 1, label: 'Jailer' },
  final_gang_leader: { id: 'final_gang_leader', sheetId: 'bestiary-final-npc-underworld', col: 2, row: 1, label: 'Gang Leader' },
  final_accuser_agent: { id: 'final_accuser_agent', sheetId: 'bestiary-final-npc-underworld', col: 3, row: 1, label: 'Accuser Agent' },
  // bestiary-final-npc-mystics
  final_bone_mother: { id: 'final_bone_mother', sheetId: 'bestiary-final-npc-mystics', col: 0, row: 0, label: 'Bone Mother' },
  final_demonologist: { id: 'final_demonologist', sheetId: 'bestiary-final-npc-mystics', col: 1, row: 0, label: 'Demonologist' },
  final_tripkee_fiend_keeper: { id: 'final_tripkee_fiend_keeper', sheetId: 'bestiary-final-npc-mystics', col: 2, row: 0, label: 'Tripkee Fiend-Keeper' },
  final_skin_shifter: { id: 'final_skin_shifter', sheetId: 'bestiary-final-npc-mystics', col: 3, row: 0, label: 'Skin Shifter' },
  final_mage_killer: { id: 'final_mage_killer', sheetId: 'bestiary-final-npc-mystics', col: 0, row: 1, label: 'Mage Killer' },
  final_warmonger: { id: 'final_warmonger', sheetId: 'bestiary-final-npc-mystics', col: 1, row: 1, label: 'Warmonger' },
  final_hero_hunter: { id: 'final_hero_hunter', sheetId: 'bestiary-final-npc-mystics', col: 2, row: 1, label: 'Hero Hunter' },
  final_deific_vessel_of_urgathoa: { id: 'final_deific_vessel_of_urgathoa', sheetId: 'bestiary-final-npc-mystics', col: 3, row: 1, label: 'Deific Vessel of Urgathoa' },
  // bestiary-final-young-spellcasters1
  final_omen_dragon_young_spellcaster: { id: 'final_omen_dragon_young_spellcaster', sheetId: 'bestiary-final-young-spellcasters1', col: 0, row: 0, label: 'Omen Dragon (Young, Spellcaster)' },
  final_whisper_dragon_young_spellcaster: { id: 'final_whisper_dragon_young_spellcaster', sheetId: 'bestiary-final-young-spellcasters1', col: 1, row: 0, label: 'Whisper Dragon (Young, Spellcaster)' },
  final_conspirator_dragon_young_spellcaster: { id: 'final_conspirator_dragon_young_spellcaster', sheetId: 'bestiary-final-young-spellcasters1', col: 2, row: 0, label: 'Conspirator Dragon (Young, Spellcaster)' },
  final_coral_dragon_young_spellcaster: { id: 'final_coral_dragon_young_spellcaster', sheetId: 'bestiary-final-young-spellcasters1', col: 3, row: 0, label: 'Coral Dragon (Young, Spellcaster)' },
  final_horned_dragon_young_spellcaster: { id: 'final_horned_dragon_young_spellcaster', sheetId: 'bestiary-final-young-spellcasters1', col: 0, row: 1, label: 'Horned Dragon (Young, Spellcaster)' },
  final_resurrection_dragon_young_spellcaster: { id: 'final_resurrection_dragon_young_spellcaster', sheetId: 'bestiary-final-young-spellcasters1', col: 1, row: 1, label: 'Resurrection Dragon (Young, Spellcaster)' },
  final_despair_dragon_young_spellcaster: { id: 'final_despair_dragon_young_spellcaster', sheetId: 'bestiary-final-young-spellcasters1', col: 2, row: 1, label: 'Despair Dragon (Young, Spellcaster)' },
  final_cinder_dragon_young_spellcaster: { id: 'final_cinder_dragon_young_spellcaster', sheetId: 'bestiary-final-young-spellcasters1', col: 3, row: 1, label: 'Cinder Dragon (Young, Spellcaster)' },
  // bestiary-final-young-adult-spellcasters
  final_empyreal_dragon_young_spellcaster: { id: 'final_empyreal_dragon_young_spellcaster', sheetId: 'bestiary-final-young-adult-spellcasters', col: 0, row: 0, label: 'Empyreal Dragon (Young, Spellcaster)' },
  final_fortune_dragon_young_spellcaster: { id: 'final_fortune_dragon_young_spellcaster', sheetId: 'bestiary-final-young-adult-spellcasters', col: 1, row: 0, label: 'Fortune Dragon (Young, Spellcaster)' },
  final_rune_dragon_young_spellcaster: { id: 'final_rune_dragon_young_spellcaster', sheetId: 'bestiary-final-young-adult-spellcasters', col: 2, row: 0, label: 'Rune Dragon (Young, Spellcaster)' },
  final_diabolic_dragon_young_spellcaster: { id: 'final_diabolic_dragon_young_spellcaster', sheetId: 'bestiary-final-young-adult-spellcasters', col: 3, row: 0, label: 'Diabolic Dragon (Young, Spellcaster)' },
  final_omen_dragon_adult_spellcaster: { id: 'final_omen_dragon_adult_spellcaster', sheetId: 'bestiary-final-young-adult-spellcasters', col: 0, row: 1, label: 'Omen Dragon (Adult, Spellcaster)' },
  final_whisper_dragon_adult_spellcaster: { id: 'final_whisper_dragon_adult_spellcaster', sheetId: 'bestiary-final-young-adult-spellcasters', col: 1, row: 1, label: 'Whisper Dragon (Adult, Spellcaster)' },
  final_conspirator_dragon_adult_spellcaster: { id: 'final_conspirator_dragon_adult_spellcaster', sheetId: 'bestiary-final-young-adult-spellcasters', col: 2, row: 1, label: 'Conspirator Dragon (Adult, Spellcaster)' },
  final_resurrection_dragon_adult_spellcaster: { id: 'final_resurrection_dragon_adult_spellcaster', sheetId: 'bestiary-final-young-adult-spellcasters', col: 3, row: 1, label: 'Resurrection Dragon (Adult, Spellcaster)' },
  // bestiary-final-adult-spellcasters1
  final_coral_dragon_adult_spellcaster: { id: 'final_coral_dragon_adult_spellcaster', sheetId: 'bestiary-final-adult-spellcasters1', col: 0, row: 0, label: 'Coral Dragon (Adult, Spellcaster)' },
  final_horned_dragon_adult_spellcaster: { id: 'final_horned_dragon_adult_spellcaster', sheetId: 'bestiary-final-adult-spellcasters1', col: 1, row: 0, label: 'Horned Dragon (Adult, Spellcaster)' },
  final_adamantine_dragon_adult_spellcaster: { id: 'final_adamantine_dragon_adult_spellcaster', sheetId: 'bestiary-final-adult-spellcasters1', col: 0, row: 1, label: 'Adamantine Dragon (Adult, Spellcaster)' },
  final_despair_dragon_adult_spellcaster: { id: 'final_despair_dragon_adult_spellcaster', sheetId: 'bestiary-final-adult-spellcasters1', col: 1, row: 1, label: 'Despair Dragon (Adult, Spellcaster)' },
  // bestiary-final-adult-spellcasters2
  final_mirage_dragon_adult_spellcaster: { id: 'final_mirage_dragon_adult_spellcaster', sheetId: 'bestiary-final-adult-spellcasters2', col: 0, row: 0, label: 'Mirage Dragon (Adult, Spellcaster)' },
  final_cinder_dragon_adult_spellcaster: { id: 'final_cinder_dragon_adult_spellcaster', sheetId: 'bestiary-final-adult-spellcasters2', col: 1, row: 0, label: 'Cinder Dragon (Adult, Spellcaster)' },
  final_empyreal_dragon_adult_spellcaster: { id: 'final_empyreal_dragon_adult_spellcaster', sheetId: 'bestiary-final-adult-spellcasters2', col: 0, row: 1, label: 'Empyreal Dragon (Adult, Spellcaster)' },
  final_fortune_dragon_adult_spellcaster: { id: 'final_fortune_dragon_adult_spellcaster', sheetId: 'bestiary-final-adult-spellcasters2', col: 1, row: 1, label: 'Fortune Dragon (Adult, Spellcaster)' },
  // bestiary-final-adult-spellcasters3
  final_rune_dragon_adult_spellcaster: { id: 'final_rune_dragon_adult_spellcaster', sheetId: 'bestiary-final-adult-spellcasters3', col: 0, row: 0, label: 'Rune Dragon (Adult, Spellcaster)' },
  final_diabolic_dragon_adult_spellcaster: { id: 'final_diabolic_dragon_adult_spellcaster', sheetId: 'bestiary-final-adult-spellcasters3', col: 1, row: 0, label: 'Diabolic Dragon (Adult, Spellcaster)' },
  final_requiem_dragon_adult_spellcaster: { id: 'final_requiem_dragon_adult_spellcaster', sheetId: 'bestiary-final-adult-spellcasters3', col: 0, row: 1, label: 'Requiem Dragon (Adult, Spellcaster)' },
  final_requiem_dragon_young_spellcaster: { id: 'final_requiem_dragon_young_spellcaster', sheetId: 'bestiary-final-adult-spellcasters3', col: 1, row: 1, label: 'Requiem Dragon (Young, Spellcaster)' },
  // bestiary-final-ancient-spellcasters1
  final_omen_dragon_ancient_spellcaster: { id: 'final_omen_dragon_ancient_spellcaster', sheetId: 'bestiary-final-ancient-spellcasters1', col: 0, row: 0, label: 'Omen Dragon (Ancient, Spellcaster)' },
  final_whisper_dragon_ancient_spellcaster: { id: 'final_whisper_dragon_ancient_spellcaster', sheetId: 'bestiary-final-ancient-spellcasters1', col: 1, row: 0, label: 'Whisper Dragon (Ancient, Spellcaster)' },
  final_conspirator_dragon_ancient_spellcaster: { id: 'final_conspirator_dragon_ancient_spellcaster', sheetId: 'bestiary-final-ancient-spellcasters1', col: 0, row: 1, label: 'Conspirator Dragon (Ancient, Spellcaster)' },
  final_resurrection_dragon_ancient_spellcaster: { id: 'final_resurrection_dragon_ancient_spellcaster', sheetId: 'bestiary-final-ancient-spellcasters1', col: 1, row: 1, label: 'Resurrection Dragon (Ancient, Spellcaster)' },
  // bestiary-final-ancient-bikkhasura
  final_despair_dragon_ancient_spellcaster: { id: 'final_despair_dragon_ancient_spellcaster', sheetId: 'bestiary-final-ancient-bikkhasura', col: 0, row: 0, label: 'Despair Dragon (Ancient, Spellcaster)' },
  final_mirage_dragon_ancient_spellcaster: { id: 'final_mirage_dragon_ancient_spellcaster', sheetId: 'bestiary-final-ancient-bikkhasura', col: 1, row: 0, label: 'Mirage Dragon (Ancient, Spellcaster)' },
  final_bikkhasura: { id: 'final_bikkhasura', sheetId: 'bestiary-final-ancient-bikkhasura', col: 0, row: 1, label: 'Bikkhasura' },
  final_skittering_slayer: { id: 'final_skittering_slayer', sheetId: 'bestiary-final-ancient-bikkhasura', col: 1, row: 1, label: 'Skittering Slayer' },
  // bestiary-titan4-epic-beasts
  titan4_phoenix: { id: 'titan4_phoenix', sheetId: 'bestiary-titan4-epic-beasts', col: 0, row: 0, label: 'Phoenix' },
  titan4_grootslang: { id: 'titan4_grootslang', sheetId: 'bestiary-titan4-epic-beasts', col: 1, row: 0, label: 'Grootslang' },
  titan4_gbahali: { id: 'titan4_gbahali', sheetId: 'bestiary-titan4-epic-beasts', col: 0, row: 1, label: 'Gbahali' },
  titan4_garadasura: { id: 'titan4_garadasura', sheetId: 'bestiary-titan4-epic-beasts', col: 1, row: 1, label: 'Garadasura' },
  // bestiary-titan4-sot-colossi1
  titan4_living_sun_spire: { id: 'titan4_living_sun_spire', sheetId: 'bestiary-titan4-sot-colossi1', col: 0, row: 0, label: 'Living Sun-Spire' },
  titan4_gold_defender: { id: 'titan4_gold_defender', sheetId: 'bestiary-titan4-sot-colossi1', col: 1, row: 0, label: 'Gold Defender' },
  titan4_screaming_sulfur: { id: 'titan4_screaming_sulfur', sheetId: 'bestiary-titan4-sot-colossi1', col: 0, row: 1, label: 'Screaming Sulfur' },
  titan4_kilia_mwibo: { id: 'titan4_kilia_mwibo', sheetId: 'bestiary-titan4-sot-colossi1', col: 1, row: 1, label: 'Kilia Mwibo' },
  // bestiary-titan4-sot-colossi2
  titan4_avatar_of_walkena: { id: 'titan4_avatar_of_walkena', sheetId: 'bestiary-titan4-sot-colossi2', col: 0, row: 0, label: 'Avatar Of Walkena' },
  titan4_red_commander_ant: { id: 'titan4_red_commander_ant', sheetId: 'bestiary-titan4-sot-colossi2', col: 1, row: 0, label: 'Red Commander Ant' },
  titan4_red_queen: { id: 'titan4_red_queen', sheetId: 'bestiary-titan4-sot-colossi2', col: 0, row: 1, label: 'Red Queen' },
  titan4_hivebound_arboreal: { id: 'titan4_hivebound_arboreal', sheetId: 'bestiary-titan4-sot-colossi2', col: 1, row: 1, label: 'Hivebound Arboreal' },
  // bestiary-titan4-sot-apocalypse
  titan4_apocalypse_ant_swarm: { id: 'titan4_apocalypse_ant_swarm', sheetId: 'bestiary-titan4-sot-apocalypse', col: 0, row: 0, label: 'Apocalypse Ant Swarm' },
  titan4_cataclysm_beetle: { id: 'titan4_cataclysm_beetle', sheetId: 'bestiary-titan4-sot-apocalypse', col: 1, row: 0, label: 'Cataclysm Beetle' },
  titan4_gluttonworm: { id: 'titan4_gluttonworm', sheetId: 'bestiary-titan4-sot-apocalypse', col: 0, row: 1, label: 'Gluttonworm' },
  titan4_aspect_of_hunger: { id: 'titan4_aspect_of_hunger', sheetId: 'bestiary-titan4-sot-apocalypse', col: 1, row: 1, label: 'Aspect of Hunger' },
  // bestiary-titan4-sot-finale
  titan4_taapundo: { id: 'titan4_taapundo', sheetId: 'bestiary-titan4-sot-finale', col: 0, row: 0, label: 'Ta\'apundo' },
  titan4_aspect_of_insects: { id: 'titan4_aspect_of_insects', sheetId: 'bestiary-titan4-sot-finale', col: 1, row: 0, label: 'Aspect of Insects' },
  titan4_slana: { id: 'titan4_slana', sheetId: 'bestiary-titan4-sot-finale', col: 0, row: 1, label: 'Slana' },
  titan4_deluded_mob: { id: 'titan4_deluded_mob', sheetId: 'bestiary-titan4-sot-finale', col: 1, row: 1, label: 'Deluded Mob' },
  // bestiary-titan4-dragons-sovereign
  titan4_sovereign_dragon_adult: { id: 'titan4_sovereign_dragon_adult', sheetId: 'bestiary-titan4-dragons-sovereign', col: 0, row: 0, label: 'Sovereign Dragon (Adult)' },
  titan4_diabolic_dragon_adult: { id: 'titan4_diabolic_dragon_adult', sheetId: 'bestiary-titan4-dragons-sovereign', col: 1, row: 0, label: 'Diabolic Dragon (Adult)' },
  titan4_despair_dragon_adult: { id: 'titan4_despair_dragon_adult', sheetId: 'bestiary-titan4-dragons-sovereign', col: 0, row: 1, label: 'Despair Dragon (Adult)' },
  titan4_augnagar: { id: 'titan4_augnagar', sheetId: 'bestiary-titan4-dragons-sovereign', col: 1, row: 1, label: 'Augnagar' },
  // bestiary-titan4-ancient-spellcasters1
  titan4_adamantine_dragon_ancient_spellcaster: { id: 'titan4_adamantine_dragon_ancient_spellcaster', sheetId: 'bestiary-titan4-ancient-spellcasters1', col: 0, row: 0, label: 'Adamantine Dragon (Ancient, Spellcaster)' },
  titan4_empyreal_dragon_ancient_spellcaster: { id: 'titan4_empyreal_dragon_ancient_spellcaster', sheetId: 'bestiary-titan4-ancient-spellcasters1', col: 1, row: 0, label: 'Empyreal Dragon (Ancient, Spellcaster)' },
  titan4_fortune_dragon_ancient_spellcaster: { id: 'titan4_fortune_dragon_ancient_spellcaster', sheetId: 'bestiary-titan4-ancient-spellcasters1', col: 0, row: 1, label: 'Fortune Dragon (Ancient, Spellcaster)' },
  titan4_horned_dragon_ancient_spellcaster: { id: 'titan4_horned_dragon_ancient_spellcaster', sheetId: 'bestiary-titan4-ancient-spellcasters1', col: 1, row: 1, label: 'Horned Dragon (Ancient, Spellcaster)' },
  // bestiary-titan4-ancient-spellcasters2
  titan4_diabolic_dragon_ancient_spellcaster: { id: 'titan4_diabolic_dragon_ancient_spellcaster', sheetId: 'bestiary-titan4-ancient-spellcasters2', col: 0, row: 0, label: 'Diabolic Dragon (Ancient, Spellcaster)' },
  titan4_cinder_dragon_ancient_spellcaster: { id: 'titan4_cinder_dragon_ancient_spellcaster', sheetId: 'bestiary-titan4-ancient-spellcasters2', col: 1, row: 0, label: 'Cinder Dragon (Ancient, Spellcaster)' },
  titan4_rune_dragon_ancient_spellcaster: { id: 'titan4_rune_dragon_ancient_spellcaster', sheetId: 'bestiary-titan4-ancient-spellcasters2', col: 0, row: 1, label: 'Rune Dragon (Ancient, Spellcaster)' },
  titan4_coral_dragon_ancient_spellcaster: { id: 'titan4_coral_dragon_ancient_spellcaster', sheetId: 'bestiary-titan4-ancient-spellcasters2', col: 1, row: 1, label: 'Coral Dragon (Ancient, Spellcaster)' },
  // bestiary-exp7-npc-civic
  exp7_adept: { id: 'exp7_adept', sheetId: 'bestiary-exp7-npc-civic', col: 0, row: 0, label: 'Adept' },
  exp7_gnome_philomath: { id: 'exp7_gnome_philomath', sheetId: 'bestiary-exp7-npc-civic', col: 1, row: 0, label: 'Gnome Philomath' },
  exp7_obsessive_researcher: { id: 'exp7_obsessive_researcher', sheetId: 'bestiary-exp7-npc-civic', col: 2, row: 0, label: 'Obsessive Researcher' },
  exp7_aiuvarin_translator: { id: 'exp7_aiuvarin_translator', sheetId: 'bestiary-exp7-npc-civic', col: 3, row: 0, label: 'Aiuvarin Translator' },
  exp7_drover: { id: 'exp7_drover', sheetId: 'bestiary-exp7-npc-civic', col: 0, row: 1, label: 'Drover' },
  exp7_political_upstart: { id: 'exp7_political_upstart', sheetId: 'bestiary-exp7-npc-civic', col: 1, row: 1, label: 'Political Upstart' },
  exp7_torchbearer: { id: 'exp7_torchbearer', sheetId: 'bestiary-exp7-npc-civic', col: 2, row: 1, label: 'Torchbearer' },
  exp7_local_herbalist: { id: 'exp7_local_herbalist', sheetId: 'bestiary-exp7-npc-civic', col: 3, row: 1, label: 'Local Herbalist' },
  // bestiary-exp7-npc-trades
  exp7_mechanic: { id: 'exp7_mechanic', sheetId: 'bestiary-exp7-npc-trades', col: 0, row: 0, label: 'Mechanic' },
  exp7_orc_agriculturist: { id: 'exp7_orc_agriculturist', sheetId: 'bestiary-exp7-npc-trades', col: 1, row: 0, label: 'Orc Agriculturist' },
  exp7_construction_worker: { id: 'exp7_construction_worker', sheetId: 'bestiary-exp7-npc-trades', col: 2, row: 0, label: 'Construction Worker' },
  exp7_driver: { id: 'exp7_driver', sheetId: 'bestiary-exp7-npc-trades', col: 3, row: 0, label: 'Driver' },
  exp7_smith: { id: 'exp7_smith', sheetId: 'bestiary-exp7-npc-trades', col: 0, row: 1, label: 'Smith' },
  exp7_tonic_merchant: { id: 'exp7_tonic_merchant', sheetId: 'bestiary-exp7-npc-trades', col: 1, row: 1, label: 'Tonic Merchant' },
  exp7_forlorn_artist: { id: 'exp7_forlorn_artist', sheetId: 'bestiary-exp7-npc-trades', col: 2, row: 1, label: 'Forlorn Artist' },
  exp7_mime: { id: 'exp7_mime', sheetId: 'bestiary-exp7-npc-trades', col: 3, row: 1, label: 'Mime' },
  // bestiary-exp7-npc-watch
  exp7_archer_sentry: { id: 'exp7_archer_sentry', sheetId: 'bestiary-exp7-npc-watch', col: 0, row: 0, label: 'Archer Sentry' },
  exp7_watch_officer: { id: 'exp7_watch_officer', sheetId: 'bestiary-exp7-npc-watch', col: 1, row: 0, label: 'Watch Officer' },
  exp7_palace_guard: { id: 'exp7_palace_guard', sheetId: 'bestiary-exp7-npc-watch', col: 2, row: 0, label: 'Palace Guard' },
  exp7_tidewater_guard: { id: 'exp7_tidewater_guard', sheetId: 'bestiary-exp7-npc-watch', col: 3, row: 0, label: 'Tidewater Guard' },
  exp7_captain_of_the_guard: { id: 'exp7_captain_of_the_guard', sheetId: 'bestiary-exp7-npc-watch', col: 0, row: 1, label: 'Captain Of The Guard' },
  exp7_warden: { id: 'exp7_warden', sheetId: 'bestiary-exp7-npc-watch', col: 1, row: 1, label: 'Warden' },
  exp7_gendarme: { id: 'exp7_gendarme', sheetId: 'bestiary-exp7-npc-watch', col: 2, row: 1, label: 'Gendarme' },
  exp7_elven_court_guard: { id: 'exp7_elven_court_guard', sheetId: 'bestiary-exp7-npc-watch', col: 3, row: 1, label: 'Elven Court Guard' },
  // bestiary-exp7-npc-wilds
  exp7_tripkee_scout: { id: 'exp7_tripkee_scout', sheetId: 'bestiary-exp7-npc-wilds', col: 0, row: 0, label: 'Tripkee Scout' },
  exp7_tripkee_camoufleur: { id: 'exp7_tripkee_camoufleur', sheetId: 'bestiary-exp7-npc-wilds', col: 1, row: 0, label: 'Tripkee Camoufleur' },
  exp7_kobold_trapper: { id: 'exp7_kobold_trapper', sheetId: 'bestiary-exp7-npc-wilds', col: 2, row: 0, label: 'Kobold Trapper' },
  exp7_kobold_egg_guardian: { id: 'exp7_kobold_egg_guardian', sheetId: 'bestiary-exp7-npc-wilds', col: 3, row: 0, label: 'Kobold Egg Guardian' },
  exp7_kobold_earth_diver: { id: 'exp7_kobold_earth_diver', sheetId: 'bestiary-exp7-npc-wilds', col: 0, row: 1, label: 'Kobold Earth Diver' },
  exp7_goblin_scavenger: { id: 'exp7_goblin_scavenger', sheetId: 'bestiary-exp7-npc-wilds', col: 1, row: 1, label: 'Goblin Scavenger' },
  exp7_big_boss_goblin: { id: 'exp7_big_boss_goblin', sheetId: 'bestiary-exp7-npc-wilds', col: 2, row: 1, label: 'Big Boss Goblin' },
  exp7_orc_gamekeeper: { id: 'exp7_orc_gamekeeper', sheetId: 'bestiary-exp7-npc-wilds', col: 3, row: 1, label: 'Orc Gamekeeper' },
  // bestiary-exp7-npc-specialists
  exp7_gnome_daredevil: { id: 'exp7_gnome_daredevil', sheetId: 'bestiary-exp7-npc-specialists', col: 0, row: 0, label: 'Gnome Daredevil' },
  exp7_gnome_conservationist: { id: 'exp7_gnome_conservationist', sheetId: 'bestiary-exp7-npc-specialists', col: 1, row: 0, label: 'Gnome Conservationist' },
  exp7_catfolk_name_collector: { id: 'exp7_catfolk_name_collector', sheetId: 'bestiary-exp7-npc-specialists', col: 2, row: 0, label: 'Catfolk Name Collector' },
  exp7_halfling_yarnspinner: { id: 'exp7_halfling_yarnspinner', sheetId: 'bestiary-exp7-npc-specialists', col: 3, row: 0, label: 'Halfling Yarnspinner' },
  exp7_iruxi_masked_mummer: { id: 'exp7_iruxi_masked_mummer', sheetId: 'bestiary-exp7-npc-specialists', col: 0, row: 1, label: 'Iruxi Masked Mummer' },
  exp7_dromaar_lorekeeper: { id: 'exp7_dromaar_lorekeeper', sheetId: 'bestiary-exp7-npc-specialists', col: 1, row: 1, label: 'Dromaar Lorekeeper' },
  exp7_hobgoblin_spellbreaker: { id: 'exp7_hobgoblin_spellbreaker', sheetId: 'bestiary-exp7-npc-specialists', col: 2, row: 1, label: 'Hobgoblin Spellbreaker' },
  exp7_hobgoblin_vanguard: { id: 'exp7_hobgoblin_vanguard', sheetId: 'bestiary-exp7-npc-specialists', col: 3, row: 1, label: 'Hobgoblin Vanguard' },
  // bestiary-exp7-npc-adventurers
  exp7_beast_tamer: { id: 'exp7_beast_tamer', sheetId: 'bestiary-exp7-npc-adventurers', col: 0, row: 0, label: 'Beast Tamer' },
  exp7_bounty_hunter: { id: 'exp7_bounty_hunter', sheetId: 'bestiary-exp7-npc-adventurers', col: 1, row: 0, label: 'Bounty Hunter' },
  exp7_pack_leader: { id: 'exp7_pack_leader', sheetId: 'bestiary-exp7-npc-adventurers', col: 2, row: 0, label: 'Pack Leader' },
  exp7_castaway: { id: 'exp7_castaway', sheetId: 'bestiary-exp7-npc-adventurers', col: 3, row: 0, label: 'Castaway' },
  exp7_subaquatic_marauder: { id: 'exp7_subaquatic_marauder', sheetId: 'bestiary-exp7-npc-adventurers', col: 0, row: 1, label: 'Subaquatic Marauder' },
  exp7_ocean_nomad: { id: 'exp7_ocean_nomad', sheetId: 'bestiary-exp7-npc-adventurers', col: 1, row: 1, label: 'Ocean Nomad' },
  exp7_gamekeeper: { id: 'exp7_gamekeeper', sheetId: 'bestiary-exp7-npc-adventurers', col: 2, row: 1, label: 'Gamekeeper' },
  exp7_mountain_guardian: { id: 'exp7_mountain_guardian', sheetId: 'bestiary-exp7-npc-adventurers', col: 3, row: 1, label: 'Mountain Guardian' },
  // bestiary-exp7-npc-high-tier
  exp7_tournament_combatant: { id: 'exp7_tournament_combatant', sheetId: 'bestiary-exp7-npc-high-tier', col: 0, row: 0, label: 'Tournament Combatant' },
  exp7_dedicated_druid: { id: 'exp7_dedicated_druid', sheetId: 'bestiary-exp7-npc-high-tier', col: 1, row: 0, label: 'Dedicated Druid' },
  exp7_departmental_chair: { id: 'exp7_departmental_chair', sheetId: 'bestiary-exp7-npc-high-tier', col: 2, row: 0, label: 'Departmental Chair' },
  exp7_therapeutic_healer: { id: 'exp7_therapeutic_healer', sheetId: 'bestiary-exp7-npc-high-tier', col: 3, row: 0, label: 'Therapeutic Healer' },
  exp7_mixed_martial_artist: { id: 'exp7_mixed_martial_artist', sheetId: 'bestiary-exp7-npc-high-tier', col: 0, row: 1, label: 'Mixed Martial Artist' },
  exp7_woolly_wrangler: { id: 'exp7_woolly_wrangler', sheetId: 'bestiary-exp7-npc-high-tier', col: 1, row: 1, label: 'Woolly Wrangler' },
  exp7_tree_singer: { id: 'exp7_tree_singer', sheetId: 'bestiary-exp7-npc-high-tier', col: 2, row: 1, label: 'Tree Singer' },
  exp7_peerless_healer: { id: 'exp7_peerless_healer', sheetId: 'bestiary-exp7-npc-high-tier', col: 3, row: 1, label: 'Peerless Healer' },
  // bestiary-exp7-npc-mystics-champions
  exp7_prophet: { id: 'exp7_prophet', sheetId: 'bestiary-exp7-npc-mystics-champions', col: 0, row: 0, label: 'Prophet' },
  exp7_sibyl: { id: 'exp7_sibyl', sheetId: 'bestiary-exp7-npc-mystics-champions', col: 1, row: 0, label: 'Sibyl' },
  exp7_exuberant_apprentice: { id: 'exp7_exuberant_apprentice', sheetId: 'bestiary-exp7-npc-mystics-champions', col: 2, row: 0, label: 'Exuberant Apprentice' },
  exp7_razzle_dazzler: { id: 'exp7_razzle_dazzler', sheetId: 'bestiary-exp7-npc-mystics-champions', col: 3, row: 0, label: 'Razzle Dazzler' },
  exp7_rocketeer: { id: 'exp7_rocketeer', sheetId: 'bestiary-exp7-npc-mystics-champions', col: 0, row: 1, label: 'Rocketeer' },
  exp7_gunwitch: { id: 'exp7_gunwitch', sheetId: 'bestiary-exp7-npc-mystics-champions', col: 1, row: 1, label: 'Gunwitch' },
  exp7_god_caller: { id: 'exp7_god_caller', sheetId: 'bestiary-exp7-npc-mystics-champions', col: 2, row: 1, label: 'God Caller' },
  exp7_juggernaut: { id: 'exp7_juggernaut', sheetId: 'bestiary-exp7-npc-mystics-champions', col: 3, row: 1, label: 'Juggernaut' },
  // bestiary-exp7-sot-early
  exp7_binji: { id: 'exp7_binji', sheetId: 'bestiary-exp7-sot-early', col: 0, row: 0, label: 'Binji' },
  exp7_khefak_scuttler: { id: 'exp7_khefak_scuttler', sheetId: 'bestiary-exp7-sot-early', col: 1, row: 0, label: 'Khefak Scuttler' },
  exp7_giant_worker_bee: { id: 'exp7_giant_worker_bee', sheetId: 'bestiary-exp7-sot-early', col: 2, row: 0, label: 'Giant Worker Bee' },
  exp7_giant_mining_bee: { id: 'exp7_giant_mining_bee', sheetId: 'bestiary-exp7-sot-early', col: 3, row: 0, label: 'Giant Mining Bee' },
  exp7_sicklehand_construct: { id: 'exp7_sicklehand_construct', sheetId: 'bestiary-exp7-sot-early', col: 0, row: 1, label: 'Sicklehand Construct' },
  exp7_anadi_seeker: { id: 'exp7_anadi_seeker', sheetId: 'bestiary-exp7-sot-early', col: 1, row: 1, label: 'Anadi Seeker' },
  exp7_anadi_lurker: { id: 'exp7_anadi_lurker', sheetId: 'bestiary-exp7-sot-early', col: 2, row: 1, label: 'Anadi Lurker' },
  exp7_anadi_fateweaver: { id: 'exp7_anadi_fateweaver', sheetId: 'bestiary-exp7-sot-early', col: 3, row: 1, label: 'Anadi Fateweaver' },
  // bestiary-exp7-sot-mwangi
  exp7_formian_worker: { id: 'exp7_formian_worker', sheetId: 'bestiary-exp7-sot-mwangi', col: 0, row: 0, label: 'Formian Worker' },
  exp7_ikeshti_brood_minder: { id: 'exp7_ikeshti_brood_minder', sheetId: 'bestiary-exp7-sot-mwangi', col: 1, row: 0, label: 'Ikeshti Brood-Minder' },
  exp7_thasteron_khefak: { id: 'exp7_thasteron_khefak', sheetId: 'bestiary-exp7-sot-mwangi', col: 2, row: 0, label: 'Thasteron Khefak' },
  exp7_umbo: { id: 'exp7_umbo', sheetId: 'bestiary-exp7-sot-mwangi', col: 3, row: 0, label: 'Umbo' },
  exp7_damibwa: { id: 'exp7_damibwa', sheetId: 'bestiary-exp7-sot-mwangi', col: 0, row: 1, label: 'Damibwa' },
  exp7_grippli_skirmisher: { id: 'exp7_grippli_skirmisher', sheetId: 'bestiary-exp7-sot-mwangi', col: 1, row: 1, label: 'Grippli Skirmisher' },
  exp7_grippli_jinxer: { id: 'exp7_grippli_jinxer', sheetId: 'bestiary-exp7-sot-mwangi', col: 2, row: 1, label: 'Grippli Jinxer' },
  exp7_i_iko_dragon: { id: 'exp7_i_iko_dragon', sheetId: 'bestiary-exp7-sot-mwangi', col: 3, row: 1, label: 'I\'iko Dragon' },
  // bestiary-exp7-sot-temple
  exp7_serpentfolk_granitescale: { id: 'exp7_serpentfolk_granitescale', sheetId: 'bestiary-exp7-sot-temple', col: 0, row: 0, label: 'Serpentfolk Granitescale' },
  exp7_serpentfolk_venom_caller: { id: 'exp7_serpentfolk_venom_caller', sheetId: 'bestiary-exp7-sot-temple', col: 1, row: 0, label: 'Serpentfolk Venom Caller' },
  exp7_boggard_hunter: { id: 'exp7_boggard_hunter', sheetId: 'bestiary-exp7-sot-temple', col: 2, row: 0, label: 'Boggard Hunter' },
  exp7_golgopo: { id: 'exp7_golgopo', sheetId: 'bestiary-exp7-sot-temple', col: 3, row: 0, label: 'Golgopo' },
  exp7_old_thrasher: { id: 'exp7_old_thrasher', sheetId: 'bestiary-exp7-sot-temple', col: 0, row: 1, label: 'Old Thrasher' },
  exp7_bog_mummy_amalgamation: { id: 'exp7_bog_mummy_amalgamation', sheetId: 'bestiary-exp7-sot-temple', col: 1, row: 1, label: 'Bog Mummy Amalgamation' },
  exp7_reborn_sun_hunter: { id: 'exp7_reborn_sun_hunter', sheetId: 'bestiary-exp7-sot-temple', col: 2, row: 1, label: 'Reborn Sun Hunter' },
  exp7_reborn_sun_mage: { id: 'exp7_reborn_sun_mage', sheetId: 'bestiary-exp7-sot-temple', col: 3, row: 1, label: 'Reborn Sun Mage' },
  // bestiary-exp7-sot-high
  exp7_contemplative_meditant: { id: 'exp7_contemplative_meditant', sheetId: 'bestiary-exp7-sot-high', col: 0, row: 0, label: 'Contemplative Meditant' },
  exp7_contemplative_mentor: { id: 'exp7_contemplative_mentor', sheetId: 'bestiary-exp7-sot-high', col: 1, row: 0, label: 'Contemplative Mentor' },
  exp7_red_guard_ant: { id: 'exp7_red_guard_ant', sheetId: 'bestiary-exp7-sot-high', col: 2, row: 0, label: 'Red Guard Ant' },
  exp7_alate_ant: { id: 'exp7_alate_ant', sheetId: 'bestiary-exp7-sot-high', col: 3, row: 0, label: 'Alate Ant' },
  exp7_formian_queen: { id: 'exp7_formian_queen', sheetId: 'bestiary-exp7-sot-high', col: 0, row: 1, label: 'Formian Queen' },
  exp7_shobhad_enforcer: { id: 'exp7_shobhad_enforcer', sheetId: 'bestiary-exp7-sot-high', col: 1, row: 1, label: 'Shobhad Enforcer' },
  exp7_lignified_adamantine_golem: { id: 'exp7_lignified_adamantine_golem', sheetId: 'bestiary-exp7-sot-high', col: 2, row: 1, label: 'Lignified Adamantine Golem' },
  exp7_ravager_of_tindalos: { id: 'exp7_ravager_of_tindalos', sheetId: 'bestiary-exp7-sot-high', col: 3, row: 1, label: 'Ravager Of Tindalos' },
  // bestiary-titan2-troops-civic
  titan2_conscript_squad: { id: 'titan2_conscript_squad', sheetId: 'bestiary-titan2-troops-civic', col: 0, row: 0, label: 'Conscript Squad' },
  titan2_city_guard_squadron: { id: 'titan2_city_guard_squadron', sheetId: 'bestiary-titan2-troops-civic', col: 1, row: 0, label: 'City Guard Squadron' },
  titan2_line_infantry: { id: 'titan2_line_infantry', sheetId: 'bestiary-titan2-troops-civic', col: 0, row: 1, label: 'Line Infantry' },
  titan2_arrester_squadron: { id: 'titan2_arrester_squadron', sheetId: 'bestiary-titan2-troops-civic', col: 1, row: 1, label: 'Arrester Squadron' },
  // bestiary-titan2-troops-warband
  titan2_goblin_get_gang: { id: 'titan2_goblin_get_gang', sheetId: 'bestiary-titan2-troops-warband', col: 0, row: 0, label: 'Goblin Get Gang' },
  titan2_hobgoblin_battalion: { id: 'titan2_hobgoblin_battalion', sheetId: 'bestiary-titan2-troops-warband', col: 1, row: 0, label: 'Hobgoblin Battalion' },
  titan2_orc_skullcrushers: { id: 'titan2_orc_skullcrushers', sheetId: 'bestiary-titan2-troops-warband', col: 0, row: 1, label: 'Orc Skullcrushers' },
  titan2_dwarf_battalion: { id: 'titan2_dwarf_battalion', sheetId: 'bestiary-titan2-troops-warband', col: 1, row: 1, label: 'Dwarf Battalion' },
  // bestiary-titan2-troops-cavalry-rogues
  titan2_heavy_cavalry: { id: 'titan2_heavy_cavalry', sheetId: 'bestiary-titan2-troops-cavalry-rogues', col: 0, row: 0, label: 'Heavy Cavalry' },
  titan2_hellknight_cavalry_brigade: { id: 'titan2_hellknight_cavalry_brigade', sheetId: 'bestiary-titan2-troops-cavalry-rogues', col: 1, row: 0, label: 'Hellknight Cavalry Brigade' },
  titan2_bandit_gang: { id: 'titan2_bandit_gang', sheetId: 'bestiary-titan2-troops-cavalry-rogues', col: 0, row: 1, label: 'Bandit Gang' },
  titan2_mercenary_band: { id: 'titan2_mercenary_band', sheetId: 'bestiary-titan2-troops-cavalry-rogues', col: 1, row: 1, label: 'Mercenary Band' },
  // bestiary-titan2-troops-mystic-undead
  titan2_watchmage_squadron: { id: 'titan2_watchmage_squadron', sheetId: 'bestiary-titan2-troops-mystic-undead', col: 0, row: 0, label: 'Watchmage Squadron' },
  titan2_shambler_troop: { id: 'titan2_shambler_troop', sheetId: 'bestiary-titan2-troops-mystic-undead', col: 1, row: 0, label: 'Shambler Troop' },
  titan2_ghostly_mob: { id: 'titan2_ghostly_mob', sheetId: 'bestiary-titan2-troops-mystic-undead', col: 0, row: 1, label: 'Ghostly Mob' },
  titan2_corn_leshy_throng: { id: 'titan2_corn_leshy_throng', sheetId: 'bestiary-titan2-troops-mystic-undead', col: 1, row: 1, label: 'Corn Leshy Throng' },
  // bestiary-titan2-ancient-dragons
  titan2_horned_dragon_ancient: { id: 'titan2_horned_dragon_ancient', sheetId: 'bestiary-titan2-ancient-dragons', col: 0, row: 0, label: 'Horned Dragon (Ancient)' },
  titan2_adamantine_dragon_ancient: { id: 'titan2_adamantine_dragon_ancient', sheetId: 'bestiary-titan2-ancient-dragons', col: 1, row: 0, label: 'Adamantine Dragon (Ancient)' },
  titan2_empyreal_dragon_ancient: { id: 'titan2_empyreal_dragon_ancient', sheetId: 'bestiary-titan2-ancient-dragons', col: 0, row: 1, label: 'Empyreal Dragon (Ancient)' },
  titan2_fortune_dragon_ancient: { id: 'titan2_fortune_dragon_ancient', sheetId: 'bestiary-titan2-ancient-dragons', col: 1, row: 1, label: 'Fortune Dragon (Ancient)' },
  // bestiary-titan2-dark-dragons
  titan2_despair_dragon_ancient: { id: 'titan2_despair_dragon_ancient', sheetId: 'bestiary-titan2-dark-dragons', col: 0, row: 0, label: 'Despair Dragon (Ancient)' },
  titan2_rune_dragon_ancient: { id: 'titan2_rune_dragon_ancient', sheetId: 'bestiary-titan2-dark-dragons', col: 1, row: 0, label: 'Rune Dragon (Ancient)' },
  titan2_diabolic_dragon_ancient: { id: 'titan2_diabolic_dragon_ancient', sheetId: 'bestiary-titan2-dark-dragons', col: 0, row: 1, label: 'Diabolic Dragon (Ancient)' },
  titan2_requiem_dragon_ancient: { id: 'titan2_requiem_dragon_ancient', sheetId: 'bestiary-titan2-dark-dragons', col: 1, row: 1, label: 'Requiem Dragon (Ancient)' },
  // bestiary-titan2-mythic-titans
  titan2_elysian_titan: { id: 'titan2_elysian_titan', sheetId: 'bestiary-titan2-mythic-titans', col: 0, row: 0, label: 'Elysian Titan' },
  titan2_thanatotic_titan: { id: 'titan2_thanatotic_titan', sheetId: 'bestiary-titan2-mythic-titans', col: 1, row: 0, label: 'Thanatotic Titan' },
  titan2_hekatonkheires_titan: { id: 'titan2_hekatonkheires_titan', sheetId: 'bestiary-titan2-mythic-titans', col: 0, row: 1, label: 'Hekatonkheires Titan' },
  titan2_tarn_linnorm: { id: 'titan2_tarn_linnorm', sheetId: 'bestiary-titan2-mythic-titans', col: 1, row: 1, label: 'Tarn Linnorm' },
  // bestiary-titan2-colossi-behemoths
  titan2_tor_linnorm: { id: 'titan2_tor_linnorm', sheetId: 'bestiary-titan2-colossi-behemoths', col: 0, row: 0, label: 'Tor Linnorm' },
  titan2_terotricus: { id: 'titan2_terotricus', sheetId: 'bestiary-titan2-colossi-behemoths', col: 1, row: 0, label: 'Terotricus' },
  titan2_dibrasgorth: { id: 'titan2_dibrasgorth', sheetId: 'bestiary-titan2-colossi-behemoths', col: 0, row: 1, label: 'Dibrasgorth' },
  titan2_volnagur: { id: 'titan2_volnagur', sheetId: 'bestiary-titan2-colossi-behemoths', col: 1, row: 1, label: 'Volnagur' },
  // bestiary-titan3-troops-final
  titan3_bill_band: { id: 'titan3_bill_band', sheetId: 'bestiary-titan3-troops-final', col: 0, row: 0, label: 'Bill-Band' },
  titan3_velociraptor_pack: { id: 'titan3_velociraptor_pack', sheetId: 'bestiary-titan3-troops-final', col: 1, row: 0, label: 'Velociraptor Pack' },
  titan3_woodland_scouts: { id: 'titan3_woodland_scouts', sheetId: 'bestiary-titan3-troops-final', col: 0, row: 1, label: 'Woodland Scouts' },
  titan3_sun_warrior_brigade: { id: 'titan3_sun_warrior_brigade', sheetId: 'bestiary-titan3-troops-final', col: 1, row: 1, label: 'Sun Warrior Brigade' },
  // bestiary-titan3-troops-sot
  titan3_gold_defender_garrison: { id: 'titan3_gold_defender_garrison', sheetId: 'bestiary-titan3-troops-sot', col: 0, row: 0, label: 'Gold Defender Garrison' },
  titan3_soul_swarm: { id: 'titan3_soul_swarm', sheetId: 'bestiary-titan3-troops-sot', col: 1, row: 0, label: 'Soul Swarm' },
  titan3_clockwork_clock_tower: { id: 'titan3_clockwork_clock_tower', sheetId: 'bestiary-titan3-troops-sot', col: 0, row: 1, label: 'Clockwork Clock Tower' },
  titan3_ironclad_annihilator_beetle: { id: 'titan3_ironclad_annihilator_beetle', sheetId: 'bestiary-titan3-troops-sot', col: 1, row: 1, label: 'Ironclad Annihilator Beetle' },
  // bestiary-titan3-huge-dinosaurs-beasts
  titan3_hadrosaurid: { id: 'titan3_hadrosaurid', sheetId: 'bestiary-titan3-huge-dinosaurs-beasts', col: 0, row: 0, label: 'Hadrosaurid' },
  titan3_iguanodon: { id: 'titan3_iguanodon', sheetId: 'bestiary-titan3-huge-dinosaurs-beasts', col: 1, row: 0, label: 'Iguanodon' },
  titan3_ankhrav_hive_mother: { id: 'titan3_ankhrav_hive_mother', sheetId: 'bestiary-titan3-huge-dinosaurs-beasts', col: 0, row: 1, label: 'Ankhrav Hive Mother' },
  titan3_giant_hippocampus: { id: 'titan3_giant_hippocampus', sheetId: 'bestiary-titan3-huge-dinosaurs-beasts', col: 1, row: 1, label: 'Giant Hippocampus' },
  // bestiary-titan3-huge-monsters
  titan3_praskith: { id: 'titan3_praskith', sheetId: 'bestiary-titan3-huge-monsters', col: 0, row: 0, label: 'Praskith' },
  titan3_doldrums_heap: { id: 'titan3_doldrums_heap', sheetId: 'bestiary-titan3-huge-monsters', col: 1, row: 0, label: 'Doldrums Heap' },
  titan3_khravgodon: { id: 'titan3_khravgodon', sheetId: 'bestiary-titan3-huge-monsters', col: 0, row: 1, label: 'Khravgodon' },
  titan3_mobogo: { id: 'titan3_mobogo', sheetId: 'bestiary-titan3-huge-monsters', col: 1, row: 1, label: 'Mobogo' },
  // bestiary-titan3-huge-giants-topiary
  titan3_hippopotamus_topiary: { id: 'titan3_hippopotamus_topiary', sheetId: 'bestiary-titan3-huge-giants-topiary', col: 0, row: 0, label: 'Hippopotamus Topiary' },
  titan3_argorth: { id: 'titan3_argorth', sheetId: 'bestiary-titan3-huge-giants-topiary', col: 1, row: 0, label: 'Argorth' },
  titan3_quai_dau_to: { id: 'titan3_quai_dau_to', sheetId: 'bestiary-titan3-huge-giants-topiary', col: 0, row: 1, label: 'Quai Dau To' },
  titan3_grikkitog: { id: 'titan3_grikkitog', sheetId: 'bestiary-titan3-huge-giants-topiary', col: 1, row: 1, label: 'Grikkitog' },
  // bestiary-titan3-adult-dragons
  titan3_coral_dragon_adult: { id: 'titan3_coral_dragon_adult', sheetId: 'bestiary-titan3-adult-dragons', col: 0, row: 0, label: 'Coral Dragon (Adult)' },
  titan3_horned_dragon_adult: { id: 'titan3_horned_dragon_adult', sheetId: 'bestiary-titan3-adult-dragons', col: 1, row: 0, label: 'Horned Dragon (Adult)' },
  titan3_adamantine_dragon_adult: { id: 'titan3_adamantine_dragon_adult', sheetId: 'bestiary-titan3-adult-dragons', col: 0, row: 1, label: 'Adamantine Dragon (Adult)' },
  titan3_mirage_dragon_adult: { id: 'titan3_mirage_dragon_adult', sheetId: 'bestiary-titan3-adult-dragons', col: 1, row: 1, label: 'Mirage Dragon (Adult)' },
  // bestiary-titan3-adult-dragons2
  titan3_empyreal_dragon_adult: { id: 'titan3_empyreal_dragon_adult', sheetId: 'bestiary-titan3-adult-dragons2', col: 0, row: 0, label: 'Empyreal Dragon (Adult)' },
  titan3_fortune_dragon_adult: { id: 'titan3_fortune_dragon_adult', sheetId: 'bestiary-titan3-adult-dragons2', col: 1, row: 0, label: 'Fortune Dragon (Adult)' },
  titan3_whisper_dragon_ancient: { id: 'titan3_whisper_dragon_ancient', sheetId: 'bestiary-titan3-adult-dragons2', col: 0, row: 1, label: 'Whisper Dragon (Ancient)' },
  titan3_resurrection_dragon_ancient: { id: 'titan3_resurrection_dragon_ancient', sheetId: 'bestiary-titan3-adult-dragons2', col: 1, row: 1, label: 'Resurrection Dragon (Ancient)' },
  // bestiary-titan3-epic-colossi
  titan3_giylea: { id: 'titan3_giylea', sheetId: 'bestiary-titan3-epic-colossi', col: 0, row: 0, label: 'Giylea' },
  titan3_lerritan: { id: 'titan3_lerritan', sheetId: 'bestiary-titan3-epic-colossi', col: 1, row: 0, label: 'Lerritan' },
  titan3_sorvuth_ka: { id: 'titan3_sorvuth_ka', sheetId: 'bestiary-titan3-epic-colossi', col: 0, row: 1, label: 'Sorvuth-Ka' },
  titan3_dimari_diji: { id: 'titan3_dimari_diji', sheetId: 'bestiary-titan3-epic-colossi', col: 1, row: 1, label: 'Dimari-Diji' },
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
