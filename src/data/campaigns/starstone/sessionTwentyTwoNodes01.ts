import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S22_THORN_GATE_ENCOUNTER,
  S22_LOST_EXPEDITIONS_ENCOUNTER,
  S22_THREE_SCHOOLS_ENCOUNTER,
} from './sessionTwentyTwoEncounters';

/**
 * Act VI · Session 22 Nodes (Part 1: Maze Gate through Fight 3)
 * Echoes of the Fallen Pathfinders (Side · Legendary Interlude · Level 18)
 */

const mazeOpenRoadMap = FUTURE_SESSION_BATTLEMAPS.mazeOpenRoadMap;

export const nodes: Record<string, SessionNode> = {
  // 1. OPENING BRIEFING: MASTER MARCOS FARABELLUS AT THE MAZE OF THE OPEN ROAD
  'node-s22-maze-gate-briefing': {
    id: 'node-s22-maze-gate-briefing',
    type: 'conversation',
    title: 'Before the Shifting Hedges: Master Marcos Farabellus’s Summons',
    location: 'Absalom · Grand Lodge · Entrance to the Maze of the Open Road',
    backdropUrl: mazeOpenRoadMap,
    npcId: 'npc-marcos',
    introNarration:
      'Smoke still curls over Skyreach’s patched domes, yet the courtyard archway leading into the **Maze of the Open Road** hums with golden starlight. **Master of Swords Marcos Farabellus** waits beside the evergreen threshold alongside **Master Kreighton Shaine** and **Master Sorrina Westyr**—each holding one of the Three Schools’ ceremonial seals.',
    startTurnId: 'turn-s22-gate-open',
    returnNodeId: 'node-s22-thorn-gate-fight',
    nextNodeId: 'node-s22-thorn-gate-fight',
    restAvailability: 'full',
    restReason: 'Your squad enters the Maze of the Open Road freshly rested at Level 18—finalize Daily Preparations before stepping through the living hedges!',
    turns: {
      'turn-s22-gate-open': {
        id: 'turn-s22-gate-open',
        speakerName: 'Master Marcos Farabellus',
        speakerRole: 'Master of Swords · Pathfinder Society',
        text:
          '“Every decade or two, when the Society stands on a knife’s edge, the Maze opens its deepest glade—the Heart of the Open Road. Beyond that Thorn-Gate wait echoes of the greatest Pathfinders who ever lived, plus your own Chronicles written in starlight. If you pass the Sovereign’s crucible, the Maze will forge a **Legendary Resonance Key** attuned to Swords, Scrolls, or Spells: a unique heroic artifact, a permanent **+1 status bonus to each of your class Key Attributes**, and a key that unlocks paths through Axis and the Starstone itself. Ready to see what your legend looks like?”',
        isTopicHub: true,
        hubPrompt: 'Speak with the Three Deans before crossing the Thorn-Gate:',
        options: [
          {
            id: 'opt-s22-gate-militia-drills',
            label: 'Review Marcos’s vanguard signals from the Absalom Relief Brigades (Warfare Lore or Athletics)',
            topicTag: 'Session 21 Payoff',
            requiresFlag: 's21_lodge_militia_mobilized',
            stayOnTurn: true,
            skill: 'athletics',
            dc: 36,
            outcomes: {
              criticalSuccess:
                'Marcos grins and claps your shoulder—your vanguard cadence is razor-sharp, locking in your +2 Initiative edge against the Thorn-Gate echoes!',
              success:
                'Your mobilized Relief Brigades’ formation drills sharpen your opening stride into Fight 1!',
              failure:
                'Marcos chuckles through a bruised rib: “Keep your shields high—Selmius Foster’s echo never telegraphs twice!”',
            },
          },
          {
            id: 'opt-s22-gate-shaine-chronicles',
            label: 'Ask Master Kreighton Shaine how the Maze chooses which memories manifest (Occultism or Society)',
            topicTag: 'Lore & Chronicle',
            stayOnTurn: true,
            skill: 'society',
            dc: 36,
            setsFlag: 's22_chronicle_memories_aligned',
            outcomes: {
              criticalSuccess:
                'Shaine’s eyes sparkle as he aligns your Acts I–V Chronicles with the Maze’s wayfinder harmonics—harmonizing the echoes of fallen Pathfinders so your squad starts Blessed on the Bridge of the Three Schools (Fight 3)!',
              success:
                'You trace the Society’s oldest field-chronicle cadence with Shaine—earning the Maze echoes’ blessing (Blessed in Fight 3)!',
              failure:
                'Shaine tilts his head: “The Maze never repeats an answer verbatim—listen for the shrines along the inner walk.”',
            },
          },
          {
            id: 'opt-s22-gate-step-through',
            label: 'Raise your wayfinders and step together through the Thorn-Gate into the Maze of the Open Road',
            concludesConversation: true,
            outcomes: {
              success:
                'Your wayfinders flare in unison as the evergreen archways part—and three towering figures of living golden mist step forward to salute you with drawn steel!',
            },
          },
        ],
      },
    },
  },

  // 2. FIGHT 1: THE THORN-GATE TRIAL
  'node-s22-thorn-gate-fight': {
    id: 'node-s22-thorn-gate-fight',
    type: 'combat',
    title: 'Fight 1: The Thorn-Gate Trial',
    location: 'Maze of the Open Road · Evergreen Entry Arch',
    encounter: S22_THORN_GATE_ENCOUNTER,
    victoryFlag: 's22_thorn_gate_fight_won',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s22-maze-sanctum-explore',
    victoryNarration:
      'Echoes of Selmius Foster, Arch-Archivist Voth, and Durvin Gest lower their weapons and bow as golden petals scatter across the flagstones. The towering hedges unfold to reveal the inner **Chronicle Crossroads**—where four ancient wayfinder compasses spin gently above a stone dais!',
  },

  // 3. EXPLORATION + OPTIONAL PUZZLE: CHRONICLE CROSSROADS
  'node-s22-maze-sanctum-explore': {
    id: 'node-s22-maze-sanctum-explore',
    type: 'exploration',
    title: 'Exploration: The Chronicle Crossroads & Shifting Hedges',
    location: 'Maze of the Open Road · Inner Crossroads',
    backdropUrl: mazeOpenRoadMap,
    narration:
      'Four evergreen corridors radiate from a starlit crossroads etched with scenes from your own journey—the Sunken Lantern, the Shackles, Osirion’s singing dunes, Azlant’s flooded vaults, and Skyreach’s burning portico. Ahead lies the **Gallery of Lost Expeditions** (Fight 2), unless your squad can read the shifting hedge bearings to slip straight to the Bridge of the Three Schools!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 3,
    restReason: 'The Maze pauses gently around the crossroads—plenty of breathing room for Treat Wounds and Refocusing before the deeper trials.',
    minHotspotsRequired: 1,
    minHotspotsHint: 'Inspect at least one Crossroads shrine or hedge bearing before advancing deeper into the Maze.',
    hotspots: [
      {
        id: 'hs-s22-hedge-bearings',
        label: 'Chart the Living Hedge Shortcuts via Wayfinder Bearings (Survival or Nature)',
        description: 'Read the subtle tilt of the evergreen shadows and silver wayfinder needles to thread a hidden shortcut bypassing the Gallery of Lost Expeditions (Fight 2).',
        exclusiveGroup: 's22-hedge-bypass',
        skill: 'survival',
        dc: 37,
        setFlagOnSuccess: 's22_hedge_labyrinth_solved',
        outcomes: {
          criticalSuccess:
            'Your wayfinders chime in perfect resonance! A secret archway parts through the evergreen wall—bypassing Fight 2 (Gallery of Lost Expeditions) bloodlessly!',
          success:
            'You map the shifting evergreen rhythm and slip cleanly past the memorial ambush—unlocking a bloodless bypass around Fight 2!',
          failure:
            'The hedges shift a heartbeat too fast, funneling your squad toward the memorial obelisks of the Gallery of Lost Expeditions.',
        },
      },
      {
        id: 'hs-s22-hedge-spell-bypass',
        label: 'Part the Demiplane Hedges with High-Rank Spatial Magic (Arcana / Occultism · 6th-Rank+ Utility Spell)',
        description: 'Expend a 6th-rank or higher spatial or divination spell to fold the evergreen corridor straight onto the Bridge of the Three Schools.',
        exclusiveGroup: 's22-hedge-bypass',
        skill: 'arcana',
        dc: 35,
        utilitySpell: { names: ['Translocate', 'Teleport', 'Passwall', 'True Seeing', 'Scrying'], minRank: 6 },
        setFlagOnSuccess: 's22_hedge_labyrinth_solved',
        outcomes: {
          criticalSuccess:
            'Your spell ripples cleanly through the Maze’s demiplane fabric, folding the corridor straight to the Bridge of the Three Schools and bypassing Fight 2!',
          success:
            'A shimmering arch opens right past the memorial court—bypassing Fight 2 cleanly!',
          failure:
            'The demiplane’s wards deflect the shortcut, though your wayfinders steady toward the main Gallery.',
        },
      },
      {
        id: 'hs-s22-memorial-shrine',
        label: 'Honor the Fallen Agents at the Five-Act Chronicle Shrine (Religion or Diplomacy)',
        description: 'Speak the names of the allies and fallen Pathfinders who carried your squad from Absalom to Azlant.',
        skill: 'religion',
        dc: 36,
        setFlagOnSuccess: 's22_chronicle_memories_aligned',
        outcomes: {
          criticalSuccess:
            'A chorus of warm golden light answers from the obelisks—harmonizing the Maze’s echoes so your squad starts Blessed on the Bridge of the Three Schools (Fight 3)!',
          success:
            'Golden lantern-sparks drift alongside your shoulders—granting Blessed in Fight 3!',
          failure:
            'The lanterns flicker respectfully, waiting for your deeds on the Bridge ahead to speak louder than words.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puzzle-s22-compass-four-chronicles',
      title: 'The Compass of Four Chronicles',
      subtitle: 'Optional Four-Dial Maze Deduction · Unlocks Rare Level 18 Genius Diadem & Climax Blessing',
      prompt:
        'Four spinning brass compass dials surround the Crossroads fountain, each engraved with a cardinal region where your Pathfinder Chronicles forged the trail back to Absalom. Set them in chronological campaign order from your earliest Act to your most recent triumph:',
      clueFlags: [
        { flag: 's21_vault_of_keys_saved', hint: 'Act I began beneath Absalom’s Precincts & Cairnlands; Act II sailed the Shackles.' },
        { flag: 's22_chronicle_memories_aligned', hint: 'Act III crossed Osirion’s Shifting Dunes before Act V dove into the Shattered Continent of Azlant!' },
      ],
      dials: [
        {
          id: 'dial-s22-1',
          label: 'First Bearing (Act I)',
          options: ['Shackles Archipelago', 'Absalom & Cairnlands', 'Ruins of Azlant', 'Sands of Osirion'],
          correctOption: 'Absalom & Cairnlands',
        },
        {
          id: 'dial-s22-2',
          label: 'Second Bearing (Act II)',
          options: ['Shackles Archipelago', 'Absalom & Cairnlands', 'Sands of Osirion', 'Planar Fold of Axis'],
          correctOption: 'Shackles Archipelago',
        },
        {
          id: 'dial-s22-3',
          label: 'Third Bearing (Act III)',
          options: ['Ruins of Azlant', 'Absalom & Cairnlands', 'Sands of Osirion', 'Shackles Archipelago'],
          correctOption: 'Sands of Osirion',
        },
        {
          id: 'dial-s22-4',
          label: 'Fourth Bearing (Act V)',
          options: ['Sands of Osirion', 'Ruins of Azlant', 'Shackles Archipelago', 'Absalom & Cairnlands'],
          correctOption: 'Ruins of Azlant',
        },
      ],
      bypassSkill: 'society',
      bypassDc: 38,
      maxAttempts: 3,
      setsFlagOnSolve: 's22_maze_sigil_unlocked',
      lootReward: {
        name: 'Genius Diadem',
        gpValue: 24000,
        description:
          'Rare intelligent Level 18 platinum diadem set with crystal lenses—released from the Crossroads vault alongside golden Chronicle resonance starting your squad Blessed in Fight 4!',
        equipmentSourceId: 'equipment:QZaOQ8luuxWXpFqJ',
      },
      solveNarration:
        'All four brass needles snap into luminous alignment! A recessed vault opens beneath the fountain, presenting the rare intelligent **Genius Diadem** and bathing your squad’s wayfinders in starlight for the Sovereign’s crucible ahead!',
      failNarration:
        'The brass needles spin out of phase and seal the recessed vault, though the road to the Bridge remains wide open.',
    },
    nextNodeId: 'node-s22-lost-expeditions-fight',
    nextLabel: 'Advance Deeper Into the Maze of the Open Road',
  },

  // 4. FIGHT 2 (BYPASSABLE VIA s22_hedge_labyrinth_solved): GALLERY OF LOST EXPEDITIONS
  'node-s22-lost-expeditions-fight': {
    id: 'node-s22-lost-expeditions-fight',
    type: 'combat',
    title: 'Fight 2: Gallery of Lost Expeditions',
    location: 'Maze of the Open Road · Memorial Hedge Court',
    encounter: S22_LOST_EXPEDITIONS_ENCOUNTER,
    victoryFlag: 's22_lost_expeditions_fight_won',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s22-three-schools-fight',
    victoryNarration:
      'As the Morrigna arbiters incline their masked heads and the Lampad lanterns dim to warm amber, the mist clears to reveal the colossal **Bridge of the Three Schools** spanning a starlit abyss!',
  },

  // 5. FIGHT 3: BRIDGE OF THE THREE SCHOOLS
  'node-s22-three-schools-fight': {
    id: 'node-s22-three-schools-fight',
    type: 'combat',
    title: 'Fight 3: Bridge of the Three Schools',
    location: 'Maze of the Open Road · Starlit Span',
    encounter: S22_THREE_SCHOOLS_ENCOUNTER,
    victoryFlag: 's22_three_schools_fight_won',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s22-heart-open-road-climax',
    victoryNarration:
      'With a resonant chime, the First-Age Clockwork Dragon folds its brass wings in salute while Eseneth and Kadamel part the starlight veil. Ahead blooms the colossal **Heart of the Open Road**—where the Maze Sovereign awaits beside the three unlit Resonance Key Pedestals!',
  },
};
