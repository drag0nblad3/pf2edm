import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S17_PLANAR_SQUALL_ENCOUNTER,
  S17_RIME_SHOALS_ENCOUNTER,
  S17_OUTER_PICKET_ENCOUNTER,
} from './sessionSeventeenEncounters';

/**
 * Act V · Session 17 Nodes (Part 1: Launch through Fight 3)
 */

const expeditionShipMap = FUTURE_SESSION_BATTLEMAPS.expeditionShipMap;
// TODO(act5-art): swap to arcadianReefShoalsMap once generated
const rimeGlassShoalsMap = FUTURE_SESSION_BATTLEMAPS.arcadianReefShoalsMap;

export const nodes: Record<string, SessionNode> = {
  // 1. ACT V OPENING BRIEFING: CALISRO BENARRY, TESSA VANE & CORIN VANCE ABOARD THE STARSTONE'S WAKE
  'node-s17-arcadian-launch': {
    id: 'node-s17-arcadian-launch',
    type: 'conversation',
    title: 'Western Passage Briefing Aboard the Starstone’s Wake',
    location: 'Arcadian Ocean · Quarterdeck of the Starstone’s Wake',
    backdropUrl: expeditionShipMap,
    npcId: 'npc-calisro',
    introNarration:
      'Salt spray lashes the runed bronze figurehead of the warded Pathfinder caravel *Starstone’s Wake* as the storm-wall of shattered Azlant rises like bruised glass along the western horizon! Beneath the swaying binnacle lantern, Venture-Captain Calisro Benarry spreads Setep-Khar’s captured ocean charts beside Archivist Tessa Vane, Bosun-Navigator Tali Korran, and Hydrographer Corin Vance.',
    startTurnId: 'turn-s17-launch-open',
    returnNodeId: 'node-s17-planar-squall-fight',
    nextNodeId: 'node-s17-planar-squall-fight',
    restAvailability: 'full',
    restReason: 'The outer swell is still clear of Azlant’s storm-wall—finish Level 14 Daily Preparations before crossing the line!',
    turns: {
      'turn-s17-launch-open': {
        id: 'turn-s17-launch-open',
        speakerName: 'Venture-Captain Calisro Benarry',
        speakerRole: 'Leader of the Horizon Hunters · Expedition Captain',
        text:
          '“Welcome to the edge of the world, Pathfinders! Ahead beyond that violet squall-wall lie the drowned outer spires of pre-Earthfall Azlant—where Tessa’s needles say the master echo answering Osirion’s relays is pulsing. Between us and a sheltered anchorage stand a planar squall, the razor ice of the Rime-Glass Shoals, and whatever alghollthu garrison still patrols the sunken sea-wall. Check your rigging and speak up—how are we threading the Western Passage?”',
        isTopicHub: true,
        hubPrompt: 'Coordinate the crossing with Venture-Captain Calisro Benarry, Corin Vance, and Bosun Tali Korran:',
        options: [
          {
            id: 'opt-s17-launch-corin-charts',
            label: 'Cross-reference Corin Vance’s saved Diobel hydrographic charts to plot the slack-water channel (Survival)',
            topicTag: 'Session 6 Payoff',
            requiresFlag: 's6_hydrographic_charts_saved',
            stayOnTurn: true,
            skill: 'survival',
            dc: 30,
            setsFlag: 's17_shoals_bypassed',
            outcomes: {
              criticalSuccess:
                'Hydrographer Corin Vance grins ear to ear as the soundings align to the fathom! Plotting the deep slack-water trench lets the *Starstone’s Wake* glide cleanly around the Rime-Glass Shoals ambush without firing a shot!',
              success:
                'Corin’s saved reef charts mark a quiet deep-water channel right beneath the frost line—unlocking a bloodless bypass around the Rime-Glass Shoals!',
              failure:
                'Shifting glacial tides blur the outer bearings, though you’ll have another chance to read the shoals at the Astrolabe Helm.',
            },
          },
          {
            id: 'opt-s17-launch-crows-nest',
            label: 'Climb the warded foremast with Bosun Tali Korran to track the breakwater wake-lines (Survival)',
            topicTag: 'Breakwater Recon',
            stayOnTurn: true,
            skill: 'survival',
            dc: 32,
            setsFlag: 's17_picket_spotted',
            outcomes: {
              success:
                'Sharp eyes through the sea-mist! You spot bioluminescent surge-trails and coral-armored automata patrolling the half-submerged marble sea-wall—catching the Drowned Spire Outer Picket Off-Guard on Round 1!',
              failure:
                'Blowing spindrift hides the drowned breakwater until the caravel closes range.',
            },
          },
          {
            id: 'opt-s17-launch-astrolabe-clue',
            label: 'Inspect Calisro’s pre-Earthfall Azlanti navigation rubric with Archivist Tessa Vane (Arcana)',
            topicTag: 'Astrolabe Clue',
            stayOnTurn: true,
            skill: 'arcana',
            dc: 31,
            setsFlag: 's17_astrolabe_bearings_known',
            outcomes: {
              success:
                'Tessa taps the silver compass ring triumphantly: “Azlanti captains always dial their entry bearings from open sea inward: West-Current → Star-Trough → Reef-Gate → Drowned-Spire!”',
              failure:
                'Water-stained bronze glyphs blur in the rolling cabin light—you’ll have to puzzle out the Astrolabe Helm firsthand.',
            },
          },
          {
            id: 'opt-s17-launch-set-sail',
            label: 'Sound all hands on deck and drive the Starstone’s Wake straight into the Western Passage!',
            concludesConversation: true,
            outcomes: {
              success:
                'Calisro Benarry spins the brass wheel hard to port as violet lightning splits the clouds overhead: “Hold fast, Pathfinders—something huge just broke the swell off our bow!”',
            },
          },
        ],
      },
    },
  },

  // 2. FIGHT 1: PLANAR SQUALL OF THE WESTERN PASSAGE (Moderate 80 XP · 3 Foes · 24×32 Standard)
  'node-s17-planar-squall-fight': {
    id: 'node-s17-planar-squall-fight',
    type: 'combat',
    title: 'Planar Squall of the Western Passage',
    location: 'Arcadian Ocean · Deck of the Starstone’s Wake',
    encounter: S17_PLANAR_SQUALL_ENCOUNTER,
    victoryFlag: 's17_planar_squall_won',
    victoryNarration:
      'With a deafening hiss, the Gargantuan Sea Serpent slips bleeding back beneath the waves as both violet Destiny Tempests unravel into harmless sea-mist! Bosun Tali Korran lashes the shattered fore-rail while Calisro points dead ahead—where jagged turquoise ice-stacks of the Rime-Glass Shoals shimmer in the eerie Azlanti twilight!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes below the warded forecastle to Treat Wounds and Refocus before entering the Rime-Glass Shoals.',
    nextNodeId: 'node-s17-shoals-navigation',
  },

  // 3. EXPLORATION + FOUR-CURRENT ASTROLABE HELM PUZZLE (Bypassable Shoals + Diving-Bell Lockers!)
  'node-s17-shoals-navigation': {
    id: 'node-s17-shoals-navigation',
    type: 'exploration',
    title: 'The Rime-Glass Shoals & Astrolabe Helm',
    location: 'Outer Azlant · Frost-Bound Shoal Approach',
    backdropUrl: rimeGlassShoalsMap,
    narration:
      'Towers of frost-sheathed basalt rise like broken teeth from turquoise water while strange siren-song drifts off the ice shelves ahead! Bolted to the forward navigation deck stands a salvaged First Age Four-Current Astrolabe Helm linked directly to Calisro’s sealed Azlanti diving-bell lockers.',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Ten minutes to sound the shoals and align the Astrolabe Helm before the tide turns!',
    nextNodeId: 'node-s17-rime-shoals-fight',
    nextLabel: 'Steer Into the Rime-Glass Shoals',
    hotspots: [
      {
        id: 'hs-s17-shoals-slackwater',
        exclusiveGroup: 's17-shoals-route',
        label: 'Sound the Deep Slack-Water Channel Past the Iceberg Reef (Nature or Survival)',
        description:
          'Thread the narrow cold-current fissure along the southern shelf to slip past the Tide Giant and Rusalka unseen.',
        skill: 'nature',
        dc: 32,
        setFlagOnSuccess: 's17_shoals_bypassed',
        outcomes: {
          success:
            'Masterful seamanship! The keel clears the submerged glacier ridge by inches, carrying your squad silently past the Rime-Glass Shoals straight toward the Drowned Spire breakwater!',
          failure:
            'A submerged rime-spur scrapes the hull—siren laughter echoes from the fog as the shoal guardians surge upward!',
        },
      },
      {
        id: 'hs-s17-shoals-magic-passage',
        exclusiveGroup: 's17-shoals-route',
        label: 'Shroud the Caravel’s Wake & Hull with Magic (Control Water, Hallucinatory Terrain, Invisibility, or Pass without Trace)',
        description:
          'Mask the ship’s bow wave or bend the frozen tide-channels cleanly around the Iceberg Reef ambush.',
        utilitySpell: { names: ['Control Water', 'Hallucinatory Terrain', 'Invisibility', 'Pass without Trace'], minRank: 5, minutes: 1 },
        setFlagOnSuccess: 's17_shoals_bypassed',
        outcomes: {
          success:
            'Your magic parts the freezing surf in dead silence—gliding straight past the Rime-Glass Shoals ambush unscathed!',
        },
      },
      {
        id: 'hs-s17-picket-spyglass',
        label: 'Study the Distant Breakwater Sea-Wall Through Corin’s Brass Spyglass (Survival)',
        description:
          'Track the patrol cadence of the sunken sea-wall’s aquatic elementals and coral automata before making landfall.',
        skill: 'survival',
        dc: 31,
        setFlagOnSuccess: 's17_picket_spotted',
        outcomes: {
          success:
            'You clock the exact gap between cyan rune-surges along the sea-wall—catching the 6-foe Outer Picket Off-Guard on Round 1!',
          failure:
            'Low storm fog swallows the far marble wall before you can trace their patrol lines.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s17-four-current-astrolabe',
      title: 'The Four-Current Astrolabe Helm',
      subtitle: '4-Dial Azlanti Nautical Bearing Puzzle',
      prompt:
        'Four concentric orichalcum compass rings lock both the *Starstone’s Wake*’s Azlanti diving-bell lockers and its harbor tide-predictor. Align each ring from open Arcadian sea inward to shattered Azlant’s harbor spire!',
      dials: [
        { id: 'ring-1', label: 'Outer Ocean Ring', options: ['West-Current', 'Star-Trough', 'Reef-Gate', 'Drowned-Spire'], correctOption: 'West-Current' },
        { id: 'ring-2', label: 'Deep Trench Ring', options: ['West-Current', 'Star-Trough', 'Reef-Gate', 'Drowned-Spire'], correctOption: 'Star-Trough' },
        { id: 'ring-3', label: 'Outer Breakwater Ring', options: ['West-Current', 'Star-Trough', 'Reef-Gate', 'Drowned-Spire'], correctOption: 'Reef-Gate' },
        { id: 'ring-4', label: 'Inner Harbor Ring', options: ['West-Current', 'Star-Trough', 'Reef-Gate', 'Drowned-Spire'], correctOption: 'Drowned-Spire' },
      ],
      clueFlags: [
        { flag: 's17_astrolabe_bearings_known', hint: 'Tessa’s navigation rubric spells out the exact inward sequence: West-Current → Star-Trough → Reef-Gate → Drowned-Spire.' },
        { flag: 's16_azlant_charts_secured', hint: 'Setep-Khar’s ocean charts trace the approach from West-Current across the Star-Trough through the Reef-Gate to the Drowned-Spire.' },
      ],
      bypassSkill: 'crafting',
      bypassDc: 33,
      failureHint: 'Trace the voyage inward from open ocean to the harbor spire: West-Current, Star-Trough, Reef-Gate, Drowned-Spire.',
      setsFlagOnSolve: 's17_calisro_depth_bells',
      lootReward: {
        name: 'Trident of the Azarketis (Greater)',
        gpValue: 1300,
        description: 'Sea-forged Azlanti commander’s trident unsealed inside the diving-bell locker—plus pressure-warded bathysphere bells (+2 Initiative in Fight 4 & enables a silent-running Kraken bypass in Session 20)!',
        equipmentSourceId: 'equipment:jpZWi0zkXM8rVYqW',
      },
      solveNarration:
        'CLACK-CHIME! Four orichalcum rings lock in shimmering turquoise harmony! The sealed Azlanti bathysphere locker springs open—revealing pressure-warded First Age diving bells and a gleaming *Greater Trident of the Azarketis* while clocking the exact breakwater tide drop (+2 Initiative in Fight 4)!',
      failNarration:
        'The salt-stiffened compass rings refuse to seat—Calisro calls the helm hard over as the shoals close in!',
    },
  },

  // 4. FIGHT 2: SHOALS OF THE ICEBERG REEF (Moderate 80 XP · 3 Foes · 30×40 Grand Flip-Mat · Bypassable!)
  'node-s17-rime-shoals-fight': {
    id: 'node-s17-rime-shoals-fight',
    type: 'combat',
    title: 'Shoals of the Iceberg Reef',
    location: 'Outer Azlant · Rime-Glass Shoals',
    encounter: S17_RIME_SHOALS_ENCOUNTER,
    victoryFlag: 's17_rime_shoals_won',
    victoryNarration:
      'Frost-shards rain into the turquoise water as the Shoal-Breaker Tide Giant crashes beside the shattered Iceberg Clam and the siren-song abruptly dies! Ahead through the clearing mist, the half-submerged marble ramparts of Azlant’s outer breakwater glow with corrupted cyan runes!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Ten minutes aboard the longboats to Treat Wounds before storming the sunken Azlanti breakwater!',
    nextNodeId: 'node-s17-outer-picket-fight',
  },

  // 5. FIGHT 3: DROWNED SPIRE OUTER PICKET (Moderate 80 XP · 6 Foes · 30×40 Grand Flip-Mat!)
  'node-s17-outer-picket-fight': {
    id: 'node-s17-outer-picket-fight',
    type: 'combat',
    title: 'Drowned Spire Outer Picket',
    location: 'Outer Azlanti Breakwater · Sunken Sea-Wall',
    encounter: S17_OUTER_PICKET_ENCOUNTER,
    victoryFlag: 's17_outer_picket_won',
    victoryNarration:
      'The roaring Elemental Tsunami collapses in white foam as the last coral-bound Champion Automaton and Gosreg stalker fall across the marble sea-wall! Salvaging a gleaming *Greater Resilient* ward-rune from the gate capacitor, your squad steps onto the sweeping flooded plaza of Shattered Spire Cove—where the sea floor begins to heave beneath something truly colossal!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes behind the sunken marble gate piers to Treat Wounds, Refocus, and prepare for the Breakwater Vanguard!',
    nextNodeId: 'node-s17-breakwater-climax',
  },
};
