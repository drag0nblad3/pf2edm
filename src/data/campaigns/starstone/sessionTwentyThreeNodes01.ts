import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S23_FRACTURED_GATE_ENCOUNTER,
  S23_AXIOM_TRIBUNAL_ENCOUNTER,
  S23_PROTEAN_RIFT_ENCOUNTER,
} from './sessionTwentyThreeEncounters';

/**
 * Act VI · Session 23 Nodes (Part 1: Planar Breach through Fight 3)
 * The Axis Conjunction (Main · Level 18 → 19)
 */

const axisConjunctionMap = FUTURE_SESSION_BATTLEMAPS.axisConjunctionMap;

export const nodes: Record<string, SessionNode> = {
  // 1. OPENING BRIEFING: MASTER SORRINA WESTYR AT THE AXIS RIFT
  'node-s23-axis-breach-briefing': {
    id: 'node-s23-axis-breach-briefing',
    type: 'conversation',
    title: 'Threshold of the Eternal City: Master Sorrina Westyr’s Briefing',
    location: 'The Outer Sphere · Planar Fold of Axis · Entry Terrace',
    backdropUrl: axisConjunctionMap,
    npcId: 'npc-sorrina',
    introNarration:
      'Golden geometric towers stretch into infinity as your squad steps through **Master Sorrina Westyr’s** silver portal into a tearing pocket of **Axis**. Overhead, a violet arc of Starstone lightning fractures the Eternal City’s crystalline sky—and automated brass alarms echo down the causeway!',
    startTurnId: 'turn-s23-open',
    returnNodeId: 'node-s23-fractured-gate-fight',
    nextNodeId: 'node-s23-fractured-gate-fight',
    restAvailability: 'full',
    restReason: 'Sorrina holds the Absalom anchor steady long enough for full Level 18 Daily Preparations before stepping onto the causeway.',
    turns: {
      'turn-s23-open': {
        id: 'turn-s23-open',
        speakerName: 'Master Sorrina Westyr',
        speakerRole: 'Master of Spells · Pathfinder Society',
        text:
          '“We made it inside the fold! The Split-Astrolabe’s Rift-Architect Orlann is siphoning Axis’s mathematical ley-lines straight back toward Absalom’s Starstone Cathedral. Worse, the Eternal City’s monitors think *we* caused the fracture—they’ve deployed a Bulwark at the Gate and a six-enforcer Faultline Tribunal up the plaza. We need those planar stabilization anchors intact, or we’ll never survive descending into the Starstone Chasm!”',
        isTopicHub: true,
        hubPrompt: 'Coordinate your Axis entry and leverage your Session 22 Resonance Key:',
        options: [
          {
            id: 'opt-s23-boon-scrolls-charter',
            label: '[Aspect of the Scrolls] Project First-Age Charter credentials off your Reflecting Shield to clear the Faultline Tribunal',
            topicTag: 'Session 22 Legendary Boon Skip',
            requiresFlag: 's22_boon_scrolls_foresight',
            stayOnTurn: true,
            setsFlag: 's23_axiom_charter_invoked',
            outcomes: {
              success:
                'Your mirror-silver Reflecting Shield catches the Scrolls Resonance Key and projects an immaculate pre-Earthfall Charter seal across Axis’s sky! Even before you cross the gate, the Court of Equations logs your squad as authorized Ley-Auditors—automatically unlocking a bloodless skip past the 6-foe Axiom Faultline Tribunal (Fight 2) and unique dialogue with Axis’s arbiters!',
            },
          },
          {
            id: 'opt-s23-boon-spells-aegis',
            label: '[Aspect of the Spells] Channel your Staff of Providence into Sorrina’s ley-anchors to phase past the Tribunal',
            topicTag: 'Session 22 Legendary Boon Skip',
            requiresFlag: 's22_boon_spells_aegis',
            stayOnTurn: true,
            setsFlag: 's23_axiom_charter_invoked',
            outcomes: {
              success:
                'Golden foresight-wards from your Staff of Providence harmonize instantly with Sorrina’s anchors, opening a clean planar bypass right around the 6-foe Axiom Faultline Tribunal (Fight 2) while priming your squad Blessed for the Protean Rift-Spire (Fight 3)!',
            },
          },
          {
            id: 'opt-s23-boon-swords-vanguard',
            label: '[Aspect of the Swords] Raise the Blade of Four Energies and claim the point—break the Gate Bulwark before alarms spread',
            topicTag: 'Session 22 Legendary Boon Dialogue',
            requiresFlag: 's22_boon_swords_vanguard',
            stayOnTurn: true,
            outcomes: {
              success:
                'Sorrina grins in awe as your shifting Blade of Four Energies crackles with elemental clarity against Axis’s golden towers: “With the Vanguard of the Open Road on point, you’ll hit the Gate Bulwark at +2 Initiative and carry Blessed resolve straight into Orlann’s Conjunction Core!”',
            },
          },
          {
            id: 'opt-s23-charge-gate',
            label: 'Advance onto the Fractured Gate of Law causeway',
            concludesConversation: true,
            outcomes: {
              success:
                'Brass shutters roar open ahead as a Huge Adamant Sentinel and twin Bythos aeons step into formation across the golden causeway!',
            },
          },
        ],
      },
    },
  },

  // 2. FIGHT 1: THE FRACTURED GATE OF LAW
  'node-s23-fractured-gate-fight': {
    id: 'node-s23-fractured-gate-fight',
    type: 'combat',
    title: 'Fight 1: The Fractured Gate of Law',
    location: 'Planar Fold of Axis · Entry Causeway',
    encounter: S23_FRACTURED_GATE_ENCOUNTER,
    victoryFlag: 's23_fractured_gate_fight_won',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s23-equation-plaza-explore',
    victoryNarration:
      'As the Adamant Sentinel powers down in a shower of golden sparks and the Bythos aeons phase back to summon senior arbiters, the causeway opens into the vast **Plaza of Equations**—where the six-enforcer Faultline Tribunal stands between you and the Protean Rift-Spire!',
  },

  // 3. EXPLORATION + OPTIONAL PUZZLE: PLAZA OF EQUATIONS
  'node-s23-equation-plaza-explore': {
    id: 'node-s23-equation-plaza-explore',
    type: 'exploration',
    title: 'Exploration: The Plaza of Equations & Faultline Bypass',
    location: 'Planar Fold of Axis · Plaza of Equations',
    backdropUrl: FUTURE_SESSION_BATTLEMAPS.proteanRiftSpireMap,
    narration:
      'Floating silver polyhedra orbit an ancient brass observatory plaza. Ahead, six radiant archons, psychopomps, and angels guard the **Axiom Faultline Tribunal** (Fight 2). Unless you already invoked your Session 22 Scrolls or Spells Resonance Key—or can prove your jurisdiction right here—you will have to fight through the entire six-foe Tribunal!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 3,
    restReason: 'Sorrina shields the plaza alcove for quick Treat Wounds and Refocusing while Orlann’s ritual nears peak resonance.',
    minHotspotsRequired: 1,
    minHotspotsHint: 'Inspect at least one plaza conduit or Tribunal seal before moving forward.',
    hotspots: [
      {
        id: 'hs-s23-tribunal-charter-check',
        label: 'Transmit Planar Jurisdiction Proofs to the Faultline Tribunal (Society or Diplomacy)',
        description: 'Present Absalom Decemvirate seals and evidence of Split-Astrolabe sabotage to bypass the 6-foe Tribunal bloodlessly.',
        exclusiveGroup: 's23-tribunal-bypass',
        skill: 'diplomacy',
        dc: 38,
        setFlagOnSuccess: 's23_axiom_charter_invoked',
        outcomes: {
          criticalSuccess:
            'The senior Morrigna lowers her staff and broadcasts a formal Writ of Safe Passage across the Plaza—bypassing Fight 2 (6-foe Axiom Faultline Tribunal) completely!',
          success:
            'Your evidence persuades the Tribunal’s bailiffs to redirect their cordon—bypassing Fight 2 bloodlessly!',
          failure:
            'The Tribunal’s rigid protocols reject unverified mortal testimony—prepare to fight through the six-foe blockade!',
        },
      },
      {
        id: 'hs-s23-tribunal-spell-bypass',
        label: 'Phase Through the Plaza’s Law-Conduits via High-Rank Planar Magic (Arcana / Religion · 7th-Rank+ Spell)',
        description: 'Expend a 7th-rank or higher planar or spatial spell to step around the Tribunal directly to the Protean Rift-Spire.',
        exclusiveGroup: 's23-tribunal-bypass',
        skill: 'arcana',
        dc: 36,
        utilitySpell: { names: ['Interplanar Teleport', 'Teleport', 'Planar Seal', 'Ethereal Jaunt', 'Prismatic Wall'], minRank: 7 },
        setFlagOnSuccess: 's23_axiom_charter_invoked',
        outcomes: {
          criticalSuccess:
            'Your spell locks cleanly onto Axis’s ley-grid, whisking the entire squad past the 6-foe Tribunal straight to the Protean Rift-Spire!',
          success:
            'You slip along an unused planar conduit right around the Tribunal—bypassing Fight 2 cleanly!',
          failure:
            'Axis’s anti-teleportation lattice snaps you back to the plaza rim in full view of the Tribunal.',
        },
      },
      {
        id: 'hs-s23-inspect-conduit-logs',
        label: 'Read the Hijacked Aolaz Engine’s Maintenance Telemetry (Crafting or Arcana)',
        description: 'Trace the harmonic frequency shielding the Gargantuan Aolaz Axiom Engine inside the Conjunction Core.',
        skill: 'crafting',
        dc: 37,
        outcomes: {
          criticalSuccess:
            'You pinpoint the exact four-term prime sequence governing the Axiomite Equation Wheel—Order, Balance, Anchor, Convergence!',
          success:
            'The brass glyphs confirm the Axiomite Equation Wheel starts with Order, then Balance, then Anchor, ending in Convergence.',
          failure:
            'The rapid Axiomite calculus blurs past, though the brass rings of the Equation Wheel still invite manual deduction.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puzzle-s23-axiomite-equation-wheel',
      title: 'The Axiomite Equation Wheel',
      subtitle: 'Optional Four-Ring Axis Deduction · Unlocks Rare Level 19 Arclord’s Codex & Strips Aolaz Resistance',
      prompt:
        'Four interlocking brass rings govern the Conjunction Core’s construct armor plating. Set the Axiomite stabilization equation in logical order from foundation axiom to final seal:',
      clueFlags: [
        { flag: 's22_boon_scrolls_foresight', hint: 'Your Scrolls Resonance Key and Reflecting Shield mirror the sequence: Prime Order → Harmonic Balance → Planar Anchor → Starstone Convergence.' },
        { flag: 's21_planar_wards_prioritized', hint: 'Sorrina’s wards verify the equation begins with Prime Order and concludes with Starstone Convergence!' },
      ],
      dials: [
        {
          id: 'dial-s23-1',
          label: 'First Term (Foundation)',
          options: ['Entropy Spike', 'Prime Order', 'Starstone Convergence', 'Planar Anchor'],
          correctOption: 'Prime Order',
        },
        {
          id: 'dial-s23-2',
          label: 'Second Term (Mediation)',
          options: ['Harmonic Balance', 'Prime Order', 'Entropy Spike', 'Starstone Convergence'],
          correctOption: 'Harmonic Balance',
        },
        {
          id: 'dial-s23-3',
          label: 'Third Term (Lock)',
          options: ['Starstone Convergence', 'Entropy Spike', 'Planar Anchor', 'Prime Order'],
          correctOption: 'Planar Anchor',
        },
        {
          id: 'dial-s23-4',
          label: 'Fourth Term (Seal)',
          options: ['Prime Order', 'Harmonic Balance', 'Starstone Convergence', 'Planar Anchor'],
          correctOption: 'Starstone Convergence',
        },
      ],
      bypassSkill: 'arcana',
      bypassDc: 39,
      maxAttempts: 3,
      setsFlagOnSolve: 's23_stabilizer_pylons_tuned',
      lootReward: {
        name: 'Arclord’s Codex',
        gpValue: 38000,
        description:
          'Rare Level 19 Nexian grand grimoire archived inside the Equation vault—plus harmonic grounding that strips construct resistance from the Gargantuan Aolaz in Fight 4!',
        equipmentSourceId: 'equipment:yN3gSN3kgdT5c5Wv',
      },
      solveNarration:
        'The four brass rings lock with a chiming harmonic pulse! An archive drawer slides open bearing the rare **Arclord’s Codex**, and golden grounding arcs shoot up toward the Conjunction Core—stripping the Gargantuan Aolaz Axiom Engine’s construct resistances for Fight 4! Etched along the innermost platinum axiom-ring shines the fifth and final keynote of the First Age Starstone Chord: Harmonic Echo V — LAW (“When Axis balances the equation, eternity seals the fifth note”).',
      failNarration:
        'The brass rings lock with a sharp chime, sealing the archive drawer while leaving the main bridge open.',
    },
    nextNodeId: 'node-s23-axiom-tribunal-fight',
    nextLabel: 'Advance Toward the Faultline Tribunal & Protean Rift-Spire',
  },

  // 4. FIGHT 2 (BYPASSABLE VIA s23_axiom_charter_invoked): AXIOM FAULTLINE TRIBUNAL (6 FOES)
  'node-s23-axiom-tribunal-fight': {
    id: 'node-s23-axiom-tribunal-fight',
    type: 'combat',
    title: 'Fight 2: The Axiom Faultline Tribunal (6-Foe Blockade)',
    location: 'Planar Fold of Axis · Court of Equations',
    encounter: S23_AXIOM_TRIBUNAL_ENCOUNTER,
    victoryFlag: 's23_axiom_tribunal_fight_won',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s23-protean-rift-fight',
    victoryNarration:
      'As the last archon kneels in reluctant respect and the Morrigna lower their ledgers, the golden colonnade clears toward the crackling Maelstrom rift ahead—where chaos itself bleeds into Axis!',
  },

  // 5. FIGHT 3: THE PROTEAN RIFT-SPIRE
  'node-s23-protean-rift-fight': {
    id: 'node-s23-protean-rift-fight',
    type: 'combat',
    title: 'Fight 3: The Protean Rift-Spire',
    location: 'Planar Fold of Axis · Entropy Tear',
    encounter: S23_PROTEAN_RIFT_ENCOUNTER,
    victoryFlag: 's23_protean_rift_fight_won',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s23-axis-conjunction-climax',
    victoryNarration:
      'With the Keketar chorus-lords banished back to the Maelstrom, the fractured bridge steadies into gleaming brass. Rising right ahead stands the colossal **Ley-Line Conjunction Core**—where Rift-Architect Orlann and a Gargantuan Aolaz Axiom Engine are wrenching Golarion’s ley-lines apart!',
  },
};
