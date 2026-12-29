import type { CampaignActPlan, KnownNpcRecord, WorldFlagMetadata } from '../../../types/pf2e';
import type {
  AdventurePathEquivalenceRecord,
  AdventurePathModule,
  AdventurePathSubsystem,
} from '../../../lib/campaigns/apFramework/types';
import {
  ASHES_ACTS2TO4_ENCOUNTERS,
  ASHES_ACTS2TO4_HAZARDS,
  ASHES_ACTS2TO4_LOOT_CATALOG,
} from './encountersActs2to4';
import {
  ASHES_ACTS5TO7_ENCOUNTERS,
  ASHES_ACTS5TO7_HAZARDS,
  ASHES_ACTS5TO7_LOOT_CATALOG,
} from './encountersActs5to7';
import {
  ASHES_ACT1_ENCOUNTERS,
  ASHES_ACT1_HAZARDS,
  ASHES_ACT1_LOOT_CATALOG,
} from './mapsAndEncounters';
import {
  ASHES_BACKDROP_URIS,
  resolveAshesNpcPortraitUri,
} from './artMetadata';
import { adjustAshesEncounter } from './encounterConsequences';
import { ASHES_ACT1_EXPANDED_ENCOUNTERS } from './encountersAct1Expanded';
import { ASHES_ACTS2TO3_EXPANDED_ENCOUNTERS } from './encountersActs2to3Expanded';
import { ASHES_ACT4_EXPANDED_ENCOUNTERS } from './encountersAct4Expanded';
import { ASHES_ACTS5TO7_EXPANDED_ENCOUNTERS } from './encountersActs5to7Expanded';
import { ASHES_ACT1_SESSIONS } from './sessionsAct1';
import { ASHES_ACT2_SESSIONS } from './sessionsAct2';
import { ASHES_ACT3_SESSIONS } from './sessionsAct3';
import { ASHES_ACT4_SESSIONS } from './sessionsAct4';
import { ASHES_ACT5_SESSIONS } from './sessionsAct5';
import { ASHES_ACTS6TO7_SESSIONS } from './sessionsAct6to7';
import {
  bastionVigilanceSubsystem,
  createInitialAshesState,
  crusaderRelicSubsystem,
  isValidAshesState,
} from './subsystems';
import type { AshesApState } from './types';

export const ASHES_CAMPAIGN_ID = 'ashes-of-the-whispering-tyrant';

const ASHES_ROADMAP: readonly CampaignActPlan[] = [
  {
    actNumber: 1,
    title: 'Act I · The Ash-Line Watch',
    levelBand: 'Levels 1–4',
    region: 'Southern Ustalav & Lantern Watch',
    summary:
      'Muster at the battered chapel-keep of Lantern Watch, bond dormant Lastwall keepsakes, defend the Tamrivena salt-line, claim Sallowfield’s first consecration site, parley with Shudderwood wolves, and unmask Brother Corvus Vael inside Sallowfield Abbey.',
    chapters: [
      {
        chapterNumber: 0,
        sessionNumber: 0,
        title: 'Muster at Lantern Watch',
        levelRange: { min: 1, max: 1 },
        region: 'Ustalav Border · Lantern Watch Chapel-Keep',
        ventureCaptain: 'Ser Halden Kerr',
        premise:
          'Review campaign tone and content advisories, inherit a dormant Lastwall crusader keepsake, and clear a lone mist-bound skeleton breaching the salt-line to reach Level 2.',
        continuityHooks: ['ashes_relic_keepsake_inherited', 'ashes_s0_skirmish_won'],
      },
      {
        chapterNumber: 1,
        sessionNumber: 1,
        title: 'The Salt-Cart from Tamrivena',
        levelRange: { min: 2, max: 2 },
        region: 'Southern Ustalav · Tamrivena Crossroads',
        ventureCaptain: 'Ser Halden Kerr',
        premise:
          'Escort an overdue Pharasmin consecrated-salt wagon through fog-bound crossroads, break a ghoul and shambler ambush, and trace Whispering Way bone-markers toward Sallowfield.',
        continuityHooks: ['ashes_salt_convoy_saved', 'ashes_bone_markers_found'],
      },
      {
        chapterNumber: 2,
        sessionNumber: 2,
        title: 'Bells of Sallowfield Parish',
        levelRange: { min: 2, max: 2 },
        region: 'Southern Ustalav · Sallowfield Hamlet & Charnel Crypt',
        ventureCaptain: 'Warden-Confessor Mirela Vance',
        premise:
          'Win over fearful parish elders via PF2e Influence, descend beneath the village chapel, neutralize spore mold, and purify Consecration Site 1.',
        continuityHooks: ['ashes_sallowfield_allied', 'ashes_consecration_site_1'],
      },
      {
        chapterNumber: 3,
        sessionNumber: 3,
        title: 'The Silver-Scarred Pack',
        levelRange: { min: 3, max: 3 },
        region: 'Southern Shudderwood · Mist-Pine Glade',
        ventureCaptain: 'Ser Halden Kerr',
        premise:
          'Track a stolen Lastwall banner-case into Shudderwood, disarm cultist snares, broker a moonlit truce with Werewolf Alpha Varek, and shatter the soul-trappers’ totems.',
        continuityHooks: ['ashes_shudderwood_truce', 'ashes_s3_clearing_won'],
      },
      {
        chapterNumber: 4,
        sessionNumber: 4,
        title: 'Confession of the False Pharasmin',
        levelRange: { min: 4, max: 4 },
        region: 'Southern Ustalav · Sallowfield Hilltop Abbey',
        ventureCaptain: 'Ser Halden Kerr & Warden-Confessor Mirela',
        premise:
          'Bypass the Desecrated Nave Ward, unmask Brother Corvus Vael before his pulsing alabaster conduit, shatter the reliquary siphon, and claim the Lepidstadt ledger.',
        continuityHooks: ['ashes_conduit_shattered', 'ashes_corvus_defeated'],
      },
    ],
  },
  {
    actNumber: 2,
    title: 'Act II · Counties of Lantern & Fog',
    levelBand: 'Levels 5–7',
    region: 'Lepidstadt, Caliphas & Carrion Hill',
    summary:
      'Follow Corvus’s ledger into Ustalavic county politics, disrupt a daemon-backed reliquary auction in Lepidstadt, expose Countess Evelina’s vampire court, and purge the Carrion Hill flesh-grafting ossuary.',
    chapters: [
      {
        chapterNumber: 5,
        sessionNumber: 5,
        title: 'The Lepidstadt Reliquary Auction',
        levelRange: { min: 5, max: 5 },
        region: 'Lepidstadt · University & Palatine Halls',
        ventureCaptain: 'Lady Ilona Dracov',
        premise:
          'Navigate academic skeptics and Palatine Council factions to keep three sealed Lastwall skull-caskets out of a Venedaemon broker’s hands.',
        continuityHooks: ['ashes_lepidstadt_charter'],
      },
      {
        chapterNumber: 6,
        sessionNumber: 6,
        title: 'The Lantern-Maker’s Debt',
        levelRange: { min: 5, max: 5 },
        region: 'Caliphas Outskirts · Silver-Glass Foundry',
        ventureCaptain: 'Tomas "Cinder" Vane',
        premise:
          'Clear a poltergeist-haunted glassworks to craft consecrated silver-glass lanterns for Lantern Watch’s ramparts.',
        continuityHooks: ['ashes_upgrade_silvered_lanterns'],
      },
      {
        chapterNumber: 7,
        sessionNumber: 7,
        title: 'Sanguine Ledger of Countess Evelina',
        levelRange: { min: 6, max: 6 },
        region: 'Caliphas · Candlelit Estate Tribunal',
        ventureCaptain: 'Lady Ilona Dracov',
        premise:
          'Expose an aristocratic vampire court laundering stolen Lastwall reliquaries to purchase safe passage from the Whispering Way.',
        continuityHooks: ['ashes_vampire_court_broken'],
      },
      {
        chapterNumber: 8,
        sessionNumber: 8,
        title: 'The Carrion Hill Ossuary',
        levelRange: { min: 7, max: 7 },
        region: 'Central Ustalav · Carrion Hill',
        ventureCaptain: 'Warden-Confessor Mirela Vance',
        premise:
          'Descend beneath Carrion Hill to destroy a flesh-grafting manufactory, free kidnapped Lastwall smiths, and purify Consecration Site 2.',
        continuityHooks: ['ashes_consecration_site_2'],
      },
    ],
  },
  {
    actNumber: 3,
    title: 'Act III · The Broken Crusader Road',
    levelBand: 'Levels 8–10',
    region: 'Eastern Gravelands & Fallen Keep Approaches',
    summary:
      'Cross the border cairns into the Gravelands, link supply lines with Nirmathas, raid a buried command archive for Radiant Fire blueprints, and shatter Graveknight Sir Malrik’s cursed armor-anchor.',
    chapters: [
      {
        chapterNumber: 9,
        sessionNumber: 9,
        title: 'Crossing the Ash-Mark',
        levelRange: { min: 8, max: 8 },
        region: 'Eastern Gravelands · Old Crusader Road',
        ventureCaptain: 'Ser Halden Kerr',
        premise:
          'Lead a consecrated supply column past the border cairns and purge a Greater Herexen’s desecrated roadside abbey.',
        continuityHooks: ['ashes_gravelands_foothold'],
      },
      {
        chapterNumber: 10,
        sessionNumber: 10,
        title: 'The Pestilent Ferry',
        levelRange: { min: 9, max: 9 },
        region: 'Fangwood River Ford',
        ventureCaptain: 'Ser Halden Kerr',
        premise:
          'Break a Leukodaemon blockade choking the river crossing so Nirmathi rangers can link relief caravans to Lantern Watch.',
        continuityHooks: ['ashes_relic_tier_l9'],
      },
      {
        chapterNumber: 11,
        sessionNumber: 11,
        title: 'Archive of the Sanguine Ledger',
        levelRange: { min: 9, max: 9 },
        region: 'Gravelands · Buried Ozem Command Vault',
        ventureCaptain: 'Warden-Confessor Mirela Vance',
        premise:
          'Infiltrate a half-buried Lastwall command vault claimed by a Vampire Mastermind and recover original Radiant Fire containment blueprints.',
        continuityHooks: ['ashes_containment_blueprints_found'],
      },
      {
        chapterNumber: 12,
        sessionNumber: 12,
        title: 'Sir Malrik the Cinder-Sworn',
        levelRange: { min: 10, max: 10 },
        region: 'Broken Stone Bridge to Vigil',
        ventureCaptain: 'Ser Halden Kerr',
        premise:
          'Defeat fallen Lastwall Graveknight Sir Malrik on the ruined bridge approach, unmake his cursed armor-anchor, and purify Consecration Site 3.',
        continuityHooks: ['ashes_consecration_site_3'],
      },
    ],
  },
  {
    actNumber: 4,
    title: 'Act IV · Choirs of the Shattered Wall',
    levelBand: 'Levels 11–13',
    region: 'Ruins of Vigil & Fangwood Perimeter',
    summary:
      'Advance into the blasted wards of ruined Vigil, recover the cathedral soul-bell, dismantle Whispering Way Lich Magister Vorath’s phylactery vault, and break the Vigil Wall-Breaker colossus.',
    chapters: [
      {
        chapterNumber: 13,
        sessionNumber: 13,
        title: 'Street of Broken Banners',
        levelRange: { min: 11, max: 11 },
        region: 'Ruins of Vigil · Outer Wards',
        ventureCaptain: 'Ser Halden Kerr',
        premise:
          'Break Skeleton Infantry troops and a Rancorous Priesthood performing an inverted consecration along Vigil’s shattered ramparts.',
        continuityHooks: ['ashes_vigil_outer_wall_held'],
      },
      {
        chapterNumber: 14,
        sessionNumber: 14,
        title: 'The Unquiet Bell-Tower',
        levelRange: { min: 12, max: 12 },
        region: 'Ruins of Vigil · Cathedral Belfry',
        ventureCaptain: 'Warden-Confessor Mirela Vance',
        premise:
          'Recover Vigil’s lost soul-bell before a Meladaemon warband starves out trapped Pharasmin archivists.',
        continuityHooks: ['ashes_vigil_bell_restored'],
      },
      {
        chapterNumber: 15,
        sessionNumber: 15,
        title: 'Magister Vorath’s Phylactery Vault',
        levelRange: { min: 12, max: 12 },
        region: 'Ruins of Vigil · Undercroft Vault',
        ventureCaptain: 'Warden-Confessor Mirela Vance',
        premise:
          'Outwit and destroy Whispering Way Lich Magister Vorath to sever his Ustalav-to-Vigil beacon-shard network.',
        continuityHooks: ['ashes_vorath_destroyed'],
      },
      {
        chapterNumber: 16,
        sessionNumber: 16,
        title: 'The Vigil Wall-Breaker',
        levelRange: { min: 13, max: 13 },
        region: 'Ruins of Vigil · Consecrated Forward Camp',
        ventureCaptain: 'Ser Halden Kerr',
        premise:
          'Hold the newly consecrated forward camp against a Skeletal Titan as the cabal relocates its master conduit to the Isle of Terror.',
        continuityHooks: ['ashes_titan_felled'],
      },
    ],
  },
  {
    actNumber: 5,
    title: 'Act V · Crossing the Ashen Mere',
    levelBand: 'Levels 14–16',
    region: 'Lake Encarthan & Isle of Terror',
    summary:
      'Sail with the allied flotilla across misty Lake Encarthan, break the undead blockade, purify the possessed Iomedaean sea-beacon, and shatter the Isle of Terror’s soul-distillery.',
    chapters: [
      {
        chapterNumber: 17,
        sessionNumber: 17,
        title: 'Black Sails on Encarthan',
        levelRange: { min: 14, max: 14 },
        region: 'Lake Encarthan · Allied Flotilla Decks',
        ventureCaptain: 'Ser Halden Kerr',
        premise:
          'Fight across lashed barges against a Graveknight Warmaster and Ravener Husk to secure landfall on the Isle of Terror.',
        continuityHooks: ['ashes_isle_landfall'],
      },
      {
        chapterNumber: 18,
        sessionNumber: 18,
        title: 'The Possessed Lighthouse',
        levelRange: { min: 15, max: 15 },
        region: 'Isle of Terror · Storm-Blasted Sea-Beacon',
        ventureCaptain: 'Warden-Confessor Mirela Vance',
        premise:
          'Purge a Dybbuk from the ancient Iomedaean lighthouse to establish Consecration Site 4 and guide relief ships through necrotic fog.',
        continuityHooks: ['ashes_consecration_site_4'],
      },
      {
        chapterNumber: 19,
        sessionNumber: 19,
        title: 'The Mass-Grave Siege',
        levelRange: { min: 16, max: 16 },
        region: 'Isle of Terror · Soul-Distillery',
        ventureCaptain: 'Ser Halden Kerr',
        premise:
          'Destroy the Astradaemon warder and Warsworn amalgam feeding Gallowspire’s ocean-side soul conduit.',
        continuityHooks: ['ashes_isle_distillery_shattered'],
      },
    ],
  },
  {
    actNumber: 6,
    title: 'Act VI · The Outer Seals of Gallowspire',
    levelBand: 'Levels 17–19',
    region: 'Adorak & Gallowspire Perimeter',
    summary:
      'Rally every surviving border faction at the Grand Consecration Camp, silence the Wailing Saint of Adorak, reclaim stolen hero-reliquaries, and storm Gallowspire’s terraced ramparts.',
    chapters: [
      {
        chapterNumber: 20,
        sessionNumber: 20,
        title: 'The Wailing Saint of Adorak',
        levelRange: { min: 17, max: 17 },
        region: 'Adorak · Outer Ash-Ring Seal-Stones',
        ventureCaptain: 'Warden-Confessor Mirela Vance',
        premise:
          'Overcome a Banshee and Phasmadaemon at the ancient seal-stones to establish Consecration Site 5 and awaken Grand Relic Gifts.',
        continuityHooks: ['ashes_consecration_site_5'],
      },
      {
        chapterNumber: 21,
        sessionNumber: 21,
        title: 'Trophy Hall of the Skulltaker',
        levelRange: { min: 18, max: 18 },
        region: 'Outer Gallowspire · Ossuary Gallery',
        ventureCaptain: 'Ser Halden Kerr',
        premise:
          'Reclaim the final stolen Lastwall hero-reliquaries from a Skulltaker to strip the Pale Regent’s defensive wards.',
        continuityHooks: ['ashes_stolen_reliquaries_returned'],
      },
      {
        chapterNumber: 22,
        sessionNumber: 22,
        title: 'The Eclipse-Engine Ramparts',
        levelRange: { min: 19, max: 19 },
        region: 'Gallowspire · Terraced Approach',
        ventureCaptain: 'Ser Halden Kerr',
        premise:
          'Break a Tzitzimitl conduit and Obcisidaemon executioner guarding the threshold before the Second Radiant Fire reaches criticality.',
        continuityHooks: ['ashes_ramparts_taken'],
      },
    ],
  },
  {
    actNumber: 7,
    title: 'Act VII · Vault of the Second Fire',
    levelBand: 'Level 20',
    region: 'Gallowspire Sub-Sanctum',
    summary:
      'Descend beneath Gallowspire at full Level 20 power, break the twin draconic wardens of the Ash Vault, confront the Pale Regent inside the Resonance Crucible, and quench the Second Radiant Fire.',
    chapters: [
      {
        chapterNumber: 23,
        sessionNumber: 23,
        title: 'Choir of the Ash Vault',
        levelRange: { min: 20, max: 20 },
        region: 'Gallowspire Sub-Sanctum · Bell-Vault',
        ventureCaptain: 'Warden-Confessor Mirela Vance',
        premise:
          'Defeat Vaelorix the Requiem Dragon and Kharaz-Nul the Ravener guarding the firing chambers and unlock Level 20 Consecrated Flare.',
        continuityHooks: ['ashes_relic_capstone_l20'],
      },
      {
        chapterNumber: 24,
        sessionNumber: 24,
        title: 'Snuffing the Second Fire',
        levelRange: { min: 20, max: 20 },
        region: 'Gallowspire Sub-Sanctum · Resonance Crucible',
        ventureCaptain: 'Ser Halden Kerr & Warden-Confessor Mirela',
        premise:
          'Confront the Pale Regent (Grim Reaper) inside the Resonance Crucible, shatter the beacon-shard matrix, and seal the fate of Lantern Watch and the Gravelands.',
        continuityHooks: ['ashes_second_fire_quenched', 'ashes_campaign_complete'],
      },
    ],
  },
];

const ASHES_WORLD_FLAGS: Readonly<Record<string, WorldFlagMetadata>> = {
  ashes_s0_orientation_skipped: {
    flag: 'ashes_s0_orientation_skipped',
    title: 'Skipped Session 0 Orientation Drill',
    category: 'intel',
    summary: 'The border squad bypassed the salt-line tutorial skirmish to begin active service at Level 2.',
    rippleEffect: 'Proceeds straight to Session 0 Debrief and Level 2 Relic awakening.',
  },
  ashes_s0_salt_inspected: {
    flag: 'ashes_s0_salt_inspected',
    title: 'Thinning Salt-Line Inspected',
    category: 'intel',
    summary: 'Confirmed Lantern Watch’s outer consecrated salt trench is dangerously worn.',
    rippleEffect: 'Seeds the urgency of recovering the overdue Tamrivena salt-cart in Session 1.',
  },
  ashes_s0_refugees_steadied: {
    flag: 'ashes_s0_refugees_steadied',
    title: 'Lastwall Refugees Steadied',
    category: 'alliance',
    summary: 'Calmed newly arrived western-road refugees beneath the chapel lanterns.',
    rippleEffect: 'Earns early refugee goodwill and whispers of bone-markers along the Tamrivena road.',
  },
  ashes_relic_keepsake_inherited: {
    flag: 'ashes_relic_keepsake_inherited',
    title: 'Dormant Lastwall Keepsake Inherited',
    category: 'relic',
    summary: 'Each hero claimed a salvaged Lastwall crusader keepsake from Warden-Confessor Mirela.',
    rippleEffect: 'Enables Primary Crusader Relic Aspect awakening at Level 2.',
  },
  ashes_relic_primary_awakened: {
    flag: 'ashes_relic_primary_awakened',
    title: 'Primary Crusader Relic Aspect Awakened',
    category: 'relic',
    summary: 'A bonded keepsake answered its bearer’s oath with its first Minor PF2e Relic Gift.',
    rippleEffect: 'Unlocks progressive Minor -> Major -> Grand Relic upgrades at Consecration milestones.',
  },
  ashes_s0_skirmish_won: {
    flag: 'ashes_s0_skirmish_won',
    title: 'Salt-Line Breach Cleared',
    category: 'combat',
    summary: 'Defeated the wandering Risen Watchman Cadaver probing Lantern Watch’s outer portcullis.',
    rippleEffect: 'Earns formal border-warden muster status and advances the party to Level 2.',
  },
  ashes_bone_markers_found: {
    flag: 'ashes_bone_markers_found',
    title: 'Whispering Way Bone-Markers Identified',
    category: 'intel',
    summary: 'Decoded Whispering Way knuckle-bone trail ciphers nailed to the Tamrivena milestone shrine.',
    rippleEffect: 'Traces the cabal’s supply relay straight toward Sallowfield Parish.',
  },
  ashes_s1_tracks_read: {
    flag: 'ashes_s1_tracks_read',
    title: 'Crossroads Tracks Studied',
    category: 'intel',
    summary: 'Tracked ghoul and shambler sign around the overturned Pharasmin salt-wagon.',
    rippleEffect: 'Confirms Brother Oren escaped east while undead remained to spoil the salt.',
  },
  ashes_salt_convoy_saved: {
    flag: 'ashes_salt_convoy_saved',
    title: 'Tamrivena Consecrated Salt Saved',
    category: 'faction',
    summary: 'Kept the Pharasmin salt barrels intact during the crossroads ambush.',
    rippleEffect: 'Eases Ash-Line Pressure by 1 and increases Church of Pharasma trust.',
  },
  ashes_s1_crossroads_cleared: {
    flag: 'ashes_s1_crossroads_cleared',
    title: 'Milestone Crossroads Cleared',
    category: 'combat',
    summary: 'Broke the undead ambush on the Tamrivena road and recovered a sealed dispatch signed by Brother Corvus Vael.',
    rippleEffect: 'Provides hard border evidence for Lady Ilona Dracov and opens Sallowfield Parish.',
  },
  ashes_s2_crypt_key_granted: {
    flag: 'ashes_s2_crypt_key_granted',
    title: 'Sallowfield Crypt Key Granted',
    category: 'alliance',
    summary: 'Reeve Aldric Voss trusted the squad enough to unlock the chapel’s charnel stairwell.',
    rippleEffect: 'Avoids forced entry and provides warning about lower-stairwell spore mold.',
  },
  ashes_sallowfield_allied: {
    flag: 'ashes_sallowfield_allied',
    title: 'Sallowfield Parish Allied',
    category: 'alliance',
    summary: 'Convinced Sallowfield’s elders to shelter Lastwall refugees and signal border warnings.',
    rippleEffect: 'Strengthens Lantern Watch morale and eases Palatine Council skepticism in Act II.',
  },
  ashes_s2_mold_cleared: {
    flag: 'ashes_s2_mold_cleared',
    title: 'Charnel Spore Mold Neutralized',
    category: 'intel',
    summary: 'Cleared the Poisonous Mold patch along Sallowfield Crypt’s west entry stairs.',
    rippleEffect: 'Keeps the squad’s retreat lane free of spore contamination.',
  },
  ashes_s2_seal_examined: {
    flag: 'ashes_s2_seal_examined',
    title: 'Forged Visitation Seal Exposed',
    category: 'intel',
    summary: 'Uncovered a Whispering Way siphon notch hidden inside Brother Corvus Vael’s Pharasmin wax seal.',
    rippleEffect: 'Links the visiting circuit-priest directly to Sallowfield’s desecrated crypt.',
  },
  ashes_consecration_site_1: {
    flag: 'ashes_consecration_site_1',
    title: 'Consecration Site 1 Purified (Sallowfield)',
    category: 'relic',
    summary: 'Purified the Pharasmin hourglass circle inside Sallowfield Parish’s charnel crypt.',
    rippleEffect: 'Unlocks Level 5 Minor Relic Gift 2 and weakens Gallowspire’s Outer Ash-Ring fog.',
  },
  ashes_s2_crypt_cleared: {
    flag: 'ashes_s2_crypt_cleared',
    title: 'Sallowfield Charnel Crypt Cleared',
    category: 'combat',
    summary: 'Destroyed the Fallen Ozem Vanguard and Barrow-Hounds infesting Sallowfield’s undercroft.',
    rippleEffect: 'Restores peace to the hamlet and opens the Shudderwood tracking trail.',
  },
  ashes_s3_snares_cleared: {
    flag: 'ashes_s3_snares_cleared',
    title: 'Shudderwood Snares Disarmed',
    category: 'intel',
    summary: 'Cleared Whispering Way wire nooses and log deadfalls along the Shudderwood trail.',
    rippleEffect: 'Prevents alarm triggers while approaching the mist-pine clearing.',
  },
  ashes_s3_poachers_known: {
    flag: 'ashes_s3_poachers_known',
    title: 'Cultist Poaching Uncovered',
    category: 'intel',
    summary: 'Recognized that Whispering Way soul-trappers provoked the Shudderwood pack south.',
    rippleEffect: 'Provides tactical context for brokering a truce with Alpha Varek.',
  },
  ashes_shudderwood_truce: {
    flag: 'ashes_shudderwood_truce',
    title: 'Truce with the Silver-Scarred Pack',
    category: 'alliance',
    summary: 'Swore to shatter the Whispering Way bone-totems alongside Werewolf Alpha Varek.',
    rippleEffect: 'Removes the Werewolf from the hostile clearing encounter and allies Shudderwood scouts for Acts II–IV.',
  },
  ashes_banner_case_recovered: {
    flag: 'ashes_banner_case_recovered',
    title: 'Lastwall Banner-Case Reclaimed',
    category: 'relic',
    summary: 'Recovered the stolen Lastwall standard chest and Corvus’s Sallowfield Abbey delivery manifest.',
    rippleEffect: 'Exposes Sallowfield Hilltop Abbey as the Act I reliquary-siphon site.',
  },
  ashes_s3_clearing_won: {
    flag: 'ashes_s3_clearing_won',
    title: 'Shudderwood Soul-Trappers Broken',
    category: 'combat',
    summary: 'Shattered the Whispering Way soul-totem camp inside the mist-pine glade.',
    rippleEffect: 'Points the squad directly toward Sallowfield Abbey for the Act I Finale.',
  },
  ashes_s4_nave_ward_disabled: {
    flag: 'ashes_s4_nave_ward_disabled',
    title: 'Desecrated Nave Ward Disrupted',
    category: 'intel',
    summary: 'Grounded the Gravehall Trap runes sealing Sallowfield Abbey’s vestibule.',
    rippleEffect: 'Prevents necrotic alarm discharge before entering the chancel.',
  },
  ashes_s4_sacristy_opened: {
    flag: 'ashes_s4_sacristy_opened',
    title: 'Abbey Emergency Sacristy Opened',
    category: 'intel',
    summary: 'Disabled the Electric Latch Rune on the sacristy cache to recover a Lesser Healing Potion.',
    rippleEffect: 'Reveals notes warning of the Lantern-Snuffing Shade patrolling the chancel columns.',
  },
  ashes_s4_corvus_rattled: {
    flag: 'ashes_s4_corvus_rattled',
    title: 'Brother Corvus Vael Unmasked',
    category: 'alliance',
    summary: 'Confronted Corvus with his own Shudderwood manifest before steel was drawn.',
    rippleEffect: 'Shakes the false priest’s composure entering the Act I climax.',
  },
  ashes_conduit_shattered: {
    flag: 'ashes_conduit_shattered',
    title: 'Alabaster Reliquary Conduit Shattered',
    category: 'relic',
    summary: 'Destroyed the emerald reliquary siphon inside Sallowfield Abbey’s chancel.',
    rippleEffect: 'Stops the local Radiant Fire charge and preserves stolen Lastwall relic sparks.',
  },
  ashes_corvus_defeated: {
    flag: 'ashes_corvus_defeated',
    title: 'Brother Corvus Vael Defeated (Act I Finale)',
    category: 'combat',
    summary: 'Ended the Whispering Way’s southern border cell inside Sallowfield Hilltop Abbey.',
    rippleEffect: 'Completes Act I, wins Lady Dracov’s attention, and launches Act II in Lepidstadt.',
  },
  ashes_conduit_ledger_claimed: {
    flag: 'ashes_conduit_ledger_claimed',
    title: 'Caliphas & Lepidstadt Conduit Ledger Claimed',
    category: 'intel',
    summary: 'Seized Corvus’s ciphered manifest naming three stolen Lastwall skull-caskets and Sir Malrik.',
    rippleEffect: 'Provides the direct Act II lead to the Lepidstadt Reliquary Auction.',
  },
  ashes_breach_active: {
    flag: 'ashes_breach_active',
    title: 'Ash-Storm Breach at Lantern Watch',
    category: 'combat',
    summary: 'Ash-Line Pressure reached 6/6, triggering a coordinated undead probing assault against Lantern Watch.',
    rippleEffect: 'Requires resolving a Breach Defense skirmish to drop Pressure safely back to 3/6.',
  },
  ashes_breach_repelled: {
    flag: 'ashes_breach_repelled',
    title: 'Ash-Storm Breach Repelled',
    category: 'combat',
    summary: 'Lantern Watch’s walls held through an Ash-Storm Breach assault.',
    rippleEffect: 'Drops Ash-Line Pressure to 3/6 and steadies bastion morale.',
  },
  ashes_relic_tier_l9: {
    flag: 'ashes_relic_tier_l9',
    title: 'Secondary Crusader Relic Aspect Awakened',
    category: 'relic',
    summary: 'A Level 9+ hero awakened a second PF2e Relic Aspect upon crossing the Ash-Mark.',
    rippleEffect: 'Opens dual-Aspect Major and Grand Gift combinations through Level 20.',
  },
  ashes_relic_capstone_l20: {
    flag: 'ashes_relic_capstone_l20',
    title: 'Level 20 Consecrated Flare Awakened',
    category: 'relic',
    summary: 'Channeled the combined resonance of reclaimed Consecration Sites inside Gallowspire.',
    rippleEffect: 'Empowers final stand mechanics against the Pale Regent’s Second Fire.',
  },
  ashes_lepidstadt_charter: {
    flag: 'ashes_lepidstadt_charter',
    title: 'Lepidstadt Palatine Charter Sealed',
    category: 'alliance',
    summary: 'Persuaded Lady Ilona Dracov to back Lantern Watch with official county authority.',
    rippleEffect: 'Opens Caliphas investigative warrants and steady Ustalavic relief supplies.',
  },
  ashes_upgrade_silvered_lanterns: {
    flag: 'ashes_upgrade_silvered_lanterns',
    title: 'Silvered Lanterns Bastion Upgrade',
    category: 'faction',
    summary: 'Tempered silver-glass lenses mounted along Lantern Watch’s ramparts.',
    rippleEffect: 'Cuts deeper through Gravelands fog and bolsters bastion morale.',
  },
  ashes_vampire_court_broken: {
    flag: 'ashes_vampire_court_broken',
    title: 'Countess Evelina’s Court Broken',
    category: 'combat',
    summary: 'Ended Evelina’s Caliphas reliquary-laundering ring and seized her shipping ledger.',
    rippleEffect: 'Exposes the Whispering Way grafting manufactory beneath Carrion Hill.',
  },
  ashes_consecration_site_2: {
    flag: 'ashes_consecration_site_2',
    title: 'Consecration Site 2 Purified (Carrion Hill)',
    category: 'relic',
    summary: 'Purified the Carrion Hill ossuary hearth and rescued captive Lastwall smiths.',
    rippleEffect: 'Unlocks Secondary Relic Aspect eligibility at Level 9 and disrupts Act VI flesh-grafts.',
  },
  ashes_gravelands_foothold: {
    flag: 'ashes_gravelands_foothold',
    title: 'Gravelands Foothold Secured',
    category: 'combat',
    summary: 'Purged the roadside abbey beyond the Ash-Mark border cairns.',
    rippleEffect: 'Establishes Lantern Watch’s first consecrated supply staging camp inside the Gravelands.',
  },
  ashes_nirmathas_allied: {
    flag: 'ashes_nirmathas_allied',
    title: 'Nirmathi Rangers Linked at Fangwood Ford',
    category: 'faction',
    summary: 'Broke the Leukodaemon blockade choking the Fangwood river crossing.',
    rippleEffect: 'Links Nirmathi ranger scouts and antiplague supplies to Lantern Watch.',
  },
  ashes_containment_blueprints_found: {
    flag: 'ashes_containment_blueprints_found',
    title: 'Radiant Fire Containment Blueprints Recovered',
    category: 'intel',
    summary: 'Recovered Vigil’s original Radiant Fire containment plans from the buried Ozem vault.',
    rippleEffect: 'Reveals how the five Consecration Sites weaken Gallowspire’s final engine.',
  },
  ashes_consecration_site_3: {
    flag: 'ashes_consecration_site_3',
    title: 'Consecration Site 3 Purified (Ozem Bridge-Chapel)',
    category: 'relic',
    summary: 'Unmade Graveknight Sir Malrik’s armor-anchor on the broken bridge to Vigil.',
    rippleEffect: 'Opens the road into ruined Vigil and shatters the Cinder-Oath Aura on Gallowspire’s stairs.',
  },
  ashes_vorath_destroyed: {
    flag: 'ashes_vorath_destroyed',
    title: 'Magister Vorath’s Phylactery Shattered',
    category: 'combat',
    summary: 'Permanently destroyed Whispering Way Lich Magister Vorath beneath ruined Vigil.',
    rippleEffect: 'Collapses the Ustalav-to-Vigil relay and forces the cabal onto Lake Encarthan.',
  },
  ashes_titan_felled: {
    flag: 'ashes_titan_felled',
    title: 'Vigil Wall-Breaker Colossus Felled',
    category: 'combat',
    summary: 'Defeated the Skeletal Titan assaulting Vigil’s forward bridgehead.',
    rippleEffect: 'Launches the allied Encarthan flotilla into Act V.',
  },
  ashes_isle_landfall: {
    flag: 'ashes_isle_landfall',
    title: 'Allied Flotilla Landfall on the Isle of Terror',
    category: 'combat',
    summary: 'Broke the Marshal of the Drowned Watch’s grappled war-galley blockade.',
    rippleEffect: 'Secures the Isle of Terror beachhead.',
  },
  ashes_consecration_site_4: {
    flag: 'ashes_consecration_site_4',
    title: 'Consecration Site 4 Purified (Encarthan Sea-Beacon)',
    category: 'relic',
    summary: 'Banished the Dybbuk from the ancient Iomedaean sea-beacon overlooking Lake Encarthan.',
    rippleEffect: 'Strips regeneration from Gallowspire’s Resonance Crucible and guides relief ships safely.',
  },
  ashes_isle_distillery_shattered: {
    flag: 'ashes_isle_distillery_shattered',
    title: 'Isle Soul-Distillery Shattered',
    category: 'combat',
    summary: 'Destroyed the Warsworn amalgam and Astradaemon warder feeding Gallowspire’s ocean conduit.',
    rippleEffect: 'Launches the final march onto Adorak and Gallowspire in Act VI.',
  },
  ashes_consecration_site_5: {
    flag: 'ashes_consecration_site_5',
    title: 'Consecration Site 5 Purified (Adorak Seal-Stones)',
    category: 'relic',
    summary: 'Awakened the ancient Shining Crusade seal-stone ring outside Gallowspire.',
    rippleEffect: 'Unlocks Grand Crusader Relic Gifts and establishes the Grand Consecration Camp.',
  },
  ashes_stolen_reliquaries_returned: {
    flag: 'ashes_stolen_reliquaries_returned',
    title: 'Stolen Ozem Hero-Reliquaries Reclaimed',
    category: 'relic',
    summary: 'Emptied the Skulltaker’s obsidian trophy gallery before storming Gallowspire.',
    rippleEffect: 'Removes the Level 20 Nasurgeth Crucible Ash-Warden from the Session 24 finale battle.',
  },
  ashes_second_fire_quenched: {
    flag: 'ashes_second_fire_quenched',
    title: 'The Second Radiant Fire Quenched',
    category: 'relic',
    summary: 'Channeled all awakened Crusader Relics into the Resonance Crucible to snuff the emerald crystal.',
    rippleEffect: 'Permanently breaks the Cabal of the Second Fire’s weapon beneath Gallowspire.',
  },
  ashes_campaign_complete: {
    flag: 'ashes_campaign_complete',
    title: 'Ashes of the Whispering Tyrant — Campaign Complete',
    category: 'faction',
    summary: 'Guided the Border Wardens of Lantern Watch from Level 1 to Level 20 across all 7 Acts.',
    rippleEffect: 'Dawn breaks clear over Lantern Watch and the reclaimed border.',
  },
  ashes_seventh_lantern_clue: {
    flag: 'ashes_seventh_lantern_clue',
    title: 'The Notched Palatine Seal #19 ("Lantern Seven")',
    category: 'intel',
    summary: 'Linked Tamrivena’s leaked salt-cart pass or Brother Corvus’s PYRE cipher directly to Palatine Dispatch Desk #19 in Lepidstadt.',
    rippleEffect: 'Unlocks the secret 4th Hub Lead (Audit of Palatine Seal #19) in Session 5.',
  },
  ashes_s5_vesper_die_found: {
    flag: 'ashes_s5_vesper_die_found',
    title: 'Cassian Vesper’s Notched Seal #19 Die Seized',
    category: 'intel',
    summary: 'Found the Whispering Way siphon-notched duplicate Seal #19 die inside Palatine Clerk Cassian Vesper’s locked strongbox.',
    rippleEffect: 'Synthesizes decisive proof of the Seventh Lantern conspiracy entering Session 7.',
  },
  ashes_seventh_lantern_proven: {
    flag: 'ashes_seventh_lantern_proven',
    title: 'Seventh Lantern Conspiracy Proven',
    category: 'alliance',
    summary: 'Pieced together ironclad evidence proving Cassian Vesper is leaking Palatine dispatches and plotting to liquidate House Evelina.',
    rippleEffect: 'Unlocks the multi-turn Shadow-Pact confrontation during Countess Evelina’s parley in Session 7.',
  },
  ashes_s7_evelina_turned: {
    flag: 'ashes_s7_evelina_turned',
    title: 'Countess Evelina Turned Into Shadow-Informant',
    category: 'alliance',
    summary: 'Spared House Evelina in exchange for her sworn affidavit against Cassian Vesper and a silver counter-key against Magister Vorath.',
    rippleEffect: 'Branches Session 7 into the Vesper Tribunal and unlocks Evelina’s Phylactery Collapse ritual in Session 15.',
  },
  ashes_s7_vesper_arrested: {
    flag: 'ashes_s7_vesper_arrested',
    title: 'Clerk Cassian Vesper Arrested in Caliphas',
    category: 'faction',
    summary: 'Caught the Seventh Lantern burning Seal #19 ciphers before dawn and handed him over to Lady Dracov’s tribunal.',
    rippleEffect: 'Prevents Vesper from fleeing to Vorath in Session 15 and strengthens Lady Dracov’s Act VI coalition.',
  },
  ashes_s15_phylactery_precracked: {
    flag: 'ashes_s15_phylactery_precracked',
    title: 'Vorath’s Phylactery Choir Collapsed by Evelina’s Counter-Key',
    category: 'relic',
    summary: 'Sprang Countess Evelina’s Act II silver tuning-prism inside Magister Vorath’s undercroft.',
    rippleEffect: 'Triggers the Phylactery Collapse ritual and strips the Phylactery Choir out of Vorath’s Session 15 boss battle.',
  },
  ashes_s15_vesper_charts_extracted: {
    flag: 'ashes_s15_vesper_charts_extracted',
    title: 'Fugitive Vesper’s Reef Soundings Extracted',
    category: 'intel',
    summary: 'Cornered the escaped Seventh Lantern behind Vorath’s lectern and seized his Lake Encarthan soundings.',
    rippleEffect: 'Unlocks the Sunken Lantern Reef Night-Run naval route split in Session 17.',
  },
  ashes_malrik_clue_1_banner: {
    flag: 'ashes_malrik_clue_1_banner',
    title: 'Third Sun-Lance Muster Ribbon Recovered (Clue 1/3)',
    category: 'intel',
    summary: 'Recovered Sir Malrik’s scorched lance-pennon in Shudderwood recording his vow to hold the bridge until dawn.',
    rippleEffect: 'Combines with any second Malrik truth clue in Session 12 to enable his Redemption Reckoning.',
  },
  ashes_malrik_clue_2_rivet: {
    flag: 'ashes_malrik_clue_2_rivet',
    title: 'Whispering Way False Soul-Rivet Proven (Clue 2/3)',
    category: 'intel',
    summary: 'Uncovered proof in Lepidstadt or Carrion Hill that necromancers bolted a false violet soul-rivet into Sir Malrik’s dying breastplate.',
    rippleEffect: 'Combines with any second Malrik truth clue in Session 12 to enable his Redemption Reckoning.',
  },
  ashes_malrik_clue_3_oath_scroll: {
    flag: 'ashes_malrik_clue_3_oath_scroll',
    title: 'Third Sun-Lance Evacuation Roll Found (Clue 3/3)',
    category: 'intel',
    summary: 'Proved from Ozem’s buried vault that 400 Vigil citizens escaped alive because Sir Malrik held the Broken Bridge.',
    rippleEffect: 'Combines with any second Malrik truth clue in Session 12 to enable his Redemption Reckoning.',
  },
  ashes_malrik_truth_pieced: {
    flag: 'ashes_malrik_truth_pieced',
    title: 'True Oath of Sir Malrik Pieced Together',
    category: 'alliance',
    summary: 'Synthesized cross-act evidence proving Sir Malrik’s sacrifice saved 400 citizens and that his undead rage was forced by a false soul-rivet.',
    rippleEffect: 'Unlocks the multi-turn Redemption Reckoning in Session 12’s parley.',
  },
  ashes_s12_malrik_redeemed: {
    flag: 'ashes_s12_malrik_redeemed',
    title: 'Sir Malrik Freed From the False Soul-Rivet',
    category: 'alliance',
    summary: 'Unbound Sir Malrik’s cursed rivet on the Broken Bridge so he passed cleanly into Pharasma’s peace without bloodshed.',
    rippleEffect: 'Branches Session 12 into the Ash-Funeral of the Third Sun-Lance (bypassing bridge combat for 160 XP).',
  },
  ashes_s12_malrik_banner_claimed: {
    flag: 'ashes_s12_malrik_banner_claimed',
    title: 'Purged Third Bridge Standard Claimed',
    category: 'relic',
    summary: 'Lifted Sir Malrik’s sun-gold Third Sun-Lance standard from the newly consecrated Bridge-Chapel.',
    rippleEffect: 'Unlocks the secret 4th Hub Lead in Session 13 (phantom Third Sun-Lance) and a unique Session 22 rampart charge banner.',
  },
  ashes_s13_remnant_oath_sworn: {
    flag: 'ashes_s13_remnant_oath_sworn',
    title: 'Phantom Third Sun-Lance Relieved From Watch',
    category: 'alliance',
    summary: 'Honored the lingering spectral garrison beneath Monument Row and received the Cathedral Flood-Sluice Key.',
    rippleEffect: 'Branches Session 13 through the Underground Sluice Flank directly behind Parade Street.',
  },
  ashes_s14_reef_charts_recovered: {
    flag: 'ashes_s14_reef_charts_recovered',
    title: 'Pre-Fall Sunken Lantern Reef Soundings Recovered',
    category: 'intel',
    summary: 'Received Lastwall’s waterproof Lake Encarthan reef charts from rescued Archivist-Cantor Olena in Vigil’s belfry.',
    rippleEffect: 'Unlocks the 2-scene Sunken Lantern Reef Night-Run naval route split in Session 17.',
  },
  ashes_s17_reef_route_chosen: {
    flag: 'ashes_s17_reef_route_chosen',
    title: 'Sunken Lantern Reef Night-Run Executed',
    category: 'intel',
    summary: 'Committed the flagship Lantern’s Resolve to sail blind through submerged Lastwall wrecks around the enemy blockade.',
    rippleEffect: 'Branches Session 17 into the 2-scene Reef Chase and Marshal’s Stern-Castle Sabotage.',
  },
  ashes_s24_fivefold_chord_solved: {
    flag: 'ashes_s24_fivefold_chord_solved',
    title: 'Fivefold Seal-Chord of the Shining Crusade Mastered',
    category: 'relic',
    summary: 'Aligned all five campaign tones (Silver, Iron, Ash, Dawn, Star) on the Sub-Sanctum tuning-monoliths.',
    rippleEffect: 'Unlocks the Harmonic Breach alternate route past the Pale Choir and the Secret Fivefold Inversion Ending.',
  },
  ashes_s24_gravelands_inversion_ending: {
    flag: 'ashes_s24_gravelands_inversion_ending',
    title: 'Secret Ending · The Fivefold Inversion of Adorak',
    category: 'relic',
    summary: 'Inverted the Second Radiant Fire instead of merely destroying it, pouring living vitality back into the dead soil of Lastwall.',
    rippleEffect: 'Unlocks the Secret Green Adorak Epilogue Vignette with Lady Dracov and Warden Mirela.',
  },
};

const ASHES_KNOWN_NPCS: readonly KnownNpcRecord[] = [
  {
    id: 'ashes-npc-ser-halden-kerr',
    name: 'Ser Halden Kerr',
    role: 'Session 0 Mentor & Watch-Commander of Lantern Watch',
    faction: 'Knights of Lastwall (Lantern Watch)',
    attitude: 'Friendly',
    portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-ser-halden-kerr') ?? undefined,
    summary:
      'Quiet, weathered human shield-warden who prizes living border villagers over crumbling banners and commands Lantern Watch.',
    recognizedCharacters: {},
  },
  {
    id: 'ashes-npc-warden-mirela',
    name: 'Warden-Confessor Mirela Vance',
    role: 'Relic Steward & Pharasmin Archivist',
    faction: 'Church of Pharasma',
    attitude: 'Friendly',
    portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-warden-mirela') ?? undefined,
    summary:
      'Measured, dryly witty duskwalker cleric who safeguards fallen crusader keepsakes and decodes Whispering Way siphon ciphers.',
    recognizedCharacters: {},
  },
  {
    id: 'ashes-npc-tomas-graves',
    name: 'Tomas "Cinder" Vane',
    role: 'Lantern Watch Quartermaster & Silver-Wright',
    faction: 'Lantern Watch Artisans',
    attitude: 'Friendly',
    portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-tomas-graves') ?? undefined,
    summary:
      'Blunt dwarf runic smith smelling of coal and silver polish who keeps Lantern Watch’s lenses bright and handles level-appropriate crafting.',
    recognizedCharacters: {},
  },
  {
    id: 'ashes-npc-lady-ilona-dracov',
    name: 'Lady Ilona Dracov',
    role: 'Ustalavic Palatine Council Magistrate',
    faction: 'Ustalavic Palatine Council',
    attitude: 'Indifferent',
    portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-lady-ilona-dracov') ?? undefined,
    summary:
      'Sharp velvet-gloved realist reluctant to provoke the Gravelands without ironclad proof—yet a decisive logistics ally once convinced.',
    recognizedCharacters: {},
  },
  {
    id: 'ashes-npc-brother-corvus-vael',
    name: 'Brother Corvus Vael',
    role: 'Act I Antagonist · Whispering Way Cell Handler',
    faction: 'Cabal of the Second Fire',
    attitude: 'Hostile',
    portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-brother-corvus-vael') ?? undefined,
    summary:
      'Smoothly pastoral circuit-priest masking a cold Whispering Way infiltrator draining Lastwall reliquaries inside Sallowfield Abbey.',
    recognizedCharacters: {},
  },
  {
    id: 'ashes-npc-varek',
    name: 'Varek, Silver-Scarred Hunter',
    role: 'Shudderwood Border Pack Alpha',
    faction: 'Shudderwood Border Packs',
    attitude: 'Unfriendly',
    portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-varek') ?? undefined,
    summary:
      'Fierce, territorial werewolf alpha driven south by Whispering Way soul-trappers who honors blood-oaths if the party shatters the bone-totems.',
    recognizedCharacters: {},
  },
  {
    id: 'ashes-npc-sir-malrik',
    name: 'Sir Malrik the Cinder-Sworn',
    role: 'Recurring Nemesis · Fallen Ozem Graveknight (Acts II–III)',
    faction: 'Cabal of the Second Fire',
    attitude: 'Hostile',
    portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-sir-malrik') ?? undefined,
    summary:
      'Bitterly chivalric Graveknight still reciting twisted Lastwall oaths as he hunts Reforged Crusader Relics across Ustalav.',
    recognizedCharacters: {},
  },
  {
    id: 'ashes-npc-cassian-vesper',
    name: 'Clerk-Archivist Cassian Vesper',
    role: 'The Seventh Lantern · Compromised Palatine Courier-Master (Acts I–IV)',
    faction: 'Cabal of the Second Fire',
    attitude: 'Hostile',
    portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-cassian-vesper') ?? undefined,
    summary:
      'Smoothly deferential clerk inside Lady Dracov’s Lepidstadt courier vault who secretly operates notched Palatine Seal #19 for the Whispering Way.',
    recognizedCharacters: {},
  },
  {
    id: 'ashes-npc-pale-regent',
    name: 'The Pale Regent',
    role: 'Campaign Capstone Villain · Executor of the Second Fire',
    faction: 'Cabal of the Second Fire',
    attitude: 'Hostile',
    portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-pale-regent') ?? undefined,
    summary:
      'Unnervingly polite Whispering Way arch-executor bearing a cracked Lastwall reliquary lantern and bone-white scythe beneath Gallowspire.',
    recognizedCharacters: {},
  },
  {
    id: 'sallowfield-reeve-voss',
    name: 'Reeve Aldric Voss',
    role: 'Sallowfield Parish Elder & Militia Bailiff',
    faction: 'Ustalavic Palatine Council',
    attitude: 'Indifferent',
    portraitUrl: resolveAshesNpcPortraitUri('sallowfield-reeve-voss') ?? undefined,
    summary:
      'Stubborn Ustalavic bailiff who bars Sallowfield’s iron shutters against both Whispering Way raiders and Lastwall requisitioners until the Wardens prove their word.',
    recognizedCharacters: {},
  },
  {
    id: 'sallowfield-sister-danica',
    name: 'Sister Danica',
    role: 'Sallowfield Gravedigger & Pharasmin Lay-Warden',
    faction: 'Church of Pharasma',
    attitude: 'Indifferent',
    portraitUrl: resolveAshesNpcPortraitUri('sallowfield-sister-danica') ?? undefined,
    summary:
      'Sharp-eyed gravedigger who tended Sallowfield’s burial yard alone through the fog and first noticed Brother Corvus never touched the chapel holy-water basin.',
    recognizedCharacters: {},
  },
  {
    id: 'ashes-npc-brother-oren',
    name: 'Brother Oren of Tamrivena',
    role: 'Pharasmin Consecrated-Salt Courier',
    faction: 'Church of Pharasma',
    attitude: 'Friendly',
    portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-brother-oren', 'Brother Oren') ?? undefined,
    summary:
      'Steady temple mule-driver who runs consecrated salt from Tamrivena to Lantern Watch and carried the compromised Palatine Seal #19 road-pass.',
    recognizedCharacters: {},
  },
  {
    id: 'ashes-npc-henrik-solm',
    name: 'Archivist-Clerk Henrik Solm',
    role: 'Lepidstadt Palatine Ledger-Keeper',
    faction: 'Ustalavic Palatine Council',
    attitude: 'Indifferent',
    portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-henrik-solm', 'Henrik Solm') ?? undefined,
    summary:
      'Meticulous ink-stained customs archivist in Lepidstadt whose quiet devotion to spotless ledgers first uncovers House Evelina’s crimson waivers.',
    recognizedCharacters: {},
  },
  {
    id: 'ashes-npc-countess-evelina',
    name: 'Countess Evelina of Caliphas',
    role: 'Act II Aristocratic Vampire Broker',
    faction: 'House Evelina (Caliphas)',
    attitude: 'Hostile',
    portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-countess-evelina', 'Countess Evelina') ?? undefined,
    summary:
      'Velvet-gloved Caliphas vampire aristocrat laundering stolen Lastwall reliquaries to purchase safe passage from the Whispering Way—until Clerk Vesper betrays her.',
    recognizedCharacters: {},
  },
  {
    id: 'ashes-npc-master-garin',
    name: 'Master Garin of Vigil',
    role: 'Rescued Lastwall Armorer & Consecrated Forge-Wright',
    faction: 'Knights of Lastwall (Lantern Watch)',
    attitude: 'Friendly',
    portraitUrl: resolveAshesNpcPortraitUri('ashes-npc-tomas-graves', 'Master Garin') ?? undefined,
    summary:
      'Stubborn Lastwall master smith freed from Carrion Hill’s flesh-grafting foundry who establishes Lantern Watch’s Consecrated Forge ahead of the Gravelands march.',
    recognizedCharacters: {},
  },
];

const ASHES_EQUIVALENCE_LEDGER: readonly AdventurePathEquivalenceRecord[] = [
  {
    id: 'ashes-eq-bastion-vigilance',
    kind: 'subsystem',
    referenceSlot: 'ashes-bastion-vigilance-clock',
    mechanicalContract:
      '0-6 Ash-Line Pressure clock with Clear Watch / Shrouded Border / Besieged Perimeter / Ash-Storm Breach bands, breach defense recovery to 3/6 (no soft-lock), 5 Consecration Sites, 4 Bastion Upgrades, and 4 regional faction standings.',
    replacementStrategy: 'original-custom-subsystem',
    bundledAssetsOnly: true,
  },
  {
    id: 'ashes-eq-crusader-relics',
    kind: 'subsystem',
    referenceSlot: 'ashes-reforged-crusader-relics',
    mechanicalContract:
      '6 PF2e Relic Aspects (Life, Soul, Light, Shadow, Death, Metal) x 5 milestone-gated tiers (30 Gifts bound strictly to native FlatModifier/Resistance/DamageDice/SaveActivity/SustainedAura/Counteract primitives, zero DNI, never replaces fundamental runes).',
    replacementStrategy: 'original-custom-subsystem',
    bundledAssetsOnly: true,
  },
  {
    id: 'ashes-eq-acts1to7-encounters',
    kind: 'encounter',
    referenceSlot: 'ashes-complete-sessions-0-through-24',
    mechanicalContract:
      '25 audited ORC Monster Core / Monster Core 2 / NPC Core encounters spanning Levels 1–20 across Acts I–VII (including conditional Shudderwood truce in S3 and conditional Crucible Ash-Warden removal via S21 in S24) calibrated to all 8 custom 140 px/sq WebP battlemaps.',
    replacementStrategy: 'pinned-foundry-mechanics-original-prose',
    bundledAssetsOnly: true,
  },
  {
    id: 'ashes-eq-acts1to7-hazards-loot',
    kind: 'treasure',
    referenceSlot: 'ashes-complete-pinned-hazards-and-equipment',
    mechanicalContract:
      '17 pinned Foundry hazards spanning Levels 2–19 and 41 pinned ORC equipment/fundamental/property rune entries spanning Levels 1–20.',
    replacementStrategy: 'pinned-foundry-mechanics-original-prose',
    bundledAssetsOnly: true,
  },
];

type AshesModuleSubsystem = AdventurePathSubsystem<AshesApState, { readonly type: string }>;

export const ASHES_AP_MODULE: AdventurePathModule<AshesApState> = {
  id: ASHES_CAMPAIGN_ID,
  title: 'Ashes of the Whispering Tyrant',
  subtitle: 'Acts I–VII Complete · Gothic Frontier Crusade from Haunted Ustalav to the Seals of Gallowspire (Levels 1–20)',
  levelRange: { min: 1, max: 20 },
  startingLevel: 1,
  startingTreasuryGp: 15,
  hubName: 'Lantern Watch',
  patronName: 'Ser Halden Kerr',
  overarchingPlot:
    'Hold the candlelit chapel-keep of Lantern Watch on the misty border between Ustalav and the Gravelands, reforge salvaged Lastwall keepsakes into awakened Crusader Relics, forge fragile mortal alliances, and quench the Cabal of the Second Fire beneath Gallowspire.',
  theme: {
    id: 'ashes-gothic-frontier',
    mood: 'Candlelit Gothic Frontier Bastion under Gravelands Fog & Consecrated Silver',
    colorScheme: 'dark',
    palette: {
      canvas: '#111318',
      surface: '#191D26',
      surfaceElevated: '#232936',
      border: '#353D4F',
      textPrimary: '#F2EFE9',
      textMuted: '#A4AEBD',
      accent: '#D97706',
      accentContrast: '#111318',
      danger: '#B91C1C',
      success: '#34D399',
      warning: '#A855F7',
    },
    typography: {
      displayFont: '"Cinzel", "Fraunces", Georgia, serif',
      bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFont: '"JetBrains Mono", ui-monospace, monospace',
    },
    bannerImageUrl: ASHES_BACKDROP_URIS.lanternWatch,
  },
  terminology: {
    hubLabel: 'Lantern Watch',
    patronLabel: 'Watch-Commander',
    partyLabel: 'Border Wardens',
    chapterLabel: 'Watch Chapter',
    chronicleLabel: 'Vigil Chronicle',
    customFactions: [
      {
        id: 'knights-of-lastwall',
        name: 'Knights of Lastwall (Refugee Hosts)',
        description: 'Protect border survivors and prepare an eventual reclamation without throwing away lives recklessly.',
        initialStanding: 2,
      },
      {
        id: 'ustalav-palatine-council',
        name: 'Ustalavic Palatine Council',
        description: 'Preserve county autonomy and keep the Gravelands war from spilling into Caliphas and Lepidstadt.',
        initialStanding: 0,
      },
      {
        id: 'church-of-pharasma',
        name: 'Church of Pharasma (Soul-Wardens)',
        description: 'Keep stolen souls and consecrated relics from fueling unholy weapons.',
        initialStanding: 1,
      },
      {
        id: 'shudderwood-packs',
        name: 'Shudderwood Border Packs',
        description: 'Hold ancestral forest territory against both Whispering Way poachers and heavy-handed witch-hunters.',
        initialStanding: 0,
      },
    ],
  },
  roadmap: ASHES_ROADMAP,
  worldFlags: ASHES_WORLD_FLAGS,
  knownNpcs: ASHES_KNOWN_NPCS,
  sessions: [
    ...ASHES_ACT1_SESSIONS,
    ...ASHES_ACT2_SESSIONS,
    ...ASHES_ACT3_SESSIONS,
    ...ASHES_ACT4_SESSIONS,
    ...ASHES_ACT5_SESSIONS,
    ...ASHES_ACTS6TO7_SESSIONS,
  ],
  encounters: [
    ...ASHES_ACT1_ENCOUNTERS,
    ...ASHES_ACT1_EXPANDED_ENCOUNTERS,
    ...ASHES_ACTS2TO4_ENCOUNTERS,
    ...ASHES_ACTS2TO3_EXPANDED_ENCOUNTERS,
    ...ASHES_ACT4_EXPANDED_ENCOUNTERS,
    ...ASHES_ACTS5TO7_ENCOUNTERS,
    ...ASHES_ACTS5TO7_EXPANDED_ENCOUNTERS,
  ],
  hazards: [
    ...ASHES_ACT1_HAZARDS,
    ...ASHES_ACTS2TO4_HAZARDS,
    ...ASHES_ACTS5TO7_HAZARDS,
  ],
  loot: [
    ...ASHES_ACT1_LOOT_CATALOG,
    ...ASHES_ACTS2TO4_LOOT_CATALOG,
    ...ASHES_ACTS5TO7_LOOT_CATALOG,
  ],
  stateLifecycle: {
    schemaVersion: 1,
    createInitialState: createInitialAshesState,
    validateState: isValidAshesState,
  },
  subsystems: [
    bastionVigilanceSubsystem as unknown as AshesModuleSubsystem,
    crusaderRelicSubsystem as unknown as AshesModuleSubsystem,
  ],
  customModes: [
    {
      id: 'bastion-vigil',
      label: 'Lantern Watch Ledger',
      description: 'Track Ash-Line Pressure (0–6), bastion morale, wall upgrades, faction trust, and the 5 Consecrated Reliquary Sites.',
      replacesDefaultHub: true,
    },
    {
      id: 'crusader-relics',
      label: 'Crusader Relics',
      description: 'Manage each hero’s salvaged Lastwall keepsake, Aspect bindings, and milestone-gated Minor -> Major -> Grand Relic Gifts.',
    },
  ],
  adjustEncounter: adjustAshesEncounter,
  presentation: {
    resolveNpcPortrait: (_campaign, npcId, speakerName) =>
      resolveAshesNpcPortraitUri(npcId, speakerName),
    canAccessOutfitter: (_campaign, _sessionNumber, currentNode) =>
      currentNode.type === 'hub' || currentNode.type === 'conversation',
  },
  equivalenceLedger: ASHES_EQUIVALENCE_LEDGER,
};
