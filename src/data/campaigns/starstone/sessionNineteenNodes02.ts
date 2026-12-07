import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { S19_GLASS_CHOIR_CLIMAX_ENCOUNTER } from './sessionNineteenEncounters';

/**
 * Act V · Session 19 Nodes (Part 2: Climax, Downtime & Debrief)
 */

const azlantChoirMap = FUTURE_SESSION_BATTLEMAPS.azlantChoirMap;

export const nodes: Record<string, SessionNode> = {
  // 6. FIGHT 4: SANCTUM OF THE PRIME HARMONIC CIPHER (Severe 120 XP · 2 Foes · 36×48 Colossal Battlemat!)
  'node-s19-glass-choir-climax': {
    id: 'node-s19-glass-choir-climax',
    type: 'combat',
    title: 'Sanctum of the Prime Harmonic Cipher',
    location: 'Citadel of the Glass Choir · Inner Crystal Dome',
    encounter: S19_GLASS_CHOIR_CLIMAX_ENCOUNTER,
    victoryFlag: 's19_prime_cipher_claimed',
    victoryNarration:
      'With a resonant chime that shakes dust from every crystal arch, the Gargantuan Radiant Warden lowers its glowing orrery rings in solemn concession as Prime Cantor Okenevem salutes and fades into radiant mist! Stepping onto the plinth, you lift the shimmering **Prime Harmonic Cipher** alongside an orbiting *Peering Aeon Stone*—and instantly, an unseen abyssal tether snaps deep beneath the ocean floor! A cold, ancient voice slithers directly into every mind in the cathedral: *“Surface-children... you dare unstring my instrument? Descend into the trench and answer for what you have stolen!”*',
    noticesSeedOnVictoryId: 'seed-s19-veiled-patron',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s19-downtime',
  },

  // 7. DOWNTIME: SIX DAYS ATTUNING THE PRIME HARMONIC CIPHER (500 XP → LEVEL 16!)
  'node-s19-downtime': {
    id: 'node-s19-downtime',
    type: 'downtime',
    title: 'Six Days Attuning the Prime Harmonic Cipher',
    location: 'Ruins of Azlant · Shattered Spire Cove & Glass Choir Air-Lock',
    backdropUrl: azlantChoirMap,
    narration:
      'Six tense days of attuning the Prime Harmonic Cipher expose the exact abyssal trench coordinates where the Split-Astrolabe’s ancient alghollthu patron waits—as your squad completes Level 16 advancement ahead of the Act V Finale!',
    nextNodeId: 'node-s19-debrief',
    nextLabel: 'Complete Session 19 & Ascend to Level 16!',
    vignettes: [
      {
        id: 'vig-s19-kreighton-cipher',
        title: 'Echoes From the Abyssal Trench',
        npcId: 'npc-kreighton',
        npcName: 'Master Kreighton Shaine',
        npcRole: 'Master of Scrolls · Pathfinder Society',
        location: 'Glass Choir Air-Lock Study Table',
        setup:
          'Master Kreighton Shaine leans over the levitating Prime Harmonic Cipher beside Archivist Tessa Vane while Echo-Cantor Aurel-Vesh’s fading hologram projects a deep-trench bathymetric map glowing crimson beneath Azlant.',
        prompt:
          '“This Cipher is the greatest pre-Earthfall relic recovered in a century—and lifting it finally dragged the Split-Astrolabe’s hidden patron out of the dark! That telepathic voice belongs to a Veiled Master—an ancient alghollthu architect dwelling in the abyssal trench below us. As you step into Level 16, how is your character steeling themselves for the descent?”',
        responses: [
          {
            id: 'dt-s19-face-veiled-master',
            label: '“No more puppets, no more relays—let’s take the Cipher straight into the trench and end the Veiled Master’s bargain!”',
            tone: 'Defiant',
            reply:
              'Kreighton’s quiet elven smile turns fierce as Tessa seals the bathysphere checklists. “Ambrus Valsin and the Three Deans are convening a war council by sending-mirror tonight—time to finish what began in Azlant!”',
            choice: {
              id: 's19_dt_trench_resolve',
              value: 'end_veiled_master',
              scope: 'character',
              summary: '{pc} vowed to carry the Prime Harmonic Cipher down into Azlant’s abyssal trench and confront the Veiled Master directly.',
              traits: ['defiant', 'bold'],
            },
          },
          {
            id: 'dt-s19-protect-absalom',
            label: '“If that snapped tether runs all the way to the Isle of Kortos, we need the Three Deans bracing Absalom’s wards right now.”',
            tone: 'Foresighted',
            reply:
              'Master Kreighton nods gravely and uncaps his inkpot. “Wise beyond years—Sorrina and Ambrus are already opening the Grand Lodge sending-mirrors. Together we’ll cut the tether at its source.”',
            choice: {
              id: 's19_dt_trench_resolve',
              value: 'warn_absalom_early',
              scope: 'character',
              summary: '{pc} urged Master Kreighton Shaine and the Three Deans to fortify Absalom’s Vault of Keys before the squad descends into the abyssal trench.',
              traits: ['foresighted', 'protective'],
            },
          },
        ],
      },
    ],
  },

  // 8. DEBRIEF (500 XP → COMPLETES LEVEL 16!)
  'node-s19-debrief': {
    id: 'node-s19-debrief',
    type: 'debrief',
    title: 'Session 19 Complete: Claimed the Prime Harmonic Cipher',
    location: 'Ruins of Azlant · Citadel of the Glass Choir',
    baseSummary:
      'Diving into the submerged Citadel of the Glass Choir alongside Master Kreighton Shaine, your squad prevailed over the bound celestials of the Crystalline Nave, harmonized or conquered the Gallery of Six Elements, tuned the Four-Octave Glass Organ to unseal the *Radiant Prism*, routed a six-foe Split-Astrolabe breach team in the lower apse, and overcame the Gargantuan Radiant Warden and Prime Cantor Okenevem—claiming the *Prime Harmonic Cipher* and provoking an abyssal ultimatum from the Veiled Master lurking below!',
    xpAward: 500,
    goldAwardPerPc: 720,
    reputationAward: 3,
    factionAffected: 'Vigilant Seal',
    nextArcTeaser:
      '500 XP completes Level 16! Next up: Session 20 · The Alghollthu Bargain (Act V Finale · Level 16 → 17) — join the Three Deans’ war council, descend in bathysphere bells past a Gargantuan Kraken, and confront Veiled Master Xal-Oroth inside Azlant’s drowned abyssal sanctum!',
  },
};
