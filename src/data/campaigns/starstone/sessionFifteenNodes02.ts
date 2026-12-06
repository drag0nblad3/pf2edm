import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { S15_PHARAOHS_MIRROR_CLIMAX_ENCOUNTER } from './sessionFifteenEncounters';

const pharaohObservatoryMap = FUTURE_SESSION_BATTLEMAPS.pharaohObservatoryMap;
const parchedDunesRidgeMap = FUTURE_SESSION_BATTLEMAPS.parchedDunesRidgeMap;

export const nodes: Record<string, SessionNode> = {
  // 7. FIGHT 4: PHARAOH'S MIRROR CLIMAX (Severe 120 XP · 3 Foes · Humanoid + Fiend)
  'node-s15-pharaohs-mirror-climax': {
    id: 'node-s15-pharaohs-mirror-climax',
    type: 'combat',
    title: 'The Pharaoh’s Mirror: Lieutenant Khatem’s Alignment',
    location: 'Buried Observatory · Southern Mirror Turntable',
    encounter: S15_PHARAOHS_MIRROR_CLIMAX_ENCOUNTER,
    victoryFlag: 's15_mirror_climax_won',
    victoryNarration:
      'Senior Lieutenant Khatem collapses beside the tilted brass gears as his Phistophilus devil and bound Sacristan dissolve in sulphurous smoke! The forty-foot solar dish locks harmlessly skyward—its beam diverted miles away from Absalom—while Khatem’s crimson-wax command folio reveals the cabal’s true Osirian zenith: the Chief Harmonic Architect is already firing the master array atop the Pillars of the Sun!',
    noticesSeedOnVictoryId: 'seed-s15-pillars-of-the-sun',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s15-mirror-resolution',
  },

  // 8. RESOLUTION: INTERROGATE KHATEM & LOCK THE PILLARS OF THE SUN TRAJECTORY
  'node-s15-mirror-resolution': {
    id: 'node-s15-mirror-resolution',
    type: 'conversation',
    title: 'Afterglow of the Mirror: Tracing the Chief Harmonic Architect',
    location: 'Buried Observatory · Southern Mirror Dome',
    backdropUrl: pharaohObservatoryMap,
    npcId: 'npc-norden-balentiir',
    introNarration:
      'Venture-Captain Norden Balentiir strides beneath the cooling observatory dome as Pathfinder rangers bind a scowling Lieutenant Khatem. Spreading Khatem’s crimson-wax solar charts across the turntable, Norden traces a golden line straight to the jagged eastern peaks of Osirion: the Pillars of the Sun!',
    startTurnId: 'turn-s15-res-open',
    returnNodeId: 'node-s15-downtime',
    nextNodeId: 'node-s15-downtime',
    turns: {
      'turn-s15-res-open': {
        id: 'turn-s15-res-open',
        speakerName: 'Venture-Captain Norden Balentiir',
        speakerRole: 'Master of the Sandswept Hall · Sothis Lodge',
        text:
          '“Absalom sleeps safe tonight because of your squad! Even better, Khatem’s charts name the master behind the entire Osirian operation—Chief Harmonic Architect Setep-Khar, who is preparing a full-power signal broadcast atop the Pillars of the Sun! Before we mount up for the Act IV Finale, how shall we handle the Pharaoh’s Mirror itself?”',
        options: [
          {
            id: 'opt-s15-res-invert-lens',
            label: '“Invert the Mirror’s focus to bounce a counter-harmonic flash toward the Pillars of the Sun when we ascend!”',
            tone: 'Tactical Counter-Flash',
            setsFlag: 's15_mirror_counter_flash',
            noticesSeedId: 'seed-s15-pillars-of-the-sun',
            concludesConversation: true,
            choice: {
              id: 's15_mirror_fate',
              value: 'counter_flash_pillars',
              scope: 'party',
              summary: 'Re-angled the Pharaoh’s Mirror to send a timed counter-harmonic flash up toward the Pillars of the Sun during the Act IV Finale.',
              traits: ['tactical', 'bold'],
              dmHook: 'Rattles Chief Harmonic Architect Setep-Khar’s summit guard Off-Guard on Round 1 in Session 16!',
            },
            outcomes: {
              success:
                'Norden grins as his artificers lock the timed brass louver. “When you crest the Pillars summit at dawn, Setep-Khar will get a face full of his own stolen starlight!”',
            },
          },
          {
            id: 'opt-s15-res-dismantle-mirror',
            label: '“Dismantle the bronze azimuth gears completely and escort Lieutenant Khatem back under heavy guard!”',
            tone: 'Vigilant Containment',
            setsFlag: 's15_mirror_dismantled',
            noticesSeedId: 'seed-s15-pillars-of-the-sun',
            concludesConversation: true,
            choice: {
              id: 's15_mirror_fate',
              value: 'dismantled_secure',
              scope: 'party',
              summary: 'Stripped the Pharaoh’s Mirror gears inert and extracted crucial Pillars of the Sun guard intel from Lieutenant Khatem.',
              traits: ['cautious', 'thorough'],
              dmHook: 'Grants +2 Initiative on the Sun-Causeway approach in Session 16!',
            },
            outcomes: {
              success:
                'Norden snaps the key gear into a lead-lined chest. “Nobody aims this mirror at Absalom ever again—and Khatem’s patrol rosters just handed us the exact climb up the Pillars!”',
            },
          },
        ],
      },
    },
  },

  // 9. DOWNTIME: SIX DAYS AT THE OASIS CAMP (LEVEL 12 → 13!)
  'node-s15-downtime': {
    id: 'node-s15-downtime',
    type: 'downtime',
    title: 'Six Days Beneath the Desert Stars: Ascending to Level 13',
    location: 'Osirion · Emerald Oasis Base Camp',
    backdropUrl: parchedDunesRidgeMap,
    narration:
      'Six brisk desert days repairing scorched armor, tempering Level 13 runes, and staging climbing harnesses beneath the shadow of the distant Pillars of the Sun advance your squad to Level 13.',
    nextNodeId: 'node-s15-debrief',
    nextLabel: 'Complete Session 15 & Advance to Level 13!',
    vignettes: [
      {
        id: 'vig-s15-norden-pillars',
        title: 'Silhouette of the Pillars of the Sun',
        npcId: 'npc-norden-balentiir',
        npcName: 'Venture-Captain Norden Balentiir',
        npcRole: 'Master of the Sandswept Hall',
        location: 'Oasis Ridge Overlook',
        setup:
          'Venture-Captain Norden Balentiir and Archivist Tessa Vane watch the jagged eastern peaks of the Pillars of the Sun catch the last purple light of sunset.',
        prompt:
          '“Level 13 Pathfinders—you just outraced a Split-Astrolabe vanguard, slew an Adult Cinder Dragon on the open ridge, fought past a pride of Sphinxes, and broke one of the cabal’s senior lieutenants! Tomorrow we climb for the Chief Harmonic Architect himself. How is your character steeling themselves for the Act IV Finale?”',
        responses: [
          {
            id: 'dt-s15-steel-focus',
            label: '“Sharpening blades, checking Akhet-Ra’s Singing Scarab, and making sure we end the Osirian signal for good.”',
            tone: 'Focused',
            reply:
              'Norden claps a hand to his Wayfinder. “Cool heads and keen steel—Setep-Khar won’t know what hit him.”',
            choice: {
              id: 's15_dt_finale_prep',
              value: 'sharp_focus',
              scope: 'character',
              summary: '{pc} prepared calmly and methodically for the Act IV climax atop the Pillars of the Sun.',
              traits: ['focused', 'disciplined'],
            },
          },
          {
            id: 'dt-s15-steel-pride',
            label: '“After staring down an Adult Cinder Dragon and six Sphinxes in a single day, no mountain summit scares us!”',
            tone: 'Dauntless',
            reply:
              'Tessa laughs out loud while Norden raises his canteen in salute. “That’s the legend they’ll be singing back in Absalom!”',
            choice: {
              id: 's15_dt_finale_prep',
              value: 'dauntless_pride',
              scope: 'character',
              summary: '{pc} greeted the impending Pillars of the Sun summit clash with fearless veteran confidence.',
              traits: ['dauntless', 'bold'],
            },
          },
        ],
      },
    ],
  },

  // 10. DEBRIEF (500 XP → ADVANCES SQUAD TO LEVEL 13!)
  'node-s15-debrief': {
    id: 'node-s15-debrief',
    type: 'debrief',
    title: 'Session 15 Complete: The Pharaoh’s Mirror',
    location: 'Osirion · The Parched Dunes',
    baseSummary:
      'Racing sand-skiffs across Osirion’s Parched Dunes, your squad felled an awakened Adult Cinder Dragon on the sandstone ridge, overcame twin Oasis Arboreal Regents and a pride of six Sphinxes, outmaneuvered the Girtablilu lens gallery, and defeated Senior Lieutenant Khatem and his fiendish guards to deflect the Pharaoh’s Mirror safely off Absalom—unlocking the trail straight to Chief Harmonic Architect Setep-Khar atop the Pillars of the Sun!',
    xpAward: 500,
    goldAwardPerPc: 400,
    reputationAward: 2,
    factionAffected: 'Horizon Hunters',
    nextArcTeaser:
      'With 500 XP earned, your squad advances to Level 13! Ascend Osirion’s jagged peaks for the Act IV Finale in Session 16: Shattered Skies of the Pillars of the Sun!',
  },
};
