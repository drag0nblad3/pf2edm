import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { S22_HEART_OPEN_ROAD_CLIMAX } from './sessionTwentyTwoEncounters';

/**
 * Act VI · Session 22 Nodes (Part 2: Climax, 3-Path Legendary Boon, Downtime & Debrief)
 * Echoes of the Fallen Pathfinders (Side · Legendary Interlude · Level 18)
 */

const mazeOpenRoadMap = FUTURE_SESSION_BATTLEMAPS.mazeOpenRoadMap;

export const nodes: Record<string, SessionNode> = {
  // 6. FIGHT 4: CLIMAX — SOVEREIGN OF THE OPEN ROAD
  'node-s22-heart-open-road-climax': {
    id: 'node-s22-heart-open-road-climax',
    type: 'combat',
    title: 'Fight 4 (Climax): Sovereign of the Open Road',
    location: 'Maze of the Open Road · Starlight Sovereign Glade',
    encounter: S22_HEART_OPEN_ROAD_CLIMAX,
    victoryFlag: 's22_heart_open_road_climax_won',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s22-resonance-key-forging',
    victoryNarration:
      'Aureliax and Vesperon wheel skyward in twin arcs of prismatic fire, dissolving into constellations above the glade as the **Sovereign of the Open Road** lowers her starlight scepter and smiles. “Worthy,” she proclaims across the demiplane. Before you rise three blazing pedestals—**Swords**, **Scrolls**, and **Spells**—each cradling a **signature high-level school relic** and a permanent **+1 status resonance to every champion’s class Key Attribute**!',
  },

  // 7. LEGENDARY CHRONICLE BOON CHOICE: FORGING THE RESONANCE KEY (3 MUTUALLY EXCLUSIVE PATHS)
  'node-s22-resonance-key-forging': {
    id: 'node-s22-resonance-key-forging',
    type: 'exploration',
    title: 'The Three Pedestals: Forge Your Legendary Resonance Key',
    location: 'Maze of the Open Road · Heart of the Open Road',
    backdropUrl: FUTURE_SESSION_BATTLEMAPS.sovereignOpenRoadClimaxMap,
    narration:
      'Three luminous pedestals rise from the mirror-pool, each answering your squad’s Acts I–V Chronicles in a different harmonic chord. **Choose ONE Aspect of the Open Road**—your choice is mutually exclusive and permanently binds your squad through Axis (Session 23), the Ascendant Court (Session 24), and the Level 20 Starstone Finale (Act VII), granting:\n' +
      '• A **Signature High-Level Magic Relic** from the Maze’s vault (Shifting Elemental Weapon, Mirror-Silver Utility Shield, or True Staff of Providence)\n' +
      '• A permanent **+1 status bonus to each character’s class Key Attribute**\n' +
      '• **Unique dialogue and tactical route skips** in Sessions 23, 24, 25, and 26!',
    allowExplorationActivityPick: false,
    restAvailability: 'full',
    restReason: 'Starlight mends every wound and restores daily focus as your squad chooses which School’s Resonance Key to forge.',
    minHotspotsRequired: 1,
    minHotspotsHint: 'Claim one of the three Resonance Key Pedestals (Swords, Scrolls, or Spells) to forge your Legendary Chronicle Boon!',
    hotspots: [
      {
        id: 'hs-s22-boon-swords',
        label: 'Forge Aspect of the Swords · Vanguard of the Open Road (Blade of Four Energies [Greater] + +1 Status Key Attribute + S24 Bridge Skip)',
        description:
          'Attune the Resonance Key to the School of Swords: claim the Level 18 +3 greater striking shifting Blade of Four Energies (Greater), gain a permanent +1 status bonus to each PC’s class Key Attribute, unlock unique Swords vanguard dialogue & combat edges in Axis (S23), and unlock the Vanguard Charge skip past the 6-foe Starstone Bridge wave in Session 24!',
        exclusiveGroup: 's22-chronicle-boon-path',
        setFlagOnSuccess: 's22_boon_swords_vanguard',
        noticesSeedId: 'seed-s22-legendary-resonance-key',
        lootFound: {
          name: 'Blade of Four Energies (Greater)',
          gpValue: 20000,
          description:
            'Level 18 +3 greater striking shifting elemental blade that reshapes to any melee warrior’s preferred weapon form and cycles Greater Corrosive, Flaming, Frost, or Shock energy each round. Paired with Aspect of the Swords (+1 status bonus to each PC’s class Key Attribute + unique dialogue & S24 Bridge Charge skip)!',
          equipmentSourceId: 'equipment:AWUzApS5PPwt3TCI',
        },
        outcomes: {
          success:
            'Crimson-gold fire rushes from the Swords Pedestal into your wayfinders! The **Blade of Four Energies (Greater)** shifts effortlessly to match your grip as four elemental gems blaze along its hilt, and every champion feels a permanent **+1 status surge** crystallize around their class Key Attribute—marking you as the **Vanguard of the Open Road**!',
        },
      },
      {
        id: 'hs-s22-boon-scrolls',
        label: 'Forge Aspect of the Scrolls · Memory of the First Chronicles (Reflecting Shield + +1 Status Key Attribute + S23 Tribunal Skip)',
        description:
          'Attune the Resonance Key to the School of Scrolls: claim the uncommon Level 18 mirror-silver Reflecting Shield (Spellguard buckler that keeps a hand free for scrolls/tools and reflects enemy spells), gain a permanent +1 status bonus to each PC’s class Key Attribute, unlock the First-Age Charter skip past the 6-foe Axiom Faultline Tribunal in Session 23, and unlock unique archive dialogue & construct-stripping edges in Session 24!',
        exclusiveGroup: 's22-chronicle-boon-path',
        setFlagOnSuccess: 's22_boon_scrolls_foresight',
        noticesSeedId: 'seed-s22-legendary-resonance-key',
        lootFound: {
          name: 'Reflecting Shield',
          gpValue: 18000,
          description:
            'Uncommon Level 18 mirror-bright high-grade silver utility buckler (hand stays free for scrolls and tools, grants +2 circumstance to saves against spells as a Spellguard Shield, and reflects targeted spells back at their caster 1/day). Paired with Aspect of the Scrolls (+1 status bonus to each PC’s class Key Attribute + unique dialogue & S23 Axiom Tribunal skip)!',
          equipmentSourceId: 'equipment:La9qYc5NHsg423Jb',
        },
        outcomes: {
          success:
            'Sapphire starlight flashes across the Scrolls Pedestal and binds itself to your Chronicles! The mirror-bright **Reflecting Shield** clasps lightly onto your forearm—leaving your hand free while shimmering with spell-warding silver—and every champion feels a permanent **+1 status surge** illuminate their class Key Attribute—marking you as the **Memory of the First Chronicles**!',
        },
      },
      {
        id: 'hs-s22-boon-spells',
        label: 'Forge Aspect of the Spells · Harmonic Aegis (Staff of Providence [True] + +1 Status Key Attribute + S23 Fault-Seal Skip & S24 Ward Inversion)',
        description:
          'Attune the Resonance Key to the School of Spells: claim the Level 20 Staff of Providence (True) carrying Dispelling Globe, Scintillating Safeguard, Truesight, Energy Aegis, and Foresight, gain a permanent +1 status bonus to each PC’s class Key Attribute, unlock the Harmonic Fault-Seal skip past the 6-foe Axiom Faultline Tribunal in Session 23, and unlock Starstone Ward-Inversion shortcuts in Session 24!',
        exclusiveGroup: 's22-chronicle-boon-path',
        setFlagOnSuccess: 's22_boon_spells_aegis',
        noticesSeedId: 'seed-s22-legendary-resonance-key',
        lootFound: {
          name: 'Staff of Providence (True)',
          gpValue: 64000,
          description:
            'Level 20 foresight and warding staff bearing Guidance, Bless, See the Unseen, Cleanse Affliction, Dispelling Globe (ranks 4–9), Scintillating Safeguard, Truesight, Energy Aegis, Divine Inspiration, Foresight, and Overwhelming Presence. Paired with Aspect of the Spells (+1 status bonus to each PC’s class Key Attribute + unique dialogue & S23/S24 harmonic skips)!',
          equipmentSourceId: 'equipment:pIagOwW8EFBaKW3k',
        },
        outcomes: {
          success:
            'Iridescent starlight swirls cleanly around the Spells Pedestal! The **Staff of Providence (True)** settles into your grasp with a resonant golden chime, and every champion feels a permanent **+1 status surge** anchor their class Key Attribute—marking you as the **Harmonic Aegis**!',
        },
      },
    ],
    nextNodeId: 'node-s22-downtime',
    nextLabel: 'Return Through the Golden Arch to the Grand Lodge',
  },

  // 8. 5-DAY DOWNTIME: CHRONICLE RECKONING & AXIS STAGING
  'node-s22-downtime': {
    id: 'node-s22-downtime',
    type: 'downtime',
    title: 'Downtime: Five Days Beneath the Starlight Sky (Axis Staging)',
    location: 'Absalom · Grand Lodge · Hall of Chronicles',
    backdropUrl: mazeOpenRoadMap,
    narration:
      'You emerge from the Maze of the Open Road carrying living starlight and your School’s signature relic—only to see a jagged silver meridian tearing high above the Starstone Cathedral! **Master Sorrina Westyr** needs five days to calibrate the planar breach into **Axis** while your squad attunes your new Resonance Key.',
    vignettes: [
      {
        id: 'vig-s22-marcos-toast',
        title: 'Blades & Chronicles with Master Marcos Farabellus',
        npcId: 'npc-marcos',
        npcName: 'Master Marcos Farabellus',
        npcRole: 'Master of Swords · Grand Lodge',
        location: 'Skyreach Training Terrace',
        setup: 'Marcos pours two mugs of spiced Absalom cider and eyes the glowing Resonance Key pulsing at your belt.',
        prompt: '“Not once in thirty years has the Sovereign bowed to a full squad. Tell me straight—after seeing your own echoes in the Maze, what piece of your Chronicle are you proudest to carry into the Outer Sphere?”',
        responses: [
          {
            id: 'resp-s22-marcos-swords',
            label: '“That we chose the Aspect of the Swords—when the Ascendant Bridge burns, we’ll break the siege ourselves.”',
            tone: 'Heroic',
            requiresFlag: 's22_boon_swords_vanguard',
            reply: 'Marcos roars with laughter and slams his gauntleted fist against his chest. “That’s the Swords spirit! That Blade of Four Energies couldn’t be in steadier hands!”',
            choice: {
              id: 's22_personal_legacy',
              value: 'vanguard_oath',
              summary: 'Swore to Marcos Farabellus to lead the frontline charge into Axis and the Ascendant Court.',
              scope: 'character',
              traits: ['bold', 'protective'],
              note: '{pc} raised a toast with Marcos Farabellus as bearer of the Aspect of the Swords.',
            },
          },
          {
            id: 'resp-s22-marcos-comrades',
            label: '“Every ally who made it home with us—Dalen, Tessa, Lyra, and every Pathfinder still standing.”',
            tone: 'Warm',
            reply: 'Marcos softens, nodding toward the courtyard below. “That’s why the Maze answered you. Explore, Report, Cooperate—you lived every word of it.”',
            choice: {
              id: 's22_personal_legacy',
              value: 'fellowship_first',
              summary: 'Honored the allies and fellow Pathfinders carried home across Acts I–V.',
              scope: 'character',
              traits: ['loyal', 'compassionate'],
              note: '{pc} honored the fellowship of allies who carried the squad through Acts I–V.',
            },
          },
        ],
      },
      {
        id: 'vig-s22-sorrina-axis',
        title: 'Planar Calibration with Master Sorrina Westyr',
        npcId: 'npc-sorrina',
        npcName: 'Master Sorrina Westyr',
        npcRole: 'Master of Spells · Grand Lodge',
        location: 'Skyreach Astral Observatory',
        setup: 'Brass astrolabes spin wildly around Sorrina as silver geometry flickers through a tear in the observatory dome.',
        prompt: '“That silver crack above the Starstone leads straight into a contested fold of Axis—the Eternal City of Law. Your new Resonance Key is already humming in tune with it. How should we anchor our entry?”',
        responses: [
          {
            id: 'resp-s22-sorrina-scrolls',
            label: '“Use our Aspect of the Scrolls—we can project First-Age Charter resonance off our Reflecting Shield to Axis’s arbiters.”',
            tone: 'Analytical',
            requiresFlag: 's22_boon_scrolls_foresight',
            reply: 'Sorrina gasps in delight. “Brilliant! A mirror-silver Reflecting Shield tuned to your Scrolls Resonance Key can flash First-Age Charter seals straight across the plaza—letting us walk past the Faultline Tribunal without spilling a drop of monitor blood!”',
            choice: {
              id: 's22_axis_prep',
              value: 'charter_protocol',
              summary: 'Prepared First-Age Charter citations with Sorrina Westyr using the Aspect of the Scrolls.',
              scope: 'character',
              traits: ['clever', 'diplomatic'],
            },
          },
          {
            id: 'resp-s22-sorrina-spells',
            label: '“Weave our Aspect of the Spells into your ley-anchors—the Staff of Providence can collapse the planar fault clean.”',
            tone: 'Arcane',
            requiresFlag: 's22_boon_spells_aegis',
            reply: 'Sorrina’s eyes flare with silver rune-light. “With a true Staff of Providence stabilizing our frequency, we’ll invert the faultline cleanly and skip straight past the Tribunal!”',
            choice: {
              id: 's22_axis_prep',
              value: 'harmonic_aegis',
              summary: 'Tuned Axis planar anchors with Sorrina Westyr using the Aspect of the Spells.',
              scope: 'character',
              traits: ['arcane', 'steady'],
            },
          },
          {
            id: 'resp-s22-sorrina-standard',
            label: '“Lock the coordinates tight—whether monitors talk or draw blades, we’re bringing those stabilization anchors home.”',
            tone: 'Resolute',
            reply: 'Sorrina seals the astrolabe ring with a crisp snap. “Coordinates locked. At dawn we cross into the Eternal City of Axis!”',
            choice: {
              id: 's22_axis_prep',
              value: 'direct_breach',
              summary: 'Locked Axis planar coordinates with Sorrina Westyr for an immediate dawn crossing.',
              scope: 'character',
              traits: ['resolute', 'pragmatic'],
            },
          },
        ],
      },
    ],
    nextNodeId: 'node-s22-debrief',
    nextLabel: 'Conclude Legendary Interlude & Claim Session 22 Rewards',
  },

  // 9. DEBRIEF: LEGENDARY INTERLUDE REWARDS
  'node-s22-debrief': {
    id: 'node-s22-debrief',
    type: 'debrief',
    title: 'Session 22 Complete: Bearers of the Open Road',
    location: 'Absalom · Grand Lodge · Hall of Chronicles',
    baseSummary:
      'Your squad conquered the living crucible of the Maze of the Open Road, won the bow of the Maze Sovereign and her twin ancient Chronicle wyrms, and forged a Legendary Resonance Key carrying your School’s signature high-level relic, a permanent +1 status bonus to each character’s class Key Attribute, and path-specific dialogue & skips across Axis (Session 23), the Ascendant Court (Session 24), and the Starstone Echo (Act VII)!',
    xpAward: 500,
    goldAwardPerPc: 1400,
    reputationAward: 4,
    factionAffected: 'Horizon Hunters',
    nextArcTeaser:
      'Next in Act VI · **Session 23 · The Axis Conjunction (Main · Level 18 → 19)**: Step alongside Master Sorrina Westyr through the silver planar tear above Absalom into an axiomite-contested pocket of Axis to claim the planar stabilization anchors!',
  },
};
