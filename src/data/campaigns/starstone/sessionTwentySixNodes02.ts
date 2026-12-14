import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { S26_CROWN_FINALE_ENCOUNTER } from './sessionTwentySixEncounters';

/**
 * Act VII · Session 26 Nodes (Part 2: Level 23 Grand Finale, Fate of the Crown, Epilogue & Campaign Debrief)
 * Crown of the First Age (GRAND CAMPAIGN FINALE · Level 20)
 */

const starstoneNexusMap = FUTURE_SESSION_BATTLEMAPS.starstoneNexusMap;

export const nodes: Record<string, SessionNode> = {
  // 6. FIGHT 4: GRAND CAMPAIGN FINALE — OPTION 1 (Level 20 EXTREME · 160 XP · L23 Danava Titan + 4 Attendants)
  'node-s26-crown-finale-fight': {
    id: 'node-s26-crown-finale-fight',
    type: 'combat',
    title: 'GRAND CAMPAIGN FINALE: The Awakened First Age Echo',
    location: 'Heart of the Starstone Nexus · Crown of the First Age',
    encounter: S26_CROWN_FINALE_ENCOUNTER,
    victoryFlag: 's26_first_age_echo_defeated',
    noticesSeedOnVictoryId: 'seed-s26-chronicles-complete',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s26-crown-fate-choice',
    victoryNarration:
      'With a final thunderous stroke that echoes across every ley-line on Golarion, the **Level 23 Awakened First Age Echo** kneels in awe—its blinding starlight bowing before mortal heroes who refused to break! The four temporal and aberration attendants dissolve into harmless golden embers, and high above the quieted Nexus floor floats the **Crown of the First Age**—waiting for your squad to decide the fate of Azlant’s ancient network forever!',
  },

  // 7. THE CAMPAIGN-ENDING CHOICE: FATE OF THE CROWN OF THE FIRST AGE
  'node-s26-crown-fate-choice': {
    id: 'node-s26-crown-fate-choice',
    type: 'conversation',
    title: 'Crown of the First Age: Decide the Fate of the Azlanti Network',
    location: 'Heart of the Starstone Nexus · Quieted Core Dais',
    backdropUrl: starstoneNexusMap,
    npcId: 'npc-decemvirate-envoy',
    introNarration:
      'The roaring tremors over Absalom cease all at once. As golden portals bloom around the Nexus perimeter, the **Masked Envoy of the Decemvirate**, **Venture-Captain Ambrus Valsin**, and **Masters Marcos Farabellus, Kreighton Shaine, and Sorrina Westyr** step onto the dais—bowing silently to let the saviors of the Inner Sea speak the final word over the **Crown of the First Age**!',
    startTurnId: 'turn-s26-crown-decision',
    returnNodeId: 'node-s26-epilogue-vignettes',
    nextNodeId: 'node-s26-epilogue-vignettes',
    turns: {
      'turn-s26-crown-decision': {
        id: 'turn-s26-crown-decision',
        speakerName: 'Masked Envoy of the Decemvirate',
        speakerRole: 'Voice of the Ten · Pathfinder Society',
        text:
          '“You have done what ten thousand years of empires could not: you stood before the Awakened First Age Echo and prevailed. The entire Azlanti relay network across Golarion now answers your wayfinders. Speak your verdict, Champions of the Open Road—what becomes of the Crown of the First Age?”',
        options: [
          {
            id: 'opt-s26-shatter-crown',
            label: 'Shatter the Crown of the First Age Forever — end Azlant’s relay network so no tyrant can ever hijack the Starstone again',
            setsFlag: 's26_crown_shattered',
            choice: {
              id: 's26_final_crown_fate',
              value: 'shattered',
              summary: 'Shattered the Crown of the First Age forever, freeing Golarion permanently from Azlant’s ancient relay network.',
              scope: 'party',
              traits: ['defiant', 'liberating'],
            },
            outcomes: {
              success:
                'As one, your squad drives your weapons and mythic magic into the floating diadem! The Crown shatters in a gentle aurora visible from Absalom to the Shackles—ending the shadow of the First Age forever so the future belongs wholly to mortals!',
            },
          },
          {
            id: 'opt-s26-bind-crown-society',
            label: 'Bind the Crown to Joint Pathfinder Society & Axis Stewardship — turn the Harmonic Nexus into Golarion’s eternal planar shield',
            setsFlag: 's26_crown_bound_society',
            choice: {
              id: 's26_final_crown_fate',
              value: 'bound_society',
              summary: 'Bound the stabilized Crown of the First Age under joint Pathfinder Society and Axis guardianship to shield Golarion from planar threats.',
              scope: 'party',
              traits: ['lawful', 'protective'],
            },
            outcomes: {
              success:
                'Master Sorrina Westyr and an Axiomite High Arbiter lock twin golden rings around the Crown! The Nexus settles into a tranquil beacon beneath Absalom, guarding the Inner Sea’s planar borders for millennia to come!',
            },
          },
          {
            id: 'opt-s26-release-starlight',
            label: 'Release the Crown’s Millennia of Stored Starlight — pour its radiance across the Inner Sea to heal Earthfall’s ancient scars',
            setsFlag: 's26_crown_starlight_released',
            choice: {
              id: 's26_final_crown_fate',
              value: 'starlight_released',
              summary: 'Released the Crown of the First Age’s stored starlight across the Inner Sea, mending Earthfall’s scars and sealing planar tears from Absalom to Azlant.',
              scope: 'party',
              traits: ['compassionate', 'mythic'],
            },
            outcomes: {
              success:
                'A breathtaking tide of warm gold rises through the Starstone Cathedral and sweeps outward across Golarion! Sunken Azlanti reefs bloom with living coral, Osirion’s glass storms clear, and every planar fracture above Absalom seals shut in dawn-light!',
            },
          },
        ],
      },
    },
  },

  // 8. GRAND EPILOGUE VIGNETTES: CELEBRATION AT THE GRAND LODGE
  'node-s26-epilogue-vignettes': {
    id: 'node-s26-epilogue-vignettes',
    type: 'downtime',
    title: 'Grand Epilogue: Dawn Over Absalom & The Pathfinder Chronicles',
    location: 'Absalom · Grand Lodge Courtyard & The Wounded Wisp',
    backdropUrl: starstoneNexusMap,
    narration:
      'Sunlight pours over an unbroken Absalom! Across Skyreach’s white marble courtyard, every ally from all twenty-six sessions—**Ambrus Valsin**, **Marcos Farabellus**, **Kreighton Shaine**, **Sorrina Westyr**, **Tessa Vane**, **Dalen Korr**, **Calisro Benarry**, and representatives from across the Inner Sea—raises a glass to the greatest Pathfinder squad of the Age of Lost Omens!',
    vignettes: [
      {
        id: 'vig-s26-chronicle-epilogue',
        title: 'Sealing Your Final Entry in the Pathfinder Chronicles',
        npcId: 'npc-tessa-vane',
        npcName: 'Archivist Tessa Vane & Venture-Captain Ambrus Valsin',
        npcRole: 'Grand Lodge of Absalom',
        location: 'Skyreach Grand Courtyard · Victory Banquet',
        setup: 'Tessa opens the freshly gilded twenty-sixth volume of the Starstone Chronicle while Ambrus holds the Decemvirate’s golden seal over the final blank page.',
        prompt: '“Twenty-six chapters—from a crooked dockside warehouse in Absalom to defeating a Level 23 First Age Echo beneath the Starstone itself. Now that peace has dawned, what becomes of your legend next?”',
        responses: [
          {
            id: 'resp-s26-epilogue-open-road',
            label: '“The Open Road never really ends—check your Adventurer’s Kit, shine the wayfinder, and see what lies beyond the next horizon!”',
            tone: 'Adventurous',
            reply: 'Marcos Farabellus cheers so loud the courtyard doves scatter, and Tessa writes with a wide grin: “Explore, Report, Cooperate—forever on the Open Road!”',
            choice: {
              id: 's26_character_epilogue',
              value: 'endless_horizon',
              summary: 'Kept their wayfinder shining and set off beyond Golarion’s next horizon as an eternal Pathfinder legend.',
              scope: 'character',
              traits: ['adventurous', 'free'],
            },
          },
          {
            id: 'resp-s26-epilogue-mentor',
            label: '“Stay in Absalom and train the next generation of initiates—just like the Three Deans did for us in Session 1.”',
            tone: 'Steadfast',
            reply: 'Ambrus Valsin bows deeply—something no initiate has ever seen him do. “Skyreach will always have a Dean’s chair waiting for you.”',
            choice: {
              id: 's26_character_epilogue',
              value: 'grand_lodge_mentor',
              summary: 'Remained at the Grand Lodge of Absalom to mentor the next generation of Pathfinders.',
              scope: 'character',
              traits: ['wise', 'loyal'],
            },
          },
          {
            id: 'resp-s26-epilogue-peace',
            label: '“Hang up the blade at the Wounded Wisp, raise a quiet glass to everyone we saved, and finally enjoy the dawn we won.”',
            tone: 'Heartfelt',
            reply: 'Dalen Korr slides a full mug across the table and raises his own in silent gratitude. “You earned every quiet sunrise, friend.”',
            choice: {
              id: 's26_character_epilogue',
              value: 'well_earned_peace',
              summary: 'Found a hard-won peace beneath Absalom’s quiet skies among the friends and allies saved across Acts I–VII.',
              scope: 'character',
              traits: ['peaceful', 'warm'],
            },
          },
        ],
      },
    ],
    nextNodeId: 'node-s26-debrief',
    nextLabel: 'Seal the Final Chronicle & Complete the Starstone Campaign!',
  },

  // 9. GRAND CAMPAIGN DEBRIEF
  'node-s26-debrief': {
    id: 'node-s26-debrief',
    type: 'debrief',
    title: 'CAMPAIGN COMPLETE: Crown of the First Age',
    location: 'Absalom · Grand Lodge of Absalom · Hall of Legends',
    baseSummary:
      'From Level 1 initiates in Absalom’s Precipice Quarter to Level 20 mythic champions beneath the Starstone Cathedral, your squad conquered the Radiant Choir Threshold, silenced or cleared the Singing Starlight Gallery, broke the Veiled Mastermind’s Inner Sanctum, toppled the Level 23 Awakened First Age Echo (Danava Titan) and its four temporal and aberration attendants in an Extreme 160 XP Colossal Finale, and decided the eternal fate of the Crown of the First Age! Your names are sealed forever in the Pathfinder Chronicles.',
    xpAward: 1000,
    goldAwardPerPc: 10000,
    reputationAward: 6,
    factionAffected: 'Grand Archive',
    nextArcTeaser:
      'All 26 Sessions of **Pathfinder 2e · The Starstone Echo (Levels 1–20)** are complete! Thank you for walking the Open Road—your squad’s legend stands eternal in Absalom.',
  },
};
