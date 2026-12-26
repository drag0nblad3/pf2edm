import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK6_ENCOUNTER_MAP } from './encountersBook6';
import { SUNBOUGH_BOOK6_MAPS } from './maps';

export const SUNBOUGH_SESSION_22_GOURD_AND_LARVA: SessionModule = {
  id: 'sunbough-s22-gourd-and-larva',
  schemaVersion: 2,
  sessionNumber: 22,
  title: 'Gourd Fortress, Acid Lakeshore & The Hatching Larva',
  subtitle: 'Book 6, Act III · Fable Climax, Level 20 Masks & Coming Late Rescues (Levels 19–20)',
  golarionRegion: 'Endless Table (Gourd Fortress & Acid Lakeshore) · Sunbough Collegium',
  levelRange: { min: 19, max: 20 },
  advancementXp: 500,
  downtimeDays: 2,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  foreshadowingSeeds: [],
  ventureCaptain: 'Norn Halaka & High Sun-Warden Oyambe',
  summary:
    'Breach the halved calabash citadel of the Scarlet Queen to claim Koride’s Shadow of Erratic Nature and all four Classmate Shadows, duel Norn Ravelthread along the emerald Acid Lakeshore, stitch all eight shadows to shatter the Caustic Egg at Level 20, awaken the Masks of the Sun-Warriors, and race through three timed campus rescues as the gargantuan larva erupts!',
  continuityNotes:
    'Recovers the final 6/8 stolen shadows, stitches all 8 shadows with Norn Halaka to shatter the Caustic Egg at Level 20, unlocks all 10 Level-20 Masks of the Sun-Warriors feats, and resolves the 3-site Coming Late timed rescue order.',
  startNodeId: 's22-combat-mold-bog',
  nodes: {
    's22-combat-mold-bog': {
      id: 's22-combat-mold-bog',
      type: 'combat',
      victoryFlag: 's22_combat_mold_bog_won',
      allowPostCombatRecovery: true,
      title: 'Gourd Fortress (F1): Mold Bog Spore Ambush',
      location: 'Mold Bog Perimeter (F1)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.gourdMoldBog),
      nextNodeId: 's22-combat-guard-basin',
    },
    's22-combat-guard-basin': {
      id: 's22-combat-guard-basin',
      type: 'combat',
      victoryFlag: 's22_combat_guard_basin_won',
      allowPostCombatRecovery: true,
      title: 'Gourd Fortress (F2–F3): Royal Guard Basin',
      location: 'Calabash Courtyard & Guard Basin (F2–F3)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.gourdGuardBasin),
      nextNodeId: 's22-combat-scarlet-queen',
    },
    's22-combat-scarlet-queen': {
      id: 's22-combat-scarlet-queen',
      type: 'combat',
      victoryFlag: 's22_combat_scarlet_queen_won',
      allowPostCombatRecovery: true,
      title: 'Gourd Fortress (F4): The Scarlet Queen’s Royal Chamber',
      location: 'Calabash Throne Dome (F4)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.gourdScarletQueen),
      nextNodeId: 's22-combat-ravelthread',
    },
    's22-combat-ravelthread': {
      id: 's22-combat-ravelthread',
      type: 'combat',
      victoryFlag: 's22_combat_ravelthread_won',
      allowPostCombatRecovery: true,
      title: 'Acid Lakeshore (G1): Norn Ravelthread’s Snare',
      location: 'Mushroom Woods & Acid Coast (G1)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.lakeshoreRavelthread),
      nextNodeId: 's22-combat-acid-linnorm',
    },
    's22-combat-acid-linnorm': {
      id: 's22-combat-acid-linnorm',
      type: 'combat',
      victoryFlag: 's22_combat_acid_linnorm_won',
      allowPostCombatRecovery: true,
      title: 'Acid Lakeshore (G2): Acid-Lake Tarn Linnorm',
      location: 'Boiling Emerald Shallows (G2)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.lakeshoreAcidLinnorm),
      nextNodeId: 's22-halaka-stitch-and-rescues',
    },
    's22-halaka-stitch-and-rescues': {
      id: 's22-halaka-stitch-and-rescues',
      type: 'conversation',
      title: 'Shadow-Stitching, Level-20 Masks & Coming Late Timed Rescues',
      location: 'Halaka’s Cottage (C2) -> Protea Pavilion (B8) -> Sunbough Canals',
      backdropUrl: SUNBOUGH_BOOK6_MAPS.acidLakeshore.url,
      introNarration:
        'Back beneath the Potted Plant, **Norn Halaka** weaves all eight recovered shadows into luminous silk ribbons and presses **Golden Fate Beads** into your palms! Touching the towering amber shell shatters the **Caustic Egg**—returning your cohort to **Protea Pavilion** at **Level 20** with awakened **Masks of the Sun-Warriors**, just as a gargantuan emerald larva erupts across Sunbough and three distress flares ignite simultaneously!',
      startTurnId: 'turn-s22-stitch-1',
      returnNodeId: 's22-debrief',
      nextNodeId: 's22-debrief',
      turns: {
        'turn-s22-stitch-1': {
          id: 'turn-s22-stitch-1',
          speakerName: 'Norn Halaka & High Sun-Warden Oyambe',
          speakerRole: 'Endless Table Weaver & Head of Sunbough Collegium',
          text: '"Every classmate’s shadow is whole—and your masks blaze with the Ten Sun-Warriors’ capstone might! Now choose your sprint order fast: **Instructor Izenna & the 4 Dignitaries** in the collapsing Guest Quarters, **Master Tahenka’s 9 initiates** on the flooding Acid Canal Island, and **Quartermaster Skrit** guarding three *True Elixirs of Life* in the Powderpile!"',
          options: [
            {
              id: 'opt-s22-rescue-diplomats',
              label: '[Athletics / Arcana DC 40] Extract Izenna & the 4 Dignitaries first so she can airlift Tahenka’s class, then calm Quartermaster Skrit!',
              skill: 'athletics',
              dc: 40,
              setsFlag: 's22_all_timed_rescues_done',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Flawless Level-20 Sun-Warrior coordination! Izenna sweeps Tahenka’s initiates clear of the acid tide while Skrit presses all three True Elixirs of Life into your hands!',
                success:
                  'Every endangered group is pulled clear ahead of the caustic surge, rallying survivors behind the newly awakened Sun-Warriors!',
                failure:
                  'Acid spray and falling timber cost precious seconds, yet every student, diplomat, and elixir crate makes it through alive!',
              },
            },
            {
              id: 'opt-s22-rescue-skrit',
              label: '[Diplomacy / Arcana DC 40] Calm Quartermaster Skrit for all 3 True Elixirs of Life first, then teleport to the Acid Island & Guest Quarters!',
              skill: 'diplomacy',
              dc: 40,
              setsFlag: 's22_all_timed_rescues_done',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Skrit unlocks the vault immediately and your Level-20 teleportation pulls both Tahenka’s class and the visiting dignitaries to safety!',
                success:
                  'With all three True Elixirs secured, your cohort evacuates both flooded and collapsing sites just before the alarm bells ring!',
                failure:
                  'Bruised but unbroken, the evacuees reach the Central Promenade as The Unfurling erupts across campus!',
              },
            },
          ],
        },
      },
    },
    's22-debrief': {
      id: 's22-debrief',
      type: 'debrief',
      title: 'Session 22 Complete · Level 20 Sun-Warriors Awakened!',
      location: 'Sunbough Collegium · Central Promenade',
      xpAward: 500,
      // 25000 gp for the party of four.
      goldAwardPerPc: 6250,
      reputationAward: 10,
      factionAffected: 'Grand Archive',
      setsFlag: 's22_level20_awakened',
      baseSummary:
        'You toppled **The Scarlet Queen** inside the **Gourd Fortress**, outplayed **Norn Ravelthread** and the **Acid-Lake Tarn Linnorm**, stitched all eight stolen shadows with **Norn Halaka**, shattered the **Caustic Egg** at **Level 20**, attuned your **Masks of the Sun-Warriors**, and raced through all three **Coming Late** timed campus rescues!',
      chronicleSummary:
        'Completed Session 22 (Gourd Fortress, Acid Lakeshore & The Hatching Larva): recovered all 8/8 shadows and the Staff of the Magi, shattered the Caustic Egg at Level 20, awakened the Masks of the Sun-Warriors, and completed the three timed campus rescues.',
      nextArcTeaser:
        'Next in Chapter 23 (The Unfurling, The Sun-Circle & Mind of the Sovereign): defend Sunbough zone by zone, then end the Sovereign’s threat inside its own mind.',
    },
  },
};
