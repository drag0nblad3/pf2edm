import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import {
  S13_RIVER_EMBANKMENT_ENCOUNTER,
  S13_COLONNADE_OF_LAW_ENCOUNTER,
} from './sessionThirteenEncounters';

const sphinxRiverDocksMap = FUTURE_SESSION_BATTLEMAPS.sphinxRiverDocksMap;
const colonnadeLawMap = FUTURE_SESSION_BATTLEMAPS.colonnadeLawMap;

export const nodes: Record<string, SessionNode> = {
  // 1. ARRIVAL BRIEFING: VENTURE-CAPTAIN NORDEN BALENTIIR AT SOTHIS DOCKS
  'node-s13-sothis-arrival': {
    id: 'node-s13-sothis-arrival',
    type: 'conversation',
    title: 'Landfall at Sothis: Venture-Captain Norden Balentiir’s Welcome',
    location: 'Osirion · Sothis Sphinx River Quay',
    backdropUrl: sphinxRiverDocksMap,
    npcId: 'npc-norden-balentiir',
    introNarration:
      'Golden sunlight blazes across the turquoise waters of the Sphinx River as your river-felucca glides beneath the towering sandstone pylons of Sothis! Waiting beneath a linen awning on the Lotus Quay stands Venture-Captain Norden Balentiir—Master of the Sandswept Hall—holding a humming bronze tuning fork that vibrates in sympathy with a distant obelisk rising above the old quarter.',
    startTurnId: 'turn-s13-brief-open',
    returnNodeId: 'node-s13-river-embankment-fight',
    nextNodeId: 'node-s13-river-embankment-fight',
    restAvailability: 'full',
    restReason: 'The river crossing up from the Inner Sea was smooth—finalize Level 11 Daily Preparations before stepping ashore.',
    turns: {
      'turn-s13-brief-open': {
        id: 'turn-s13-brief-open',
        speakerName: 'Venture-Captain Norden Balentiir',
        speakerRole: 'Master of the Sandswept Hall · Sothis Lodge',
        text:
          '“Welcome to Osirion, Pathfinders! Your reputation sailed up the Sphinx River days ahead of your hull. Just past dawn, the ancient First Age obelisk in Sothis’s old Lotus Quarter began humming loud enough to rattle temple glass—and we’ve already spotted Aspis Consortium strike teams rigging copper drain-cables around its courtyard! Before we storm the spire, tell me what Alkenstar intel and gear you brought from Act III.”',
        isTopicHub: true,
        hubPrompt: 'Share your Act III dispatches and equipment with Venture-Captain Norden Balentiir:',
        options: [
          {
            id: 'opt-s13-brief-dispatch',
            label: 'Confirm Kreighton Shaine’s advance Osirian spire charts arrived safely (Society)',
            topicTag: 'Session 12 Payoff',
            requiresFlag: 's12_osirion_advance_dispatch',
            stayOnTurn: true,
            skill: 'society',
            dc: 27,
            setsFlag: 's13_sothis_dispatch_ready',
            outcomes: {
              criticalSuccess:
                'Norden smiles broadly! “Kreighton’s courier beat the Consortium by two whole days—our quay scouts already mapped every blind spot along the riverfront (+2 Initiative on the Sphinx River Quay)!”',
              success:
                'Norden unfolds Kreighton’s annotated spire charts and posts lookouts along the reeds (+2 Initiative on the Sphinx River Quay).',
              failure:
                'The riverfront wind whips pages across the rail, though Norden still alerts his wharf guards.',
            },
          },
          {
            id: 'opt-s13-brief-alkenstar',
            label: 'Unpack Master Bruga’s Alkenstar anti-resonance grounding pins (Crafting)',
            topicTag: 'Session 12 Payoff',
            requiresFlag: 's12_alkenstar_pact_sealed',
            stayOnTurn: true,
            skill: 'crafting',
            dc: 27,
            setsFlag: 's13_alkenstar_grounding_pins',
            outcomes: {
              success:
                'Fine dwarven steel rings clean in the dry desert air! Grounding these pins at the spire will rattle the Consortium’s siphon array Off-Guard on Round 1 in the Obelisk Climax!',
              failure:
                'Desert dust clogs one brass collar, though the pins remain sturdy field tools.',
            },
          },
          {
            id: 'opt-s13-brief-rubbings',
            label: 'Match your Silent Sun obelisk rubbings against Norden’s humming tuning fork (Arcana)',
            topicTag: 'Session 11 Payoff',
            requiresAnyFlag: ['s11_osirion_rubbings_taken', 's11_secret_osirion_manifest'],
            stayOnTurn: true,
            skill: 'arcana',
            dc: 27,
            setsFlag: 's13_obelisk_chords_known',
            outcomes: {
              success:
                'The overtones lock into pure harmony! You isolate a counter-chord that will throw planar Aeon auditors Off-Guard if they bar the Colonnade!',
              failure:
                'The Sothis spire resonates a full octave deeper than the Mana Wastes obelisk, making quick calibration tricky.',
            },
          },
          {
            id: 'opt-s13-brief-disembark',
            label: 'Step down the gangplank onto the Lotus Quay toward the Sandswept Hall.',
            concludesConversation: true,
            outcomes: {
              success:
                'BOOM! Before your boots touch the second flagstone, a muffled Consortium acoustic charge erupts out in the papyrus shallows—and the river boils with charging megafauna!',
            },
          },
        ],
      },
    },
  },

  // 2. FIGHT 1: SPHINX RIVER EMBANKMENT (Moderate 80 XP · 3 Huge Animals · Pure Animal)
  'node-s13-river-embankment-fight': {
    id: 'node-s13-river-embankment-fight',
    type: 'combat',
    title: 'Stampede on the Sphinx River Quay',
    location: 'Sothis · Lotus Riverfront Embankment',
    encounter: S13_RIVER_EMBANKMENT_ENCOUNTER,
    victoryFlag: 's13_river_embankment_won',
    victoryNarration:
      'With a final echoing splash, the last stunned Behemoth Hippopotamus retreats downriver while the battered Deinosuchus slips back beneath the reeds—leaving the Sothis cargo feluccas intact! Grateful dock-wardens cheer as Venture-Captain Norden Balentiir escorts you up the shaded limestone stair into the Sandswept Hall.',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes at the Sandswept Hall fountain to Treat Wounds and Refocus before the scholar council convenes.',
    nextNodeId: 'node-s13-sothis-council-influence',
  },

  // 3. INFLUENCE SUBSYSTEM: COUNCIL OF THE SANDSWEPT HALL (3 Rounds · 3 NPCs)
  'node-s13-sothis-council-influence': {
    id: 'node-s13-sothis-council-influence',
    type: 'influence',
    title: 'Council of the Sandswept Hall: Winning Sothis’s Backing',
    location: 'Osirion · Pathfinder Lodge of Sothis',
    backdropUrl: sphinxRiverDocksMap,
    narration:
      'Cool sandalwood incense drifts through the pillared courtyard of the Sandswept Hall. Over three swift Influence rounds before the sun hits midday zenith—when the Consortium plans to drain the spire—earn the trust of High Sun-Scholar Nefreti, River-Captain Khafra, and Venture-Captain Norden Balentiir to unlock a bloodless Aeon mandate, a hidden canal flank, and Osirian solar wards!',
    totalRounds: 3,
    durationMinutes: 45,
    restAvailability: 'none',
    restReason: 'Midday zenith approaches quickly—coordinate with Sothis’s leaders now!',
    nextNodeId: 'node-s13-colonnade-approach',
    npcs: [
      {
        id: 'inf-s13-scholar-nefreti',
        name: 'High Sun-Scholar Nefreti',
        role: 'Keeper of the Lotus Quarter Archives',
        appearance: 'Crisp white linen robes trimmed in lapis-lazuli beadwork, carrying an ivory stylus and a royal Sothis charter seal.',
        portraitUrl: NPC_GENERATED_PORTRAITS.sunScholarNefreti,
        perceptionDC: 29,
        willDC: 29,
        discoverySkills: [
          {
            skill: 'religion',
            dc: 27,
            reveals: 'Nefreti respects ancient planar pacts and holds an authentic Azlanti-Osirian stewardship writ recognized by Axis monitors.',
            falseReveal: 'Nefreti is purely concerned with charging tourists admission fees.',
          },
          {
            skill: 'society',
            dc: 27,
            reveals: 'She blames reckless foreign treasure-hunters for waking the spire and wants proof you intend to stabilize, not loot, it.',
          },
        ],
        influenceSkills: [
          { skill: 'arcana', dc: 27, note: 'Explain the First Age resonance harmonics without triggering her ire.' },
          { skill: 'religion', dc: 27, note: 'Cite Osirian tenets of stewardship and cosmic balance.' },
          { skill: 'diplomacy', dc: 28, note: 'Pledge Grand Archive cooperation and full scholarly attribution.' },
        ],
        biases: ['Deeply proud of Osirion’s unbroken scholarly heritage.'],
        weaknesses: ['Respects genuine First Age academic rigor (-2 DC when referencing ancient lore).'],
        resistances: ['Brash threats or talk of smashing the obelisk (+2 DC to Intimidation).'],
        thresholds: [
          {
            points: 2,
            rewardTitle: 'Azimuth Plinth Notes',
            rewardDescription: 'Nefreti shares her temple rubbing noting the Four-Horizon Solar Plinth runs Dawn → Zenith → Dusk → Nadir.',
            setsFlag: 's13_nefreti_plinth_hint',
          },
          {
            points: 5,
            rewardTitle: 'Royal Stewardship Mandate',
            rewardDescription: 'Nefreti entrusts you with Sothis’s lapis stewardship seal—allowing your squad to bypass the planar Aeons in the Colonnade of Law without shedding blood!',
            setsFlag: 's13_colonnade_mandate',
          },
        ],
      },
      {
        id: 'inf-s13-captain-khafra',
        name: 'River-Captain Khafra',
        role: 'Sphinx River Barge-Guild Warden',
        appearance: 'Sun-bronzed veteran sailor with coiled rope scars, a curved bronze khopesh, and a sharp whistle tucked in his sash.',
        portraitUrl: NPC_GENERATED_PORTRAITS.riverCaptainKhafra,
        perceptionDC: 28,
        willDC: 28,
        discoverySkills: [
          {
            skill: 'survival',
            dc: 26,
            reveals: 'Khafra knows every flood-sluice and shaded irrigation culvert linking the Sphinx River directly to the Obelisk Courtyard.',
          },
          {
            skill: 'athletics',
            dc: 27,
            reveals: 'After seeing you stop the hippo stampede on his quay, he admires direct courage and plain talk.',
          },
        ],
        influenceSkills: [
          { skill: 'survival', dc: 26, note: 'Chart the dry irrigation culverts beneath the Aspis perimeter.' },
          { skill: 'athletics', dc: 27, note: 'Swap tales of holding the quay against charging river beasts.' },
          { skill: 'intimidation', dc: 28, note: 'Promise to drive the Aspis saboteurs permanently off his river.' },
        ],
        biases: ['Loyal to anyone who keeps his barge crews safe.'],
        weaknesses: ['Hates Aspis Consortium bullies tampering with river wildlife.'],
        resistances: ['Long-winded courtly flattery.'],
        thresholds: [
          {
            points: 2,
            rewardTitle: 'Aspis Watch-Schedule',
            rewardDescription: 'Khafra points out the Kholo scouts’ blind side along the eastern sandstone wall.',
            setsFlag: 's13_aspis_scouts_spotted',
          },
          {
            points: 5,
            rewardTitle: 'Unlocked Canal Flank Gate',
            rewardDescription: 'Khafra unlocks the sunken irrigation culvert straight into the Obelisk Courtyard—granting your squad +2 Initiative against the six-foe Aspis Strike Team!',
            setsFlag: 's13_flank_canal_opened',
          },
        ],
      },
      {
        id: 'inf-s13-norden-balentiir',
        name: 'Venture-Captain Norden Balentiir',
        role: 'Pathfinder Society Venture-Captain · Sothis',
        appearance: 'Immaculate desert explorer’s coat, brass Wayfinder polished to a mirror sheen, and keen strategist’s eyes.',
        portraitUrl: NPC_GENERATED_PORTRAITS.nordenBalentiir,
        perceptionDC: 29,
        willDC: 29,
        discoverySkills: [
          {
            skill: 'occultism',
            dc: 27,
            reveals: 'Norden carries an ancient Osirian solar blessing censer he holds in reserve for squads with an airtight tactical plan.',
          },
          {
            skill: 'crafting',
            dc: 27,
            reveals: 'He wants concrete mechanical countermeasures for draining an active First Age resonator safely.',
          },
        ],
        influenceSkills: [
          { skill: 'crafting', dc: 27, note: 'Lay out your cable-severing and harmonic grounding sequence.' },
          { skill: 'occultism', dc: 27, note: 'Detail how the Split-Astrolabe linked Absalom, Alkenstar, and Sothis.' },
          { skill: 'society', dc: 28, note: 'Coordinate Grand Archive and Horizon Hunters field protocols.' },
        ],
        biases: ['Admires thorough preparation and calm leadership under pressure.'],
        weaknesses: ['Eager to supply field wards to proven veteran Pathfinders.'],
        resistances: ['Reckless improvisation without a contingency plan.'],
        thresholds: [
          {
            points: 2,
            rewardTitle: 'Obelisk Emergency Shutoff Notes',
            rewardDescription: 'Norden briefs you on the spire dais’s copper couplings, helping you read its harmonic pattern.',
            setsFlag: 's13_norden_dais_brief',
          },
          {
            points: 5,
            rewardTitle: 'Solar Ward Blessing of Sothis',
            rewardDescription: 'Impressed by your veteran command, Norden anoints your squad with an Osirian solar ward—starting your party Blessed (+1 status to attacks) in the Sothis Spire Climax!',
            setsFlag: 's13_norden_ward_blessing',
          },
        ],
      },
    ],
  },

  // 4. EXPLORATION + FOUR-HORIZON SOLAR PLINTH PUZZLE (Bypassable Colonnade ahead!)
  'node-s13-colonnade-approach': {
    id: 'node-s13-colonnade-approach',
    type: 'exploration',
    title: 'The Lotus Colonnade: Threshold of the Awakening Spire',
    location: 'Sothis · Lotus Quarter Colonnade',
    backdropUrl: colonnadeLawMap,
    narration:
      'Towering lotus-capital columns cast cool stripes of shadow across the avenue leading to the Sothis Resonance Spire. Ahead, shimmering golden lines of planar geometry flicker between the pillars where Axis Aeon auditors stand watch—while an ancient four-dial sandstone Solar Plinth hums gently beside the outer archway.',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Ten minutes to study the plinth and ready your formation before stepping into the Colonnade.',
    nextNodeId: 'node-s13-colonnade-of-law-fight',
    nextLabel: 'Step Into the Lotus Colonnade Toward the Obelisk',
    hotspots: [
      {
        id: 'hs-s13-glyph-survey',
        exclusiveGroup: 's13-plinth-clues',
        label: 'Trace the First Age Sun-Arc Reliefs Along the Lotus Columns (Arcana)',
        description:
          'Read the carved solar progression encircling the archway to confirm the Solar Plinth’s exact alignment.',
        skill: 'arcana',
        dc: 28,
        setFlagOnSuccess: 's13_solar_reliefs_read',
        outcomes: {
          success:
            'Crystal clear! The relief depicts the sun’s path across the Sphinx River from east to midnight: Dawn, Zenith, Dusk, and Nadir!',
          failure:
            'Sand-blasted cartouches blur two of the intermediate horizons.',
        },
      },
      {
        id: 'hs-s13-glyph-survey-magic',
        exclusiveGroup: 's13-plinth-clues',
        label: 'Read the Ancient Azlanti-Osirian Script with Magic (Translate, Truespeech, Read Aura, or Clairvoyance)',
        description:
          'Decode the weathered solar reliefs instantaneously or peer directly inside the stone dial tumblers.',
        utilitySpell: { names: ['Translate', 'Truespeech', 'Read Aura', 'Clairvoyance'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's13_solar_reliefs_read',
        outcomes: {
          success:
            'Every hieroglyphic line illuminates cleanly: Dawn → Zenith → Dusk → Nadir!',
        },
      },
      {
        id: 'hs-s13-aeon-telemetry',
        label: 'Measure the Colonnade’s Planar Lattice Frequencies (Occultism)',
        description:
          'Time the rhythmic chime-pulse of the approaching Aeon monitors to find the exact gap in their geometric vigilance.',
        skill: 'occultism',
        dc: 29,
        setFlagOnSuccess: 's13_obelisk_chords_known',
        outcomes: {
          success:
            'Got it! Matching the spire’s low harmonic cadence will rattle the Colonnade’s planar monitors Off-Guard on Round 1!',
          failure:
            'The crisp Axis resonance shifts pitch faster than your tuning fork can mirror.',
        },
      },
      {
        id: 'hs-s13-aspis-cache',
        label: 'Crack the Aspis Vanguard’s Concealed Sand-Chest Behind Pillar Four (Thievery)',
        description:
          'Disarm the Consortium’s brass trip-pin and claim a stashed field supply case before their scouts return.',
        skill: 'thievery',
        dc: 29,
        lootFound: {
          name: 'Armor Potency (+2)',
          gpValue: 1060,
          description: 'Masterwork +2 armor potency runestone stashed by Aspis supply runners for Strike-Captain Veyra.',
          equipmentSourceId: 'equipment:4Hb8tvvWFtykbZhG',
        },
        outcomes: {
          criticalSuccess:
            'Effortless! You disarm the snap-pin without a click and pocket an intact +2 Armor Potency runestone!',
          success:
            'Click! The sand-chest pops open cleanly, revealing a +2 Armor Potency runestone!',
          failure:
            'The sand-caked tumbler jams tight before you can force the clasp.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s13-solar-obelisk-dials',
      title: 'The Four-Horizon Solar Plinth',
      subtitle: 'Azlanti-Osirian Azimuth Dial Puzzle',
      prompt:
        'Four gilded sandstone rings crown the outer Spire archway, each etched with the cardinal phases of the Osirian sun. Rotate all four azimuth rings into their true First Age solar sequence to open the shaded eastern stair and claim the niche’s ceremonial relic.',
      dials: [
        { id: 'dial-1', label: 'First Ring (East)', options: ['Dawn', 'Zenith', 'Dusk', 'Nadir'], correctOption: 'Dawn' },
        { id: 'dial-2', label: 'Second Ring (South)', options: ['Dawn', 'Zenith', 'Dusk', 'Nadir'], correctOption: 'Zenith' },
        { id: 'dial-3', label: 'Third Ring (West)', options: ['Dawn', 'Zenith', 'Dusk', 'Nadir'], correctOption: 'Dusk' },
        { id: 'dial-4', label: 'Fourth Ring (North)', options: ['Dawn', 'Zenith', 'Dusk', 'Nadir'], correctOption: 'Nadir' },
      ],
      clueFlags: [
        { flag: 's13_nefreti_plinth_hint', hint: 'High Sun-Scholar Nefreti’s notes confirm the rings trace the full solar arc: Dawn → Zenith → Dusk → Nadir.' },
        { flag: 's13_solar_reliefs_read', hint: 'The Lotus Column reliefs depict the sun rising at Dawn, peaking at Zenith, sinking at Dusk, and passing through Nadir.' },
      ],
      bypassSkill: 'religion',
      bypassDc: 29,
      failureHint: 'Follow the sun’s daily journey across the desert sky: Dawn, Zenith, Dusk, Nadir.',
      setsFlagOnSolve: 's13_solar_plinth_aligned',
      lootReward: {
        name: 'Sothis Sun-Gold Medallions (350 gp)',
        gpValue: 350,
        description: 'Ceremonial gold solar tokens from the opened archway niche—plus an unguarded shadow-stair giving +2 Initiative in the Spire Climax!',
      },
      solveNarration:
        'Stone gears glide smoothly inside the plinth! A hidden sun-gold niche springs open with 350 gp in ceremonial medallions while unsealing the shaded eastern stair straight onto the Spire dais (+2 Initiative in the Spire Climax)!',
      failNarration:
        'A low sandstone rumble locks the azimuth rings in place—time to press ahead down the main Colonnade.',
    },
  },

  // 5. FIGHT 2: COLONNADE OF LAW (Moderate 80 XP · 4 Monitors · Pure Monitor · Bypassable!)
  'node-s13-colonnade-of-law-fight': {
    id: 'node-s13-colonnade-of-law-fight',
    type: 'combat',
    title: 'Colonnade of Law: Planar Aeon Auditors',
    location: 'Sothis · Lotus Approach Colonnade',
    encounter: S13_COLONNADE_OF_LAW_ENCOUNTER,
    victoryFlag: 's13_colonnade_of_law_won',
    victoryNarration:
      'With a resonant chime, the Vigilia Arbiter bows its crystalline helm in silent acknowledgement of your resolve before dissolving with its Axiomite and Theletos attendants into shimmering golden motes! Ahead, shouts and bronze blades ring out inside the Obelisk Courtyard!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Take ten minutes behind the lotus columns to patch wounds and Refocus before storming the Obelisk Courtyard!',
    nextNodeId: 'node-s13-courtyard-strike-fight',
  },
};
