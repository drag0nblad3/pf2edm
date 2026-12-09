import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { S25_ASCENDED_CHAMPIONS_CLIMAX } from './sessionTwentyFiveEncounters';

/**
 * Act VII · Session 25 Nodes (Part 2: Climax, Sanctuary Rest & Debrief)
 * Descent into the Starstone Echo (Main · Level 20 Capstone · Part 1)
 */

const starstoneChasmMap = FUTURE_SESSION_BATTLEMAPS.starstoneChasmMap;

export const nodes: Record<string, SessionNode> = {
  // 6. FIGHT 4: CLIMAX — THE CABAL'S ASCENDED CHAMPIONS
  'node-s25-ascended-champions-climax': {
    id: 'node-s25-ascended-champions-climax',
    type: 'combat',
    title: 'Fight 4 (Climax): The Cabal’s Ascended Champions',
    location: 'Absalom · Threshold of the Harmonic Nexus',
    encounter: S25_ASCENDED_CHAMPIONS_CLIMAX,
    victoryFlag: 's25_subcathedral_secured',
    noticesSeedOnVictoryId: 'seed-s25-nexus-doors-open',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s25-sanctuary-vigil',
    victoryNarration:
      'The Level 21 **Pale Arbiter** disintegrates into silver motes as the corrupted **Pleroma** releases a final sigh of gratitude and **Grand Veil-Cantor Seraphine** collapses across the golden threshold! Slowly, ponderously, the colossal **Sanctuary Doors of the First Age Harmonic Nexus** swing wide—revealing a tranquil golden alcove untouched by the storm, where your squad can take one final overnight vigil before the end of all things!',
  },

  // 7. SANCTUARY VIGIL: ONE FINAL NIGHT BEFORE THE GRAND FINALE
  'node-s25-sanctuary-vigil': {
    id: 'node-s25-sanctuary-vigil',
    type: 'downtime',
    title: 'Vigil at the Golden Doors: One Breath Before the Finale',
    location: 'Absalom · Starstone Sub-Cathedral · First-Age Sanctuary Alcove',
    backdropUrl: FUTURE_SESSION_BATTLEMAPS.ascendedChampionsClimaxMap,
    narration:
      'Beyond these golden doors waits the **First Age Harmonic Nexus**—the Veiled Mastermind’s inner sanctum and the **Awakened First Age Echo** itself. Protected by a brief, timeless dome of Starstone serenity, your **Level 20 squad** restores every spell slot, Hero Point, and daily preparation while sharing one last quiet moment through Sorrina Westyr’s sending-crystal with the friends holding Absalom above.',
    vignettes: [
      {
        id: 'vig-s25-tessa-dalen-sending',
        title: 'Final Sending From Tessa Vane & Dalen Korr',
        npcId: 'npc-tessa-vane',
        npcName: 'Archivist Tessa Vane & Scout Dalen Korr',
        npcRole: 'Grand Lodge Allies · Holding the Ascendant Court Rim',
        location: 'Sending-Crystal Projection · Nexus Sanctuary',
        setup: 'Two familiar, soot-streaked faces shimmer in golden lantern-light above your camp—smiling fiercely despite the distant thunder.',
        prompt: '“We’ve held the bridges, the Grand Lodge is standing, and every Venture-Captain from Korvosa to Osirion is watching the Starstone glow. You’re one door away from history. What do you want us to tell Absalom when the sun comes up?”',
        responses: [
          {
            id: 'resp-s25-tessa-coming-home',
            label: '“Tell them to keep the Wounded Wisp open—we’re finishing this and coming home for a round.”',
            tone: 'Warm',
            reply: 'Dalen bursts out laughing and Tessa wipes her eyes with an ink-stained sleeve. “Deal. First round’s on Ambrus Valsin himself. Go shatter that Crown!”',
            choice: {
              id: 's25_final_vigil_words',
              value: 'coming_home',
              summary: 'Promised Tessa Vane and Dalen Korr to return alive to Absalom’s Wounded Wisp after the final battle.',
              scope: 'character',
              traits: ['warm', 'loyal'],
            },
          },
          {
            id: 'resp-s25-tessa-new-dawn',
            label: '“Tell them the First Age ends tonight—tomorrow belongs to the living.”',
            tone: 'Mythic',
            reply: 'Tessa lifts her Chronicle quill in salute. “Already writing that down as the opening line of Chapter Twenty-Six. May the Open Road guide your steps!”',
            choice: {
              id: 's25_final_vigil_words',
              value: 'age_of_living',
              summary: 'Declared that the First Age’s shadow ends tonight and tomorrow belongs to the living.',
              scope: 'character',
              traits: ['heroic', 'legendary'],
            },
          },
        ],
      },
    ],
    nextNodeId: 'node-s25-debrief',
    nextLabel: 'Step to the Golden Doors & Conclude Session 25',
  },

  // 8. DEBRIEF: THRESHOLD OF THE GRAND FINALE
  'node-s25-debrief': {
    id: 'node-s25-debrief',
    type: 'debrief',
    title: 'Session 25 Complete: Threshold of the First Age Nexus',
    location: 'Absalom · Sub-Cathedral Sanctuary Doors',
    baseSummary:
      'Leading the Decemvirate’s Level 20 vanguard into the gravity-warped Starstone Chasm, your squad fought down the Shattered Stairwell, bypassed or broke the six-foe First Reality Anchor, aligned the Three-Anchor Harmonic Loom for the rare Codex of Destruction and Renewal, cleared the Sub-Cathedral Mirror Vault, and slew the Pale Arbiter (Level 21 Grim Reaper), the Corrupted Pleroma, and Grand Veil-Cantor Seraphine to unseal the First Age Harmonic Nexus!',
    xpAward: 1000,
    goldAwardPerPc: 5000,
    reputationAward: 4,
    factionAffected: 'Vigilant Seal',
    nextArcTeaser:
      'Next — **Session 26 · Crown of the First Age (GRAND CAMPAIGN FINALE · Level 20)**: Step into the radiant First Age Harmonic Nexus, confront the Veiled Mastermind’s inner sanctum, face the **Level 23 Awakened First Age Echo (Danava Titan)** and its four Nexus attendants in an Extreme 160 XP Colossal Finale, and decide the fate of Golarion’s Azlanti network forever!',
  },
};
