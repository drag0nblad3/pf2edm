import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S24_GRAND_PLAZA_ENCOUNTER,
  S24_STARSTONE_BRIDGE_ENCOUNTER,
  S24_OUTER_SEALS_ENCOUNTER,
} from './sessionTwentyFourEncounters';

/**
 * Act VI · Session 24 Nodes (Part 1: Decemvirate Muster through Fight 3)
 * The Eve of Convergence (Main · Level 19 → 20)
 */

const ascendantCourtMap = FUTURE_SESSION_BATTLEMAPS.ascendantCourtMap;
const starstoneChasmMap = FUTURE_SESSION_BATTLEMAPS.starstoneChasmMap;

export const nodes: Record<string, SessionNode> = {
  // 1. OPENING BRIEFING: THE DECEMVIRATE AT THE ASCENDANT COURT
  'node-s24-decemvirate-muster': {
    id: 'node-s24-decemvirate-muster',
    type: 'conversation',
    title: 'Twilight Over Absalom: The Decemvirate’s Call to Arms',
    location: 'Absalom · Ascendant Court · Outer War Barricade',
    backdropUrl: ascendantCourtMap,
    npcId: 'npc-decemvirate-envoy',
    introNarration:
      'Every temple bell in Absalom rings at once as golden shockwaves roll outward from the **Starstone Cathedral**! At the marble barricade overlooking the Grand Plaza stand the masked **Envoy of the Decemvirate**, **Venture-Captain Ambrus Valsin**, and all **Three Deans**—while your **Axis Stabilization Anchors** hum steadily at your belts.',
    startTurnId: 'turn-s24-muster-open',
    returnNodeId: 'node-s24-grand-plaza-fight',
    nextNodeId: 'node-s24-grand-plaza-fight',
    restAvailability: 'full',
    restReason: 'The Decemvirate holds the outer barricade while your squad completes full Level 19 Daily Preparations before charging the Grand Plaza!',
    turns: {
      'turn-s24-muster-open': {
        id: 'turn-s24-muster-open',
        speakerName: 'Masked Envoy of the Decemvirate',
        speakerRole: 'Voice of the Ten · Pathfinder Society',
        text:
          '“Champions of the Open Road, the hour has come. Extraplanar heralds have breached the Grand Plaza, a six-foe siege wave is hammering the Starstone Bridge, and a colossal Guthallath anchors the Cathedral’s outer seals. Break through to the Starstone Ring, open the Chasm for our vanguard, and Absalom’s fate—and full Level 20 ascension—will rest in your hands!”',
        isTopicHub: true,
        hubPrompt: 'Coordinate the Ascendant Court breakthrough and invoke your Session 22 Resonance Key:',
        options: [
          {
            id: 'opt-s24-boon-swords-charge',
            label: '[Aspect of the Swords] Unleash the Blade of Four Energies’ Vanguard Charge to shatter the Starstone Bridge wards and bypass Fight 2',
            topicTag: 'Session 22 Legendary Boon Skip',
            requiresFlag: 's22_boon_swords_vanguard',
            stayOnTurn: true,
            setsFlag: 's24_bridge_wards_inverted',
            outcomes: {
              success:
                'All four elemental gems on your Blade of Four Energies ignite at once! Marcos Farabellus and the Swords Relief Brigades lock shields in your wake, inverting the Ascendant Bridge wards in a single thunderous charge—unlocking a direct skip past the 6-foe Starstone Bridge siege wave (Fight 2) straight to the Outer Cathedral Seals!',
            },
          },
          {
            id: 'opt-s24-boon-spells-invert',
            label: '[Aspect of the Spells] Invert the Starstone Bridge barriers with the Staff of Providence’s Dispelling Globe to bypass Fight 2',
            topicTag: 'Session 22 Legendary Boon Skip',
            requiresFlag: 's22_boon_spells_aegis',
            stayOnTurn: true,
            setsFlag: 's24_bridge_wards_inverted',
            outcomes: {
              success:
                'Sorrina Westyr gasps in admiration as your Staff of Providence raises a blazing golden Dispelling Globe, snapping the Bridge’s outer wards shut behind the enemy wave—unlocking a clean skip past Fight 2 (6-foe Bridge Wave) while starting your squad Blessed at the Outer Cathedral Seals (Fight 3)!',
            },
          },
          {
            id: 'opt-s24-boon-scrolls-cypher',
            label: '[Aspect of the Scrolls] Reflect the Cathedral’s Aroden-era maintenance cypher off your Reflecting Shield',
            topicTag: 'Session 22 Legendary Boon Dialogue',
            requiresFlag: 's22_boon_scrolls_foresight',
            stayOnTurn: true,
            outcomes: {
              success:
                'The Masked Envoy inclines their silver helm in rare praise: “Brilliant! Bouncing your Scrolls Resonance Key off a mirror-silver Reflecting Shield replays the exact Aroden-era ward cyphers—stripping the corrupted Adamant Sentinel’s construct resistances in Fight 3 and revealing the exact Ring of Nine Ascensions sequence!”',
            },
          },
          {
            id: 'opt-s24-charge-plaza',
            label: 'Sound the Grand Lodge horn and charge into the Ascendant Court Grand Plaza!',
            concludesConversation: true,
            outcomes: {
              success:
                'Cheers erupt down the marble barricade as your squad vaults the outer defenses straight into the burning Grand Plaza!',
            },
          },
        ],
      },
    },
  },

  // 2. FIGHT 1: BREACH AT THE GRAND PLAZA
  'node-s24-grand-plaza-fight': {
    id: 'node-s24-grand-plaza-fight',
    type: 'combat',
    title: 'Fight 1: Breach at the Grand Plaza',
    location: 'Absalom · Ascendant Court Outer Plaza',
    encounter: S24_GRAND_PLAZA_ENCOUNTER,
    victoryFlag: 's24_grand_plaza_fight_won',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s24-starstone-ring-explore',
    victoryNarration:
      'With the Katpaskir, Thulgant, and Deimavigga shattered across the smoking plaza fountains, Ambrus Valsin’s veterans lock down the outer avenues behind you. Ahead stretches the colossal **Starstone Bridge** spanning the glowing chasm toward the Cathedral’s outer ring!',
  },

  // 3. EXPLORATION + OPTIONAL PUZZLE: ASCENDANT BRIDGEHEAD & RING OF NINE ASCENSIONS
  'node-s24-starstone-ring-explore': {
    id: 'node-s24-starstone-ring-explore',
    type: 'exploration',
    title: 'Exploration: The Starstone Bridgehead & Ring of Nine Ascensions',
    location: 'Absalom · Ascendant Court Bridgehead',
    backdropUrl: FUTURE_SESSION_BATTLEMAPS.starstoneBridgeWaveMap,
    narration:
      'Blinding golden updrafts roar up from the Starstone Chasm on both sides of the marble span! Ahead, a six-foe siege wave hammers the **Starstone Bridge** (Fight 2). Unless you already inverted the bridge wards via your Session 22 Swords or Spells Resonance Key—or can trigger the Aroden-era bridge relays here—you must fight across the entire six-foe span!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 3,
    restReason: 'The bridgehead watch-tower shelters your squad for brief Treat Wounds and Refocusing while the Starstone tremors intensify.',
    minHotspotsRequired: 1,
    minHotspotsHint: 'Inspect at least one bridgehead relay or watch-tower console before crossing the Chasm.',
    hotspots: [
      {
        id: 'hs-s24-invert-bridge-relays',
        label: 'Overload the Aroden-Era Bridge Ward Relays to Sweep the Span Clear (Crafting or Arcana)',
        description: 'Rewire the bridgehead’s First-Age defensive pylons to blast the six-foe siege wave off the span and bypass Fight 2.',
        exclusiveGroup: 's24-bridge-bypass',
        skill: 'arcana',
        dc: 39,
        setFlagOnSuccess: 's24_bridge_wards_inverted',
        outcomes: {
          criticalSuccess:
            'A blinding golden shockwave sweeps down the bridge parapet, scattering the six-foe siege wave into the chasm haze—bypassing Fight 2 completely!',
          success:
            'The inverted ward-grid snaps shut across the outer span, letting your squad race past Fight 2 straight to the Outer Cathedral Seals!',
          failure:
            'The relays spark and short out—prepare to hold the Starstone Bridge the hard way against all six foes!',
        },
      },
      {
        id: 'hs-s24-bridge-spell-bypass',
        label: 'Vault the Starstone Chasm via High-Rank Flight or Spatial Magic (Arcana / Religion · 8th-Rank+ Spell)',
        description: 'Expend an 8th-rank or higher mobility or planar spell to bypass the besieged bridge directly onto the Outer Cathedral Ring.',
        exclusiveGroup: 's24-bridge-bypass',
        skill: 'religion',
        dc: 37,
        utilitySpell: { names: ['Teleport', 'Wind Walk', 'Moment of Renewal', 'Sunburst', 'Prismatic Wall'], minRank: 8 },
        setFlagOnSuccess: 's24_bridge_wards_inverted',
        outcomes: {
          criticalSuccess:
            'Your mythic magic carries the entire squad cleanly across the roaring Starstone updrafts, bypassing Fight 2 bloodlessly!',
          success:
            'You clear the besieged span cleanly and touch down right at the Outer Cathedral Seals—bypassing Fight 2!',
          failure:
            'Turbulent Starstone magic forces you back onto the bridgehead approach.',
        },
      },
      {
        id: 'hs-s24-axis-anchor-check',
        label: 'Synchronize Your Axis Stabilization Anchors With the Cathedral Ring (Occultism or Religion)',
        description: 'Read the four historic epochs inscribed around the Ring of Nine Ascensions.',
        skill: 'religion',
        dc: 38,
        outcomes: {
          criticalSuccess:
            'Your Axis Anchors resonate cleanly with the Ring’s four eras: Earthfall → Aroden’s Raising → Test of the Starstone → Crown of the First Age!',
          success:
            'You decipher the Ring’s chronological order: Earthfall, Aroden’s Raising, Test of the Starstone, Crown of the First Age.',
          failure:
            'The blinding Starstone glare obscures half the inscriptions, though the Ring’s four dials still invite manual deduction.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puzzle-s24-ring-nine-ascensions',
      title: 'The Ring of Nine Ascensions',
      subtitle: 'Optional Four-Dial Cathedral Perimeter Deduction · Unlocks Unique Level 19 Robes of Xin-Edasseril & Climax Off-Guard',
      prompt:
        'Four gilded brass rings encircle the Cathedral perimeter altar, marking the four great turning points of the Starstone’s history. Align them in true chronological order from oldest cataclysm to tonight’s convergence:',
      clueFlags: [
        { flag: 's22_boon_scrolls_foresight', hint: 'Your Scrolls Resonance Key and Reflecting Shield mirror the exact order: Earthfall → Aroden’s Raising → Test of the Starstone → Crown of the First Age!' },
        { flag: 's23_planar_anchors_secured', hint: 'Axis’s temporal telemetry confirms Earthfall came first and Crown of the First Age seals the fourth ring!' },
      ],
      dials: [
        {
          id: 'dial-s24-1',
          label: 'First Epoch (Cataclysm)',
          options: ['Test of the Starstone', 'Earthfall', 'Crown of the First Age', 'Aroden’s Raising'],
          correctOption: 'Earthfall',
        },
        {
          id: 'dial-s24-2',
          label: 'Second Epoch (Founding of Absalom)',
          options: ['Aroden’s Raising', 'Earthfall', 'Crown of the First Age', 'Test of the Starstone'],
          correctOption: 'Aroden’s Raising',
        },
        {
          id: 'dial-s24-3',
          label: 'Third Epoch (Mortal Apotheosis)',
          options: ['Crown of the First Age', 'Earthfall', 'Test of the Starstone', 'Aroden’s Raising'],
          correctOption: 'Test of the Starstone',
        },
        {
          id: 'dial-s24-4',
          label: 'Fourth Epoch (Tonight’s Convergence)',
          options: ['Earthfall', 'Aroden’s Raising', 'Test of the Starstone', 'Crown of the First Age'],
          correctOption: 'Crown of the First Age',
        },
      ],
      bypassSkill: 'religion',
      bypassDc: 40,
      maxAttempts: 3,
      setsFlagOnSolve: 's24_outer_seals_shattered',
      lootReward: {
        name: 'Robes of Xin-Edasseril',
        gpValue: 40000,
        description:
          'Unique Level 19 +3 greater resilient antimagic greater energy-resistant raiment unlocked from the Starstone perimeter reliquary—plus harmonic feedback catching the Convergence Heralds Off-Guard on Round 1 in Fight 4!',
        equipmentSourceId: 'equipment:Yzsxn8w4Uuf9awBy',
      },
      solveNarration:
        'A resonant chime shakes the entire Cathedral Ring! The sealed reliquary yields the unique **Robes of Xin-Edasseril**, and a pulse of pure Starstone feedback shatters the Heralds’ outer ritual cadence—catching them Off-Guard on Round 1 of the Session 24 Climax!',
      failNarration:
        'The gilded rings jam shut in a shower of golden sparks, leaving the perimeter reliquary locked as the road ahead opens.',
    },
    nextNodeId: 'node-s24-starstone-bridge-fight',
    nextLabel: 'Cross the Starstone Bridge Toward the Cathedral Seals',
  },

  // 4. FIGHT 2 (BYPASSABLE VIA s24_bridge_wards_inverted): DEFENSE OF THE STARSTONE BRIDGE (6 FOES)
  'node-s24-starstone-bridge-fight': {
    id: 'node-s24-starstone-bridge-fight',
    type: 'combat',
    title: 'Fight 2: Defense of the Starstone Bridge (6-Foe Siege Wave)',
    location: 'Absalom · Ascendant Bridge Over the Chasm',
    encounter: S24_STARSTONE_BRIDGE_ENCOUNTER,
    victoryFlag: 's24_starstone_bridge_fight_won',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s24-outer-seals-fight',
    victoryNarration:
      'With the six-foe siege wave broken across the marble span, Absalom’s defenders cheer from the far shore as you race onto the blazing **Starstone Ring** toward the Cathedral’s outer seals!',
  },

  // 5. FIGHT 3: THE OUTER CATHEDRAL SEALS
  'node-s24-outer-seals-fight': {
    id: 'node-s24-outer-seals-fight',
    type: 'combat',
    title: 'Fight 3: The Outer Cathedral Seals',
    location: 'Absalom · Starstone Ring Outer Wards',
    encounter: S24_OUTER_SEALS_ENCOUNTER,
    victoryFlag: 's24_outer_seals_fight_won',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s24-convergence-climax',
    victoryNarration:
      'The Skulltaker collapses into glowing dust and the corrupted Adamant Sentinel powers down! Right ahead yawns the colossal threshold of the **Starstone Chasm**—where the Herald of Convergence and a Gargantuan Guthallath Siege-Colossus descend to bar your final step into Level 20!',
  },
};
