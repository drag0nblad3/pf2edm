import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK6_ENCOUNTER_MAP } from './encountersBook6';
import { SUNBOUGH_BOOK6_MAPS } from './maps';

export const SUNBOUGH_SESSION_21_ENDLESS_TABLE: SessionModule = {
  id: 'sunbough-s21-endless-table',
  schemaVersion: 2,
  sessionNumber: 21,
  title: 'The Endless Table — Halaka, The Drum & The Ash Desert',
  subtitle: 'Book 6, Act II · Fable Sandbox Part 1 (Level 19)',
  golarionRegion: 'The Endless Table · Potted Plant, The Drum & Ash Desert',
  levelRange: { min: 19, max: 19 },
  advancementXp: 500,
  downtimeDays: 2,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  foreshadowingSeeds: [],
  ventureCaptain: 'Norn Halaka & Lioness Isha',
  summary:
    'Shrunk to miniature scale atop a two-mile-wide storybook tabletop, rescue kindly Norn Halaka beneath the Potted Plant, calm thunder-kitten Nyanja against the Relentless Chronometer, out-dance Regent Reverie atop The Drum, build a brass Sandsailer, and face Uncle Ember inside the Golden Signet Ring.',
  continuityNotes:
    'Tracks Endless Table Practical Research (DC 39 pushing Primary House to Level 20), Koride’s Shadows of Recognition and Ambition, Lioness Isha’s restored whiskers (+60 XP), and the Brass Snuffbox Sandsailer.',
  startNodeId: 's21-combat-potted-plant',
  nodes: {
    's21-combat-potted-plant': {
      id: 's21-combat-potted-plant',
      type: 'combat',
      victoryFlag: 's21_combat_potted_plant_won',
      allowPostCombatRecovery: true,
      title: 'Potted Plant (C1): Red Ant Raid on Halaka’s Cottage',
      location: 'Endless Table Planter Apron (C1)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.pottedPlantRaid),
      nextNodeId: 's21-halaka-briefing',
    },
    's21-halaka-briefing': {
      id: 's21-halaka-briefing',
      type: 'conversation',
      title: 'Norn Halaka’s Fable Bargain & The Cat & Clock',
      location: 'Halaka’s Thread-Loom Cottage (C2)',
      backdropUrl: SUNBOUGH_BOOK6_MAPS.pottedPlant.url,
      introNarration:
        'Silver fate-spools gleam around **Norn Halaka’s** cottage beneath towering fern fronds. Outside across the two-mile floorboards, a furious brass **Clockwork Tower** chimes in pursuit of **Nyanja**, the thunder-pelted kitten of proud **Lioness Isha**!',
      startTurnId: 'turn-s21-halaka-1',
      returnNodeId: 's21-combat-cat-clock',
      nextNodeId: 's21-combat-cat-clock',
      turns: {
        'turn-s21-halaka-1': {
          id: 'turn-s21-halaka-1',
          speakerName: 'Norn Halaka',
          speakerRole: 'Kindly Thread-Weaver of the Endless Table',
          text: '"My wicked sister **Ravelthread** cut your teacher’s shadow into four selfish pieces and sold your four classmates’ shadows to **The Scarlet Queen**! Bring me all eight shadows—starting atop **The Drum** and across the **Ash Desert**—and I will stitch them with **Golden Fate Beads** strong enough to crack the Caustic Egg from within!"',
          options: [
            {
              id: 'opt-s21-halaka-research',
              label: '[Arcana / Occultism DC 39] Study Halaka’s fable-charts for Branch Level 20 Practical Research, then intercept the Clockwork Tower!',
              skill: 'arcana',
              dc: 39,
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Fable logic clicks into radiant clarity—propelling your Primary House toward Level-20 paragon mastery as you dash to save kitten Nyanja!',
                success:
                  'Halaka’s thread-maps chart all four landmarks clearly—Potted Plant, The Drum, Ash Desert, and Gourd Fortress—as you rush to aid Nyanja!',
                failure:
                  'The tabletop’s whimsical geometry resists easy formula, yet Halaka presses a guiding spool into your hand as the Relentless Chronometer looms!',
              },
            },
          ],
        },
      },
    },
    's21-combat-cat-clock': {
      id: 's21-combat-cat-clock',
      type: 'combat',
      victoryFlag: 's21_combat_cat_clock_won',
      allowPostCombatRecovery: true,
      title: 'The Cat & The Clock: The Relentless Chronometer',
      location: 'Endless Table Floorboards',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.catAndClock),
      nextNodeId: 's21-the-drum-challenge',
    },
    's21-the-drum-challenge': {
      id: 's21-the-drum-challenge',
      type: 'conversation',
      title: 'The Drum (D1–D3): Assembly & Shadow-Dance Contest',
      location: 'Colossal Carved Djembe Drum (D1–D2)',
      backdropUrl: SUNBOUGH_BOOK6_MAPS.theDrum.url,
      introNarration:
        'Hundreds of cheering shadow-silhouettes line the rope laces of the mountain-sized djembe drum. Vain **Regent Reverie** struts at center stage holding **Koride’s Shadow of Recognition**, daring the newcomers to beat their rhythm!',
      startTurnId: 'turn-s21-drum-1',
      returnNodeId: 's21-combat-drum',
      nextNodeId: 's21-combat-drum',
      turns: {
        'turn-s21-drum-1': {
          id: 'turn-s21-drum-1',
          speakerName: 'Regent Reverie',
          speakerRole: 'Vain Shadow-Ruler of The Drum',
          text: '"You tiny Sun-Warriors think you deserve applause on *my* drumhead? Dance for the Assembly if you dare—before my **Alapolo Shadow-Dancers** sweep you over the rim!"',
          options: [
            {
              id: 'opt-s21-drum-dance',
              label: '[Performance / Acrobatics DC 35] Outshine Regent Reverie in the Grand Drum Dance!',
              skill: 'performance',
              dc: 35,
              setsFlag: 's21_shadow_recognition',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'The entire Shadow Assembly chants your new Sun-Warrior names! Rattled and humiliated, Regent Reverie unleashes the Alapolo Shadow-Dancers in a reckless final duel!',
                success:
                  'Your dazzling choreography wins the Assembly’s favor—forcing Regent Reverie onto the defensive at center stage!',
                failure:
                  'Regent Reverie jeers at your footing and signals the Alapolo Shadow-Dancers to strike across the vibrating hide!',
              },
            },
          ],
        },
      },
    },
    's21-combat-drum': {
      id: 's21-combat-drum',
      type: 'combat',
      victoryFlag: 's21_combat_drum_won',
      allowPostCombatRecovery: true,
      title: 'The Drum (D3): Regent Reverie & Alapolo Shadow-Dancers',
      location: 'Colossal Djembe Center Stage (D3)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.drumReverie),
      nextNodeId: 's21-ash-desert-caravan',
    },
    's21-ash-desert-caravan': {
      id: 's21-ash-desert-caravan',
      type: 'conversation',
      title: 'Caravan Elyra & The Buried Brass Snuffbox (E1–E2)',
      location: 'Ash Desert · Turquoise Rim Tents (E1)',
      backdropUrl: SUNBOUGH_BOOK6_MAPS.ashDesert.url,
      introNarration:
        'With **Koride’s Shadow of Recognition** safely bottled, you arrive at the pale cinder dunes of the **Ash Desert**. Beetle-caravan leader **Merchant Ruika** offers silk rigging to build a wind-skimming **Sandsailer** if you clear six blazing **Marrmoras** from the buried brass **Snuffbox**!',
      startTurnId: 'turn-s21-ash-1',
      returnNodeId: 's21-combat-ash-snuffbox',
      nextNodeId: 's21-combat-ash-snuffbox',
      turns: {
        'turn-s21-ash-1': {
          id: 'turn-s21-ash-1',
          speakerName: 'Merchant Ruika of Caravan Elyra',
          speakerRole: 'Ash Desert Beetle-Caravan Leader',
          text: '"Nobody crosses the **Fiery Rain** on foot and reaches **Uncle Ember’s** ceramic saucer alive! Excavate that brass Snuffbox out in the dunes, clear the Marrmoras nesting inside, and my crew will rig your **Sandsailer** in an hour—and keep an eye out for **Lioness Isha’s** lost silver whiskers along the ash crests!"',
          options: [
            {
              id: 'opt-s21-ash-rig',
              label: '[Crafting / Survival DC 39] Coordinate the Sandsailer rigging plan and march out to excavate the Brass Snuffbox!',
              skill: 'crafting',
              dc: 39,
              setsFlag: 's21_sandsailer_built',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Your reinforced keel design grants peak hull resilience against the Fiery Rain—and Ruika’s scouts point straight to Isha’s gleaming whiskers!',
                success:
                  'Rigging schematics locked in! Your cohort wades into the warm volcanic ash toward the half-buried brass Snuffbox.',
                failure:
                  'Swirling ember gusts rattle the caravan tents as you head straight for the glowing Marrmora nest.',
              },
            },
          ],
        },
      },
    },
    's21-combat-ash-snuffbox': {
      id: 's21-combat-ash-snuffbox',
      type: 'combat',
      victoryFlag: 's21_combat_ash_snuffbox_won',
      allowPostCombatRecovery: true,
      title: 'Ash Desert (E2): Excavated Snuffbox & Six Marrmoras',
      location: 'Ash Desert Dunes (E2)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.ashSnuffbox),
      nextNodeId: 's21-combat-uncle-ember',
    },
    's21-combat-uncle-ember': {
      id: 's21-combat-uncle-ember',
      type: 'combat',
      victoryFlag: 's21_combat_uncle_ember_won',
      allowPostCombatRecovery: true,
      title: 'Ash Desert (E4): Uncle Ember & The Golden Signet Ring',
      location: 'Broken Ceramic Saucer (E4)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.ashUncleEmber),
      nextNodeId: 's21-debrief',
    },
    's21-debrief': {
      id: 's21-debrief',
      type: 'debrief',
      title: 'Session 21 Complete · Two Shadows Secured on the Endless Table',
      location: 'Endless Table · Caravan Elyra Camp',
      xpAward: 500,
      // 20000 gp for the party of four.
      goldAwardPerPc: 5000,
      reputationAward: 8,
      factionAffected: 'Grand Archive',
      setsFlag: 's21_isha_whiskers_restored',
      baseSummary:
        'You saved **Norn Halaka**, calmed thunder-kitten **Nyanja**, won **Koride’s Shadow of Recognition** atop **The Drum**, rigged the **Brass Snuffbox Sandsailer** through the Fiery Rain, restored **Lioness Isha’s** silver whiskers, and vanquished **Uncle Ember** for **Koride’s Shadow of Ambition**!',
      chronicleSummary:
        'Completed Session 21 (The Endless Table — Halaka, The Drum & The Ash Desert): rescued Norn Halaka, defeated the Relentless Chronometer, out-danced Regent Reverie for Koride’s Shadow of Recognition, built the Brass Sandsailer, restored Lioness Isha’s whiskers, and claimed the Shadow of Ambition from Uncle Ember.',
      nextArcTeaser:
        'Next in Chapter 22 (Gourd Fortress, Acid Lakeshore & The Hatching Larva): the remaining shadows lie behind the Scarlet Queen’s calabash walls.',
    },
  },
};
