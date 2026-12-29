import { ASHES_BACKDROP_URIS } from './artMetadata';
import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { ASHES_ACTS5TO7_ENCOUNTER_MAP } from './encountersActs5to7';
import { ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP } from './encountersActs5to7Expanded';
import {
  S17_DECK_RECON,
  S17_FLOTILLA_COUNCIL,
  S18_BEACON_PRISM_PUZZLE,
  S18_HEADLAND_APPROACH,
  S19_ACT5_DOWNTIME,
  S19_SLUICE_SABOTAGE,
} from './nonCombatAct5';
import {
  S17_CHART_DECISION,
  S17_REEF_CHASE,
  S17_STERN_SABOTAGE,
} from './crossActMysteries';

/**
 * Playable Act V chapters (Sessions 17-19, Levels 14-16) for
 * Ashes of the Whispering Tyrant: Crossing the Ashen Mere (Lake Encarthan & Isle of Terror).
 */

export const ASHES_SESSION_17_BLACK_SAILS: SessionModule = {
  id: 'ashes-s17-black-sails-encarthan',
  schemaVersion: 2,
  sessionNumber: 17,
  title: 'Black Sails on Encarthan',
  subtitle: 'Act V, Chapter 1 · Grappled War-Galleys Blockade (Level 14)',
  golarionRegion: 'Lake Encarthan · Allied Flotilla Decks',
  levelRange: { min: 14, max: 14 },
  advancementXp: 1000,
  downtimeDays: 3,
  ventureCaptain: 'Ser Halden Kerr',
  summary:
    'Fight a 3-combat naval boarding run across foggy Lake Encarthan—repelling line-cutting boarders on your forecastle, storming the enemy gunwale, and shattering the Marshal of the Drowned Watch on his flagship deck.',
  continuityNotes:
    'Breaking the blockade (`ashes_isle_landfall`) establishes the allied beachhead on the Isle of Terror. Bringing Vigil’s Reef Charts (S14), Vesper’s Soundings (S15), or Captain Vess’s Weather-Gauge unlocks the 2-scene Sunken Lantern Reef Night-Run straight under the Marshal’s stern-castle.',
  foreshadowingSeeds: [],
  reflectionQuestions: [
    {
      id: 'refl-s17-reef-run',
      question:
        'Sailing blind through submerged Lastwall hulls on the Sunken Lantern Reef bypassed the Marshal’s entire forward boarding line and let you smash his drowned anchor-fetish from underneath. How has your squad’s willingness to gamble on cross-act intelligence reshaped this war?',
      requiresFlag: 'ashes_s17_reef_route_chosen',
      priority: 16,
      dmNote: 'Celebrates the Act IV -> Act V Sunken Lantern Reef naval split.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 'ashes-s17-chart-decision',
      defaultTargetId: 'ashes-s17-deck-muster',
      targetNodeId: 'ashes-s17-reef-chase',
      requiresFlag: 'ashes_s17_reef_route_chosen',
      label: 'Sail Blind Through the Sunken Lantern Reef to Sabotage the Marshal’s Stern-Castle (160 XP)',
      xpReward: 160,
    },
  ],
  startNodeId: 'ashes-s17-flotilla-council',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    [S17_FLOTILLA_COUNCIL.id]: S17_FLOTILLA_COUNCIL,
    [S17_CHART_DECISION.id]: S17_CHART_DECISION,
    [S17_REEF_CHASE.id]: S17_REEF_CHASE,
    [S17_STERN_SABOTAGE.id]: S17_STERN_SABOTAGE,
    'ashes-s17-deck-muster': {
      id: 'ashes-s17-deck-muster',
      type: 'conversation',
      title: 'Grapples Through the Lake Fog',
      location: 'Flagship Lantern’s Resolve · Main Deck',
      backdropUrl: ASHES_BACKDROP_URIS.encarthanLighthouse,
      npcId: 'ashes-npc-ser-halden-kerr',
      restAvailability: 'short_only',
      introNarration:
        'Cold black lake-spray lashes the deck as a massive iron-prowed black-sail galley shears straight out of the necrotic mist alongside your flagship.',
      startTurnId: 'turn-halden-deck',
      returnNodeId: 'ashes-s17-line-combat',
      nextNodeId: 'ashes-s17-line-combat',
      turns: {
        'turn-halden-deck': {
          id: 'turn-halden-deck',
          speakerName: 'Ser Halden Kerr',
          speakerRole: 'Watch-Commander of the Allied Flotilla',
          text: '"Brace for grapples! That’s the Marshal of the Drowned Watch—and a hollow dragon-husk perched on his stern! Hold the boarding planks, cut their anchor chains, and we punch clean onto the Isle of Terror!"',
          options: [
            {
              id: 'opt-s17-hold-planks',
              label: '"Hold the helm steady, Commander—we’ll take the boarding planks!"',
              tone: 'Resolute',
              concludesConversation: true,
              outcomes: {
                success: 'Four heavy timber gangplanks crash across the gunwales as undead steel glints through the mist!',
              },
            },
            {
              id: 'opt-s17-signal-skiffs',
              label: '"Signal the escorts to rake their oars while we lock grapples on their prow!"',
              tone: 'Tactical',
              setsFlag: 'ashes_s17_oars_raked',
              concludesConversation: true,
              outcomes: {
                success: 'Amber signal flares hiss upward and allied arrows hiss across the spray as the gangplanks slam home!',
              },
            },
          ],
        },
      },
    },
    'ashes-s17-line-combat': {
      id: 'ashes-s17-line-combat',
      type: 'combat',
      title: 'Black-Sail Line-Cutters',
      location: 'Flagship Lantern’s Resolve · Forecastle',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s17GrapplingLine),
      victoryFlag: 'ashes_s17_line_cleared',
      victoryNarration:
        'Your helm stays true as the enemy navigator Lich dissolves into cold lake-spray. Time to counter-board across the slick planks!',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s17-deck-recon',
    },
    [S17_DECK_RECON.id]: S17_DECK_RECON,
    'ashes-s17-gunwale-combat': {
      id: 'ashes-s17-gunwale-combat',
      type: 'combat',
      title: 'Boarding the Drowned Gunwale',
      location: 'Enemy War-Galley · Mid-Deck',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s17GunwaleSkirmish),
      victoryFlag: 'ashes_s17_gunwale_cleared',
      victoryNarration:
        'You seize the waist of the black-sail galley—ahead on the quarterdeck, the Marshal of the Drowned Watch raises his cursed halberd beneath a hollow dragon-husk!',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s17-flotilla-combat',
    },
    'ashes-s17-flotilla-combat': {
      id: 'ashes-s17-flotilla-combat',
      type: 'combat',
      title: 'Black Sails on Lake Encarthan',
      location: 'Lake Encarthan · Grappled War-Galleys',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_ENCOUNTER_MAP.encarthanBlockade),
      victoryFlag: 'ashes_s17_blockade_broken',
      victoryNarration:
        'The black-sail flagship lists steeply into the dark waves as the Marshal’s cursed helm sinks beneath the foam. Ahead through the clearing squall looms the jagged volcanic coast of the Isle of Terror—and a dark, dead sea-beacon atop its headland.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s17-debrief',
    },
    'ashes-s17-debrief': {
      id: 'ashes-s17-debrief',
      type: 'debrief',
      title: 'Landfall on the Isle of Terror',
      location: 'Isle of Terror · Consecrated Beachhead',
      baseSummary:
        'Allied transports ground safely on the ash-shingle beach. Advance to Level 15—relighting the old Iomedaean sea-beacon will guide reinforcements safely through the fog and secure Consecration Site 4.',
      xpAward: 650,
      goldAwardPerPc: 950,
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 18 — The Possessed Lighthouse (Side · Consecration Site 4, Level 15).',
    },
  },
};

export const ASHES_SESSION_18_POSSESSED_LIGHTHOUSE: SessionModule = {
  id: 'ashes-s18-possessed-lighthouse',
  schemaVersion: 2,
  sessionNumber: 18,
  title: 'The Possessed Lighthouse',
  subtitle: 'Act V, Chapter 2 (Side) · Iomedaean Sea-Beacon & Consecration Site 4 (Level 15)',
  golarionRegion: 'Isle of Terror · Storm-Blasted Sea-Beacon',
  levelRange: { min: 15, max: 15 },
  advancementXp: 1000,
  downtimeDays: 3,
  ventureCaptain: 'Warden-Confessor Mirela Vance',
  summary:
    'Climb the storm-blasted Iomedaean sea-beacon across a 3-combat vertical ascent—clearing the sea-cave landing, the spiral oil-gallery, and the possessed lantern room—to ignite Consecration Site 4.',
  continuityNotes:
    'Claiming Consecration Site 4 (`ashes_consecration_site_4`) enables safe overnight Daily Preparations on the Isle, strips regeneration from Gallowspire’s final crucible, and reveals the Fifth Tone of the Fivefold Seal-Chord (Star).',
  foreshadowingSeeds: [],
  reflectionQuestions: [
    {
      id: 'refl-s18-fivefold-complete',
      question:
        'Silver, Iron, Ash, Dawn, and now Star—all five ancient tones of the Shining Crusade’s Seal-Chord lie within your squad’s grasp. When you stand before Gallowspire’s Sub-Sanctum, will you merely break the Second Fire, or attempt to invert it and heal the Gravelands?',
      requiresFlag: 'ashes_s18_prisms_aligned',
      priority: 15,
      dmNote: 'Foreshadows the Session 24 Fivefold Seal-Chord master puzzle and secret third ending.',
    },
  ],
  startNodeId: 'ashes-s18-headland-approach',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    [S18_HEADLAND_APPROACH.id]: S18_HEADLAND_APPROACH,
    'ashes-s18-cave-combat': {
      id: 'ashes-s18-cave-combat',
      type: 'combat',
      title: 'Ash-Shingle Cave Warders',
      location: 'Isle of Terror · Sea-Cave Undercroft',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s18SeaCaveLanding),
      victoryFlag: 'ashes_s18_cave_cleared',
      victoryNarration:
        'The headland shadow giants collapse into cold sea-foam, clearing the storm-lashed masonry stair spiraling up into the beacon.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s18-stair-combat',
    },
    'ashes-s18-stair-combat': {
      id: 'ashes-s18-stair-combat',
      type: 'combat',
      title: 'Spiral of the Extinguished Wick',
      location: 'Isle of Terror · Lighthouse Oil-Gallery',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s18LanternStair),
      victoryFlag: 'ashes_s18_stair_cleared',
      victoryNarration:
        'With the warmasters shattered beside the bronze cisterns, only the Fresnel prism drum and the wind-shrieking lantern room stand above you.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s18-beacon-prism',
    },
    [S18_BEACON_PRISM_PUZZLE.id]: S18_BEACON_PRISM_PUZZLE,
    'ashes-s18-beacon-combat': {
      id: 'ashes-s18-beacon-combat',
      type: 'combat',
      title: 'The Possessed Sea-Beacon',
      location: 'Isle of Terror · Lighthouse Lantern Room',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_ENCOUNTER_MAP.possessedLighthouse),
      victoryFlag: 'ashes_s18_beacon_purged',
      victoryNarration:
        'A sweeping golden beam bursts out over Lake Encarthan, burning back half a mile of necrotic fog! Consecration Site 4 blazes alive, guiding Ustalavic and Lastwall supply boats straight into the cove.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s18-debrief',
    },
    'ashes-s18-debrief': {
      id: 'ashes-s18-debrief',
      type: 'debrief',
      title: 'Golden Light Over the Ashen Mere',
      location: 'Iomedaean Sea-Beacon',
      baseSummary:
        'With Consecration Site 4 lit, the flotilla holds an unbreakable bridgehead on the Isle of Terror. Advance to Level 16 and strike inland against the cabal’s primary soul-distillery.',
      xpAward: 600,
      goldAwardPerPc: 1200,
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Session 19 — The Mass-Grave Siege (Act V Finale, Level 16).',
    },
  },
};

export const ASHES_SESSION_19_MASS_GRAVE_SIEGE: SessionModule = {
  id: 'ashes-s19-mass-grave-siege',
  schemaVersion: 2,
  sessionNumber: 19,
  title: 'The Mass-Grave Siege',
  subtitle: 'Act V Finale · Shattering the Ocean Soul-Distillery (Level 16)',
  golarionRegion: 'Isle of Terror · Soul-Distillery Crucible',
  levelRange: { min: 16, max: 16 },
  advancementXp: 1000,
  downtimeDays: 5,
  ventureCaptain: 'Ser Halden Kerr',
  summary:
    'Drive inland across the Isle of Terror for a 4-combat Act V refinery assault—breaking ash-trench pickets, causeway soul-feeders, bone-catapult commanders, and the Mass-Grave Warsworn amalgam.',
  continuityNotes:
    'Shattering the refinery (`ashes_isle_distillery_shattered`) launches Act VI on the ash plains of Adorak outside Gallowspire.',
  foreshadowingSeeds: [],
  startNodeId: 'ashes-s19-dirge-approach',
  authoredBy: 'builtin',
  createdAt: '2026-12-26T00:00:00.000Z',
  nodes: {
    'ashes-s19-dirge-approach': {
      id: 'ashes-s19-dirge-approach',
      type: 'exploration',
      title: 'The Trench of Silent Banners',
      location: 'Isle of Terror · Soul-Distillery Perimeter',
      backdropUrl: ASHES_BACKDROP_URIS.encarthanLighthouse,
      restAvailability: 'full',
      recommendLongRest: true,
      narration:
        'Green mist vents from deep obsidian sluices feeding an inland resonance beam aimed straight toward Gallowspire’s dark spire across the water. A hypnotic funerary drumbeat pulses beneath the paving stones (Dance of Death).',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s19-dance-of-death',
          label: 'Break the Distillery Dirge-Floor (Dance of Death hazard)',
          description: 'Crack the resonant bone-drums embedded in the refinery rim (Religion, Performance, or Occultism DC 35).',
          skill: 'religion',
          dc: 35,
          setFlagOnSuccess: 'ashes_s19_dirge_broken',
          outcomes: {
            criticalSuccess: 'Your Pharasmin counter-chant silences the dirge-floor completely, letting your squad take the high causeway.',
            success: 'You shatter the lead bone-drum and cross cleanly into the crucible ring.',
            failure: 'The eerie rhythm drags at your steps briefly before you push through.',
            criticalFailure: 'The cadence swells into a roar, calling the Warsworn and Astradaemon straight onto the southern bridge!',
          },
        },
        {
          id: 'hs-s19-refinery-scout',
          label: 'Trace the emerald resonance beam back to its primary refinery valve',
          description: 'Gauge how the outer trenches feed the towering bone-distillery ahead (Arcana or Survival DC 35).',
          skill: 'arcana',
          dc: 35,
          setFlagOnSuccess: 'ashes_s19_feeder_mapped',
          outcomes: {
            criticalSuccess: 'You pinpoint three obsidian bleed-valves beneath the causeway—venting them mid-assault will starve the refinery core!',
            success: 'You trace the main feeder pipes leading straight beneath the Bone-Catapult Ridge.',
            failure: 'Thick necrotic smoke obscures the inner refinery junctions.',
          },
        },
      ],
      nextLabel: 'Breach the Ash-Trench Pickets',
      nextNodeId: 'ashes-s19-perimeter-combat',
    },
    'ashes-s19-perimeter-combat': {
      id: 'ashes-s19-perimeter-combat',
      type: 'combat',
      title: 'Distillery Ash-Trench Pickets',
      location: 'Isle of Terror · Outer Bone-Trench',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s19ShorePerimeter),
      victoryFlag: 'ashes_s19_perimeter_cleared',
      victoryNarration:
        'You punch clean through the outer bone-trenches onto the obsidian causeway leading straight toward the steaming soul-sluices.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s19-trench-combat',
    },
    'ashes-s19-trench-combat': {
      id: 'ashes-s19-trench-combat',
      type: 'combat',
      title: 'Sluice-Gate Soul-Feeders',
      location: 'Isle of Terror · Obsidian Causeway Sluice',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s19TrenchBreach),
      victoryFlag: 'ashes_s19_trench_cleared',
      victoryNarration:
        'The blighted daemons tumble into the dark ravine, exposing the refinery rim where the enemy commanders are rallying.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s19-sluice-sabotage',
    },
    [S19_SLUICE_SABOTAGE.id]: S19_SLUICE_SABOTAGE,
    'ashes-s19-ridge-combat': {
      id: 'ashes-s19-ridge-combat',
      type: 'combat',
      title: 'Bone-Catapult Ridge Commanders',
      location: 'Isle of Terror · Distillery Outer Rim',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP.s19CatapultRidge),
      victoryFlag: 'ashes_s19_ridge_cleared',
      victoryNarration:
        'The rim-guard falls—and directly ahead, hundreds of stitched Lastwall corpses surge together into a colossal Warsworn towering over the soul-distillery core!',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s19-siege-combat',
    },
    'ashes-s19-siege-combat': {
      id: 'ashes-s19-siege-combat',
      type: 'combat',
      title: 'Siege of the Isle Soul-Distillery',
      location: 'Isle of Terror · Soul-Distillery Core',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(ASHES_ACTS5TO7_ENCOUNTER_MAP.massGraveSiege),
      victoryFlag: 'ashes_isle_distillery_shattered',
      victoryNarration:
        'The towering Warsworn disintegrates into liberated Lastwall banners and the ocean-side soul-beam snaps out across Lake Encarthan. Far on the northern horizon, Gallowspire’s obsidian crown flashes bright green in desperate response—the Pale Regent is accelerating the final countdown.',
      allowPostCombatRecovery: true,
      nextNodeId: 'ashes-s19-act5-downtime',
    },
    [S19_ACT5_DOWNTIME.id]: S19_ACT5_DOWNTIME,
    'ashes-s19-debrief': {
      id: 'ashes-s19-debrief',
      type: 'debrief',
      title: 'Act V Complete · March on Adorak & Gallowspire',
      location: 'Allied Flotilla & Adorak Approach',
      baseSummary:
        'The ocean feeder is dead. Every surviving ally from Lantern Watch, Ustalav, Nirmathas, and Shudderwood converges on the ash plains of Adorak for the penultimate push. Advance to Level 17—Grand Crusader Relic Gifts await at Consecration Site 5!',
      xpAward: 750,
      goldAwardPerPc: 1800,
      reputationAward: 2,
      factionAffected: 'Vigilant Seal',
      nextArcTeaser: 'Next: Act VI — The Outer Seals of Gallowspire (Session 20: The Wailing Saint of Adorak, Level 17).',
    },
  },
};

export const ASHES_ACT5_SESSIONS: readonly SessionModule[] = [
  ASHES_SESSION_17_BLACK_SAILS,
  ASHES_SESSION_18_POSSESSED_LIGHTHOUSE,
  ASHES_SESSION_19_MASS_GRAVE_SIEGE,
];
