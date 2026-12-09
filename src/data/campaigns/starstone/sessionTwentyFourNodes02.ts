import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { S24_CONVERGENCE_CLIMAX_ENCOUNTER } from './sessionTwentyFourEncounters';

/**
 * Act VI · Session 24 Nodes (Part 2: Climax, Decemvirate Mandate, Downtime & Level 20 Debrief)
 * The Eve of Convergence (Main · Level 19 → 20)
 */

const starstoneChasmMap = FUTURE_SESSION_BATTLEMAPS.starstoneChasmMap;

export const nodes: Record<string, SessionNode> = {
  // 6. FIGHT 4: CLIMAX — HERALDS OF THE CONVERGENCE
  'node-s24-convergence-climax': {
    id: 'node-s24-convergence-climax',
    type: 'combat',
    title: 'Fight 4 (Climax): Heralds of the Convergence',
    location: 'Absalom · Starstone Ring & Chasm Threshold',
    encounter: S24_CONVERGENCE_CLIMAX_ENCOUNTER,
    victoryFlag: 's24_starstone_chasm_opened',
    noticesSeedOnVictoryId: 'seed-s24-crown-of-first-age',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s24-chasm-mandate-council',
    victoryNarration:
      'With a deafening crack that echoes across all of Absalom, the Gargantuan **Guthallath Siege-Colossus** topples into molten sparks and the Level 20 **Herald of Convergence** disintegrates into ash! Golden stillness settles over the Ascendant Court as the **Starstone Chasm** opens beneath the Cathedral—illuminating a glowing First-Age stairwell descending into the **Starstone Echo**!',
  },

  // 7. POST-CLIMAX COUNCIL: THE DECEMVIRATE'S LEVEL 20 MANDATE
  'node-s24-chasm-mandate-council': {
    id: 'node-s24-chasm-mandate-council',
    type: 'conversation',
    title: 'At the Brink of the Starstone: The Decemvirate’s Mandate',
    location: 'Absalom · Starstone Ring · Chasm Threshold',
    backdropUrl: FUTURE_SESSION_BATTLEMAPS.convergenceHeraldsClimaxMap,
    npcId: 'npc-decemvirate-envoy',
    introNarration:
      'Dawn breaks gold over a scarred yet unbroken Absalom. At the brink of the open Starstone Chasm gather the masked **Envoy of the Decemvirate**, **Venture-Captain Ambrus Valsin**, **Marcos Farabellus**, **Kreighton Shaine**, **Sorrina Westyr**, **Tessa Vane**, and **Dalen Korr**—saluting your squad as **Level 20 champions of the Pathfinder Society**!',
    startTurnId: 'turn-s24-mandate-open',
    returnNodeId: 'node-s24-downtime',
    nextNodeId: 'node-s24-downtime',
    turns: {
      'turn-s24-mandate-open': {
        id: 'turn-s24-mandate-open',
        speakerName: 'Masked Envoy of the Decemvirate',
        speakerRole: 'Voice of the Ten · Pathfinder Society',
        text:
          '“The outer seals are broken, Absalom still stands, and every ally you earned across six acts is arrayed behind you. Below lies the Starstone Echo and the mastermind behind the entire Azlanti network. As vanguard commanders of Act VII, choose how the Pathfinder Society opens the descent into Session 25:”',
        options: [
          {
            id: 'opt-s24-vanguard-assault',
            label: 'Order a Spearhead Vanguard Descent—hammer the Chasm’s front archway with full Grand Lodge combined arms',
            setsFlag: 's24_vanguard_assault_chosen',
            noticesSeedId: 'seed-s24-crown-of-first-age',
            choice: {
              id: 's24_act7_entry_posture',
              value: 'vanguard_assault',
              summary: 'Chose a Spearhead Vanguard Descent into the Starstone Echo for Act VII.',
              scope: 'party',
              traits: ['bold', 'heroic'],
            },
            outcomes: {
              success:
                'Ambrus Valsin and Marcos Farabellus draw steel as one! The Decemvirate stamps the Vanguard Mandate—your squad will lead an unstoppable combined-arms charge into Session 25!',
            },
          },
          {
            id: 'opt-s24-harmonic-infiltration',
            label: 'Order a Harmonic Ley-Line Insertion—phase silently beneath the Cathedral using your Axis Stabilization Anchors',
            setsFlag: 's24_harmonic_infiltration_chosen',
            noticesSeedId: 'seed-s24-crown-of-first-age',
            choice: {
              id: 's24_act7_entry_posture',
              value: 'harmonic_infiltration',
              summary: 'Chose a Harmonic Ley-Line Insertion into the Starstone Echo using the Axis Stabilization Anchors.',
              scope: 'party',
              traits: ['clever', 'arcane'],
            },
            outcomes: {
              success:
                'Sorrina Westyr and Kreighton Shaine lock your Axis Anchors into resonant silence! The Decemvirate stamps the Harmonic Mandate—your squad will slip past the Chasm’s outer kill-zones entering Session 25!',
            },
          },
        ],
      },
    },
  },

  // 8. 6-DAY DOWNTIME: FINAL PREPARATIONS AT LEVEL 20
  'node-s24-downtime': {
    id: 'node-s24-downtime',
    type: 'downtime',
    title: 'Downtime: Six Days at the Pinnacle of Power (Level 20 Staging)',
    location: 'Absalom · Grand Lodge & Ascendant Court',
    backdropUrl: starstoneChasmMap,
    narration:
      'For six breathtaking days, Absalom repairs its shattered bridges while every Venture-Captain, Dean, and ally from Acts I–VI gathers at Skyreach to outfit your **Level 20 squad** for the two-part finale beneath the Starstone itself!',
    vignettes: [
      {
        id: 'vig-s24-three-deans-farewell',
        title: 'Eve of the Descent With the Three Deans & Ambrus Valsin',
        npcId: 'npc-ambrus-valsin',
        npcName: 'Venture-Captain Ambrus Valsin',
        npcRole: 'Chamberlain of the Grand Lodge · Absalom',
        location: 'Skyreach Grand Rotunda',
        setup: 'Ambrus sets a fresh leather-bound Chronicle Volume—numbered for the First Age—beside your squad’s wayfinders.',
        prompt: '“From wet-behind-the-ears initiates chasing a warehouse conspiracy in the Precipice Quarter to Level 20 legends standing at the Starstone Chasm. Before you descend tomorrow at dawn, what final line do you want recorded at the close of Act VI?”',
        responses: [
          {
            id: 'resp-s24-valsins-boon-legacy',
            label: '“That the Resonance Key of the Open Road carried us through every storm—and it’s going to finish this.”',
            tone: 'Legendary',
            requiresAnyFlag: ['s22_boon_swords_vanguard', 's22_boon_scrolls_foresight', 's22_boon_spells_aegis'],
            setsFlag: 's24_starstone_chasm_opened',
            reply: 'Ambrus signs the ledger with a firm flourish. “Inked and sealed. The whole Inner Sea is behind you—bring us back the dawn.”',
            choice: {
              id: 's24_eve_oath',
              value: 'open_road_legend',
              summary: 'Inscribed the Legend of the Open Road in Skyreach’s Chronicle before descending into Act VII.',
              scope: 'character',
              traits: ['legendary', 'resolute'],
            },
          },
          {
            id: 'resp-s24-valsins-promise',
            label: '“That Absalom never bows to tyrants—not Azlanti ghosts, not abyssal heralds, not anyone.”',
            tone: 'Defiant',
            setsFlag: 's24_starstone_chasm_opened',
            reply: 'Ambrus laughs warmly, clasping each of your hands. “Spoken like true Pathfinders. Explore, Report, Cooperate—and come back alive.”',
            choice: {
              id: 's24_eve_oath',
              value: 'defend_absalom',
              summary: 'Swore beneath Skyreach’s dome that Absalom would stand free into the next age.',
              scope: 'character',
              traits: ['heroic', 'defiant'],
            },
          },
        ],
      },
    ],
    nextNodeId: 'node-s24-debrief',
    nextLabel: 'Complete Act VI & Ascend to Level 20!',
  },

  // 9. DEBRIEF: ACT VI FINALE & LEVEL 20 ASCENSION
  'node-s24-debrief': {
    id: 'node-s24-debrief',
    type: 'debrief',
    title: 'Session 24 Complete: Champions of the Ascendant Court (Level 20 Achieved!)',
    location: 'Absalom · Starstone Ring & Skyreach',
    baseSummary:
      'You held the Grand Plaza, broke the Siege of the Starstone Bridge, shattered the Outer Cathedral Seals, toppled the Level 20 Herald of Convergence and the Gargantuan Guthallath Siege-Colossus, and opened the Starstone Chasm—completing Act VI and ascending to the pinnacle of Level 20 power!',
    xpAward: 1000,
    goldAwardPerPc: 4000,
    reputationAward: 4,
    factionAffected: "Envoy's Alliance",
    nextArcTeaser:
      '1,000 XP completes Level 20! Next in Act VII Capstone · **Session 25 · Descent into the Starstone Echo (Main · Level 20)**: Lead the Decemvirate’s vanguard beneath the Starstone Cathedral in the two-part mythic finale of Crown of the First Age!',
  },
};
