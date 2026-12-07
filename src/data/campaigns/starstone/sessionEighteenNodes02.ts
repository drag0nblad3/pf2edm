import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { S18_ESCAPEMENT_CLIMAX_ENCOUNTER } from './sessionEighteenEncounters';

/**
 * Act V · Session 18 Nodes (Part 2: Climax, Downtime & Debrief)
 */

const clockworkLibraryMap = FUTURE_SESSION_BATTLEMAPS.clockworkLibraryMap;

export const nodes: Record<string, SessionNode> = {
  // 6. FIGHT 4: HEART OF THE ESCAPEMENT (Severe 120 XP · 3 Foes · 36×48 Colossal Battlemat!)
  'node-s18-escapement-climax': {
    id: 'node-s18-escapement-climax',
    type: 'combat',
    title: 'Heart of the Escapement',
    location: 'Talmandor’s Wake · Grand Clock-Face Dome',
    encounter: S18_ESCAPEMENT_CLIMAX_ENCOUNTER,
    victoryFlag: 's18_failsafe_codex_recovered',
    victoryNarration:
      'BONG—! A single resonant bell tolls across the archipelago as Chronos-Warden Bythos unravels into silver sand and the Gargantuan Talmandor Prime Colossus kneels motionless beside the banished Phase Dragon! The seventeen-minute loop shatters for good—time flows cleanly forward once more! Unlocking the failsafe lectern, Field-Archivist Lyra Morn lifts out the intact *Pre-Earthfall Architects’ Failsafe Codex* alongside a radiant *Guiding Star Orb*—revealing that Azlant’s own builders embedded a counter-harmonic kill-switch inside the nearby **Citadel of the Glass Choir**!',
    noticesSeedOnVictoryId: 'seed-s18-glass-choir-failsafe',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s18-downtime',
  },

  // 7. DOWNTIME: FIVE DAYS DECIPHERING THE FAILSAFE CODEX (500 XP · HALF-LEVEL TOWARD LEVEL 16!)
  'node-s18-downtime': {
    id: 'node-s18-downtime',
    type: 'downtime',
    title: 'Five Days Deciphering the Failsafe Codex',
    location: 'Talmandor’s Wake · Stabilized Archive Reading Gallery',
    backdropUrl: clockworkLibraryMap,
    narration:
      'Five quiet days inside the newly stabilized Clockwork Library let Archivist Tessa Vane and rescued Field-Archivist Lyra Morn transcribe the First Age counter-harmonic chord—while Master Sorrina Westyr begins reinforcing Absalom’s Vault of Keys wards from afar!',
    nextNodeId: 'node-s18-debrief',
    nextLabel: 'Complete Session 18 & Claim 500 XP!',
    vignettes: [
      {
        id: 'vig-s18-sorrina-codex',
        title: 'The Architects’ Warning Across Ten Millennia',
        npcId: 'npc-sorrina',
        npcName: 'Master Sorrina Westyr',
        npcRole: 'Master of Spells · Grand Archive',
        location: 'Talmandor’s Wake Reading Gallery (Sending Projection)',
        setup:
          'Field-Archivist Lyra Morn rests gratefully beside a crate of rescued scrolls while Master Sorrina Westyr’s luminous projection studies Tessa Vane’s freshly inked harmonic score from the Failsafe Codex.',
        prompt:
          '“You rescued one of the Grand Archive’s finest field teams and recovered the pre-Earthfall architects’ own kill-switch! Yet reading their final marginalia chills the blood—Azlant’s builders knew someone might someday hijack their Starstone relay network. How does your character react to seeing pre-Earthfall Azlant’s last safeguard in your hands?”',
        responses: [
          {
            id: 'dt-s18-scholar-reverence',
            label: '“Even at the brink of Earthfall, there were architects trying to protect the future. We’ll finish what they started.”',
            tone: 'Scholarly',
            reply:
              'Master Sorrina Westyr inclines her head warmly and Lyra Morn smiles through her bandages. “Master Kreighton Shaine is already charting the dive to the Citadel of the Glass Choir—take their song and silence the Cabal’s echo!”',
            choice: {
              id: 's18_dt_failsafe_reflection',
              value: 'honor_azlanti_architects',
              scope: 'character',
              summary: '{pc} felt deep kinship with the pre-Earthfall Azlanti architects who built the Failsafe Codex to protect future generations.',
              traits: ['scholarly', 'compassionate'],
            },
          },
          {
            id: 'dt-s18-tactical-edge',
            label: '“A built-in harmonic kill-switch means the Split-Astrolabe isn’t invincible—we now hold the weapon to shut them down.”',
            tone: 'Pragmatic',
            reply:
              'Sorrina’s eyes glint behind her spectacles. “Precisely. That chord will calm the Glass Choir’s crystal guardians—and give us the exact counter-pulse we need if this relay ever reaches Absalom.”',
            choice: {
              id: 's18_dt_failsafe_reflection',
              value: 'weaponize_failsafe_chord',
              scope: 'character',
              summary: '{pc} studied the Failsafe Codex as the decisive tactical counter-weapon against the Split-Astrolabe’s Starstone network.',
              traits: ['pragmatic', 'resolute'],
            },
          },
        ],
      },
    ],
  },

  // 8. DEBRIEF (500 XP · SIDE STORY COMPLETE → LEVEL 15.5 TOWARD LEVEL 16!)
  'node-s18-debrief': {
    id: 'node-s18-debrief',
    type: 'debrief',
    title: 'Session 18 Complete: The Architects’ Failsafe',
    location: 'Ruins of Azlant · Talmandor’s Wake',
    baseSummary:
      'Answering Master Sorrina Westyr’s urgent summons to the Clockwork Library of Talmandor’s Wake, your squad cleared the Looping Entry Rotunda, rescued stranded Field-Archivist Lyra Morn, synchronized the Grand Escapement Chronometer, bypassed or overcame the Frozen Stacks’ Adult Rune Dragon, conquered the Pendulum Vault’s Clockwork Dragon, and broke the seventeen-minute time loop by defeating Chronos-Warden Bythos and the Gargantuan Talmandor Prime Colossus—recovering the *Pre-Earthfall Architects’ Failsafe Codex*!',
    xpAward: 500,
    goldAwardPerPc: 550,
    reputationAward: 2,
    factionAffected: 'Grand Archive',
    nextArcTeaser:
      '500 XP earned (halfway to Level 16) and the Failsafe Codex secured! Next up: Session 19 · Citadel of the Glass Choir — join Master Kreighton Shaine to dive into a submerged crystal cathedral, outrace a six-foe Split-Astrolabe breach squad, and claim the Prime Harmonic Cipher!',
  },
};
