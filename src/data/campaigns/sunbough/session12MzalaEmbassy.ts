import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK4_ENCOUNTER_MAP } from './encountersBook4';
import { SUNBOUGH_BOOK4_MAPS, SUNBOUGH_MAPS } from './maps';

/**
 * Book 4, Chapter 1: Words for the Dead — Mzala Diplomatic Embassy (Levels 12 -> 13).
 * Session 12 of Canopy of a Thousand Voices ("Secrets of the Sun-Temple").
 *
 * Covers:
 * - Sunbough departure council with High Sun-Warden Oyambe, Instructor Koride’s Book 3
 *   letters reckoning, and choosing among the 6 Sunbough Faculty Delegates (Asunna, Izenna,
 *   Mafika, Nhyra, Tunde Osei, High Sun-Warden’s Envoy) with distinct diplomatic biases.
 * - Arrival at the Gilded Mouse Inn & the night-one "Welcome Gift" solar-martyr ambush.
 * - Full Mzala Diplomatic Hub: Speaker Kiruka (8-point Gate), Council of Four Pillars,
 *   Guildmaster Mbele Numbari, Sihara & Azeek of the Radiant Pride, Inquisitor-Chief
 *   Temba Safu (Lethal Assassination Favor), Chronicler Wekes, Arch-Cantor Zubar,
 *   Western Necropolis Research, 3-Strike City Law compliance, and Spear-Marshal Workana’s
 *   Exhibition Spar + Combat Ruse planting (plus peaceful kata-demonstration bypass).
 * - Royal Audience before Sol-King Wakena’s Pyramid: 5-Tier Open-Gate Reforms & accepting
 *   "One Last Request" to recover the Tablets of Fire from the Shrine of the Eclipse.
 */
export const SUNBOUGH_SESSION_12_MZALA_EMBASSY: SessionModule = {
  id: 'sunbough-s12-mzala-embassy',
  schemaVersion: 2,
  sessionNumber: 12,
  title: 'Words for the Dead (Mzali Embassy)',
  subtitle: 'Book 4, Chapter 1 · Delegation Biases, 7 Dignitaries, Combat Ruses & Walkena’s Court',
  golarionRegion: 'The Magaambya & The Temple-City of Mzali',
  levelRange: { min: 12, max: 13 },
  advancementXp: 1000,
  downtimeDays: 14,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  ventureCaptain: 'High Sun-Warden Oyambe & Speaker Kiruka',
  summary:
    'Lead a six-teacher Magaambya delegation into the sealed highland Temple-City of Mzali, survive the Gilded Mouse "Welcome Gift" ambush, navigate three-strike city laws and seven rival dignitaries—including Inquisitor-Chief Temba Safu’s chilling favor and Spear-Marshal Workana’s Combat Ruse exhibition spar—before standing beneath the Pyramid of the Deathless Sun-Child to win Child-God Walkena’s historic open-gate reforms.',
  continuityNotes:
    'Launches Book 4 (Secrets of the Temple-City) directly after Session 11’s Jula liberation and Koride’s undated letters. Every dignitary bond, Combat Ruse point, and Temba Safu’s Assassination Favor carries straight into Sessions 13–15!',
  foreshadowingSeeds: [
    {
      id: 'seed-b4-workana-ruse',
      title: 'Spear-Marshal Workana’s Planted Combat Ruses',
      hintText:
        'Workana memorizes every deceptive footwork cadence you show her in Mzali’s courtyard—preparing a devastating tactical reversal when she leads the Golden Siege in Session 15.',
      originSession: 12,
      status: 'seeded',
      triggerFlag: 's12_workana_ruse_set',
    },
    {
      id: 'seed-b4-temba-chit',
      title: 'Inquisitor-Chief Temba Safu’s Black-Wax Scarab Chit',
      hintText:
        'Mzali’s secret police chief quietly loathes Spear-Marshal Workana’s military swagger; snapping his black-wax chit later will silence a rival in an instant.',
      originSession: 12,
      status: 'seeded',
      triggerFlag: 's12_temba_assassination_favor',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s12-delegation-choice',
      question:
        'Six Magaambya faculty scholars walked beside you through Mzali’s golden-dust avenues—each carrying pride, scars, or unexpected kinship with the Temple-City. Which teacher’s perspective surprised you most during negotiations?',
      priority: 15,
      dmNote: 'Highlights the 6-teacher Delegation Bias system.',
    },
    {
      id: 'refl-s12-temba-bargain',
      question:
        'Inquisitor-Chief Temba Safu offered a cold instrument of political murder wrapped in courtesy. If you accepted his black-wax scarab chit—or refused it—where do you draw the line between diplomacy and becoming what Mzali fears?',
      priority: 14,
      dmNote: 'Explores the moral weight of Temba Safu’s Lethal Assassination Favor.',
    },
    {
      id: 'refl-s12-wakena-audience',
      question:
        'Facing an ageless undead child-king who sincerely believes cruelty saved his people from colonial chains forced every word to carry iron weight. What reform mattered most to win from Child-God Walkena?',
      requiresFlag: 's12_wakena_audience_complete',
      priority: 13,
      dmNote: 'Grounds the emotional stakes of Mzali’s Policy Reform Tiers.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's12-workana-parley',
      defaultTargetId: 's12-workana-combat',
      targetNodeId: 's12-mzala-hub',
      requiresFlag: 's12_workana_ruse_set',
      label: 'Outmaneuver Spear-Marshal Workana with a Choreographed Combat-Ruse Kata Exhibition (Full 80 XP Non-Combat Bypass & Ruse Lock)',
      xpReward: 80,
    },
  ],
  startNodeId: 's12-sunbough-departure',
  nodes: {
    // ── 1. SUNBOUGH DEPARTURE & KORIDE LETTERS RECKONING ───────────────────
    's12-sunbough-departure': {
      id: 's12-sunbough-departure',
      type: 'conversation',
      title: 'Envoy’s Charter: Magaambya Council & Koride’s Reckoning',
      location: 'The Magaambya · High Sun-Warden’s Terrace',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      introNarration:
        'Golden afternoon light spills across the living sandstone colonnades of **The Magaambya**. **High Sun-Warden Oyambe** unrolls a crimson-waxed dispatch sealed with a blazing solar disc: **Speaker Kiruka** of the forbidden Temple-City of **Mzali** has invited a Magaambya diplomatic mission for the first time in a century! Standing beside the dispatch table are six seasoned teachers ready to serve as your rotating delegates—**Lore-Keeper Tunde Osei**, **Lore-Keeper Asunna**, **Instructor Izenna Mezitan**, **Coach Mafika**, **Lore-Keeper Nhyra**, and **Instructor Koride**, whose jaw tightens the moment your eyes meet hers.',
      startTurnId: 'turn-s12-depart-1',
      returnNodeId: 's12-welcome-gift-arrival',
      nextNodeId: 's12-welcome-gift-arrival',
      turns: {
        'turn-s12-depart-1': {
          id: 'turn-s12-depart-1',
          speakerName: 'High Sun-Warden Oyambe',
          speakerRole: 'Head of the Magaambya',
          text: '"Mzali’s gates have been barred to riverland scholars since Child-God Walkena burned the foreign governors out generations ago. If our Lore-Speakers win the Temple-City’s trust, centuries of isolation could thaw. Before the wind-barges depart, speak plainly—both about your delegation strategy and any unfinished shadows from Jula."',
          options: [
            {
              id: 'opt-s12-dep-sense-koride',
              label: '[Secret Sense Motive] Watch Instructor Koride’s posture closely as Mzali’s ancient sun-archives are mentioned.',
              dc: 30,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's12_koride_read_departure',
              outcomes: {
                criticalSuccess:
                  'Koride hides a flash of relief that you are leaving campus for months—and an unguarded flicker of longing when Oyambe mentions Mzali’s lost sun-tablets. Whatever she is hiding in her Caustic Egg vault, she fears Mzali’s oldest histories less than she fears your oversight at home.',
                success:
                  'Koride’s composure is practiced, yet her fingers briefly tap the silver vial at her belt whenever the Jula letters are referenced.',
                failure:
                  'Koride folds her arms with cool academic detachment, revealing nothing.',
              },
            },
            {
              id: 'opt-s12-dep-recall-mzala',
              label: '[Secret Society / Religion] Recall Mzali’s three-strike city laws, Child-God Walkena’s history, and the Elder Sun Gods.',
              skill: 'society',
              dc: 29,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's12_mzala_laws_known',
              outcomes: {
                criticalSuccess:
                  'You recall every civic trap: foreign envoys are bound by strict curfew, prohibited from carrying open relics of the Elder Sun Gods, and judged on a harsh Three-Strike Law (Warning -> 100 gp Fine -> Arrest & Expulsion). Even better, you remember **Dajerma**, the forgotten Sun-Mother of Eclipses!',
                success:
                  'You brief the cohort on Mzali’s Three-Strike civic code and the deep hostility toward outside empires—earning nodding approval from Lore-Keeper Asunna.',
                failure:
                  'Beyond Mzali’s fierce reputation for solar zealotry and execution pyres, the finer legal edicts remain rumor until you arrive.',
              },
            },
            {
              id: 'opt-s12-dep-confront-koride',
              label: '[Diplomacy / Intimidation] Confront Koride openly before Oyambe about her undated Book 3 letters so her lab stays sealed while you travel!',
              skill: 'diplomacy',
              dc: 30,
              setsFlag: 's12_embassy_commissioned',
              nextTurnId: 'turn-s12-depart-2',
              outcomes: {
                criticalSuccess:
                  'Oyambe quietly assigns two senior Rain-Scribes to co-sign Koride’s vault log until you return, while Tunde Osei murmurs his thanks for protecting the students without sparking a campus scandal.',
                success:
                  'Koride concedes to shared archival audits while you are abroad, stepping back from the embassy roster so your six trusted delegates travel cleanly.',
                failure:
                  'Koride deflects smoothly with procedural precedent, though Oyambe promises to keep a quiet watch over her laboratory until your embassy returns.',
              },
            },
            {
              id: 'opt-s12-dep-delegate-brief',
              label: '[Society] Hold a warm briefing with all six Faculty Delegates (Asunna, Izenna, Mafika, Nhyra, Tunde) to map their personal biases in Mzali.',
              skill: 'society',
              dc: 28,
              setsFlag: 's12_embassy_commissioned',
              nextTurnId: 'turn-s12-depart-2',
              outcomes: {
                criticalSuccess:
                  'Every teacher shares candid guidance: pair **Asunna** with Guildmaster Mbele, **Nhyra** with Chronicler Wekes, **Tunde** with Arch-Cantor Zubar—and NEVER bring **Mafika** to Spear-Marshal Workana or **Izenna** to Inquisitor-Chief Temba Safu! (Full Delegation Bias briefing logged!)',
                success:
                  'The teachers share key affinities and grudges, giving you a clear edge on the **Sun-Temple & Siege** Campus Hub board.',
                failure:
                  'Everyone pledges loyal service, though you will have to read their personal chemistries with Mzali’s dignitaries firsthand.',
              },
            },
          ],
        },
        'turn-s12-depart-2': {
          id: 'turn-s12-depart-2',
          speakerName: 'Lore-Keeper Tunde Osei',
          speakerRole: 'Senior Delegate & Faculty Mentor',
          text: '"The brass-rigged caravan leaves at sunrise, my friends. Remember: in Mzali, steel wins skirmishes, but patience, humility, and knowing *which* Magaambya teacher steps forward to speak will open gates no battering ram could budge."',
          options: [
            {
              id: 'opt-s12-d2-asunna',
              label: 'Walk beside Lore-Keeper Asunna and prepare ceremonial Scale-Kin trade ledgers for Mzali’s merchant guilds.',
              tone: 'Diplomatic',
              concludesConversation: true,
              outcomes: {
                success:
                  'Asunna smiles warmly, adjusting her turquoise-trimmed shawl. "Guildmaster Mbele respects clean accounts more than flowery speeches. We are ready."',
              },
            },
            {
              id: 'opt-s12-d2-nhyra',
              label: 'Consult Lore-Keeper Nhyra on Mzalian kiln glazes and epic oral histories to honor Chronicler Wekes.',
              tone: 'Scholarly',
              concludesConversation: true,
              outcomes: {
                success:
                  'Nhyra beams, packing three miniature Nantambu river-clay vessels as embassy gifts. "Art opens doors that politics bolts shut!"',
              },
            },
            {
              id: 'opt-s12-d2-izenna',
              label: 'Check in gently with Instructor Izenna Mezitan about her hopes for atonement among Mzali’s ancient ruins.',
              tone: 'Compassionate',
              concludesConversation: true,
              outcomes: {
                success:
                  'Izenna’s wings relax with quiet gratitude. "Thank you for trusting me on this road. Just promise me you’ll keep me out of the secret police’s sight!"',
              },
            },
            {
              id: 'opt-s12-d2-mafika',
              label: 'Spar briefly with Coach Mafika before boarding so your guard stances look razor-sharp entering the Temple-City.',
              tone: 'Resolute',
              concludesConversation: true,
              outcomes: {
                success:
                  'Mafika grins, knocking staves with you. "If Mzali’s spear-marshals want a test of form, we’ll give them a lesson they remember!"',
              },
            },
          ],
        },
      },
    },

    // ── 2. ARRIVAL AT THE GILDED MOUSE & NIGHT-ONE AMBUSH ──────────────────
    's12-welcome-gift-arrival': {
      id: 's12-welcome-gift-arrival',
      type: 'conversation',
      title: 'Gates of Mzali & The Gilded Mouse Inn',
      location: 'Mzali · Foreign Quarter · Circular Guest Dormitory',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.mzalaOverview.url,
      introNarration:
        'Towering ochre sandstone walls crowned with bronze sun-mirrors rise above the red highlands: **Mzali**, the Temple-City of the Deathless Sun-Child! **Speaker Kiruka**—draped in saffron silk and brass sun-beads—greets your delegation with poised restraint and escorts you to the palm-shaded circular guest house of **The Gilded Mouse Inn**. Yet as midnight settles and the six timber shutters creak in the desert breeze, a sharp smell of scorching incense and charred bone drifts beneath the double entryway doors!',
      startTurnId: 'turn-s12-arrival-1',
      returnNodeId: 's12-welcome-gift-combat',
      nextNodeId: 's12-welcome-gift-combat',
      turns: {
        'turn-s12-arrival-1': {
          id: 'turn-s12-arrival-1',
          speakerName: 'Speaker Kiruka (Earlier Evening) & Night Watch Alarm',
          speakerRole: 'Voice of Child-God Walkena',
          text: 'Kiruka’s final warning before dusk still echoes in your ears: *"Not everyone inside these walls welcomes Magaambya’s return. Keep your doors latched after curfew—and remember, breaking Mzali’s peace in public brings a civic Strike."* Suddenly, the brass lock outside snaps with white-hot heat!',
          options: [
            {
              id: 'opt-s12-arr-seek',
              label: '[Secret Seek / Perception] Scan the timber hallway shadows before the doors burst inward to spot how many attackers lurk outside!',
              dc: 30,
              isSecret: true,
              checkAction: 'seek',
              setsFlag: 's12_welcome_ambush_spotted',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'You spot THREE ash-wrapped solar undead crouching along the lantern walkway AND notice golden runes pulsing inside their ribs—they will detonate in blinding solar bursts when felled! Your party wakes fully armed and warned!',
                success:
                  'You catch the metallic scrape of three crouched figures behind the palm screen in time to rouse your sleeping cohort before the door explodes!',
                failure:
                  'The hinges shear off in a flash of blinding golden sparks as three scorched assassins leap into the circular dormitory!',
              },
            },
            {
              id: 'opt-s12-arr-religion',
              label: '[Secret Religion] Identify the scent of solar-embalming resins before steel meets steel.',
              skill: 'religion',
              dc: 30,
              isSecret: true,
              setsFlag: 's12_martyr_weakness_known',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Sun-Touched Martyr undead—bound by zealot sun-curses! Keep vitality healing ready, scatter away from their death-flares, and preserve their brass signets as proof of who sent them!',
                success:
                  'You recognize Mzalian solar-embalmed undead—fast, fearless, and dangerously radiant when destroyed.',
                failure:
                  'Before you can place the ritual perfume, three blazing silhouettes storm over the central dining table!',
              },
            },
            {
              id: 'opt-s12-arr-shield-delegates',
              label: '[Athletics] Barricade the side alcove shielding Tunde Osei and the other faculty delegates so they stay unharmed!',
              skill: 'athletics',
              dc: 29,
              setsFlag: 's12_delegates_protected',
              concludesConversation: true,
              outcomes: {
                success:
                  'You sweep the heavy timber shutters across the faculty wing just as the assassins breach the main circular hall—protecting every Magaambya teacher!',
                failure:
                  'The circular table skids partway across the room as the solar assassins lunge inside—weapons up!',
              },
            },
            {
              id: 'opt-s12-arr-call-ward',
              label: '[Arcana / Occultism] Snap a dampening silence-ward over the circular room so the skirmish stays contained without triggering a Mzali curfew riot!',
              skill: 'arcana',
              dc: 30,
              setsFlag: 's12_quiet_defense',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your dampening glyph muffles the shattering timber—preventing panicking neighbors from reporting a City Law Strike against you!',
                failure:
                  'The ward crackles only halfway before white-gold fire erupts across the entryway—defend the dormitory!',
              },
            },
          ],
        },
      },
    },

    's12-welcome-gift-combat': {
      id: 's12-welcome-gift-combat',
      type: 'combat',
      victoryFlag: 's12_welcome_gift_combat_won',
      title: 'The Gilded Mouse: Welcome Gift Ambush',
      location: 'Mzali · Circular Embassy Dormitory (24×16)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.welcomeGift),
      allowPostCombatRecovery: true,
      nextNodeId: 's12-mzala-hub',
    },

    // ── 3. MZALA DIPLOMATIC HUB (KIRUKA + 7 DIGNITARIES + NECROPOLIS) ──────
    's12-mzala-hub': {
      id: 's12-mzala-hub',
      type: 'hub',
      title: 'Mzali Diplomatic Hub — Seven Dignitaries & Speaker Kiruka',
      location: 'The Temple-City of Mzali · Sun-Mirror Districts',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.mzalaOverview.url,
      restAvailability: 'full',
      narration:
        'Morning sunlight blazes off Mzali’s bronze-capped stepped roofs. With the "Welcome Gift" assassins defeated and their scorched Temple-District signet secured, **Speaker Kiruka** grants your Magaambya delegation escorted passage across Mzali’s wards. Win over **Speaker Kiruka (8 Influence)** and Mzali’s **Seven Dignitaries**—balancing your **6 Faculty Delegates’ Biases**, respecting **Mzali’s Three-Strike City Laws**, planting **Combat Ruses** on **Spear-Marshal Workana**, and weighing **Inquisitor-Chief Temba Safu’s** chilling offer—before marching to **Child-God Walkena’s Pyramid**! *(Tip: Use the **Sun-Temple & Siege** tab on the Campus Hub to roll live Delegate-Biased Influence checks, track your 3-Strike Law meter, and log Necropolis Research!)*',
      maxTimeSegments: 6,
      minTimeSegmentsRequired: 3,
      segmentMinutes: 120,
      climaxNodeId: 's12-wakena-audience',
      climaxLabel: 'Royal Audience at the Pyramid of the Deathless Sun-Child (Child-God Walkena)',
      leads: [
        {
          id: 'lead-s12-kiruka-pillars',
          title: 'Dignitaries 1 & 2 · Speaker Kiruka & The Council of Four Pillars',
          location: 'Mzali · Palace Antechamber & Pillar Pavilion',
          category: 'Conversation',
          description: 'Present the Welcome Gift signet to Kiruka and debate ancestral governance with Dzoni, Gondwa, Onam, and Simbala.',
          targetNodeId: 's12-kiruka-and-pillars',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s12-mbele-wekes',
          title: 'Dignitaries 3 & 4 · Guildmaster Mbele Numbari & Chronicler Wekes',
          location: 'Mzali · Brass Exchange & Kiln-Scroll Hall',
          category: 'Conversation',
          description: 'Lift the -2 trade distrust with Mbele (bring Asunna!) and trade ceramic craft & histories with Wekes (bring Nhyra!).',
          targetNodeId: 's12-mbele-and-wekes',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s12-radiant-pride',
          title: 'Dignitary 5 · The Radiant Pride (Sihara & Azeek Underground)',
          location: 'Mzali · Sun-Shade Cisterns',
          category: 'Investigation',
          description: 'Meet Mzali’s clandestine Elder-Sun resistance in secret without triggering a Three-Strike City Law violation!',
          targetNodeId: 's12-radiant-pride-meet',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s12-temba-zubar',
          title: 'Dignitaries 6 & 7 · Inquisitor-Chief Temba Safu & Arch-Cantor Zubar',
          location: 'Mzali · Hall of Watchful Eyes & Western Necropolis',
          category: 'Conversation',
          description: 'Match wits with Mzali’s secret police chief (unlocking his Lethal Assassination Favor!) and study with Zubar in the Necropolis.',
          targetNodeId: 's12-temba-and-zubar',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s12-workana-exhibition',
          title: 'Dignitary 8 · Spear-Marshal Workana’s Exhibition Spar & Combat Ruse',
          location: 'Mzali · Jackal Guard Barracks Courtyard',
          category: 'Optional Combat',
          description: 'Face Mzali’s Master of Spears before cheering guards—plant deceptive Combat Ruses (or master her kata!) for Session 15.',
          targetNodeId: 's12-workana-parley',
          timeCostSegments: 1,
        },
      ],
    },

    // ── 3A. SPEAKER KIRUKA & COUNCIL OF FOUR PILLARS ───────────────────────
    's12-kiruka-and-pillars': {
      id: 's12-kiruka-and-pillars',
      type: 'conversation',
      title: 'Speaker Kiruka & The Council of Four Pillars',
      location: 'Mzali · Saffron Courtyard & Four-Pillar Pavilion',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.mzalaOverview.url,
      introNarration:
        'Inside the sunlit colonnade beneath four towering basalt statues, **Speaker Kiruka** studies the scorched brass signet recovered from the Gilded Mouse ambush while the four elder counselors of the **Council of Four Pillars**—**Dzoni**, **Gondwa**, **Onam**, and **Simbala**—lean forward with sharp, skeptical eyes.',
      startTurnId: 'turn-s12-kiruka-1',
      returnNodeId: 's12-mzala-hub',
      nextNodeId: 's12-mzala-hub',
      turns: {
        'turn-s12-kiruka-1': {
          id: 'turn-s12-kiruka-1',
          speakerName: 'Speaker Kiruka',
          speakerRole: 'Voice of Child-God Walkena',
          text: '"You survived an unsanctioned strike without burning down the Foreign Quarter—that alone earns you a hearing before the Four Pillars. Tell Dzoni and her colleagues plainly: why should Mzali risk opening its archives to Magaambya?"',
          options: [
            {
              id: 'opt-s12-kir-sense',
              label: '[Secret Sense Motive] Read the silent glances between Kiruka and Pillar-Elder Gondwa.',
              dc: 32,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's12_kiruka_hopes_read',
              outcomes: {
                criticalSuccess:
                  'Kiruka genuinely yearns for Mzali to rejoin the living world without betraying its sovereignty—and Gondwa quietly backs her whenever you frame Magaambya as equal riverland kin rather than foreign patrons!',
                success:
                  'Kiruka wants your delegation to succeed; she is coaching your arguments toward mutual sovereignty rather than charity.',
                failure:
                  'Kiruka’s diplomat mask stays serene and unreadable.',
              },
            },
            {
              id: 'opt-s12-kir-diplomacy',
              label: '[Diplomacy] Frame Magaambya and Mzali as twin riverland guardians who both survived outside empires—proposing equal scholar-exchanges.',
              skill: 'diplomacy',
              dc: 32,
              setsFlag: 's12_kiruka_impressed',
              nextTurnId: 'turn-s12-kiruka-2',
              outcomes: {
                criticalSuccess:
                  'Dzoni strikes her cedar staff once in approval and Kiruka’s eyes shine: "Now THAT is speech worthy of the Pyramid!" (+2 Influence momentum with Kiruka & the Four Pillars!)',
                success:
                  'Gondwa and Onam exchange pleased nods; Kiruka records your formal endorsement toward Walkena’s Audience Gate.',
                failure:
                  'Simbala scoffs that sweet phrases cost nothing, though Kiruka smoothly keeps the debate moving.',
              },
            },
            {
              id: 'opt-s12-kir-religion',
              label: '[Religion] Show respectful reverence for Mzali’s ancestral dead while carefully respecting the legal ban on naming the Elder Sun Gods aloud.',
              skill: 'religion',
              dc: 30,
              setsFlag: 's12_pillars_honored',
              nextTurnId: 'turn-s12-kiruka-2',
              outcomes: {
                criticalSuccess:
                  'All four Pillar-Elders bow deeply—honoring the ancestors without breaking Mzali’s orthodoxy earns profound respect across the court!',
                success:
                  'Your careful liturgical tact reassures the Four Pillars that Magaambya scholars respect local taboos.',
                failure:
                  'A slight slip in archaic phrasing draws a stern frown from Dzoni, though Kiruka smoothly steers past a Law Strike.',
              },
            },
            {
              id: 'opt-s12-kir-evidence',
              label: '[Society] Hand over the Welcome Gift assassins’ brass signet privately to Kiruka so she can purge the hardline saboteur quietly.',
              skill: 'society',
              dc: 30,
              setsFlag: 's12_signet_given_kiruka',
              nextTurnId: 'turn-s12-kiruka-2',
              outcomes: {
                success:
                  'Kiruka pockets the scorched signet with quiet gratitude—protecting Mzali’s face in public earns deep personal loyalty from the Voice of Walkena!',
                failure:
                  'Kiruka accepts the evidence coolly, promising a quiet inquiry once your delegation proves its good faith.',
              },
            },
          ],
        },
        'turn-s12-kiruka-2': {
          id: 'turn-s12-kiruka-2',
          speakerName: 'Pillar-Elder Dzoni',
          speakerRole: 'Speaker of the Council of Four Pillars',
          text: '"Fine words, Magaambya envoys. Still, our trade houses, chroniclers, watch-marshals, and priests all hold a voice before the Pyramid opens. How will you prove Magaambya honors Mzali’s laws?"',
          options: [
            {
              id: 'opt-s12-k2-oath',
              label: 'Swear openly to obey Mzali’s Three-Strike civic edicts and submit every research draft to the Four Pillars.',
              tone: 'Honorable',
              concludesConversation: true,
              outcomes: {
                success:
                  'Kiruka seals your escort writ with gold dust—granting safe passage to the Brass Exchange, Kiln-Scroll Hall, and Western Necropolis!',
              },
            },
            {
              id: 'opt-s12-k2-necropolis',
              label: 'Request scholarly entry to the Western Necropolis once Kiruka’s trust reaches 5+ Influence.',
              tone: 'Scholarly',
              concludesConversation: true,
              outcomes: {
                success:
                  'Gondwa nods approvingly. "Earn Kiruka’s fifth seal and Arch-Cantor Zubar will unlock the stone crypts—just mind your footing among the ancestors."',
              },
            },
            {
              id: 'opt-s12-k2-merchants',
              label: 'Ask for an introduction to Guildmaster Mbele Numbari to clear up trade rumors first.',
              tone: 'Pragmatic',
              concludesConversation: true,
              outcomes: {
                success:
                  'Kiruka smiles knowingly. "Bring Lore-Keeper Asunna when you visit Mbele—he respects Scale-Kin clarity far more than court flattery."',
              },
            },
            {
              id: 'opt-s12-k2-reforms',
              label: 'Present a draft four-point treaty outline proposing open gates, free travel, and shared medical magic.',
              tone: 'Visionary',
              concludesConversation: true,
              outcomes: {
                success:
                  'Kiruka tucks the parchment inside her saffron sash. "Win the city’s voices, and I will place this draft before Child-God Walkena myself."',
              },
            },
          ],
        },
      },
    },

    // ── 3B. GUILDMASTER MBELE NUMBARI & CHRONICLER WEKES ───────────────────
    's12-mbele-and-wekes': {
      id: 's12-mbele-and-wekes',
      type: 'conversation',
      title: 'Brass Exchange & Kiln-Scroll Hall: Mbele Numbari & Chronicler Wekes',
      location: 'Mzali · Merchant Arcade & Ceramic Archives',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.mzalaOverview.url,
      introNarration:
        'First you step beneath the gilded scales of **Guildmaster Mbele Numbari’s** bustling exchange—where wary traders whisper that Magaambya meddling will crash Mzali’s spice tariffs—before crossing the mosaic square into **Chronicler Wekes’s** sunlit pottery-and-parchment gallery, fragrant with wet clay and cedar ink.',
      startTurnId: 'turn-s12-mw-1',
      returnNodeId: 's12-mzala-hub',
      nextNodeId: 's12-mzala-hub',
      turns: {
        'turn-s12-mw-1': {
          id: 'turn-s12-mw-1',
          speakerName: 'Guildmaster Mbele Numbari',
          speakerRole: 'Master of the Mzali Merchant Guilds',
          text: '"Every time outsiders talk about *friendship*, my caravans bleed silver! Give me one honest reason why opening Mzali’s north road to Nantambu and Magaambya won’t beggar my artisans—or pay double tariff on your own lodgings!"',
          options: [
            {
              id: 'opt-s12-mw-asunna',
              label: '[Diplomacy / Asunna Synergy] Step forward with Lore-Keeper Asunna and lay out transparent Nantambu river-tariff reciprocities!',
              skill: 'diplomacy',
              dc: 31,
              setsFlag: 's12_mbele_won_over',
              nextTurnId: 'turn-s12-mw-2',
              outcomes: {
                criticalSuccess:
                  'Mbele bursts into booming laughter, clapping Asunna on the shoulder! He lifts his -2 merchant whisper penalty across Mzali AND sends a glowing letter directly to Speaker Kiruka!',
                success:
                  'Mbele’s ledger quill pauses, then scratches an approving counter-offer—lifting the guild’s hostility toward your embassy!',
                failure:
                  'Mbele grumbles skeptically, though Asunna’s calm composure shields you from offending the guild council.',
              },
            },
            {
              id: 'opt-s12-mw-mercantile',
              label: '[Crafting / Society] Audit Mbele’s glass-and-incense ledgers on the spot to spot an untapped export route to Jula and Kiutu!',
              skill: 'crafting',
              dc: 29,
              setsFlag: 's12_mbele_won_over',
              nextTurnId: 'turn-s12-mw-2',
              outcomes: {
                criticalSuccess:
                  'Mbele’s eyebrows shoot skyward at your fresh post-Book 3 port figures from liberated Jula! He declares your embassy Honorary Trade Partners on the spot!',
                success:
                  'Real figures from your own Book 3 coastal travels win Mbele’s gruff respect.',
                failure:
                  'Mbele dismisses your estimates as optimistic, demanding further proof from the chroniclers.',
              },
            },
            {
              id: 'opt-s12-mw-sense',
              label: '[Secret Sense Motive] Gauge whether Mbele secretly fears Inquisitor-Chief Temba Safu’s tax-spies more than Magaambya.',
              dc: 28,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's12_mbele_fear_read',
              outcomes: {
                criticalSuccess:
                  'Bullseye! Mbele doesn’t hate trade—he fears Temba Safu seizing any caravan tied to foreigners unless Walkena himself stamps the charter!',
                success:
                  'You spot Mbele glancing nervously toward the street corners whenever royal decrees are mentioned.',
                failure:
                  'Mbele’s bluster hides his private worries well.',
              },
            },
            {
              id: 'opt-s12-mw-gift',
              label: '[Society] Present Nantambu spice-seal samples and promise Mzalian factors first trading stalls on Magaambya’s Welcome Walk.',
              skill: 'society',
              dc: 29,
              nextTurnId: 'turn-s12-mw-2',
              outcomes: {
                success:
                  'Mbele sniffs the rare river-saffron approvingly and softens his tone considerably.',
                failure:
                  'Mbele sets the gift aside with a shrewd grunt—"Nice perfume, thin profit."',
              },
            },
          ],
        },
        'turn-s12-mw-2': {
          id: 'turn-s12-mw-2',
          speakerName: 'Chronicler Wekes',
          speakerRole: 'Keeper of Kiln-Scrolls & City Histories',
          text: '"Ah, welcome, Magaambya scholars! Mbele counts coin, but I count memory—fired into clay where no censor’s torch can burn it. Tell me: what story of the riverlands deserves a place beside Mzali’s glazed histories?"',
          options: [
            {
              id: 'opt-s12-wekes-nhyra',
              label: '[Performance / Nhyra Synergy] Invite Lore-Keeper Nhyra forward to demonstrate Nantambu river-clay glazes while reciting Magaambya’s founding verses!',
              skill: 'performance',
              dc: 29,
              setsFlag: 's12_wekes_won_over',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Wekes practically glows with delight! Together with Nhyra, you uncover a hidden kiln-tile depicting **Dajerma’s eclipsed sun** and a forgotten hill shrine outside the walls (**Mzali-Jimbua**)!',
                success:
                  'Wekes eagerly exchanges historical notes, pointing out subtle gaps in the official royal annals regarding the Elder Sun Gods.',
                failure:
                  'Wekes smiles politely at your recital, though Nhyra keeps the tea conversation warm.',
              },
            },
            {
              id: 'opt-s12-wekes-recall',
              label: '[Secret Arcana / Religion] Examine the hairline glaze cracks on Wekes’s oldest display amphora for concealed Elder-Sun iconography!',
              skill: 'religion',
              dc: 30,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's12_eclipse_amphora_clue',
              outcomes: {
                criticalSuccess:
                  'Hidden inside the amphora’s rim are two interlocking keys—a crescent **Twilight Lantern** and a golden **Midday Lantern**—matching the sealed shrine Walkena will soon ask you to brave!',
                success:
                  'You spot pre-Walkena solar eclipse motifs fired discreetly under the inner lip of the vessel.',
                failure:
                  'The glaze appears purely decorative to a brief glance.',
              },
            },
            {
              id: 'opt-s12-wekes-crafting',
              label: '[Crafting] Help Wekes restore a fractured pre-isolation relief plaque using clean Magaambya masonry-binding magic.',
              skill: 'crafting',
              dc: 34,
              setsFlag: 's12_wekes_won_over',
              concludesConversation: true,
              outcomes: {
                success:
                  'The sandstone seams vanish seamlessly! Wekes clasps your hands and promises to endorse your delegation before the Four Pillars!',
                failure:
                  'The mend holds sturdily, earning Wekes’s courteous nod.',
              },
            },
            {
              id: 'opt-s12-wekes-story',
              label: '[Diplomacy] Share the honest tale of freeing Jula and awakening Cloud Dragon Ixama’s ancient treaty.',
              skill: 'diplomacy',
              dc: 36,
              setsFlag: 's12_wekes_won_over',
              concludesConversation: true,
              outcomes: {
                success:
                  'Wekes inscribes your chronicle onto fresh red clay, deeply moved by Magaambya’s reverence for old treaties.',
                failure:
                  'Wekes listens thoughtfully, asking sharper questions about whether treaties ever outlast kings.',
              },
            },
          ],
        },
      },
    },

    // ── 3C. THE RADIANT PRIDE UNDERGROUND (SIHARA & AZEEK) ─────────────────
    's12-radiant-pride-meet': {
      id: 's12-radiant-pride-meet',
      type: 'conversation',
      title: 'Sun-Shade Cisterns: Sihara & Azeek of the Radiant Pride',
      location: 'Mzali · Hidden Subterranean Cistern',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.mzalaOverview.url,
      introNarration:
        'A folded brass lion-pin slipped beneath your tea-tray leads you—past twilight Jackal Guard patrols—into a cool vaulted water-cistern carved beneath the spice market. Two masked resistance leaders step from the lantern shadows: fierce **Sihara** and her watchful lieutenant **Azeek** of **The Radiant Pride**, sworn to restore the outlawed Elder Sun Gods and topple Walkena’s tyranny.',
      startTurnId: 'turn-s12-pride-1',
      returnNodeId: 's12-mzala-hub',
      nextNodeId: 's12-mzala-hub',
      turns: {
        'turn-s12-pride-1': {
          id: 'turn-s12-pride-1',
          speakerName: 'Sihara of the Radiant Pride',
          speakerRole: 'Clandestine Resistance Commander',
          text: '"Careful, Magaambya teachers—if Temba Safu’s crows followed your boots down here, you earn a Law Strike and we earn the pyre. Tell me why we shouldn’t view your polite diplomacy with Walkena as legitimizing a tyrant!"',
          options: [
            {
              id: 'opt-s12-pride-stealth',
              label: '[Secret Stealth / Perception] Double-check the cistern grating to confirm no Temba Safu watcher trailed your cloak!',
              skill: 'stealth',
              dc: 30,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's12_pride_meet_clean',
              outcomes: {
                criticalSuccess:
                  'Clean as dry sand—you even spotted and rerouted a street urchin informer two alleys back, deeply impressing Azeek!',
                success:
                  'The cistern rim is clear; your clandestine meeting avoids any Three-Strike City Law heat.',
                failure:
                  'You hear distant sandals overhead—keep voices low and depart via the laundry culvert!',
              },
            },
            {
              id: 'opt-s12-pride-diplomacy',
              label: '[Diplomacy] Argue that open gates and Magaambya cultural ties weaken Walkena’s isolation far more safely than bloody street riots.',
              skill: 'diplomacy',
              dc: 33,
              setsFlag: 's12_radiant_pride_allied',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Sihara exhales slowly and lowers her curved dagger. "Open gates let our children breathe again. We’ll hold back our lethal raids while you work—AND remember my lieutenant **Sewel** if Walkena sends you to **Mzali-Jimbua**!"',
                success:
                  'Sihara agrees to a cautious truce and hands you a hidden password for Rebel Lieutenant **Sewel** in Session 13!',
                failure:
                  'Azeek bristles at incrementalism, though Sihara grants you safe passage out of the cisterns.',
              },
            },
            {
              id: 'opt-s12-pride-religion',
              label: '[Religion] Speak reverently of the Elder Sun Gods—including lost Dajerma—proving Magaambya preserves the faiths Walkena tried to erase.',
              skill: 'religion',
              dc: 31,
              setsFlag: 's12_radiant_pride_allied',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Tears glint behind Sihara’s brass mask! She gifts you her secret Radiant Pride signet so Rebel Lieutenant **Sewel** will greet you as kin inside the **Shrine of the Eclipse**!',
                success:
                  'Your genuine reverence wins the Radiant Pride’s quiet backing and Sewel’s safe-house sign!',
                failure:
                  'Sihara nods stiffly—"Words are easy in the dark; prove it when the Sun-Child tests you."',
              },
            },
            {
              id: 'opt-s12-pride-deception',
              label: '[Deception] Claim your embassy is strictly a cover to gather intelligence inside the Pyramid, fishing for their secret maps.',
              skill: 'deception',
              dc: 35,
              concludesConversation: true,
              outcomes: {
                success:
                  'Azeek buys the cover and sketches a quick charcoal route to the old hilltop ruins of Mzali-Jimbua before ushering you back to the street.',
                failure:
                  'Sihara sees right through the bravado and cuts the meeting short—"Don’t lie to people who risk the flame every night."',
              },
            },
          ],
        },
      },
    },

    // ── 3D. INQUISITOR-CHIEF TEMBA SAFU & ARCH-CANTOR ZUBAR ────────────────
    's12-temba-and-zubar': {
      id: 's12-temba-and-zubar',
      type: 'conversation',
      title: 'Hall of Watchful Eyes & Western Necropolis: Temba Safu & Zubar',
      location: 'Mzali · Secret Police Chancery & Stone Crypts',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.mzalaOverview.url,
      introNarration:
        'A stark obsidian desk separates you from **Inquisitor-Chief Temba Safu**, head of Mzali’s secret police, whose unblinking stare misses nothing. Afterward, fragrant myrrh leads you west into the cool marble silence of the **Western Necropolis**, where serene **Arch-Cantor Zubar** tends lamps beside centuries of Mzalian dead.',
      startTurnId: 'turn-s12-tz-1',
      returnNodeId: 's12-mzala-hub',
      nextNodeId: 's12-mzala-hub',
      turns: {
        'turn-s12-tz-1': {
          id: 'turn-s12-tz-1',
          speakerName: 'Inquisitor-Chief Temba Safu',
          speakerRole: 'Chief of Mzali’s Secret Police',
          text: '"Spare me your academy sermons, Lore-Speakers. I keep Mzali stable by trimming loose blades before they cut the throne—including loud military peacocks like Spear-Marshal Workana. Prove you understand how power actually works, and we might find... mutual utility."',
          options: [
            {
              id: 'opt-s12-tz-sense',
              label: '[Secret Sense Motive] Probe the cold bitterness behind Temba Safu’s mention of Spear-Marshal Workana.',
              dc: 38,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's12_temba_rivalry_known',
              outcomes: {
                criticalSuccess:
                  'Temba Safu views Workana as an unstable rival for Walkena’s ear—if you win Temba’s highest respect (8 Influence), he will slip you a **Black-Wax Scarab Chit**: a single lethal **Assassination Favor** capable of eliminating Workana silently in Session 15!',
                success:
                  'Temba Safu genuinely loathes Workana and respects cold, unsentimental competence above moral lectures.',
                failure:
                  'Temba Safu’s obsidian stare gives nothing away.',
              },
            },
            {
              id: 'opt-s12-tz-realpolitik',
              label: '[Intimidation / Society] Speak crisp realpolitik—demonstrate how an orderly Magaambya treaty strengthens Mzali’s intelligence reach, earning Temba’s Black-Wax Favor!',
              skill: 'intimidation',
              dc: 38,
              setsFlag: 's12_temba_assassination_favor',
              nextTurnId: 'turn-s12-tz-2',
              outcomes: {
                criticalSuccess:
                  'A razor-thin smile touches Temba Safu’s lips. He slides a **Black-Wax Scarab Chit** across the obsidian desk: *"Snap this when an inconvenient spear blocks your road—once, and never speak my name."* (**Assassination Favor unlocked for Session 15!**)',
                success:
                  'Temba Safu nods once in cold respect, entrusting you with his sealed **Black-Wax Scarab Chit** for a single lethal favor if you ever choose to spend it.',
                failure:
                  'Temba Safu taps his nails dismissively—"Adequate caution, little bite"—though he signs your clearance pass.',
              },
            },
            {
              id: 'opt-s12-tz-refuse-clean',
              label: '[Diplomacy] Keep firm Magaambya principles—refuse secret assassinations politely while pledging zero espionage against Mzali’s citizens.',
              skill: 'diplomacy',
              dc: 36,
              setsFlag: 's12_temba_clean_boundaries',
              nextTurnId: 'turn-s12-tz-2',
              outcomes: {
                success:
                  'Temba Safu tilts his head with dry amusement. "Predictable saints are at least easy to forecast. You may pass cleanly."',
                failure:
                  'Temba Safu warns coolly that his watchers will count every curfew minute you spend outside the Gilded Mouse.',
              },
            },
            {
              id: 'opt-s12-tz-izenna-shield',
              label: '[Deception] Keep Instructor Izenna Mezitan completely out of the chancery and smoothly redirect Temba’s questions about Magaambya’s archaeology team.',
              skill: 'deception',
              dc: 38,
              nextTurnId: 'turn-s12-tz-2',
              outcomes: {
                success:
                  'Temba never links Izenna’s past excavations to your mission—preserving your delegation’s standing cleanly!',
                failure:
                  'Temba raises a sharp brow at your evasive phrasing, filing a thick crimson folder on your faculty.',
              },
            },
          ],
        },
        'turn-s12-tz-2': {
          id: 'turn-s12-tz-2',
          speakerName: 'Arch-Cantor Zubar',
          speakerRole: 'Guardian of the Western Necropolis',
          text: '"Peace be upon your footsteps, teachers of Magaambya. The dead of Mzali remember far longer than the living—and Lore-Keeper Tunde Osei’s voice carries rare gentleness among our tombs. What brings you beneath the silent lanterns?"',
          options: [
            {
              id: 'opt-s12-zubar-tunde',
              label: '[Religion / Tunde Synergy] Walk beside Lore-Keeper Tunde Osei to chant a reverent Magaambya remembrance hymn for Mzali’s fallen defenders!',
              skill: 'religion',
              dc: 35,
              setsFlag: 's12_zubar_won_over',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Arch-Cantor Zubar bows with glistening eyes, welcoming your cohort to conduct **Western Necropolis Practical Research** without fear of tomb wards (+2 Influence momentum!)',
                success:
                  'Zubar warmly opens the outer funerary cloisters to your scholars and endorses your character to Speaker Kiruka.',
                failure:
                  'Zubar accepts the gesture kindly, reminding you never to disturb a sealed sarcophagus.',
              },
            },
            {
              id: 'opt-s12-zubar-research',
              label: '[Occultism / Society] Inspect the oldest tomb inscriptions for clues about the lost Tablets of Fire and the golden jungle city.',
              skill: 'occultism',
              dc: 30,
              setsFlag: 's12_necropolis_clues_found',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Between funerary verses you decipher references to a hidden sanctuary called **Osibu** beyond the Howling Canopy—and warn Zubar before a fragile ward cracks! (Avoids Necropolis ban!)',
                success:
                  'You copy clean rubbings confirming that ancient Mzalian priests hid relics beneath the hills of Mzali-Jimbua.',
                failure:
                  'Dusty glyphs blur together; you wisely step back before offending the tomb-keepers.',
              },
            },
            {
              id: 'opt-s12-zubar-medicine',
              label: '[Medicine / Crafting] Offer Magaambya preservative oils to repair damp-damaged funeral shrouds in the lower crypt.',
              skill: 'medicine',
              dc: 35,
              setsFlag: 's12_zubar_won_over',
              concludesConversation: true,
              outcomes: {
                success:
                  'Zubar praises your practical care for the ancestors—turning the Necropolis priesthood into vocal advocates for your embassy!',
                failure:
                  'Zubar thanks you politely, applying the oils himself with practiced precision.',
              },
            },
            {
              id: 'opt-s12-zubar-ask-wakena',
              label: '[Secret Sense Motive] Gently ask Zubar how Child-God Walkena’s mind endures across endless centuries of undeath.',
              dc: 37,
              isSecret: true,
              checkAction: 'sense-motive',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Zubar whispers sorrowfully: *"He is still the terrified child who saw conquerors burn his parents—never mock his age, speak to his duty as protector, and he WILL listen!"*',
                success:
                  'Zubar cautions you that pride and fear for Mzali’s survival guide every decree Walkena speaks.',
                failure:
                  'Zubar folds his hands silently—"The Sol-King’s burden belongs to the sun alone."',
              },
            },
          ],
        },
      },
    },

    // ── 3E. SPEAR-MARSHAL WORKANA PARLEY & EXHIBITION SPAR (COMBAT RUSE) ───
    's12-workana-parley': {
      id: 's12-workana-parley',
      type: 'conversation',
      title: 'Jackal Guard Barracks: Spear-Marshal Workana’s Challenge',
      location: 'Mzali · Sun-Chalked Barracks Ring',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.welcomeGift.url,
      introNarration:
        'A ring of bronze-armored **Jackal Guards** parts with rhythmic spear-stamps as **Spear-Marshal Workana**—towering, scar-crowned Master of Spears—twirls her flaming golden-bladed spear in one palm. Officer wager boards clack rapidly behind her as she grins toward your cohort.',
      startTurnId: 'turn-s12-workana-1',
      returnNodeId: 's12-workana-combat',
      nextNodeId: 's12-workana-combat',
      turns: {
        'turn-s12-workana-1': {
          id: 'turn-s12-workana-1',
          speakerName: 'Spear-Marshal Workana',
          speakerRole: 'Master of Spears · Mzali Army Commander',
          text: '"Words are cheap, Magaambya scholars! Step inside my chalk circle for a nonlethal exhibition bout! Show my soldiers how riverland Lore-Speakers hold a line—and if you’re bold enough, put gold on the barracks wager board!"',
          options: [
            {
              id: 'opt-s12-work-sense',
              label: '[Secret Sense Motive] Study Workana’s spear-grip and eye-line—spot whether she is secretly cataloging your party’s fighting habits!',
              dc: 30,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's12_workana_study_spotted',
              outcomes: {
                criticalSuccess:
                  'She IS! Every strike she blocks is a scouting drill in case Mzali ever marches against you! By telegraphing *deliberately fake tells* (**Combat Ruse Points**), you can make her counter the wrong openings in Session 15—inflicting **Clumsy & Enfeebled 1–4** when it counts!',
                success:
                  'Workana is studying your stances like a military dossier—fighting with clever feints could turn her own preparation against her later!',
                failure:
                  'Workana looks simply eager for a loud public spectacle in front of her troops.',
              },
            },
            {
              id: 'opt-s12-work-kata-ruse',
              label: '[Deception / Warfare] Plant a Master Combat Ruse via a dazzling choreographed kata-exhibition—convincing Workana of fake weaknesses without risking real bruises! (Peaceful Bypass)',
              skill: 'deception',
              dc: 37,
              setsFlag: 's12_workana_ruse_set',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Workana’s eyes narrow with triumphant certainty as she "memorizes" your bogus guard-flaws—handing you a roaring barracks ovation, a 2,500 gp wager purse, AND locking devastating **Combat Ruses** against her for Session 15! (Full 80 XP Non-Combat Bypass!)',
                success:
                  'Your deceptive kata-form hooks Workana completely—she salutes you as worthy rivals while recording completely false counter-notes for Session 15! (Full 80 XP Non-Combat Bypass!)',
                failure:
                  'Workana laughs sharply—"Pretty dancing, now let’s test it with real timber and iron!" Step into the ring!',
              },
            },
            {
              id: 'opt-s12-work-enter-ruse',
              label: '[Deception] Accept the live exhibition spar AND agree privately to weave subtle Combat Ruses into every exchange!',
              skill: 'deception',
              dc: 37,
              setsFlag: 's12_workana_ruse_planted_combat',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your cohort steps into the chalk ring with quiet winks—ready to bank Combat Ruse points throughout the live bout!',
                failure:
                  'Workana grins fiercely and spins her exhibition spear—the crowd erupts as the bout begins!',
              },
            },
            {
              id: 'opt-s12-work-honor-spar',
              label: '[Athletics] Accept Workana’s challenge cleanly with full martial honor (keeping Coach Mafika back from the sideline so tempers stay cool).',
              skill: 'athletics',
              dc: 35,
              concludesConversation: true,
              outcomes: {
                success:
                  'Workana stamps her spear butt in respect as the Jackal Guards cheer—begin the exhibition bout!',
                failure:
                  'The barracks drums hammer a brisk cadence as Workana lunges into opening stance!',
              },
            },
          ],
        },
      },
    },

    's12-workana-combat': {
      id: 's12-workana-combat',
      type: 'combat',
      victoryFlag: 's12_workana_combat_won',
      title: 'Spear-Marshal Workana’s Exhibition Spar',
      location: 'Mzali · Jackal Guard Courtyard Ring (24×16)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.workanaChallenge),
      allowPostCombatRecovery: true,
      nextNodeId: 's12-mzala-hub',
    },

    // ── 4. ROYAL AUDIENCE WITH SOL-KING WAKENA ─────────────────────────────
    's12-wakena-audience': {
      id: 's12-wakena-audience',
      type: 'conversation',
      title: 'Pyramid of the Deathless Sun-Child: Audience with Child-God Walkena',
      location: 'Mzali · Throne Hall of Burning Gold',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.mzalaOverview.url,
      introNarration:
        'Great bronze doors groan open atop the terraced **Pyramid of the Deathless Sun-Child**. Heat shimmers like desert noon across the obsidian floor. Seated upon a towering sun-disc throne sits **Child-God Walkena**—small in frame as a ten-year-old child, wrapped in antique golden funerary linen, eyes burning like twin molten suns. **Speaker Kiruka** kneels cleanly beside the dais as your accumulated **Mzali Influence** (42–64+ across the 5 Policy Reform Tiers!) echoes in the testimonies of the city’s dignitaries.',
      startTurnId: 'turn-s12-wakena-1',
      returnNodeId: 's12-debrief',
      nextNodeId: 's12-debrief',
      turns: {
        'turn-s12-wakena-1': {
          id: 'turn-s12-wakena-1',
          speakerName: 'Child-God Walkena',
          speakerRole: 'Undead Child God-King of Mzali',
          text: '"Speaker Kiruka tells me Magaambya’s teachers walked my city without stealing, without kneeling to foreign crowns, and without breaking my peace. Speak, then, Lore-Speakers—what reform do you dare ask of the Sun-Child, and what will you give Mzali in return?"',
          options: [
            {
              id: 'opt-s12-wak-sense',
              label: '[Secret Sense Motive] Look past the blazing divine aura into the solitary, fiercely protective child behind the throne.',
              dc: 32,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's12_wakena_heart_read',
              outcomes: {
                criticalSuccess:
                  'Walkena truly loves Mzali in his fierce, terrifying way—and he is testing whether your courage matches your eloquence. He already plans to ask for **One Last Request**: retrieving the ancient **Tablets of Fire** from the ruined **Shrine of the Eclipse**!',
                success:
                  'Walkena listens far more closely when you speak of safeguarding Mzali’s independence rather than lecturing him on mercy.',
                failure:
                  'The scorching glare from the golden throne makes reading his expression nearly impossible.',
              },
            },
            {
              id: 'opt-s12-wak-reforms',
              label: '[Diplomacy] Present the dignitaries’ combined endorsements to seal Open-Gate Reforms, Merchant Freedom, and Magaambya Scholarly Exchange!',
              skill: 'diplomacy',
              dc: 31,
              setsFlag: 's12_wakena_audience_complete',
              nextTurnId: 'turn-s12-wakena-2',
              outcomes: {
                criticalSuccess:
                  'Even Walkena’s burning eyes widen slightly at the breadth of Mzalian voices backing you! He decrees provisional open-gate treaties—awaiting only **One Last Request** to make them permanent law!',
                success:
                  'Walkena nods solemnly, acknowledging the council’s support and declaring your reforms approved pending one final proof of loyalty.',
                failure:
                  'Walkena’s voice cracks like dry thunder—"Words bend like reeds; deeds endure like stone"—yet Kiruka ensures your reform charter stays on the table.',
              },
            },
            {
              id: 'opt-s12-wak-history',
              label: '[Society / Religion] Honor Mzali’s victory over colonial empires and pledge Magaambya’s ancient protection as free riverland equals.',
              skill: 'society',
              dc: 30,
              setsFlag: 's12_wakena_audience_complete',
              nextTurnId: 'turn-s12-wakena-2',
              outcomes: {
                success:
                  'Walkena leans forward upon the sun-throne, visibly moved that Magaambya remembers Mzali’s liberation without patronizing it.',
                failure:
                  'Walkena murmurs that even allies grow greedy across centuries—yet he agrees to test your honor.',
              },
            },
            {
              id: 'opt-s12-wak-resolute',
              label: '[Intimidation / Will] Meet the Sol-King’s scorching gaze without flinching, reminding him that isolation slowly starves even the brightest flame.',
              skill: 'intimidation',
              dc: 32,
              setsFlag: 's12_wakena_audience_complete',
              nextTurnId: 'turn-s12-wakena-2',
              outcomes: {
                criticalSuccess:
                  'A stunned hush falls across the Pyramid—and then Walkena laughs, a ringing echo of brass chimes! "At last, envoys who do not melt before the sun!"',
                success:
                  'Walkena respects your steel spine, gesturing for Speaker Kiruka to bring forth his sealed royal commission.',
                failure:
                  'Blinding heat flares across the floor—Speaker Kiruka quickly bows to ease the tension as Walkena names his final trial.',
              },
            },
          ],
        },
        'turn-s12-wakena-2': {
          id: 'turn-s12-wakena-2',
          speakerName: 'Child-God Walkena',
          speakerRole: 'Undead Child God-King of Mzali',
          text: '"One last request, Lore-Speakers—and your reforms become law across Mzali! Beyond the hills lies the old decoy ruin of **Mzali-Jimbua**, hiding the sealed **Shrine of the Eclipse**. Retrieve my four stolen **Tablets of Fire** from its lowest vault, and the gates of Mzali open to Magaambya forever!"',
          options: [
            {
              id: 'opt-s12-w2-accept-clean',
              label: 'Accept Child-God Walkena’s Royal Commission with dignity and swear to bring back the four Tablets of Fire.',
              tone: 'Honorable',
              concludesConversation: true,
              outcomes: {
                success:
                  'Speaker Kiruka exhales in triumphant relief and hands you the hill-road pass toward **Mzali-Jimbua**—setting the stage for Session 13!',
              },
            },
            {
              id: 'opt-s12-w2-ask-eclipse',
              label: 'Ask carefully why the ruined hilltop temple is known in whispered annals as the Shrine of the Eclipse.',
              tone: 'Curious',
              concludesConversation: true,
              outcomes: {
                success:
                  'Walkena’s eyes narrow into golden slits: *"Old superstitions of a buried sun-spirit. Bring me the Tablets—leave the shadows sealed!"* (A chilling hint for Session 13!)',
              },
            },
            {
              id: 'opt-s12-w2-protect-delegates',
              label: 'Ensure Speaker Kiruka guarantees safe royal sanctuary at the Gilded Mouse for all six Magaambya teachers while you travel.',
              tone: 'Protective',
              concludesConversation: true,
              outcomes: {
                success:
                  'Walkena stamps the royal sun-seal personally—guaranteeing your faculty’s safety until you return from the hills.',
              },
            },
            {
              id: 'opt-s12-w2-pledge-truth',
              label: 'Lock eyes with Speaker Kiruka and vow to return with both the Tablets and the unbroken truth of Mzali’s past.',
              tone: 'Resolute',
              concludesConversation: true,
              outcomes: {
                success:
                  'Kiruka whispers softly as the bronze doors close behind you: *"May the true sun light your lanterns, friends of Magaambya."*',
              },
            },
          ],
        },
      },
    },

    // ── 5. SESSION 12 DEBRIEF (LEVEL 12 -> 13) ─────────────────────────────
    's12-debrief': {
      id: 's12-debrief',
      type: 'debrief',
      title: 'Session 12 Complete — Mzali Embassy & Walkena’s Commission (Level 13)!',
      location: 'Mzali · The Gilded Mouse Inn Terrace',
      xpAward: 1000,
      // 2400 gp for the party of four.
      goldAwardPerPc: 600,
      reputationAward: 5,
      factionAffected: 'Grand Archive',
      setsFlag: 's12_wakena_audience_complete',
      baseSummary:
        'Your cohort rises to **Level 13**! You survived the night-one **Gilded Mouse** solar-martyr ambush, guided six Magaambya faculty delegates through Mzali’s **Three-Strike City Laws** and **Seven Dignitaries**, planted strategic **Combat Ruses** against **Spear-Marshal Workana** (and weighed **Inquisitor-Chief Temba Safu’s** chilling favor), and stood unflinching before **Child-God Walkena** to place open-gate reforms within reach.\n\nAt dawn, the red ridge trail leads east to the hilltop ruin of **Mzali-Jimbua** and the sealed three-floor **Shrine of the Eclipse** in **Session 13: *Raising the Sun***!',
      chronicleSummary:
        'Completed Session 12 (Words for the Dead): led Magaambya’s 6-teacher embassy into Mzali, defeated the Gilded Mouse Welcome Gift assassins, navigated Speaker Kiruka and all 7 dignitaries, sparred Spear-Marshal Workana, won Child-God Walkena’s provisional Policy Reforms + One Last Request, and reached Level 13.',
      nextArcTeaser:
        'Next in Chapter 13 (Raising the Sun): Walkena’s last request sends you beneath the jungle, into the buried Shrine of the Eclipse.',
    },
  },
};
