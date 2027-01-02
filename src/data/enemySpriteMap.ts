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
  ['pathfinder-monster-core-2:7kiT6lveGXWzNo23', 'stygiraFey', 'src/assets/images/token_stygira_fey_1796818275131.webp'],
  ['pathfinder-monster-core-2:7xZDgCCOkbDAv4Sm', 'azlantiClockworkSoldier', 'src/assets/images/token_azlanti_clockwork_soldier_1796438736752.webp'],
  ['pathfinder-monster-core-2:8bis5VcFFHugSfK0', 'championAutomaton', 'src/assets/images/champion_automaton_token_1796752354659.webp'],
  ['pathfinder-monster-core-2:9FaVwxdsH5w0e114', 'vigiliaAeon', 'src/assets/images/token_vigilia_aeon_1796819951101.webp'],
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
  ['pathfinder-monster-core-2:FuvlS0DHfooobGiN', 'irlgauntAberration', 'src/assets/images/token_irlgaunt_aberration_1796821352937.webp'],
  ['pathfinder-monster-core-2:FxGtlYqs1bRrpAuZ', 'tupilaqConstruct', 'src/assets/images/tupilaq_construct_token_1796753304116.webp'],
  ['pathfinder-monster-core-2:G0BuqHfjITO4ZLi3', 'animatedColossus', 'src/assets/images/token_animated_colossus_1796728553816.webp'],
  ['pathfinder-monster-core-2:g6sgRVXnvpjkl2KV', 'citadelNightgaunt', 'src/assets/images/token_citadel_nightgaunt_1796483847232.webp'],
  ['pathfinder-monster-core-2:gCbqUxncPyprgyN5', 'assaultAlloy', 'src/assets/images/assault_alloy_token_1796752355122.webp'],
  ['pathfinder-monster-core-2:GiQhtWnKBE90D3Lr', 'imenteshProtean', 'src/assets/images/imentesh_protean_token_1796753305642.webp'],
  ['pathfinder-monster-core-2:hgtWYKMzyCGPAeLx', 'nymolusStalker', 'src/assets/images/nymolus_stalker_token_1796752086215.webp'],
  ['pathfinder-monster-core-2:HZHEXtTSAxAC01N4', 'clockworkGolem', 'src/assets/images/token_clockwork_golem_1796438409076.webp'],
  ['pathfinder-monster-core-2:IpceyxBj5kTkmQWx', 'phaseDragon', 'src/assets/images/phase_dragon_token_1796750978379.webp'],
  ['pathfinder-monster-core-2:jDJ5XzsSAMDasITG', 'kadamelArchon', 'src/assets/images/token_kadamel_archon_1796690073341.webp'],
  ['pathfinder-monster-core-2:JJOscf3TNaZQ6AW1', 'theletosAeon', 'src/assets/images/token_theletos_aeon_1796819950075.webp'],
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
  ['pathfinder-monster-core-2:OsBQYnlQxDgVNxWp', 'melodyWind', 'src/assets/images/token_melody_wind_1796821350035.webp'],
  ['pathfinder-monster-core-2:P3jFBFnHhjl6VsLd', 'animatedFurnace', 'src/assets/images/token_animated_furnace_1796818274107.webp'],
  ['pathfinder-monster-core-2:plgIbSqjCRc7JFFF', 'cinderDragon', 'src/assets/images/token_cinder_dragon_1796591510467.webp'],
  ['pathfinder-monster-core-2:PLHzkMMyajrodRUU', 'vasperchamMaster', 'src/assets/images/token_vaspercham_master_1796728550872.webp'],
  ['pathfinder-monster-core-2:QAa0xdLT9cBxw2zh', 'kelpie', 'src/assets/images/token_kelpie_1796395072286.webp'],
  ['pathfinder-monster-core-2:qdelXqVZKfk1MlAB', 'stridingFire', 'src/assets/images/token_magma_strider_1796653629739.webp'],
  ['pathfinder-monster-core-2:qF9hjssrMjHuVFYK', 'radiantWarden', 'src/assets/images/token_radiant_warden_1796728553767.webp'],
  ['pathfinder-monster-core-2:QIRi0t71ejowE10b', 'houndTindalos', 'src/assets/images/token_hound_tindalos_1796483839881.webp'],
  ['pathfinder-monster-core-2:QkjZNv3kb7BErPHR', 'venatorAeon', 'src/assets/images/venator_aeon_token_1796752360280.webp'],
  ['pathfinder-monster-core-2:qStWCL0wtOuQlqVy', 'graveknightChampion', 'src/assets/images/token_graveknight_champion_1796689380982.webp'],
  ['pathfinder-monster-core-2:RcUtyItT8AAKVpXM', 'aqudelAberration', 'src/assets/images/token_aqudel_aberration_1796819948364.webp'],
  ['pathfinder-monster-core-2:rEjKVZqLfEC5jdVV', 'viperVine', 'src/assets/images/token_viper_vine_1796821354601.webp'],
  ['pathfinder-monster-core-2:RGxxXsAMHngLOsCk', 'shriezyxHorror', 'src/assets/images/token_shriezyx_horror_1796594493497.webp'],
  ['pathfinder-monster-core-2:RLpV0XLGZJWjtEYT', 'denizenOfLeng', 'src/assets/images/token_denizen_leng_1796644210799.webp'],
  ['pathfinder-monster-core-2:rxeSI37OvsSoXvYf', 'deimaviggaDevil', 'src/assets/images/token_deimavigga_devil_1796689383598.webp'],
  ['pathfinder-monster-core-2:T4qVNgJRyk1NRfQg', 'exscinderArchon', 'src/assets/images/exscinder_archon_token_1796752721034.webp'],
  ['pathfinder-monster-core-2:TbkLKyfQI6hBwaVo', 'katpaskirDemon', 'src/assets/images/token_katpaskir_demon_1796689750688.webp'],
  ['pathfinder-monster-core-2:TbkQnciNLvcWCrxo', 'izfiitarProtean', 'src/assets/images/token_izfiitar_protean_1796688725999.webp'],
  ['pathfinder-monster-core-2:Tf1eWEQJmFEtcCps', 'sacristanVelstrac', 'src/assets/images/token_sacristan_velstrac_1796819951948.webp'],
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
  ['pathfinder-monster-core-2:YMiDUjk65e52z1mU', 'thanadaemonFiend', 'src/assets/images/token_thanadaemon_fiend_1796821356596.webp'],
  ['pathfinder-monster-core-2:zfy0YOxEAMaeHAWI', 'abrikandiluDemon', 'src/assets/images/token_abrikandilu_demon_1796818267948.webp'],
  ['pathfinder-monster-core-2:zOJAns7vq3rNPXQ4', 'canyonBodach', 'src/assets/images/token_canyon_bodach_1796650408384.webp'],
  ['pathfinder-monster-core-2:zYVxMOCM8Yqnjn6T', 'eremiteHerald', 'src/assets/images/token_eremite_herald_1796686947043.webp'],
  ['pathfinder-monster-core:00uNOPsU5VognIcB', 'yamarajPsychopomp', 'src/assets/images/token_yamaraj_psychopomp_1796686946926.webp'],
  ['pathfinder-monster-core:085JMzkQqhNEWWWL', 'akhanaAeon', 'src/assets/images/akhana_aeon_token_1796752357048.webp'],
  ['pathfinder-monster-core:0rm0UDbXvwg4sSxQ', 'arborealRegent', 'src/assets/images/token_arboreal_regent_1796593424426.webp', 'shared'],
  ['pathfinder-monster-core:1AZoRkLec47xrTqY', 'waterElemental', 'src/assets/images/token_water_elemental_1796436632303.webp'],
  ['pathfinder-monster-core:1ZRHjuGOluR4IUrs', 'pukwudgieFey', 'src/assets/images/token_pukwudgie_fey_1796818269921.webp'],
  ['pathfinder-monster-core:2A7jnl9tpmeTBkQy', 'sargassumHeap', 'src/assets/images/token_sargassum_heap_1796818268548.webp'],
  ['pathfinder-monster-core:3QyqHIuAXE3YVLUh', 'phistophilusDevil', 'src/assets/images/token_phistophilus_devil_1796821353361.webp'],
  ['pathfinder-monster-core:4n0nhynklrs2iHUJ', 'earthScamp', 'src/assets/images/token_earth_scamp_1796484546448.webp'],
  ['pathfinder-monster-core:6FW3MILVXOy6mMrY', 'osirianGuardian', 'src/assets/images/token_osirian_guardian_1796593422230.webp'],
  ['pathfinder-monster-core:6UrgCT8MwC8CeGbu', 'brimorakDemon', 'src/assets/images/token_brimorak_demon_1796594493093.webp'],
  ['pathfinder-monster-core:6VOX4biqPtAE7y3g', 'aeolaekaAzata', 'src/assets/images/aeolaeka_azata_token_1796752718960.webp'],
  ['pathfinder-monster-core:6wPW2dvpt86Ou6bL', 'ratSwarm', 'src/assets/images/token_rat_swarm_1796587000849.webp'],
  ['pathfinder-monster-core:7ikLoTK1gQJ08YDR', 'conspiratorDragon', 'src/assets/images/token_conspirator_dragon_1796685419772.webp'],
  ['pathfinder-monster-core:7v1gykqjBO1YHDfu', 'axiomiteHerald', 'src/assets/images/token_axiomite_herald_1796261767498.webp'],
  ['pathfinder-monster-core:8w0LwQHkip8nzFo0', 'nornWeaver', 'src/assets/images/token_norn_weaver_1796686946125.webp'],
  ['pathfinder-monster-core:9InGpxq5xbbHaL9f', 'sewerOoze', 'src/assets/images/token_sewer_ooze_1796210400983.webp'],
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
  ['pathfinder-monster-core:EWYXtfIQYhUbWK4R', 'livingTar', 'src/assets/images/token_living_tar_1796819947192.webp'],
  ['pathfinder-monster-core:f15mNNhOT3aq66VQ', 'kroothBeast', 'src/assets/images/token_krooth_beast_1796821357730.webp'],
  ['pathfinder-monster-core:fLLKuOXwPq1Iq0U4', 'goblinRaider', 'src/assets/images/token_goblin_raider_1796266461989.webp'],
  ['pathfinder-monster-core:fRjJkktWp7s8NBN7', 'facelessStalker', 'src/assets/images/token_faceless_stalker_1796262651030.webp'],
  ['pathfinder-monster-core:FWLTPQZzrVsokXHb', 'streetSpotterLead', 'src/assets/images/token_street_spotter_lead_1796439220232.webp'],
  ['pathfinder-monster-core:G5OY8UMEOrbycZZc', 'quelauntHorror', 'src/assets/images/quelaunt_horror_token_1796752993867.webp'],
  ['pathfinder-monster-core:H7z7VHzlHlEFev1r', 'brineShark', 'src/assets/images/token_brine_shark_1796395073534.webp'],
  ['pathfinder-monster-core:H8Xq9hZP5bEEI3Hf', 'tabelliaAngel', 'src/assets/images/tabellia_angel_token_1796752081680.webp'],
  ['pathfinder-monster-core:HLM55InRGOAUkqoH', 'pleromaAeon', 'src/assets/images/token_pleroma_aeon_1796686945028.webp'],
  ['pathfinder-monster-core:hSSe2FxlXKvjKsEw', 'astradaemonFiend', 'src/assets/images/token_astradaemon_fiend_1796690068021.webp'],
  ['pathfinder-monster-core:iIJPJcDT8wlJ8z5M', 'giantRat', 'src/assets/images/token_giant_rat_1796210403461.webp'],
  ['pathfinder-monster-core:iy5XBb2u4BOVxjtz', 'vrolikaiDemon', 'src/assets/images/token_vrolikai_demon_1796688725936.webp'],
  ['pathfinder-monster-core:jTszZSs0K6vOqidM', 'seleneVarr', 'src/assets/images/token_selene_varr_1796438407135.webp'],
  ['pathfinder-monster-core:KdW5UeZSqeTZZlo5', 'aolazColossus', 'src/assets/images/token_aolaz_colossus_1796685418642.webp'],
  ['pathfinder-monster-core:KgJq51AeYrENo3Db', 'willOWisp', 'src/assets/images/token_will_o_wisp_1796395073817.webp'],
  ['pathfinder-monster-core:KHTYbQgR5hnFZdGL', 'guardMastiff', 'src/assets/images/token_guard_mastiff_fullbody.webp'],
  ['pathfinder-monster-core:kkAllKGsVCZVGFpf', 'sewerMitflit', 'src/assets/images/token_sewer_mitflit_1796483637001.webp'],
  ['pathfinder-monster-core:kKFfigxrJ2vbJazp', 'grimReaper', 'src/assets/images/token_grim_reaper_1796685416003.webp'],
  ['pathfinder-monster-core:LN7MXD38Zs2bDoW6', 'ghostMage', 'src/assets/images/ghost_mage_token_1796753300873.webp'],
  ['pathfinder-monster-core:mEjCLVRt7iDiNZL6', 'thulgantQlippoth', 'src/assets/images/token_thulgant_qlippoth_1796689751902.webp'],
  ['pathfinder-monster-core:mpkGWfPHmwAYPYJH', 'riftXoarian', 'src/assets/images/token_rift_xoarian_1796650405765.webp'],
  ['pathfinder-monster-core:NAKHn3jzuaZTerir', 'seaDevilSpeaker', 'src/assets/images/token_sea_devil_speaker_1796436637597.webp'],
  ['pathfinder-monster-core:NqbaJG3tPG0NGJud', 'azlantiIronWarden', 'src/assets/images/token_azlanti_iron_warden_1796691341342.webp'],
  ['pathfinder-monster-core:NxLQHUMs57TktiZa', 'vilderavnFey', 'src/assets/images/token_vilderavn_fey_1796691070788.webp'],
  ['pathfinder-monster-core:oKaewcA4gu3fbSVP', 'ifritGenie', 'src/assets/images/token_ifrit_genie_1796818274462.webp'],
  ['pathfinder-monster-core:PcHQDmPTztw32PhL', 'koboldScout', 'src/assets/images/token_kobold_scout_1796308503657.webp'],
  ['pathfinder-monster-core:PUPnGG406PanzIvL', 'seaSerpent', 'src/assets/images/sea_serpent_token_1796752083417.webp'],
  ['pathfinder-monster-core:QBu0tRV8nNIFKbLS', 'omenDragon', 'src/assets/images/token_omen_dragon_1796688724767.webp'],
  ['pathfinder-monster-core:qRUezfNovWdrZtdt', 'seaDevil', 'src/assets/images/token_sea_devil_1796209858161.webp'],
  ['pathfinder-monster-core:qvagIV8gqF0g3m3l', 'vordineDevil', 'src/assets/images/token_vordine_devil_1796653641294.webp'],
  ['pathfinder-monster-core:r3EXyntNIazKf2gP', 'stringSlime', 'src/assets/images/token_string_slime_1796653613312.webp'],
  ['pathfinder-monster-core:R427CMT90S7fv7MY', 'elementalTsunami', 'src/assets/images/elemental_tsunami_token_1796752991945.webp'],
  ['pathfinder-monster-core:rdgs2gxTWxkyanD6', 'osirianSphinx', 'src/assets/images/token_osirian_sphinx_1796591511956.webp'],
  ['pathfinder-monster-core:RJFpwZIGbuOuCtXr', 'cinderElananx', 'src/assets/images/token_cinder_elananx_1796650401389.webp'],
  ['pathfinder-monster-core:Ro49rEZwBLkkoEKE', 'osirianMummy', 'src/assets/images/token_osirian_mummy_1796210129231.webp'],
  ['pathfinder-monster-core:sC4B1pjGrKFXhjOQ', 'grindylowLookout', 'src/assets/images/token_grindylow_lookout_1796483640359.webp'],
  ['pathfinder-monster-core:smItqlbr0iuDJ8nL', 'lichPharaoh', 'src/assets/images/token_lich_pharaoh_1796593428377.webp'],
  ['pathfinder-monster-core:sPFQOP6asxC8Ga0O', 'seraptisDemon', 'src/assets/images/token_seraptis_demon_1796690067788.webp'],
  ['pathfinder-monster-core:tbqcZG0lOoUVhNfn', 'starstoneDrake', 'src/assets/images/token_starstone_drake_1796263551174.webp'],
  ['pathfinder-monster-core:trchDxbDR2TiPMxT', 'skeletonGuard', 'src/assets/images/token_skeleton_guard_1796210398714.webp'],
  ['pathfinder-monster-core:TwFcW5O5J1SdsYv3', 'gosregStalker', 'src/assets/images/gosreg_stalker_token_1796752351994.webp'],
  ['pathfinder-monster-core:uc61UL57ywxLy0q0', 'mirageDragon', 'src/assets/images/token_mirage_dragon_1796688722454.webp'],
  ['pathfinder-monster-core:UMlGhyoHMvhVW6kv', 'sarglagonDevil', 'src/assets/images/token_sarglagon_devil_1796653615516.webp'],
  ['pathfinder-monster-core:UuAvrw7KUEjOM6uN', 'bogwidHorror', 'src/assets/images/token_bogwid_horror_1796649621012.webp'],
  ['pathfinder-monster-core:UuQHd4v6gG8ONdCt', 'draxieFey', 'src/assets/images/token_draxie_fey_1796819946251.webp'],
  ['pathfinder-monster-core:v7LH85fl189pXMsR', 'benthicWorm', 'src/assets/images/benthic_worm_token_1796750978525.webp'],
  ['pathfinder-monster-core:VbN33np2jBfaxhAz', 'coartiDevil', 'src/assets/images/token_coarti_devil_1796644212831.webp'],
  ['pathfinder-monster-core:VDm2XhfNwhgiJOxD', 'vidilethLord', 'src/assets/images/vidileth_lord_token_1796752079390.webp'],
  ['pathfinder-monster-core:VotlWUsFKdOrHWF6', 'undeadSpecter', 'src/assets/images/token_undead_specter_1796209856211.webp'],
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
  ['pathfinder-npc-core:Dd7E7pMKxPhrXaa8', 'ambushCaptain', 'src/assets/images/token_ambush_captain_fullbody.webp'],
  ['pathfinder-npc-core:fadWrz7SnifBx4yz', 'escadarCommander', 'src/assets/images/npc_escadar_commander_1796328885029.webp'],
  ['pathfinder-npc-core:FBq4bqtKUBpJUCMU', 'cairnlandsRaider', 'src/assets/images/token_cairnlands_raider_1796262936455.webp'],
  ['pathfinder-npc-core:FHVUrSWouQtE208v', 'harmonicArchitect', 'src/assets/images/token_harmonic_architect_1796331120105.webp'],
  ['pathfinder-npc-core:GPRL88DEmTVn0jkY', 'halflingSmuggler', 'src/assets/images/token_halfling_smuggler_1796436634736.webp'],
  ['pathfinder-npc-core:iOAX2QVvgaBdGc0B', 'cabalGrandmaster', 'src/assets/images/token_cabal_grandmaster_1796691338715.webp'],
  ['pathfinder-npc-core:J6qH183OPXKfZ8qS', 'strikeCaptainVeyra', 'src/assets/images/strike_captain_veyra_token_1796753307139.webp'],
  ['pathfinder-npc-core:JfAyvn0mKWptD9xr', 'mirrorSeer', 'src/assets/images/token_mirror_seer_1796649621564.webp'],
  ['pathfinder-npc-core:jOASgCgSyk3enLfP', 'aspisAssassin', 'src/assets/images/token_aspis_assassin_1796210402799.webp'],
  ['pathfinder-npc-core:jx5KZC2tbgJIJnOq', 'smogAlchemist', 'src/assets/images/token_smog_alchemist_1796263547087.webp'],
  ['pathfinder-npc-core:liMzj39g48s8ZtIf', 'alkenstarSaboteur', 'src/assets/images/token_alkenstar_saboteur_1796209861701.webp'],
  ['pathfinder-npc-core:lqlrpoxzBoBH6Hw8', 'curseMonger', 'src/assets/images/token_curse_monger_1796691340000.webp'],
  ['pathfinder-npc-core:rxBaSTbWJflJPfz5', 'tempestIncarnate', 'src/assets/images/token_tempest_incarnate_1796689382465.webp'],
  ['pathfinder-npc-core:SK7BA4K7ALWtfNBe', 'tideArcanist', 'src/assets/images/token_tide_arcanist_1796328884273.webp'],
  ['pathfinder-npc-core:SlabO2qbzHYS3kA6', 'eldritchEmeritus', 'src/assets/images/token_eldritch_emeritus_1796691078117.webp'],
  ['pathfinder-npc-core:Vp2PPBttJl1h8iZe', 'worldEnderChampion', 'src/assets/images/token_world_ender_1796691074283.webp'],
  ['pathfinder-npc-core:VpWPOE31dJc6vOsB', 'bastionPhalanx', 'src/assets/images/token_bastion_phalanx_1796587002718.webp'],
  ['pathfinder-npc-core:w7mf2yC3rE3CjGD5', 'kholoScavenger', 'src/assets/images/token_kholo_scavenger_1796436636651.webp', 'shared'],
  ['pathfinder-npc-core:Wv4jaiD6X8negvH2', 'bondedCargoGuard', 'src/assets/images/token_bonded_cargo_guard_1796438731084.webp'],
  ['pathfinder-npc-core:XqIKuHK4R6yFOKbs', 'aspisCrossbowman', 'src/assets/images/token_aspis_crossbowman_fullbody.webp'],
  ['pathfinder-npc-core:XrXTfNGxEWLE9Qqb', 'pierWatchBosun', 'src/assets/images/token_pier_watch_bosun_1796438734141.webp'],
  ['pathfinder-npc-core:yU434Ugr11tvU7TS', 'cabalSiegebreaker', 'src/assets/images/token_cabal_siegebreaker_1796691337719.webp'],
  ['pathfinder-npc-core:ZlA2Cp5e62nE16gD', 'melisandreVex', 'src/assets/images/token_melisandre_vex_1796689378448.webp'],
];

const ASHES_TOKEN_SHEET_PATHS = {
  'ashes-tokens-act1': 'src/assets/images/ashes_token_sheet_1798314465319.webp',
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
  // Low-CR Sheet 1: Dungeon Pests & Minions (Level -1 to 2)
  bestiarySheetRow('pathfinder-monster-core:ybkelAOtSIA06fnj', 'low_animated_broom', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:E2XL2egIA3QaSDBM', 'low_flash_beetle', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:NcYbJS5PWBGdNDqh', 'low_spider_swarm', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:1uVwkGlqYzyWaDMy', 'low_viper', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:Ky5eNRvN71O0tY9l', 'low_goblin_pyro', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:yclRuradTmZbdKFQ', 'low_goblin_dog', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:JFmFuoOzCwc3hA1H', 'low_kobold_mage', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:q95mjOkL678a1Wnt', 'low_tooth_fairy', 'bespoke'),
  // Low-CR Sheet 2: Wilderness Beasts & Critters (Level -1 to 3)
  bestiarySheetRow('pathfinder-monster-core-2:jiLbjz3kic9Uv5b6', 'low_giant_frog', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:mathcxCcrQmn9Jj8', 'low_giant_gecko', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:IyhbcdTVmkV4pSju', 'low_boar', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:tUWchW8dXavTFeBy', 'low_hyena', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:xnpuGO8jEMba9wy5', 'low_giant_bat', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:ZW8ARUrNdc3zewLM', 'low_velociraptor', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:DMoeZLBSXHO4nibR', 'low_badger', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:WBPEvEqIGvxeQKlp', 'low_eagle', 'bespoke'),
  // Low-CR Sheet 3: Undead, Oozes & Dungeon Horrors (Level -1 to 2)
  bestiarySheetRow('pathfinder-monster-core:Rr1u6WvZEdPw1s6v', 'low_reefclaw', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:S4jkgQ7Ni3w8kZ7I', 'low_goblin_snake', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:yv7hdQ3MO3pLgCF5', 'low_sinspawn', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:3nUt7cW8fqE5IpyE', 'low_sinspawn', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:k4fqHhiax2GPrkbh', 'low_sinspawn', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:2k0JX3RFTVRf0KS2', 'low_wererat', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:lCDygpomjUnutb5b', 'low_draugr', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:X2vz6CrMaHIso0ha', 'low_skeletal_horse', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:B1ZWz3rJ6VBYVH1U', 'low_severed_head', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core-2:TzBUcMwhCNZ012sR', 'low_gutter_ooze', 'bespoke'),
  // Low-CR Sheet 4: Monstrous Humanoids & Folk (Level 0 to 3)
  bestiarySheetRow('pathfinder-monster-core:9cBuzDV8seJqhNKJ', 'low_bugbear', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:httXfBPGseF9csXa', 'low_bugbear', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:Ytp0kRaG8iexmPfN', 'low_duergar', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:BxOlYmZiwLRpxGWp', 'low_dero', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:uUP9MQscB0EFPptr', 'low_dero', 'shared'),
  bestiarySheetRow('pathfinder-monster-core:SZCf0IZkf36plwVd', 'low_caligni', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:0jSkyGbnMiN6kzwH', 'low_serpentfolk', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:ClAXGpqu4ZsYuNle', 'low_tengu_sneak', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:PvYl5kItb7xoE8Is', 'low_catfolk_pouncer', 'bespoke'),
  bestiarySheetRow('pathfinder-npc-core:BfuYoV5mQVc0DrzO', 'low_catfolk_pouncer', 'shared'),
  bestiarySheetRow('pathfinder-monster-core-2:HH93tN1gMZXr3jvf', 'low_deep_one', 'bespoke'),
  // Low-CR Sheet 5: Tiny Planars, Scamps, Constructs & Leshys (Level 0 to 3)
  bestiarySheetRow('pathfinder-monster-core:yPYQC2bfOYmqcfIB', 'low_imp', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:UwvAf8riRdMaitA4', 'low_fire_scamp', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:oaxKg1yQDmK2PWXG', 'low_arbiter', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:9qERA2jk7Yv74Hqq', 'low_cassisian', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:5KstOkXabrOlZaKR', 'low_nosoi', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:iNwaxIYuD0OTDNjJ', 'low_lyrakien', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:9wNjq9BirBoxyJVH', 'low_homunculus', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:f9fjSDdcBKkEPoIi', 'low_gourd_leshy', 'bespoke'),
  // Low-CR Sheet 6: Level 2–3 Iconic Monsters & Mini-Bosses
  bestiarySheetRow('pathfinder-monster-core:MrzlaE7k1PEsd3iQ', 'low_cockatrice', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:Hl1Nnnda8KSf0Obp', 'low_chupacabra', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:eFGPKbhix65FSG9u', 'low_hippogriff', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:Twvzy1yRo6m6dM8D', 'low_ogre_warrior', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:EYiIQh526d0HLiDu', 'low_sea_hag', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:nMC9d7ORMz3cdaHa', 'low_river_drake', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:BWm17BRQYGMLqtNe', 'low_giant_scorpion', 'bespoke'),
  bestiarySheetRow('pathfinder-monster-core:6K4RWus85o8iqy0t', 'low_grizzly_bear', 'bespoke'),
  // Strength of Thousands Books 1–2 (Kindled Magic & Spoken on the Song Wind)
  bestiarySheetRow('pathfinder-monster-core:mX47c0W9rizbmMBM', 'mid_basilisk', 'shared'), // Basilisk
  bestiarySheetRow('pathfinder-monster-core:vN2alMciNlKpBpKN', 'mid_minotaur', 'shared'), // Fireskin Minotaur
  bestiarySheetRow('pathfinder-monster-core:gWgMg7cARqOe82O6', 'mid_griffon', 'shared'), // Griffon
  // Staple transparent bestiary packs (pinned compendium IDs; preserve campaign art).
  bestiarySheetRow('pathfinder-monster-core:CFlx1tkRxKC9qAC7', 'mid_animated_armor', 'shared'), // Animated Armor
  bestiarySheetRow('pathfinder-monster-core-2:mtRofD6H5BEDHHSm', 'und_attic_whisperer', 'shared'), // Attic Whisperer
  bestiarySheetRow('pathfinder-monster-core:8CYHgj4SV2LvlaUs', 'mid_barghest', 'shared'), // Barghest
  bestiarySheetRow('pathfinder-monster-core-2:h74BX4Iw78gWewa4', 'mid_mimic', 'shared'), // Mimic
  bestiarySheetRow('pathfinder-npc-core:0iyGP5rLXE6NxdRr', 'hum_warpriest_zealot', 'shared'), // Zealot of Asmodeus
  bestiarySheetRow('pathfinder-monster-core:uBNm3R9wbLTPrM9i', 'mid_harpy', 'shared'), // Harpy
  bestiarySheetRow('pathfinder-monster-core:xgKDQB6ZYmAutwAm', 'mid_hobgoblin_general', 'shared'), // Hobgoblin General
  bestiarySheetRow('pathfinder-monster-core:Bkr0soTDhQq1qjWx', 'mid_hydra', 'shared'), // Hydra
  bestiarySheetRow('pathfinder-monster-core:k89Kw65a4Ip2ZSGA', 'mid_manticore', 'shared'), // Manticore (Scorpion Tail)
  bestiarySheetRow('pathfinder-monster-core:XZWUQklzWF6YFPmG', 'und_mummy_guardian', 'shared'), // Mummy Guardian
  bestiarySheetRow('pathfinder-monster-core:QCPpQya5TEUuIxQn', 'mid_medusa', 'shared'), // Medusa
  bestiarySheetRow('pathfinder-monster-core:zT3fSxNatEbrkCzN', 'mid_stone_giant', 'shared'), // Stone Giant
  bestiarySheetRow('pathfinder-monster-core:S67oZ1mvVNz9FTUE', 'boss_colossal_roc', 'shared'), // Roc
  bestiarySheetRow('pathfinder-monster-core:Z5QezXy38ZHyt3O3', 'boss_cloud_giant_noble', 'shared'), // Cloud Giant
  bestiarySheetRow('pathfinder-npc-core:mu8X8nr1HvSfdARc', 'boss_syndicate_kingpin', 'shared'), // Crime Kingpin
  bestiarySheetRow('pathfinder-bestiary:t4bHhZBBDUyVzEmf', 'boss_iron_golem_juggernaut', 'shared'), // Iron Golem
  bestiarySheetRow('pathfinder-bestiary:S35DifoycBwkxaGq', 'und_demilich', 'shared'), // Demilich
  bestiarySheetRow('pathfinder-bestiary-2:tu31BdhnxNknt7kK', 'boss_inevitable_marut', 'shared'), // Marut
  bestiarySheetRow('pathfinder-monster-core-2:p4GHJGguGRp5ucHV', 'boss_shoggoth', 'shared'), // Shoggoth
  bestiarySheetRow('pathfinder-monster-core-2:6QFK9rCUdHPlTKfv', 'boss_void_cosmic_dragon', 'shared'), // Phase Dragon (Young, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:KMU6KpI33zcE6pfE', 'boss_void_cosmic_dragon', 'shared'), // Phase Dragon (Adult, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:OEa6bKFqSc11OUl4', 'boss_void_cosmic_dragon', 'shared'), // Phase Dragon (Ancient, Spellcaster)
  // Expansion Pack 1 (12 transparent 4×2 sheets, 96 creatures)
  bestiarySheetRow('pathfinder-monster-core:Cqi8jadYpUTajIC6', 'exp_naiad'), // Naiad (L1)
  bestiarySheetRow('pathfinder-monster-core:aeOzCBpwnUVcpqxI', 'exp_pugwampi'), // Pugwampi (L0)
  bestiarySheetRow('pathfinder-monster-core-2:SjTv1ayVrguLsnTX', 'exp_brownie'), // Brownie (L1)
  bestiarySheetRow('pathfinder-monster-core-2:X4gmFWEuhtpjBj4P', 'exp_nixie'), // Nixie (L1)
  bestiarySheetRow('pathfinder-monster-core:aj4ZJUULa7VoPYWy', 'exp_satyr'), // Satyr (L4)
  bestiarySheetRow('pathfinder-monster-core:Ehtm5k9iBYTvSUcZ', 'exp_pixie'), // Pixie (L4)
  bestiarySheetRow('pathfinder-monster-core:lYoAwofYGbhWL75Q', 'exp_unicorn'), // Unicorn (L3)
  bestiarySheetRow('pathfinder-monster-core:9sGgANyNFCKnu06t', 'exp_twigjack'), // Twigjack (L3)
  bestiarySheetRow('pathfinder-monster-core:v1UK3IwCB8wCbL3L', 'exp_leaf_leshy'), // Leaf Leshy (L0)
  bestiarySheetRow('pathfinder-monster-core:BoXCGLACP9vuIZkZ', 'exp_fungus_leshy'), // Fungus Leshy (L2)
  bestiarySheetRow('pathfinder-monster-core:0Dsy2I3mu86Czjm0', 'exp_awakened_tree'), // Awakened Tree (L6)
  bestiarySheetRow('pathfinder-monster-core:ka7bXO7HIfBxk8Gy', 'exp_giant_flytrap'), // Giant Flytrap (L10)
  bestiarySheetRow('pathfinder-monster-core-2:if9KbKLH7DtjVugJ', 'exp_hound_topiary'), // Hound Topiary (L3)
  bestiarySheetRow('pathfinder-monster-core-2:jWsHDhzrIOqOp29p', 'exp_myceloid'), // Myceloid (L4)
  bestiarySheetRow('pathfinder-monster-core-2:WmLoggAiAGBUZDSZ', 'exp_mi_go'), // Mi-Go (L6)
  bestiarySheetRow('pathfinder-monster-core-2:jW55DX3sJU2uTNrM', 'exp_wemmuth'), // Wemmuth (L15)
  bestiarySheetRow('pathfinder-monster-core-2:37VjWGXq40eLfrl6', 'exp_giant_amoeba'), // Giant Amoeba (L1)
  bestiarySheetRow('pathfinder-monster-core-2:PFB61dvUsakciV0N', 'exp_slime_mold'), // Slime Mold (L2)
  bestiarySheetRow('pathfinder-bestiary-2:V6OBYa51VcehPj22', 'exp_gray_ooze'), // Gray Ooze (L4)
  bestiarySheetRow('pathfinder-bestiary:uQBOJfjtzEXvpLQz', 'exp_ochre_jelly'), // Ochre Jelly (L5)
  bestiarySheetRow('pathfinder-bestiary:saEPHCN5lDiylb5H', 'exp_black_pudding'), // Black Pudding (L7)
  bestiarySheetRow('pathfinder-monster-core-2:GOQPbXk8HZDypZzd', 'exp_verdurous_ooze'), // Verdurous Ooze (L6)
  bestiarySheetRow('pathfinder-monster-core:H9CHNiW18cRFocNO', 'exp_globster'), // Globster (L5)
  bestiarySheetRow('strength-of-thousands-bestiary:eWCArhCIUv1SvIyD', 'exp_chromatic_ooze'), // Chromatic Ooze (L18)
  bestiarySheetRow('pathfinder-monster-core-2:ZdQfNuQQjytFzuyd', 'exp_water_orm'), // Water Orm (L10)
  bestiarySheetRow('pathfinder-monster-core:CHVMOXznjUDcb3XP', 'exp_hippocampus'), // Hippocampus (L1)
  bestiarySheetRow('pathfinder-monster-core-2:Lb11NsmTJpd4YS1p', 'exp_giant_crab'), // Giant Crab (L2)
  bestiarySheetRow('pathfinder-monster-core:gCmfPEfqS60BiuVP', 'exp_electric_eel'), // Electric Eel (L1)
  bestiarySheetRow('pathfinder-monster-core:uNNOQFvuMq8ZsQkn', 'exp_great_white_shark'), // Great White Shark (L4)
  bestiarySheetRow('pathfinder-monster-core:k5p4mRDT26DrDXPA', 'exp_giant_octopus'), // Giant Octopus (L8)
  bestiarySheetRow('pathfinder-monster-core-2:klE1DOebNsmqmmzh', 'exp_giant_jellyfish'), // Giant Jellyfish (L7)
  bestiarySheetRow('pathfinder-monster-core:kLhBdqKOMHDGjdFz', 'exp_dragon_turtle'), // Dragon Turtle (L9)
  bestiarySheetRow('pathfinder-monster-core:tpNP1UooPPHMyZye', 'exp_tyrannosaurus'), // Tyrannosaurus (L10)
  bestiarySheetRow('pathfinder-monster-core:zAxKR8XWtQm2rqh4', 'exp_triceratops'), // Triceratops (L8)
  bestiarySheetRow('pathfinder-monster-core:qtJ36jlcRQw5sBnr', 'exp_stegosaurus'), // Stegosaurus (L7)
  bestiarySheetRow('pathfinder-monster-core:CYt04IKRQeiC9Ly9', 'exp_ankylosaurus'), // Ankylosaurus (L6)
  bestiarySheetRow('pathfinder-monster-core-2:RfpphckQI1o3qOWO', 'exp_allosaurus'), // Allosaurus (L7)
  bestiarySheetRow('pathfinder-monster-core:wy8Ve0m3wbHMo1U1', 'exp_brontosaurus'), // Brontosaurus (L10)
  bestiarySheetRow('pathfinder-monster-core-2:cbcNwxJAur5r7sr5', 'exp_spinosaurus'), // Spinosaurus (L11)
  bestiarySheetRow('pathfinder-monster-core:wNkS1ArFjS6ZsrPS', 'exp_deinonychus'), // Deinonychus (L2)
  bestiarySheetRow('pathfinder-monster-core:2rMLYkUR47ZCQMUg', 'exp_crocodile'), // Crocodile (L2)
  bestiarySheetRow('pathfinder-monster-core:Yadztw8CmYuWfA7k', 'exp_python'), // Python (L1)
  bestiarySheetRow('pathfinder-monster-core:mEZUTqNIgu0ASApu', 'exp_giant_ant'), // Giant Ant (L2)
  bestiarySheetRow('pathfinder-monster-core-2:ZAXM01KREZECWRvz', 'exp_camel'), // Camel (L1)
  bestiarySheetRow('pathfinder-monster-core:CLf9k9A9ApTAkZeL', 'exp_riding_horse'), // Riding Horse (L1)
  bestiarySheetRow('pathfinder-monster-core:6KF6TQvLHHpE0uAM', 'exp_lion'), // Lion (L3)
  bestiarySheetRow('pathfinder-monster-core:1x0BdpVQLX7o3rrA', 'exp_elephant'), // Elephant (L7)
  bestiarySheetRow('pathfinder-monster-core:LiURMjxzav8SBKSq', 'exp_rhinoceros'), // Rhinoceros (L4)
  bestiarySheetRow('pathfinder-monster-core-2:Zh8awPHA7DZxTboc', 'exp_house_drake'), // House Drake (L1)
  bestiarySheetRow('pathfinder-monster-core-2:oUCl1KA2s2t18nlU', 'exp_tatzlwyrm'), // Tatzlwyrm (L2)
  bestiarySheetRow('pathfinder-monster-core:qlxVPpwVFw5qIVQM', 'exp_flame_drake'), // Flame Drake (L5)
  bestiarySheetRow('pathfinder-monster-core:2SixuEUfKpEyfOEY', 'exp_frost_drake'), // Frost Drake (L7)
  bestiarySheetRow('pathfinder-monster-core:aYDbWuOj66nve8r4', 'exp_jungle_drake'), // Jungle Drake (L6)
  bestiarySheetRow('pathfinder-monster-core:irl1wnfk4b83JWkY', 'exp_desert_drake'), // Desert Drake (L8)
  bestiarySheetRow('pathfinder-monster-core:5lbXQ6MSn4AndglU', 'exp_horned_dragon'), // Horned Dragon (Young) (L8)
  bestiarySheetRow('pathfinder-monster-core:8JbgbskxcU0EloJX', 'exp_mirage_dragon'), // Mirage Dragon (Young) (L9)
  bestiarySheetRow('pathfinder-monster-core:uaKlWSKuyZmt88ol', 'exp_soulbound_doll'), // Soulbound Doll (Brave) (L2)
  bestiarySheetRow('pathfinder-monster-core:yQ2mosomuAPiLMkU', 'exp_animated_statue'), // Animated Statue (L3)
  bestiarySheetRow('pathfinder-monster-core:2p7MEk4SdXfLbzxO', 'exp_scarecrow'), // Scarecrow (L4)
  bestiarySheetRow('pathfinder-bestiary-3:ULfACJrDBnZLNBKj', 'exp_terra_cotta_soldier'), // Terra-Cotta Soldier (L6)
  bestiarySheetRow('pathfinder-monster-core-2:9Uc7T3x3cxNo7lvY', 'exp_clockwork_spy'), // Clockwork Spy (L-1)
  bestiarySheetRow('pathfinder-monster-core-2:3isJhl2RNoYeYSSV', 'exp_animated_silverware_swarm'), // Animated Silverware Swarm (L1)
  bestiarySheetRow('pathfinder-monster-core-2:AybkJlxPivzb1cJb', 'exp_dig_widget'), // Dig-Widget (L5)
  bestiarySheetRow('strength-of-thousands-bestiary:ijo4aRSFVd7Bmzr2', 'exp_living_sun_spire'), // Living Sun-Spire (L13)
  bestiarySheetRow('pathfinder-monster-core-2:Bz8Sexx3bGFhE1Lq', 'exp_penanggalan'), // Penanggalan (L5)
  bestiarySheetRow('pathfinder-monster-core-2:oykGJJYyxMHGXcRN', 'exp_dziriak'), // D'ziriak (L3)
  bestiarySheetRow('pathfinder-monster-core:VCYF0NAfPKwTHkK1', 'exp_grothlut'), // Grothlut (L3)
  bestiarySheetRow('pathfinder-monster-core-2:QLyDRZPvMsYGZEeN', 'exp_gug'), // Gug (L10)
  bestiarySheetRow('pathfinder-monster-core:Iwk2qT4lVyrvoz3B', 'exp_gogiteth'), // Gogiteth (L12)
  bestiarySheetRow('pathfinder-monster-core:DEZNEMDhWXvv7BrT', 'exp_irnakurse'), // Irnakurse (L9)
  bestiarySheetRow('pathfinder-monster-core:D2Pe38jYbeBxUaxU', 'exp_nilith'), // Nilith (L10)
  bestiarySheetRow('pathfinder-monster-core:2jtRdYo9ey7osDUH', 'exp_ofalth'), // Ofalth (L10)
  bestiarySheetRow('pathfinder-monster-core-2:UhnElzzdp553WUyM', 'exp_silvanshee'), // Silvanshee (L1)
  bestiarySheetRow('pathfinder-monster-core:9SNpsnwlzZjH4DQf', 'exp_choral_angel'), // Choral (L6)
  bestiarySheetRow('pathfinder-monster-core-2:NnIEe9PZHqUOmAY9', 'exp_vulpinal'), // Vulpinal (L6)
  bestiarySheetRow('pathfinder-monster-core-2:ej7H1ft2CNCIsTMg', 'exp_garuda'), // Garuda (L9)
  bestiarySheetRow('pathfinder-monster-core-2:PC6i1eCbQgWBvi7U', 'exp_valkyrie'), // Valkyrie (L12)
  bestiarySheetRow('pathfinder-monster-core-2:jgTjzUA2nJKYY2Tu', 'exp_einherji'), // Einherji (L10)
  bestiarySheetRow('pathfinder-monster-core:74TxKGaW7RPzTdbm', 'exp_vanth'), // Vanth (L7)
  bestiarySheetRow('pathfinder-monster-core-2:QgHtsAbVYswHzMC2', 'exp_catrina'), // Catrina (L5)
  bestiarySheetRow('pathfinder-monster-core-2:xNn7kUg4GxyqCupT', 'exp_ember_fox'), // Ember Fox (L2)
  bestiarySheetRow('pathfinder-monster-core-2:6sYj9SQRzKywNDOJ', 'exp_icicle_snake'), // Icicle Snake (L2)
  bestiarySheetRow('pathfinder-monster-core-2:Z6yCW77f44bEUgLH', 'exp_living_boulder'), // Living Boulder (L2)
  bestiarySheetRow('pathfinder-monster-core-2:vgM18Dm3ur29KJjA', 'exp_spark_moth'), // Spark Moth (L2)
  bestiarySheetRow('pathfinder-monster-core:xN5J9S485LxFZMkL', 'exp_cinder_rat'), // Cinder Rat (L3)
  bestiarySheetRow('pathfinder-monster-core:VQPzDz3xnCQGFOGL', 'exp_sod_hound'), // Sod Hound (L3)
  bestiarySheetRow('pathfinder-monster-core:sAfjpjAS56jtrUbi', 'exp_zephyr_hawk'), // Zephyr Hawk (L3)
  bestiarySheetRow('pathfinder-monster-core:pVbggIyXxCo8pPue', 'exp_living_wildfire'), // Living Wildfire (L5)
  bestiarySheetRow('pathfinder-monster-core-2:dmg1WSBW5eWktUYc', 'exp_ice_troll'), // Ice Troll (L4)
  bestiarySheetRow('pathfinder-monster-core:htK4dElL6YvFCLkz', 'exp_forest_troll'), // Forest Troll (L5)
  bestiarySheetRow('pathfinder-monster-core:tuuSayyL0A5R6hZh', 'exp_marsh_giant'), // Marsh Giant (L8)
  bestiarySheetRow('pathfinder-monster-core:yVS5i5U28fQyGz99', 'exp_mountain_oni'), // Mountain Oni (L8)
  bestiarySheetRow('pathfinder-monster-core:CIQgNHkiUtBQR2NJ', 'exp_snow_oni'), // Snow Oni (L13)
  bestiarySheetRow('pathfinder-monster-core-2:i2fRfiIWOJeZedcx', 'exp_vermlek'), // Vermlek (L3)
  bestiarySheetRow('pathfinder-monster-core-2:IE0EM4KDUbI5ZJz0', 'exp_zebub'), // Zebub (L3)
  bestiarySheetRow('pathfinder-monster-core:ksJuhQGIyTejZYWS', 'exp_vescavor_swarm'), // Vescavor Swarm (L5)
  // Expansion Pack 2 (12 transparent 4×2 sheets, 96 creatures)
  bestiarySheetRow('pathfinder-monster-core:kB7FNn3vosp6cqQg', 'exp2_leopard'), // Leopard (L2)
  bestiarySheetRow('pathfinder-monster-core:JGwKk83oX4gTGlqe', 'exp2_tiger'), // Tiger (L4)
  bestiarySheetRow('pathfinder-monster-core:6EgJNAJss45TQqpa', 'exp2_smilodon'), // Smilodon (L6)
  bestiarySheetRow('pathfinder-monster-core:AZIG0COCaDBronJa', 'exp2_cave_bear'), // Cave Bear (L6)
  bestiarySheetRow('pathfinder-monster-core:PlkRv9NMKq9TShYf', 'exp2_gorilla'), // Gorilla (L3)
  bestiarySheetRow('pathfinder-monster-core:1Qqu3b4J4aJYEQOX', 'exp2_hyaenodon'), // Hyaenodon (L3)
  bestiarySheetRow('pathfinder-monster-core:ECe2DkOgSSqXHBqv', 'exp2_riding_dog'), // Riding Dog (L1)
  bestiarySheetRow('pathfinder-monster-core:v4KP0HYaygoFOIlo', 'exp2_daeodon'), // Daeodon (L4)
  bestiarySheetRow('pathfinder-monster-core-2:1wVVI0Jj7MdZ3uHg', 'exp2_moose'), // Moose (L3)
  bestiarySheetRow('pathfinder-monster-core-2:z2qSD3VrlRsXGHT5', 'exp2_bison'), // Bison (L4)
  bestiarySheetRow('pathfinder-monster-core-2:k6Qen3uOfNSh4FH9', 'exp2_hippopotamus'), // Hippopotamus (L5)
  bestiarySheetRow('pathfinder-monster-core:jkp7THTZMc0ivN8Y', 'exp2_mammoth'), // Mammoth (L10)
  bestiarySheetRow('pathfinder-monster-core:loYbh3SealeYmxai', 'exp2_woolly_rhinoceros'), // Woolly Rhinoceros (L6)
  bestiarySheetRow('pathfinder-monster-core:ExVmw8bSvUd2wYkI', 'exp2_war_horse'), // War Horse (L2)
  bestiarySheetRow('pathfinder-monster-core-2:Mlgww6QXZoJt4WLF', 'exp2_terror_bird'), // Terror Bird (L2)
  bestiarySheetRow('pathfinder-monster-core-2:kmLBKW8e68HICZau', 'exp2_giant_opossum'), // Giant Opossum (L2)
  bestiarySheetRow('pathfinder-monster-core:oyfheSs1ta4xvtEg', 'exp2_giant_monitor_lizard'), // Giant Monitor Lizard (L2)
  bestiarySheetRow('pathfinder-monster-core-2:oZTRZZlGb722xFMf', 'exp2_giant_chameleon'), // Giant Chameleon (L3)
  bestiarySheetRow('pathfinder-monster-core:FFnsYr2aIfDGnUVS', 'exp2_giant_frilled_lizard'), // Giant Frilled Lizard (L5)
  bestiarySheetRow('pathfinder-monster-core-2:pzCgOvNPish9QlTC', 'exp2_emperor_cobra'), // Emperor Cobra (L5)
  bestiarySheetRow('pathfinder-monster-core:XDNJSVxOOryeuN44', 'exp2_giant_anaconda'), // Giant Anaconda (L8)
  bestiarySheetRow('pathfinder-monster-core-2:TbgHiHtPCK59KStC', 'exp2_amphisbaena'), // Amphisbaena (L4)
  bestiarySheetRow('pathfinder-monster-core:tashopA1s2fAbSXA', 'exp2_slurk'), // Slurk (L2)
  bestiarySheetRow('pathfinder-monster-core-2:XmuMPoHv108sHJOu', 'exp2_megalania'), // Megalania (L7)
  bestiarySheetRow('pathfinder-monster-core:KCVKMVYRuq6huXGz', 'exp2_giant_mantis'), // Giant Mantis (L3)
  bestiarySheetRow('pathfinder-monster-core:MkupNnMKqDBElhhp', 'exp2_giant_stag_beetle'), // Giant Stag Beetle (L4)
  bestiarySheetRow('strength-of-thousands-bestiary:TQyF26t10xdoqPWp', 'exp2_giant_goliath_beetle'), // Giant Goliath Beetle (L3)
  bestiarySheetRow('pathfinder-monster-core-2:8abNns0wcbPMYpRD', 'exp2_giant_dragonfly'), // Giant Dragonfly (L4)
  bestiarySheetRow('pathfinder-monster-core:4ISm82EYQeOndynw', 'exp2_giant_tarantula'), // Giant Tarantula (L6)
  bestiarySheetRow('pathfinder-monster-core-2:ou78GkBpPX59BeqL', 'exp2_ogre_spider'), // Ogre Spider (L5)
  bestiarySheetRow('pathfinder-monster-core-2:mno9JBZ1XgEHo6m4', 'exp2_giant_mosquito'), // Giant Mosquito (L6)
  bestiarySheetRow('pathfinder-monster-core-2:UWRydTp1UvpsOWYO', 'exp2_giant_cockroach'), // Giant Cockroach (L1)
  bestiarySheetRow('pathfinder-monster-core:YZ4G7eRQ49dTVtjb', 'exp2_bottlenose_dolphin'), // Bottlenose Dolphin (L0)
  bestiarySheetRow('pathfinder-monster-core:uco1YijAEotYjdnF', 'exp2_orca'), // Orca (L5)
  bestiarySheetRow('pathfinder-monster-core:9rXYGu7D3umIW1sv', 'exp2_megalodon'), // Megalodon (L9)
  bestiarySheetRow('pathfinder-monster-core-2:czYNR3AktDDQYDUB', 'exp2_elasmosaurus'), // Elasmosaurus (L7)
  bestiarySheetRow('pathfinder-monster-core-2:s6A2tdZ3r3uOLca1', 'exp2_tylosaurus'), // Tylosaurus (L8)
  bestiarySheetRow('pathfinder-monster-core:bGp2t0UteEYu3BGe', 'exp2_pteranodon'), // Pteranodon (L2)
  bestiarySheetRow('pathfinder-monster-core:a4LgD3NrgkiINvru', 'exp2_quetzalcoatlus'), // Quetzalcoatlus (L7)
  bestiarySheetRow('pathfinder-monster-core:aCTOWweRtjucLmfe', 'exp2_con_rit'), // Con Rit (L7)
  bestiarySheetRow('pathfinder-monster-core-2:WzHEogHdIeOWUnfe', 'exp2_trained_raven'), // Trained Raven (L-1)
  bestiarySheetRow('pathfinder-monster-core-2:k5lxeobI0Q3l6rqV', 'exp2_raven_swarm'), // Raven Swarm (L3)
  bestiarySheetRow('pathfinder-monster-core:2mg30nJR6P3HJDSd', 'exp2_vampire_bat_swarm'), // Vampire Bat Swarm (L1)
  bestiarySheetRow('pathfinder-monster-core:h7je8nkscJQ2Ac8j', 'exp2_wasp_swarm'), // Wasp Swarm (L4)
  bestiarySheetRow('pathfinder-monster-core:sldauWtSyK4JEiRl', 'exp2_centipede_swarm'), // Centipede Swarm (L3)
  bestiarySheetRow('pathfinder-monster-core:5SFDHViyTCZ47TR5', 'exp2_scorpion_swarm'), // Scorpion Swarm (L4)
  bestiarySheetRow('pathfinder-monster-core:drcSWbCIWc7P4lKO', 'exp2_army_ant_swarm'), // Army Ant Swarm (L5)
  bestiarySheetRow('pathfinder-monster-core-2:jREewNN2JDyTawa7', 'exp2_giant_leech'), // Giant Leech (L2)
  bestiarySheetRow('pathfinder-monster-core:7Uf4Q9w3dCDEV30e', 'exp2_omen_dragon'), // Omen Dragon (Young) (L7)
  bestiarySheetRow('pathfinder-monster-core-2:X4zhNBhgxE74TPb5', 'exp2_whisper_dragon'), // Whisper Dragon (Young) (L7)
  bestiarySheetRow('pathfinder-monster-core:DQbHmsmYuodcQ2KC', 'exp2_conspirator_dragon'), // Conspirator Dragon (Young) (L8)
  bestiarySheetRow('pathfinder-monster-core:YV83qiV7nEtVDPEP', 'exp2_adamantine_dragon'), // Adamantine Dragon (Young, Spellcaster) (L9)
  bestiarySheetRow('pathfinder-monster-core:6IBevff4lJOFl539', 'exp2_empyreal_dragon'), // Empyreal Dragon (Young) (L10)
  bestiarySheetRow('pathfinder-monster-core:qtwhQEehDrMoWusV', 'exp2_fortune_dragon'), // Fortune Dragon (Young) (L10)
  bestiarySheetRow('pathfinder-monster-core:ADjEac8U6pNoPq6J', 'exp2_diabolic_dragon'), // Diabolic Dragon (Young) (L11)
  bestiarySheetRow('pathfinder-monster-core-2:vj3LHkt40wGtJ3W1', 'exp2_cinder_dragon'), // Cinder Dragon (Young) (L10)
  bestiarySheetRow('pathfinder-monster-core:HMfH0CI1CQCXB9Xr', 'exp2_pegasus'), // Pegasus (L3)
  bestiarySheetRow('pathfinder-monster-core:Q1qjdG3i8TZuEOq6', 'exp2_centaur_herbalist'), // Centaur Herbalist (L3)
  bestiarySheetRow('pathfinder-monster-core-2:gTkvu3RRiDHNONzf', 'exp2_trollhound'), // Trollhound (L3)
  bestiarySheetRow('pathfinder-monster-core:yS0bUM8R6hb4fIx2', 'exp2_weretiger'), // Weretiger (L4)
  bestiarySheetRow('pathfinder-monster-core:h3JksV9Idr9eZLkE', 'exp2_werebear'), // Werebear (L4)
  bestiarySheetRow('pathfinder-monster-core-2:hoqQ2x6x1tffC6wX', 'exp2_kappa'), // Kappa (L2)
  bestiarySheetRow('pathfinder-monster-core-2:gUF7bigH5jyJM8AG', 'exp2_hodag'), // Hodag (L6)
  bestiarySheetRow('pathfinder-monster-core-2:RA2dkQJANNFjgdSt', 'exp2_catoblepas'), // Catoblepas (L12)
  bestiarySheetRow('pathfinder-monster-core-2:RY9Xm1B6NwWuChFs', 'exp2_leprechaun'), // Leprechaun (L2)
  bestiarySheetRow('pathfinder-monster-core:lFDYJOIp2knQ0IRY', 'exp2_jinkin'), // Jinkin (L1)
  bestiarySheetRow('feybound-bestiary:BbIyNJDPkGKLK0Rt', 'exp2_vexgit'), // Vexgit (L1)
  bestiarySheetRow('pathfinder-monster-core-2:AzYYP23uGecb0Jmw', 'exp2_domovoi'), // Domovoi (L2)
  bestiarySheetRow('pathfinder-monster-core:dY1wqHKN6PV4oJ07', 'exp2_nuckelavee'), // Nuckelavee (L9)
  bestiarySheetRow('strength-of-thousands-bestiary:U6EEfdbaodpYZfU6', 'exp2_biloko_reaver'), // Biloko Reaver (L10)
  bestiarySheetRow('pathfinder-monster-core-2:M6c9Trk8tzwZ2wVf', 'exp2_fuath'), // Fuath (L1)
  bestiarySheetRow('pathfinder-monster-core:QIXc18xHrEWDmtKW', 'exp2_fey_dragonet'), // Fey Dragonet (L2)
  bestiarySheetRow('pathfinder-monster-core:md1fhwGMwDv4NNwO', 'exp2_succubus'), // Succubus (L7)
  bestiarySheetRow('pathfinder-monster-core-2:R2Vgjb3Mpyq6HyjM', 'exp2_hellbound_attorney'), // Hellbound Attorney (L4)
  bestiarySheetRow('pathfinder-monster-core-2:66MUUmu8950MEXFf', 'exp2_evangelist'), // Evangelist (L6)
  bestiarySheetRow('pathfinder-monster-core:3vkQLclK0z4LhAh7', 'exp2_shemhazian'), // Shemhazian (L16)
  bestiarySheetRow('pathfinder-monster-core:hvVFocY8r72XEaqQ', 'exp2_omox'), // Omox (L12)
  bestiarySheetRow('pathfinder-monster-core:s492qJ4psEb4FXuy', 'exp2_gylou'), // Gylou (L14)
  bestiarySheetRow('pathfinder-monster-core:YhVYGhzNrOFQROui', 'exp2_cythnigot'), // Cythnigot (L1)
  bestiarySheetRow('pathfinder-monster-core:P8pNcpNeXQcj6lBB', 'exp2_treerazer'), // Treerazer (L25)
  bestiarySheetRow('pathfinder-monster-core:Q1wybC7rSc4MIF9g', 'exp2_balisse'), // Balisse (L8)
  bestiarySheetRow('pathfinder-monster-core-2:tbdfg5ayaoHcBYCV', 'exp2_kuribu'), // Kuribu (L3)
  bestiarySheetRow('pathfinder-monster-core:hGYIynV60GGfg8Du', 'exp2_gancanagh'), // Gancanagh (L4)
  bestiarySheetRow('pathfinder-monster-core-2:kOwaB2H8v9c2BXGf', 'exp2_procyal'), // Procyal (L8)
  bestiarySheetRow('pathfinder-monster-core-2:lnaGhOB5LdNb7xB1', 'exp2_tennin'), // Tennin (L9)
  bestiarySheetRow('pathfinder-monster-core-2:ZLqdudajQtI8dkTT', 'exp2_stone_lion'), // Stone Lion (L4)
  bestiarySheetRow('pathfinder-monster-core-2:7gzLs1OP0aCZZNU9', 'exp2_draconal'), // Draconal (L20)
  bestiarySheetRow('pathfinder-monster-core-2:n2zUhVaFXuOJE8a1', 'exp2_veranallia'), // Veranallia (L20)
  bestiarySheetRow('pathfinder-monster-core-2:zjt9MtcggYu1cG9i', 'exp2_cave_giant'), // Cave Giant (L6)
  bestiarySheetRow('pathfinder-monster-core-2:dZEC0cMT0CvCOrl2', 'exp2_ash_giant'), // Ash Giant (L11)
  bestiarySheetRow('pathfinder-monster-core-2:XbaIHmvgqjLChTKq', 'exp2_tomb_giant'), // Tomb Giant (L12)
  bestiarySheetRow('pathfinder-monster-core:YRyTBciVtCnO7J0Z', 'exp2_rune_giant'), // Rune Giant (L16)
  bestiarySheetRow('pathfinder-monster-core-2:yHduMu4VBVUHnssz', 'exp2_cavern_troll'), // Cavern Troll (L6)
  bestiarySheetRow('pathfinder-monster-core-2:1LBt5H8GekcuzDHw', 'exp2_two_headed_troll'), // Two-Headed Troll (L8)
  bestiarySheetRow('pathfinder-monster-core:Wlupxz7dmKb6BYcr', 'exp2_caldera_oni'), // Caldera Oni (L14)
  bestiarySheetRow('pathfinder-monster-core:X7PaA6XgvrY5ByfM', 'exp2_ogre_glutton'), // Ogre Glutton (L4)
  // Titans 2×2 Pack (8 transparent 2×2 sheets, 32 creatures)
  bestiarySheetRow('pathfinder-monster-core:pyTr1VOPrPYH8UNg', 'titan_megaprimatus'), // Megaprimatus (grg, L8)
  bestiarySheetRow('pathfinder-monster-core-2:SpvzECYhPp7rKLA1', 'titan_tyrannosaurus_skeleton'), // Tyrannosaurus Skeleton (grg, L9)
  bestiarySheetRow('lost-omens-bestiary:NvyAvzxxfb8XEQr2', 'titan_grootslang'), // Grootslang (grg, L16)
  bestiarySheetRow('pathfinder-monster-core:fgZx6VJkVZ26GFyI', 'titan_bandersnatch'), // Bandersnatch (grg, L17)
  bestiarySheetRow('pathfinder-monster-core:vijBriZmbUJjbJNH', 'titan_cave_worm'), // Cave Worm (grg, L13)
  bestiarySheetRow('pathfinder-monster-core:jh3XmHoFtcGYkdJm', 'titan_magma_worm'), // Magma Worm (grg, L18)
  bestiarySheetRow('pathfinder-monster-core:IGzoFGlVbkit8hnH', 'titan_mukradi'), // Mukradi (grg, L15)
  bestiarySheetRow('pathfinder-monster-core-2:Hk2cd4HlPbhBJKfx', 'titan_baomal'), // Baomal (grg, L20)
  bestiarySheetRow('pathfinder-monster-core:JRBUBgJymEeEE4hm', 'titan_crag_linnorm'), // Crag Linnorm (grg, L14)
  bestiarySheetRow('pathfinder-monster-core:Np5Z7RMQzvSNnH0h', 'titan_ice_linnorm'), // Ice Linnorm (grg, L17)
  bestiarySheetRow('pathfinder-monster-core-2:L0GbthgIX8icmRhF', 'titan_coral_dragon'), // Coral Dragon (Ancient) (grg, L17)
  bestiarySheetRow('pathfinder-monster-core-2:NrfzOgCuPadLmKwj', 'titan_phase_dragon'), // Phase Dragon (Ancient) (grg, L18)
  bestiarySheetRow('pathfinder-monster-core:zQraVA7SUjd6qGNh', 'titan_deadly_mantis'), // Deadly Mantis (grg, L11)
  bestiarySheetRow('pathfinder-monster-core:eP4a0FAbus3tNTbc', 'titan_goliath_spider'), // Goliath Spider (grg, L11)
  bestiarySheetRow('pathfinder-bestiary-2:r3yLNfqS00g8sdrT', 'titan_duneshaker_solifugid'), // Duneshaker Solifugid (grg, L18)
  bestiarySheetRow('pathfinder-monster-core-2:jaKVhw83CPKpW9UJ', 'titan_animated_trebuchet'), // Animated Trebuchet (grg, L13)
  bestiarySheetRow('pathfinder-monster-core:Oq31fcKwH0EE9R89', 'titan_elemental_avalanche'), // Elemental Avalanche (huge, L11)
  bestiarySheetRow('pathfinder-monster-core:mx2Xpra7bRJP0GuX', 'titan_elemental_hurricane'), // Elemental Hurricane (huge, L11)
  bestiarySheetRow('pathfinder-monster-core:yYicb7uJH4EaBO4v', 'titan_elemental_inferno'), // Elemental Inferno (huge, L11)
  bestiarySheetRow('pathfinder-monster-core-2:zEystWZ5lvDsnTqF', 'titan_icewyrm'), // Icewyrm (huge, L10)
  bestiarySheetRow('pathfinder-monster-core:6mdq7UV9gFXAEOpJ', 'titan_great_cyclops'), // Great Cyclops (huge, L12)
  bestiarySheetRow('pathfinder-monster-core-2:4Ay3tf49upoyaJrg', 'titan_jotund_troll'), // Jotund Troll (huge, L15)
  bestiarySheetRow('pathfinder-monster-core:VGPtiSeeT7CYgWrv', 'titan_island_oni'), // Island Oni (huge, L17)
  bestiarySheetRow('pathfinder-monster-core-2:CNbPWUHtLgNIeft5', 'titan_berberoka'), // Berberoka (huge, L15)
  bestiarySheetRow('lost-omens-bestiary:NgxX7OjbK40eRFde', 'titan_sovereign_dragon'), // Sovereign Dragon (Adult) (huge, L15)
  bestiarySheetRow('pathfinder-monster-core-2:maz62hCQDR9ZktsA', 'titan_requiem_dragon'), // Requiem Dragon (Adult) (huge, L15)
  bestiarySheetRow('strength-of-thousands-bestiary:CXtkMa5cGeAD8uvm', 'titan_cataclysm_beetle'), // Cataclysm Beetle (huge, L18)
  bestiarySheetRow('pathfinder-monster-core-2:K8oGb2B4KCgXGN9W', 'titan_grisantian_lion'), // Grisantian Lion (huge, L12)
  bestiarySheetRow('pathfinder-monster-core:I00S3LWnDJfCn4zv', 'titan_giant_animated_statue'), // Giant Animated Statue (huge, L7)
  bestiarySheetRow('pathfinder-monster-core:wfZoM7RfFzkmK7hI', 'titan_paleohemoth'), // Paleohemoth (huge, L12)
  bestiarySheetRow('strength-of-thousands-bestiary:3vLu5145ORD6vcCJ', 'titan_gold_defender'), // Gold Defender (huge, L13)
  bestiarySheetRow('pathfinder-monster-core-2:zs7dPbTetShR8T3D', 'titan_arboreal_archive'), // Arboreal Archive (huge, L12)
  // Expansion Pack 3 (12 transparent 4×2 sheets, 96 creatures)
  bestiarySheetRow('pathfinder-npc-core:BYpxg06tP5hI6CzQ', 'exp3_innkeeper'), // Innkeeper (L1)
  bestiarySheetRow('pathfinder-npc-core:h4gPulyY9uzkAbyo', 'exp3_apothecary'), // Apothecary (L-1)
  bestiarySheetRow('pathfinder-npc-core:GXmIABEvzmySOHRH', 'exp3_physician'), // Physician (L-1)
  bestiarySheetRow('pathfinder-npc-core:qCKNT6U8O0su578A', 'exp3_merchant'), // Merchant (L-1)
  bestiarySheetRow('pathfinder-npc-core:HKQofrjurRdgEq3p', 'exp3_mayor'), // Mayor (L0)
  bestiarySheetRow('pathfinder-npc-core:vfFB2za4zaQnXYIa', 'exp3_judge'), // Judge (L-1)
  bestiarySheetRow('pathfinder-npc-core:0t2jNg5tpwWbCYx4', 'exp3_gravedigger'), // Gravedigger (L1)
  bestiarySheetRow('pathfinder-npc-core:a36bfgbqp1lt2bik', 'exp3_urchin'), // Urchin (L-1)
  bestiarySheetRow('pathfinder-npc-core:taNAx8xPuOJ3EmxC', 'exp3_harrow_reader'), // Harrow Reader (L-1)
  bestiarySheetRow('pathfinder-npc-core:GkatOjGPdFT9z0od', 'exp3_librarian'), // Librarian (L-1)
  bestiarySheetRow('pathfinder-npc-core:UWBT8xEvGfHaAj0U', 'exp3_court_historian'), // Court Historian (L-1)
  bestiarySheetRow('pathfinder-npc-core:zUTlzjTKLyOc8bRM', 'exp3_pilgrim_of_irori'), // Pilgrim of Irori (L-1)
  bestiarySheetRow('pathfinder-npc-core:oAKCSQ9z2bLTO9sr', 'exp3_abbot_of_abadar'), // Abbot of Abadar (L1)
  bestiarySheetRow('pathfinder-npc-core:dwzAEnCBpDWnZBWr', 'exp3_acolyte_of_iomedae'), // Acolyte of Iomedae (L1)
  bestiarySheetRow('pathfinder-npc-core:J0JoIeg82JCQj3Fm', 'exp3_druid_initiate'), // Druid Initiate (L1)
  bestiarySheetRow('pathfinder-npc-core:uTGGtpKUotQep27v', 'exp3_penitent_of_calistria'), // Penitent of Calistria (L0)
  bestiarySheetRow('pathfinder-monster-core:BIZfjoz8DZt75EDn', 'exp3_kobold_warrior'), // Kobold Warrior (L-1)
  bestiarySheetRow('pathfinder-monster-core:IjFlp5eVVTEg902W', 'exp3_dwarf_warrior'), // Dwarf Warrior (L1)
  bestiarySheetRow('pathfinder-monster-core:sd6BsHgVrw4FgR70', 'exp3_elf_ranger'), // Elf Ranger (L1)
  bestiarySheetRow('pathfinder-monster-core:V90OYOMyyPLPJuod', 'exp3_orc_veteran'), // Orc Veteran (L1)
  bestiarySheetRow('pathfinder-monster-core:WZRHV2WU0SkpbtJI', 'exp3_lizardfolk_defender'), // Lizardfolk Defender (L1)
  bestiarySheetRow('pathfinder-monster-core:s2TkernjfKVEhlJY', 'exp3_boggard_scout'), // Boggard Scout (L1)
  bestiarySheetRow('pathfinder-npc-core:AhyWwDKH1gIVSfys', 'exp3_kholo_pragmatist'), // Kholo Pragmatist (L1)
  bestiarySheetRow('pathfinder-monster-core-2:Eo3xxyRwtaynkjoD', 'exp3_tripkee_scout'), // Tripkee Scout (L1)
  bestiarySheetRow('pathfinder-monster-core-2:WQdWybW4owJWdEnQ', 'exp3_fetchling_scout'), // Fetchling Scout (L1)
  bestiarySheetRow('pathfinder-monster-core-2:gZL6zc7tQAmBKXpx', 'exp3_oread_guard'), // Oread Guard (L1)
  bestiarySheetRow('pathfinder-monster-core-2:yFFw1Gsd4teXA97L', 'exp3_undine_hydromancer'), // Undine Hydromancer (L1)
  bestiarySheetRow('pathfinder-monster-core-2:XbQEXEBwPsBMzxqN', 'exp3_sylph_sneak'), // Sylph Sneak (L1)
  bestiarySheetRow('pathfinder-monster-core-2:nLlS3MBFCO3DKwBX', 'exp3_suli_dune_dancer'), // Suli Dune Dancer (L1)
  bestiarySheetRow('pathfinder-monster-core-2:M0R0oJXi5e01jxWe', 'exp3_naari_pyrochemist'), // Naari Pyrochemist (L1)
  bestiarySheetRow('pathfinder-monster-core:ZXiFjrQbhvboEZTL', 'exp3_azarketi_crab_catcher'), // Azarketi Crab Catcher (L0)
  bestiarySheetRow('pathfinder-monster-core-2:uH1EFwWGCyrMcsbb', 'exp3_deep_one_hybrid'), // Deep One Hybrid (L1)
  bestiarySheetRow('pathfinder-npc-core:GuYToKMrt5mxxZW6', 'exp3_gunsmith'), // Gunsmith (L1)
  bestiarySheetRow('pathfinder-npc-core:szslWxJGvht4aM3j', 'exp3_combat_engineer'), // Combat Engineer (L1)
  bestiarySheetRow('pathfinder-npc-core:sYcMzx8RcgaIxyLu', 'exp3_grave_robber'), // Grave Robber (L1)
  bestiarySheetRow('pathfinder-npc-core:5KojtpJA0T5xoum4', 'exp3_acrobat'), // Acrobat (L2)
  bestiarySheetRow('pathfinder-npc-core:r7nprCpuqhEulxjD', 'exp3_dancer'), // Dancer (L1)
  bestiarySheetRow('pathfinder-npc-core:3jkmJgV4zwygUqLy', 'exp3_bodyguard'), // Bodyguard (L1)
  bestiarySheetRow('pathfinder-npc-core:DsyCuAx23QkztXNF', 'exp3_goblin_chef'), // Goblin Chef (L1)
  bestiarySheetRow('pathfinder-monster-core:L39Fr3dewrvIK2LE', 'exp3_halfling_troublemaker'), // Halfling Troublemaker (L1)
  bestiarySheetRow('pathfinder-monster-core-2:MovMBbHEln0TUlYh', 'exp3_shikigami'), // Shikigami (L1)
  bestiarySheetRow('pathfinder-monster-core-2:X6Avn6djuSmMPGrG', 'exp3_kodama'), // Kodama (L5)
  bestiarySheetRow('pathfinder-monster-core-2:mPFQENrVt5xhML1T', 'exp3_zuishin'), // Zuishin (L10)
  bestiarySheetRow('pathfinder-monster-core-2:440q9qZ4A7fDNQJQ', 'exp3_betobeto_san'), // Betobeto-San (L12)
  bestiarySheetRow('pathfinder-monster-core:nFhAJSpbJz1w71EU', 'exp3_raktavarna'), // Raktavarna (L1)
  bestiarySheetRow('pathfinder-monster-core-2:K5ahJfASpyXA2WqM', 'exp3_shokasura'), // Shokasura (L1)
  bestiarySheetRow('pathfinder-monster-core-2:gdr3v0rBehOKnh82', 'exp3_harakasura'), // Hārakasura (L7)
  bestiarySheetRow('pathfinder-monster-core:PcBcC9HZBrM4gWu3', 'exp3_raja_krodha'), // Raja-Krodha (L10)
  bestiarySheetRow('pathfinder-monster-core:N98ug9jQHqeFoK1N', 'exp3_ghost_commoner'), // Ghost Commoner (L4)
  bestiarySheetRow('pathfinder-bestiary-2:hIWzgjW2E2K6ImPA', 'exp3_bog_mummy'), // Bog Mummy (L5)
  bestiarySheetRow('pathfinder-monster-core-2:H2awmVR3ENs0VeYg', 'exp3_lovelorn'), // Lovelorn (L4)
  bestiarySheetRow('strength-of-thousands-bestiary:ybYXRItLGKw7oHsO', 'exp3_drenchdead'), // Drenchdead (L12)
  bestiarySheetRow('pathfinder-bestiary-2:e0PXAtnDnJo4ggFX', 'exp3_vrykolakas_ancient'), // Vrykolakas Ancient (L13)
  bestiarySheetRow('strength-of-thousands-bestiary:GDEJworKvYKhniBU', 'exp3_sparkeater'), // Sparkeater (L14)
  bestiarySheetRow('strength-of-thousands-bestiary:EyRDvDy5hWX7fUFR', 'exp3_sunburst_corpse'), // Sunburst Corpse (L14)
  bestiarySheetRow('strength-of-thousands-bestiary:0QsSJ1LbSRrmRgHL', 'exp3_reborn_sun_warrior'), // Reborn Sun Warrior (L11)
  bestiarySheetRow('pathfinder-monster-core-2:eEnyd5lwBY9wtgSS', 'exp3_wyrwood_sneak'), // Wyrwood Sneak (L1)
  bestiarySheetRow('pathfinder-monster-core-2:Hc3WmoUIoGTKttiP', 'exp3_poppet_mage'), // Poppet Mage (L2)
  bestiarySheetRow('strength-of-thousands-bestiary:rGZsMD3loampnRRo', 'exp3_shieldbearer_construct'), // Shieldbearer Construct (L2)
  bestiarySheetRow('strength-of-thousands-bestiary:LZTr8YH6JGRGc8Fz', 'exp3_bramble_champion_construct'), // Bramble Champion Construct (L3)
  bestiarySheetRow('pathfinder-bestiary-2:7UBCht1tQfeba2Ih', 'exp3_wood_golem'), // Wood Golem (L6)
  bestiarySheetRow('pathfinder-monster-core-2:Maj1QnVcPU84O55X', 'exp3_divine_warden_of_pharasma'), // Divine Warden of Pharasma (L6)
  bestiarySheetRow('pathfinder-monster-core-2:L10I8M22nLRERxY8', 'exp3_swordkeeper'), // Swordkeeper (L10)
  bestiarySheetRow('pathfinder-monster-core:GUjtk2h6Yj0NKifF', 'exp3_charnel_creation'), // Charnel Creation (L8)
  bestiarySheetRow('strength-of-thousands-bestiary:ST4oQnNs5ePZIrZc', 'exp3_contemplative'), // Contemplative (L2)
  bestiarySheetRow('pathfinder-bestiary-2:h4SZ3U9at7aT0ASv', 'exp3_spirit_naga'), // Spirit Naga (L9)
  bestiarySheetRow('pathfinder-monster-core-2:vLgNUa2zB9FPwfhB', 'exp3_blood_painter'), // Blood Painter (L9)
  bestiarySheetRow('pathfinder-monster-core-2:zzQEec5eoMKRCcnx', 'exp3_narrik'), // Narrik (L7)
  bestiarySheetRow('pathfinder-monster-core-2:NE7DrsBhrbZfRz1Z', 'exp3_sceaduinar'), // Sceaduinar (L7)
  bestiarySheetRow('pathfinder-monster-core:yj2nhIS8ZsAJh2l5', 'exp3_rhu_chalik'), // Rhu-Chalik (L6)
  bestiarySheetRow('pathfinder-monster-core-2:TExLkHMs37EL7uzZ', 'exp3_incutilis'), // Incutilis (L2)
  bestiarySheetRow('pathfinder-monster-core-2:KTLPENmqBoOpdkAt', 'exp3_worm_prophet'), // Worm Prophet (L12)
  bestiarySheetRow('pathfinder-monster-core:ciLdEf6sld8h2a2j', 'exp3_voidworm'), // Voidworm (L1)
  bestiarySheetRow('pathfinder-monster-core-2:XyEQrWOQU59qCwRo', 'exp3_akizendri'), // Akizendri (L3)
  bestiarySheetRow('pathfinder-monster-core-2:n1KQRInuKkFRM7ot', 'exp3_esobok'), // Esobok (L3)
  bestiarySheetRow('pathfinder-monster-core:cRBVKMNukkRgELMs', 'exp3_azuretzi'), // Azuretzi (L5)
  bestiarySheetRow('pathfinder-monster-core-2:JumkQRD1Cn4TF5XS', 'exp3_naunet'), // Naunet (L7)
  bestiarySheetRow('pathfinder-monster-core-2:SQVXMMEaEu9wun3Q', 'exp3_shoki'), // Shoki (L9)
  bestiarySheetRow('pathfinder-monster-core:Ccjg08wVRO43YlTf', 'exp3_jann'), // Jann (L4)
  bestiarySheetRow('pathfinder-monster-core:dfshMY9yEEXOUoMo', 'exp3_quatoid'), // Quatoid (L7)
  bestiarySheetRow('pathfinder-monster-core:MSm1im7lZA5i82rz', 'exp3_air_scamp'), // Air Scamp (L1)
  bestiarySheetRow('pathfinder-monster-core:Fn5ZKPwiaXm242Np', 'exp3_water_scamp'), // Water Scamp (L1)
  bestiarySheetRow('pathfinder-monster-core-2:WrczIpL6U4KotDD0', 'exp3_earthen_destrier'), // Earthen Destrier (L4)
  bestiarySheetRow('pathfinder-monster-core-2:UIRu1RDIjv8ueYJr', 'exp3_living_thunderclap'), // Living Thunderclap (L4)
  bestiarySheetRow('pathfinder-monster-core:4Ejgj6p1LAu1RAN3', 'exp3_living_landslide'), // Living Landslide (L5)
  bestiarySheetRow('pathfinder-monster-core:XgGeD4fz5m7nQQlN', 'exp3_living_whirlwind'), // Living Whirlwind (L5)
  bestiarySheetRow('pathfinder-monster-core-2:USDlLyXSuwUwGIoo', 'exp3_blizzardborn'), // Blizzardborn (L6)
  bestiarySheetRow('pathfinder-monster-core-2:oo6wVzEKDYTb62Ai', 'exp3_granite_glyptodont'), // Granite Glyptodont (L8)
  bestiarySheetRow('pathfinder-monster-core-2:dGKDg0Wp5jSrZx8r', 'exp3_lacridaemon'), // Lacridaemon (L3)
  bestiarySheetRow('pathfinder-monster-core-2:cneF8jYlvluvLkZM', 'exp3_doru'), // Doru (L1)
  bestiarySheetRow('pathfinder-monster-core-2:2Uz8i4Q3xaECmemr', 'exp3_aghash'), // Aghash (L4)
  bestiarySheetRow('pathfinder-monster-core:mOr6eIUhNuggjCKH', 'exp3_vescavor_queen'), // Vescavor Queen (L9)
  bestiarySheetRow('pathfinder-monster-core-2:zstEJQKVAKoMskcM', 'exp3_ahuizotl'), // Ahuizotl (L6)
  bestiarySheetRow('pathfinder-monster-core-2:zGdsQWq6uHjE7TSx', 'exp3_tikbalang'), // Tikbalang (L9)
  bestiarySheetRow('pathfinder-monster-core-2:B9XWYO1yD0VFXphr', 'exp3_mix_coatl'), // Mix Coatl (L8)
  bestiarySheetRow('pathfinder-monster-core-2:Olett4ib6Xik7qYt', 'exp3_cunning_fox'), // Cunning Fox (L1)
  // bestiary-exp4-swarms-pests
  bestiarySheetRow('strength-of-thousands-bestiary:rSCb5qmvljAHZ65d', 'exp4_silverfish_swarm'), // Silverfish Swarm
  bestiarySheetRow('pathfinder-monster-core-2:bKSs8SuSI4wrKPRj', 'exp4_amoeba_swarm'), // Amoeba Swarm
  bestiarySheetRow('pathfinder-monster-core-2:iICvyvPzfyJe4vzk', 'exp4_cockroach_swarm'), // Cockroach Swarm
  bestiarySheetRow('pathfinder-monster-core-2:VRhTPMegGeeCtAzx', 'exp4_rat_snake_swarm'), // Rat Snake Swarm
  bestiarySheetRow('pathfinder-monster-core-2:YlcQes9zcJUJSpby', 'exp4_compsognathus_swarm'), // Compsognathus Swarm
  bestiarySheetRow('pathfinder-monster-core-2:JXM2kmdb1PhuEJls', 'exp4_fen_mosquito_swarm'), // Fen Mosquito Swarm
  bestiarySheetRow('pathfinder-monster-core:rmJItn5jMW7Af0Iy', 'exp4_tooth_fairy_swarm'), // Tooth Fairy Swarm
  bestiarySheetRow('pathfinder-monster-core-2:ScawCKxGgd4d0Gle', 'exp4_viper_swarm'), // Viper Swarm
  // bestiary-exp4-wild-critters
  bestiarySheetRow('pathfinder-monster-core:uzH85ifDz5GU525p', 'exp4_compsognathus'), // Compsognathus
  bestiarySheetRow('pathfinder-monster-core:NRBgcu0LkXXp8mtp', 'exp4_giant_centipede'), // Giant Centipede
  bestiarySheetRow('pathfinder-monster-core-2:Y3wRpLSDZsYcigjX', 'exp4_giant_badger'), // Giant Badger
  bestiarySheetRow('pathfinder-monster-core:AJ5LuNMVPLCydryP', 'exp4_giant_viper'), // Giant Viper
  bestiarySheetRow('pathfinder-monster-core:6aaBmiOgqZ5h2IhW', 'exp4_giant_wasp'), // Giant Wasp
  bestiarySheetRow('pathfinder-monster-core:V1Kr5aiPaTM0mDFu', 'exp4_ankhrav'), // Ankhrav
  bestiarySheetRow('pathfinder-monster-core:dUI8N2AXDGcf3qRD', 'exp4_pachycephalosaurus'), // Pachycephalosaurus
  bestiarySheetRow('pathfinder-monster-core:4GXL5FLmN7IxPzVC', 'exp4_gigantopithecus'), // Gigantopithecus
  // bestiary-exp4-prehistoric-mounts
  bestiarySheetRow('pathfinder-monster-core:F3ungAqpGjFotwUK', 'exp4_riding_pony'), // Riding Pony
  bestiarySheetRow('pathfinder-monster-core:BMpBXSq8T20WdUDl', 'exp4_war_pony'), // War Pony
  bestiarySheetRow('pathfinder-npc-core:ylxh6qisFZuVWVaf', 'exp4_veteran_war_horse'), // Veteran War Horse
  bestiarySheetRow('strength-of-thousands-bestiary:SvOEczaYVWrASvSm', 'exp4_riding_frog'), // Riding Frog
  bestiarySheetRow('pathfinder-monster-core-2:BiIAxNkNqSlDf8Mp', 'exp4_platecarpus'), // Platecarpus
  bestiarySheetRow('pathfinder-monster-core:nlnPjvP35lPLUYQp', 'exp4_alce'), // Alce
  bestiarySheetRow('pathfinder-monster-core-2:kU4QpEUIx4R1sF5K', 'exp4_terror_shrike'), // Terror Shrike
  bestiarySheetRow('pathfinder-monster-core:XEjkJ8fQqLc02hrU', 'exp4_giant_eagle'), // Giant Eagle
  // bestiary-exp4-fey-courts
  bestiarySheetRow('pathfinder-monster-core:lUBkzsSqMfQBczU1', 'exp4_sprite'), // Sprite
  bestiarySheetRow('pathfinder-monster-core:TElwkEGZy1zgwoVg', 'exp4_sprigjack'), // Sprigjack
  bestiarySheetRow('pathfinder-monster-core-2:IErCbIpdYOBQHNmN', 'exp4_grimple'), // Grimple
  bestiarySheetRow('pathfinder-monster-core:4MoqBCDQA6FR1sPw', 'exp4_dryad'), // Dryad
  bestiarySheetRow('pathfinder-monster-core:fWAjkhQ0y50Eh2BT', 'exp4_redcap'), // Redcap
  bestiarySheetRow('pathfinder-monster-core-2:j62ZpsgfHVfiRzAP', 'exp4_lampad'), // Lampad
  bestiarySheetRow('pathfinder-monster-core:H8lGFF3PKUv2yRL2', 'exp4_naiad_queen'), // Naiad Queen
  bestiarySheetRow('pathfinder-monster-core:gRy6Ci6zb1s4Nvy5', 'exp4_dryad_queen'), // Dryad Queen
  // bestiary-exp4-fey-folklore
  bestiarySheetRow('pathfinder-monster-core-2:bm8t04PxMs5TYFS0', 'exp4_dvorovoi'), // Dvorovoi
  bestiarySheetRow('pathfinder-monster-core-2:8uUkBJlMvKlJWtKx', 'exp4_ovinnik'), // Ovinnik
  bestiarySheetRow('pathfinder-monster-core-2:wlfPfrgdsHhXhQYZ', 'exp4_haniver'), // Haniver
  bestiarySheetRow('pathfinder-monster-core-2:cEHRuzsGF73PVT3P', 'exp4_hesperid'), // Hesperid
  bestiarySheetRow('pathfinder-monster-core-2:hfrQX3e691B8sgTR', 'exp4_larabay'), // Larabay
  bestiarySheetRow('pathfinder-monster-core:pH2yNe16EnoJ8R0i', 'exp4_gimmerling'), // Gimmerling
  bestiarySheetRow('pathfinder-monster-core-2:TmvTgG1M8nzC5Q0K', 'exp4_millindemalion'), // Millindemalion
  bestiarySheetRow('pathfinder-monster-core-2:yaDZ0N6t8vOxbqLy', 'exp4_marrmora'), // Marrmora
  // bestiary-exp4-elementals-spirits
  bestiarySheetRow('pathfinder-monster-core-2:micllXbcz1eBcAoz', 'exp4_fire_wisp'), // Fire Wisp
  bestiarySheetRow('pathfinder-monster-core-2:PV8ex8ivTfD7bzEP', 'exp4_water_wisp'), // Water Wisp
  bestiarySheetRow('pathfinder-monster-core-2:9YU5IF7pIcuq9bNY', 'exp4_munsahir'), // Munsahir
  bestiarySheetRow('pathfinder-monster-core-2:vdXh2dETJ21UlgUg', 'exp4_filth_fire'), // Filth Fire
  bestiarySheetRow('pathfinder-monster-core-2:vYpuSMLX0yQSDyFn', 'exp4_mist_stalker'), // Mist Stalker
  bestiarySheetRow('pathfinder-monster-core:OCZR5r4EBUrt97Ai', 'exp4_jaathoom'), // Jaathoom
  bestiarySheetRow('pathfinder-monster-core-2:wpu3AsCPAKMSvDqN', 'exp4_sand_sentry'), // Sand Sentry
  bestiarySheetRow('pathfinder-monster-core-2:1Flhs1lWpOmAujhd', 'exp4_smoke_creeper'), // Smoke Creeper
  // bestiary-exp4-primordials-genies
  bestiarySheetRow('pathfinder-monster-core:WDBGcfNArKSpN7z0', 'exp4_jabali'), // Jabali
  bestiarySheetRow('pathfinder-monster-core:HKXa9E91WLy6dAZA', 'exp4_phade'), // Phade
  bestiarySheetRow('pathfinder-monster-core:CAEdqhfZDfMLmEyS', 'exp4_faydhaan'), // Faydhaan
  bestiarySheetRow('pathfinder-monster-core:ToteDLIM7jCyHwDH', 'exp4_stone_mauler'), // Stone Mauler
  bestiarySheetRow('pathfinder-monster-core-2:Iy3DchRS4K7yEBDT', 'exp4_anguished_flame'), // Anguished Flame
  bestiarySheetRow('pathfinder-monster-core:MX2cLbODuo4gECPJ', 'exp4_firewyrm'), // Firewyrm
  bestiarySheetRow('pathfinder-monster-core-2:mUZShqYE6yFl90P3', 'exp4_ambush_copse'), // Ambush Copse
  bestiarySheetRow('pathfinder-monster-core-2:8pqeRFVTVc66iIVn', 'exp4_terra_carver'), // Terra Carver
  // bestiary-exp4-plants-oozes
  bestiarySheetRow('pathfinder-npc-core:vRMKs6dHHWzQ1k62', 'exp4_root_leshy_groundskeeper'), // Root Leshy Groundskeeper
  bestiarySheetRow('pathfinder-npc-core:YSAw2CrLp8WnC1M2', 'exp4_tumbleweed_leshy_courier'), // Tumbleweed Leshy Courier
  bestiarySheetRow('pathfinder-npc-core:dgKQirSInfVaPMYq', 'exp4_gourd_leshy_witch'), // Gourd Leshy Witch
  bestiarySheetRow('pathfinder-monster-core-2:ANfTuWnyjZfH87QF', 'exp4_tiger_topiary'), // Tiger Topiary
  bestiarySheetRow('pathfinder-monster-core-2:MAxlGSzjsTYi1w6c', 'exp4_drainberry_bush'), // Drainberry Bush
  bestiarySheetRow('pathfinder-monster-core:C1MfXltrIJRnFaZg', 'exp4_tomb_jelly'), // Tomb Jelly
  bestiarySheetRow('pathfinder-monster-core-2:AEIZnjIGnqkYIeQo', 'exp4_slithering_pit'), // Slithering Pit
  bestiarySheetRow('pathfinder-monster-core-2:vpXcLtLPWNRGSQWA', 'exp4_green_man'), // Green Man
  // bestiary-exp4-fiends-lower
  bestiarySheetRow('pathfinder-monster-core:kohQQtOfhwxbzWZB', 'exp4_ort'), // Ort
  bestiarySheetRow('pathfinder-monster-core-2:hfA1xQSk1dPVwt00', 'exp4_augur'), // Augur
  bestiarySheetRow('pathfinder-monster-core-2:A53wPFx58XRx0UZ7', 'exp4_ostovite'), // Ostovite
  bestiarySheetRow('pathfinder-monster-core:OoUrk7aHE5wq9nLs', 'exp4_pusk'), // Pusk
  bestiarySheetRow('pathfinder-monster-core-2:coq1W1ZQul6DtH0b', 'exp4_ostiarius'), // Ostiarius
  bestiarySheetRow('pathfinder-monster-core-2:YTG7w3V77ZfrjRIC', 'exp4_vloriak'), // Vloriak
  bestiarySheetRow('pathfinder-monster-core-2:hj7in3ZZlTu8n4vi', 'exp4_wihsaak'), // Wihsaak
  bestiarySheetRow('pathfinder-monster-core-2:g2UXJD84mrssh4tc', 'exp4_levaloch'), // Levaloch
  // bestiary-exp4-celestials-monitors
  bestiarySheetRow('pathfinder-monster-core:wycu7XN9VgiSpSfB', 'exp4_zoaem'), // Zoaem
  bestiarySheetRow('pathfinder-monster-core-2:ROHOyxPW1njsDOG3', 'exp4_stone_lion_cub'), // Stone Lion Cub
  bestiarySheetRow('pathfinder-monster-core:QJgC1lWvwekWJjkD', 'exp4_qarna'), // Qarna
  bestiarySheetRow('pathfinder-monster-core-2:28lDGjmeiGmbRilm', 'exp4_gnokesh'), // Gnokesh
  bestiarySheetRow('pathfinder-monster-core-2:vLYSsN8R4rRE78CU', 'exp4_yamah'), // Yamah
  bestiarySheetRow('pathfinder-monster-core:Re7B1kEJMFlgpaSc', 'exp4_aesra'), // Aesra
  bestiarySheetRow('pathfinder-monster-core:hmcXFrf8xwrYQIg6', 'exp4_kanya'), // Kanya
  bestiarySheetRow('pathfinder-monster-core:FWg5qHuwoa0JfEMR', 'exp4_rekhep'), // Rekhep
  // bestiary-exp4-aberrations-beasts
  bestiarySheetRow('pathfinder-monster-core-2:hXWykGzjb5RLkJvZ', 'exp4_carbuncle'), // Carbuncle
  bestiarySheetRow('pathfinder-monster-core:aZNYR8Zn18ljILfO', 'exp4_pipefox'), // Pipefox
  bestiarySheetRow('pathfinder-monster-core:K0mtYv1v0J1utap1', 'exp4_winged_chupacabra'), // Winged Chupacabra
  bestiarySheetRow('pathfinder-monster-core:WNUvjcKRAqdguWfN', 'exp4_poracha'), // Poracha
  bestiarySheetRow('pathfinder-monster-core-2:TFRt64nosuS3PzmH', 'exp4_ether_spider'), // Ether Spider
  bestiarySheetRow('pathfinder-monster-core-2:peCOXs71JT57JLsn', 'exp4_grodair'), // Grodair
  bestiarySheetRow('pathfinder-monster-core-2:O9CiNSi930iKgIDK', 'exp4_divoynik'), // Divoynik
  bestiarySheetRow('pathfinder-monster-core:lK4Xfb58mUNygoae', 'exp4_larval_ofalth'), // Larval Ofalth
  // bestiary-exp4-mythic-monsters
  bestiarySheetRow('pathfinder-monster-core:zeK0ii5YaynhtQi0', 'exp4_quetz_coatl'), // Quetz Coatl
  bestiarySheetRow('pathfinder-monster-core-2:gVgVKlSqg0crOQSl', 'exp4_xiuh_coatl'), // Xiuh Coatl
  bestiarySheetRow('pathfinder-monster-core-2:1BIrNW4L32e9fTFF', 'exp4_feathered_bear'), // Feathered Bear
  bestiarySheetRow('pathfinder-monster-core:1a5faH5CCtFfbQHO', 'exp4_cauthooj'), // Cauthooj
  bestiarySheetRow('pathfinder-monster-core-2:OKoayj8C936nmmd0', 'exp4_hadrinnex'), // Hadrinnex
  bestiarySheetRow('pathfinder-monster-core:YUI465JYqM65iimj', 'exp4_jah_tohl'), // Jah-Tohl
  bestiarySheetRow('pathfinder-monster-core:eqHTr6Wj1JadHSa1', 'exp4_noxious_needler'), // Noxious Needler
  bestiarySheetRow('pathfinder-monster-core:IuVoyT5lkzcWJ6sK', 'exp4_clay_effigy'), // Clay Effigy
  // bestiary-exp5-goblinoids-raiders
  bestiarySheetRow('pathfinder-monster-core:sA2dFdRUwiapo69Z', 'exp5_goblin_commando'), // Goblin Commando
  bestiarySheetRow('pathfinder-monster-core:wepiUEi2Lxl8j1BH', 'exp5_goblin_war_chanter'), // Goblin War Chanter
  bestiarySheetRow('pathfinder-monster-core:NW68bxCLC6oDHxL9', 'exp5_hobgoblin_soldier'), // Hobgoblin Soldier
  bestiarySheetRow('pathfinder-monster-core:PLZk6zY5iwccPTPS', 'exp5_orc_commander'), // Orc Commander
  bestiarySheetRow('pathfinder-monster-core:qOAuCiPgsjpjDgA1', 'exp5_kholo_hunter'), // Kholo Hunter
  bestiarySheetRow('pathfinder-monster-core:yogotW0edcHEPeuR', 'exp5_kholo_bonekeeper'), // Kholo Bonekeeper
  bestiarySheetRow('pathfinder-monster-core:5vBG8a8dnJfmVd3Y', 'exp5_xulgath_warrior'), // Xulgath Warrior
  bestiarySheetRow('pathfinder-monster-core:7w1w7VTnIWMBdFux', 'exp5_xulgath_leader'), // Xulgath Leader
  // bestiary-exp5-aquatic-swamp-folk
  bestiarySheetRow('pathfinder-monster-core:V8w4iOwUMPqYnqVE', 'exp5_lizardfolk_scout'), // Lizardfolk Scout
  bestiarySheetRow('pathfinder-monster-core:gGdIV6uUHzX23vz6', 'exp5_lizardfolk_stargazer'), // Lizardfolk Stargazer
  bestiarySheetRow('pathfinder-monster-core:YiGZxwT2xTVYQyTu', 'exp5_merfolk_warrior'), // Merfolk Warrior
  bestiarySheetRow('pathfinder-monster-core:IxezJU9rIKKyd3LY', 'exp5_merfolk_wavecaller'), // Merfolk Wavecaller
  bestiarySheetRow('pathfinder-monster-core:EH84J9FedbK3ax50', 'exp5_boggard_warrior'), // Boggard Warrior
  bestiarySheetRow('pathfinder-monster-core:F2Xhn4rqPAj55w3O', 'exp5_boggard_swampseer'), // Boggard Swampseer
  bestiarySheetRow('pathfinder-monster-core:pzQhR0mc8HEhXLOZ', 'exp5_athamaru_hunter'), // Athamaru Hunter
  bestiarySheetRow('pathfinder-monster-core-2:OLGvwUyA441SwgQn', 'exp5_nagaji_soldier'), // Nagaji Soldier
  // bestiary-exp5-ancestry-champions
  bestiarySheetRow('pathfinder-monster-core:9XccneFB5DmMHig0', 'exp5_gnome_bard'), // Gnome Bard
  bestiarySheetRow('pathfinder-monster-core:63gNd2JNUDcAjYzo', 'exp5_umbral_gnome_scout'), // Umbral Gnome Scout
  bestiarySheetRow('pathfinder-monster-core-2:Y8rw1J79zfGyznoa', 'exp5_tanuki_village_hero'), // Tanuki Village Hero
  bestiarySheetRow('pathfinder-monster-core-2:za4NM8NwZKumv3NM', 'exp5_vanara_disciple'), // Vanara Disciple
  bestiarySheetRow('pathfinder-monster-core-2:uvzy6nHGS430DEfC', 'exp5_kitsune_trickster'), // Kitsune Trickster
  bestiarySheetRow('pathfinder-monster-core-2:JyEB2owA0s3mI3DQ', 'exp5_strix_kinmate'), // Strix Kinmate
  bestiarySheetRow('pathfinder-monster-core-2:wGnhBByFbXVFt9WX', 'exp5_wayang_whisperblade'), // Wayang Whisperblade
  bestiarySheetRow('pathfinder-monster-core-2:GMhMNMf5HpTojgLv', 'exp5_vishkanya_infiltrator'), // Vishkanya Infiltrator
  // bestiary-exp5-planar-underdark-folk
  bestiarySheetRow('pathfinder-monster-core-2:NeKtvaz1jB7D6oti', 'exp5_grioth_scout'), // Grioth Scout
  bestiarySheetRow('pathfinder-monster-core-2:nVCkxbFsxfJ0rReV', 'exp5_morlock_tinkerer'), // Morlock Tinkerer
  bestiarySheetRow('pathfinder-monster-core-2:iUa0h6JPrGosE7qi', 'exp5_munavri_spellblade'), // Munavri Spellblade
  bestiarySheetRow('pathfinder-monster-core-2:Pmgt9aAtUiLEagD6', 'exp5_urdefhan_warrior'), // Urdefhan Warrior
  bestiarySheetRow('pathfinder-monster-core:RqX0vfUjlycKjGyp', 'exp5_changeling_exile'), // Changeling Exile
  bestiarySheetRow('pathfinder-monster-core-2:ictE3YLeKKJv3JF0', 'exp5_dragonblood_occultist'), // Dragonblood Occultist
  bestiarySheetRow('pathfinder-monster-core-2:ko19XnS66DM8Pjr9', 'exp5_ganzi_martial_artist'), // Ganzi Martial Artist
  bestiarySheetRow('pathfinder-monster-core-2:Yei6zuiycFTzNMvN', 'exp5_aphorite_sharpshooter'), // Aphorite Sharpshooter
  // bestiary-exp5-npc-townsfolk
  bestiarySheetRow('pathfinder-npc-core:APn9B54hhRtr0oCQ', 'exp5_commoner'), // Commoner
  bestiarySheetRow('pathfinder-npc-core:bZRZahVaMyzTbJ4u', 'exp5_farmer'), // Farmer
  bestiarySheetRow('pathfinder-npc-core:LbSA6uGVafcosT0X', 'exp5_fisher'), // Fisher
  bestiarySheetRow('pathfinder-npc-core:GKDMvepxkEsUnN5d', 'exp5_miner'), // Miner
  bestiarySheetRow('pathfinder-npc-core:rY3uqGq5QyvNOU91', 'exp5_dwarf_smith'), // Dwarf Smith
  bestiarySheetRow('pathfinder-npc-core:fDUocyyYWJU1grxV', 'exp5_halfling_head_chef'), // Halfling Head Chef
  bestiarySheetRow('pathfinder-npc-core:mgEMfxh0VUbBepc2', 'exp5_servant'), // Servant
  bestiarySheetRow('pathfinder-npc-core:z1tLeckmpJuStmlx', 'exp5_messenger'), // Messenger
  // bestiary-exp5-npc-scholars-sages
  bestiarySheetRow('pathfinder-npc-core:STds4rxF5ESFLLML', 'exp5_apprentice'), // Apprentice
  bestiarySheetRow('pathfinder-npc-core:EuDz8wgZY3nxyBTr', 'exp5_teacher'), // Teacher
  bestiarySheetRow('pathfinder-npc-core:Y0MSOv0l5ePhP3Co', 'exp5_astronomer'), // Astronomer
  bestiarySheetRow('pathfinder-npc-core:V6UV4BeMRUUwGL0g', 'exp5_natural_scientist'), // Natural Scientist
  bestiarySheetRow('pathfinder-npc-core:qtD7Xa8Mgl0Y63os', 'exp5_chronicler'), // Chronicler
  bestiarySheetRow('pathfinder-npc-core:hZ2ch39MaaKFKgtJ', 'exp5_avuncular_professor'), // Avuncular Professor
  bestiarySheetRow('pathfinder-npc-core:3R2J90R84AUgFJH2', 'exp5_sage'), // Sage
  bestiarySheetRow('pathfinder-npc-core:gJBsgTZnZnImelP2', 'exp5_globetrotting_scholar'), // Globetrotting Scholar
  // bestiary-exp5-npc-nobles-officials
  bestiarySheetRow('pathfinder-npc-core:HbYwSi428oXESdNh', 'exp5_barrister'), // Barrister
  bestiarySheetRow('pathfinder-npc-core:Xxnho8AZopSuhgHP', 'exp5_tax_collector'), // Tax Collector
  bestiarySheetRow('pathfinder-npc-core:9wdaQ6ZuBAZx9Vjk', 'exp5_envoy'), // Envoy
  bestiarySheetRow('pathfinder-npc-core:KV9WeA9fq5HuCxxx', 'exp5_prime_minister'), // Prime Minister
  bestiarySheetRow('pathfinder-npc-core:lSRNLWRwi9Vhfy25', 'exp5_noble'), // Noble
  bestiarySheetRow('pathfinder-npc-core:14yAShROmGYdRS1Z', 'exp5_advisor'), // Advisor
  bestiarySheetRow('pathfinder-npc-core:e4f7h4XJ6Hmm8jZl', 'exp5_veteran_noble'), // Veteran Noble
  bestiarySheetRow('pathfinder-npc-core:lqg82WmGcps3BEcd', 'exp5_inspector'), // Inspector
  // bestiary-exp5-npc-soldiers-knights
  bestiarySheetRow('pathfinder-npc-core:8ZkfzgUmN06j4jIu', 'exp5_infantry_soldier'), // Infantry Soldier
  bestiarySheetRow('pathfinder-npc-core:tGndoQjOV5Mj5Foh', 'exp5_musketeer'), // Musketeer
  bestiarySheetRow('pathfinder-npc-core:D3SJlR6iZYMgL2s8', 'exp5_artillerist'), // Artillerist
  bestiarySheetRow('pathfinder-npc-core:1jMXYVdmSPvnFfxS', 'exp5_standard_bearer'), // Standard Bearer
  bestiarySheetRow('pathfinder-npc-core:nVV8UBPEB9gHOh1R', 'exp5_equestrian_constable'), // Equestrian Constable
  bestiarySheetRow('pathfinder-npc-core:fSwCwS75z9FeUazU', 'exp5_knight'), // Knight
  bestiarySheetRow('pathfinder-npc-core:g4SvRClK7ftg3kSD', 'exp5_drill_sergeant'), // Drill Sergeant
  bestiarySheetRow('pathfinder-npc-core:T5WxYghxUxqHgyl4', 'exp5_dwarf_general'), // Dwarf General
  // bestiary-exp5-npc-wilderness-mariners
  bestiarySheetRow('pathfinder-npc-core:JWhmMRoFHl2tmDS9', 'exp5_forager'), // Forager
  bestiarySheetRow('pathfinder-npc-core:hBSGQAonirqUAHCP', 'exp5_rigger'), // Rigger
  bestiarySheetRow('pathfinder-npc-core:nnrvoNBUzKyKQLu4', 'exp5_navigator'), // Navigator
  bestiarySheetRow('pathfinder-npc-core:Z5MNKwVxTNilWRT4', 'exp5_diver'), // Diver
  bestiarySheetRow('pathfinder-npc-core:vGcspyaP2VOwurMk', 'exp5_harbormaster'), // Harbormaster
  bestiarySheetRow('pathfinder-npc-core:CFBDZzfWCANLJcpF', 'exp5_tracker'), // Tracker
  bestiarySheetRow('pathfinder-npc-core:ndCqM6yNTg2QPZwK', 'exp5_guide'), // Guide
  bestiarySheetRow('pathfinder-npc-core:lX6pkCTREEzPzmuY', 'exp5_mountaineer'), // Mountaineer
  // bestiary-exp5-npc-entertainers-crafts
  bestiarySheetRow('pathfinder-npc-core:srsib4P14wAYv4pS', 'exp5_street_musician'), // Street Musician
  bestiarySheetRow('pathfinder-npc-core:zeu7M3M3wYt9O3M5', 'exp5_juggler'), // Juggler
  bestiarySheetRow('pathfinder-npc-core:55t4OPNXDx6fAeZd', 'exp5_troubadour'), // Troubadour
  bestiarySheetRow('pathfinder-npc-core:A8jeXP2XNUSsdXhs', 'exp5_traveling_actor'), // Traveling Actor
  bestiarySheetRow('pathfinder-npc-core:BqRb7ESpqPEQ4rVr', 'exp5_toymaker'), // Toymaker
  bestiarySheetRow('pathfinder-npc-core:1GVm2vOnSKHTIvGA', 'exp5_puppeteer'), // Puppeteer
  bestiarySheetRow('pathfinder-npc-core:YBNskadw9c8n1E21', 'exp5_tengu_bladesmith'), // Tengu Bladesmith
  bestiarySheetRow('pathfinder-npc-core:xvZvI0oFFOTaBO6L', 'exp5_court_jester'), // Court Jester
  // bestiary-exp5-npc-clergy-healers
  bestiarySheetRow('pathfinder-npc-core:oaqt9bociCp9e3Yr', 'exp5_surgeon'), // Surgeon
  bestiarySheetRow('pathfinder-npc-core:txVORfqTxVCMD75C', 'exp5_plague_doctor'), // Plague Doctor
  bestiarySheetRow('pathfinder-npc-core:wuniRDzgL6STnyPa', 'exp5_spirit_priest'), // Spirit Priest
  bestiarySheetRow('pathfinder-npc-core:DYqFgKrgZBf07NZS', 'exp5_priest_of_sarenrae'), // Priest of Sarenrae
  bestiarySheetRow('pathfinder-npc-core:RSwVjNvidoFL7SaJ', 'exp5_champion_of_shelyn'), // Champion of Shelyn
  bestiarySheetRow('pathfinder-npc-core:deQ6Vg46CS6GTu7J', 'exp5_high_priest_of_pharasma'), // High Priest of Pharasma
  bestiarySheetRow('pathfinder-npc-core:8LPVBXx8oIdXiNYQ', 'exp5_traveling_priest_of_desna'), // Traveling Priest of Desna
  bestiarySheetRow('pathfinder-npc-core:NZOqqzi4ThvJfpm8', 'exp5_deific_champion_of_iomedae'), // Deific Champion of Iomedae
  // bestiary-exp5-npc-adventurers-rogues
  bestiarySheetRow('pathfinder-npc-core:sSa18Ra6zGc4Mp71', 'exp5_burglar'), // Burglar
  bestiarySheetRow('pathfinder-npc-core:PXukrrvpLA40chXN', 'exp5_spy'), // Spy
  bestiarySheetRow('pathfinder-npc-core:G2AJ9Ya7QG7ebNPO', 'exp5_master_of_disguise'), // Master of Disguise
  bestiarySheetRow('pathfinder-npc-core:x7Mnb3F4r6JvXD9C', 'exp5_mage_for_hire'), // Mage for Hire
  bestiarySheetRow('pathfinder-npc-core:3qDYEHtyAobpCg5r', 'exp5_monster_hunter'), // Monster Hunter
  bestiarySheetRow('pathfinder-npc-core:Yl6pxCXAoFECt89L', 'exp5_tomb_raider'), // Tomb Raider
  bestiarySheetRow('pathfinder-npc-core:13mJkhzJX1jt5aPF', 'exp5_martial_student'), // Martial Student
  bestiarySheetRow('pathfinder-npc-core:YnUDViAV0M2FMG3M', 'exp5_black_belt'), // Black Belt
  // bestiary-exp6-hags-covens
  bestiarySheetRow('pathfinder-monster-core:zrzoj0L0ZwfCbHXr', 'exp6_sweet_hag'), // Sweet Hag
  bestiarySheetRow('pathfinder-monster-core-2:AjEh9Mk44RleMwSR', 'exp6_storm_hag'), // Storm Hag
  bestiarySheetRow('pathfinder-monster-core:lfUUnFazGLAtqRsP', 'exp6_iron_hag'), // Iron Hag
  bestiarySheetRow('pathfinder-monster-core-2:MrDjKHDkUS9UMjEL', 'exp6_winter_hag'), // Winter Hag
  bestiarySheetRow('pathfinder-monster-core:kngoPtu4Cr3BtgW8', 'exp6_cuckoo_hag'), // Cuckoo Hag
  bestiarySheetRow('pathfinder-monster-core-2:5oHZRcwDl7jhLOT5', 'exp6_moon_hag'), // Moon Hag
  bestiarySheetRow('pathfinder-monster-core-2:u45PPktoMp5L2vf3', 'exp6_jorogumo'), // Jorogumo
  bestiarySheetRow('pathfinder-bestiary-2:cPX0NmB242FqSRxa', 'exp6_grendel'), // Grendel
  // bestiary-exp6-underdark-folk
  bestiarySheetRow('pathfinder-monster-core:KDbJ402jFuvn5frX', 'exp6_hryngar_bombardier'), // Hryngar Bombardier
  bestiarySheetRow('pathfinder-monster-core:eI6rRuxIPSZcm9OC', 'exp6_hryngar_taskmaster'), // Hryngar Taskmaster
  bestiarySheetRow('pathfinder-monster-core:9YPFqikAmURwcTEO', 'exp6_caligni_skulker'), // Caligni Skulker
  bestiarySheetRow('pathfinder-monster-core:AcUb8s5fiktYw8Fx', 'exp6_caligni_hunter'), // Caligni Hunter
  bestiarySheetRow('pathfinder-monster-core-2:bgeCbx3Gr54YaKEJ', 'exp6_caligni_vanguard'), // Caligni Vanguard
  bestiarySheetRow('pathfinder-monster-core-2:wTX5G19zieFnaHYD', 'exp6_caligni_caller'), // Caligni Caller
  bestiarySheetRow('pathfinder-monster-core:GJShyw6HgV25ywqU', 'exp6_umbral_gnome_warrior'), // Umbral Gnome Warrior
  bestiarySheetRow('pathfinder-monster-core:6yTmbDaZmrkXUJ4t', 'exp6_umbral_gnome_rockwarden'), // Umbral Gnome Rockwarden
  // bestiary-exp6-serpents-raiders
  bestiarySheetRow('pathfinder-monster-core:X3QcYLr2rBcIsJrC', 'exp6_aapoph_serpentfolk'), // Aapoph Serpentfolk
  bestiarySheetRow('pathfinder-monster-core:MXSKccQqbQqQ77Ii', 'exp6_aapoph_granitescale'), // Aapoph Granitescale
  bestiarySheetRow('pathfinder-monster-core:y2w2jjs2O3gP0H5v', 'exp6_coil_spy'), // Coil Spy
  bestiarySheetRow('pathfinder-monster-core:S1XgBHtXIOV3JjLy', 'exp6_xulgath_skulker'), // Xulgath Skulker
  bestiarySheetRow('pathfinder-monster-core:JwOlSrHk1pkAKMRn', 'exp6_hobgoblin_archer'), // Hobgoblin Archer
  bestiarySheetRow('pathfinder-monster-core:SipdgBCL7XuuEjn6', 'exp6_kholo_sergeant'), // Kholo Sergeant
  bestiarySheetRow('pathfinder-monster-core:qyCcr32PVcnNm4Wr', 'exp6_dero_magister'), // Dero Magister
  bestiarySheetRow('pathfinder-monster-core:C1gYuDSwTkTIkAcC', 'exp6_ratfolk_grenadier'), // Ratfolk Grenadier
  // bestiary-exp6-exotic-kin
  bestiarySheetRow('pathfinder-monster-core-2:AlvTmrsJXarVlgDZ', 'exp6_poppet_attendant'), // Poppet Attendant
  bestiarySheetRow('pathfinder-monster-core-2:NBdVKrLxKhurBETJ', 'exp6_samsaran_anchorite'), // Samsaran Anchorite
  bestiarySheetRow('pathfinder-monster-core:C9a1JvKRo43I1nx3', 'exp6_aiuvarin_elementalist'), // Aiuvarin Elementalist
  bestiarySheetRow('pathfinder-monster-core:bveW59P2mTiiFVIt', 'exp6_dhampir_wizard'), // Dhampir Wizard
  bestiarySheetRow('pathfinder-monster-core:WlbwkGQPAenbSUKJ', 'exp6_dromaar_mountaineer'), // Dromaar Mountaineer
  bestiarySheetRow('pathfinder-monster-core-2:J9uFYbk8Bx4l49Ed', 'exp6_jotunborn_sage'), // Jotunborn Sage
  bestiarySheetRow('pathfinder-monster-core:3t1z62LREP4nnIDr', 'exp6_duskwalker_ghost_hunter'), // Duskwalker Ghost Hunter
  bestiarySheetRow('pathfinder-monster-core:nEB0UekUmP5L8Tj8', 'exp6_dwarf_stonecaster'), // Dwarf Stonecaster
  // bestiary-exp6-planar-kin
  bestiarySheetRow('pathfinder-monster-core:BCPpwj9uCiS7bF9C', 'exp6_pitborn_adept'), // Pitborn Adept
  bestiarySheetRow('pathfinder-monster-core:VzkfSgbtsGV79WZH', 'exp6_sedacthy_marauder'), // Sedacthy Marauder
  bestiarySheetRow('pathfinder-monster-core-2:32rUvutdQbGfF7mw', 'exp6_tripkee_rain_caller'), // Tripkee Rain-Caller
  bestiarySheetRow('pathfinder-monster-core:xTnBWwbZKbhCfHgJ', 'exp6_lawbringer_warpriest'), // Lawbringer Warpriest
  bestiarySheetRow('pathfinder-monster-core-2:Fyzj8WVOlsuTWTTU', 'exp6_sabosan'), // Sabosan
  bestiarySheetRow('pathfinder-monster-core:alPZcKVrHTcMdtIU', 'exp6_yeti'), // Yeti
  bestiarySheetRow('pathfinder-monster-core-2:Xn65difyR7Jp4K3q', 'exp6_maftet_guardian'), // Maftet Guardian
  bestiarySheetRow('pathfinder-monster-core-2:AEa3tvzinib5eaIo', 'exp6_witchwyrd'), // Witchwyrd
  // bestiary-exp6-mythic-folk
  bestiarySheetRow('pathfinder-monster-core-2:VeCpLJCnBiHAwfCg', 'exp6_jyoti'), // Jyoti
  bestiarySheetRow('pathfinder-monster-core-2:m5RPM69TunmznsUq', 'exp6_strix_aerialist'), // Strix Aerialist
  bestiarySheetRow('pathfinder-monster-core-2:Zaixy2G1NHnaYhEo', 'exp6_adlet'), // Adlet
  bestiarySheetRow('pathfinder-monster-core-2:FP2JGgFA3NmnXf1o', 'exp6_calikang'), // Calikang
  bestiarySheetRow('pathfinder-monster-core-2:DHzm2QFsaGTGgReI', 'exp6_sumbreiva'), // Sumbreiva
  bestiarySheetRow('pathfinder-monster-core-2:XJeAmfO0gB6JYALJ', 'exp6_aigamuxa'), // Aigamuxa
  bestiarySheetRow('pathfinder-monster-core-2:36A1ktSN13zcg76g', 'exp6_beetle_carapace'), // Beetle Carapace
  bestiarySheetRow('pathfinder-bestiary-3:d5UfBtz09fOXKSmr', 'exp6_nemhaith'), // Nemhaith
  // bestiary-exp6-critters-swarms
  bestiarySheetRow('pathfinder-monster-core-2:VhO8zvcp0K23bC2x', 'exp6_trilobite'), // Trilobite
  bestiarySheetRow('pathfinder-monster-core-2:4SfnQzORMdmBsp49', 'exp6_dream_spider'), // Dream Spider
  bestiarySheetRow('pathfinder-monster-core-2:e0Jxg2AHeQSDGNnV', 'exp6_giant_maggot'), // Giant Maggot
  bestiarySheetRow('pathfinder-monster-core-2:rVzdgqUn7slx2WSS', 'exp6_sea_snake'), // Sea Snake
  bestiarySheetRow('pathfinder-monster-core-2:KIwZekBcdyBX8X9k', 'exp6_spear_frog'), // Spear Frog
  bestiarySheetRow('pathfinder-monster-core-2:DEBxtP23o93Qq1n6', 'exp6_giant_fly'), // Giant Fly
  bestiarySheetRow('pathfinder-monster-core-2:OYBkVqJA95V3J1WG', 'exp6_giant_dragonfly_nymph'), // Giant Dragonfly Nymph
  bestiarySheetRow('pathfinder-monster-core-2:YKHMhYikhIUovuEE', 'exp6_trilobite_swarm'), // Trilobite Swarm
  // bestiary-exp6-swarms-beasts
  bestiarySheetRow('pathfinder-monster-core-2:S1OFq9Ywrr4MHMAg', 'exp6_brood_leech_swarm'), // Brood Leech Swarm
  bestiarySheetRow('pathfinder-monster-core-2:AWEclumj1PE4LrVR', 'exp6_hermit_crab_swarm'), // Hermit Crab Swarm
  bestiarySheetRow('pathfinder-monster-core-2:E9tiK9bF9de5pf5e', 'exp6_fire_jellyfish_swarm'), // Fire Jellyfish Swarm
  bestiarySheetRow('pathfinder-monster-core-2:Yn4dygrd5I6fQv6Q', 'exp6_sportlebore_swarm'), // Sportlebore Swarm
  bestiarySheetRow('lost-omens-bestiary:hbvxQn0T0m4WoAmZ', 'exp6_karina'), // Karina
  bestiarySheetRow('pathfinder-monster-core:diU0V2M3LiMDMsS0', 'exp6_witchwarg'), // Witchwarg
  bestiarySheetRow('pathfinder-monster-core:CYyxzpymkIZxX4Zo', 'exp6_smaranava'), // Smaranava
  bestiarySheetRow('pathfinder-monster-core:LRboVCCVODz00d5B', 'exp6_vicharamuni'), // Vicharamuni
  // bestiary-exp6-fiends-higher
  bestiarySheetRow('pathfinder-monster-core-2:Ipbn4WsIT4DxAWEH', 'exp6_esipil'), // Esipil
  bestiarySheetRow('pathfinder-monster-core-2:D4apkwiUo5Rb6TFr', 'exp6_pairaka'), // Pairaka
  bestiarySheetRow('pathfinder-monster-core-2:c21HwKyf4IKgMfcv', 'exp6_kithangian'), // Kithangian
  bestiarySheetRow('pathfinder-monster-core-2:vDYawEVRlCxiIp5k', 'exp6_pakalchi'), // Pakalchi
  bestiarySheetRow('pathfinder-monster-core:UQRvCkhkS1ChOzLE', 'exp6_gongorinan'), // Gongorinan
  bestiarySheetRow('pathfinder-monster-core-2:CgDdoQ0pa0LI45NB', 'exp6_ferrugon'), // Ferrugon
  bestiarySheetRow('pathfinder-monster-core-2:0Hng8SRW8VZVmZ67', 'exp6_ayngavhaul'), // Ayngavhaul
  bestiarySheetRow('pathfinder-monster-core-2:XlFn2e6yj0mxHeq8', 'exp6_sepid'), // Sepid
  // bestiary-exp6-celestials-shadow
  bestiarySheetRow('pathfinder-monster-core-2:U93WglNpPjOYk23q', 'exp6_raelis'), // Raelis
  bestiarySheetRow('pathfinder-monster-core-2:vvzW7VPmUNSTLNzv', 'exp6_sramana'), // Sramana
  bestiarySheetRow('pathfinder-monster-core-2:I6BGEp29hsl6ihbx', 'exp6_zhuraita'), // Zhuraita
  bestiarySheetRow('pathfinder-monster-core-2:nBTJHNrjvCOu43SJ', 'exp6_ninkonda'), // Ninkonda
  bestiarySheetRow('pathfinder-monster-core-2:vhfeBnFTj2xm3jfH', 'exp6_shae'), // Shae
  bestiarySheetRow('pathfinder-monster-core-2:V6CX3rQPq8iqQccW', 'exp6_owb'), // Owb
  bestiarySheetRow('pathfinder-monster-core-2:6WgGNVcmuwNlGDJP', 'exp6_brainchild'), // Brainchild
  bestiarySheetRow('pathfinder-monster-core-2:nxR5CHiRDv6efOl4', 'exp6_sakugami'), // Sakugami
  // bestiary-exp6-aberrations-weird
  bestiarySheetRow('pathfinder-monster-core:qDTbixJDMopR0ixh', 'exp6_soulbound_homunculus'), // Soulbound Homunculus
  bestiarySheetRow('pathfinder-monster-core-2:fVDZrH3I8SSM6wRq', 'exp6_gobmob_snake'), // Gobmob Snake
  bestiarySheetRow('pathfinder-monster-core:vVs0N3mcWYHsyccc', 'exp6_zecui'), // Zecui
  bestiarySheetRow('pathfinder-monster-core:jR4E2I2tmQ6sd5DR', 'exp6_dezullon'), // Dezullon
  bestiarySheetRow('pathfinder-monster-core-2:EG8jLZfIfTwA0b5g', 'exp6_ozthoom'), // Ozthoom
  bestiarySheetRow('pathfinder-bestiary-2:GBBVBEAsznP8A5gv', 'exp6_leydroth'), // Leydroth
  bestiarySheetRow('pathfinder-bestiary-3:6OxiStysMq65xKgS', 'exp6_kongamato'), // Kongamato
  bestiarySheetRow('pathfinder-monster-core:5iqkL9Me5164H7NY', 'exp6_wyvern'), // Wyvern
  // bestiary-exp6-young-dragons
  bestiarySheetRow('pathfinder-monster-core-2:EhDNktwbMsq9C4yl', 'exp6_resurrection_dragon_young'), // Resurrection Dragon (Young)
  bestiarySheetRow('pathfinder-monster-core-2:Z3qKSY1HK2wP9UVl', 'exp6_despair_dragon_young'), // Despair Dragon (Young)
  bestiarySheetRow('pathfinder-monster-core-2:Akp3E1BEO0pTsTWY', 'exp6_phase_dragon_young'), // Phase Dragon (Young)
  bestiarySheetRow('pathfinder-monster-core-2:VVgAb1gaCZaKFRDj', 'exp6_rune_dragon_young'), // Rune Dragon (Young)
  bestiarySheetRow('pathfinder-monster-core-2:z0X1HFrLzAUMxtMT', 'exp6_requiem_dragon_young'), // Requiem Dragon (Young)
  bestiarySheetRow('pathfinder-monster-core:awrILpXoGooQKEui', 'exp6_omen_dragon_adult'), // Omen Dragon (Adult)
  bestiarySheetRow('pathfinder-monster-core-2:0CCsMvCrYxTCMYrh', 'exp6_whisper_dragon_adult'), // Whisper Dragon (Adult)
  bestiarySheetRow('pathfinder-monster-core:TGYELuImcTcuX0aH', 'exp6_conspirator_dragon_adult'), // Conspirator Dragon (Adult)
  // bestiary-exp8-classic-critters
  // bestiary-exp8-classic-underdark
  bestiarySheetRow('pathfinder-monster-core-2:2ooIWWoCK1NCJKwT', 'exp8_grioth_cultist'), // Grioth Cultist
  bestiarySheetRow('pathfinder-monster-core-2:Jxp6YG8S7st2MZ3p', 'exp8_urdefhan_tormentor'), // Urdefhan Tormentor
  bestiarySheetRow('lost-omens-bestiary:As0M3PvmrR2055pk', 'exp8_asanbosam'), // Asanbosam
  // bestiary-exp8-classic-giants
  bestiarySheetRow('pathfinder-monster-core:oZVeE7D70bHOrs1d', 'exp8_cyclops'), // Cyclops
  bestiarySheetRow('pathfinder-monster-core:vqYrJ33XgoeQUUle', 'exp8_lamia'), // Lamia
  bestiarySheetRow('pathfinder-monster-core:0qaGLx8ads9blcfS', 'exp8_lamia_matriarch'), // Lamia Matriarch
  bestiarySheetRow('pathfinder-monster-core:ZeUxgpNi5AXr9pX6', 'exp8_manticore_quill_tail'), // Manticore (Quill Tail)
  bestiarySheetRow('pathfinder-monster-core:oopxVowT2jnUQJiS', 'exp8_ogre_boss'), // Ogre Boss
  bestiarySheetRow('pathfinder-monster-core:893mp411SdYren3H', 'exp8_frost_giant'), // Frost Giant
  bestiarySheetRow('pathfinder-monster-core:rEDhI2oI4TqTICN2', 'exp8_fire_giant'), // Fire Giant
  // bestiary-exp8-classic-monsters
  bestiarySheetRow('pathfinder-monster-core:wJH5BXOWZYEyVB3y', 'exp8_troll_warleader'), // Troll Warleader
  bestiarySheetRow('pathfinder-bestiary-3:AybyC0n2CWNbXAbK', 'exp8_popobawa'), // Popobawa
  bestiarySheetRow('pathfinder-monster-core-2:ehDqHMxSAAqGONSc', 'exp8_urglid'), // Urglid
  bestiarySheetRow('pathfinder-monster-core-2:wNa8UPQqSepdxscG', 'exp8_ozthoom_shadow_double'), // Ozthoom Shadow Double
  bestiarySheetRow('pathfinder-bestiary-3:QWx9cIVUeP7dMOez', 'exp8_roiling_incant_evocation'), // Roiling Incant (Evocation)
  bestiarySheetRow('pathfinder-monster-core:eke1AhiUjNPpyRhG', 'exp8_gluttonyspawn'), // Gluttonyspawn
  bestiarySheetRow('pathfinder-monster-core:pkhNqTDUttoAzcKn', 'exp8_greedspawn'), // Greedspawn
  // bestiary-exp8-soulriders-spawns
  bestiarySheetRow('pathfinder-monster-core-2:GXBGUQRKarLhmtoj', 'exp8_soulrider_celestial'), // Soulrider (Celestial)
  bestiarySheetRow('pathfinder-monster-core-2:sMemLmJWM0g0FxbZ', 'exp8_soulrider_fiend'), // Soulrider (Fiend)
  bestiarySheetRow('pathfinder-monster-core-2:7ZCO51Bt6ulKHaSr', 'exp8_soulrider_monitor'), // Soulrider (Monitor)
  bestiarySheetRow('pathfinder-monster-core-2:ZTH7qmzEVshknw41', 'exp8_spawning_soulrider_celestial'), // Spawning Soulrider (Celestial)
  bestiarySheetRow('pathfinder-monster-core-2:8O1z1xSgpykJEUBI', 'exp8_spawning_soulrider_fiend'), // Spawning Soulrider (Fiend)
  bestiarySheetRow('pathfinder-monster-core-2:NnEnGsSuxgP1eY5Z', 'exp8_spawning_soulrider_monitor'), // Spawning Soulrider (Monitor)
  bestiarySheetRow('pathfinder-monster-core:h4cMwW2K34KheWtD', 'exp8_pridespawn'), // Pridespawn
  bestiarySheetRow('pathfinder-monster-core:ccAeM0tNgf5aVokj', 'exp8_slothspawn'), // Slothspawn
  // bestiary-exp8-soulbound-dolls
  bestiarySheetRow('pathfinder-monster-core:0PNjXE892kU89LyV', 'exp8_soulbound_doll_calm'), // Soulbound Doll (Calm)
  bestiarySheetRow('pathfinder-monster-core:meVRbBCY7LwIZq3t', 'exp8_soulbound_doll_careful'), // Soulbound Doll (Careful)
  bestiarySheetRow('pathfinder-monster-core:w2jByvjeZbAclGWf', 'exp8_soulbound_doll_gentle'), // Soulbound Doll (Gentle)
  bestiarySheetRow('pathfinder-monster-core:5NnKgWCNbEzbSEN8', 'exp8_soulbound_doll_impish'), // Soulbound Doll (Impish)
  bestiarySheetRow('pathfinder-monster-core:cPRdGSSOmIIvAZVy', 'exp8_soulbound_doll_jolly'), // Soulbound Doll (Jolly)
  bestiarySheetRow('pathfinder-monster-core:6WgkWAumJDId0vuJ', 'exp8_soulbound_doll_kind'), // Soulbound Doll (Kind)
  bestiarySheetRow('pathfinder-monster-core:rATBpWa62XUPnGZb', 'exp8_soulbound_doll_rash'), // Soulbound Doll (Rash)
  bestiarySheetRow('pathfinder-monster-core:59eY2OOFIuuj4f72', 'exp8_soulbound_doll_timid'), // Soulbound Doll (Timid)
  // bestiary-exp8-shades-elemental
  bestiarySheetRow('pathfinder-monster-core-2:LIeIU7FCSZr25ss7', 'exp8_shade_plane_of_fire'), // Shade (Plane of Fire)
  bestiarySheetRow('pathfinder-monster-core-2:Wk5flXpCpPzCNfs8', 'exp8_shade_plane_of_water'), // Shade (Plane of Water)
  bestiarySheetRow('pathfinder-monster-core-2:MqEpezChWmV14FHa', 'exp8_shade_plane_of_air'), // Shade (Plane of Air)
  bestiarySheetRow('pathfinder-monster-core-2:SN5yHit6vkKd4HQJ', 'exp8_shade_plane_of_earth'), // Shade (Plane of Earth)
  bestiarySheetRow('pathfinder-monster-core-2:nX0oonECc1yyxSyc', 'exp8_shade_plane_of_metal'), // Shade (Plane of Metal)
  bestiarySheetRow('pathfinder-monster-core-2:loSwEJV8C5Xa9Lko', 'exp8_shade_plane_of_wood'), // Shade (Plane of Wood)
  bestiarySheetRow('pathfinder-monster-core-2:2ZJo8mtDRD4Xffto', 'exp8_shade_astral_plane'), // Shade (Astral Plane)
  bestiarySheetRow('pathfinder-monster-core-2:assVtFdE3wpL41nf', 'exp8_shade_ethereal_plane'), // Shade (Ethereal Plane)
  // bestiary-exp8-shades-outer
  bestiarySheetRow('pathfinder-monster-core-2:sxgfInlzlVdZS7KD', 'exp8_shade_heaven'), // Shade (Heaven)
  bestiarySheetRow('pathfinder-monster-core-2:BnHYkRRddyGcgIl3', 'exp8_shade_elysium'), // Shade (Elysium)
  bestiarySheetRow('pathfinder-monster-core-2:5bhKDPTVzQJoVGv7', 'exp8_shade_nirvana'), // Shade (Nirvana)
  bestiarySheetRow('pathfinder-monster-core-2:UfYZs75zqPmkUXjy', 'exp8_shade_axis'), // Shade (Axis)
  bestiarySheetRow('pathfinder-monster-core-2:j6E7RLYuFNuFgLlS', 'exp8_shade_boneyard'), // Shade (Boneyard)
  bestiarySheetRow('pathfinder-monster-core-2:dwE8vdnqBGjRWU46', 'exp8_shade_maelstrom'), // Shade (Maelstrom)
  bestiarySheetRow('pathfinder-monster-core-2:oDSlHEEOL2C5ioHb', 'exp8_shade_dreamlands'), // Shade (Dreamlands)
  bestiarySheetRow('pathfinder-monster-core-2:3orVmNKI1518s4m7', 'exp8_shade_universe'), // Shade (Universe)
  // bestiary-exp8-npc-streets
  bestiarySheetRow('pathfinder-npc-core:d47PtIdozWwSOtur', 'exp8_beggar'), // Beggar
  bestiarySheetRow('pathfinder-npc-core:BbFb0HC3vMBGP5WN', 'exp8_toady'), // Toady
  bestiarySheetRow('pathfinder-npc-core:r75kLP8MgLx46ZTO', 'exp8_puppet'), // Puppet
  bestiarySheetRow('pathfinder-npc-core:ETSHIHmTP0Yajsci', 'exp8_tunnel_viper'), // Tunnel Viper
  bestiarySheetRow('pathfinder-npc-core:kt2U47rXxnfOxvqw', 'exp8_vermin_catcher'), // Vermin Catcher
  bestiarySheetRow('pathfinder-npc-core:ltUwrAv3r1udJRXu', 'exp8_trained_bat'), // Trained Bat
  // bestiary-exp8-npc-intrigue
  bestiarySheetRow('pathfinder-npc-core:W3uePAytelIvWOuV', 'exp8_conspiracist'), // Conspiracist
  bestiarySheetRow('pathfinder-npc-core:KVJYvqx9xEXuG4cP', 'exp8_bleachling_survivor'), // Bleachling Survivor
  bestiarySheetRow('pathfinder-npc-core:f6NqtcB94r3S7LCn', 'exp8_coven_aspirant'), // Coven Aspirant
  bestiarySheetRow('pathfinder-npc-core:BcJ36KvuUysWW3BD', 'exp8_charlatan'), // Charlatan
  bestiarySheetRow('pathfinder-npc-core:HnitCC674ywMuqkS', 'exp8_gambling_companion'), // Gambling Companion
  bestiarySheetRow('pathfinder-npc-core:uCZmZ9wCwvLA57cp', 'exp8_propagandist'), // Propagandist
  bestiarySheetRow('pathfinder-npc-core:CxsBGAxeNqzp2568', 'exp8_runaway_blueblood'), // Runaway Blueblood
  bestiarySheetRow('pathfinder-npc-core:lpDE9fesv4uLKUQK', 'exp8_swarm_voice'), // Swarm Voice
  // bestiary-exp8-npc-rogues
  bestiarySheetRow('pathfinder-npc-core:6CRUvM2p9csP735v', 'exp8_poacher'), // Poacher
  bestiarySheetRow('pathfinder-npc-core:MNb1Hjd2gKimnfvV', 'exp8_ruffian'), // Ruffian
  bestiarySheetRow('pathfinder-npc-core:qQzry7keeMVUzfpt', 'exp8_saboteur'), // Saboteur
  bestiarySheetRow('pathfinder-npc-core:ICvWcraGWylA1k9d', 'exp8_demolitionist'), // Demolitionist
  bestiarySheetRow('pathfinder-npc-core:9ZKIadbfdzrJJGOk', 'exp8_enigmatic_conspirant'), // Enigmatic Conspirant
  bestiarySheetRow('pathfinder-npc-core:l5QgLQKKxM2pqcSl', 'exp8_jinx_eater'), // Jinx Eater
  bestiarySheetRow('pathfinder-npc-core:fBd8Cfe7fRtF8HoJ', 'exp8_mastermind'), // Mastermind
  bestiarySheetRow('pathfinder-npc-core:HBcKkBXyGaWXZxSs', 'exp8_fence'), // Fence
  // bestiary-exp8-npc-champions
  bestiarySheetRow('pathfinder-npc-core:62L0yQBRKjnsDmzH', 'exp8_demonbane_warrior'), // Demonbane Warrior
  bestiarySheetRow('pathfinder-npc-core:CCxgC3FIPsEZqZEo', 'exp8_unsanctioned_sheriff'), // Unsanctioned Sheriff
  bestiarySheetRow('pathfinder-npc-core:zqesJ7AlPM39Qqcw', 'exp8_reckless_scientist'), // Reckless Scientist
  bestiarySheetRow('pathfinder-npc-core:KOgFliu3yM3avhv5', 'exp8_experienced_hound'), // Experienced Hound
  bestiarySheetRow('pathfinder-npc-core:3edjm6pFh3JhZHah', 'exp8_dynamo'), // Dynamo
  bestiarySheetRow('pathfinder-npc-core:NKSglx8RnXfuhb3m', 'exp8_lucky_courser'), // Lucky Courser
  bestiarySheetRow('pathfinder-npc-core:iexsv5iflfbqj8po', 'exp8_wealthy_vigilante'), // Wealthy Vigilante
  bestiarySheetRow('pathfinder-npc-core:dkUu1Ua71kWcZBMd', 'exp8_flamboyant_thief'), // Flamboyant Thief
  // bestiary-exp9-sot-kindled1
  bestiarySheetRow('strength-of-thousands-bestiary:z5hb3oj58QKMfGPk', 'exp9_giant_silverfish'), // Giant Silverfish
  bestiarySheetRow('strength-of-thousands-bestiary:gOiaU4B29galdmu2', 'exp9_pugwampi_sot'), // Pugwampi (SoT)
  bestiarySheetRow('strength-of-thousands-bestiary:91gGjbogGut3S3pg', 'exp9_scrit'), // Scrit
  bestiarySheetRow('strength-of-thousands-bestiary:TAUFXoZgSrZwQsor', 'exp9_spellskein'), // Spellskein
  bestiarySheetRow('strength-of-thousands-bestiary:9bv6UWHz66TRwP4H', 'exp9_spellskein_consecrate'), // Spellskein (Consecrate)
  bestiarySheetRow('strength-of-thousands-bestiary:7aqbEcMv3d1ZVBEz', 'exp9_spellskein_control_weather'), // Spellskein (Control Weather)
  bestiarySheetRow('strength-of-thousands-bestiary:ZBG4tyw04lsISbHL', 'exp9_spellskein_heroes_feast'), // Spellskein (Heroes' Feast)
  bestiarySheetRow('strength-of-thousands-bestiary:u9QNYbml4fF3htyZ', 'exp9_gnagrif'), // Gnagrif
  // bestiary-exp9-sot-kindled2
  bestiarySheetRow('strength-of-thousands-bestiary:CUkPnLXw1H0e5NMe', 'exp9_giant_tsetse_fly'), // Giant Tsetse Fly
  bestiarySheetRow('strength-of-thousands-bestiary:zgd9SvS7CyWTHlBs', 'exp9_kurshkin'), // Kurshkin
  bestiarySheetRow('strength-of-thousands-bestiary:LA5VHAp0urzMEdsH', 'exp9_takulu_ot'), // Takulu Ot
  bestiarySheetRow('strength-of-thousands-bestiary:FlnxHvFneYttMJ7y', 'exp9_urbel'), // Urbel
  bestiarySheetRow('strength-of-thousands-bestiary:caOhluoshxMJwGoE', 'exp9_stone_ghost'), // Stone Ghost
  // bestiary-exp9-sot-songwind1
  bestiarySheetRow('strength-of-thousands-bestiary:9J0htPG44kLwWFcj', 'exp9_kiru'), // Kiru
  bestiarySheetRow('strength-of-thousands-bestiary:pjnTEh0NVd1DB6jI', 'exp9_yorulu'), // Yorulu
  bestiarySheetRow('strength-of-thousands-bestiary:1EvapUGyK4aG29Co', 'exp9_mashkudu_the_bully'), // Mashkudu The Bully
  bestiarySheetRow('strength-of-thousands-bestiary:l6EuZR6zCdqyCywW', 'exp9_kolbo'), // Kolbo
  bestiarySheetRow('strength-of-thousands-bestiary:rtEPMrf6yPf8lsHp', 'exp9_kreekoss'), // Kreekoss
  bestiarySheetRow('strength-of-thousands-bestiary:uCmJpDlKY4s9CBiC', 'exp9_loakan'), // Loakan
  bestiarySheetRow('strength-of-thousands-bestiary:AYHh9p9ZJFM0ELK1', 'exp9_mpeshi'), // Mpeshi
  bestiarySheetRow('strength-of-thousands-bestiary:VUad8HXC87nC9OrZ', 'exp9_mutated_sewer_ooze'), // Mutated Sewer Ooze
  // bestiary-exp9-sot-songwind2
  bestiarySheetRow('strength-of-thousands-bestiary:6RJ0yESu2Bp2KDbw', 'exp9_great_grodair'), // Great Grodair
  bestiarySheetRow('strength-of-thousands-bestiary:ooMCMjhvmIsOghH1', 'exp9_reth'), // Reth
  bestiarySheetRow('strength-of-thousands-bestiary:bhmO8fRIHvD7b1lk', 'exp9_fire_pot_ubanu'), // Fire-pot Ubanu
  bestiarySheetRow('strength-of-thousands-bestiary:lCvJquCqvZJVnafy', 'exp9_froglegs'), // Froglegs
  bestiarySheetRow('strength-of-thousands-bestiary:6pPolNZycfDiOl2I', 'exp9_nairu'), // Nairu
  bestiarySheetRow('strength-of-thousands-bestiary:j1UkNX6saQfgGZpf', 'exp9_salathiss'), // Salathiss
  bestiarySheetRow('strength-of-thousands-bestiary:tvgIPWALeCP3DXOb', 'exp9_terwa_prodigy'), // Terwa Prodigy
  bestiarySheetRow('strength-of-thousands-bestiary:np82jquWwQRzRdEp', 'exp9_terwa_star_reader'), // Terwa Star Reader
  // bestiary-exp9-sot-hurricane1
  bestiarySheetRow('strength-of-thousands-bestiary:gS4cbmOHsVy4HGzF', 'exp9_karumzek'), // Karumzek
  bestiarySheetRow('strength-of-thousands-bestiary:vjmhpWfL8hvK2nzO', 'exp9_abendego_brute'), // Abendego Brute
  bestiarySheetRow('strength-of-thousands-bestiary:Z6BxAmAcOywNrwPE', 'exp9_onyiji'), // Onyiji
  bestiarySheetRow('strength-of-thousands-bestiary:lJUypzAZrt4OQUjv', 'exp9_terwa_chosen'), // Terwa Chosen
  bestiarySheetRow('strength-of-thousands-bestiary:wemtTy7ikoRXvguh', 'exp9_cyclops_bully'), // Cyclops Bully
  bestiarySheetRow('strength-of-thousands-bestiary:LBIK0gw2TzcLIDaJ', 'exp9_grouloop'), // Grouloop
  bestiarySheetRow('strength-of-thousands-bestiary:6W8aW2Pw1j8d0Y4g', 'exp9_thiarvo_the_quick'), // Thiarvo the Quick
  bestiarySheetRow('strength-of-thousands-bestiary:0WgS1WgvVtJbYU4r', 'exp9_abendego_jailer'), // Abendego Jailer
  // bestiary-exp9-sot-hurricane2
  bestiarySheetRow('strength-of-thousands-bestiary:a7jc4LYwEzgdCP7H', 'exp9_ixame'), // Ixamè
  bestiarySheetRow('strength-of-thousands-bestiary:wTjcudppfZi0lsJa', 'exp9_norgorberite_spy'), // Norgorberite Spy
  bestiarySheetRow('strength-of-thousands-bestiary:flVfkZzC1cse78Hn', 'exp9_abendego_priest'), // Abendego Priest
  bestiarySheetRow('strength-of-thousands-bestiary:r5lXWv7Xd2ur4fmT', 'exp9_bharlen_sajor'), // Bharlen Sajor
  bestiarySheetRow('strength-of-thousands-bestiary:SU6Y9fwxjwGgMuJK', 'exp9_halbrux_far_sight'), // Halbrux Far-sight
  bestiarySheetRow('strength-of-thousands-bestiary:vaNwzSxJXcIQqOS2', 'exp9_karumzek_swarm'), // Karumzek Swarm
  bestiarySheetRow('strength-of-thousands-bestiary:lPZiWjIyk2YdhbOF', 'exp9_yonsuu'), // Yonsuu
  bestiarySheetRow('strength-of-thousands-bestiary:KJA0II9Qdgx989MA', 'exp9_ssumzili'), // Ssumzili
  // bestiary-exp9-sot-templecity
  bestiarySheetRow('strength-of-thousands-bestiary:YsBSkW3aFwU1bl3w', 'exp9_ajbal_kimon'), // Ajbal Kimon
  bestiarySheetRow('strength-of-thousands-bestiary:OjqCx6nMwDuVLoqA', 'exp9_jackal_guard'), // Jackal Guard
  bestiarySheetRow('strength-of-thousands-bestiary:XqifZ5APrSc8PqhP', 'exp9_gambulami'), // Gambulami
  bestiarySheetRow('strength-of-thousands-bestiary:rJQx7C5BGqslgr4x', 'exp9_grave_karina'), // Grave Karina
  bestiarySheetRow('strength-of-thousands-bestiary:XsLYAnDjzpPeICkL', 'exp9_baaupa_mdoudu'), // Ba'aupa Mdoudu
  // bestiary-exp9-sot-redstar1
  bestiarySheetRow('strength-of-thousands-bestiary:UXLNinUscHZ22cHD', 'exp9_spawn_of_taon'), // Spawn of Taon
  bestiarySheetRow('strength-of-thousands-bestiary:gegq5VUU7oBwwoWA', 'exp9_crimson_acolyte'), // Crimson Acolyte
  bestiarySheetRow('strength-of-thousands-bestiary:NJclJai0QoEiR8wC', 'exp9_iobane_magus'), // Iobane Magus
  bestiarySheetRow('strength-of-thousands-bestiary:OPLok0VMnWsmhF7K', 'exp9_ancient_rivener'), // Ancient Rivener
  bestiarySheetRow('strength-of-thousands-bestiary:MLCRss7LhVEE0HHy', 'exp9_nkiruka'), // Nkiruka
  // bestiary-exp9-sot-redstar2
  bestiarySheetRow('strength-of-thousands-bestiary:LdD9lYH5p8QTpcOV', 'exp9_mpondo'), // Mpondo
  bestiarySheetRow('strength-of-thousands-bestiary:m842SrbNueOnkFZk', 'exp9_taon'), // Taon
  bestiarySheetRow('strength-of-thousands-bestiary:RNMbzphC2QEr5LFt', 'exp9_tollvych'), // Tollvych
  bestiarySheetRow('strength-of-thousands-bestiary:3858pExfJPbMo4Vf', 'exp9_cookie'), // Cookie
  bestiarySheetRow('strength-of-thousands-bestiary:aGRGTryl2gymNRHS', 'exp9_dajermube'), // Dajermube
  bestiarySheetRow('strength-of-thousands-bestiary:3oxQdcu3bKHKQCDA', 'exp9_formian_mageslayer'), // Formian Mageslayer
  bestiarySheetRow('strength-of-thousands-bestiary:ip0htomE6BytVw5h', 'exp9_skartitch_chip_tooth'), // Skartitch Chip-Tooth
  bestiarySheetRow('strength-of-thousands-bestiary:zfo1oFWRg3A2BxTQ', 'exp9_worknesh'), // Worknesh
  // bestiary-exp9-sot-shadows1
  bestiarySheetRow('strength-of-thousands-bestiary:9cyXSTXSsqOYXZtB', 'exp9_dwandek'), // Dwandek
  bestiarySheetRow('strength-of-thousands-bestiary:RJKVH3fxPEiTCwt5', 'exp9_shobhad_sniper'), // Shobhad Sniper
  bestiarySheetRow('strength-of-thousands-bestiary:vTETJgwDLVK6bKQt', 'exp9_crawling_slurry'), // Crawling Slurry
  bestiarySheetRow('strength-of-thousands-bestiary:xFzKEbOTulrhOsF4', 'exp9_thorn_guardian'), // Thorn Guardian
  bestiarySheetRow('strength-of-thousands-bestiary:NfDN83AupuDwk33L', 'exp9_wereant_disciple'), // Wereant Disciple
  bestiarySheetRow('strength-of-thousands-bestiary:eY9eS7CIFXKxyq3q', 'exp9_alapolo'), // Alapolo
  bestiarySheetRow('strength-of-thousands-bestiary:sxOuLaNH5VNsRFZf', 'exp9_wereant_poisoner'), // Wereant Poisoner
  // bestiary-exp9-sot-shadows2
  bestiarySheetRow('strength-of-thousands-bestiary:BBY1kxjWhzLDtF8c', 'exp9_shianshi_waymaker'), // Shianshi Waymaker
  bestiarySheetRow('strength-of-thousands-bestiary:yBIeXuLhBROG84Ca', 'exp9_unshadowed_anchor_root'), // Unshadowed Anchor Root
  bestiarySheetRow('strength-of-thousands-bestiary:BsXzS2fooPorzqsV', 'exp9_unshadowed_haibram'), // Unshadowed Haibram
  bestiarySheetRow('strength-of-thousands-bestiary:NVeGEMmia7sVq7uj', 'exp9_unshadowed_mariama'), // Unshadowed Mariama
  bestiarySheetRow('strength-of-thousands-bestiary:9dsDwOspNTaUGoem', 'exp9_unshadowed_okoro'), // Unshadowed Okoro
  bestiarySheetRow('strength-of-thousands-bestiary:waXVDOOvff9GtAbq', 'exp9_king_of_biting_ants'), // King of Biting Ants
  bestiarySheetRow('strength-of-thousands-bestiary:yqZqz9sMK8LNolIB', 'exp9_unshadowed_koride'), // Unshadowed Koride
  bestiarySheetRow('strength-of-thousands-bestiary:lcxS04lmWsTMn0Te', 'exp9_wereant_sentinel'), // Wereant Sentinel
  // bestiary-exp9-sot-and-npcs
  bestiarySheetRow('strength-of-thousands-bestiary:4AQPyk3UaGjqmmXx', 'exp9_tatterthread'), // Tatterthread
  bestiarySheetRow('strength-of-thousands-bestiary:9FsNuksdQSYN7Cpu', 'exp9_aspect_of_immortality'), // Aspect of Immortality
  bestiarySheetRow('pathfinder-npc-core:XmWD4T7LcpvNkq6b', 'exp9_humanitarian_hermit'), // Humanitarian Hermit
  bestiarySheetRow('pathfinder-npc-core:xMDUgVCByn9VA0zC', 'exp9_beast_eidolon'), // Beast Eidolon
  bestiarySheetRow('pathfinder-npc-core:oTKuWWYyWyfy599O', 'exp9_exiled_revolutionary'), // Exiled Revolutionary
  bestiarySheetRow('pathfinder-npc-core:4iIpjKl1KThYRTgK', 'exp9_infernal_registrar'), // Infernal Registrar
  bestiarySheetRow('pathfinder-npc-core:A4XWtiK4iStEDAUu', 'exp9_orc_veteran_master'), // Orc Veteran Master
  bestiarySheetRow('pathfinder-npc-core:VYO4XEO6mHw8bfS4', 'exp9_high_roller'), // High Roller
  // bestiary-final-shades-dolls
  bestiarySheetRow('pathfinder-monster-core-2:mJye6dqtmF7xquE3', 'final_shade_abaddon'), // Shade (Abaddon)
  bestiarySheetRow('pathfinder-monster-core-2:aPyQVT1a4UdY4dDn', 'final_shade_creations_forge'), // Shade (Creation's Forge)
  bestiarySheetRow('pathfinder-monster-core-2:iOvt926hGa6ci3Q2', 'final_shade_dead_vault'), // Shade (Dead Vault)
  bestiarySheetRow('pathfinder-monster-core-2:5BgI2GFP6D9B3wIN', 'final_shade_hell'), // Shade (Hell)
  bestiarySheetRow('pathfinder-monster-core-2:Xmo4EAdMgltKqjah', 'final_shade_netherworld'), // Shade (Netherworld)
  bestiarySheetRow('pathfinder-monster-core-2:0phL9JgjsbcPsuoS', 'final_shade_outer_rifts'), // Shade (Outer Rifts)
  bestiarySheetRow('pathfinder-monster-core:bdarrRaLjNmlYvNa', 'final_soulbound_doll_cruel'), // Soulbound Doll (Cruel)
  bestiarySheetRow('pathfinder-monster-core:v3jXIOHyQqXvImbc', 'final_soulbound_doll_sassy'), // Soulbound Doll (Sassy)
  // bestiary-final-npc-underworld
  bestiarySheetRow('pathfinder-npc-core:oIHp4amcx8ecZRwM', 'final_prisoner'), // Prisoner
  bestiarySheetRow('pathfinder-npc-core:OB4x3FBwjJBfOsi3', 'final_arms_dealer'), // Arms Dealer
  bestiarySheetRow('pathfinder-npc-core:xxH95k9qf6lLit4W', 'final_drunkard'), // Drunkard
  bestiarySheetRow('pathfinder-npc-core:SYrcABPch6qa61Tp', 'final_loan_shark'), // Loan Shark
  bestiarySheetRow('pathfinder-npc-core:DHouUgsIwlktV1Pr', 'final_fiend_caller'), // Fiend Caller
  bestiarySheetRow('pathfinder-npc-core:4okKASZDvBWTSu1U', 'final_jailer'), // Jailer
  bestiarySheetRow('pathfinder-npc-core:AdZ4EklEmpHViycl', 'final_gang_leader'), // Gang Leader
  bestiarySheetRow('pathfinder-npc-core:u1coIGvOeO8XZjKu', 'final_accuser_agent'), // Accuser Agent
  // bestiary-final-npc-mystics
  bestiarySheetRow('pathfinder-npc-core:AMkz31YZPeFVdOVR', 'final_bone_mother'), // Bone Mother
  bestiarySheetRow('pathfinder-npc-core:hR9n5d0tfyOkeZFb', 'final_demonologist'), // Demonologist
  bestiarySheetRow('pathfinder-npc-core:bQsdRYWGcUvXdp5G', 'final_tripkee_fiend_keeper'), // Tripkee Fiend-Keeper
  bestiarySheetRow('pathfinder-npc-core:OF4s2rErk7xHgZU1', 'final_skin_shifter'), // Skin Shifter
  bestiarySheetRow('pathfinder-npc-core:P8Rd7OxbsyH9GmNM', 'final_mage_killer'), // Mage Killer
  bestiarySheetRow('pathfinder-npc-core:KJ4faFTpKHVhAqFR', 'final_warmonger'), // Warmonger
  bestiarySheetRow('pathfinder-npc-core:qsS9EAPMfav5mmzK', 'final_hero_hunter'), // Hero Hunter
  bestiarySheetRow('pathfinder-npc-core:L9GYpgZrtvRcjsrS', 'final_deific_vessel_of_urgathoa'), // Deific Vessel of Urgathoa
  // bestiary-final-young-spellcasters1
  bestiarySheetRow('pathfinder-monster-core:IKmiLv4ZNiLD10zv', 'final_omen_dragon_young_spellcaster'), // Omen Dragon (Young, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:fLnF7AuWNJx78Oe9', 'final_whisper_dragon_young_spellcaster'), // Whisper Dragon (Young, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:YHoXWNZhIaZWdq0Y', 'final_conspirator_dragon_young_spellcaster'), // Conspirator Dragon (Young, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:9KX6dFXIS22jaSfi', 'final_coral_dragon_young_spellcaster'), // Coral Dragon (Young, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:wdHIc6Tg1OBMGaK5', 'final_horned_dragon_young_spellcaster'), // Horned Dragon (Young, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:mGgYxXQN0vQR60Gt', 'final_resurrection_dragon_young_spellcaster'), // Resurrection Dragon (Young, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:t2IZHTaoFiZM3sxV', 'final_despair_dragon_young_spellcaster'), // Despair Dragon (Young, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:lnINJvSfYcw2YV0G', 'final_cinder_dragon_young_spellcaster'), // Cinder Dragon (Young, Spellcaster)
  // bestiary-final-young-adult-spellcasters
  bestiarySheetRow('pathfinder-monster-core:3wzvIQuxIaJU3JVO', 'final_empyreal_dragon_young_spellcaster'), // Empyreal Dragon (Young, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:BvYVgvlTcRbim4Xb', 'final_fortune_dragon_young_spellcaster'), // Fortune Dragon (Young, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:jCKBoIwRpT61zlL8', 'final_rune_dragon_young_spellcaster'), // Rune Dragon (Young, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:sUqSb1cvpotAFf0K', 'final_diabolic_dragon_young_spellcaster'), // Diabolic Dragon (Young, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:XO3qw7XPkgRq4H6I', 'final_omen_dragon_adult_spellcaster'), // Omen Dragon (Adult, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:Qgc1WsHuup0b4Dey', 'final_whisper_dragon_adult_spellcaster'), // Whisper Dragon (Adult, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:T0OAOkmk4xz0wvjJ', 'final_conspirator_dragon_adult_spellcaster'), // Conspirator Dragon (Adult, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:eTPzH6vTomEZy2UA', 'final_resurrection_dragon_adult_spellcaster'), // Resurrection Dragon (Adult, Spellcaster)
  // bestiary-final-adult-spellcasters1
  bestiarySheetRow('pathfinder-monster-core-2:3xe8mgv0NlHknfPj', 'final_coral_dragon_adult_spellcaster'), // Coral Dragon (Adult, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:7jwIapHl80UbnIWr', 'final_horned_dragon_adult_spellcaster'), // Horned Dragon (Adult, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:Bgfu9IQfK1DyaXmt', 'final_adamantine_dragon_adult_spellcaster'), // Adamantine Dragon (Adult, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:rTpTB8NQbTxI2fPf', 'final_despair_dragon_adult_spellcaster'), // Despair Dragon (Adult, Spellcaster)
  // bestiary-final-adult-spellcasters2
  bestiarySheetRow('pathfinder-monster-core:sK514S9XUfkNXcy8', 'final_mirage_dragon_adult_spellcaster'), // Mirage Dragon (Adult, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:jHD1bsWWmcUa2e7H', 'final_cinder_dragon_adult_spellcaster'), // Cinder Dragon (Adult, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:c5RzWCW3KsMqvO4h', 'final_empyreal_dragon_adult_spellcaster'), // Empyreal Dragon (Adult, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:ED9YZQYMGHuN5l8E', 'final_fortune_dragon_adult_spellcaster'), // Fortune Dragon (Adult, Spellcaster)
  // bestiary-final-adult-spellcasters3
  bestiarySheetRow('pathfinder-monster-core-2:cYC9lQAUkGrUkn36', 'final_rune_dragon_adult_spellcaster'), // Rune Dragon (Adult, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:hXl3HV5uuCD1KJjU', 'final_diabolic_dragon_adult_spellcaster'), // Diabolic Dragon (Adult, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:XjDWSgWiplmByK3r', 'final_requiem_dragon_adult_spellcaster'), // Requiem Dragon (Adult, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:SCIrzTfzJ9tCSLqL', 'final_requiem_dragon_young_spellcaster'), // Requiem Dragon (Young, Spellcaster)
  // bestiary-final-ancient-spellcasters1
  bestiarySheetRow('pathfinder-monster-core:2QFhhm6cGqqaVlyK', 'final_omen_dragon_ancient_spellcaster'), // Omen Dragon (Ancient, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:Ymk65Vujq2Y5US9r', 'final_whisper_dragon_ancient_spellcaster'), // Whisper Dragon (Ancient, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:C5o3vQKGHhGEsAuV', 'final_conspirator_dragon_ancient_spellcaster'), // Conspirator Dragon (Ancient, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:CZc6eVvRcsVJgjBU', 'final_resurrection_dragon_ancient_spellcaster'), // Resurrection Dragon (Ancient, Spellcaster)
  // bestiary-final-ancient-bikkhasura
  bestiarySheetRow('pathfinder-monster-core-2:wfsRPYfsXIEhNEXd', 'final_despair_dragon_ancient_spellcaster'), // Despair Dragon (Ancient, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:heMHnYShW7TCJCJb', 'final_mirage_dragon_ancient_spellcaster'), // Mirage Dragon (Ancient, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:D5bZbv6KOSyDqEmj', 'final_bikkhasura'), // Bikkhasura
  bestiarySheetRow('pathfinder-monster-core-2:2qrm9biGNJ7r8BNc', 'final_skittering_slayer'), // Skittering Slayer
  // bestiary-titan4-epic-beasts
  bestiarySheetRow('pathfinder-monster-core:mQJL411e9Iz8dJoh', 'titan4_phoenix'), // Phoenix
  bestiarySheetRow('strength-of-thousands-bestiary:0Ve1reLmo36JXnCT', 'titan4_gbahali'), // Gbahali
  bestiarySheetRow('pathfinder-monster-core-2:0pdv7wgjpnDsVIV1', 'titan4_garadasura'), // Garadasura
  // bestiary-titan4-sot-colossi1
  bestiarySheetRow('strength-of-thousands-bestiary:gIixylfr1NtCRdcK', 'titan4_screaming_sulfur'), // Screaming Sulfur
  bestiarySheetRow('strength-of-thousands-bestiary:tvDUeXGTZWKUHr3V', 'titan4_kilia_mwibo'), // Kilia Mwibo
  // bestiary-titan4-sot-colossi2
  bestiarySheetRow('strength-of-thousands-bestiary:tNDYjNXMWk4VoxGm', 'titan4_avatar_of_walkena'), // Avatar Of Walkena
  bestiarySheetRow('strength-of-thousands-bestiary:UOXavVdqiOPyB6xa', 'titan4_red_commander_ant'), // Red Commander Ant
  bestiarySheetRow('strength-of-thousands-bestiary:MAy066x8JPjIRWyW', 'titan4_red_queen'), // Red Queen
  bestiarySheetRow('strength-of-thousands-bestiary:EYAcaqkQajIbvtLB', 'titan4_hivebound_arboreal'), // Hivebound Arboreal
  // bestiary-titan4-sot-apocalypse
  bestiarySheetRow('strength-of-thousands-bestiary:vMy0FZGQnFwgHWtd', 'titan4_apocalypse_ant_swarm'), // Apocalypse Ant Swarm
  bestiarySheetRow('strength-of-thousands-bestiary:1NcuNcLoCg0AaAYO', 'titan4_gluttonworm'), // Gluttonworm
  bestiarySheetRow('strength-of-thousands-bestiary:wz2788pDzWe52BBE', 'titan4_aspect_of_hunger'), // Aspect of Hunger
  // bestiary-titan4-sot-finale
  bestiarySheetRow('strength-of-thousands-bestiary:T4e7jLh98B40c55m', 'titan4_taapundo'), // Ta'apundo
  bestiarySheetRow('strength-of-thousands-bestiary:t5ir38Oait0lziq2', 'titan4_aspect_of_insects'), // Aspect of Insects
  bestiarySheetRow('strength-of-thousands-bestiary:BUzNkswA1EOAtL0z', 'titan4_slana'), // Slana
  bestiarySheetRow('pathfinder-npc-core:ct7EwIepldAqv572', 'titan4_deluded_mob'), // Deluded Mob
  // bestiary-titan4-dragons-sovereign
  bestiarySheetRow('pathfinder-monster-core:CPzquDOPnlHyIoVF', 'titan4_diabolic_dragon_adult'), // Diabolic Dragon (Adult)
  bestiarySheetRow('pathfinder-monster-core-2:aX8XLPYr0wNlDX4h', 'titan4_despair_dragon_adult'), // Despair Dragon (Adult)
  bestiarySheetRow('pathfinder-monster-core:YKMvlKA1AZJlXtz9', 'titan4_augnagar'), // Augnagar
  // bestiary-titan4-ancient-spellcasters1
  bestiarySheetRow('pathfinder-monster-core:ptaN3MY80GiE6PHW', 'titan4_adamantine_dragon_ancient_spellcaster'), // Adamantine Dragon (Ancient, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:osscRiyHUXzfv0yz', 'titan4_empyreal_dragon_ancient_spellcaster'), // Empyreal Dragon (Ancient, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:GdqPoQ2WWnuzEzbu', 'titan4_fortune_dragon_ancient_spellcaster'), // Fortune Dragon (Ancient, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core:6uiRT0sNk6TMQ309', 'titan4_horned_dragon_ancient_spellcaster'), // Horned Dragon (Ancient, Spellcaster)
  // bestiary-titan4-ancient-spellcasters2
  bestiarySheetRow('pathfinder-monster-core:ylhweChE6bNwf7Q2', 'titan4_diabolic_dragon_ancient_spellcaster'), // Diabolic Dragon (Ancient, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:ZpI0J6giV6hacfTw', 'titan4_cinder_dragon_ancient_spellcaster'), // Cinder Dragon (Ancient, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:tyjxoRht7sjiwHnz', 'titan4_rune_dragon_ancient_spellcaster'), // Rune Dragon (Ancient, Spellcaster)
  bestiarySheetRow('pathfinder-monster-core-2:Ec8MUOsVm84nDhaU', 'titan4_coral_dragon_ancient_spellcaster'), // Coral Dragon (Ancient, Spellcaster)
  // bestiary-exp7-npc-civic
  bestiarySheetRow('pathfinder-npc-core:PBb2WprHhEIQE9jN', 'exp7_adept'), // Adept
  bestiarySheetRow('pathfinder-npc-core:UmzCDlvwqNbF9qwH', 'exp7_gnome_philomath'), // Gnome Philomath
  bestiarySheetRow('pathfinder-npc-core:DPSvIsPlVrlx7Q8V', 'exp7_obsessive_researcher'), // Obsessive Researcher
  bestiarySheetRow('pathfinder-npc-core:9p0WMNDYyeW5sqGX', 'exp7_aiuvarin_translator'), // Aiuvarin Translator
  bestiarySheetRow('pathfinder-npc-core:aq5spzk2UZrI0ZwK', 'exp7_drover'), // Drover
  bestiarySheetRow('pathfinder-npc-core:HVUlGw83Hf4YmW0p', 'exp7_political_upstart'), // Political Upstart
  bestiarySheetRow('pathfinder-npc-core:xjJV1G5FBeLV4KPQ', 'exp7_torchbearer'), // Torchbearer
  bestiarySheetRow('pathfinder-npc-core:3m8fkhbaUubLeckt', 'exp7_local_herbalist'), // Local Herbalist
  // bestiary-exp7-npc-trades
  bestiarySheetRow('pathfinder-npc-core:Koz2GhqliCU5sIJl', 'exp7_mechanic'), // Mechanic
  bestiarySheetRow('pathfinder-npc-core:8WFse73d3kgTPbje', 'exp7_orc_agriculturist'), // Orc Agriculturist
  bestiarySheetRow('pathfinder-npc-core:lhhdqML98o90gXqO', 'exp7_construction_worker'), // Construction Worker
  bestiarySheetRow('pathfinder-npc-core:XnfZwf1g4rfan1gY', 'exp7_driver'), // Driver
  bestiarySheetRow('pathfinder-npc-core:0So6avVuyVG7YOfs', 'exp7_smith'), // Smith
  bestiarySheetRow('pathfinder-npc-core:7qpH6PeW97Bjrxox', 'exp7_tonic_merchant'), // Tonic Merchant
  bestiarySheetRow('pathfinder-npc-core:t5H1GbGqLLCU79cd', 'exp7_forlorn_artist'), // Forlorn Artist
  bestiarySheetRow('pathfinder-npc-core:sAurhtXSqv3kPAlJ', 'exp7_mime'), // Mime
  // bestiary-exp7-npc-watch
  bestiarySheetRow('pathfinder-npc-core:fpwpA2JmpbwREa5a', 'exp7_archer_sentry'), // Archer Sentry
  bestiarySheetRow('pathfinder-npc-core:thDJ5N0wUvI1JOa6', 'exp7_watch_officer'), // Watch Officer
  bestiarySheetRow('pathfinder-npc-core:94fOoBeUT8PgTywH', 'exp7_palace_guard'), // Palace Guard
  bestiarySheetRow('pathfinder-npc-core:3Hv0EXBkCOcSOTfp', 'exp7_tidewater_guard'), // Tidewater Guard
  bestiarySheetRow('pathfinder-npc-core:vEdg4AXGWfet1Cgy', 'exp7_captain_of_the_guard'), // Captain Of The Guard
  bestiarySheetRow('pathfinder-npc-core:UcyRCjAUf7mijca0', 'exp7_warden'), // Warden
  bestiarySheetRow('pathfinder-npc-core:bzRxQ0Z317yeCUE5', 'exp7_gendarme'), // Gendarme
  bestiarySheetRow('pathfinder-npc-core:1K6Zl3EGIRZvC3TO', 'exp7_elven_court_guard'), // Elven Court Guard
  // bestiary-exp7-npc-wilds
  bestiarySheetRow('pathfinder-npc-core:XfK0MATlH2WDNhAA', 'exp7_tripkee_scout'), // Tripkee Scout
  bestiarySheetRow('pathfinder-npc-core:FYB0XBshilW7Bszx', 'exp7_tripkee_camoufleur'), // Tripkee Camoufleur
  bestiarySheetRow('pathfinder-npc-core:nDVrJFeatah7dtvy', 'exp7_kobold_trapper'), // Kobold Trapper
  bestiarySheetRow('pathfinder-npc-core:m7UKHHTw1WpDCfsL', 'exp7_kobold_egg_guardian'), // Kobold Egg Guardian
  bestiarySheetRow('pathfinder-npc-core:mYbZJQPzpXx9DfIq', 'exp7_kobold_earth_diver'), // Kobold Earth Diver
  bestiarySheetRow('pathfinder-npc-core:Vi0Ydmt5JGqjWhpA', 'exp7_goblin_scavenger'), // Goblin Scavenger
  bestiarySheetRow('pathfinder-npc-core:yr7kC9piMmRKrSop', 'exp7_big_boss_goblin'), // Big Boss Goblin
  bestiarySheetRow('pathfinder-npc-core:hXcBMFGA45ES01Lb', 'exp7_orc_gamekeeper'), // Orc Gamekeeper
  // bestiary-exp7-npc-specialists
  bestiarySheetRow('pathfinder-npc-core:TXu9W2jQezwQNT5k', 'exp7_gnome_daredevil'), // Gnome Daredevil
  bestiarySheetRow('pathfinder-npc-core:V2wfIJdGvD4mQ1pU', 'exp7_gnome_conservationist'), // Gnome Conservationist
  bestiarySheetRow('pathfinder-npc-core:AxB7Sh2Bbt9AcDPp', 'exp7_catfolk_name_collector'), // Catfolk Name Collector
  bestiarySheetRow('pathfinder-npc-core:9EzCOBw3rMsyfr5Q', 'exp7_halfling_yarnspinner'), // Halfling Yarnspinner
  bestiarySheetRow('pathfinder-npc-core:cNXg1uiwM9Dafdko', 'exp7_iruxi_masked_mummer'), // Iruxi Masked Mummer
  bestiarySheetRow('pathfinder-npc-core:msItO7UjfQfWe9nZ', 'exp7_dromaar_lorekeeper'), // Dromaar Lorekeeper
  bestiarySheetRow('pathfinder-npc-core:O0n4NLOuY3ZkEKbF', 'exp7_hobgoblin_spellbreaker'), // Hobgoblin Spellbreaker
  bestiarySheetRow('pathfinder-npc-core:PoH1pKba7YEqgWVn', 'exp7_hobgoblin_vanguard'), // Hobgoblin Vanguard
  // bestiary-exp7-npc-adventurers
  bestiarySheetRow('pathfinder-npc-core:eF87AWFclYpu1cgD', 'exp7_beast_tamer'), // Beast Tamer
  bestiarySheetRow('pathfinder-npc-core:dNATu2RQLFYY3hYn', 'exp7_bounty_hunter'), // Bounty Hunter
  bestiarySheetRow('pathfinder-npc-core:mkyMSRTbDV4lho2o', 'exp7_pack_leader'), // Pack Leader
  bestiarySheetRow('pathfinder-npc-core:OuMZr5YNGlMY9SVb', 'exp7_castaway'), // Castaway
  bestiarySheetRow('pathfinder-npc-core:iJSCvkA3XQgO8GjG', 'exp7_subaquatic_marauder'), // Subaquatic Marauder
  bestiarySheetRow('pathfinder-npc-core:UTDcZPzjM6D26MZK', 'exp7_ocean_nomad'), // Ocean Nomad
  bestiarySheetRow('pathfinder-npc-core:RQTIsAmhiMkfcgsb', 'exp7_gamekeeper'), // Gamekeeper
  bestiarySheetRow('pathfinder-npc-core:mD4gjp3Yus8TXGUs', 'exp7_mountain_guardian'), // Mountain Guardian
  // bestiary-exp7-npc-high-tier
  bestiarySheetRow('pathfinder-npc-core:EiRyw8CAoZoEZVbt', 'exp7_tournament_combatant'), // Tournament Combatant
  bestiarySheetRow('pathfinder-npc-core:FTqAUF89sIKC0qPm', 'exp7_dedicated_druid'), // Dedicated Druid
  bestiarySheetRow('pathfinder-npc-core:MxcprNbX7hcpAU8p', 'exp7_departmental_chair'), // Departmental Chair
  bestiarySheetRow('pathfinder-npc-core:fh7fcZjLGqih2m9J', 'exp7_therapeutic_healer'), // Therapeutic Healer
  bestiarySheetRow('pathfinder-npc-core:2hBS767YPGZwXeiP', 'exp7_mixed_martial_artist'), // Mixed Martial Artist
  bestiarySheetRow('pathfinder-npc-core:gIjhrY21iwTApvXT', 'exp7_woolly_wrangler'), // Woolly Wrangler
  bestiarySheetRow('pathfinder-npc-core:atFtrrjwkTiFm6hJ', 'exp7_tree_singer'), // Tree Singer
  bestiarySheetRow('pathfinder-npc-core:02hCP1sCfUXXjW5B', 'exp7_peerless_healer'), // Peerless Healer
  // bestiary-exp7-npc-mystics-champions
  bestiarySheetRow('pathfinder-npc-core:mbuHsZrLEieLEES0', 'exp7_prophet'), // Prophet
  bestiarySheetRow('pathfinder-npc-core:gJDjwGcTryITVTTo', 'exp7_sibyl'), // Sibyl
  bestiarySheetRow('pathfinder-npc-core:7A0foSLz3KU3G4jL', 'exp7_exuberant_apprentice'), // Exuberant Apprentice
  bestiarySheetRow('pathfinder-npc-core:t3z2RrO7pirntByc', 'exp7_razzle_dazzler'), // Razzle Dazzler
  bestiarySheetRow('pathfinder-npc-core:SHQHNG2o1T172Qm4', 'exp7_rocketeer'), // Rocketeer
  bestiarySheetRow('pathfinder-npc-core:ow76NqtsZUhZMf9f', 'exp7_gunwitch'), // Gunwitch
  bestiarySheetRow('pathfinder-npc-core:ADbAoVOiHrRFYtkW', 'exp7_god_caller'), // God Caller
  bestiarySheetRow('pathfinder-npc-core:RT4du8iTXLoCgBnm', 'exp7_juggernaut'), // Juggernaut
  // bestiary-exp7-sot-early
  bestiarySheetRow('strength-of-thousands-bestiary:c3vJuzMqHptfpi1d', 'exp7_binji'), // Binji
  bestiarySheetRow('strength-of-thousands-bestiary:eKKp33z9z6U8alo9', 'exp7_khefak_scuttler'), // Khefak Scuttler
  bestiarySheetRow('strength-of-thousands-bestiary:pJiD1DAiCFdVvnys', 'exp7_giant_worker_bee'), // Giant Worker Bee
  bestiarySheetRow('strength-of-thousands-bestiary:U6LMDSZqlzAap72K', 'exp7_giant_mining_bee'), // Giant Mining Bee
  bestiarySheetRow('strength-of-thousands-bestiary:NufNRseaGG62SrjR', 'exp7_sicklehand_construct'), // Sicklehand Construct
  bestiarySheetRow('strength-of-thousands-bestiary:zy69GWkQ4xS5y5O3', 'exp7_anadi_seeker'), // Anadi Seeker
  bestiarySheetRow('strength-of-thousands-bestiary:no9k3lpGXgF3uzUV', 'exp7_anadi_lurker'), // Anadi Lurker
  bestiarySheetRow('strength-of-thousands-bestiary:0Gnj7jlSf4WLY0lA', 'exp7_anadi_fateweaver'), // Anadi Fateweaver
  // bestiary-exp7-sot-mwangi
  bestiarySheetRow('strength-of-thousands-bestiary:MtaFBwBwpvoTC1PH', 'exp7_formian_worker'), // Formian Worker
  bestiarySheetRow('strength-of-thousands-bestiary:wCmTtkeVjPILP7Vl', 'exp7_ikeshti_brood_minder'), // Ikeshti Brood-Minder
  bestiarySheetRow('strength-of-thousands-bestiary:caSI33WvJJlF6qpb', 'exp7_thasteron_khefak'), // Thasteron Khefak
  bestiarySheetRow('strength-of-thousands-bestiary:QkT3Yr6mdnhVNJE8', 'exp7_umbo'), // Umbo
  bestiarySheetRow('strength-of-thousands-bestiary:OC9ttUM3xalAJWSM', 'exp7_damibwa'), // Damibwa
  bestiarySheetRow('strength-of-thousands-bestiary:ErJQcWKeBm1aZ7Np', 'exp7_grippli_skirmisher'), // Grippli Skirmisher
  bestiarySheetRow('strength-of-thousands-bestiary:M2YAGc36xzy8SAL7', 'exp7_grippli_jinxer'), // Grippli Jinxer
  bestiarySheetRow('strength-of-thousands-bestiary:JajzgeWF1H0Ks6ON', 'exp7_i_iko_dragon'), // I'iko Dragon
  // bestiary-exp7-sot-temple
  bestiarySheetRow('strength-of-thousands-bestiary:vVjsaFfYREz7bflO', 'exp7_serpentfolk_granitescale'), // Serpentfolk Granitescale
  bestiarySheetRow('strength-of-thousands-bestiary:WMeRC4WHogtHXnGG', 'exp7_serpentfolk_venom_caller'), // Serpentfolk Venom Caller
  bestiarySheetRow('strength-of-thousands-bestiary:X1uJ0zSQ8TdHpBS5', 'exp7_boggard_hunter'), // Boggard Hunter
  bestiarySheetRow('strength-of-thousands-bestiary:xJPpzTfTABmT5C4i', 'exp7_golgopo'), // Golgopo
  bestiarySheetRow('strength-of-thousands-bestiary:uO8X1xEciIBuiL1C', 'exp7_old_thrasher'), // Old Thrasher
  bestiarySheetRow('strength-of-thousands-bestiary:QMCaqMDvOrmLftM6', 'exp7_bog_mummy_amalgamation'), // Bog Mummy Amalgamation
  bestiarySheetRow('strength-of-thousands-bestiary:aQH62hiGUoOscc4i', 'exp7_reborn_sun_hunter'), // Reborn Sun Hunter
  bestiarySheetRow('strength-of-thousands-bestiary:1GNNvFjOH3mlJiRF', 'exp7_reborn_sun_mage'), // Reborn Sun Mage
  // bestiary-exp7-sot-high
  bestiarySheetRow('strength-of-thousands-bestiary:jiCmtwIhbVrG9dB5', 'exp7_contemplative_meditant'), // Contemplative Meditant
  bestiarySheetRow('strength-of-thousands-bestiary:0WFxanYfGdS7DSEK', 'exp7_contemplative_mentor'), // Contemplative Mentor
  bestiarySheetRow('strength-of-thousands-bestiary:jDNrRPE2hTOssJcl', 'exp7_red_guard_ant'), // Red Guard Ant
  bestiarySheetRow('strength-of-thousands-bestiary:ju9lwJqoqLLPJswc', 'exp7_alate_ant'), // Alate Ant
  bestiarySheetRow('strength-of-thousands-bestiary:i3xyq1muByR02dqa', 'exp7_formian_queen'), // Formian Queen
  bestiarySheetRow('strength-of-thousands-bestiary:hVBzcyoDCdTCM4E6', 'exp7_shobhad_enforcer'), // Shobhad Enforcer
  bestiarySheetRow('strength-of-thousands-bestiary:ryvb9GPRLh3Qz3xZ', 'exp7_lignified_adamantine_golem'), // Lignified Adamantine Golem
  bestiarySheetRow('strength-of-thousands-bestiary:oy6o6rJbmpduNyvA', 'exp7_ravager_of_tindalos'), // Ravager Of Tindalos
  // bestiary-titan2-troops-civic
  bestiarySheetRow('pathfinder-npc-core:Tz3i25jdW5XZanxZ', 'titan2_conscript_squad'), // Conscript Squad
  bestiarySheetRow('pathfinder-npc-core:jAdRgBHut1h1et10', 'titan2_city_guard_squadron'), // City Guard Squadron
  bestiarySheetRow('pathfinder-npc-core:iYGdNF9BarBiJUJJ', 'titan2_line_infantry'), // Line Infantry
  bestiarySheetRow('pathfinder-npc-core:7AQj3Tbx5O2mlwgS', 'titan2_arrester_squadron'), // Arrester Squadron
  // bestiary-titan2-troops-warband
  bestiarySheetRow('pathfinder-npc-core:oizqaHsnhlKbL7ZO', 'titan2_goblin_get_gang'), // Goblin Get Gang
  bestiarySheetRow('pathfinder-npc-core:GZxDz6PKbHs9f2WN', 'titan2_hobgoblin_battalion'), // Hobgoblin Battalion
  bestiarySheetRow('pathfinder-npc-core:C8Bo22NBYGoj9Fwd', 'titan2_orc_skullcrushers'), // Orc Skullcrushers
  bestiarySheetRow('pathfinder-npc-core:xnHaTClGCleGFoLP', 'titan2_dwarf_battalion'), // Dwarf Battalion
  // bestiary-titan2-troops-cavalry-rogues
  bestiarySheetRow('pathfinder-npc-core:Iax22298eQbIhIQK', 'titan2_heavy_cavalry'), // Heavy Cavalry
  bestiarySheetRow('pathfinder-npc-core:02AGznZTv5jjcnOg', 'titan2_hellknight_cavalry_brigade'), // Hellknight Cavalry Brigade
  bestiarySheetRow('pathfinder-npc-core:sEbc0YrpxVZ9kn1W', 'titan2_bandit_gang'), // Bandit Gang
  bestiarySheetRow('pathfinder-npc-core:nN1fOQT8FDgbmQdx', 'titan2_mercenary_band'), // Mercenary Band
  // bestiary-titan2-troops-mystic-undead
  bestiarySheetRow('pathfinder-npc-core:4gz263pSwpuyZQ6O', 'titan2_watchmage_squadron'), // Watchmage Squadron
  bestiarySheetRow('pathfinder-monster-core-2:WQYzPF4cN4msA8lw', 'titan2_shambler_troop'), // Shambler Troop
  bestiarySheetRow('pathfinder-monster-core-2:8ODfZdicnvx4iVjm', 'titan2_ghostly_mob'), // Ghostly Mob
  bestiarySheetRow('pathfinder-npc-core:1GaKFngjw3Fp93CV', 'titan2_corn_leshy_throng'), // Corn Leshy Throng
  // bestiary-titan2-ancient-dragons
  bestiarySheetRow('pathfinder-monster-core:DZoKH4IXR4zeNxoa', 'titan2_horned_dragon_ancient'), // Horned Dragon (Ancient)
  bestiarySheetRow('pathfinder-monster-core:KdUMMd6ol83JpP62', 'titan2_adamantine_dragon_ancient'), // Adamantine Dragon (Ancient)
  bestiarySheetRow('pathfinder-monster-core:mRtBMD6vmFEdlgzA', 'titan2_empyreal_dragon_ancient'), // Empyreal Dragon (Ancient)
  bestiarySheetRow('pathfinder-monster-core:dbElCgziDp8ysxqR', 'titan2_fortune_dragon_ancient'), // Fortune Dragon (Ancient)
  // bestiary-titan2-dark-dragons
  bestiarySheetRow('pathfinder-monster-core-2:5aLSif13KCcvnuLO', 'titan2_despair_dragon_ancient'), // Despair Dragon (Ancient)
  bestiarySheetRow('pathfinder-monster-core-2:VK5OKW5viAEWQVzU', 'titan2_rune_dragon_ancient'), // Rune Dragon (Ancient)
  bestiarySheetRow('pathfinder-monster-core:mz7ZO0g4begL6EGH', 'titan2_diabolic_dragon_ancient'), // Diabolic Dragon (Ancient)
  bestiarySheetRow('pathfinder-monster-core-2:ct5z8lpPOFlOTkMz', 'titan2_requiem_dragon_ancient'), // Requiem Dragon (Ancient)
  // bestiary-titan2-mythic-titans
  bestiarySheetRow('pathfinder-monster-core-2:synED0IrMbFHimtc', 'titan2_elysian_titan'), // Elysian Titan
  bestiarySheetRow('pathfinder-monster-core-2:Ww4WnWmMJcfqZlCX', 'titan2_thanatotic_titan'), // Thanatotic Titan
  bestiarySheetRow('pathfinder-monster-core-2:TWr3kyBo1FhAX2oH', 'titan2_hekatonkheires_titan'), // Hekatonkheires Titan
  bestiarySheetRow('pathfinder-monster-core:k0HUy6WdbZUNfG8X', 'titan2_tarn_linnorm'), // Tarn Linnorm
  // bestiary-titan2-colossi-behemoths
  bestiarySheetRow('pathfinder-monster-core:0H54u83vZ1w3xHcD', 'titan2_tor_linnorm'), // Tor Linnorm
  bestiarySheetRow('pathfinder-monster-core:3IPLvfez8DzwwNqm', 'titan2_terotricus'), // Terotricus
  bestiarySheetRow('pathfinder-monster-core-2:ZCoLuOCfhO3DAeSv', 'titan2_dibrasgorth'), // Dibrasgorth
  bestiarySheetRow('pathfinder-monster-core-2:XVEpt8dz9fMBXROb', 'titan2_volnagur'), // Volnagur
  // bestiary-titan3-troops-final
  bestiarySheetRow('pathfinder-npc-core:9mNCRx22F1RQDmFq', 'titan3_bill_band'), // Bill-Band
  bestiarySheetRow('pathfinder-monster-core-2:UJxwbvJ4CvGDyNYA', 'titan3_velociraptor_pack'), // Velociraptor Pack
  bestiarySheetRow('pathfinder-npc-core:IYEVUYP6fXJCleTQ', 'titan3_woodland_scouts'), // Woodland Scouts
  bestiarySheetRow('strength-of-thousands-bestiary:mcoOsewoxkLKY5vD', 'titan3_sun_warrior_brigade'), // Sun Warrior Brigade
  // bestiary-titan3-troops-sot
  bestiarySheetRow('strength-of-thousands-bestiary:1kr9leAaxUEsE69J', 'titan3_gold_defender_garrison'), // Gold Defender Garrison
  bestiarySheetRow('strength-of-thousands-bestiary:5tqXmxNn2WgtZgV4', 'titan3_soul_swarm'), // Soul Swarm
  bestiarySheetRow('strength-of-thousands-bestiary:BkBwYuqaYBbIsp1b', 'titan3_clockwork_clock_tower'), // Clockwork Clock Tower
  bestiarySheetRow('strength-of-thousands-bestiary:q6PegBHxW3orhjyw', 'titan3_ironclad_annihilator_beetle'), // Ironclad Annihilator Beetle
  // bestiary-titan3-huge-dinosaurs-beasts
  bestiarySheetRow('pathfinder-monster-core:3zqVFz4FfRYv5Sgy', 'titan3_hadrosaurid'), // Hadrosaurid
  bestiarySheetRow('pathfinder-monster-core-2:8G5IWZdj7LG4WHPv', 'titan3_iguanodon'), // Iguanodon
  bestiarySheetRow('pathfinder-monster-core:qYw2ToefDK5Vrwgu', 'titan3_ankhrav_hive_mother'), // Ankhrav Hive Mother
  bestiarySheetRow('pathfinder-monster-core:wvP8zBmI0PDO1Uq2', 'titan3_giant_hippocampus'), // Giant Hippocampus
  // bestiary-titan3-huge-monsters
  bestiarySheetRow('pathfinder-monster-core-2:yUzeqpglgpcn34Yc', 'titan3_praskith'), // Praskith
  bestiarySheetRow('pathfinder-monster-core:9qlccWxGFcQmgL3h', 'titan3_doldrums_heap'), // Doldrums Heap
  bestiarySheetRow('pathfinder-monster-core-2:H9P2QB311Qi5IwUo', 'titan3_khravgodon'), // Khravgodon
  bestiarySheetRow('pathfinder-monster-core-2:TQtISRsI3FI2ddBR', 'titan3_mobogo'), // Mobogo
  // bestiary-titan3-huge-giants-topiary
  bestiarySheetRow('pathfinder-monster-core-2:ogW5nGL2kXGqVwzm', 'titan3_hippopotamus_topiary'), // Hippopotamus Topiary
  bestiarySheetRow('pathfinder-monster-core-2:JMegWvgrPVElJYDW', 'titan3_argorth'), // Argorth
  bestiarySheetRow('pathfinder-monster-core:Ao8hNYvOeo2HbJ5p', 'titan3_quai_dau_to'), // Quai Dau To
  bestiarySheetRow('pathfinder-monster-core:702acAJ1OPRBjcni', 'titan3_grikkitog'), // Grikkitog
  // bestiary-titan3-adult-dragons
  bestiarySheetRow('pathfinder-monster-core-2:5upnh1nfYmbEjAGK', 'titan3_coral_dragon_adult'), // Coral Dragon (Adult)
  bestiarySheetRow('pathfinder-monster-core:ioi5L2CAM6q9aWKJ', 'titan3_horned_dragon_adult'), // Horned Dragon (Adult)
  bestiarySheetRow('pathfinder-monster-core:hybmXlTxljL9L1dW', 'titan3_adamantine_dragon_adult'), // Adamantine Dragon (Adult)
  bestiarySheetRow('pathfinder-monster-core:Cq9Cg5dZ3I3cWXXR', 'titan3_mirage_dragon_adult'), // Mirage Dragon (Adult)
  // bestiary-titan3-adult-dragons2
  bestiarySheetRow('pathfinder-monster-core:i6gxQwKAPhOQZPgs', 'titan3_empyreal_dragon_adult'), // Empyreal Dragon (Adult)
  bestiarySheetRow('pathfinder-monster-core:TdhUDXvkKBctIpH8', 'titan3_fortune_dragon_adult'), // Fortune Dragon (Adult)
  bestiarySheetRow('pathfinder-monster-core-2:XOmx4kDjRW47dc9Z', 'titan3_whisper_dragon_ancient'), // Whisper Dragon (Ancient)
  bestiarySheetRow('pathfinder-monster-core-2:ahSJaAKNhPGcVOgr', 'titan3_resurrection_dragon_ancient'), // Resurrection Dragon (Ancient)
  // bestiary-titan3-epic-colossi
  bestiarySheetRow('pathfinder-monster-core:GmKNb1UIjAkTMDOt', 'titan3_giylea'), // Giylea
  bestiarySheetRow('pathfinder-bestiary-2:xfcFXLbadD3KdlHW', 'titan3_lerritan'), // Lerritan
  bestiarySheetRow('pathfinder-monster-core-2:yRZhGvSBQSShp9HF', 'titan3_sorvuth_ka'), // Sorvuth-Ka
  bestiarySheetRow('strength-of-thousands-bestiary:Cj0ra2zasTZCBRjJ', 'titan3_dimari_diji'), // Dimari-Diji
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
