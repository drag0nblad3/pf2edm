import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK5_ENCOUNTER_MAP } from './encountersBook5';
import { SUNBOUGH_BOOK5_MAPS } from './maps';

/**
 * Book 5, Chapter 2: Hall of Clarity & the Selda Feud (Level 16 -> 17).
 * Session 18 of Canopy of a Thousand Voices ("Doorway to the Red Horizon").
 *
 * Covers:
 * - Akitra (Red Horizon) Environment: Thin Atmosphere, 1/3 Gravity (+5 Bulk, triple jumps/throws,
 *   half fall damage), and Desert Cold.
 * - Hall of Clarity (B1–B6): Parleying with Fourteen Inquiries & the Mind-Sages of Ashoka;
 *   clearing Bythos Aeons (B2), Hatred Time-Stalker (B3), Marut Wardens (B5) to free mentor
 *   An End to Echoes, and surviving the Three-Headed Time-Ravager ambush (B6).
 * - Road to Selda: Great Grit-Stalker dune ambush.
 * - Selda 3-District Intel Research (Industrial, Residential, Trade; 15 RP reveals the lone
 *   elder prisoner aboard The Mandibles of Ruin!).
 * - Three-Way Selda Crime Feud to secure Sand-Skimmers:
 *   (Route A) Assault Tan-Takna’s Ridge Camp for Boss Skartik,
 *   (Route B) Ally with Tan-Takna to storm Boss Skartik’s Cantina & Garage (C1–C6), or
 *   (Route C) Broker a Diplomatic Truce (DC 34/38) for 4 Sand-Skimmers + 120 XP stealth bonus!
 */
export const SUNBOUGH_SESSION_18_AKITRA_AND_SELDA: SessionModule = {
  id: 'sunbough-s18-akitra-and-selda',
  schemaVersion: 2,
  sessionNumber: 18,
  title: 'Hall of Clarity & the Selda Feud',
  subtitle: 'Book 5, Act II · Mind-Sages of Ashoka, Red-Sand Intel & Sand-Skimmer Bargains',
  golarionRegion: 'Akitra (The Red Horizon) · Hall of Clarity & Frontier Town of Selda',
  levelRange: { min: 16, max: 17 },
  advancementXp: 1000,
  downtimeDays: 7,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  ventureCaptain: 'Fourteen Inquiries & An End to Echoes (Mind-Sages of Ashoka)',
  summary:
    'Adapt to Akitra’s thin air and one-third gravity inside the warded Hall of Clarity, rescuing the floating Mind-Sages of Ashoka from Bythos Aeons, a Hatred Time-Stalker, Marut Wardens, and a Three-Headed Time-Ravager. After learning of the First Sun-Mage’s 250-year duel with the Sovereign of Biting Swarms, brave the red dunes to frontier town Selda, investigate all three districts for airship intel, and resolve the explosive feud between Boss Skartik Split-Tooth and sniper Tan-Takna—by storming either stronghold OR brokering a masterstroke Truce—to claim Sand-Skimmers at Level 17!',
  continuityNotes:
    'Opens directly from the Session 17 Crimson Gate arrival on Akitra and sets up Session 19’s four-leg Sand-Skimmer pursuit and infiltration of The Mandibles of Ruin.',
  foreshadowingSeeds: [
    {
      id: 'seed-b5-selda-prisoner',
      title: 'The Lone Elder in the Brig',
      hintText:
        'Full 15-RP research across Selda confirms the Sovereign of Biting Swarms keeps one mysterious dark-skinned elder locked in a prismatic brig—the First Sun-Mage himself!',
      originSession: 18,
      status: 'seeded',
      triggerFlag: 's18_selda_prisoner_revealed',
    },
    {
      id: 'seed-b5-sand-skimmers',
      title: 'Sand-Skimmer Fleet Ready',
      hintText:
        'With four tuned Sand-Skimmers and 14 days of fuel secured in Selda, the cohort is ready to race across four lethal red-sand territories.',
      originSession: 18,
      status: 'seeded',
      triggerFlag: 's18_sand_skimmers_secured',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s18-akitra-gravity',
      question:
        'Fighting temporal aeons and dune beasts under a pale crimson sun in one-third gravity feels worlds away from Sunbough’s leafy canopy. How did your hero adapt to Akitra’s alien sky?',
      priority: 15,
      dmNote: 'Highlights the planar tone shift.',
    },
    {
      id: 'refl-s18-selda-choice',
      question:
        'In dusty frontier Selda, did your cohort side with Boss Skartik, back sniper Tan-Takna, or pull off the diplomatic Truce to get your Sand-Skimmers—and why?',
      requiresFlag: 's18_sand_skimmers_secured',
      priority: 14,
      dmNote: 'Celebrates the 3-way Selda feud choice.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's18-selda-feud-choice',
      defaultTargetId: 's18-tan-takna-combat',
      targetNodeId: 's18-skartik-combat',
      requiresFlag: 's18_selda_route_tan-takna',
      label: 'Route B: Ally with Sniper Tan-Takna — Raid Boss Skartik’s Cantina & Sand-Skimmer Garage (C1–C6)!',
      xpReward: 120,
    },
    {
      fromNodeId: 's18-selda-feud-choice',
      defaultTargetId: 's18-tan-takna-combat',
      targetNodeId: 's18-debrief',
      requiresFlag: 's18_selda_route_truce',
      label: 'Route C: Broker Diplomatic Truce Between Skartik & Tan-Takna (4 Sand-Skimmers + 120 XP Stealth Bonus!)',
      xpReward: 120,
    },
  ],
  startNodeId: 's18-clarity-arrival',
  nodes: {
    // ── 1. B1 HALL OF CLARITY: FOURTEEN INQUIRIES & AKITRA ENVIRONMENT ──────
    's18-clarity-arrival': {
      id: 's18-clarity-arrival',
      type: 'conversation',
      title: 'Hall of Clarity (B1): Mind-Sages of Ashoka & Red-Planet Gravity',
      location: 'Akitra · Hall of Clarity Contemplative Sanctuary (B1)',
      backdropUrl: SUNBOUGH_BOOK5_MAPS.hallOfClarity.url,
      introNarration:
        'Warm psychic chords ripple through your minds as eight floating, luminous-brained scholars hover behind translucent force-wards. Their spokesperson—**Fourteen Inquiries**—bows telepathically while your lungs adjust to **Akitra’s Thin Atmosphere** (Master Athletics delays fatigue 24h; Legendary is immune) and **One-Third Gravity** (triple jumps & thrown range, +5 Bulk, half fall damage).',
      startTurnId: 'turn-s18-b1-1',
      returnNodeId: 's18-b2-bythos-combat',
      nextNodeId: 's18-b2-bythos-combat',
      turns: {
        'turn-s18-b1-1': {
          id: 'turn-s18-b1-1',
          speakerName: 'Fourteen Inquiries',
          speakerRole: 'Mind-Sage of Ashoka, Ward-Keeper of the Hall of Clarity',
          text: '"Peace, travelers of the Crimson Gate! Your portal’s temporal wake drew planar enforcers—Bythos Aeons, a Hatred Time-Stalker, and Marut Wardens—who trapped our elder **An End to Echoes** in the Gardens of Enlightenment! Clear each chamber as I lower the interior wards, and our elder will share everything we know of the dark-skinned archmage you seek!"',
          options: [
            {
              id: 'opt-s18-b1-acclimate',
              label: '[Athletics / Survival DC 34] Steady your breathing against Akitra’s thin air and calibrate combat footwork for one-third gravity.',
              skill: 'athletics',
              dc: 34,
              stayOnTurn: true,
              setsFlag: 's18_akitra_acclimated',
              outcomes: {
                criticalSuccess:
                  'Effortless adaptation! Your entire cohort masters low-gravity leaps (+5 Bulk, triple jumps/throws, half fall damage) and avoids thin-air fatigue cleanly!',
                success:
                  'Your lungs adjust smoothly to Akitra’s chill desert air—ready to fight in low gravity!',
                failure:
                  'The thin red air stings briefly before fourteen-syllable mind-sage breathing cues stabilize your stamina.',
              },
            },
            {
              id: 'opt-s18-b1-accept',
              label: 'Agree to clear the Hall of Clarity sector by sector and free An End to Echoes!',
              concludesConversation: true,
              outcomes: {
                success:
                  'Fourteen Inquiries lowers the amber force-barrier into the Main Passageway (B2)—twin four-armed Bythos Aeons shimmer into view!',
              },
            },
          ],
        },
      },
    },

    // ── 2. B2 MAIN PASSAGEWAY: BYTHOS AEONS ─────────────────────────────────
    's18-b2-bythos-combat': {
      id: 's18-b2-bythos-combat',
      type: 'combat',
      victoryFlag: 's18_b2_bythos_combat_won',
      allowPostCombatRecovery: true,
      title: 'Hall of Clarity (B2): Twin Bythos Temporal Aeons',
      location: 'Hall of Clarity · Main Passageway (B2)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.clarityBythosPassage),
      nextNodeId: 's18-b3-hatred-combat',
    },

    // ── 3. B3 WEST WING: HATRED TIME-STALKER ────────────────────────────────
    's18-b3-hatred-combat': {
      id: 's18-b3-hatred-combat',
      type: 'combat',
      victoryFlag: 's18_b3_hatred_combat_won',
      allowPostCombatRecovery: true,
      title: 'Hall of Clarity (B3): Hatred Time-Stalker',
      location: 'Hall of Clarity · West Wing & Storage Vault (B3–B4)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.clarityHatredStalker),
      nextNodeId: 's18-b5-maruts-combat',
    },

    // ── 4. B5 GARDENS OF ENLIGHTENMENT: MARUT WARDENS ───────────────────────
    's18-b5-maruts-combat': {
      id: 's18-b5-maruts-combat',
      type: 'combat',
      victoryFlag: 's18_b5_maruts_combat_won',
      allowPostCombatRecovery: true,
      title: 'Gardens of Enlightenment (B5): Three Marut Wardens',
      location: 'Hall of Clarity · Telepathic Gardens (B5)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.clarityMarutGardens),
      nextNodeId: 's18-b6-ravager-combat',
    },

    // ── 5. B6 ENTRYWAY: THREE-HEADED TIME-RAVAGER ───────────────────────────
    's18-b6-ravager-combat': {
      id: 's18-b6-ravager-combat',
      type: 'combat',
      victoryFlag: 's18_b6_ravager_combat_won',
      allowPostCombatRecovery: true,
      title: 'Overward Drop (B6): Three-Headed Time-Ravager',
      location: 'Hall of Clarity · Entryway (B6)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.clarityTimeRavager),
      nextNodeId: 's18-echoes-briefing',
    },

    // ── 6. PEACE RETURNS: AN END TO ECHOES BRIEFING ─────────────────────────
    's18-echoes-briefing': {
      id: 's18-echoes-briefing',
      type: 'conversation',
      title: 'Peace Returns: An End to Echoes’ Revelation',
      location: 'Hall of Clarity · Gardens of Enlightenment',
      backdropUrl: SUNBOUGH_BOOK5_MAPS.hallOfClarity.url,
      introNarration:
        'With the Time-Ravager banished and the Overward restored, elder Mind-Sage **An End to Echoes** drifts down amid glowing memory-motes—presenting your cohort with a **Greater Choker of Elocution** and **Gold Nodule Aeon Stones** attuned to Akitran trade tongues.',
      startTurnId: 'turn-s18-echoes-1',
      returnNodeId: 's18-road-crawler-combat',
      nextNodeId: 's18-road-crawler-combat',
      turns: {
        'turn-s18-echoes-1': {
          id: 'turn-s18-echoes-1',
          speakerName: 'An End to Echoes',
          speakerRole: 'Elder Mentor of the Mind-Sages of Ashoka',
          text: '"Two and a half centuries ago, the **Sovereign of Biting Swarms** returned to Akitra—and your **First Sun-Mage** fought him down to a smoking crater before both vanished! Now the Sovereign’s crimson warship, **The Mandibles of Ruin**, refuels beyond the desert town of **Selda**. Journey south to Selda, learn where the ship moors, and secure **Sand-Skimmers** before it lifts off!"',
          options: [
            {
              id: 'opt-s18-echoes-spells',
              label: '[Arcana / Occultism DC 35] Study An End to Echoes’ floating memory-motes to copy Return to Essence & Temporal Ward before departing.',
              skill: 'arcana',
              dc: 35,
              setsFlag: 's18_echoes_freed',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Pure telepathic clarity (+120 XP)! You master both contemplative spells, attune your Akitran translation stones, and chart the fastest ridge path toward **Selda**!',
                success:
                  'An End to Echoes blesses your expedition (+120 XP) and points your boots onto the sunlit ochre road south to Selda!',
                failure:
                  'Even briefly touching the memory-motes grants your translation stones and the route to Selda (+120 XP)!',
              },
            },
          ],
        },
      },
    },

    // ── 7. ROAD TO SELDA: GREAT GRIT-STALKER ────────────────────────────────
    's18-road-crawler-combat': {
      id: 's18-road-crawler-combat',
      type: 'combat',
      victoryFlag: 's18_road_crawler_combat_won',
      allowPostCombatRecovery: true,
      title: 'Road to Selda: Great Grit-Stalker Ambush',
      location: 'Ochre Caravan Track North of Selda',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.roadToSeldaCrawler),
      nextNodeId: 's18-selda-feud-choice',
    },

    // ── 8. SELDA DISTRICT INTEL & THREE-WAY CRIME FEUD ──────────────────────
    's18-selda-feud-choice': {
      id: 's18-selda-feud-choice',
      type: 'conversation',
      title: 'Frontier Town of Selda: Three-District Intel & The Crime Feud',
      location: 'Selda · Cantina Row & Red-Sand Trade Bazaar',
      backdropUrl: SUNBOUGH_BOOK5_MAPS.skartikCantina.url,
      introNarration:
        'Dust swirls through the rust-red awnings of **Selda**. Rumors across the Industrial Foundry, Dust-Terrace Residential Ward, and Trade Bazaar point to a single truth: **The Mandibles of Ruin** launches from the Chitin Hivelands in roughly fourteen days—and only one crime lord in town, **Boss Skartik Split-Tooth**, owns fast **Sand-Skimmers**. Yet Skartik demands you eliminate her rogue ex-sniper **Tan-Takna**—whose hiveless courier slips you a counter-offer the moment you leave the cantina!',
      startTurnId: 'turn-s18-selda-1',
      returnNodeId: 's18-tan-takna-combat',
      nextNodeId: 's18-tan-takna-combat',
      turns: {
        'turn-s18-selda-1': {
          id: 'turn-s18-selda-1',
          speakerName: 'Boss Skartik Split-Tooth & Tan-Takna’s Courier',
          speakerRole: 'Rival Underworld Brokers of Selda',
          text: 'Skartik taps her gleaming dagger on the bar: *"Bring me Tan-Takna’s rifle from the ridge camp, and four tuned Sand-Skimmers with 14 days of fuel are yours!"* Meanwhile, Tan-Takna’s note reads: *"Help me bust Skartik’s Cantina and Garage instead—or if you’ve got silver tongues, talk both of us into a temporary truce!"*',
          options: [
            {
              id: 'opt-s18-selda-research',
              label: '[Diplomacy / Society / Crafting DC 34] Canvas all three Selda districts (Industrial, Residential, Trade) for 15-RP Airship Intel!',
              skill: 'diplomacy',
              dc: 34,
              stayOnTurn: true,
              setsFlag: 's18_selda_prisoner_revealed',
              outcomes: {
                criticalSuccess:
                  '15/15 Selda Research Points (+150 XP)! Runaway mechanics confirm **The Mandibles of Ruin** carries a lone dark-skinned elder locked inside a prismatic brig—**The First Sun-Mage** is alive aboard that ship!',
                success:
                  'Strong district intel! You pinpoint the warship’s Chitin Hivelands mooring, its enslaved hive-queen hatchery, and rumors of a prized elder prisoner in the brig!',
                failure:
                  'Tight-lipped locals trade only scraps, though you can continue rolling district intel in the Red Horizon Hub tab.',
              },
            },
            {
              id: 'opt-s18-route-truce',
              label: '[Diplomacy DC 36 — Route C] Broker a Diplomatic Truce between Boss Skartik & Tan-Takna (2-day loan / split deal -> 4 Sand-Skimmers + 120 XP Stealth Bonus!)',
              skill: 'diplomacy',
              dc: 36,
              setsFlag: 's18_selda_route_truce',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Masterwork diplomacy! Both underworld bosses sign a mutually profitable truce—handing you **four tuned Sand-Skimmers**, 14 days of fuel, airship flight telemetry, AND a clean departure with zero enforcer blood spilled (+120 XP)!',
                success:
                  'Against all odds, Skartik and Tan-Takna strike a pragmatic bargain—equipping every hero with a Sand-Skimmer and full fuel tanks without a shot fired (+120 XP)!',
                failure:
                  'Old grudges boil over at the bargaining table—you’ll have to claim your Sand-Skimmers by force on Tan-Takna’s ridge!',
              },
            },
            {
              id: 'opt-s18-route-tan-takna',
              label: '[Route B] Side with Sniper Tan-Takna — Storm Boss Skartik’s Cantina, Vault & Sand-Skimmer Garage (C1–C6)!',
              setsFlag: 's18_selda_route_tan-takna',
              concludesConversation: true,
              outcomes: {
                success:
                  'Tan-Takna covers the back alley while your cohort kicks open the swinging doors of Boss Skartik’s Cantina!',
              },
            },
            {
              id: 'opt-s18-route-skartik',
              label: '[Route A] Accept Boss Skartik’s Contract — Assault Tan-Takna’s Auto-Turret Ridge Camp!',
              setsFlag: 's18_selda_route_skartik',
              concludesConversation: true,
              outcomes: {
                success:
                  'Climbing the sun-scorched sandstone ridge outside Selda, twin automated turrets swivel with a lethal whine—roll initiative!',
              },
            },
          ],
        },
      },
    },

    // ── 9A. ROUTE A: TAN-TAKNA’S RIDGE CAMP ─────────────────────────────────
    's18-tan-takna-combat': {
      id: 's18-tan-takna-combat',
      type: 'combat',
      victoryFlag: 's18_tan_takna_combat_won',
      allowPostCombatRecovery: true,
      title: 'Selda Feud (Route A): Tan-Takna’s Fortified Ridge Camp',
      location: 'Sandstone Sniper Mesa Above Selda',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.seldaTanTaknaCamp),
      nextNodeId: 's18-debrief',
    },

    // ── 9B. ROUTE B: RAID BOSS SKARTIK’S CANTINA & GARAGE ───────────────────
    's18-skartik-combat': {
      id: 's18-skartik-combat',
      type: 'combat',
      victoryFlag: 's18_skartik_combat_won',
      allowPostCombatRecovery: true,
      title: 'Selda Feud (Route B): Raid on Boss Skartik’s Cantina',
      location: 'Selda · Skartik’s Cantina & Garage (C1–C6)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.seldaSkartikCantina),
      nextNodeId: 's18-garage-combat',
    },
    's18-garage-combat': {
      id: 's18-garage-combat',
      type: 'combat',
      title: 'Selda Feud (Route B): Skartik’s Garage',
      location: 'Selda · Skartik’s Garage (C5)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.seldaSkartikGarage),
      victoryFlag: 's18_garage_won',
      victoryNarration:
        'The last mechanic drops a wrench and runs. Eight sand-skimmers are yours to choose from. Outside, somebody large is unlocking the gate.',
      allowPostCombatRecovery: true,
      nextNodeId: 's18-lot-combat',
    },
    's18-lot-combat': {
      id: 's18-lot-combat',
      type: 'combat',
      title: 'Selda Feud (Route B): The Empty Lot',
      location: 'Selda · Behind the Cantina (C6)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.seldaSkartikLot),
      victoryFlag: 's18_lot_won',
      victoryNarration:
        'The gate swings open on an empty street. Tan-Takna is already waiting there with the engines running.',
      allowPostCombatRecovery: true,
      nextNodeId: 's18-debrief',
    },

    // ── 10. SESSION 18 DEBRIEF (LEVEL 17!) ──────────────────────────────────
    's18-debrief': {
      id: 's18-debrief',
      type: 'debrief',
      title: 'Session 18 Complete — Sand-Skimmers Fueled for the Red Waste (Level 17!)',
      location: 'Selda Southern Gate · Red-Sand Launch Track',
      xpAward: 1000,
      // 10000 gp for the party of four.
      goldAwardPerPc: 2500,
      reputationAward: 6,
      factionAffected: 'Grand Archive',
      setsFlag: 's18_sand_skimmers_secured',
      baseSummary:
        'You have conquered the **Hall of Clarity**, freed **An End to Echoes** and the **Mind-Sages of Ashoka**, mastered Akitra’s low-gravity desert, uncovered vital intelligence across **Selda**, and secured **four tuned Sand-Skimmers** with **14 days of fuel**—ascending to **Level 17**!\n\nOn the crimson horizon ahead, dust plumes mark the four lethal desert legs leading to **The Mandibles of Ruin**—where **The First Sun-Mage** awaits rescue in **Session 19’s Book 5 Finale**!',
      chronicleSummary:
        'Completed Session 18 (Hall of Clarity & the Selda Feud): adapted to Akitra’s thin air and 1/3 gravity, cleared Bythos Aeons, Hatred Time-Stalker, Marut Wardens, and Three-Headed Time-Ravager to free An End to Echoes, survived the Great Grit-Stalker, investigated Selda’s three districts, resolved the Skartik/Tan-Takna feud for four Sand-Skimmers, and reached Level 17.',
      nextArcTeaser:
        'Next in Chapter 19 (Red-Sand Pursuit & The Mandibles of Ruin): race across the Red Waste to board the crimson warship and rescue the First Sun-Mage.',
    },
  },
};
