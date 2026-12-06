import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S15_PARCHED_DUNES_RIDGE_ENCOUNTER,
  S15_SUN_LENS_TERRACES_ENCOUNTER,
  S15_MIRROR_GALLERY_VANGUARD_ENCOUNTER,
} from './sessionFifteenEncounters';

const parchedDunesRidgeMap = FUTURE_SESSION_BATTLEMAPS.parchedDunesRidgeMap;
const pharaohObservatoryMap = FUTURE_SESSION_BATTLEMAPS.pharaohObservatoryMap;

export const nodes: Record<string, SessionNode> = {
  // 1. BRIEFING + LAUNCH: VENTURE-CAPTAIN NORDEN BALENTIIR AT THE PARCHED DUNES EDGE
  'node-s15-dunes-briefing': {
    id: 'node-s15-dunes-briefing',
    type: 'conversation',
    title: 'Dawn on the Sea of Sand: The Race for the Pharaoh’s Mirror',
    location: 'Osirion · Parched Dunes Staging Oasis',
    backdropUrl: parchedDunesRidgeMap,
    npcId: 'npc-norden-balentiir',
    introNarration:
      'Red dawn breaks over rolling dunes as Venture-Captain Norden Balentiir checks the linen sails of three Pathfinder sand-skiffs! Far to the southwest, a shimmering plume of desert dust betrays Senior Lieutenant Khatem’s Split-Astrolabe vanguard racing toward a buried First Age sky-observatory before solar noon!',
    startTurnId: 'turn-s15-brief-open',
    returnNodeId: 'node-s15-dune-skiff-chase',
    nextNodeId: 'node-s15-dune-skiff-chase',
    restAvailability: 'full',
    restReason: 'The oasis staging camp is secure before dawn—complete your Daily Preparations and water wards before the sand-skiff race.',
    turns: {
      'turn-s15-brief-open': {
        id: 'turn-s15-brief-open',
        speakerName: 'Venture-Captain Norden Balentiir',
        speakerRole: 'Master of the Sandswept Hall · Sothis Lodge',
        text:
          '“No time to spare, Pathfinders! Our desert scouts confirmed Sage-Pharaoh Akhet-Ra’s warning: Senior Lieutenant Khatem—one of the Split-Astrolabe’s fiercest commanders—is hauling bronze lens-cranks straight for the buried Pharaoh’s Mirror! If he locks that forty-foot solar dish onto Absalom’s Starstone at high noon, the harmonic pulse will shake the Inner Sea all the way to drowned Azlant! Rig your harnesses—we’re racing their convoy over the Parched Dunes Ridge!”',
        isTopicHub: true,
        hubPrompt: 'Prepare your sand-skiff and review your Osirian relics before launching:',
        options: [
          {
            id: 'opt-s15-brief-scarab',
            label: 'Attune Sage-Pharaoh Akhet-Ra’s Singing Scarab Relic to the southern horizon (Occultism)',
            topicTag: 'Session 14 Payoff',
            requiresFlag: 's14_singing_scarab_relic',
            stayOnTurn: true,
            skill: 'occultism',
            dc: 28,
            setsFlag: 's15_oasis_riddle_answered',
            outcomes: {
              criticalSuccess:
                'The lapis scarab sings a crystal chord! It reveals the First Age greeting passphrase used by the observatory’s oasis Sphinxes—catching the terrace guardians Off-Guard on Round 1!',
              success:
                'Akhet-Ra’s scarab whispers an ancient oasis greeting that will rattle the Sun-Lens Terrace guardians Off-Guard on Round 1!',
              failure:
                'The scarab hums steadily toward the buried observatory, ready to disrupt Khatem’s mirror wards.',
            },
          },
          {
            id: 'opt-s15-brief-launch',
            label: 'Unfurl the sand-skiff sails and race the Split-Astrolabe convoy across the Parched Dunes!',
            concludesConversation: true,
            outcomes: {
              success:
                'Hot desert wind snaps the canvas taut! Your Pathfinder skiff surges over the first golden crest as Khatem’s blasting-sleds thunder across the parallel ridge!',
            },
          },
        ],
      },
    },
  },

  // 2. CHASE SUBSYSTEM: SAND-SKIFF RACE ACROSS THE PARCHED DUNES (4 Rounds · 3 Obstacles)
  'node-s15-dune-skiff-chase': {
    id: 'node-s15-dune-skiff-chase',
    type: 'chase',
    title: 'Thunder Over the Sands: Sand-Skiff Race to the Ridge',
    location: 'Osirion · Parched Dunes Shifting Crest',
    backdropUrl: parchedDunesRidgeMap,
    narration:
      'Sand sprays like golden surf off your skiff’s iron runners as the Split-Astrolabe’s blasting convoy tears toward the sandstone ridge ahead! Beat Khatem’s rearguard across three blistering desert hazards before their black-powder charges rouse the sleeping ridge predator!',
    quarryName: 'Khatem’s Blasting-Sled Vanguard',
    maxRounds: 4,
    quarryLeadStart: 1,
    restAvailability: 'none',
    restReason: 'Your sand-skiff is skimming at breakneck speed across the dunes—hold fast!',
    winFlag: 's15_dune_race_won',
    loseFlag: 's15_dune_race_lost',
    winSummary:
      'You cut cleanly across Khatem’s lead runner and take the high sandstone causeway first (+2 Initiative)! Behind you, the cabal’s panicked rearguard detonates a black-powder flare that wakes an ancient volcanic shadow beneath the cliffs!',
    loseSummary:
      'Khatem’s blasting-sleds clear the pass moments ahead of you—tossing alchemical thunder-charges into the sandstone fissure behind them to wake a massive volcanic guardian straight across your path!',
    nextNodeId: 'node-s15-parched-dunes-ridge-fight',
    obstacles: [
      {
        id: 'obs-s15-singing-sink',
        stageNumber: 1,
        title: 'Singing Quicksand Basin',
        description: 'A bowl of wind-whipped quicksand threatens to bog down the skiff’s iron runners as crosswinds howl.',
        chasePointsRequired: 3,
        approaches: [
          {
            id: 'app-s15-1-surv',
            label: 'Read the Packed Windward Crust & Steer the Hard Rim (Survival)',
            skill: 'survival',
            dc: 28,
            flavor: 'Spot the firmer ripple-lines where dry sandstone lies inches below the drift.',
          },
          {
            id: 'app-s15-1-ath',
            label: 'Haul the Main Sheet Hard to Lift the Skiff’s Bow (Athletics)',
            skill: 'athletics',
            dc: 28,
            flavor: 'Muscle the boom taut so the wind planes the runners straight across the soft pocket.',
          },
          {
            id: 'app-s15-1-nat',
            label: 'Catch the Thermal Updraft Rising Off the Alkali Flat (Nature)',
            skill: 'nature',
            dc: 27,
            flavor: 'Time a sudden desert gust to skim cleanly across the sinking basin.',
          },
        ],
      },
      {
        id: 'obs-s15-shattered-colonnade',
        stageNumber: 2,
        title: 'Half-Buried Obelisk Spines',
        description: 'Jagged tops of ancient sandstone obelisks jut through the dune crest like stone shark-fins straight in your path!',
        chasePointsRequired: 3,
        approaches: [
          {
            id: 'app-s15-2-acro',
            label: 'Bank the Skiff on One Runner Through the Stone Gap (Acrobatics)',
            skill: 'acrobatics',
            dc: 29,
            flavor: 'Thread the narrow stone corridor at forty miles an hour without clipping a sail spar.',
          },
          {
            id: 'app-s15-2-craft',
            label: 'Reinforce the Iron Rudder-Pin Mid-Turn (Crafting)',
            skill: 'crafting',
            dc: 28,
            flavor: 'Brace the steering yoke so a sharp hair-pin carve won’t snap the tiller.',
          },
          {
            id: 'app-s15-2-arc',
            label: 'Read the Ancient Obelisk Spacing Pattern (Arcana)',
            skill: 'arcana',
            dc: 28,
            flavor: 'First Age builders spaced colonnades symmetrically—predict the clean center avenue.',
          },
        ],
      },
      {
        id: 'obs-s15-cabal-flare-wall',
        stageNumber: 3,
        title: 'Cabal Alchemical Smoke & Cinder Squall',
        description: 'Khatem’s rearguard hurls blinding magnesium flares and thunder-pots across the sandstone pass!',
        chasePointsRequired: 3,
        approaches: [
          {
            id: 'app-s15-3-surv',
            label: 'Hold Bearing by the Midday Sun Through the Smoke (Survival)',
            skill: 'survival',
            dc: 29,
            flavor: 'Keep the skiff lined straight on the ridge notch without losing a single stride.',
          },
          {
            id: 'app-s15-3-thief',
            label: 'Snag & Hurl Back a Live Trailing Smoke-Pot (Thievery)',
            skill: 'thievery',
            dc: 29,
            flavor: 'Whip a grappling line to deflect the cabal’s flare canister off your deck.',
          },
          {
            id: 'app-s15-3-int',
            label: 'Roar a Challenge That Rattles the Cabal Sled-Driver (Intimidation)',
            skill: 'intimidation',
            dc: 29,
            flavor: 'Force Khatem’s trailing pilot to flinch wide into loose gravel.',
          },
        ],
      },
    ],
  },

  // 3. FIGHT 1: PARCHED DUNES RIDGE (Moderate 80 XP · Solo Huge Adult Cinder Dragon · Pure Dragon!)
  'node-s15-parched-dunes-ridge-fight': {
    id: 'node-s15-parched-dunes-ridge-fight',
    type: 'combat',
    title: 'Ash Over the Dunes: The Awakened Cinder Dragon',
    location: 'Osirion · Parched Dunes Sandstone Ridge',
    encounter: S15_PARCHED_DUNES_RIDGE_ENCOUNTER,
    victoryFlag: 's15_cinder_dragon_defeated',
    victoryNarration:
      'With an earth-shaking bellow that scatters glowing embers across the dunes, the colossal Adult Cinder Dragon folds its charred wings and crashes down the cliffside! Ahead beyond the smoke lies a verdant emerald oasis crowning the buried Pharaoh’s Observatory—ringed by ancient palms and six gleaming winged Sphinxes!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes in the shadow of the ridge arch to Treat Wounds and Refocus before advancing onto the Sun-Lens Terraces!',
    nextNodeId: 'node-s15-sun-lens-terraces-fight',
  },

  // 4. FIGHT 2: SUN-LENS OUTER TERRACES (Moderate 80 XP · 8 Foes: 2 Arboreal Regents + 6 Sphinxes · Plant + Beast!)
  'node-s15-sun-lens-terraces-fight': {
    id: 'node-s15-sun-lens-terraces-fight',
    type: 'combat',
    title: 'The Oasis Terraces: Palm-Regents & Pride of Sphinxes',
    location: 'Osirion · Sun-Lens Outer Terraces',
    encounter: S15_SUN_LENS_TERRACES_ENCOUNTER,
    victoryFlag: 's15_sun_lens_terraces_won',
    victoryNarration:
      'The last battered Sphinx spreads its gilded wings and glides respectfully up to the sun-baked cliffs as the two ancient Arboreal Regents root back peacefully beside the emerald pool! Straight ahead yawns the bronze-rimmed entry dome of the buried Pharaoh’s Observatory!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Drink cool water from the emerald oasis spring and take up to twenty minutes to Treat Wounds and Refocus before descending into the observatory dome.',
    nextNodeId: 'node-s15-observatory-approach',
  },

  // 5. EXPLORATION + OBSERVATORY STAR-DIAL PUZZLE (Bypassable Girtablilu Vanguard!)
  'node-s15-observatory-approach': {
    id: 'node-s15-observatory-approach',
    type: 'exploration',
    title: 'Threshold of the Buried Dome: The Lens Gallery Approach',
    location: 'Osirion · Pharaoh’s Observatory Outer Dome',
    backdropUrl: pharaohObservatoryMap,
    narration:
      'Blinding shafts of desert sun pierce brass ceiling louvers into the cool marble dome of the First Age sky-observatory. Down the main focusing corridor, Girtablilu sentries and a Split-Astrolabe Mage Knight guard the archway—while a narrow sand-conduit sluice and a four-ring Star-Chart Azimuth Dial frame the side vestibule.',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Solar noon is barely fifteen minutes away—act decisively!',
    nextNodeId: 'node-s15-mirror-gallery-fight',
    nextLabel: 'Advance Into the Focusing Lens Gallery',
    hotspots: [
      {
        id: 'hs-s15-sand-conduit',
        exclusiveGroup: 's15-gallery-bypass',
        label: 'Unseal & Slip Through the Dry Sand-Conduit Sluice Around the Vanguard (Stealth)',
        description:
          'Crawl past the focusing gallery’s bronze counterweight shaft to drop directly onto the Southern Mirror balcony without fighting the Girtablilu sentries!',
        skill: 'stealth',
        dc: 30,
        setFlagOnSuccess: 's15_vanguard_bypassed',
        outcomes: {
          success:
            'Silent as desert wind! Your squad slips cleanly behind the bronze counterweight shaft—bypassing the Girtablilu vanguard entirely!',
          failure:
            'Loose quartz grit cascades down the chute, tipping off the gallery sentries ahead.',
        },
      },
      {
        id: 'hs-s15-sand-conduit-magic',
        exclusiveGroup: 's15-gallery-bypass',
        label: 'Bypass the Focusing Gallery with Infiltration Magic (Invisibility, Translocate, Passwall, or Ethereal Jaunt)',
        description:
          'Slip invisibly past the Girtablilu sentries or phase straight through the counterweight bulkhead toward the Southern Mirror.',
        utilitySpell: { names: ['Invisibility', 'Translocate', 'Passwall', 'Ethereal Jaunt', 'Misty Form'], minRank: 4, minutes: 1 },
        setFlagOnSuccess: 's15_vanguard_bypassed',
        outcomes: {
          success:
            'Flawless arcane infiltration! You glide completely past the focusing gallery sentries straight to the Southern Mirror turntable!',
        },
      },
      {
        id: 'hs-s15-prism-flash',
        label: 'Tilt the Overhead Brass Louver to Dazzle the Lens Gallery (Crafting)',
        description:
          'Angle a corridor sun-mirror to flash harsh midday glare down into the vanguard’s eyes.',
        skill: 'crafting',
        dc: 29,
        setFlagOnSuccess: 's15_gallery_prism_flashed',
        outcomes: {
          success:
            'Brilliant glare floods the corridor—giving your squad +2 Initiative if you engage the Lens Gallery vanguard!',
          failure:
            'The sand-pitted brass gear squeals loudly before sticking halfway.',
        },
      },
      {
        id: 'hs-s15-star-plaque',
        label: 'Read the Ancient Azlanti-Osirian Star-Chart Plaque (Arcana)',
        description:
          'Inspect the bronze star-plate beside the side vestibule to confirm the observatory’s four celestial bearings.',
        skill: 'arcana',
        dc: 28,
        setFlagOnSuccess: 's15_star_plaque_read',
        outcomes: {
          success:
            'Clear as starlight! The four First Age alignment quadrants run: Starstone → Sothis → Mirror → Azlant!',
          failure:
            'Corroded bronze inlays hide two of the intermediate star glyphs.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s15-observatory-azimuth',
      title: 'The Pharaoh’s Star-Chart Azimuth Dial',
      subtitle: '4-Ring Celestial Bearing Puzzle',
      prompt:
        'Four interlocking bronze celestial rings lock the observatory’s high-balcony overlook. Align all four rings along the Split-Astrolabe’s true harmonic relay sequence to unlock the elevation ledge and claim the astronomer’s cache!',
      dials: [
        { id: 'ring-1', label: 'Origin Focus', options: ['Starstone', 'Sothis', 'Mirror', 'Azlant'], correctOption: 'Starstone' },
        { id: 'ring-2', label: 'River Relay', options: ['Starstone', 'Sothis', 'Mirror', 'Azlant'], correctOption: 'Sothis' },
        { id: 'ring-3', label: 'Desert Lens', options: ['Starstone', 'Sothis', 'Mirror', 'Azlant'], correctOption: 'Mirror' },
        { id: 'ring-4', label: 'Sunken Echo', options: ['Starstone', 'Sothis', 'Mirror', 'Azlant'], correctOption: 'Azlant' },
      ],
      clueFlags: [
        { flag: 's15_star_plaque_read', hint: 'The bronze star-plate confirms the relay chain: Starstone → Sothis → Mirror → Azlant.' },
        { flag: 's14_singing_scarab_relic', hint: 'Akhet-Ra’s revelation traced the chain from Absalom’s Starstone through Sothis and the Pharaoh’s Mirror to sunken Azlant.' },
      ],
      bypassSkill: 'occultism',
      bypassDc: 29,
      failureHint: 'Trace the network’s path from Absalom to the Arcadian Ocean: Starstone, Sothis, Mirror, Azlant.',
      setsFlagOnSolve: 's15_azimuth_key_solved',
      lootReward: {
        name: 'Gold Astrolabe Prisms (450 gp)',
        gpValue: 450,
        description: 'Calibrated First Age gold-quartz prisms—plus clear sightlines from the high balcony granting +2 Initiative in the Pharaoh’s Mirror Climax!',
      },
      solveNarration:
        'Brass teeth click into crisp alignment! The astronomer’s vault yields 450 gp in gold astrolabe prisms while unlocking the high overlook straight above the Southern Mirror (+2 Initiative in the Climax)!',
      failNarration:
        'The seized azimuth rings refuse to budge—time to press on toward the Southern Mirror!',
    },
  },

  // 6. FIGHT 3: MIRROR GALLERY VANGUARD (Moderate 80 XP · 4 Foes · Beast + Humanoid · Bypassable!)
  'node-s15-mirror-gallery-fight': {
    id: 'node-s15-mirror-gallery-fight',
    type: 'combat',
    title: 'Lens Gallery: The Girtablilu Vanguard',
    location: 'Buried Observatory · Outer Focusing Corridor',
    encounter: S15_MIRROR_GALLERY_VANGUARD_ENCOUNTER,
    victoryFlag: 's15_mirror_gallery_won',
    victoryNarration:
      'The Girtablilu Seer’s staff clatters across the marble mosaic as the fallen Mage Knight’s wards shatter! Beyond the grand gilded arch roars the blinding white-gold light of the forty-foot Pharaoh’s Mirror—already pivoting toward Absalom!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Take ten rapid minutes behind the marble mirror pylons to Treat Wounds and Refocus before confronting Senior Lieutenant Khatem!',
    nextNodeId: 'node-s15-pharaohs-mirror-climax',
  },
};
