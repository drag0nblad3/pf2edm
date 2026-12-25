import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK6_ENCOUNTER_MAP } from './encountersBook6';
import { SUNBOUGH_BOOK6_MAPS } from './maps';

export const SUNBOUGH_SESSION_23_MIND_OF_SOVEREIGN: SessionModule = {
  id: 'sunbough-s23-mind-of-sovereign',
  schemaVersion: 2,
  sessionNumber: 23,
  title: 'The Unfurling, The Sun-Circle & Mind of the Sovereign (AP Finale)',
  subtitle: 'Book 6, Act IV · Complete Level-20 Climax & Grand Epilogue (Level 20)',
  golarionRegion: 'Sunbough Collegium · The Sun-Circle & Mind of the Sovereign',
  levelRange: { min: 20, max: 20 },
  advancementXp: 1000,
  downtimeDays: 14,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  foreshadowingSeeds: [],
  ventureCaptain: 'The First Sun-Mage & High Sun-Warden Oyambe',
  summary:
    'Defend four besieged campus zones during The Unfurling—Greenhouse Rescue, Predator Manor Roof & Sky, Coach Mafika’s Promenade Line, and the 12-round Toppling Whistle Tower—then hold the First Sun-Mage’s crystalline Sun-Circle through three assault waves, activate the Experimental Rejuvenation Crown, purge the three warring Aspects inside the Mind of the Sovereign, and seal the Grand Epilogue of Canopy of a Thousand Voices!',
  continuityNotes:
    'Grand Level-20 finale completing all 6 books and 23 sessions of Canopy of a Thousand Voices. Resolves The Unfurling, Whistle Tower alumni rally, Sun-Circle containment ritual, Mind of the Sovereign (Hunger, Insects, Immortality), birth of the gentle Caustic Guardian, Koride’s Council judgment, and dedicated campus hall.',
  startNodeId: 's23-combat-greenhouse',
  nodes: {
    's23-combat-greenhouse': {
      id: 's23-combat-greenhouse',
      type: 'combat',
      victoryFlag: 's23_combat_greenhouse_won',
      allowPostCombatRecovery: true,
      title: 'The Unfurling (H1–H4): Greenhouse Rescue',
      location: 'Shifting Greenhouse (H1–H4)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.unfurlingGreenhouse),
      nextNodeId: 's23-combat-roof-and-sky',
    },
    's23-combat-roof-and-sky': {
      id: 's23-combat-roof-and-sky',
      type: 'combat',
      victoryFlag: 's23_combat_roof_and_sky_won',
      allowPostCombatRecovery: true,
      title: 'The Unfurling (I1–I3): Across Roof and Sky',
      location: 'Predator Manor Gables (I1–I3)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.unfurlingRoofAndSky),
      nextNodeId: 's23-combat-holding-line',
    },
    's23-combat-holding-line': {
      id: 's23-combat-holding-line',
      type: 'combat',
      victoryFlag: 's23_combat_holding_line_won',
      allowPostCombatRecovery: true,
      title: 'The Unfurling (J1–J2): Holding the Line with Coach Mafika',
      location: 'Sunbough Central Promenade (J1–J2)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.unfurlingHoldingLine),
      nextNodeId: 's23-combat-toppling-tower',
    },
    's23-combat-toppling-tower': {
      id: 's23-combat-toppling-tower',
      type: 'combat',
      victoryFlag: 's23_combat_toppling_tower_won',
      allowPostCombatRecovery: true,
      title: 'The Unfurling (K1–K3): Toppling Whistle Tower (12-Round Clock)',
      location: 'Whistle Tower Courtyard (K1–K3)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.unfurlingTopplingTower),
      nextNodeId: 's23-combat-circle-w1',
    },
    's23-combat-circle-w1': {
      id: 's23-combat-circle-w1',
      type: 'combat',
      victoryFlag: 's23_combat_circle_w1_won',
      allowPostCombatRecovery: true,
      title: 'The Sun-Circle: Containment Ritual Wave 1',
      location: 'The Sun-Circle Crystalline Gazebo',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.sunCircleWave1),
      nextNodeId: 's23-combat-circle-climax',
    },
    's23-combat-circle-climax': {
      id: 's23-combat-circle-climax',
      type: 'combat',
      victoryFlag: 's23_combat_circle_climax_won',
      allowPostCombatRecovery: true,
      title: 'The Sun-Circle: Containment Ritual Climax (Waves 2 & 3)',
      location: 'The Sun-Circle Crystalline Gazebo',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.sunCircleWaveClimax),
      nextNodeId: 's23-rejuvenation-crown',
    },
    's23-rejuvenation-crown': {
      id: 's23-rejuvenation-crown',
      type: 'conversation',
      title: 'The Experimental Rejuvenation Crown & Psychic Threshold',
      location: 'The Sun-Circle · Open Psychic Portal',
      backdropUrl: SUNBOUGH_BOOK6_MAPS.theSunCircle.url,
      introNarration:
        'As **Whistle Tower’s** horn rallies generations of Sunbough alumni along the outer bridges, **The First Sun-Mage’s** crystalline gazebo chimes like a golden bell—tearing open a radiant emerald doorway into the larva’s mind! **Master Tahenka** and **Lore-Keeper Tunde Osei** present the **Experimental Rejuvenation Crown** to restore your entire cohort as if after a full night’s rest.',
      startTurnId: 'turn-s23-crown-1',
      returnNodeId: 's23-combat-mind-sovereign',
      nextNodeId: 's23-combat-mind-sovereign',
      turns: {
        'turn-s23-crown-1': {
          id: 'turn-s23-crown-1',
          speakerName: 'The First Sun-Mage',
          speakerRole: 'Founder of the Sunbough Collegium',
          text: '"Inside wait the Sovereign’s three warring psychic **Aspects**—**Hunger**, **Insects**, and **Immortality**. Use **Evaluate Aspect (DC 40)** to bare their tradition weaknesses, and beware: when one falls, its surviving rivals absorb **+100 HP** of psychic fury! Don the **Rejuvenation Crown** and end this ancient curse forever!"',
          options: [
            {
              id: 'opt-s23-crown-enter',
              label: '[Arcana / Nature DC 38] Activate the Experimental Rejuvenation Crown and step into the Mind of the Sovereign!',
              skill: 'arcana',
              dc: 38,
              setsFlag: 's23_circle_ritual_complete',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Blazing dawn-light refills every spell slot, HP pool, and focus point—you step onto the mossy emerald shoreline at peak Level-20 majesty!',
                success:
                  'Full restoration hums through your Sun-Warrior masks as you cross the psychic threshold together!',
                failure:
                  'Even as the portal crackles violently, the Crown’s light steadies your hearts before the three towering Aspects!',
              },
            },
          ],
        },
      },
    },
    's23-combat-mind-sovereign': {
      id: 's23-combat-mind-sovereign',
      type: 'combat',
      victoryFlag: 's23_combat_mind_sovereign_won',
      allowPostCombatRecovery: true,
      title: 'FINAL BOSS · Mind of the Sovereign: Hunger, Insects & Immortality',
      location: 'Mind of the Sovereign · Mossy Headland & Acid Channel',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.mindOfTheSovereign),
      nextNodeId: 's23-grand-epilogue',
    },
    's23-grand-epilogue': {
      id: 's23-grand-epilogue',
      type: 'conversation',
      title: 'Birth of the Caustic Guardian & Grand Campaign Epilogue',
      location: 'The Sunbough Collegium · Sunlit Courtyard',
      backdropUrl: SUNBOUGH_BOOK6_MAPS.mindOfSovereign.url,
      introNarration:
        'With **Hunger**, **Insects**, and **Immortality** shattered forever, the emerald acid mist dissolves into fragrant monsoon rain. Outside **The Sun-Circle**, the larva’s malice vanishes—birthing a serene, shimmering **Caustic Guardian** that curls protectively around the campus canals. The **Council of Five Houses** gathers to hear your counsel on contrite **Instructor Koride** and dedicate a newly rebuilt **Sun-Warrior Hall** in your honor!',
      startTurnId: 'turn-s23-epilogue-1',
      returnNodeId: 's23-debrief',
      nextNodeId: 's23-debrief',
      turns: {
        'turn-s23-epilogue-1': {
          id: 'turn-s23-epilogue-1',
          speakerName: 'High Sun-Warden Oyambe & The First Sun-Mage',
          speakerRole: 'Council of Five Houses & Collegium Founder',
          text: '"From Kafira’s canal bells and Julara’s dawn rebellion, to Mzala’s golden reforms, Osibura’s living roots, and the crimson sands of Akitra—your names now stand beside the Ten Sun-Warriors. Speak your counsel for contrite **Instructor Koride**, **Magical Paragons**, and let your legend echo for a thousand voices to come!"',
          options: [
            {
              id: 'opt-s23-epilogue-restitution',
              label: '[Diplomacy DC 35] Advise Supervised Restitution for Koride and dedicate the rebuilt Sun-Warrior Hall!',
              skill: 'diplomacy',
              dc: 35,
              setsFlag: 's23_sovereign_mind_purged',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'All Five Houses rise in unanimous acclaim! Contrite Koride vows lifelong civic restitution while honey-tea lanterns illuminate the entire island!',
                success:
                  'The Council ratifies your counsel with warmth and gratitude as your nine Spire peers lift their masks in celebration!',
                failure:
                  'Even after lively debate among the elders, your wisdom carries the Council—sealing a triumphant new era for Sunbough!',
              },
            },
            {
              id: 'opt-s23-epilogue-leniency',
              label: '[Diplomacy DC 35] Advise Compassionate Leniency under Oyambe’s Watch and toast all nine Dormitory Peers!',
              skill: 'diplomacy',
              dc: 35,
              setsFlag: 's23_sovereign_mind_purged',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Tears of relief shine in Koride’s eyes as the gentle Caustic Guardian chimes softly across the sunlit canals!',
                success:
                  'High Sun-Warden Oyambe nods in solemn respect—honoring the mercy that guided your cohort from Book 1 to Level 20!',
                failure:
                  'Your plea for restorative mercy moves the Council, crowning the end of Canopy of a Thousand Voices!',
              },
            },
          ],
        },
      },
    },
    's23-debrief': {
      id: 's23-debrief',
      type: 'debrief',
      title: 'Campaign Complete · Canopy of a Thousand Voices (Levels 1–20)',
      location: 'The Sunbough Collegium · Hall of the Sun-Warriors',
      xpAward: 1000,
      // 50000 gp for the party of four.
      goldAwardPerPc: 12500,
      reputationAward: 20,
      factionAffected: 'Grand Archive',
      setsFlag: 'sunbough_ap_complete',
      baseSummary:
        'You have completed **Book 6: *Shadows of the Sovereign Hive*** and the entire **Canopy of a Thousand Voices** Adventure Path (**Books 1–6, Levels 1–20, 23 Sessions**)! You defended Sunbough across all four zones of **The Unfurling**, held **The Sun-Circle**, purged **Hunger**, **Insects**, and **Immortality** inside the **Mind of the Sovereign**, birthed the gentle **Caustic Guardian**, and earned immortal standing as **Magical Paragons & Sun-Warriors**!',
      chronicleSummary:
        'Completed Book 6 Finale & Full Adventure Path (The Unfurling, The Sun-Circle & Mind of the Sovereign): secured all four campus zones, rallied alumni at Whistle Tower, completed the Sun-Circle ritual, vanquished all three Sovereign Aspects, birthed the gentle Caustic Guardian, and sealed the Grand Campaign Epilogue at Level 20.',
      nextArcTeaser:
        'The Canopy of a Thousand Voices is complete. Sunbough’s next generation of initiates will learn from the names you leave carved on its walls.',
    },
  },
};
