import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK4_ENCOUNTER_MAP } from './encountersBook4';
import { SUNBOUGH_BOOK4_MAPS, SUNBOUGH_MAPS } from './maps';

/**
 * Book 4, Chapter 3B Finale: Siege of the Golden City (Levels 14 -> 15).
 * Session 15 of Canopy of a Thousand Voices ("Secrets of the Sun-Temple").
 *
 * Covers:
 * - Siege War-Council with Elder Dimari & Oracle Umanja launching the Mass Memory-Wipe
 *   Ritual (preserving Mzala’s Session 12–13 reforms without slaughtering its army!).
 * - Wave 1 (`siegeWave1Vanguard`): Wakena’s Sun-Vanguard Captains at the Banyan Approach (24×32).
 * - Wave 2 (`siegeWave2SunSpires`): Three Gargantuan Living Sun-Spires assaulting the Outer
 *   Golden Wall (24×32).
 * - Wave 3 (`siegeWave3PiercingWall`): Breaching Solar Siege Colossus & Iron Sappers at the
 *   Breached Ramparts (24×32) with Osibura’s Twice-Honored Spirits raining chain-lightning aid!
 * - Wave 4 Parley & Massive Session 12 Payoffs:
 *   - Combat Ruse Points inflict Clumsy & Enfeebled 1–4 on Spear-Marshal Workana!
 *   - OR snap Inquisitor-Chief Temba Safu’s Black-Wax Scarab Chit to eliminate Workana
 *     silently for full Severe XP (Alternate Route Bypass)!
 *   - OR fight Spear-Marshal Workana & her Royal Spear-Guards (`siegeWave4GoldenBlade`).
 * - Wave 5 Climax (`siegeWave5GodKingsFury`): Avatar of Sol-King Wakena — with Session 13’s
 *   ascended Dajerma triggering a Total Solar Eclipse that snuffs the Avatar’s fire aura!
 * - Epilogue: Mass Memory-Wipe Secrecy Geas, escorting 50-foot Elder Dimari back to Sunbough
 *   Collegium, and Elder Dimari’s breathtaking Book 5 reveal: the First Sun-Mage still walks
 *   beyond the Crimson Gate! (Level 15 Book 4 Finale!)
 */
export const SUNBOUGH_SESSION_15_GOLDEN_SIEGE: SessionModule = {
  id: 'sunbough-s15-golden-siege',
  schemaVersion: 2,
  sessionNumber: 15,
  title: 'Siege of the Golden City (Book 4 Finale)',
  subtitle: 'Book 4 Finale · 5-Wave Siege, Workana Payoffs, Dajerma’s Eclipse & Crimson Gate Reveal',
  golarionRegion: 'The Golden City of Osibura & The Sunbough Collegium',
  levelRange: { min: 14, max: 15 },
  advancementXp: 500,
  downtimeDays: 14,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  ventureCaptain: 'Elder Dimari, Oracle Umanja & High Sun-Warden Oyambe',
  summary:
    'Defend the Golden City of Osibura across five escalating siege waves while Elder Dimari and Oracle Umanja weave the Mass Memory-Wipe Ritual—reaping every Book 4 payoff including Twice-Honored Spirits rooftop support, Combat Ruse debuffs (or Temba Safu’s Assassination Favor!) against Spear-Marshal Workana, and Dajerma’s Total Solar Eclipse against the Avatar of Sol-King Wakena—before escorting Elder Dimari to Sunbough to unveil Book 5’s Crimson Gate at Level 15!',
  continuityNotes:
    'Completes Book 4 (Secrets of the Sun-Temple) with direct mechanical and narrative payoffs for Session 12 (Combat Ruses, Temba Safu’s Assassination Favor, Mzala Policy Reforms), Session 13 (Dajerma’s Apotheosis -> Total Solar Eclipse), and Session 14 (Osibura Bazaar Treasure Points & Elder Dimari kinship), while launching Book 5 (Doorway to the Red Horizon)!',
  foreshadowingSeeds: [
    {
      id: 'seed-b4-crimson-gate-book5',
      title: 'The Crimson Gate & The Living First Sun-Mage (Book 5 Hook)',
      hintText:
        'Standing upon Sunbough’s Welcome Walk beside High Sun-Warden Oyambe, Elder Dimari reveals that the legendary First Sun-Mage still walks across a distant red horizon beyond the Crimson Gate!',
      originSession: 15,
      status: 'seeded',
      triggerFlag: 's15_crimson_gate_revealed',
    },
    {
      id: 'seed-b4-book4-cleared',
      title: 'Golden Envoys of the Canopy (Level 15)',
      hintText:
        'Osibura remains hidden in peace, Mzala’s open-gate reforms endure intact, and your Level 15 cohort stands ready for planar horizons in Book 5.',
      originSession: 15,
      status: 'seeded',
      triggerFlag: 's15_book4_complete',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s15-workana-payoff',
      question:
        'When Spear-Marshal Workana stepped into Osibura’s Golden Fountain Plaza, the seeds you planted back in Session 12 finally bloomed—whether through clever Combat Ruses, Temba Safu’s chilling black-wax favor, or pure steel. How did that moment feel?',
      priority: 15,
      dmNote: 'Celebrates the Session 12 -> Session 15 Wave 4 payoff.',
    },
    {
      id: 'refl-s15-total-eclipse',
      question:
        'As Sol-King Wakena’s blinding Avatar descended over the fountain, darkness swept across the noon sky and Dajerma’s Total Solar Eclipse answered your mercy from the sunken shrine. What went through your mind as the sky turned silver-gold?',
      priority: 14,
      dmNote: 'Celebrates the Session 13 -> Session 15 Wave 5 Dajerma payoff.',
    },
    {
      id: 'refl-s15-crimson-gate',
      question:
        'Escorting fifty-foot Elder Dimari onto Sunbough Campus brought living ancient history home—and revealed that the First Sun-Mage himself awaits beyond the Crimson Gate. Are you ready to leave the riverlands behind in Book 5?',
      requiresFlag: 's15_crimson_gate_revealed',
      priority: 13,
      dmNote: 'Bridges Book 4 directly into Book 5.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's15-wave4-workana-parley',
      defaultTargetId: 's15-wave4-combat',
      targetNodeId: 's15-wave5-eclipse-prelude',
      requiresFlag: 's15_workana_assassinated',
      label: 'Snap Inquisitor-Chief Temba Safu’s Black-Wax Scarab Chit — Silent Removal of Workana (Full 120 XP Severe Bypass!)',
      xpReward: 120,
    },
  ],
  startNodeId: 's15-siege-council',
  nodes: {
    // ── 1. SIEGE WAR-COUNCIL: LAUNCHING THE MASS MEMORY-WIPE RITUAL ────────
    's15-siege-council': {
      id: 's15-siege-council',
      type: 'conversation',
      title: 'Siege War-Council: Elder Dimari’s Mass Memory-Wipe Ritual',
      location: 'Osibura · Golden Fountain Plaza -> Outer Banyan Gate',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.osiburaOverview.url,
      introNarration:
        'Columns of golden smoke rise beyond the western canopy as Mzala’s banners breach the outer banyan roots! Beside the central fountain, **Elder Dimari** roots deep into the living gold while **Oracle Umanja** raises luminous silver bells. Above on the curved rooftops, Osibura’s **Twice-Honored Spirits** crackle with storm-light.',
      startTurnId: 'turn-s15-council-1',
      returnNodeId: 's15-wave1-combat',
      nextNodeId: 's15-wave1-combat',
      turns: {
        'turn-s15-council-1': {
          id: 'turn-s15-council-1',
          speakerName: 'Elder Dimari & Oracle Umanja',
          speakerRole: 'Ritual Weavers of Osibura',
          text: '"Listen closely, Lore-Speakers! If we slaughter Wakena’s army, Mzala burns in vengeance and your hard-won reforms die! Hold five escalating lines while we complete the **Mass Memory-Wipe Ritual**—once the final chord rings, every invader forgets Osibura’s road, marches peacefully home, AND Wakena’s treaty with Sunbough stays unbroken!"',
          options: [
            {
              id: 'opt-s15-c1-arcana',
              label: '[Arcana / Nature] Anchor your Sunbough spirit masks into Elder Dimari’s ley-roots to stabilize the ritual across all five waves!',
              skill: 'arcana',
              dc: 31,
              setsFlag: 's15_ritual_anchored',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Golden resonance sings across every rampart! Your cohort gains rapid 10-minute restorative pulses between waves while Dimari’s ritual clock ticks smoothly forward!',
                success:
                  'Your masks chime cleanly with the city’s living gold—buying precious healing moments between each wave!',
                failure:
                  'The ley-lines surge wildly as brass war-horns roar right outside the banyan root-net—to the front line!',
              },
            },
            {
              id: 'opt-s15-c1-spirits',
              label: '[Religion / Diplomacy] Coordinate firing signals with Osibura’s Twice-Honored Spirits so their 7th-rank chain lightning hits Wave 3 cleanly!',
              skill: 'religion',
              dc: 31,
              setsFlag: 's15_spirits_coordinated',
              concludesConversation: true,
              outcomes: {
                success:
                  'The luminous rooftop spirits salute in unison—promising thunderous support and soothing wards the moment Mzala’s siege colossus breaches the wall!',
                failure:
                  'The spirits hum fiercely from the eaves, eager to unleash storm-light once the enemy draws near!',
              },
            },
            {
              id: 'opt-s15-c1-seek-lines',
              label: '[Secret Perception / Warfare] Scout the western banyan ridge to read Wakena’s exact five-wave assault sequence!',
              dc: 31,
              isSecret: true,
              checkAction: 'seek',
              stayOnTurn: true,
              setsFlag: 's15_wave_order_scouted',
              outcomes: {
                criticalSuccess:
                  'Crystal clear: **Wave 1** Vanguard Captains -> **Wave 2** Three Gargantuan Living Sun-Spires -> **Wave 3** Breaching Siege Colossus -> **Wave 4** Spear-Marshal Workana -> and a burning solar distortion pulsing behind the lines (**Wave 5: Wakena’s Avatar**)!',
                success:
                  'You spot the Sun-Vanguard spearhead advancing first while massive stone obelisks roll slowly behind them.',
                failure:
                  'Smoke and canopy haze obscure the rear columns—only the gleaming vanguard ahead is clear!',
              },
            },
            {
              id: 'opt-s15-c1-pledge',
              label: '[Diplomacy] Raise your Sunbough banners beside the outer banyan barricade and swear not a single invader reaches the ritual circle!',
              skill: 'diplomacy',
              dc: 30,
              concludesConversation: true,
              outcomes: {
                success:
                  'Elder Dimari’s boughs shimmer with pride as the first Mzalan captains burst through the vines—Wave 1 begins!',
                failure:
                  'Steel rings across the root-net as Wakena’s vanguard charges straight at your line!',
              },
            },
          ],
        },
      },
    },

    // ── 2. WAVE 1: SOL-KING WAKENA’S VANGUARD (24×32) ──────────────────────
    's15-wave1-combat': {
      id: 's15-wave1-combat',
      type: 'combat',
      victoryFlag: 's15_wave1_combat_won',
      title: 'Siege Wave 1: Sol-King Wakena’s Vanguard',
      location: 'Osibura · Outer Banyan Approach (24×32)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.siegeWave1Vanguard),
      allowPostCombatRecovery: true,
      nextNodeId: 's15-wave2-combat',
    },

    // ── 3. WAVE 2: ATTACK OF THE LIVING SUN-SPIRES (24×32) ─────────────────
    's15-wave2-combat': {
      id: 's15-wave2-combat',
      type: 'combat',
      victoryFlag: 's15_wave2_combat_won',
      title: 'Siege Wave 2: Attack of the Living Sun-Spires',
      location: 'Osibura · Outer Golden Wall (24×32)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.siegeWave2SunSpires),
      allowPostCombatRecovery: true,
      nextNodeId: 's15-wave3-combat',
    },

    // ── 4. WAVE 3: PIERCING THE GOLDEN WALL (24×32) ────────────────────────
    's15-wave3-combat': {
      id: 's15-wave3-combat',
      type: 'combat',
      victoryFlag: 's15_wave3_combat_won',
      title: 'Siege Wave 3: Piercing the Golden Wall (Twice-Honored Spirits Aid)',
      location: 'Osibura · Breached Golden Ramparts (24×32)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.siegeWave3PiercingWall),
      allowPostCombatRecovery: true,
      nextNodeId: 's15-wave4-workana-parley',
    },

    // ── 5. WAVE 4 PARLEY: WORKANA COMBAT RUSE & TEMBA SAFU ASSASSINATION ───
    's15-wave4-workana-parley': {
      id: 's15-wave4-workana-parley',
      type: 'conversation',
      title: 'Wave 4 Confrontation: Spear-Marshal Workana in the Golden Plaza',
      location: 'Osibura · Central Golden Fountain Plaza',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.siegeGoldenPlaza.url,
      introNarration:
        'Smoke drifts across the cracked golden flagstones as Osibura’s **Twice-Honored Spirits** weave restorative silver light over your battered armor! Then heavy golden greaves ring through the breach: **Spear-Marshal Workana**, Master of Spears, strides into the **Golden Fountain Plaza** flanked by two elite Royal Spear-Guards—only eighty feet from Elder Dimari’s humming ritual circle! Behind her eyes flashes the fierce certainty of every stance she memorized in Session 12—while tucked inside your pouch sits **Inquisitor-Chief Temba Safu’s Black-Wax Scarab Chit** (if you accepted it)!',
      startTurnId: 'turn-s15-w4-1',
      returnNodeId: 's15-wave4-combat',
      nextNodeId: 's15-wave4-combat',
      turns: {
        'turn-s15-w4-1': {
          id: 'turn-s15-w4-1',
          speakerName: 'Spear-Marshal Workana',
          speakerRole: 'Master of Spears · Commander of the Siege',
          text: '"SUNBOUGH ENVOYS?! I knew those polite smiles in Mzala hid blades! No matter—I memorized every single flaw in your stances back in my barracks ring! Step aside from the old tree, or fall beneath the Golden Blade!"',
          options: [
            {
              id: 'opt-s15-w4-temba-chit',
              label: '[Spend Temba Safu’s Assassination Favor] Snap the Black-Wax Scarab Chit—unleashing Mzala’s secret police strike to eliminate Workana silently! (Full 120 XP Bypass)',
              skill: 'stealth',
              dc: 26,
              setsFlag: 's15_workana_assassinated',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'SNAP! A razor-thin shadow detaches from the royal banner right behind Workana—a single cold whisper *"Regards from the Chancery"*—and Mzala’s Master of Spears collapses motionless before her Royal Guards panic and break! You preserve every spell slot for Wave 5! (Full 120 XP Severe Bypass!)',
                success:
                  'The snapped black wax unleashes a silent hooded blade from Workana’s own column—clearing Wave 4 cleanly while chilling your blood with the price of Temba Safu’s friendship! (Full 120 XP Severe Bypass!)',
                failure:
                  'Your fingers hesitate over the cold black wax—perhaps conscience stays your hand as Workana lunges forward into battle!',
              },
            },
            {
              id: 'opt-s15-w4-trigger-ruse',
              label: '[Deception / Combat Ruse Payoff] Spring the Combat Ruse stances you planted in Session 12—shattering Workana’s balance with Clumsy & Enfeebled 1–4!',
              skill: 'deception',
              dc: 30,
              setsFlag: 's15_workana_ruse_triggered',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Workana lunges straight into the fake opening you taught her in Mzala—overextending wildly! Shock flares across her face (*"You—you PLAYED me in the courtyard?!"*) as she begins combat severely staggered (**Clumsy & Enfeebled 1–4 per your Ruse Points**)!',
                success:
                  'Your deliberate reversed footwork throws Workana’s practiced counters completely off-rhythm as battle erupts around the Golden Fountain!',
                failure:
                  'Workana snorts and adjusts her grip mid-charge—still fierce, yet forced onto your chosen ground!',
              },
            },
            {
              id: 'opt-s15-w4-sense-weakness',
              label: '[Secret Sense Motive] Read Workana’s overconfident spear-footwork before steel meets steel.',
              dc: 31,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's15_workana_read',
              outcomes: {
                criticalSuccess:
                  'She is genuinely banking on the habits she watched in Session 12—and she is terrified of disappointing Sol-King Wakena’s burning gaze watching through her golden spear!',
                success:
                  'Workana’s spear glows with divine proxy fire—when she falls, Wakena himself will be furious enough to manifest directly!',
                failure:
                  'Workana’s battle focus burns white-hot and uncompromising.',
              },
            },
            {
              id: 'opt-s15-w4-diplomacy',
              label: '[Diplomacy / Intimidation] Warn Workana cleanly that Elder Dimari’s ritual is nonlethal—urge her to yield before Wakena’s pride costs her soldiers’ lives!',
              skill: 'diplomacy',
              dc: 33,
              concludesConversation: true,
              outcomes: {
                success:
                  'Workana hesitates a heartbeat—her Royal Spear-Guards falter slightly in morale as you engage cleanly to disarm her!',
                failure:
                  '"Yield? To riverland teachers?! NEVER!" Workana vaults onto the fountain rim—defend the ritual!',
              },
            },
          ],
        },
      },
    },

    's15-wave4-combat': {
      id: 's15-wave4-combat',
      type: 'combat',
      victoryFlag: 's15_wave4_combat_won',
      title: 'Siege Wave 4: Breaking the Golden Blade (Spear-Marshal Workana)',
      location: 'Osibura · Golden Fountain Plaza (24×32)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.siegeWave4GoldenBlade),
      allowPostCombatRecovery: true,
      nextNodeId: 's15-wave5-eclipse-prelude',
    },

    // ── 6. WAVE 5 CLIMAX: DAJERMA’S TOTAL SOLAR ECLIPSE & WAKENA’S AVATAR ──
    's15-wave5-eclipse-prelude': {
      id: 's15-wave5-eclipse-prelude',
      type: 'conversation',
      title: 'Wave 5 Climax: Total Solar Eclipse & The Sol-King’s Fury!',
      location: 'Osibura · Golden Fountain Plaza Beneath Darkening Skies',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.siegeGoldenPlaza.url,
      introNarration:
        'Workana’s fallen spear shatters in a geyser of molten gold—and the sky above Osibura tears open! Blazing like an angry noon sun, a colossal **Avatar of Sol-King Wakena** manifests directly above the Golden Fountain, melting stone into glass as Elder Dimari cries out: *"ONE MINUTE LEFT—HOLD HIM BACK!"*\n\nThen... the roaring white-gold noon abruptly dims to breathless silver twilight! A razor-bright obsidian disc glides across the blazing sun—a **TOTAL SOLAR ECLIPSE** summoned straight from the heavens by freed **Dajerma, Sun-Mother of Eclipses**!',
      startTurnId: 'turn-s15-w5-1',
      returnNodeId: 's15-wave5-combat',
      nextNodeId: 's15-wave5-combat',
      turns: {
        'turn-s15-w5-1': {
          id: 'turn-s15-w5-1',
          speakerName: 'Avatar of Sol-King Wakena & Voice of Dajerma',
          speakerRole: 'Deathless Sun-Child Projection vs. Ascended Eclipse Goddess',
          text: 'Wakena’s towering fiery projection roars in shock: *"WHAT?! IMPOSSIBLE—THE ECLIPSE WAS BURIED BENEATH STONE!"* Across the cooling twilight plaza echoes Dajerma’s serene voice: *"You gave me back the sky, Sunbough champions. Now take my shadow—and finish the ritual!"*',
          options: [
            {
              id: 'opt-s15-w5-invoke-eclipse',
              label: '[Religion] Raise Dajerma’s Crystallized Corona into the eclipse beam—snuffing out the Avatar’s blistering fire aura and stunning Wakena’s projection!',
              skill: 'religion',
              dc: 31,
              setsFlag: 's15_eclipse_aid_triggered',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'PURE SILVER-GOLD TWILIGHT WASHES OVER THE FOUNTAIN! The Avatar’s scorching fire aura collapses completely, its blinded radiance staggers back **Stunned**, and your entire cohort surges forward bathed in Dajerma’s protective eclipse mantle!',
                success:
                  'Dajerma’s Total Solar Eclipse dampens the Avatar’s solar flames dramatically—turning a terrifying god-king clash into your moment of triumph!',
                failure:
                  'Even dimmed by the silver eclipse corona, Wakena’s fury erupts across the melted glass tiles—stand your ground!',
              },
            },
            {
              id: 'opt-s15-w5-recall',
              label: '[Secret Religion / Arcana] Study the divine tether linking this Avatar back to Mzala’s Pyramid to find the cleanest way to sever it without killing Wakena’s mortal reforms!',
              skill: 'arcana',
              dc: 32,
              isSecret: true,
              setsFlag: 's15_avatar_tether_read',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Crucial insight! Banishing this Avatar right as Elder Dimari’s memory-wipe chord completes severs Wakena’s memory of Osibura cleanly—leaving him alive, humbled, and still honoring Mzala’s open-gate reforms!',
                success:
                  'Breaking the fiery projection ends the siege immediately once Dimari finishes the final verse!',
                failure:
                  'Blinding corona-flares force your eyes shut for a heartbeat as the Avatar sweeps down!',
              },
            },
            {
              id: 'opt-s15-w5-shield-dimari',
              label: '[Athletics / Nature] Interpose your party’s line directly between the descending solar colossus and Elder Dimari’s singing roots!',
              skill: 'nature',
              dc: 31,
              setsFlag: 's15_eclipse_aid_triggered',
              concludesConversation: true,
              outcomes: {
                success:
                  'Living golden boughs rise beside your boots, absorbing the opening solar shockwave as the finale begins!',
                failure:
                  'Heat blasts across the plaza, yet Dimari’s ritual chime climbs steadily toward crescendo!',
              },
            },
            {
              id: 'opt-s15-w5-defy',
              label: '[Intimidation] Call out clearly to Sol-King Wakena that Mzala’s future belongs to open gates, not burning sanctuaries—and strike!',
              skill: 'intimidation',
              dc: 32,
              setsFlag: 's15_eclipse_aid_triggered',
              concludesConversation: true,
              outcomes: {
                success:
                  'Wakena’s fiery projection snarls in rattled pride as the eclipse darkens his crown—roll final initiative!',
                failure:
                  'A pillar of golden fire slams into the fountain stones—finish the Siege of Osibura!',
              },
            },
          ],
        },
      },
    },

    's15-wave5-combat': {
      id: 's15-wave5-combat',
      type: 'combat',
      victoryFlag: 's15_wave5_combat_won',
      title: 'Siege Finale (Wave 5): The Sol-King’s Fury (Avatar of Wakena)',
      location: 'Osibura · Golden Fountain Plaza Beneath Eclipse Skies (24×32)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.siegeWave5GodKingsFury),
      allowPostCombatRecovery: true,
      nextNodeId: 's15-epilogue-crimson-gate',
    },

    // ── 7. EPILOGUE: MEMORY-WIPE GEAS, SUNBOUGH HOMECOMING & CRIMSON GATE ──
    's15-epilogue-crimson-gate': {
      id: 's15-epilogue-crimson-gate',
      type: 'conversation',
      title: 'Epilogue: The Memory-Wipe Chord & Elder Dimari’s Crimson Gate Reveal',
      location: 'Osibura -> The Sunbough Collegium · Welcome Walk',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      introNarration:
        'As the shattered Avatar of Sol-King Wakena dissolves into fading golden sparks, **Elder Dimari** and **Oracle Umanja** strike the final resonant chord of the **Mass Memory-Wipe Ritual**! A gentle silver wave sweeps outward across the Howling Canopy—every Mzalan soldier blinks in sudden bewilderment, lowers their spear, and turns peacefully back toward Mzala with zero memory of Osibura’s trail... while **Speaker Kiruka’s** open-gate reforms remain untouched! Weeks later, your cohort marches down **Sunbough Collegium’s Welcome Walk** beside fifty-foot **Elder Dimari** himself, as **High Sun-Warden Oyambe** and **Lore-Keeper Tunde Osei** stare in breathless wonder.',
      startTurnId: 'turn-s15-epi-1',
      returnNodeId: 's15-debrief',
      nextNodeId: 's15-debrief',
      turns: {
        'turn-s15-epi-1': {
          id: 'turn-s15-epi-1',
          speakerName: 'Elder Dimari & High Sun-Warden Oyambe',
          speakerRole: 'Root-Warden of Osibura & Head of Sunbough Collegium',
          text: 'Before Osibura’s gates closed behind you, you willingly accepted Oracle Umanja’s gentle **Secrecy Geas** so Osibura’s coordinates can never be coerced from your lips. Now, beneath Sunbough’s ancient boughs, Elder Dimari speaks softly to High Sun-Warden Oyambe and your cohort: *"The blue-green shadow your heroes saw in the Nemesis Well is waking—and it is time Sunbough learned the greatest secret I have guarded for a thousand years. Your founder, the **First Sun-Mage**, is STILL ALIVE—waiting beyond a planar doorway known as the **Crimson Gate**!"*',
          options: [
            {
              id: 'opt-s15-epi-sense-oyambe',
              label: '[Secret Sense Motive] Watch High Sun-Warden Oyambe and Lore-Keeper Tunde Osei’s stunned reaction to Elder Dimari’s revelation!',
              dc: 31,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's15_oyambe_shock_read',
              outcomes: {
                criticalSuccess:
                  'Oyambe’s calm facade cracks with genuine, trembling awe—she has whispered over ancient Sun-Mage letters her entire life, never daring to believe the founder still walked! Even better, you notice **Instructor Koride** watching from an upper balcony—her face suddenly pale as chalk!',
                success:
                  'Both Oyambe and Tunde Osei are deeply shaken and inspired—this changes Sunbough’s entire destiny!',
                failure:
                  'Every scholar along the Welcome Walk stands hushed in reverent silence.',
              },
            },
            {
              id: 'opt-s15-epi-ask-gate',
              label: '[Arcana / Society] Ask Elder Dimari where the Crimson Gate stands and what lies beyond the red horizon in Book 5!',
              skill: 'arcana',
              dc: 31,
              setsFlag: 's15_crimson_gate_revealed',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Dimari’s golden leaves rustle like turning parchment: *"Beyond the Crimson Gate stretches a red-sanded distant world where the First Sun-Mage keeps watch—and if the ancient shadow in the Nemesis Well strikes next, only his counsel can save the canopy!"*',
                success:
                  'Elder Dimari reveals the ancient planar trail leading toward the Crimson Gate—unlocking **Book 5: Doorway to the Red Horizon**!',
                failure:
                  'Dimari promises to open the Collegium’s oldest star-charts with you once your heroes catch their breath at Level 15!',
              },
            },
            {
              id: 'opt-s15-epi-geas-honor',
              label: '[Diplomacy] Honor Oracle Umanja’s Secrecy Geas openly—assuring Oyambe that Osibura rests safe while Mzala’s open-gate reforms flourish!',
              skill: 'diplomacy',
              dc: 30,
              setsFlag: 's15_crimson_gate_revealed',
              concludesConversation: true,
              outcomes: {
                success:
                  'High Sun-Warden Oyambe crowns your cohort **Golden Envoys of the Canopy** as letters from Speaker Kiruka confirm Mzala’s first peaceful scholar-caravan is already crossing the riverlands!',
                failure:
                  'Oyambe nods in deep gratitude—celebrating both Mzala’s peace and Elder Dimari’s historic arrival on campus!',
              },
            },
            {
              id: 'opt-s15-epi-koride-check',
              label: '[Nature / Vigilance] Welcome Elder Dimari onto Sunbough’s living terrace while quietly asking Tunde Osei what Instructor Koride has been doing while you were away.',
              skill: 'nature',
              dc: 30,
              setsFlag: 's15_crimson_gate_revealed',
              concludesConversation: true,
              outcomes: {
                success:
                  'Tunde Osei smiles gratefully at your vigilance: *"Enjoy tonight’s celebration, my friends—tomorrow, Elder Dimari opens the Crimson Gate, and we settle every lingering shadow!"*',
                failure:
                  'Warm lanterns blossom across the entire Collegium as students and faculty cheer your triumphant return!',
              },
            },
          ],
        },
      },
    },

    // ── 8. SESSION 15 DEBRIEF — BOOK 4 FINALE (LEVEL 15)! ──────────────────
    's15-debrief': {
      id: 's15-debrief',
      type: 'debrief',
      title: 'Book 4 Complete — Secrets of the Sun-Temple Cleared (Level 15)!',
      location: 'The Sunbough Collegium · Grand Canopy Terrace',
      xpAward: 500,
      // 5000 gp for the party of four.
      goldAwardPerPc: 1250,
      reputationAward: 8,
      factionAffected: 'Grand Archive',
      setsFlag: 's15_book4_complete',
      baseSummary:
        'You have completed **Book 4: *Secrets of the Sun-Temple*** and ascended to **Level 15**! From leading six Sunbough teachers through Mzala’s **Seven Dignitaries** and **Sol-King Wakena’s Pyramid**, to shattering the skylight of the **Shrine of the Eclipse** so **Dajerma** could ascend, to befriending **Oracle Umanja** and **Elder Dimari** in the hidden **Golden City of Osibura**, to holding five heroic siege waves beneath a **Total Solar Eclipse** while preserving Mzala’s open-gate reforms—your cohort stands among the greatest legends of the riverlands!\n\nNow fifty-foot **Elder Dimari** stands upon Sunbough’s Welcome Walk, pointing toward a distant red sky where the **First Sun-Mage** awaits beyond the **Crimson Gate**—launching **Book 5: *Doorway to the Red Horizon***!',
      chronicleSummary:
        'Completed Book 4 Finale (Siege of the Golden City): held all 5 siege waves defending Osibura’s Mass Memory-Wipe Ritual, resolved Spear-Marshal Workana and banished the Avatar of Sol-King Wakena beneath Dajerma’s Total Solar Eclipse, preserved Mzala’s open-gate reforms, escorted Elder Dimari to Sunbough to unveil the Book 5 Crimson Gate, and reached Level 15.',
      nextArcTeaser:
        'Next in Chapter 16 (Pranksters, Preparations & the Crimson Plaza): one last teaching semester at Sunbough, while you prepare to reach the Crimson Gate.',
    },
  },
};
