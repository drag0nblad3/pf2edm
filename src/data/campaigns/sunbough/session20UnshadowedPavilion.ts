import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK6_ENCOUNTER_MAP } from './encountersBook6';
import { SUNBOUGH_BOOK6_MAPS } from './maps';
import { SUNBOUGH_TRAP_SCENES } from './trapScenes';

export const SUNBOUGH_SESSION_20_UNSHADOWED_PAVILION: SessionModule = {
  id: 'sunbough-s20-unshadowed-pavilion',
  schemaVersion: 2,
  sessionNumber: 20,
  title: 'Grand Ceremony, The Barb & Unshadowed Protea Pavilion',
  subtitle: 'Book 6, Act I · Shadows of the Sovereign Hive (Levels 18–19)',
  golarionRegion: 'The Sunbough Collegium · The Barb & Protea Pavilion',
  levelRange: { min: 18, max: 19 },
  advancementXp: 1000,
  downtimeDays: 4,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  foreshadowingSeeds: [],
  ventureCaptain: 'The First Sun-Mage & High Sun-Warden Oyambe',
  summary:
    'Celebrate the First Sun-Mage’s homecoming with the Grand Ceremony, Renaming Ritual, and Building Bridges Dignitary Luncheon — before green caustic smoke rises over The Barb, Unshadowed classmates barricade Protea Pavilion, and the pulsing Caustic Egg draws the cohort onto the Endless Table.',
  continuityNotes:
    'Opens Book 6 (Shadows of the Sovereign Hive) immediately after the First Sun-Mage’s homecoming. Tracks Beaded Bracelet charms, 4-dignitary Influence Luncheon rewards, nonlethal mercy toward all 5 Unshadowed targets (+160 Mercy XP), and Koride’s lucid humility warning before entering the Endless Table.',
  startNodeId: 's20-ceremony-and-luncheon',
  nodes: {
    's20-ceremony-and-luncheon': {
      id: 's20-ceremony-and-luncheon',
      type: 'conversation',
      title: 'Grand Ceremony, Renaming Ritual & Building Bridges Luncheon',
      location: 'Sunbough Grand Courtyard & Banquet Terrace',
      backdropUrl: SUNBOUGH_BOOK6_MAPS.proteaGrounds.url,
      introNarration:
        'Golden banners ripple above the canals of Sunbough as **The First Sun-Mage** returns home after centuries beyond the Crimson Gate. **Coach Mafika** clasps Sun Beads onto your wrists while **Magistrate-Mayor Asani**, **Father Heverin Dagamba**, **Warder-Chief Mponda**, and **Oracle Umanja** gather for the Building Bridges Luncheon—just before emerald fumes erupt above **The Barb**!',
      startTurnId: 'turn-s20-ceremony-1',
      returnNodeId: 's20-venom-pool',
      nextNodeId: 's20-venom-pool',
      turns: {
        'turn-s20-ceremony-1': {
          id: 'turn-s20-ceremony-1',
          speakerName: 'The First Sun-Mage & Coach Mafika',
          speakerRole: 'Founder of Sunbough & House Warden',
          text: '"Today we bestow your **Sun-Warrior names** and **Beaded Bracelets**—yet emerald smoke already climbs above **The Barb**, where **Dario**, **Ndali**, and **Zahir** were studying **Instructor Koride’s** sealed wing. Show our four visiting dignitaries Sunbough’s finest poise, then race to rescue your classmates!"',
          options: [
            {
              id: 'opt-s20-ceremony-showcase',
              label: '[Diplomacy / Performance DC 34] Complete the House Showcase, seal your Renaming Ritual, and sprint for The Barb!',
              skill: 'diplomacy',
              dc: 34,
              setsFlag: 's20_ceremony_complete',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'A thunderous ovation echoes across Sunbough! Coach Mafika awards both the Sun Bead and Crimson Ceremony Bead as all four dignitaries pledge their full backing.',
                success:
                  'Your Renaming Ritual rings cleanly across the courtyard—Beaded Bracelets secured, you dash toward the smoke curling over The Barb!',
                failure:
                  'A distant alchemical detonation rattles the banners, cutting the toast short—yet Coach Mafika’s Sun Bead glows warm as you charge toward The Barb!',
              },
            },
          ],
        },
      },
    },
    's20-venom-pool': SUNBOUGH_TRAP_SCENES.barbVenomPool,
    's20-combat-barb-slurries': {
      id: 's20-combat-barb-slurries',
      type: 'combat',
      victoryFlag: 's20_combat_barb_slurries_won',
      allowPostCombatRecovery: true,
      title: 'The Barb (A2–A4): Caustic Slurries & Saving Dario and Ndali',
      location: 'The Barb Alchemical Wing (A2–A4)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.barbSlurries),
      nextNodeId: 's20-combat-barb-ogre',
    },
    's20-combat-barb-ogre': {
      id: 's20-combat-barb-ogre',
      type: 'combat',
      victoryFlag: 's20_combat_barb_ogre_won',
      allowPostCombatRecovery: true,
      title: 'The Barb (A5): Zahir’s Cage & The Infused Ogre',
      location: 'The Barb Inner Sanctum (A5)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.barbInfusedOgre),
      nextNodeId: 's20-protea-gate-parley',
    },
    's20-protea-gate-parley': {
      id: 's20-protea-gate-parley',
      type: 'conversation',
      title: 'Protea Pavilion Threshold: Three Dried Proteas',
      location: 'Protea Pavilion Front Steps (B1)',
      backdropUrl: SUNBOUGH_BOOK6_MAPS.proteaGrounds.url,
      introNarration:
        'With **Dario**, **Ndali**, and **Zahir** safely evacuated and all three **dried proteas** in hand, you reach the domed botanical fortress of **Protea Pavilion**. Inside the courtyard, familiar classmates move with eerie stiffness—and **none of them cast a shadow**!',
      startTurnId: 'turn-s20-protea-1',
      returnNodeId: 's20-combat-protea-golems',
      nextNodeId: 's20-combat-protea-golems',
      turns: {
        'turn-s20-protea-1': {
          id: 'turn-s20-protea-1',
          speakerName: 'Dario Cipher & Ndali Whisperbone',
          speakerRole: 'Rescued Sunbough Classmates',
          text: '"Wait—**Kweku**, **Sadia**, **Kess**, **Torin**, and **Instructor Koride** aren’t themselves! Something tore their shadows away! Please subdue them **nonlethally** if you can—we can still save every one of them!"',
          options: [
            {
              id: 'opt-s20-protea-keys',
              label: '[Nature / Arcana DC 36] Present the three dried proteas to quiet the outer locks and vow nonlethal restraint!',
              skill: 'nature',
              dc: 36,
              setsFlag: 's20_barb_all_rescued',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'The botanical wards sigh open silently—granting clear sightlines into the Unshadowed pavilion courtyard!',
                success:
                  'The three proteas unlock the main arches cleanly as you step inside ready to spare your stolen friends.',
                failure:
                  'The bronze doors groan loud enough to alert the courtyard sentries, yet your cohort enters united!',
              },
            },
          ],
        },
      },
    },
    's20-combat-protea-golems': {
      id: 's20-combat-protea-golems',
      type: 'combat',
      victoryFlag: 's20_combat_protea_golems_won',
      allowPostCombatRecovery: true,
      title: 'Protea Pavilion (B1): Sandstone Guardian Golems',
      location: 'Protea Pavilion Entry Arch (B1)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.pavilionGolems),
      nextNodeId: 's20-combat-protea-tree',
    },
    's20-combat-protea-tree': {
      id: 's20-combat-protea-tree',
      type: 'combat',
      victoryFlag: 's20_combat_protea_tree_won',
      allowPostCombatRecovery: true,
      title: 'Protea Pavilion (B2): The Dolorous Canopy Tree',
      location: 'Protea Pavilion Botanical Lawn (B2)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.pavilionDolorousTree),
      nextNodeId: 's20-combat-protea-kweku',
    },
    's20-combat-protea-kweku': {
      id: 's20-combat-protea-kweku',
      type: 'combat',
      victoryFlag: 's20_combat_protea_kweku_won',
      allowPostCombatRecovery: true,
      title: 'Protea Pavilion (B3): Unshadowed Kweku & Thorn Guardian',
      location: 'Protea Pavilion Inner Courtyard (B3)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.pavilionKweku),
      nextNodeId: 's20-combat-protea-sadia',
    },
    's20-combat-protea-sadia': {
      id: 's20-combat-protea-sadia',
      type: 'combat',
      victoryFlag: 's20_combat_protea_sadia_won',
      allowPostCombatRecovery: true,
      title: 'Protea Pavilion (B4–B5): Unshadowed Sadia & Sumbreiva',
      location: 'Protea Pavilion Storage Wing (B4–B5)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.pavilionSadia),
      nextNodeId: 's20-combat-protea-shianna',
    },
    's20-combat-protea-shianna': {
      id: 's20-combat-protea-shianna',
      type: 'combat',
      victoryFlag: 's20_combat_protea_shianna_won',
      allowPostCombatRecovery: true,
      title: 'Protea Pavilion Upper (B6): Second-Floor Hall Sentinels',
      location: 'Protea Pavilion Second-Floor Landing (B6)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.pavilionShianna),
      nextNodeId: 's20-combat-protea-koride',
    },
    's20-combat-protea-koride': {
      id: 's20-combat-protea-koride',
      type: 'combat',
      victoryFlag: 's20_combat_protea_koride_won',
      allowPostCombatRecovery: true,
      title: 'Protea Pavilion Dome (B7): Unshadowed Koride, Kess & Torin',
      location: 'Protea Pavilion Top Dome (B7)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.pavilionTopKoride),
      nextNodeId: 's20-caustic-egg-threshold',
    },
    's20-caustic-egg-threshold': {
      id: 's20-caustic-egg-threshold',
      type: 'conversation',
      title: 'The Caustic Egg Sanctum (B8): Humility Before the Fable',
      location: 'Protea Pavilion Sanctum (B8)',
      backdropUrl: SUNBOUGH_BOOK6_MAPS.proteaUpper.url,
      introNarration:
        'Atop the sunlit dome stands the pulsing, six-foot amber **Caustic Egg**. As **Instructor Koride** slumps unconscious without a shadow, a brief spark of her true self breaks through: *"Don’t strike it—approach with humility! Our shadows are trapped inside its fable!"*',
      startTurnId: 'turn-s20-egg-1',
      returnNodeId: 's20-debrief',
      nextNodeId: 's20-debrief',
      turns: {
        'turn-s20-egg-1': {
          id: 'turn-s20-egg-1',
          speakerName: 'Lucid Instructor Koride',
          speakerRole: 'Unshadowed Sunbough Researcher',
          text: '"I was arrogant… I thought I could tame the egg alone, and **Ravelthread** tore my pride and your friends’ shadows straight into the miniature world inside! Step gently toward the shell—save them before it hatches!"',
          options: [
            {
              id: 'opt-s20-egg-humility',
              label: '[Arcana / Nature DC 35] Heed Koride’s warning and step toward the Caustic Egg with open humility!',
              skill: 'arcana',
              dc: 35,
              setsFlag: 's20_entered_endless_table',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Warm amber light envelops the cohort without a single sting—shrinking you cleanly onto the giant floorboards of **The Endless Table** at Level 19!',
                success:
                  'The Caustic Egg’s fable ward parts smoothly, drawing your cohort safely into the miniature realm of **The Endless Table**!',
                failure:
                  'Venomous mist briefly singes your cloaks as the egg pulls you inward—depositing you upright beneath a colossal terracotta planter!',
              },
            },
          ],
        },
      },
    },
    's20-debrief': {
      id: 's20-debrief',
      type: 'debrief',
      title: 'Session 20 Complete · Entered The Endless Table (Level 19!)',
      location: 'Protea Pavilion (B8) -> The Endless Table',
      xpAward: 1000,
      // 18000 gp for the party of four.
      goldAwardPerPc: 4500,
      reputationAward: 8,
      factionAffected: 'Grand Archive',
      setsFlag: 's20_entered_endless_table',
      baseSummary:
        'You celebrated the First Sun-Mage’s homecoming with the **Grand Ceremony**, **Renaming Ritual**, and **Building Bridges Luncheon**, rescued **Dario**, **Ndali**, and **Zahir** from **The Barb**, overcame the Unshadowed guardians of **Protea Pavilion**, and crossed the **Caustic Egg’s** ward onto **The Endless Table** at **Level 19**!',
      chronicleSummary:
        'Completed Session 20 (Grand Ceremony, The Barb & Unshadowed Protea Pavilion): received Sun-Warrior names and Beaded Bracelets, influenced visiting dignitaries, rescued three classmates in The Barb, confronted the five Unshadowed inside Protea Pavilion, and stepped into the Caustic Egg at Level 19.',
      nextArcTeaser:
        'Next in Chapter 21 (The Endless Table): inside the Caustic Egg lies a miniature world, where eight stolen shadows are waiting to be recovered.',
    },
  },
};
