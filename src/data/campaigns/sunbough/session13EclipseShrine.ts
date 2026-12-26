import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK4_ENCOUNTER_MAP } from './encountersBook4';
import { SUNBOUGH_BOOK4_MAPS } from './maps';

/**
 * Book 4, Chapter 2: Raising the Sun — The Shrine of the Eclipse (Levels 13 -> 14).
 * Session 13 of Canopy of a Thousand Voices ("Secrets of the Sun-Temple").
 *
 * Covers:
 * - Hilltop decoy temple of Mzala-Jimbua (Ground Floor 18×12): Grave Karina ambush &
 *   Rebel Lieutenant Sewel’s sanctuary camp (Radiant Pride truce & secret staircase).
 * - Shrine of the Eclipse Level 1 Hub (30×40): A9 Sunburst Mosaic Hall (Three Iron Wardens
 *   + Elder Sun Statue epithets), A10 Overgrown Temple Gardens (Gambula of the Reeds
 *   peaceful truce bypass OR combat), A12 Refectory Shapechanger, A14 Inner Sanctum
 *   (Twin Solar-Burst Husks), A15 Breached Ritual Hall (Sir Umanda honor trial bypass OR
 *   duel), and A16 Eclipse Chamber skylight pull-down + Dajerma’s Glorious Apotheosis!
 * - Shrine of the Eclipse Level 2 Hub (30×40): A18 Restless Soul Swarms, A19–A20 Radiant
 *   Dormitory (Three Shining Children & Twilight Lantern), A21 Flooded Library (Three
 *   Flood-Wights & Celestial Concordance), and A22 Subterranean River Cavern (Azure Worms
 *   with Dajerma/Gambula payoffs) -> A23 Archive (Four Tablets of Fire, Midday Lantern &
 *   Golden Plate Map of Osibura).
 * - Return to Mzala: Locking in Wakena’s Reforms while keeping the Golden Plate Map safe!
 */
export const SUNBOUGH_SESSION_13_ECLIPSE_SHRINE: SessionModule = {
  id: 'sunbough-s13-eclipse-shrine',
  schemaVersion: 2,
  sessionNumber: 13,
  title: 'Raising the Sun (Shrine of the Eclipse)',
  subtitle: 'Book 4, Chapter 2 · Three-Floor Temple, Gambula, Sir Umanda, Dajerma’s Apotheosis & Golden Map',
  golarionRegion: 'Hilltop Mzala-Jimbua & The Subterranean Shrine of the Eclipse',
  levelRange: { min: 13, max: 14 },
  advancementXp: 1000,
  downtimeDays: 14,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  ventureCaptain: 'Rebel Lieutenant Sewel & Speaker Kiruka',
  summary:
    'Trek to the ruined hilltop temple of Mzala-Jimbua, forge an alliance with Rebel Lieutenant Sewel and Gambula of the Reeds, descend through two interlocking subterranean floors lit by the Twilight and Midday Lanterns, free the imprisoned eclipse goddess Dajerma beneath a shattered skylight, brave the Azure Worms guarding Archive A23 to recover the Tablets of Fire and the Golden Plate Map of Osibura, and lock in Mzala’s open-gate reforms!',
  continuityNotes:
    'Pays off Session 12’s Radiant Pride alliance (Sewel), Wakena’s Royal Commission, and Chronicler Wekes’s lantern clues—while planting Gambula’s spear-volley support, Dajerma’s Total Solar Eclipse miracle (Session 15 Wave 5!), and the Golden Plate Map launching Session 14.',
  foreshadowingSeeds: [
    {
      id: 'seed-b4-dajerma-eclipse',
      title: 'Dajerma’s Ascended Eclipse Blessing',
      hintText:
        'Freed beneath real sunlight and moonlight in Chamber A16, the Sun-Mother of Eclipses remembers your cohort’s mercy—and will darken the heavens themselves during Session 15’s finale!',
      originSession: 13,
      status: 'seeded',
      triggerFlag: 's13_dajerma_ascended',
    },
    {
      id: 'seed-b4-osibura-golden-map',
      title: 'The Golden Plate Map of Osibura',
      hintText:
        'Etched beside the Tablets of Fire in Archive A23, a shimmering golden map charts a hidden sanctuary city deep inside the Howling Canopy—far from Sol-King Wakena’s grasp.',
      originSession: 13,
      status: 'seeded',
      triggerFlag: 's13_golden_map_found',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s13-dajerma-skylight',
      question:
        'Pulling down Chamber A16’s ancient carved ceiling let living sunlight and moonlight wash over a goddess imprisoned for centuries. How did witnessing Dajerma’s Apotheosis reshape your view of Mzala’s forgotten faiths?',
      requiresFlag: 's13_dajerma_ascended',
      priority: 15,
      dmNote: 'Celebrates Chapter 2’s centerpiece environmental climax & Sir Umanda’s peaceful release.',
    },
    {
      id: 'refl-s13-gambula-truce',
      question:
        'Both Gambula of the Reeds and Sir Umanda could be met with steel or met with honor. Which unexpected subterranean ally changed your descent through the Shrine of the Eclipse?',
      priority: 14,
      dmNote: 'Highlights Book 4’s deep nonviolent negotiation paths inside a classic dungeon crawl.',
    },
    {
      id: 'refl-s13-golden-map-secret',
      question:
        'Returning the four Tablets of Fire locked in Mzala’s open-gate reforms—yet keeping the Golden Plate Map of Osibura out of Wakena’s war-room meant hiding a monumental discovery. Do you feel justified in keeping Osibura’s secret?',
      requiresFlag: 's13_golden_map_found',
      priority: 13,
      dmNote: 'Bridges Chapter 2 cleanly into Chapter 3’s expedition.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's13-gambula-parley',
      defaultTargetId: 's13-gambula-combat',
      targetNodeId: 's13-level1-hub',
      requiresFlag: 's13_gambula_allied',
      label: 'Broker a Peaceful Fey Truce with Gambula of the Reeds (Full Low XP, Deflecting Branch & Azure Worm Spear-Volley Support!)',
      xpReward: 60,
    },
    {
      fromNodeId: 's13-umanda-parley',
      defaultTargetId: 's13-umanda-combat',
      targetNodeId: 's13-dajerma-approach',
      requiresFlag: 's13_umanda_honor_pass',
      label: 'Swear the Oath of the Eclipse to Sir Umanda—Passing A15 Without Bloodshed to Free Dajerma (Full 80 XP Honorable Bypass)',
      xpReward: 80,
    },
  ],
  startNodeId: 's13-jimbua-ambush',
  nodes: {
    // ── 1. MZALA-JIMBUA GROUND FLOOR: GRAVE KARINAS & LIEUTENANT SEWEL ─────
    's13-jimbua-ambush': {
      id: 's13-jimbua-ambush',
      type: 'combat',
      victoryFlag: 's13_jimbua_ambush_won',
      title: 'Mzala-Jimbua Courtyard: Grave Karina Ambush',
      location: 'Shrine of the Eclipse · Ground Floor Ruined Colonnade (18×12)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.graveDangers),
      allowPostCombatRecovery: true,
      nextNodeId: 's13-sewel-parley',
    },

    's13-sewel-parley': {
      id: 's13-sewel-parley',
      type: 'conversation',
      title: 'Chamber A4 Sanctuary: Rebel Lieutenant Sewel',
      location: 'Mzala-Jimbua · Ground Floor Hidden Camp',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.eclipseCrossSection.url,
      introNarration:
        'Dust settles across the shattered temple pews as a weathered stone door cracks ajar inside **Chamber A4**. Standing beside three cautious **Radiant Pride** scouts is **Rebel Lieutenant Sewel**, brass spear leveled—until she catches sight of your Sunbough spirit masks and the deep carved stairwell plunging beneath the hillside!',
      startTurnId: 'turn-s13-sewel-1',
      returnNodeId: 's13-level1-hub',
      nextNodeId: 's13-level1-hub',
      turns: {
        'turn-s13-sewel-1': {
          id: 'turn-s13-sewel-1',
          speakerName: 'Rebel Lieutenant Sewel',
          speakerRole: 'Radiant Pride Field Scout',
          text: '"Hold right there! Sol-King Wakena’s Jackal Guards never brave the Karinas up here—which means either you’re Sihara’s new Sunbough friends, or you’re very lost diplomats. Why are you digging beneath Mzala-Jimbua?"',
          options: [
            {
              id: 'opt-s13-sew-pride-sign',
              label: '[Diplomacy / Radiant Pride Signet] Flash Sihara’s cistern token and explain that retrieving the Tablets locks in open-gate reforms without bloodshed!',
              skill: 'diplomacy',
              dc: 29,
              setsFlag: 's13_sewel_allied',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Sewel lowers her spear immediately and sketches the entire three-floor cutaway! She warns you about the **Iron Wardens in A9**, **Gambula’s fey in A10**, the **Twilight & Midday Lantern locks**, and whispers that a forgotten goddess sleeps behind A15!',
                success:
                  'Sewel welcomes your cohort to rest safely in A4 anytime and shares her scouts’ map of the upper Level 1 corridors!',
                failure:
                  'Sewel stays guarded, yet agrees to leave the descending staircase uncontested while you explore.',
              },
            },
            {
              id: 'opt-s13-sew-sense',
              label: '[Secret Sense Motive] Notice the silver crescent charm Sewel clutches—gauge what she truly hopes lies below.',
              dc: 30,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's13_sewel_dajerma_hope',
              outcomes: {
                criticalSuccess:
                  'Sewel isn’t just hiding from patrols—she came hoping to find proof that **Dajerma, Sun-Mother of Eclipses**, still lives beneath the stones! Promising to look for Dajerma wins her wholehearted devotion!',
                success:
                  'Sewel’s reverence for the eclipsed sun is deeply personal; she cares far more about rescuing forgotten sacred truth than hoarding gold.',
                failure:
                  'Sewel’s expression remains steady and disciplined beneath her hood.',
              },
            },
            {
              id: 'opt-s13-sew-religion',
              label: '[Religion] Speak gently of Dajerma’s eclipse balance and promise to honor whatever living divinity rests below.',
              skill: 'religion',
              dc: 30,
              setsFlag: 's13_sewel_allied',
              concludesConversation: true,
              outcomes: {
                success:
                  'Sewel’s eyes brighten with awe—she hands you spare healing elixirs and declares A4 a safe rest camp for your entire expedition!',
                failure:
                  'Sewel nods soberly, unlocking the iron grate down into Level 1.',
              },
            },
            {
              id: 'opt-s13-sew-medicine',
              label: '[Medicine] Tend the Karina-claw wounds on Sewel’s junior scout before asking a single favor.',
              skill: 'medicine',
              dc: 29,
              setsFlag: 's13_sewel_allied',
              concludesConversation: true,
              outcomes: {
                success:
                  'Actions speak louder than politics: Sewel gratefully shares her floor-notes and pledges to guard your retreat shaft!',
                failure:
                  'Your clean bandages earn quiet thanks as Sewel points down the ancient sandstone stairs.',
              },
            },
          ],
        },
      },
    },

    // ── 2. SHRINE OF THE ECLIPSE LEVEL 1 HUB (30×40) ───────────────────────
    's13-level1-hub': {
      id: 's13-level1-hub',
      type: 'hub',
      title: 'Shrine of the Eclipse — Level 1 Sanctuaries (30×40)',
      location: 'Subterranean Shrine of the Eclipse · Upper Floor (A9–A16)',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.url,
      restAvailability: 'full',
      narration:
        'Cool sandstone corridors lined with alternating sun-gold and moon-silver reliefs open before you. Ahead sprawls the **Sunburst Mosaic Hall (A9)**, flanked by the bioluminescent **Temple Gardens (A10)**, the quiet **Refectory Kitchens (A12)**, the luminous **Inner Sanctum (A14)**, and the southern interlocking seal guarding **Sir Umanda’s Ritual Hall (A15)** and **Dajerma’s Eclipse Chamber (A16)**! *(Tip: Track your Lantern Relics, Gambula Truce, and Dajerma’s Apotheosis on the **Sun-Temple & Siege** Campus Hub tab!)*',
      maxTimeSegments: 5,
      minTimeSegmentsRequired: 3,
      segmentMinutes: 60,
      climaxNodeId: 's13-umanda-parley',
      climaxLabel: 'Unlock the Interlocking Eclipse Gate -> A15 Sir Umanda & A16 Dajerma’s Apotheosis!',
      leads: [
        {
          id: 'lead-s13-a9-mosaic',
          title: 'A9 Sunburst Mosaic Hall: Three Iron Wardens & Elder Sun Statues',
          location: 'Level 1 · Central Mosaic Hall',
          category: 'Optional Combat',
          description: 'Invoke the three flanking Elder Sun Statues’ ancient epithets to turn radiant fire on the Iron Wardens!',
          targetNodeId: 's13-a9-mosaic-prep',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s13-a10-gardens',
          title: 'A10 Overgrown Temple Gardens: Gambula of the Reeds (Truce or Fight)',
          location: 'Level 1 · West Garden Wing',
          category: 'Conversation',
          description: 'Parley with the subterranean reed-fey leader for the Deflecting Branch and spear-volley support in Level 2!',
          targetNodeId: 's13-gambula-parley',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s13-a12-kitchen',
          title: 'A12 Shrine Refectory: The Disguised Pilgrim Shapechanger',
          location: 'Level 1 · Southwest Refectory',
          category: 'Optional Combat',
          description: 'See through a trembling "trapped pilgrim" amid the copper cauldrons before the predator ambushes your flank!',
          targetNodeId: 's13-a12-kitchen-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s13-a14-sanctum',
          title: 'A14 Inner Sanctum: Luminous Basin & Twin Solar-Burst Husks',
          location: 'Level 1 · East Purification Basin',
          category: 'Optional Combat',
          description: 'Cleanse the blinding solar martyrs guarding the eastern purification pool and claim the Greater Censer.',
          targetNodeId: 's13-a14-sanctum-combat',
          timeCostSegments: 1,
        },
      ],
    },

    // ── 2A. A9 SUNBURST MOSAIC HALL PREP + COMBAT ──────────────────────────
    's13-a9-mosaic-prep': {
      id: 's13-a9-mosaic-prep',
      type: 'conversation',
      title: 'A9 Sunburst Mosaic Hall: Epithets of the Elder Sun Pantheon',
      location: 'Level 1 · Central Mosaic Hall',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.url,
      introNarration:
        'Three towering **Iron Wardens** creak to life across a dazzling sunburst floor mosaic as golden runes ignite along three flanking statues of the forgotten Elder Sun Pantheon. Their bronze throats hum with stored solar charge—awaiting the reverent ancient epithets!',
      startTurnId: 'turn-s13-a9-1',
      returnNodeId: 's13-a9-mosaic-combat',
      nextNodeId: 's13-a9-mosaic-combat',
      turns: {
        'turn-s13-a9-1': {
          id: 'turn-s13-a9-1',
          speakerName: 'Inscribed Sunburst Plinths',
          speakerRole: 'Ancient Shrine Mechanism',
          text: 'Three iron guardians raise heavy sun-halberds in unison, yet each statue alcove bears an incomplete verse of dawn, zenith, and twilight...',
          options: [
            {
              id: 'opt-s13-a9-religion',
              label: '[Secret Religion] Chant the true epithets of the Elder Sun Pantheon aloud to command the statues’ radiant crossfire!',
              skill: 'religion',
              dc: 31,
              isSecret: true,
              setsFlag: 's13_sun_statues_activated',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'All three statues flare with warm golden beams that sear the Iron Wardens’ joints before combat even opens—giving your party a decisive tactical advantage!',
                success:
                  'Two statues answer your chant with radiant bolts, forcing the Iron Wardens off-balance!',
                failure:
                  'The statues remain dormant stone as the three Iron Wardens march straight down the mosaic!',
              },
            },
            {
              id: 'opt-s13-a9-arcana',
              label: '[Arcana / Crafting] Read the construct runes on the wardens’ chests to spot their lightning/electricity grounding vulnerability!',
              skill: 'arcana',
              dc: 25,
              setsFlag: 's13_wardens_analyzed',
              concludesConversation: true,
              outcomes: {
                success:
                  'You map their golem-plate seams cleanly, calling out spacing and non-fire strike angles to your party!',
                failure:
                  'The wardens close rapidly before you finish decoding their chest-glyphs—prepare for battle!',
              },
            },
            {
              id: 'opt-s13-a9-thievery',
              label: '[Thievery] Wedge a brass prism mirror into the floor seam to disrupt the wardens’ linked marching rhythm.',
              skill: 'thievery',
              dc: 30,
              concludesConversation: true,
              outcomes: {
                success:
                  'Sparks snap across the mosaic, staggering the middle Iron Warden’s opening stride!',
                failure:
                  'The mirror shatters harmlessly beneath an iron greave—roll initiative!',
              },
            },
            {
              id: 'opt-s13-a9-brace',
              label: '[Athletics] Claim the western colonnade high ground immediately to funnel the three Iron Wardens one by one!',
              skill: 'athletics',
              dc: 29,
              concludesConversation: true,
              outcomes: {
                success:
                  'Your frontline locks the narrow pillar lanes cleanly before the constructs can surround your casters!',
                failure:
                  'The Iron Wardens fan smoothly across the sunburst tiles—weapons ready!',
              },
            },
          ],
        },
      },
    },

    's13-a9-mosaic-combat': {
      id: 's13-a9-mosaic-combat',
      type: 'combat',
      victoryFlag: 's13_a9_mosaic_combat_won',
      title: 'A9 Sunburst Mosaic Hall: Three Iron Wardens',
      location: 'Shrine of the Eclipse · Level 1 Mosaic Hall (30×40)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.sunGodShrine),
      allowPostCombatRecovery: true,
      nextNodeId: 's13-level1-hub',
    },

    // ── 2B. A10 OVERGROWN TEMPLE GARDENS: GAMBULA PARLEY / COMBAT ──────────
    's13-gambula-parley': {
      id: 's13-gambula-parley',
      type: 'conversation',
      title: 'A10 Overgrown Temple Gardens: Gambula of the Reeds',
      location: 'Level 1 · Bioluminescent West Garden',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.url,
      introNarration:
        'Emerald moss and glowing lotus reeds carpet the western cloister around a trickling subterranean spring. Perched atop an overgrown fountain sits **Gambula of the Reeds**—a mischievous, sharp-eyed riverland fey crowned with glowing lily-pads, flanked by a coiled vine-jawed **Reed-Snapper** and six dart-wielding sprites hiding in the leaves.',
      startTurnId: 'turn-s13-gambula-1',
      returnNodeId: 's13-gambula-combat',
      nextNodeId: 's13-gambula-combat',
      turns: {
        'turn-s13-gambula-1': {
          id: 'turn-s13-gambula-1',
          speakerName: 'Gambula of the Reeds',
          speakerRole: 'Sovereign of the Subterranean Garden',
          text: '"Halt, tall sun-boots! Trample one of my lantern-lilies and Snappy eats your ankles! Unless... wait—those wooden masks smell of living boughs! Are you ruin-thieves, or do you know how to pay proper courtesy to a garden’s sovereign?"',
          options: [
            {
              id: 'opt-s13-gam-nature',
              label: '[Nature] Kneel respectfully beside the spring, offer fresh Sunbough seed-blessings, and ask Gambula’s leave to pass peacefully! (Peaceful Bypass)',
              skill: 'nature',
              dc: 30,
              setsFlag: 's13_gambula_allied',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Gambula claps with delight! She gifts you her woven **Deflecting Branch** AND promises her fey spear-band will rain cover-fire from the upper ledges when you face the **Azure Worms in A22**! (Full Low XP Peaceful Truce!)',
                success:
                  'Gambula declares your cohort Friends of the Reed-Spring, gifting the **Deflecting Branch** and promising fey support down in the river cavern! (Full Low XP Peaceful Truce!)',
                failure:
                  'Snappy hisses sharply at a clumsy gesture—Gambula laughs and signals the vines to tangle your boots!',
              },
            },
            {
              id: 'opt-s13-gam-diplomacy',
              label: '[Diplomacy / Performance] Trade a witty riverland riddle and promise to drive out the ravenous Azure Worms shaking Gambula’s spring from below! (Peaceful Bypass)',
              skill: 'diplomacy',
              dc: 30,
              setsFlag: 's13_gambula_allied',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  '"OH! Those awful turquoise tunnel-worms ruined my Tuesday nap!" Gambula hands over the **Deflecting Branch** and pledges her whole band’s spear-volleys in A22! (Full Low XP Peaceful Truce!)',
                success:
                  'Gambula seals a cheerful bargain—gifting her **Deflecting Branch** and agreeing to back you against the subterranean worms! (Full Low XP Peaceful Truce!)',
                failure:
                  'Gambula pouts that your riddle sounded like a textbook lecture—the Reed-Snapper lunges!',
              },
            },
            {
              id: 'opt-s13-gam-sense',
              label: '[Secret Sense Motive] Check whether Gambula genuinely intends harm or simply craves polite respect and relief from the cavern monsters below.',
              dc: 25,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's13_gambula_read',
              outcomes: {
                criticalSuccess:
                  'Zero malice! Gambula is lonely, proud of her glowing garden, and terrified of the two colossal **Azure Worms** vibrating the floor beneath her spring!',
                success:
                  'Gambula prefers clever manners and promises of worm-pest control over fighting armored Lore-Speakers.',
                failure:
                  'Fey smiles are always tricky to gauge—she seems half-amused, half-ready to pounce.',
              },
            },
            {
              id: 'opt-s13-gam-intimidate',
              label: '[Intimidation] Step forward with weapons drawn and demand Gambula clear the royal temple immediately.',
              skill: 'intimidation',
              dc: 31,
              concludesConversation: true,
              outcomes: {
                success:
                  'Gambula scowls furiously at the insult—calling Snappy forward into battle anyway to defend her lilies!',
                failure:
                  'Gambula shrieks with indignation as glowing vines lash across the garden floor!',
              },
            },
          ],
        },
      },
    },

    's13-gambula-combat': {
      id: 's13-gambula-combat',
      type: 'combat',
      victoryFlag: 's13_gambula_combat_won',
      title: 'A10 Overgrown Temple Gardens: Gambula’s Fey Band',
      location: 'Shrine of the Eclipse · Level 1 West Gardens (30×40)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.templeGardens),
      allowPostCombatRecovery: true,
      nextNodeId: 's13-level1-hub',
    },

    // ── 2C. A12 REFECTORY & A14 INNER SANCTUM COMBATS ──────────────────────
    's13-a12-kitchen-combat': {
      id: 's13-a12-kitchen-combat',
      type: 'combat',
      victoryFlag: 's13_a12_kitchen_combat_won',
      title: 'A12 Shrine Refectory: The Lurking Shapechanger',
      location: 'Shrine of the Eclipse · Level 1 Refectory Kitchens (30×40)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.eclipseKitchen),
      allowPostCombatRecovery: true,
      nextNodeId: 's13-level1-hub',
    },

    's13-a14-sanctum-combat': {
      id: 's13-a14-sanctum-combat',
      type: 'combat',
      victoryFlag: 's13_a14_sanctum_combat_won',
      title: 'A14 Inner Sanctum: Twin Solar-Burst Husks',
      location: 'Shrine of the Eclipse · Level 1 East Purification Basin (30×40)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.eclipseSanctum),
      allowPostCombatRecovery: true,
      nextNodeId: 's13-level1-hub',
    },

    // ── 3. A15 BREACHED RITUAL HALL: SIR UMANDA HONOR TRIAL ────────────────
    's13-umanda-parley': {
      id: 's13-umanda-parley',
      type: 'conversation',
      title: 'A15 Breached Ritual Hall: Sir Umanda, Oath-Bound Graveknight',
      location: 'Level 1 · Southern Interlocking Gate',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.url,
      introNarration:
        'Beyond the interlocking eclipse seal, half the southern vault has collapsed onto an underground sandy shore. Standing motionless before the circular archway to **Chamber A16** is **Sir Umanda**, a towering **Graveknight Champion** in tarnished silver-and-gold plate bearing twin crescent-and-sun crests. Blue-white soul-fire burns serenely behind his visor as he plants his greatsword tip-down in honorable salute.',
      startTurnId: 'turn-s13-umanda-1',
      returnNodeId: 's13-umanda-combat',
      nextNodeId: 's13-umanda-combat',
      turns: {
        'turn-s13-umanda-1': {
          id: 'turn-s13-umanda-1',
          speakerName: 'Sir Umanda',
          speakerRole: 'Last Oath-Bound Guardian of the Eclipse Shrine',
          text: '"Halt, travelers of the living bough. For three hundred years I have guarded my lady’s prison against looters and Wakena’s pyre-priests alike. Her mind now fractures in endless darkness beyond that arch. Prove your hearts are worthy—by oath or by steel—before you step into Dajerma’s sanctuary!"',
          options: [
            {
              id: 'opt-s13-uma-sense',
              label: '[Secret Sense Motive] Look beyond the terrifying Graveknight armor to hear the weary devotion in Sir Umanda’s voice.',
              dc: 31,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's13_umanda_grief_read',
              outcomes: {
                criticalSuccess:
                  'Sir Umanda is trapped by his own protective vow! He *longs* for someone pure-hearted to shatter A16’s buried skylight so **Dajerma** can ascend in real sunlight and moonlight—which will immediately release his soul into final peace!',
                success:
                  'Umanda fights out of tragic duty, not cruelty; swearing to free Dajerma rather than slay her speaks straight to his knightly oath.',
                failure:
                  'The booming resonance inside his helm masks all mortal nuance.',
              },
            },
            {
              id: 'opt-s13-uma-oath',
              label: '[Religion / Diplomacy] Swear the Oath of the Eclipse—vow to shatter A16’s stone ceiling and restore Dajerma to real sun and moon! (Honorable Bypass)',
              skill: 'religion',
              dc: 32,
              setsFlag: 's13_umanda_honor_pass',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Sir Umanda drops to one knee, lowering his greatsword across his palms! *"Then go in grace, champions of Sunbough—bring back the sky to my Lady!"* He steps aside cleanly and gifts his **Eclipse Signet**! (Full 80 XP Honorable Bypass!)',
                success:
                  'Moved by your solemn vow, Sir Umanda unbars the rotunda arch without shedding blood, praying you restore the sky to Dajerma! (Full 80 XP Honorable Bypass!)',
                failure:
                  'Umanda shakes his visored head sadly: *"Oaths are easy—only steel proves you can survive her eclipse wrath!"*',
              },
            },
            {
              id: 'opt-s13-uma-diplomacy',
              label: '[Diplomacy] Tell Sir Umanda about Sewel and the Radiant Pride keeping Dajerma’s memory alive in Mzala above! (Honorable Bypass)',
              skill: 'diplomacy',
              dc: 32,
              setsFlag: 's13_umanda_honor_pass',
              concludesConversation: true,
              outcomes: {
                success:
                  'Blue soul-fire trembles like tears behind Umanda’s visor: *"She is NOT forgotten..."* He yields the archway in quiet reverence! (Full 80 XP Honorable Bypass!)',
                failure:
                  'Umanda raises his blade with sorrowful resolve—"Then let me test whether her new champions can endure the dark!"',
              },
            },
            {
              id: 'opt-s13-uma-duel',
              label: '[Athletics] Answer Sir Umanda’s knightly salute with raised steel—accepting his honorable trial of arms!',
              skill: 'athletics',
              dc: 30,
              concludesConversation: true,
              outcomes: {
                success:
                  'Sir Umanda inclines his helm in crisp martial respect—"Well met, Lore-Speakers! Show me your resolve!"',
                failure:
                  'The Graveknight strides forward across the fractured marble—prepare for an honorable duel!',
              },
            },
          ],
        },
      },
    },

    's13-umanda-combat': {
      id: 's13-umanda-combat',
      type: 'combat',
      victoryFlag: 's13_umanda_combat_won',
      title: 'A15 Breached Ritual Hall: Sir Umanda’s Trial',
      location: 'Shrine of the Eclipse · Level 1 South Breach (30×40)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.ritualChamberUmanda),
      allowPostCombatRecovery: true,
      nextNodeId: 's13-dajerma-approach',
    },

    // ── 4. A16 ECLIPSE CHAMBER: SKYLIGHT PULL-DOWN & DAJERMA APOTHEOSIS ────
    's13-dajerma-approach': {
      id: 's13-dajerma-approach',
      type: 'conversation',
      title: 'A16 Circular Eclipse Rotunda: The Fractured Skylight',
      location: 'Level 1 · Inner Eclipse Sanctuary',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.url,
      introNarration:
        'A circular canal rings the heart of **Chamber A16**. Above, hairline shafts of true highland sky pierce a cracked carved stone dome sealed by Wakena’s masons centuries ago. Below floats the agonized, shadow-scorched aspect of **Dajerma, Sun-Mother of Eclipses**—blinding solar rings and ink-black lunar arcs whipping uncontrollably around her weeping form!',
      startTurnId: 'turn-s13-daj-1',
      returnNodeId: 's13-dajerma-combat',
      nextNodeId: 's13-dajerma-combat',
      turns: {
        'turn-s13-daj-1': {
          id: 'turn-s13-daj-1',
          speakerName: 'Trapped Eclipse Aspect of Dajerma',
          speakerRole: 'Imprisoned Sun-Mother of Eclipses',
          text: '*"Darkness... endless stone... who dares seal the sky from the sun and moon?!"* Her voice rings like shattering crystal as twin coronas flare across the rotunda—yet right above her head, the central carved keystone trembles on worn iron chains!',
          options: [
            {
              id: 'opt-s13-daj-seek-keystone',
              label: '[Secret Seek / Crafting] Inspect the ceiling masonry to locate the exact keystone pin that will collapse the skylight cleanly!',
              skill: 'crafting',
              dc: 30,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's13_skylight_pin_spotted',
              outcomes: {
                criticalSuccess:
                  'There! One single bronze pin holds the whole false dome—hauling or snapping it (**DC 30 Athletics / Thievery / Arcana**) will flood Chamber A16 with real daylight and moonlight, sickening Dajerma’s corrupted shell and catalyzing her true Apotheosis!',
                success:
                  'You spot the load-bearing eclipse keystone directly overhead—one sharp pull will bring down the seal!',
                failure:
                  'Dust and glare blur the upper arches, though the central cracked ring clearly strains under tension.',
              },
            },
            {
              id: 'opt-s13-daj-pull-athletics',
              label: '[Athletics] Lash a grappling rope to the fractured skylight keystone and haul the centuries-old stone seal crashing open!',
              skill: 'athletics',
              dc: 30,
              setsFlag: 's13_dajerma_ascended',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'CRACK! The false dome splits wide—a dazzling column of real highland sunlight and silver crescent radiance pours into A16! Dajerma’s corrupted shell recoils, sickened and vulnerable as her true divinity awakens—now break the last shadow-chains in battle!',
                success:
                  'Stone slabs splash into the outer canal as true sky floods the rotunda—priming Dajerma’s **Glorious Apotheosis** the instant her corrupted shell falls!',
                failure:
                  'The keystone groans and widens two feet, raining bright beams down—finish shattering it during the fight!',
              },
            },
            {
              id: 'opt-s13-daj-arcana-shatter',
              label: '[Arcana / Thievery] Detonate a precision kinetic pulse against the masonry locking-pin to burst the skylight open safely!',
              skill: 'arcana',
              dc: 30,
              setsFlag: 's13_dajerma_ascended',
              concludesConversation: true,
              outcomes: {
                success:
                  'The bronze pin shears clean—living sunlight streams into the sunken shrine, preparing Dajerma’s ascension and freeing Sir Umanda’s soul upon victory!',
                failure:
                  'Crackling light widens the skylight fissures as Dajerma’s corrupted aspect surges forward!',
              },
            },
            {
              id: 'opt-s13-daj-hymn',
              label: '[Religion] Sing an Elder-Sun prayer of release as you enter battle so Dajerma hears reverence rather than conquest.',
              skill: 'religion',
              dc: 30,
              setsFlag: 's13_dajerma_ascended',
              concludesConversation: true,
              outcomes: {
                success:
                  'For a heartbeat the weeping goddess’s eyes clear—*"Free me... let the sky see me again!"* Break the corrupted shell and let her ascend!',
                failure:
                  'Agonized solar rings roar outward across the water—brace for Dajerma’s Eclipse wrath!',
              },
            },
          ],
        },
      },
    },

    's13-dajerma-combat': {
      id: 's13-dajerma-combat',
      type: 'combat',
      victoryFlag: 's13_dajerma_combat_won',
      title: 'A16 Eclipse Chamber: Dajerma’s Apotheosis',
      location: 'Shrine of the Eclipse · Circular Rotunda (30×40)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.eclipseChamberDajerma),
      allowPostCombatRecovery: true,
      nextNodeId: 's13-level2-hub',
    },

    // ── 5. SHRINE OF THE ECLIPSE LEVEL 2 HUB (30×40) ───────────────────────
    's13-level2-hub': {
      id: 's13-level2-hub',
      type: 'hub',
      title: 'Shrine of the Eclipse — Level 2 Vaults & River Cavern (30×40)',
      location: 'Subterranean Shrine of the Eclipse · Lower Floor (A18–A23)',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel2.url,
      restAvailability: 'full',
      narration:
        'A dazzling spiral of gold-and-silver light ascends through the shattered skylight above as **Dajerma** rises free into the heavens—and behind you in A15, **Sir Umanda’s** armor crumbles peacefully into silver ash as his soul finds rest! Descending the northern steps into **Level 2**, you hear rushing subterranean water beyond the pillared **Gathering Hall (A18)**, luminous flares flickering in the western **Radiant Dormitory (A19–A20)** holding the **Twilight Lantern**, dark river currents lapping the eastern **Flooded Library (A21)**, and colossal tremors echoing from the **Azure Worm River Cavern (A22)** guarding **Archive A23**!',
      maxTimeSegments: 4,
      minTimeSegmentsRequired: 2,
      segmentMinutes: 60,
      climaxNodeId: 's13-a22-worms-prep',
      climaxLabel: 'Cross the Subterranean River Cavern (A22 Azure Worms) -> Archive A23!',
      leads: [
        {
          id: 'lead-s13-a18-souls',
          title: 'A18 Pillared Gathering Hall: Lay the Restless Soul Swarms to Rest',
          location: 'Level 2 · Upper Pillared Hall',
          category: 'Optional Combat',
          description: 'Quiet two coalesced choirs of ancient temple celebrants whispering hymns between the basalt columns.',
          targetNodeId: 's13-a18-souls-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s13-a20-radiant',
          title: 'A19–A20 Radiant Dormitory: Three Shining Children & The Twilight Lantern',
          location: 'Level 2 · West Supply Wing',
          category: 'Optional Combat',
          description: 'Endure blinding astral radiance to claim the silver-filigreed Twilight Lantern moon-key!',
          targetNodeId: 's13-a20-radiant-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s13-a21-library',
          title: 'A21 Flooded Library: Three Flood-Wights & Celestial Concordance',
          location: 'Level 2 · East Flooded Vault',
          category: 'Optional Combat',
          description: 'Defeat the waterlogged Flood-Wights and recover the wax-sealed Celestial Concordance naming Elder Dimari!',
          targetNodeId: 's13-a21-library-combat',
          timeCostSegments: 1,
        },
      ],
    },

    's13-a18-souls-combat': {
      id: 's13-a18-souls-combat',
      type: 'combat',
      victoryFlag: 's13_a18_souls_combat_won',
      title: 'A18 Pillared Gathering Hall: Restless Soul Swarms',
      location: 'Shrine of the Eclipse · Level 2 Upper Hall (30×40)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.gatheringRoomSouls),
      allowPostCombatRecovery: true,
      nextNodeId: 's13-level2-hub',
    },

    's13-a20-radiant-combat': {
      id: 's13-a20-radiant-combat',
      type: 'combat',
      victoryFlag: 's13_a20_radiant_combat_won',
      title: 'A20 Radiant Dormitory: Three Shining Children',
      location: 'Shrine of the Eclipse · Level 2 West Alcove (30×40)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.radiantDormitory),
      allowPostCombatRecovery: true,
      nextNodeId: 's13-level2-hub',
    },

    's13-a21-library-combat': {
      id: 's13-a21-library-combat',
      type: 'combat',
      victoryFlag: 's13_a21_library_combat_won',
      title: 'A21 Flooded Library: Three Flood-Wight Guardians',
      location: 'Shrine of the Eclipse · Level 2 East Vault (30×40)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.floodedLibrary),
      allowPostCombatRecovery: true,
      nextNodeId: 's13-level2-hub',
    },

    // ── 6. A22 SUBTERRANEAN RIVER CAVERN: AZURE WORMS & ARCHIVE A23 ────────
    's13-a22-worms-prep': {
      id: 's13-a22-worms-prep',
      type: 'conversation',
      title: 'A22 Subterranean River Bridge: Echoes of Dajerma & Gambula',
      location: 'Level 2 · Turquoise Underground River',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel2.url,
      introNarration:
        'A roaring turquoise river cuts cleanly across the lower cavern! Beyond the cracked stone arch bridge and slick stepping stones stands the bronze-sealed door of **Archive A23**. Suddenly, twin whirlpools churn—two colossal **Azure Worms** surge from the rapids! Yet at the exact same instant, an eclipse halo gleams overhead from **Dajerma’s blessing** and emerald darts whistle from the upper ledge if **Gambula’s fey band** walks with you!',
      startTurnId: 'turn-s13-a22-1',
      returnNodeId: 's13-a22-worms-combat',
      nextNodeId: 's13-a22-worms-combat',
      turns: {
        'turn-s13-a22-1': {
          id: 'turn-s13-a22-1',
          speakerName: 'Gambula’s Fey Scouts & Radiant Eclipse Echo',
          speakerRole: 'Subterranean Allies',
          text: 'The underground water explodes in turquoise spray as the colossal Azure Worms rear over the cracked bridge—how do you seize the opening your allies created?',
          options: [
            {
              id: 'opt-s13-a22-dajerma',
              label: '[Religion] Lift the Crystallized Corona of Dajerma high—invoking her Apotheosis light to drive one worm recoiling back into the deep abyss!',
              skill: 'religion',
              dc: 30,
              setsFlag: 's13_worm_driven_off',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'A pillar of pure eclipsed gold splits the cavern ceiling! Shrieking beneath the goddess’s wrath, the mate worm dives deep into the abyssal rapids—turning an Extreme gauntlet into a winnable showdown!',
                success:
                  'Dajerma’s light blinds and rattles the colossal worms as you surge onto the stone bridge!',
                failure:
                  'Bright arcs dance off the wet cave walls as both Azure Worms lunge toward the bridge!',
              },
            },
            {
              id: 'opt-s13-a22-gambula',
              label: '[Nature] Signal Gambula of the Reeds on the high cavern shelf to unleash coordinated fey spear-volleys across the worms’ flanks!',
              skill: 'nature',
              dc: 29,
              setsFlag: 's13_gambula_volley_fired',
              concludesConversation: true,
              outcomes: {
                success:
                  'A hail of glowing reed-spears rattles off the Matriarch’s turquoise scales—cheering from above: *"Take THAT for ruining my Tuesday nap!"*',
                failure:
                  'Fey darts scatter bright bioluminescent dust across the water, illuminating the stepping stones clearly!',
              },
            },
            {
              id: 'opt-s13-a22-recall',
              label: '[Secret Nature / Arcana] Recall the subterranean Azure Worms’ electric tremorsense and swallow-whole reach before stepping onto the arch!',
              skill: 'nature',
              dc: 31,
              isSecret: true,
              setsFlag: 's13_worms_analyzed',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'You identify their colossal reach, thunderous thrash, and lightning-charged breath—warning every ally to spread across both the stepping stones and the stone arch!',
                success:
                  'You warn your cohort not to bunch up on the narrow bridge deck before combat starts!',
                failure:
                  'Spray blinds the channel as twin cavernous maws erupt from the turquoise rapids!',
              },
            },
            {
              id: 'opt-s13-a22-acrobatics',
              label: '[Acrobatics / Athletics] Vault cleanly across the wet stepping stones to seize the far Archive bank before the worms close!',
              skill: 'acrobatics',
              dc: 30,
              concludesConversation: true,
              outcomes: {
                success:
                  'Your scouts lock down the Archive threshold, splitting the worms’ attention cleanly!',
                failure:
                  'Spray slicks the stones as the cavern trembles—battle begins!',
              },
            },
          ],
        },
      },
    },

    's13-a22-worms-combat': {
      id: 's13-a22-worms-combat',
      type: 'combat',
      victoryFlag: 's13_a22_worms_combat_won',
      title: 'A22 Subterranean River Cavern: The Azure Worms',
      location: 'Shrine of the Eclipse · Level 2 River Bridge (30×40)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK4_ENCOUNTER_MAP.cavernAzureWorms),
      allowPostCombatRecovery: true,
      nextNodeId: 's13-archive-and-return',
    },

    // ── 7. ARCHIVE A23 & RETURN TO MZALA (TABLETS VS GOLDEN PLATE MAP) ─────
    's13-archive-and-return': {
      id: 's13-archive-and-return',
      type: 'conversation',
      title: 'Archive A23 & Return to Mzala: Tablets of Fire & The Golden Map',
      location: 'Archive A23 -> Mzala Throne Hall of Burning Gold',
      backdropUrl: SUNBOUGH_BOOK4_MAPS.mzalaOverview.url,
      introNarration:
        'Inside quiet **Archive A23**, four blazing basalt **Tablets of Fire** rest beside the golden **Midday Lantern**—and tucked behind a secret carved ledger lies a dazzling **Golden Plate Map** charting a hidden sanctuary city called **Osibura**, cradled deep inside the **Howling Canopy**! Two days later, you stride back through Mzala’s gates as cheering crowds line the avenues and **Sol-King Wakena** awaits atop the Pyramid.',
      startTurnId: 'turn-s13-ret-1',
      returnNodeId: 's13-debrief',
      nextNodeId: 's13-debrief',
      turns: {
        'turn-s13-ret-1': {
          id: 'turn-s13-ret-1',
          speakerName: 'Sol-King Wakena & Speaker Kiruka',
          speakerRole: 'Royal Court of Mzala',
          text: 'Wakena rises from his golden throne as the four **Tablets of Fire** gleam before him. *"You kept your word, Sunbough envoys—Mzala’s gates open to your Collegium today! Tell me, though... was anything else written in that buried vault beneath the hills?"*',
          options: [
            {
              id: 'opt-s13-ret-sense',
              label: '[Secret Sense Motive] Read the sudden, razor-sharp hunger behind Wakena’s casual question about "anything else" in Archive A23!',
              dc: 32,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's13_wakena_osibura_hunger',
              outcomes: {
                criticalSuccess:
                  'Wakena has hunted rumors of the Golden City of **Osibura** for a century—if you hand him the Golden Plate Map, he will immediately march Spear-Marshal Workana’s army to conquer it! Keeping the map hidden buys Osibura precious warning time!',
                success:
                  'Danger! Wakena’s eyes burn with conquest rather than scholarly curiosity—protect the Golden Plate Map at all costs!',
                failure:
                  'Wakena’s golden mask of royal dignity hides his true ambition.',
              },
            },
            {
              id: 'opt-s13-ret-keep-map',
              label: '[Deception] Present all four Tablets of Fire with full ceremonial honor while smoothly keeping the Golden Plate Map of Osibura hidden!',
              skill: 'deception',
              dc: 31,
              setsFlag: 's13_golden_map_found',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Wakena accepts the four Tablets in triumph and seals Mzala’s **Open-Gate Policy Reforms** into permanent law—never suspecting the Golden Plate Map tucked safely inside your Sunbough pack! (Yet a shadow in the shadows—Temba Safu’s crows or an intercepted whisper—still hints Wakena’s scouts are searching the Howling Canopy!)',
                success:
                  'The Tablets satisfy Wakena’s commission completely! Mzala’s reforms take effect immediately while your cohort quietly prepares to race ahead to **Osibura**!',
                failure:
                  'Wakena narrows his burning eyes for a long, tense breath before waving you dismissed—you lock in Mzala’s reforms, yet you know his spies will soon catch the scent of the Howling Canopy!',
              },
            },
            {
              id: 'opt-s13-ret-diplomacy-deflect',
              label: '[Diplomacy] Pivot smoothly to celebrating Mzala’s historic open-gate reforms and Speaker Kiruka’s treaty while Lore-Keeper Tunde secures the Golden Plate Map!',
              skill: 'diplomacy',
              dc: 31,
              setsFlag: 's13_golden_map_found',
              concludesConversation: true,
              outcomes: {
                success:
                  'Cheers from Mbele Numbari, Wekes, and the Four Pillars sweep the hall—locking in your reforms while keeping Osibura’s coordinates safe in Sunbough hands!',
                failure:
                  'Wakena signs the open-gate edict coolly, his gaze lingering suspiciously on your travel satchels.',
              },
            },
            {
              id: 'opt-s13-ret-warn-kiruka',
              label: '[Society / Stealth] Seal the treaty publicly, then meet Speaker Kiruka privately at dusk to leave your six Sunbough delegates safe before setting out for Osibura!',
              skill: 'stealth',
              dc: 30,
              setsFlag: 's13_golden_map_found',
              concludesConversation: true,
              outcomes: {
                success:
                  'Kiruka silently presses fresh jungle provisions into your hands: *"Go swiftly, friends of Sunbough—whatever golden refuge lies beyond the canopy, reach it before Workana’s banners do!"*',
                failure:
                  'You slip out of Mzala’s eastern gate before dawn, clutching the Golden Plate Map toward the Howling Canopy!',
              },
            },
          ],
        },
      },
    },

    // ── 8. SESSION 13 DEBRIEF (LEVEL 13 -> 14) ─────────────────────────────
    's13-debrief': {
      id: 's13-debrief',
      type: 'debrief',
      title: 'Session 13 Complete — Shrine of the Eclipse & Dajerma’s Apotheosis (Level 14)!',
      location: 'Eastern Rim of Mzala · Trail to the Howling Canopy',
      xpAward: 1000,
      // 3200 gp for the party of four.
      goldAwardPerPc: 800,
      reputationAward: 6,
      factionAffected: 'Grand Archive',
      setsFlag: 's13_golden_map_found',
      baseSummary:
        'Your cohort ascends to **Level 14**! You braved all three tiers of the **Shrine of the Eclipse**, forged alliances with **Rebel Lieutenant Sewel** and **Gambula of the Reeds**, honored **Sir Umanda**, shattered Chamber A16’s stone ceiling to witness **Dajerma’s Glorious Apotheosis**, defeated the **Azure Worms** guarding Archive A23, and returned the four **Tablets of Fire** to lock in **Mzala’s historic open-gate reforms**.\n\nNow the **Golden Plate Map** glows softly in your hands—pointing deep into the ancient **Howling Canopy** toward the hidden **Golden City of Osibura** in **Session 14**!',
      chronicleSummary:
        'Completed Session 13 (Raising the Sun): allied with Rebel Lieutenant Sewel and Gambula of the Reeds, resolved Sir Umanda’s trial, shattered Chamber A16’s skylight to trigger Dajerma’s Apotheosis, recovered the Twilight & Midday Lanterns, defeated the Azure Worms, returned the 4 Tablets of Fire to lock in Mzala’s reforms, secured the Golden Plate Map of Osibura, and reached Level 14.',
      nextArcTeaser:
        'Next in Chapter 14 (The Golden City of Osibura): the Golden Plate Map charts a hidden trail through the Howling Canopy.',
    },
  },
};
