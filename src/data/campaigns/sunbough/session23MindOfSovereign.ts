import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK6_ENCOUNTER_MAP } from './encountersBook6';
import { SUNBOUGH_BOOK6_MAPS } from './maps';
import { S23_FIVE_BRANCHES_HARMONIC_NODE } from './crossBookMysteries';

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
    'Defend four besieged campus zones during The Unfurling—Greenhouse Rescue, Predator Manor Roof & Sky, Coach Mafika’s Promenade Line, and the 12-round Toppling Whistle Tower—then hold the First Sun-Mage’s crystalline Sun-Circle through three assault waves while one of you sustains the ritual every round, recover with the Experimental Rejuvenation Crown, purge the three warring Aspects inside the Mind of the Sovereign, and seal the Grand Epilogue of Canopy of a Thousand Voices!',
  continuityNotes:
    'Grand Level-20 finale completing all 6 books and 23 sessions of Canopy of a Thousand Voices. Resolves The Unfurling, Whistle Tower alumni rally, Sun-Circle containment ritual, Mind of the Sovereign (Hunger, Insects, Immortality), birth of the gentle Caustic Guardian, Koride’s Council judgment, and dedicated campus hall.',
  startNodeId: 's23-combat-greenhouse',
  nodes: {
    's23-combat-greenhouse': {
      id: 's23-combat-greenhouse',
      type: 'combat',
      victoryFlag: 's23_combat_greenhouse_won',
      allowPostCombatRecovery: true,
      title: 'The Unfurling (H1): Ground-Breaking',
      location: 'Shifting Greenhouse (H1–H4)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.unfurlingGreenhouse),
      nextNodeId: 's23-combat-poisoners',
    },
    's23-combat-poisoners': {
      id: 's23-combat-poisoners',
      type: 'combat',
      title: 'The Unfurling (H3): Four at the Door',
      location: 'Shifting Greenhouse · Potting Area (H3)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.unfurlingPoisoners),
      victoryFlag: 's23_combat_poisoners_won',
      victoryNarration:
        'The furniture comes down again, one chair at a time. Seven initiates look out, and then look at the state of the potting room.',
      allowPostCombatRecovery: true,
      nextNodeId: 's23-combat-roof-and-sky',
    },
    's23-combat-roof-and-sky': {
      id: 's23-combat-roof-and-sky',
      type: 'combat',
      victoryFlag: 's23_combat_roof_and_sky_won',
      allowPostCombatRecovery: true,
      title: 'The Unfurling (I1): Predator Manor',
      location: 'Predator Manor Gables (I1–I3)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.unfurlingRoofAndSky),
      nextNodeId: 's23-combat-rooftops',
    },
    's23-combat-rooftops': {
      id: 's23-combat-rooftops',
      type: 'combat',
      title: 'The Unfurling (I2): Over the Dormitory',
      location: 'Dormitory Rooftop (I2)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.unfurlingRooftops),
      victoryFlag: 's23_combat_rooftops_won',
      victoryNarration:
        'Amadi counts heads twice and gets the same number both times. Across the gap, somebody on the next roof is shouting about claws.',
      allowPostCombatRecovery: true,
      nextNodeId: 's23-combat-manor-roof',
    },
    's23-combat-manor-roof': {
      id: 's23-combat-manor-roof',
      type: 'combat',
      title: 'The Unfurling (I3): Up the East Wall',
      location: 'Predator Manor Rooftop (I3)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.unfurlingManorRoof),
      victoryFlag: 's23_combat_manor_roof_won',
      victoryNarration:
        'Mada’s pterosaurs come in low over the canal, one after another, and the roofs begin to empty.',
      allowPostCombatRecovery: true,
      nextNodeId: 's23-combat-holding-line',
    },
    's23-combat-holding-line': {
      id: 's23-combat-holding-line',
      type: 'combat',
      victoryFlag: 's23_combat_holding_line_won',
      allowPostCombatRecovery: true,
      title: 'The Unfurling (J1): Holding the Line with Coach Mafika',
      location: 'Sunbough Central Promenade (J1–J2)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.unfurlingHoldingLine),
      nextNodeId: 's23-combat-infested-trees',
    },
    's23-combat-infested-trees': {
      id: 's23-combat-infested-trees',
      type: 'combat',
      title: 'The Unfurling (J2): Infested Trees',
      location: 'Central Promenade Lawn (J2)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.unfurlingInfestedTrees),
      victoryFlag: 's23_combat_infested_trees_won',
      victoryNarration:
        'The ants pour out of the bark and are gone. One of the old trees lowers a branch, very slowly, and leaves it there for you to hold.',
      allowPostCombatRecovery: true,
      nextNodeId: 's23-combat-toppling-tower',
    },
    's23-combat-toppling-tower': {
      id: 's23-combat-toppling-tower',
      type: 'combat',
      victoryFlag: 's23_combat_toppling_tower_won',
      allowPostCombatRecovery: true,
      title: 'The Unfurling (K1): Gnawing Beetles',
      location: 'Whistle Tower Courtyard (K1–K3)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.unfurlingTopplingTower),
      nextNodeId: 's23-combat-tower-oozes',
    },
    's23-combat-tower-oozes': {
      id: 's23-combat-tower-oozes',
      type: 'combat',
      title: 'The Unfurling (K3): Lurking Oozes',
      location: 'Whistle Tower · Ground Floor (K3)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.unfurlingTowerOozes),
      victoryFlag: 's23_combat_tower_oozes_won',
      victoryNarration:
        'The rally call rolls out over Kafira. From every quarter of the city, somebody who once studied here starts running toward it.',
      allowPostCombatRecovery: true,
      nextNodeId: 's23-circle-ritual',
    },
    's23-circle-ritual': {
      id: 's23-circle-ritual',
      type: 'conversation',
      title: 'The Containment Ritual',
      location: 'The Sun-Circle Crystalline Gazebo',
      backdropUrl: SUNBOUGH_BOOK6_MAPS.theSunCircle.url,
      restAvailability: 'short_only',
      restReason: 'The larva is still for the moment. There is time for a few 10-minute rests, but not for a night.',
      introNarration:
        'For a few breaths the larva lies still. **Instructor Koride**, her shadow stitched back in place, has worked out how to bind it: teams at the feet of all ten Sun-Warrior statues will spin a net of magic, and **The First Sun-Mage** will draw it closed from the Sun-Circle at the heart of campus. High Sun-Warden Oyambe, Lore-Keeper Tunde Osei and your old dormitory friends wish you luck and hurry off to their statues, until only you and the founder are left beneath the crystal dome.',
      startTurnId: 'turn-s23-ritual-1',
      returnNodeId: 's23-combat-circle-w1',
      nextNodeId: 's23-combat-circle-w1',
      turns: {
        'turn-s23-ritual-1': {
          id: 'turn-s23-ritual-1',
          speakerName: 'The First Sun-Mage',
          speakerRole: 'Founder of the Sunbough Collegium',
          text: '"The working takes about an hour, and I cannot lift a finger while it lasts. They cannot hurt me in here, and they know it, so they will come for you. Guard the Circle. And lend me what you have learned: **every round, one of you must stand inside and speak the ritual with me**, by **Arcana or Nature (DC 35)** or by **Occultism or Religion (DC 40)**. It need not always be the same voice. If all of you fall silent, the ground itself will answer: first with more ants, and after that with something far worse."',
          options: [
            {
              id: 'opt-s23-ritual-begin',
              label: 'Take your places in the Sun-Circle and begin the ritual.',
              concludesConversation: true,
              outcomes: {
                success:
                  'The founder climbs the steps, the air above the Circle flares, and the ground begins to hum. Between the attacks, your scholars keep the ritual going without trouble.',
              },
            },
          ],
        },
      },
    },
    's23-combat-circle-w1': {
      id: 's23-combat-circle-w1',
      type: 'combat',
      victoryFlag: 's23_combat_circle_w1_won',
      restAvailability: 'none',
      restReason: 'The ritual has begun and cannot pause. The next wave is only minutes away.',
      title: 'The Sun-Circle: First Wave',
      location: 'The Sun-Circle Crystalline Gazebo',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.sunCircleWave1),
      nextNodeId: 's23-combat-circle-w2',
    },
    's23-combat-circle-w2': {
      id: 's23-combat-circle-w2',
      type: 'combat',
      victoryFlag: 's23_combat_circle_w2_won',
      restAvailability: 'none',
      restReason: 'The next wave is only minutes away and the ritual cannot pause, so there is no time for a 10-minute rest.',
      title: 'The Sun-Circle: Second Wave',
      location: 'The Sun-Circle Crystalline Gazebo',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.sunCircleWave2),
      nextNodeId: 's23-combat-circle-w3',
    },
    's23-combat-circle-w3': {
      id: 's23-combat-circle-w3',
      type: 'combat',
      victoryFlag: 's23_combat_circle_w3_won',
      restAvailability: 'none',
      restReason: 'The next wave is only minutes away and the ritual cannot pause, so there is no time for a 10-minute rest.',
      title: 'The Sun-Circle: Final Wave',
      location: 'The Sun-Circle Crystalline Gazebo',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTER_MAP.sunCircleWave3),
      nextNodeId: 's23-rejuvenation-crown',
    },
    's23-rejuvenation-crown': {
      id: 's23-rejuvenation-crown',
      type: 'conversation',
      title: 'An Unexpected Recovery',
      location: 'The Sun-Circle',
      backdropUrl: SUNBOUGH_BOOK6_MAPS.theSunCircle.url,
      restAvailability: 'short_only',
      restReason: 'The net is closing. There is time for every hero to wear the crown, but not for a night’s sleep.',
      restorative: { name: 'Experimental Rejuvenation Crown', minutes: 11, revivesWithinHours: 24 },
      introNarration:
        'The last of the hive falls silent. **The First Sun-Mage** steps down from the Circle, grey with exhaustion, and points up at the net of light tightening over the campus. Their part is done. From a satchel they lift a light metal crown set with dim green and blue gems; it smells of scorched copper and hums just out of tune, and being near it makes your bones ache.',
      startTurnId: 'turn-s23-crown-1',
      returnNodeId: S23_FIVE_BRANCHES_HARMONIC_NODE.id,
      nextNodeId: S23_FIVE_BRANCHES_HARMONIC_NODE.id,
      turns: {
        'turn-s23-crown-1': {
          id: 'turn-s23-crown-1',
          speakerName: 'The First Sun-Mage',
          speakerRole: 'Founder of the Sunbough Collegium',
          text: '"I copied this from our captor’s own healing pods. Wear it a minute until the gems brighten, then ten more, and you will rise as if from a **full night’s sleep**: wounds, spells, Focus Points and all. Set it on one of us who **died today** and it should call them back, weak but breathing. There is time for each of you, and you go before me. Then finish this: within the larva wait three warring **Aspects**, **Hunger**, **Insects** and **Immortality**, and I have nothing left to help you with."',
          options: [
            {
              id: 'opt-s23-crown-enter',
              label: 'The heroes are ready. Approach the Five-Branch Sun-Circle threshold.',
              setsFlag: 's23_circle_ritual_complete',
              concludesConversation: true,
              outcomes: {
                success:
                  'The crown spits a last spark and goes dark. The founder shrugs, already planning a better one, as you step toward the luminous Five-Branch plinths ringing the threshold.',
              },
            },
          ],
        },
      },
    },
    [S23_FIVE_BRANCHES_HARMONIC_NODE.id]: S23_FIVE_BRANCHES_HARMONIC_NODE,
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
