import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { S23_AXIS_CLIMAX_ENCOUNTER } from './sessionTwentyThreeEncounters';

/**
 * Act VI · Session 23 Nodes (Part 2: Climax, Axis Accord, Downtime & Debrief)
 * The Axis Conjunction (Main · Level 18 → 19)
 */

const axisConjunctionMap = FUTURE_SESSION_BATTLEMAPS.axisConjunctionMap;

export const nodes: Record<string, SessionNode> = {
  // 6. FIGHT 4: CLIMAX — THE LEY-LINE CONJUNCTION CORE
  'node-s23-axis-conjunction-climax': {
    id: 'node-s23-axis-conjunction-climax',
    type: 'combat',
    title: 'Fight 4 (Climax): The Ley-Line Conjunction Core',
    location: 'Planar Fold of Axis · First-Age Equation Chamber',
    encounter: S23_AXIS_CLIMAX_ENCOUNTER,
    victoryFlag: 's23_planar_anchors_secured',
    noticesSeedOnVictoryId: 'seed-s23-ascendant-tremors',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s23-axis-accord-council',
    victoryNarration:
      'Storm-lightning collapses inward as **Rift-Architect Orlann** crashes to the brass deck and the colossal **Aolaz Axiom Engine** freezes mid-stride! Master Sorrina Westyr rushes forward to extract the three glowing **Planar Stabilization Anchors**—just as a luminous Axiomite High Arbiter materializes in the archway to demand an accounting!',
  },

  // 7. POST-CLIMAX COUNCIL: THE ETERNAL CITY'S RECKONING
  'node-s23-axis-accord-council': {
    id: 'node-s23-axis-accord-council',
    type: 'conversation',
    title: 'Reckoning in the Eternal City: The Axiomite Accord',
    location: 'Planar Fold of Axis · Stabilized Conjunction Chamber',
    backdropUrl: axisConjunctionMap,
    npcId: 'npc-sorrina',
    introNarration:
      'The violet Starstone fracture knits back into calm golden geometry as your squad secures the **Planar Stabilization Anchors**. Beside Master Sorrina Westyr, an austere Axiomite High Arbiter projects a glowing mathematical writ—offering either a formal Axis-Absalom Non-Interference Accord or an immediate Pathfinder extraction with every last relay crystal!',
    startTurnId: 'turn-s23-accord-open',
    returnNodeId: 'node-s23-downtime',
    nextNodeId: 'node-s23-downtime',
    turns: {
      'turn-s23-accord-open': {
        id: 'turn-s23-accord-open',
        speakerName: 'Master Sorrina Westyr',
        speakerRole: 'Master of Spells · Pathfinder Society',
        text:
          '“The ley-line hijack is broken, and we have the stabilization anchors we need to survive the Starstone Chasm! Before the fold closes, decide how we settle with Axis’s High Arbiter: share our surplus telemetry to forge a formal Axiomite Accord reinforcing Absalom’s planar border, or retain every crystal relay solely for the Decemvirate’s breach?”',
        options: [
          {
            id: 'opt-s23-forge-truce',
            label: 'Share surplus ley-telemetry with Axis’s High Arbiter to forge an Axiomite Non-Interference Accord',
            setsFlag: 's23_axis_truce_forged',
            noticesSeedId: 'seed-s23-ascendant-tremors',
            choice: {
              id: 's23_axis_disposition',
              value: 'truce_forged',
              summary: 'Forged an Axiomite Non-Interference Accord so the Eternal City reinforces Absalom’s planar border.',
              scope: 'party',
              traits: ['diplomatic', 'lawful'],
            },
            outcomes: {
              success:
                'The High Arbiter bows with mathematical precision as twin bands of golden law seal the rift behind you—earning Axis’s lawful planar support heading into Session 24 and Act VII!',
            },
          },
          {
            id: 'opt-s23-seize-anchors',
            label: 'Retain every Axis stabilization crystal solely for the Decemvirate’s Starstone strike force',
            setsFlag: 's23_axis_anchors_seized',
            noticesSeedId: 'seed-s23-ascendant-tremors',
            choice: {
              id: 's23_axis_disposition',
              value: 'anchors_seized',
              summary: 'Kept all Axis stabilization crystals exclusively for the Pathfinder Society’s assault on the Starstone Chasm.',
              scope: 'party',
              traits: ['bold', 'pragmatic'],
            },
            outcomes: {
              success:
                'Sorrina sweeps every last glowing stabilization rod into your armored reliquary before snapping the portal shut—giving the Decemvirate maximum arcane firepower entering Session 24!',
            },
          },
        ],
      },
    },
  },

  // 8. 6-DAY DOWNTIME: RETURN TO A TREMBLING ABSALOM
  'node-s23-downtime': {
    id: 'node-s23-downtime',
    type: 'downtime',
    title: 'Downtime: Six Days Before the Eve of Convergence',
    location: 'Absalom · Ascendant Court Perimeter & Grand Lodge',
    backdropUrl: axisConjunctionMap,
    narration:
      'You step back into Absalom as **Level 19 legends**—only to feel mythic tremors shuddering through the marble flagstones every hour. Bells toll across the Ascendant Court as the **Decemvirate** summons your squad for six days of final forging, training, and war-council staging before the Starstone Ring opens!',
    vignettes: [
      {
        id: 'vig-s23-decemvirate-envoy',
        title: 'Audience With the Masked Envoy of the Decemvirate',
        npcId: 'npc-decemvirate-envoy',
        npcName: 'Masked Envoy of the Decemvirate',
        npcRole: 'Voice of the Ten · Grand Lodge',
        location: 'Skyreach Inner Sanctum',
        setup: 'A figure in a polished silver-and-obsidian helm studies the humming Axis Stabilization Anchors resting on the war table.',
        prompt: '“One bridge remains between the Cabal’s extraplanar heralds and the Starstone Cathedral itself. Tomorrow night, the Ascendant Court becomes a battlefield. What do you ask of the Ten before the Eve of Convergence?”',
        responses: [
          {
            id: 'resp-s23-decemvirate-boon',
            label: '“Clear the outer Starstone bridges—our Legendary Resonance Key will carry us straight through their heralds.”',
            tone: 'Legendary',
            requiresAnyFlag: ['s22_boon_swords_vanguard', 's22_boon_scrolls_foresight', 's22_boon_spells_aegis'],
            reply: 'The masked envoy inclines their head slowly. “The Maze of the Open Road chose well. Every Pathfinder in Absalom will hold the flanks while your squad breaks the Starstone Ring.”',
            choice: {
              id: 's23_decemvirate_oath',
              value: 'resonance_vanguard',
              summary: 'Pledged to break the Starstone Ring using the Maze of the Open Road’s Legendary Resonance Key.',
              scope: 'character',
              traits: ['legendary', 'heroic'],
            },
          },
          {
            id: 'resp-s23-decemvirate-city',
            label: '“Evacuate the Ascendant Court pilgrims first—we’ll hold the bridges for as long as it takes.”',
            tone: 'Selfless',
            reply: '“Already underway,” the envoy replies softly. “Absalom will remember who stood between its temples and the storm.”',
            choice: {
              id: 's23_decemvirate_oath',
              value: 'protect_absalom',
              summary: 'Insisted the Decemvirate evacuate Ascendant Court citizens before the final siege.',
              scope: 'character',
              traits: ['protective', 'noble'],
            },
          },
        ],
      },
    ],
    nextNodeId: 'node-s23-debrief',
    nextLabel: 'Conclude Session 23 & Ascend to Level 19!',
  },

  // 9. DEBRIEF: LEVEL 19 ASCENSION
  'node-s23-debrief': {
    id: 'node-s23-debrief',
    type: 'debrief',
    title: 'Session 23 Complete: Stabilizers of Axis (Level 19 Achieved!)',
    location: 'Absalom · Grand Lodge · Skyreach War Room',
    baseSummary:
      'You crossed into the Eternal City of Axis, broke Rift-Architect Orlann’s ley-line hijack, toppled the Gargantuan Aolaz Axiom Engine, and brought home the Planar Stabilization Anchors—ascending to Level 19 on the eve of Absalom’s greatest battle!',
    xpAward: 1000,
    goldAwardPerPc: 2400,
    reputationAward: 4,
    factionAffected: 'Grand Archive',
    nextArcTeaser:
      '1,000 XP completes Level 19! Next in Act VI Finale · **Session 24 · The Eve of Convergence (Main · Level 19 → 20)**: Hold the bridges of Absalom’s Ascendant Court against extraplanar heralds, shatter the outer Starstone wards, and ascend to full Level 20 power!',
  },
};
