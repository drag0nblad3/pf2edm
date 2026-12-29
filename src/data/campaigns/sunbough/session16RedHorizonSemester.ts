import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK5_ENCOUNTER_MAP } from './encountersBook5';
import { SUNBOUGH_BOOK5_MAPS, SUNBOUGH_MAPS } from './maps';
import { SUNBOUGH_TRAP_SCENES } from './trapScenes';

/**
 * Book 5, Chapter 1A: Pranksters, Preparations & the Crimson Plaza (Level 15).
 * Session 16 of Canopy of a Thousand Voices ("Doorway to the Red Horizon").
 *
 * Covers:
 * - Preparatory Research in the Tree-Stump Library (3 topics, 0–2 RP each) + free Driving Lore retraining.
 * - All 9 Faculty Semester Events (Asunna’s Diplomatic Dilemma with sovereign dragon Raido-Kaan,
 *   Izenna’s Disruptive Admirers, Koride’s Riverbank Field Trip, Leseda’s Assistant Summoner Duty,
 *   Mafika’s Kafira Noodle Bombs, Nhyra’s Pollen for Paintings, Tahenka & Torin’s First Flight Airship Trial,
 *   Tunde Osei’s Pranksters in Peril Seminar, and Zuman’s Prism-Divination contacting Queen Sorsha).
 * - Expedition to the Crimson Plaza with Izenna, Tahenka, and prankster conversants Travino, Nahaja, Blen & Bura.
 * - Negotiation with Warder-Chief Mponda & the Iobani Wardens (Ten-Warriors relic bonuses, Koride’s
 *   theft of the Caustic Egg revealed, pact to cleanse the Cathedral of the Hollow — or clash if diplomacy fails).
 */
export const SUNBOUGH_SESSION_16_RED_HORIZON_SEMESTER: SessionModule = {
  id: 'sunbough-s16-red-horizon-semester',
  schemaVersion: 2,
  sessionNumber: 16,
  title: 'Pranksters, Preparations & the Crimson Plaza',
  subtitle: 'Book 5, Act I · Nine Faculty Events, Airship Trial & Iobani Diplomacy',
  golarionRegion: 'The Magaambya, Nantambu & The Crimson Monolith Highlands',
  levelRange: { min: 15, max: 16 },
  advancementXp: 500,
  downtimeDays: 14,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  ventureCaptain: 'Elder Dimari, High Sun-Warden Oyambe & Instructor Izenna Mezitan',
  summary:
    'Spend a bustling final teaching semester preparing for planar travel beyond the Crimson Gate: master three archive research topics, retrain into Driving Lore for free, navigate all nine iconic faculty episodes (from parleying with sovereign dragon Raido-Kaan and defusing rigged Nantambu noodle carts to piloting Magaambya’s prototype airship and lecturing four notorious student pranksters), then trek to the Crimson Plaza to win over Warder-Chief Mponda and uncover Instructor Koride’s shocking theft of the Caustic Egg!',
  continuityNotes:
    'Opens Book 5 (Doorway to the Red Star) directly from Elder Dimari’s Session 15 Crimson Gate revelation, rewarding Book 4 archives as Ten Magic Warriors diplomatic gifts and introducing the four prankster conversants and Iobani pact leading into Session 17.',
  foreshadowingSeeds: [
    {
      id: 'seed-b5-koride-theft',
      title: 'Koride’s Stolen Caustic Egg',
      hintText:
        'Warder-Chief Mponda confirms Instructor Koride stole the Caustic Egg from the Iobani vault years ago—explaining her strange panic upon Elder Dimari’s return.',
      originSession: 16,
      status: 'seeded',
      triggerFlag: 's16_koride_theft_revealed',
    },
    {
      id: 'seed-b5-queen-sorsha',
      title: 'Queen Sorsha of the Rune-Spire',
      hintText:
        'Lecturer Zuman’s Prism-Divination briefly reaches an ancient northern wizard-queen who quietly marks the cohort as future allies of consequence.',
      originSession: 16,
      status: 'seeded',
      triggerFlag: 's16_queen_sorsha_contacted',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s16-favorite-event',
      question:
        'Between parleying with a sovereign dragon, piloting an experimental airship above Nantambu, and lecturing four prankster conversants, which faculty semester moment made your cohort feel most like true masters of Magaambya?',
      priority: 15,
      dmNote: 'Celebrates the nine-event faculty semester.',
    },
    {
      id: 'refl-s16-koride-truth',
      question:
        'Hearing Warder-Chief Mponda reveal that Instructor Koride stole the Caustic Egg from the Iobani reframed years of campus mysteries. How does your character feel about confronting Koride after rescuing Old-Mage Jatembe?',
      requiresFlag: 's16_koride_theft_revealed',
      priority: 14,
      dmNote: 'Foreshadows Book 6 confrontation.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's16-raido-kaan-parley',
      defaultTargetId: 's16-raido-kaan-combat',
      targetNodeId: 's16-campus-midterm-events',
      requiresFlag: 's16_raido_kaan_pacified',
      label: 'Peaceful Treaty with Sovereign Dragon Raido-Kaan (Earn Gorget of the Primal Roar + 80 XP without combat!)',
      xpReward: 80,
    },
    {
      fromNodeId: 's16-iobani-parley',
      defaultTargetId: 's16-iobani-combat',
      targetNodeId: 's16-debrief',
      requiresFlag: 's16_iobani_friendly',
      label: 'Seal Warder-Chief Mponda’s Pact (Friendly Attitude — Unlock Crimson Plaza & Cathedral Charter peacefully + 80 XP!)',
      xpReward: 80,
    },
  ],
  startNodeId: 's16-preparatory-briefing',
  nodes: {
    // ── 1. PREPARATORY RESEARCH & SEMESTER BRIEFING ─────────────────────────
    's16-preparatory-briefing': {
      id: 's16-preparatory-briefing',
      type: 'conversation',
      title: 'Tree-Stump Archives: Three Months Before the Conjunction',
      location: 'Magaambya · Tree-Stump Library',
      backdropUrl: SUNBOUGH_MAPS.treeStumpLibrary.url,
      introNarration:
        'Golden light filters through the hollowed colossus of the **Tree-Stump Library**. **Elder Dimari** traces a shimmering celestial map in midair while **High Sun-Warden Oyambe** sets three leather-bound dossiers upon the table: *The Crimson Gate*, *The Iobani Wardens*, and *The Sovereign of Biting Swarms*. You have one full three-month teaching semester before the planetary conjunction aligns!',
      startTurnId: 'turn-s16-brief-1',
      returnNodeId: 's16-raido-kaan-parley',
      nextNodeId: 's16-raido-kaan-parley',
      turns: {
        'turn-s16-brief-1': {
          id: 'turn-s16-brief-1',
          speakerName: 'Elder Dimari & High Sun-Warden Oyambe',
          speakerRole: 'Ancient Root-Warden & Head of Magaambya',
          text: '"The six magnetic monoliths of the **Crimson Gate** open cleanly once every season—and your cohort has three months to research the Gate, prepare gifts for the secretive **Iobani Wardens**, and fulfill nine faculty commissions before our expedition marches. Master Tahenka’s workshop will also subsidize free **Driving Lore** retraining for any hero who wants vehicle mastery before we cross the stars!"',
          options: [
            {
              id: 'opt-s16-prep-gate',
              label: '[Religion / Arcana DC 36] Research the Crimson Gate monoliths and their planetary conjunction cadence.',
              skill: 'religion',
              dc: 36,
              stayOnTurn: true,
              setsFlag: 's16_prep_crimson-gate_mastered',
              outcomes: {
                criticalSuccess:
                  'Complete mastery (2/2 RP)! You decode the exact six-monolith harmonic cadence (+2 circumstance to the Rite of the Crimson Gate in Session 17)!',
                success:
                  'Solid archive notes (1–2 RP)! You map the highland plateau and confirm the Gate leads straight to a red-sanded distant world.',
                failure:
                  'The oldest star-scrolls resist easy translation, though Elder Dimari leaves them open for further Hub research.',
              },
            },
            {
              id: 'opt-s16-prep-iobani',
              label: '[Arcana / Society DC 27] Study the Iobani Wardens and what relics earn Warder-Chief Mponda’s trust.',
              skill: 'arcana',
              dc: 27,
              stayOnTurn: true,
              setsFlag: 's16_prep_iobani-wardens_mastered',
              outcomes: {
                criticalSuccess:
                  'Complete mastery (2/2 RP)! You discover the Iobani descended from Old-Mage Jatembe’s Ten Warriors—and that authentic Ten Magic Warriors relics grant stacking +2 bonuses to Diplomacy (up to +8)!',
                success:
                  'You confirm the Iobani turned wary of Magaambya after an unnamed Collegium scholar stole a containment relic years ago.',
                failure:
                  'Only fragmented clan charters remain in the open stacks; continue checking via the Red Star Hub tab.',
              },
            },
            {
              id: 'opt-s16-prep-swarms',
              label: '[Occultism DC 34] Uncover suppressed treatises on the Sovereign of Biting Swarms.',
              skill: 'occultism',
              dc: 34,
              setsFlag: 's16_prep_biting-swarms_mastered',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Chilling breakthrough (2/2 RP)! The Sovereign is a hive-sorcerer woven from millions of stinging ants—you MUST finish the Sovereign with area damage at 0 HP or its Discorporate swarm reforms!',
                success:
                  'You confirm the Sovereign drove Old-Mage Jatembe beyond the world 250 years ago and commands a massive insectoid warship.',
                failure:
                  'Censored ink blots obscure the final chapters—time to step into the courtyard as your first semester visitor arrives!',
              },
            },
            {
              id: 'opt-s16-prep-begin',
              label: 'Accept the free Driving Lore workshop voucher and step into the Collegium Courtyard for Event 1.',
              setsFlag: 's16_driving_lore_retrained',
              concludesConversation: true,
              outcomes: {
                success:
                  'With Master Tahenka’s workshop pass tucked in your satchel, bells ring across the courtyard—an ancient sovereign dragon is circling above the colonnade!',
              },
            },
          ],
        },
      },
    },

    // ── 2. EVENT 1: A DIPLOMATIC DILEMMA (ASUNNA & RAIDO-KAAN) ──────────────
    's16-raido-kaan-parley': {
      id: 's16-raido-kaan-parley',
      type: 'conversation',
      title: 'Event 1 · A Diplomatic Dilemma (Sovereign Dragon Raido-Kaan)',
      location: 'Magaambya Ceremonial Courtyard',
      backdropUrl: SUNBOUGH_BOOK5_MAPS.courtyardParley.url,
      introNarration:
        'Golden clouds part as the immense sovereign dragon **Raido-Kaan** folds his wings onto Magaambya’s sunlit flagstones! **Lore-Keeper Asunna** hurries to your side, whispering that Raido-Kaan demands the central shard of the *Soulkeeping Scepter*—yet his patience cools every five minutes.',
      startTurnId: 'turn-s16-dragon-1',
      returnNodeId: 's16-raido-kaan-combat',
      nextNodeId: 's16-raido-kaan-combat',
      turns: {
        'turn-s16-dragon-1': {
          id: 'turn-s16-dragon-1',
          speakerName: 'Raido-Kaan & Lore-Keeper Asunna',
          speakerRole: 'Ancient Sovereign Dragon Envoy & Collegium Lore-Keeper',
          text: '"The central scepter-shard belongs under draconic stewardship, mortals—not gathering dust in a mortal vault. Convince me Magaambya understands the cosmic weight of what you guard, or yield the shard by right of claw!"',
          options: [
            {
              id: 'opt-s16-dragon-diplomacy',
              label: '[Diplomacy DC 36 with Asunna’s +1 Aid] Offer shared stewardship and invoke Old-Mage Jatembe’s ancient accords.',
              skill: 'diplomacy',
              dc: 36,
              setsFlag: 's16_raido_kaan_pacified',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Raido-Kaan bows his horned crest in genuine admiration! He agrees to shared custody AND gifts you the **Gorget of the Primal Roar**—a priceless Ten Magic Warriors relic prized by the Iobani Wardens!',
                success:
                  'Impressed by your poise and Asunna’s scholarship, Raido-Kaan signs the custody accord and bestows the **Gorget of the Primal Roar** in mutual respect!',
                failure:
                  'Raido-Kaan’s golden eyes narrow with impatience—his scales flare with occult lightning as he demands a trial of strength!',
              },
            },
            {
              id: 'opt-s16-dragon-society',
              label: '[Society / Arcana DC 36] Cite ancestral sovereign-dragon treaty law to prove Magaambya holds lawful title.',
              skill: 'society',
              dc: 36,
              setsFlag: 's16_raido_kaan_pacified',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Your flawless citation of First-Age concordats leaves Raido-Kaan laughing in thunderous delight—he gifts the **Gorget of the Primal Roar** and departs as a friend!',
                success:
                  'Raido-Kaan concedes lawful stewardship and leaves the **Gorget of the Primal Roar** as a token of formal recognition!',
                failure:
                  'Raido-Kaan rejects your interpretation with a resonant roar—battle erupts across the courtyard!',
              },
            },
            {
              id: 'opt-s16-dragon-duel',
              label: 'Refuse to yield the shard and step forward to answer Raido-Kaan’s challenge in open combat.',
              concludesConversation: true,
              outcomes: {
                success:
                  'Raido-Kaan spreads his radiant wings, roaring across the Magaambya colonnade—roll initiative!',
              },
            },
          ],
        },
      },
    },

    's16-raido-kaan-combat': {
      id: 's16-raido-kaan-combat',
      type: 'combat',
      victoryFlag: 's16_raido_kaan_combat_won',
      allowPostCombatRecovery: true,
      title: 'Courtyard Clash: Sovereign Dragon Raido-Kaan',
      location: 'Magaambya Ceremonial Courtyard',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.raidoKaanParley),
      nextNodeId: 's16-campus-midterm-events',
    },

    // ── 3. EVENTS 2, 4, 7, 8 & 9: FACULTY SEMESTER MONTAGE ──────────────────
    's16-campus-midterm-events': {
      id: 's16-campus-midterm-events',
      type: 'conversation',
      title: 'Events 2, 4, 7, 8 & 9 · Pixies, Concerts, First Flight, Seminar & Prism Ritual',
      location: 'Magaambya · Auditorium, Launch Tower & Observatory',
      backdropUrl: SUNBOUGH_MAPS.auditorium.url,
      introNarration:
        'Mid-semester whirls by in a joyful cascade of Magaambya traditions: six starry-eyed **pixie admirers** sneak into Instructor Izenna’s study (Event 2); **Instructor Leseda** begs your help summoning a celestial bard backstage before her conservatory concert (Event 4); **Master Tahenka & Torin Skyflame** invite you aboard Magaambya’s prototype **airship** for its three-phase Maiden Flight (Event 7); **Lore-Keeper Tunde Osei** asks you to lecture four notorious prankster conversants—**Travino, Nahaja, Blen, and Bura**—who teleported Coach Mafika’s noodle cart onto the bell tower (Event 8); and **Lecturer Zuman** prepares his daring **Prism-Divination** ritual (Event 9)!',
      startTurnId: 'turn-s16-mid-1',
      returnNodeId: 's16-koride-field-trip',
      nextNodeId: 's16-koride-field-trip',
      turns: {
        'turn-s16-mid-1': {
          id: 'turn-s16-mid-1',
          speakerName: 'Tahenka, Tunde Osei, Leseda, Izenna & Zuman',
          speakerRole: 'Magaambya Senior Faculty',
          text: '"Every faculty wing needs seasoned Lore-Speakers this term! Guide Izenna’s pixie fans gently, help Leseda’s backstage summons, take the helm of our prototype airship, win over our four prankster conversants during the seminar, and anchor Zuman’s prismatic scrying crystal!"',
          options: [
            {
              id: 'opt-s16-mid-pixies-concert',
              label: '[Diplomacy / Performance DC 34] Charm Izenna’s six pixie fans AND summon/perform for Leseda’s gala concert (Events 2 & 4).',
              skill: 'performance',
              dc: 34,
              stayOnTurn: true,
              setsFlag: 's16_event_assistant-summoner',
              outcomes: {
                criticalSuccess:
                  'Standing ovation! The pixies happily become polite balcony ushers while the summoned celestial bard turns Leseda’s concert into campus legend (+90 XP)!',
                success:
                  'Both Izenna’s admirers and Leseda’s gala resolve gracefully, earning faculty gratitude across campus!',
                failure:
                  'A few backstage sparks fly, yet you improvise an energetic opening number that saves the evening.',
              },
            },
            {
              id: 'opt-s16-mid-airship',
              label: '[Acrobatics / Crafting / Driving DC 32] Pilot Master Tahenka & Torin’s prototype airship across Takeoff, Flight & Landing (Event 7).',
              skill: 'crafting',
              dc: 32,
              stayOnTurn: true,
              setsFlag: 's16_airship_named_ace',
              outcomes: {
                criticalSuccess:
                  'Ace Maiden Flight (12+ Flight Points)! You skim Nantambu’s canal-spires cleanly, earn permanent **Airship Naming Rights** in the Hub, and claim a **Hawk Boat Feather Token** (+80 XP)!',
                success:
                  'Smooth touchdown across all three flight phases! Tahenka gifts you a **Hawk Boat Feather Token** (60-ft fly speed) for Akiton!',
                failure:
                  'A bumpy canopy scrape rattles Torin’s goggles, though you bring the hull home intact and still earn the **Hawk Boat Feather Token**.',
              },
            },
            {
              id: 'opt-s16-mid-seminar',
              label: '[Diplomacy / Society DC 34] Lead Tunde Osei’s guest-speaker seminar for Travino, Nahaja, Blen & Bura (Event 8).',
              skill: 'diplomacy',
              dc: 34,
              stayOnTurn: true,
              setsFlag: 's16_essays_of_ten_earned',
              outcomes: {
                criticalSuccess:
                  'The four pranksters hang on your every word! Tunde Osei awards you the **Essays of the Ten Warriors** (Iobani Relic Gift #2 +1 circumstance to Recall Knowledge vs. Ten Magic Warriors lore, +60 XP)!',
                success:
                  'You earn 3+ Lesson Points, inspiring the pranksters to volunteer as disciplined scouts for your Crimson Gate expedition and earning the **Essays of the Ten Warriors**!',
                failure:
                  'The conversants trade cheeky grins, though Tunde Osei still lends you copies of the **Essays** once you practice more in the Hub.',
              },
            },
            {
              id: 'opt-s16-mid-prism',
              label: '[Arcana / Occultism DC 34] Channel Zuman’s Prism-Divination Ritual—and then move out for Field Events 3, 5 & 6 (Event 9).',
              skill: 'arcana',
              dc: 34,
              setsFlag: 's16_queen_sorsha_contacted',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Rainbow light blooms across the observatory! For ten unforgettable seconds, **Queen Sorsha of the Rune-Spire** speaks from the distant north, commending Magaambya’s champions (+60 XP)!',
                success:
                  'The prismatic lens locks onto a luminous northern throne room—Queen Sorsha inclines her head in quiet recognition before the spell fades.',
                failure:
                  'Static flashes across the crystal, yet Zuman captures enough stellar resonance to confirm the Crimson Gate conjunction is weeks away.',
              },
            },
          ],
        },
      },
    },

    // ── 4. EVENT 3: KORIDE’S RIVERBANK FIELD TRIP ───────────────────────────
    's16-koride-field-trip': {
      id: 's16-koride-field-trip',
      type: 'combat',
      victoryFlag: 's16_koride_field_trip_won',
      allowPostCombatRecovery: true,
      title: 'Event 3 · Instructor Koride’s Riverbank Field Trip',
      location: 'Riverbank Carcass Flats',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.riverbankBehemoth),
      nextNodeId: 's16-rigged-noodle-cart',
    },

    // ── 5. EVENT 5: MAFIKA’S KAFIRA NOODLE BOMBS ────────────────────────────
    's16-rigged-noodle-cart': SUNBOUGH_TRAP_SCENES.noodleCart,
    's16-mafika-noodle-bombs': {
      id: 's16-mafika-noodle-bombs',
      type: 'combat',
      victoryFlag: 's16_mafika_noodle_bombs_won',
      allowPostCombatRecovery: true,
      title: 'Event 5 · Coach Mafika’s Nantambu Noodle Bombs',
      location: 'Nantambu Canal-Market Plaza',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.kafiraNoodleAmbush),
      nextNodeId: 's16-nhyra-viper-vines',
    },

    // ── 6. EVENT 6: NHYRA’S POLLEN FOR PAINTINGS ────────────────────────────
    's16-nhyra-viper-vines': {
      id: 's16-nhyra-viper-vines',
      type: 'combat',
      victoryFlag: 's16_nhyra_viper_vines_won',
      allowPostCombatRecovery: true,
      title: 'Event 6 · Lore-Keeper Nhyra’s Pollen for Paintings',
      location: 'Deep Canopy Vine Clearing',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.viperVineHarvest),
      nextNodeId: 's16-iobani-parley',
    },

    // ── 7. PLAZA OF THE CRIMSON GATE: WARDER-CHIEF MPONDA PARLEY ────────────
    's16-iobani-parley': {
      id: 's16-iobani-parley',
      type: 'conversation',
      title: 'Plaza of the Crimson Gate: Warder-Chief Mponda & Koride’s Secret',
      location: 'Highland Rim · Plaza of the Crimson Monoliths',
      backdropUrl: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.url,
      introNarration:
        'At the semester’s close, you march into the misty highlands alongside **Instructor Izenna**, **Master Tahenka**, and the four prankster conversants (**Travino, Nahaja, Blen, and Bura**). Before six towering magnetic red monoliths stand **Warder-Chief Mponda** and four armored **Iobani Wardens**—their spell-blades drawn and eyes cold with old betrayal!',
      startTurnId: 'turn-s16-iobani-1',
      returnNodeId: 's16-iobani-combat',
      nextNodeId: 's16-iobani-combat',
      turns: {
        'turn-s16-iobani-1': {
          id: 'turn-s16-iobani-1',
          speakerName: 'Warder-Chief Mponda',
          speakerRole: 'Commander of the Iobani Gate-Wardens',
          text: '"Magaambya robes upon our sacred highland? Bold—after your Collegium’s own **Instructor Koride** stole the **Caustic Egg** from our sealed vault years ago! Give me one reason not to drive every last scholar back down the mountain!"',
          options: [
            {
              id: 'opt-s16-iobani-gifts',
              label: '[Diplomacy DC 33 with Ten Magic Warriors Relic Gifts] Present the Gorget of the Primal Roar & Essays of the Ten Warriors and swear to cleanse the Cathedral of the Hollow!',
              skill: 'diplomacy',
              dc: 33,
              setsFlag: 's16_iobani_friendly',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Mponda lowers his spell-blade in stunned reverence! Seeing genuine Ten Magic Warriors relics—and hearing you disavow Koride’s theft—he grants full Crimson Plaza access, lets you keep the relics, and seals a pact: purge the **Hollow Maw** cult and **Arch-Lich Dwandor** from the nearby Cathedral, and the Iobani will guard your crossing to Akiton!',
                success:
                  'Warder-Chief Mponda shifts to **Friendly**! He confirms **Koride stole the Caustic Egg** years ago and offers an honorable bargain: clear the **Cathedral of the Hollow** beside the monoliths in exchange for full ritual access to the Crimson Gate!',
                failure:
                  'Old wounds run too deep—Mponda signals his Iobani Wardens to close ranks around the monoliths!',
              },
            },
            {
              id: 'opt-s16-iobani-koride-truth',
              label: '[Sense Motive / Society DC 35] Press Mponda on Koride’s theft of the Caustic Egg while promising Magaambya’s Council will hold her accountable.',
              skill: 'society',
              dc: 35,
              setsFlag: 's16_koride_theft_revealed',
              stayOnTurn: true,
              outcomes: {
                criticalSuccess:
                  'Mponda’s shoulders ease slightly as he lays bare the entire timeline: Koride posed as a peaceful envoy, broke the ward-seal on the Caustic Egg, and vanished back to Nantambu. Now you have rock-solid proof—and a clear diplomatic opening!',
                success:
                  'Mponda confirms every detail of Koride’s heist—flagging the truth permanently for your Magaambya report!',
                failure:
                  'Mponda spits bitterly: "Prove your honor with relics or deeds, not promises!"',
              },
            },
            {
              id: 'opt-s16-iobani-force',
              label: 'Refuse to bow to Mponda’s ultimatum and force your way onto the Crimson Monolith Plaza!',
              concludesConversation: true,
              outcomes: {
                success:
                  'Arcane steel flares across the misty ridge—Warder-Chief Mponda and four Iobani Magi charge!',
              },
            },
          ],
        },
      },
    },

    's16-iobani-combat': {
      id: 's16-iobani-combat',
      type: 'combat',
      victoryFlag: 's16_iobani_combat_won',
      allowPostCombatRecovery: true,
      title: 'Crimson Plaza Stand-Off: Warder-Chief Mponda & Iobani Wardens',
      location: 'Plaza of the Crimson Monoliths',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.iobaniPlazaClash),
      nextNodeId: 's16-debrief',
    },

    // ── 8. SESSION 16 DEBRIEF ───────────────────────────────────────────────
    's16-debrief': {
      id: 's16-debrief',
      type: 'debrief',
      title: 'Session 16 Complete — The Iobani Pact & Cathedral Threshold',
      location: 'Highland Camp · Crimson Monolith Plaza',
      xpAward: 500,
      // 6000 gp for the party of four.
      goldAwardPerPc: 1500,
      reputationAward: 6,
      factionAffected: 'Grand Archive',
      setsFlag: 's16_plaza_pact_sealed',
      baseSummary:
        'Your final Magaambya teaching semester is complete! You weathered nine memorable faculty commissions, flew the Collegium’s prototype airship above Nantambu, mentored four prankster conversants, uncovered **Instructor Koride’s theft of the Caustic Egg**, and stood face-to-face with **Warder-Chief Mponda** beside the humming crimson monoliths.\n\nOnly one obstacle bars the **Crimson Gate**: the towering black-stone **Cathedral of the Hollow**, where **Arch-Lich Dwandor** and the **Hollow Maw** cult poison the highland ley-lines—awaiting your assault in **Session 17**!',
      chronicleSummary:
        'Completed Session 16 (Pranksters, Preparations & the Crimson Plaza): conducted Preparatory Research, resolved the nine-event Magaambya faculty semester, earned Ten Magic Warriors relics, uncovered Koride’s theft of the Caustic Egg from the Iobani Wardens, and secured the pact to cleanse the Cathedral of the Hollow.',
      nextArcTeaser:
        'Next in Chapter 17 (Cathedral of the Hollow & Opening the Gate): Arch-Lich Dwandor’s cathedral stands between you and the Rite of the Crimson Gate.',
    },
  },
};
