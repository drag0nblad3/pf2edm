import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK3_ENCOUNTER_MAP } from './encountersBook3';
import { SUNBOUGH_BOOK3_MAPS, SUNBOUGH_MAPS } from './maps';

/**
 * Book 3, Chapter 1: The Missing Student & Ruins of Red-Silt (Levels 8 -> 9).
 * Session 8 of Canopy of a Thousand Voices ("Howl of the Endless Tempest").
 *
 * Covers:
 * - Lore-Speaker faculty induction with High Sun-Warden Oyambe & your student cohort
 *   (Dario Cipher, Sadia Omen, Goss & the Weavekin, conditional Furnace-Pot Uba,
 *   Iboka, Onyija, Fardren & Seloza, and Jumino)
 * - All 5 deep Teacher Life arcs + Onyija's 1v1 Appraisal Duel
 * - Iboka's disappearance, tarnishing volcanic-gas silver charms & road encounters
 *   (Mocking Cries & Shaking Bones)
 * - Kituva crossroads parley deciding whether Iboka rejoins the expedition or stays with Kolnaka
 * - Ruins of Red-Silt hub (Thiavo the Swift multi-lie truce, Screaming Sulfur drum tower,
 *   Spirit Naga Ssira-Veth antique lease, Bog Mummy Amalgamation mural hall, and the
 *   5-Relic "Remind" Climax with Cloud Dragon Ixama)
 * - Three-month field downtime allocating Practical Research vs. Kituva Restoration
 */
export const SUNBOUGH_SESSION_8_RED_SILT: SessionModule = {
  id: 'sunbough-s8-red-silt',
  schemaVersion: 2,
  sessionNumber: 8,
  title: 'The Missing Student & Ruins of Red-Silt',
  subtitle: 'Book 3, Chapter 1 · Faculty Mentorship, Kituva & Cloud Dragon Ixama',
  golarionRegion: 'The Sunbough Collegium, Kituva & Ruins of Red-Silt',
  levelRange: { min: 8, max: 9 },
  advancementXp: 1000,
  downtimeDays: 14,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  ventureCaptain: 'High Sun-Warden Oyambe & Lore-Keeper Tunde Osei',
  summary:
    'Step into Lore-Speaker faculty mentorship under High Sun-Warden Oyambe, guide your first class through five deeply personal Teacher Life arcs, track missing initiate Iboka into the crimson-misted Drowned Reaches, and unearth five ancient relics in the Ruins of Red-Silt to awaken Cloud Dragon Ixama’s forgotten friendship with Sunbough before three decisive months of research and village rebuilding.',
  continuityNotes:
    'Opens Book 3 (Howl of the Endless Tempest) directly after Level 8 graduation. Carries forward Furnace-Pot Uba’s Book 2 peaceful redemption, Book 1’s Old Sunbough Founding Chart, and sets the Kituva Restoration Tier and Iboka’s location that reshape Session 9.',
  foreshadowingSeeds: [
    {
      id: 'seed-b3-squall-raiders',
      title: 'Ash-Cloaked Riders Beyond the Silt-Red Lake',
      hintText:
        'Necromancers on the road to Kituva and mercenaries in Red-Silt whisper of storm-sworn marauders gathering north across the Baobab Plains under a four-faced shadow banner.',
      originSession: 8,
      status: 'seeded',
      triggerFlag: 's8_road_intel_found',
    },
    {
      id: 'seed-b3-kituva-stilt-wards',
      title: 'Kituva’s Vulnerable Stilt-Foundations',
      hintText:
        'Kolnaka’s river village sits directly between the Baobab Plains and Silt-Red Lake; every beam reinforced during your three-month downtime will decide how many villagers survive what is coming.',
      originSession: 8,
      status: 'seeded',
      triggerFlag: 's8_downtime_complete',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s8-mentorship',
      question:
        'Crossing from student to Lore-Speaker faculty changes how younger initiates look at every word you speak. Which student—Onyija, Iboka, Fardren & Seloza, or fifty-year initiate Jumino—taught you the sharpest lesson about teaching?',
      priority: 15,
      dmNote: 'Highlights the five Teacher Life arcs before the expedition departed campus.',
    },
    {
      id: 'refl-s8-iboka-choice',
      question:
        'At Kituva’s rain-slick landing, you weighed Iboka’s loyalty to her father Kolnaka against her calling at Sunbough. Knowing how thin the border between duty and home can be, are you at peace with where she stands now?',
      priority: 14,
      dmNote: 'Callbacks directly into Session 9’s Kituva raid aftermath.',
    },
    {
      id: 'refl-s8-ixama-memory',
      question:
        'Cloud Dragon Ixama’s grief and sulfur-poisoned fury nearly erased centuries of kinship with Sunbough. What does remembering—rather than conquering—an ancient guardian mean for your cohort’s reputation in the Drowned Reaches?',
      requiresFlag: 's8_ixama_pacified',
      priority: 12,
      dmNote: 'Rewards peaceful 5-Relic Remind victory at the Sealed Hatchery.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's8-ssira-parley',
      defaultTargetId: 's8-ssira-combat',
      targetNodeId: 's8-red-silt-hub',
      requiresFlag: 's8_ssira_leased',
      label: 'Come to Terms With Ssira-Veth Over the Vase',
    },
    {
      fromNodeId: 's8-thiavo-parley',
      defaultTargetId: 's8-thiavo-combat',
      targetNodeId: 's8-red-silt-hub',
      requiresFlag: 's8_thiavo_truce',
      label: 'Expose Thiavo the Swift’s Triple Bluff & Negotiate a Peaceful Split of Red-Silt (Full 80 XP Bypass)',
      xpReward: 80,
    },
    {
      fromNodeId: 's8-ixama-parley',
      defaultTargetId: 's8-ixama-combat',
      targetNodeId: 's8-downtime-hub',
      requiresFlag: 's8_ixama_pacified',
      label: 'Present Red-Silt Relics & Awaken Ixama’s Forgotten Friendship with Sunbough (Full 120 XP Climax Bypass)',
      xpReward: 120,
    },
  ],
  startNodeId: 's8-faculty-induction',
  nodes: {
    // ── 1. LORE-SPEAKER FACULTY INDUCTION ──────────────────────────────────
    's8-faculty-induction': {
      id: 's8-faculty-induction',
      type: 'conversation',
      title: 'Faculty Induction Beneath the Sunbough Canopy',
      location: 'The Sunbough Collegium · High Sun-Warden’s Veranda',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      introNarration:
        'Warm rain beads along carved mahogany eaves as **High Sun-Warden Oyambe** fastens braided bronze-and-gold Lore-Speaker stoles over your shoulders. Your monthly faculty stipend rises to **12 gp**, and awaiting you in the sunlit courtyard below is your very first assigned class of initiates—each watching with bright, restless curiosity.\n\n**Dario Cipher** and **Sadia Omen** stand beside a woven-silk pavilion where **Goss** and two young **Weavekin** scholars practice star-thread illusions. Near the garden steps, fiery staff-magus **Onyija** sizes up your stance with arms folded; expressive tiefling couple **Fardren** and **Seloza** trade notebook quips; quiet fifty-year elf initiate **Jumino** sketches botanical diagrams; and river-born **Iboka** clutches a sealed wooden message tube from her home village of **Kituva**. *(If you talked **Furnace-Pot Uba** down peacefully in Book 2, the broad-shouldered alchemist stands beaming in a spotless apprentice tunic, proud to attend your lectures!)*',
      startTurnId: 'turn-s8-induct-1',
      returnNodeId: 's8-teacher-life-hub',
      nextNodeId: 's8-teacher-life-hub',
      turns: {
        'turn-s8-induct-1': {
          id: 'turn-s8-induct-1',
          speakerName: 'High Sun-Warden Oyambe',
          speakerRole: 'Head of the Sunbough Collegium',
          text: '"Welcome to the faculty, Lore-Speakers. Our charter reaches beyond Kafira’s canals—in a few weeks you will lead this cohort west into the storm-washed Drowned Reaches to open Practical Research near Silt-Red Lake. Before you pack a single trunk, however, learn who you are teaching. A great mentor listens before lecturing."',
          options: [
            {
              id: 'opt-s8-induct-oyambe-mission',
              label: '[Society / Lore] Ask High Sun-Warden Oyambe why Red-Silt and the Drowned Reaches matter to Sunbough right now.',
              topicTag: 'Expedition Charter',
              skill: 'society',
              dc: 24,
              stayOnTurn: true,
              setsFlag: 's8_charter_briefed',
              outcomes: {
                criticalSuccess:
                  'Oyambe lowers her voice: "Centuries ago, an ancient Cloud Dragon maintained a treaty-shrine beside Silt-Red Lake alongside early Sunbough explorers. Our archives lost contact during the great floods—and recent rumors of iron-clad riders roaming the Baobab Plains worry the Council deeply."',
                success:
                  'Oyambe explains that Red-Silt holds pre-flood draconic architecture ideal for Practical Research—and sits near Kituva, whose people trade clean reed-boats and lake lore with travelers.',
                failure:
                  'Oyambe smiles warmly: "Every Practical Research camp tests whether our teachings survive wet boots and strange skies. Keep your students whole and curious."',
              },
            },
            {
              id: 'opt-s8-induct-sense-iboka',
              label: '[Sense Motive] Watch Iboka’s tense posture with the sealed Kituva message tube before addressing the class.',
              topicTag: 'Read Iboka',
              dc: 23,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's8_noticed_iboka_worry',
              outcomes: {
                criticalSuccess:
                  'Iboka’s thumb traces a fresh red wax crescent stamped onto the tube—the Kituva emergency seal! Her knuckles are white, and she keeps glancing toward the west ferry dock as if debating slipping away before sunset.',
                success:
                  'You catch the tremor in Iboka’s fingers around the Kituva letter—she is hiding urgent news from her father Kolnaka so she will not burden her classmates.',
                failure:
                  'Iboka bows politely when she catches your eye, tucking the scroll tube briskly into her satchel.',
              },
            },
            {
              id: 'opt-s8-induct-uba-greeting',
              label: '[Book 2 Continuity] Step over to welcome rehabilitated alchemist Furnace-Pot Uba to your first faculty cohort!',
              topicTag: 'Furnace-Pot Uba',
              requiresFlag: 's6_uba_resolved_peacefully',
              stayOnTurn: true,
              setsFlag: 's8_uba_welcomed',
              outcomes: {
                success:
                  'Uba bows so low his brass goggles nearly slide off: "You gave an angry kiln-wright a second kiln instead of a cell, Lore-Speakers. Point me at any rusted lock or sulfur vent in the Drowned Reaches—I brought nonlethal smoke-flasks and extra tea!"',
              },
            },
            {
              id: 'opt-s8-induct-koride-note',
              label: '[Book 2 Continuity] Ask Lore-Keeper Tunde quietly how Instructor Koride has fared since the Caustic Egg ordeal.',
              topicTag: 'Instructor Koride',
              requiresFlag: 's7_koride_resolved',
              stayOnTurn: true,
              setsFlag: 's8_koride_checked',
              outcomes: {
                success:
                  'Tunde’s gaze drifts briefly toward the distant archive dome: "Koride remains brisk, brilliant, and obsessively guarded about her correspondence—she sent three couriers west last month alone. Keep your eyes open out there."',
              },
            },
            {
              id: 'opt-s8-induct-address-class',
              label: 'Step down into the courtyard and deliver your opening address as Lore-Speaker faculty!',
              nextTurnId: 'turn-s8-induct-2',
              setsFlag: 's8_faculty_inducted',
              outcomes: {
                success:
                  'Every initiate turns as bronze wind-chimes ripple overhead—waiting to hear what kind of teachers you intend to be.',
              },
            },
          ],
        },
        'turn-s8-induct-2': {
          id: 'turn-s8-induct-2',
          speakerName: 'Your First Initiate Cohort',
          speakerRole: 'Sunbough Courtyard Assembly',
          text: 'Onyija taps her iron-shod quarterstaff impatiently, Fardren poises a charcoal stylus, and Dario grins encouragingly from the shade of a mango bough. How do you set the tone for your first term as teachers?',
          options: [
            {
              id: 'opt-s8-tone-compassion',
              label: '[Compassionate Mentor] Promise an open door—magic exists to shelter communities, never to stand above them.',
              tone: 'Compassionate',
              concludesConversation: true,
              choice: {
                id: 's8_teaching_philosophy',
                value: 'community_shelter',
                summary: 'Set a compassionate faculty charter placing community welfare and listening first.',
                traits: ['compassionate', 'diplomatic'],
              },
              outcomes: {
                success:
                  'Iboka’s shoulders relax by an inch, Jumino nods approvingly, and Goss weaves a glowing golden canopy above the class.',
              },
            },
            {
              id: 'opt-s8-tone-rigor',
              label: '[Field-Tested Rigor] Challenge them to sharpen both mind and blade—the wilds beyond Kafira forgive sloppy spells.',
              tone: 'Bold',
              concludesConversation: true,
              choice: {
                id: 's8_teaching_philosophy',
                value: 'field_rigor',
                summary: 'Established a disciplined, field-tested faculty charter emphasizing readiness and craft.',
                traits: ['bold', 'pragmatic'],
              },
              outcomes: {
                success:
                  'Onyija’s skeptical scowl breaks into a fierce grin: "Finally, teachers who remember what bruised knuckles feel like!"',
              },
            },
            {
              id: 'opt-s8-tone-curiosity',
              label: '[Open Inquiry] Invite every student to question your lectures and bring their own lived traditions to the seminar table.',
              tone: 'Scholarly',
              concludesConversation: true,
              choice: {
                id: 's8_teaching_philosophy',
                value: 'open_inquiry',
                summary: 'Established a collaborative inquiry charter honoring every initiate’s lived tradition.',
                traits: ['scholarly', 'curious'],
              },
              outcomes: {
                success:
                  'Fardren and Seloza burst into excited whispering while Sadia Omen raises two fingers in starry approval.',
              },
            },
            {
              id: 'opt-s8-tone-humor',
              label: '[Warm Candor] Admit you still have ink stains from your own Initiate exams—and invite them to learn beside you.',
              tone: 'Warm',
              concludesConversation: true,
              choice: {
                id: 's8_teaching_philosophy',
                value: 'humble_kinship',
                summary: 'Built warm faculty rapport by sharing candid memories of your own early Sunbough mishaps.',
                traits: ['warm', 'humble'],
              },
              outcomes: {
                success:
                  'Laughter ripples across the courtyard, melting first-day nerves before your first full week of teaching begins!',
              },
            },
          ],
        },
      },
    },

    // ── 2. FIVE TEACHER LIFE ARCS HUB ──────────────────────────────────────
    's8-teacher-life-hub': {
      id: 's8-teacher-life-hub',
      type: 'hub',
      title: 'Teacher Life on Sunbough Campus',
      location: 'The Sunbough Collegium · Faculty Quarters & Lecture Groves',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      restAvailability: 'full',
      narration:
        'Over your first busy weeks as faculty, five distinct student crises and mentorship moments cross your desk—each testing a different facet of leadership before the western expedition launches. Choose which Teacher Life arcs to mentor next, then advance to dawn roll call when ready.',
      maxTimeSegments: 5,
      minTimeSegmentsRequired: 2,
      segmentMinutes: 60,
      climaxNodeId: 's8-iboka-missing',
      climaxLabel: 'Dawn Roll Call · Discover Iboka’s Farewell Note & Launch West!',
      leads: [
        {
          id: 'lead-s8-arc-constellations',
          title: 'Arc 1 · First Lectures: Dario, Sadia & Goss’s Constellation Rune Workshop',
          location: 'Sunbough Star-Pavilion',
          category: 'Conversation',
          description: 'Guide your Spire colleagues and Weavekin students through an ambitious star-rune illumination lecture.',
          targetNodeId: 's8-arc-constellations',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s8-arc-runaway',
          title: 'Arc 2 · Runaway Experiment: Alchemical Ooze in the Dormitory Lounge',
          location: 'Initiate Dormitory (18×12)',
          category: 'Optional Combat',
          description: 'Contain a runaway slime eating student trunks, recover the cracked crystal vial, and soothe furious dormmates.',
          targetNodeId: 's8-arc-runaway-intro',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s8-arc-sparring',
          title: 'Arc 3 · Sparring and Study: Onyija’s 1v1 Staff-Magus Appraisal Challenge',
          location: 'Chalked Sparring Ring (18×12)',
          category: 'Optional Combat',
          description: 'Step into the chalked ring to prove your faculty mettle to skeptical prodigy Onyija (Appraisal Points).',
          targetNodeId: 's8-arc-sparring-intro',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s8-arc-heroic-tales',
          title: 'Arc 4 · Heroic Tales: Fardren & Seloza’s Memoir & Poacher-Trail Permit',
          location: 'Tree-Stump Library Tea Veranda',
          category: 'Conversation',
          description: 'Trade truthful fieldwork stories, counsel Seloza’s fear of failure, and judge a thorny field-permit request.',
          targetNodeId: 's8-arc-heroic-tales',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s8-arc-lifelong-student',
          title: 'Arc 5 · The Lifelong Student: Jumino & His Kafira Apothecary Brother',
          location: 'Kafira Botanical Apothecary',
          category: 'Conversation',
          description: 'Consult Lore-Keeper Tunde Osei, track Jumino to Kafira’s herb gardens, and bridge a fifty-year family rift.',
          targetNodeId: 's8-arc-lifelong-student',
          timeCostSegments: 1,
        },
      ],
    },

    // Teacher Life Arc 1: Constellation Runes
    's8-arc-constellations': {
      id: 's8-arc-constellations',
      type: 'conversation',
      title: 'Arc 1: First Lectures & Constellation Runes',
      location: 'Sunbough Star-Pavilion',
      introNarration:
        'At dusk, **Dario Cipher**, **Sadia Omen**, and **Goss** invite you to co-lead a twilight demonstration weaving luminous sky-maps overhead. Halfway through the chant, two overlapping constellation threads begin wobbling—threatening to shower startled initiates in harmless but humiliating purple soot unless you guide the seminar smoothly.',
      startTurnId: 'turn-s8-const-1',
      returnNodeId: 's8-teacher-life-hub',
      nextNodeId: 's8-teacher-life-hub',
      turns: {
        'turn-s8-const-1': {
          id: 'turn-s8-const-1',
          speakerName: 'Dario Cipher & Sadia Omen',
          speakerRole: 'Faculty Peers & Star-Weavers',
          text: 'Sadia grins sheepishly as the floating silver crane rune tilts sideways: "Too much enthusiasm on the southern axis, Professor! How do you want to save our grand demonstration?"',
          options: [
            {
              id: 'opt-s8-const-arcana',
              label: '[Arcana / Occultism] Harmonize the tangled stellar ley-lines mid-lecture and turn the wobble into a lesson on rune resonance!',
              skill: 'arcana',
              dc: 24,
              setsFlag: 's8_arc_first_lectures',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Your fingers draw a clean counter-spiral; the floating runes blossom into a breathtaking map of the Drowned Reaches—revealing an ancient draconic starburst over Silt-Red Lake (+1 circumstance bonus on Red-Silt Lore)!',
                success:
                  'The star-threads snap smoothly into alignment as the class erupts in applause. Dario salutes with glowing chalk!',
                failure:
                  'A comic puff of violet starlight dusts everyone’s robes, yet your calm walkthrough of why the matrix slipped still earns grateful laughter and respect.',
              },
            },
            {
              id: 'opt-s8-const-goss',
              label: '[Diplomacy / Nature] Invite Goss and the shy Weavekin initiates to anchor the silk nodes together so the students own the triumph.',
              skill: 'diplomacy',
              dc: 24,
              setsFlag: 's8_arc_first_lectures',
              concludesConversation: true,
              outcomes: {
                success:
                  'Goss beams behind her spectacles as six woven threads catch the faltering rune effortlessly—teaching the entire class the quiet power of collaborative magic.',
                failure:
                  'The rune blinks out early, yet the Weavekin students glow with pride at being trusted on stage beside their new Lore-Speakers.',
              },
            },
            {
              id: 'opt-s8-const-performance',
              label: '[Performance] Turn the drifting star-crane into an impromptu mythic ballad about Sunbough’s founders navigating monsoon clouds.',
              skill: 'performance',
              dc: 23,
              setsFlag: 's8_arc_first_lectures',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your rhythmic storytelling steadies the students’ breathing—and their magic—until the entire pavilion hums in unison!',
                failure:
                  'Your timing runs slightly ragged, yet Fardren scribbles down three verses anyway, swearing the ballad belongs in his chronicle.',
              },
            },
            {
              id: 'opt-s8-const-dispel',
              label: '[Pragmatic Safety] Snuff the unstable star-matrix cleanly and lead a grounded chalkboard Q&A on emergency containment.',
              tone: 'Pragmatic',
              setsFlag: 's8_arc_first_lectures',
              concludesConversation: true,
              outcomes: {
                success:
                  'Even Onyija nods reluctantly at your crisp discipline: "Better an intact pavilion than pretty fireworks that singe eyebrows."',
              },
            },
          ],
        },
      },
    },

    // Teacher Life Arc 2: Runaway Experiment
    's8-arc-runaway-intro': {
      id: 's8-arc-runaway-intro',
      type: 'conversation',
      title: 'Arc 2: Runaway Experiment in the Dormitory Lounge',
      location: 'Sunbough Initiate Dormitory (18×12)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.runawayExperiment.url,
      introNarration:
        'Shouts echo across the tiled courtyard! Inside the initiate dormitory lounge, an iridescent **alchemical pudding**—spilled from a cracked amethyst specimen vial—is gulping down textbooks, brass lamps, and woven rugs while terrified first-years perch atop bunk ladders!',
      startTurnId: 'turn-s8-ooze-1',
      returnNodeId: 's8-arc-runaway-combat',
      nextNodeId: 's8-arc-runaway-combat',
      turns: {
        'turn-s8-ooze-1': {
          id: 'turn-s8-ooze-1',
          speakerName: 'Panicked Dormitory Initiates',
          speakerRole: 'Mosaic Lounge & Bathhouse',
          text: '"Professor, it split when someone poked it with a broomstick! And the cracked crystal vial is still glowing on the mosaic floor right beside its tendrils!"',
          options: [
            {
              id: 'opt-s8-ooze-rk',
              label: '[Recall Knowledge: Crafting/Occultism] Identify the ooze’s split triggers and chemical weaknesses before stepping onto the tiles.',
              skill: 'crafting',
              dc: 24,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's8_ooze_weakness_known',
              outcomes: {
                criticalSuccess:
                  'Exact diagnosis: avoid slashing or piercing weapons that split the slime; bludgeoning, cold, and force dissolve it cleanly—and sealing the spilled amethyst stopper halts fresh reagent seepage!',
                success:
                  'You warn the cohort immediately: skip slashing blades and rely on bludgeoning or energy spells while keeping clear of the bathhouse steam.',
                failure:
                  'The slime’s shimmer resists quick identification—watch how it reacts to the first strike!',
              },
            },
            {
              id: 'opt-s8-ooze-evacuate',
              label: '[Athletics / Command] Direct the stranded initiates onto the bathhouse benches so nobody gets splashed during the containment.',
              topicTag: 'Evacuate Students',
              stayOnTurn: true,
              setsFlag: 's8_dorm_evacuated',
              outcomes: {
                success:
                  'Every student scrambles safely behind the timber screen, clearing clean firing lanes across the mosaic lounge.',
              },
            },
            {
              id: 'opt-s8-ooze-probe-owner',
              label: '[Sense Motive] Scan the doorway to spot which sheepish student accidentally dropped the forbidden reagent vial.',
              dc: 23,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's8_spotted_culprit',
              outcomes: {
                success:
                  'Two initiates in the corridor keep hiding acid-stained cuffs behind their backs—knowing who panicked will make post-fight mediation far fairer.',
                failure:
                  'Every face in the hallway looks equally wide-eyed and guilty in the lantern glare.',
              },
            },
            {
              id: 'opt-s8-ooze-engage',
              label: 'Draw your staves and move into the mosaic lounge to neutralize the Runaway Experiment!',
              concludesConversation: true,
              outcomes: {
                success:
                  'The shimmering pudding surges over an overturned reading table—battle begins!',
              },
            },
          ],
        },
      },
    },

    's8-arc-runaway-combat': {
      id: 's8-arc-runaway-combat',
      type: 'combat',
      victoryFlag: 's8_arc_runaway_combat_won',
      title: 'Containment: The Runaway Alchemical Pudding',
      location: 'Sunbough Initiate Dormitory Lounge (18×12)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.runawayExperiment),
      allowPostCombatRecovery: true,
      nextNodeId: 's8-arc-runaway-aftermath',
    },

    's8-arc-runaway-aftermath': {
      id: 's8-arc-runaway-aftermath',
      type: 'conversation',
      title: 'Dormitory Diplomacy & The Cracked Crystal Vial',
      location: 'Sunbough Initiate Dormitory Lounge',
      introNarration:
        'As the dissolved ooze evaporates into harmless lavender foam, you scoop up the **cracked crystal vial**—etched with a faint serpent-and-alembic mark—while half a dozen furious initiates immediately start shouting accusations over ruined rugs and half-melted boots.',
      startTurnId: 'turn-s8-ooze-post-1',
      returnNodeId: 's8-teacher-life-hub',
      nextNodeId: 's8-teacher-life-hub',
      turns: {
        'turn-s8-ooze-post-1': {
          id: 'turn-s8-ooze-post-1',
          speakerName: 'Furious Dormitory Initiates',
          speakerRole: 'Post-Crisis Mediation',
          text: '"Someone smuggled unstable ooze into our sleeping wing! Who’s paying for my ruined spellbook—and why didn’t the faculty catch this before it ate my favorite rug?!"',
          options: [
            {
              id: 'opt-s8-dorm-diplomacy',
              label: '[Diplomacy] Calm both sides, pair the sheepish culprit with the aggrieved students to repair the lounge together, and cover replacement ink from your stipend.',
              skill: 'diplomacy',
              dc: 24,
              setsFlag: 's8_arc_runaway_experiment',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Tempers cool into embarrassed apologies; within an hour the dormmates are scrubbing tiles together and laughing over shared stew—earning you lasting trust across the entire wing!',
                success:
                  'Your fair, steady mediation turns an ugly feud into a memorable lesson in lab safety and accountability.',
                failure:
                  'A few grumbles linger over scorched boots, yet order returns and the cracked crystal vial is safely logged in your field case.',
              },
            },
            {
              id: 'opt-s8-dorm-crafting',
              label: '[Crafting / Mending] Demonstrate quick alchemical neutralization and mend the damaged trunks on the spot while examining the crystal vial’s glasswork.',
              skill: 'crafting',
              dc: 24,
              setsFlag: 's8_arc_runaway_experiment',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your deft repairs amaze the initiates—and you recognize the crystal vial’s strange tempering as a coastal alchemical glass sold near Julara!',
                failure:
                  'You neutralize the acid film cleanly, saving the remaining trunks and winning relieved thanks from the dormitory.',
              },
            },
            {
              id: 'opt-s8-dorm-intimidate',
              label: '[Strict Faculty Discipline] Enforce immediate curfew, confiscate unsafe vials, and assign mandatory safety essays to every witness.',
              skill: 'intimidation',
              dc: 23,
              setsFlag: 's8_arc_runaway_experiment',
              concludesConversation: true,
              outcomes: {
                success:
                  'Silence snaps across the lounge instantly; nobody will ever smuggle unlabeled ooze past your classroom door again.',
                failure:
                  'The dorm quiets down, though a few initiates mutter that their new Lore-Speakers sound a bit too much like stern hall-wardens.',
              },
            },
            {
              id: 'opt-s8-dorm-study-vial',
              label: '[Investigation] Turn the aftermath into an open forensics exercise—letting the students help trace how the vial fractured.',
              tone: 'Scholarly',
              setsFlag: 's8_arc_runaway_experiment',
              concludesConversation: true,
              outcomes: {
                success:
                  'Curiosity swiftly overtakes anger as the initiates crowd around your magnifier, charting fracture lines and forgetting their squabble entirely.',
              },
            },
          ],
        },
      },
    },

    // Teacher Life Arc 3: Sparring & Study (Onyija)
    's8-arc-sparring-intro': {
      id: 's8-arc-sparring-intro',
      type: 'conversation',
      title: 'Arc 3: Onyija’s Appraisal Challenge',
      location: 'Chalked Sparring Circle (18×12)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.sparringAndStudy.url,
      introNarration:
        'A crowd of eager students lines the wooden bench beside the sunlit chalked ring. At its center stands **Onyija**, twirling a runed ironwood staff wrapped in emerald lightning-ribbons. Her expression is sharp, proud, and quietly anxious—she wants to know whether her new teachers truly belong in front of the class.',
      startTurnId: 'turn-s8-onyija-1',
      returnNodeId: 's8-arc-sparring-combat',
      nextNodeId: 's8-arc-sparring-combat',
      turns: {
        'turn-s8-onyija-1': {
          id: 'turn-s8-onyija-1',
          speakerName: 'Onyija',
          speakerRole: 'Initiate Prodigy · Staff-Magus',
          text: '"With respect, Lore-Speakers—I’ve watched parchment scholars preach posture they couldn’t hold in a stiff breeze. Step into the chalk ring, show me real spell-strike footwork, and I’ll follow your syllabus anywhere. Or are you afraid a student might score a touch?"',
          options: [
            {
              id: 'opt-s8-onyija-sense',
              label: '[Sense Motive] Read beneath Onyija’s sharp challenge before picking up a practice stave.',
              dc: 23,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's8_onyija_read',
              outcomes: {
                criticalSuccess:
                  'Onyija isn’t arrogant—she is terrified of wasting precious years under teachers who cannot prepare her to protect her family! Treating her as an equal sparring partner and praising her footwork will win maximum Appraisal Points.',
                success:
                  'Behind the fierce scowl, Onyija genuinely hungers for a teacher strong enough to push her past her own ceiling.',
                failure:
                  'Onyija’s gaze stays steady as forged bronze, spinning her staff in a crisp ready salute.',
              },
            },
            {
              id: 'opt-s8-onyija-honorable',
              label: '[Honorable Terms] Accept her challenge nonlethally—salute her as a peer in craft and promise feedback whether you win or lose.',
              tone: 'Respectful',
              setsFlag: 's8_onyija_appraisal_bonus',
              concludesConversation: true,
              outcomes: {
                success:
                  'Onyija’s eyes flash with genuine respect as she dips her ironwood staff in the formal Sunbough dueling salute (+1 Appraisal Point)!',
              },
            },
            {
              id: 'opt-s8-onyija-teaching-bout',
              label: '[Guided Spar] Agree to spar while calling out stances aloud so the watching initiates can learn from every feint.',
              tone: 'Scholarly',
              setsFlag: 's8_onyija_appraisal_bonus',
              concludesConversation: true,
              outcomes: {
                success:
                  'Students lean forward along the bench as Onyija grins—"Good! Let’s give them a lecture worth remembering!" (+1 Appraisal Point)',
              },
            },
            {
              id: 'opt-s8-onyija-bold',
              label: '[Confident Grin] Step directly onto the chalk line and tell her to hold nothing back—first clean knock-out or ring-out wins!',
              tone: 'Bold',
              concludesConversation: true,
              outcomes: {
                success:
                  'Onyija cracks her knuckles with a spark of emerald static and lunges forward!',
              },
            },
          ],
        },
      },
    },

    's8-arc-sparring-combat': {
      id: 's8-arc-sparring-combat',
      type: 'combat',
      victoryFlag: 's8_arc_sparring_combat_won',
      title: 'Appraisal Bout: Sparring with Onyija',
      location: 'Sunbough Chalked Sparring Ring (18×12)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.sparringOnyija),
      allowPostCombatRecovery: true,
      nextNodeId: 's8-arc-sparring-wrap',
    },

    's8-arc-sparring-wrap': {
      id: 's8-arc-sparring-wrap',
      type: 'conversation',
      title: 'Post-Bout Critique & Onyija’s Respect',
      location: 'Sunbough Chalked Sparring Ring',
      introNarration:
        'Dust settles across the chalk circle as cheering initiates rush in with cool water gourds. Breathing hard, **Onyija** leans on her quarterstaff, studying your eyes to see how you treat an opponent after the bell.',
      startTurnId: 'turn-s8-onyija-post-1',
      returnNodeId: 's8-teacher-life-hub',
      nextNodeId: 's8-teacher-life-hub',
      turns: {
        'turn-s8-onyija-post-1': {
          id: 'turn-s8-onyija-post-1',
          speakerName: 'Onyija',
          speakerRole: 'Initiate Prodigy · Staff-Magus',
          text: '"Heh... alright, Lore-Speaker. You’ve earned your stole. Tell me straight—where did my guard drop?"',
          options: [
            {
              id: 'opt-s8-onyija-praise-footwork',
              label: '[Detailed Mentorship] Break down her brilliant spell-strike timing while showing how shifting her back heel two inches stops counter-trips.',
              skill: 'athletics',
              dc: 23,
              setsFlag: 's8_arc_sparring_and_study',
              concludesConversation: true,
              outcomes: {
                success:
                  'Onyija tries the heel pivot immediately and lets out a delighted laugh: "You actually watched! Count me first in line for the western expedition, Professor!" (Onyija becomes a devoted ally.)',
                failure:
                  'Onyija nods thoughtfully at your notes and shakes your hand firmly—her skepticism has melted into real respect.',
              },
            },
            {
              id: 'opt-s8-onyija-ask-her-goals',
              label: '[Empathy] Hand her a water gourd and ask who she is training so relentlessly to protect.',
              skill: 'diplomacy',
              dc: 22,
              setsFlag: 's8_arc_sparring_and_study',
              concludesConversation: true,
              outcomes: {
                success:
                  'Her fierce posture softens: "My younger cousins live along the flood-border. When we march west, I refuse to freeze if trouble finds our camp." You have earned her complete loyalty.',
                failure:
                  'She offers a brief nod over the water gourd, clearly touched that you asked about the person behind the staff.',
              },
            },
            {
              id: 'opt-s8-onyija-invite-co-teach',
              label: '[Shared Leadership] Name Onyija your assistant sparring captain for the younger initiates during the coming field expedition!',
              tone: 'Encouraging',
              setsFlag: 's8_arc_sparring_and_study',
              concludesConversation: true,
              outcomes: {
                success:
                  'Onyija stands a full inch taller, visibly thrilled: "I won’t let a single initiate slack off on watch, Lore-Speaker!"',
              },
            },
            {
              id: 'opt-s8-onyija-share-book2-lesson',
              label: '[Continuity · Book 1–2 Lesson] Share a hard-won tactical lesson from your own Kafira trials—reminding her that real strength protects the whole cohort, not just one blade.',
              skill: 'society',
              dc: 22,
              setsFlag: 's8_arc_sparring_and_study',
              concludesConversation: true,
              outcomes: {
                success:
                  'Onyija’s eyes shine as she ties her sweatband tighter: "From the Flooded Manor all the way to us... alright, Professor, I’m listening to every word you teach!"',
                failure:
                  'She listens quietly, clearly moved that a full Lore-Speaker speaks to her as a peer rather than a student to scold.',
              },
            },
          ],
        },
      },
    },

    // Teacher Life Arc 4: Heroic Tales (Fardren & Seloza)
    's8-arc-heroic-tales': {
      id: 's8-arc-heroic-tales',
      type: 'conversation',
      title: 'Arc 4: Heroic Tales with Fardren & Seloza',
      location: 'Tree-Stump Library Tea Veranda',
      introNarration:
        'Seated beneath hanging woven lanterns, exuberant tiefling orator **Fardren** waves a thick leather sketchbook while his quiet novelist partner **Seloza** worries at a creased **Kafira forestry permit** allowing them to shadow poacher trails along the outskirts. Fardren begs for your true stories from Books 1 and 2, while Seloza privately fears his own quieter survival prose will never match his partner’s flamboyance.',
      startTurnId: 'turn-s8-tales-1',
      returnNodeId: 's8-teacher-life-hub',
      nextNodeId: 's8-teacher-life-hub',
      turns: {
        'turn-s8-tales-1': {
          id: 'turn-s8-tales-1',
          speakerName: 'Fardren & Seloza',
          speakerRole: 'Initiate Storytellers · Story-Singers',
          text: 'Fardren leans eagerly over his tea: "Tell us everything—Salathar’s flooded manor, the singing canal drakes, the gremlins beneath the library! And—please—will you countersign our permit to track poachers east of the river this weekend for authentic color?"',
          options: [
            {
              id: 'opt-s8-tales-honest-scars',
              label: '[Performance / Honesty] Share the unvarnished truth—not just triumphs, but moments of fear, mercy, and listening that actually saved lives.',
              skill: 'performance',
              dc: 23,
              stayOnTurn: true,
              setsFlag: 's8_shared_honest_tales',
              outcomes: {
                success:
                  'Seloza’s eyes light up as he scribbles furiously: "So heroism isn’t shouting the loudest—it’s noticing who needs help when everyone else runs!"',
                failure:
                  'Fardren dramatizes your modest tone anyway, yet Seloza quietly absorbs the humanity in every detail.',
              },
            },
            {
              id: 'opt-s8-tales-read-seloza',
              label: '[Sense Motive] Gently ask Seloza to read a paragraph from his own unfinished manuscript before ruling on the poacher permit.',
              dc: 23,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's8_praised_seloza',
              outcomes: {
                criticalSuccess:
                  'Seloza’s quiet prose about small kindnesses surviving a monsoon brings tears to Fardren’s eyes! Praising Seloza’s distinct voice transforms his confidence overnight.',
                success:
                  'Seloza blushes deeply as you point out how his vivid sensory details anchor Fardren’s grand speeches—they work best as true co-authors.',
                failure:
                  'Seloza clutches his notebook shyly, grateful that a Lore-Speaker noticed his work at all.',
              },
            },
            {
              id: 'opt-s8-tales-permit-chaperone',
              label: '[Balanced Guidance] Deny unescorted poacher-hunting, but countersign a supervised field-journal walk with Kafira’s Chime-Ringer rangers.',
              tone: 'Wise',
              setsFlag: 's8_arc_heroic_tales',
              concludesConversation: true,
              outcomes: {
                success:
                  'Both tieflings exhale in relief—Seloza secretly dreaded sneaking into real poacher snares, and Fardren still gets thrilling ranger interviews!',
              },
            },
            {
              id: 'opt-s8-tales-permit-expedition',
              label: '[Expedition Chroniclers] Refuse the poacher permit and appoint Fardren & Seloza official chroniclers of your upcoming Red-Silt expedition instead!',
              tone: 'Inspiring',
              setsFlag: 's8_arc_heroic_tales',
              concludesConversation: true,
              outcomes: {
                success:
                  'Fardren leaps onto his chair cheering while Seloza clasps both hands over his heart—"Real ancient ruins! Wait until you read our first chapter, Professor!"',
              },
            },
          ],
        },
      },
    },

    // Teacher Life Arc 5: The Lifelong Student (Jumino)
    's8-arc-lifelong-student': {
      id: 's8-arc-lifelong-student',
      type: 'conversation',
      title: 'Arc 5: The Lifelong Student — Jumino’s Family Rift',
      location: 'Lore-Keeper Tunde’s Study & Kafira Botanical Apothecary',
      introNarration:
        '**Lore-Keeper Tunde Osei** pulls you aside with gentle concern: elf initiate **Jumino**—who has studied peacefully at Sunbough for fifty years without rushing toward graduation—has begun skipping seminars to sit silently beside Kafira’s canal herb gardens. Following Tunde’s hint, you find Jumino staring from across the street at a bustling herbalist shop run by his estranged mortal-raised half-brother, **Daren**, who bitterly believes Jumino abandoned their family to hide forever inside ivory towers.',
      startTurnId: 'turn-s8-jumino-1',
      returnNodeId: 's8-teacher-life-hub',
      nextNodeId: 's8-teacher-life-hub',
      turns: {
        'turn-s8-jumino-1': {
          id: 'turn-s8-jumino-1',
          speakerName: 'Jumino',
          speakerRole: 'Fifty-Year Elf Initiate · Verdant Canopy',
          text: '"Fifty seasons fly like dragonflies to elven eyes, Professor... and while I perfected petal-tinctures, my brother’s hair turned silver keeping our mother’s apothecary alive. How do I step through that doorway without looking like a selfish ghost?"',
          options: [
            {
              id: 'opt-s8-jumino-mediate',
              label: '[Diplomacy] Walk across the bridge beside Jumino, introduce his fifty years of botanical cures to Daren, and bridge their first honest conversation.',
              skill: 'diplomacy',
              dc: 25,
              setsFlag: 's8_arc_lifelong_student',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'When Daren sees Jumino’s painstaking notebooks—every single page dedicated to his brother’s fever-balm customers—his stern jaw trembles. The two brothers embrace beside the mortar shelves, and Jumino gifts you three Greater Healing Elixirs for the road!',
                success:
                  'Your steady presence breaks the awkward ice; Daren invites Jumino inside for ginger tea, healing a decades-old wound.',
                failure:
                  'Daren remains gruff at first, yet accepts Jumino’s bundled herb notes—leaving the shop door open for next week’s visit.',
              },
            },
            {
              id: 'opt-s8-jumino-nature',
              label: '[Nature / Medicine] Help Jumino prepare a rare fever-root salve for Daren’s hardest patient so his actions speak before words.',
              skill: 'nature',
              dc: 24,
              setsFlag: 's8_arc_lifelong_student',
              concludesConversation: true,
              outcomes: {
                success:
                  'The gleaming emerald salve leaves Daren speechless—recognizing their late mother’s signature scent in Jumino’s hands. Tears and laughter quickly follow.',
                failure:
                  'The salve is humble, yet Daren respects the genuine calluses on Jumino’s hands and invites him behind the counter.',
              },
            },
            {
              id: 'opt-s8-jumino-encourage',
              label: '[Empowerment] Coach Jumino on what to say, then wait warmly on the canal bridge so he claims the courage to knock alone.',
              tone: 'Supportive',
              setsFlag: 's8_arc_lifelong_student',
              concludesConversation: true,
              outcomes: {
                success:
                  'Jumino squares his shoulders, steps into the sunlit shop, and emerges twenty minutes later smiling wider than Tunde Osei has seen in thirty years!',
              },
            },
            {
              id: 'opt-s8-jumino-society',
              label: '[Society / Lore] Remind Daren that Sunbough’s oldest sages serve Kafira through quiet craft—and propose a formal Sunbough herb-supply partnership with his shop!',
              skill: 'society',
              dc: 23,
              setsFlag: 's8_arc_lifelong_student',
              concludesConversation: true,
              outcomes: {
                success:
                  'Combining family reconciliation with an official Sunbough apothecary contract delights both brothers—and secures fresh poultices for your entire expedition!',
              },
            },
          ],
        },
      },
    },

    // ── 3. IBOKA VANISHES & EXPEDITION LAUNCH ──────────────────────────────
    's8-iboka-missing': {
      id: 's8-iboka-missing',
      type: 'conversation',
      title: 'The Missing Student & Silver Sulfur Charms',
      location: 'Sunbough West Ferry Pier · Dawn',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.drownedReachesOverview.url,
      introNarration:
        'Before dawn on expedition launch morning, you find **Iboka’s** neatly folded student tunic atop her trunk alongside a rain-smudged note: *"Forgive me, Lore-Speakers—my father **Kolnaka** wrote that dark riders have been stalking Kituva’s reed beds. I could not wait another day."* At the west ferry pier, **High Sun-Warden Oyambe** presses **pure silver crescent charms** into every traveler’s palm—warning that they will tarnish black instantly if volcanic gas erupts from **Silt-Red Lake**—and hands you a wax-wrapped copy of **Sunbough’s Old Founding Chart** from Book 1’s archives.',
      startTurnId: 'turn-s8-depart-1',
      returnNodeId: 's8-road-mocking-cries',
      nextNodeId: 's8-road-mocking-cries',
      turns: {
        'turn-s8-depart-1': {
          id: 'turn-s8-depart-1',
          speakerName: 'High Sun-Warden Oyambe',
          speakerRole: 'Head of the Sunbough Collegium',
          text: '"Iboka left on the midnight barge downriver toward Kituva—barely six hours ahead of you! Bring her back safely, check on Kolnaka’s village, and still establish our Practical Research camp at the Ruins of Red-Silt. Ready to set the marching order?"',
          options: [
            {
              id: 'opt-s8-depart-chart',
              label: '[Archive Continuity] Inspect the Old Sunbough Founding Chart carefully—packing it safely in case Red-Silt’s ancient guardian remembers it.',
              topicTag: 'Founding Chart Relic',
              stayOnTurn: true,
              setsFlag: 's8_relic_book1_campus_map',
              outcomes: {
                success:
                  'In the chart’s faded margin sits an inked cloud-spiral emblem labeled "Treaty of the Silver Mist" beside Silt-Red Lake—Relic 1 of 5 already in your satchel!',
              },
            },
            {
              id: 'opt-s8-depart-charms',
              label: '[Nature / Survival] Test the silver volcanic-gas charms and brief Onyija and the students on low-lying suffocating mist near Silt-Red Lake.',
              skill: 'nature',
              dc: 23,
              stayOnTurn: true,
              setsFlag: 's8_gas_protocol_briefed',
              outcomes: {
                success:
                  'Your safety drill ensures every initiate knows to climb immediately to high ground the instant silver turns slate-black.',
                failure:
                  'Everyone ties their silver crescent securely at their throat as the river-barge casts off.',
              },
            },
            {
              id: 'opt-s8-depart-track',
              label: '[Survival] Question the ferrymen for Iboka’s exact landing point and set a brisk pace west into the Drowned Reaches!',
              skill: 'survival',
              dc: 23,
              concludesConversation: true,
              setsFlag: 's8_iboka_trail_fresh',
              outcomes: {
                success:
                  'The ferryman points toward the mud-flats below the monsoon canopy—Iboka took the fast ridge footpath toward Kituva!',
                failure:
                  'You board the river barge swiftly and push west beneath bruised storm-clouds toward the Drowned Reaches.',
              },
            },
            {
              id: 'opt-s8-depart-march',
              label: 'Assemble your student cohort aboard the barge and launch the Book 3 Expedition west!',
              tone: 'Determined',
              concludesConversation: true,
              outcomes: {
                success:
                  'Oars dip into rain-dimpled water as Kafira’s spires vanish behind emerald mist—the Drowned Reaches await!',
              },
            },
          ],
        },
      },
    },

    // ── 4. ROAD ENCOUNTERS: MOCKING CRIES & SHAKING BONES ──────────────────
    's8-road-mocking-cries': {
      id: 's8-road-mocking-cries',
      type: 'combat',
      victoryFlag: 's8_road_mocking_cries_won',
      title: 'Road Encounter: Mocking Cries Over the Reed Pond',
      location: 'Rain-Slick Trail Pond · Drowned Reaches (24×16)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.mockingCries),
      allowPostCombatRecovery: true,
      nextNodeId: 's8-road-shaking-bones',
    },

    's8-road-shaking-bones': {
      id: 's8-road-shaking-bones',
      type: 'combat',
      victoryFlag: 's8_road_shaking_bones_won',
      title: 'Road Encounter: Shaking Bones & The Storm-Cult Necromancers',
      location: 'Drowned Reaches Canyon Road (24×16)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.shakingBones),
      allowPostCombatRecovery: true,
      nextNodeId: 's8-road-tyrannosaur',
    },
    's8-road-tyrannosaur': {
      id: 's8-road-tyrannosaur',
      type: 'combat',
      title: 'The Tyrant Gets Up',
      location: 'Drowned Reaches Canyon Road (24×16)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.tyrannosaurRises),
      victoryFlag: 's8_road_tyrannosaur_won',
      victoryNarration:
        'Bones the length of rowing boats slide back into the stream. Your students talk about nothing else for two days.',
      allowPostCombatRecovery: true,
      nextNodeId: 's8-kituva-crossroads',
    },

    // ── 5. KITUVA VILLAGE CROSSROADS (IBOKA & KOLNAKA) ─────────────────────
    's8-kituva-crossroads': {
      id: 's8-kituva-crossroads',
      type: 'conversation',
      title: 'Kituva Crossroads: Kolnaka & Iboka’s Choice',
      location: 'Kituva River Village · Silt-Red Lake North Shore',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.drownedReachesOverview.url,
      introNarration:
        'Following the ash-stained travel orders recovered from the defeated necromancers—bearing the mark of the **Knights of the Squall**—you arrive at **Kituva**, a proud village of stilt-houses sagging under years of storm rot along the northern reed-shore of **Silt-Red Lake**. On the weathered landing stands **Iboka**, locked in a fierce, tearful argument with her silver-bearded father **Kolnaka**. Around them, fishermen eye the crimson horizon anxiously.',
      startTurnId: 'turn-s8-kituva-1',
      returnNodeId: 's8-red-silt-hub',
      nextNodeId: 's8-red-silt-hub',
      turns: {
        'turn-s8-kituva-1': {
          id: 'turn-s8-kituva-1',
          speakerName: 'Kolnaka & Iboka',
          speakerRole: 'Kituva Village Steward & Sunbough Initiate',
          text: 'Kolnaka lowers his fishing spear respectfully when he sees your Sunbough stoles: "Welcome, Lore-Speakers—though I wish you’d met Kituva in brighter weather. Our timber stilts are rotting, raiders were seen beyond the savanna ridge, and my stubborn daughter insists on abandoning her scholarship to guard my porch!" Iboka flares: "You can barely lift a roof beam since the flood fever, Father! Who else will watch over you?"',
          options: [
            {
              id: 'opt-s8-kituva-share-intel',
              label: '[Tactics / Honesty] Show Kolnaka the Knights of the Squall orders from the canyon road so the village can prepare real watches.',
              topicTag: 'Raider Warning',
              stayOnTurn: true,
              setsFlag: 's8_road_intel_found',
              outcomes: {
                success:
                  'Kolnaka studies the four-faced shadow wax seal grimly: "So those cloaked scouts weren’t mere cattle rustlers. Thank you for treating us like equals instead of shielding us from the truth."',
              },
            },
            {
              id: 'opt-s8-kituva-ask-redsilt',
              label: '[Local Lore] Ask Kolnaka what Kituva’s elders remember about the Ruins of Red-Silt and the creature sleeping across the crimson shore.',
              topicTag: 'Red-Silt Lore',
              stayOnTurn: true,
              setsFlag: 's8_kolnaka_dragon_lore',
              outcomes: {
                success:
                  'Kolnaka taps his chest: "Our grandmothers spoke of **Ixama**, a silver-scaled Cloud Dragon who once traded rain-blessings with Sunbough teachers—until poisoned red lake gas drove her mad with grief. Show her proofs of her old friendship before drawing steel!"',
              },
            },
            {
              id: 'opt-s8-kituva-sense',
              label: '[Sense Motive] Listen closely to what both Kolnaka and Iboka are truly afraid of losing.',
              dc: 24,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              outcomes: {
                criticalSuccess:
                  'Kolnaka is fiercely proud of Iboka’s seat at Sunbough and dreads being the chain that steals her future—while Iboka fears returning from Red-Silt to find her father hurt. Promising to help rebuild Kituva during your three-month downtime unlocks the gentlest compromise!',
                success:
                  'Both father and daughter are acting out of deep love; whichever path you counsel will carry real weight in the months ahead.',
                failure:
                  'Both wait earnestly for your counsel as Iboka’s teachers.',
              },
            },
            {
              id: 'opt-s8-kituva-rejoin',
              label: '[Counsel: Rejoin Expedition] Promise your cohort will spend downtime fortifying Kituva—and persuade Iboka to continue with you to Red-Silt!',
              skill: 'diplomacy',
              dc: 24,
              setsFlag: 's8_iboka_joined_expedition',
              concludesConversation: true,
              choice: {
                id: 's8_iboka_crossroads',
                value: 'rejoined_expedition',
                summary: 'Persuaded Iboka to stay with the Sunbough expedition while promising to help fortify Kituva.',
                traits: ['diplomatic', 'mentorship'],
              },
              outcomes: {
                success:
                  'Kolnaka hugs Iboka fiercely: "Go learn to move mountains, daughter—your teachers and I will shore up these stilts together!" Iboka wipes her eyes and shoulders her pack beside your class.',
                failure:
                  'After a long silent embrace with Kolnaka, Iboka nods solemnly and falls back in step with your cohort toward Red-Silt.',
              },
            },
            {
              id: 'opt-s8-kituva-stay',
              label: '[Counsel: Honor Family] Support Iboka taking a temporary leave to stay beside Kolnaka in Kituva while you clear Red-Silt first.',
              tone: 'Compassionate',
              setsFlag: 's8_iboka_stayed_in_kituva',
              concludesConversation: true,
              choice: {
                id: 's8_iboka_crossroads',
                value: 'stayed_in_kituva',
                summary: 'Granted Iboka compassionate leave to remain beside her father Kolnaka in Kituva.',
                traits: ['compassionate', 'family'],
              },
              outcomes: {
                success:
                  'Iboka bows deeply in gratitude: "Thank you for understanding, Lore-Speakers. Keep our camp safe—I will keep Kituva watching the savanna horizon!" *(Note: This shapes who faces the raiders in Session 9!)*',
              },
            },
          ],
        },
      },
    },

    // ── 6. RUINS OF RED-SILT EXPLORATION HUB (24×32) ───────────────────────
    's8-red-silt-hub': {
      id: 's8-red-silt-hub',
      type: 'hub',
      title: 'Ruins of Red-Silt — Crimson Shore Exploration Hub',
      location: 'Ruins of Red-Silt · Silt-Red Lake Shore (24×32)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.url,
      restAvailability: 'short_only',
      maxShortRests: 3,
      narration:
        'Crimson surf laps against sunken sandstone walls along the shore of **Silt-Red Lake**. Leaving your student cohort safely behind the southern ridge camp with silver charms gleaming, you survey the sprawling **Ruins of Red-Silt**: campfire smoke rises beside the southern gatehouse where mercenaries lounge; eerie booming echoes from a central drum tower; turquoise tiles shimmer inside an antique sanctum; a collapsed mural courtyard groans with sulfur mist; and a sealed stone hatchery stands watch beside the red shoals. Gather as many of **Ixama’s five relics** as you can before stepping into the Sealed Hatchery!',
      maxTimeSegments: 4,
      minTimeSegmentsRequired: 1,
      segmentMinutes: 30,
      climaxNodeId: 's8-ixama-parley',
      climaxLabel: 'Sealed Hatchery (A7) · Confront or Remind Cloud Dragon Ixama!',
      leads: [
        {
          id: 'lead-s8-thiavo',
          title: 'Southern Gatehouse Camp · Parley with Mercenary Captain Thiavo the Swift',
          location: 'Red-Silt South Gatehouse (A1–A2)',
          category: 'Conversation',
          description: 'Confront the smooth-talking relic hunter spinning layered lies about his "archaeological" camp.',
          targetNodeId: 's8-thiavo-parley',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s8-sulfur-tower',
          title: 'East Drum Tower · Silence the Screaming Sulfur Elemental',
          location: 'Red-Silt Circular Drum Tower (A3)',
          category: 'Optional Combat',
          description: 'Silence the booming volcanic-gas guardian pulsing inside the circular sandstone drum tower.',
          targetNodeId: 's8-sulfur-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s8-ssira-veth',
          title: 'Antique Sanctum (A5) · Negotiate with Spirit Naga Ssira-Veth (Cloud-Glazed Vase)',
          location: 'Red-Silt Glazed Tile Sanctum (A5)',
          category: 'Conversation',
          description: 'Parley with the vain serpent scholar guarding her porcelain collection—and recover the Cloud-Glazed Amphora Vase.',
          targetNodeId: 's8-ssira-parley',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s8-residential',
          title: 'Residential Quarter (A4) · The Neighbours Who Never Left',
          location: 'Red-Silt Residential Quarter (A4)',
          category: 'Optional Combat',
          description: 'Search the drowned townhouses, where the silt keeps shifting although there is no wind.',
          targetNodeId: 's8-residential-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s8-mural-hall',
          title: 'Mural Courtyard (A6) · Bog Mummy Amalgamation (Rune Bracelet & Mosaic Tile)',
          location: 'Red-Silt Collapsed Mural Hall (A6)',
          category: 'Optional Combat',
          description: 'Clear the sulfur-preserved undead guarding the ancient dragon-and-scholar mural.',
          targetNodeId: 's8-mural-combat',
          timeCostSegments: 1,
        },
      ],
    },

    // Red-Silt Area A1-A2: Thiavo the Swift
    's8-thiavo-parley': {
      id: 's8-thiavo-parley',
      type: 'conversation',
      title: 'Southern Gatehouse: Thiavo the Swift’s Triple Bluff',
      location: 'Ruins of Red-Silt · Southern Mercenary Camp (24×32)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.url,
      introNarration:
        'Beside a crackling palm-wood fire sits **Thiavo the Swift**—a charismatic, razor-grinned mercenary captain polishing paired dueling blades while three crossbowmen loaf behind broken sandstone bastions. Before you even clear the tumbled south wall, Thiavo leaps up with theatrical warmth, spinning one smooth story after another.',
      startTurnId: 'turn-s8-thiavo-1',
      returnNodeId: 's8-thiavo-combat',
      nextNodeId: 's8-thiavo-combat',
      turns: {
        'turn-s8-thiavo-1': {
          id: 'turn-s8-thiavo-1',
          speakerName: 'Thiavo the Swift',
          speakerRole: 'Mercenary Captain · Self-Styled Relic Broker',
          text: '"Ah! Sunbough teachers! What glorious fortune—my patrons in Kafira hired us to clear venomous lizards from these exact walls so your lovely students could study in peace! Just hand over a modest 200-gold clearance fee and we’ll pack up our tents by noon."',
          options: [
            {
              id: 'opt-s8-thiavo-sense-1',
              label: '[Sense Motive] Pierce Thiavo’s first lie—check his boots, crates, and crossbowmen’s nervous glances.',
              dc: 30,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's8_thiavo_lie_caught',
              outcomes: {
                criticalSuccess:
                  'Three stacked lies! No Kafira patron hired him—his crates hold crowbars for looting the hatchery, his boots are scorched from running away from the Cloud Dragon, AND he saw iron-masked Knights of the Squall scouts riding north two days ago!',
                success:
                  'Thiavo is bluffing hard—his crew tried robbing the ruins, got chased back by the dragon, and is hoping to con gold out of Sunbough before retreating.',
                failure:
                  'Thiavo’s smile stays slick as river oil, though his crossbowmen’s fingers hover suspiciously close to their triggers.',
              },
            },
            {
              id: 'opt-s8-thiavo-truce',
              label: '[Diplomacy / Deception] Call his bluff cleanly—offer safe passage and fair salvage rights to mundane copper in exchange for his map notes and immediate withdrawal!',
              skill: 'diplomacy',
              dc: 25,
              setsFlag: 's8_thiavo_truce',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Thiavo bursts out laughing and flips his dagger hilt-first: "Sharp teachers! Deal! Take my sketch of the dragon’s mural courtyard—and watch out north of Kituva, storm-cult riders are kidnapping folks!" (Full 80 XP Peaceful Bypass!)',
                success:
                  'Cornered by your calm logic, Thiavo shrugs, pockets a modest salvage charter, and marches his mercenaries peacefully out the south gate! (Full 80 XP Peaceful Bypass!)',
                failure:
                  'Thiavo’s grin turns icy: "Too smart for your own stoles, Professors—take ’em, lads!"',
              },
            },
            {
              id: 'opt-s8-thiavo-intimidate',
              label: '[Intimidation] Display your Lore-Speaker power and remind him what happened to the last thugs who crossed Sunbough in Kafira.',
              skill: 'intimidation',
              dc: 25,
              setsFlag: 's8_thiavo_truce',
              concludesConversation: true,
              outcomes: {
                success:
                  'Thiavo’s crossbowmen lower their prods immediately; he whistles a sharp retreat, tossing you his reconnaissance sketch before vanishing down the ridge! (Full 80 XP Peaceful Bypass!)',
                failure:
                  'Thiavo scoffs loudly to save face in front of his crew and lunges forward with twin blades!',
              },
            },
            {
              id: 'opt-s8-thiavo-fight',
              label: 'Refuse to bargain with tomb-looters—draw weapons and drive Thiavo’s mercenaries out of Red-Silt!',
              tone: 'Bold',
              concludesConversation: true,
              outcomes: {
                success:
                  'Thiavo vaults cleanly over the campfire with a flash of silver steel!',
              },
            },
          ],
        },
      },
    },

    's8-thiavo-combat': {
      id: 's8-thiavo-combat',
      type: 'combat',
      victoryFlag: 's8_thiavo_combat_won',
      title: 'Southern Gatehouse: Thiavo the Swift’s Mercenaries',
      location: 'Ruins of Red-Silt · Southern Gatehouse (24×32)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.thiavoMercenaries),
      allowPostCombatRecovery: true,
      nextNodeId: 's8-red-silt-hub',
    },

    // Red-Silt Drum Tower: Screaming Sulfur
    's8-sulfur-combat': {
      id: 's8-sulfur-combat',
      type: 'combat',
      victoryFlag: 's8_sulfur_combat_won',
      title: 'East Drum Tower: Screaming Sulfur Guardian',
      location: 'Ruins of Red-Silt · Circular Drum Tower (24×32)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.screamingSulfurTower),
      allowPostCombatRecovery: true,
      nextNodeId: 's8-red-silt-hub',
    },
    's8-residential-combat': {
      id: 's8-residential-combat',
      type: 'combat',
      title: 'The Residential Quarter',
      location: 'Ruins of Red-Silt · Residential Quarter',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.residentialMummies),
      victoryFlag: 's8_residential_cleared',
      victoryNarration:
        'The last of them folds back into the silt. More shapes stir further down the street, but they stay down as long as you keep walking.',
      allowPostCombatRecovery: true,
      nextNodeId: 's8-red-silt-hub',
    },

    // Red-Silt Sanctum A5: Spirit Naga Ssira-Veth
    's8-ssira-parley': {
      id: 's8-ssira-parley',
      type: 'conversation',
      title: 'Antique Sanctum (A5): Spirit Naga Ssira-Veth',
      location: 'Ruins of Red-Silt · Glazed Tile Sanctum (24×32)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.url,
      introNarration:
        'Inside a surprisingly dry sandstone gallery lined with shelves of cracked amphorae coils **Ssira-Veth**, an iridescent Spirit Naga wearing jade collar-rings. Coiled protectively beside her tail rests a pristine **Cloud-Glazed Amphora Vase** painted with a smiling silver dragon sharing tea beside Sunbough’s founding willow!',
      startTurnId: 'turn-s8-ssira-1',
      returnNodeId: 's8-red-silt-hub',
      nextNodeId: 's8-ssira-combat',
      turns: {
        'turn-s8-ssira-1': {
          id: 'turn-s8-ssira-1',
          speakerName: 'Ssira-Veth',
          speakerRole: 'Spirit Naga Antique Collector',
          text: '"Hssss—mind your muddy boots on my limestone mosaic! Another wave of clumsy two-legs come to smash priceless pottery? Unless you bring genuine respect for pre-flood ceramics, leave my gallery at once!"',
          options: [
            {
              id: 'opt-s8-ssira-craft',
              label: '[Crafting / Society] Praise the cobalt-cloud slipware technique on her amphorae and propose a formal Sunbough curatorial lease to borrow the Cloud-Glazed Vase!',
              skill: 'crafting',
              dc: 24,
              setsFlag: 's8_ssira_leased',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Ssira-Veth practically purrs with delight, sliding the **Cloud-Glazed Amphora Vase** gently across the tile: "At last, mortals with eyes! Show it to poor mad Ixama in the hatchery—she painted those clouds herself centuries ago!" (Relic recovered + Full 60 XP Bypass!)',
                success:
                  'Flattered by your genuine scholarship, Ssira-Veth signs a formal curatorial loan in chalk and entrusts you with the **Cloud-Glazed Amphora Vase**! (Relic recovered + Full 60 XP Bypass!)',
                failure:
                  'She hisses sharply at a minor historical slip, demanding 120 gp or a rare Kafira enamel trade before parting with the vase—you strike a brisk bargain and secure the **Cloud-Glazed Amphora Vase** anyway.',
              },
            },
            {
              id: 'opt-s8-ssira-diplomacy',
              label: '[Diplomacy] Offer to protect her gallery from Thiavo’s looters and sulfur eruptions if she lends you the dragon-painted vase to calm Ixama.',
              skill: 'diplomacy',
              dc: 28,
              setsFlag: 's8_ssira_leased',
              concludesConversation: true,
              outcomes: {
                success:
                  'Ssira-Veth taps her ringed chin thoughtfully: "A sane dragon neighbor means fewer roof-shattering roars over my porcelain! Take the vase—and return it unchipped!" (Relic recovered + Full 60 XP Bypass!)',
                failure:
                  'She drives a hard bargain for a signed Sunbough patronage scroll, yet finally nudges the **Cloud-Glazed Amphora Vase** into your pack.',
              },
            },
            {
              id: 'opt-s8-ssira-sense',
              label: '[Sense Motive] Read Ssira-Veth’s real attitude toward Cloud Dragon Ixama before making your offer.',
              dc: 23,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's8_ssira_clue_read',
              outcomes: {
                success:
                  'Beneath her haughty hiss, Ssira-Veth genuinely pities Ixama and misses the centuries when the dragon spoke lucidly about sky-poetry—appealing to curing Ixama’s grief wins her instantly!',
                failure:
                  'Her amber eyes glint shrewdly behind coiled scales as she guards her porcelain shelves.',
              },
            },
            {
              id: 'opt-s8-ssira-trade',
              label: '[Trade] Offer an ornate Kafira porcelain cup and 50 gp credit from your campus stipend to purchase the Cloud-Glazed Amphora Vase cleanly.',
              tone: 'Pragmatic',
              setsFlag: 's8_ssira_leased',
              concludesConversation: true,
              outcomes: {
                success:
                  'Ssira-Veth examines the Kafira glaze approvingly and trades the **Cloud-Glazed Amphora Vase** with a graceful nod! (Relic recovered!)',
              },
            },
          ],
        },
      },
    },
    's8-ssira-combat': {
      id: 's8-ssira-combat',
      type: 'combat',
      title: 'The Keeper of the Sanctum',
      location: 'Ruins of Red-Silt · Glazed Tile Sanctum (24×32)',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.ssiraGallery),
      victoryFlag: 's8_ssira_defeated',
      victoryNarration:
        'The naga’s coils go still among her porcelain. The cloud-glazed vase is standing where she left it, without a scratch.',
      allowPostCombatRecovery: true,
      nextNodeId: 's8-red-silt-hub',
    },

    // Red-Silt Mural Courtyard A6: Bog Mummy Amalgamation
    's8-mural-combat': {
      id: 's8-mural-combat',
      type: 'combat',
      victoryFlag: 's8_mural_combat_won',
      title: 'Mural Courtyard (A6): Bog Mummy Amalgamation',
      location: 'Ruins of Red-Silt · Collapsed Mural Hall (24×32)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.bogMummyAmalgamation),
      allowPostCombatRecovery: true,
      nextNodeId: 's8-mural-relics',
    },

    's8-mural-relics': {
      id: 's8-mural-relics',
      type: 'conversation',
      title: 'Secrets of the Sunbough-Dragon Mural',
      location: 'Ruins of Red-Silt · Mural Courtyard (A6)',
      introNarration:
        'As the sulfur-encrusted undead collapses into wet peat, sunlight cuts through the roofless hall onto a breathtaking wall mosaic: **Cloud Dragon Ixama** reclining beside Sunbough’s earliest teachers while silver-shelled hatchlings play beneath a glowing willow. From the fallen mummy’s grasp you recover a **Cloud Dragon Rune Bracelet**, and half-buried in the rubble lies a loose **Mosaic Name Tile** spelling *"IXAMA"* in ancient Draconic!',
      startTurnId: 'turn-s8-mural-1',
      returnNodeId: 's8-red-silt-hub',
      nextNodeId: 's8-red-silt-hub',
      turns: {
        'turn-s8-mural-1': {
          id: 'turn-s8-mural-1',
          speakerName: 'Mural Courtyard Inspection',
          speakerRole: 'Red-Silt Archaeological Discovery',
          text: 'Your silver charms gleam faintly clean again as a lake breeze clears the mist. You have secured TWO major relics here—how do you document the courtyard before heading back to the ruins hub?',
          options: [
            {
              id: 'opt-s8-mural-rubbing',
              label: '[Society / Arcana] Take full charcoal rubbings of the Draconic treaty verse alongside the Rune Bracelet and Mosaic Name Tile.',
              skill: 'arcana',
              dc: 20,
              setsFlag: 's8_relic_dragon_rune_bracelet',
              concludesConversation: true,
              outcomes: {
                success:
                  'The verse reveals the exact Sunbough greeting Ixama cherished: *"May the wind carry your clutch higher than the storm!"* Both the **Rune Bracelet** and **Mosaic Name Tile** are safely wrapped.',
                failure:
                  'You secure both the **Cloud Dragon Rune Bracelet** and the **Mosaic Name Tile** safely in your satchel.',
              },
            },
            {
              id: 'opt-s8-mural-eggs-clue',
              label: '[Perception / Seek] Search the collapsed mosaic border for clues to what broke Ixama’s heart.',
              dc: 24,
              isSecret: true,
              checkAction: 'seek',
              setsFlag: 's8_relic_mosaic_name_tile',
              concludesConversation: true,
              outcomes: {
                success:
                  'Burned red-salt stains scar the lower panel showing a sudden volcanic gas eruption from Silt-Red Lake—explaining why Ixama’s hatchlings petrified and why her mind fractures whenever sulfur rises!',
                failure:
                  'You pack the **Cloud Dragon Rune Bracelet** and **Mosaic Name Tile** carefully for the Sealed Hatchery.',
              },
            },
            {
              id: 'opt-s8-mural-pack',
              label: 'Collect both the Cloud Dragon Rune Bracelet and Mosaic Name Tile and return to the Red-Silt hub.',
              setsFlag: 's8_relic_dragon_rune_bracelet',
              concludesConversation: true,
              outcomes: {
                success:
                  'With two more memory-relics in hand, you step back onto the sunlit courtyard tiles.',
              },
            },
            {
              id: 'opt-s8-mural-nature-lake',
              checkAction: 'recall-knowledge-material-taste',
              label: '[Nature / Survival] Taste a sample of the mineral crust clinging to the mural’s lower tiles to gauge whether Silt-Red Lake’s sulfur vents are stirring again.',
              skill: 'nature',
              dc: 23,
              isSecret: true,
              setsFlag: 's8_relic_mosaic_name_tile',
              concludesConversation: true,
              outcomes: {
                success:
                  'The vent is dormant today—meaning Ixama’s anguish right now is memory and grief, not active poison! Calm words paired with her relics will pierce straight through her storm-fog.',
                failure:
                  'The red crust tastes sharply of iron and brine; you wrap both relics carefully and head back to the hub.',
              },
            },
          ],
        },
      },
    },

    // ── 7. SEALED HATCHERY CLIMAX: CLOUD DRAGON IXAMA (5-RELIC REMIND) ────
    's8-ixama-parley': {
      id: 's8-ixama-parley',
      type: 'conversation',
      title: 'Sealed Hatchery (A7): Cloud Dragon Ixama’s Awakening',
      location: 'Ruins of Red-Silt · Sealed Hatchery (24×32)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.url,
      introNarration:
        'Inside the high-vaulted stone hatchery, swirling white vapor coils around an altar cradling **three petrified silver-veined eggs**. Descending from the fractured rafters with thunder echoing in her throat is **Ixama**—a magnificent Huge **Cloud Dragon** whose iridescent scales are streaked with stinging red silt. Her eyes swim with toxic confusion and centuries of heartbreak as she snarls at your Sunbough stoles!',
      startTurnId: 'turn-s8-ixama-1',
      returnNodeId: 's8-ixama-combat',
      nextNodeId: 's8-ixama-combat',
      turns: {
        'turn-s8-ixama-1': {
          id: 'turn-s8-ixama-1',
          speakerName: 'Ixama, Cloud Dragon of Red-Silt',
          speakerRole: 'Ancient Guardian (Poison-Maddened)',
          text: '"THIEVES! Ash-breathers! Every century two-legs creep back to steal my sleeping clutch—my head burns with red fog—tell me ONE reason I should not sweep your bones into Silt-Red Lake!"',
          options: [
            {
              id: 'opt-s8-ixama-remind-relics',
              label: '[Remind Climax · Diplomacy / Performance] Kneel peacefully, lay out your recovered Sunbough Chart, Cloud-Glazed Vase, Rune Bracelet, and Mosaic Name Tile, and speak her true name: "Ixama!"',
              skill: 'diplomacy',
              dc: 24,
              setsFlag: 's8_ixama_pacified',
              concludesConversation: true,
              choice: {
                id: 's8_ixama_resolution',
                value: 'pacified_remind_pact',
                summary: 'Presented Red-Silt’s ancient relics to clear Ixama’s sulfur-haze and renewed Sunbough’s forgotten treaty.',
                traits: ['compassionate', 'diplomatic', 'scholarly'],
              },
              outcomes: {
                criticalSuccess:
                  'Lightning flickers—then fades into soft golden rain! Ixama’s vast silver snout lowers gently beside the Cloud-Glazed Vase and her Mosaic Name Tile. "Sun... Sunbough? The willow teachers remembered my name?" Tears hiss into clean mist as she honors your cohort as sworn **Keepers of Red-Silt**, unlocking Practical Research and Cloud Dragon Disciple insights! (Full 120 XP Climax Bypass!)',
                success:
                  'One by one, the relics anchor Ixama’s splintered memory until the crimson haze clears from her eyes. Bowing her crested head beside the petrified eggs, she renews her ancient treaty with Sunbough and welcomes your cohort to study Red-Silt in peace! (Full 120 XP Climax Bypass!)',
                failure:
                  'A fresh plume of volcanic gas makes Ixama shriek in agony, mistaking your relics for taunts—her wings snap wide for battle!',
              },
            },
            {
              id: 'opt-s8-ixama-medicine',
              label: '[Medicine / Nature] Channel clean air or purifying healing toward her sulfur-burned lungs while gently gesturing toward the petrified eggs.',
              skill: 'medicine',
              dc: 25,
              setsFlag: 's8_ixama_pacified',
              concludesConversation: true,
              choice: {
                id: 's8_ixama_resolution',
                value: 'pacified_healed_lungs',
                summary: 'Purged the volcanic red-silt toxin from Ixama’s lungs, restoring her lucidity and peace.',
                traits: ['compassionate', 'healer'],
              },
              outcomes: {
                success:
                  'As the stinging lake-toxin dissolves from her throat, Ixama gasps in sudden clarity, recognizing your Sunbough spirit masks and bowing gracefully in gratitude! (Full 120 XP Climax Bypass!)',
                failure:
                  'The ancient poison runs too deep for a single swift remedy—Ixama unleashes a crackling gale!',
              },
            },
            {
              id: 'opt-s8-ixama-sense',
              label: '[Sense Motive / Recall Knowledge] Gauge how close Ixama’s lucidity sits beneath the volcanic madness before making your appeal.',
              dc: 23,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's8_relic_petrified_eggs',
              outcomes: {
                success:
                  'She keeps shielding the **three petrified eggs** even while roaring—honoring her grief for her clutch and speaking her name calmly will pierce the sulfur fog!',
                failure:
                  'Static crackles sharply around her horns; one wrong move will trigger her thunderous breath.',
              },
            },
            {
              id: 'opt-s8-ixama-combat-choice',
              label: 'Shield your students behind the hatchery pillars and engage the Cloud Dragon in decisive combat!',
              tone: 'Bold',
              concludesConversation: true,
              outcomes: {
                success:
                  'Ixama coils skyward through the cracked vault ceiling, lightning arcing across her jaws!',
              },
            },
          ],
        },
      },
    },

    's8-ixama-combat': {
      id: 's8-ixama-combat',
      type: 'combat',
      victoryFlag: 's8_ixama_combat_won',
      title: 'Climax: Cloud Dragon Ixama of Red-Silt',
      location: 'Ruins of Red-Silt · Sealed Hatchery (24×32)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.ixamaCloudDragon),
      allowPostCombatRecovery: true,
      nextNodeId: 's8-downtime-hub',
    },

    // ── 8. THREE-MONTH FIELD DOWNTIME: RESEARCH VS. KITUVA RESTORATION ─────
    's8-downtime-hub': {
      id: 's8-downtime-hub',
      type: 'conversation',
      title: 'Three Months of Field Downtime: Red-Silt & Kituva',
      location: 'Red-Silt Research Camp & Kituva Stilt-Village',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.drownedReachesOverview.url,
      introNarration:
        'With the **Ruins of Red-Silt** secured, your student cohort pitches canvas tents beneath the sandstone arches for **three full months** of field work. Each month you balance **Practical Research** inside Red-Silt’s ancient halls (earning branch advances and Cloud Dragon Disciple lore) against marching north to **Rebuild Kituva’s** rotting stilts, granaries, and warning palisades alongside **Kolnaka**.\n\n*(Tip: You can also allocate each of your 3 downtime months individually with live d20 rolls on the **Expedition & Julara** tab in the Campus Hub!)*',
      startTurnId: 'turn-s8-dt-1',
      returnNodeId: 's8-debrief',
      nextNodeId: 's8-debrief',
      turns: {
        'turn-s8-dt-1': {
          id: 'turn-s8-dt-1',
          speakerName: 'Expedition Downtime Council',
          speakerRole: 'Three-Month Field Allocation',
          text: 'Dario spreads the research ledgers beside Kolnaka’s timber survey: "Three quiet months before the winter squalls peak, Lore-Speakers. How will our cohort divide our sweat between Sunbough’s archives and Kituva’s walls?"',
          options: [
            {
              id: 'opt-s8-dt-fortify-kituva',
              label: '[Focus: Fortify Kituva (5+ Restoration Pts)] Pour every spare timber, ward, and student shift into turning Kituva into a sturdy stilt-stronghold!',
              skill: 'crafting',
              dc: 24,
              setsFlag: 's8_kituva_fortified',
              concludesConversation: true,
              choice: {
                id: 's8_downtime_priority',
                value: 'fortify_kituva',
                summary: 'Prioritized rebuilding Kituva’s stilt shelters, granary, and watch palisades across all three months.',
                traits: ['compassionate', 'protective'],
              },
              outcomes: {
                success:
                  'By Month 3, Kituva shines with iron-braced stilts, hidden reed-escape skiffs, and brass alarm bells—Kolnaka weeps with pride, and your students beam with honest calluses!',
                failure:
                  'Even with storm delays, your cohort reinforces the core stilt-halls and watchtowers cleanly.',
              },
            },
            {
              id: 'opt-s8-dt-balanced',
              label: '[Balanced Charter (3–4 Restoration Pts + Research)] Split the three months evenly—half Practical Research in Red-Silt, half reinforcing Kituva’s homes!',
              skill: 'society',
              dc: 24,
              setsFlag: 's8_kituva_restored',
              concludesConversation: true,
              choice: {
                id: 's8_downtime_priority',
                value: 'balanced_expedition',
                summary: 'Balanced Red-Silt Practical Research with substantial Kituva structural restoration.',
                traits: ['balanced', 'scholarly'],
              },
              outcomes: {
                success:
                  'Your initiates publish glowing field treatises on Red-Silt’s draconic masonry while leaving Kituva’s granary and main walkways sturdy for the storm season.',
                failure:
                  'Both projects advance steadily—giving your cohort solid research notes and sturdy timber braces in Kituva.',
              },
            },
            {
              id: 'opt-s8-dt-dragon-research',
              label: '[Focus: Deep Practical Research] Dedicate your cohort to cataloging Ixama’s pre-flood sky-runes, unlocking Cloud Dragon Disciple scholarship!',
              skill: 'arcana',
              dc: 25,
              setsFlag: 's8_dragon_disciple_unlocked',
              concludesConversation: true,
              choice: {
                id: 's8_downtime_priority',
                value: 'deep_practical_research',
                summary: 'Dedicated the three-month expedition to intensive Practical Research at Red-Silt, unlocking Cloud Dragon Disciple insights.',
                traits: ['scholarly', 'ambitious'],
              },
              outcomes: {
                success:
                  'Breakthrough! Your scholars decode Red-Silt’s ancient draconic harmonics, unlocking Cloud Dragon Disciple insights—though Kituva’s outer stilts remain lightly patched.',
                failure:
                  'Your notebooks brim with invaluable draconic rubbings as winter rains darken the northern horizon.',
              },
            },
            {
              id: 'opt-s8-dt-joint-festival',
              label: '[Living Bridge] Invite Kituva’s boatwrights to teach your students storm-carpentry while your initiates teach Kituva children protective cantrips!',
              skill: 'diplomacy',
              dc: 24,
              setsFlag: 's8_kituva_fortified',
              concludesConversation: true,
              choice: {
                id: 's8_downtime_priority',
                value: 'community_exchange',
                summary: 'Merged Practical Research with Kituva rebuilding through a joyful two-way craft and magic exchange.',
                traits: ['visionary', 'compassionate'],
              },
              outcomes: {
                success:
                  'By the third moon, Red-Silt and Kituva feel like sister communities—leaving sturdy storm-shelters AND groundbreaking community-magic notes! *(Sets Kituva Fortified + Downtime Complete.)*',
                failure:
                  'Neighbors and initiates grow deeply fond of one another while patching the village’s central boardwalks.',
              },
            },
          ],
        },
      },
    },

    // ── 9. SESSION 8 DEBRIEF (LEVEL 9) ─────────────────────────────────────
    's8-debrief': {
      id: 's8-debrief',
      type: 'debrief',
      title: 'Session 8 Complete — Red-Silt Secured & Level 9 Reached!',
      location: 'Red-Silt Research Camp · Silt-Red Lake',
      xpAward: 1000,
      // 750 gp for the party of four.
      goldAwardPerPc: 187.5,
      reputationAward: 4,
      factionAffected: 'Grand Archive',
      setsFlag: 's8_downtime_complete',
      baseSummary:
        'Three fruitful months of Practical Research and Kituva stewardship draw to a close as your cohort reaches **Level 9**! Your first class of Sunbough initiates stands taller, wiser, and deeply loyal to your leadership.\n\nYet on the final twilight of the third month, a mud-spattered runner stumbles breathless through the southern arches of Red-Silt shouting a single terrifying word: ***"KITUVA!"***',
      chronicleSummary:
        'Completed Book 3, Chapter 1 (The Missing Student & Ruins of Red-Silt): inducted as Lore-Speaker faculty, guided five Teacher Life arcs, resolved Iboka’s Kituva crossroads, cleared Red-Silt & Cloud Dragon Ixama, and completed three months of Practical Research & Kituva Restoration (Level 9).',
      nextArcTeaser:
        'Next in Chapter 9 (Vanished Villagers & Savanna Scale-Lords): Kituva has been raided. Follow the Knights of the Squall across the Baobab Plains before the trail washes out.',
    },
  },
};
