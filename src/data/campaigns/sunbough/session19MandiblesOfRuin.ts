import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK5_ENCOUNTER_MAP } from './encountersBook5';
import { SUNBOUGH_BOOK5_MAPS, SUNBOUGH_MAPS } from './maps';

/**
 * Book 5, Chapter 3 Finale: Red-Sand Pursuit & The Mandibles of Ruin (Level 17 -> 18).
 * Session 19 of Canopy of a Thousand Voices ("Doorway to the Red Horizon").
 *
 * Covers:
 * - Four-Leg Sand-Skimmer Pursuit (14 days Fuel, Speed Boosts, Racing Points 0–32) across
 *   Red Waste (Great Sand-Worm), Scarlet Chasm (Akitran Skulltaker), Ikesha Badlands
 *   (6 Ancient Riveners), and Chitin Hivelands (3 Flying Mageslayers) — with High-RP
 *   clean bypass routes!
 * - Boarding The Mandibles of Ruin (D1–D8): Stealth vs. High Alert 30-min Reinforcement Clock.
 * - D4 Soulshredder Laboratory (Hyakume & Crimson Acolytes + sabotage clue) & D5 Rejuvenation Pods.
 * - D6 Prismatic Brig: Historic reunion with THE FIRST SUN-MAGE! Reveals his voluntary
 *   captivity to sabotage the Soulshredder Cannon, warns of the Sovereign’s Discorporate
 *   swarm mechanic, and seals the bridge-sabotage pact.
 * - D7 Hatchery: Liberating the dominated Chitin Queen (halting all reinforcements &
 *   sickening every enemy insectoid aboard!).
 * - D8 Bridge Finale: The Sovereign of Biting Swarms, twin Soulshredder Cannons & Crimson
 *   Devotees — crashing the warship, returning to Sunbough with the First Sun-Mage at Level 18,
 *   and launching Book 6’s final confrontation with the Caustic Egg!
 */
export const SUNBOUGH_SESSION_19_MANDIBLES_OF_RUIN: SessionModule = {
  id: 'sunbough-s19-mandibles-of-ruin',
  schemaVersion: 2,
  sessionNumber: 19,
  title: 'Red-Sand Pursuit & The Mandibles of Ruin (Book 5 Finale)',
  subtitle: 'Book 5 Finale · 4-Leg Sand-Skimmer Race, First Sun-Mage Rescue & Bridge Climax',
  golarionRegion: 'Akitra · Red Waste, Chitin Hivelands & The Mandibles of Ruin',
  levelRange: { min: 17, max: 18 },
  advancementXp: 1000,
  downtimeDays: 14,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  ventureCaptain: 'The First Sun-Mage & High Sun-Warden Oyambe',
  summary:
    'Throttle four Sand-Skimmers across Akitra’s four lethal desert legs—managing 14 days of fuel, Speed Boosts, and Racing Points to outrun a Great Sand-Worm, Akitran Skulltaker, Ancient Riveners, and flying Mageslayers—then board the towering chitin warship The Mandibles of Ruin! Uncover years of superweapon sabotage in D4, reunite with the legendary First Sun-Mage in the D6 Prismatic Brig, shatter the 10th-rank domination collar on the Chitin Queen in D7, and vanquish the Sovereign of Biting Swarms on the D8 Bridge to return home as Level 18 Horizon Wardens!',
  continuityNotes:
    'Completes Book 5 (Doorway to the Red Horizon) with direct mechanical payoffs for Driving Lore retraining, Preparatory Research (Discorporate area-damage warning), Selda Sand-Skimmers, Chitin Queen liberation, and First Sun-Mage bridge sabotage—launching Book 6’s final reckoning with Koride and the Caustic Egg!',
  foreshadowingSeeds: [
    {
      id: 'seed-b5-first-sun-mage-home',
      title: 'The First Sun-Mage Returns to Sunbough',
      hintText:
        'After 250 years on Akitra, the legendary founder of the Sunbough Collegium walks beside your cohort back through the Crimson Gate to face the awakening Caustic Egg in Book 6.',
      originSession: 19,
      status: 'seeded',
      triggerFlag: 's19_book5_complete',
    },
    {
      id: 'seed-b5-chitin-queen-freed',
      title: 'Liberation of the Chitin Queen',
      hintText:
        'Breaking the Sovereign’s 10th-rank domination ended High Alert reinforcements, crippled the enemy hive across the ship, and earned the radiant Emberheart.',
      originSession: 19,
      status: 'seeded',
      triggerFlag: 's19_chitin_queen_freed',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s19-sun-mage-reunion',
      question:
        'Meeting the First Sun-Mage face-to-face inside the Prismatic Brig—and discovering he stayed imprisoned voluntarily to sabotage the Soulshredder Cannon from within—capped five books of Sunbough history. What did your hero say to him?',
      requiresFlag: 's19_first_sun_mage_pact',
      priority: 15,
      dmNote: 'Celebrates the Book 5 emotional centerpiece.',
    },
    {
      id: 'refl-s19-sovereign-fall',
      question:
        'As The Mandibles of Ruin plunged into the red-clay spires and the Sovereign’s final swarm scattered to ash, how did your cohort celebrate bringing the First Sun-Mage home for Book 6?',
      requiresFlag: 's19_book5_complete',
      priority: 14,
      dmNote: 'Bridges Book 5 directly into Book 6.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's19-pursuit-console',
      defaultTargetId: 's19-leg1-worm-combat',
      targetNodeId: 's19-leg4-mageslayers-combat',
      requiresFlag: 's19_race_clean_bypass',
      label: 'Ace Piloting (20+ Racing Points): Outrun the Red Waste Worm & Scarlet Chasm Skulltaker cleanly straight to the Hivelands (+240 XP)!',
      xpReward: 240,
    },
    {
      fromNodeId: 's19-d7-queen-parley',
      defaultTargetId: 's19-d7-hatchery-combat',
      targetNodeId: 's19-d8-bridge-combat',
      requiresFlag: 's19_chitin_queen_freed',
      label: 'Dispel the 10th-Rank Domination Collar Cleanly: Liberate the Chitin Queen (Halts High Alert, Sickens Enemy Hive + Emberheart + 120 XP!)',
      xpReward: 120,
    },
  ],
  startNodeId: 's19-pursuit-console',
  nodes: {
    // ── 1. FOUR-LEG SAND-SKIMMER PURSUIT ────────────────────────────────────
    's19-pursuit-console': {
      id: 's19-pursuit-console',
      type: 'conversation',
      title: 'Race Into Destiny: Four-Leg Sand-Skimmer Pursuit',
      location: 'Akitra · Red Waste → Scarlet Chasm → Ikesha Badlands → Chitin Hivelands',
      backdropUrl: SUNBOUGH_BOOK5_MAPS.scarletChasmBadlands.url,
      introNarration:
        'Four Sand-Skimmer turbines howl to life across the iron-red dunes! You have **14 days of fuel and rations** to cross four treacherous desert territories—**The Red Waste**, **Scarlet Chasm**, **Ikesha Badlands**, and **Chitin Hivelands**—and overtake **The Mandibles of Ruin** before it climbs into high orbit. Burning 1 fuel day triggers a **Speed Boost (+2 circumstance)**; hitting **20+ total Racing Points** lets you board the colossal airship **completely unnoticed**!',
      startTurnId: 'turn-s19-race-1',
      returnNodeId: 's19-leg1-worm-combat',
      nextNodeId: 's19-leg1-worm-combat',
      turns: {
        'turn-s19-race-1': {
          id: 'turn-s19-race-1',
          speakerName: 'Sand-Skimmer Convoy Comms',
          speakerRole: 'Four-Leg Desert Pursuit Navigation',
          text: '"Check your fuel gauges (14 days) and choose your throttle line! Piloting with **Driving Lore (DC 30)** or regional desert skills (DC 35–36) lets you outpace the Great Sand-Worm, Akitran Skulltaker, and six Ancient Riveners—or brace for full desert combat if your skimmers bog down!"',
          options: [
            {
              id: 'opt-s19-race-ace',
              label: '[Driving Lore / Crafting DC 33 with Speed Boost] Redline all four Sand-Skimmers across Legs 1–3 to bank 20+ Racing Points and bypass desert ambushes!',
              skill: 'crafting',
              dc: 33,
              setsFlag: 's19_race_clean_bypass',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Legendary desert piloting (26/32 Racing Points)! You vault the Great Sand-Worm’s breach, drift across Scarlet Chasm ahead of the Skulltaker, and skim clean past the Ancient Riveners—arriving beneath The Mandibles of Ruin completely **unnoticed**!',
                success:
                  'Clean high-speed run (20/32 Racing Points)! You outrun the desert predators with fuel to spare and close straight onto the Chitin Hivelands ridge!',
                failure:
                  'A sudden dust-squall forces the lead skimmer off the ridge—the dunes ahead erupt in a ring of colossal teeth!',
              },
            },
            {
              id: 'opt-s19-race-steady',
              label: '[Survival / Nature DC 35] Conserve fuel across the Red Waste and fight through any apex predators barring the canyon track.',
              skill: 'survival',
              dc: 35,
              concludesConversation: true,
              outcomes: {
                success:
                  'Your fuel tanks stay brim-full as a towering sand-plume rises dead ahead—time to battle the Great Sand-Worm!',
                failure:
                  'Sand grinds into your intakes as a Gargantuan predator breaches the dune right in front of your convoy!',
              },
            },
          ],
        },
      },
    },

    // ── 2. LEG 1: GREAT SAND-WORM ───────────────────────────────────────────
    's19-leg1-worm-combat': {
      id: 's19-leg1-worm-combat',
      type: 'combat',
      victoryFlag: 's19_leg1_worm_combat_won',
      allowPostCombatRecovery: true,
      title: 'Pursuit Leg 1 · The Red Waste: Great Sand-Worm',
      location: 'Akitra · Ochre Dune Track',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.raceRedWasteWorm),
      nextNodeId: 's19-leg2-skulltaker-combat',
    },

    // ── 3. LEG 2: AKITRAN SKULLTAKER ────────────────────────────────────────
    's19-leg2-skulltaker-combat': {
      id: 's19-leg2-skulltaker-combat',
      type: 'combat',
      victoryFlag: 's19_leg2_skulltaker_combat_won',
      allowPostCombatRecovery: true,
      title: 'Pursuit Leg 2 · Scarlet Chasm: Akitran Skulltaker',
      location: 'Akitra · Scarlet Chasm Canyon Bridge',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.raceScarletSkulltaker),
      nextNodeId: 's19-leg3-riveners-combat',
    },
    's19-leg3-riveners-combat': {
      id: 's19-leg3-riveners-combat',
      type: 'combat',
      title: 'Pursuit Leg 3 · Ikesha Badlands: Ancient Riveners',
      location: 'Akitra · Ikesha Badlands',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.raceBadlandsRiveners),
      victoryFlag: 's19_leg3_riveners_won',
      victoryNarration:
        'The last rivener folds back into its trench. Beyond the red walls the ground begins to rise into the hive hills.',
      allowPostCombatRecovery: true,
      nextNodeId: 's19-leg4-mageslayers-combat',
    },

    // ── 4. LEG 4 & TOP DECK (D1–D3): INSECTOID MAGESLAYERS ──────────────────
    's19-leg4-mageslayers-combat': {
      id: 's19-leg4-mageslayers-combat',
      type: 'combat',
      victoryFlag: 's19_leg4_mageslayers_combat_won',
      allowPostCombatRecovery: true,
      title: 'Hivelands & Top Deck (D1–D3): Insectoid Mageslayers',
      location: 'Chitin Hivelands → Mandibles of Ruin Main Deck',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.raceHivelandsMageslayers),
      nextNodeId: 's19-d2-main-deck-combat',
    },
    's19-d2-main-deck-combat': {
      id: 's19-d2-main-deck-combat',
      type: 'combat',
      title: 'The Mandibles of Ruin: Main Deck (D2)',
      location: 'The Mandibles of Ruin · Main Deck (D2)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.airshipMainDeck),
      victoryFlag: 's19_d2_main_deck_won',
      victoryNarration:
        'The deckhands go on hauling their tubes. None of them seems to have noticed that their guards are gone.',
      allowPostCombatRecovery: true,
      nextNodeId: 's19-d3-forecastle-combat',
    },
    's19-d3-forecastle-combat': {
      id: 's19-d3-forecastle-combat',
      type: 'combat',
      title: 'The Mandibles of Ruin: Forecastle (D3)',
      location: 'The Mandibles of Ruin · Forecastle (D3)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.airshipForecastle),
      victoryFlag: 's19_d3_forecastle_won',
      victoryNarration:
        'The escape craft hang untouched on either side of the bow. It is good to know where they are.',
      allowPostCombatRecovery: true,
      nextNodeId: 's19-d4-lab-combat',
    },

    // ── 5. D4 LABORATORY: HYAKUME & SABOTAGE CLUE ───────────────────────────
    's19-d4-lab-combat': {
      id: 's19-d4-lab-combat',
      type: 'combat',
      victoryFlag: 's19_d4_lab_combat_won',
      allowPostCombatRecovery: true,
      title: 'Soulshredder Laboratory (D4): Hyakume & Crimson Devotees',
      location: 'The Mandibles of Ruin · Lower Deck Lab (D4)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.airshipLabHyakume),
      nextNodeId: 's19-d6-first-sun-mage',
    },

    // ── 6. D5 REJUVENATION PODS & D6 BRIG: THE FIRST SUN-MAGE! ──────────────
    's19-d6-first-sun-mage': {
      id: 's19-d6-first-sun-mage',
      type: 'conversation',
      title: 'The Prismatic Brig (D6): Reunion with The First Sun-Mage',
      location: 'The Mandibles of Ruin · Rejuvenation Center (D5) & Brig (D6)',
      backdropUrl: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.url,
      introNarration:
        'After catching a miraculous 10-minute full night’s rest inside the **D5 Rejuvenation Pods** (unlocked via Arcana DC 36 / Thievery DC 38), you step into the humming glow of the **D6 Prismatic Brig**. Seated calmly inside a mithral-and-adamantine cage is a warm-eyed dark-skinned elder draped in faded star-woven robes—**THE FIRST SUN-MAGE**, founder of the Sunbough Collegium!',
      startTurnId: 'turn-s19-brig-1',
      returnNodeId: 's19-d7-queen-parley',
      nextNodeId: 's19-d7-queen-parley',
      turns: {
        'turn-s19-brig-1': {
          id: 'turn-s19-brig-1',
          speakerName: 'The First Sun-Mage',
          speakerRole: 'Founder of the Sunbough Collegium (Voluntary Saboteur)',
          text: '"Ah… Sunbough masks, bright as the morning canopy! Do not pity my gilded cage, Lore-Speakers—I allowed the **Sovereign of Biting Swarms** to lock me here so I could project my spirit into D4 for years and quietly sabotage his Soulshredder Cannon! Now that you are here, let us end him together. Free the dominated **Chitin Queen** in D7 to halt his High Alert hive, and I will shatter the D8 Bridge wards and deflect his deadliest strike—just promise me you finish his **Discorporate** swarm with **area damage** when he hits 0 HP!"',
          options: [
            {
              id: 'opt-s19-brig-sabotage',
              label: '[Perception / Arcana DC 30] Share the sabotaged D4 Soulshredder blueprints and coordinate the Bridge ward-collapse pact!',
              skill: 'arcana',
              dc: 30,
              setsFlag: 's19_first_sun_mage_pact',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'The First Sun-Mage smiles with radiant pride! He attunes a protective tether to your masks (preventing one fatal/incapacitating hit on the Bridge and frightening the Sovereign!), warns you about the **Caustic Egg** waiting back at Sunbough, and points toward the Hatchery door (D7)!',
                success:
                  'Pact sealed! The First Sun-Mage prepares to dismantle the Bridge wards and sabotage the ship’s engines the moment you breach D8!',
                failure:
                  'The First Sun-Mage nods reassuringly, weaving his protective ward around your cohort as you move toward the Hatchery!',
              },
            },
            {
              id: 'opt-s19-brig-pods',
              label: '[Thievery / Arcana DC 36] Unlock the D5 Rejuvenation Pods for a full 10-minute restoration before sealing the First Sun-Mage’s pact!',
              skill: 'thievery',
              dc: 36,
              setsFlag: 's19_first_sun_mage_pact',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Full HP, full spell slots, and zero fatigue in ten minutes flat! Refreshed and inspired by the First Sun-Mage’s blessing, your cohort advances on D7 Hatchery!',
                success:
                  'The rejuvenation pods hiss open cleanly—restoring your cohort completely before the final two chambers!',
                failure:
                  'You bypass the lock safely with the First Sun-Mage’s quick tip, rallying at full strength for D7!',
              },
            },
          ],
        },
      },
    },

    // ── 7. D7 HATCHERY: ENSLAVED CHITIN QUEEN ───────────────────────────────
    's19-d7-queen-parley': {
      id: 's19-d7-queen-parley',
      type: 'conversation',
      title: 'The Hatchery (D7): Shattering the Chitin Queen’s Domination',
      location: 'The Mandibles of Ruin · Brood Hatchery (D7)',
      backdropUrl: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.url,
      introNarration:
        'Warm golden resin coats the walls of the **Hatchery (D7)**, where the immense, telepathic **Chitin Queen** strains against a crackling 10th-rank *dominate* resonator pylon—forced against her will to mature three fresh Mageslayers every thirty minutes of High Alert!',
      startTurnId: 'turn-s19-d7-1',
      returnNodeId: 's19-d7-hatchery-combat',
      nextNodeId: 's19-d7-hatchery-combat',
      turns: {
        'turn-s19-d7-1': {
          id: 'turn-s19-d7-1',
          speakerName: 'The Enslaved Chitin Queen',
          speakerRole: 'Dominated Hive Matriarch',
          text: 'Her telepathic cry cuts straight through the hum of the engines: *"BREAK… THE… PYLON! Sever the red collar upon my mind, and I swear my children will never lift another claw for the Swarm-Sovereign!"*',
          options: [
            {
              id: 'opt-s19-d7-dispel',
              label: '[Arcana / Occultism / Religion DC 38] Counteract and shatter the 10th-rank domination resonator cleanly to free the Chitin Queen without bloodshed!',
              skill: 'arcana',
              dc: 38,
              setsFlag: 's19_chitin_queen_freed',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'The resonator explodes in harmless sparks! The liberated **Chitin Queen** halts every High Alert reinforcement, broadcasts a telepathic wave that renders all enemy insectoids **Sickened 2 & Slowed 1 for 24 hours**, and presses a luminous **Emberheart** into your hand (+120 XP)!',
                success:
                  'The domination collar shatters cleanly! The Chitin Queen bows in telepathic gratitude, shuts down the hive reinforcements, gifts the **Emberheart**, and clears your road straight to the D8 Bridge (+120 XP)!',
                failure:
                  'The pylon flares back—forcing the dominated Queen and her royal Mageslayers to attack until you break the chamber in combat!',
              },
            },
            {
              id: 'opt-s19-d7-fight',
              label: 'Storm the Hatchery directly to smash the handler and break the Queen’s chains by steel and spell!',
              concludesConversation: true,
              outcomes: {
                success:
                  'Royal Mageslayers dive from the resin rafters as the domination handler screams an alarm—roll initiative!',
              },
            },
          ],
        },
      },
    },

    's19-d7-hatchery-combat': {
      id: 's19-d7-hatchery-combat',
      type: 'combat',
      victoryFlag: 's19_d7_hatchery_combat_won',
      allowPostCombatRecovery: true,
      title: 'Hatchery Clash (D7): The Enslaved Chitin Queen',
      location: 'The Mandibles of Ruin · Brood Hatchery (D7)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.airshipHatcheryQueen),
      nextNodeId: 's19-d8-bridge-combat',
    },

    // ── 8. D8 BRIDGE FINALE: THE SOVEREIGN OF BITING SWARMS ─────────────────
    's19-d8-bridge-combat': {
      id: 's19-d8-bridge-combat',
      type: 'combat',
      victoryFlag: 's19_d8_bridge_combat_won',
      allowPostCombatRecovery: true,
      title: 'Bridge Finale (D8): The Sovereign of Biting Swarms',
      location: 'The Mandibles of Ruin · Armored Bridge (D8)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.airshipBridgeSovereign),
      nextNodeId: 's19-epilogue-return',
    },

    // ── 9. EPILOGUE: CRASHING THE WARSHIP & RETURNING TO SUNBOUGH ───────────
    's19-epilogue-return': {
      id: 's19-epilogue-return',
      type: 'conversation',
      title: 'Homeward Across the Crimson Sky: The First Sun-Mage’s Return',
      location: 'Chitin Hivelands Wreckage → The Sunbough Collegium',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      introNarration:
        'A roaring area-of-effect blast scatters the Sovereign’s last **Discorporate** ant-cloud into harmless red dust! With engines ruptured by the **First Sun-Mage’s** sabotage, **The Mandibles of Ruin** settles in a fiery skidding crash across the Chitin Hivelands as your cohort escapes cleanly aboard your Sand-Skimmers (or the *Hawk Boat Feather Token*). Days later, you step back through the **Crimson Gate**—bringing the **First Sun-Mage** home to Sunbough’s astonished canopy!',
      startTurnId: 'turn-s19-epi-1',
      returnNodeId: 's19-debrief',
      nextNodeId: 's19-debrief',
      turns: {
        'turn-s19-epi-1': {
          id: 'turn-s19-epi-1',
          speakerName: 'The First Sun-Mage & High Sun-Warden Oyambe',
          speakerRole: 'Legendary Founder & Head of Sunbough Collegium',
          text: 'Tears shine in **High Sun-Warden Oyambe’s** eyes as the **First Sun-Mage** embraces **Elder Dimari** upon Welcome Walk—then turns soberly toward your Level 18 cohort: *"You have crossed worlds, outraced the red wastes, and felled an ancient nemesis. Yet one final shadow hatches beneath our own boughs: **Instructor Koride** and the **Caustic Egg** she stole from the Iobani. Rest tonight, **Horizon Wardens**—for Book 6 decides the fate of the Sunbough Collegium!"*',
          options: [
            {
              id: 'opt-s19-epi-vow',
              label: '[Diplomacy / Arcana DC 35] Stand beside the First Sun-Mage and swear to confront Koride and the Caustic Egg in Book 6!',
              skill: 'diplomacy',
              dc: 35,
              setsFlag: 's19_sovereign_defeated',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'A thousand students raise glowing Sunbough masks beneath the evening canopy as **Horizon Wardens** are hailed across all five scholarly Houses!',
                success:
                  'The First Sun-Mage rests a steady hand upon your shoulder—united at last with Sunbough’s greatest champions for the grand finale!',
                failure:
                  'Lanterns blaze from Spire Dormitory to the Tree-Stump Library as the entire Collegium celebrates your historic return!',
              },
            },
          ],
        },
      },
    },

    // ── 10. SESSION 19 DEBRIEF — BOOK 5 FINALE (LEVEL 18!) ──────────────────
    's19-debrief': {
      id: 's19-debrief',
      type: 'debrief',
      title: 'Book 5 Complete — Doorway to the Red Horizon Cleared (Level 18!)',
      location: 'The Sunbough Collegium · Grand Canopy Terrace',
      xpAward: 1000,
      // 15000 gp for the party of four.
      goldAwardPerPc: 3750,
      reputationAward: 10,
      factionAffected: 'Grand Archive',
      setsFlag: 's19_book5_complete',
      baseSummary:
        'You have completed **Book 5: *Doorway to the Red Horizon*** and ascended to **Level 18** as **Horizon Wardens of Sunbough**! From mastering your final nine-event teaching semester and sealing **Warder-Chief Mponda’s** pact, to cleansing **Arch-Lich Dwandor’s** Cathedral of the Hollow, to rescuing the **Mind-Sages of Ashoka** in Akitra’s low gravity and securing **Sand-Skimmers** in **Selda**, to raiding **The Mandibles of Ruin**, freeing the **Chitin Queen**, vanquishing **The Sovereign of Biting Swarms**, and bringing **The First Sun-Mage** safely home—your legend now spans two worlds!\n\nNext awaits the grand campaign climax in **Book 6 (Levels 18–20)**: confronting **Instructor Koride** and the awakening **Caustic Egg**!',
      chronicleSummary:
        'Completed Book 5 Finale (Red-Sand Pursuit & The Mandibles of Ruin): raced Sand-Skimmers across Akitra’s four desert legs, boarded The Mandibles of Ruin, reunited with the First Sun-Mage in the D6 Prismatic Brig, freed the dominated Chitin Queen in D7, vanquished the Sovereign of Biting Swarms on the D8 Bridge, brought the First Sun-Mage home to Sunbough, and reached Level 18.',
      nextArcTeaser:
        'Next in Chapter 20 (Grand Ceremony, The Barb & Unshadowed Protea Pavilion): Sunbough welcomes you home with a grand ceremony, but something has begun stealing shadows on campus.',
    },
  },
};
