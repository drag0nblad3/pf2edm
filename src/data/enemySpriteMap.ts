import { FULLBODY_TOKEN_ASSETS, NPC_GENERATED_PORTRAITS } from './tokenAssetCatalog';
import {
  BESTIARY_FALLBACK_SHEET_METADATA,
  BESTIARY_FALLBACK_SPRITES,
  BESTIARY_SPRITE_URI_PREFIX,
  type BestiaryFallbackSpriteId,
} from './bestiaryFallbackSpriteMetadata';

function bestiarySheetRow(
  compendiumId: string,
  spriteId: BestiaryFallbackSpriteId,
  coverage: EnemySpriteCoverage = 'bespoke'
): EnemySpriteSheetRow {
  const cell = BESTIARY_FALLBACK_SPRITES[spriteId];
  const sheet = BESTIARY_FALLBACK_SHEET_METADATA[cell.sheetId];
  return [
    compendiumId,
    spriteId,
    sheet.assetPath,
    cell.sheetId,
    cell.col,
    cell.row,
    sheet.cols,
    sheet.rows,
    coverage,
    BESTIARY_SPRITE_URI_PREFIX,
  ];
}

const ALL_ENEMY_SPRITE_URLS = {
  ...FULLBODY_TOKEN_ASSETS,
  ...NPC_GENERATED_PORTRAITS,
} as const;

export type EnemySpriteCatalogKey = keyof typeof ALL_ENEMY_SPRITE_URLS;
export type EnemySpriteAssetKey = EnemySpriteCatalogKey | (string & {});
export type EnemySpriteCoverage = 'bespoke' | 'shared';

export interface EnemySpriteSheetCell {
  readonly sheetId: string;
  readonly col: number;
  readonly row: number;
  readonly cols: number;
  readonly rows: number;
}

export interface EnemySpriteEntry {
  readonly compendiumId: string;
  readonly assetKey: EnemySpriteAssetKey;
  readonly assetPath: string;
  readonly url: string;
  readonly coverage: EnemySpriteCoverage;
  readonly sheetCell?: EnemySpriteSheetCell;
}

type EnemySpriteRow = readonly [
  compendiumId: string,
  assetKey: EnemySpriteCatalogKey,
  assetPath: string,
  coverage?: EnemySpriteCoverage,
];

type EnemySpriteSheetRow = readonly [
  compendiumId: string,
  spriteId: string,
  assetPath: string,
  sheetId: string,
  col: number,
  row: number,
  cols?: number,
  rows?: number,
  coverage?: EnemySpriteCoverage,
  uriPrefix?: string,
];

/**
 * Authoritative compendiumId -> sprite asset map.
 * Keeps published bestiary snapshots (creatures.json) unmodified while automatically
 * connecting pinned creature IDs to their bundled token assets and exact file paths.
 */
const ENEMY_SPRITE_ROWS: readonly EnemySpriteRow[] = [
  ['pathfinder-monster-core-2:15EHktvYa21dENni', 'lampadQueen', 'src/assets/images/token_lampad_queen_1796691073390.webp'],
  ['pathfinder-monster-core-2:2P9Kz3QD0tg6Tled', 'okenevemArchon', 'src/assets/images/token_okenevem_archon_1796728554165.webp'],
  ['pathfinder-monster-core-2:44cDgnq0KY88X70E', 'clockworkDragon', 'src/assets/images/token_clockwork_dragon_1796689751770.webp'],
  ['pathfinder-monster-core-2:5Gw0j1Qbh1uXUhkj', 'spiralCenturion', 'src/assets/images/spiral_centurion_token_1796752085493.webp'],
  ['pathfinder-monster-core-2:5YmEdbkqk1IYWL7B', 'earthWisp', 'src/assets/images/token_earth_wisp_1796483639550.webp'],
  ['pathfinder-monster-core-2:7kiT6lveGXWzNo23', 'stygiraFey', 'src/assets/images/token_stygira_fey_1796818275131.jpg'],
  ['pathfinder-monster-core-2:7xZDgCCOkbDAv4Sm', 'azlantiClockworkSoldier', 'src/assets/images/token_azlanti_clockwork_soldier_1796438736752.webp'],
  ['pathfinder-monster-core-2:8bis5VcFFHugSfK0', 'championAutomaton', 'src/assets/images/champion_automaton_token_1796752354659.webp'],
  ['pathfinder-monster-core-2:9FaVwxdsH5w0e114', 'vigiliaAeon', 'src/assets/images/token_vigilia_aeon_1796819951101.jpg'],
  ['pathfinder-monster-core-2:9u9DrehHJk66ix5B', 'tideGiant', 'src/assets/images/tide_giant_token_1796752724446.webp'],
  ['pathfinder-monster-core-2:AfubOmkdmPRctnLX', 'graveknightCaptain', 'src/assets/images/graveknight_captain_token_1796753303478.webp'],
  ['pathfinder-monster-core-2:ANptV6ltBi9C3P1l', 'nucolSahkil', 'src/assets/images/token_nucol_sahkil_1796649628223.webp'],
  ['pathfinder-monster-core-2:aUiKAYpDgBWhGLFz', 'echoSwarm', 'src/assets/images/token_echo_swarm_1796688730009.webp'],
  ['pathfinder-monster-core-2:BV71Dm2SSAObPp0W', 'runeDragon', 'src/assets/images/rune_dragon_token_1796752082837.webp'],
  ['pathfinder-monster-core-2:c8kb958djPh4wXj5', 'behemothHippo', 'src/assets/images/token_behemoth_hippo_1796594103661.webp'],
  ['pathfinder-monster-core-2:cWlkWTHhSUtF50ED', 'shadowSykever', 'src/assets/images/token_shadow_sykever_1796690069384.webp'],
  ['pathfinder-monster-core-2:D1P14zfFcD1Y0vXe', 'desertGiant', 'src/assets/images/token_desert_giant_1796650399038.webp'],
  ['pathfinder-monster-core-2:d8ePlvZTcfKCa6Fm', 'carnivorousBlob', 'src/assets/images/token_carnivorous_blob_1796594104797.webp'],
  ['pathfinder-monster-core-2:dA6UaeIi9wFgBAQO', 'hesperidQueen', 'src/assets/images/token_hesperid_queen_1796686942586.webp'],
  ['pathfinder-monster-core-2:dl5JB5ZgKPcbKEMw', 'kimenhulMastermind', 'src/assets/images/token_kimenhul_mastermind_1796685414919.webp'],
  ['pathfinder-monster-core-2:DPPATAIrZ7rJJtJG', 'stalkerAutomaton', 'src/assets/images/token_stalker_automaton_1796438736588.webp'],
  ['pathfinder-monster-core-2:dZwcLmENWYSneook', 'deepOneElder', 'src/assets/images/token_deep_one_elder_1796728549849.webp'],
  ['pathfinder-monster-core-2:ekC1VHJtexh3AgVv', 'sulfurZombie', 'src/assets/images/token_sulfur_zombie_1796649624982.webp'],
  ['pathfinder-monster-core-2:eLoVtQhKwPBUDSRr', 'tombVanyver', 'src/assets/images/token_tomb_vanyver_1796653607057.webp'],
  ['pathfinder-monster-core-2:Eqyg78faM4mqIoh5', 'girtabliluSentry', 'src/assets/images/token_girtablilu_sentry_1796653609451.webp'],
  ['pathfinder-monster-core-2:FuvlS0DHfooobGiN', 'irlgauntAberration', 'src/assets/images/token_irlgaunt_aberration_1796821352937.jpg'],
  ['pathfinder-monster-core-2:FxGtlYqs1bRrpAuZ', 'tupilaqConstruct', 'src/assets/images/tupilaq_construct_token_1796753304116.webp'],
  ['pathfinder-monster-core-2:G0BuqHfjITO4ZLi3', 'animatedColossus', 'src/assets/images/token_animated_colossus_1796728553816.webp'],
  ['pathfinder-monster-core-2:g6sgRVXnvpjkl2KV', 'citadelNightgaunt', 'src/assets/images/token_citadel_nightgaunt_1796483847232.webp'],
  ['pathfinder-monster-core-2:gCbqUxncPyprgyN5', 'assaultAlloy', 'src/assets/images/assault_alloy_token_1796752355122.webp'],
  ['pathfinder-monster-core-2:GiQhtWnKBE90D3Lr', 'imenteshProtean', 'src/assets/images/imentesh_protean_token_1796753305642.webp'],
  ['pathfinder-monster-core-2:hgtWYKMzyCGPAeLx', 'nymolusStalker', 'src/assets/images/nymolus_stalker_token_1796752086215.webp'],
  ['pathfinder-monster-core-2:HZHEXtTSAxAC01N4', 'clockworkGolem', 'src/assets/images/token_clockwork_golem_1796438409076.webp'],
  ['pathfinder-monster-core-2:IpceyxBj5kTkmQWx', 'phaseDragon', 'src/assets/images/phase_dragon_token_1796750978379.webp'],
  ['pathfinder-monster-core-2:jDJ5XzsSAMDasITG', 'kadamelArchon', 'src/assets/images/token_kadamel_archon_1796690073341.webp'],
  ['pathfinder-monster-core-2:JJOscf3TNaZQ6AW1', 'theletosAeon', 'src/assets/images/token_theletos_aeon_1796819950075.jpg'],
  ['pathfinder-monster-core-2:KerIcyz9XOTkZUdF', 'girtabliluSeer', 'src/assets/images/token_girtablilu_seer_1796594107136.webp'],
  ['pathfinder-monster-core-2:kqbvkWsmrnlziWNp', 'phasmadaemon', 'src/assets/images/token_phasmadaemon_1796689746955.webp'],
  ['pathfinder-monster-core-2:KxVSaTjRAUwTWeDX', 'deepAtrixyl', 'src/assets/images/token_deep_atrixyl_1796649625940.webp'],
  ['pathfinder-monster-core-2:l3ULL4wKnaoOZ51P', 'danavaTitan', 'src/assets/images/token_danava_titan_1796685413874.webp'],
  ['pathfinder-monster-core-2:LwpPOXWeDY2KkL9l', 'doprilluAberration', 'src/assets/images/doprillu_aberration_token_1796752994546.webp'],
  ['pathfinder-monster-core-2:n40ubwOuMGF7HHZ6', 'tombUnrisen', 'src/assets/images/token_tomb_unrisen_1796649627912.webp'],
  ['pathfinder-monster-core-2:NMQwjsdBYJEYvtgu', 'destinyTempest', 'src/assets/images/destiny_tempest_token_1796752353247.webp'],
  ['pathfinder-monster-core-2:o5B1pNYv2hglQa6v', 'icebergClam', 'src/assets/images/iceberg_clam_token_1796752988686.webp'],
  ['pathfinder-monster-core-2:Of7WVNrWgvkwctfE', 'dweomercat', 'src/assets/images/token_dweomercat_1796483844135.webp'],
  ['pathfinder-monster-core-2:oLfyxHNz8IX06ZcU', 'bythosAeon', 'src/assets/images/token_bythos_aeon_1796689384724.webp'],
  ['pathfinder-monster-core-2:OsBQYnlQxDgVNxWp', 'melodyWind', 'src/assets/images/token_melody_wind_1796821350035.jpg'],
  ['pathfinder-monster-core-2:P3jFBFnHhjl6VsLd', 'animatedFurnace', 'src/assets/images/token_animated_furnace_1796818274107.jpg'],
  ['pathfinder-monster-core-2:plgIbSqjCRc7JFFF', 'cinderDragon', 'src/assets/images/token_cinder_dragon_1796591510467.webp'],
  ['pathfinder-monster-core-2:PLHzkMMyajrodRUU', 'vasperchamMaster', 'src/assets/images/token_vaspercham_master_1796728550872.webp'],
  ['pathfinder-monster-core-2:QAa0xdLT9cBxw2zh', 'kelpie', 'src/assets/images/token_kelpie_1796395072286.webp'],
  ['pathfinder-monster-core-2:qdelXqVZKfk1MlAB', 'stridingFire', 'src/assets/images/token_magma_strider_1796653629739.webp'],
  ['pathfinder-monster-core-2:qF9hjssrMjHuVFYK', 'radiantWarden', 'src/assets/images/token_radiant_warden_1796728553767.webp'],
  ['pathfinder-monster-core-2:QIRi0t71ejowE10b', 'houndTindalos', 'src/assets/images/token_hound_tindalos_1796483839881.webp'],
  ['pathfinder-monster-core-2:QkjZNv3kb7BErPHR', 'venatorAeon', 'src/assets/images/venator_aeon_token_1796752360280.webp'],
  ['pathfinder-monster-core-2:qStWCL0wtOuQlqVy', 'graveknightChampion', 'src/assets/images/token_graveknight_champion_1796689380982.webp'],
  ['pathfinder-monster-core-2:RcUtyItT8AAKVpXM', 'aqudelAberration', 'src/assets/images/token_aqudel_aberration_1796819948364.jpg'],
  ['pathfinder-monster-core-2:rEjKVZqLfEC5jdVV', 'viperVine', 'src/assets/images/token_viper_vine_1796821354601.jpg'],
  ['pathfinder-monster-core-2:RGxxXsAMHngLOsCk', 'shriezyxHorror', 'src/assets/images/token_shriezyx_horror_1796594493497.webp'],
  ['pathfinder-monster-core-2:RLpV0XLGZJWjtEYT', 'denizenOfLeng', 'src/assets/images/token_denizen_leng_1796644210799.webp'],
  ['pathfinder-monster-core-2:rxeSI37OvsSoXvYf', 'deimaviggaDevil', 'src/assets/images/token_deimavigga_devil_1796689383598.webp'],
  ['pathfinder-monster-core-2:T4qVNgJRyk1NRfQg', 'exscinderArchon', 'src/assets/images/exscinder_archon_token_1796752721034.webp'],
  ['pathfinder-monster-core-2:TbkLKyfQI6hBwaVo', 'katpaskirDemon', 'src/assets/images/token_katpaskir_demon_1796689750688.webp'],
  ['pathfinder-monster-core-2:TbkQnciNLvcWCrxo', 'izfiitarProtean', 'src/assets/images/token_izfiitar_protean_1796688725999.webp'],
  ['pathfinder-monster-core-2:Tf1eWEQJmFEtcCps', 'sacristanVelstrac', 'src/assets/images/token_sacristan_velstrac_1796819951948.jpg'],
  ['pathfinder-monster-core-2:tHXV7mD747K60656', 'tideRusalka', 'src/assets/images/tide_rusalka_token_1796752990020.webp'],
  ['pathfinder-monster-core-2:tlz1pWkPehmFj6YS', 'magmaScorpion', 'src/assets/images/token_magma_scorpion_1796483641039.webp'],
  ['pathfinder-monster-core-2:TOysExbCm3LNzrDl', 'esenethMonitor', 'src/assets/images/token_eseneth_monitor_1796689748875.webp'],
  ['pathfinder-monster-core-2:U0pKGj1yJemGAXyc', 'sunlitHellcat', 'src/assets/images/token_sunlit_hellcat_1796483842844.webp'],
  ['pathfinder-monster-core-2:v4GX8cUuuA7IyFpl', 'resurrectionDragon', 'src/assets/images/token_resurrection_dragon_1796594489468.webp'],
  ['pathfinder-monster-core-2:V96EY8vLy7alnun9', 'marshMandragora', 'src/assets/images/token_marsh_mandragora_1796644211610.webp'],
  ['pathfinder-monster-core-2:w6MKljfQYYaCYsFR', 'adamantSentinel', 'src/assets/images/token_adamant_sentinel_1796689386454.webp'],
  ['pathfinder-monster-core-2:wHtddmyDuL1l2E6I', 'clockworkMage', 'src/assets/images/token_clockwork_mage_1796587008123.webp'],
  ['pathfinder-monster-core-2:wjcBIL5AuLGaYYXV', 'coralDragon', 'src/assets/images/token_coral_dragon_1796483641730.webp'],
  ['pathfinder-monster-core-2:Wx3R6sU7c2v8x1mC', 'totumFont', 'src/assets/images/totum_font_token_1796752722818.webp'],
  ['pathfinder-monster-core-2:y8bxt4vLmHHy1Xys', 'hyakumeWatcher', 'src/assets/images/hyakume_watcher_token_1796752993172.webp'],
  ['pathfinder-monster-core-2:YMiDUjk65e52z1mU', 'thanadaemonFiend', 'src/assets/images/token_thanadaemon_fiend_1796821356596.jpg'],
  ['pathfinder-monster-core-2:zfy0YOxEAMaeHAWI', 'abrikandiluDemon', 'src/assets/images/token_abrikandilu_demon_1796818267948.jpg'],
  ['pathfinder-monster-core-2:zOJAns7vq3rNPXQ4', 'canyonBodach', 'src/assets/images/token_canyon_bodach_1796650408384.webp'],
  ['pathfinder-monster-core-2:zYVxMOCM8Yqnjn6T', 'eremiteHerald', 'src/assets/images/token_eremite_herald_1796686947043.webp'],
  ['pathfinder-monster-core:00uNOPsU5VognIcB', 'yamarajPsychopomp', 'src/assets/images/token_yamaraj_psychopomp_1796686946926.webp'],
  ['pathfinder-monster-core:085JMzkQqhNEWWWL', 'akhanaAeon', 'src/assets/images/akhana_aeon_token_1796752357048.webp'],
  ['pathfinder-monster-core:0rm0UDbXvwg4sSxQ', 'arborealRegent', 'src/assets/images/token_arboreal_regent_1796593424426.webp', 'shared'],
  ['pathfinder-monster-core:1AZoRkLec47xrTqY', 'waterElemental', 'src/assets/images/token_water_elemental_1796436632303.webp'],
  ['pathfinder-monster-core:1ZRHjuGOluR4IUrs', 'pukwudgieFey', 'src/assets/images/token_pukwudgie_fey_1796818269921.jpg'],
  ['pathfinder-monster-core:2A7jnl9tpmeTBkQy', 'sargassumHeap', 'src/assets/images/token_sargassum_heap_1796818268548.jpg'],
  ['pathfinder-monster-core:3QyqHIuAXE3YVLUh', 'phistophilusDevil', 'src/assets/images/token_phistophilus_devil_1796821353361.jpg'],
  ['pathfinder-monster-core:4n0nhynklrs2iHUJ', 'earthScamp', 'src/assets/images/token_earth_scamp_1796484546448.webp'],
  ['pathfinder-monster-core:6FW3MILVXOy6mMrY', 'osirianGuardian', 'src/assets/images/token_osirian_guardian_1796593422230.webp'],
  ['pathfinder-monster-core:6UrgCT8MwC8CeGbu', 'brimorakDemon', 'src/assets/images/token_brimorak_demon_1796594493093.webp'],
  ['pathfinder-monster-core:6VOX4biqPtAE7y3g', 'aeolaekaAzata', 'src/assets/images/aeolaeka_azata_token_1796752718960.webp'],
  ['pathfinder-monster-core:6wPW2dvpt86Ou6bL', 'ratSwarm', 'src/assets/images/token_rat_swarm_1796587000849.webp'],
  ['pathfinder-monster-core:7ikLoTK1gQJ08YDR', 'conspiratorDragon', 'src/assets/images/token_conspirator_dragon_1796685419772.webp'],
  ['pathfinder-monster-core:7v1gykqjBO1YHDfu', 'axiomiteHerald', 'src/assets/images/token_axiomite_herald_1796261767498.webp'],
  ['pathfinder-monster-core:8w0LwQHkip8nzFo0', 'nornWeaver', 'src/assets/images/token_norn_weaver_1796686946125.webp'],
  ['pathfinder-monster-core:9InGpxq5xbbHaL9f', 'sewerOoze', 'src/assets/images/token_sewer_ooze_1796210400983.jpg'],
  ['pathfinder-monster-core:A4VgQIHsqJKssQOM', 'giantSpider', 'src/assets/images/token_giant_spider_1796266464191.webp'],
  ['pathfinder-monster-core:AFWmiIBJ7ypgydQD', 'direWolf', 'src/assets/images/token_dire_wolf_1796308506503.webp'],
  ['pathfinder-monster-core:bb5Z4z4EHb5LbCLK', 'leukodaemon', 'src/assets/images/token_leukodaemon_1796644207405.webp'],
  ['pathfinder-monster-core:bgKwwvO0uDGD7XsG', 'abyssalKraken', 'src/assets/images/token_abyssal_kraken_1796728551707.webp'],
  ['pathfinder-monster-core:BlTEvlCUKPOfBYMR', 'nessariDevil', 'src/assets/images/token_nessari_devil_1796688727277.webp'],
  ['pathfinder-monster-core:BN5Lb6IsQ9Wyu3rL', 'cairnlandsPackWolf', 'src/assets/images/token_cairnlands_pack_wolf_1796477660052.webp'],
  ['pathfinder-monster-core:BPznJcLvfkpfeQ2q', 'guthallathColossus', 'src/assets/images/token_guthallath_colossus_1796685418162.webp'],
  ['pathfinder-monster-core:bVn0EUj4xrOWjtna', 'viaductChimera', 'src/assets/images/token_viaduct_chimera_1796483840519.webp'],
  ['pathfinder-monster-core:cvfIkEF6xmWn2soN', 'sootGargoyle', 'src/assets/images/token_soot_gargoyle_1796483845479.webp'],
  ['pathfinder-monster-core:CXoAvRxBt3bJ5IZQ', 'adamantineDragon', 'src/assets/images/token_adamantine_dragon_1796483643404.webp'],
  ['pathfinder-monster-core:ePJcp2ADOjJYYQ5Q', 'shiningChild', 'src/assets/images/token_shining_child_1796594109132.webp'],
  ['pathfinder-monster-core:EWYXtfIQYhUbWK4R', 'livingTar', 'src/assets/images/token_living_tar_1796819947192.jpg'],
  ['pathfinder-monster-core:f15mNNhOT3aq66VQ', 'kroothBeast', 'src/assets/images/token_krooth_beast_1796821357730.jpg'],
  ['pathfinder-monster-core:fLLKuOXwPq1Iq0U4', 'goblinRaider', 'src/assets/images/token_goblin_raider_1796266461989.webp'],
  ['pathfinder-monster-core:fRjJkktWp7s8NBN7', 'facelessStalker', 'src/assets/images/token_faceless_stalker_1796262651030.webp'],
  ['pathfinder-monster-core:FWLTPQZzrVsokXHb', 'streetSpotterLead', 'src/assets/images/token_street_spotter_lead_1796439220232.webp'],
  ['pathfinder-monster-core:G5OY8UMEOrbycZZc', 'quelauntHorror', 'src/assets/images/quelaunt_horror_token_1796752993867.webp'],
  ['pathfinder-monster-core:H7z7VHzlHlEFev1r', 'brineShark', 'src/assets/images/token_brine_shark_1796395073534.webp'],
  ['pathfinder-monster-core:H8Xq9hZP5bEEI3Hf', 'tabelliaAngel', 'src/assets/images/tabellia_angel_token_1796752081680.webp'],
  ['pathfinder-monster-core:HLM55InRGOAUkqoH', 'pleromaAeon', 'src/assets/images/token_pleroma_aeon_1796686945028.webp'],
  ['pathfinder-monster-core:hSSe2FxlXKvjKsEw', 'astradaemonFiend', 'src/assets/images/token_astradaemon_fiend_1796690068021.webp'],
  ['pathfinder-monster-core:iIJPJcDT8wlJ8z5M', 'giantRat', 'src/assets/images/token_giant_rat_1796210403461.jpg'],
  ['pathfinder-monster-core:iy5XBb2u4BOVxjtz', 'vrolikaiDemon', 'src/assets/images/token_vrolikai_demon_1796688725936.webp'],
  ['pathfinder-monster-core:jTszZSs0K6vOqidM', 'seleneVarr', 'src/assets/images/token_selene_varr_1796438407135.webp'],
  ['pathfinder-monster-core:KdW5UeZSqeTZZlo5', 'aolazColossus', 'src/assets/images/token_aolaz_colossus_1796685418642.webp'],
  ['pathfinder-monster-core:KgJq51AeYrENo3Db', 'willOWisp', 'src/assets/images/token_will_o_wisp_1796395073817.webp'],
  ['pathfinder-monster-core:KHTYbQgR5hnFZdGL', 'guardMastiff', 'src/assets/images/token_guard_mastiff_fullbody.jpg'],
  ['pathfinder-monster-core:kkAllKGsVCZVGFpf', 'sewerMitflit', 'src/assets/images/token_sewer_mitflit_1796483637001.webp'],
  ['pathfinder-monster-core:kKFfigxrJ2vbJazp', 'grimReaper', 'src/assets/images/token_grim_reaper_1796685416003.webp'],
  ['pathfinder-monster-core:LN7MXD38Zs2bDoW6', 'ghostMage', 'src/assets/images/ghost_mage_token_1796753300873.webp'],
  ['pathfinder-monster-core:mEjCLVRt7iDiNZL6', 'thulgantQlippoth', 'src/assets/images/token_thulgant_qlippoth_1796689751902.webp'],
  ['pathfinder-monster-core:mpkGWfPHmwAYPYJH', 'riftXoarian', 'src/assets/images/token_rift_xoarian_1796650405765.webp'],
  ['pathfinder-monster-core:NAKHn3jzuaZTerir', 'seaDevilSpeaker', 'src/assets/images/token_sea_devil_speaker_1796436637597.webp'],
  ['pathfinder-monster-core:NqbaJG3tPG0NGJud', 'azlantiIronWarden', 'src/assets/images/token_azlanti_iron_warden_1796691341342.webp'],
  ['pathfinder-monster-core:NxLQHUMs57TktiZa', 'vilderavnFey', 'src/assets/images/token_vilderavn_fey_1796691070788.webp'],
  ['pathfinder-monster-core:oKaewcA4gu3fbSVP', 'ifritGenie', 'src/assets/images/token_ifrit_genie_1796818274462.jpg'],
  ['pathfinder-monster-core:PcHQDmPTztw32PhL', 'koboldScout', 'src/assets/images/token_kobold_scout_1796308503657.webp'],
  ['pathfinder-monster-core:PUPnGG406PanzIvL', 'seaSerpent', 'src/assets/images/sea_serpent_token_1796752083417.webp'],
  ['pathfinder-monster-core:QBu0tRV8nNIFKbLS', 'omenDragon', 'src/assets/images/token_omen_dragon_1796688724767.webp'],
  ['pathfinder-monster-core:qRUezfNovWdrZtdt', 'seaDevil', 'src/assets/images/token_sea_devil_1796209858161.jpg'],
  ['pathfinder-monster-core:qvagIV8gqF0g3m3l', 'vordineDevil', 'src/assets/images/token_vordine_devil_1796653641294.webp'],
  ['pathfinder-monster-core:r3EXyntNIazKf2gP', 'stringSlime', 'src/assets/images/token_string_slime_1796653613312.webp'],
  ['pathfinder-monster-core:R427CMT90S7fv7MY', 'elementalTsunami', 'src/assets/images/elemental_tsunami_token_1796752991945.webp'],
  ['pathfinder-monster-core:rdgs2gxTWxkyanD6', 'osirianSphinx', 'src/assets/images/token_osirian_sphinx_1796591511956.webp'],
  ['pathfinder-monster-core:RJFpwZIGbuOuCtXr', 'cinderElananx', 'src/assets/images/token_cinder_elananx_1796650401389.webp'],
  ['pathfinder-monster-core:Ro49rEZwBLkkoEKE', 'osirianMummy', 'src/assets/images/token_osirian_mummy_1796210129231.jpg'],
  ['pathfinder-monster-core:sC4B1pjGrKFXhjOQ', 'grindylowLookout', 'src/assets/images/token_grindylow_lookout_1796483640359.webp'],
  ['pathfinder-monster-core:smItqlbr0iuDJ8nL', 'lichPharaoh', 'src/assets/images/token_lich_pharaoh_1796593428377.webp'],
  ['pathfinder-monster-core:sPFQOP6asxC8Ga0O', 'seraptisDemon', 'src/assets/images/token_seraptis_demon_1796690067788.webp'],
  ['pathfinder-monster-core:tbqcZG0lOoUVhNfn', 'starstoneDrake', 'src/assets/images/token_starstone_drake_1796263551174.webp'],
  ['pathfinder-monster-core:trchDxbDR2TiPMxT', 'skeletonGuard', 'src/assets/images/token_skeleton_guard_1796210398714.jpg'],
  ['pathfinder-monster-core:TwFcW5O5J1SdsYv3', 'gosregStalker', 'src/assets/images/gosreg_stalker_token_1796752351994.webp'],
  ['pathfinder-monster-core:uc61UL57ywxLy0q0', 'mirageDragon', 'src/assets/images/token_mirage_dragon_1796688722454.webp'],
  ['pathfinder-monster-core:UMlGhyoHMvhVW6kv', 'sarglagonDevil', 'src/assets/images/token_sarglagon_devil_1796653615516.webp'],
  ['pathfinder-monster-core:UuAvrw7KUEjOM6uN', 'bogwidHorror', 'src/assets/images/token_bogwid_horror_1796649621012.webp'],
  ['pathfinder-monster-core:UuQHd4v6gG8ONdCt', 'draxieFey', 'src/assets/images/token_draxie_fey_1796819946251.jpg'],
  ['pathfinder-monster-core:v7LH85fl189pXMsR', 'benthicWorm', 'src/assets/images/benthic_worm_token_1796750978525.webp'],
  ['pathfinder-monster-core:VbN33np2jBfaxhAz', 'coartiDevil', 'src/assets/images/token_coarti_devil_1796644212831.webp'],
  ['pathfinder-monster-core:VDm2XhfNwhgiJOxD', 'vidilethLord', 'src/assets/images/vidileth_lord_token_1796752079390.webp'],
  ['pathfinder-monster-core:VotlWUsFKdOrHWF6', 'undeadSpecter', 'src/assets/images/token_undead_specter_1796209856211.jpg'],
  ['pathfinder-monster-core:vRAdYovWcy2euwuL', 'snappingFlytrap', 'src/assets/images/token_snapping_flytrap_1796650398187.webp'],
  ['pathfinder-monster-core:WamGnH8v0QHz8NFr', 'giantMorayEel', 'src/assets/images/token_giant_moray_eel_1796436633403.webp'],
  ['pathfinder-monster-core:WoICHri7raCYv1wU', 'lesserDeath', 'src/assets/images/token_lesser_death_1796691079183.webp'],
  ['pathfinder-monster-core:x7Aa4Tvr9eBaHryF', 'alphaRidgeWolf', 'src/assets/images/token_alpha_ridge_wolf_1796477662791.webp'],
  ['pathfinder-monster-core:xC6v5Ef8mDt05QFK', 'riverDeinosuchus', 'src/assets/images/token_river_deinosuchus_1796594104052.webp'],
  ['pathfinder-monster-core:Xo4IGzw28hivgMmM', 'zombieShambler', 'src/assets/images/token_zombie_shambler_1796308505434.webp'],
  ['pathfinder-monster-core:xz2NZqSG5YVl17dc', 'canyonShuln', 'src/assets/images/token_canyon_shuln_1796594108228.webp'],
  ['pathfinder-monster-core:YReM6QbqwUz3UTP7', 'orcBrute', 'src/assets/images/token_orc_brute_1796266462310.webp'],
  ['pathfinder-monster-core:z1TEwL0plpK4l2uf', 'keketarProtean', 'src/assets/images/token_keketar_protean_1796689746097.webp'],
  ['pathfinder-monster-core:z2l8K7woKYPkm0qz', 'arborealRegent', 'src/assets/images/token_arboreal_regent_1796593424426.webp', 'shared'],
  ['pathfinder-monster-core:z9jEyLrsoBMmh9qg', 'morrignaPsychopomp', 'src/assets/images/token_morrigna_psychopomp_1796690065046.webp'],
  ['pathfinder-monster-core:zkl6planCbeCuAdS', 'skulltakerJuggernaut', 'src/assets/images/token_skulltaker_juggernaut_1796686949009.webp'],
  ['pathfinder-monster-core:ZlAzJNsHYz1ZtMVK', 'greaterHerexen', 'src/assets/images/token_greater_herexen_1796644206317.webp'],
  ['pathfinder-npc-core:0cj7cQhgNnLxbUmR', 'cabalOverseer', 'src/assets/images/token_cabal_overseer_1796262939145.webp'],
  ['pathfinder-npc-core:1wk2fBlDuHLRYfJW', 'cabalMaestro', 'src/assets/images/cabal_maestro_token_1796752723154.webp'],
  ['pathfinder-npc-core:55Hb1FTqRGtoGuJt', 'diobelCutthroat', 'src/assets/images/token_diobel_cutthroat_1796438406213.webp'],
  ['pathfinder-npc-core:6OtvMTyXhxUdZI44', 'cabalSpiritBinder', 'src/assets/images/cabal_spirit_binder_token_1796752720358.webp'],
  ['pathfinder-npc-core:8IVbWVMYUhBE4Yyc', 'kholoScavenger', 'src/assets/images/token_kholo_scavenger_1796436636651.webp', 'shared'],
  ['pathfinder-npc-core:Aktz95gNNzfAiTzk', 'wharfWatchman', 'src/assets/images/token_wharf_watchman_1796439217492.webp'],
  ['pathfinder-npc-core:bMKM6SKTBN8M4I8K', 'salvageCaptain', 'src/assets/images/token_salvage_captain_1796263544457.webp'],
  ['pathfinder-npc-core:Dd7E7pMKxPhrXaa8', 'ambushCaptain', 'src/assets/images/token_ambush_captain_fullbody.jpg'],
  ['pathfinder-npc-core:fadWrz7SnifBx4yz', 'escadarCommander', 'src/assets/images/npc_escadar_commander_1796328885029.webp'],
  ['pathfinder-npc-core:FBq4bqtKUBpJUCMU', 'cairnlandsRaider', 'src/assets/images/token_cairnlands_raider_1796262936455.webp'],
  ['pathfinder-npc-core:FHVUrSWouQtE208v', 'harmonicArchitect', 'src/assets/images/token_harmonic_architect_1796331120105.webp'],
  ['pathfinder-npc-core:GPRL88DEmTVn0jkY', 'halflingSmuggler', 'src/assets/images/token_halfling_smuggler_1796436634736.webp'],
  ['pathfinder-npc-core:iOAX2QVvgaBdGc0B', 'cabalGrandmaster', 'src/assets/images/token_cabal_grandmaster_1796691338715.webp'],
  ['pathfinder-npc-core:J6qH183OPXKfZ8qS', 'strikeCaptainVeyra', 'src/assets/images/strike_captain_veyra_token_1796753307139.webp'],
  ['pathfinder-npc-core:JfAyvn0mKWptD9xr', 'mirrorSeer', 'src/assets/images/token_mirror_seer_1796649621564.webp'],
  ['pathfinder-npc-core:jOASgCgSyk3enLfP', 'aspisAssassin', 'src/assets/images/token_aspis_assassin_1796210402799.jpg'],
  ['pathfinder-npc-core:jx5KZC2tbgJIJnOq', 'smogAlchemist', 'src/assets/images/token_smog_alchemist_1796263547087.webp'],
  ['pathfinder-npc-core:liMzj39g48s8ZtIf', 'alkenstarSaboteur', 'src/assets/images/token_alkenstar_saboteur_1796209861701.jpg'],
  ['pathfinder-npc-core:lqlrpoxzBoBH6Hw8', 'curseMonger', 'src/assets/images/token_curse_monger_1796691340000.webp'],
  ['pathfinder-npc-core:rxBaSTbWJflJPfz5', 'tempestIncarnate', 'src/assets/images/token_tempest_incarnate_1796689382465.webp'],
  ['pathfinder-npc-core:SK7BA4K7ALWtfNBe', 'tideArcanist', 'src/assets/images/token_tide_arcanist_1796328884273.webp'],
  ['pathfinder-npc-core:SlabO2qbzHYS3kA6', 'eldritchEmeritus', 'src/assets/images/token_eldritch_emeritus_1796691078117.webp'],
  ['pathfinder-npc-core:Vp2PPBttJl1h8iZe', 'worldEnderChampion', 'src/assets/images/token_world_ender_1796691074283.webp'],
  ['pathfinder-npc-core:VpWPOE31dJc6vOsB', 'bastionPhalanx', 'src/assets/images/token_bastion_phalanx_1796587002718.webp'],
  ['pathfinder-npc-core:w7mf2yC3rE3CjGD5', 'kholoScavenger', 'src/assets/images/token_kholo_scavenger_1796436636651.webp', 'shared'],
  ['pathfinder-npc-core:Wv4jaiD6X8negvH2', 'bondedCargoGuard', 'src/assets/images/token_bonded_cargo_guard_1796438731084.webp'],
  ['pathfinder-npc-core:XqIKuHK4R6yFOKbs', 'aspisCrossbowman', 'src/assets/images/token_aspis_crossbowman_fullbody.jpg'],
  ['pathfinder-npc-core:XrXTfNGxEWLE9Qqb', 'pierWatchBosun', 'src/assets/images/token_pier_watch_bosun_1796438734141.webp'],
  ['pathfinder-npc-core:yU434Ugr11tvU7TS', 'cabalSiegebreaker', 'src/assets/images/token_cabal_siegebreaker_1796691337719.webp'],
  ['pathfinder-npc-core:ZlA2Cp5e62nE16gD', 'melisandreVex', 'src/assets/images/token_melisandre_vex_1796689378448.webp'],
];

const ASHES_TOKEN_SHEET_PATHS = {
  'ashes-tokens-act1': 'src/assets/images/ashes_token_sheet_1798314465319.jpg',
  'ashes-tokens-act2': 'src/assets/images/ashes_tokens_act2_ustalav_1798334499679.webp',
  'ashes-tokens-act3': 'src/assets/images/ashes_tokens_act3_gravelands_1798334501975.webp',
  'ashes-tokens-act4-5': 'src/assets/images/ashes_tokens_act4_to_5_1798334504295.webp',
  'ashes-tokens-act6-7': 'src/assets/images/ashes_tokens_act6_to_7_1798334508225.webp',
  'ashes-tokens-undead-low': 'src/assets/images/ashes_tokens_undead_low_1798391250807.webp',
  'ashes-tokens-undead-mid1': 'src/assets/images/ashes_tokens_undead_mid1_1798391253476.webp',
  'ashes-tokens-undead-mid2': 'src/assets/images/ashes_tokens_undead_mid2_1798391253790.webp',
  'ashes-tokens-undead-high': 'src/assets/images/ashes_tokens_undead_high_1798391258242.webp',
  'ashes-tokens-undead-endgame': 'src/assets/images/ashes_tokens_undead_endgame_1798391257940.webp',
} as const;

const ENEMY_SPRITE_SHEET_ROWS: readonly EnemySpriteSheetRow[] = [
  // Undead Campaign Dedicated Bestiary Sheet — Low Tier (4x2)
  ['pathfinder-monster-core:aWiTcxAySoYjUP6T', 'token-plague-zombie', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-low'], 'ashes-tokens-undead-low', 0, 0],
  ['pathfinder-monster-core:WioQ6rOeMRuTOliY', 'token-zombie-brute', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-low'], 'ashes-tokens-undead-low', 1, 0],
  ['pathfinder-monster-core-2:UfiWHXnDg13Gqyyu', 'token-flaming-skull', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-low'], 'ashes-tokens-undead-low', 2, 0],
  ['pathfinder-monster-core:2KUe0AMwqswKivRo', 'token-ghoul-soldier', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-low'], 'ashes-tokens-undead-low', 3, 0],
  ['pathfinder-monster-core:9Bl1ua3uLqodv47s', 'token-cacodaemon', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-low'], 'ashes-tokens-undead-low', 0, 1],
  ['pathfinder-monster-core:KH1GkazaI59zftst', 'token-crawling-hand', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-low'], 'ashes-tokens-undead-low', 1, 1],
  ['pathfinder-monster-core:oNR29GreK0AxLucN', 'token-herexen', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-low'], 'ashes-tokens-undead-low', 2, 1],
  ['pathfinder-monster-core:RTviEfjYnsXa0wkT', 'token-hell-hound', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-low'], 'ashes-tokens-undead-low', 3, 1],

  // Undead Campaign Dedicated Bestiary Sheet — Mid Tier 1 (4x2)
  ['pathfinder-monster-core:sEgjgitJmwYYa4mV', 'token-skeletal-giant', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid1'], 'ashes-tokens-undead-mid1', 0, 0],
  ['pathfinder-monster-core:clzHAfegb9Rn6DOe', 'token-shadow-spawn', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid1'], 'ashes-tokens-undead-mid1', 1, 0],
  ['pathfinder-monster-core:9VMoTqyVaKc4ZR4H', 'token-phantom-knight', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid1'], 'ashes-tokens-undead-mid1', 2, 0],
  ['pathfinder-monster-core:dFzTXkrpoOOdbzuW', 'token-vampire-servitor', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid1'], 'ashes-tokens-undead-mid1', 3, 0],
  ['pathfinder-monster-core:zpd6b6UPP72ZELCj', 'token-poltergeist', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid1'], 'ashes-tokens-undead-mid1', 0, 1],
  ['pathfinder-monster-core:TlDmc2ZKeIAJuD5v', 'token-giant-crawling-hand', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid1'], 'ashes-tokens-undead-mid1', 1, 1],
  ['pathfinder-monster-core-2:C0ZmzdUNtEdXdGcL', 'token-skaveling', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid1'], 'ashes-tokens-undead-mid1', 2, 1],
  ['pathfinder-npc-core:BcSzGmSxCn0uWkxU', 'token-necromancer', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid1'], 'ashes-tokens-undead-mid1', 3, 1],

  // Undead Campaign Dedicated Bestiary Sheet — Mid Tier 2 (4x2)
  ['pathfinder-monster-core-2:KLMu7hWQWnc0Plt0', 'token-hungry-ghost', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid2'], 'ashes-tokens-undead-mid2', 0, 0],
  ['pathfinder-monster-core:bsrQp0pLgvjJr6mC', 'token-revenant', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid2'], 'ashes-tokens-undead-mid2', 1, 0],
  ['pathfinder-monster-core:5meW7DytYnF7Iq2V', 'token-greater-shadow', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid2'], 'ashes-tokens-undead-mid2', 2, 0],
  ['pathfinder-monster-core-2:9Gex7SavD3YJDPBs', 'token-arboreal-reaper', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid2'], 'ashes-tokens-undead-mid2', 3, 0],
  ['pathfinder-monster-core-2:Bg9QWIRHTPIsKKyy', 'token-totenmaske', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid2'], 'ashes-tokens-undead-mid2', 0, 1],
  ['pathfinder-npc-core:MKwLXGzr48qU0hZR', 'token-cult-leader', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid2'], 'ashes-tokens-undead-mid2', 1, 1],
  ['pathfinder-monster-core-2:r3PNRpEir4BVjnCC', 'token-animate-dream', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid2'], 'ashes-tokens-undead-mid2', 2, 1],
  ['pathfinder-monster-core:SMLMW81mKN5VlcVV', 'token-bone-prophet', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-mid2'], 'ashes-tokens-undead-mid2', 3, 1],

  // Undead Campaign Dedicated Bestiary Sheet — High Tier (4x2)
  ['pathfinder-monster-core:YAGc6gQ5VrvWyR37', 'token-phantom-beast', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-high'], 'ashes-tokens-undead-high', 0, 0],
  ['pathfinder-monster-core-2:nzlBAi0k8n5Mzbzk', 'token-nosferatu-thrall', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-high'], 'ashes-tokens-undead-high', 1, 0],
  ['pathfinder-monster-core:15TyWlbDQWNjMKeL', 'token-greater-hell-hound', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-high'], 'ashes-tokens-undead-high', 2, 0],
  ['pathfinder-monster-core:TZt3H39oxVdZRKs9', 'token-vampire-mastermind', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-high'], 'ashes-tokens-undead-high', 3, 0],
  ['pathfinder-monster-core-2:fCsCDQAH23UOtECx', 'token-zombie-dragon', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-high'], 'ashes-tokens-undead-high', 0, 1],
  ['pathfinder-monster-core-2:rchfzUI2MVOVp56K', 'token-nosferatu-malefactor', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-high'], 'ashes-tokens-undead-high', 1, 1],
  ['pathfinder-monster-core:WG4Tk2k9Lm21CEQv', 'token-greater-nightmare', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-high'], 'ashes-tokens-undead-high', 2, 1],
  ['pathfinder-npc-core:uFQsIRC0zz3sNNIW', 'token-rancorous-priesthood', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-high'], 'ashes-tokens-undead-high', 3, 1],

  // Undead Campaign Dedicated Bestiary Sheet — Endgame Tier (4x2)
  ['pathfinder-monster-core-2:2qAd4TmEu5wexX7U', 'token-interlocutor', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-endgame'], 'ashes-tokens-undead-endgame', 0, 0],
  ['pathfinder-monster-core:JSKZryHwf0Ggq8KR', 'token-shadow-giant', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-endgame'], 'ashes-tokens-undead-endgame', 1, 0],
  ['pathfinder-monster-core-2:4NXlXj2looUjPJY1', 'token-owb-prophet', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-endgame'], 'ashes-tokens-undead-endgame', 2, 0],
  ['pathfinder-monster-core-2:OK7Gl2rBDDBvICvh', 'token-ravener-husk', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-endgame'], 'ashes-tokens-undead-endgame', 3, 0],
  ['pathfinder-monster-core-2:4yd4WNkSclwnNvJL', 'token-sordesdaemon', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-endgame'], 'ashes-tokens-undead-endgame', 0, 1],
  ['pathfinder-monster-core-2:FlrIq6SquIYb9REJ', 'token-ximtal', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-endgame'], 'ashes-tokens-undead-endgame', 1, 1],
  ['pathfinder-monster-core-2:Loyg6crVl1LcdZ6c', 'token-urveth', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-endgame'], 'ashes-tokens-undead-endgame', 2, 1],
  ['pathfinder-monster-core-2:dbcJTXE93zLQQ3Vx', 'token-cinder-dragon-ancient', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-undead-endgame'], 'ashes-tokens-undead-endgame', 3, 1],

  // Existing Bespoke Ashes Campaign Sheet Tokens (Act I–VII)
  ['pathfinder-monster-core-2:5AafVmcECTFaicll', 'token-obcisidaemon', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act6-7'], 'ashes-tokens-act6-7', 1, 1],
  ['pathfinder-monster-core-2:dwPrJjsIA0AEk3vl', 'token-ashen-phalanx', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act4-5'], 'ashes-tokens-act4-5', 2, 0],
  ['pathfinder-monster-core-2:EH61wr2iEKooAzgQ', 'token-drowned-warmaster', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act4-5'], 'ashes-tokens-act4-5', 0, 1],
  ['pathfinder-monster-core-2:faZ3sXbvs51DFvrM', 'token-meladaemon', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act4-5'], 'ashes-tokens-act4-5', 3, 0],
  ['pathfinder-monster-core-2:iOYLNPBikuBfVBDu', 'token-kharaz-nul-ravener', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act6-7'], 'ashes-tokens-act6-7', 2, 0],
  ['pathfinder-monster-core-2:jYkywyKGULplBGla', 'token-requiem-dragon', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act6-7'], 'ashes-tokens-act6-7', 1, 0],
  ['pathfinder-monster-core-2:MTEuAbMboUe33rw1', 'token-barrow-hound', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act2'], 'ashes-tokens-act2', 0, 0],
  ['pathfinder-monster-core-2:NQlPvg8SaIb9jzDl', 'token-charnel-festrog', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act2'], 'ashes-tokens-act2', 3, 1],
  ['pathfinder-monster-core-2:pMNBNo8VMAJdlhN3', 'token-nosferatu-lord', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act3'], 'ashes-tokens-act3', 2, 1],
  ['pathfinder-monster-core-2:sz52sgsgCjOROtST', 'token-crucible-ash-warden', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act6-7'], 'ashes-tokens-act6-7', 3, 1],
  ['pathfinder-monster-core-2:Ws6554On4eh2Blq7', 'token-tzitzimitl', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act6-7'], 'ashes-tokens-act6-7', 0, 1],
  ['pathfinder-monster-core-2:XvauwoJvFf4VdWiA', 'token-skeletal-titan', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act4-5'], 'ashes-tokens-act4-5', 1, 0],
  ['pathfinder-monster-core:byShcvERXQVHNaoL', 'token-venedaemon-broker', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act2'], 'ashes-tokens-act2', 1, 1],
  ['pathfinder-monster-core:DBTbqI9QQRtlJwWh', 'token-cloister-wight', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act2'], 'ashes-tokens-act2', 1, 0],
  ['pathfinder-monster-core:EDYKUdYmilw3rgJg', 'token-ossuary-siege-graft', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act2'], 'ashes-tokens-act2', 0, 1],
  ['pathfinder-monster-core:FH58AcRBZIfrHKvv', 'token-ozem-vanguard', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act1'], 'ashes-tokens-act1', 3, 0],
  ['pathfinder-monster-core:GNwLVbfFx8EPz7xO', 'token-dullahan-reaper', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act3'], 'ashes-tokens-act3', 1, 0],
  ['pathfinder-monster-core:Gu0cJHGwPd547OtC', 'token-mourning-wraith', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act2'], 'ashes-tokens-act2', 2, 0],
  ['pathfinder-monster-core:Hg7nCvltRBQOiijQ', 'token-shudderwood-hunter', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act1'], 'ashes-tokens-act1', 1, 1],
  ['pathfinder-monster-core:iLkQt8A99nQWUI8k', 'token-ossuary-prowler', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act1'], 'ashes-tokens-act1', 2, 0],
  ['pathfinder-monster-core:IrssIkWkW6fsbHJL', 'token-dybbuk-fiend', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act4-5'], 'ashes-tokens-act4-5', 3, 1],
  ['pathfinder-monster-core:llSpQyOTaylpqgnW', 'token-warsworn-amalgam', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act4-5'], 'ashes-tokens-act4-5', 2, 1],
  ['pathfinder-monster-core:MCgSMT680ic6kr5k', 'token-sir-malrik', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act3'], 'ashes-tokens-act3', 0, 0],
  ['pathfinder-monster-core:pPQyoQHTxrE2U7px', 'token-countess-evelina', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act2'], 'ashes-tokens-act2', 3, 0],
  ['pathfinder-monster-core:qRUqoezeEnQ2KdyT', 'token-nightmare-charger', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act3'], 'ashes-tokens-act3', 0, 1],
  ['pathfinder-monster-core:V4rVnbjJbcOIdC4Z', 'token-skeletal-hulk', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act3'], 'ashes-tokens-act3', 1, 1],
  ['pathfinder-npc-core:GbPDSJeXjHc1VRN2', 'token-bone-scrivener', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act1'], 'ashes-tokens-act1', 0, 1],
  ['pathfinder-npc-core:OAxxUyACpMlX3q1X', 'token-corvus-vael', ASHES_TOKEN_SHEET_PATHS['ashes-tokens-act1'], 'ashes-tokens-act1', 3, 1],
  // Bestiary fallback variety sheet direct mappings (covers formerly unmapped creatures)
  bestiarySheetRow('pathfinder-bestiary-3:V9SxfxUgljJR9xx5', 'fb_planar_siktempora', 'bespoke'),
  bestiarySheetRow('strength-of-thousands-bestiary:i3xyq1muByR02dqa', 'fb_planar_formian', 'shared'),
  bestiarySheetRow('strength-of-thousands-bestiary:MtaFBwBwpvoTC1PH', 'fb_planar_formian', 'shared'),
  // Low-CR Sheet 1: Dungeon Pests & Minions (Level -1 to 2)
  bestiarySheetRow('pathfinder-monster-core:ybkelAOtSIA06fnj', 'low_animated_broom', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:E2XL2egIA3QaSDBM', 'low_flash_beetle', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:NcYbJS5PWBGdNDqh', 'low_spider_swarm', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:1uVwkGlqYzyWaDMy', 'low_viper', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:AJ5LuNMVPLCydryP', 'low_viper', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:Ky5eNRvN71O0tY9l', 'low_goblin_pyro', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:yclRuradTmZbdKFQ', 'low_goblin_dog', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:JFmFuoOzCwc3hA1H', 'low_kobold_mage', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:q95mjOkL678a1Wnt', 'low_tooth_fairy', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:rmJItn5jMW7Af0Iy', 'low_tooth_fairy', 'shared'),
  // Low-CR Sheet 2: Wilderness Beasts & Critters (Level -1 to 3)
  bestiarySheetRow('pathfinder-monster-core-2:jiLbjz3kic9Uv5b6', 'low_giant_frog', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:KIwZekBcdyBX8X9k', 'low_giant_frog', 'shared'),
  bestiarySheetRow('strength-of-thousands-bestiary:SvOEczaYVWrASvSm', 'low_giant_frog', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:mathcxCcrQmn9Jj8', 'low_giant_gecko', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:oyfheSs1ta4xvtEg', 'low_giant_gecko', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:IyhbcdTVmkV4pSju', 'low_boar', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:tUWchW8dXavTFeBy', 'low_hyena', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:1Qqu3b4J4aJYEQOX', 'low_hyena', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:xnpuGO8jEMba9wy5', 'low_giant_bat', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:2mg30nJR6P3HJDSd', 'low_giant_bat', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:ZW8ARUrNdc3zewLM', 'low_velociraptor', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:wNkS1ArFjS6ZsrPS', 'low_velociraptor', 'shared'),
  bestiarySheetRow('pathfinder-monster-core-2:DMoeZLBSXHO4nibR', 'low_badger', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:Y3wRpLSDZsYcigjX', 'low_badger', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:WBPEvEqIGvxeQKlp', 'low_eagle', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:XEjkJ8fQqLc02hrU', 'low_eagle', 'shared'),
  // Low-CR Sheet 3: Undead, Oozes & Dungeon Horrors (Level -1 to 2)
  bestiarySheetRow('pathfinder-monster-core:Rr1u6WvZEdPw1s6v', 'low_reefclaw', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:S4jkgQ7Ni3w8kZ7I', 'low_goblin_snake', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:yv7hdQ3MO3pLgCF5', 'low_sinspawn', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:3nUt7cW8fqE5IpyE', 'low_sinspawn', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:eke1AhiUjNPpyRhG', 'low_sinspawn', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:pkhNqTDUttoAzcKn', 'low_sinspawn', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:k4fqHhiax2GPrkbh', 'low_sinspawn', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:h4cMwW2K34KheWtD', 'low_sinspawn', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:ccAeM0tNgf5aVokj', 'low_sinspawn', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:2k0JX3RFTVRf0KS2', 'low_wererat', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:lCDygpomjUnutb5b', 'low_draugr', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:X2vz6CrMaHIso0ha', 'low_skeletal_horse', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:B1ZWz3rJ6VBYVH1U', 'low_severed_head', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:TzBUcMwhCNZ012sR', 'low_gutter_ooze', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:PFB61dvUsakciV0N', 'low_gutter_ooze', 'shared'),
  bestiarySheetRow('pathfinder-monster-core-2:37VjWGXq40eLfrl6', 'low_gutter_ooze', 'shared'),
  // Low-CR Sheet 4: Monstrous Humanoids & Folk (Level 0 to 3)
  bestiarySheetRow('pathfinder-monster-core:9cBuzDV8seJqhNKJ', 'low_bugbear', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:httXfBPGseF9csXa', 'low_bugbear', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:Ytp0kRaG8iexmPfN', 'low_duergar', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:KDbJ402jFuvn5frX', 'low_duergar', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:eI6rRuxIPSZcm9OC', 'low_duergar', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:BxOlYmZiwLRpxGWp', 'low_dero', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:uUP9MQscB0EFPptr', 'low_dero', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:SZCf0IZkf36plwVd', 'low_caligni', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:9YPFqikAmURwcTEO', 'low_caligni', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:0jSkyGbnMiN6kzwH', 'low_serpentfolk', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:X3QcYLr2rBcIsJrC', 'low_serpentfolk', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:ClAXGpqu4ZsYuNle', 'low_tengu_sneak', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:PvYl5kItb7xoE8Is', 'low_catfolk_pouncer', 'bespoke'),
  bestiarySheetRow('pathfinder-npc-core:BfuYoV5mQVc0DrzO', 'low_catfolk_pouncer', 'shared'),
  bestiarySheetRow('pathfinder-monster-core-2:HH93tN1gMZXr3jvf', 'low_deep_one', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:uH1EFwWGCyrMcsbb', 'low_deep_one', 'shared'),
  // Low-CR Sheet 5: Tiny Planars, Scamps, Constructs & Leshys (Level 0 to 3)
  bestiarySheetRow('pathfinder-monster-core:yPYQC2bfOYmqcfIB', 'low_imp', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:IE0EM4KDUbI5ZJz0', 'low_imp', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:UwvAf8riRdMaitA4', 'low_fire_scamp', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:Fn5ZKPwiaXm242Np', 'low_fire_scamp', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:MSm1im7lZA5i82rz', 'low_fire_scamp', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:oaxKg1yQDmK2PWXG', 'low_arbiter', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:9qERA2jk7Yv74Hqq', 'low_cassisian', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:5KstOkXabrOlZaKR', 'low_nosoi', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:iNwaxIYuD0OTDNjJ', 'low_lyrakien', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:9wNjq9BirBoxyJVH', 'low_homunculus', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:qDTbixJDMopR0ixh', 'low_homunculus', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:f9fjSDdcBKkEPoIi', 'low_gourd_leshy', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:BoXCGLACP9vuIZkZ', 'low_gourd_leshy', 'shared'),
  // Low-CR Sheet 6: Level 2–3 Iconic Monsters & Mini-Bosses
  bestiarySheetRow('pathfinder-monster-core:MrzlaE7k1PEsd3iQ', 'low_cockatrice', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:Hl1Nnnda8KSf0Obp', 'low_chupacabra', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:K0mtYv1v0J1utap1', 'low_chupacabra', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:eFGPKbhix65FSG9u', 'low_hippogriff', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:HMfH0CI1CQCXB9Xr', 'low_hippogriff', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:Twvzy1yRo6m6dM8D', 'low_ogre_warrior', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:EYiIQh526d0HLiDu', 'low_sea_hag', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:nMC9d7ORMz3cdaHa', 'low_river_drake', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:oUCl1KA2s2t18nlU', 'low_river_drake', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:BWm17BRQYGMLqtNe', 'low_giant_scorpion', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:KCVKMVYRuq6huXGz', 'low_giant_scorpion', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:6K4RWus85o8iqy0t', 'low_grizzly_bear', 'bespoke'),
  // Strength of Thousands Books 1–2 (Kindled Magic & Spoken on the Song Wind)
  bestiarySheetRow('strength-of-thousands-bestiary:1EvapUGyK4aG29Co', 'fb_humanoid_bandit', 'shared'), // Bara the Bully
  bestiarySheetRow('pathfinder-monster-core:mX47c0W9rizbmMBM', 'mid_basilisk', 'shared'), // Basilisk
  bestiarySheetRow('strength-of-thousands-bestiary:LZTr8YH6JGRGc8Fz', 'fb_construct_golem', 'shared'), // Bramble Champion Construct
  bestiarySheetRow('pathfinder-monster-core:sldauWtSyK4JEiRl', 'fb_vermin_centipede', 'shared'), // Centipede Swarm
  bestiarySheetRow('pathfinder-monster-core:y2w2jjs2O3gP0H5v', 'low_serpentfolk', 'shared'), // Elite Syrith the Many-Faced
  bestiarySheetRow('pathfinder-monster-core-2:pzCgOvNPish9QlTC', 'low_viper', 'shared'), // Emperor Cobra
  bestiarySheetRow('pathfinder-monster-core:vN2alMciNlKpBpKN', 'mid_minotaur', 'shared'), // Fireskin Minotaur
  bestiarySheetRow('strength-of-thousands-bestiary:ErJQcWKeBm1aZ7Np', 'fb_kin_boggard', 'shared'), // Frog-Kin Skirmisher
  bestiarySheetRow('strength-of-thousands-bestiary:bhmO8fRIHvD7b1lk', 'fb_humanoid_artisan', 'shared'), // Furnace-Pot Uba
  bestiarySheetRow('pathfinder-monster-core:NRBgcu0LkXXp8mtp', 'fb_vermin_centipede', 'shared'), // Giant Centipede
  bestiarySheetRow('pathfinder-monster-core-2:8abNns0wcbPMYpRD', 'fb_vermin_wasp', 'shared'), // Giant Dragonfly
  bestiarySheetRow('strength-of-thousands-bestiary:TQyF26t10xdoqPWp', 'fb_vermin_beetle', 'shared'), // Giant Goliath Beetle
  bestiarySheetRow('strength-of-thousands-bestiary:U6LMDSZqlzAap72K', 'fb_vermin_wasp', 'shared'), // Giant Mining Bee
  bestiarySheetRow('strength-of-thousands-bestiary:z5hb3oj58QKMfGPk', 'fb_vermin_centipede', 'shared'), // Giant Silverfish
  bestiarySheetRow('strength-of-thousands-bestiary:CUkPnLXw1H0e5NMe', 'fb_vermin_wasp', 'shared'), // Giant Tsetse Fly
  bestiarySheetRow('strength-of-thousands-bestiary:u9QNYbml4fF3htyZ', 'fb_fey_gremlin', 'shared'), // Gnagrif
  bestiarySheetRow('pathfinder-bestiary-2:V6OBYa51VcehPj22', 'low_gutter_ooze', 'shared'), // Gray Ooze
  bestiarySheetRow('strength-of-thousands-bestiary:6RJ0yESu2Bp2KDbw', 'fb_aberration_tentacle', 'shared'), // Great Grodair
  bestiarySheetRow('pathfinder-monster-core:gWgMg7cARqOe82O6', 'mid_griffon', 'shared'), // Griffon
  bestiarySheetRow('pathfinder-monster-core-2:peCOXs71JT57JLsn', 'fb_aberration_tentacle', 'shared'), // Grodair
  bestiarySheetRow('strength-of-thousands-bestiary:M2YAGc36xzy8SAL7', 'fb_kin_boggard', 'shared'), // Grub the Jinxer / Marsh Jinxer
  bestiarySheetRow('feybound-bestiary:BbIyNJDPkGKLK0Rt', 'fb_fey_gremlin', 'shared'), // Havvix
  bestiarySheetRow('pathfinder-monster-core:lFDYJOIp2knQ0IRY', 'fb_fey_gremlin', 'shared'), // Jinkin
  bestiarySheetRow('pathfinder-monster-core:aYDbWuOj66nve8r4', 'low_river_drake', 'shared'), // Jungle Drake
  bestiarySheetRow('pathfinder-npc-core:thDJ5N0wUvI1JOa6', 'fb_humanoid_knight', 'shared'), // Kaelen's Guard
  bestiarySheetRow('strength-of-thousands-bestiary:l6EuZR6zCdqyCywW', 'fb_humanoid_bandit', 'shared'), // Kolb the Smiler
  bestiarySheetRow('strength-of-thousands-bestiary:zgd9SvS7CyWTHlBs', 'fb_fey_redcap', 'shared'), // Kurshkin
  bestiarySheetRow('strength-of-thousands-bestiary:lCvJquCqvZJVnafy', 'fb_kin_boggard', 'shared'), // Lady Frog-Foot
  bestiarySheetRow('strength-of-thousands-bestiary:uCmJpDlKY4s9CBiC', 'fb_kin_lizardfolk', 'shared'), // Loka the Cook
  bestiarySheetRow('strength-of-thousands-bestiary:VUad8HXC87nC9OrZ', 'low_gutter_ooze', 'shared'), // Mutated Sewer Ooze
  bestiarySheetRow('strength-of-thousands-bestiary:6pPolNZycfDiOl2I', 'fb_humanoid_archer', 'shared'), // Nair of the Long Knife
  bestiarySheetRow('pathfinder-bestiary:uQBOJfjtzEXvpLQz', 'fb_ooze_gelatinous', 'shared'), // Ochre Jelly
  bestiarySheetRow('strength-of-thousands-bestiary:uO8X1xEciIBuiL1C', 'low_giant_gecko', 'shared'), // Old Thrasher
  bestiarySheetRow('strength-of-thousands-bestiary:gOiaU4B29galdmu2', 'fb_fey_gremlin', 'shared'), // Pugwampi
  bestiarySheetRow('strength-of-thousands-bestiary:9J0htPG44kLwWFcj', 'fb_humanoid_elf_bard', 'shared'), // Quick Sefi
  bestiarySheetRow('strength-of-thousands-bestiary:ooMCMjhvmIsOghH1', 'fb_kin_lizardfolk', 'shared'), // Rethor
  bestiarySheetRow('strength-of-thousands-bestiary:0Ve1reLmo36JXnCT', 'fb_beast_monstrous', 'shared'), // River Leviathan
  bestiarySheetRow('strength-of-thousands-bestiary:j1UkNX6saQfgGZpf', 'low_serpentfolk', 'shared'), // Salathar
  bestiarySheetRow('pathfinder-bestiary-2:7UBCht1tQfeba2Ih', 'fb_construct_golem', 'shared'), // Scowling Wood Golem
  bestiarySheetRow('strength-of-thousands-bestiary:91gGjbogGut3S3pg', 'fb_fey_gremlin', 'shared'), // Scrit
  bestiarySheetRow('strength-of-thousands-bestiary:vVjsaFfYREz7bflO', 'low_serpentfolk', 'shared'), // Serpentfolk Granitescale
  bestiarySheetRow('strength-of-thousands-bestiary:WMeRC4WHogtHXnGG', 'low_serpentfolk', 'shared'), // Serpentfolk Venom Caller
  bestiarySheetRow('strength-of-thousands-bestiary:rGZsMD3loampnRRo', 'fb_construct_golem', 'shared'), // Shieldbearer Construct
  bestiarySheetRow('strength-of-thousands-bestiary:NufNRseaGG62SrjR', 'fb_construct_animated', 'shared'), // Sicklehand Construct
  bestiarySheetRow('strength-of-thousands-bestiary:rSCb5qmvljAHZ65d', 'fb_vermin_centipede', 'shared'), // Silverfish Swarm
  bestiarySheetRow('strength-of-thousands-bestiary:rtEPMrf6yPf8lsHp', 'fb_planar_demon', 'shared'), // Skreek
  bestiarySheetRow('strength-of-thousands-bestiary:TAUFXoZgSrZwQsor', 'fb_construct_animated', 'shared'), // Spellskein
  bestiarySheetRow('pathfinder-monster-core:SipdgBCL7XuuEjn6', 'low_hyena', 'shared'), // Spotted Fist
  bestiarySheetRow('strength-of-thousands-bestiary:AYHh9p9ZJFM0ELK1', 'fb_beast_monstrous', 'shared'), // Storm-Beast
  bestiarySheetRow('pathfinder-bestiary-3:ULfACJrDBnZLNBKj', 'fb_construct_golem', 'shared'), // Terra-Cotta Soldier
  bestiarySheetRow('strength-of-thousands-bestiary:caOhluoshxMJwGoE', 'fb_humanoid_mage', 'shared'), // The Basalt Shade
  bestiarySheetRow('pathfinder-monster-core:JGwKk83oX4gTGlqe', 'low_catfolk_pouncer', 'shared'), // Tiger
  bestiarySheetRow('strength-of-thousands-bestiary:QkT3Yr6mdnhVNJE8', 'fb_plant_fungus', 'shared'), // Umbo the Toadstool-Keeper
  bestiarySheetRow('strength-of-thousands-bestiary:FlnxHvFneYttMJ7y', 'fb_fey_redcap', 'shared'), // Urbel the Beast-Driver
  bestiarySheetRow('pathfinder-monster-core-2:GOQPbXk8HZDypZzd', 'fb_ooze_gelatinous', 'shared'), // Verdurous Ooze
  bestiarySheetRow('strength-of-thousands-bestiary:JajzgeWF1H0Ks6ON', 'fb_dragon_wyvern', 'shared'), // Vesper-Scale
  bestiarySheetRow('strength-of-thousands-bestiary:pjnTEh0NVd1DB6jI', 'fb_kin_boggard', 'shared'), // Yoru
  // Staple transparent bestiary packs (pinned compendium IDs; preserve campaign art).
  bestiarySheetRow('pathfinder-npc-core:J0JoIeg82JCQj3Fm', 'hum_druid_herbalist', 'shared'), // Druid Initiate
  bestiarySheetRow('pathfinder-monster-core:sd6BsHgVrw4FgR70', 'hum_wilderness_ranger', 'shared'), // Elf Ranger
  bestiarySheetRow('pathfinder-npc-core:3m8fkhbaUubLeckt', 'hum_druid_herbalist', 'shared'), // Local Herbalist
  bestiarySheetRow('pathfinder-monster-core-2:gZL6zc7tQAmBKXpx', 'hum_town_watch_guard', 'shared'), // Oread Guard
  bestiarySheetRow('pathfinder-monster-core:CFlx1tkRxKC9qAC7', 'mid_animated_armor', 'shared'), // Animated Armor
  bestiarySheetRow('pathfinder-npc-core:fpwpA2JmpbwREa5a', 'hum_town_watch_guard', 'shared'), // Archer Sentry
  bestiarySheetRow('pathfinder-monster-core:bveW59P2mTiiFVIt', 'hum_battle_mage', 'shared'), // Dhampir Wizard
  bestiarySheetRow('pathfinder-monster-core:Q1qjdG3i8TZuEOq6', 'hum_druid_herbalist', 'shared'), // Centaur Herbalist
  bestiarySheetRow('pathfinder-monster-core-2:mtRofD6H5BEDHHSm', 'und_attic_whisperer', 'shared'), // Attic Whisperer
  bestiarySheetRow('pathfinder-monster-core:8CYHgj4SV2LvlaUs', 'mid_barghest', 'shared'), // Barghest
  bestiarySheetRow('pathfinder-npc-core:dNATu2RQLFYY3hYn', 'hum_bounty_hunter', 'shared'), // Bounty Hunter
  bestiarySheetRow('pathfinder-monster-core-2:h74BX4Iw78gWewa4', 'mid_mimic', 'shared'), // Mimic
  bestiarySheetRow('pathfinder-npc-core:94fOoBeUT8PgTywH', 'hum_town_watch_guard', 'shared'), // Palace Guard
  bestiarySheetRow('pathfinder-npc-core:3Hv0EXBkCOcSOTfp', 'hum_town_watch_guard', 'shared'), // Tidewater Guard
  bestiarySheetRow('pathfinder-npc-core:0iyGP5rLXE6NxdRr', 'hum_warpriest_zealot', 'shared'), // Zealot of Asmodeus
  bestiarySheetRow('pathfinder-bestiary-2:hIWzgjW2E2K6ImPA', 'und_mummy_guardian', 'shared'), // Bog Mummy
  bestiarySheetRow('pathfinder-npc-core:jAdRgBHut1h1et10', 'hum_town_watch_guard', 'shared'), // City Guard Squadron
  bestiarySheetRow('pathfinder-monster-core:uBNm3R9wbLTPrM9i', 'mid_harpy', 'shared'), // Harpy
  bestiarySheetRow('pathfinder-monster-core:xTnBWwbZKbhCfHgJ', 'hum_warpriest_zealot', 'shared'), // Lawbringer Warpriest
  bestiarySheetRow('pathfinder-npc-core:vEdg4AXGWfet1Cgy', 'hum_town_watch_guard', 'shared'), // Captain Of The Guard
  bestiarySheetRow('pathfinder-monster-core:xgKDQB6ZYmAutwAm', 'mid_hobgoblin_general', 'shared'), // Hobgoblin General
  bestiarySheetRow('pathfinder-monster-core:Bkr0soTDhQq1qjWx', 'mid_hydra', 'shared'), // Hydra
  bestiarySheetRow('pathfinder-monster-core:vqYrJ33XgoeQUUle', 'mid_lamia', 'shared'), // Lamia
  bestiarySheetRow('pathfinder-monster-core:ZeUxgpNi5AXr9pX6', 'mid_manticore', 'shared'), // Manticore (Quill Tail)
  bestiarySheetRow('pathfinder-monster-core:k89Kw65a4Ip2ZSGA', 'mid_manticore', 'shared'), // Manticore (Scorpion Tail)
  bestiarySheetRow('pathfinder-monster-core:XZWUQklzWF6YFPmG', 'und_mummy_guardian', 'shared'), // Mummy Guardian
  bestiarySheetRow('pathfinder-npc-core:sEbc0YrpxVZ9kn1W', 'hum_highwayman_bandit', 'shared'), // Bandit Gang
  bestiarySheetRow('pathfinder-npc-core:FTqAUF89sIKC0qPm', 'hum_druid_herbalist', 'shared'), // Dedicated Druid
  bestiarySheetRow('pathfinder-monster-core:QCPpQya5TEUuIxQn', 'mid_medusa', 'shared'), // Medusa
  bestiarySheetRow('pathfinder-monster-core:0qaGLx8ads9blcfS', 'mid_lamia', 'shared'), // Lamia Matriarch
  bestiarySheetRow('pathfinder-monster-core:zT3fSxNatEbrkCzN', 'mid_stone_giant', 'shared'), // Stone Giant
  bestiarySheetRow('strength-of-thousands-bestiary:QMCaqMDvOrmLftM6', 'und_mummy_guardian', 'shared'), // Bog Mummy Amalgamation
  bestiarySheetRow('pathfinder-npc-core:nN1fOQT8FDgbmQdx', 'hum_mercenary_pikeman', 'shared'), // Mercenary Band
  bestiarySheetRow('pathfinder-monster-core:S67oZ1mvVNz9FTUE', 'boss_colossal_roc', 'shared'), // Roc
  bestiarySheetRow('pathfinder-monster-core:rEDhI2oI4TqTICN2', 'mid_fire_giant', 'shared'), // Fire Giant
  bestiarySheetRow('strength-of-thousands-bestiary:OjqCx6nMwDuVLoqA', 'hum_town_watch_guard', 'shared'), // Jackal Guard
  bestiarySheetRow('pathfinder-monster-core:Z5QezXy38ZHyt3O3', 'boss_cloud_giant_noble', 'shared'), // Cloud Giant
  bestiarySheetRow('pathfinder-npc-core:mu8X8nr1HvSfdARc', 'boss_syndicate_kingpin', 'shared'), // Crime Kingpin
  bestiarySheetRow('pathfinder-npc-core:1K6Zl3EGIRZvC3TO', 'hum_town_watch_guard', 'shared'), // Elven Court Guard
  bestiarySheetRow('pathfinder-bestiary:t4bHhZBBDUyVzEmf', 'boss_iron_golem_juggernaut', 'shared'), // Iron Golem
  bestiarySheetRow('pathfinder-bestiary:S35DifoycBwkxaGq', 'und_demilich', 'shared'), // Demilich
  bestiarySheetRow('pathfinder-bestiary-2:tu31BdhnxNknt7kK', 'boss_inevitable_marut', 'shared'), // Marut
  bestiarySheetRow('pathfinder-monster-core:mQJL411e9Iz8dJoh', 'boss_radiant_phoenix', 'shared'), // Phoenix
  bestiarySheetRow('strength-of-thousands-bestiary:sxOuLaNH5VNsRFZf', 'hum_masked_poisoner', 'shared'), // Wereant Poisoner
  bestiarySheetRow('pathfinder-monster-core-2:p4GHJGguGRp5ucHV', 'boss_shoggoth', 'shared'), // Shoggoth
  bestiarySheetRow('pathfinder-monster-core-2:6QFK9rCUdHPlTKfv', 'boss_void_cosmic_dragon', 'shared'), // Phase Dragon (Young, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:Akp3E1BEO0pTsTWY', 'boss_void_cosmic_dragon', 'shared'), // Phase Dragon (Young)
  bestiarySheetRow('pathfinder-monster-core:Oq31fcKwH0EE9R89', 'mid_earth_elemental', 'shared'), // Elemental Avalanche
  bestiarySheetRow('pathfinder-monster-core:mx2Xpra7bRJP0GuX', 'mid_air_elemental', 'shared'), // Elemental Hurricane
  bestiarySheetRow('pathfinder-monster-core:yYicb7uJH4EaBO4v', 'mid_magma_elemental', 'shared'), // Elemental Inferno
  bestiarySheetRow('pathfinder-monster-core-2:KMU6KpI33zcE6pfE', 'boss_void_cosmic_dragon', 'shared'), // Phase Dragon (Adult, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:OEa6bKFqSc11OUl4', 'boss_void_cosmic_dragon', 'shared'), // Phase Dragon (Ancient, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:NrfzOgCuPadLmKwj', 'boss_void_cosmic_dragon', 'shared'), // Phase Dragon (Ancient)
];

export const ENEMY_SPRITE_ENTRIES: readonly EnemySpriteEntry[] = Object.freeze([
  ...ENEMY_SPRITE_ROWS.map(([compendiumId, assetKey, assetPath, coverage]) =>
    Object.freeze({
      compendiumId,
      assetKey,
      assetPath,
      url: ALL_ENEMY_SPRITE_URLS[assetKey],
      coverage: coverage ?? 'bespoke',
    })
  ),
  ...ENEMY_SPRITE_SHEET_ROWS.map(
    ([compendiumId, spriteId, assetPath, sheetId, col, row, cols, rows, coverage, uriPrefix]) =>
      Object.freeze({
        compendiumId,
        assetKey: spriteId,
        assetPath,
        url: `${uriPrefix ?? 'sprite://ashes/'}${spriteId}`,
        coverage: coverage ?? 'bespoke',
        sheetCell: Object.freeze({
          sheetId,
          col,
          row,
          cols: cols ?? 4,
          rows: rows ?? 2,
        }),
      })
  ),
]);

export const ENEMY_SPRITE_MAP: Readonly<Record<string, EnemySpriteEntry>> = Object.freeze(
  Object.fromEntries(ENEMY_SPRITE_ENTRIES.map((entry) => [entry.compendiumId, entry]))
);

export function lookupEnemySprite(compendiumId?: string): EnemySpriteEntry | undefined {
  if (!compendiumId) return undefined;
  return ENEMY_SPRITE_MAP[compendiumId];
}

export function resolveEnemySpriteUrl(compendiumId?: string): string | undefined {
  return lookupEnemySprite(compendiumId)?.url;
}

export interface EnemySpriteAuditCreature {
  readonly id: string;
  readonly name: string;
  readonly level: number;
  readonly source: string;
  readonly traits: readonly string[];
}

export interface EnemySpriteAuditReport {
  readonly totalCreatures: number;
  readonly mappedCount: number;
  readonly bespokeCount: number;
  readonly sharedCount: number;
  readonly fallbackOnlyCount: number;
  readonly unmappedCount: number;
  readonly mapped: readonly (EnemySpriteAuditCreature & { readonly sprite: EnemySpriteEntry })[];
  readonly fallbackOnly: readonly (EnemySpriteAuditCreature & { readonly fallbackUrl: string })[];
  readonly unmapped: readonly EnemySpriteAuditCreature[];
}

export function auditEnemySprites(
  creatures: readonly EnemySpriteAuditCreature[],
  resolveFallback?: (creature: EnemySpriteAuditCreature) => string | undefined
): EnemySpriteAuditReport {
  const mapped: (EnemySpriteAuditCreature & { readonly sprite: EnemySpriteEntry })[] = [];
  const fallbackOnly: (EnemySpriteAuditCreature & { readonly fallbackUrl: string })[] = [];
  const unmapped: EnemySpriteAuditCreature[] = [];
  let bespokeCount = 0;
  let sharedCount = 0;

  for (const creature of creatures) {
    const sprite = lookupEnemySprite(creature.id);
    if (sprite) {
      mapped.push({ ...creature, sprite });
      if (sprite.coverage === 'shared') sharedCount += 1;
      else bespokeCount += 1;
      continue;
    }
    const fallbackUrl = resolveFallback?.(creature);
    if (fallbackUrl) {
      fallbackOnly.push({ ...creature, fallbackUrl });
    } else {
      unmapped.push(creature);
    }
  }

  return {
    totalCreatures: creatures.length,
    mappedCount: mapped.length,
    bespokeCount,
    sharedCount,
    fallbackOnlyCount: fallbackOnly.length,
    unmappedCount: unmapped.length,
    mapped,
    fallbackOnly,
    unmapped,
  };
}

export type PlacedEnemySpriteSource =
  | 'explicit-override'
  | 'compendium-map'
  | 'heuristic-fallback'
  | 'missing';

export interface PlacedEnemySpriteAudit {
  readonly id: string;
  readonly name: string;
  readonly compendiumId?: string;
  readonly source: PlacedEnemySpriteSource;
  readonly sprite?: EnemySpriteEntry;
  readonly url?: string;
}

export function auditPlacedEnemySprites(
  enemies: readonly {
    readonly id: string;
    readonly name: string;
    readonly compendiumId?: string;
    readonly traits: readonly string[];
    readonly portraitUrl?: string;
  }[],
  resolveFallback?: (enemy: {
    readonly id: string;
    readonly name: string;
    readonly compendiumId?: string;
    readonly traits: readonly string[];
  }) => string | undefined
): readonly PlacedEnemySpriteAudit[] {
  return enemies.map((enemy) => {
    const sprite = lookupEnemySprite(enemy.compendiumId);
    if (enemy.portraitUrl && !enemy.portraitUrl.startsWith('data:image/svg+xml')) {
      const matchesMap = Boolean(sprite && enemy.portraitUrl === sprite.url);
      return {
        id: enemy.id,
        name: enemy.name,
        compendiumId: enemy.compendiumId,
        source: matchesMap ? 'compendium-map' : 'explicit-override',
        sprite,
        url: enemy.portraitUrl,
      };
    }
    if (sprite) {
      return {
        id: enemy.id,
        name: enemy.name,
        compendiumId: enemy.compendiumId,
        source: 'compendium-map',
        sprite,
        url: sprite.url,
      };
    }
    const fallbackUrl = resolveFallback?.(enemy);
    if (fallbackUrl) {
      return {
        id: enemy.id,
        name: enemy.name,
        compendiumId: enemy.compendiumId,
        source: 'heuristic-fallback',
        url: fallbackUrl,
      };
    }
    return {
      id: enemy.id,
      name: enemy.name,
      compendiumId: enemy.compendiumId,
      source: 'missing',
    };
  });
}
