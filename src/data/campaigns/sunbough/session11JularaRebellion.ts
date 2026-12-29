import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK3_ENCOUNTER_MAP } from './encountersBook3';
import { SUNBOUGH_BOOK3_MAPS, SUNBOUGH_MAPS } from './maps';
import { SUNBOUGH_TRAP_SCENES } from './trapScenes';
import { S11_BEETLE_TRIANGULATION_NODE } from './crossBookMysteries';

/**
 * Book 3, Chapter 4: Julara's Plight & The Smuggler Caves Finale (Levels 11 -> 12).
 * Session 11 of Canopy of a Thousand Voices ("Howl of the Endless Tempest").
 *
 * Covers:
 * - 40-mile monsoon ride on Giant Riding Frogs (Deluge-Stalker Fey ambush)
 *   & Julara Cliff-Town Gates toll shakedown
 * - Full Julara Cliff-Town Rebellion Hub (Hall of the Watchful Ibex with fallen paladin
 *   Father Heverin Dagamba + all 4 Faction Recruitment Quests: Iron-Tail Smiths wagon/bridge haul,
 *   Third Current Grinning Lexa favor trade + 1v1 nonlethal bout, Captain Eight Briar-Rains
 *   sky-fear curse removal, Imara Hearthstone Alehouse parley boosted by Gully)
 * - Savanna Scale-Lords arrival (if Vesk was endorsed in Session 9) + "A Gift Foretold" payoff
 * - Father Heverin's Dawn Pep Talk & speaking Oathbow redemption
 * - Julara Alehouse Battle (10 foes, down to 4 as factions are recruited) & disguised Jorogumo
 *   peaceful bypass bargain
 * - Smuggler Caves (E1-E8, 36x24) under the 12-Hour Sacrifice Clock: Cult Barracks, Warped Door
 *   Spider Swarm, Planning Cave E6 discovering Instructor Koride's secret undated Caustic Egg
 *   letters, Sacrifice Cave E7 climax vs Ajban Kimora & Keshra the Veiled (piercing Ajban's
 *   hostage bluff), Vault E8 Kolnaka liberation
 * - Sunbough Collegium Homecoming & confronting Instructor Koride's plausible deniability
 *   (Level 12 Book 3 Finale launching Book 4!)
 */
export const SUNBOUGH_SESSION_11_JULARA_REBELLION: SessionModule = {
  id: 'sunbough-s11-julara-rebellion',
  schemaVersion: 2,
  sessionNumber: 11,
  title: 'Julara’s Plight & The Smuggler Caves',
  subtitle: 'Book 3 Finale · Chapter 4 Rebellion, Sacrifice Clock & Koride’s Letters',
  golarionRegion: 'Julara Cliff-Town, Smuggler Caves & The Sunbough Collegium',
  levelRange: { min: 11, max: 12 },
  advancementXp: 1000,
  downtimeDays: 14,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  ventureCaptain: 'Father Heverin Dagamba & High Sun-Warden Oyambe',
  summary:
    'Ride forty storm-whipped miles to the cliff-top port of Julara, rally four oppressed factions beneath the Hall of the Watchful Ibex to rekindle Father Heverin Dagamba’s Oathbow, storm the Julara Alehouse alongside the Savanna Scale-Lords, race the 12-Hour Sacrifice Clock through the Smuggler Caves to uncover Instructor Koride’s secret letters and defeat Ajban Kimora, free Kolnaka, and return to Sunbough at Level 12!',
  continuityNotes:
    'Completes Book 3 (Howl of the Endless Tempest) and directly pays off Session 8 (Kituva & Ixama), Session 9 (Vesk’s endorsement bringing Scale-Lords warriors + A Gift Foretold), and Session 10 (Gully’s Imara Hearthstone clue & Giant Riding Frogs), while planting Instructor Koride’s Caustic Egg letters as the explosive bridge into Book 4!',
  foreshadowingSeeds: [
    {
      id: 'seed-b3-koride-undated-letters',
      title: 'Instructor Koride’s Undated Letters in Planning Cave E6',
      hintText:
        'Unsigned letters in Instructor Koride’s unmistakable sharp hand reveal that she quietly traded archival information with outsiders to keep her Caustic Egg hidden—setting up a major reckoning across Books 4–6.',
      originSession: 11,
      status: 'seeded',
      triggerFlag: 's11_koride_letters_found',
    },
    {
      id: 'seed-b3-sun-temple-summons',
      title: 'Diplomatic Envoy Charter for Book 4',
      hintText:
        'Word of Julara’s liberation spreads across the riverlands—bringing a formal envoy invitation from a distant highland sanctuary city as your cohort reaches Level 12.',
      originSession: 11,
      status: 'seeded',
      triggerFlag: 's11_book3_complete',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s11-julara-coalition',
      question:
        'Blacksmiths, thieves, a cursed watch captain, a tavern keeper, a fallen paladin, and Savanna Scale-Lords warriors stood shoulder-to-shoulder on Julara’s storm-slick cobbles. Which ally’s turning point moved you most?',
      priority: 15,
      dmNote: 'Celebrates the 4-faction Julara Rebellion + Father Heverin’s Oathbow redemption.',
    },
    {
      id: 'refl-s11-kolnaka-home',
      question:
        'Unlocking Vault E8 to reunite Kolnaka with Iboka closed the circle begun when she slipped away from Sunbough at dawn in Session 8. What did leading your first class through fire teach you about being a Lore-Speaker?',
      requiresFlag: 's11_ajban_defeated',
      priority: 14,
      dmNote: 'Ties Session 8’s opening directly to Session 11’s emotional payoff.',
    },
    {
      id: 'refl-s11-koride-deniability',
      question:
        'Back on Sunbough Campus, Instructor Koride offered smooth, plausible explanations for her undated letters found in Ajban Kimora’s cave. Do you trust her—or will you keep watching her sealed laboratory into Book 4?',
      requiresFlag: 's11_koride_letters_found',
      priority: 13,
      dmNote: 'Connects Book 2’s Caustic Egg ordeal directly to Book 4’s looming crisis.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's11-jorogumo-parley',
      defaultTargetId: 's11-jorogumo-combat',
      targetNodeId: 's11-stinger-ward',
      requiresFlag: 's11_jorogumo_bypassed',
      label: 'Expose the Disguised Jorogumo & Strike a Pragmatic Ceasefire to Pass Straight to the Cellar Trapdoor (Full 80 XP Bypass)',
      xpReward: 80,
    },
  ],
  startNodeId: 's11-storm-ride-ambush',
  nodes: {
    // ── 1. 40-MILE STORM RIDE & DELUGE-STALKER AMBUSH ──────────────────────
    's11-storm-ride-ambush': {
      id: 's11-storm-ride-ambush',
      type: 'combat',
      victoryFlag: 's11_storm_ride_ambush_won',
      title: 'The 40-Mile Storm Road: Deluge-Stalker Fey Ambush',
      location: 'Flooded Coastal Road to Julara (18×12)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.delugeStalkerAmbush),
      allowPostCombatRecovery: true,
      nextNodeId: 's11-gates-shakedown',
    },

    // ── 2. JULARA CLIFF-TOWN GATES SHAKEDOWN ───────────────────────────────
    's11-gates-shakedown': {
      id: 's11-gates-shakedown',
      type: 'conversation',
      title: 'Trader’s Landing Gates: The Knights’ Toll Shakedown',
      location: 'Julara Cliff-Town · Southern Causeway Gate',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.jularaTownOverview.url,
      introNarration:
        'Through sheets of silver rain rise the three waterfall-split plateaus of **Julara**—**Trader’s Landing**, **The Granaries**, and **The Claw**! At the timber causeway gate, four surly **Knights of the Squall** toll-thugs lean beneath a soaked awning, shaking down salt-fishers for double silver while glaring suspiciously at your travel-stained party.',
      startTurnId: 'turn-s11-gate-1',
      returnNodeId: 's11-julara-hub',
      nextNodeId: 's11-julara-hub',
      turns: {
        'turn-s11-gate-1': {
          id: 'turn-s11-gate-1',
          speakerName: 'Toll-Sergeant Varo',
          speakerRole: 'Knights of the Squall Gate Enforcer',
          text: '"Halt! Storm tax is ten gold a head for outsiders—plus weapon-bonds! Unless you’ve got an iron-sealed pass from Boss Ajban Kimora, empty your purses or walk back into the mud!"',
          options: [
            {
              id: 'opt-s11-gate-bluff',
              label: '[Deception] Flash Warden Yonsa’s recovered seal and snap that you are inspecting Julara’s storm-tariffs for Ajban Kimora!',
              skill: 'deception',
              dc: 27,
              setsFlag: 's11_gates_bypassed',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Varo snaps an awkward salute, waves you through free, AND whispers that Ajban hasn’t left the Alehouse cellar since yesterday! (Full 60 XP Clean Entry!)',
                success:
                  'Grumbling under his breath, Varo lifts the toll-bar without ringing the cliff bell! (Full 60 XP Clean Entry!)',
                failure:
                  'Varo narrows his eyes at the wet ink—you toss twenty gold onto his palm to cut the argument short before slipping cleanly into the rain-slick lanes.',
              },
            },
            {
              id: 'opt-s11-gate-stealth',
              label: '[Stealth / Gully’s Smuggler Stair] Bypass the main gate entirely via the waterfall fisherman’s stairs Gully sketched!',
              skill: 'stealth',
              dc: 26,
              setsFlag: 's11_gates_bypassed',
              concludesConversation: true,
              outcomes: {
                success:
                  'You slip up the mossy mist-veiled steps right behind Trader’s Landing without a single Knight seeing your faces! (Full 60 XP Clean Entry!)',
                failure:
                  'Wet shale clatters briefly, yet the roar of the turquoise waterfall covers your climb straight into The Granaries!',
              },
            },
            {
              id: 'opt-s11-gate-diplomacy',
              label: '[Diplomacy / Bribe] Pay the gate toll smoothly with a warm merchant’s smile while quietly noting every patrol route.',
              skill: 'diplomacy',
              dc: 26,
              setsFlag: 's11_gates_bypassed',
              concludesConversation: true,
              outcomes: {
                success:
                  'The greedy guards pocket your silver happily and point you straight toward the Hall of the Watchful Ibex! (Full 60 XP Clean Entry!)',
                failure:
                  'They snicker as they count the coin, letting you pass unmolested into the fog-draped streets.',
              },
            },
            {
              id: 'opt-s11-gate-intimidate',
              label: '[Intimidation] Step close under the awning and tell Varo quietly that pushing well-armed Lore-Speakers today will end his watch early.',
              skill: 'intimidation',
              dc: 27,
              setsFlag: 's11_gates_bypassed',
              concludesConversation: true,
              outcomes: {
                success:
                  'Sizing up your Level 11 aura, Varo swallows hard and mutters "Move along, then!" without touching his horn! (Full 60 XP Clean Entry!)',
                failure:
                  'Varo backs off a half-step while muttering threats, letting you push past into the winding cliff-lanes.',
              },
            },
          ],
        },
      },
    },

    // ── 3. JULARA CLIFF-TOWN REBELLION HUB ─────────────────────────────────
    's11-julara-hub': {
      id: 's11-julara-hub',
      type: 'hub',
      title: 'Julara Cliff-Town Rebellion Hub — Hall of the Watchful Ibex',
      location: 'Julara · Trader’s Landing, The Granaries & The Claw',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.jularaTownOverview.url,
      restAvailability: 'full',
      narration:
        'Inside the candlelit timber sanctuary of the **Hall of the Watchful Ibex**, silver-haired fallen paladin **Father Heverin Dagamba** tends a silent unstrung hunting bow—broken in spirit since the **Knights of the Squall** crushed Julara’s watch. Every faction you recruit before dawn weakens the **Julara Alehouse garrison** (from **10 foes** down to **8 → 6 → 5 → just 4**!), and uniting **3+ factions** awakens Father Heverin’s faith! *(Tip: You can also track faction status and the 12-Hour Sacrifice Clock on the **Expedition & Julara** Campus Hub tab!)*',
      maxTimeSegments: 4,
      minTimeSegmentsRequired: 2,
      segmentMinutes: 60,
      climaxNodeId: 's11-dawn-rebellion-council',
      climaxLabel: 'Dawn Rebellion Council → Father Heverin’s Oathbow & Storming the Alehouse!',
      leads: [
        {
          id: 'lead-s11-faction-smiths',
          title: 'Faction 1 · Iron-Tail Forge: Smuggle Zihara & Ukuyo’s Rebel Weapons',
          location: 'Julara · The Granaries',
          category: 'Investigation',
          description: 'Haul stockpiled swords past Knight patrols via a disguised fish-wagon OR a storm-whipped rope bridge!',
          targetNodeId: 's11-faction-iron-tail',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s11-faction-third-current',
          title: 'Faction 2 · Sea-Drake Coil: Grinning Lexa & The Third Current Guild',
          location: 'Julara · The Claw',
          category: 'Conversation',
          description: 'Trade favors with Julara’s cunning thieves’ guild and prove your mettle in a 1v1 nonlethal honor bout!',
          targetNodeId: 's11-faction-third-current',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s11-faction-captain',
          title: 'Faction 3 · Shuttered Watchhouse: Cure Captain Eight Briar-Rains',
          location: 'Julara · The Granaries',
          category: 'Investigation',
          description: 'Diagnose and lift the sinister open-sky curse Ajban’s blade inflicted on Julara’s proud former watch captain.',
          targetNodeId: 's11-faction-captain',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s11-faction-imara',
          title: 'Faction 4 · Julara Alehouse Side-Porch: Imara Hearthstone',
          location: 'Julara · The Claw',
          category: 'Conversation',
          description: 'Earn Imara’s crucial inside help—greatly eased if you rescued her dear friend Gully in Session 10!',
          targetNodeId: 's11-faction-imara',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s11-beetle-triangulation',
          title: 'Secret Lead · Chart-Table Audit: Triangulate the Beetle-Wing Supply Cove',
          location: 'Hall of the Watchful Ibex · Coastal Chart Alcove',
          category: 'Investigation',
          description: 'Cross-reference Books 1–3 beetle-wing bearings on Julara’s harbor grid to intercept a Storm-Knight ritual shipment and shave 2 hours off Ajban’s Sacrifice Clock.',
          targetNodeId: S11_BEETLE_TRIANGULATION_NODE.id,
          timeCostSegments: 0,
        },
      ],
    },

    [S11_BEETLE_TRIANGULATION_NODE.id]: S11_BEETLE_TRIANGULATION_NODE,

    // Faction 1: Iron-Tail Smiths
    's11-faction-iron-tail': {
      id: 's11-faction-iron-tail',
      type: 'conversation',
      title: 'Iron-Tail Forge: Zihara & Ukuyo’s Hidden Armory',
      location: 'Julara · The Granaries · Iron-Tail Forge',
      introNarration:
        'Behind banking forge embers, tireless married blacksmiths **Zihara** and **Ukuyo Iron-Tail** pry up hearth flagstones revealing forty oil-wrapped boarding axes and steel spears! "If we get these across the canyon to Father Heverin’s cellar before sunrise, every fisher in Julara will stand up—but Knights patrol both the stone causeway AND the cliff-walk!"',
      startTurnId: 'turn-s11-it-1',
      returnNodeId: 's11-julara-hub',
      nextNodeId: 's11-julara-hub',
      turns: {
        'turn-s11-it-1': {
          id: 'turn-s11-it-1',
          speakerName: 'Zihara & Ukuyo Iron-Tail',
          speakerRole: 'Master Smiths · Rebel Quartermasters',
          text: 'Ukuyo wipes soot from his brow: "Two ways to move half a ton of forged steel tonight—pack it under salted herring in a disguised wagon right past the bridge watch, OR rig a line across the storm-whipped rope bridge over the waterfall gorge. Your call, Lore-Speakers!"',
          options: [
            {
              id: 'opt-s11-it-wagon',
              label: '[Deception / Crafting · Disguised Wagon] Build a false herring-barrel deck atop the forge cart and bluff straight past the causeway Knights!',
              skill: 'deception',
              dc: 28,
              setsFlag: 's11_ally_iron_tail_smiths',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'The overpowering brine stench makes the Knight sentries wave your cart through without lifting a single lid! Every spear reaches the Ibex sanctuary dry and sharp—**Iron-Tail Smiths Recruited!**',
                success:
                  'Your cool banter gets the disguised wagon cleanly into Father Heverin’s cellar—**Iron-Tail Smiths Recruited!**',
                failure:
                  'A rattling spear-tip draws a guard’s scowl until Zihara smoothly bribes him with a repaired stirrup—still delivering the steel safely! **Iron-Tail Smiths Recruited!**',
              },
            },
            {
              id: 'opt-s11-it-rope-bridge',
              label: '[Athletics / Acrobatics · Storm Rope-Bridge Haul] Lash waterproof tarps around the weapon bundles and haul them hand-over-hand across the howling gorge bridge!',
              skill: 'athletics',
              dc: 25,
              setsFlag: 's11_ally_iron_tail_smiths',
              concludesConversation: true,
              outcomes: {
                success:
                  'Lightning silhouettes your cohort as every single crate swings safely across the waterfall canyon—Ukuyo roars with joy! **Iron-Tail Smiths Recruited!**',
                failure:
                  'A sudden squall snaps a guide-rope, forcing a heroic mid-air catch before the crates land safely on the far cliff! **Iron-Tail Smiths Recruited!**',
              },
            },
            {
              id: 'opt-s11-it-magic-haul',
              label: '[Arcana / Nature] Weave wind-shielding wards and levitation lines to float the muffled crates silently across the mist-choked chasm!',
              skill: 'arcana',
              dc: 26,
              setsFlag: 's11_ally_iron_tail_smiths',
              concludesConversation: true,
              outcomes: {
                success:
                  'Zihara watches the glowing weapon bundles glide like quiet swans through the spray: "Now THAT is why Sunbough teachers are legends!" **Iron-Tail Smiths Recruited!**',
                failure:
                  'The wind tugs hard at your spell-lines, yet you land every crate safely at the Hall of the Watchful Ibex! **Iron-Tail Smiths Recruited!**',
              },
            },
            {
              id: 'opt-s11-it-stealth-tide',
              label: '[Stealth / Survival] Time the waterfall tide-lull and smuggle the weapon bundles up the mist-shrouded lower cliff stairs right beneath the bridge pickets!',
              skill: 'stealth',
              dc: 26,
              setsFlag: 's11_ally_iron_tail_smiths',
              concludesConversation: true,
              outcomes: {
                success:
                  'Drowned out by the roaring falls, not a single Knight hears your boots on the wet cliff steps! Zihara presses a masterwork whetstone into your hand in gratitude—**Iron-Tail Smiths Recruited!**',
                failure:
                  'A slipping pebble forces a heart-stopping freeze beneath an overhang before you deliver every weapon cleanly to Father Heverin! **Iron-Tail Smiths Recruited!**',
              },
            },
          ],
        },
      },
    },

    // Faction 2: Third Current Guild (Grinning Lexa)
    's11-faction-third-current': {
      id: 's11-faction-third-current',
      type: 'conversation',
      title: 'Sea-Drake Coil: Grinning Lexa & The Third Current Guild',
      location: 'Julara · The Claw · Sea-Drake Coil Hideout',
      introNarration:
        'Down a lantern-lit alley painted with leaping blue eels sits **Grinning Lexa**, razor-sharp leader of Julara’s **Third Current** thieves’ guild, balancing a silver dagger on one fingertip while a dozen roof-runners watch from the beams. She hates Ajban Kimora’s cult for choking Julara’s harbor trade—yet never backs outsiders for free.',
      startTurnId: 'turn-s11-lexa-1',
      returnNodeId: 's11-julara-hub',
      nextNodeId: 's11-julara-hub',
      turns: {
        'turn-s11-lexa-1': {
          id: 'turn-s11-lexa-1',
          speakerName: 'Grinning Lexa',
          speakerRole: 'Guildmaster · Third Current',
          text: '"Well, well—Sunbough Lore-Speakers playing revolutionaries in my favorite rainstorm! My runners know every rooftop overlooking the Alehouse. Tell me two things: what favor do you promise Julara’s dockfolk once Ajban falls, AND which of you has the nerve to go three nonlethal rounds with me right here?"',
          options: [
            {
              id: 'opt-s11-lexa-duel',
              label: '[Athletics / Acrobatics · 1v1 Nonlethal Bout] Step onto the chalked cellar floor and win a crisp, respectful nonlethal sparring bout against Grinning Lexa!',
              skill: 'athletics',
              dc: 27,
              setsFlag: 's11_ally_third_current_guild',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'You sweep her feint cleanly and catch her wrist before she hits the floorboards! Lexa bursts out laughing and tosses up her hands: "Sold! Every rooftop crossbolt in The Claw is yours at dawn!" **Third Current Recruited!**',
                success:
                  'After three dazzling exchanges, Lexa grins through a split lip and shakes your hand: "You fight clean and hit hard—Third Current is IN!" **Third Current Recruited!**',
                failure:
                  'Lexa nicks your sleeve first, yet applauds your nerve and seals the alliance anyway for a fair postwar trade amnesty! **Third Current Recruited!**',
              },
            },
            {
              id: 'opt-s11-lexa-diplomacy',
              label: '[Diplomacy / Society] Promise fair Kafira-Julara harbor charters and amnesty for nonviolent guild smugglers once the Knights of the Squall are gone!',
              skill: 'diplomacy',
              dc: 27,
              setsFlag: 's11_ally_third_current_guild',
              concludesConversation: true,
              outcomes: {
                success:
                  'Lexa’s grin turns genuinely warm: "Smartest deal offered in Julara in ten years! My crew will cut the Alehouse’s reinforcement ladders before dawn!" **Third Current Recruited!**',
                failure:
                  'She drives a shrewd bargain over harbor duties, then clasps arms to seal Third Current’s support! **Third Current Recruited!**',
              },
            },
            {
              id: 'opt-s11-lexa-sense',
              label: '[Sense Motive] Read what Lexa really cares about behind her breezy rogue persona.',
              dc: 25,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              outcomes: {
                success:
                  'Half her runners are orphaned dock-kids Ajban tried to press-gang into cult labor—mentioning keeping Julara’s young safe wins her instantly!',
                failure:
                  'Lexa’s mischievous wink keeps her deepest cards hidden close to her vest.',
              },
            },
            {
              id: 'opt-s11-lexa-thievery',
              label: '[Thievery] Match her sleight-of-hand trick by plucking her own silver guild coin right off her belt and tossing it back with a bow!',
              skill: 'thievery',
              dc: 27,
              setsFlag: 's11_ally_third_current_guild',
              concludesConversation: true,
              outcomes: {
                success:
                  'The entire hideout erupts in howling applause! Lexa bows deeply: "Alright, Professors—teach Ajban a lesson he won’t forget!" **Third Current Recruited!**',
                failure:
                  'She catches your fingers mid-reach with a delighted laugh, respecting your audacity enough to pledge her runners! **Third Current Recruited!**',
              },
            },
          ],
        },
      },
    },

    // Faction 3: Captain Eight Briar-Rains (Sky-Fear Curse)
    's11-faction-captain': {
      id: 's11-faction-captain',
      type: 'conversation',
      title: 'Shuttered Watchhouse: Captain Eight Briar-Rains’s Sky-Fear Curse',
      location: 'Julara · The Granaries · Old Watchhouse',
      introNarration:
        'Inside a tightly boarded cellar lit by a single hooded lantern sits **Captain Eight Briar-Rains**—once Julara’s bravest guard commander, now trembling violently whenever wind rattles the shutters. Three months ago, **Ajban Kimora’s** shadowed dagger left a pale crescent scar on the captain’s forearm, afflicting him with a crippling magical **sky-fear curse** that leaves him paralyzed under open clouds.',
      startTurnId: 'turn-s11-cap-1',
      returnNodeId: 's11-julara-hub',
      nextNodeId: 's11-julara-hub',
      turns: {
        'turn-s11-cap-1': {
          id: 'turn-s11-cap-1',
          speakerName: 'Captain Eight Briar-Rains',
          speakerRole: 'Disbanded Julara Town Watch Commander',
          text: '"Keep the door shut—please! The moment I see the open clouds, my lungs lock and I swear the sky is falling straight onto my skull... My old constables are hiding in twenty attics waiting for my whistle, and I can’t even cross the porch!"',
          options: [
            {
              id: 'opt-s11-cap-diagnose',
              label: '[Occultism / Medicine] Examine the pale crescent scar on his forearm to identify the exact curse-weave Ajban Kimora used.',
              skill: 'occultism',
              dc: 26,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's11_sky_curse_diagnosed',
              outcomes: {
                criticalSuccess:
                  'Exact diagnosis! It is a **Four-Faced Shadow Agoraphobia Hex** anchored in a microscopic sliver of black glass still lodged inside the healed scar! Extracting the sliver while channeling purifying magic breaks it cleanly!',
                success:
                  'You trace a dark magical thread buried inside the blade-scar—counteracting it with Occultism, Religion, or surgical Medicine will break the curse!',
                failure:
                  'The scar feels ice-cold to the touch, pulsing faintly whenever thunder rolls across the roof.',
              },
            },
            {
              id: 'opt-s11-cap-remove-curse',
              label: '[Religion / Arcana · Lift Curse] Channel Sunbough counter-magic directly into the crescent scar to shatter Ajban’s sky-fear hex!',
              skill: 'religion',
              dc: 25,
              setsFlag: 's11_ally_captain_briar_rains',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Black smoke bursts harmlessly out of the scar as Captain Eight Briar-Rains gasps in joyful disbelief, flings the shutter wide open to the monsoon sky, and grabs his brass watch-whistle: "Time to take our town back!" **Disbanded Town Watch Recruited!**',
                success:
                  'The cold weight melts off his chest! Standing tall beneath the open doorway rain, the Captain swears his twenty former watch officers to your sunrise signal! **Disbanded Town Watch Recruited!**',
                failure:
                  'It takes two strenuous tries and steady breathing exercises, yet the dark glass splinter finally pops free—restoring Captain Briar-Rains to full command! **Disbanded Town Watch Recruited!**',
              },
            },
            {
              id: 'opt-s11-cap-medicine',
              label: '[Medicine · Extract Glass Sliver] Gently numb the forearm, extract the cursed black-glass shard with steady surgeon’s forceps, and walk outside beside him!',
              skill: 'medicine',
              dc: 26,
              setsFlag: 's11_ally_captain_briar_rains',
              concludesConversation: true,
              outcomes: {
                success:
                  'The moment the tiny black shard drops into your tin dish, the terror evaporates! Tears of relief mix with rain on the Captain’s cheeks as he blows the rallying call! **Disbanded Town Watch Recruited!**',
                failure:
                  'The extraction stings sharply, yet walking steadily onto the porch beside your reassuring hand breaks the spell’s last hold! **Disbanded Town Watch Recruited!**',
              },
            },
            {
              id: 'opt-s11-cap-diplomacy-courage',
              label: '[Diplomacy / Inspiration] Stand beside him beneath the shuttered eaves, remind him of every life his constables saved before the Knights arrived, and walk step-by-step into the rain together!',
              skill: 'diplomacy',
              dc: 27,
              setsFlag: 's11_ally_captain_briar_rains',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your steady resolve breaks the psychological grip of Ajban’s hex—Captain Briar-Rains inhales the salt wind deeply, buckles on his shield, and vows his constables will hold the Alehouse exits! **Disbanded Town Watch Recruited!**',
                failure:
                  'It takes every ounce of his grit, yet leaning on your shoulder he steps cleanly under the open clouds and rallies his hidden watchmen! **Disbanded Town Watch Recruited!**',
              },
            },
          ],
        },
      },
    },

    // Faction 4: Imara Hearthstone (Julara Alehouse Regulars — Gully Boost!)
    's11-faction-imara': {
      id: 's11-faction-imara',
      type: 'conversation',
      title: 'Julara Alehouse Side-Porch: Imara Hearthstone',
      location: 'Julara · The Claw · Alehouse Kitchen Porch',
      introNarration:
        'Slipping behind the palm-ringed **Julara Alehouse**, you find formidable tavern keeper **Imara Hearthstone** hauling empty ale casks through the rain. The Knights of the Squall seized her taproom as their fortress weeks ago, yet she stays to protect her staff and secretly slip crumbs down the cellar grate.',
      startTurnId: 'turn-s11-imara-1',
      returnNodeId: 's11-julara-hub',
      nextNodeId: 's11-julara-hub',
      turns: {
        'turn-s11-imara-1': {
          id: 'turn-s11-imara-1',
          speakerName: 'Imara Hearthstone',
          speakerRole: 'Proprietor · Julara Alehouse',
          text: '"Hush—keep out of the kitchen window! Half of Ajban’s brutes are drinking my best stout on the other side of that plank wall. If you’re more dreamers planning a sloppy brawl that gets my cooks killed, walk away right now!"',
          options: [
            {
              id: 'opt-s11-imara-gully-boost',
              label: '[Session 10 Payoff · Gully’s Message] Whisper "Gully is free—and she sent us with her smoked herring recipe!"',
              topicTag: 'Gully Rescue Payoff',
              requiresFlag: 's10_gully_rescued',
              setsFlag: 's11_ally_imara_hearthstone',
              concludesConversation: true,
              outcomes: {
                success:
                  'Imara drops her cask with a joyous gasp and hugs you fiercely: "Gully’s alive?! Bless Sunbough! Listen—I’ll spike the brutes’ midnight ale with sleepy-root, leave the kitchen latch unbolted, AND tell you the exact rune-sequence to bypass the **Stinger Ward** on the cellar trapdoor!" **Imara Hearthstone Recruited (Automatic Success + Stinger Ward Key)!**',
              },
            },
            {
              id: 'opt-s11-imara-diplomacy',
              label: '[Diplomacy] Show her Father Heverin’s coalition plan and swear your cohort will evacuate every cook safely before taking the taproom!',
              skill: 'diplomacy',
              dc: 28,
              setsFlag: 's11_ally_imara_hearthstone',
              concludesConversation: true,
              outcomes: {
                success:
                  'Imara’s stern jaw softens: "Real planners at last! My regulars will barricade the cliff-lane so no Knight reinforcements reach the Alehouse—and watch out for the disguised **spider-woman** posing as a barmaid by the storeroom!" **Imara Hearthstone Recruited!**',
                failure:
                  'She tests your resolve hard before finally nodding and slipping you the back kitchen key! **Imara Hearthstone Recruited!**',
              },
            },
            {
              id: 'opt-s11-imara-sense',
              label: '[Sense Motive] Ask quietly what strange guests or noises Imara has noticed around her northeast storeroom trapdoor.',
              dc: 25,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's11_jorogumo_warned',
              outcomes: {
                success:
                  'Imara shudders: "A quiet new serving woman Ajban installed by the storeroom never blinks and walks sideways on shadows—and every twelve hours a cold bell chimes beneath the kegs!"',
                failure:
                  'Imara glances anxiously toward the northeast storeroom wall where muffled laughter echoes.',
              },
            },
            {
              id: 'opt-s11-imara-crafting',
              label: '[Crafting / Alchemy] Offer a pinch of harmless Sunbough drowsy-leaf tea to knock half the off-duty Knights peacefully asleep before dawn!',
              skill: 'crafting',
              dc: 26,
              setsFlag: 's11_ally_imara_hearthstone',
              concludesConversation: true,
              outcomes: {
                success:
                  'Imara’s eyes twinkle wickedly as she pockets the herb packet: "Oh, I’ll brew them the finest nightcap of their miserable lives!" **Imara Hearthstone Recruited!**',
                failure:
                  'She opts to keep the brew simple with extra stout, yet promises her regulars will lock the outer street gates on your mark! **Imara Hearthstone Recruited!**',
              },
            },
          ],
        },
      },
    },

    // ── 4. DAWN REBELLION COUNCIL (HEVERIN OATHBOW + SCALE-LORDS + GIFT FORETOLD)
    's11-dawn-rebellion-council': {
      id: 's11-dawn-rebellion-council',
      type: 'conversation',
      title: 'Dawn at the Watchful Ibex: Heverin’s Oathbow & Allied Arrival',
      location: 'Julara · Hall of the Watchful Ibex · Sunrise',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.jularaTownOverview.url,
      introNarration:
        'Gray dawn breaks across Julara’s cliffs as armed smiths, rooftop Third Current archers, Captain Briar-Rains’s reinstated watch, and Imara’s regulars pack the Hall of the Watchful Ibex! *(If you endorsed **Prodigy Vesk** in Session 9, booming war-horns echo across the southern ridge as **Scout-Leader Krezak** marches forty **Savanna Scale-Lords** warriors straight onto Trader’s Landing to seal off Julara’s streets! And if you exchanged **A Gift Foretold** with Elder Zirra, a hooded Scale-Kin courier presses a radiant amber healing talisman into your hands—the prophecy fulfilled!)*\n\nAt the center of the hall stands **Father Heverin Dagamba**, staring in awe at the resurrected town he thought lost forever.',
      startTurnId: 'turn-s11-dawn-1',
      returnNodeId: 's11-alehouse-combat',
      nextNodeId: 's11-alehouse-combat',
      turns: {
        'turn-s11-dawn-1': {
          id: 'turn-s11-dawn-1',
          speakerName: 'Father Heverin Dagamba',
          speakerRole: 'Paladin of the Watchful Ibex',
          text: '"By the Old Stag’s horns... you actually united smiths, thieves, watchmen, and tavern folk under one dawn banner! My hands haven’t held true light in two dark years—do you truly think an old broken priest still belongs at the front of Julara’s line?"',
          options: [
            {
              id: 'opt-s11-heverin-pep-talk',
              label: '[Diplomacy / Religion · Dawn Pep Talk] Remind Father Heverin that keeping Julara’s quiet hope alive through two dark years WAS his truest oath—and hand him his unstrung bow!',
              skill: 'diplomacy',
              dc: 25,
              setsFlag: 's11_heverin_redeemed',
              stayOnTurn: true,
              choice: {
                id: 's11_heverin_redemption',
                value: 'oathbow_awakened',
                summary: 'Delivered the dawn pep talk that restored Father Heverin Dagamba’s faith and awakened his speaking Oathbow!',
                traits: ['inspiring', 'redemptive', 'compassionate'],
              },
              outcomes: {
                criticalSuccess:
                  'Golden dawn-light erupts along the yew stave as a resonant voice rings from the bowstring itself: *"SWORN ENEMY NAMED: THE FOUR-FACED SHADOW!"* Father Heverin’s **speaking Oathbow** awakens in glory—he leads Julara’s citizens straight into the streets, pinning down every outside Knight while you storm the Alehouse!',
                success:
                  'Tears stream down Father Heverin’s beard as silver light wraps his bow—his **Oathbow** awakens, roaring as he raises the banner of Julara’s liberation!',
                failure:
                  'Heverin draws a deep, steadying breath, strings his old hunting bow firmly, and steps proudly beside Captain Briar-Rains to lead the town square diversion!',
              },
            },
            {
              id: 'opt-s11-scale-lords-payoff',
              label: '[Session 9 Payoff · Vesk Endorsed] Greet Scout-Leader Krezak’s newly arrived Savanna Scale-Lords warriors at the causeway!',
              topicTag: 'Scale-Lords Reinforcements',
              requiresFlag: 's9_vesk_endorsed',
              stayOnTurn: true,
              setsFlag: 's11_scale_lords_arrived',
              outcomes: {
                success:
                  'Krezak grins fiercely and raises his spear: "Vesk is already packing his star-charts for Sunbough—and our forty warriors will hold every cliff-bridge in Julara so NOT ONE reinforcement enters the Alehouse behind you!"',
              },
            },
            {
              id: 'opt-s11-gift-foretold-payoff',
              label: '[Session 9 Payoff · A Gift Foretold] Unwrap Elder Star-Reader Zirra’s prophesied gift returned at Julara’s darkest hour!',
              topicTag: 'A Gift Foretold',
              requiresFlag: 's9_gift_foretold_active',
              stayOnTurn: true,
              setsFlag: 's11_gift_foretold_fulfilled',
              outcomes: {
                success:
                  'Golden starlight warms your entire cohort—granting everyone temporary resilience (+20 temp HP & Hero Point refresh) for the coming storming of the Alehouse and Smuggler Caves!',
              },
            },
            {
              id: 'opt-s11-launch-uprising',
              label: 'Sound Captain Briar-Rains’s brass watch-whistle and storm the Julara Alehouse!',
              tone: 'Triumphant',
              concludesConversation: true,
              outcomes: {
                success:
                  'Bells ring across all three cliffs of Julara as rebellion sweeps the town—clearing your path straight through the doors of the **Julara Alehouse**!',
              },
            },
          ],
        },
      },
    },

    // ── 5. JULARA ALEHOUSE BATTLE (D1-D4, 30×20) & DISGUISED JOROGUMO ──────
    's11-alehouse-combat': {
      id: 's11-alehouse-combat',
      type: 'combat',
      victoryFlag: 's11_alehouse_combat_won',
      title: 'Julara Alehouse (D1): Storming the Taproom Garrison',
      location: 'Julara Alehouse Taproom (30×20)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.jularaAlehouseBattle),
      allowPostCombatRecovery: true,
      nextNodeId: 's11-jorogumo-parley',
    },

    's11-jorogumo-parley': {
      id: 's11-jorogumo-parley',
      type: 'conversation',
      title: 'Alehouse Storeroom (D4): The Disguised Jorogumo & Stinger Ward',
      location: 'Julara Alehouse · Northeast Storeroom (30×20)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.jularaAlehouse.url,
      introNarration:
        'With the taproom cleared, you push into the dim northeast storeroom where an iron ring marks the **warded cellar trapdoor** leading down into the **Smuggler Caves**. Blocking the barrels stands a pale, impeccably poised woman wiping a wineglass—yet beneath her silk sleeve glints eightfold arachnid grace: **Mirei**, a disguised **Jorogumo** hired by Ajban Kimora to guard the trapdoor!',
      startTurnId: 'turn-s11-joro-1',
      returnNodeId: 's11-jorogumo-combat',
      nextNodeId: 's11-jorogumo-combat',
      turns: {
        'turn-s11-joro-1': {
          id: 'turn-s11-joro-1',
          speakerName: 'Mirei (Disguised Jorogumo)',
          speakerRole: 'Mercenary Cellar Guardian',
          text: '"My, my—Julara’s quiet sheep finally grew fangs. Hear those drums outside? Ajban Kimora paid me a modest chest of pearls to guard this hatch, NOT to die for a sinking cult. Make me a smarter offer, Lore-Speakers—or taste venom."',
          options: [
            {
              id: 'opt-s11-joro-bargain',
              label: '[Diplomacy / Deception · Pragmatic Ceasefire] Point out Julara has already fallen, offer her safe unseen exit out the coastal cliff-path and leave the trapdoor to you!',
              skill: 'diplomacy',
              dc: 27,
              setsFlag: 's11_jorogumo_bypassed',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Mirei smiles smoothly, nods at the violet runes around the cellar ring, "Mind the sting," and slips through the back window into the rain: "Give Ajban my regards—tell him his ritual bell sounds tedious anyway!" (Full 80 XP Peaceful Bypass!)',
                success:
                  'Weighing the rebellion’s roar outside against your Level 11 readiness, Mirei bows elegantly, steps clear of the trapdoor, and vanishes over the coastal cliffs! (Full 80 XP Peaceful Bypass!)',
                failure:
                  'Mirei clicks her tongue—"A tempting pitch, yet I never break a pearl contract without drawing blood!"—and shifts into spider-limbed fury!',
              },
            },
            {
              id: 'opt-s11-joro-intimidate',
              label: '[Intimidation] Display your Sunbough stoles and tell her bluntly that staying beside this trapdoor ends her centuries-long life in twelve seconds.',
              skill: 'intimidation',
              dc: 27,
              setsFlag: 's11_jorogumo_bypassed',
              concludesConversation: true,
              outcomes: {
                success:
                  'Mirei blinks all eight unseen eyes, tosses the trapdoor key at your boots, and melts cleanly into the storm mist! (Full 80 XP Bypass!)',
                failure:
                  'She hisses coldly and snaps translucent silk webs across the cellar barrels!',
              },
            },
            {
              id: 'opt-s11-joro-sense',
              label: '[Sense Motive / Recall Knowledge] Gauge her loyalty and identify Jorogumo poison tolerances before pressing the deal.',
              skill: 'occultism',
              dc: 25,
              isSecret: true,
              stayOnTurn: true,
              outcomes: {
                success:
                  'She has zero devotion to the Four-Faced Shadow—she is a pure pragmatist who values survival over Ajban’s pearls and has kept well clear of the trapdoor’s violet runes all evening!',
                failure:
                  'Expect potent spider venom, shapeshifting speed, and tricky web-entanglements if diplomacy fails.',
              },
            },
            {
              id: 'opt-s11-joro-fight',
              label: 'Refuse to let a cult-hired predator walk free—strike first beside the keg stacks!',
              tone: 'Bold',
              concludesConversation: true,
              outcomes: {
                success:
                  'Dark silk explodes from Mirei’s sleeves as she leaps onto the rafters!',
              },
            },
          ],
        },
      },
    },

    's11-jorogumo-combat': {
      id: 's11-jorogumo-combat',
      type: 'combat',
      victoryFlag: 's11_jorogumo_combat_won',
      title: 'Alehouse Storeroom (D4): Mirei the Jorogumo',
      location: 'Julara Alehouse Storeroom (30×20)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.alehouseJorogumo),
      allowPostCombatRecovery: true,
      nextNodeId: 's11-stinger-ward',
    },

    // ── 6. SMUGGLER CAVES (E1-E8, 36×24) & 12-HOUR SACRIFICE CLOCK ─────────
    's11-stinger-ward': SUNBOUGH_TRAP_SCENES.alehouseStingerWard,
    's11-smuggler-caves-entry': {
      id: 's11-smuggler-caves-entry',
      type: 'conversation',
      title: 'Smuggler Caves (E1–E3): The 12-Hour Sacrifice Clock',
      location: 'Smuggler Caves Beneath Julara Alehouse (36×24)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.smugglerCaves.url,
      introNarration:
        'With the trapdoor open at last, you descend wet sandstone steps into the echoing **Smuggler Caves (E1–E8)**! Far deeper inside the red-rock passages, a bone-deep bronze bell tolls once—marking the live **12-Hour Sacrifice Clock**! Every twelve hours wasted costs another Kituva captive’s life and empowers **Ajban Kimora** and **Keshra the Veiled** (+1/+2 saves, AC, and attacks/DCs). Ahead lie the **Cult Barracks (E4)**, the **Warped Door Swarm (E5)**, **Planning Cave E6**, and the roaring **Sacrifice Cave (E7)**!',
      startTurnId: 'turn-s11-cave-1',
      returnNodeId: 's11-barracks-combat',
      nextNodeId: 's11-prison-wall-combat',
      turns: {
        'turn-s11-cave-1': {
          id: 'turn-s11-cave-1',
          speakerName: 'Smuggler Caves Descent',
          speakerRole: 'Live 12-Hour Sacrifice Clock Active',
          text: 'Lantern light shimmers off stacked contraband barrels and damp cobbles. You hear chanting from the Cult Barracks straight ahead—how do you push through?',
          options: [
            {
              id: 'opt-s11-cave-ward-check',
              label: '[Thievery / Arcana] Sweep the Torture Wall (E3) corridor for tripwires and poison darts while keeping full momentum!',
              skill: 'thievery',
              dc: 27,
              stayOnTurn: true,
              setsFlag: 's11_cave_traps_cleared',
              outcomes: {
                success:
                  'Clean sweep! You wedge two needle-traps shut without losing a single minute on the Sacrifice Clock!',
                failure:
                  'You spot the gleaming wires barely in time to step cleanly around them and press onward.',
              },
            },
            {
              id: 'opt-s11-cave-listen',
              label: '[Perception] Listen down the branching red-rock passages to map the patrol cadence inside E4 and E5.',
              dc: 26,
              isSecret: true,
              checkAction: 'seek',
              stayOnTurn: true,
              outcomes: {
                success:
                  'Four armed cultists lounge around a campfire in Barracks E4, skittering spider-servitors buzz behind a warped timber door in E5, and Ajban’s booming voice echoes from the deep cavern beyond E6!',
                failure:
                  'Distant surf and chanting reverberate off the damp red sandstone walls.',
              },
            },
            {
              id: 'opt-s11-cave-charge',
              label: 'Waste zero time on the Sacrifice Clock—sweep straight into the Cult Barracks (E4)!',
              tone: 'Urgent',
              concludesConversation: true,
              outcomes: {
                success:
                  'Your boots hammer across the wet cobbles straight into the flickering campfire light of Area E4!',
              },
            },
            {
              id: 'opt-s11-cave-stealth-approach',
              label: '[Stealth] Advance quietly along the shadowed barrel-wall of E1–E3 to catch the Cult Barracks (E4) sentries completely off-guard!',
              skill: 'stealth',
              dc: 27,
              concludesConversation: true,
              outcomes: {
                success:
                  'Silent as mist over wet cobbles, you close right to the E4 archway before the lounging cultists even reach for their blades!',
                failure:
                  'Loose gravel clinks softly under a boot—just enough to alert the barracks watch as you surge in!',
              },
            },
          ],
        },
      },
    },

    's11-prison-wall-combat': {
      id: 's11-prison-wall-combat',
      type: 'combat',
      title: 'The Man Cleaning the Manacles',
      location: 'Smuggler Caves (E3): Prison Wall',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.smugglerPrisonWall),
      victoryFlag: 's11_prison_wall_won',
      victoryNarration:
        'Vannic straightens his collar with one of too many legs and goes still. The passage below smells of sea water and cheap stew.',
      allowPostCombatRecovery: true,
      nextNodeId: 's11-barracks-combat',
    },

    's11-barracks-combat': {
      id: 's11-barracks-combat',
      type: 'combat',
      victoryFlag: 's11_barracks_combat_won',
      title: 'Smuggler Caves (E4): Cult Barracks & Pool',
      location: 'Smuggler Caves · Area E4 (36×24)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.smugglerCultBarracks),
      allowPostCombatRecovery: true,
      nextNodeId: 's11-warped-door-combat',
    },

    's11-warped-door-combat': {
      id: 's11-warped-door-combat',
      type: 'combat',
      victoryFlag: 's11_warped_door_combat_won',
      title: 'Smuggler Caves (E5): Warped Door & Veil-Weaver Spider-Servitors',
      location: 'Smuggler Caves · Area E5 (36×24)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.warpedDoorSpiderSwarm),
      allowPostCombatRecovery: true,
      nextNodeId: 's11-planning-cave-combat',
    },
    's11-planning-cave-combat': {
      id: 's11-planning-cave-combat',
      type: 'combat',
      title: 'The Spider Rune',
      location: 'Smuggler Caves (E6): Planning Cave',
      restAvailability: 'short_only',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.planningCavePriest),
      victoryFlag: 's11_planning_cave_won',
      victoryNarration:
        'The spider blinks out of the world mid-leap. The priest is face down on his maps. Under his elbow is a bundle of letters in a hand you know.',
      allowPostCombatRecovery: true,
      nextNodeId: 's11-planning-cave-koride',
    },

    // ── 7. PLANNING CAVE E6: INSTRUCTOR KORIDE'S SECRET LETTERS ────────────
    's11-planning-cave-koride': {
      id: 's11-planning-cave-koride',
      type: 'conversation',
      title: 'Planning Cave (E6): Instructor Koride’s Secret Letters!',
      location: 'Smuggler Caves · Ajban Kimora’s Study (Area E6, 36×24)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.smugglerCaves.url,
      introNarration:
        'Just short of the echoing Sacrifice Cave stands **Planning Cave E6**—Ajban Kimora’s war-room cluttered with maps of Kituva, the Vacant Eye, and Kafira. Tucked inside a black-lacquered strongbox sits a tied ribbon of **undated parchment letters** written in an unmistakably sharp, precise hand you recognize instantly from two entire books on Sunbough Campus: **Instructor Koride!**',
      startTurnId: 'turn-s11-e6-1',
      returnNodeId: 's11-sacrifice-parley',
      nextNodeId: 's11-sacrifice-parley',
      turns: {
        'turn-s11-e6-1': {
          id: 'turn-s11-e6-1',
          speakerName: 'Planning Cave Strongbox (Area E6)',
          speakerRole: 'Explosive Campaign Evidence',
          text: 'The undated letters—signed only with Koride’s tiny beetle-wing cipher—discuss "securing uninterrupted off-campus relocation of the **Caustic Egg** specimen" and thank an unnamed broker for "keeping troublesome faculty busy along the western storm-coast!"',
          options: [
            {
              id: 'opt-s11-e6-forensics',
              label: '[Society / Arcana] Inspect the ink, wax, and phrasing closely—did Koride knowingly aid murderers, or was she recklessly dealing with shadowy brokers?',
              skill: 'society',
              dc: 26,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's11_koride_letters_analyzed',
              outcomes: {
                criticalSuccess:
                  'Brilliant forensics! Notice the letters are ALL undated and never once mention Kituva’s kidnappings or human sacrifice—Koride’s arrogant secrecy handed reckless leverage to middlemen who passed her letters to Ajban, giving her slippery plausible deniability back on campus!',
                success:
                  'The handwriting is 100% Instructor Koride’s—yet carefully worded with zero dates and zero mention of violence, clearly designed to give her plausible deniability if ever discovered!',
                failure:
                  'The chilling beetle-wing cipher leaves no doubt these letters came straight from Koride’s Sunbough desk!',
              },
            },
            {
              id: 'opt-s11-e6-secure-letters',
              label: '[Evidence Secured] Seal every single one of Koride’s letters inside a waterproof scroll tube for High Sun-Warden Oyambe, and rush into Sacrifice Cave E7!',
              setsFlag: 's11_koride_letters_found',
              concludesConversation: true,
              outcomes: {
                success:
                  'With explosive proof tucked tight in your belt, you hear Ajban Kimora’s chanting crest beyond the final sandstone arch—CHARGE!',
              },
            },
            {
              id: 'opt-s11-e6-grab-all',
              label: 'Grab Koride’s letters AND Ajban’s vaulted iron keyring, then surge straight into Sacrifice Cave E7!',
              setsFlag: 's11_koride_letters_found',
              concludesConversation: true,
              outcomes: {
                success:
                  'Crimson candlelight flares ahead as you burst into the subterranean amphitheater of **Sacrifice Cave E7**!',
              },
            },
            {
              id: 'opt-s11-e6-map-ajban-weakness',
              label: '[Perception / Seek] Scan Ajban’s war-table maps of Sacrifice Cave E7 for choke points, altar traps, or Vault E8’s lock mechanism!',
              dc: 26,
              isSecret: true,
              checkAction: 'seek',
              stayOnTurn: true,
              setsFlag: 's11_e7_layout_scouted',
              outcomes: {
                success:
                  'Crucial find! Ajban’s blueprint shows Vault E8 is completely dry iron—NO flood-valve exists anywhere in E7! If he threatens to drown the hostages, you already know 100% it is a bluff!',
                failure:
                  'The salt-stained sketches mark E7’s four-faced altar clearly, though the margin notes are smeared with candle wax.',
              },
            },
          ],
        },
      },
    },

    // ── 8. SACRIFICE CAVE E7 CLIMAX: AJBAN KIMORA & KESHRA THE VEILED ──────
    's11-sacrifice-parley': {
      id: 's11-sacrifice-parley',
      type: 'conversation',
      title: 'Sacrifice Cave (E7): Ajban Kimora’s Hostage Bluff',
      location: 'Smuggler Caves · Sacrifice Cave (36×24)',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.smugglerCaves.url,
      introNarration:
        'Beside a four-faced obsidian altar stands **Ajban Kimora**—masked champion of the **Knights of the Squall**—flanked by black-veiled high priestess **Keshra the Veiled** and a hulking **Four-Faced Cult Enforcer**. Behind heavy iron bars in **Locked Vault E8** stands **Kolnaka** alongside the surviving Kituva villagers! Seeing you burst in, Ajban raises a jagged poisoned dagger toward the vault bars with a cruel sneer!',
      startTurnId: 'turn-s11-ajban-1',
      returnNodeId: 's11-sacrifice-combat',
      nextNodeId: 's11-sacrifice-combat',
      turns: {
        'turn-s11-ajban-1': {
          id: 'turn-s11-ajban-1',
          speakerName: 'Ajban Kimora & Keshra the Veiled',
          speakerRole: 'Architects of Julara’s Occupation',
          text: '"Drop your staves, Sunbough meddlers! Take one step onto my altar stones and I’ll order Keshra to flood Vault E8 and drown old Kolnaka before your eyes! Walk away right now and maybe I’ll let the villagers breathe!"',
          options: [
            {
              id: 'opt-s11-ajban-sense',
              label: '[Sense Motive] Pierce Ajban Kimora’s desperate hostage bluff—can Keshra actually flood Vault E8 from here?!',
              dc: 27,
              isSecret: true,
              checkAction: 'sense-motive',
              setsFlag: 's11_ajban_bluff_pierced',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'COMPLETE BLUFF! There is NO flood-lever anywhere in this chamber—Ajban is stalling for one more round to finish his shadow ward! Calling out his lie publicly rattles his confidence and leaves him flat-footed on Turn 1!',
                success:
                  'You spot zero sluice-mechanism beside Vault E8—Ajban is bluffing desperately because Julara’s rebellion just cut off his escape!',
                failure:
                  'Kolnaka himself roars from behind the bars: "DON’T LISTEN TO HIM, TEACHERS—THERE’S NO WATER VALVE HERE! FINISH HIM!"',
              },
            },
            {
              id: 'opt-s11-ajban-intimidate',
              label: '[Intimidation] Tell Ajban that Julara is already free, Father Heverin’s Oathbow is blazing upstairs, and his cult ends RIGHT NOW!',
              skill: 'intimidation',
              dc: 27,
              setsFlag: 's11_ajban_rattled',
              concludesConversation: true,
              outcomes: {
                success:
                  'Keshra’s veiled shoulders stiffen in sudden panic—their morale cracks just as battle erupts around the four-faced altar!',
                failure:
                  'Ajban laughs venomously behind his mask and vaults forward with poisoned steel!',
              },
            },
            {
              id: 'opt-s11-ajban-charge',
              label: 'Refuse to negotiate with a murderer—shield Vault E8 and end the Sacrifice Clock forever!',
              tone: 'Heroic',
              concludesConversation: true,
              outcomes: {
                success:
                  'Spelllight and steel explode across the red sandstone cavern in the Book 3 climax!',
              },
            },
            {
              id: 'opt-s11-ajban-expose-koride',
              label: '[Diplomacy / Taunt] Hold up Instructor Koride’s undated letters and demand to know who REALLY funded the Knights of the Squall’s hunt for Sunbough!',
              skill: 'diplomacy',
              dc: 27,
              setsFlag: 's11_ajban_rattled',
              concludesConversation: true,
              outcomes: {
                success:
                  'Ajban’s masked head jerks back in genuine shock: "You ransacked my study?! That arrogant Sunbough professor thought she was using US—wait until you see what wakes behind her Caustic Egg!"',
                failure:
                  'Ajban sneers behind his four-faced mask: "Keep guessing in your graves, teachers!"',
              },
            },
          ],
        },
      },
    },

    's11-sacrifice-combat': {
      id: 's11-sacrifice-combat',
      type: 'combat',
      victoryFlag: 's11_sacrifice_combat_won',
      title: 'Book 3 Climax: Ajban Kimora & Keshra the Veiled',
      location: 'Smuggler Caves · Sacrifice Cave (E7, 36×24)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK3_ENCOUNTER_MAP.sacrificeCaveClimax),
      allowPostCombatRecovery: true,
      nextNodeId: 's11-vault-kolnaka-freed',
    },

    // ── 9. VAULT E8 LIBERATION & SUNBOUGH HOMECOMING (CONFRONTING KORIDE) ──
    's11-vault-kolnaka-freed': {
      id: 's11-vault-kolnaka-freed',
      type: 'conversation',
      title: 'Vault E8 Unlocked — Kolnaka Freed & Julara Liberated!',
      location: 'Smuggler Caves Vault (E8) → Julara Cliff-Top Celebration',
      backdropUrl: SUNBOUGH_BOOK3_MAPS.jularaTownOverview.url,
      introNarration:
        'As **Ajban Kimora’s** black mask shatters across the cavern floor, the **12-Hour Sacrifice Clock halts forever**! Turning the iron key in **Vault E8**, you swing the heavy door open into the arms of **Kolnaka** and the weeping Kituva survivors! Emerging onto Julara’s rain-washed plaza beneath a breaking rainbow, you are lifted shoulder-high by **Father Heverin Dagamba**, **Imara Hearthstone**, **Zihara & Ukuyo Iron-Tail**, **Grinning Lexa**, **Captain Eight Briar-Rains**, **Gully**, and **Scout-Leader Krezak’s** Scale-Kin warriors!',
      startTurnId: 'turn-s11-lib-1',
      returnNodeId: 's11-homecoming-koride',
      nextNodeId: 's11-homecoming-koride',
      turns: {
        'turn-s11-lib-1': {
          id: 'turn-s11-lib-1',
          speakerName: 'Kolnaka & The Liberated Council of Julara',
          speakerRole: 'Victory Beneath Breaking Storm-Clouds',
          text: 'Kolnaka clasps your hands with trembling gratitude: "You kept your word to my daughter, to Kituva, and to every soul in this cliff-town! Before you sail back to Sunbough with Iboka and young Prodigy Vesk—what counsel do you leave Julara’s newly freed council?"',
          options: [
            {
              id: 'opt-s11-julara-charter',
              label: '[Civic Unity] Urge Father Heverin, Imara, Captain Briar-Rains, the Iron-Tails, and Lexa to govern Julara together as an elected cliff-council!',
              tone: 'Visionary',
              setsFlag: 's11_ajban_defeated',
              concludesConversation: true,
              choice: {
                id: 's11_julara_future',
                value: 'coalition_council',
                summary: 'Guided Julara’s four rebel factions and Father Heverin to form an elected coalition town council.',
                traits: ['visionary', 'diplomatic'],
              },
              outcomes: {
                success:
                  'Even Grinning Lexa laughs and signs the charter beside Captain Briar-Rains—forging a fearless, united port city allied forever with Sunbough!',
              },
            },
            {
              id: 'opt-s11-julara-scale-bridge',
              label: '[Regional Peace] Seal a permanent coastal trade-and-defense treaty linking Julara, Kituva, the Savanna Scale-Lords, and Kafira!',
              tone: 'Diplomatic',
              setsFlag: 's11_ajban_defeated',
              concludesConversation: true,
              choice: {
                id: 's11_julara_future',
                value: 'drowned_reaches_treaty',
                summary: 'Forged a lasting coastal mutual-defense and trade pact uniting Julara, Kituva, the Savanna Scale-Lords, and Kafira.',
                traits: ['diplomatic', 'just'],
              },
              outcomes: {
                success:
                  'Scout-Leader Krezak and Kolnaka clasp wrists beneath Julara’s waterfall rainbow—no storm-cult will ever divide the Drowned Reaches again!',
              },
            },
            {
              id: 'opt-s11-julara-sail-home',
              label: 'Embrace your Julara allies, escort Kolnaka safely back through Kituva to Iboka, and sail home to the Sunbough Collegium!',
              tone: 'Warm',
              setsFlag: 's11_ajban_defeated',
              concludesConversation: true,
              outcomes: {
                success:
                  'Tears of joy greet Kolnaka’s reunion with Iboka in Kituva—and young **Prodigy Vesk** boards your river-barge wide-eyed for his first term at Sunbough!',
              },
            },
            {
              id: 'opt-s11-julara-sunbough-outpost',
              label: '[Scholarship & Sanctuary] Establish a permanent Sunbough coastal exchange-house at the Hall of the Watchful Ibex so Julara’s bright youths—starting with Prodigy Vesk—have a bridge to Kafira!',
              tone: 'Scholarly',
              setsFlag: 's11_ajban_defeated',
              concludesConversation: true,
              choice: {
                id: 's11_julara_future',
                value: 'sunbough_coastal_exchange',
                summary: 'Founded a permanent Sunbough Collegium coastal exchange-house in Julara alongside Father Heverin Dagamba.',
                traits: ['scholarly', 'compassionate'],
              },
              outcomes: {
                success:
                  'Father Heverin’s eyes gleam beneath the clearing storm-clouds: "Books, healers, and watch-fires—Julara will stand taller than ever before!"',
              },
            },
          ],
        },
      },
    },

    // Homecoming & Confronting Instructor Koride's Plausible Deniability
    's11-homecoming-koride': {
      id: 's11-homecoming-koride',
      type: 'conversation',
      title: 'Sunbough Homecoming: Confronting Instructor Koride',
      location: 'The Sunbough Collegium · High Sun-Warden’s Council Chamber',
      backdropUrl: SUNBOUGH_MAPS.campusOverview.url,
      introNarration:
        'Back beneath the sunlit emerald boughs of the **Sunbough Collegium**, **High Sun-Warden Oyambe** and **Lore-Keeper Tunde Osei** greet your triumphant class—including grinning new initiate **Prodigy Vesk**! Then the doors close quietly, and you lay the **undated Caustic Egg letters** from Planning Cave E6 across the mahogany table directly in front of **Instructor Koride**.\n\nKoride doesn’t even blink. Her manicured hand rests calmly beside the parchment, offering razor-sharp plausible deniability.',
      startTurnId: 'turn-s11-kor-1',
      returnNodeId: 's11-debrief',
      nextNodeId: 's11-debrief',
      turns: {
        'turn-s11-kor-1': {
          id: 'turn-s11-kor-1',
          speakerName: 'Instructor Koride',
          speakerRole: 'Senior Sunbough Researcher',
          text: '"How dramatic, newly minted Lore-Speakers! Yes, those undated notes are mine—written MONTHS ago to an independent river-broker when I sought safe archival transit for a volatile specimen so curious initiates wouldn’t dissolve their fingers! If some madman in Julara stole my old courier pouch, surely High Sun-Warden Oyambe sees I had zero hand in any kidnapping!"',
          options: [
            {
              id: 'opt-s11-kor-sense',
              label: '[Sense Motive] Watch Koride’s eyes and Oyambe’s quiet reaction—how much truth sits inside her smooth defense?',
              dc: 27,
              isSecret: true,
              checkAction: 'sense-motive',
              stayOnTurn: true,
              setsFlag: 's11_koride_read_deep',
              outcomes: {
                criticalSuccess:
                  'She is telling a carefully carved half-truth! She truly didn’t order Kituva’s raid—yet her obsession with the **Caustic Egg** has grown dangerously blind, and High Sun-Warden Oyambe quietly catches your eye with a tiny knowing nod: *Keep watching her closely in Book 4!*',
                success:
                  'Koride’s plausible deniability holds up legally before the Council—yet her knuckles whiten slightly the instant the Caustic Egg is mentioned.',
                failure:
                  'Koride’s composure remains cool as polished obsidian.',
              },
            },
            {
              id: 'opt-s11-kor-press-council',
              label: '[Formal Oversight] Request that the Council place Instructor Koride’s Caustic Egg research under transparent peer-review oversight without splitting the faculty publicly!',
              tone: 'Just',
              setsFlag: 's11_koride_under_oversight',
              concludesConversation: true,
              choice: {
                id: 's11_koride_reckoning',
                value: 'formal_oversight',
                summary: 'Secured formal Council peer-review oversight over Instructor Koride’s Caustic Egg research entering Book 4.',
                traits: ['just', 'vigilant'],
              },
              outcomes: {
                success:
                  'High Sun-Warden Oyambe nods decisively: "Agreed. No more secret couriers, Koride—your specimens remain under shared Lore-Speaker ledger watch!" Koride smiles thinly, accepting the ruling while concealing deeper secrets for Book 4...',
              },
            },
            {
              id: 'opt-s11-kor-warn-private',
              label: '[Direct Warning] Accept her explanation before the Council for now, yet lock eyes with her afterward so she knows your cohort is watching every move she makes!',
              tone: 'Vigilant',
              setsFlag: 's11_koride_watched',
              concludesConversation: true,
              choice: {
                id: 's11_koride_reckoning',
                value: 'quiet_vigilance',
                summary: 'Let Koride’s deniability stand publicly while putting her on quiet notice ahead of Book 4.',
                traits: ['vigilant', 'pragmatic'],
              },
              outcomes: {
                success:
                  'For a single telling heartbeat, Koride’s mask flickers with wary respect—she knows she can no longer treat your cohort as naïve students.',
              },
            },
            {
              id: 'opt-s11-kor-reconcile',
              label: '[Scholarly Bridge] Offer to help her study the Caustic Egg openly together so she never feels forced into back-alley couriers again.',
              tone: 'Compassionate',
              setsFlag: 's11_koride_bridge_offered',
              concludesConversation: true,
              choice: {
                id: 's11_koride_reckoning',
                value: 'collaborative_offer',
                summary: 'Offered open faculty collaboration to bring Instructor Koride’s secretive Caustic Egg research into the light.',
                traits: ['compassionate', 'scholarly'],
              },
              outcomes: {
                success:
                  'Koride pauses—genuinely caught off guard by kindness where she braced for condemnation. "Perhaps... when your next diplomatic journey concludes, Lore-Speakers."',
              },
            },
          ],
        },
      },
    },

    // ── 10. SESSION 11 DEBRIEF — BOOK 3 FINALE & LEVEL 12! ─────────────────
    's11-debrief': {
      id: 's11-debrief',
      type: 'debrief',
      title: 'Book 3 Complete — Howl of the Endless Tempest Cleared (Level 12)!',
      location: 'The Sunbough Collegium · Welcome Walk & Faculty Courtyard',
      xpAward: 1000,
      // 2200 gp for the party of four.
      goldAwardPerPc: 550,
      reputationAward: 6,
      factionAffected: 'Grand Archive',
      setsFlag: 's11_book3_complete',
      baseSummary:
        'You have completed **Book 3: *Howl of the Endless Tempest*** and ascended to **Level 12**! From your first days as Lore-Speaker faculty mentoring Onyija, Iboka, Fardren & Seloza, and Jumino, to awakening Cloud Dragon Ixama’s forgotten treaty at Red-Silt, allying with the Savanna Scale-Lords, liberating the Prison of the Vacant Eye, and leading Julara’s four-faction sunrise uprising to save Kolnaka—your cohort now stands as renowned wardens of the entire riverlands.\n\nYet Instructor Koride’s secret Caustic Egg letters—and an urgent envoy seal arriving from a distant highland citadel—already beckon toward **Book 4: *Secrets of the Sun-Temple***!',
      chronicleSummary:
        'Completed Book 3 Finale (Julara’s Plight & Smuggler Caves): united Julara’s four factions and redeemed Father Heverin’s Oathbow, stormed the Alehouse, halted the 12-Hour Sacrifice Clock to defeat Ajban Kimora and rescue Kolnaka, uncovered Instructor Koride’s secret Caustic Egg letters, and returned to Sunbough at Level 12.',
      nextArcTeaser:
        'Next in Chapter 12 (Words for the Dead): High Sun-Warden Oyambe asks you to lead six Sunbough teachers on an embassy to Sol-King Wakena’s Temple-City of Mzala.',
    },
  },
};
